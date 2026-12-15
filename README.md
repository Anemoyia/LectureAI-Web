# SmartStudy

Aplikacja webowa do organizacji nauki i zarządzania zadaniami (temat 2).
Backend: Django + Django REST Framework, baza danych SQLite.

## Dokumentacja Etapu 1
- [Opis projektu](docs/opis_projektu.md)
- [Schemat bazy danych](docs/schemat_bazy.md)
- [Lista endpointów API](docs/endpointy.md)

## Uruchomienie (Windows)
```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```
Aplikacja działa pod adresem http://127.0.0.1:8000

## Struktura
- `config/` – ustawienia projektu i adresy URL
- `study/` – modele przedmiotów i zadań
- `docs/` – dokumentacja