# Etap 5: rozszerzenia i Data Science

## Rozszerzone funkcjonalności

| Funkcja | Strona | API |
|---|---|---|
| Rejestrowanie czasu nauki (stoper z pauzą i wpis ręczny) | `/sessions/` | `/api/study-sessions/` |
| Cele tygodniowe i miesięczne z postępem | `/goals/` | `/api/goals/`, `/api/goals/{id}/progress/` |
| Kalendarz zadań | `/calendar/` | `/api/calendar/?start=...&end=...` |
| Raport postępów (7 lub 30 dni, porównanie z poprzednim okresem) | `/dashboard/` | `/api/reports/progress/?period=week` |
| Dashboard z wykresami (Chart.js) | `/dashboard/` | `/api/dashboard/` |
| Analizy Data Science | `/analytics/` | `/api/analytics/...` |

Stoper działa w przeglądarce i jest osobny dla każdego konta. Przerwy nie wliczają się do
czasu: sesja zapisuje się od godziny startu, a jej długość to czas nauki bez przerw.

Cel miesięczny trwa do dnia przed tą samą datą w następnym miesiącu (30 marca – 29 kwietnia).
Gdy następny miesiąc jest krótszy, cel trwa do jego końca (31 stycznia – 28 lutego).

## Element Data Science

Kod: `study/analytics.py` (pandas i scikit-learn). Dane: sesje nauki i wykonane
zadania zalogowanego użytkownika.

### 1. Produktywność – `GET /api/analytics/productivity/`

Liczba wykonanych zadań na godzinę nauki: w ostatnich 8 tygodniach (wykres) i według
przedmiotów z całego okresu (tabela). Gdy nie ma zapisanej nauki, wynik to `null`, a na
stronie kreska, bo nie da się go policzyć.

**Interpretacja:** wyższy wynik to więcej ukończonych zadań w tym samym czasie.
Trudniejsze przedmioty lub większe zadania dają niższy wynik, więc nie musi on
oznaczać gorszej nauki. Bieżący tydzień jest niepełny.

### 2. Najlepsze dni i pory – `GET /api/analytics/best-times/`

Sesje są grupowane według dnia tygodnia i pory dnia (według godziny rozpoczęcia).
Liczone są łączne minuty, średnia długość sesji i liczba wykonanych zadań.

**Interpretacja:** „najlepszy” oznacza największą łączną liczbę minut nauki.
To opis nawyków, a nie pomiar skuteczności. Wynik pokazywany jest od 5 sesji.
Sesje krótsze niż minuta są pomijane.

### 3. Szacowanie czasu zadania – `POST /api/analytics/estimate/`

- **Wartość przewidywana:** rzeczywisty czas zadania, czyli suma jego sesji nauki.
- **Cechy:** przedmiot (kodowanie one-hot), priorytet (0–2) i długość opisu. Dwie ostatnie
  są standaryzowane, bo kara w regresji grzbietowej zależy od skali cech.
- **Model:** regresja grzbietowa (Ridge). Długość opisu nowego zadania jest ograniczana do
  zakresu z historii, żeby model nie zgadywał poza danymi, które zna.
- **Punkt odniesienia:** mediana czasu zadań z tego przedmiotu.
- **Ocena:** 5-krotna walidacja krzyżowa, średni błąd bezwzględny (MAE).
- Od 10 wykonanych zadań model jest porównywany z medianą i używany tylko wtedy,
  gdy ma mniejszy błąd. Strona pokazuje metodę, liczbę użytych zadań i oba błędy.

Przykładowe żądanie:

```json
{"subject": 3, "priority": "medium", "description": "Regresja liniowa"}
```

**Wynik na danych przykładowych** (100 wykonanych zadań): średni błąd modelu ok. 10 min,
mediany ok. 17 min, a własnych szacunków użytkownika ok. 11 min.

## Ograniczenia

- Dane przykładowe są sztuczne. Czas zadania ma w nich celowo wbudowaną zależność od
  przedmiotu, priorytetu i długości opisu oraz losowe odchylenie. Wynik pokazuje więc, że
  metoda potrafi taką zależność znaleźć, ale nie mówi nic o prawdziwych nawykach.
- Wcześniejsza wersja danych losowała czas niezależnie od cech zadania. Model miał wtedy
  prawie taki sam błąd jak mediana (25 i 26 min), bo nie było czego się nauczyć.
- Trzy proste cechy słabo opisują trudność prawdziwych zadań. Możliwe ulepszenie: dodać
  szacunek użytkownika jako cechę i zebrać prawdziwe dane.

## Dane przykładowe

```powershell
python manage.py demo_data LOGIN          # dodaje
python manage.py demo_data LOGIN --usun   # usuwa tylko przykładowe
```

Generator: `study/management/commands/demo_data.py`, wzór na czas zadania: funkcja `task_minutes`.
