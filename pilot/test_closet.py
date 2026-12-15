import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone as dt_timezone
from threading import Barrier
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection, connections
from django.test import Client, TransactionTestCase
from django.utils import timezone

from . import closet
from .flows import normalize_size
from .models import Bag, ClosetItem, ClosetRequest, FollowUp, Shift


class ClosetTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        now = timezone.now()
        self.shift = Shift.objects.create(starts_at=now - timedelta(minutes=5), ends_at=now + timedelta(hours=4), location="Phòng CLB")
        self.desk = Client()
        self.staff = get_user_model().objects.create_user(username="vol", is_staff=True, password="S0-long-test-pass")
        self.desk.force_login(self.staff)

    def ask(self, name, size="M", kind="shirt", client=None, key=None):
        response = (client or Client()).post("/tu-ao/can/", {"request_id": key or uuid.uuid4(), "display_name": name, "kind": kind,
                                                            "size": size, "shifts": [self.shift.pk]})
        self.assertEqual(response.status_code, 302, response.content[:200])
        return ClosetRequest.objects.get(ticket=response["Location"].rstrip("/").split("/")[-1])

    def receive(self, lines, bag=""):
        data = {"bag": bag, "request_id": uuid.uuid4(), "kind": [l[0] for l in lines],
                "size": [l[1] for l in lines], "qty": [str(l[2]) for l in lines]}
        return self.desk.post("/ban-tu-ao/nhan-tui/", data)

    def board(self):
        return Client().get("/tu-ao/bang.json").json()

    def test_three_minute_demo(self):
        students = [self.ask(name) for name in ("An", "Bình", "Chi", "Dũng", "Em")]
        self.assertEqual(self.board()["summary"], "0 bạn đã nhận · 0 bạn có áo chờ thử · 5 bạn còn thiếu áo")

        donor = Client()
        donor.post("/tu-ao/tang/", {"request_id": uuid.uuid4(), "donor_name": "Chị Hoa", "kind": ["shirt", "shirt"], "size": ["M", "L"], "qty": ["3", "5"],
                                    "watch": ["shirt:L"]})
        bag = Bag.objects.get()
        self.assertEqual(sum(line.declared for line in bag.lines.all()), 8)
        self.receive([("shirt", "M", 3), ("shirt", "L", 5)], str(bag.token))
        for student in students:
            student.refresh_from_db()
        self.assertEqual([s.status for s in students], ["held"] * 3 + ["waiting"] * 2)  # longest waiting first
        self.assertEqual(len({s.code for s in students[:3]}), 3)
        self.assertEqual(self.board()["summary"], "0 bạn đã nhận · 3 bạn có áo chờ thử · 2 bạn còn thiếu áo")

        first = students[0]
        self.assertEqual(self.desk.post("/ban-tu-ao/trao/", {"code": first.code}).status_code, 302)
        first.refresh_from_db()
        self.assertEqual(first.status, "received")
        self.assertEqual(self.board()["summary"], "1 bạn đã nhận · 2 bạn có áo chờ thử · 2 bạn còn thiếu áo")
        self.assertEqual(self.board()["handover"], "Đã trao áo cho 1 trong 5 lượt đăng ký")
        self.assertEqual(self.board()["fit"], "Chưa có phản hồi về độ vừa.")

        page = donor.get(f"/tu-ao/tui/{bag.token}/").context["state"]["bag"]
        self.assertEqual((page["counted"], page["given"], page["held"]), (8, 1, 2))

    def test_expiry_reassigns_and_future_pickup_preserves_code(self):
        self.receive([("shirt", "M", 1)])
        self.ask("An")
        other = self.ask("Bình")
        now = timezone.now()
        later = Shift.objects.create(starts_at=now + timedelta(hours=1), ends_at=now + timedelta(hours=3), location="CLB")
        other.shifts.set([later])
        Shift.objects.filter(pk=self.shift.pk).update(ends_at=now)
        self.board()
        other.refresh_from_db()
        self.assertEqual(other.status, "held")
        self.assertEqual(closet.collect(other.code, self.staff), "early")
        Shift.objects.filter(pk=later.pk).update(starts_at=now)
        self.assertTrue(closet.collect(other.code, self.staff))

    def test_opt_in_mail_and_reminder_are_sent_once(self):
        from django.core import mail
        now = timezone.now()
        Shift.objects.filter(pk=self.shift.pk).update(starts_at=now + timedelta(hours=2))
        with self.settings(CLOSET_EMAIL_ENABLED=True, DEFAULT_FROM_EMAIL="club@example.org",
                           EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
            Client().post("/tu-ao/can/", {"request_id": uuid.uuid4(), "display_name": "An", "kind": "shirt",
                          "size": "M", "shifts": [self.shift.pk], "email": "student@example.org"})
            self.ask("Bình")
            self.receive([("shirt", "M", 2)])
            call_command("process_closet_holds")
            call_command("process_closet_holds")
            self.assertEqual(len(mail.outbox), 1)
            Shift.objects.filter(pk=self.shift.pk).update(starts_at=now + timedelta(minutes=30))
            call_command("process_closet_holds")
            call_command("process_closet_holds")
            self.assertEqual(len(mail.outbox), 2)
            self.assertTrue(all(message.to == ["student@example.org"] for message in mail.outbox))

    def test_email_is_erased_once_the_ticket_is_finished(self):
        with self.settings(CLOSET_EMAIL_ENABLED=True, DEFAULT_FROM_EMAIL="club@example.org"):
            def ask_with_email(name, email):
                Client().post("/tu-ao/can/", {"request_id": uuid.uuid4(), "display_name": name, "kind": "shirt",
                              "size": "M", "shifts": [self.shift.pk], "email": email})
                return ClosetRequest.objects.get(display_name=name)
            self.receive([("shirt", "M", 1)])
            received, cancelled = ask_with_email("An", "an@example.org"), ask_with_email("Bình", "binh@example.org")
            self.assertEqual(received.email, "an@example.org")
            self.assertEqual(cancelled.email, "binh@example.org")
            self.assertTrue(closet.collect(received.code, self.staff))
            self.assertTrue(closet.cancel(cancelled.pk))
            received.refresh_from_db()
            cancelled.refresh_from_db()
            self.assertEqual((received.email, cancelled.email), ("", ""))

    def test_code_works_once_and_unknown_code_is_harmless(self):
        self.receive([("shirt", "M", 1)])
        student = self.ask("An")
        code = ClosetRequest.objects.get(pk=student.pk).code
        self.assertTrue(closet.collect(code, self.staff))
        self.assertFalse(closet.collect(code, self.staff) is True)
        self.assertIsNone(closet.collect("NOPE123456", self.staff))
        self.assertEqual(ClosetItem.objects.filter(status="given").count(), 1)

    def test_swap_frees_the_shirt_for_the_next_person_and_keeps_queue_priority(self):
        self.receive([("shirt", "M", 1), ("shirt", "L", 1)])
        first, second = self.ask("An"), self.ask("Bình")
        first.refresh_from_db()
        self.assertEqual(first.status, "held")
        first_item = first.item_id
        self.desk.post("/ban-tu-ao/doi-co/", {"code": first.code, "size": "l"})
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual((first.size, first.status, first.swaps), ("L", "held", 1))
        self.assertNotEqual(first.item_id, first_item)
        self.assertEqual((second.status, second.item_id), ("held", first_item))  # the tried-on shirt goes to the next person

    def test_student_can_swap_and_cancel_from_their_own_ticket(self):
        waiting = self.ask("An", "XL")
        page = Client().get(f"/tu-ao/phieu/{waiting.ticket}/")
        self.assertEqual(page.context["state"]["ticket"]["position"], 1)
        Client().post(f"/tu-ao/phieu/{waiting.ticket}/doi-co/", {"size": "S"})
        waiting.refresh_from_db()
        self.assertEqual(waiting.size, "S")
        Client().post(f"/tu-ao/phieu/{waiting.ticket}/huy/")
        waiting.refresh_from_db()
        self.assertEqual(waiting.status, "cancelled")
        self.assertEqual(Client().post(f"/tu-ao/phieu/{uuid.uuid4()}/huy/").status_code, 404)

    def test_hold_expires_with_the_shift_and_returns_to_the_queue(self):
        self.receive([("shirt", "M", 1)])
        first, second = self.ask("An"), self.ask("Bình")
        first.refresh_from_db()
        self.assertEqual(first.status, "held")
        Shift.objects.filter(pk=self.shift.pk).update(ends_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(closet.sweep(), 1)
        first.refresh_from_db()
        self.assertEqual((first.status, first.code, first.item_id), ("waiting", None, None))
        self.assertEqual(ClosetItem.objects.get().status, "available")
        self.assertFalse(closet.collect("ANYTHING1", self.staff))
        later = Shift.objects.create(starts_at=timezone.now(), ends_at=timezone.now() + timedelta(hours=2), location="Cổng B")
        first.shifts.add(later)
        closet.allocate()
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual((first.status, second.status), ("held", "waiting"))  # earlier request wins when a shift reopens

    def test_closing_a_shift_releases_unclaimed_holds(self):
        self.receive([("shirt", "M", 1)])
        self.ask("An")
        self.desk.post(f"/ban-tu-ao/ca/{self.shift.pk}/dong/")
        self.assertEqual(ClosetRequest.objects.get().status, "waiting")
        self.assertEqual(ClosetItem.objects.get().status, "available")

    def test_board_read_reassigns_expired_hold_without_another_donation(self):
        self.receive([("shirt", "M", 1)])
        first = self.ask("An")
        later = Shift.objects.create(starts_at=timezone.now(), ends_at=self.shift.ends_at + timedelta(hours=1), location="B")
        second, _ = closet.submit_request(uuid.uuid4(), "Bình", "shirt", "M", [later])
        Shift.objects.filter(pk=self.shift.pk).update(ends_at=timezone.now())
        self.assertEqual(self.board()["totals"]["held"], 1)
        second.refresh_from_db()
        self.assertEqual((second.item_id, second.shift_id), (first.item_id, later.pk))
        self.assertNotEqual(second.code, first.code)
        self.assertFalse(closet.collect(first.code, self.staff))

    def test_expired_code_reassigns_to_later_shift_but_cannot_claim_it(self):
        self.receive([("shirt", "M", 1)])
        student = self.ask("An")
        later = Shift.objects.create(starts_at=timezone.now(), ends_at=self.shift.ends_at + timedelta(hours=1), location="B")
        student.shifts.add(later)
        old_code = student.code
        self.desk.post(f"/ban-tu-ao/ca/{self.shift.pk}/dong/")
        student.refresh_from_db()
        self.assertEqual((student.status, student.shift_id), ("held", later.pk))
        self.assertFalse(closet.swap(student.pk, "XL", expected_code=old_code))
        self.assertFalse(closet.collect(old_code, self.staff))
        self.assertTrue(closet.collect(student.code, self.staff))

    def test_mixed_inventory_stays_separate_through_demo_swap_collection_and_reset(self):
        self.receive([("shirt", "M", 1)])
        self.desk.post("/ban-tu-ao/demo/nap/")
        self.assertEqual(self.board()["totals"]["available"], 1)
        self.assertEqual(self.board()["registered"], 0)
        self.assertEqual(self.board()["pledgedBags"], 0)
        self.assertEqual([s["id"] for s in self.board()["shifts"]], [self.shift.pk])
        self.assertEqual(Client().get("/tu-ao/bang.json?demo=1").json()["totals"]["waiting"], 5)
        real = self.ask("An")
        waiting = self.ask("Bình", "L")
        demo_bag = Bag.objects.get(demo=True)
        self.receive([("shirt", "M", 3), ("shirt", "L", 5)], str(demo_bag.token))
        judge = ClosetRequest.objects.filter(demo=True).first()
        self.assertTrue(closet.swap(judge.pk, "L"))
        judge.refresh_from_db()
        self.assertTrue(closet.collect(judge.code, self.staff))
        judge.refresh_from_db()
        closet.answer_follow_up(judge, "worn")
        self.assertEqual(closet.board(demo=True)["followUp"]["worn"], 1)
        self.assertEqual(self.board()["followUp"]["answered"], 0)
        self.assertEqual(self.board()["given"], 0)
        self.assertEqual(self.board()["totals"]["available"], 0)
        waiting.refresh_from_db()
        self.assertEqual(waiting.status, "waiting")
        before = self.board()
        self.desk.post("/ban-tu-ao/demo/xoa/")
        self.assertEqual(self.board(), before)
        self.assertTrue(closet.collect(real.code, self.staff))

    def test_reset_refuses_to_modify_legacy_mixed_records(self):
        self.receive([("shirt", "M", 1)])
        student = self.ask("An")
        Bag.objects.update(demo=True)
        with self.assertRaises(CommandError):
            call_command("reset_closet_demo", "--yes")
        student.refresh_from_db()
        self.assertEqual(student.status, "held")
        self.assertIsNotNone(student.item_id)

    def test_privacy_validation_and_retry(self):
        key = uuid.uuid4()
        student = self.ask("Nguyễn Văn Bí Mật", key=key)
        self.ask("Nguyễn Văn Bí Mật", key=key)
        self.assertEqual(ClosetRequest.objects.count(), 1)
        self.assertNotIn("Bí Mật", Client().get("/tu-ao/bang.json").content.decode())
        self.assertNotIn("Bí Mật", Client().get(f"/tu-ao/tui/{self.make_bag().token}/").content.decode())
        for bad in ({"size": "<script>"}, {"display_name": ""}, {"kind": "tank"}):
            data = {"request_id": uuid.uuid4(), "display_name": "A", "kind": "shirt", "size": "M", "shifts": [self.shift.pk], **bad}
            Client().post("/tu-ao/can/", data)
        self.assertEqual(ClosetRequest.objects.count(), 1)
        self.assertEqual(student.status, "waiting")
        self.assertEqual(Client().get("/ban-tu-ao/").status_code, 302)
        self.assertEqual(Client().post("/ban-tu-ao/trao/", {"code": "X"}).status_code, 302)
        self.assertEqual(Client().get("/tu-ao/phieu/" + str(uuid.uuid4()) + "/").status_code, 404)

    def make_bag(self):
        return Bag.objects.create(donor_name="x")

    def test_bag_counts_once_and_watch_alert(self):
        bag = self.make_bag()
        self.receive([("shirt", "L", 2)], str(bag.token))
        self.receive([("shirt", "L", 9)], str(bag.token))  # double submit
        self.assertEqual(ClosetItem.objects.count(), 2)
        Client().post(f"/tu-ao/tui/{bag.token}/theo-doi/", {"kind": "shirt", "size": "xl"})
        self.ask("An", "XL")
        watches = Client().get(f"/tu-ao/tui/{bag.token}/trang-thai.json").json()["watches"]
        self.assertEqual(watches[0]["missing"], 1)
        self.assertIn("<svg", Client().get(f"/tu-ao/tui/{bag.token}/").context["state"]["qr"]["svg"])

    def test_follow_up_is_optional_voluntary_and_aggregated(self):
        self.receive([("shirt", "M", 1)])
        student = self.ask("An")
        client = Client()
        client.post(f"/tu-ao/phieu/{student.ticket}/phan-hoi/", {"answer": "worn"})
        self.assertEqual(FollowUp.objects.count(), 0)  # not received yet
        self.desk.post("/ban-tu-ao/trao/", {"code": ClosetRequest.objects.get().code})
        for _ in range(2):
            client.post(f"/tu-ao/phieu/{student.ticket}/phan-hoi/", {"answer": "worn"})
        self.assertEqual(self.board()["followUp"], {"worn": 1, "answered": 1})

    def test_shift_form_and_desk_receive_validation(self):
        past = (timezone.localtime() - timedelta(hours=3)).strftime("%Y-%m-%dT%H:%M")
        self.desk.post("/ban-tu-ao/ca/", {"starts_at": past, "ends_at": past, "location": "A"})
        self.assertEqual(Shift.objects.count(), 1)
        self.assertEqual(self.receive([("shirt", "M", 0)]).status_code, 302)
        self.assertEqual(Bag.objects.count(), 0)
        self.assertEqual(self.receive([("shirt", "M", 1000)]).status_code, 302)
        self.receive([("shirt", "M", 600), ("shirt", "m", 400)])
        self.receive([("shirt", "M", "²")])
        self.desk.post("/ban-tu-ao/nhan-tui/", {"kind": ["shirt", "shirt"], "size": ["M"], "qty": ["1", "2"]})
        self.assertEqual(ClosetItem.objects.count(), 0)

    @skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locks")
    def test_simultaneous_collect_and_allocation_never_double_book(self):
        self.receive([("shirt", "M", 1)])
        students = [self.ask("An"), self.ask("Bình")]
        code = ClosetRequest.objects.get(status="held").code
        barrier = Barrier(2, timeout=15)

        def collect(_):
            try:
                barrier.wait()
                return closet.collect(code, self.staff)
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(map(bool, pool.map(collect, range(2)))), [False, True])
        self.assertEqual(ClosetRequest.objects.filter(status="held").count(), 0)
        self.assertEqual(ClosetItem.objects.filter(status="given").count(), 1)
        self.assertEqual(students[0].pk != students[1].pk, True)

    @skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locks")
    def test_parallel_requests_for_the_last_shirt(self):
        self.receive([("shirt", "M", 1)])
        barrier = Barrier(3, timeout=15)

        def ask(name):
            try:
                barrier.wait()
                return self.ask(name).pk
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=3) as pool:
            list(pool.map(ask, ["A", "B", "C"]))
        self.assertEqual(ClosetRequest.objects.filter(status="held").count(), 1)
        self.assertEqual(ClosetItem.objects.filter(status="held").count(), 1)


class DemoCommandTests(TransactionTestCase):
    def test_seed_and_reset_touch_only_demo_rows_and_refuse_on_render(self):
        from django.core.management import call_command
        from django.core.management.base import CommandError
        from django.test import override_settings
        from io import StringIO

        real_shift = Shift.objects.create(starts_at=timezone.now(), ends_at=timezone.now() + timedelta(hours=1), location="Thật")
        real = closet.submit_request(uuid.uuid4(), "Người thật", "shirt", "XL", [real_shift])[0]
        out = StringIO()
        call_command("seed_closet_demo", stdout=out)
        call_command("seed_closet_demo", stdout=out)  # idempotent
        self.assertEqual(ClosetRequest.objects.filter(demo=True).count(), 5)
        self.assertEqual(Bag.objects.filter(demo=True).count(), 1)
        names = list(ClosetRequest.objects.filter(demo=True).order_by("created").values_list("display_name", flat=True))
        self.assertEqual(names[0], "Minh Anh")
        with self.assertRaises(CommandError):
            call_command("reset_closet_demo", stdout=out)  # needs --yes
        call_command("reset_closet_demo", "--yes", stdout=out)
        self.assertEqual(ClosetRequest.objects.filter(demo=True).count() + Shift.objects.filter(demo=True).count(), 0)
        self.assertTrue(ClosetRequest.objects.filter(pk=real.pk).exists())
        self.assertTrue(Shift.objects.filter(pk=real_shift.pk).exists())
        with override_settings(ON_RENDER=True), self.assertRaises(CommandError):
            call_command("seed_closet_demo", stdout=out)


class BoardOrderTests(TransactionTestCase):
    def test_sizes_are_listed_s_m_l_xl_then_numeric(self):
        shift = Shift.objects.create(starts_at=timezone.now(), ends_at=timezone.now() + timedelta(hours=1), location="A")
        for size in ("XL", "40", "S", "L", "M", "38"):
            closet.submit_request(uuid.uuid4(), "x", "pants" if size.isdigit() else "shirt", size, [shift])
        sizes = [(row["kind"], row["size"]) for row in closet.board()["rows"]]
        self.assertEqual(sizes, [("shirt", s) for s in ("S", "M", "L", "XL")] + [("pants", "38"), ("pants", "40")])


class ShiftLabelTests(TransactionTestCase):
    def test_label_is_local_time_and_shows_end_date_across_days(self):
        utc = dt_timezone.utc  # stored values come back from the database in UTC
        same_day = Shift(starts_at=datetime(2026, 12, 9, 9, 0, tzinfo=utc), ends_at=datetime(2026, 12, 9, 11, 0, tzinfo=utc), location="A")
        multi_day = Shift(starts_at=datetime(2026, 12, 9, 9, 0, tzinfo=utc), ends_at=datetime(2026, 12, 12, 11, 0, tzinfo=utc), location="B")
        self.assertEqual(str(same_day), "09/12 16:00–18:00 · A")
        self.assertEqual(str(multi_day), "09/12 16:00–12/12 18:00 · B")


class PurgeClosetRowsTests(TransactionTestCase):
    def setUp(self):
        self.staff = get_user_model().objects.create_user(username="vol", is_staff=True, password="S0-long-test-pass")

    def build(self, name):
        shift = Shift.objects.create(starts_at=timezone.now() - timedelta(hours=2), ends_at=timezone.now() - timedelta(hours=1), location="A")
        bag = Bag.objects.create(donor_name=name)
        closet.receive_bag(bag, self.staff, [("shirt", "M", 1)])
        request = closet.submit_request(uuid.uuid4(), name, "shirt", "M", [shift])
        return shift, bag, request

    def test_removes_old_rows_keeps_newer_ones_and_refuses_unsafe_cutoffs(self):
        self.build("old")
        time.sleep(0.05)
        cutoff = timezone.now()
        time.sleep(0.05)
        keep_shift, keep_bag, keep_request = self.build("new")
        Shift.objects.filter(pk=keep_shift.pk).update(ends_at=timezone.now() + timedelta(hours=1))

        with self.assertRaises(CommandError):
            call_command("purge_closet_rows", before=(timezone.now() + timedelta(hours=1)).isoformat(), yes=True)
        with self.assertRaises(CommandError):
            call_command("purge_closet_rows", before=cutoff.isoformat())
        with self.assertRaises(CommandError):
            call_command("purge_closet_rows", before="2026-12-09T11:00:00", yes=True)
        self.assertEqual(Bag.objects.count(), 2)

        call_command("purge_closet_rows", before=cutoff.isoformat(), yes=True)
        self.assertEqual(list(Bag.objects.values_list("donor_name", flat=True)), ["new"])
        self.assertEqual(ClosetRequest.objects.get().display_name, "new")
        self.assertEqual(ClosetItem.objects.count(), 1)
        self.assertEqual(Shift.objects.count(), 1)
        call_command("purge_closet_rows", before=cutoff.isoformat(), yes=True)  # idempotent
        self.assertEqual(Bag.objects.count(), 1)


class SizeNormalizeTests(TransactionTestCase):
    def test_cm_suffix_is_dropped_only_after_a_number(self):
        for typed, expected in [("170", "170"), ("170cm", "170"), ("170 cm", "170"), (" 170  CM ", "170"), ("170cm.", "170"),
                                ("m", "M"), ("xl", "XL"), ("40", "40"), ("cm", "CM")]:
            self.assertEqual(normalize_size(typed), expected, typed)

    def test_a_student_typing_cm_matches_a_donor_who_did_not(self):
        now = timezone.now()
        shift = Shift.objects.create(starts_at=now - timedelta(minutes=5), ends_at=now + timedelta(hours=4), location="A")
        staff = get_user_model().objects.create_user(username="vol", is_staff=True, password="S0-long-test-pass")
        desk = Client()
        desk.force_login(staff)
        response = Client().post("/tu-ao/can/", {"request_id": uuid.uuid4(), "display_name": "An", "kind": "shirt",
                                                 "size": "170 cm", "shifts": [shift.pk]})
        self.assertEqual(response.status_code, 302)
        desk.post("/ban-tu-ao/nhan-tui/", {"bag": "", "request_id": uuid.uuid4(), "kind": ["shirt"], "size": ["170"], "qty": ["1"]})
        ticket = ClosetRequest.objects.get()
        self.assertEqual((ticket.size, ticket.status), ("170", "held"))
        self.assertEqual(list(ClosetItem.objects.values_list("size", flat=True)), ["170"])


class HackathonUpgradeTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        now = timezone.now()
        self.shift = Shift.objects.create(starts_at=now - timedelta(minutes=5), ends_at=now + timedelta(hours=4), location="Phòng CLB")
        self.desk = Client()
        self.staff = get_user_model().objects.create_user(username="vol", is_staff=True, password="S0-long-test-pass")
        self.desk.force_login(self.staff)

    def test_pledged_in_transit_counts_on_board_before_intake(self):
        student_client = Client()
        for name in ("An", "Bình", "Chi", "Dũng", "Em"):
            student_client.post("/tu-ao/can/", {"request_id": uuid.uuid4(), "display_name": name, "kind": "shirt",
                                                "size": "M", "shifts": [self.shift.pk]})
        donor = Client()
        donor.post("/tu-ao/tang/", {"request_id": uuid.uuid4(), "donor_name": "Chị Hoa", "kind": ["shirt", "shirt"], "size": ["M", "L"], "qty": ["3", "5"]})
        board = Client().get("/tu-ao/bang.json").json()
        row_m = next(row for row in board["rows"] if (row["kind"], row["size"]) == ("shirt", "M"))
        self.assertEqual((row_m["missing"], row_m["pledged"], row_m["netMissing"], board["pledgedBags"]), (5, 3, 2, 1))
        bag = Bag.objects.get()
        self.desk.post("/ban-tu-ao/nhan-tui/", {"bag": str(bag.token), "kind": ["shirt", "shirt"], "size": ["M", "L"], "qty": ["3", "5"]})
        board_after = Client().get("/tu-ao/bang.json").json()
        row_m_after = next(row for row in board_after["rows"] if (row["kind"], row["size"]) == ("shirt", "M"))
        self.assertEqual((row_m_after["missing"], row_m_after["pledged"], board_after["pledgedBags"]), (2, 0, 0))

    def test_same_size_swap_is_noop_and_preserves_code(self):
        closet.receive_bag(Bag.objects.create(donor_name="x"), self.staff, [("shirt", "M", 1)])
        req, _ = closet.submit_request(uuid.uuid4(), "An", "shirt", "M", [self.shift])
        original_code = req.code
        self.assertFalse(closet.swap(req.pk, "m", "shirt"))
        Client().post(f"/tu-ao/phieu/{req.ticket}/doi-co/", {"size": "M", "kind": "shirt"})
        req.refresh_from_db()
        self.assertEqual((req.status, req.code, req.swaps), ("held", original_code, 0))

    def test_ticket_qr_session_recovery_and_bag_deeplink(self):
        closet.receive_bag(Bag.objects.create(donor_name="x"), self.staff, [("shirt", "M", 1)])
        student = Client()
        res = student.post("/tu-ao/can/", {"request_id": uuid.uuid4(), "display_name": "Bí Mật", "kind": "shirt",
                                            "size": "M", "shifts": [self.shift.pk]}, follow=True)
        ticket_state = res.context["state"]["ticket"]
        self.assertIn("<svg", ticket_state["codeQr"])
        self.assertIn(f"/ban-tu-ao/?code={ticket_state['code']}", ticket_state["pickupLink"])

        donor = Client()
        donor.post("/tu-ao/tang/", {"request_id": uuid.uuid4(), "donor_name": "Donor Bí Mật", "kind": ["shirt"], "size": ["L"], "qty": ["2"]})
        bag = Bag.objects.get(donor_name="Donor Bí Mật")
        student_home = student.get("/tu-ao/").context["state"]["saved"]
        self.assertEqual(len(student_home["tickets"]), 1)
        self.assertNotIn("Bí Mật", str(student_home))
        donor_home = donor.get("/tu-ao/").context["state"]["saved"]
        self.assertEqual(donor_home["bags"][0]["token"], str(bag.token))
        self.assertNotIn("Bí Mật", str(donor_home))

        desk_res = self.desk.get(f"/ban-tu-ao/?bag={bag.token}")
        self.assertEqual(desk_res.context["state"]["selectedBag"], str(bag.token))

    def test_live_desk_json_and_staff_demo_controls(self):
        from django.test import override_settings

        self.assertEqual(Client().get("/ban-tu-ao/trang-thai.json").status_code, 302)
        self.assertEqual(Client().post("/ban-tu-ao/demo/nap/").status_code, 302)

        self.desk.post("/ban-tu-ao/demo/nap/")
        live = self.desk.get("/ban-tu-ao/trang-thai.json").json()
        self.assertTrue(live["demo"]["enabled"])
        self.assertTrue(live["demo"]["active"])
        self.assertEqual(len(live["waiting"]), 5)
        self.assertEqual(len(live["pending"]), 1)
        self.assertIn("<svg", live["demo"]["judge"]["qr"])
        self.assertIn("<svg", live["demo"]["bag"]["qr"])

        self.desk.post("/ban-tu-ao/demo/xoa/")
        self.assertEqual(ClosetRequest.objects.filter(demo=True).count(), 0)

        with override_settings(ON_RENDER=True):
            self.assertEqual(self.desk.post("/ban-tu-ao/demo/nap/").status_code, 404)
            self.assertEqual(Client().get("/tu-ao/bang.json?demo=1").status_code, 404)

    def test_desk_displays_total_even_when_the_preview_is_full(self):
        ClosetRequest.objects.bulk_create([
            ClosetRequest(request_id=uuid.uuid4(), display_name=str(i), kind="shirt", size="M")
            for i in range(41)
        ])
        payload = self.desk.get("/ban-tu-ao/trang-thai.json").json()
        self.assertEqual((payload["waitingCount"], len(payload["waiting"])), (41, 40))

    def test_waiting_student_can_update_ended_shifts(self):
        ended = Shift.objects.create(starts_at=timezone.now() - timedelta(hours=3), ends_at=timezone.now() - timedelta(hours=1), location="Old")
        req, _ = closet.submit_request(uuid.uuid4(), "An", "shirt", "M", [ended])
        closet.receive_bag(Bag.objects.create(donor_name="x"), self.staff, [("shirt", "M", 1)])
        req.refresh_from_db()
        self.assertEqual(req.status, "waiting")
        Client().post(f"/tu-ao/phieu/{req.ticket}/chon-ca/", {"shifts": [self.shift.pk]})
        req.refresh_from_db()
        self.assertEqual(req.status, "held")

    def test_rate_limit_blocks_post_burst_with_429(self):
        from django.test import override_settings

        with override_settings(RATE_LIMITS={"auth": (2, 60), "public_create": (2, 60), "public_mutate": (2, 60)}):
            c = Client()
            for _ in range(2):
                res = c.post("/tu-ao/can/", {"request_id": uuid.uuid4(), "display_name": "A", "kind": "shirt",
                                             "size": "M", "shifts": [self.shift.pk]})
                self.assertEqual(res.status_code, 302)
            blocked = c.post("/tu-ao/can/", {"request_id": uuid.uuid4(), "display_name": "B", "kind": "shirt",
                                             "size": "M", "shifts": [self.shift.pk]})
            self.assertEqual(blocked.status_code, 429)
            self.assertEqual(ClosetRequest.objects.count(), 2)
