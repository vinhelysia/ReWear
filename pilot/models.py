import secrets
import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


def pickup_code():
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(10))


class Uniform(models.Model):
    class Size(models.TextChoices):
        S = "S", "S"
        M = "M", "M"
        L = "L", "L"
        XL = "XL", "XL"

    name = models.CharField("Tên đồng phục", max_length=100)
    size = models.CharField("Cỡ trên nhãn", max_length=10, choices=Size.choices)
    style = models.CharField("Loại", max_length=6, choices=[("sport", "Áo thể dục"), ("shirt", "Áo sơ mi"), ("pants", "Quần")])
    received = models.PositiveIntegerField("Tổng đã kiểm nhận", default=0)

    class Meta:
        ordering = ["name", "size"]
        constraints = [models.UniqueConstraint(fields=["name", "size"], name="unique_uniform_size")]

    def __str__(self):
        return f"{self.name} · Cỡ {self.size}"


class Intake(models.Model):
    request_id = models.UUIDField(unique=True)
    uniform = models.ForeignKey(Uniform, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    counted_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    created = models.DateTimeField(auto_now_add=True)


class Reservation(models.Model):
    class Status(models.TextChoices):
        HELD = "held", "Đang giữ"
        COLLECTED = "collected", "Đã trao"
        RELEASED = "released", "Đã trả chỗ"
        EXPIRED = "expired", "Đã hết hạn giữ"

    uniform = models.ForeignKey(Uniform, on_delete=models.PROTECT, related_name="bookings")
    # Keep the original anonymous session handle; it is not an account ID.
    owner = models.UUIDField(db_index=True)
    member = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.PROTECT,
                               related_name="uniform_reservations")
    expires_at = models.DateTimeField(null=True, db_index=True)
    request_id = models.UUIDField()
    code = models.CharField(max_length=10, unique=True, default=pickup_code)
    status = models.CharField(max_length=10, choices=Status, default=Status.HELD)
    created = models.DateTimeField(auto_now_add=True)
    handled_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    handled_at = models.DateTimeField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["owner", "request_id"], name="unique_parent_request"),
            models.UniqueConstraint(fields=["member", "request_id"], name="unique_member_reservation"),
        ]


class Category(models.TextChoices):
    SHIRT = "shirt", "Áo"
    PANTS = "pants", "Quần"
    SPORT = "sport", "Đồ thể dục"
    JACKET = "jacket", "Áo khoác"
    OTHER = "other", "Khác"


class Condition(models.TextChoices):
    LIKE_NEW = "like_new", "Như mới"
    GOOD = "good", "Còn tốt"
    FAIR = "fair", "Dùng được"


class Profile(models.Model):
    class Role(models.TextChoices):
        DONOR = "donor", "Người quyên góp"
        RECEIVER = "receiver", "Người nhận"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    role = models.CharField(max_length=8, choices=Role, blank=True, default="")
    full_name = models.CharField(max_length=80)


class Donation(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending_verification", "Chờ kiểm tra"
        VERIFIED = "verified", "Đã vào kho"
        REJECTED = "rejected", "Bị từ chối"

    donor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="donations")
    request_id = models.UUIDField(unique=True)
    category = models.CharField(max_length=6, choices=Category)
    size = models.CharField(max_length=20)
    condition = models.CharField(max_length=8, choices=Condition)
    quantity = models.PositiveSmallIntegerField()
    note = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=20, choices=Status, default=Status.PENDING)
    reject_reason = models.CharField(max_length=200, blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    reviewed_at = models.DateTimeField(null=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created"]

    def __str__(self):
        return f"{self.get_category_display()} · {self.size} × {self.quantity}"


class Need(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Đang chờ ghép"
        PARTIAL = "partially_fulfilled", "Đã nhận một phần"
        FULFILLED = "fulfilled", "Đã đủ"

    receiver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="needs")
    request_id = models.UUIDField(unique=True)
    category = models.CharField(max_length=6, choices=Category)
    size = models.CharField(max_length=20)
    quantity = models.PositiveSmallIntegerField()
    note = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=20, choices=Status, default=Status.OPEN)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created"]

    def __str__(self):
        return f"{self.get_category_display()} · {self.size} × {self.quantity}"


class Match(models.Model):
    class Status(models.TextChoices):
        PROPOSED = "proposed", "Chờ tổ chức duyệt"
        HELD = "held", "Đã giữ, chờ người nhận"
        CONFIRMED = "confirmed", "Người nhận đồng ý, chờ lên lịch"
        SCHEDULED = "scheduled", "Đã lên lịch"
        COMPLETED = "completed", "Đã bàn giao"
        DECLINED = "declined", "Tổ chức không duyệt"
        RELEASED = "released", "Người nhận từ chối"
        EXPIRED = "expired", "Hết hạn xác nhận"
        RECALLED = "recalled", "Tổ chức đã thu hồi"
        CANCELLED = "cancelled", "Đã hủy lịch"

    donation = models.ForeignKey(Donation, on_delete=models.PROTECT, related_name="matches")
    need = models.ForeignKey(Need, on_delete=models.PROTECT, related_name="matches")
    quantity = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=10, choices=Status, default=Status.PROPOSED)
    expires_at = models.DateTimeField(null=True, db_index=True)
    created = models.DateTimeField(auto_now_add=True)

    @property
    def reference(self):
        """Human cross-check shared by the two cards, never an access credential."""
        return f"RW-{self.pk:06d}"

    class Meta:
        ordering = ["created"]
        constraints = [models.CheckConstraint(condition=models.Q(quantity__gt=0), name="match_quantity_positive")]


class Distribution(models.Model):
    class Status(models.TextChoices):
        SCHEDULED = "scheduled", "Đã lên lịch"
        HANDED_OVER = "handed_over", "Đã bàn giao"
        CANCELLED = "cancelled", "Đã hủy"

    match = models.OneToOneField(Match, on_delete=models.PROTECT, related_name="distribution")
    scheduled_at = models.DateTimeField()
    location = models.CharField(max_length=120)
    status = models.CharField(max_length=12, choices=Status, default=Status.SCHEDULED)
    reschedules = models.PositiveSmallIntegerField(default=0)
    handled_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    handled_at = models.DateTimeField(null=True)


class Notification(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    text = models.CharField(max_length=200)
    created = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True)

    class Meta:
        ordering = ["-created", "-id"]


class LifecycleEvent(models.Model):
    kind = models.CharField(max_length=24)
    donation = models.ForeignKey(Donation, null=True, on_delete=models.SET_NULL, related_name="+")
    need = models.ForeignKey(Need, null=True, on_delete=models.SET_NULL, related_name="+")
    match = models.ForeignKey(Match, null=True, on_delete=models.SET_NULL, related_name="+")
    quantity = models.PositiveSmallIntegerField(default=0)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created", "-id"]


class Shift(models.Model):
    """A pickup session (ca nhận đồ) run by the club."""
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    location = models.CharField(max_length=120)
    note = models.CharField(max_length=200, blank=True)
    demo = models.BooleanField(default=False)

    class Meta:
        ordering = ["starts_at", "id"]

    def __str__(self):
        start, end = timezone.localtime(self.starts_at), timezone.localtime(self.ends_at)
        end_text = f"{end:%H:%M}" if end.date() == start.date() else f"{end:%d/%m %H:%M}"
        return f"{start:%d/%m %H:%M}–{end_text} · {self.location}"


class Bag(models.Model):
    """A donor's bag. The token goes in the QR on the bag and opens a public, name-free status page."""
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    # Separate namespaces: a donor pledge and a new walk-in intake are distinct actions.
    pledge_id = models.UUIDField(null=True, unique=True, editable=False)
    pledge_owner = models.UUIDField(null=True, editable=False)
    intake_id = models.UUIDField(null=True, unique=True, editable=False)
    donor_name = models.CharField(max_length=60, blank=True)
    created = models.DateTimeField(auto_now_add=True)
    received_at = models.DateTimeField(null=True)
    received_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    demo = models.BooleanField(default=False)


class BagLine(models.Model):
    bag = models.ForeignKey(Bag, on_delete=models.CASCADE, related_name="lines")
    kind = models.CharField(max_length=6, choices=Category)
    size = models.CharField(max_length=10)
    declared = models.PositiveSmallIntegerField(default=0)
    received = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["bag", "kind", "size"], name="unique_bag_line")]


class BagWatch(models.Model):
    """A donor asked to be alerted on the bag page when this size is short."""
    bag = models.ForeignKey(Bag, on_delete=models.CASCADE, related_name="watches")
    kind = models.CharField(max_length=6, choices=Category)
    size = models.CharField(max_length=10)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["bag", "kind", "size"], name="unique_bag_watch")]


class ClosetItem(models.Model):
    """One physical garment counted at the desk."""
    class Status(models.TextChoices):
        AVAILABLE = "available", "Có sẵn"
        HELD = "held", "Đang giữ"
        GIVEN = "given", "Đã trao"

    bag = models.ForeignKey(Bag, on_delete=models.PROTECT, related_name="items")
    kind = models.CharField(max_length=6, choices=Category)
    size = models.CharField(max_length=10)
    status = models.CharField(max_length=9, choices=Status, default=Status.AVAILABLE)
    created = models.DateTimeField(auto_now_add=True)


class ClosetRequest(models.Model):
    class Status(models.TextChoices):
        WAITING = "waiting", "Đang chờ áo"
        HELD = "held", "Có áo chờ thử"
        RECEIVED = "received", "Đã nhận áo"
        CANCELLED = "cancelled", "Đã hủy"

    request_id = models.UUIDField(unique=True)
    ticket = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    display_name = models.CharField(max_length=60)
    kind = models.CharField(max_length=6, choices=Category)
    size = models.CharField(max_length=10)
    shifts = models.ManyToManyField(Shift, related_name="requests")
    status = models.CharField(max_length=9, choices=Status, default=Status.WAITING)
    created = models.DateTimeField(auto_now_add=True)
    item = models.ForeignKey(ClosetItem, null=True, on_delete=models.PROTECT, related_name="requests")
    shift = models.ForeignKey(Shift, null=True, on_delete=models.SET_NULL, related_name="holds")
    code = models.CharField(max_length=10, null=True, unique=True)
    hold_expires_at = models.DateTimeField(null=True)
    email = models.EmailField(blank=True)
    hold_notified = models.BooleanField(default=False)
    reminder_sent = models.BooleanField(default=False)
    fits = models.BooleanField(null=True)
    swaps = models.PositiveSmallIntegerField(default=0)
    collected_at = models.DateTimeField(null=True)
    handled_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    demo = models.BooleanField(default=False)

    class Meta:
        ordering = ["created", "id"]
        constraints = [models.UniqueConstraint(fields=["item"], condition=models.Q(status="held"), name="one_hold_per_item")]


class FollowUp(models.Model):
    """Optional, voluntary answer after pickup. Only aggregates are ever shown."""
    class Answer(models.TextChoices):
        WORN = "worn", "Đã mặc đi phỏng vấn"
        NOT_YET = "not_yet", "Chưa có dịp"
        NO = "no", "Không dùng"

    request = models.OneToOneField(ClosetRequest, on_delete=models.CASCADE, related_name="follow_up")
    answer = models.CharField(max_length=7, choices=Answer)
    created = models.DateTimeField(auto_now_add=True)
