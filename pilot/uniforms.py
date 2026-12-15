"""Who can see a uniform ticket and when its stock returns to the catalog."""
from django.core.signing import Signer
from django.db.models import Q
from django.utils import timezone
from django.utils.crypto import constant_time_compare

from .models import Reservation


def expire_holds():
    now = timezone.now()
    return Reservation.objects.filter(
        status=Reservation.Status.HELD, expires_at__lte=now,
    ).update(status=Reservation.Status.EXPIRED, handled_at=now)


def visible_to(request):
    # Only a guest's existing browser or an explicit per-ticket recovery can
    # open legacy rows. Neither path silently links the row to an account.
    guest = Q(owner=request.session.get("parent_id")) | Q(pk__in=request.session.get("recovered_uniforms", []))
    allowed = Q(member__isnull=True) & guest
    if request.user.is_authenticated:
        allowed |= Q(member=request.user)
    return Reservation.objects.filter(allowed)


def recovery_key(booking):
    # Never disclose the shared browser UUID or trust the shorter desk code alone.
    if booking.member_id or booking.status != Reservation.Status.HELD:
        return None
    proof = Signer(salt="pilot.uniform.guest").signature(f"{booking.pk}:{booking.owner}:{booking.request_id}")
    return f"{booking.code}.{proof}"


def recover_guest(request, key):
    code, separator, _ = key.partition(".")
    if not separator or len(code) != 10 or len(key) > 80:
        return None
    booking = Reservation.objects.filter(code=code, member__isnull=True, status=Reservation.Status.HELD,
                                         expires_at__gt=timezone.now()).first()
    if not booking or not constant_time_compare(key, recovery_key(booking)):
        return None
    grants = request.session.get("recovered_uniforms", [])
    request.session["recovered_uniforms"] = [booking.pk, *(pk for pk in grants if pk != booking.pk)][:20]
    return booking
