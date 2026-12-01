CREATE SCHEMA yuwa_booking;
SET LOCAL search_path = yuwa_booking, pg_catalog;

CREATE TABLE bookings (
  ref text PRIMARY KEY,
  date text NOT NULL,
  status text NOT NULL,
  client_id text,
  data text NOT NULL
);
CREATE INDEX bookings_date ON bookings (date);
CREATE INDEX bookings_pending ON bookings (status) WHERE status = 'pending';

CREATE TABLE clients (
  id text PRIMARY KEY,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  name text NOT NULL,
  notes text NOT NULL DEFAULT '',
  tags text NOT NULL DEFAULT '',
  created_at text NOT NULL
);

CREATE TABLE payments (
  id text PRIMARY KEY,
  ref text NOT NULL,
  at text NOT NULL,
  kind text NOT NULL,
  method text NOT NULL,
  cents integer NOT NULL,
  note text NOT NULL DEFAULT '',
  staff_id text
);
CREATE INDEX payments_ref ON payments (ref);

CREATE TABLE staff (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password text NOT NULL,
  data text NOT NULL
);

CREATE TABLE sessions (
  token text PRIMARY KEY,
  staff_id text NOT NULL,
  expires bigint NOT NULL
);

CREATE TABLE time_off (
  id text PRIMARY KEY,
  staff_id text,
  from_date text NOT NULL,
  to_date text NOT NULL,
  start_time text,
  end_time text,
  reason text NOT NULL DEFAULT ''
);

CREATE TABLE content (
  key text PRIMARY KEY,
  data text NOT NULL,
  updated_at text NOT NULL,
  updated_by text NOT NULL
);

CREATE TABLE media (
  id text PRIMARY KEY,
  file text NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  bytes integer NOT NULL,
  alt text NOT NULL DEFAULT '',
  created_at text NOT NULL
);

CREATE TABLE enquiries (
  id text PRIMARY KEY,
  at text NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  handled integer NOT NULL DEFAULT 0
);
