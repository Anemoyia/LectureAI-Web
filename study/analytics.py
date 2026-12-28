"""Element Data Science: analiza produktywności, najlepsze pory nauki
i szacowanie czasu nowego zadania. Wszystko liczone z danych zalogowanego użytkownika.
"""

import pandas as pd
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import Ridge
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder

from .models import StudySession, Subject, Task

WEEKDAYS = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Ndz"]
DAY_PARTS = ["Rano (5-12)", "Popołudnie (12-17)", "Wieczór (17-22)", "Noc (22-5)"]
PRIORITY = {"low": 0, "medium": 1, "high": 2}
FEATURES = ["subject", "priority", "description_length"]
MIN_TASKS_FOR_MODEL = 10


def day_part(hour):
    if 5 <= hour < 12:
        return DAY_PARTS[0]
    if 12 <= hour < 17:
        return DAY_PARTS[1]
    if 17 <= hour < 22:
        return DAY_PARTS[2]
    return DAY_PARTS[3]


def sessions_frame(user):
    """Sesje nauki użytkownika jako tabela pandas (czas lokalny)."""
    rows = []
    for s in StudySession.objects.filter(owner=user).select_related("subject"):
        start = timezone.localtime(s.started_at)
        rows.append({
            "date": pd.Timestamp(start.date()),
            "weekday": WEEKDAYS[start.weekday()],
            "day_part": day_part(start.hour),
            "minutes": s.duration_minutes,
            "subject": s.subject.name if s.subject else "Bez przedmiotu",
            "task_id": s.task_id,
        })
    columns = ["date", "weekday", "day_part", "minutes", "subject", "task_id"]
    return pd.DataFrame(rows, columns=columns)


def done_tasks_frame(user):
    """Wykonane zadania jako tabela pandas."""
    rows = []
    tasks = Task.objects.filter(owner=user, status=Task.Status.DONE, completed_at__isnull=False)
    for t in tasks.select_related("subject"):
        done = timezone.localtime(t.completed_at)
        rows.append({
            "id": t.id,
            "date": pd.Timestamp(done.date()),
            "weekday": WEEKDAYS[done.weekday()],
            "day_part": day_part(done.hour),
            "subject": t.subject.name,
            "priority": PRIORITY[t.priority],
            "description_length": len(t.description),
            "estimated": t.estimated_minutes,
        })
    columns = ["id", "date", "weekday", "day_part", "subject", "priority",
               "description_length", "estimated"]
    return pd.DataFrame(rows, columns=columns)


def per_hour(tasks, minutes):
    """Liczba wykonanych zadań na godzinę nauki (0, gdy nie było nauki)."""
    return round(float(tasks) / (minutes / 60), 2) if minutes else 0.0


@extend_schema(responses=dict)
@api_view(["GET"])
def productivity(request):
    sessions = sessions_frame(request.user)
    tasks = done_tasks_frame(request.user)

    # Ostatnie 8 tygodni, każdy zaczyna się w poniedziałek
    today = pd.Timestamp(timezone.localdate())
    monday = today - pd.Timedelta(days=today.weekday())
    weeks = []
    for i in range(7, -1, -1):
        start = monday - pd.Timedelta(weeks=i)
        end = start + pd.Timedelta(weeks=1)
        minutes = int(sessions[(sessions.date >= start) & (sessions.date < end)].minutes.sum())
        done = int(((tasks.date >= start) & (tasks.date < end)).sum())
        weeks.append({"week": start.date(), "hours": round(minutes / 60, 1),
                      "tasks_done": done, "tasks_per_hour": per_hour(done, minutes)})

    minutes_by_subject = sessions.groupby("subject").minutes.sum()
    done_by_subject = tasks.groupby("subject").size()
    subjects = [
        {"subject": name, "hours": round(float(minutes) / 60, 1),
         "tasks_done": int(done_by_subject.get(name, 0)),
         "tasks_per_hour": per_hour(done_by_subject.get(name, 0), minutes)}
        for name, minutes in minutes_by_subject.items()
    ]
    return Response({"weeks": weeks, "subjects": subjects})


def summarize(sessions, tasks, column, order):
    """Sumy i średnie dla każdego dnia tygodnia albo pory dnia."""
    result = []
    for value in order:
        group = sessions[sessions[column] == value]
        result.append({
            "name": value,
            "minutes": int(group.minutes.sum()),
            "average_session": round(float(group.minutes.mean())) if len(group) else 0,
            "tasks_done": int((tasks[column] == value).sum()),
        })
    return result


@extend_schema(responses=dict)
@api_view(["GET"])
def best_times(request):
    sessions = sessions_frame(request.user)
    tasks = done_tasks_frame(request.user)
    weekdays = summarize(sessions, tasks, "weekday", WEEKDAYS)
    parts = summarize(sessions, tasks, "day_part", DAY_PARTS)
    enough = len(sessions) >= 5
    return Response({
        "weekdays": weekdays,
        "day_parts": parts,
        "best_weekday": max(weekdays, key=lambda r: r["minutes"])["name"] if enough else None,
        "best_day_part": max(parts, key=lambda r: r["minutes"])["name"] if enough else None,
    })


def training_data(user):
    """Wykonane zadania wraz z rzeczywistym czasem (suma ich sesji nauki)."""
    tasks = done_tasks_frame(user)
    sessions = sessions_frame(user).dropna(subset=["task_id"])
    actual = sessions.groupby("task_id").minutes.sum()
    tasks["actual"] = tasks.id.map(actual)
    return tasks.dropna(subset=["actual"])


def build_model():
    """Regresja grzbietowa: przedmiot zamieniony na kolumny 0/1, reszta to liczby."""
    encode = ColumnTransformer(
        [("subject", OneHotEncoder(handle_unknown="ignore"), ["subject"])],
        remainder="passthrough",
    )
    return make_pipeline(encode, Ridge(alpha=10.0))


class EstimateSerializer(serializers.Serializer):
    subject = serializers.IntegerField()
    priority = serializers.ChoiceField(choices=list(PRIORITY), default="medium")
    description = serializers.CharField(required=False, allow_blank=True, default="")


@extend_schema(request=EstimateSerializer, responses=dict)
@api_view(["POST"])
def estimate(request):
    serializer = EstimateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    subject = Subject.objects.filter(owner=request.user, id=data["subject"]).first()
    if subject is None:
        raise serializers.ValidationError({"subject": "Nie znaleziono takiego przedmiotu."})

    history = training_data(request.user)
    if history.empty:
        return Response({"minutes": None, "method": "brak danych", "tasks_used": 0})

    same_subject = history[history.subject == subject.name]
    median = float((same_subject if len(same_subject) else history).actual.median())
    result = {"minutes": round(median), "method": "mediana", "tasks_used": len(history),
              "error_median": None, "error_model": None, "error_user": None}

    with_estimate = history.dropna(subset=["estimated"])
    if len(with_estimate):
        result["error_user"] = round(float((with_estimate.estimated - with_estimate.actual).abs().mean()))

    if len(history) >= MIN_TASKS_FOR_MODEL:
        # Walidacja krzyżowa: każde zadanie przewidujemy modelem, który go nie widział
        folds = KFold(n_splits=5, shuffle=True, random_state=1)
        predicted = cross_val_predict(build_model(), history[FEATURES], history.actual, cv=folds)
        median_predicted = pd.Series(index=history.index, dtype=float)
        for train, test in folds.split(history):
            learn = history.iloc[train]
            medians = learn.groupby("subject").actual.median()
            median_predicted.iloc[test] = (
                history.iloc[test].subject.map(medians).fillna(learn.actual.median()).to_numpy()
            )
        result["error_model"] = round(float(abs(history.actual - predicted).mean()))
        result["error_median"] = round(float((history.actual - median_predicted).abs().mean()))

        # Modelu używamy tylko wtedy, gdy myli się mniej niż zwykła mediana
        if result["error_model"] < result["error_median"]:
            model = build_model().fit(history[FEATURES], history.actual)
            new_task = pd.DataFrame([{
                "subject": subject.name,
                "priority": PRIORITY[data["priority"]],
                "description_length": len(data["description"]),
            }])
            result["minutes"] = max(1, round(float(model.predict(new_task)[0])))
            result["method"] = "model regresji"

    return Response(result)
