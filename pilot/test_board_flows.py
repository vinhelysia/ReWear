import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection, connections
from django.test import Client, TransactionTestCase
from django.utils import timezone

from . import flows
from .models import Distribution, Donation, LifecycleEvent, Match, Need, Notification, Profile

User = get_user_model()


def when(days=2):
    return (timezone.localtime() + timedelta(days=days)).strftime("%Y-%m-%dT%H:%M")


class BoardFlowTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.donor, self.receiver, self.org = Client(), Client(), Client()
        for client, name, role in ((self.donor, "mai", "donor"), (self.receiver, "lan", "receiver")):
            response = client.post("/dang-ky/", {"username": name, "full_name": name.title(),
                                                 "password1": "S0-long-test-pass", "password2": "S0-long-test-pass"})
            self.assertEqual(response.status_code, 302, response.content[:300])
            self.assertEqual(response.url, "/hoat-dong/")
            client.post("/hoat-dong/", {"activity": role})
        self.staff = User.objects.create_user(username="vol", is_staff=True, password="S0-long-test-pass")
        self.assertTrue(self.org.login(username="vol", password="S0-long-test-pass"))

    def donate(self, qty=3, size="140", key=None):
        return self.donor.post("/quyen-gop/gui/", {"request_id": key or uuid.uuid4(), "category": "shirt", "size": size,
                                                   "condition": "good", "quantity": qty})

    def need(self, qty=2, size="140", key=None):
        return self.receiver.post("/nhu-cau/gui/", {"request_id": key or uuid.uuid4(), "category": "shirt", "size": size, "quantity": qty})

    def verified_donation(self, qty=3, size="140"):
        self.donate(qty, size)
        donation = Donation.objects.latest("id")
        self.org.post(f"/to-chuc/quyen-gop/{donation.pk}/duyet/")
        return donation

    def test_full_path_donor_receiver_organization(self):
        key = uuid.uuid4()
        self.donate(3, " 140 ", key)
        self.donate(3, "140", key)  # double submit
        donation = Donation.objects.get()
        self.assertEqual((donation.status, donation.size), ("pending_verification", "140"))
        self.need(2)
        self.assertEqual(Match.objects.count(), 0)  # only verified stock is matched

        self.org.post(f"/to-chuc/quyen-gop/{donation.pk}/duyet/")
        donation.refresh_from_db()
        self.assertEqual(donation.status, "verified")
        match = Match.objects.get()
        self.assertEqual((match.quantity, match.status), (2, "proposed"))

        self.org.post(f"/to-chuc/ghep/{match.pk}/duyet/")
        match.refresh_from_db()
        self.assertEqual(match.status, "held")
        self.assertTrue(Notification.objects.filter(user__username="lan", text__contains="giữ cho bạn").exists())

        self.receiver.post(f"/de-xuat/{match.pk}/dong-y/")
        self.org.post(f"/to-chuc/ghep/{match.pk}/lich/", {"when": when(), "location": "Trường THCS A"})
        distribution = Distribution.objects.get()
        self.assertEqual(distribution.status, "scheduled")
        self.org.post(f"/to-chuc/giao/{distribution.pk}/doi-lich/", {"when": when(3), "location": "Cổng B"})
        distribution.refresh_from_db()
        self.assertEqual((distribution.reschedules, distribution.location), (1, "Cổng B"))

        for _ in range(2):
            self.org.post(f"/to-chuc/giao/{distribution.pk}/xong/", {"reference": match.reference})
        match.refresh_from_db()
        need = Need.objects.get()
        self.assertEqual((match.status, need.status), ("completed", "fulfilled"))
        self.assertEqual(LifecycleEvent.objects.filter(kind="handed_over").count(), 1)
        self.assertEqual(self.org.get("/to-chuc/").context["state"]["impact"]["items"], 2)
        self.assertEqual(self.donor.get("/thong-bao/").context["state"]["notices"][0]["text"][:6], "2 món ")

    def test_rejection_gives_reason_and_never_matches(self):
        self.donate()
        donation = Donation.objects.get()
        self.assertEqual(self.org.post(f"/to-chuc/quyen-gop/{donation.pk}/tu-choi/").status_code, 302)
        donation.refresh_from_db()
        self.assertEqual(donation.status, "pending_verification")  # reason is required
        self.org.post(f"/to-chuc/quyen-gop/{donation.pk}/tu-choi/", {"reason": "Áo bị rách"})
        donation.refresh_from_db()
        self.assertEqual((donation.status, donation.reject_reason), ("rejected", "Áo bị rách"))
        self.need()
        self.assertEqual(Match.objects.count(), 0)
        notice = self.donor.get("/thong-bao/").context["state"]["notices"][0]["text"]
        self.assertIn("Áo bị rách", notice)

    def test_decline_and_receiver_refusal_free_stock_for_another_need(self):
        donation = self.verified_donation(1)
        self.need(1)
        first = Match.objects.get()
        self.org.post(f"/to-chuc/ghep/{first.pk}/bo/")
        self.assertEqual(Match.objects.filter(status="declined").count(), 1)
        self.assertEqual(Match.objects.filter(status="proposed").count(), 0)  # declined pair is not re-proposed
        other = Client()
        other.post("/dang-ky/", {"username": "ha", "full_name": "Hà",
                                 "password1": "S0-long-test-pass", "password2": "S0-long-test-pass"})
        other.post("/hoat-dong/", {"activity": "receiver"})
        other.post("/nhu-cau/gui/", {"request_id": uuid.uuid4(), "category": "shirt", "size": "140", "quantity": 1})
        second = Match.objects.get(status="proposed")
        self.assertEqual(second.need.receiver.username, "ha")
        self.org.post(f"/to-chuc/ghep/{second.pk}/duyet/")
        self.assertEqual(self.receiver.post(f"/de-xuat/{second.pk}/tu-choi/").status_code, 404)  # not their proposal
        other.post(f"/de-xuat/{second.pk}/tu-choi/")
        second.refresh_from_db()
        self.assertEqual(second.status, "released")
        self.assertEqual(flows.committed(donation), 0)

    def test_cancelled_handover_returns_stock_and_partial_need_loops_back(self):
        self.verified_donation(1)
        self.need(3)
        match = Match.objects.get()
        self.assertEqual(match.quantity, 1)
        self.org.post(f"/to-chuc/ghep/{match.pk}/duyet/")
        self.receiver.post(f"/de-xuat/{match.pk}/dong-y/")
        self.org.post(f"/to-chuc/ghep/{match.pk}/lich/", {"when": when(), "location": "A"})
        self.org.post(f"/to-chuc/giao/{match.distribution.pk}/huy/")
        match.refresh_from_db()
        self.assertEqual(match.status, "cancelled")
        retry = Match.objects.get(status="proposed")  # stock went back and was matched again
        self.org.post(f"/to-chuc/ghep/{retry.pk}/duyet/")
        self.receiver.post(f"/de-xuat/{retry.pk}/dong-y/")
        self.org.post(f"/to-chuc/ghep/{retry.pk}/lich/", {"when": when(), "location": "A"})
        self.org.post(f"/to-chuc/giao/{retry.distribution.pk}/xong/", {"reference": retry.reference})
        self.assertEqual(Need.objects.get().status, "partially_fulfilled")
        self.verified_donation(5)
        self.assertEqual(Match.objects.filter(status="proposed").get().quantity, 2)

    def test_roles_and_input_are_enforced(self):
        anonymous = Client()
        self.assertEqual(anonymous.get("/quyen-gop/").status_code, 302)
        self.assertEqual(self.receiver.get("/quyen-gop/").status_code, 302)
        self.assertEqual(self.donor.get("/to-chuc/").status_code, 302)
        self.assertEqual(self.donor.post("/nhu-cau/gui/", {}).status_code, 404)
        self.donate()
        donation = Donation.objects.get()
        for client in (self.donor, self.receiver, anonymous):
            self.assertIn(client.post(f"/to-chuc/quyen-gop/{donation.pk}/duyet/").status_code, (302, 404))
        donation.refresh_from_db()
        self.assertEqual(donation.status, "pending_verification")
        self.assertEqual(self.donate(0).status_code, 302)
        self.assertEqual(self.donate(1000).status_code, 302)
        self.assertEqual(Donation.objects.count(), 1)
        self.assertEqual(self.donor.post("/dang-ky/", {}).status_code, 302)  # signed-in users are sent home
        hostile = Client().post("/dang-nhap/", {"username": "vol", "password": "S0-long-test-pass", "next": "//evil.example"})
        self.assertEqual(hostile["Location"], "/to-chuc/")
        self.assertEqual(self.org.post("/to-chuc/ghep/9999/duyet/").status_code, 404)
        self.assertFalse(Profile.objects.filter(user=self.staff).exists())

    def test_staff_cannot_register_themselves_in(self):
        member = Client()
        response = member.post("/dang-ky/", {"username": "x", "full_name": "X", "role": "organization",
                                               "password1": "S0-long-test-pass", "password2": "S0-long-test-pass"})
        self.assertRedirects(response, "/hoat-dong/")
        self.assertFalse(User.objects.get(username="x").is_staff)
        self.assertEqual(member.post("/hoat-dong/", {"activity": "organization"}).status_code, 404)
        self.assertRedirects(member.get("/to-chuc/"), "/hoat-dong/")

    def test_member_changes_activity_with_same_history_and_cannot_match_own_stock(self):
        donation = self.verified_donation(1)
        self.donor.post("/hoat-dong/", {"activity": "receiver"})
        self.donor.post("/nhu-cau/gui/", {"request_id": uuid.uuid4(), "category": "shirt", "size": "140", "quantity": 1})
        self.assertEqual(Need.objects.get().receiver_id, donation.donor_id)
        self.assertFalse(Match.objects.exists())
        self.donor.post("/hoat-dong/", {"activity": "donor"})
        self.assertEqual(self.donor.get("/quyen-gop/").context["state"]["donations"][0]["id"], donation.id)
        self.donor.logout()
        result = self.donor.post("/dang-nhap/", {"username": "mai", "password": "S0-long-test-pass"})
        self.assertRedirects(result, "/hoat-dong/")
        self.assertRedirects(self.donor.get("/quyen-gop/"), "/hoat-dong/")

    @skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locks")
    def test_two_needs_cannot_oversell_one_donation(self):
        donation = self.verified_donation(1)
        Match.objects.all().delete()
        needs = [Need.objects.create(receiver=self.staff, request_id=uuid.uuid4(), category="shirt", size="140", quantity=1)
                 for _ in range(2)]
        barrier = Barrier(2, timeout=15)

        def run(_):
            try:
                barrier.wait()
                return len(flows.run_matching())
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sum(pool.map(run, needs)), 1)
        self.assertEqual(flows.committed(donation), 1)
