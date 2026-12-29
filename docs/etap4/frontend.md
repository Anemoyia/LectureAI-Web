# Etap 4: frontend i integracja

Interfejs w HTML, Bootstrap 5 i własnym arkuszu stylów. Strony serwuje Django, a dane
pobiera i zapisuje JavaScript przez Fetch API, korzystając z endpointów z Etapów 2 i 3.

## Strony

| Adres | Co można zrobić | Wykorzystane endpointy |
|---|---|---|
| `/` | bez logowania opis aplikacji, a po zalogowaniu nauka z 7 dni, najbliższe zadania i bieżące cele (na nowym koncie „Jak zacząć”) | `/api/dashboard/`, `/api/tasks/`, `/api/subjects/`, `/api/goals/` |
| `/login/` | logowanie i rejestracja (po rejestracji logowanie jest automatyczne) | `/api/auth/login/`, `/api/auth/register/` |
| `/subjects/` | przedmioty jako zeszyty z liczbą niewykonanych zadań i czasem nauki, dodawanie, edycja i usuwanie | `/api/subjects/`, `/api/tasks/`, `/api/study-sessions/` |
| `/tasks/` | lista zadań w grupach według terminu, dodawanie, edycja, usuwanie, oznaczanie jako wykonane i cofanie, filtry, podsumowanie | `/api/tasks/`, `/api/tasks/summary/` |
| `/tasks/<id>/` | szczegóły zadania i jego sesje nauki, oznaczenie jako wykonane, edycja, usunięcie | `/api/tasks/{id}/`, `/api/subjects/{id}/`, `/api/study-sessions/?task={id}` |

Strony z Etapu 5 (czas nauki, cele, kalendarz, dashboard, analizy) opisuje
[osobny dokument](../etap5/rozszerzenia.md).

Menu po lewej stronie prowadzi do wszystkich zakładek, a na dole ma nazwę użytkownika
i przycisk wylogowania. Na tablecie i telefonie otwiera je przycisk w prawym górnym rogu.
Strony poza startową i logowaniem wymagają konta. Niezalogowany użytkownik trafia na
`/login/`, a po zalogowaniu wraca tam, gdzie chciał wejść.

## Wygląd

- motyw tablicy, zeszytu i zakreślacza: zielone menu i panele w kratkę, a żółty tylko dla
  najważniejszego przycisku i wyróżnień
- kolor przedmiotu jest taki sam na okładce, przy zadaniach, w kalendarzu i na wykresie
- wszystkie kolory aplikacji są zmiennymi na początku pliku `static/css/style.css`
- czcionka Figtree (licencja OFL) jest w plikach projektu, a ikony pochodzą z Bootstrap Icons
- układ dopasowuje się do ekranu, np. na telefonie kalendarz zmienia się w listę dni z zadaniami

## Struktura

- `templates/base.html` – wspólny układ i menu
- `templates/*.html` – poszczególne strony
- `static/css/style.css` – kolory, układ i wygląd wszystkich stron
- `static/img/`, `static/fonts/` – logo, ilustracja i czcionka
- `static/js/api.js` – zapytania do API, token CSRF, obsługa błędów
- `static/js/ui.js` – wspólne elementy: komunikaty, przyciski, okna formularzy, zadania na liście, daty
- `static/js/charts.js` – wspólny wygląd wykresów
- `static/js/*.js` – logika poszczególnych stron

## Komunikaty i błędy

- dodawanie i edycja w oknie, które zamyka „Anuluj” albo klawisz Escape
- okno edycji ma w nagłówku nazwę zmienianego wpisu i przycisk „Zapisz zmiany”
- błędy walidacji widać w oknie, nad polami formularza
- potwierdzenia pojawiają się w rogu strony i znikają same, a błędy zostają, dopóki się ich nie kliknie
- osobne komunikaty dla braku połączenia i dla błędu serwera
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
