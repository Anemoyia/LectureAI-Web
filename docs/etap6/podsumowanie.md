# Etap 6: końcowe szlify

Zakres: poprawki błędów, dopracowanie interfejsu, weryfikacja API i uzupełnienie
dokumentacji. Instrukcja uruchomienia jest w [README](../../README.md).

## Poprawione błędy

| Obszar | Przed poprawką | Teraz |
|---|---|---|
| Cele miesięczne | okres kończył się najpóźniej 27. dnia następnego miesiąca | pełny miesiąc, np. 30 marca – 29 kwietnia |
| Stoper | wspólny dla wszystkich kont w przeglądarce | osobny dla każdego konta, z pauzą |
| Sesje nauki | dało się połączyć sesję z zadaniem z innego przedmiotu | API to odrzuca, a przedmiot uzupełnia z zadania |
| Bardzo krótkie sesje | zapis 0 minut zawyżał liczbę sesji | sesja trwa co najmniej minutę |
| Produktywność | przedmiot bez zapisanej nauki znikał z tabeli | jest widoczny, a brak wyniku to kreska zamiast zera |
| Przedmioty | dwa o tej samej nazwie łączyły się na wykresach | nazwa jest unikalna dla użytkownika |
| Data wykonania zadania | zmiana statusu w panelu admina jej nie ustawiała | pilnuje jej model, niezależnie od miejsca edycji |
| Błąd serwera | strona pisała o braku połączenia | osobny komunikat z kodem błędu |
| Kalendarz | błędny adres `?month=abc` psuł stronę | otwiera się bieżący miesiąc, a odświeżenie zachowuje wybrany |

## Interfejs

- nowy wygląd: boczne menu, własne kolory, czcionka, logo i ikony ([opis](../etap4/frontend.md#wygląd))
- strona główna po zalogowaniu: nauka z 7 dni, najbliższe zadania i bieżące cele
- zadania w grupach: po terminie, dzisiaj, najbliższe 7 dni, później, bez terminu, wykonane
- historia nauki podzielona na dni, z sumą czasu dla każdego dnia
- własny szacunek czasu przy zadaniu, porównywany później z rzeczywistym czasem nauki
- strona zadania z listą sesji oraz przyciskami „Zrobione”, „Edytuj” i „Usuń”
- dodawanie i edycja w oknach, więc lista jest od razu widoczna
- filtr priorytetu i czyszczenie filtrów
- etykiety przy wszystkich polach formularzy
- komunikaty, co zrobić, gdy nie ma jeszcze danych
- wygodny widok na telefonie: wysuwane menu i kalendarz jako lista dni
- automatyczne logowanie po rejestracji i powrót na wybraną stronę po zalogowaniu

## API

- Swagger UI (`/api/docs/`) opisuje pola odpowiedzi wszystkich endpointów
- zły login lub hasło zwraca 401, a niedozwolona wartość filtra 400
- `GET /api/study-sessions/?task={id}` zwraca sesje jednego zadania
- schemat OpenAPI (`/api/schema/`) przechodzi walidację drf-spectacular bez ostrzeżeń

## Testy

`python manage.py test` uruchamia 37 testów:

| Obszar | Co sprawdzają |
|---|---|
| Konta i strony | rejestracja, logowanie, wylogowanie, słabe i błędne hasło, dostęp do stron tylko po zalogowaniu |
| Przedmioty | unikalna nazwa, format koloru, edycja |
| Zadania | dodawanie, walidacja, ochrona cudzych danych, filtry, kolejność, data wykonania, podsumowanie |
| Sesje nauki | minimalna długość, zgodność zadania z przedmiotem, filtr zadania |
| Cele | postęp w zadaniach i minutach, ostatni dzień celu, edycja |
| Raporty | kalendarz, dashboard, raport postępów |
| Data Science | brak danych, mediana, model, produktywność, najlepsze pory, dane przykładowe |
| Dokumentacja | pola w Swaggerze zgodne z prawdziwymi odpowiedziami |

Strony sprawdzono też w przeglądarce Chrome, od szerokości telefonu (320 px) do szerokiego ekranu.

## Wymagania i miejsce w projekcie

| Wymaganie | Gdzie |
|---|---|
| API w JSON, CRUD, walidacja, kody HTTP | `study/views.py`, `study/serializers.py`, [Etap 2](../etap2/endpointy.md) |
| Baza relacyjna i ORM | `study/models.py`, [schemat](../etap1/schemat_bazy.md) |
| Frontend z Bootstrapem i Fetch API | `templates/`, `static/`, [Etap 4](../etap4/frontend.md) |
| Wyszukiwanie i filtrowanie | `/tasks/`, [Etap 3](../etap3/funkcjonalnosci.md) |
| Czas nauki, kalendarz, cele, raporty, dashboard | [Etap 5](../etap5/rozszerzenia.md) |
| Dokumentacja API | `/api/docs/` |
| Element Data Science z interpretacją | `study/analytics.py`, `/analytics/`, [Etap 5](../etap5/rozszerzenia.md) |

## Znane ograniczenia

- Projekt działa w trybie deweloperskim z bazą SQLite.
- Bootstrap, jego ikony i Chart.js ładują się z sieci, więc bez internetu strony tracą część wyglądu i wykresy.
- Nie ma odzyskiwania hasła przez e-mail.
- Stoper jest zapisany w przeglądarce, więc nie przechodzi na inne urządzenie.
