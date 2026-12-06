import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Client } from "pg";

const tables = {
  bookings: ["ref", "date", "status", "client_id", "data"],
  clients: ["id", "email", "phone", "name", "notes", "tags", "created_at"],
  payments: ["id", "ref", "at", "kind", "method", "cents", "note", "staff_id"],
  staff: ["id", "email", "password", "data"],
  sessions: ["token", "staff_id", "expires"],
  time_off: ["id", "staff_id", "from_date", "to_date", "start_time", "end_time", "reason"],
  content: ["key", "data", "updated_at", "updated_by"],
  media: ["id", "file", "width", "height", "bytes", "alt", "created_at"],
  enquiries: ["id", "at", "name", "email", "message", "handled"],
  waitlist: ["id", "service_id", "name", "email", "from_date", "to_date", "created_at", "offered_at", "offered_date", "offered_time", "claim_until"],
};
const schema = new URL("../migrations/postgres/001-booking.sql", import.meta.url);
const batchSize = 500;
const statuses = new Set(["pending", "confirmed", "cancelled", "expired"]);
const nullableFields = new Set(["client_id", "staff_id", "start_time", "end_time", "offered_at", "offered_date", "offered_time", "claim_until"]);
const intFields = new Set(["cents", "width", "height", "bytes", "handled", "service_id"]);

class ImportError extends Error {}

function validDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

const validTime = (time) => typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);

function validateRow(table, row, columns, number) {
  const invalid = (reason) => { throw new ImportError(table + " row " + number + ": " + reason); };
  for (const column of columns) {
    const value = row[column];
    if (value === null && nullableFields.has(column) && !(table === "sessions" && column === "staff_id")) continue;
    if (column === "expires") {
      if (typeof value !== "bigint" || value < 0n) invalid("invalid session expiry");
    } else if (intFields.has(column)) {
      if (typeof value !== "bigint" || value < -2147483648n || value > 2147483647n) invalid("invalid integer field " + column);
      if (column === "handled" && value !== 0n && value !== 1n) invalid("invalid enquiry status");
    } else if (typeof value !== "string" || value.includes("\0")) {
      invalid("invalid text field " + column);
    }
  }

  if (table === "time_off" && (!validDate(row.from_date) || !validDate(row.to_date) ||
    (row.start_time !== null && !validTime(row.start_time)) || (row.end_time !== null && !validTime(row.end_time)))) {
    invalid("invalid time-off date or time");
  }

  if (table === "waitlist" && (!validDate(row.from_date) || !validDate(row.to_date) || row.to_date < row.from_date ||
    (row.offered_date !== null && !validDate(row.offered_date)) ||
    (row.offered_time !== null && !validTime(row.offered_time)))) {
    invalid("invalid waitlist date or time");
  }

  if (!columns.includes("data")) return;
  let data;
  try { data = JSON.parse(row.data); } catch { invalid("invalid JSON payload"); }
  if (table !== "bookings") return;
  if (!data || data.ref !== row.ref || data.date !== row.date || data.status !== row.status ||
    (row.client_id !== null && data.clientId !== row.client_id)) {
    invalid("indexed booking fields disagree with the stored payload");
  }
  if (!validDate(row.date) || !validTime(data.time) || !statuses.has(row.status)) invalid("invalid booking date, time, or status");
}

function canonical(row, columns) {
  return columns.map((column) => {
    const value = row[column];
    return value === null ? null : String(value);
  });
}

function updateDigest(hash, values) {
  hash.update(JSON.stringify(values) + "\n");
}

async function flushRows(target, table, columns, rows) {
  if (!target || rows.length === 0) return;
  const groups = rows.map((_, index) => "(" + columns.map((__, offset) => "$" + (index * columns.length + offset + 1)).join(", ") + ")");
  await target.query("INSERT INTO yuwa_booking." + table + " (" + columns.join(", ") + ") VALUES " + groups.join(", "), rows.flat());
}

async function importTable(source, target, table, columns) {
  const primary = columns[0];
  const statement = source.prepare("SELECT " + columns.join(", ") + " FROM " + table + " ORDER BY " + primary + " COLLATE BINARY");
  statement.setReadBigInts(true);
  const hash = createHash("sha256");
  let count = 0;
  let rows = [];
  for (const row of statement.iterate()) {
    validateRow(table, row, columns, ++count);
    const values = canonical(row, columns);
    updateDigest(hash, values);
    if (target) rows.push(values);
    if (rows.length === batchSize) {
      await flushRows(target, table, columns, rows);
      rows = [];
    }
  }
  await flushRows(target, table, columns, rows);
  return { count, checksum: hash.digest("hex") };
}

async function verifyTable(target, table, columns, expected) {
  const primary = columns[0];
  const key = primary + ' COLLATE "C"';
  const select = "SELECT " + columns.join(", ") + " FROM yuwa_booking." + table;
  const order = " ORDER BY " + key + " LIMIT " + batchSize;
  const hash = createHash("sha256");
  let after = null;
  let count = 0;
  for (;;) {
    const result = after === null
      ? await target.query(select + order)
      : await target.query(select + " WHERE " + key + " > $1" + order, [after]);
    for (const row of result.rows) {
      updateDigest(hash, canonical(row, columns));
      count++;
    }
    if (result.rows.length < batchSize) break;
    after = result.rows.at(-1)[primary];
  }
  if (count !== expected.count || hash.digest("hex") !== expected.checksum) {
    throw new ImportError("PostgreSQL verification failed for " + table);
  }
}

async function main() {
  const [file, flag, ...extraArgs] = process.argv.slice(2);
  if (!file || file.startsWith("--") || extraArgs.length || (flag && flag !== "--apply")) {
    throw new ImportError("Usage: npm run bookings:import-postgres -- <sqlite-file> [--apply]");
  }
  const path = resolve(file);
  if (!existsSync(path) || !statSync(path).isFile()) throw new ImportError("SQLite file does not exist");
  if (existsSync(join(dirname(path), "bookings.json"))) {
    throw new ImportError("Unimported legacy bookings.json is present. Reconcile it before taking the final SQLite snapshot.");
  }

  const apply = flag === "--apply";
  const connectionString = process.env.YUWA_BOOKING_IMPORT_DATABASE_URL;
  if (apply && !connectionString) throw new ImportError("Set YUWA_BOOKING_IMPORT_DATABASE_URL for the PostgreSQL destination");
  const source = new DatabaseSync(path, { readOnly: true });
  const target = apply ? new Client({ connectionString, connectionTimeoutMillis: 10_000 }) : null;
  let targetTransaction = false;
  try {
    source.exec("BEGIN");
    const integrity = source.prepare("PRAGMA quick_check").all();
    if (integrity.length !== 1 || Object.values(integrity[0])[0] !== "ok") throw new ImportError("SQLite quick_check failed");
    if (target) {
      await target.connect();
      await target.query("BEGIN");
      targetTransaction = true;
      await target.query("SELECT pg_advisory_xact_lock(1914057877, 1)");
      const existing = await target.query("SELECT to_regnamespace('yuwa_booking') AS schema");
      if (existing.rows[0].schema !== null) throw new ImportError("Target already has a yuwa_booking schema. Import requires a fresh destination.");
      await target.query(readFileSync(schema, "utf8"));
      await target.query(readFileSync(new URL("../migrations/postgres/002-waitlist.sql", import.meta.url), "utf8"));
    }

    const report = {};
    for (const [table, columns] of Object.entries(tables)) {
      const legacyWaitlist = table === "waitlist" &&
        !source.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'waitlist'").get();
      const stats = legacyWaitlist ? { count: 0, checksum: createHash("sha256").digest("hex") }
        : await importTable(source, target, table, columns);
      if (target) await verifyTable(target, table, columns, stats);
      report[table] = stats.count;
    }
    if (target) {
      await target.query("COMMIT");
      targetTransaction = false;
    }
    console.log(JSON.stringify({ mode: apply ? "imported-and-verified" : "source-only", tables: report }));
  } finally {
    source.close();
    if (target) {
      if (targetTransaction) await target.query("ROLLBACK").catch(() => {});
      await target.end();
    }
  }
}

main().catch((error) => {
  if (error instanceof ImportError) console.error(error.message);
  else console.error("Booking import failed (" + (error.code ?? "unexpected error") + "). Target changes were not retained if the transaction did not commit.");
  process.exitCode = 1;
});
