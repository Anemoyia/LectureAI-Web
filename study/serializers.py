from datetime import timedelta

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

    def validate_name(self, name):
        same_name = Subject.objects.filter(owner=self.context["request"].user, name=name)
        if self.instance:
            same_name = same_name.exclude(id=self.instance.id)
        if same_name.exists():
            raise serializers.ValidationError("Masz już przedmiot o tej nazwie.")
        return name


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
        return ensure_owned(self, subject)

    def update(self, task, data):
        """Gdy zadanie zmienia przedmiot, jego sesje nauki przechodzą razem z nim."""
        task = super().update(task, data)
        if "subject" in data:
            task.study_sessions.update(subject=task.subject)
        return task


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
        def current(field):
            return data.get(field, getattr(self.instance, field, None))

        length = current("ended_at") - current("started_at")
        if length <= timedelta(0):
            raise serializers.ValidationError({"ended_at": "Koniec musi być później niż początek."})
        if length < timedelta(minutes=1):
            raise serializers.ValidationError({"ended_at": "Sesja musi trwać co najmniej minutę."})

        task = current("task")
        if task:
            if data.get("subject") not in (None, task.subject):
                raise serializers.ValidationError({"task": "To zadanie należy do innego przedmiotu."})
            data["subject"] = task.subject
        return data


class GoalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Goal
        fields = ["id", "subject", "title", "period", "goal_type", "target_value", "start_date"]

    def validate_subject(self, subject):
        return ensure_owned(self, subject)
