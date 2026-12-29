# Etap 2: działające endpointy API

Backend: Django 6 + Django REST Framework, baza SQLite (Django ORM).
Wszystkie endpointy przyjmują i zwracają JSON. Poza rejestracją, logowaniem
i `/api/health/` wymagają zalogowania (sesja). Użytkownik widzi tylko swoje dane.

Interaktywna dokumentacja: `/api/docs/` (Swagger UI), schemat OpenAPI: `/api/schema/`.

## Lista endpointów

| Metoda | Adres | Przeznaczenie | Przetestowany |
|---|---|---|---|
| GET | /api/health/ | sprawdzenie działania API | ✅ Swagger |
| POST | /api/auth/register/ | rejestracja | ✅ Swagger, test automatyczny |
| POST | /api/auth/login/ | logowanie | ✅ Swagger, test automatyczny |
| POST | /api/auth/logout/ | wylogowanie | ✅ Swagger, test automatyczny |
| GET | /api/auth/me/ | dane zalogowanego użytkownika | ✅ Swagger, test automatyczny |
| GET | /api/subjects/ | lista przedmiotów | ✅ Swagger |
| POST | /api/subjects/ | dodanie przedmiotu | ✅ Swagger |
| GET / PUT / PATCH / DELETE | /api/subjects/{id}/ | szczegóły, edycja, usunięcie | ✅ Swagger |
| GET | /api/tasks/ | lista zadań z filtrami | ✅ Swagger, test automatyczny |
| POST | /api/tasks/ | dodanie zadania | ✅ Swagger, test automatyczny |
| GET / PUT / PATCH / DELETE | /api/tasks/{id}/ | szczegóły, edycja, usunięcie | ✅ Swagger, test automatyczny |
| GET | /api/tasks/summary/ | podsumowanie zadań | ✅ Swagger, test automatyczny |
| GET / POST | /api/study-sessions/ | lista i zapis sesji nauki | ✅ Swagger, test automatyczny |
| GET / PUT / PATCH / DELETE | /api/study-sessions/{id}/ | szczegóły, edycja, usunięcie | ✅ Swagger |
| GET / POST | /api/goals/ | lista i dodawanie celów | ✅ Swagger |
| GET / PUT / PATCH / DELETE | /api/goals/{id}/ | szczegóły, edycja, usunięcie | ✅ Swagger |

Filtry `GET /api/tasks/`: `subject`, `status`, `priority`, `due_before`, `search`, `overdue`.
Filtr `GET /api/study-sessions/`: `task` (sesje jednego zadania).

Testy automatyczne: `python manage.py test`.

## Przykładowe żądania i odpowiedzi

### Rejestracja
`POST /api/auth/register/`
```json
{"username": "student1", "email": "student1@example.com", "password": "MojeHaslo2026!"}
```
Odpowiedź `201 Created`:
```json
{"id": 2, "username": "student1", "email": "student1@example.com"}
```

### Dodanie przedmiotu
`POST /api/subjects/`
```json
{"name": "Aplikacje webowe", "description": "Projekt SmartStudy"}
```
Odpowiedź `201 Created`:
```json
{"id": 1, "name": "Aplikacje webowe", "description": "Projekt SmartStudy", "color": "#0d6efd", "created_at": "2026-12-19T18:10:00+01:00"}
```

### Dodanie zadania
`POST /api/tasks/`
```json
{"subject": 1, "title": "Wysłać Etap 2", "due_date": "2026-12-22T23:59:00+01:00", "priority": "high"}
```
Odpowiedź `201 Created`:
```json
{
  "id": 1, "subject": 1, "title": "Wysłać Etap 2", "description": "",
  "due_date": "2026-12-22T23:59:00+01:00", "priority": "high", "status": "todo",
  "estimated_minutes": null, "completed_at": null, "is_overdue": false,
  "created_at": "2026-12-19T18:12:00+01:00"
}
```

### Zmiana statusu
`PATCH /api/tasks/1/`
```json
{"status": "done"}
```
Odpowiedź `200 OK` (fragment): `"status": "done", "completed_at": "2026-12-19T18:15:00+01:00"`

### Filtrowanie i podsumowanie
`GET /api/tasks/?status=todo&subject=1` zwraca listę pasujących zadań.

`GET /api/tasks/summary/`:
```json
{"total": 2, "done": 1, "not_done": 1, "overdue": 0}
```

### Sesja nauki
`POST /api/study-sessions/`
```json
{"subject": 1, "started_at": "2026-12-19T16:00:00+01:00", "ended_at": "2026-12-19T17:30:00+01:00"}
```
Odpowiedź `201 Created` (fragment): `"duration_minutes": 90`

## Walidacja i kody błędów

| Sytuacja | Kod | Przykładowa odpowiedź |
|---|---|---|
| tytuł krótszy niż 3 znaki | 400 | `{"title": ["Tytuł musi mieć co najmniej 3 znaki."]}` |
| niedozwolony priorytet | 400 | `{"priority": ["\"bardzo\" nie jest poprawnym wyborem."]}` |
| koniec sesji przed początkiem | 400 | `{"ended_at": ["Koniec musi być później niż początek."]}` |
| sesja krótsza niż minuta | 400 | `{"ended_at": ["Sesja musi trwać co najmniej minutę."]}` |
| sesja z zadaniem z innego przedmiotu | 400 | `{"task": ["To zadanie należy do innego przedmiotu."]}` |
| powtórzona nazwa przedmiotu | 400 | `{"name": ["Masz już przedmiot o tej nazwie."]}` |
| kolor inny niż #RRGGBB | 400 | `{"color": ["Podaj kolor w formacie #RRGGBB."]}` |
| błędny filtr `?subject=abc` | 400 | `{"subject": "Podaj liczbę całkowitą."}` |
| za słabe hasło | 400 | lista powodów z walidatorów Django |
| zły login lub hasło | 401 | `{"detail": "Nieprawidłowy login lub hasło."}` |
| brak logowania | 403 | `{"detail": "Nie podano danych uwierzytelniających."}` |
| cudzy lub nieistniejący rekord | 404 | `{"detail": "Żaden Task nie pasuje do zapytania"}` |
| zła metoda, np. GET na /register/ | 405 | `{"detail": "Niedozwolona metoda \"GET\"."}` |
