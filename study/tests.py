from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import StudySession, Subject, Task


class TaskApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("ania", password="haslo-testowe-123")
        self.other = User.objects.create_user("bartek", password="haslo-testowe-123")
        self.subject = Subject.objects.create(owner=self.user, name="Aplikacje webowe")
        self.client.force_authenticate(self.user)

    def test_create_task(self):
        response = self.client.post(
            "/api/tasks/",
            {"subject": self.subject.id, "title": "Etap 2", "priority": "high"},
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Task.objects.get().owner, self.user)

    def test_title_too_short_returns_400(self):
        response = self.client.post("/api/tasks/", {"subject": self.subject.id, "title": "ab"})
        self.assertEqual(response.status_code, 400)

    def test_cannot_see_other_users_task(self):
        other_subject = Subject.objects.create(owner=self.other, name="Cudzy")
        task = Task.objects.create(owner=self.other, subject=other_subject, title="Tajne")
        response = self.client.get(f"/api/tasks/{task.id}/")
        self.assertEqual(response.status_code, 404)

    def test_filter_by_status(self):
        Task.objects.create(owner=self.user, subject=self.subject, title="Zrobione", status="done")
        Task.objects.create(owner=self.user, subject=self.subject, title="Do zrobienia")
        response = self.client.get("/api/tasks/?status=done")
        self.assertEqual(len(response.json()), 1)

    def test_requires_login(self):
        self.client.force_authenticate(None)
        response = self.client.get("/api/tasks/")
        self.assertEqual(response.status_code, 403)


    def test_done_sets_completed_at(self):
        task = Task.objects.create(owner=self.user, subject=self.subject, title="Etap 3")
        response = self.client.patch(f"/api/tasks/{task.id}/", {"status": "done"})
        self.assertIsNotNone(response.json()["completed_at"])

    def test_summary(self):
        Task.objects.create(owner=self.user, subject=self.subject, title="Zrobione", status="done")
        Task.objects.create(owner=self.user, subject=self.subject, title="Do zrobienia")
        response = self.client.get("/api/tasks/summary/")
        self.assertEqual(response.json()["done"], 1)
        self.assertEqual(response.json()["not_done"], 1)

    def test_invalid_filter_returns_400(self):
        self.assertEqual(self.client.get("/api/tasks/?subject=abc").status_code, 400)
        self.assertEqual(self.client.get("/api/tasks/?status=xyz").status_code, 400)

    def test_session_must_end_after_start(self):
        response = self.client.post("/api/study-sessions/", {
            "started_at": "2026-12-19T17:00:00Z",
            "ended_at": "2026-12-19T16:00:00Z",
        })
        self.assertEqual(response.status_code, 400)


class ExtensionApiTests(APITestCase):
    """Cele, kalendarz, dashboard, raport i analizy."""

    def setUp(self):
        self.user = User.objects.create_user("ola", password="haslo-testowe-123")
        self.subject = Subject.objects.create(owner=self.user, name="Statystyka")
        self.client.force_authenticate(self.user)

    def done_task(self, minutes, title="Zadanie"):
        """Wykonane zadanie z jedną sesją nauki o podanej długości."""
        now = timezone.now()
        task = Task.objects.create(
            owner=self.user, subject=self.subject, title=title,
            status="done", completed_at=now,
        )
        StudySession.objects.create(
            owner=self.user, subject=self.subject, task=task,
            started_at=now - timedelta(minutes=minutes), ended_at=now,
        )
        return task

    def add_goal(self, **changes):
        data = {
            "title": "Cel", "goal_type": "tasks_done", "period": "weekly",
            "target_value": 4, "start_date": timezone.localdate() - timedelta(days=1),
        }
        data.update(changes)
        return self.client.post("/api/goals/", data)

    def test_goal_progress_counts_done_tasks(self):
        self.done_task(30)
        goal = self.add_goal().json()
        progress = self.client.get(f"/api/goals/{goal['id']}/progress/").json()
        self.assertEqual(progress["done"], 1)
        self.assertEqual(progress["percent"], 25)

    def test_goal_can_be_edited(self):
        goal = self.add_goal().json()
        response = self.client.patch(f"/api/goals/{goal['id']}/", {"target_value": 7})
        self.assertEqual(response.json()["target_value"], 7)

    def test_goal_target_must_be_positive(self):
        self.assertEqual(self.add_goal(target_value=0).status_code, 400)

    def test_cannot_use_other_users_subject(self):
        other = User.objects.create_user("jan", password="haslo-testowe-123")
        foreign = Subject.objects.create(owner=other, name="Cudzy")
        response = self.client.post("/api/tasks/", {"subject": foreign.id, "title": "Test"})
        self.assertEqual(response.status_code, 400)

    def test_calendar_returns_tasks_from_range(self):
        today = timezone.localdate()
        Task.objects.create(
            owner=self.user, subject=self.subject, title="Kolokwium", due_date=timezone.now()
        )
        response = self.client.get(f"/api/calendar/?start={today}&end={today}")
        self.assertEqual(len(response.json()), 1)
        self.assertEqual(self.client.get("/api/calendar/").status_code, 400)

    def test_dashboard_and_report(self):
        self.done_task(45)
        dashboard = self.client.get("/api/dashboard/").json()
        self.assertEqual(sum(dashboard["minutes"]), 45)
        self.assertEqual(sum(dashboard["tasks_done"]), 1)
        report = self.client.get("/api/reports/progress/?period=week").json()
        self.assertEqual(report["current"]["minutes"], 45)
        self.assertEqual(self.client.get("/api/reports/progress/?period=rok").status_code, 400)

    def test_analytics_without_data(self):
        self.assertEqual(self.client.get("/api/analytics/productivity/").status_code, 200)
        best = self.client.get("/api/analytics/best-times/").json()
        self.assertIsNone(best["best_weekday"])
        response = self.client.post("/api/analytics/estimate/", {"subject": self.subject.id})
        self.assertIsNone(response.json()["minutes"])

    def test_estimate_uses_history(self):
        for number in range(12):
            self.done_task(30 + number * 5, title=f"Zadanie {number}")
        response = self.client.post("/api/analytics/estimate/", {"subject": self.subject.id})
        data = response.json()
        self.assertEqual(data["tasks_used"], 12)
        self.assertGreater(data["minutes"], 0)
        self.assertIsNotNone(data["error_model"])