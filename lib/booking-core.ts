// Booking rules: who is free when, and what a customer may still change. Pure functions, no storage.
import { bookingConfig } from "@/content/booking";
import type { DayHours, Settings } from "@/content/model";

export type PaymentStatus = "none" | "due" | "paid" | "refunded" | "kept" | "refund_failed";

export type Booking = {
  ref: string; serviceId: number; serviceName: string; mins: number; price: number | null;
  service?: string; // collection slug, used to match stylists
  date: string; time: string; // studio local
  name: string; email: string; phone: string; notes: string; extensionColour: string;
  staffId?: string; clientId?: string; staffNotes?: string; source?: "online" | "studio";
  /** pending = slot held while the online payment is being made */
  status: "pending" | "confirmed" | "cancelled" | "expired"; createdAt: string;
  outcome?: "completed" | "no_show";
  token: string; // secret that lets the customer manage this booking
  fee: number; payment: PaymentStatus;
  charge?: number; // dollars taken online: the fee, or the full price
  refunded?: number; // dollars already returned to the card
  refundTarget?: number; // dollars that should be returned (kept while a refund is failing)
  sessionId?: string; paymentIntent?: string; checkoutUrl?: string; holdUntil?: string;
  rescheduled: number; termsVersion: string; agreedAt: string;
  changeHours?: number; reschedulesAllowed?: number; // the rules agreed when booking
  cancelledAt?: string; cancelledBy?: "customer" | "studio";
  request?: { id: string; cents: number; url: string; createdAt: string }; // card payment link waiting to be paid
  extras?: Extra[]; // card payments taken through those links
};
export type Extra = { id: string; paymentIntent: string; cents: number; refunded: number };

/** Cents still held from card payment links. */
export const heldExtras = (b: Pick<Booking, "extras">) => (b.extras ?? []).reduce((n, e) => n + e.cents - e.refunded, 0);

export type Staffer = { id: string; hours: DayHours[]; services: string[] /* empty = every service */ };
export type TimeOff = { id: string; staffId: string | null /* null = whole studio */; from: string; to: string; start: string | null; end: string | null; reason: string };
export type Diary = { rules: Pick<Settings, "slotStepMins" | "minNoticeHours" | "horizonDays" | "bufferMins">; staff: Staffer[]; timeOff: TimeOff[] };

export const toMins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const fromMins = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** Current wall-clock in the studio timezone. */
export function nowLocal(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: bookingConfig.timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, mins: Number(p.hour) * 60 + Number(p.minute) };
}

export const addDays = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
export const isTime = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

const dayNo = (d: string) => Date.parse(`${d}T00:00:00Z`) / 60000; // minutes, studio-local wall clock

/** Real minutes from now until a studio-local appointment time, correct across daylight saving changes. */
export function minutesUntil(date: string, time: string, at = new Date()) {
  const wall = (instant: number) => { const l = nowLocal(new Date(instant)); return dayNo(l.date) + l.mins; };
  const target = dayNo(date) + toMins(time);
  const guess = target * 60000;
  const instant = guess - (wall(guess) * 60000 - guess); // studio wall clock -> real instant
  return Math.floor((instant - at.getTime()) / 60000);
}

/** Dollars taken online. Bookings made before full payment existed only ever charged the fee. */
export const chargeOf = (b: Booking) => b.charge ?? b.fee;

/** What the customer may do right now. The single place the cancellation rules are decided. */
export function changeOptions(b: Booking, defaults: Pick<Settings, "freeChangeHours" | "onlineReschedules">, at = new Date()) {
  const left = minutesUntil(b.date, b.time, at);
  const live = (b.status === "confirmed" || b.status === "pending") && !b.outcome && left > 0;
  const changeHours = b.changeHours ?? defaults.freeChangeHours;
  const reschedules = b.reschedulesAllowed ?? defaults.onlineReschedules;
  const early = left >= changeHours * 60;
  // With notice everything paid online comes back; without it, everything except the fee.
  const owed = early ? chargeOf(b) : chargeOf(b) - b.fee;
  const refundAmount = live && b.payment === "paid" ? Math.max(0, owed - (b.refunded ?? 0)) : 0;
  return {
    canCancel: live, refundAmount, refundIfCancel: refundAmount > 0, changeHours,
    canReschedule: live && b.status === "confirmed" && early && b.rescheduled < reschedules,
  };
}

const holds = (b: Booking) => b.status === "confirmed" || b.status === "pending";
const worksOn = (s: Staffer, slug: string) => !s.services.length || s.services.includes(slug);

/** Is this person at work, and not away, for the whole of [start, start+mins)? */
export function onShift(diary: Diary, s: Staffer, date: string, start: number, mins: number) {
  const h = s.hours[weekday(date)];
  if (!h?.on || start < toMins(h.from) || start + mins > toMins(h.to)) return false;
  return !diary.timeOff.some((t) => (t.staffId === null || t.staffId === s.id) && date >= t.from && date <= t.to
    && (!t.start || !t.end || (start < toMins(t.end) && toMins(t.start) < start + mins)));
}

/**
 * Who can take an appointment at this time. Bookings that belong to nobody on the current roster still need a chair,
 * so they each use up one of the free people.
 */
export function freeStaff(diary: Diary, date: string, start: number, mins: number, slug: string, existing: Booking[]) {
  const buffer = diary.rules.bufferMins;
  const clash = existing.filter((b) => b.date === date && holds(b) && start < toMins(b.time) + b.mins + buffer && toMins(b.time) < start + mins + buffer);
  const free = diary.staff.filter((s) => worksOn(s, slug) && onShift(diary, s, date, start, mins) && !clash.some((b) => b.staffId === s.id));
  const unassigned = clash.filter((b) => !diary.staff.some((s) => s.id === b.staffId)).length;
  return free.length > unassigned ? free.map((s) => s.id) : [];
}

/** All bookable start times ("HH:MM") for a day. */
export function slotsFor(diary: Diary, date: string, mins: number, slug: string, existing: Booking[], now = nowLocal()): string[] {
  const { rules } = diary;
  if (date < now.date || date > addDays(now.date, rules.horizonDays)) return [];
  const earliest = dayNo(now.date) + now.mins + rules.minNoticeHours * 60;
  const starts = new Set<number>();
  for (const s of diary.staff) {
    const h = s.hours[weekday(date)];
    if (!h?.on) continue;
    for (let t = toMins(h.from); t + mins <= toMins(h.to); t += Math.max(5, rules.slotStepMins)) starts.add(t);
  }
  return [...starts].sort((a, b) => a - b)
    .filter((t) => dayNo(date) + t >= earliest && freeStaff(diary, date, t, mins, slug, existing).length > 0)
    .map(fromMins);
}

export function daysFor(diary: Diary, mins: number, slug: string, existing: Booking[], now = nowLocal()) {
  const days: Record<string, string[]> = {};
  for (let i = 0; i <= diary.rules.horizonDays; i++) {
    const d = addDays(now.date, i);
    const s = slotsFor(diary, d, mins, slug, existing, now);
    if (s.length) days[d] = s;
  }
  return days;
}

/** Of the free people, the one with the lightest day. */
export function pickStaff(ids: string[], date: string, existing: Booking[]) {
  const load = (id: string) => existing.filter((b) => b.date === date && b.staffId === id && holds(b)).reduce((n, b) => n + b.mins, 0);
  return [...ids].sort((a, b) => load(a) - load(b))[0];
}
