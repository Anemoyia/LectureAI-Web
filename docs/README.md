# SmartStudy: opis projektu

## Temat
Temat 2: SmartStudy, aplikacja do organizacji nauki i zarządzania zadaniami.

Aplikacja pomaga studentowi planować naukę, pilnować terminów i śledzić postępy.
Użytkownik dodaje przedmioty, a do nich zadania z terminem, priorytetem i statusem.

## Użytkownicy i ich potrzeby
| Użytkownik | Potrzeby |
|---|---|
| Student | mieć wszystkie przedmioty i zadania w jednym miejscu, widzieć najbliższe terminy i zadania po terminie, filtrować zadania, śledzić czas nauki i cele |
| Administrator | zarządzać kontami przez panel administracyjny Django |

Każdy student widzi tylko własne dane.

## Funkcjonalności podstawowe
- rejestracja i logowanie
- dodawanie, edycja i usuwanie przedmiotów
- dodawanie, edycja i usuwanie zadań przypisanych do przedmiotów
- termin, priorytet (niski, średni, wysoki) i status (do zrobienia, w trakcie, wykonane)
- filtrowanie zadań po przedmiocie, terminie i statusie
- podsumowanie: zadania wykonane, niewykonane i przeterminowane

## Funkcjonalności rozszerzone
- rejestrowanie czasu nauki
- kalendarz z terminami zadań
- cele tygodniowe i miesięczne
- automatyczne raporty postępów
- dashboard z wykresami (Chart.js)

## Element Data Science
- analiza produktywności: wykonane zadania na godzinę nauki
- najlepsze dni tygodnia i pory dnia do nauki
- szacowanie czasu nowego zadania na podstawie podobnych zadań z historii

## Technologie
| Warstwa | Wybór | Dlaczego |
|---|---|---|
| Backend | Django + Django REST Framework | gotowe logowanie, ORM, migracje i panel admina; łatwe API w JSON |
| Baza danych | SQLite | relacyjna baza w jednym pliku, bez instalowania serwera |
| Frontend | HTML, CSS, Bootstrap, JavaScript (fetch) | zgodnie z wymaganiami przedmiotu |
| Analiza danych | pandas, scikit-learn | element Data Science |
| Kontrola wersji | Git + GitHub | wprowadzanie zmian, kontrola projektu |

## Podział obowiązków
Projekt realizuję samodzielnie i odpowiadam za wszystkie części: analizę i
dokumentację, backend i bazę danych, frontend, dashboard i Data Science oraz testy.
