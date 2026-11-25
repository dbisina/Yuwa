import { bookingConfig as cfg } from "@/content/booking";
import { policy } from "@/content/policy";

export type PaymentStatus = "none" | "due" | "paid" | "refunded" | "kept" | "refund_failed";

export type Booking = {
  ref: string; serviceId: number; serviceName: string; mins: number; price: number | null;
  date: string; time: string; // Adelaide local
  name: string; email: string; phone: string; notes: string; extensionColour: string;
  /** pending = slot held while the booking fee is being paid */
  status: "pending" | "confirmed" | "cancelled" | "expired"; createdAt: string;
  token: string; // secret that lets the customer manage this booking
  fee: number; payment: PaymentStatus; sessionId?: string; paymentIntent?: string; checkoutUrl?: string; holdUntil?: string;
  rescheduled: number; termsVersion: string; agreedAt: string;
  cancelledAt?: string; cancelledBy?: "customer" | "studio";
};

export const toMins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const fromMins = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** Current wall-clock in the studio timezone. */
export function nowLocal(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: cfg.timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, mins: Number(p.hour) * 60 + Number(p.minute) };
}

export const addDays = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

const dayNo = (d: string) => Date.parse(`${d}T00:00:00Z`) / 60000; // minutes, studio-local wall clock

/** Real minutes from now until a studio-local appointment time, correct across daylight saving changes. */
export function minutesUntil(date: string, time: string, at = new Date()) {
  const wall = (instant: number) => { const l = nowLocal(new Date(instant)); return dayNo(l.date) + l.mins; };
  const target = dayNo(date) + toMins(time);
  const guess = target * 60000;
  const instant = guess - (wall(guess) * 60000 - guess); // studio wall clock -> real instant
  return Math.floor((instant - at.getTime()) / 60000);
}

/** What the customer may do right now. The single place the cancellation rules are decided. */
export function changeOptions(b: Booking, at = new Date()) {
  const left = minutesUntil(b.date, b.time, at);
  const live = (b.status === "confirmed" || b.status === "pending") && left > 0;
  const early = left >= policy.freeChangeHours * 60;
  return {
    canCancel: live,
    refundIfCancel: live && b.payment === "paid" && early,
    canReschedule: live && b.status === "confirmed" && early && b.rescheduled < policy.onlineReschedules,
  };
}

/** All bookable start times ("HH:MM") for a day, given appointment length and existing bookings. */
export function slotsFor(date: string, mins: number, existing: Booking[], now = nowLocal()): string[] {
  const today = now.date;
  if (date < today || date > addDays(today, cfg.horizonDays) || cfg.blockedDates.includes(date)) return [];
  const win = cfg.hours[weekday(date)];
  if (!win) return [];
  const [open, close] = [toMins(win[0]), toMins(win[1])];
  const day = existing.filter((b) => b.date === date && (b.status === "confirmed" || b.status === "pending"));
  const earliestAbs = dayNo(today) + now.mins + cfg.minNoticeHours * 60;
  const out: string[] = [];
  for (let s = open; s + mins <= close; s += cfg.slotStepMins) {
    if (dayNo(date) + s < earliestAbs) continue;
    const e = s + mins + cfg.bufferMins;
    const overlaps = day.filter((b) => { const bs = toMins(b.time); return s < bs + b.mins + cfg.bufferMins && bs < e; }).length;
    if (overlaps < cfg.chairs) out.push(fromMins(s));
  }
  return out;
}

export function daysFor(mins: number, existing: Booking[], now = nowLocal()) {
  const days: Record<string, string[]> = {};
  for (let i = 0; i <= cfg.horizonDays; i++) {
    const d = addDays(now.date, i);
    const s = slotsFor(d, mins, existing, now);
    if (s.length) days[d] = s;
  }
  return days;
}
