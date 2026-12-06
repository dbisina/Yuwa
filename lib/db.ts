import { AsyncLocalStorage } from "node:async_hooks";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import path from "node:path";
import { Pool, types, type PoolClient } from "pg";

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
`;

// Kept on globalThis so reloading code in development doesn't open the file again and again.
const cache = globalThis as unknown as {
  yuwaDb?: { dir: string; db: DatabaseSync };
  yuwaPg?: { url: string; pool: Pool };
};

function sqlite() {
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

function postgres() {
  const url = process.env.YUWA_BOOKING_DATABASE_URL;
  if (!url) return null;
  if (cache.yuwaPg?.url === url) return cache.yuwaPg.pool;
  const pool = new Pool({
    connectionString: url,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
    statement_timeout: 10000,
    options: "-c search_path=yuwa_booking,pg_catalog",
    types: {
      getTypeParser(oid, format) {
        if (oid !== types.builtins.INT8 || format === "binary") return types.getTypeParser(oid, format);
        return (value: string) => {
          const number = Number(value);
          if (!Number.isSafeInteger(number)) throw new Error("PostgreSQL integer is outside the safe range");
          return number;
        };
      },
    },
  });
  pool.on("error", () => { console.error("An idle booking database connection failed."); });
  cache.yuwaPg = { url, pool };
  return pool;
}

type Transaction = { active: boolean } & ({ sqlite: DatabaseSync } | { pg: PoolClient });
const context = new AsyncLocalStorage<Transaction>();
let sqliteQueue = Promise.resolve();

function withSQLite<T>(work: () => T | Promise<T>) {
  const result = sqliteQueue.then(work);
  sqliteQueue = result.then(() => {}, () => {});
  return result;
}

function activeTransaction() {
  const transaction = context.getStore();
  if (transaction && !transaction.active) throw new Error("Booking database transaction already ended");
  return transaction;
}

async function query(sql: string, params: SQLInputValue[], operation: "all" | "run") {
  const transaction = activeTransaction();
  const pg = transaction && "pg" in transaction ? transaction.pg : postgres();
  if (pg) {
    let index = 0;
    const statement = sql.replace(/\?/g, () => "$" + ++index);
    if (index !== params.length) throw new Error("Unexpected PostgreSQL parameter count");
    return (await pg.query(statement, params)).rows;
  }
  const execute = (database: DatabaseSync) => {
    const statement = database.prepare(sql);
    if (operation === "all") return statement.all(...params);
    statement.run(...params);
    return [];
  };
  return transaction && "sqlite" in transaction ? execute(transaction.sqlite) : withSQLite(() => execute(sqlite()));
}

export function db() {
  return {
    prepare(sql: string) {
      return {
        all: (...params: SQLInputValue[]) => query(sql, params, "all"),
        async get(...params: SQLInputValue[]) { return (await query(sql, params, "all"))[0]; },
        async run(...params: SQLInputValue[]) { await query(sql, params, "run"); },
      };
    },
  };
}

/** Keep booking, staff and schedule mutations serial across processes. */
export async function tx<T>(work: () => T | Promise<T>): Promise<T> {
  if (activeTransaction()) return work();
  const pool = postgres();
  if (pool) {
    const client = await pool.connect();
    const transaction = { active: true, pg: client };
    let discard = false;
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(1914057877, 1)");
      const result = await context.run(transaction, work);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { discard = true; }
      throw error;
    } finally {
      transaction.active = false;
      client.release(discard);
    }
  }
  return withSQLite(async () => {
    const database = sqlite();
    const transaction = { active: true, sqlite: database };
    database.exec("BEGIN IMMEDIATE");
    try {
      const result = await context.run(transaction, work);
      database.exec("COMMIT");
      return result;
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    } finally {
      transaction.active = false;
    }
  });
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
