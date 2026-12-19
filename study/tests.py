from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from .models import Subject, Task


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