from pathlib import Path

from django.conf import settings
from django.http import Http404, HttpResponse, HttpResponseRedirect, JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_safe

FRONTEND = Path(settings.BASE_DIR) / "frontend"
# Only files that really exist in frontend/ can ever be served.
ASSETS = {p.name: p for p in FRONTEND.iterdir() if p.suffix in (".css", ".js")}

PAGES = {
    "index.html": ("index.html", None),
    "login.html": ("login.html", None),
    "register.html": ("register.html", None),
    "student.html": ("student.html", "Student"),
    "instructor.html": ("instructor.html", "Instructor"),
    "coordinator.html": ("coordinator.html", "Coordinator"),
    "admin.html": ("admin.htm", "Administrator"),
    "admin.htm": ("admin.htm", "Administrator"),
}
HOMES = {
    "Student": "student.html",
    "Instructor": "instructor.html",
    "Coordinator": "coordinator.html",
    "Administrator": "admin.html",
}


@require_safe
@never_cache
@ensure_csrf_cookie
def page(request, name):
    if name not in PAGES:
        raise Http404
    filename, role = PAGES[name]
    if role:
        if not request.user.is_authenticated:
            return HttpResponseRedirect("/login.html")
        if request.user.role != role:
            return HttpResponseRedirect("/" + HOMES[request.user.role])
    return HttpResponse((FRONTEND / filename).read_bytes(), content_type="text/html; charset=utf-8")


@require_safe
def asset(request, filename):
    if filename not in ASSETS:
        raise Http404
    kind = "text/css" if filename.endswith(".css") else "text/javascript"
    response = HttpResponse(ASSETS[filename].read_bytes(), content_type=f"{kind}; charset=utf-8")
    response["Cache-Control"] = "public, max-age=300"
    return response


def csrf_failure(request, reason=""):
    return JsonResponse({"error": "Your session expired. Refresh the page and try again."}, status=403)
