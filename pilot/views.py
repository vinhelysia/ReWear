import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib import messages
from django.db import transaction
from django.db.models import Count, F, Q
from django.shortcuts import get_object_or_404, redirect
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from . import closet, uniforms
from .closet_views import saved_closet_links
from .flow_views import role_required
from .frontend import page, ticket_data
from .models import Intake, Reservation, Uniform
from .throttle import rate_limit


def inventory():
    used = Count("bookings", filter=Q(bookings__status__in=[
        Reservation.Status.HELD, Reservation.Status.COLLECTED,
    ]))
    return Uniform.objects.annotate(available=F("received") - used)


@never_cache
@require_GET
def walkthrough(request):
    # Public rehearsal. No inventory sweep or personal ticket links.
    return page(request, "walkthrough", "Dùng thử tủ áo phỏng vấn", viewer=None, messages=[])


@never_cache
@require_GET
def home(request):
    if "parent_id" not in request.session:
        request.session["parent_id"] = str(uuid.uuid4())
    uniforms.expire_holds()
    # A returned legacy item can still be reserved by its original label.
    stock = inventory().filter(Q(size__in=Uniform.Size.values) | Q(available__gt=0))
    items = list(stock.values("id", "name", "size", "style", "available"))
    for item in items:
        item["requestId"] = str(uuid.uuid4())
    wallet = uniforms.visible_to(request).select_related("uniform").order_by("-created")
    # Keep saved tickets current without aggregating the entire demand board.
    closet.sweep()
    return page(request, "catalog", "Tủ áo phỏng vấn & đồng phục", items=items, holdHours=settings.UNIFORM_HOLD_HOURS,
                wallet=[ticket_data(booking) for booking in wallet],
                hasOpenShift=closet.open_shifts().exists(), saved=saved_closet_links(request))


@require_POST
@rate_limit("public_create")
@transaction.atomic
def reserve(request, pk):
    owner = request.session.get("parent_id")
    if not owner:
        messages.error(request, "Hãy mở danh sách đồng phục trước khi giữ chỗ.")
        return redirect("home")
    try:
        request_id = uuid.UUID(request.POST.get("request_id", ""))
    except ValueError:
        messages.error(request, "Phiên giữ chỗ chưa hợp lệ. Vui lòng thử lại.")
        return redirect("home")
    item = get_object_or_404(Uniform.objects.select_for_update(), pk=pk)
    uniforms.expire_holds()
    previous = uniforms.visible_to(request).filter(request_id=request_id).first()
    if previous:
        return redirect("ticket", code=previous.code)
    if inventory().get(pk=item.pk).available < 1:
        messages.error(request, "Chiếc cuối của cỡ này đã có người giữ. Hãy chọn cỡ khác.")
        return redirect("home")
    booking = Reservation.objects.create(owner=owner, request_id=request_id, uniform=item,
                                         member=request.user if request.user.is_authenticated else None,
                                         expires_at=timezone.now() + timedelta(hours=settings.UNIFORM_HOLD_HOURS))
    return redirect("ticket", code=booking.code)


@never_cache
@require_POST
@rate_limit("public_mutate")
def recover(request):
    uniforms.expire_holds()
    booking = uniforms.recover_guest(request, request.POST.get("recovery_key", "").strip())
    if not booking:
        messages.error(request, "Khóa khôi phục không đúng hoặc phiếu khách đã hết hạn.")
        return redirect("home")
    return redirect("ticket", code=booking.code)


@never_cache
@require_GET
def ticket(request, code):
    uniforms.expire_holds()
    booking = get_object_or_404(uniforms.visible_to(request).select_related("uniform"), code=code)
    return page(request, "ticket", "Phiếu nhận đồ", booking=ticket_data(booking),
                recoveryKey=uniforms.recovery_key(booking))


@require_POST
@rate_limit("public_mutate")
def cancel(request, code):
    uniforms.expire_holds()
    booking = get_object_or_404(uniforms.visible_to(request), code=code)
    Reservation.objects.filter(pk=booking.pk, status=Reservation.Status.HELD).update(
        status=Reservation.Status.RELEASED, handled_at=timezone.now())
    return redirect("ticket", code=code)


@role_required("staff")
@never_cache
def desk(request):
    uniforms.expire_holds()
    booking = None
    if request.method == "POST":
        action = request.POST.get("action")
        if action == "intake":
            item = get_object_or_404(Uniform, pk=request.POST.get("item") if request.POST.get("item", "").isdigit() else 0)
            if item.size not in Uniform.Size.values:
                messages.error(request, "Danh sách cỡ đã thay đổi. Hãy chọn lại cỡ ghi trên nhãn.")
                return redirect("desk")
            qty = request.POST.get("qty", "")
            if qty.isascii() and qty.isdigit() and 1 <= len(qty) <= 3 and int(qty) > 0:
                try:
                    intake_id = uuid.UUID(request.POST.get("request_id", ""))
                except ValueError:
                    messages.error(request, "Mở lại bàn nhận và thử lại.")
                    return redirect("desk")
                with transaction.atomic():
                    _, created = Intake.objects.get_or_create(request_id=intake_id, defaults={
                        "uniform": item, "quantity": int(qty), "counted_by": request.user})
                    if created:
                        Uniform.objects.filter(pk=item.pk).update(received=F("received") + int(qty))
                messages.success(request, f"Đã thêm {int(qty)} chiếc {item} vào kho." if created else "Lượt nhập này đã được ghi.")
            else:
                messages.error(request, "Nhập số lượng từ 1 đến 999.")
            return redirect("desk")
        code = request.POST.get("code", "").strip().upper()
        booking = Reservation.objects.select_related("uniform").filter(code=code).first()
        if not booking:
            messages.error(request, "Không tìm thấy mã phiếu.")
        elif action in ("collect", "release"):
            status = Reservation.Status.COLLECTED if action == "collect" else Reservation.Status.RELEASED
            changed = Reservation.objects.filter(pk=booking.pk, status=Reservation.Status.HELD,
                                                 expires_at__gt=timezone.now()).update(
                status=status, handled_by=request.user, handled_at=timezone.now())
            messages.info(request, status.label if changed else "Phiếu đã được xử lý trước đó.")
            return redirect("desk")
    holds = Reservation.objects.filter(status=Reservation.Status.HELD).select_related("uniform").order_by("created")
    items = Uniform.objects.filter(size__in=Uniform.Size.values).values("id", "name", "size")
    return page(request, "desk", "Bàn giao nhận", booking=ticket_data(booking) if booking else None,
                items=sorted(items, key=lambda item: (item["name"], Uniform.Size.values.index(item["size"]))),
                intakeId=str(uuid.uuid4()),
                holds=[ticket_data(hold) for hold in holds],
                handed=Reservation.objects.filter(status=Reservation.Status.COLLECTED).count())
