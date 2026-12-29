# Etap 4: frontend i integracja

Interfejs w HTML i Bootstrap 5. Strony serwuje Django, a dane pobiera i zapisuje
JavaScript przez Fetch API, korzystając z endpointów z Etapów 2 i 3.

## Strony

| Adres | Co można zrobić | Wykorzystane endpointy |
|---|---|---|
| `/` | strona startowa z opisem „Jak zacząć” | – |
| `/login/` | logowanie i rejestracja (po rejestracji logowanie jest automatyczne) | `/api/auth/login/`, `/api/auth/register/` |
| `/subjects/` | lista, dodawanie, edycja i usuwanie przedmiotów | `/api/subjects/` |
| `/tasks/` | tabela zadań, formularz, edycja, usuwanie, oznaczanie jako wykonane, filtry, podsumowanie | `/api/tasks/`, `/api/tasks/summary/` |
| `/tasks/<id>/` | szczegóły zadania i jego sesje nauki, oznaczenie jako wykonane, edycja, usunięcie | `/api/tasks/{id}/`, `/api/subjects/{id}/`, `/api/study-sessions/?task={id}` |

Strony z Etapu 5 (czas nauki, cele, kalendarz, dashboard, analizy) opisuje
[osobny dokument](../etap5/rozszerzenia.md).

Na każdej stronie pasek nawigacji pokazuje zalogowanego użytkownika i przycisk wylogowania.
Strony poza startową i logowaniem wymagają konta. Niezalogowany użytkownik trafia na
`/login/`, a po zalogowaniu wraca tam, gdzie chciał wejść.

## Struktura

- `templates/base.html` – wspólny układ i nawigacja
- `templates/*.html` – poszczególne strony
- `static/js/api.js` – zapytania do API, token CSRF, obsługa błędów
- `static/js/ui.js` – wspólne elementy: komunikaty, przyciski, tryb edycji formularza, daty
- `static/js/*.js` – logika poszczególnych stron

## Komunikaty i błędy

- potwierdzenie zapisu i komunikaty o błędach walidacji nad formularzem
- osobne komunikaty dla braku połączenia i dla błędu serwera
- potwierdzenia znikają same, a błędy zostają do następnej akcji
- formularz w trybie edycji ma inny nagłówek, ramkę i przycisk „Anuluj edycję”
- przycisk jest zablokowany na czas zapisywania, więc podwójne kliknięcie nie tworzy dwóch wpisów
- przekierowanie na logowanie, gdy użytkownik nie jest zalogowany
- potwierdzenie przed usunięciem
- zadania po terminie wyróżnione na czerwono

## Bezpieczeństwo

- dane użytkownika wstawiane przez `textContent`, co chroni przed wstrzyknięciem kodu (XSS)
- token CSRF w nagłówku zapytań
- każdy użytkownik widzi tylko swoje dane (filtrowanie po stronie backendu)

## Uruchomienie

Według instrukcji w README, potem http://127.0.0.1:8000/
