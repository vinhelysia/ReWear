import os
import re
import uuid

import segno
from django import forms
from django.conf import settings
from django.contrib import messages
from django.core.management.base import CommandError
from django.db import transaction
from django.http import Http404, JsonResponse
from django.shortcuts import redirect
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from . import closet
from .flow_views import errors_of, role_required
from .flows import normalize_size
from .frontend import page
from .management.commands.reset_closet_demo import wipe_demo
from .management.commands.seed_closet_demo import seed_demo
from .models import Bag, BagLine, BagWatch, Category, ClosetRequest, FollowUp, Shift
from .throttle import rate_limit

SIZE_RE = re.compile(r"^[A-Z0-9][A-Z0-9 ./-]{0,9}$")
local = timezone.localtime


def clean_size(value):
    size = normalize_size(value or "")
    if not SIZE_RE.match(size):
        raise forms.ValidationError("Cỡ chưa hợp lệ (tối đa 10 ký tự, ví dụ M, XL hoặc 40).")
    return size


class SizeField(forms.CharField):
    def clean(self, value):
        return clean_size(super().clean(value))


class NeedForm(forms.Form):
    request_id = forms.UUIDField()
    email = forms.EmailField(required=False, max_length=254)
    display_name = forms.CharField(max_length=60)
    kind = forms.ChoiceField(choices=Category.choices)
    size = SizeField(max_length=10)
    shifts = forms.ModelMultipleChoiceField(queryset=Shift.objects.none())

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["shifts"].queryset = closet.open_shifts()


class ChangeForm(forms.Form):
    size = SizeField(max_length=10)
    kind = forms.ChoiceField(choices=Category.choices, required=False)


class TicketShiftsForm(forms.Form):
    shifts = forms.ModelMultipleChoiceField(queryset=Shift.objects.none())

    def __init__(self, *args, demo=False, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["shifts"].queryset = closet.open_shifts(demo=demo)


class ShiftForm(forms.Form):
    starts_at = forms.DateTimeField(input_formats=["%Y-%m-%dT%H:%M"])
    ends_at = forms.DateTimeField(input_formats=["%Y-%m-%dT%H:%M"])
    location = forms.CharField(max_length=120)
    note = forms.CharField(max_length=200, required=False)

    def clean(self):
        data = super().clean()
        if data.get("starts_at") and data.get("ends_at") and (data["ends_at"] <= data["starts_at"] or data["ends_at"] <= timezone.now()):
            raise forms.ValidationError("Giờ kết thúc phải sau giờ bắt đầu và chưa qua.")
        return data


def parse_lines(post, allow_zero):
    """Read kind[]/size[]/qty[] rows into merged (kind, size, quantity) tuples."""
    merged = {}
    columns = [post.getlist(key) for key in ("kind", "size", "qty")]
    if len({len(column) for column in columns}) != 1:
        raise forms.ValidationError("Mỗi dòng cần có loại, cỡ và số lượng.")
    for kind, size, quantity in zip(*columns):
        if not size.strip() and not quantity.strip():
            continue
        if kind not in Category.values or not re.fullmatch(r"[0-9]{1,3}", quantity.strip()):
            raise forms.ValidationError("Số lượng từ 0 đến 999.")
        key = (kind, clean_size(size))
        merged[key] = merged.get(key, 0) + int(quantity)
        if merged[key] > 999:
            raise forms.ValidationError("Tổng số lượng mỗi loại và cỡ không được vượt quá 999.")
    lines = [(kind, size, quantity) for (kind, size), quantity in merged.items() if quantity or allow_zero]
    if not lines:
        raise forms.ValidationError("Nhập ít nhất một dòng có số lượng.")
    return lines


def form_id(post):
    try:
        return uuid.UUID(post.get("request_id", ""))
    except ValueError:
        raise forms.ValidationError("Biểu mẫu đã cũ. Mở lại trang rồi gửi lại.") from None


def qr_svg(link, title="Mã QR"):
    return segno.make(link, error="m").svg_inline(scale=5, border=2, dark="#146449", title=title)


def remember_session_item(request, key, value):
    items = [entry for entry in request.session.get(key, []) if entry != value]
    items.insert(0, value)
    request.session[key] = items[:8]


def saved_closet_links(request):
    """Return session-remembered tickets and bags for this browser without exposing names."""
    ticket_ids = request.session.get("closet_tickets", [])
    bag_tokens = request.session.get("closet_bags", [])
    tickets = []
    if ticket_ids:
        by_ticket = {str(r.ticket): r for r in ClosetRequest.objects.select_related("shift").filter(ticket__in=ticket_ids)}
        for tid in ticket_ids:
            r = by_ticket.get(tid)
            if not r:
                continue
            tickets.append({
                "ticket": str(r.ticket),
                "item": closet.label(r.kind, r.size),
                "status": r.status,
                "label": r.get_status_display(),
                "until": local(r.hold_expires_at).strftime("%H:%M %d/%m") if r.hold_expires_at else None,
            })
    bags = []
    if bag_tokens:
        by_bag = {str(b.token): b for b in Bag.objects.prefetch_related("lines").filter(token__in=bag_tokens)}
        for tok in bag_tokens:
            b = by_bag.get(tok)
            if not b:
                continue
            lines = list(b.lines.all())
            bags.append({
                "token": str(b.token),
                "received": b.received_at is not None,
                "declared": sum(line.declared for line in lines),
                "counted": sum(line.received for line in lines),
            })
    return {"tickets": tickets, "bags": bags}


def request_data(item, request=None):
    has_open = item.shifts.filter(ends_at__gt=timezone.now()).exists() if item.status == ClosetRequest.Status.WAITING else True
    data = {"demo": item.demo, "ticket": str(item.ticket), "name": item.display_name, "status": item.status, "label": item.get_status_display(),
            "item": closet.label(item.kind, item.size), "kind": item.kind, "size": item.size, "swaps": item.swaps,
            "position": closet.queue_position(item), "code": item.code if item.status == ClosetRequest.Status.HELD else None,
            "until": local(item.hold_expires_at).strftime("%H:%M %d/%m") if item.hold_expires_at else None,
            "location": item.shift.location if item.shift else None,
            "starts": local(item.shift.starts_at).strftime("%H:%M %d/%m") if item.shift else None,
            "fitAnswered": item.fits is not None,
            "hasOpenShift": has_open,
            "answered": item.status == ClosetRequest.Status.RECEIVED and hasattr(item, "follow_up")}
    if request is not None and item.status == ClosetRequest.Status.HELD and item.code:
        pickup_link = request.build_absolute_uri(f"{reverse('closet_desk')}?code={item.code}")
        data["pickupLink"] = pickup_link
        data["codeQr"] = qr_svg(pickup_link, "Mã QR nhận áo")
    return data


def get_request(ticket):
    try:
        return ClosetRequest.objects.select_related("shift").get(ticket=ticket)
    except ClosetRequest.DoesNotExist:
        raise Http404


def bag_data(bag, board):
    short = {(row["kind"], row["size"]): row["missing"] for row in board["rows"]}
    lines = list(bag.lines.all())
    items = bag.items.all()
    received = sum(line.received for line in lines)
    return {
        "token": str(bag.token), "demo": bag.demo, "received": bag.received_at is not None,
        "lines": [{"label": closet.label(line.kind, line.size), "declared": line.declared, "received": line.received} for line in lines],
        "declared": sum(line.declared for line in lines), "counted": received,
        "given": sum(1 for item in items if item.status == "given"),
        "held": sum(1 for item in items if item.status == "held"),
        "watches": [{"id": watch.id, "label": closet.label(watch.kind, watch.size), "missing": short.get((watch.kind, watch.size), 0)}
                    for watch in bag.watches.all()],
    }


def kinds():
    return list(Category.choices)


# -- public ---------------------------------------------------------------

def public_board(request):
    demo = request.GET.get("demo") == "1"
    if demo and not demo_allowed():
        raise Http404
    return closet.board(demo=demo)


@never_cache
@require_GET
def home(request):
    board = public_board(request)
    return page(request, "closet", "Tủ áo phỏng vấn", board=board,
                saved=None if board["demo"] else saved_closet_links(request))


@never_cache
@require_GET
def board_json(request):
    return JsonResponse(public_board(request))


@never_cache
@rate_limit("public_create")
def need(request):
    if request.method == "POST":
        form = NeedForm(request.POST)
        if not form.is_valid():
            messages.error(request, errors_of(form))
            return redirect("closet_need")
        data = form.cleaned_data
        item, _ = closet.submit_request(data["request_id"], data["display_name"].strip(), data["kind"], data["size"], data["shifts"],
                                        data["email"] if settings.CLOSET_EMAIL_ENABLED else "")
        remember_session_item(request, "closet_tickets", str(item.ticket))
        return redirect("closet_ticket", ticket=item.ticket)
    shifts = [{"id": shift.id, "label": str(shift)} for shift in closet.open_shifts()]
    return page(request, "closet_need", "Tôi cần áo", requestId=str(uuid.uuid4()), kinds=kinds(), shifts=shifts,
                emailEnabled=settings.CLOSET_EMAIL_ENABLED, saved=saved_closet_links(request))


def current_ticket(ticket):
    item = get_request(ticket)
    if closet.sweep(demo=item.demo):
        item = get_request(ticket)
    shifts = [{"id": shift.id, "label": str(shift)} for shift in closet.open_shifts(demo=item.demo)]
    return item, shifts


@never_cache
@require_GET
def ticket(request, ticket):
    item, shifts = current_ticket(ticket)
    if not request.user.is_staff and not item.demo:
        remember_session_item(request, "closet_tickets", str(item.ticket))
    return page(request, "closet_ticket", "Phiếu của tôi", ticket=request_data(item, request), kinds=kinds(),
                openShifts=shifts, followUps=[list(choice) for choice in FollowUp.Answer.choices])


@never_cache
@require_GET
def ticket_json(request, ticket):
    item, shifts = current_ticket(ticket)
    return JsonResponse({**request_data(item, request), "openShifts": shifts})


def swap_failure(item):
    now = timezone.now()
    if item.code and ClosetRequest.objects.filter(pk=item.pk, status="held", code=item.code,
                                                  hold_expires_at__gt=now, shift__ends_at__gt=now).exists():
        return f"Chưa giữ được cỡ mới. Phiếu vẫn giữ cỡ {item.size}, mã và ca nhận cũ."
    return "Phiếu hoặc ca nhận đã thay đổi. Vui lòng kiểm tra lại phiếu."


@require_POST
@rate_limit("public_mutate")
def ticket_change(request, ticket):
    item = get_request(ticket)
    form = ChangeForm(request.POST)
    if not form.is_valid():
        messages.error(request, errors_of(form))
    elif (form.cleaned_data["kind"] or item.kind, form.cleaned_data["size"]) == (item.kind, item.size):
        messages.info(request, "Phiếu đã ở cỡ này rồi; mã nhận áo của bạn vẫn giữ nguyên.")
    elif closet.swap(item.pk, form.cleaned_data["size"], form.cleaned_data["kind"] or None,
                     expected_code=request.POST.get("current_code") or None,
                     wait_if_unavailable=bool(request.POST.get("current_code")) and request.POST.get("wait") == "yes"):
        messages.info(request, "Đã đổi cỡ. Bạn giữ nguyên thứ tự chờ.")
    else:
        messages.info(request, swap_failure(item))
    return redirect("closet_ticket", ticket=ticket)


@require_POST
@rate_limit("public_mutate")
def ticket_shifts(request, ticket):
    item = get_request(ticket)
    form = TicketShiftsForm(request.POST, demo=item.demo)
    if not form.is_valid():
        messages.error(request, errors_of(form))
    elif closet.update_shifts(item.pk, form.cleaned_data["shifts"]):
        messages.success(request, "Đã cập nhật ca ghé. Thứ tự chờ của bạn vẫn giữ nguyên.")
    else:
        messages.info(request, "Phiếu này không còn đổi ca được.")
    return redirect("closet_ticket", ticket=ticket)


@require_POST
@rate_limit("public_mutate")
def ticket_cancel(request, ticket):
    messages.info(request, "Đã hủy phiếu." if closet.cancel(get_request(ticket).pk) else "Phiếu này không còn hủy được.")
    return redirect("closet_ticket", ticket=ticket)


@require_POST
@rate_limit("public_mutate")
def ticket_feedback(request, ticket):
    item = get_request(ticket)
    if "fits" in request.POST:
        value = request.POST["fits"]
        if value in ("yes", "no"):
            ClosetRequest.objects.filter(pk=item.pk, status="received", fits=None).update(fits=value == "yes")
        return redirect("closet_ticket", ticket=ticket)
    answer = request.POST.get("answer", "")
    if answer in FollowUp.Answer.values and closet.answer_follow_up(item, answer):
        messages.success(request, "Cảm ơn bạn đã chia sẻ. Câu trả lời chỉ được tính gộp.")
    return redirect("closet_ticket", ticket=ticket)


@never_cache
@rate_limit("public_create")
def give(request):
    # Set the browser proof on GET, before a double-click can send both POSTs.
    # The form identifier by itself must never recover a private bag URL.
    owner = uuid.UUID(request.session.setdefault("closet_pledge_owner", str(uuid.uuid4())))
    if request.method == "POST":
        try:
            lines = parse_lines(request.POST, allow_zero=False)
            pledge_id = form_id(request.POST)
        except forms.ValidationError as error:
            messages.error(request, error.messages[0])
            return redirect("closet_give")
        with transaction.atomic():
            bag, created = Bag.objects.get_or_create(
                pledge_id=pledge_id, defaults={"pledge_owner": owner,
                                              "donor_name": request.POST.get("donor_name", "").strip()[:60]})
            if bag.pledge_owner != owner:
                messages.error(request, "Phiên gửi túi đã thay đổi. Hãy dùng biểu mẫu mới.")
                return redirect("closet_give")
            if created:
                for kind, size, quantity in lines:
                    BagLine.objects.create(bag=bag, kind=kind, size=size, declared=quantity)
                for value in request.POST.getlist("watch"):
                    kind, _, size = value.partition(":")
                    if kind in Category.values and SIZE_RE.match(size):
                        BagWatch.objects.get_or_create(bag=bag, kind=kind, size=size)
            else:
                messages.info(request, "Đã mở lại túi của lần gửi trước. Không thay đổi nội dung hay tạo thêm túi.")
        remember_session_item(request, "closet_bags", str(bag.token))
        return redirect("closet_bag", token=bag.token)
    return page(request, "closet_give", "Tôi có áo", requestId=str(uuid.uuid4()),
                board=closet.board(), kinds=kinds(), saved=saved_closet_links(request))


def qr_for(request, bag):
    link = request.build_absolute_uri(reverse("closet_bag", args=[bag.token]))
    return {"link": link, "svg": qr_svg(link, "Mã QR của túi")}


def get_bag(token):
    try:
        return Bag.objects.prefetch_related("lines", "watches").get(token=token)
    except Bag.DoesNotExist:
        raise Http404


@never_cache
@require_GET
def bag(request, token):
    item = get_bag(token)
    if not request.user.is_staff and not item.demo:
        remember_session_item(request, "closet_bags", str(item.token))
    board = closet.board(demo=item.demo)
    return page(request, "closet_bag", "Túi của tôi", bag=bag_data(item, board), qr=qr_for(request, item), board=board, kinds=kinds())


@never_cache
@require_GET
def bag_json(request, token):
    item = get_bag(token)
    return JsonResponse(bag_data(item, closet.board(demo=item.demo)))


@require_POST
@rate_limit("public_mutate")
def bag_watch(request, token):
    item = get_bag(token)
    form = ChangeForm(request.POST)
    if form.is_valid() and form.cleaned_data["kind"]:
        BagWatch.objects.get_or_create(bag=item, kind=form.cleaned_data["kind"], size=form.cleaned_data["size"])
        messages.success(request, "Đã bật theo dõi. Cảnh báo hiện ngay trên trang này khi cỡ đó đang thiếu.")
    else:
        messages.error(request, "Chọn loại và cỡ để theo dõi.")
    return redirect("closet_bag", token=token)


@require_POST
@rate_limit("public_mutate")
def bag_unwatch(request, token, pk):
    BagWatch.objects.filter(bag__token=token, pk=pk).delete()
    return redirect("closet_bag", token=token)


# -- volunteer desk (is_staff) ---------------------------------------------

def demo_allowed():
    return not settings.ON_RENDER or os.getenv("ALLOW_DEMO_DATA") == "1"


def demo_status(request):
    if not demo_allowed():
        return {"enabled": False}
    judge = ClosetRequest.objects.filter(demo=True).order_by("created", "id").first()
    bag_obj = Bag.objects.filter(demo=True).order_by("-created").first()
    board_url = request.build_absolute_uri(reverse("closet") + "?demo=1")
    judge_url = request.build_absolute_uri(reverse("closet_ticket", args=[judge.ticket])) if judge else None
    bag_url = request.build_absolute_uri(reverse("closet_bag", args=[bag_obj.token])) if bag_obj else None
    return {
        "enabled": True,
        "active": bool(judge or bag_obj),
        "board": {"label": "Bảng nhu cầu trực tiếp (Máy chiếu)", "url": board_url, "qr": qr_svg(board_url, "QR bảng trực tiếp")},
        "judge": {"label": f"Phiếu SV #1 ({judge.display_name})", "url": judge_url, "status": judge.get_status_display(),
                  "code": judge.code, "qr": qr_svg(judge_url, "QR phiếu giám khảo")} if judge else None,
        "bag": {"label": "Túi tặng đồ (3 M + 5 L)", "url": bag_url, "received": bag_obj.received_at is not None,
                "token": str(bag_obj.token), "qr": qr_svg(bag_url, "QR túi tặng đồ")} if bag_obj else None,
    }


def desk_payload(request):
    board = closet.board()
    holds = ClosetRequest.objects.filter(status="held").select_related("shift").order_by("hold_expires_at", "created")
    waiting = ClosetRequest.objects.filter(status="waiting")
    pending = Bag.objects.filter(received_at__isnull=True).prefetch_related("lines").order_by("created")
    now = timezone.now()
    return {
        "board": board,
        "waitingCount": waiting.count(),
        "holds": [{**request_data(item), "code": item.code} for item in holds],
        "waiting": [{"demo": item.demo, "name": item.display_name, "item": closet.label(item.kind, item.size), "since": local(item.created).strftime("%H:%M %d/%m")}
                    for item in waiting[:40]],
        "pending": [{"token": str(bag.token), "donor": bag.donor_name or "Không ghi tên",
                     "lines": [{"kind": line.kind, "size": line.size, "declared": line.declared} for line in bag.lines.all()]}
                    for bag in pending],
        "shifts": [{"id": shift.id, "label": str(shift), "active": shift.starts_at <= now}
                   for shift in Shift.objects.filter(ends_at__gt=now)],
        "demo": demo_status(request),
    }


@never_cache
@require_GET
@role_required("staff")
def desk(request):
    closet.sweep()
    closet.sweep(demo=True)
    code = request.GET.get("code", "").strip().upper()
    found = ClosetRequest.objects.select_related("shift").filter(code=code).first() if code else None
    if code and not found:
        messages.error(request, "Không tìm thấy mã hoặc mã đã dùng.")
    bag_param = request.GET.get("bag", "").strip()
    selected_bag = ""
    if bag_param:
        try:
            bag_uuid = uuid.UUID(bag_param)
        except ValueError:
            bag_uuid = None
        target_bag = Bag.objects.filter(token=bag_uuid).first() if bag_uuid else None
        if not target_bag:
            messages.error(request, "Không tìm thấy túi.")
        elif target_bag.received_at is not None:
            messages.info(request, "Túi này đã được kiểm đếm trước đó.")
        else:
            selected_bag = str(target_bag.token)
    return page(
        request, "closet_desk", "Bàn tủ áo", kinds=kinds(),
        found={**request_data(found), "code": found.code} if found else None,
        selectedBag=selected_bag, intakeId=str(uuid.uuid4()), **desk_payload(request),
    )


@never_cache
@require_GET
@role_required("staff")
def desk_json(request):
    closet.sweep(demo=True)
    return JsonResponse(desk_payload(request))


def staff_post(view):
    @require_POST
    @role_required("staff")
    def inner(request, *args, **kwargs):
        return view(request, *args, **kwargs)
    inner.__name__ = view.__name__
    return inner


@staff_post
def desk_demo_seed(request):
    if not demo_allowed():
        raise Http404
    try:
        seed_demo()
    except CommandError as error:
        messages.error(request, str(error))
        return redirect("closet_desk")
    messages.success(request, "Đã nạp kịch bản Demo 3 phút (5 sinh viên chờ áo M + 1 túi 3M/5L).")
    return redirect("closet_desk")


@staff_post
def desk_demo_reset(request):
    if not demo_allowed():
        raise Http404
    try:
        wipe_demo()
    except CommandError as error:
        messages.error(request, str(error))
        return redirect("closet_desk")
    messages.info(request, "Đã xóa toàn bộ dữ liệu Demo.")
    return redirect("closet_desk")


@staff_post
@transaction.atomic
def desk_receive(request):
    token = request.POST.get("bag", "")
    try:
        lines = parse_lines(request.POST, allow_zero=True)
        if not any(quantity for *_, quantity in lines):
            raise forms.ValidationError("Nhập ít nhất một dòng có số lượng.")
        if not token:
            intake_id = form_id(request.POST)
    except forms.ValidationError as error:
        messages.error(request, error.messages[0])
        return redirect("closet_desk")
    if token:
        try:
            item = Bag.objects.filter(token=uuid.UUID(token)).first()
        except ValueError:
            raise Http404
        if not item:
            raise Http404
    else:
        # The bag and its intake commit together. Retrying the same form obtains
        # this same row, so receive_bag's one-time transition also covers walk-ins.
        item, created = Bag.objects.get_or_create(intake_id=intake_id, defaults={"donor_name": "Tại bàn"})
        if not created and item.received_by_id != request.user.pk:
            messages.error(request, "Lượt kiểm đếm đã được xử lý bởi phiên khác. Không cộng thêm vào kho.")
            return redirect("closet_desk")
    total = sum(quantity for *_, quantity in lines)
    if closet.receive_bag(item, request.user, lines):
        held = item.items.filter(status="held").count()
        messages.success(request, f"Đã nhận {total} món. Đã giữ {held} món trong túi cho người chờ có ca phù hợp.")
    else:
        original = sum(item.lines.values_list("received", flat=True))
        messages.info(request, f"Túi này đã được kiểm đếm trước đó ({original} món). Không cộng thêm vào kho.")
    return redirect("closet_desk")


@staff_post
def desk_collect(request):
    result = closet.collect(request.POST.get("code", ""), request.user)
    messages.info(request, {True: "Đã trao áo. Mã này không dùng lại được.", False: "Mã đã dùng hoặc hết hạn giữ.",
                            "early": "Chưa đến giờ bắt đầu ca. Mã vẫn còn hiệu lực.", None: "Không tìm thấy mã."}[result])
    return redirect("closet_desk")


@staff_post
def desk_change(request):
    item = ClosetRequest.objects.filter(code=request.POST.get("code", "").strip().upper()).first()
    form = ChangeForm(request.POST)
    if not item:
        messages.error(request, "Không tìm thấy mã.")
    elif not form.is_valid():
        messages.error(request, errors_of(form))
    elif (form.cleaned_data["kind"] or item.kind, form.cleaned_data["size"]) == (item.kind, item.size):
        messages.info(request, "Phiếu đã ở cỡ này rồi; mã nhận áo vẫn giữ nguyên.")
    elif closet.swap(item.pk, form.cleaned_data["size"], form.cleaned_data["kind"] or None, expected_code=item.code):
        messages.info(request, "Đã đổi cỡ. Áo vừa thử được trả về kho để ghép lại.")
    else:
        messages.error(request, swap_failure(item))
    return redirect("closet_desk")


@staff_post
def desk_shift(request):
    form = ShiftForm(request.POST)
    if form.is_valid():
        Shift.objects.create(**form.cleaned_data)
        closet.allocate()
        messages.success(request, "Đã mở ca nhận đồ.")
    else:
        messages.error(request, errors_of(form))
    return redirect("closet_desk")


@staff_post
def desk_shift_close(request, pk):
    shift = Shift.objects.filter(pk=pk, ends_at__gt=timezone.now())
    demo = shift.values_list("demo", flat=True).first()
    if demo is not None and shift.update(ends_at=timezone.now()):
        closet.sweep(demo=demo)
        messages.info(request, "Đã đóng ca. Áo chưa nhận được trả về kho để ghép lại.")
    return redirect("closet_desk")
