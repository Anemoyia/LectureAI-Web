# Etap 4: frontend i integracja

Interfejs w HTML i Bootstrap 5. Strony serwuje Django, a dane pobiera i zapisuje
JavaScript przez Fetch API, korzystając z endpointów z Etapów 2 i 3.

## Strony

| Adres | Co można zrobić | Wykorzystane endpointy |
|---|---|---|
| `/` | strona startowa | `/api/auth/me/` |
| `/login/` | logowanie i rejestracja | `/api/auth/login/`, `/api/auth/register/` |
| `/subjects/` | lista, dodawanie, edycja i usuwanie przedmiotów | `/api/subjects/` |
| `/tasks/` | tabela zadań, formularz, edycja, usuwanie, oznaczanie jako wykonane, filtry, podsumowanie | `/api/tasks/`, `/api/tasks/summary/` |
| `/tasks/<id>/` | szczegóły zadania | `/api/tasks/{id}/`, `/api/subjects/{id}/` |

Na każdej stronie pasek nawigacji pokazuje zalogowanego użytkownika i przycisk wylogowania.

## Struktura

- `templates/base.html` – wspólny układ i nawigacja
- `templates/*.html` – poszczególne strony
- `static/js/api.js` – zapytania do API, token CSRF, obsługa błędów
- `static/js/*.js` – logika poszczególnych stron

## Komunikaty i błędy

- potwierdzenie zapisu i komunikaty o błędach walidacji nad formularzem
- komunikat, gdy serwer nie odpowiada
- przekierowanie na logowanie, gdy użytkownik nie jest zalogowany
- potwierdzenie przed usunięciem
- zadania po terminie wyróżnione na czerwono

## Bezpieczeństwo

- dane użytkownika wstawiane przez `textContent`, co chroni przed wstrzyknięciem kodu (XSS)
- token CSRF w nagłówku zapytań
- każdy użytkownik widzi tylko swoje dane (filtrowanie po stronie backendu)

## Uruchomienie

Według instrukcji w README, potem http://127.0.0.1:8000/
