from django.contrib import admin

from .models import Goal, StudySession, Subject, Task


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ["name", "owner", "created_at"]


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["title", "subject", "status", "priority", "due_date"]
    list_filter = ["status", "priority", "subject"]
    search_fields = ["title"]


@admin.register(StudySession)
class StudySessionAdmin(admin.ModelAdmin):
    list_display = ["started_at", "duration_minutes", "subject", "task", "owner"]
    list_filter = ["subject"]
    date_hierarchy = "started_at"


@admin.register(Goal)
class GoalAdmin(admin.ModelAdmin):
    list_display = ["title", "goal_type", "target_value", "period", "start_date", "owner"]
    list_filter = ["goal_type", "period"]
    search_fields = ["title"]
