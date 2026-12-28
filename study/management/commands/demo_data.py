"""Przykładowe dane do prezentacji.

    python manage.py demo_data LOGIN          dodaje dane do konta LOGIN
    python manage.py demo_data LOGIN --usun   usuwa tylko dane przykładowe

Wszystko, co tworzy to polecenie, ma w opisie znacznik [demo].
"""

import random
from datetime import datetime, time, timedelta

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from study.models import Goal, StudySession, Subject, Task

MARK = "[demo]"

# przedmiot: (kolor, lista zadań: tytuł i opis)
SUBJECTS = {
    "Matematyka": ("#0d6efd", [
        ("Całki oznaczone", "Zadania 1-15 z listy, pola pod wykresami"),
        ("Macierze i wyznaczniki", "Metoda Sarrusa i rozwinięcie Laplace'a"),
        ("Pochodne funkcji złożonych", "Powtórzyć regułę łańcuchową"),
        ("Szeregi liczbowe", "Kryteria zbieżności: d'Alemberta i Cauchy'ego"),
        ("Granice ciągów", "Zestaw przygotowujący do kolokwium"),
        ("Układy równań", "Eliminacja Gaussa na przykładach"),
    ]),
    "Aplikacje webowe": ("#198754", [
        ("Formularze z walidacją", "Obsługa błędów po stronie przeglądarki"),
        ("Endpointy API", "Sprawdzić kody odpowiedzi w Swaggerze"),
        ("Testy automatyczne", "Dopisać testy celów i kalendarza"),
        ("Frontend w Bootstrapie", "Poprawić układ na telefonie"),
        ("Dokumentacja projektu", "README i opisy etapów w docs/"),
        ("Prezentacja projektu", "Scenariusz demonstracji i zrzuty ekranu"),
    ]),
    "Statystyka": ("#dc3545", [
        ("Regresja liniowa", "Metoda najmniejszych kwadratów i interpretacja R²"),
        ("Testy hipotez", "Test t-Studenta i poziom istotności"),
        ("Rozkłady prawdopodobieństwa", "Normalny, dwumianowy i Poissona"),
        ("Estymacja przedziałowa", "Przedziały ufności dla średniej"),
        ("Analiza wariancji", "ANOVA jednoczynnikowa"),
        ("Korelacja", "Pearson i Spearman, kiedy który"),
    ]),
    "Uczenie maszynowe": ("#6f42c1", [
        ("Klasyfikacja k-NN", "Wpływ k na dokładność modelu"),
        ("Drzewa decyzyjne", "Przeuczenie i przycinanie drzewa"),
        ("Walidacja krzyżowa", "Porównać dwa modele na tych samych danych"),
        ("Grupowanie k-means", "Metoda łokcia do wyboru liczby grup"),
        ("Przygotowanie danych", "Braki, skalowanie i kodowanie kategorii"),
    ]),
    "Język angielski": ("#fd7e14", [
        ("Słówka z rozdziału", "Fiszki: słownictwo akademickie"),
        ("Esej argumentacyjny", "Około 250 słów, temat z zajęć"),
        ("Czytanie artykułu", "Streszczenie w pięciu zdaniach"),
        ("Prezentacja ustna", "5 minut o swoim projekcie"),
    ]),
}

SESSION_NOTES = [
    "Powtórka przed zajęciami", "Robienie zadań", "Czytanie wykładu",
    "Notatki i fiszki", "Praca nad projektem", "Dobre skupienie", "Dużo przerw",
]


class Command(BaseCommand):
    help = "Dodaje lub usuwa przykładowe dane."

    def add_arguments(self, parser):
        parser.add_argument("username")
        parser.add_argument("--usun", action="store_true", help="usuń dane przykładowe")

    @transaction.atomic  # albo zapisze się wszystko, albo nic
    def handle(self, *args, **options):
        user = User.objects.filter(username=options["username"]).first()
        if user is None:
            self.stderr.write("Nie ma takiego użytkownika. Najpierw załóż konto na stronie /login/.")
            return

        self.remove(user)
        if options["usun"]:
            self.stdout.write("Usunięto dane przykładowe.")
            return

        random.seed(1)  # za każdym razem takie same dane
        today = timezone.localdate()

        def moment(days, hour):
            """Data i godzina oddalona o podaną liczbę dni od dzisiaj."""
            return timezone.make_aware(datetime.combine(today + timedelta(days=days), time(hour)))

        def study(subject, task, day, hour, minutes):
            StudySession.objects.create(
                owner=user,
                subject=subject,
                task=task,
                started_at=moment(day, hour),
                ended_at=moment(day, hour) + timedelta(minutes=minutes),
                notes=f"{random.choice(SESSION_NOTES)} {MARK}",
            )

        for name, (color, topics) in SUBJECTS.items():
            # filter().first(): działa też, gdy masz dwa przedmioty o tej samej nazwie
            subject = Subject.objects.filter(owner=user, name=name).first()
            if subject is None:
                subject = Subject.objects.create(
                    owner=user, name=name, color=color, description=f"Przedmiot przykładowy {MARK}"
                )

            def create_task(title, text, due, status, estimated, completed=None):
                return Task.objects.create(
                    owner=user,
                    subject=subject,
                    title=title,
                    description=f"{text} {MARK}",
                    due_date=due,
                    priority=random.choice(["low", "medium", "medium", "high"]),
                    status=status,
                    estimated_minutes=estimated,
                    completed_at=completed,
                )

            # Historia: zadania wykonane w ostatnich 90 dniach, każde z 1-2 sesjami
            for number in range(20):
                title, text = topics[number % len(topics)]
                day = -random.randint(1, 90)
                hour = random.choice([8, 10, 12, 16, 18, 19, 20])
                minutes = random.randint(25, 100)
                if hour >= 18:  # wieczorem uczymy się trochę dłużej
                    minutes += 30
                task = create_task(
                    f"{title} (część {number // len(topics) + 1})",
                    text,
                    moment(day + random.randint(0, 2), 23),
                    "done",
                    minutes + random.randint(-20, 20),
                    completed=moment(day, hour) + timedelta(minutes=minutes),
                )
                study(subject, task, day, hour, minutes)
                if random.random() < 0.4:  # czasem była też sesja dzień wcześniej
                    study(subject, task, day - 1, 17, random.randint(20, 60))

            # Plany: od zaległych po przyszłe (widoczne w kalendarzu)
            for days in [-6, -2, 0, 2, 5, 8, 12, 17, 24, 33, 45]:
                title, text = random.choice(topics)
                create_task(
                    f"{title}: powtórka",
                    text,
                    moment(days + random.randint(0, 1), random.choice([10, 12, 14, 18])),
                    "in_progress" if days in (0, 2) else "todo",
                    random.randint(30, 150),
                )

        # Kilka krótkich sesji z ostatnich dni, żeby wykresy nie miały dziur
        subjects = list(Subject.objects.filter(owner=user, name__in=SUBJECTS))
        for day in range(1, 15):
            study(random.choice(subjects), None, -day, random.choice([9, 15, 21]), random.randint(20, 75))

        for title, goal_type, period, target in [
            ("Nauka w tym tygodniu", "study_minutes", "weekly", 600),
            ("Zadania w tym miesiącu", "tasks_done", "monthly", 30),
        ]:
            Goal.objects.create(
                owner=user,
                title=f"{title} {MARK}",
                goal_type=goal_type,
                period=period,
                target_value=target,
                start_date=today - timedelta(days=6 if period == "weekly" else 25),
            )

        self.stdout.write(self.style.SUCCESS("Dodano przykładowe dane."))

    def remove(self, user):
        StudySession.objects.filter(owner=user, notes__endswith=MARK).delete()
        Task.objects.filter(owner=user, description__endswith=MARK).delete()
        Goal.objects.filter(owner=user, title__endswith=MARK).delete()
        # Przedmiot usuwamy tylko wtedy, gdy nie ma w nim twoich własnych danych
        for subject in Subject.objects.filter(owner=user, description__endswith=MARK):
            if not subject.tasks.exists() and not subject.study_sessions.exists() and not subject.goals.exists():
                subject.delete()
