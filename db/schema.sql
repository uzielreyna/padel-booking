CREATE TYPE user_role AS ENUM ('client', 'admin');
CREATE TYPE booking_status AS ENUM ('confirmed', 'cancelled');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'client',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE courts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE settings (
  id           SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),  
  opening_time TIME NOT NULL DEFAULT '08:00',
  closing_time TIME NOT NULL DEFAULT '23:00',
  slot_minutes INTEGER NOT NULL DEFAULT 60,
  timezone     TEXT NOT NULL DEFAULT 'America/Argentina/Cordoba',
  CHECK (closing_time > opening_time)
);

CREATE TABLE bookings (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id),
  court_id     UUID NOT NULL REFERENCES courts(id),
  start_at     TIMESTAMPTZ NOT NULL,
  price_cents  INTEGER NOT NULL CHECK (price_cents >= 0),
  status       booking_status NOT NULL DEFAULT 'confirmed',
  cancelled_at TIMESTAMPTZ,
  cancelled_by UUID REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);


CREATE UNIQUE INDEX uniq_active_booking_per_slot
  ON bookings (court_id, start_at)
  WHERE status = 'confirmed';

CREATE INDEX idx_bookings_user  ON bookings (user_id, start_at);
CREATE INDEX idx_bookings_start ON bookings (start_at);

CREATE TABLE blocks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id   UUID REFERENCES courts(id),   
  start_at   TIMESTAMPTZ NOT NULL,
  end_at     TIMESTAMPTZ NOT NULL,
  reason     TEXT,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_at > start_at)
);

CREATE INDEX idx_blocks_range ON blocks (start_at, end_at);