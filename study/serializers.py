from django.utils import timezone
from rest_framework import serializers

from .models import Goal, StudySession, Subject, Task

def ensure_owned(serializer, obj):
    if obj is not None and obj.owner != serializer.context["request"].user:
        raise serializers.ValidationError("Nie znaleziono takiego obiektu.")
    return obj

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

    def get_is_overdue(self, task) -> bool:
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


class StudySessionSerializer(serializers.ModelSerializer):
    duration_minutes = serializers.ReadOnlyField()

    class Meta:
        model = StudySession
        fields = ["id", "subject", "task", "started_at", "ended_at", "duration_minutes", "notes"]

    def validate_subject(self, subject):
        return ensure_owned(self, subject)

    def validate_task(self, task):
        return ensure_owned(self, task)

    def validate(self, data):
        start = data.get("started_at", getattr(self.instance, "started_at", None))
        end = data.get("ended_at", getattr(self.instance, "ended_at", None))
        if start and end and end <= start:
            raise serializers.ValidationError({"ended_at": "Koniec musi być później niż początek."})
        return data


class GoalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Goal
        fields = ["id", "subject", "title", "period", "goal_type", "target_value", "start_date"]

    def validate_subject(self, subject):
        return ensure_owned(self, subject)

    def validate_target_value(self, value):
        if value < 1:
            raise serializers.ValidationError("Wartość celu musi być większa od zera.")
        return value