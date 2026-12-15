"""Interview closet: queue, holds, expiry, swap, handover.

Rules
- A garment is matched to the longest-waiting request of the same kind and size
  whose chosen pickup shifts have not ended yet. Swapping size keeps the original
  waiting time.
- A hold lasts until the end of the earliest still-open shift the student chose,
  then the garment goes back to the pool and the student back to the queue.
- Holds expire on board reads and allocations. The process_closet_holds
  command also processes expiry when scheduled.
- Lock order is always: item rows, then request rows. A partial unique index
  (one_hold_per_item) backs this up in the database.
"""
from collections import defaultdict, deque

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone

from .flows import normalize_size
from .models import Bag, BagLine, Category, ClosetItem, ClosetRequest, FollowUp, Shift, pickup_code

Req = ClosetRequest.Status
Item = ClosetItem.Status
DEFAULT_SIZES = ["S", "M", "L", "XL"]
SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"]


def size_key(size):
    """S < M < L < XL, then numeric sizes ascending, then anything else alphabetically."""
    if size in SIZE_ORDER:
        return (0, SIZE_ORDER.index(size), "")
    if size.isdigit():
        return (1, int(size), "")
    return (2, 0, size)


def label(kind, size):
    return f"{Category(kind).label} cỡ {size}"


def open_shifts(now=None, *, demo=False):
    return Shift.objects.filter(demo=demo, ends_at__gt=now or timezone.now())


def _lock_pair(request_pk):
    """Lock the request's item first, then the request itself; retry if the item changed in between."""
    for _ in range(3):
        item_id = ClosetRequest.objects.filter(pk=request_pk).values_list("item_id", flat=True).first()
        item = ClosetItem.objects.select_for_update().filter(pk=item_id).first() if item_id else None
        request = ClosetRequest.objects.select_for_update().get(pk=request_pk)
        if request.item_id == item_id:
            return request, item
    raise RuntimeError("closet request kept changing while locking")


def _unhold(request, item, status=Req.WAITING):
    if item:
        ClosetItem.objects.filter(pk=item.pk, status=Item.HELD).update(status=Item.AVAILABLE)
    ClosetRequest.objects.filter(pk=request.pk).update(
        status=status, item=None, code=None, shift=None, hold_expires_at=None,
        **({"email": ""} if status == Req.CANCELLED else {}))


def _over(request, now):
    """A hold ends with its shift, even if the shift was closed or edited after the hold was made."""
    return request.hold_expires_at <= now or (request.shift_id is not None and request.shift.ends_at <= now)


def _release_expired(demo):
    now = timezone.now()
    expired_qs = ClosetRequest.objects.filter(demo=demo, status=Req.HELD).filter(
        Q(hold_expires_at__lte=now) | Q(shift__ends_at__lte=now))
    expired = list(expired_qs.order_by("item_id").values_list("pk", flat=True))
    freed = 0
    for pk in expired:
        request, item = _lock_pair(pk)
        if request.status == Req.HELD and _over(request, now):
            _unhold(request, item)
            freed += 1
    return freed


@transaction.atomic
def sweep(*, demo=False):
    """An expired hold can be the only event that makes a match possible."""
    freed = _release_expired(demo)
    if freed:
        _assign_available(demo)
    return freed


@transaction.atomic
def allocate(*, demo=False):
    _release_expired(demo)
    return _assign_available(demo)


def _assign_available(demo):
    """Keep FIFO order within each garment type, size and inventory."""
    now = timezone.now()
    free = defaultdict(deque)
    items = ClosetItem.objects.select_for_update(of=("self",)).filter(
        bag__demo=demo, status=Item.AVAILABLE).order_by("id")
    for item in items:
        free[item.kind, item.size].append(item)
    if not free:
        return []
    waiting = ClosetRequest.objects.select_for_update().filter(
        demo=demo, status=Req.WAITING).order_by("created", "id").prefetch_related("shifts")
    held = []
    for request in waiting:
        stock = free.get((request.kind, request.size))
        if not stock:
            continue
        shift = next((s for s in request.shifts.all() if s.demo == demo and s.ends_at > now), None)
        if not shift:
            continue
        item = stock.popleft()
        ClosetItem.objects.filter(pk=item.pk).update(status=Item.HELD)
        ClosetRequest.objects.filter(pk=request.pk).update(
            status=Req.HELD, item=item, shift=shift, hold_expires_at=shift.ends_at, code=pickup_code(),
            hold_notified=False, reminder_sent=False)
        held.append(request)
    return held


@transaction.atomic
def submit_request(request_id, name, kind, size, shifts, email="", *, demo=False):
    request, created = ClosetRequest.objects.get_or_create(request_id=request_id, defaults={
        "display_name": name, "email": email if not demo else "", "kind": kind, "size": normalize_size(size), "demo": demo})
    if created:
        request.shifts.set(shifts)
        allocate(demo=demo)
    return ClosetRequest.objects.get(pk=request.pk), created


@transaction.atomic
def receive_bag(bag, staff, counts):
    """Record what was actually counted. counts: list of (kind, size, quantity). Runs once per bag."""
    if not Bag.objects.filter(pk=bag.pk, received_at__isnull=True).update(received_at=timezone.now(), received_by=staff):
        return False
    for kind, size, quantity in counts:
        line, _ = BagLine.objects.get_or_create(bag=bag, kind=kind, size=size)
        BagLine.objects.filter(pk=line.pk).update(received=quantity)
        ClosetItem.objects.bulk_create([ClosetItem(bag=bag, kind=kind, size=size) for _ in range(quantity)])
    allocate(demo=bag.demo)
    return True


@transaction.atomic
def collect(code, staff):
    """Handover. The code works once: the conditional UPDATE is the gate."""
    code = code.strip().upper()
    pk = ClosetRequest.objects.filter(code=code).values_list("pk", flat=True).first()
    if not pk:
        return None
    request, item = _lock_pair(pk)
    if request.status != Req.HELD or not item or request.code != code:
        return False
    now = timezone.now()
    if _over(request, now):
        _unhold(request, item)
        allocate(demo=request.demo)
        return False
    if request.shift.starts_at > now:
        return "early"
    ClosetItem.objects.filter(pk=item.pk).update(status=Item.GIVEN)
    return ClosetRequest.objects.filter(pk=request.pk, status=Req.HELD).update(
        status=Req.RECEIVED, collected_at=timezone.now(), handled_by=staff, code=None, hold_expires_at=None, email="") == 1


@transaction.atomic
def swap(request_pk, new_size, kind=None, *, expected_code=None, wait_if_unavailable=False):
    """Keep an existing hold unless the new size is assigned or the student opts into waiting."""
    request, item = _lock_pair(request_pk)
    if expected_code is not None and request.code != expected_code:
        return False
    if request.status not in (Req.WAITING, Req.HELD):
        return False
    new_size = normalize_size(new_size)
    target_kind = kind or request.kind
    if (target_kind, new_size) == (request.kind, request.size):
        return False
    was_held = request.status == Req.HELD
    if was_held:
        if _over(request, timezone.now()):
            return False
        _unhold(request, item)
    ClosetRequest.objects.filter(pk=request.pk).update(size=new_size, kind=target_kind, swaps=request.swaps + 1)
    allocate(demo=request.demo)
    if was_held and not wait_if_unavailable and not ClosetRequest.objects.filter(pk=request.pk, status=Req.HELD).exists():
        # The board is only a preview: the last item may have gone to an older
        # eligible request. Roll back the entire swap, including any reassignment.
        transaction.set_rollback(True)
        return False
    return True


@transaction.atomic
def update_shifts(request_pk, shifts):
    """Let a waiting student pick new open shifts while keeping their original queue position."""
    request = ClosetRequest.objects.select_for_update().get(pk=request_pk)
    if request.status != Req.WAITING:
        return False
    request.shifts.set(shifts)
    allocate(demo=request.demo)
    return True


@transaction.atomic
def cancel(request_pk):
    request, item = _lock_pair(request_pk)
    if request.status not in (Req.WAITING, Req.HELD):
        return False
    _unhold(request, item, Req.CANCELLED)
    allocate(demo=request.demo)
    return True


def answer_follow_up(request, answer):
    if request.status != Req.RECEIVED:
        return False
    _, created = FollowUp.objects.get_or_create(request=request, defaults={"answer": answer})
    return created


def queue_position(request):
    if request.status != Req.WAITING:
        return None
    ahead = ClosetRequest.objects.filter(demo=request.demo, status=Req.WAITING, kind=request.kind, size=request.size).filter(
        Q(created__lt=request.created) | Q(created=request.created, pk__lt=request.pk)).count()
    return ahead + 1


def board(*, demo=False):
    """Public numbers only: counts per kind and size. No names, no schedules."""
    sweep(demo=demo)
    requests = ClosetRequest.objects.filter(demo=demo)
    items = ClosetItem.objects.filter(bag__demo=demo)
    pending = Bag.objects.filter(demo=demo, received_at__isnull=True)
    counts = {}

    def cell(kind, size):
        return counts.setdefault((kind, size), {
            "kind": kind, "size": size, "waiting": 0, "held": 0, "received": 0, "available": 0, "pledged": 0,
        })

    for size in DEFAULT_SIZES:
        cell(Category.SHIRT, size)
    for row in requests.exclude(status=Req.CANCELLED).values("kind", "size", "status").annotate(n=Count("id")):
        cell(row["kind"], row["size"])[row["status"]] += row["n"]
    for row in items.filter(status=Item.AVAILABLE).values("kind", "size").annotate(n=Count("id")):
        cell(row["kind"], row["size"])["available"] = row["n"]
    for row in BagLine.objects.filter(bag__in=pending, declared__gt=0).values("kind", "size").annotate(n=Sum("declared")):
        cell(row["kind"], row["size"])["pledged"] = row["n"]
    rows = []
    for (kind, size), data in sorted(counts.items(), key=lambda pair: (pair[0][0] != Category.SHIRT, pair[0][0], size_key(pair[0][1]))):
        data["missing"] = max(0, data["waiting"] - data["available"])
        data["netMissing"] = max(0, data["missing"] - data["pledged"])
        data["label"] = label(kind, size)
        rows.append(data)
    totals = {key: sum(row[key] for row in rows) for key in ("waiting", "held", "received", "available", "missing", "pledged", "netMissing")}
    registered = totals["waiting"] + totals["held"] + totals["received"]
    fit_counts = requests.filter(status=Req.RECEIVED).aggregate(
        answered=Count("fits"), yes=Count("pk", filter=Q(fits=True)))
    answers = dict(FollowUp.objects.filter(request__demo=demo).values_list("answer").annotate(n=Count("id")))
    return {
        "rows": rows, "totals": totals, "registered": registered,
        "demo": demo, "pledgedBags": pending.count(),
        "summary": f"{totals['received']} bạn đã nhận · {totals['held']} bạn có áo chờ thử · {totals['missing']} bạn còn thiếu áo",
        "handover": f"Đã trao áo cho {totals['received']} trong {registered} lượt đăng ký" if registered else "",
        "fit": f"{fit_counts['yes']} trong {fit_counts['answered']} bạn phản hồi rằng áo vừa." if fit_counts["answered"] else "Chưa có phản hồi về độ vừa.",
        "given": items.filter(status=Item.GIVEN).count(),
        "followUp": {"worn": answers.get("worn", 0), "answered": sum(answers.values())},
        "shifts": [{"id": shift.id, "label": str(shift), "location": shift.location}
                   for shift in open_shifts(demo=demo).order_by("starts_at")[:6]],
    }
