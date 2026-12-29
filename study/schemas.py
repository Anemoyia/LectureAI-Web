"""Opis odpowiedzi, które nie są zwykłymi rekordami z bazy.

Klasy służą dokumentacji: dzięki nim Swagger pokazuje nazwy i typy pól.
"""

from rest_framework import serializers


class HealthSerializer(serializers.Serializer):
    status = serializers.CharField(help_text="ok, gdy API działa")


class TaskSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    done = serializers.IntegerField()
    not_done = serializers.IntegerField()
    overdue = serializers.IntegerField(help_text="niewykonane, których termin minął")


class GoalProgressSerializer(serializers.Serializer):
    done = serializers.IntegerField(help_text="minuty nauki albo liczba wykonanych zadań")
    target = serializers.IntegerField()
    percent = serializers.IntegerField(help_text="od 0 do 100")
    last_day = serializers.DateField(help_text="ostatni dzień wliczany do celu")


class DashboardSerializer(serializers.Serializer):
    days = serializers.ListField(child=serializers.DateField(), help_text="ostatnie 14 dni")
    minutes = serializers.ListField(child=serializers.IntegerField(), help_text="minuty nauki w kolejnych dniach")
    tasks_done = serializers.ListField(child=serializers.IntegerField(), help_text="wykonane zadania w kolejnych dniach")
    subjects = serializers.ListField(child=serializers.CharField())
    subject_minutes = serializers.ListField(child=serializers.IntegerField(), help_text="minuty dla kolejnych przedmiotów")


class PeriodSummarySerializer(serializers.Serializer):
    minutes = serializers.IntegerField()
    sessions = serializers.IntegerField()
    tasks_done = serializers.IntegerField()


class ProgressReportSerializer(serializers.Serializer):
    to = serializers.DateField()
    current = PeriodSummarySerializer()
    previous = PeriodSummarySerializer(help_text="poprzedni okres tej samej długości")

    def get_fields(self):
        return {"from": serializers.DateField(), **super().get_fields()}


class WeekProductivitySerializer(serializers.Serializer):
    week = serializers.DateField(help_text="poniedziałek danego tygodnia")
    hours = serializers.FloatField()
    tasks_done = serializers.IntegerField()
    tasks_per_hour = serializers.FloatField(allow_null=True, help_text="null, gdy nie było nauki")


class SubjectProductivitySerializer(serializers.Serializer):
    subject = serializers.CharField()
    hours = serializers.FloatField()
    tasks_done = serializers.IntegerField()
    tasks_per_hour = serializers.FloatField(allow_null=True, help_text="null, gdy nie było nauki")


class ProductivitySerializer(serializers.Serializer):
    weeks = WeekProductivitySerializer(many=True, help_text="ostatnie 8 tygodni")
    subjects = SubjectProductivitySerializer(many=True, help_text="cały okres")


class TimeSummarySerializer(serializers.Serializer):
    name = serializers.CharField(help_text="dzień tygodnia albo pora dnia")
    minutes = serializers.IntegerField()
    average_session = serializers.IntegerField(help_text="średnia długość sesji w minutach")
    tasks_done = serializers.IntegerField()


class BestTimesSerializer(serializers.Serializer):
    weekdays = TimeSummarySerializer(many=True)
    day_parts = TimeSummarySerializer(many=True)
    best_weekday = serializers.CharField(allow_null=True, help_text="null przy mniej niż 5 sesjach")
    best_day_part = serializers.CharField(allow_null=True, help_text="null przy mniej niż 5 sesjach")


class EstimateSerializer(serializers.Serializer):
    subject = serializers.IntegerField(help_text="id przedmiotu")
    priority = serializers.ChoiceField(choices=["low", "medium", "high"], default="medium")
    description = serializers.CharField(required=False, allow_blank=True, default="")


class EstimateResultSerializer(serializers.Serializer):
    minutes = serializers.IntegerField(allow_null=True, help_text="null, gdy brak danych")
    method = serializers.CharField(help_text="model regresji, mediana z przedmiotu, mediana ze wszystkich zadań, brak danych")
    tasks_used = serializers.IntegerField(help_text="ile zadań posłużyło do obliczenia wyniku")
    error_model = serializers.IntegerField(allow_null=True, help_text="średni błąd modelu w minutach (walidacja krzyżowa)")
    error_median = serializers.IntegerField(allow_null=True, help_text="średni błąd mediany w minutach")
    error_user = serializers.IntegerField(allow_null=True, help_text="średni błąd własnych szacunków w minutach")
