from django.contrib.auth.models import AbstractUser
from django.db import models

ROLES = ["Student", "Instructor", "Coordinator", "Administrator"]


class User(AbstractUser):
    # username always holds the lower-cased email address
    name = models.CharField(max_length=100)
    role = models.CharField(max_length=20, choices=[(r, r) for r in ROLES], default="Student")
    code = models.CharField(max_length=30, unique=True)
    department = models.CharField(max_length=100, blank=True)


class Room(models.Model):
    id = models.CharField(primary_key=True, max_length=20)
    name = models.CharField(max_length=100)
    type = models.CharField(max_length=30, default="Classroom")
    building = models.CharField(max_length=100)
    capacity = models.PositiveIntegerField()
    equipment = models.CharField(max_length=200, default="None")
    active = models.BooleanField(default=True)


class Resource(models.Model):
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=60)
    quantity = models.PositiveIntegerField()
    location = models.CharField(max_length=100)
    active = models.BooleanField(default=True)

    @property
    def code(self):
        return f"RS{self.pk:03d}"


class Rules(models.Model):
    """Single row (pk=1) holding the system booking rules."""

    max_duration = models.PositiveIntegerField(default=3)
    advance_days = models.PositiveIntegerField(default=60)
    opening_time = models.TimeField(default="08:00")
    closing_time = models.TimeField(default="18:00")
    approval_required = models.BooleanField(default=True)
    recurring_allowed = models.BooleanField(default=True)

    @classmethod
    def load(cls):
        rules, created = cls.objects.get_or_create(pk=1)
        if created:
            rules.refresh_from_db()
        return rules


class Booking(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="bookings")
    room = models.ForeignKey(Room, on_delete=models.PROTECT, related_name="bookings")
    date = models.DateField()
    start = models.TimeField()
    end = models.TimeField()
    purpose = models.CharField(max_length=300)
    status = models.CharField(max_length=10, default="Pending")
    reason = models.CharField(max_length=300, blank=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["pk"]
        indexes = [models.Index(fields=["room", "date"])]

    @property
    def code(self):
        return f"BK{self.pk:04d}"


class Maintenance(models.Model):
    resource = models.CharField(max_length=100)
    room = models.ForeignKey(Room, null=True, blank=True, on_delete=models.CASCADE)
    reason = models.CharField(max_length=300)
    start = models.DateField()
    end = models.DateField()
    completed = models.BooleanField(default=False)

    class Meta:
        ordering = ["pk"]
