from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from pilot.models import Bag, ClosetItem, ClosetRequest, Shift


def wipe_demo():
    """Delete only rows flagged demo=True. Real requests that held a demo garment go back to waiting."""
    with transaction.atomic():
        ClosetRequest.objects.filter(item__bag__demo=True, demo=False).update(
            status="waiting", item=None, code=None, shift=None, hold_expires_at=None)
        ClosetRequest.objects.filter(demo=True).delete()
        ClosetItem.objects.filter(bag__demo=True).delete()
        Bag.objects.filter(demo=True).delete()
        Shift.objects.filter(demo=True).delete()


class Command(BaseCommand):
    help = "Remove the interview-closet demo data (rows flagged demo only)."

    def add_arguments(self, parser):
        parser.add_argument("--yes", action="store_true", help="Confirm the deletion.")

    def handle(self, *args, **options):
        if not options["yes"]:
            raise CommandError("Add --yes to delete the demo rows.")
        wipe_demo()
        self.stdout.write("Demo rows removed.")
