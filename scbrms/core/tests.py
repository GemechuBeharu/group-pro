from datetime import timedelta

from django.core.management import call_command
from django.test import Client, TestCase
from django.utils import timezone

from .models import Booking, User


class FlowTests(TestCase):
    def setUp(self):
        call_command("seed", verbosity=0)
        for i, role in enumerate(["Student", "Instructor", "Coordinator", "Administrator"]):
            email = f"{role.lower()}@x.com"
            User.objects.create_user(username=email, email=email, password="passw0rd1",
                                     name=role, role=role, code=f"T{i}")
        self.day = (timezone.localdate() + timedelta(days=2)).isoformat()

    def client_for(self, role):
        c = Client(enforce_csrf_checks=True)
        c.get("/login.html")
        r = self.post(c, "login", {"email": f"{role}@x.com", "password": "passw0rd1"})
        self.assertEqual(r.status_code, 200, r.content)
        return c

    def post(self, c, name, data):
        return c.post(f"/api/{name}", data, content_type="application/json",
                      HTTP_X_CSRFTOKEN=c.cookies["csrftoken"].value)

    def slot(self, **extra):
        return {"roomId": "CR-101", "date": self.day, "start": "09:00", "end": "10:00",
                "purpose": "Study", **extra}

    def test_booking_conflict_approval_and_cancel(self):
        student, teacher = self.client_for("student"), self.client_for("instructor")
        r = self.post(student, "book", self.slot())
        self.assertEqual(r.status_code, 200, r.content)
        booking_id = r.json()["bookings"][0]["id"]
        self.assertEqual(self.post(teacher, "book", self.slot()).status_code, 400)
        coordinator = self.client_for("coordinator")
        r = self.post(coordinator, "decide", {"id": booking_id, "status": "Approved"})
        self.assertEqual(r.json()["bookings"][0]["status"], "Approved")
        self.assertEqual(self.post(teacher, "cancel", {"id": booking_id}).status_code, 404)
        self.assertEqual(self.post(student, "cancel", {"id": booking_id}).status_code, 200)

    def test_recurring_rules_and_maintenance(self):
        teacher = self.client_for("instructor")
        self.assertEqual(self.post(teacher, "book", self.slot(recurring=True)).status_code, 200)
        self.assertEqual(Booking.objects.count(), 4)
        self.assertEqual(self.post(teacher, "book", self.slot(start="06:00")).status_code, 400)
        coordinator = self.client_for("coordinator")
        r = self.post(coordinator, "add_maintenance",
                      {"resource": "cr-101", "start": self.day, "end": self.day, "reason": "Paint"})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(Booking.objects.filter(status="Rejected").count(), 1)
        self.assertEqual(self.post(teacher, "book", self.slot()).status_code, 400)

    def test_registration_needs_approval(self):
        c = Client(enforce_csrf_checks=True)
        c.get("/register.html")
        new = {"name": "New", "userId": "ugr/1/16", "email": "new@x.com", "department": "SE",
               "password": "passw0rd1", "role": "Student"}
        self.assertEqual(self.post(c, "register", new).status_code, 200)
        creds = {"email": "new@x.com", "password": "passw0rd1"}
        self.assertEqual(self.post(c, "login", creds).status_code, 403)
        admin = self.client_for("administrator")
        self.assertEqual(self.post(admin, "toggle_user", {"id": "ugr/1/16"}).status_code, 200)
        self.assertEqual(self.post(c, "login", creds).json(), {"home": "student.html"})

    def test_permissions_and_files(self):
        student = self.client_for("student")
        self.assertEqual(self.post(student, "toggle_room", {"id": "CR-101"}).status_code, 403)
        self.assertEqual(student.get("/admin.html").status_code, 302)
        self.assertEqual(student.get("/api/state").json()["users"], [])
        for url in ["/", "/css/main.css", "/css/login.css", "/css/student.css", "/js/api.js",
                    "/js/main.js", "/admin.css", "/admin.js", "/insructor.css", "/instructor.js",
                    "/coordinator.css", "/coordinator.js", "/register.css", "/register.js"]:
            self.assertEqual(Client().get(url).status_code, 200, url)
        self.assertEqual(Client().get("/settings.py").status_code, 404)
