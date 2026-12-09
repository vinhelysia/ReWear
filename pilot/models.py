import secrets
from django.conf import settings
from django.db import models


def pickup_code():
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(10))


class Uniform(models.Model):
    name = models.CharField("Tên đồng phục", max_length=100)
    size = models.PositiveSmallIntegerField("Cỡ theo chiều cao (cm)")
    style = models.CharField("Loại", max_length=6, choices=[("sport", "Áo thể dục"), ("shirt", "Áo sơ mi"), ("pants", "Quần")])
    received = models.PositiveIntegerField("Tổng đã kiểm nhận", default=0)

    class Meta:
        ordering = ["name", "size"]
        constraints = [models.UniqueConstraint(fields=["name", "size"], name="unique_uniform_size")]

    def __str__(self):
        return f"{self.name} · {self.size} cm"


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

    uniform = models.ForeignKey(Uniform, on_delete=models.PROTECT, related_name="bookings")
    owner = models.UUIDField(db_index=True)
    request_id = models.UUIDField()
    code = models.CharField(max_length=10, unique=True, default=pickup_code)
    status = models.CharField(max_length=10, choices=Status, default=Status.HELD)
    created = models.DateTimeField(auto_now_add=True)
    handled_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    handled_at = models.DateTimeField(null=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["owner", "request_id"], name="unique_parent_request")]
