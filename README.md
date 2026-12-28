# SmartStudy

Aplikacja webowa do organizacji nauki i zarządzania zadaniami (temat 2).
Pomaga studentowi planować naukę, pilnować terminów i śledzić postępy.

**Technologie:** Django, Django REST Framework, SQLite, drf-spectacular (Swagger UI), HTML, Bootstrap.

## Funkcje

- rejestracja, logowanie i wylogowanie
- przedmioty i przypisane do nich zadania (dodawanie, edycja, usuwanie)
- termin, priorytet i status zadania
- filtrowanie zadań oraz podsumowanie: wykonane, niewykonane, przeterminowane
- sesje nauki oraz cele tygodniowe i miesięczne
- każdy użytkownik widzi tylko swoje dane

## Etapy projektu

| Etap | Zakres | Stan | Dokumentacja |
|---|---|---|---|
| 1 | Analiza wymagań i projekt aplikacji | gotowy | [opis](docs/etap1/opis_projektu.md), [schemat bazy](docs/etap1/schemat_bazy.md), [plan endpointów](docs/etap1/endpointy.md) |
| 2 | Backend i baza danych | gotowy | [działające endpointy API](docs/etap2/endpointy.md) |
| 3 | Podstawowe funkcjonalności | gotowy | [funkcjonalności](docs/etap3/funkcjonalnosci.md) |
| 4 | Frontend i integracja | gotowy | [opis frontendu](docs/etap4/frontend.md) |
| 5 | Rozszerzenia, dashboard, Data Science | planowany | |
| 6 | Poprawki i prezentacja | planowany | |

## Uruchomienie (Windows)

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

| Adres | Co tam jest |
|---|---|
| http://127.0.0.1:8000/ | strona startowa |
| http://127.0.0.1:8000/api/docs/ | dokumentacja API (Swagger UI) |
| http://127.0.0.1:8000/admin/ | panel administratora |

Testy: `python manage.py test`

## Struktura

- `config/` – ustawienia projektu i adresy URL
- `accounts/` – rejestracja i logowanie
- `study/` – przedmioty, zadania, sesje nauki, cele i ich API
- `templates/` – strony HTML
- `docs/` – dokumentacja etapów
