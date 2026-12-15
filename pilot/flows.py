"""State transitions for the donation -> need -> match -> distribution flow.

Held matches are locked before reallocation. Allocation locks verified
donations, then open needs in FIFO order. A conditional UPDATE prevents
repeated clicks or a second device from completing a transition twice.
"""
import re
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from .models import Distribution, Donation, LifecycleEvent, Match, Need, Notification

Status = Match.Status
COMMITTED = (Status.PROPOSED, Status.HELD, Status.CONFIRMED, Status.SCHEDULED, Status.COMPLETED)
# Do not immediately reserve the same donation for the same unanswered need.
REFUSED = (Status.DECLINED, Status.RELEASED, Status.EXPIRED, Status.RECALLED)


def normalize_size(value):
    """Collapse spaces, upper-case, and drop a trailing "cm" after a number so 170, 170cm and 170 cm are one size."""
    size = re.sub(r"\s+", " ", value).strip().upper()
    return re.sub(r"(?<=\d) ?CM\.?$", "", size)


def committed(obj):
    """Quantity already promised from a donation, or claimed by a need."""
    return obj.matches.filter(status__in=COMMITTED).aggregate(total=Sum("quantity"))["total"] or 0


def notify(user, text):
    Notification.objects.create(user=user, text=text[:200])


def record(kind, actor=None, donation=None, need=None, match=None, quantity=0):
    LifecycleEvent.objects.create(kind=kind, actor=actor, donation=donation, need=need, match=match, quantity=quantity)


def _move(model, pk, old, new, **extra):
    return model.objects.filter(pk=pk, status=old).update(status=new, **extra) == 1


@transaction.atomic
def submit_donation(donor, **fields):
    donation, created = Donation.objects.get_or_create(request_id=fields.pop("request_id"),
                                                       defaults={"donor": donor, **fields})
    if created:
        record("donation_submitted", donor, donation=donation, quantity=donation.quantity)
    return donation, created


def submit_need(receiver, **fields):
    with transaction.atomic():
        need, created = Need.objects.get_or_create(request_id=fields.pop("request_id"),
                                                   defaults={"receiver": receiver, **fields})
        if created:
            record("need_opened", receiver, need=need, quantity=need.quantity)
    if created:
        run_matching()
    return need, created


def review_donation(donation_id, actor, approve, reason=""):
    with transaction.atomic():
        donation = Donation.objects.select_for_update().get(pk=donation_id)
        if approve:
            changed = _move(Donation, donation.pk, Donation.Status.PENDING, Donation.Status.VERIFIED,
                            reviewed_by=actor, reviewed_at=timezone.now())
        else:
            changed = _move(Donation, donation.pk, Donation.Status.PENDING, Donation.Status.REJECTED,
                            reviewed_by=actor, reviewed_at=timezone.now(), reject_reason=reason)
        if not changed:
            return False
        if approve:
            notify(donation.donor, f"Đồ quyên góp ({donation}) đã được kiểm tra và vào kho.")
            record("donation_verified", actor, donation=donation, quantity=donation.quantity)
        else:
            notify(donation.donor, f"Đồ quyên góp ({donation}) chưa nhận được. Lý do: {reason}")
            record("donation_rejected", actor, donation=donation)
    if approve:
        run_matching()
    return True


@transaction.atomic
def run_matching():
    _expire_due_holds()
    return _propose_matches()


def _propose_matches():
    """Rule: same category and size; oldest verified stock to oldest unmet need."""
    # These rows keep their keys. Serialize competing allocators, but let
    # handover/event foreign keys take their PostgreSQL KEY SHARE locks.
    donations = list(Donation.objects.select_for_update(no_key=True)
                     .filter(status=Donation.Status.VERIFIED).order_by("created", "id"))
    needs = list(Need.objects.select_for_update(no_key=True)
                 .exclude(status=Need.Status.FULFILLED).order_by("created", "id"))
    if not donations or not needs:
        return []
    don_used = dict(Match.objects.filter(donation__in=donations, status__in=COMMITTED).values_list("donation_id").annotate(total=Sum("quantity")))
    need_used = dict(Match.objects.filter(need__in=needs, status__in=COMMITTED).values_list("need_id").annotate(total=Sum("quantity")))
    refused = set(Match.objects.filter(donation__in=donations, need__in=needs, status__in=REFUSED).values_list("donation_id", "need_id"))
    proposed = []
    for donation in donations:
        free = donation.quantity - don_used.get(donation.pk, 0)
        for need in needs:
            if free <= 0:
                break
            if donation.donor_id == need.receiver_id:
                continue
            if (donation.category, normalize_size(donation.size)) != (need.category, normalize_size(need.size)):
                continue
            if (donation.pk, need.pk) in refused:
                continue
            used = need_used.get(need.pk, 0)
            qty = min(free, need.quantity - used)
            if qty <= 0:
                continue
            match = Match.objects.create(donation=donation, need=need, quantity=qty)
            record("match_proposed", donation=donation, need=need, match=match, quantity=qty)
            free -= qty
            need_used[need.pk] = used + qty
            proposed.append(match)
    return proposed


@transaction.atomic
def approve_match(match_id, actor):
    match = Match.objects.select_for_update(of=("self",)).select_related("need", "donation").get(pk=match_id)
    deadline = timezone.now() + timedelta(hours=settings.MATCH_HOLD_HOURS)
    if not _move(Match, match.pk, Status.PROPOSED, Status.HELD, expires_at=deadline):
        return False
    notify(match.need.receiver, f"{match.reference}: {match.quantity} món ({match.donation}) đang được giữ cho bạn. "
                                f"Xác nhận trước {timezone.localtime(deadline):%H:%M %d/%m/%Y}.")
    record("match_held", actor, match.donation, match.need, match, match.quantity)
    return True


def decline_match(match_id, actor):
    with transaction.atomic():
        match = Match.objects.select_for_update(of=("self",)).select_related("need", "donation").get(pk=match_id)
        if not _move(Match, match.pk, Status.PROPOSED, Status.DECLINED):
            return False
        record("match_declined", actor, match.donation, match.need, match, match.quantity)
    run_matching()
    return True


def _locked_matches():
    return Match.objects.select_for_update(of=("self",)).select_related("need__receiver", "donation")


def _end_hold(match, status, actor=None):
    if not _move(Match, match.pk, Status.HELD, status):
        return False
    record(f"match_{status}", actor, match.donation, match.need, match, match.quantity)
    notify(match.need.receiver, f"{match.reference}: {status.label}. {match.quantity} món được trả về kho. "
                                "Nhu cầu của bạn vẫn được giữ để ghép với lô khác.")
    return True


def _expire_due_holds():
    due = _locked_matches().filter(status=Status.HELD, expires_at__lte=timezone.now()).order_by("pk")
    return sum(_end_hold(match, Status.EXPIRED) for match in due)


@transaction.atomic
def expire_match_holds():
    count = _expire_due_holds()
    if count:
        _propose_matches()
    return count


@transaction.atomic
def recall_match(match_id, actor):
    """Staff may release an unanswered offer, never a confirmed appointment."""
    match = _locked_matches().get(pk=match_id)
    if match.status != Status.HELD or not actor.is_staff:
        return False
    expired = match.expires_at is not None and match.expires_at <= timezone.now()
    _end_hold(match, Status.EXPIRED if expired else Status.RECALLED, None if expired else actor)
    _propose_matches()
    return True


@transaction.atomic
def respond_match(match_id, receiver, accept):
    match = _locked_matches().get(pk=match_id, need__receiver=receiver)
    if match.status != Status.HELD:
        return False
    if match.expires_at is not None and match.expires_at <= timezone.now():
        _end_hold(match, Status.EXPIRED)
        _propose_matches()
        return False
    if not accept:
        _end_hold(match, Status.RELEASED, receiver)
        _propose_matches()
        return True
    if not _move(Match, match.pk, Status.HELD, Status.CONFIRMED, expires_at=None):
        return False
    record("match_confirmed", receiver, match.donation, match.need, match, match.quantity)
    return True


@transaction.atomic
def schedule_match(match_id, actor, when, location):
    match = Match.objects.select_for_update(of=("self",)).select_related("need", "donation").get(pk=match_id)
    if not _move(Match, match.pk, Status.CONFIRMED, Status.SCHEDULED):
        return False
    Distribution.objects.create(match=match, scheduled_at=when, location=location)
    text = f"{match.reference} · Lịch nhận {match.quantity} món ({match.donation}): {timezone.localtime(when):%H:%M %d/%m/%Y} tại {location}."
    notify(match.need.receiver, text)
    notify(match.donation.donor, text)
    record("distribution_scheduled", actor, match.donation, match.need, match, match.quantity)
    return True


def _scheduled(distribution_id):
    distribution = Distribution.objects.select_for_update(of=("self",)).select_related(
        "match__need", "match__donation").get(pk=distribution_id)
    return distribution if distribution.status == Distribution.Status.SCHEDULED else None


@transaction.atomic
def reschedule(distribution_id, actor, when, location):
    distribution = _scheduled(distribution_id)
    if not distribution:
        return False
    Distribution.objects.filter(pk=distribution.pk).update(
        scheduled_at=when, location=location, reschedules=distribution.reschedules + 1)
    match = distribution.match
    text = f"{match.reference} · Lịch nhận đã đổi: {timezone.localtime(when):%H:%M %d/%m/%Y} tại {location}."
    notify(match.need.receiver, text)
    notify(match.donation.donor, text)
    record("distribution_rescheduled", actor, match.donation, match.need, match, match.quantity)
    return True


def cancel_distribution(distribution_id, actor):
    with transaction.atomic():
        match_id = Distribution.objects.filter(pk=distribution_id).values_list("match_id", flat=True).first()
        if not match_id:
            raise Distribution.DoesNotExist
        Match.objects.select_for_update(of=("self",)).get(pk=match_id)
        distribution = _scheduled(distribution_id)
        if not distribution:
            return False
        match = distribution.match
        Distribution.objects.filter(pk=distribution.pk).update(
            status=Distribution.Status.CANCELLED, handled_by=actor, handled_at=timezone.now())
        Match.objects.filter(pk=match.pk).update(status=Status.CANCELLED)
        text = f"Lịch bàn giao {match.quantity} món ({match.donation}) đã bị hủy; đồ được trả về kho."
        notify(match.need.receiver, text)
        notify(match.donation.donor, text)
        record("distribution_cancelled", actor, match.donation, match.need, match, match.quantity)
    run_matching()
    return True


def complete_distribution(distribution_id, actor, reference):
    rematch = False
    with transaction.atomic():
        ids = Distribution.objects.filter(pk=distribution_id).values_list(
            "match_id", "match__donation_id", "match__need_id").first()
        if not ids:
            raise Distribution.DoesNotExist
        match_id, donation_id, need_id = ids
        # Same order as allocation, even when this completes a different
        # portion of the need while another portion is being released.
        Donation.objects.select_for_update(no_key=True).get(pk=donation_id)
        need = Need.objects.select_for_update(no_key=True).get(pk=need_id)
        Match.objects.select_for_update(of=("self",)).get(pk=match_id)
        distribution = _scheduled(distribution_id)
        if not distribution or reference.strip().upper() != distribution.match.reference:
            return False
        match = distribution.match
        Distribution.objects.filter(pk=distribution.pk).update(
            status=Distribution.Status.HANDED_OVER, handled_by=actor, handled_at=timezone.now())
        Match.objects.filter(pk=match.pk).update(status=Status.COMPLETED)
        handed = need.matches.filter(status=Status.COMPLETED).aggregate(total=Sum("quantity"))["total"] or 0
        Need.objects.filter(pk=need.pk).update(
            status=Need.Status.FULFILLED if handed >= need.quantity else Need.Status.PARTIAL)
        notify(need.receiver, f"Bạn đã nhận {match.quantity} món ({match.donation}).")
        notify(match.donation.donor, f"{match.quantity} món bạn quyên góp ({match.donation}) đã đến tay người nhận. Cảm ơn bạn!")
        record("handed_over", actor, match.donation, need, match, match.quantity)
        if handed >= need.quantity:
            record("need_fulfilled", actor, need=need)
        else:
            rematch = True
    if rematch:
        run_matching()
    return True


def impact():
    done = Match.objects.filter(status=Status.COMPLETED)
    return {
        "items": done.aggregate(total=Sum("quantity"))["total"] or 0,
        "handovers": done.count(),
        "verified": Donation.objects.filter(status=Donation.Status.VERIFIED).count(),
        "fulfilled": Need.objects.filter(status=Need.Status.FULFILLED).count(),
    }
