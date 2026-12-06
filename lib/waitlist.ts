import { randomUUID } from "node:crypto";
import { findVariant } from "@/content/services";
import { addDays, isDate, isTime, nowLocal, slotsFor } from "./booking-core";
import { getContent } from "./content";
import { db, tx } from "./db";
import { send } from "./email";
import { diary } from "./staff";
import { bookingsInRange } from "./store";

export class WaitlistError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Entry = {
  id: string; service_id: number; name: string; email: string; from_date: string;
  to_date: string; created_at: string; offered_at: string | null;
  offered_date: string | null; offered_time: string | null;
};

const fields = "id, service_id, name, email, from_date, to_date, created_at, offered_at, offered_date, offered_time";

export async function joinWaitlist(input: Record<string, unknown>) {
  const { serviceId, fromDate, toDate } = input;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const today = nowLocal().date;
  if (name.length < 2 || name.length > 100 || email.length > 200 || !/^\S+@\S+\.\S+$/.test(email))
    throw new WaitlistError(400, "Enter your name and a valid email address.");
  if (!isDate(fromDate) || !isDate(toDate) || fromDate < today || toDate < fromDate || toDate > addDays(fromDate, 30))
    throw new WaitlistError(400, "Choose a future date range of up to 31 days.");

  await tx(async () => {
    const { services, settings } = await getContent();
    if (typeof serviceId !== "number" || !Number.isSafeInteger(serviceId) || !findVariant(services.collections, serviceId))
      throw new WaitlistError(400, "That service is not available.");
    if (toDate > addDays(today, settings.horizonDays))
      throw new WaitlistError(400, "Choose dates within the booking calendar.");
    const q = db();
    if (await q.prepare("SELECT id FROM waitlist WHERE service_id = ? AND email = ? AND from_date = ? AND to_date = ?")
      .get(serviceId, email, fromDate, toDate)) return;
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const recent = await q.prepare("SELECT COUNT(*) AS count FROM waitlist WHERE email = ? AND created_at >= ?").get(email, since);
    if (Number(recent?.count) >= 5) throw new WaitlistError(429, "Too many requests. Please try again tomorrow.");
    await q.prepare("INSERT INTO waitlist (id, service_id, name, email, from_date, to_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), serviceId, name, email, fromDate, toDate, new Date().toISOString());
  });
}

export async function listWaitlist() {
  const { services } = await getContent();
  const rows = await db().prepare(`SELECT ${fields} FROM waitlist WHERE to_date >= ? ORDER BY offered_at IS NOT NULL, created_at, id LIMIT 100`)
    .all(nowLocal().date) as Entry[];
  return rows.map((row) => ({
    id: row.id, serviceId: row.service_id, serviceName: findVariant(services.collections, row.service_id)?.name ?? "Unavailable service",
    name: row.name, email: row.email, fromDate: row.from_date, toDate: row.to_date,
    createdAt: row.created_at, offeredAt: row.offered_at, offeredDate: row.offered_date, offeredTime: row.offered_time,
  }));
}

export async function offerWaitlist(id: string, date: unknown, time: unknown, origin: string) {
  if (!isDate(date) || !isTime(time)) throw new WaitlistError(400, "Choose a valid appointment date and time.");
  const lease = new Date(Date.now() + 60_000).toISOString();
  const result = await tx(async () => {
    const q = db();
    const row = await q.prepare(`SELECT ${fields}, claim_until FROM waitlist WHERE id = ?`).get(id) as
      (Entry & { claim_until: string | null }) | undefined;
    if (!row) throw new WaitlistError(404, "Waitlist request not found.");
    if (row.offered_at) return null;
    if ((row.claim_until ?? "") > new Date().toISOString()) throw new WaitlistError(409, "An offer is already being sent.");
    if (date < row.from_date || date > row.to_date) throw new WaitlistError(400, "Choose a date within the request.");
    const { services, settings } = await getContent();
    const variant = findVariant(services.collections, row.service_id);
    if (!variant || !slotsFor(await diary(settings), date, variant.mins, variant.collection.slug, await bookingsInRange(date, date), nowLocal()).includes(time))
      throw new WaitlistError(409, "That appointment time is no longer available.");
    await q.prepare("UPDATE waitlist SET offered_date = ?, offered_time = ?, claim_until = ? WHERE id = ?").run(date, time, lease, id);
    return { row, service: variant.name };
  });
  if (!result) return { sent: true };

  const link = new URL("/book", origin);
  link.searchParams.set("service", String(result.row.service_id));
  const delivered = await send(result.row.email, "A Yuwa appointment is available",
    `Hi ${result.row.name},\n\n${result.service} has an opening on ${date} at ${time} Adelaide time.\n\nBook here: ${link}\n\nThis time is open to book and is available until taken.\n\nYuwa Hair World`,
    undefined, `yuwa-waitlist-${id}-${date}-${time}`);
  if (!delivered) {
    await db().prepare("UPDATE waitlist SET claim_until = NULL WHERE id = ? AND claim_until = ?").run(id, lease);
    throw new WaitlistError(502, "The email could not be sent. You can try again.");
  }
  await db().prepare("UPDATE waitlist SET offered_at = ?, claim_until = NULL WHERE id = ? AND claim_until = ?")
    .run(new Date().toISOString(), id, lease);
  return { sent: true };
}

export async function offerOpenedSlot(serviceId: number, date: string, time: string, origin: string) {
  try {
    const row = await db().prepare("SELECT id FROM waitlist WHERE service_id = ? AND from_date <= ? AND to_date >= ? AND offered_at IS NULL AND (claim_until IS NULL OR claim_until <= ?) ORDER BY created_at, id LIMIT 1")
      .get(serviceId, date, date, new Date().toISOString());
    if (row) await offerWaitlist(String(row.id), date, time, origin);
  } catch (error) {
    if (!(error instanceof WaitlistError && error.status === 409)) console.error("Waitlist offer could not be delivered", error);
  }
}
