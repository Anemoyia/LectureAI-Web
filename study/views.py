from datetime import date, timedelta

from django.db.models import Count, F, Q
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Goal, StudySession, Subject, Task
from .schemas import (
    DashboardSerializer,
    GoalProgressSerializer,
    HealthSerializer,
    ProgressReportSerializer,
    TaskSummarySerializer,
)
from .serializers import GoalSerializer, StudySessionSerializer, SubjectSerializer, TaskSerializer


def int_param(params, name):
    try:
        return int(params[name])
    except ValueError:
        raise ValidationError({name: "Podaj liczbę całkowitą."})


def date_param(params, name):
    try:
        return date.fromisoformat(params[name])
    except ValueError:
        raise ValidationError({name: "Podaj datę w formacie RRRR-MM-DD."})


def choice_param(params, name, allowed):
    if params[name] not in allowed:
        raise ValidationError({name: f"Dozwolone: {', '.join(allowed)}"})
    return params[name]


def sessions_between(user, first, last):
    """Sesje nauki użytkownika od dnia first do last (włącznie)."""
    return StudySession.objects.filter(
        owner=user, started_at__date__gte=first, started_at__date__lte=last
    )


def done_tasks_between(user, first, last):
    """Zadania wykonane przez użytkownika od dnia first do last (włącznie)."""
    return Task.objects.filter(
        owner=user, status=Task.Status.DONE,
        completed_at__date__gte=first, completed_at__date__lte=last,
    )


@extend_schema(responses=HealthSerializer)
@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    """Sprawdzenie, czy API działa. Nie wymaga logowania."""
    return Response({"status": "ok"})


class OwnedViewSet(viewsets.ModelViewSet):
    """Rekordy należące do zalogowanego użytkownika."""

    model = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.model.objects.none()
        return self.model.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class SubjectViewSet(OwnedViewSet):
    """Przedmioty zalogowanego użytkownika. Nazwy nie mogą się powtarzać."""

    model = Subject
    serializer_class = SubjectSerializer


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("subject", int, description="id przedmiotu"),
            OpenApiParameter("status", str, enum=Task.Status.values),
            OpenApiParameter("priority", str, enum=Task.Priority.values),
            OpenApiParameter("due_before", date, description="termin do dnia, np. 2026-12-31"),
            OpenApiParameter("search", str, description="szukaj w tytule"),
            OpenApiParameter("overdue", bool, description="true: tylko przeterminowane"),
        ]
    )
)
class TaskViewSet(OwnedViewSet):
    """Zadania zalogowanego użytkownika, od najbliższego terminu. Zadania bez terminu są na końcu."""

    model = Task
    serializer_class = TaskSerializer

    def get_queryset(self):
        tasks = super().get_queryset()
        params = self.request.query_params

        if "subject" in params:
            tasks = tasks.filter(subject_id=int_param(params, "subject"))
        if "status" in params:
            tasks = tasks.filter(status=choice_param(params, "status", Task.Status.values))
        if "priority" in params:
            tasks = tasks.filter(priority=choice_param(params, "priority", Task.Priority.values))
        if "due_before" in params:
            tasks = tasks.filter(due_date__date__lte=date_param(params, "due_before"))
        if "search" in params:
            tasks = tasks.filter(title__icontains=params["search"])
        if "overdue" in params and choice_param(params, "overdue", ["true", "false"]) == "true":
            tasks = tasks.filter(due_date__lt=timezone.now()).exclude(status=Task.Status.DONE)

        return tasks.order_by(F("due_date").asc(nulls_last=True), "id")

    @extend_schema(responses=TaskSummarySerializer)
    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Liczba zadań: wszystkie, wykonane, niewykonane i przeterminowane."""
        done = Q(status=Task.Status.DONE)
        counts = Task.objects.filter(owner=request.user).aggregate(
            total=Count("id"),
            done=Count("id", filter=done),
            not_done=Count("id", filter=~done),
            overdue=Count("id", filter=~done & Q(due_date__lt=timezone.now())),
        )
        return Response(counts)


@extend_schema_view(
    list=extend_schema(parameters=[OpenApiParameter("task", int, description="tylko sesje tego zadania")])
)
class StudySessionViewSet(OwnedViewSet):
    """Sesje nauki zalogowanego użytkownika, od najnowszej."""

    model = StudySession
    serializer_class = StudySessionSerializer

    def get_queryset(self):
        sessions = super().get_queryset().order_by("-started_at")
        if "task" in self.request.query_params:
            sessions = sessions.filter(task_id=int_param(self.request.query_params, "task"))
        return sessions


class GoalViewSet(OwnedViewSet):
    """Cele tygodniowe i miesięczne zalogowanego użytkownika."""

    model = Goal
    serializer_class = GoalSerializer

    @extend_schema(responses=GoalProgressSerializer)
    @action(detail=True, methods=["get"])
    def progress(self, request, pk=None):
        """Postęp celu, liczony z zapisanych sesji nauki albo z wykonanych zadań."""
        goal = self.get_object()
        counts_time = goal.goal_type == Goal.GoalType.STUDY_MINUTES
        between = sessions_between if counts_time else done_tasks_between
        records = between(request.user, goal.start_date, goal.last_day)
        if goal.subject_id:
            records = records.filter(subject_id=goal.subject_id)
        done = sum(session.duration_minutes for session in records) if counts_time else records.count()

        return Response({
            "done": done,
            "target": goal.target_value,
            "percent": min(100, done * 100 // goal.target_value),
            "last_day": goal.last_day,
        })


@extend_schema(
    parameters=[
        OpenApiParameter("start", date, required=True, description="RRRR-MM-DD"),
        OpenApiParameter("end", date, required=True, description="RRRR-MM-DD"),
    ],
    responses=TaskSerializer(many=True),
)
@api_view(["GET"])
def calendar(request):
    """Zadania z terminem w podanym zakresie dni."""
    params = request.query_params
    for name in ("start", "end"):
        if name not in params:
            raise ValidationError({name: "Ten parametr jest wymagany."})
    tasks = Task.objects.filter(
        owner=request.user,
        due_date__date__gte=date_param(params, "start"),
        due_date__date__lte=date_param(params, "end"),
    ).order_by("due_date")
    return Response(TaskSerializer(tasks, many=True, context={"request": request}).data)


@extend_schema(responses=DashboardSerializer)
@api_view(["GET"])
def dashboard(request):
    """Dane do wykresów z ostatnich 14 dni."""
    today = timezone.localdate()
    days = [today - timedelta(days=i) for i in range(13, -1, -1)]

    minutes = {day: 0 for day in days}
    by_subject = {}
    for session in sessions_between(request.user, days[0], today).select_related("subject"):
        minutes[timezone.localtime(session.started_at).date()] += session.duration_minutes
        name = session.subject.name if session.subject else "Bez przedmiotu"
        by_subject[name] = by_subject.get(name, 0) + session.duration_minutes

    done = {day: 0 for day in days}
    for task in done_tasks_between(request.user, days[0], today):
        done[timezone.localtime(task.completed_at).date()] += 1

    return Response({
        "days": days,
        "minutes": list(minutes.values()),
        "tasks_done": list(done.values()),
        "subjects": list(by_subject.keys()),
        "subject_minutes": list(by_subject.values()),
    })


@extend_schema(
    parameters=[OpenApiParameter("period", str, enum=["week", "month"], default="week")],
    responses=ProgressReportSerializer,
)
@api_view(["GET"])
def progress_report(request):
    """Raport postępów z ostatnich 7 lub 30 dni, porównany z poprzednim okresem."""
    period = "week"
    if "period" in request.query_params:
        period = choice_param(request.query_params, "period", ["week", "month"])
    length = timedelta(days=7 if period == "week" else 30)
    today = timezone.localdate()
    start = today - length + timedelta(days=1)

    def summary(first, last):
        minutes = [session.duration_minutes for session in sessions_between(request.user, first, last)]
        return {
            "minutes": sum(minutes),
            "sessions": sum(1 for m in minutes if m > 0),
            "tasks_done": done_tasks_between(request.user, first, last).count(),
        }

    return Response({
        "from": start,
        "to": today,
        "current": summary(start, today),
        "previous": summary(start - length, start - timedelta(days=1)),
    })
