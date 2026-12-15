import json

from django.conf import settings
from django.contrib.messages import get_messages
from django.middleware.csrf import get_token
from django.shortcuts import render
from django.utils import timezone


def active_activity(request):
    if request.user.is_staff:
        return "organization"
    return request.session.get("member_activity", getattr(getattr(request.user, "profile", None), "role", ""))


def viewer(request):
    user = request.user
    if not user.is_authenticated:
        return None
    profile = getattr(user, "profile", None)
    return {"name": profile.full_name if profile else user.get_username(),
            "role": active_activity(request),
            "unread": user.notifications.filter(read_at__isnull=True).count()}


_MANIFEST_CACHE = None


def _entry():
    global _MANIFEST_CACHE
    if _MANIFEST_CACHE is None or settings.DEBUG:
        manifest = settings.BASE_DIR / "assets" / "ui" / "manifest.json"
        if not manifest.exists():
            raise RuntimeError("Run 'npm run build' to generate assets/ui/manifest.json")
        _MANIFEST_CACHE = json.loads(manifest.read_text(encoding="utf-8"))
    return _MANIFEST_CACHE["frontend/main.jsx"]


def page(request, screen, title, **data):
    entry = _entry()
    return render(request, "pilot/app.html", {
        "title": title,
        "bundle": "ui/" + entry["file"],
        "styles": ["ui/" + name for name in entry.get("css", [])],
        "state": {
            "screen": screen,
            "viewer": viewer(request),
            "csrf": get_token(request),
            "messages": [str(message) for message in get_messages(request)],
            **data,
        },
    })


def ticket_data(booking):
    return {
        "code": booking.code,
        "guest": booking.member_id is None,
        "until": timezone.localtime(booking.expires_at).strftime("%H:%M %d/%m/%Y")
        if booking.status == booking.Status.HELD and booking.expires_at else None,
        "uniform": str(booking.uniform),
        "status": booking.status,
        "label": booking.get_status_display(),
    }
