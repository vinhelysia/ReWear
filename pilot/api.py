"""JSON API for apps/web, mounted at /api/v1.

Session-cookie auth with Django's CSRF (cookie csrftoken, header X-CSRFToken).
Roles come from the same state the legacy screens use: staff are ORGANIZATION,
everyone else picks DONOR or RECEIVER per session (member_activity).
"""
import hashlib
import json
from functools import wraps

from django.conf import settings
from django.contrib.auth import get_user_model, login, logout
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.http import Http404, JsonResponse
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from . import flows
from .frontend import active_activity
from .models import Match, Need, Profile

ROLE_OF = {"donor": "DONOR", "receiver": "RECEIVER", "organization": "ORGANIZATION"}
ACTIVITY_OF = {"DONOR": "donor", "RECEIVER": "receiver"}
THROTTLE = {"login": (10, 300), "register": (5, 3600), "reset": (5, 3600)}


class ApiError(Exception):
    def __init__(self, status, code, message=""):
        self.status, self.code, self.message = status, code, message


def error(status, code, message=""):
    return JsonResponse({"ok": False, "code": code, "message": message}, status=status)


def client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return forwarded.split(",")[-1].strip() if forwarded and settings.ON_RENDER else request.META.get("REMOTE_ADDR", "")


def throttled(request, bucket):
    limit, window = THROTTLE[bucket]
    key = f"api-throttle:{bucket}:{client_ip(request)}"
    cache.add(key, 0, window)
    try:
        return cache.incr(key) > limit
    except ValueError:
        return False


def api(view):
    """Turn ApiError into JSON, and never cache an API answer."""
    @wraps(view)
    @never_cache
    def inner(request, *args, **kwargs):
        try:
            return view(request, *args, **kwargs)
        except ApiError as failure:
            return error(failure.status, failure.code, failure.message)
        except (Http404, ObjectDoesNotExist):
            return error(404, "NOT_FOUND")
    return inner


def member_required(view):
    @wraps(view)
    def inner(request, *args, **kwargs):
        if not request.user.is_authenticated:
            raise ApiError(401, "UNAUTHENTICATED")
        return view(request, *args, **kwargs)
    return inner


def body(request):
    try:
        data = json.loads(request.body or b"{}")
    except ValueError:
        raise ApiError(400, "INVALID_JSON")
    if not isinstance(data, dict):
        raise ApiError(400, "INVALID_JSON")
    return data


def text(data, key, limit):
    value = data.get(key, "")
    if not isinstance(value, str) or len(value) > limit:
        raise ApiError(400, "INVALID", key)
    return value.strip()


def session_of(request):
    user = request.user
    profile = getattr(user, "profile", None)
    role = ROLE_OF.get(active_activity(request))
    return {"id": str(user.pk), "name": profile.full_name if profile else user.get_username(),
            "email": user.email or user.get_username(), "role": role}


ok = lambda: JsonResponse({"ok": True})


@api
@require_GET
@ensure_csrf_cookie
def me(request):
    if not request.user.is_authenticated:
        raise ApiError(401, "UNAUTHENTICATED")
    return JsonResponse(session_of(request))


@api
@require_POST
def register(request):
    if throttled(request, "register"):
        raise ApiError(429, "THROTTLED")
    data = body(request)
    email, password, name = text(data, "email", 254).lower(), data.get("password", ""), text(data, "fullName", 80)
    try:
        validate_email(email)
        if not name or not isinstance(password, str):
            raise ValidationError("incomplete")
        validate_password(password)
    except ValidationError:
        raise ApiError(400, "INVALID")
    User = get_user_model()
    try:
        with transaction.atomic():
            if User.objects.filter(username__iexact=email).exists():
                raise IntegrityError
            user = User.objects.create_user(username=email, email=email, password=password)
            Profile.objects.create(user=user, full_name=name)
    except IntegrityError:
        raise ApiError(400, "INVALID")
    login(request, user)
    request.session["member_activity"] = ""
    return ok()


@api
@require_POST
def sign_in(request):
    if throttled(request, "login"):
        raise ApiError(429, "THROTTLED")
    data = body(request)
    name, password = text(data, "email", 254), data.get("password", "")
    if not name or not isinstance(password, str):
        raise ApiError(401, "BAD_CREDENTIALS")
    user = get_user_model().objects.filter(username__iexact=name).first()
    if not user or not user.check_password(password):
        if not user:
            make_password(password)  # spend the same hashing time as a real account
        raise ApiError(401, "BAD_CREDENTIALS")
    if not user.is_active:
        raise ApiError(403, "ACCOUNT_DISABLED")
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    if not user.is_staff:
        request.session["member_activity"] = ""
    return ok()


@api
@require_POST
def sign_out(request):
    logout(request)
    return ok()


@api
@require_POST
@member_required
def choose_activity(request):
    if request.user.is_staff:
        raise ApiError(403, "FORBIDDEN")
    activity = ACTIVITY_OF.get(body(request).get("activity"))
    if not activity:
        raise ApiError(400, "INVALID")
    request.session["member_activity"] = activity
    return ok()


@api
@require_POST
@member_required
def update_profile(request):
    name = text(body(request), "name", 80)
    if not name:
        raise ApiError(400, "INVALID")
    Profile.objects.update_or_create(user=request.user, defaults={"full_name": name})
    return ok()


@api
@require_POST
def forgot_password(request):
    if throttled(request, "reset"):
        raise ApiError(429, "THROTTLED")
    email = text(body(request), "email", 254).lower()
    user = get_user_model().objects.filter(is_active=True, is_staff=False, email__iexact=email).first() if email else None
    if user and settings.CLOSET_EMAIL_ENABLED:
        token = urlsafe_base64_encode(force_bytes(user.pk)) + "." + default_token_generator.make_token(user)
        link = f"{settings.SITE_URL}/reset-password?token={token}" if settings.SITE_URL else token
        try:
            send_mail("ReWear · Đặt lại mật khẩu", f"Mở liên kết để đặt mật khẩu mới: {link}\nLiên kết hết hạn sau vài giờ.",
                      settings.DEFAULT_FROM_EMAIL, [user.email])
        except OSError:
            pass
    return ok()  # same answer whether or not the address exists


@api
@require_POST
def reset_password(request):
    if throttled(request, "reset"):
        raise ApiError(429, "THROTTLED")
    data = body(request)
    token, password = text(data, "token", 200), data.get("password", "")
    try:
        encoded, _, check = token.partition(".")
        user = get_user_model().objects.get(pk=force_str(urlsafe_base64_decode(encoded)), is_active=True, is_staff=False)
    except (ValueError, TypeError, OverflowError, get_user_model().DoesNotExist):
        raise ApiError(400, "INVALID_TOKEN")
    if not check or not default_token_generator.check_token(user, check) or not isinstance(password, str):
        raise ApiError(400, "INVALID_TOKEN")
    try:
        validate_password(password, user)
    except ValidationError:
        raise ApiError(400, "INVALID")
    user.set_password(password)
    user.save(update_fields=["password"])
    return ok()


def notice(row):
    return {"id": str(row.pk), "title": row.text, "createdAt": row.created.isoformat(),
            "readAt": row.read_at.isoformat() if row.read_at else None}


@api
@require_GET
@member_required
def notifications(request):
    return JsonResponse([notice(row) for row in request.user.notifications.all()[:100]], safe=False)


@api
@require_POST
@member_required
def read_notification(request, pk):
    changed = request.user.notifications.filter(pk=pk, read_at__isnull=True).update(read_at=timezone.now())
    if not changed and not request.user.notifications.filter(pk=pk).exists():
        raise Http404
    return ok()


@api
@require_POST
@member_required
def read_all_notifications(request):
    request.user.notifications.filter(read_at__isnull=True).update(read_at=timezone.now())
    return ok()


def demand_id(category, size):
    return hashlib.sha256(f"{category}|{size}".encode()).hexdigest()[:16]


@api
@require_GET
def community_needs(request):
    """Open needs folded by category and size. No receiver appears anywhere in the answer."""
    handed = {row["need"]: row["total"] for row in Match.objects.filter(status=Match.Status.COMPLETED)
              .values("need").annotate(total=Sum("quantity")).values("need", "total")}
    rows = {}
    for need in Need.objects.exclude(status=Need.Status.FULFILLED):
        row = rows.setdefault(flows.demand_key(need), {"category": need.get_category_display(), "size": flows.normalize_size(need.size),
                                                       "quantity": 0, "fulfilled": 0})
        row["quantity"] += need.quantity
        row["fulfilled"] += min(handed.get(need.pk, 0), need.quantity)
    return JsonResponse([{"id": demand_id(*key), **row} for key, row in sorted(rows.items()) if row["fulfilled"] < row["quantity"]],
                        safe=False)


@api
@require_GET
def public_impact(request):
    done = Match.objects.filter(status=Match.Status.COMPLETED)
    return JsonResponse({
        "items": done.aggregate(total=Sum("quantity"))["total"] or 0,
        "handovers": done.count(),
        "fulfilled": Need.objects.filter(status=Need.Status.FULFILLED).count(),
        "beneficiaries": done.values("need__receiver").distinct().count(),
    })


@api
@require_GET
@member_required
def donor_impact(request):
    done = Match.objects.filter(status=Match.Status.COMPLETED, donation__donor=request.user)
    return JsonResponse({"items": done.aggregate(total=Sum("quantity"))["total"] or 0, "handovers": done.count()})
