from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("subjects", views.SubjectViewSet, basename="subject")
router.register("tasks", views.TaskViewSet, basename="task")

urlpatterns = [
    path("health/", views.health),
    *router.urls,
]