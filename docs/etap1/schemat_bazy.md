# Schemat bazy danych

Baza relacyjna SQLite, tabele tworzone przez Django ORM (`study/models.py`).
Tabela użytkowników jest wbudowana w Django.

```mermaid
erDiagram
    USER ||--o{ SUBJECT : "ma"
    USER ||--o{ TASK : "ma"
    USER ||--o{ STUDY_SESSION : "ma"
    USER ||--o{ GOAL : "ma"
    SUBJECT ||--o{ TASK : "zawiera"
    SUBJECT |o--o{ STUDY_SESSION : "dotyczy"
    TASK |o--o{ STUDY_SESSION : "dotyczy"
    SUBJECT |o--o{ GOAL : "dotyczy"

    USER {
        int id PK
        string username
        string email
        string password
    }
    SUBJECT {
        int id PK
        int owner_id FK
        string name
        text description
        string color
        datetime created_at
    }
    TASK {
        int id PK
        int owner_id FK
        int subject_id FK
        string title
        text description
        datetime due_date
        string priority
        string status
        int estimated_minutes
        datetime completed_at
        datetime created_at
    }
    STUDY_SESSION {
        int id PK
        int owner_id FK
        int subject_id FK
        int task_id FK
        datetime started_at
        datetime ended_at
        text notes
    }
    GOAL {
        int id PK
        int owner_id FK
        int subject_id FK
        string title
        string period
        string goal_type
        int target_value
        date start_date
    }
```

## Relacje
| Relacja | Typ | Po usunięciu rodzica |
|---|---|---|
| użytkownik → przedmioty, zadania, sesje, cele | 1 : N | usuwane razem z kontem |
| przedmiot → zadania | 1 : N | zadania usuwane |
| przedmiot / zadanie → sesje nauki | 1 : N, opcjonalna | sesja zostaje (historia do statystyk) |
| przedmiot → cele | 1 : N, opcjonalna | cele usuwane |

## Uwagi
- Nazwa przedmiotu jest unikalna w obrębie jednego użytkownika.
- `completed_at` ustawia się samo, gdy zadanie dostaje status done, i znika po zmianie statusu.
- `priority`: low, medium, high. `status`: todo, in_progress, done.
- Zadanie przeterminowane nie jest kolumną. Liczymy je: termin minął i status ≠ done.
- `period` celu: weekly lub monthly. `goal_type`: study_minutes lub tasks_done.
- Raporty i kalendarz są generowane z istniejących tabel, bez osobnych tabel.
