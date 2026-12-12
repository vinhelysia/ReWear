import uuid

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from .models import Distribution, Donation, Match, Need, Notification, Profile

PASSWORD = "S0-long-test-pass"
User = get_user_model()


class ApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)

    def csrf(self):
        self.client.get("/api/v1/auth/me")
        return {"HTTP_X_CSRFTOKEN": self.client.cookies["csrftoken"].value}

    def post(self, path, data=None):
        return self.client.post("/api/v1/" + path, data or {}, content_type="application/json", **self.csrf())

    def register(self, email="mai@example.org", name="Mai"):
        return self.post("auth/register", {"email": email, "password": PASSWORD, "fullName": name})

    def test_guest_gets_401_and_a_csrf_cookie(self):
        response = self.client.get("/api/v1/auth/me")
        self.assertEqual(response.status_code, 401)
        self.assertIn("csrftoken", response.cookies)

    def test_post_without_csrf_is_refused(self):
        response = self.client.post("/api/v1/auth/login", {"email": "a@b.co", "password": "x"}, content_type="application/json")
        self.assertEqual(response.status_code, 403)

    def test_register_has_no_activity_until_chosen_and_keeps_it(self):
        self.assertEqual(self.register().json(), {"ok": True})
        me = self.client.get("/api/v1/auth/me").json()
        self.assertEqual((me["name"], me["email"], me["role"]), ("Mai", "mai@example.org", None))
        self.assertEqual(self.post("auth/activity", {"activity": "ORGANIZATION"}).status_code, 400)
        self.assertEqual(self.post("auth/activity", {"activity": "DONOR"}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/auth/me").json()["role"], "DONOR")
        self.post("auth/activity", {"activity": "RECEIVER"})
        self.assertEqual(self.client.get("/api/v1/auth/me").json()["role"], "RECEIVER")

    def test_duplicate_and_weak_registrations_are_refused_alike(self):
        self.register()
        other = Client(enforce_csrf_checks=True)
        other.get("/api/v1/auth/me")
        headers = {"HTTP_X_CSRFTOKEN": other.cookies["csrftoken"].value}
        for payload in ({"email": "MAI@example.org", "password": PASSWORD, "fullName": "X"},
                        {"email": "new@example.org", "password": "123", "fullName": "X"},
                        {"email": "not-an-email", "password": PASSWORD, "fullName": "X"}):
            response = other.post("/api/v1/auth/register", payload, content_type="application/json", **headers)
            self.assertEqual((response.status_code, response.json()["code"]), (400, "INVALID"))

    def test_login_logout_and_legacy_username(self):
        User.objects.create_user(username="lan", password=PASSWORD)
        self.assertEqual(self.post("auth/login", {"email": "lan", "password": "wrong"}).status_code, 401)
        self.assertEqual(self.post("auth/login", {"email": "lan", "password": PASSWORD}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 200)
        self.assertEqual(self.post("auth/logout").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)

    def test_staff_are_organization_and_cannot_pick_an_activity(self):
        User.objects.create_user(username="vol", password=PASSWORD, is_staff=True)
        self.post("auth/login", {"email": "vol", "password": PASSWORD})
        self.assertEqual(self.client.get("/api/v1/auth/me").json()["role"], "ORGANIZATION")
        self.assertEqual(self.post("auth/activity", {"activity": "DONOR"}).status_code, 403)

    def test_disabled_account_is_reported_after_the_password_matches(self):
        User.objects.create_user(username="off", password=PASSWORD, is_active=False)
        self.assertEqual(self.post("auth/login", {"email": "off", "password": "wrong"}).json()["code"], "BAD_CREDENTIALS")
        self.assertEqual(self.post("auth/login", {"email": "off", "password": PASSWORD}).json()["code"], "ACCOUNT_DISABLED")

    def test_login_is_throttled(self):
        statuses = [self.post("auth/login", {"email": "x", "password": "y"}).status_code for _ in range(12)]
        self.assertEqual(statuses[:10], [401] * 10)
        self.assertEqual(statuses[10:], [429, 429])

    def test_profile_update(self):
        self.register()
        self.assertEqual(self.post("auth/profile", {"name": "Mai Lê"}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/auth/me").json()["name"], "Mai Lê")

    @override_settings(CLOSET_EMAIL_ENABLED=True, DEFAULT_FROM_EMAIL="club@example.org", SITE_URL="https://example.org",
                       EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_password_reset_round_trip_and_no_account_leak(self):
        User.objects.create_user(username="mai@example.org", email="mai@example.org", password=PASSWORD)
        self.assertEqual(self.post("auth/forgot-password", {"email": "ghost@example.org"}).status_code, 200)
        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(self.post("auth/forgot-password", {"email": "mai@example.org"}).status_code, 200)
        token = mail.outbox[0].body.split("token=")[1].split()[0]
        self.assertEqual(self.post("auth/reset-password", {"token": token, "password": "123"}).status_code, 400)
        self.assertEqual(self.post("auth/reset-password", {"token": token, "password": "A-brand-new-pass-9"}).status_code, 200)
        self.assertEqual(self.post("auth/reset-password", {"token": token, "password": "Another-pass-77"}).status_code, 400)
        self.assertEqual(self.post("auth/login", {"email": "mai@example.org", "password": "A-brand-new-pass-9"}).status_code, 200)

    def test_notifications_are_private_and_markable(self):
        self.assertEqual(self.client.get("/api/v1/notifications").status_code, 401)
        self.register()
        mine = User.objects.get(username="mai@example.org")
        other = User.objects.create_user(username="other", password=PASSWORD)
        first, second = Notification.objects.create(user=mine, text="một"), Notification.objects.create(user=mine, text="hai")
        theirs = Notification.objects.create(user=other, text="của người khác")
        rows = self.client.get("/api/v1/notifications").json()
        self.assertEqual([row["title"] for row in rows], ["hai", "một"])
        self.assertTrue(all(row["readAt"] is None for row in rows))
        self.assertEqual(self.post(f"notifications/{theirs.pk}/read").status_code, 404)
        self.assertEqual(self.post(f"notifications/{first.pk}/read").status_code, 200)
        self.assertEqual(self.post("notifications/read-all").status_code, 200)
        self.assertTrue(all(row["readAt"] for row in self.client.get("/api/v1/notifications").json()))
        theirs.refresh_from_db()
        self.assertIsNone(theirs.read_at)

    def test_community_needs_fold_sizes_and_hide_people(self):
        a, b = (User.objects.create_user(username=name, password=PASSWORD) for name in ("a", "b"))
        for owner, size in ((a, "170"), (b, "170cm")):
            Need.objects.create(receiver=owner, request_id=uuid.uuid4(), category="shirt", size=size, quantity=2)
        Need.objects.create(receiver=a, request_id=uuid.uuid4(), category="pants", size="M", quantity=1, status="fulfilled")
        rows = Client().get("/api/v1/community-needs").json()
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0]["category"], rows[0]["size"], rows[0]["quantity"], rows[0]["fulfilled"]), ("Áo", "170", 4, 0))
        self.assertNotIn("a", [key for key in rows[0] if key not in ("id", "category", "size", "quantity", "fulfilled")])
        self.assertEqual(set(rows[0]), {"id", "category", "size", "quantity", "fulfilled"})

    def test_impact_counts_only_completed_handovers(self):
        donor, receiver = (User.objects.create_user(username=name, password=PASSWORD) for name in ("d", "r"))
        donation = Donation.objects.create(donor=donor, request_id=uuid.uuid4(), category="shirt", size="M",
                                           condition="good", quantity=5, status="verified")
        need = Need.objects.create(receiver=receiver, request_id=uuid.uuid4(), category="shirt", size="M", quantity=3)
        done = Match.objects.create(donation=donation, need=need, quantity=3, status="completed")
        Match.objects.create(donation=donation, need=need, quantity=1, status="scheduled")
        Distribution.objects.create(match=done, scheduled_at=timezone.now(), location="CLB")
        Need.objects.filter(pk=need.pk).update(status="fulfilled")
        self.assertEqual(Client().get("/api/v1/analytics/public").json(),
                         {"items": 3, "handovers": 1, "fulfilled": 1, "beneficiaries": 1})
        self.assertEqual(Client().get("/api/v1/analytics/donor").status_code, 401)
        mine = Client()
        mine.login(username="d", password=PASSWORD)
        self.assertEqual(mine.get("/api/v1/analytics/donor").json(), {"items": 3, "handovers": 1})

    def test_spa_routes_and_legacy_catalogue(self):
        self.assertEqual(Client().get("/dong-phuc/").status_code, 200)
        self.assertEqual(Client().get("/no-such-page").status_code, 404)
        self.assertEqual(Client().get("/tu-ao/").status_code, 200)
        self.assertEqual(Profile.objects.count(), 0)
