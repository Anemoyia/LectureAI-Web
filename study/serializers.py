from django.utils import timezone
from rest_framework import serializers

from .models import Subject, Task


class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ["id", "name", "description", "color", "created_at"]


class TaskSerializer(serializers.ModelSerializer):
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = [
            "id", "subject", "title", "description", "due_date",
            "priority", "status", "estimated_minutes",
            "completed_at", "is_overdue", "created_at",
        ]
        read_only_fields = ["completed_at"]

    def get_is_overdue(self, task):
        return (
            task.due_date is not None
            and task.status != Task.Status.DONE
            and task.due_date < timezone.now()
        )

    def validate_title(self, value):
        value = value.strip()
        if len(value) < 3:
            raise serializers.ValidationError("Tytuł musi mieć co najmniej 3 znaki.")
        return value

    def validate_subject(self, subject):
        user = self.context["request"].user
        if subject.owner != user:
            raise serializers.ValidationError("Nie znaleziono takiego przedmiotu.")
        return subject

    def validate(self, data):
        status = data.get("status")
        if status == Task.Status.DONE:
            if self.instance is None or self.instance.status != Task.Status.DONE:
                data["completed_at"] = timezone.now()
        elif status is not None:
            data["completed_at"] = None
        return data