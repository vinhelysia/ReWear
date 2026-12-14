from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q

from pilot.models import Bag, ClosetItem, ClosetRequest, Shift


def wipe_demo():
    """Preserve legacy records from older versions that could mix inventories."""
    with transaction.atomic():
        if ClosetRequest.objects.filter(
            Q(demo=False, item__bag__demo=True) | Q(demo=True, item__bag__demo=False)
            | Q(demo=False, shift__demo=True) | Q(demo=False, shifts__demo=True)
        ).exists():
            raise CommandError("Dữ liệu demo cũ liên kết với phiếu hoặc kho thật. Hãy đối soát trước khi xóa.")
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
