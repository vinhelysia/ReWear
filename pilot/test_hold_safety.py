"""Regression cases for real form submissions, not the separate apps/web demo."""
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.db import connection, connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from . import closet, flows
from .models import (Bag, BagLine, ClosetItem, ClosetRequest, Distribution, Donation,
                     LifecycleEvent, Match, Need, Notification, Profile, Reservation,
                     Shift, Uniform)
from .views import inventory

User = get_user_model()


def signed_in(user):
    client = Client()
    client.force_login(user)
    return client


def form_state(client, url):
    return client.get(url).context["state"]


def open_shift():
    now = timezone.now()
    return Shift.objects.create(starts_at=now - timedelta(minutes=5), ends_at=now + timedelta(hours=2), location="CLB")


def ask(shift, name, size="M"):
    return closet.submit_request(uuid.uuid4(), name, "shirt", size, [shift])[0]


class BagAndSwapTests(TestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user("desk", is_staff=True)
        self.desk = signed_in(self.staff)
        self.shift = open_shift()

    def test_walk_in_retry_cannot_hold_two_shirts_but_new_form_can(self):
        ask(self.shift, "An")
        ask(self.shift, "Bình")
        url = "/ban-tu-ao/nhan-tui/"
        data = {"bag": "", "kind": "shirt", "size": "M", "qty": 1}
        self.desk.post(url, data)
        self.assertFalse(Bag.objects.exists())  # stale form without a key
        data["request_id"] = form_state(self.desk, "/ban-tu-ao/")["intakeId"]
        for _ in range(2):
            self.desk.post(url, data)
        self.desk.post(url, {**data, "qty": 5})
        self.assertEqual((Bag.objects.count(), ClosetItem.objects.count()), (1, 1))
        self.assertEqual(list(ClosetRequest.objects.values_list("status", flat=True)), ["held", "waiting"])
        data["request_id"] = form_state(self.desk, "/ban-tu-ao/")["intakeId"]
        self.desk.post(url, data)
        self.assertEqual(ClosetRequest.objects.filter(status="held").count(), 2)

    def test_pledge_retry_reopens_only_the_original_browser_bag(self):
        url = "/tu-ao/tang/"
        data = {"request_id": form_state(self.client, url)["requestId"], "kind": "shirt", "size": "L",
                "qty": 3, "watch": ["shirt:L"]}
        first = self.client.post(url, data).url
        self.assertEqual(self.client.post(url, data).url, first)
        self.assertEqual(self.client.post(url, {**data, "qty": 6}).url, first)
        self.assertEqual(Client().post(url, data).url, url)
        self.assertEqual(Bag.objects.get().watches.count(), 1)
        self.assertEqual(closet.board()["totals"]["pledged"], 3)
        data["request_id"] = form_state(self.client, url)["requestId"]
        self.assertNotEqual(self.client.post(url, data).url, first)
        self.assertEqual(closet.board()["totals"]["pledged"], 6)

    def test_intake_rolls_back_bag_and_key_if_stock_write_fails(self):
        data = {"request_id": form_state(self.desk, "/ban-tu-ao/")["intakeId"],
                "kind": "shirt", "size": "L", "qty": 1}
        with patch("pilot.closet.allocate", side_effect=RuntimeError("aborted")):
            with self.assertRaises(RuntimeError):
                self.desk.post("/ban-tu-ao/nhan-tui/", data)
        self.assertFalse(Bag.objects.exists())
        self.assertFalse(BagLine.objects.exists())
        self.assertFalse(ClosetItem.objects.exists())
        self.desk.post("/ban-tu-ao/nhan-tui/", data)
        self.assertEqual(ClosetItem.objects.count(), 1)

    def test_last_size_disappears_between_preview_and_submit(self):
        closet.receive_bag(Bag.objects.create(), self.staff, [("shirt", "M", 1), ("shirt", "L", 1)])
        first = ask(self.shift, "An")
        second = ask(self.shift, "Bình")
        self.assertEqual(closet.board()["totals"]["available"], 1)
        ask(self.shift, "Chi", "L")
        old = (first.item_id, first.code, first.shift_id, first.hold_expires_at, first.created)
        url = f"/tu-ao/phieu/{first.ticket}/doi-co/"
        data = {"size": "L", "kind": "shirt", "current_code": first.code}
        self.client.post(url, data)
        self.desk.post("/ban-tu-ao/doi-co/", {"code": first.code, "size": "L"})
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual((first.item_id, first.code, first.shift_id, first.hold_expires_at, first.created), old)
        self.assertEqual((first.size, first.swaps, second.status), ("M", 0, "waiting"))
        self.client.post(url, {**data, "wait": "yes"})
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual((first.status, first.size, first.created, first.swaps), ("waiting", "L", old[-1], 1))
        self.assertEqual((second.item_id, second.status), (old[0], "held"))
        self.assertIsNone(closet.collect(old[1], self.staff))

    def test_successful_swap_rotates_code_and_preserves_shift(self):
        closet.receive_bag(Bag.objects.create(), self.staff, [("shirt", "M", 1), ("shirt", "L", 1)])
        ticket = ask(self.shift, "An")
        code = ticket.code
        url = f"/tu-ao/phieu/{ticket.ticket}/doi-co/"
        self.client.post(url, {"size": "L", "current_code": code})
        self.client.post(url, {"size": "XL", "current_code": code, "wait": "yes"})
        ticket.refresh_from_db()
        self.assertEqual((ticket.status, ticket.size, ticket.shift, ticket.swaps), ("held", "L", self.shift, 1))
        self.assertNotEqual(code, ticket.code)
        self.assertEqual(ticket.hold_expires_at, self.shift.ends_at)


class UniformOwnershipTests(TestCase):
    def setUp(self):
        cache.clear()
        self.item = Uniform.objects.create(name="Áo mẫu", size="M", style="shirt", received=2)
        self.member = User.objects.create_user("an", password="fixture-user-password")
        self.desk = signed_in(User.objects.create_user("desk", is_staff=True))

    def reserve(self, browser):
        row = next(i for i in form_state(browser, "/")["items"] if i["id"] == self.item.pk)
        return browser.post(f"/giu/{self.item.pk}/", {"request_id": row["requestId"]}).url

    def test_login_restores_own_member_ticket_and_cancellation_only_once(self):
        self.client.force_login(self.member)
        url = self.reserve(self.client)
        self.assertIsNone(form_state(self.client, url)["recoveryKey"])
        self.client.post("/dang-xuat/")
        self.assertEqual(form_state(self.client, "/")["wallet"], [])
        self.assertEqual(self.client.get(url).status_code, 404)
        other = signed_in(User.objects.create_user("other"))
        self.assertEqual(form_state(other, "/")["wallet"], [])
        self.assertEqual(other.post(url + "huy/").status_code, 404)
        self.client.post("/dang-nhap/", {"username": "an", "password": "fixture-user-password"})
        self.client.post("/hoat-dong/", {"activity": "receiver"})
        self.assertEqual(len(form_state(self.client, "/")["wallet"]), 1)
        self.assertEqual(form_state(self.client, url)["booking"]["status"], "held")
        for _ in range(2):
            self.client.post(url + "huy/")
        self.assertEqual(inventory().get(pk=self.item.pk).available, 2)

    def test_guest_recovery_is_private_single_ticket_not_account_transfer(self):
        url = self.reserve(self.client)
        other = self.reserve(self.client)
        key = form_state(self.client, url)["recoveryKey"]
        self.assertTrue(key)
        self.assertNotIn(key, str(form_state(self.desk, "/ban-nhan/")))
        self.assertNotIn(key, str(form_state(self.client, "/")["wallet"]))
        new = signed_in(self.member)
        recover = "/phieu/khoi-phuc/"
        self.assertEqual(new.post(recover, {"recovery_key": url.split("/")[-2]}).url, "/")
        self.assertEqual(new.post(recover, {"recovery_key": key}).url, url)
        self.assertEqual(new.get(url).status_code, 200)
        self.assertEqual(new.get(other).status_code, 404)
        self.assertFalse(Reservation.objects.filter(member__isnull=False).exists())
        self.assertEqual(signed_in(self.member).get(url).status_code, 404)
        new.post(url + "huy/")
        self.assertEqual(Client().post(recover, {"recovery_key": key}).url, "/")

    @override_settings(UNIFORM_HOLD_HOURS=24)
    def test_expired_ticket_cannot_collect_or_recover_after_stock_returns(self):
        url = self.reserve(self.client)
        key = form_state(self.client, url)["recoveryKey"]
        row = Reservation.objects.get()
        self.assertAlmostEqual((row.expires_at - row.created).total_seconds(), 86400, delta=5)
        Reservation.objects.filter(pk=row.pk).update(expires_at=timezone.now() - timedelta(minutes=1))
        self.desk.post("/ban-nhan/", {"action": "collect", "code": row.code})
        self.assertEqual(form_state(self.client, url)["booking"]["status"], "expired")
        self.assertEqual(Client().post("/phieu/khoi-phuc/", {"recovery_key": key}).url, "/")
        self.assertEqual(inventory().get(pk=self.item.pk).available, 2)
        self.reserve(signed_in(self.member))
        self.assertEqual(inventory().get(pk=self.item.pk).available, 1)


def member(name):
    user = User.objects.create_user(name)
    Profile.objects.create(user=user, full_name="Nguyễn An", role="receiver")
    return user


def demand(user, quantity=1):
    return Need.objects.create(receiver=user, request_id=uuid.uuid4(), size="M", category="shirt", quantity=quantity)


def stock(user, quantity=1):
    return Donation.objects.create(donor=user, request_id=uuid.uuid4(), size="M", category="shirt", quantity=quantity,
                                   condition="good", status=Donation.Status.VERIFIED)


class OrganizationHoldTests(TestCase):
    def setUp(self):
        self.staff = User.objects.create_user("org", is_staff=True)
        self.org = signed_in(self.staff)
        self.first, self.next = member("an1"), member("an2")
        self.receiver = signed_in(self.first)
        self.donation = stock(User.objects.create_user("donor"))
        self.need = demand(self.first)
        self.waiting = demand(self.next)
        self.match, = flows.run_matching()
        self.org.post(f"/to-chuc/ghep/{self.match.pk}/duyet/")
        self.match.refresh_from_db()
        self.recall = f"/to-chuc/ghep/{self.match.pk}/thu-hoi/"

    def expire(self):
        Match.objects.filter(pk=self.match.pk).update(expires_at=timezone.now() - timedelta(seconds=1))

    def check_requeue(self, status):
        self.match.refresh_from_db()
        self.assertEqual(self.match.status, status)
        self.assertEqual(Match.objects.get(status="proposed").need_id, self.waiting.pk)
        self.assertEqual(flows.committed(self.donation), 1)
        self.assertEqual(flows.committed(self.need), 0)
        self.assertEqual(LifecycleEvent.objects.filter(kind=f"match_{status}").count(), 1)
        self.assertTrue(Notification.objects.filter(user=self.first, text__contains="trả về kho").exists())

    def test_expiry_and_requeue_on_read_are_once_only(self):
        self.assertAlmostEqual((self.match.expires_at - timezone.now()).total_seconds(), 72 * 3600, delta=5)
        self.assertTrue(form_state(self.receiver, "/nhu-cau/")["proposals"][0]["until"])
        self.expire()
        self.assertFalse(form_state(self.receiver, "/nhu-cau/")["proposals"])
        self.assertEqual(len(form_state(self.org, "/to-chuc/")["matches"]), 1)
        call_command("process_closet_holds")
        self.check_requeue("expired")

    def test_late_confirmation_cannot_revive_expired_hold(self):
        self.expire()
        self.receiver.post(f"/de-xuat/{self.match.pk}/dong-y/")
        self.check_requeue("expired")

    def test_only_staff_can_recall_and_retry_is_a_noop(self):
        self.assertEqual(self.receiver.post(self.recall).status_code, 404)
        self.assertEqual(Match.objects.get().status, "held")
        for _ in range(2):
            self.org.post(self.recall)
        self.check_requeue("recalled")

    def test_failed_reallocation_rolls_back_recall_and_notification(self):
        with patch("pilot.flows._propose_matches", side_effect=RuntimeError("aborted")):
            with self.assertRaises(RuntimeError):
                flows.recall_match(self.match.pk, self.staff)
        self.assertEqual(Match.objects.get().status, "held")
        self.assertEqual(Notification.objects.filter(user=self.first).count(), 1)
        self.assertFalse(LifecycleEvent.objects.filter(kind="match_recalled").exists())

    def test_confirmed_and_scheduled_are_not_recalled_or_expired(self):
        self.receiver.post(f"/de-xuat/{self.match.pk}/dong-y/")
        self.match.refresh_from_db()
        self.assertIsNone(self.match.expires_at)
        self.expire()  # legacy timestamp, if any, is not a deadline after confirmation
        self.org.post(self.recall)
        call_command("process_closet_holds")
        self.assertEqual(Match.objects.get().status, "confirmed")
        flows.schedule_match(self.match.pk, self.staff, timezone.now() + timedelta(days=3), "CLB")
        self.org.post(self.recall)
        call_command("process_closet_holds")
        self.assertEqual(Match.objects.get().status, "scheduled")
        self.assertEqual(Distribution.objects.get().status, "scheduled")

    def test_same_name_handover_needs_the_reference_on_the_right_ticket(self):
        stock(self.donation.donor)
        other, = flows.run_matching()
        flows.approve_match(other.pk, self.staff)
        for match in (self.match, other):
            flows.respond_match(match.pk, match.need.receiver, True)
            flows.schedule_match(match.pk, self.staff, timezone.now() + timedelta(days=1), "CLB")
        cards = form_state(self.org, "/to-chuc/")["matches"]
        self.assertEqual(cards[0]["receiver"], cards[1]["receiver"])
        self.assertNotEqual(cards[0]["reference"], cards[1]["reference"])
        ref = form_state(self.receiver, "/nhu-cau/")["upcoming"][0]["reference"]
        self.assertEqual(cards[0]["reference"], ref)
        url = f"/to-chuc/giao/{self.match.distribution.pk}/xong/"
        self.org.post(url)
        self.org.post(url, {"reference": other.reference})
        self.assertEqual(Distribution.objects.filter(status="scheduled").count(), 2)
        for _ in range(2):
            self.org.post(url, {"reference": ref.lower()})
        self.assertEqual(Distribution.objects.get(status="handed_over").match, self.match)
        self.assertEqual(Distribution.objects.get(status="scheduled").match, other)
        self.assertEqual(flows.impact()["items"], 1)


@skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locks")
class ConcurrentHoldTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user("org", is_staff=True)

    def together(self, *actions):
        barrier = Barrier(len(actions), timeout=15)

        def invoke(action):
            try:
                barrier.wait()
                return action()
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=len(actions)) as executor:
            return list(executor.map(invoke, actions))

    def test_same_intake_two_sessions_of_staff_creates_one_item(self):
        first, second = signed_in(self.staff), signed_in(self.staff)
        data = {"request_id": form_state(first, "/ban-tu-ao/")["intakeId"], "kind": "shirt", "size": "M", "qty": 1}
        url = "/ban-tu-ao/nhan-tui/"
        result = self.together(lambda: first.post(url, data), lambda: second.post(url, data))
        self.assertEqual([r.status_code for r in result], [302, 302])
        self.assertEqual((Bag.objects.count(), ClosetItem.objects.count()), (1, 1))

    def test_two_submissions_from_same_browser_return_one_pledge(self):
        first, second = Client(), Client()
        url = "/tu-ao/tang/"
        data = {"request_id": form_state(first, url)["requestId"], "kind": "shirt", "size": "L", "qty": 3}
        second.cookies.update(first.cookies)
        result = self.together(lambda: first.post(url, data), lambda: second.post(url, data))
        bag = Bag.objects.get()
        self.assertEqual([r.url for r in result], [f"/tu-ao/tui/{bag.token}/"] * 2)
        self.assertEqual(closet.board()["totals"]["pledged"], 3)

    def test_expiry_and_recall_during_another_handover_share_the_same_stock(self):
        donation = stock(User.objects.create_user("donor"), 3)
        receiver = member("an")
        need = demand(receiver, 3)
        other = demand(member("binh"), 2)
        due, pending, accepted = [
            Match.objects.create(donation=donation, need=need, quantity=1) for _ in range(3)
        ]
        for match in (due, pending, accepted):
            flows.approve_match(match.pk, self.staff)
        Match.objects.filter(pk=due.pk).update(expires_at=timezone.now() - timedelta(minutes=1))
        flows.respond_match(accepted.pk, receiver, True)
        flows.schedule_match(accepted.pk, self.staff, timezone.now() + timedelta(hours=1), "CLB")
        distribution_id = accepted.distribution.pk
        self.together(flows.expire_match_holds, lambda: flows.recall_match(pending.pk, self.staff),
                      lambda: flows.complete_distribution(distribution_id, self.staff, accepted.reference))
        self.assertEqual(flows.committed(donation), 3)
        self.assertEqual(flows.committed(need), 1)
        self.assertEqual(flows.committed(other), 2)
        self.assertEqual(flows.impact()["items"], 1)
        self.assertCountEqual(Match.objects.exclude(status="proposed").values_list("status", flat=True),
                              ["expired", "recalled", "completed"])
