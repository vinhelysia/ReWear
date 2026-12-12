"""Serves the built apps/web single-page app. Real files (assets, sw.js, icons) are
handled by WhiteNoise in wsgi.py; this view only answers the app's own routes with index.html."""
from django.conf import settings
from django.http import Http404, HttpResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

PAGES = (r"about|how-it-works|community-needs(?:/[^/]+)?|login|register|activities|forgot-password|reset-password"
         r"|privacy|terms|profile|settings|logout|notifications|403|design-system"
         r"|donor/.+|receiver/.+|organization/.+")
ROUTES = rf"^(?:{PAGES})?/?$"


@never_cache
@require_GET
def index(request, *args, **kwargs):
    try:
        html = (settings.WEB_DIST / "index.html").read_bytes()
    except FileNotFoundError:
        raise Http404("apps/web is not built: run npm run build:web")
    return HttpResponse(html, content_type="text/html; charset=utf-8")
