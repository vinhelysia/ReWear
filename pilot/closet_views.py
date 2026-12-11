import re
import uuid

import segno
from django import forms
from django.conf import settings
from django.contrib import messages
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
from .models import Bag, BagLine, BagWatch, Category, ClosetRequest, FollowUp, Shift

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
    for kind, size, quantity in zip(post.getlist("kind"), post.getlist("size"), post.getlist("qty")):
        if not size.strip() and not quantity.strip():
            continue
        if kind not in Category.values or not quantity.strip().isdigit() or not 0 <= int(quantity) <= 999:
            raise forms.ValidationError("Số lượng từ 0 đến 999.")
        key = (kind, clean_size(size))
        merged[key] = merged.get(key, 0) + int(quantity)
    lines = [(kind, size, quantity) for (kind, size), quantity in merged.items() if quantity or allow_zero]
    if not lines:
        raise forms.ValidationError("Nhập ít nhất một dòng có số lượng.")
    return lines


def request_data(item):
    data = {"ticket": str(item.ticket), "name": item.display_name, "status": item.status, "label": item.get_status_display(),
            "item": closet.label(item.kind, item.size), "kind": item.kind, "size": item.size, "swaps": item.swaps,
            "position": closet.queue_position(item), "code": item.code if item.status == ClosetRequest.Status.HELD else None,
            "until": local(item.hold_expires_at).strftime("%H:%M %d/%m") if item.hold_expires_at else None,
            "location": item.shift.location if item.shift else None,
            "starts": local(item.shift.starts_at).strftime("%H:%M %d/%m") if item.shift else None,
            "fitAnswered": item.fits is not None, "answered": hasattr(item, "follow_up")}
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
        "token": str(bag.token), "received": bag.received_at is not None,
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

@never_cache
@require_GET
def home(request):
    return page(request, "closet", "Tủ áo phỏng vấn", board=closet.board())


@never_cache
@require_GET
def board_json(request):
    return JsonResponse(closet.board())


@never_cache
def need(request):
    if request.method == "POST":
        form = NeedForm(request.POST)
        if not form.is_valid():
            messages.error(request, errors_of(form))
            return redirect("closet_need")
        data = form.cleaned_data
        item, _ = closet.submit_request(data["request_id"], data["display_name"].strip(), data["kind"], data["size"], data["shifts"],
                                        data["email"] if settings.CLOSET_EMAIL_ENABLED else "")
        return redirect("closet_ticket", ticket=item.ticket)
    shifts = [{"id": shift.id, "label": str(shift)} for shift in closet.open_shifts()]
    return page(request, "closet_need", "Tôi cần áo", requestId=str(uuid.uuid4()), kinds=kinds(), shifts=shifts, emailEnabled=settings.CLOSET_EMAIL_ENABLED)


@never_cache
@require_GET
def ticket(request, ticket):
    closet.sweep()
    item = get_request(ticket)
    return page(request, "closet_ticket", "Phiếu của tôi", ticket=request_data(item), kinds=kinds(),
                followUps=[list(choice) for choice in FollowUp.Answer.choices])


@never_cache
@require_GET
def ticket_json(request, ticket):
    closet.sweep()
    return JsonResponse(request_data(get_request(ticket)))


@require_POST
def ticket_change(request, ticket):
    item = get_request(ticket)
    form = ChangeForm(request.POST)
    if not form.is_valid():
        messages.error(request, errors_of(form))
    elif closet.swap(item.pk, form.cleaned_data["size"], form.cleaned_data["kind"] or None):
        messages.info(request, "Đã đổi cỡ. Bạn giữ nguyên thứ tự chờ.")
    else:
        messages.info(request, "Phiếu này không còn đổi được.")
    return redirect("closet_ticket", ticket=ticket)


@require_POST
def ticket_cancel(request, ticket):
    messages.info(request, "Đã hủy phiếu." if closet.cancel(get_request(ticket).pk) else "Phiếu này không còn hủy được.")
    return redirect("closet_ticket", ticket=ticket)


@require_POST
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
def give(request):
    if request.method == "POST":
        try:
            lines = parse_lines(request.POST, allow_zero=False)
        except forms.ValidationError as error:
            messages.error(request, error.messages[0])
            return redirect("closet_give")
        with transaction.atomic():
            bag = Bag.objects.create(donor_name=request.POST.get("donor_name", "").strip()[:60])
            for kind, size, quantity in lines:
                BagLine.objects.create(bag=bag, kind=kind, size=size, declared=quantity)
            for value in request.POST.getlist("watch"):
                kind, _, size = value.partition(":")
                if kind in Category.values and SIZE_RE.match(size):
                    BagWatch.objects.get_or_create(bag=bag, kind=kind, size=size)
        return redirect("closet_bag", token=bag.token)
    return page(request, "closet_give", "Tôi có áo", board=closet.board(), kinds=kinds())


def qr_for(request, bag):
    link = request.build_absolute_uri(reverse("closet_bag", args=[bag.token]))
    return {"link": link, "svg": segno.make(link, error="m").svg_inline(scale=5, border=2, dark="#146449", title="Mã QR của túi")}


def get_bag(token):
    try:
        return Bag.objects.prefetch_related("lines", "watches", "items").get(token=token)
    except Bag.DoesNotExist:
        raise Http404


@never_cache
@require_GET
def bag(request, token):
    item = get_bag(token)
    board = closet.board()
    return page(request, "closet_bag", "Túi của tôi", bag=bag_data(item, board), qr=qr_for(request, item), board=board, kinds=kinds())


@never_cache
@require_GET
def bag_json(request, token):
    return JsonResponse({**bag_data(get_bag(token), closet.board())})


@require_POST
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
def bag_unwatch(request, token, pk):
    BagWatch.objects.filter(bag__token=token, pk=pk).delete()
    return redirect("closet_bag", token=token)


# -- volunteer desk (is_staff) ---------------------------------------------

@never_cache
@require_GET
@role_required("staff")
def desk(request):
    closet.sweep()
    board = closet.board()
    holds = ClosetRequest.objects.filter(status="held").select_related("shift").order_by("hold_expires_at", "created")
    waiting = ClosetRequest.objects.filter(status="waiting")[:40]
    pending = Bag.objects.filter(received_at__isnull=True).prefetch_related("lines").order_by("created")
    code = request.GET.get("code", "").strip().upper()
    found = ClosetRequest.objects.select_related("shift").filter(code=code).first() if code else None
    if code and not found:
        messages.error(request, "Không tìm thấy mã hoặc mã đã dùng.")
    now = timezone.now()
    return page(
        request, "closet_desk", "Bàn tủ áo", board=board, kinds=kinds(),
        found={**request_data(found), "code": found.code} if found else None,
        holds=[{**request_data(item), "code": item.code} for item in holds],
        waiting=[{"name": item.display_name, "item": closet.label(item.kind, item.size), "since": local(item.created).strftime("%H:%M %d/%m")}
                 for item in waiting],
        pending=[{"token": str(bag.token), "donor": bag.donor_name or "Không ghi tên",
                  "lines": [{"kind": line.kind, "size": line.size, "declared": line.declared} for line in bag.lines.all()]}
                 for bag in pending],
        shifts=[{"id": shift.id, "label": str(shift), "active": shift.starts_at <= now}
                for shift in Shift.objects.filter(ends_at__gt=now)],
    )


def staff_post(view):
    @require_POST
    @role_required("staff")
    def inner(request, *args, **kwargs):
        return view(request, *args, **kwargs)
    inner.__name__ = view.__name__
    return inner


@staff_post
def desk_receive(request):
    token = request.POST.get("bag", "")
    try:
        lines = parse_lines(request.POST, allow_zero=True)
        if not any(quantity for *_, quantity in lines):
            raise forms.ValidationError("Nhập ít nhất một dòng có số lượng.")
    except forms.ValidationError as error:
        messages.error(request, error.messages[0])
        return redirect("closet_desk")
    if token:
        item = Bag.objects.filter(token=token).first()
        if not item:
            raise Http404
    else:
        item = Bag.objects.create(donor_name="Tại bàn")
    total = sum(quantity for *_, quantity in lines)
    if closet.receive_bag(item, request.user, lines):
        messages.success(request, f"Đã nhận {total} món. Hệ thống đã giữ áo cho người chờ lâu nhất.")
    else:
        messages.info(request, "Túi này đã được kiểm đếm trước đó.")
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
    else:
        closet.swap(item.pk, form.cleaned_data["size"], form.cleaned_data["kind"] or None)
        messages.info(request, "Đã đổi cỡ. Áo vừa thử được dành cho bạn tiếp theo.")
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
    if Shift.objects.filter(pk=pk, ends_at__gt=timezone.now()).update(ends_at=timezone.now()):
        closet.sweep()
        messages.info(request, "Đã đóng ca. Áo chưa nhận được trả về kho.")
    return redirect("closet_desk")
