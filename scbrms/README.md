# SCBRMS: Smart Campus Classroom Booking and Resource Management System

Django backend + the existing HTML/CSS/JS frontend (in `frontend/`), served from one app.

## Run locally (Python 3.10+)

    python -m venv .venv
    source .venv/bin/activate          # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python manage.py migrate

    # macOS / Linux
    ADMIN_EMAIL=admin@astu.edu.et ADMIN_PASSWORD='choose-one-123' python manage.py seed
    # Windows PowerShell
    $env:ADMIN_EMAIL="admin@astu.edu.et"; $env:ADMIN_PASSWORD="choose-one-123"; python manage.py seed

    python manage.py runserver         # http://127.0.0.1:8000
    python manage.py test

## Deploy on Render

1. Push this folder to a GitHub repository (`render.yaml` must be at the repo root).
2. In Render: New > Blueprint, then select the repository.
3. Enter `ADMIN_EMAIL` and `ADMIN_PASSWORD` when asked, then apply.
ADMIN EMAIL: gemechubeharu18@gmail.com
ADMIN PASSWORD: geme6022
4. Open the service URL and log in with those credentials.

Free plan limits: the web service sleeps after 15 idle minutes (first request then takes
about a minute), and a free Postgres database expires 30 days after creation.

## Accounts

* Self-registered users stay **Inactive** until the administrator activates them (User Management).
* Users added by the administrator get a temporary password, shown once.

## Booking rules enforced by the server

No past dates, opening hours, maximum duration, advance limit, no overlapping bookings,
maintenance blocks, and four-week recurring bookings (instructors only, all or nothing).
Defaults: 08:00 to 18:00, 3 hours, 60 days, approval required. The administrator can change them.
Blocking a room for maintenance rejects its upcoming bookings in that date range.

## API

`GET /api/state`, and `POST /api/<action>`: login, logout, register, profile, book, cancel,
decide, add_room, toggle_room, add_resource, toggle_resource, add_maintenance,
complete_maintenance, save_user, toggle_user, save_rules.

## Not included

Password change/reset, email notifications, and booking of equipment (resources are a catalogue only).
