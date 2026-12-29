# Etap 3: podstawowe funkcjonalności

Backend realizuje podstawowe funkcjonalności tematu SmartStudy.
Lista endpointów: [Etap 2](../etap2/endpointy.md).

## Operacje CRUD

Pełne tworzenie, odczyt, edycja i usuwanie dla przedmiotów, zadań, sesji nauki
i celów (`ModelViewSet` z Django REST Framework).

## Wyszukiwanie i filtrowanie zadań

`GET /api/tasks/` przyjmuje parametry:

| Parametr | Znaczenie |
|---|---|
| `subject` | zadania z wybranego przedmiotu |
| `status` | `todo`, `in_progress`, `done` |
| `priority` | `low`, `medium`, `high` |
| `due_before` | termin najpóźniej w podanym dniu |
| `search` | fragment tytułu |
| `overdue=true` | tylko przeterminowane |

Wyniki są sortowane według terminu, a zadania bez terminu są na końcu.
Niedozwolona wartość filtra zwraca błąd 400.

## Logika biznesowa

- zmiana statusu na `done` zapisuje datę wykonania, a powrót do innego statusu ją usuwa
- zadanie jest przeterminowane, gdy termin minął i nie jest wykonane
- `/api/tasks/summary/` liczy zadania wszystkie, wykonane, niewykonane i przeterminowane
- czas trwania sesji nauki jest wyliczany z początku i końca
- sesja z zadaniem zawsze ma ten sam przedmiot co zadanie
- rejestracja i logowanie, a każdy użytkownik widzi tylko swoje dane

## Walidacja

- tytuł zadania ma co najmniej 3 znaki
- nazwy przedmiotów nie powtarzają się, a kolor ma format #RRGGBB
- nie można użyć cudzego przedmiotu ani zadania
- sesja nauki trwa co najmniej minutę
- zadanie sesji musi należeć do jej przedmiotu
- wartość celu jest większa od zera
- hasło sprawdzane przez walidatory Django

## Obsługa błędów

| Kod | Kiedy |
|---|---|
| 400 | błędne dane lub błędny filtr |
| 401 | zły login lub hasło |
| 403 | brak logowania |
| 404 | rekord nie istnieje lub należy do innego użytkownika |
| 405 | niedozwolona metoda |

## Testy

`python manage.py test` sprawdza między innymi dodawanie zadań, walidację, ochronę
cudzych danych, filtry, podsumowanie, sesje nauki, rejestrację i logowanie.
Pełna lista: [Etap 6](../etap6/podsumowanie.md#testy).
