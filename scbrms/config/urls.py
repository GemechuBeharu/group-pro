from django.urls import path, re_path

from core import api, views

urlpatterns = [
    path("api/<str:name>", api.dispatch),
    re_path(r"^(?:css/|js/)?(?P<filename>[\w-]+\.(?:css|js))$", views.asset),
    path("", views.page, {"name": "index.html"}),
    re_path(r"^(?P<name>[\w-]+\.html?)$", views.page),
]
