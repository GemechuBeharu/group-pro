import os

from django.core.management.base import BaseCommand

from core.api import next_code
from core.models import Resource, Room, Rules, User


class Command(BaseCommand):
    help = "Create the first administrator and starter data (safe to run repeatedly)."

    def handle(self, *args, **options):
        Rules.load()
        email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
        password = os.environ.get("ADMIN_PASSWORD", "")
        if User.objects.filter(role="Administrator").exists():
            self.stdout.write("Administrator already exists.")
        elif email and len(password) >= 8:
            User.objects.create_user(
                username=email, email=email, password=password,
                name="System Administrator", role="Administrator", code=next_code(),
            )
            self.stdout.write(f"Created administrator {email}")
        else:
            self.stdout.write("WARNING: set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters).")

        if not Room.objects.exists():
            for row in [
                ("CR-101", "Classroom 101", "Classroom", "Main Building", 50, "Projector, Whiteboard"),
                ("CR-102", "Classroom 102", "Classroom", "Science Building", 40, "Whiteboard"),
                ("LAB-201", "Computer Lab 201", "Laboratory", "ICT Building", 35, "Computers, Projector"),
                ("LH-001", "Lecture Hall 1", "Lecture Hall", "Engineering Building", 150,
                 "Projector, Microphone"),
            ]:
                Room.objects.create(
                    id=row[0], name=row[1], type=row[2], building=row[3],
                    capacity=row[4], equipment=row[5],
                )
        if not Resource.objects.exists():
            Resource.objects.create(name="Portable Projector", category="Multimedia",
                                    quantity=5, location="ICT Building")
            Resource.objects.create(name="Wireless Microphone", category="Audio",
                                    quantity=8, location="Main Building")
