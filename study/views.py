from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import viewsets

from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view

from .models import Goal, StudySession, Subject, Task
from .serializers import GoalSerializer, StudySessionSerializer, SubjectSerializer, TaskSerializer

from datetime import date, timedelta
from rest_framework.exceptions import ValidationError


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"status": "ok"})

class OwnedViewSet(viewsets.ModelViewSet):
    model = None

    def get_queryset(self):
        return self.model.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class SubjectViewSet(viewsets.ModelViewSet):
    serializer_class = SubjectSerializer

    def get_queryset(self):
        return Subject.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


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


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("subject", int, description="id przedmiotu"),
            OpenApiParameter("status", str, enum=["todo", "in_progress", "done"]),
            OpenApiParameter("priority", str, enum=["low", "medium", "high"]),
            OpenApiParameter("due_before", str, description="termin do dnia, np. 2026-12-31"),
            OpenApiParameter("search", str, description="szukaj w tytule"),
            OpenApiParameter("overdue", bool, description="tylko przeterminowane"),
        ]
    )
)
class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer

    def get_queryset(self):
        tasks = Task.objects.filter(owner=self.request.user)
        params = self.request.query_params

        if "subject" in params:
            tasks = tasks.filter(subject_id=int_param(params, "subject"))

        if "status" in params:
            if params["status"] not in Task.Status.values:
                raise ValidationError({"status": "Dozwolone: todo, in_progress, done"})
            tasks = tasks.filter(status=params["status"])

        if "priority" in params:
            if params["priority"] not in Task.Priority.values:
                raise ValidationError({"priority": "Dozwolone: low, medium, high"})
            tasks = tasks.filter(priority=params["priority"])

        if "due_before" in params:
            tasks = tasks.filter(due_date__date__lte=date_param(params, "due_before"))

        if "search" in params:
            tasks = tasks.filter(title__icontains=params["search"])

        if params.get("overdue") == "true":
            tasks = tasks.filter(due_date__lt=timezone.now()).exclude(status=Task.Status.DONE)

        return tasks.order_by("due_date")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        tasks = Task.objects.filter(owner=request.user)
        done = tasks.filter(status=Task.Status.DONE).count()
        overdue = (
            tasks.filter(due_date__lt=timezone.now())
            .exclude(status=Task.Status.DONE)
            .count()
        )
        return Response({
            "total": tasks.count(),
            "done": done,
            "not_done": tasks.count() - done,
            "overdue": overdue,
        })


class StudySessionViewSet(OwnedViewSet):
    model = StudySession
    serializer_class = StudySessionSerializer


class GoalViewSet(OwnedViewSet):
    model = Goal
    serializer_class = GoalSerializer

    @action(detail=True, methods=["get"])
    def progress(self, request, pk=None):
        goal = self.get_object()
        start = goal.start_date
        if goal.period == Goal.Period.WEEKLY:
            end = start + timedelta(days=7)
        else:
            year, month = divmod(start.month, 12)
            end = date(start.year + year, month + 1, min(start.day, 28))

        if goal.goal_type == Goal.GoalType.STUDY_MINUTES:
            sessions = StudySession.objects.filter(
                owner=request.user, started_at__date__gte=start, started_at__date__lt=end
            )
            if goal.subject:
                sessions = sessions.filter(subject=goal.subject)
            done = sum(session.duration_minutes for session in sessions)
        else:
            tasks = Task.objects.filter(
                owner=request.user, completed_at__date__gte=start, completed_at__date__lt=end
            )
            if goal.subject:
                tasks = tasks.filter(subject=goal.subject)
            done = tasks.count()

        return Response({
            "done": done,
            "target": goal.target_value,
            "percent": min(100, round(done * 100 / goal.target_value)),
            "last_day": end - timedelta(days=1),
        })


@extend_schema(
    parameters=[
        OpenApiParameter("start", str, required=True, description="RRRR-MM-DD"),
        OpenApiParameter("end", str, required=True, description="RRRR-MM-DD"),
    ]
)
@api_view(["GET"])
def calendar(request):
    for name in ("start", "end"):
        if name not in request.query_params:
            raise ValidationError({name: "Ten parametr jest wymagany."})
    tasks = Task.objects.filter(
        owner=request.user,
        due_date__date__gte=date_param(request.query_params, "start"),
        due_date__date__lte=date_param(request.query_params, "end"),
    ).order_by("due_date")
    return Response(TaskSerializer(tasks, many=True, context={"request": request}).data)
