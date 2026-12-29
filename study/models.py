from datetime import timedelta

from dateutil.relativedelta import relativedelta
from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models
from django.utils import timezone


class Subject(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="subjects",
    )
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    color = models.CharField(
        max_length=7,
        default="#0d6efd",
        validators=[RegexValidator(r"^#[0-9a-fA-F]{6}$", "Podaj kolor w formacie #RRGGBB.")],
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["owner", "name"], name="unique_subject_name_per_owner"),
        ]

    def __str__(self):
        return self.name


class Task(models.Model):
    class Status(models.TextChoices):
        TODO = "todo", "Do zrobienia"
        IN_PROGRESS = "in_progress", "W trakcie"
        DONE = "done", "Wykonane"

    class Priority(models.TextChoices):
        LOW = "low", "Niski"
        MEDIUM = "medium", "Średni"
        HIGH = "high", "Wysoki"

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tasks")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="tasks")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    due_date = models.DateTimeField(null=True, blank=True)
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.TODO)
    estimated_minutes = models.PositiveIntegerField(null=True, blank=True, validators=[MinValueValidator(1)])
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        """Data wykonania zawsze zgadza się ze statusem, także przy edycji w panelu admina."""
        if self.status != self.Status.DONE:
            self.completed_at = None
        elif self.completed_at is None:
            self.completed_at = timezone.now()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class StudySession(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="study_sessions")
    subject = models.ForeignKey(Subject, on_delete=models.SET_NULL, null=True, blank=True, related_name="study_sessions")
    task = models.ForeignKey(Task, on_delete=models.SET_NULL, null=True, blank=True, related_name="study_sessions")
    started_at = models.DateTimeField()
    ended_at = models.DateTimeField()
    notes = models.TextField(blank=True)

    @property
    def duration_minutes(self) -> int:
        return int((self.ended_at - self.started_at).total_seconds() // 60)

    def __str__(self):
        return f"{self.subject or 'Nauka'}: {self.started_at:%Y-%m-%d %H:%M}"


class Goal(models.Model):
    class Period(models.TextChoices):
        WEEKLY = "weekly", "Tygodniowy"
        MONTHLY = "monthly", "Miesięczny"

    class GoalType(models.TextChoices):
        STUDY_MINUTES = "study_minutes", "Minuty nauki"
        TASKS_DONE = "tasks_done", "Wykonane zadania"

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="goals")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, null=True, blank=True, related_name="goals")
    title = models.CharField(max_length=200)
    period = models.CharField(max_length=10, choices=Period.choices)
    goal_type = models.CharField(max_length=20, choices=GoalType.choices)
    target_value = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    start_date = models.DateField()

    @property
    def last_day(self):
        """Ostatni dzień, który wlicza się do celu."""
        if self.period == self.Period.WEEKLY:
            return self.start_date + timedelta(days=6)
        month_later = self.start_date + relativedelta(months=1)
        if month_later.day < self.start_date.day:
            return month_later
        return month_later - timedelta(days=1)

    def __str__(self):
        return self.title
