import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const importScript = fileURLToPath(new URL("../scripts/import-bookings-postgres.mjs", import.meta.url));
const sqliteSource = readFileSync(new URL("../lib/db.ts", import.meta.url), "utf8");
const sqliteSchema = /const SCHEMA = `([\s\S]*?)`;/m.exec(sqliteSource)?.[1];
const url = process.env.YUWA_TEST_POSTGRES_URL;

test("booking import validates, rolls back on bad rows, verifies all batches and refuses a repeat", { skip: !url }, async () => {
  assert.ok(sqliteSchema);
  const dir = mkdtempSync(join(tmpdir(), "yuwa-booking-import-"));
  const file = join(dir, "yuwa.db");
  const source = new DatabaseSync(file);
  const target = new Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
  const run = (...args) => spawnSync(process.execPath, [importScript, file, ...args], {
    encoding: "utf8",
    env: { ...process.env, YUWA_BOOKING_IMPORT_DATABASE_URL: url },
  });
  const readTargetSchema = async () => (await target.query("SELECT to_regnamespace('yuwa_booking') AS name")).rows[0].name;

  try {
    await target.connect();
    assert.equal(await readTargetSchema(), null, "The integration test requires a fresh disposable database");
    source.exec(sqliteSchema);
    const booking = source.prepare("INSERT INTO bookings(ref, date, status, data) VALUES (?, ?, ?, ?)");
    for (let index = 0; index < 501; index++) {
      const value = { ref: "TEST-" + index, date: "2026-12-31", time: "09:15", status: "confirmed", name: "Zoë 💇" };
      booking.run(value.ref, value.date, value.status, JSON.stringify(value));
    }
    source.prepare("INSERT INTO staff(id, email, password, data) VALUES (?, ?, ?, ?)")
      .run("test-staff", "staff@example.invalid", "placeholder", JSON.stringify({ name: "Test staff" }));
    source.prepare("INSERT INTO sessions(token, staff_id, expires) VALUES (?, ?, ?)")
      .run("test-token", "test-staff", 9007199254740993n);
    source.prepare("INSERT INTO enquiries(id, at, name, email, message, handled) VALUES (?, ?, ?, ?, ?, ?)")
      .run("test-enquiry", "2026-12-01T08:00:00Z", "Test", "test@example.invalid", "Test enquiry", 2);

    const invalid = run("--apply");
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /invalid enquiry status/);
    assert.equal(await readTargetSchema(), null, "A late failure must roll back previously copied tables");
    source.exec("UPDATE enquiries SET handled = 1");

    const preview = run();
    assert.equal(preview.status, 0, preview.stderr);
    assert.equal(JSON.parse(preview.stdout).mode, "source-only");
    assert.equal(await readTargetSchema(), null);

    const applied = run("--apply");
    assert.equal(applied.status, 0, applied.stderr);
    const report = JSON.parse(applied.stdout);
    assert.equal(report.mode, "imported-and-verified");
    assert.equal(report.tables.bookings, 501);
    assert.equal(report.tables.sessions, 1);
    assert.equal((await target.query("SELECT expires FROM yuwa_booking.sessions")).rows[0].expires, "9007199254740993");
    const imported = (await target.query("SELECT data FROM yuwa_booking.bookings WHERE ref = 'TEST-500'")).rows[0];
    assert.equal(JSON.parse(imported.data).name, "Zoë 💇");

    const repeated = run("--apply");
    assert.equal(repeated.status, 1);
    assert.match(repeated.stderr, /already has a yuwa_booking schema/);
    assert.equal((await target.query("SELECT count(*) FROM yuwa_booking.bookings")).rows[0].count, "501");
  } finally {
    source.close();
    unlinkSync(file);
    rmdirSync(dir);
    await target.end();
  }
});
