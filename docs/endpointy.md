# Lista endpointów API

Wszystkie endpointy przyjmują i zwracają JSON. Poza rejestracją i logowaniem
wymagają zalogowania. Użytkownik ma dostęp tylko do swoich danych.

## Konto
| Metoda | Adres | Opis |
|---|---|---|
| POST | /api/auth/register/ | rejestracja |
| POST | /api/auth/login/ | logowanie |
| POST | /api/auth/logout/ | wylogowanie |
| GET | /api/auth/me/ | dane zalogowanego użytkownika |

## Przedmioty
| Metoda | Adres | Opis |
|---|---|---|
| GET | /api/subjects/ | lista przedmiotów |
| POST | /api/subjects/ | dodanie przedmiotu |
| GET | /api/subjects/{id}/ | szczegóły przedmiotu |
| PUT / PATCH | /api/subjects/{id}/ | edycja przedmiotu |
| DELETE | /api/subjects/{id}/ | usunięcie przedmiotu |

## Zadania
| Metoda | Adres | Opis |
|---|---|---|
| GET | /api/tasks/ | lista zadań z filtrami |
| POST | /api/tasks/ | dodanie zadania |
| GET | /api/tasks/{id}/ | szczegóły zadania |
| PUT / PATCH | /api/tasks/{id}/ | edycja, np. zmiana statusu |
| DELETE | /api/tasks/{id}/ | usunięcie zadania |
| GET | /api/tasks/summary/ | podsumowanie: wykonane, niewykonane, przeterminowane |

Filtry listy zadań: `?subject=3`, `?status=todo`, `?priority=high`,
`?due_before=2026-12-20`, `?overdue=true`, `?search=etap`.

Przykład: `POST /api/tasks/`
```json
{
  "subject": 1,
  "title": "Wysłać Etap 1",
  "due_date": "2026-12-17T23:59:00+01:00",
  "priority": "high",
  "status": "todo"
}
```

## Rozszerzenia
| Metoda | Adres | Opis |
|---|---|---|
| GET / POST | /api/study-sessions/ | lista i zapis sesji nauki |
| GET / PUT / PATCH / DELETE | /api/study-sessions/{id}/ | szczegóły, edycja, usunięcie sesji |
| GET / POST | /api/goals/ | lista i dodawanie celów |
| GET / PUT / PATCH / DELETE | /api/goals/{id}/ | szczegóły, edycja, usunięcie celu |
| GET | /api/goals/{id}/progress/ | postęp realizacji celu |
| GET | /api/calendar/?start=...&end=... | zadania w kalendarzu |
| GET | /api/reports/progress/?period=week | raport postępów |
| GET | /api/dashboard/ | dane do wykresów |

## Data Science
| Metoda | Adres | Opis |
|---|---|---|
| GET | /api/analytics/productivity/ | analiza produktywności |
| GET | /api/analytics/best-times/ | najlepsze dni i pory nauki |
| POST | /api/analytics/estimate/ | szacowany czas nowego zadania |

## Kody odpowiedzi
200 OK, 201 utworzono, 204 usunięto, 400 błędne dane,
401/403 brak logowania lub uprawnień, 404 nie znaleziono.