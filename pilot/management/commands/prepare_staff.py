import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Provision the pilot desk login from its Render environment secret."

    def handle(self, *args, **options):
        password = os.environ.get("VOLUNTEER_PASSWORD", "")
        if len(password) < 16:
            raise CommandError("Set VOLUNTEER_PASSWORD to at least 16 characters.")
        User = get_user_model()
        staff, created = User.objects.get_or_create(username="volunteer", defaults={"is_staff": True})
        if not staff.is_staff or not staff.is_active or staff.is_superuser:
            raise CommandError("The volunteer account conflicts with the pilot staff account.")
        if created or not staff.check_password(password):
            staff.set_password(password)
            staff.save(update_fields=["password"])
