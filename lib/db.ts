// One SQLite database on the server's disk. Back up the data folder (database + uploads) and you have everything.
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import path from "node:path";

export const dataDir = () => process.env.YUWA_DATA_DIR || path.join(process.cwd(), "data");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS bookings (ref TEXT PRIMARY KEY, date TEXT NOT NULL, status TEXT NOT NULL, client_id TEXT, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS bookings_date ON bookings (date);
CREATE INDEX IF NOT EXISTS bookings_pending ON bookings (status) WHERE status = 'pending';
CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', name TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS payments (id TEXT PRIMARY KEY, ref TEXT NOT NULL, at TEXT NOT NULL, kind TEXT NOT NULL, method TEXT NOT NULL, cents INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', staff_id TEXT);
CREATE INDEX IF NOT EXISTS payments_ref ON payments (ref);
CREATE TABLE IF NOT EXISTS staff (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, staff_id TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS time_off (id TEXT PRIMARY KEY, staff_id TEXT, from_date TEXT NOT NULL, to_date TEXT NOT NULL, start_time TEXT, end_time TEXT, reason TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS content (key TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, file TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, bytes INTEGER NOT NULL, alt TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS enquiries (id TEXT PRIMARY KEY, at TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL, handled INTEGER NOT NULL DEFAULT 0);
`;

// Kept on globalThis so reloading code in development doesn't open the file again and again.
const cache = globalThis as unknown as { yuwaDb?: { dir: string; db: DatabaseSync } };

export function db() {
  const dir = dataDir();
  if (cache.yuwaDb?.dir === dir) return cache.yuwaDb.db;
  mkdirSync(dir, { recursive: true });
  const database = new DatabaseSync(path.join(dir, "yuwa.db"));
  database.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;");
  database.exec(SCHEMA);
  cache.yuwaDb = { dir, db: database };
  importOldBookings(database, dir);
  return database;
}

/** Run a group of changes as one step: all of them are saved, or none. */
export function tx<T>(work: () => T): T {
  const d = db();
  if (d.isTransaction) return work();
  d.exec("BEGIN IMMEDIATE");
  try { const result = work(); d.exec("COMMIT"); return result; }
  catch (e) { d.exec("ROLLBACK"); throw e; }
}

/** Bookings taken before the database existed lived in data/bookings.json. Bring them over once. */
function importOldBookings(d: DatabaseSync, dir: string) {
  const file = path.join(dir, "bookings.json");
  if (!existsSync(file)) return;
  const old = JSON.parse(readFileSync(file, "utf8")) as { ref: string; date: string; status: string }[]; // damaged: fail loudly
  const add = d.prepare("INSERT OR IGNORE INTO bookings (ref, date, status, data) VALUES (?, ?, ?, ?)");
  d.exec("BEGIN IMMEDIATE");
  try { for (const b of old) add.run(b.ref, b.date, b.status, JSON.stringify(b)); d.exec("COMMIT"); }
  catch (e) { d.exec("ROLLBACK"); throw e; }
  renameSync(file, path.join(dir, "bookings.imported.json"));
}
