import os
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
ON_RENDER = bool(os.getenv("RENDER"))
DEBUG = not ON_RENDER and os.getenv("DJANGO_DEBUG") == "1"
SECRET_KEY = os.environ.get("SECRET_KEY", "" if ON_RENDER else "development-only-local-key")
if ON_RENDER and not (SECRET_KEY and os.getenv("DATABASE_URL")):
    raise ImproperlyConfigured("Set SECRET_KEY and DATABASE_URL on Render.")
ALLOWED_HOSTS = [os.environ["RENDER_EXTERNAL_HOSTNAME"]] if ON_RENDER else ["localhost", "127.0.0.1", "[::1]"]
DATABASES = {"default": dj_database_url.config(default="sqlite:///" + str(BASE_DIR / "local.sqlite3"))}
if DATABASES["default"]["ENGINE"] == "django.db.backends.postgresql":
    DATABASES["default"]["CONN_MAX_AGE"] = 60
    DATABASES["default"]["CONN_HEALTH_CHECKS"] = True
if ON_RENDER and DATABASES["default"]["ENGINE"] != "django.db.backends.postgresql":
    raise ImproperlyConfigured("The pilot requires PostgreSQL on Render.")
if ON_RENDER:
    DATABASES["default"].setdefault("OPTIONS", {})["sslmode"] = "require"
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
RATE_LIMITS = {
    "auth": (12, 60),
    "public_create": (15, 60),
    "public_mutate": (25, 60),
}
ROOT_URLCONF = "pilot.urls"
WSGI_APPLICATION = "pilot.wsgi.application"
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles", "pilot",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware", "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware", "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware", "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware", "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True,
              "OPTIONS": {"context_processors": [
                  "django.template.context_processors.request", "django.contrib.auth.context_processors.auth",
                  "django.contrib.messages.context_processors.messages",
              ]}}]
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [BASE_DIR / "assets"]
LANGUAGE_CODE = "vi"
TIME_ZONE = "Asia/Ho_Chi_Minh"
USE_TZ = True
# Clocks start when a uniform is reserved or a proposed match is approved.
UNIFORM_HOLD_HOURS = 72
MATCH_HOLD_HOURS = 72
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https") if ON_RENDER else None
SECURE_SSL_REDIRECT = ON_RENDER
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = ON_RENDER
SECURE_HSTS_SECONDS = 31536000 if ON_RENDER else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = ON_RENDER
SECURE_HSTS_PRELOAD = ON_RENDER
SECURE_REFERRER_POLICY = "same-origin"

EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "1") == "1"
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "")
EMAIL_TIMEOUT = 10
CLOSET_EMAIL_ENABLED = bool(EMAIL_HOST and DEFAULT_FROM_EMAIL)
