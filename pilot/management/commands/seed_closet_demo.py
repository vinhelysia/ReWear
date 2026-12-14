import os
import uuid
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.urls import reverse
from django.utils import timezone

from pilot import closet
from pilot.models import Bag, BagLine, ClosetRequest, Shift

from .reset_closet_demo import wipe_demo

STUDENTS = ["Minh Anh", "Bảo Ngọc", "Hoàng Nam", "Thu Hà", "Quốc Bảo"]


@transaction.atomic
def seed_demo():
    """Populate the 3-minute demo scenario (demo=True rows only)."""
    wipe_demo()
    now = timezone.now()
    shift = Shift.objects.create(starts_at=now - timedelta(minutes=10), ends_at=now + timedelta(hours=4),
                                 location="Phòng câu lạc bộ (demo)", demo=True)
    requests = []
    for index, name in enumerate(STUDENTS):
        request, _ = closet.submit_request(uuid.uuid4(), name, "shirt", "M", [shift], demo=True)
        ClosetRequest.objects.filter(pk=request.pk).update(created=now - timedelta(minutes=60 - index * 10))
        request.refresh_from_db()
        requests.append(request)
    bag = Bag.objects.create(donor_name="Chị Hoa (demo)", demo=True)
    BagLine.objects.create(bag=bag, kind="shirt", size="M", declared=3)
    BagLine.objects.create(bag=bag, kind="shirt", size="L", declared=5)
    return shift, requests, bag


class Command(BaseCommand):
    help = "Load the 3-minute demo: 5 students waiting for a size M shirt, one donor bag (3 M, 5 L) not yet counted."

    def handle(self, *args, **options):
        if settings.ON_RENDER and os.getenv("ALLOW_DEMO_DATA") != "1":
            raise CommandError("Refusing to add demo rows to the live database. Set ALLOW_DEMO_DATA=1 to override.")
        _, requests, bag = seed_demo()
        self.stdout.write(f"Demo ready. Student #1 (judge): {reverse('closet_ticket', args=[requests[0].ticket])}")
        self.stdout.write(f"Bag page: {reverse('closet_bag', args=[bag.token])}")
        self.stdout.write("Desk: /ban-tu-ao/ | Board: /tu-ao/?demo=1")
