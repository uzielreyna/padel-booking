# Modelo de datos

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : "reserva"
    COURTS ||--o{ BOOKINGS : "tiene"
    COURTS ||--o{ BLOCKS : "puede tener"
    USERS ||--o{ BLOCKS : "crea"

    USERS {
        uuid id PK
        text name
        text email UK
        text password_hash
        enum role
        timestamptz created_at
    }
    COURTS {
        uuid id PK
        text name UK
        int price_cents
        bool is_active
        timestamptz created_at
    }
    SETTINGS {
        smallint id PK
        time opening_time
        time closing_time
        int slot_minutes
        text timezone
    }
    BOOKINGS {
        uuid id PK
        uuid user_id FK
        uuid court_id FK
        timestamptz start_at
        int price_cents
        enum status
        timestamptz cancelled_at
        uuid cancelled_by FK
        timestamptz created_at
    }
    BLOCKS {
        uuid id PK
        uuid court_id FK
        timestamptz start_at
        timestamptz end_at
        text reason
        uuid created_by FK
        timestamptz created_at
    }
```