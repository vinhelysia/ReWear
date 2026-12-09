from django.contrib import admin
from django.http import HttpResponse
from django.urls import path
from . import views

urlpatterns = [
    path("", views.home, name="home"),
    path("giu/<int:pk>/", views.reserve, name="reserve"),
    path("phieu/<str:code>/", views.ticket, name="ticket"),
    path("phieu/<str:code>/huy/", views.cancel, name="cancel"),
    path("ban-nhan/", views.desk, name="desk"),
    path("admin/", admin.site.urls),
    path("health/", lambda request: HttpResponse("ok")),
]
