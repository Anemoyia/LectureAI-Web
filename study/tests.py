from datetime import date, timedelta
from io import StringIO

from django.contrib.auth.models import User
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from . import schemas
from .models import Goal, StudySession, Subject, Task


class ApiTestCase(APITestCase):
    """Zalogowana użytkowniczka z jednym przedmiotem i drugi użytkownik."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user("ania", password="haslo-testowe-123")
        cls.other = User.objects.create_user("bartek", password="haslo-testowe-123")
        cls.subject = Subject.objects.create(owner=cls.user, name="Statystyka")

    def setUp(self):
        self.client.force_authenticate(self.user)

    def add_task(self, title="Zadanie", **fields):
        fields.setdefault("subject", self.subject)
        return Task.objects.create(owner=self.user, title=title, **fields)

    def add_session(self, minutes, **fields):
        end = timezone.now()
        fields.setdefault("subject", self.subject)
        return StudySession.objects.create(
            owner=self.user, started_at=end - timedelta(minutes=minutes), ended_at=end, **fields
        )

    def done_task(self, minutes, **fields):
        """Wykonane zadanie z jedną sesją nauki o podanej długości."""
        task = self.add_task(status="done", **fields)
        self.add_session(minutes, task=task, subject=task.subject)
        return task


class SubjectApiTests(ApiTestCase):
    def test_name_must_be_unique_for_owner(self):
        response = self.client.post("/api/subjects/", {"name": "Statystyka"})
        self.assertEqual(response.status_code, 400)
        self.client.force_authenticate(self.other)
        response = self.client.post("/api/subjects/", {"name": "Statystyka"})
        self.assertEqual(response.status_code, 201)

    def test_can_edit_without_changing_name(self):
        response = self.client.patch(
            f"/api/subjects/{self.subject.id}/", {"name": "Statystyka", "color": "#112233"}
        )
        self.assertEqual(response.status_code, 200)

    def test_color_must_be_hex(self):
        response = self.client.post("/api/subjects/", {"name": "Fizyka", "color": "red"})
        self.assertEqual(response.status_code, 400)


class TaskApiTests(ApiTestCase):
    def test_create_task(self):
        response = self.client.post(
            "/api/tasks/",
            {"subject": self.subject.id, "title": "Etap 2", "priority": "high", "estimated_minutes": 90},
        )
        self.assertEqual(response.status_code, 201)
        task = Task.objects.get()
        self.assertEqual(task.owner, self.user)
        self.assertEqual(task.estimated_minutes, 90)

    def test_title_too_short_returns_400(self):
        response = self.client.post("/api/tasks/", {"subject": self.subject.id, "title": "ab"})
        self.assertEqual(response.status_code, 400)

    def test_cannot_see_or_use_other_users_data(self):
        foreign = Subject.objects.create(owner=self.other, name="Cudzy")
        task = Task.objects.create(owner=self.other, subject=foreign, title="Tajne")
        self.assertEqual(self.client.get(f"/api/tasks/{task.id}/").status_code, 404)
        response = self.client.post("/api/tasks/", {"subject": foreign.id, "title": "Test"})
        self.assertEqual(response.status_code, 400)

    def test_requires_login(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/tasks/").status_code, 403)

    def test_filters(self):
        self.add_task("Zrobione", status="done", due_date=timezone.now() - timedelta(days=1))
        self.add_task("Spóźnione", due_date=timezone.now() - timedelta(days=1))
        self.add_task("Na jutro", due_date=timezone.now() + timedelta(days=1), priority="high")
        for query, expected in [
            ("status=done", ["Zrobione"]),
            ("priority=high", ["Na jutro"]),
            ("overdue=true", ["Spóźnione"]),
            ("search=jutro", ["Na jutro"]),
        ]:
            titles = [task["title"] for task in self.client.get(f"/api/tasks/?{query}").json()]
            self.assertEqual(titles, expected, query)

    def test_invalid_filter_returns_400(self):
        for query in ["subject=abc", "status=xyz", "priority=xyz", "due_before=jutro", "overdue=abc"]:
            self.assertEqual(self.client.get(f"/api/tasks/?{query}").status_code, 400, query)

    def test_tasks_without_due_date_are_last(self):
        self.add_task("Bez terminu")
        self.add_task("Z terminem", due_date=timezone.now())
        titles = [task["title"] for task in self.client.get("/api/tasks/").json()]
        self.assertEqual(titles, ["Z terminem", "Bez terminu"])

    def test_completed_at_follows_status(self):
        task = self.add_task()
        done = self.client.patch(f"/api/tasks/{task.id}/", {"status": "done"}).json()
        self.assertIsNotNone(done["completed_at"])
        reopened = self.client.patch(f"/api/tasks/{task.id}/", {"status": "todo"}).json()
        self.assertIsNone(reopened["completed_at"])

    def test_summary(self):
        self.add_task("Zrobione", status="done")
        self.add_task("Spóźnione", due_date=timezone.now() - timedelta(days=1))
        self.assertEqual(
            self.client.get("/api/tasks/summary/").json(),
            {"total": 2, "done": 1, "not_done": 1, "overdue": 1},
        )

    def test_sessions_follow_task_to_new_subject(self):
        task = self.done_task(30)
        other_subject = Subject.objects.create(owner=self.user, name="Fizyka")
        self.client.patch(f"/api/tasks/{task.id}/", {"subject": other_subject.id})
        self.assertEqual(task.study_sessions.get().subject, other_subject)


class StudySessionApiTests(ApiTestCase):
    def post(self, minutes=30, **fields):
        start = timezone.now() - timedelta(days=1)
        return self.client.post("/api/study-sessions/", {
            "started_at": start.isoformat(),
            "ended_at": (start + timedelta(minutes=minutes)).isoformat(),
            **fields,
        })

    def test_length_is_validated(self):
        self.assertEqual(self.post(minutes=-60).status_code, 400)
        self.assertEqual(self.post(minutes=0.5).status_code, 400)
        self.assertEqual(self.post(minutes=1).json()["duration_minutes"], 1)

    def test_subject_is_taken_from_task(self):
        task = self.add_task()
        self.assertEqual(self.post(task=task.id).json()["subject"], self.subject.id)

    def test_task_must_belong_to_subject(self):
        task = self.add_task()
        other_subject = Subject.objects.create(owner=self.user, name="Fizyka")
        response = self.post(task=task.id, subject=other_subject.id)
        self.assertEqual(response.status_code, 400)
        self.assertIn("task", response.json())

    def test_filter_by_task(self):
        task = self.done_task(30)
        self.add_session(20)
        sessions = self.client.get(f"/api/study-sessions/?task={task.id}").json()
        self.assertEqual([session["task"] for session in sessions], [task.id])
        self.assertEqual(self.client.get("/api/study-sessions/?task=abc").status_code, 400)


class GoalApiTests(ApiTestCase):
    def add_goal(self, **changes):
        data = {
            "title": "Cel", "goal_type": "tasks_done", "period": "weekly",
            "target_value": 4, "start_date": timezone.localdate() - timedelta(days=1),
        }
        return self.client.post("/api/goals/", {**data, **changes})

    def progress(self, goal):
        return self.client.get(f"/api/goals/{goal['id']}/progress/").json()

    def test_progress_counts_done_tasks(self):
        self.done_task(30)
        progress = self.progress(self.add_goal().json())
        self.assertEqual((progress["done"], progress["percent"]), (1, 25))

    def test_progress_counts_study_minutes_of_subject(self):
        self.add_session(45)
        self.add_session(30, subject=None)
        goal = self.add_goal(goal_type="study_minutes", target_value=90, subject=self.subject.id).json()
        self.assertEqual(self.progress(goal)["done"], 45)

    def test_goal_can_be_edited(self):
        goal = self.add_goal().json()
        response = self.client.patch(f"/api/goals/{goal['id']}/", {"target_value": 7})
        self.assertEqual(response.json()["target_value"], 7)

    def test_target_must_be_positive(self):
        self.assertEqual(self.add_goal(target_value=0).status_code, 400)

    def test_last_day(self):
        for period, start, expected in [
            ("weekly", date(2026, 12, 28), date(2027, 1, 3)),
            ("monthly", date(2026, 12, 15), date(2027, 1, 14)),
            ("monthly", date(2026, 3, 30), date(2026, 4, 29)),
            ("monthly", date(2027, 1, 31), date(2027, 2, 28)),
            ("monthly", date(2026, 3, 31), date(2026, 4, 30)),
        ]:
            self.assertEqual(Goal(period=period, start_date=start).last_day, expected, start)


class ReportApiTests(ApiTestCase):
    """Kalendarz, dashboard i raport."""

    def test_calendar_returns_tasks_from_range(self):
        today = timezone.localdate()
        self.add_task("Kolokwium", due_date=timezone.now())
        self.add_task("Za miesiąc", due_date=timezone.now() + timedelta(days=30))
        response = self.client.get(f"/api/calendar/?start={today}&end={today}")
        self.assertEqual([task["title"] for task in response.json()], ["Kolokwium"])
        self.assertEqual(self.client.get("/api/calendar/").status_code, 400)
        self.assertEqual(self.client.get("/api/calendar/?start=x&end=y").status_code, 400)

    def test_dashboard_and_report(self):
        self.done_task(45)
        self.add_session(0)
        dashboard = self.client.get("/api/dashboard/").json()
        self.assertEqual(sum(dashboard["minutes"]), 45)
        self.assertEqual(sum(dashboard["tasks_done"]), 1)
        report = self.client.get("/api/reports/progress/?period=week").json()
        self.assertEqual(report["current"], {"minutes": 45, "sessions": 1, "tasks_done": 1})
        self.assertEqual(self.client.get("/api/reports/progress/?period=rok").status_code, 400)


class AnalyticsApiTests(ApiTestCase):
    def estimate(self, **fields):
        return self.client.post("/api/analytics/estimate/", {"subject": self.subject.id, **fields})

    def test_without_data(self):
        self.assertEqual(self.client.get("/api/analytics/productivity/").json()["subjects"], [])
        self.assertIsNone(self.client.get("/api/analytics/best-times/").json()["best_weekday"])
        self.assertIsNone(self.estimate().json()["minutes"])
        self.assertEqual(self.estimate(subject=0).status_code, 400)

    def test_productivity_shows_subjects_without_sessions(self):
        self.add_task(status="done")
        fizyka = Subject.objects.create(owner=self.user, name="Fizyka")
        self.done_task(30, subject=fizyka)
        rows = self.client.get("/api/analytics/productivity/").json()["subjects"]
        self.assertEqual(
            {row["subject"]: (row["tasks_done"], row["tasks_per_hour"]) for row in rows},
            {"Statystyka": (1, None), "Fizyka": (1, 2.0)},
        )

    def test_best_times_ignores_empty_sessions(self):
        for _ in range(5):
            self.add_session(0)
        self.assertIsNone(self.client.get("/api/analytics/best-times/").json()["best_weekday"])
        for _ in range(5):
            self.add_session(30)
        self.assertIsNotNone(self.client.get("/api/analytics/best-times/").json()["best_weekday"])

    def test_median_uses_only_tasks_from_subject(self):
        fizyka = Subject.objects.create(owner=self.user, name="Fizyka")
        for minutes in (20, 30, 40):
            self.done_task(minutes)
        self.done_task(300, subject=fizyka)
        data = self.estimate().json()
        self.assertEqual((data["minutes"], data["tasks_used"]), (30, 3))
        self.assertEqual(data["method"], "mediana z przedmiotu")

    def test_model_learns_from_history(self):
        for number in range(30):
            priority = ["low", "medium", "high"][number % 3]
            minutes = {"low": 30, "medium": 60, "high": 120}[priority]
            self.done_task(minutes, priority=priority, description="x" * (number + 1))
        high, low = self.estimate(priority="high").json(), self.estimate(priority="low").json()
        self.assertEqual(high["method"], "model regresji")
        self.assertEqual(high["tasks_used"], 30)
        self.assertLess(high["error_model"], high["error_median"])
        self.assertGreater(high["minutes"], low["minutes"])

    def test_demo_data_can_be_added_and_removed(self):
        call_command("demo_data", "ania", stdout=StringIO())
        self.assertGreater(Task.objects.count(), 100)
        self.assertEqual(self.estimate().json()["method"], "model regresji")
        call_command("demo_data", "ania", "--usun", stdout=StringIO())
        self.assertEqual((Task.objects.count(), StudySession.objects.count(), Goal.objects.count()), (0, 0, 0))
        self.assertTrue(Subject.objects.filter(id=self.subject.id).exists())


class DocumentationTests(ApiTestCase):
    def test_described_fields_match_responses(self):
        """Opis w Swaggerze ma te same pola co prawdziwe odpowiedzi."""
        goal = Goal.objects.create(
            owner=self.user, title="Cel", goal_type="tasks_done", period="weekly",
            target_value=1, start_date=timezone.localdate(),
        )
        self.done_task(30)
        responses = {
            schemas.HealthSerializer: self.client.get("/api/health/"),
            schemas.TaskSummarySerializer: self.client.get("/api/tasks/summary/"),
            schemas.GoalProgressSerializer: self.client.get(f"/api/goals/{goal.id}/progress/"),
            schemas.DashboardSerializer: self.client.get("/api/dashboard/"),
            schemas.ProgressReportSerializer: self.client.get("/api/reports/progress/"),
            schemas.ProductivitySerializer: self.client.get("/api/analytics/productivity/"),
            schemas.BestTimesSerializer: self.client.get("/api/analytics/best-times/"),
            schemas.EstimateResultSerializer: self.client.post(
                "/api/analytics/estimate/", {"subject": self.subject.id}
            ),
        }
        for serializer, response in responses.items():
            self.assertEqual(set(response.json()), set(serializer().fields), serializer.__name__)

    def test_schema_is_public(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/schema/").status_code, 200)
