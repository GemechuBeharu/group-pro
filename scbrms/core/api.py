"""JSON API used by the frontend: GET /api/state and POST /api/<action>."""
import json
import re
import secrets
from datetime import date, time, timedelta

from django.contrib.auth import authenticate, login, logout
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone

from .models import ROLES, Booking, Maintenance, Resource, Room, Rules, User
from .views import HOMES

BOOKERS = ("Student", "Instructor")
ADMIN = ("Administrator",)
STAFF = ("Administrator", "Coordinator")
OPEN = ("Pending", "Approved")
ID_PATTERN = re.compile(r"[A-Za-z0-9_-]{1,20}")


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


# ---------- input helpers ----------

def text(data, key, label, limit=100):
    value = str(data.get(key) or "").strip()
    if not value:
        raise ApiError(f"{label} is required.")
    if len(value) > limit:
        raise ApiError(f"{label} must be {limit} characters or fewer.")
    return value


def number(data, key, label, low=1, high=10000):
    try:
        value = int(str(data.get(key)))
    except ValueError:
        raise ApiError(f"{label} must be a whole number.")
    if not low <= value <= high:
        raise ApiError(f"{label} must be between {low} and {high}.")
    return value


def parse(kind, value, label):
    try:
        return kind.fromisoformat(str(value))
    except ValueError:
        raise ApiError(f"Enter a valid {label}.")


def email_of(data):
    email = text(data, "email", "Email", 150).lower()
    try:
        validate_email(email)
    except ValidationError:
        raise ApiError("Enter a valid email address.")
    return email


def check_email_free(email, user=None):
    others = User.objects.filter(Q(username=email) | Q(email=email))
    if user:
        others = others.exclude(pk=user.pk)
    if others.exists():
        raise ApiError("An account with this email already exists.")


def find(model, message, **lookup):
    try:
        return model.objects.get(**lookup)
    except (model.DoesNotExist, ValueError):
        raise ApiError(message, 404)


def pk_from(code, prefix):
    match = re.fullmatch(prefix + r"(\d{1,12})", str(code))
    return int(match.group(1)) if match else 0


# ---------- state ----------

def hhmm(value):
    return value.strftime("%H:%M")


def status_of(active):
    return "Active" if active else "Inactive"


def booking_json(b):
    return {
        "id": b.code, "requester": b.user.name, "roomId": b.room_id,
        "room": b.room.name, "roomName": b.room.name, "date": b.date.isoformat(),
        "start": hhmm(b.start), "end": hhmm(b.end), "purpose": b.purpose,
        "status": b.status, "reason": b.reason,
    }


def state(user):
    rules = Rules.load()
    rooms = Room.objects.order_by("id")
    bookings = Booking.objects.select_related("user", "room")
    if user.role in BOOKERS:
        rooms = rooms.filter(active=True)
        bookings = bookings.filter(user=user)
    data = {
        "me": {"name": user.name, "email": user.email, "role": user.role},
        "rooms": [
            {"id": r.id, "name": r.name, "type": r.type, "building": r.building,
             "capacity": r.capacity, "equipment": r.equipment, "status": status_of(r.active)}
            for r in rooms
        ],
        "resources": [
            {"id": r.code, "name": r.name, "category": r.category, "quantity": r.quantity,
             "location": r.location, "status": status_of(r.active)}
            for r in Resource.objects.order_by("pk")
        ],
        "rules": {
            "maxDuration": rules.max_duration, "advanceDays": rules.advance_days,
            "openingTime": hhmm(rules.opening_time), "closingTime": hhmm(rules.closing_time),
            "approvalRequired": "Yes" if rules.approval_required else "No",
            "recurringAllowed": "Yes" if rules.recurring_allowed else "No",
        },
        "bookings": [booking_json(b) for b in bookings],
        "users": [],
        "maintenance": [],
    }
    if user.role in ADMIN:
        data["users"] = [
            {"id": u.code, "name": u.name, "email": u.email, "role": u.role,
             "status": status_of(u.is_active)}
            for u in User.objects.order_by("pk")
        ]
    if user.role in STAFF:
        data["maintenance"] = [
            {"key": m.pk, "resource": m.resource, "reason": m.reason,
             "start": m.start.isoformat(), "end": m.end.isoformat(),
             "status": "Completed" if m.completed else "Active"}
            for m in Maintenance.objects.all()
        ]
    return data


# ---------- accounts ----------

def do_login(request, data):
    email = str(data.get("email") or "").strip().lower()[:150]
    key = "login:" + email.encode().hex()
    attempts = cache.get(key, 0)
    if attempts >= 10:
        raise ApiError("Too many failed attempts. Try again in 15 minutes.", 429)
    password = str(data.get("password") or "")
    user = authenticate(request, username=email, password=password)
    if not user:
        cache.set(key, attempts + 1, 900)
        pending = User.objects.filter(username=email, is_active=False).first()
        if pending and pending.check_password(password):
            raise ApiError("Your account is inactive or awaiting administrator approval.", 403)
        raise ApiError("Incorrect email or password.")
    cache.delete(key)
    login(request, user)
    return {"home": HOMES[user.role]}


def do_logout(request, data):
    logout(request)
    return {"ok": True}


def do_register(request, data):
    email = email_of(data)
    check_email_free(email)
    code = text(data, "userId", "Student / Staff ID", 30)
    if not re.fullmatch(r"[A-Za-z0-9/_.-]{2,30}", code):
        raise ApiError("The ID may only contain letters, numbers and / _ . -")
    if User.objects.filter(code__iexact=code).exists():
        raise ApiError("This ID is already registered.")
    role = data.get("role")
    if role not in ("Student", "Instructor", "Coordinator"):
        raise ApiError("Select a valid role.")
    password = str(data.get("password") or "")
    if not re.fullmatch(r"(?=.*[A-Za-z])(?=.*\d).{8,128}", password):
        raise ApiError("Password needs at least 8 characters, a letter and a number.")
    User.objects.create_user(
        username=email, email=email, password=password, role=role, code=code,
        name=text(data, "name", "Full name"),
        department=text(data, "department", "Department"), is_active=False,
    )
    return {"ok": True}


def next_code():
    n = User.objects.count() + 1
    while User.objects.filter(code=f"U{n:04d}").exists():
        n += 1
    return f"U{n:04d}"


def save_user(request, data):
    name, email, role = text(data, "name", "Full name"), email_of(data), data.get("role")
    if role not in ROLES:
        raise ApiError("Select a valid role.")
    if data.get("id"):
        user = find(User, "User not found.", code=data["id"])
        if user.pk == request.user.pk and role != user.role:
            raise ApiError("You cannot change your own role.")
        check_email_free(email, user)
        user.name, user.email, user.username, user.role = name, email, email, role
        user.save()
        return state(User.objects.get(pk=request.user.pk))
    check_email_free(email)
    password = secrets.token_urlsafe(9)
    User.objects.create_user(
        username=email, email=email, password=password, name=name, role=role, code=next_code()
    )
    return {**state(request.user), "password": password}


def toggle_user(request, data):
    user = find(User, "User not found.", code=data.get("id"))
    if user.pk == request.user.pk:
        raise ApiError("You cannot deactivate your own account.")
    user.is_active = not user.is_active
    user.save(update_fields=["is_active"])
    return state(request.user)


def profile(request, data):
    user = request.user
    email = email_of(data)
    check_email_free(email, user)
    user.name, user.email, user.username = text(data, "name", "Name"), email, email
    user.save()
    return state(user)


# ---------- rooms, resources, rules ----------

def add_room(request, data):
    room_id = text(data, "id", "Room ID", 20)
    if not ID_PATTERN.fullmatch(room_id):
        raise ApiError("Room ID may only contain letters, numbers, - and _.")
    if Room.objects.filter(id__iexact=room_id).exists():
        raise ApiError("A classroom with this ID already exists.")
    name = text(data, "name", "Room name")
    lowered = name.lower()
    kind = "Laboratory" if "lab" in lowered else "Lecture Hall" if "hall" in lowered else "Classroom"
    Room.objects.create(
        id=room_id, name=name, type=kind, building=text(data, "building", "Building"),
        capacity=number(data, "capacity", "Capacity"),
        equipment=str(data.get("equipment") or "None").strip()[:200],
    )
    return state(request.user)


def toggle_room(request, data):
    room = find(Room, "Classroom not found.", id=data.get("id"))
    room.active = not room.active
    room.save(update_fields=["active"])
    return state(request.user)


def add_resource(request, data):
    Resource.objects.create(
        name=text(data, "name", "Resource name"), category=text(data, "category", "Category", 60),
        quantity=number(data, "quantity", "Quantity"), location=text(data, "location", "Location"),
    )
    return state(request.user)


def toggle_resource(request, data):
    item = find(Resource, "Resource not found.", pk=pk_from(data.get("id"), "RS"))
    item.active = not item.active
    item.save(update_fields=["active"])
    return state(request.user)


def save_rules(request, data):
    opening = parse(time, data.get("openingTime"), "opening time")
    closing = parse(time, data.get("closingTime"), "closing time")
    if opening >= closing:
        raise ApiError("Closing time must be later than opening time.")
    rules = Rules.load()
    rules.max_duration = number(data, "maxDuration", "Maximum duration", 1, 24)
    rules.advance_days = number(data, "advanceDays", "Advance days", 1, 365)
    rules.opening_time, rules.closing_time = opening, closing
    rules.approval_required = data.get("approvalRequired") == "Yes"
    rules.recurring_allowed = data.get("recurringAllowed") == "Yes"
    rules.save()
    return state(request.user)


# ---------- bookings ----------

def lock_room(room_id):
    """Lock the room row so two requests cannot book the same slot at once."""
    room = Room.objects.select_for_update().filter(id=room_id).first()
    if not room:
        raise ApiError("Classroom not found.", 404)
    return room


def check_slot(room, day, start, end, statuses, ignore=None):
    if not room.active:
        raise ApiError("This classroom is not available for booking.")
    if Maintenance.objects.filter(room=room, completed=False, start__lte=day, end__gte=day).exists():
        raise ApiError(f"{room.name} is under maintenance on {day}.")
    clash = Booking.objects.filter(
        room=room, date=day, status__in=statuses, start__lt=end, end__gt=start
    )
    if ignore:
        clash = clash.exclude(pk=ignore)
    if clash.exists():
        raise ApiError(f"{room.name} is already booked at that time on {day}.")


def book(request, data):
    rules = Rules.load()
    first = parse(date, data.get("date"), "date")
    start = parse(time, data.get("start"), "start time")
    end = parse(time, data.get("end"), "end time")
    purpose = text(data, "purpose", "Purpose", 300)
    now = timezone.localtime()

    if start >= end:
        raise ApiError("End time must be later than start time.")
    if start < rules.opening_time or end > rules.closing_time:
        raise ApiError(
            f"Bookings must be between {hhmm(rules.opening_time)} and {hhmm(rules.closing_time)}."
        )
    minutes = (end.hour * 60 + end.minute) - (start.hour * 60 + start.minute)
    if minutes > rules.max_duration * 60:
        raise ApiError(f"A booking cannot be longer than {rules.max_duration} hour(s).")
    if first < now.date() or (first == now.date() and start <= now.time()):
        raise ApiError("You cannot book a time in the past.")

    weeks = 1
    if data.get("recurring"):
        if request.user.role != "Instructor" or not rules.recurring_allowed:
            raise ApiError("Recurring bookings are not allowed.")
        weeks = 4
    days = [first + timedelta(weeks=i) for i in range(weeks)]
    if days[-1] > now.date() + timedelta(days=rules.advance_days):
        raise ApiError(f"You can only book up to {rules.advance_days} days ahead.")

    room = lock_room(data.get("roomId"))
    for day in days:
        check_slot(room, day, start, end, OPEN)
    status = "Pending" if rules.approval_required else "Approved"
    for day in days:
        Booking.objects.create(
            user=request.user, room=room, date=day, start=start, end=end,
            purpose=purpose, status=status,
        )
    return state(request.user)


def is_past(booking):
    now = timezone.localtime()
    return (booking.date, booking.start) <= (now.date(), now.time())


def cancel(request, data):
    booking = find(Booking, "Booking not found.",
                   pk=pk_from(data.get("id"), "BK"), user=request.user)
    if booking.status not in OPEN:
        raise ApiError("This booking cannot be cancelled.")
    if is_past(booking):
        raise ApiError("This booking has already started or passed.")
    booking.status = "Cancelled"
    booking.save(update_fields=["status"])
    return state(request.user)


def decide(request, data):
    pk = pk_from(data.get("id"), "BK")
    booking = find(Booking, "Booking not found.", pk=pk)
    room = lock_room(booking.room_id)
    booking.refresh_from_db()
    status = data.get("status")
    reason = str(data.get("reason") or "").strip()[:300]
    if booking.status != "Pending":
        raise ApiError("This request has already been processed.")
    if status not in ("Approved", "Rejected"):
        raise ApiError("Choose Approve or Reject.")
    if status == "Rejected" and not reason:
        raise ApiError("A reason is required when rejecting a request.")
    if status == "Approved":
        if is_past(booking):
            raise ApiError("This booking time has passed. Reject it instead.")
        check_slot(room, booking.date, booking.start, booking.end, ("Approved",), ignore=pk)
    booking.status, booking.reason = status, reason
    booking.save(update_fields=["status", "reason"])
    return state(request.user)


# ---------- maintenance ----------

def add_maintenance(request, data):
    target = text(data, "resource", "Resource")
    start = parse(date, data.get("start"), "start date")
    end = parse(date, data.get("end"), "end date")
    reason = text(data, "reason", "Reason", 300)
    if end < start:
        raise ApiError("End date cannot be before the start date.")
    room = Room.objects.filter(Q(id__iexact=target) | Q(name__iexact=target)).first()
    if room:
        room = lock_room(room.id)
        label = f"{room.name} ({room.id})"
        Booking.objects.filter(
            room=room, status__in=OPEN, date__gte=max(start, timezone.localdate()), date__lte=end
        ).update(status="Rejected", reason="Room blocked for maintenance.")
    else:
        item = Resource.objects.filter(
            Q(name__iexact=target) | Q(pk=pk_from(target.upper(), "RS"))
        ).first()
        if not item:
            raise ApiError("No classroom or resource has that name or ID.")
        label = f"{item.name} ({item.code})"
    Maintenance.objects.create(resource=label[:100], room=room, reason=reason, start=start, end=end)
    return state(request.user)


def complete_maintenance(request, data):
    record = find(Maintenance, "Record not found.", pk=data.get("key"))
    record.completed = True
    record.save(update_fields=["completed"])
    return state(request.user)


# ---------- routing ----------

EVERYONE = tuple(ROLES)
PUBLIC = {"login": do_login, "logout": do_logout, "register": do_register}
ACTIONS = {
    "save_user": (save_user, ADMIN),
    "toggle_user": (toggle_user, ADMIN),
    "save_rules": (save_rules, ADMIN),
    "add_room": (add_room, STAFF),
    "toggle_room": (toggle_room, STAFF),
    "add_resource": (add_resource, STAFF),
    "toggle_resource": (toggle_resource, STAFF),
    "decide": (decide, ("Coordinator",)),
    "add_maintenance": (add_maintenance, ("Coordinator",)),
    "complete_maintenance": (complete_maintenance, ("Coordinator",)),
    "book": (book, BOOKERS),
    "cancel": (cancel, BOOKERS),
    "profile": (profile, EVERYONE),
}


def error(message, status):
    return JsonResponse({"error": message}, status=status)


def dispatch(request, name):
    if name == "state":
        if request.method != "GET":
            return error("Method not allowed.", 405)
        if not request.user.is_authenticated:
            return error("Please log in to continue.", 401)
        return JsonResponse(state(request.user))

    if name not in PUBLIC and name not in ACTIONS:
        return error("Not found.", 404)
    if request.method != "POST":
        return error("Method not allowed.", 405)
    try:
        data = json.loads(request.body or b"{}")
        if not isinstance(data, dict):
            raise ValueError
    except ValueError:
        return error("Invalid request.", 400)

    if name in PUBLIC:
        handler = PUBLIC[name]
    else:
        handler, roles = ACTIONS[name]
        if not request.user.is_authenticated:
            return error("Please log in to continue.", 401)
        if request.user.role not in roles:
            return error("You do not have permission to do that.", 403)
    try:
        with transaction.atomic():
            return JsonResponse(handler(request, data))
    except ApiError as exc:
        return error(str(exc), exc.status)
    except IntegrityError:
        return error("That record already exists.", 409)
