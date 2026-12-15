from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import viewsets

from django.utils import timezone

from .models import Subject, Task
from .serializers import SubjectSerializer, TaskSerializer


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"status": "ok"})

class SubjectViewSet(viewsets.ModelViewSet):
    serializer_class = SubjectSerializer

    def get_queryset(self):
        return Subject.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer

    def get_queryset(self):
        tasks = Task.objects.filter(owner=self.request.user)
        params = self.request.query_params

        if "subject" in params:
            tasks = tasks.filter(subject_id=params["subject"])
        if "status" in params:
            tasks = tasks.filter(status=params["status"])
        if "priority" in params:
            tasks = tasks.filter(priority=params["priority"])
        if "due_before" in params:
            tasks = tasks.filter(due_date__date__lte=params["due_before"])
        if "search" in params:
            tasks = tasks.filter(title__icontains=params["search"])
        if params.get("overdue") == "true":
            tasks = tasks.filter(due_date__lt=timezone.now()).exclude(status=Task.Status.DONE)

        return tasks.order_by("due_date")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)