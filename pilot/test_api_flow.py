import json
import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.utils import timezone

from .models import ApiReceipt, Donation, Match, Need, Notification

User = get_user_model()
INSPECTION = {"physical": True, "category": "Áo", "size": "M", "condition": "GOOD", "notes": "Sạch", "storage": "Kệ A"}


class Person:
    def __init__(self, username, activity=None, staff=False):
        self.user = User.objects.create_user(username=username, password="S0-long-test-pass", is_staff=staff)
        self.client = Client(enforce_csrf_checks=True)
        self.client.force_login(self.user)
        if activity:
            session = self.client.session
            session["member_activity"] = activity
            session.save()
        self.client.get("/api/v1/auth/me")

    def get(self, path):
        return self.client.get("/api/v1/" + path)

    def post(self, path, data=None, key=None, method="post"):
        headers = {"HTTP_X_CSRFTOKEN": self.client.cookies["csrftoken"].value}
        if key:
            headers["HTTP_IDEMPOTENCY_KEY"] = key
        return getattr(self.client, method)("/api/v1/" + path, json.dumps(data or {}), content_type="application/json", **headers)


class WorkflowApiTests(TestCase):
    def setUp(self):
        self.donor = Person("donor", "donor")
        self.receiver = Person("receiver", "receiver")
        self.org = Person("club", staff=True)

    def donate(self, **extra):
        item = {"category": "Áo", "size": "m", "quantity": 3, "condition": "GOOD", "title": "Áo sơ mi", "description": "Còn mới",
                "submitNow": True, **extra}
        return self.donor.post("donations", item, key=str(uuid.uuid4()))

    def need(self, quantity=2, category="Áo", size="M"):
        return self.receiver.post("needs", {"category": category, "size": size, "quantity": quantity, "notes": "Đi phỏng vấn",
                                            "area": "Q1"}, key=str(uuid.uuid4()))

    def approve(self, donation_id, quantity=3, **override):
        return self.org.post(f"verification/{donation_id}/approve",
                             {"verifiedQuantity": quantity, "inspection": {**INSPECTION, **override}}, key=str(uuid.uuid4()))

    def test_whole_lifecycle_in_the_shapes_the_web_app_expects(self):
        need_id = self.need().json()["id"]
        donation_id = self.donate().json()["id"]
        row = self.donor.get("donations/" + donation_id).json()
        self.assertEqual((row["status"], row["verifiedQuantity"], row["condition"], row["category"], row["size"]), ("PENDING", 0, "GOOD", "Áo", "M"))
        self.assertNotIn("donorRef", row)
        self.assertEqual(self.approve(donation_id).status_code, 200)
        self.assertEqual(self.donor.get("donations/" + donation_id).json()["status"], "APPROVED")
        self.assertEqual(self.donor.get("donations/" + donation_id).json()["verifiedQuantity"], 3)

        suggested = self.org.get("matches").json()
        self.assertEqual([(m["status"], m["quantity"], m["donationId"], m["needId"]) for m in suggested],
                         [("SUGGESTED", 2, donation_id, need_id)])
        match_id = suggested[0]["id"]
        self.assertEqual(self.receiver.get("matches").json(), [])
        self.assertEqual(self.org.post(f"matches/{match_id}/approve").status_code, 200)
        self.assertEqual(self.receiver.get("matches").json()[0]["status"], "APPROVED")
        self.assertEqual(self.receiver.post(f"matches/{match_id}/confirm").status_code, 200)
        waiting = self.receiver.get("distributions").json()
        self.assertEqual([(d["status"], d["matchId"], d["id"].startswith("pending-")) for d in waiting], [("PENDING", match_id, True)])

        later = (timezone.now() + timedelta(days=2)).isoformat()
        scheduled = self.org.post("distributions", {"matchId": match_id, "scheduledAt": later, "pickupLocation": "CLB", "instructions": "Mang CCCD"})
        dist_id = scheduled.json()["id"]
        row = self.receiver.get("distributions").json()[0]
        self.assertEqual((row["status"], row["location"], row["instructions"]), ("SCHEDULED", "CLB", "Mang CCCD"))
        self.assertEqual(self.org.post(f"distributions/{dist_id}/reschedule",
                                       {"scheduledAt": later, "location": "Phòng B", "instructions": ""}).status_code, 200)
        self.assertEqual(self.receiver.get("distributions").json()[0]["status"], "RESCHEDULED")
        self.assertEqual(self.org.post(f"distributions/{dist_id}/complete").status_code, 200)

        done = self.receiver.get("distributions").json()[0]
        self.assertEqual(done["status"], "COMPLETED")
        self.assertIn("completedAt", done)
        need = self.receiver.get("needs/" + need_id).json()
        self.assertEqual((need["status"], need["fulfilled"], need["quantity"]), ("FULFILLED", 2, 2))
        self.assertEqual(self.donor.get("analytics/donor").json(), {"items": 2, "handovers": 1})
        donation = self.org.get("donations/" + donation_id).json()
        self.assertEqual((donation["reserved"] if "reserved" in donation else 0, donation["distributed"]), (0, 2))
        self.assertTrue(Notification.objects.filter(user=self.donor.user).exists())
        self.assertEqual(self.org.post(f"distributions/{dist_id}/complete").status_code, 409)

    def test_replaying_a_donation_with_the_same_key_creates_one_row(self):
        key = str(uuid.uuid4())
        item = {"category": "Quần", "size": "L", "quantity": 1, "condition": "WORN", "submitNow": True,
                "additional": [{"category": "Váy", "size": "S", "quantity": 2}]}
        first = self.donor.post("donations", item, key=key)
        again = self.donor.post("donations", item, key=key)
        self.assertEqual(first.json(), again.json())
        self.assertEqual(Donation.objects.count(), 2)
        self.assertEqual(Donation.objects.filter(category="pants").count(), 1)
        self.assertEqual(Donation.objects.get(category="Váy").condition, "good")

    def test_things_the_models_cannot_hold_are_refused_not_dropped(self):
        draft = self.donor.post("donations", {"category": "Áo", "size": "M", "quantity": 1, "submitNow": False})
        self.assertEqual((draft.status_code, draft.json()["code"]), (422, "DRAFTS_UNSUPPORTED"))
        photo = self.donor.client.post("/api/v1/donations", {"metadata": json.dumps({"category": "Áo", "size": "M", "quantity": 1, "submitNow": True}),
                                                             "photo": __import__("io").BytesIO(b"x")},
                                       HTTP_X_CSRFTOKEN=self.donor.client.cookies["csrftoken"].value)
        self.assertEqual(photo.status_code, 422)
        self.assertEqual(Donation.objects.count(), 0)
        donation_id = self.donate().json()["id"]
        partial = self.approve(donation_id, quantity=2)
        self.assertEqual((partial.status_code, partial.json()["code"]), (422, "PARTIAL_UNSUPPORTED"))
        self.assertEqual(self.receiver.post("needs/1/cancel").status_code, 422)
        self.assertEqual(self.receiver.post("needs/1", method="patch").status_code, 422)

    def test_roles_and_privacy(self):
        donation_id = self.donate().json()["id"]
        need_id = self.need().json()["id"]
        guest = Client()
        self.assertEqual(guest.get("/api/v1/donations").status_code, 401)
        self.assertEqual(self.donor.get("needs").status_code, 403)
        self.assertEqual(self.receiver.get("donations").status_code, 403)
        self.assertEqual(self.receiver.get("donations/" + donation_id).status_code, 403)
        stranger = Person("stranger", "donor")
        self.assertEqual(stranger.get("donations/" + donation_id).status_code, 404)
        self.assertEqual(stranger.get("donations").json(), [])
        self.assertEqual(self.donor.post(f"verification/{donation_id}/approve", {}).status_code, 403)
        self.assertEqual(self.receiver.post("matching/generate").status_code, 403)
        self.assertEqual(self.donor.post("needs", {"category": "Áo", "size": "M", "quantity": 1}).status_code, 403)
        org_view = self.org.get("needs/" + need_id).json()
        self.assertIn("receiverRef", org_view)
        self.assertNotIn("receiverRef", self.receiver.get("needs/" + need_id).json())
        self.assertNotIn(str(self.receiver.user.pk), json.dumps(self.org.get("matches").json()))

    def test_refusing_and_rejecting_release_the_stock_and_never_loop(self):
        self.need()
        donation_id = self.donate().json()["id"]
        self.approve(donation_id)
        match_id = self.org.get("matches").json()[0]["id"]
        self.assertEqual(self.org.post(f"matches/{match_id}/reject").status_code, 200)
        self.assertEqual(self.org.get("matches").json()[0]["status"], "REJECTED")
        self.assertEqual(self.org.post(f"matches/{match_id}/reject").status_code, 409)
        self.org.post("matching/generate")
        self.assertEqual(len(self.org.get("matches").json()), 1)  # the refused pair is not proposed again
        other = self.org.post(f"verification/{self.donate().json()['id']}/reject", {"reason": ""})
        self.assertEqual(other.status_code, 400)

    def test_receiver_cannot_confirm_someone_elses_match(self):
        self.need()
        self.approve(self.donate().json()["id"])
        match_id = self.org.get("matches").json()[0]["id"]
        self.org.post(f"matches/{match_id}/approve")
        intruder = Person("intruder", "receiver")
        self.assertEqual(intruder.post(f"matches/{match_id}/confirm").status_code, 404)
        self.assertEqual(self.receiver.post(f"matches/{match_id}/decline").status_code, 200)
        self.assertEqual(self.receiver.get("matches").json()[0]["status"], "CANCELLED")

    def test_scheduling_needs_a_future_aware_time_and_a_place(self):
        self.need()
        self.approve(self.donate().json()["id"])
        match_id = self.org.get("matches").json()[0]["id"]
        self.org.post(f"matches/{match_id}/approve")
        self.receiver.post(f"matches/{match_id}/confirm")
        future = (timezone.now() + timedelta(days=1)).isoformat()
        past = (timezone.now() - timedelta(days=1)).isoformat()
        for bad in ({"scheduledAt": past, "pickupLocation": "CLB"}, {"scheduledAt": future, "pickupLocation": " "},
                    {"scheduledAt": "2030-01-01T10:00:00", "pickupLocation": "CLB"}, {"scheduledAt": "nonsense", "pickupLocation": "CLB"}):
            self.assertEqual(self.org.post("distributions", {"matchId": match_id, **bad}).status_code, 400)
        self.assertEqual(self.org.post("distributions", {"matchId": "pending-1", "scheduledAt": future, "pickupLocation": "CLB"}).status_code, 404)
        self.assertEqual(self.org.post("distributions/pending-1/cancel").status_code, 409)

    def test_free_text_categories_match_by_meaning_not_spelling(self):
        self.need(category="Áo Sơ  Mi", size="40cm")
        self.approve(self.donate(category="áo sơ mi", size="40").json()["id"], category="áo sơ mi", size="40")
        self.assertEqual(len(self.org.get("matches").json()), 1)
        self.assertEqual(Need.objects.get().get_category_display(), "Áo Sơ Mi")
        community = Client().get("/api/v1/community-needs").json()
        self.assertEqual([(row["category"], row["size"], row["quantity"]) for row in community], [("Áo Sơ Mi", "40", 2)])
        target = community[0]["id"]
        self.assertEqual(self.donate(category="áo sơ mi", size="40", targetedNeedId=target).status_code, 200)
        self.assertEqual(self.donate(targetedNeedId="0" * 16).status_code, 409)

    def test_legacy_code_and_new_label_are_the_same_category(self):
        from . import flows
        for text, code in (("Áo", "shirt"), ("áo khoác", "jacket"), ("shirt", "shirt"), (" Khác ", "other"), ("Váy", "Váy")):
            self.assertEqual(flows.canonical_category(text), code)

    def test_a_key_is_replayed_for_state_changes_too(self):
        self.need()
        donation_id = self.donate().json()["id"]
        key = str(uuid.uuid4())
        body = {"verifiedQuantity": 3, "inspection": INSPECTION}
        self.assertEqual(self.org.post(f"verification/{donation_id}/approve", body, key=key).status_code, 200)
        self.assertEqual(self.org.post(f"verification/{donation_id}/approve", body, key=key).status_code, 200)
        self.assertEqual(self.org.post(f"verification/{donation_id}/approve", body, key=str(uuid.uuid4())).status_code, 409)
        self.assertEqual(ApiReceipt.objects.filter(key=key).count(), 1)
        self.assertEqual(Match.objects.count(), 1)
