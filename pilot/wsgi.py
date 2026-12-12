import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "pilot.settings")
application = get_wsgi_application()

from django.conf import settings  # noqa: E402
from whitenoise import WhiteNoise  # noqa: E402

if (settings.WEB_DIST / "index.html").exists():
    application = WhiteNoise(application)
    application.add_files(str(settings.WEB_DIST), prefix="")
