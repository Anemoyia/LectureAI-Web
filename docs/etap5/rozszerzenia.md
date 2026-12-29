# Etap 5: rozszerzenia i Data Science

## Rozszerzone funkcjonalności

| Funkcja | Strona | API |
|---|---|---|
| Rejestrowanie czasu nauki (stoper i wpis ręczny) | `/sessions/` | `/api/study-sessions/` |
| Cele tygodniowe i miesięczne z postępem | `/goals/` | `/api/goals/`, `/api/goals/{id}/progress/` |
| Kalendarz zadań | `/calendar/` | `/api/calendar/?start=...&end=...` |
| Raport postępów (7 lub 30 dni, porównanie z poprzednim okresem) | `/dashboard/` | `/api/reports/progress/?period=week` |
| Dashboard z wykresami (Chart.js) | `/dashboard/` | `/api/dashboard/` |
| Analizy Data Science | `/analytics/` | `/api/analytics/...` |

## Element Data Science

Kod: `study/analytics.py` (pandas i scikit-learn). Dane: sesje nauki i wykonane
zadania zalogowanego użytkownika.

### 1. Produktywność – `GET /api/analytics/productivity/`

Liczba wykonanych zadań na godzinę nauki, w ostatnich 8 tygodniach i według
przedmiotów.

**Interpretacja:** wyższy wynik to więcej ukończonych zadań w tym samym czasie.
Trudniejsze przedmioty lub większe zadania dają niższy wynik, więc nie musi on
oznaczać gorszej nauki. Bieżący tydzień jest niepełny.

### 2. Najlepsze dni i pory – `GET /api/analytics/best-times/`

Sesje są grupowane według dnia tygodnia i pory dnia (według godziny rozpoczęcia).
Liczone są łączne minuty, średnia długość sesji i liczba wykonanych zadań.

**Interpretacja:** „najlepszy” oznacza największą łączną liczbę minut nauki.
To opis nawyków, a nie pomiar skuteczności. Wynik pokazywany jest od 5 sesji.

### 3. Szacowanie czasu zadania – `POST /api/analytics/estimate/`

- **Wartość przewidywana:** rzeczywisty czas zadania, czyli suma jego sesji nauki.
- **Cechy:** przedmiot (kodowanie one-hot), priorytet, długość opisu.
- **Model:** regresja grzbietowa (Ridge).
- **Punkt odniesienia:** mediana czasu zadań z tego przedmiotu.
- **Ocena:** 5-krotna walidacja krzyżowa, średni błąd bezwzględny (MAE).
- Od 10 wykonanych zadań model jest porównywany z medianą i używany tylko wtedy,
  gdy ma mniejszy błąd.

Przykładowe żądanie:

```json
{"subject": 3, "priority": "medium", "description": "Regresja liniowa"}
```

**Wynik na danych przykładowych** (100 wykonanych zadań): błąd modelu ok. 25 min,
mediany ok. 26 min. Własne szacunki użytkownika myliły się średnio o ok. 21 min.

## Ograniczenia

- Wyniki powyżej pochodzą z danych wygenerowanych losowo (`demo_data`), więc nie
  mówią nic o prawdziwych nawykach. Różnica między modelem a medianą jest minimalna.
- Trzy proste cechy słabo opisują trudność zadania. Możliwe ulepszenie: dodać
  szacunek użytkownika jako cechę i zebrać prawdziwe dane.

## Dane przykładowe

```powershell
python manage.py demo_data LOGIN          # dodaje
python manage.py demo_data LOGIN --usun   # usuwa tylko przykładowe
```
