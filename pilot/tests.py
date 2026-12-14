import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection, connections
from django.test import Client, TransactionTestCase
from django.urls import reverse

from .models import Reservation, Uniform


class PickupTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.item = Uniform.objects.create(name="Test shirt", size="XL", style="shirt", received=1)
        self.reserve_url = reverse("reserve", args=[self.item.pk])
        self.client.get("/")
        self.desk = Client()
        self.staff = get_user_model().objects.create_user(username="staff", is_staff=True)
        self.desk.force_login(self.staff)

    def test_old_stock_stays_separate_from_letter_sizes(self):
        old = Uniform.objects.create(name=self.item.name, size="145", style="shirt", received=1)
        response = self.client.post(reverse("reserve", args=[old.pk]), {"request_id": uuid.uuid4()}, follow=True)
        self.assertEqual(response.context["state"]["booking"]["uniform"], "Test shirt · Cỡ 145")
        public = self.client.get("/").context["state"]["items"]
        self.assertEqual([i["size"] for i in public if i["name"] == self.item.name], ["XL"])
        desk = self.desk.get("/ban-nhan/").context["state"]
        self.assertEqual(desk["holds"][0]["uniform"], "Test shirt · Cỡ 145")
        self.assertNotIn(old.pk, [i["id"] for i in desk["items"]])
        self.desk.post("/ban-nhan/", {"action": "intake", "item": old.pk, "qty": "2", "request_id": uuid.uuid4()})
        old.refresh_from_db()
        self.assertEqual(old.received, 1)
        self.client.post(reverse("cancel", args=[Reservation.objects.get().code]))
        public = self.client.get("/").context["state"]["items"]
        self.assertEqual({i["size"]: i["available"] for i in public if i["name"] == self.item.name},
                         {"145": 1, "XL": 1})

    def test_two_devices_and_repeat_submissions(self):
        key = uuid.uuid4()
        for _ in range(2):
            response = self.client.post(self.reserve_url, {"request_id": key}, follow=True)
            self.assertContains(response, "Phiếu nhận đồ")
        booking = Reservation.objects.get()
        other = Client()
        other.get("/")
        other.post(self.reserve_url, {"request_id": uuid.uuid4()})
        self.assertEqual(Reservation.objects.count(), 1)
        self.assertEqual(other.get(reverse("ticket", args=[booking.code])).status_code, 404)
        self.assertEqual(other.post(reverse("cancel", args=[booking.code])).status_code, 404)
        self.assertRedirects(other.post("/ban-nhan/", {"action": "collect", "code": booking.code}),
                             "/dang-nhap/?next=/ban-nhan/", fetch_redirect_response=False)
        lookup = self.desk.post("/ban-nhan/", {"action": "lookup", "code": booking.code})
        self.assertEqual(lookup.context["state"]["booking"]["status"], "held")
        for _ in range(2):
            self.desk.post("/ban-nhan/", {"action": "collect", "code": booking.code})
        self.client.post(reverse("cancel", args=[booking.code]))
        booking.refresh_from_db()
        self.assertEqual(booking.status, "collected")
        self.assertEqual(booking.handled_by, self.staff)
        self.assertEqual(self.desk.get("/ban-nhan/").context["state"]["handed"], 1)

    def test_stock_intake_and_release(self):
        data = {"action": "intake", "item": self.item.pk, "qty": "2", "request_id": uuid.uuid4()}
        for _ in range(2):
            self.desk.post("/ban-nhan/", data)
        self.item.refresh_from_db()
        self.assertEqual(self.item.received, 3)
        self.client.post(self.reserve_url, {"request_id": uuid.uuid4()})
        booking = Reservation.objects.get()
        for _ in range(2):
            self.client.post(reverse("cancel", args=[booking.code]))
        items = self.client.get("/").context["state"]["items"]
        self.assertEqual(next(item for item in items if item["id"] == self.item.pk)["available"], 3)
        self.desk.post("/ban-nhan/", {"action": "collect", "code": booking.code})
        booking.refresh_from_db()
        self.assertEqual(booking.status, "released")

    @skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locks")
    def test_simultaneous_last_shirt(self):
        parents = [Client(), Client()]
        for parent in parents:
            parent.get("/")
        barrier = Barrier(2, timeout=15)

        def hold(parent):
            try:
                barrier.wait()
                return parent.post(self.reserve_url, {"request_id": uuid.uuid4()}).url
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            destinations = list(pool.map(hold, parents))
        self.assertEqual(destinations.count("/"), 1)
        self.assertEqual(Reservation.objects.filter(status="held").count(), 1)
