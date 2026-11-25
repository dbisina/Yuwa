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
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e; // a damaged file must never be silently overwritten: it holds paid bookings
  }
}
async function write(all: Booking[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(all, null, 2));
  await fs.rename(tmp, FILE);
}

export const listBookings = () => read();
export const newRef = () => "YW-" + randomBytes(3).toString("hex").toUpperCase();
export const newToken = () => randomBytes(24).toString("base64url");

/** Read, change and save as one step. `change` sees fresh data and may edit or add bookings. */
export function mutate<T>(change: (all: Booking[]) => T) {
  return locked(async () => {
    const all = await read();
    const before = JSON.stringify(all);
    const result = change(all);
    if (JSON.stringify(all) !== before) await write(all);
    return result;
  });
}
