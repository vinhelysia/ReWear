import uuid
from functools import wraps
from urllib.parse import quote, urlencode, urlsplit

from django.contrib import messages
from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.db import transaction
from django.http import Http404
from django.shortcuts import redirect
from django.urls import reverse
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST, require_http_methods

from . import flows
from .forms import DonationForm, NeedForm, ReasonForm, RegisterForm, ScheduleForm
from .frontend import active_activity, page
from .models import Distribution, Donation, LifecycleEvent, Match, Need, Notification, Profile
from .throttle import rate_limit

KIND_LABELS = {
    "donation_submitted": "Gửi quyên góp", "donation_verified": "Duyệt quyên góp", "donation_rejected": "Từ chối quyên góp",
    "need_opened": "Mở nhu cầu", "match_proposed": "Đề xuất ghép", "match_held": "Giữ kho cho người nhận",
    "match_expired": "Hết hạn xác nhận", "match_recalled": "Tổ chức thu hồi giữ kho",
    "match_declined": "Không duyệt ghép", "match_confirmed": "Người nhận đồng ý", "match_released": "Người nhận từ chối",
    "distribution_scheduled": "Lên lịch", "distribution_rescheduled": "Đổi lịch", "distribution_cancelled": "Hủy lịch",
    "handed_over": "Bàn giao", "need_fulfilled": "Nhu cầu đã đủ",
}

FIELD_LABELS = {
    "display_name": "Tên",
    "kind": "Món đồ",
    "category": "Loại",
    "size": "Cỡ",
    "quantity": "Số lượng",
    "shifts": "Ca nhận đồ",
    "reason": "Lý do",
    "when": "Thời điểm",
    "location": "Điểm nhận",
    "starts_at": "Giờ bắt đầu",
    "ends_at": "Giờ kết thúc",
    "full_name": "Họ và tên",
    "username": "Tên đăng nhập",
    "password2": "Mật khẩu",
}


def errors_of(form):
    parts = []
    for field, errors in form.errors.items():
        label = FIELD_LABELS.get(field)
        for error in errors:
            parts.append(f"{label}: {error}" if label else str(error))
    return " ".join(parts) or "Dữ liệu chưa hợp lệ."


ACTIVITY_HOME = {"donor": "donations", "receiver": "needs", "organization": "organization"}


def home_for(request):
    return ACTIVITY_HOME.get(active_activity(request), "activities")


@never_cache
@require_http_methods(["GET", "POST"])
def activities(request):
    if not request.user.is_authenticated:
        return redirect(f"{reverse('login')}?next={reverse('activities')}")
    if request.user.is_staff:
        return redirect("organization")
    target = request.POST.get("next") or request.GET.get("next", "")
    if request.method == "POST":
        activity = request.POST.get("activity")
        if activity not in Profile.Role.values:
            raise Http404
        request.session["member_activity"] = activity
        home = ACTIVITY_HOME[activity]
        if url_has_allowed_host_and_scheme(target, allowed_hosts=None) and urlsplit(target).path in (
                reverse(home), reverse("notifications")):
            return redirect(target)
        return redirect(home)
    return page(request, "activities", "Chọn hoạt động", next=target)


def role_required(role):
    """role is 'donor', 'receiver' or 'staff' (the organization)."""
    def decorate(view):
        @wraps(view)
        def inner(request, *args, **kwargs):
            user = request.user
            if not user.is_authenticated:
                return redirect(f"{reverse('login')}?next={quote(request.get_full_path(), safe='/')}")
            if role == "staff":
                allowed = user.is_staff
            else:
                allowed = not user.is_staff and active_activity(request) == role
            if not allowed:
                if request.method == "GET":
                    return redirect(home_for(request))
                raise Http404
            return view(request, *args, **kwargs)
        return inner
    return decorate


@rate_limit("auth")
def sign_in(request):
    if request.user.is_authenticated:
        return redirect(home_for(request))
    form = AuthenticationForm(request, data=request.POST or None)
    if request.method == "POST":
        if form.is_valid():
            login(request, form.get_user())
            target = request.POST.get("next", "")
            if not request.user.is_staff:
                request.session["member_activity"] = ""
                query = urlencode({"next": target}) if target else ""
                return redirect(reverse("activities") + ("?" + query if query else ""))
            if url_has_allowed_host_and_scheme(target, allowed_hosts=None) and target.startswith("/"):
                return redirect(target)
            return redirect(home_for(request))
        messages.error(request, "Tên đăng nhập hoặc mật khẩu chưa đúng.")
    return page(request, "login", "Đăng nhập", next=request.GET.get("next", ""))


@rate_limit("auth")
def register(request):
    if request.user.is_authenticated:
        return redirect(home_for(request))
    if request.method == "POST":
        form = RegisterForm(request.POST)
        if form.is_valid():
            with transaction.atomic():
                user = form.save()
            login(request, user)
            return redirect("activities")
        messages.error(request, errors_of(form))
    return page(request, "register", "Đăng ký")


@require_POST
def sign_out(request):
    logout(request)
    return redirect("home")


def own_donations(user):
    return [donation_data(donation) for donation in Donation.objects.filter(donor=user).order_by("-created")]


def donation_data(donation):
    return {"id": donation.id, "title": str(donation), "condition": donation.get_condition_display(), "note": donation.note,
            "status": donation.status, "label": donation.get_status_display(), "reason": donation.reject_reason,
            "created": timezone.localtime(donation.created).strftime("%d/%m/%Y")}


def need_data(need):
    return {"id": need.id, "title": str(need), "note": need.note, "status": need.status, "label": need.get_status_display(),
            "created": timezone.localtime(need.created).strftime("%d/%m/%Y")}


def match_data(match):
    data = {"id": match.id, "quantity": match.quantity, "status": match.status, "label": match.get_status_display(),
            "reference": match.reference,
            "until": timezone.localtime(match.expires_at).strftime("%H:%M %d/%m/%Y") if match.expires_at else None,
            "donation": str(match.donation), "need": str(match.need), "receiver": match.need.receiver.profile.full_name
            if hasattr(match.need.receiver, "profile") else match.need.receiver.get_username()}
    distribution = getattr(match, "distribution", None)
    if distribution:
        data["distribution"] = {"id": distribution.id, "when": timezone.localtime(distribution.scheduled_at).strftime("%d/%m/%Y %H:%M"),
                                "whenInput": timezone.localtime(distribution.scheduled_at).strftime("%Y-%m-%dT%H:%M"),
                                "location": distribution.location, "status": distribution.status}
    return data


@never_cache
@require_GET
@role_required("donor")
def donations(request):
    return page(request, "donations", "Quyên góp của tôi", requestId=str(uuid.uuid4()),
                categories=Donation._meta.get_field("category").choices,
                conditions=Donation._meta.get_field("condition").choices, donations=own_donations(request.user))


@require_POST
@role_required("donor")
def donate(request):
    form = DonationForm(request.POST)
    if not form.is_valid():
        messages.error(request, errors_of(form))
        return redirect("donations")
    _, created = flows.submit_donation(request.user, **form.cleaned_data)
    messages.success(request, "Đã gửi quyên góp. Tổ chức sẽ kiểm tra trực tiếp." if created else "Quyên góp này đã được ghi.")
    return redirect("donations")


@never_cache
@require_GET
@role_required("receiver")
def needs(request):
    flows.expire_match_holds()
    mine = Need.objects.filter(receiver=request.user).order_by("-created")
    proposals = Match.objects.filter(need__receiver=request.user, status=Match.Status.HELD).select_related("donation", "need")
    upcoming = Match.objects.filter(need__receiver=request.user, status__in=[Match.Status.CONFIRMED, Match.Status.SCHEDULED]) \
        .select_related("donation", "need", "distribution")
    return page(request, "needs", "Nhu cầu của tôi", requestId=str(uuid.uuid4()),
                categories=Need._meta.get_field("category").choices, needs=[need_data(need) for need in mine],
                proposals=[match_data(match) for match in proposals], upcoming=[match_data(match) for match in upcoming])


@require_POST
@role_required("receiver")
def request_items(request):
    form = NeedForm(request.POST)
    if not form.is_valid():
        messages.error(request, errors_of(form))
        return redirect("needs")
    _, created = flows.submit_need(request.user, **form.cleaned_data)
    messages.success(request, "Đã ghi nhu cầu. Bạn sẽ nhận thông báo khi có đồ phù hợp." if created else "Nhu cầu này đã được ghi.")
    return redirect("needs")


@require_POST
@role_required("receiver")
def respond(request, pk, accept):
    try:
        changed = flows.respond_match(pk, request.user, accept)
    except Match.DoesNotExist:
        raise Http404
    messages.info(request, ("Đã xác nhận nhận đồ. Tổ chức sẽ báo lịch." if accept else "Đã từ chối đề xuất.") if changed
                  else "Đề xuất đã hết hạn, được thu hồi hoặc đã được xử lý.")
    return redirect("needs")


@never_cache
@require_GET
def notifications(request):
    if not request.user.is_authenticated:
        return redirect(f"{reverse('login')}?next={request.path}")
    flows.expire_match_holds()
    items = list(Notification.objects.filter(user=request.user)[:50])
    return page(request, "notifications", "Thông báo", notices=[
        {"id": item.id, "text": item.text, "unread": item.read_at is None,
         "created": timezone.localtime(item.created).strftime("%d/%m/%Y %H:%M")} for item in items])


@require_POST
def read_notifications(request):
    if not request.user.is_authenticated:
        raise Http404
    Notification.objects.filter(user=request.user, read_at__isnull=True).update(read_at=timezone.now())
    return redirect("notifications")


@never_cache
@require_GET
@role_required("staff")
def organization(request):
    flows.expire_match_holds()
    pending = Donation.objects.filter(status=Donation.Status.PENDING).select_related("donor__profile")
    matches = Match.objects.filter(status__in=[Match.Status.PROPOSED, Match.Status.HELD, Match.Status.CONFIRMED,
                                               Match.Status.SCHEDULED]).select_related(
        "donation", "need__receiver__profile", "distribution").order_by("created")
    open_needs = Need.objects.exclude(status=Need.Status.FULFILLED)
    return page(request, "organization", "Bảng điều khiển tổ chức", impact=flows.impact(),
                pending=[{**donation_data(donation), "donor": donation.donor.profile.full_name
                          if hasattr(donation.donor, "profile") else donation.donor.get_username()} for donation in pending],
                matches=[match_data(match) for match in matches], openNeeds=open_needs.count(),
                events=[{"label": KIND_LABELS.get(event.kind, event.kind), "quantity": event.quantity,
                         "at": timezone.localtime(event.created).strftime("%d/%m %H:%M")}
                        for event in LifecycleEvent.objects.all()[:10]])


def staff_action(view):
    @require_POST
    @role_required("staff")
    @wraps(view)
    def inner(request, pk, **kwargs):
        try:
            return view(request, pk, **kwargs)
        except (Donation.DoesNotExist, Match.DoesNotExist, Distribution.DoesNotExist):
            raise Http404
    return inner


@staff_action
def review(request, pk, approve):
    form = ReasonForm(request.POST)
    if not approve and not form.is_valid():
        messages.error(request, "Ghi lý do từ chối.")
    elif flows.review_donation(pk, request.user, approve, form.cleaned_data["reason"] if not approve else ""):
        messages.success(request, "Đã duyệt vào kho." if approve else "Đã từ chối và gửi lý do cho người quyên góp.")
    else:
        messages.info(request, "Quyên góp này đã được xử lý.")
    return redirect("organization")


@staff_action
def match_decision(request, pk, approve):
    changed = flows.approve_match(pk, request.user) if approve else flows.decline_match(pk, request.user)
    messages.info(request, ("Đã giữ kho và báo người nhận." if approve else "Đã bỏ đề xuất.") if changed else "Đề xuất này đã được xử lý.")
    return redirect("organization")


@staff_action
def recall(request, pk):
    if flows.recall_match(pk, request.user):
        messages.success(request, "Đã trả đồ về kho và kiểm tra người chờ tiếp theo.")
    else:
        messages.info(request, "Chỉ có thể thu hồi khi người nhận chưa trả lời.")
    return redirect("organization")


def _schedule(request, pk, action):
    form = ScheduleForm(request.POST)
    if not form.is_valid():
        messages.error(request, errors_of(form))
    else:
        changed = action(pk, request.user, form.cleaned_data["when"], form.cleaned_data["location"])
        messages.info(request, "Đã cập nhật lịch." if changed else "Lịch này đã được xử lý.")
    return redirect("organization")


@staff_action
def schedule(request, pk):
    return _schedule(request, pk, flows.schedule_match)


@staff_action
def reschedule(request, pk):
    return _schedule(request, pk, flows.reschedule)


@staff_action
def handover(request, pk, outcome):
    if outcome == "done":
        if flows.complete_distribution(pk, request.user, request.POST.get("reference", "")):
            messages.success(request, "Đã ghi nhận bàn giao.")
        else:
            messages.error(request, "Chưa ghi bàn giao. Hãy đối chiếu lại mã trên phiếu và kiểm tra trạng thái lịch.")
    else:
        messages.info(request, "Đã hủy lịch." if flows.cancel_distribution(pk, request.user) else "Lịch này đã được xử lý.")
    return redirect("organization")


@require_POST
@role_required("staff")
def match_now(request):
    with transaction.atomic():
        count = len(flows.run_matching())
    messages.info(request, f"Đã tạo {count} đề xuất ghép mới." if count else "Chưa có đề xuất mới.")
    return redirect("organization")
