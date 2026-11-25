// Booking lifecycle: confirm after payment, release unpaid holds, cancel with the fee rules, reschedule.
import { timingSafeEqual } from "node:crypto";
import { policy } from "@/content/policy";
import { site } from "@/content/site";
import { changeOptions, nowLocal, slotsFor, type Booking } from "./booking-core";
import { notify } from "./email";
import { checkoutState, expireCheckout, refund } from "./payments";
import { listBookings, mutate } from "./store";

/** Public base address for links we hand out. The request's Host is trusted only outside production. */
export function siteOrigin(req: Request) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") return site.url;
  return `http://${req.headers.get("host") ?? "localhost:3000"}`;
}
export const manageUrl = (origin: string, b: Booking) => `${origin}/manage/${b.ref}?t=${b.token}`;

/** The booking, only if the secret key matches. */
export async function findOwned(ref: string, token: string | null) {
  const b = (await listBookings()).find((x) => x.ref === ref);
  if (!b?.token || !token) return null;
  const a = Buffer.from(b.token), c = Buffer.from(token);
  return a.length === c.length && timingSafeEqual(a, c) ? b : null;
}

/** What the customer is allowed to see. */
export function publicView(b: Booking) {
  return {
    ref: b.ref, serviceId: b.serviceId, serviceName: b.serviceName, date: b.date, time: b.time, price: b.price,
    status: b.status, fee: b.fee, payment: b.payment,
    checkoutUrl: b.status === "pending" ? b.checkoutUrl : undefined,
    ...changeOptions(b),
  };
}

async function sendRefund(ref: string, paymentIntent: string, attempt = "") {
  let ok = true;
  try { await refund(paymentIntent, ref, attempt); } catch (e) { ok = false; console.error(e); }
  return mutate((all) => { const b = all.find((x) => x.ref === ref)!; b.payment = ok ? "refunded" : "refund_failed"; return { ...b }; });
}

/** Record a successful payment. Safe to call repeatedly (webhook and page load can both arrive). */
export async function markPaid(ref: string, paymentIntent: string, origin: string) {
  const out = await mutate((all) => {
    const b = all.find((x) => x.ref === ref);
    // "none" with a fee: cancelled in the instant before the checkout was saved. Money that arrives must still go back.
    if (!b || !(b.payment === "due" || (b.payment === "none" && b.fee > 0))) return null;
    b.paymentIntent = paymentIntent;
    b.payment = "paid";
    delete b.checkoutUrl;
    if (b.status === "pending") { b.status = "confirmed"; return { booking: { ...b }, late: false }; }
    return { booking: { ...b }, late: true }; // paid after we released or cancelled it
  });
  if (!out) return;
  if (out.late) await notify(await sendRefund(ref, paymentIntent), "cancelled");
  else await notify(out.booking, "confirmed", manageUrl(origin, out.booking));
}

/** Check one unpaid booking with the payment provider; release it once its hold has run out. */
export async function settle(b: Booking, origin: string) {
  if (b.payment !== "due" || b.status !== "pending") return;
  if (b.sessionId) {
    try {
      const s = await checkoutState(b.sessionId);
      if (s.paid && s.paymentIntent) return await markPaid(b.ref, s.paymentIntent, origin);
    } catch (e) { return console.error(e); } // can't tell: keep holding the slot
  }
  if (b.holdUntil && Date.parse(b.holdUntil) < Date.now())
    await mutate((all) => { const x = all.find((y) => y.ref === b.ref); if (x?.status === "pending") { x.status = "expired"; delete x.checkoutUrl; } });
}

/** Release any holds that have run out. Run before reading availability. */
export async function releaseStale(origin: string) {
  const stale = (await listBookings()).filter((b) => b.status === "pending" && b.holdUntil && Date.parse(b.holdUntil) < Date.now());
  await Promise.all(stale.map((b) => settle(b, origin)));
}

export type Result = { ok: true; booking: Booking } | { ok: false; status: number; message: string };
const no = (status: number, message: string): Result => ({ ok: false, status, message });

/**
 * Cancel. Customers are refunded only with enough notice. The studio chooses whether to refund.
 * `expectRefund` is what the customer was shown, so a deadline passing mid-click never surprises them.
 */
export async function cancel(ref: string, by: "customer" | "studio", opts: { expectRefund?: boolean; refundFee?: boolean } = {}): Promise<Result> {
  const current = (await listBookings()).find((x) => x.ref === ref);
  if (!current) return no(404, "Booking not found.");
  if (current.status === "pending" && current.sessionId) {
    try { await expireCheckout(current.sessionId); }
    catch { return no(409, "Your payment may be going through. Refresh in a moment and try again."); }
  }
  const out = await mutate((all): Result & { refundNow?: boolean } => {
    const b = all.find((x) => x.ref === ref)!;
    const options = changeOptions(b);
    if (b.status === "cancelled" || b.status === "expired") return no(409, "This booking is already cancelled.");
    if (by === "customer" && !options.canCancel) return no(409, "This appointment can no longer be cancelled online.");
    const wantsRefund = by === "customer" ? options.refundIfCancel : b.payment === "paid" && opts.refundFee !== false;
    if (by === "customer" && opts.expectRefund !== wantsRefund) return no(409, "The refund terms for this booking have changed. Please check them again.");
    b.status = "cancelled"; b.cancelledAt = new Date().toISOString(); b.cancelledBy = by; delete b.checkoutUrl;
    if (b.payment === "due") b.payment = "none";
    else if (b.payment === "paid") b.payment = wantsRefund ? "refund_failed" : "kept"; // refund_failed until the refund succeeds
    return { ok: true, booking: { ...b }, refundNow: wantsRefund };
  });
  if (!out.ok) return out;
  const booking = out.refundNow && out.booking.paymentIntent ? await sendRefund(ref, out.booking.paymentIntent) : out.booking;
  await notify(booking, "cancelled");
  return { ok: true, booking };
}

export async function retryRefund(ref: string): Promise<Result> {
  const b = (await listBookings()).find((x) => x.ref === ref);
  if (!b || b.payment !== "refund_failed" || !b.paymentIntent) return no(409, "No failed refund for this booking.");
  const booking = await sendRefund(ref, b.paymentIntent, `-${Date.now()}`);
  return booking.payment === "refunded" ? { ok: true, booking } : no(502, "The refund failed again. Check Stripe.");
}

export async function reschedule(ref: string, date: string, time: string, origin: string): Promise<Result> {
  const out = await mutate((all): Result => {
    const b = all.find((x) => x.ref === ref);
    if (!b) return no(404, "Booking not found.");
    if (!changeOptions(b).canReschedule)
      return no(409, `Online rescheduling needs ${policy.freeChangeHours} hours' notice and can be used ${policy.onlineReschedules === 1 ? "once" : "a limited number of times"}. Please contact Yuwa.`);
    if (b.date === date && b.time === time) return no(400, "That is your current time.");
    if (!slotsFor(date, b.mins, all.filter((x) => x.ref !== ref), nowLocal()).includes(time)) return no(409, "That time was just taken. Please pick another.");
    b.date = date; b.time = time; b.rescheduled += 1;
    return { ok: true, booking: { ...b } };
  });
  if (out.ok) await notify(out.booking, "rescheduled", manageUrl(origin, out.booking));
  return out;
}
