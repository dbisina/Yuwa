SET LOCAL search_path = yuwa_booking, pg_catalog;

CREATE TABLE IF NOT EXISTS waitlist (
  id TEXT PRIMARY KEY,
  service_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  from_date TEXT NOT NULL,
  to_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  offered_at TEXT,
  offered_date TEXT,
  offered_time TEXT,
  claim_until TEXT,
  UNIQUE (service_id, email, from_date, to_date)
);

CREATE INDEX IF NOT EXISTS waitlist_service_range ON waitlist (service_id, from_date, to_date) WHERE offered_at IS NULL;
CREATE INDEX IF NOT EXISTS waitlist_email_created ON waitlist (email, created_at);
