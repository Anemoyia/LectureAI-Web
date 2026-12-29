# SmartStudy

Aplikacja webowa do organizacji nauki i zarządzania zadaniami (temat 2).
Pomaga studentowi planować naukę, pilnować terminów i śledzić postępy.

**Technologie:** Django, Django REST Framework, SQLite, drf-spectacular (Swagger UI), HTML, CSS, Bootstrap, Bootstrap Icons, JavaScript, Chart.js, pandas, scikit-learn.

## Funkcje

- rejestracja, logowanie i wylogowanie
- przedmioty i przypisane do nich zadania (dodawanie, edycja, usuwanie)
- termin, priorytet, status i szacowany czas zadania
- filtrowanie zadań oraz podsumowanie: wykonane, niewykonane, przeterminowane
- mierzenie czasu nauki stoperem (z pauzą) lub wpisem ręcznym
- cele tygodniowe i miesięczne z automatycznie liczonym postępem
- kalendarz terminów, dashboard z wykresami i raport postępów
- analizy danych: szacowanie czasu zadania, najlepsze pory nauki, produktywność
- każdy użytkownik widzi tylko swoje dane

## Etapy projektu

| Etap | Zakres | Stan | Dokumentacja |
|---|---|---|---|
| 1 | Analiza wymagań i projekt aplikacji | gotowy | [opis](docs/etap1/opis_projektu.md), [schemat bazy](docs/etap1/schemat_bazy.md), [plan endpointów](docs/etap1/endpointy.md) |
| 2 | Backend i baza danych | gotowy | [działające endpointy API](docs/etap2/endpointy.md) |
| 3 | Podstawowe funkcjonalności | gotowy | [funkcjonalności](docs/etap3/funkcjonalnosci.md) |
| 4 | Frontend i integracja | gotowy | [opis frontendu](docs/etap4/frontend.md) |
| 5 | Rozszerzenia, dashboard, Data Science | gotowy | [rozszerzenia i Data Science](docs/etap5/rozszerzenia.md) |
| 6 | Poprawki i prezentacja | gotowy | [końcowe szlify](docs/etap6/podsumowanie.md) |

## Uruchomienie (Windows, PowerShell)

Potrzebne: Python 3.12 lub nowszy i Git. Internet jest potrzebny także podczas
działania, bo Bootstrap, jego ikony i Chart.js ładują się z sieci (CDN).

```powershell
git clone https://github.com/Anemoyia/LectureAI-Web.git SmartStudy
cd SmartStudy
py -m venv .venv
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Otwórz http://127.0.0.1:8000/login/ i załóż konto. Tyle wystarczy, żeby korzystać z aplikacji.

Konto administratora jest potrzebne tylko do panelu `/admin/`:

```powershell
python manage.py createsuperuser
```

Po pobraniu nowszej wersji (`git pull`) uruchom ponownie `pip install -r requirements.txt`
i `python manage.py migrate`.

### Dane przykładowe (opcjonalnie)

W drugim oknie PowerShell, z aktywnym `.venv`:

```powershell
python manage.py demo_data LOGIN          # dodaje przedmioty, zadania, sesje i cele
python manage.py demo_data LOGIN --usun   # usuwa tylko dane przykładowe
```

`LOGIN` to nazwa dowolnego istniejącego konta, także założonego na stronie `/login/`.

### Przydatne adresy

| Adres | Co tam jest |
|---|---|
| http://127.0.0.1:8000/ | strona startowa |
| http://127.0.0.1:8000/api/docs/ | dokumentacja API (Swagger UI) |
| http://127.0.0.1:8000/admin/ | panel administratora |

W Swaggerze większość endpointów wymaga zalogowania: najpierw zaloguj się na
stronie aplikacji w tej samej przeglądarce.

Testy: `python manage.py test`

Projekt działa w trybie deweloperskim (`DEBUG = True`, klucz w `settings.py`).
Przed wystawieniem go w internecie trzeba to zmienić.

## Struktura

- `config/` – ustawienia projektu i adresy URL
- `accounts/` – rejestracja i logowanie
- `study/` – przedmioty, zadania, sesje nauki, cele, ich API i analizy danych
- `templates/` – strony HTML
- `static/css/style.css` – wygląd wszystkich stron, a na początku pliku kolory aplikacji
- `static/js/` – skrypty stron, a wspólne funkcje w `api.js` (zapytania do API), `ui.js` (interfejs) i `charts.js` (wykresy)
- `static/img/`, `static/fonts/` – logo, ilustracja i czcionka
- `docs/` – dokumentacja etapów
