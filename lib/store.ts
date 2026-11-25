import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { Booking } from "./booking-core";

// File-backed store: fine for one Node server (VPS, local). On serverless hosts (Vercel etc.) swap this module for a
// database (Postgres/SQLite/D1); only these four functions are used elsewhere.
const FILE = path.join(process.cwd(), "data", "bookings.json");
let chain: Promise<unknown> = Promise.resolve();
const locked = <T,>(fn: () => Promise<T>): Promise<T> => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };

async function read(): Promise<Booking[]> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch { return []; }
}
async function write(all: Booking[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(all, null, 2));
  await fs.rename(tmp, FILE);
}

export const listBookings = () => read();
export const newRef = () => "YW-" + randomBytes(3).toString("hex").toUpperCase();

/** Atomically re-check the slot and insert. `check` runs against fresh data inside the lock. */
export function insertBooking(make: (existing: Booking[]) => Booking | { error: string }) {
  return locked(async () => {
    const all = await read();
    const res = make(all);
    if ("error" in res) return res;
    all.push(res); await write(all);
    return res;
  });
}
export function cancelBooking(ref: string) {
  return locked(async () => {
    const all = await read(); const b = all.find((x) => x.ref === ref);
    if (!b) return false; b.status = "cancelled"; await write(all); return true;
  });
}
