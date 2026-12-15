from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from pilot import closet, flows, uniforms
from pilot.models import ClosetRequest


class Command(BaseCommand):
    help = "Release expired uniform, organization and closet holds; email closet pickup notices."

    def handle(self, *args, **options):
        uniforms.expire_holds()
        flows.expire_match_holds()
        closet.sweep()
        if not settings.CLOSET_EMAIL_ENABLED:
            return
        held = ClosetRequest.objects.filter(status="held").exclude(email="")
        pending = held.exclude(hold_notified=True, reminder_sent=True)
        failures = 0
        for pk in pending.values_list("pk", flat=True).iterator():
            with transaction.atomic():
                row = held.select_for_update(of=("self",)).select_related("shift").filter(pk=pk).first()
                now = timezone.now()
                if not row or closet._over(row, now):
                    continue
                soon = now < row.shift.starts_at <= now + timedelta(hours=1)
                if row.hold_notified and (row.reminder_sent or not soon):
                    continue
                subject = "ReWear · Sắp đến ca nhận áo" if row.hold_notified else "ReWear · Áo đã được giữ cho bạn"
                try:
                    sent = send_mail(subject, f"Ca nhận áo: {row.shift}. Mang theo mã trên phiếu ReWear.",
                                     settings.DEFAULT_FROM_EMAIL, [row.email])
                except (OSError, ValueError):
                    sent = 0
                if sent:
                    row.hold_notified = True
                    row.reminder_sent = soon or now >= row.shift.starts_at
                    row.save(update_fields=["hold_notified", "reminder_sent"])
                else:
                    failures += 1
        if failures:
            raise CommandError(f"Delivery failed for {failures} notices. Retry on the next run.")
