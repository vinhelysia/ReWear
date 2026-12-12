"""Workflow endpoints of /api/v1: donations, needs, matches, distributions, verification.

Thin JSON layer over pilot.flows, so every transition keeps the locking and
conditional-UPDATE rules the legacy screens already rely on. What the models
cannot hold yet answers 422 (drafts, photos, partial verification, need
editing and cancelling, priority) instead of being dropped without a word.
"""
import hashlib
import json
import uuid
from functools import wraps

from django.core.exceptions import ObjectDoesNotExist
from django.db import IntegrityError, transaction
from django.db.models import Q, Sum
from django.http import Http404, JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.http import require_POST

from . import flows
from .api import ApiError, api, body, demand_id, member_required, text
from .frontend import active_activity
from .models import ApiReceipt, Distribution, Donation, Match, Need

ROLE_OF = {"donor": "DONOR", "receiver": "RECEIVER"}
CONDITION_IN = {"NEW": "like_new", "GOOD": "good", "WORN": "fair"}
CONDITION_OUT = {value: key for key, value in CONDITION_IN.items()}
MATCH_OUT = {"proposed": "SUGGESTED", "held": "APPROVED", "confirmed": "CONFIRMED", "scheduled": "CONFIRMED",
             "completed": "COMPLETED", "declined": "REJECTED", "released": "CANCELLED", "cancelled": "CANCELLED"}
NEED_OUT = {"open": "OPEN", "partially_fulfilled": "PARTIALLY_FULFILLED", "fulfilled": "FULFILLED"}
DONATION_OUT = {"pending_verification": "PENDING", "verified": "APPROVED", "rejected": "REJECTED"}
RESERVED = (Match.Status.HELD, Match.Status.CONFIRMED, Match.Status.SCHEDULED)
EXPLANATION = ["Loại trang phục và kích thước phù hợp.", "Lô đồ đã qua kiểm tra thực tế."]
INSPECTION_TEXT = {"category": 80, "group": 40, "size": 15, "notes": 600, "storage": 120}


def role_of(request):
    user = request.user
    return "ORGANIZATION" if user.is_staff else ROLE_OF.get(active_activity(request))


def require(request, *roles):
    if role_of(request) not in roles:
        raise ApiError(403, "FORBIDDEN")


def ref(kind, pk):
    return hashlib.sha256(f"{kind}:{pk}".encode()).hexdigest()[:16]


def number(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        raise Http404


def drop_empty(row):
    return {key: value for key, value in row.items() if value not in (None, "", [])}


def payload(request):
    if request.content_type.startswith("multipart/"):
        if request.FILES:
            raise ApiError(422, "PHOTOS_UNSUPPORTED", "Máy chủ chưa lưu ảnh. Gửi lại không kèm ảnh.")
        try:
            data = json.loads(request.POST.get("metadata", "{}"))
        except ValueError:
            raise ApiError(400, "INVALID_JSON")
        if not isinstance(data, dict):
            raise ApiError(400, "INVALID_JSON")
        return data
    return body(request)


def command(*roles):
    """A POST that changes state. Replays the stored answer when the browser retries with the same Idempotency-Key."""
    def decorate(view):
        def inner(request, *args, **kwargs):
            require(request, *roles)
            key, path = request.headers.get("Idempotency-Key", "")[:64], request.path[:120]
            if key:
                receipt = ApiReceipt.objects.filter(user=request.user, key=key, path=path).first()
                if receipt:
                    return JsonResponse(receipt.answer)
            try:
                with transaction.atomic():
                    answer = view(request, *args, **kwargs)
                    if key:
                        ApiReceipt.objects.create(user=request.user, key=key, path=path, answer=answer)
            except IntegrityError:
                receipt = ApiReceipt.objects.filter(user=request.user, key=key, path=path).first()
                if not receipt:
                    raise
                return JsonResponse(receipt.answer)
            return JsonResponse(answer)
        return api(require_POST(member_required(wraps(view)(inner))))
    return decorate


def settled(changed):
    if not changed:
        raise ApiError(409, "CONFLICT")
    return {"ok": True}


def by_method(**handlers):
    @api
    def view(request, *args, **kwargs):
        if not request.user.is_authenticated:
            raise ApiError(401, "UNAUTHENTICATED")
        handler = handlers.get(request.method)
        if not handler:
            raise ApiError(405, "METHOD_NOT_ALLOWED")
        return handler(request, *args, **kwargs)
    return view


@api
def unsupported(request, *args, **kwargs):
    raise ApiError(422, "UNSUPPORTED", "Máy chủ chưa hỗ trợ thao tác này.")


def garment(data):
    category = flows.canonical_category(text(data, "category", 80))
    size = flows.normalize_size(text(data, "size", 15))
    quantity = data.get("quantity")
    if not category or not size or isinstance(quantity, bool) or not isinstance(quantity, int) or not 1 <= quantity <= 999:
        raise ApiError(400, "INVALID")
    return {"category": category, "size": size, "quantity": quantity, "group": text(data, "group", 40)}


def donation_fields(data):
    condition = data.get("condition") or "GOOD"
    if condition not in CONDITION_IN:
        raise ApiError(400, "INVALID", "condition")
    return {**garment(data), "condition": CONDITION_IN[condition], "title": text(data, "title", 100),
            "note": text(data, "description", 600)}


def need_fields(data):
    parts = [text(data, "notes", 600), text(data, "requirements", 600), text(data, "area", 600)]
    labels = ["", "Yêu cầu: ", "Khu vực: "]
    note = "\n".join(label + part for label, part in zip(labels, parts) if part)
    return {**garment(data), "note": note}


@command("DONOR")
def donate(request):
    data = payload(request)
    if data.get("submitNow") is not True:
        raise ApiError(422, "DRAFTS_UNSUPPORTED", "Máy chủ chưa lưu bản nháp. Gửi quyên góp ngay.")
    extra = data.get("additional") or []
    if not isinstance(extra, list) or len(extra) > 19 or not all(isinstance(line, dict) for line in extra):
        raise ApiError(400, "INVALID", "additional")
    key = request.headers.get("Idempotency-Key") or str(uuid.uuid4())
    lines = [donation_fields(line) for line in [data, *extra]]
    target = data.get("targetedNeedId")
    if target:
        open_needs = Need.objects.exclude(status=Need.Status.FULFILLED)
        if target not in {demand_id(*flows.demand_key(need)) for need in open_needs}:
            raise ApiError(409, "TARGET_CHANGED")
    first = None
    for index, fields in enumerate(lines):
        donation, _ = flows.submit_donation(
            request.user, request_id=uuid.uuid5(uuid.NAMESPACE_URL, f"donation:{request.user.pk}:{key}:{index}"), **fields)
        first = first or donation
    return {"ok": True, "id": str(first.pk)}


@command("ORGANIZATION")
def approve_donation(request, pk):
    data = payload(request)
    donation = Donation.objects.filter(pk=number(pk)).first()
    if not donation:
        raise Http404
    if data.get("verifiedQuantity") != donation.quantity:
        raise ApiError(422, "PARTIAL_UNSUPPORTED", "Máy chủ chỉ duyệt đủ số lượng đã khai.")
    check = data.get("inspection")
    if not isinstance(check, dict) or check.get("physical") is not True or check.get("condition") not in CONDITION_IN:
        raise ApiError(400, "INVALID", "inspection")
    kept = {"physical": True, "condition": check["condition"],
            **{field: text(check, field, limit) for field, limit in INSPECTION_TEXT.items()}}
    if not kept["category"] or not kept["size"] or not kept["storage"]:
        raise ApiError(400, "INVALID", "inspection")
    Donation.objects.filter(pk=donation.pk, status=Donation.Status.PENDING).update(
        inspection=kept, category=flows.canonical_category(kept["category"]), size=flows.normalize_size(kept["size"]),
        group=kept["group"], condition=CONDITION_IN[kept["condition"]])
    return settled(flows.review_donation(donation.pk, request.user, True))


@command("ORGANIZATION")
def reject_donation(request, pk):
    reason = text(payload(request), "reason", 200)
    if not reason:
        raise ApiError(400, "INVALID", "reason")
    return settled(flows.review_donation(number(pk), request.user, False, reason))


@command("RECEIVER")
def create_need(request):
    data = payload(request)
    key = request.headers.get("Idempotency-Key") or str(uuid.uuid4())
    need, _ = flows.submit_need(request.user, request_id=uuid.uuid5(uuid.NAMESPACE_URL, f"need:{request.user.pk}:{key}"),
                                **need_fields(data))
    return {"ok": True, "id": str(need.pk)}


@command("ORGANIZATION")
def generate_matches(request):
    flows.run_matching()
    return {"ok": True}


@command("ORGANIZATION")
def approve_match(request, pk):
    return settled(flows.approve_match(number(pk), request.user))


@command("ORGANIZATION")
def reject_match(request, pk):
    return settled(flows.decline_match(number(pk), request.user))


@command("RECEIVER")
def confirm_match(request, pk):
    return settled(flows.respond_match(number(pk), request.user, True))


@command("RECEIVER")
def refuse_match(request, pk):
    return settled(flows.respond_match(number(pk), request.user, False))


def appointment(data):
    when = parse_datetime(text(data, "scheduledAt", 40))
    location = text(data, "pickupLocation" if "pickupLocation" in data else "location", 120)
    if not when or when.tzinfo is None or when <= timezone.now() or not location:
        raise ApiError(400, "INVALID", "scheduledAt")
    return when, location, text(data, "instructions", 600)


@command("ORGANIZATION")
def schedule(request):
    data = payload(request)
    when, location, instructions = appointment(data)
    match_id = number(data.get("matchId"))
    settled(flows.schedule_match(match_id, request.user, when, location))
    row = Distribution.objects.get(match_id=match_id)
    Distribution.objects.filter(pk=row.pk).update(instructions=instructions)
    return {"ok": True, "id": str(row.pk)}


@command("ORGANIZATION")
def reschedule(request, pk):
    when, location, instructions = appointment(payload(request))
    settled(flows.reschedule(number(pk), request.user, when, location))
    Distribution.objects.filter(pk=number(pk)).update(instructions=instructions)
    return {"ok": True}


@command("ORGANIZATION")
def complete(request, pk):
    return settled(flows.complete_distribution(number(pk), request.user))


@command("ORGANIZATION")
def cancel_distribution(request, pk):
    if str(pk).startswith("pending-"):
        raise ApiError(409, "CONFLICT", "Chưa có lịch để hủy.")
    return settled(flows.cancel_distribution(number(pk), request.user))


def donations_qs():
    return Donation.objects.annotate(
        reserved=Sum("matches__quantity", filter=Q(matches__status__in=RESERVED)),
        distributed=Sum("matches__quantity", filter=Q(matches__status=Match.Status.COMPLETED)))


def needs_qs():
    return Need.objects.annotate(handed=Sum("matches__quantity", filter=Q(matches__status=Match.Status.COMPLETED)))


def donation_row(donation, org):
    approved = donation.status == Donation.Status.VERIFIED
    return drop_empty({
        "id": str(donation.pk), "category": donation.get_category_display(), "size": donation.size,
        "quantity": donation.quantity, "group": donation.group, "title": donation.title,
        "description": donation.note, "condition": CONDITION_OUT.get(donation.condition),
        "status": DONATION_OUT[donation.status], "verifiedQuantity": donation.quantity if approved else 0,
        "reason": donation.reject_reason, "createdAt": donation.created.isoformat(), "inspection": donation.inspection,
        "reserved": donation.reserved or 0, "distributed": donation.distributed or 0,
        "donorRef": ref("donor", donation.donor_id) if org else None})


def need_row(need, org):
    handed = min(need.handed or 0, need.quantity)
    return drop_empty({
        "id": str(need.pk), "category": need.get_category_display(), "size": need.size, "quantity": need.quantity,
        "group": need.group, "notes": need.note, "fulfilled": handed, "status": NEED_OUT[need.status],
        "createdAt": need.created.isoformat(), "receiverRef": ref("receiver", need.receiver_id) if org else None})


def match_row(match):
    return drop_empty({
        "id": str(match.pk), "donationId": str(match.donation_id), "needId": str(match.need_id),
        "category": match.need.get_category_display(), "size": match.need.size, "quantity": match.quantity,
        "condition": CONDITION_OUT.get(match.donation.condition), "explanation": EXPLANATION,
        "status": MATCH_OUT[match.status]})


def distribution_row(row):
    if isinstance(row, Match):
        return {"id": f"pending-{row.pk}", "matchId": str(row.pk), "quantity": row.quantity, "location": "", "status": "PENDING"}
    status = {"scheduled": "RESCHEDULED" if row.reschedules else "SCHEDULED", "handed_over": "COMPLETED",
              "cancelled": "CANCELLED"}[row.status]
    return drop_empty({
        "id": str(row.pk), "matchId": str(row.match_id), "quantity": row.match.quantity, "location": row.location or "",
        "scheduledAt": row.scheduled_at.isoformat(), "instructions": row.instructions, "status": status,
        "completedAt": row.handled_at.isoformat() if row.status == "handed_over" and row.handled_at else None})


def list_donations(request):
    require(request, "DONOR", "ORGANIZATION")
    rows = donations_qs() if request.user.is_staff else donations_qs().filter(donor=request.user)
    return JsonResponse([donation_row(row, request.user.is_staff) for row in rows], safe=False)


def list_needs(request):
    require(request, "RECEIVER", "ORGANIZATION")
    rows = needs_qs() if request.user.is_staff else needs_qs().filter(receiver=request.user)
    return JsonResponse([need_row(row, request.user.is_staff) for row in rows], safe=False)


def scoped_matches(request):
    require(request, "RECEIVER", "ORGANIZATION")
    rows = Match.objects.select_related("donation", "need")
    if request.user.is_staff:
        return rows
    # A receiver hears about a match only once the club has held the stock for them.
    return rows.filter(need__receiver=request.user).exclude(status__in=(Match.Status.PROPOSED, Match.Status.DECLINED))


def list_matches(request):
    return JsonResponse([match_row(row) for row in scoped_matches(request)], safe=False)


def list_distributions(request):
    matches = scoped_matches(request)
    real = Distribution.objects.select_related("match").filter(match__in=matches)
    waiting = matches.filter(status=Match.Status.CONFIRMED)
    return JsonResponse([distribution_row(row) for row in [*waiting, *real]], safe=False)


def donation_detail(request, pk):
    require(request, "DONOR", "ORGANIZATION")
    rows = donations_qs() if request.user.is_staff else donations_qs().filter(donor=request.user)
    row = rows.filter(pk=number(pk)).first()
    if not row:
        raise Http404
    return JsonResponse(donation_row(row, request.user.is_staff))


def need_detail(request, pk):
    require(request, "RECEIVER", "ORGANIZATION")
    rows = needs_qs() if request.user.is_staff else needs_qs().filter(receiver=request.user)
    row = rows.filter(pk=number(pk)).first()
    if not row:
        raise Http404
    return JsonResponse(need_row(row, request.user.is_staff))


donations = by_method(GET=list_donations, POST=lambda request: donate(request))
needs = by_method(GET=list_needs, POST=lambda request: create_need(request))
donation_one = by_method(GET=donation_detail, PATCH=lambda request, pk: unsupported(request))
need_one = by_method(GET=need_detail, PATCH=lambda request, pk: unsupported(request))
matches = by_method(GET=list_matches)
distributions = by_method(GET=list_distributions, POST=lambda request: schedule(request))
