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

admin.site.register(StudySession)
admin.site.register(Goal)