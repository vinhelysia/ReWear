from datetime import datetime

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from pilot.models import Bag, ClosetItem, ClosetRequest, Shift


def purge(before):
    """Delete interview-closet rows created before the cutoff and return the counts.

    Follow-up answers go with their ticket. Rows after the cutoff are never touched, so leaving the command in a start script is harmless.
    Anything still referenced by a newer row is kept: a garment held for a newer ticket, or a bag
    that still owns a newer garment.
    """
    with transaction.atomic():
        counts = {}
        counts["tickets"] = ClosetRequest.objects.filter(created__lt=before).delete()[1].get("pilot.ClosetRequest", 0)
        counts["garments"] = ClosetItem.objects.filter(created__lt=before, requests__isnull=True).delete()[1].get("pilot.ClosetItem", 0)
        counts["bags"] = Bag.objects.filter(created__lt=before, items__isnull=True).delete()[1].get("pilot.Bag", 0)
        counts["shifts"] = Shift.objects.filter(ends_at__lt=before, requests__isnull=True, holds__isnull=True).delete()[1].get("pilot.Shift", 0)
        return counts


class Command(BaseCommand):
    help = "Delete interview-closet tickets, garments, bags and ended shifts created before a cutoff (test data cleanup)."

    def add_arguments(self, parser):
        parser.add_argument("--before", required=True, help="Cutoff as ISO time with offset, e.g. 2026-12-09T11:00:00+00:00.")
        parser.add_argument("--yes", action="store_true", help="Confirm the deletion.")

    def handle(self, *args, **options):
        try:
            before = datetime.fromisoformat(options["before"])
        except ValueError as error:
            raise CommandError(f"--before must be an ISO time such as 2026-12-09T11:00:00+00:00: {error}")
        if timezone.is_naive(before):
            raise CommandError("--before needs a UTC offset, for example +00:00 or +07:00.")
        if before > timezone.now():
            raise CommandError("--before is in the future and could delete live rows. Use a past time.")
        if not options["yes"]:
            raise CommandError("Add --yes to delete.")
        counts = purge(before)
        self.stdout.write("Purged " + ", ".join(f"{n} {name}" for name, n in counts.items()) + ".")
