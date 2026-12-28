from django.urls import path
from rest_framework.routers import DefaultRouter

from . import analytics, views

router = DefaultRouter()
router.register("subjects", views.SubjectViewSet, basename="subject")
router.register("tasks", views.TaskViewSet, basename="task")
router.register("study-sessions", views.StudySessionViewSet, basename="study-session")
router.register("goals", views.GoalViewSet, basename="goal")

urlpatterns = [
    path("health/", views.health),
    path("calendar/", views.calendar),
    path("dashboard/", views.dashboard),
    path("reports/progress/", views.progress_report),
    path("analytics/productivity/", analytics.productivity),
    path("analytics/best-times/", analytics.best_times),
    path("analytics/estimate/", analytics.estimate),
    *router.urls,
]