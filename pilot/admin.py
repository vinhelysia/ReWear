from django.contrib import admin
from .models import Uniform

@admin.register(Uniform)
class UniformAdmin(admin.ModelAdmin):
    list_display = ("name", "size", "received")
    readonly_fields = ("received",)
