import os
import uuid
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.urls import reverse
from django.utils import timezone

from pilot import closet
from pilot.models import Bag, BagLine, ClosetRequest, Shift

from .reset_closet_demo import wipe_demo

STUDENTS = ["Minh Anh", "Bảo Ngọc", "Hoàng Nam", "Thu Hà", "Quốc Bảo"]


class Command(BaseCommand):
    help = "Load the 3-minute demo: 5 students waiting for a size M shirt, one donor bag (3 M, 5 L) not yet counted."

    def handle(self, *args, **options):
        if settings.ON_RENDER and os.getenv("ALLOW_DEMO_DATA") != "1":
            raise CommandError("Refusing to add demo rows to the live database. Set ALLOW_DEMO_DATA=1 to override.")
        wipe_demo()
        now = timezone.now()
        shift = Shift.objects.create(starts_at=now - timedelta(minutes=10), ends_at=now + timedelta(hours=4),
                                     location="Phòng câu lạc bộ (demo)", demo=True)
        for index, name in enumerate(STUDENTS):
            request, _ = closet.submit_request(uuid.uuid4(), name, "shirt", "M", [shift])
            ClosetRequest.objects.filter(pk=request.pk).update(
                demo=True, created=now - timedelta(minutes=60 - index * 10))
        bag = Bag.objects.create(donor_name="Chị Hoa (demo)", demo=True)
        BagLine.objects.create(bag=bag, kind="shirt", size="M", declared=3)
        BagLine.objects.create(bag=bag, kind="shirt", size="L", declared=5)
        self.stdout.write(f"Demo ready. Bag page: {reverse('closet_bag', args=[bag.token])}")
        self.stdout.write("Desk: /ban-tu-ao/ | Board: /tu-ao/")
