"""Element Data Science: analiza produktywności, najlepsze pory nauki
i szacowanie czasu nowego zadania. Wszystko liczone z danych zalogowanego użytkownika.
"""

import pandas as pd
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import Ridge
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from .models import StudySession, Subject, Task
from .schemas import BestTimesSerializer, EstimateResultSerializer, EstimateSerializer, ProductivitySerializer

WEEKDAYS = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Ndz"]
DAY_PARTS = ["Rano (5-12)", "Popołudnie (12-17)", "Wieczór (17-22)", "Noc (22-5)"]
PRIORITY = {"low": 0, "medium": 1, "high": 2}
FEATURES = ["subject", "priority", "description_length"]
MIN_TASKS_FOR_MODEL = 10
MIN_SESSIONS_FOR_BEST_TIMES = 5
NO_SUBJECT = "Bez przedmiotu"


def day_part(hour):
    if 5 <= hour < 12:
        return DAY_PARTS[0]
    if 12 <= hour < 17:
        return DAY_PARTS[1]
    if 17 <= hour < 22:
        return DAY_PARTS[2]
    return DAY_PARTS[3]


def sessions_frame(user):
    """Sesje nauki użytkownika jako tabela pandas (czas lokalny), bez sesji krótszych niż minuta."""
    rows = []
    for s in StudySession.objects.filter(owner=user).select_related("subject"):
        if s.duration_minutes < 1:
            continue
        start = timezone.localtime(s.started_at)
        rows.append({
            "date": pd.Timestamp(start.date()),
            "weekday": WEEKDAYS[start.weekday()],
            "day_part": day_part(start.hour),
            "minutes": s.duration_minutes,
            "subject": s.subject.name if s.subject else NO_SUBJECT,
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
    """Liczba wykonanych zadań na godzinę nauki (None, gdy nie było nauki)."""
    return round(tasks / (minutes / 60), 2) if minutes else None


@extend_schema(responses=ProductivitySerializer)
@api_view(["GET"])
def productivity(request):
    """Wykonane zadania na godzinę nauki: ostatnie 8 tygodni i przedmioty z całego okresu."""
    sessions = sessions_frame(request.user)
    tasks = done_tasks_frame(request.user)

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
    subjects = []
    for name in minutes_by_subject.index.union(done_by_subject.index):
        minutes = int(minutes_by_subject.get(name, 0))
        done = int(done_by_subject.get(name, 0))
        subjects.append({"subject": name, "hours": round(minutes / 60, 1), "tasks_done": done,
                         "tasks_per_hour": None if name == NO_SUBJECT else per_hour(done, minutes)})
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


@extend_schema(responses=BestTimesSerializer)
@api_view(["GET"])
def best_times(request):
    """Dni tygodnia i pory dnia, w których użytkownik uczy się najwięcej."""
    sessions = sessions_frame(request.user)
    tasks = done_tasks_frame(request.user)
    weekdays = summarize(sessions, tasks, "weekday", WEEKDAYS)
    parts = summarize(sessions, tasks, "day_part", DAY_PARTS)
    enough = len(sessions) >= MIN_SESSIONS_FOR_BEST_TIMES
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
    """Regresja grzbietowa na cechach sprowadzonych do podobnej skali.

    Przedmiot zamieniamy na kolumny 0/1, a priorytet i długość opisu standaryzujemy,
    bo kara w Ridge zależy od skali cech.
    """
    prepare = ColumnTransformer([
        ("subject", OneHotEncoder(handle_unknown="ignore"), ["subject"]),
        ("numbers", StandardScaler(), ["priority", "description_length"]),
    ])
    return make_pipeline(prepare, Ridge(alpha=10.0))


def compare_errors(history):
    """Średni błąd modelu i mediany na zadaniach, których nie widziały (walidacja krzyżowa)."""
    folds = KFold(n_splits=5, shuffle=True, random_state=1)
    by_model = cross_val_predict(build_model(), history[FEATURES], history.actual, cv=folds)
    by_median = pd.Series(index=history.index, dtype=float)
    for train, test in folds.split(history):
        learn = history.iloc[train]
        medians = learn.groupby("subject").actual.median()
        by_median.iloc[test] = (
            history.iloc[test].subject.map(medians).fillna(learn.actual.median()).to_numpy()
        )
    return (
        round(float((history.actual - by_model).abs().mean())),
        round(float((history.actual - by_median).abs().mean())),
    )


@extend_schema(request=EstimateSerializer, responses=EstimateResultSerializer)
@api_view(["POST"])
def estimate(request):
    """Szacowany czas nowego zadania na podstawie wykonanych zadań użytkownika."""
    serializer = EstimateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    subject = Subject.objects.filter(owner=request.user, id=data["subject"]).first()
    if subject is None:
        raise ValidationError({"subject": "Nie znaleziono takiego przedmiotu."})

    result = {"minutes": None, "method": "brak danych", "tasks_used": 0,
              "error_model": None, "error_median": None, "error_user": None}
    history = training_data(request.user)
    if history.empty:
        return Response(result)

    similar = history[history.subject == subject.name]
    result["method"] = "mediana z przedmiotu"
    if similar.empty:
        similar = history
        result["method"] = "mediana ze wszystkich zadań"
    result["minutes"] = round(float(similar.actual.median()))
    result["tasks_used"] = len(similar)

    with_estimate = history.dropna(subset=["estimated"])
    if len(with_estimate):
        result["error_user"] = round(float((with_estimate.estimated - with_estimate.actual).abs().mean()))

    if len(history) >= MIN_TASKS_FOR_MODEL:
        result["error_model"], result["error_median"] = compare_errors(history)
        if result["error_model"] < result["error_median"]:
            # Długość opisu trzymamy w zakresie znanym z historii, bo poza nim model zgaduje.
            lengths = history.description_length
            length = len(data["description"]) or lengths.median()
            new_task = pd.DataFrame([{
                "subject": subject.name,
                "priority": PRIORITY[data["priority"]],
                "description_length": min(max(length, lengths.min()), lengths.max()),
            }])
            model = build_model().fit(history[FEATURES], history.actual)
            result["minutes"] = max(1, round(float(model.predict(new_task)[0])))
            result["method"] = "model regresji"
            result["tasks_used"] = len(history)

    return Response(result)
