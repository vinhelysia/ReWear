import json

from django.conf import settings
from django.contrib.messages import get_messages
from django.middleware.csrf import get_token
from django.shortcuts import render


def page(request, screen, title, **data):
    manifest = settings.BASE_DIR / "assets" / "ui" / "manifest.json"
    entry = json.loads(manifest.read_text(encoding="utf-8"))["frontend/main.jsx"]
    return render(request, "pilot/app.html", {
        "title": title,
        "bundle": "ui/" + entry["file"],
        "styles": ["ui/" + name for name in entry.get("css", [])],
        "state": {
            "screen": screen,
            "csrf": get_token(request),
            "messages": [str(message) for message in get_messages(request)],
            **data,
        },
    })


def ticket_data(booking):
    return {
        "code": booking.code,
        "uniform": str(booking.uniform),
        "status": booking.status,
        "label": booking.get_status_display(),
    }
