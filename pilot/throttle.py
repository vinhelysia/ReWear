"""Lightweight per-IP POST rate limiting backed by Django's cache."""
import time
from functools import wraps

from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse


def client_ip(request):
    """Use Render's proxy header only in production; trust REMOTE_ADDR locally."""
    if getattr(settings, "ON_RENDER", False):
        forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
        if forwarded:
            first = forwarded.split(",")[0].strip()
            if first:
                return first
    return request.META.get("REMOTE_ADDR", "127.0.0.1") or "127.0.0.1"


def rate_limit(bucket):
    """Reject bursts of unauthenticated/non-staff POST requests with HTTP 429."""
    def decorate(view):
        @wraps(view)
        def inner(request, *args, **kwargs):
            if request.method != "POST" or (request.user.is_authenticated and request.user.is_staff):
                return view(request, *args, **kwargs)
            limits = getattr(settings, "RATE_LIMITS", {})
            limit, window = limits.get(bucket, (20, 60))
            key = f"rl:{bucket}:{client_ip(request)}"
            now = time.monotonic()
            record = cache.get(key)
            if record is None or record[1] <= now:
                cache.set(key, (1, now + window), timeout=window)
            else:
                count, expires_at = record
                if count >= limit:
                    retry_after = max(1, int(expires_at - now) + 1)
                    return HttpResponse(
                        "Bạn thao tác quá nhanh. Vui lòng đợi một chút rồi thử lại.",
                        status=429,
                        headers={"Retry-After": str(retry_after)},
                    )
                cache.set(key, (count + 1, expires_at), timeout=max(1, int(expires_at - now) + 1))
            return view(request, *args, **kwargs)
        return inner
    return decorate
