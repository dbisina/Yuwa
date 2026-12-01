// Reading and writing bookings, clients, payments, time off and enquiries.
import { randomBytes } from "node:crypto";
import type { Booking, TimeOff } from "./booking-core";
import { db, tx } from "./db";

export const newId = () => randomBytes(8).toString("hex");
export const newRef = () => "YW-" + randomBytes(3).toString("hex").toUpperCase();
export const newToken = () => randomBytes(24).toString("base64url");
export const digits = (p: string) => p.replace(/\D/g, "");

/* ---------- bookings ---------- */
const parseBookings = (rows: { data: string }[]) => rows.map((r) => JSON.parse(r.data) as Booking);
const readBookings = async () => parseBookings(await db().prepare("SELECT data FROM bookings").all() as { data: string }[]);
export const listBookings = async () => await readBookings();
export const bookingsInRange = async (from: string, to: string) =>
  parseBookings(await db().prepare("SELECT data FROM bookings WHERE date BETWEEN ? AND ?").all(from, to) as { data: string }[]);
export const pendingBookings = async () =>
  parseBookings(await db().prepare("SELECT data FROM bookings WHERE status = 'pending'").all() as { data: string }[]);
export const getBooking = async (ref: string) => {
  const row = await db().prepare("SELECT data FROM bookings WHERE ref = ?").get(ref) as { data: string } | undefined;
  return row ? (JSON.parse(row.data) as Booking) : null;
};

/** Read, change and save as one step. Keep external network calls outside `change`. */
export async function mutate<T>(change: (all: Booking[]) => T | Promise<T>) {
  return tx(async () => {
    const all = await readBookings();
    const before = new Map(all.map((b) => [b.ref, JSON.stringify(b)]));
    const result = await change(all);
    const save = db().prepare("INSERT INTO bookings (ref, date, status, client_id, data) VALUES (?, ?, ?, ?, ?) ON CONFLICT(ref) DO UPDATE SET date=excluded.date, status=excluded.status, client_id=excluded.client_id, data=excluded.data");
    for (const b of all) {
      if (!b.clientId && (b.email || b.phone)) b.clientId = await linkClient(b); // also picks up imported bookings
      const json = JSON.stringify(b);
      if (before.get(b.ref) !== json) await save.run(b.ref, b.date, b.status, b.clientId ?? null, json);
    }
    return result;
  });
}

/* ---------- clients ---------- */
export type Client = { id: string; email: string; phone: string; name: string; notes: string; tags: string; createdAt: string };
const CLIENT = 'id, email, phone, name, notes, tags, created_at AS "createdAt"';
export const listClients = async () => await db().prepare(`SELECT ${CLIENT} FROM clients ORDER BY lower(name)`).all() as unknown as Client[];
export const getClient = async (id: string) => await db().prepare(`SELECT ${CLIENT} FROM clients WHERE id = ?`).get(id) as unknown as Client | undefined;

export async function addClient(c: Pick<Client, "name" | "email" | "phone"> & Partial<Client>) {
  const id = newId();
  await db().prepare("INSERT INTO clients (id, email, phone, name, notes, tags, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(id, c.email.toLowerCase(), c.phone, c.name, c.notes ?? "", c.tags ?? "", new Date().toISOString());
  return id;
}
export async function saveClient(c: Client) {
  await db().prepare("UPDATE clients SET email = ?, phone = ?, name = ?, notes = ?, tags = ? WHERE id = ?").run(c.email.toLowerCase(), c.phone, c.name, c.notes, c.tags, c.id);
}

/**
 * Match a booking to a client by email, or by mobile when there is no email. A public booking never rewrites
 * an existing client's details; it only fills in blanks.
 */
async function linkClient(b: Booking) {
  const all = await listClients();
  const email = b.email.toLowerCase(), phone = digits(b.phone);
  const found = (email && all.find((c) => c.email === email)) || (phone && all.find((c) => digits(c.phone) === phone && (!email || !c.email)));
  if (!found) return addClient(b);
  await saveClient({ ...found, email: found.email || email, phone: found.phone || b.phone });
  return found.id;
}

/** Privacy request: remove the person's details. Appointment and payment records stay, without a name. */
export async function eraseClient(id: string) {
  return tx(async () => {
    const rows = await db().prepare("SELECT data FROM bookings WHERE client_id = ?").all(id) as { data: string }[];
    for (const row of rows) {
      const b: Booking = { ...JSON.parse(row.data), name: "Removed client", email: "", phone: "", notes: "", extensionColour: "", staffNotes: "", token: "" };
      delete b.clientId;
      await db().prepare("UPDATE bookings SET client_id = NULL, data = ? WHERE ref = ?").run(JSON.stringify(b), b.ref);
    }
    await db().prepare("DELETE FROM clients WHERE id = ?").run(id);
  });
}

/* ---------- payments ledger (money in is positive, refunds negative) ---------- */
export type Entry = { id: string; ref: string; at: string; kind: "fee" | "full" | "balance" | "refund"; method: "stripe" | "test" | "cash" | "card" | "transfer" | "other"; cents: number; note: string; staffId: string | null };
const ENTRY = 'id, ref, at, kind, method, cents, note, staff_id AS "staffId"';
export const listPayments = async (ref?: string) =>
  (ref ? await db().prepare(`SELECT ${ENTRY} FROM payments WHERE ref = ? ORDER BY at`).all(ref) : await db().prepare(`SELECT ${ENTRY} FROM payments ORDER BY at DESC`).all()) as unknown as Entry[];
export async function addPayment(e: Pick<Entry, "ref" | "kind" | "method" | "cents"> & { id?: string; note?: string; staffId?: string }) {
  await db().prepare("INSERT INTO payments (id, ref, at, kind, method, cents, note, staff_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING")
    .run(e.id ?? newId(), e.ref, new Date().toISOString(), e.kind, e.method, Math.round(e.cents), e.note ?? "", e.staffId ?? null);
}

/* ---------- time off ---------- */
export const listTimeOff = async () =>
  await db().prepare('SELECT id, staff_id AS "staffId", from_date AS "from", to_date AS "to", start_time AS "start", end_time AS "end", reason FROM time_off ORDER BY from_date').all() as unknown as TimeOff[];
export async function addTimeOff(t: Omit<TimeOff, "id">) {
  await db().prepare("INSERT INTO time_off (id, staff_id, from_date, to_date, start_time, end_time, reason) VALUES (?, ?, ?, ?, ?, ?, ?)").run(newId(), t.staffId, t.from, t.to, t.start, t.end, t.reason);
}
export const removeTimeOff = async (id: string) => { await db().prepare("DELETE FROM time_off WHERE id = ?").run(id); };

/* ---------- enquiries ---------- */
export type Enquiry = { id: string; at: string; name: string; email: string; message: string; handled: number };
export const listEnquiries = async () => await db().prepare("SELECT * FROM enquiries ORDER BY at DESC").all() as unknown as Enquiry[];
export async function addEnquiry(e: Pick<Enquiry, "name" | "email" | "message">) {
  await db().prepare("INSERT INTO enquiries (id, at, name, email, message) VALUES (?, ?, ?, ?, ?)").run(newId(), new Date().toISOString(), e.name, e.email, e.message);
}
export const setEnquiryHandled = async (id: string, handled: boolean) => { await db().prepare("UPDATE enquiries SET handled = ? WHERE id = ?").run(handled ? 1 : 0, id); };
