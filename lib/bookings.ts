// Booking lifecycle: take a booking, confirm after payment, release unpaid holds, cancel with the fee rules,
// refund, reschedule. The public website, the app and the CRM all go through here.
import { timingSafeEqual } from "node:crypto";
import { canPayFull, feeFor, type Content } from "@/content/model";
import { policy } from "@/content/policy";
import { findVariant } from "@/content/services";
import { changeOptions, chargeOf, freeStaff, heldExtras, nowLocal, pickStaff, slotsFor, toMins, type Booking } from "./booking-core";
import { getContent } from "./content";
import { notify } from "./email";
import { checkoutState, createBalanceCheckout, createCheckout, expireCheckout, paymentMode, refundTo } from "./payments";
import { diary } from "./staff";
import { offerOpenedSlot } from "./waitlist";
import { addPayment, digits, getBooking, mutate, newRef, newToken, pendingBookings } from "./store";

/** Public base address for links we hand out. The request's Host is trusted only outside production. */
export async function siteOrigin(req: Request) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") return (await getContent()).site.url;
  return `http://${req.headers.get("host") ?? "localhost:3000"}`;
}
export const manageUrl = (origin: string, b: Booking) => `${origin}/manage/${b.ref}?t=${b.token}`;

/** The booking, only if the secret key matches. */
export async function findOwned(ref: string, token: string | null) {
  const b = await getBooking(ref);
  if (!b?.token || !token) return null;
  const a = Buffer.from(b.token), c = Buffer.from(token);
  return a.length === c.length && timingSafeEqual(a, c) ? b : null;
}

/** What the customer is allowed to see. */
export async function publicView(b: Booking) {
  const options = changeOptions(b, (await getContent()).settings);
  // Card payments taken by link count as paid online. The studio has to be involved to cancel those.
  const extra = (b.extras ?? []).reduce((n, e) => n + e.cents, 0) / 100;
  const back = (b.extras ?? []).reduce((n, e) => n + e.refunded, 0) / 100;
  const held = heldExtras(b) > 0;
  return {
    ref: b.ref, serviceId: b.serviceId, serviceName: b.serviceName, date: b.date, time: b.time, price: b.price,
    status: b.status, fee: b.fee, charge: chargeOf(b) + extra, refunded: (b.refunded ?? 0) + back,
    payment: held && b.payment === "none" ? ("paid" as const) : b.payment,
    checkoutUrl: b.status === "pending" ? b.checkoutUrl : undefined,
    ...options,
    ...(held && { canCancel: false, refundIfCancel: false, refundAmount: 0 }),
  };
}

export type Result = { ok: true; booking: Booking } | { ok: false; status: number; message: string };
const no = (status: number, message: string) => ({ ok: false as const, status, message });

/* ---------- taking a booking ---------- */

export type NewBooking = {
  serviceId: number; date: string; time: string; name: string; email: string; phone: string; notes: string; extensionColour: string;
  payFull?: boolean;
  /** Set for bookings the studio enters itself: no online payment, and the stylist can be chosen. */
  studio?: { staffId?: string; force?: boolean };
};
export type Created = { ok: true; booking: Booking; checkoutUrl?: string; emailed: boolean } | { ok: false; status: number; message: string };

const describe = (c: Content, id: number) => findVariant(c.services.collections, id);

export async function createBooking(input: NewBooking, origin: string): Promise<Created> {
  await releaseStale(origin);
  const res = await mutate(async (all) => {
    const content = await getContent();
    const { settings } = content;
    const v = describe(content, input.serviceId);
    if (!v) return no(400, "Please choose a service.");
    const studio = input.studio;
    const fee = studio ? 0 : feeFor(v.price, settings.bookingFee);
    if (input.payFull && !canPayFull(v.price, settings)) return no(400, "Paying in full isn't available for this service.");
    const charge = studio ? 0 : input.payFull ? v.price! : fee;
    if (charge > 0 && paymentMode() === "off") return no(503, "Online payment isn't switched on yet. Please contact Yuwa to book.");
    const team = await diary(settings);
    // One unpaid hold per customer: starting again drops the previous one.
    // Both email and mobile must match, so knowing someone's email isn't enough to drop their hold.
    const mine = studio ? [] : all.filter((x) => x.status === "pending" && x.email.toLowerCase() === input.email.toLowerCase() && digits(x.phone) === digits(input.phone));
    const others = all.filter((x) => !mine.includes(x));
    const free = freeStaff(team, input.date, toMins(input.time), v.mins, v.collection.slug, others);
    let staffId: string | undefined;
    if (studio) {
      const chosen = studio.staffId;
      if (!studio.force && (chosen ? !free.includes(chosen) : !free.length))
        return no(409, "That time clashes with the diary (hours, time off or another booking).");
      staffId = chosen || pickStaff(free, input.date, others);
    } else {
      if (!slotsFor(team, input.date, v.mins, v.collection.slug, others, nowLocal()).includes(input.time)) return no(409, "That time was just taken. Please pick another.");
      staffId = pickStaff(free, input.date, others);
    }
    const superseded = mine.map((x) => { x.status = "expired"; delete x.checkoutUrl; return x.sessionId; });
    const booking: Booking = {
      ref: newRef(), serviceId: v.id, serviceName: `${v.collection.title}: ${v.name}`, service: v.collection.slug, mins: v.mins, price: v.price,
      date: input.date, time: input.time, name: input.name, email: input.email, phone: input.phone, notes: input.notes, extensionColour: input.extensionColour,
      ...(staffId && staffId !== "studio" && { staffId }), source: studio ? "studio" : "online",
      status: charge ? "pending" : "confirmed", createdAt: new Date().toISOString(), token: newToken(),
      fee, charge, payment: charge ? "due" : "none", rescheduled: 0, termsVersion: content.legal.version, agreedAt: new Date().toISOString(),
      changeHours: settings.freeChangeHours, reschedulesAllowed: settings.onlineReschedules,
      ...(charge && { holdUntil: new Date(Date.now() + (policy.holdMinutes + 2) * 60000).toISOString() }),
    };
    all.push(booking);
    return { ok: true as const, booking, superseded };
  });
  if (!res.ok) return res;
  const { booking } = res;
  await Promise.all(res.superseded.map((id) => id && expireCheckout(id).catch(() => {}))); // a late payment is refunded anyway

  const link = manageUrl(origin, booking);
  if (!chargeOf(booking)) return { ok: true, booking, emailed: await notify(booking, "confirmed", link) };
  try {
    const checkout = await createCheckout(booking, link);
    await mutate((all) => { const x = all.find((y) => y.ref === booking.ref)!; x.sessionId = checkout.sessionId; x.checkoutUrl = checkout.url; });
    return { ok: true, booking, checkoutUrl: checkout.url, emailed: false };
  } catch (e) {
    console.error(e);
    await mutate((all) => { all.find((y) => y.ref === booking.ref)!.status = "expired"; });
    return no(502, "We couldn't start the payment. Nothing was charged. Please try again.");
  }
}

/* ---------- money ---------- */

const method = (b: Booking) => (b.paymentIntent?.startsWith("test_") ? "test" : "stripe") as "test" | "stripe";

/** Return money to the card until `target` dollars have gone back in total. Records what moved. */
async function onlineRefund(ref: string, target: number, opts: { attempt?: string; staffId?: string; note?: string } = {}) {
  const b = (await getBooking(ref))!;
  try { await refundTo(b.paymentIntent!, ref, Math.round(target * 100), opts.attempt); }
  catch (e) { console.error(e); return false; }
  await mutate(async (all) => {
    const x = all.find((y) => y.ref === ref)!;
    const moved = target - (x.refunded ?? 0);
    if (moved <= 0) return;
    x.refunded = target;
    await addPayment({ ref, kind: "refund", method: method(x), cents: -moved * 100, staffId: opts.staffId, note: opts.note });
  });
  return true;
}

/** Finish a refund that a cancellation promised, and settle the booking's payment status. */
async function finishRefund(ref: string, attempt = "", staffId?: string) {
  const target = (await getBooking(ref))!.refundTarget!;
  const ok = await onlineRefund(ref, target, { attempt, staffId });
  return mutate((all) => {
    const b = all.find((x) => x.ref === ref)!;
    b.payment = !ok ? "refund_failed" : (b.refunded ?? 0) >= chargeOf(b) ? "refunded" : "kept";
    return { ...b };
  });
}

/** Record a successful online payment. Safe to call repeatedly (webhook and page load can both arrive). */
export async function markPaid(ref: string, paymentIntent: string, origin: string) {
  const out = await mutate(async (all) => {
    const b = all.find((x) => x.ref === ref);
    // "none" with a charge: cancelled in the instant before the checkout was saved. Money that arrives must still go back.
    if (!b || !(b.payment === "due" || (b.payment === "none" && chargeOf(b) > 0))) return null;
    b.paymentIntent = paymentIntent;
    b.payment = "paid";
    delete b.checkoutUrl;
    await addPayment({ ref, kind: chargeOf(b) > b.fee ? "full" : "fee", method: method(b), cents: chargeOf(b) * 100 });
    if (b.status === "pending") { b.status = "confirmed"; return { booking: { ...b }, late: false }; }
    b.payment = "refund_failed"; b.refundTarget = chargeOf(b); // paid after we released or cancelled it
    return { booking: { ...b }, late: true };
  });
  if (!out) return;
  if (out.late) await notify(await finishRefund(ref), "cancelled");
  else await notify(out.booking, "confirmed", manageUrl(origin, out.booking));
}

/** The owner returns part or all of an online payment without cancelling. */
export async function refundAmount(ref: string, dollars: number, staffId: string, note = ""): Promise<Result> {
  const b = await getBooking(ref);
  if (!b?.paymentIntent || !["paid", "kept"].includes(b.payment)) return no(409, "There is no online payment to refund on this booking.");
  const left = chargeOf(b) - (b.refunded ?? 0);
  if (!Number.isInteger(dollars) || dollars < 1 || dollars > left) return no(400, `Enter a whole amount from $1 to $${left}.`);
  if (!(await onlineRefund(ref, (b.refunded ?? 0) + dollars, { staffId, note }))) return no(502, "The refund failed. Check Stripe before trying again.");
  return { ok: true, booking: await mutate((all) => {
    const x = all.find((y) => y.ref === ref)!;
    if ((x.refunded ?? 0) >= chargeOf(x)) x.payment = "refunded";
    return { ...x };
  }) };
}

export async function retryRefund(ref: string, staffId?: string): Promise<Result> {
  const b = await getBooking(ref);
  if (!b || b.payment !== "refund_failed" || !b.paymentIntent) return no(409, "No failed refund for this booking.");
  const booking = await finishRefund(ref, `-${Date.now()}`, staffId);
  return booking.payment === "refund_failed" ? no(502, "The refund failed again. Check Stripe.") : { ok: true, booking };
}

/* ---------- card payments by link or QR code ---------- */

/** Write down a card payment made through a link. Safe to call repeatedly. Money for a dead booking goes back. */
export async function recordCardPayment(ref: string, sessionId: string, paymentIntent: string, cents: number) {
  const out = await mutate(async (all) => {
    const b = all.find((x) => x.ref === ref);
    if (!b || b.extras?.some((e) => e.id === sessionId)) return null;
    b.extras = [...(b.extras ?? []), { id: sessionId, paymentIntent, cents, refunded: 0 }];
    if (b.request?.id === sessionId) delete b.request;
    await addPayment({ id: sessionId, ref, kind: "balance", method: sessionId.startsWith("test_") ? "test" : "stripe", cents, note: "Card payment link" });
    return { late: b.status !== "confirmed" };
  });
  if (out?.late) await refundCardPayment(ref, sessionId, cents);
}

/** Has the open link been paid? */
export async function checkRequest(ref: string) {
  const request = (await getBooking(ref))?.request;
  if (!request) return false;
  try {
    const s = await checkoutState(request.id);
    if (!s.paid || !s.paymentIntent) return false;
    await recordCardPayment(ref, request.id, s.paymentIntent, s.cents ?? request.cents);
    return true;
  } catch (e) { console.error(e); return false; }
}

/** Withdraw the open link. "busy" means it may be in the middle of being paid. */
export async function closeRequest(ref: string): Promise<"closed" | "paid" | "busy"> {
  const request = (await getBooking(ref))?.request;
  if (!request) return "closed";
  try { await expireCheckout(request.id); }
  catch { return (await checkRequest(ref)) ? "paid" : "busy"; }
  await mutate((all) => { const b = all.find((x) => x.ref === ref); if (b?.request?.id === request.id) delete b.request; });
  return "closed";
}

export async function requestPayment(ref: string, cents: number, origin: string): Promise<Result> {
  const b = await getBooking(ref);
  if (!b) return no(404, "Booking not found.");
  if (b.status !== "confirmed" || !b.token) return no(409, "Only a confirmed booking can take a payment.");
  if (!Number.isInteger(cents) || cents < 50 || cents > 10_000_000) return no(400, "Enter an amount of at least $0.50.");
  if (paymentMode() === "off") return no(503, "Card payments aren't switched on yet.");
  const closed = await closeRequest(ref);
  if (closed === "busy") return no(409, "The last link may be being paid. Check again in a moment.");
  if (closed === "paid") return no(409, "The last link has just been paid. Check the amount before asking for more.");
  let checkout;
  try { checkout = await createBalanceCheckout(b, cents, manageUrl(origin, b)); }
  catch (e) { console.error(e); return no(502, "Stripe couldn't create the link. Please try again."); }
  const saved = await mutate((all) => {
    const x = all.find((y) => y.ref === ref)!;
    if (x.status !== "confirmed" || x.request) return null;
    x.request = { id: checkout.sessionId, cents, url: checkout.url, createdAt: new Date().toISOString() };
    return { ...x };
  });
  if (!saved) { await expireCheckout(checkout.sessionId).catch(() => {}); return no(409, "The booking changed. Please try again."); }
  return { ok: true, booking: saved };
}

/** Return part or all of a card payment taken by link. */
export async function refundCardPayment(ref: string, id: string, cents: number, staffId?: string): Promise<Result> {
  const extra = (await getBooking(ref))?.extras?.find((e) => e.id === id);
  if (!extra) return no(404, "That card payment wasn't found.");
  const left = extra.cents - extra.refunded;
  if (!Number.isInteger(cents) || cents < 1 || cents > left) return no(400, "Enter an amount up to what is left of that payment.");
  const target = extra.refunded + cents;
  try { await refundTo(extra.paymentIntent, ref, target); }
  catch (e) { console.error(e); return no(502, "The refund failed. Check Stripe before trying again."); }
  return { ok: true, booking: await mutate(async (all) => {
    const b = all.find((x) => x.ref === ref)!;
    const x = b.extras!.find((e) => e.id === id)!;
    const moved = target - x.refunded;
    if (moved > 0) {
      x.refunded = target;
      await addPayment({ ref, kind: "refund", method: id.startsWith("test_") ? "test" : "stripe", cents: -moved, staffId, note: "Card payment link" });
    }
    return { ...b };
  }) };
}

/* ---------- releasing holds ---------- */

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
  const now = Date.now();
  const stale = (await pendingBookings()).filter((b) => b.holdUntil && Date.parse(b.holdUntil) < now);
  await Promise.all(stale.map((b) => settle(b, origin)));
}

/* ---------- cancel and move ---------- */

/** What the studio does with money paid online: return all of it, keep just the fee, or keep everything. */
export type Keep = "nothing" | "fee" | "all";

/**
 * Cancel. Customers get back what the notice rule allows; the studio chooses.
 * `expectAmount` is what the customer was shown, so a deadline passing mid-click never surprises them.
 */
export async function cancel(ref: string, by: "customer" | "studio", opts: { expectAmount?: number; keep?: Keep; staffId?: string; origin?: string } = {}): Promise<Result> {
  let current = await getBooking(ref);
  if (!current) return no(404, "Booking not found.");
  if (current.request) {
    if ((await closeRequest(ref)) === "busy") return no(409, "A payment may be going through. Refresh in a moment and try again.");
    current = (await getBooking(ref))!;
  }
  if (current.status === "pending" && current.sessionId) {
    try { await expireCheckout(current.sessionId); }
    catch { return no(409, "A payment may be going through. Refresh in a moment and try again."); }
  }
  const out = await mutate(async (all) => {
    const { settings } = await getContent();
    const b = all.find((x) => x.ref === ref)!;
    const options = changeOptions(b, settings);
    if (b.status === "cancelled" || b.status === "expired") return no(409, "This booking is already cancelled.");
    if (by === "customer" && !options.canCancel) return no(409, "This appointment can no longer be cancelled online.");
    if (by === "customer" && opts.expectAmount !== options.refundAmount) return no(409, "The refund terms for this booking have changed. Please check them again.");
    if (heldExtras(b) > 0 && by === "customer") return no(409, "You have paid by card in the studio. Please contact Yuwa to cancel.");
    if (heldExtras(b) > 0 && opts.keep !== "all") return no(409, "Refund the card payment taken by link first.");
    const back = b.refunded ?? 0;
    const keep = opts.keep ?? "nothing";
    const target = by === "customer" ? back + options.refundAmount : Math.max(back, keep === "nothing" ? chargeOf(b) : keep === "fee" ? chargeOf(b) - b.fee : back);
    b.status = "cancelled"; b.cancelledAt = new Date().toISOString(); b.cancelledBy = by; delete b.checkoutUrl; delete b.outcome;
    let refund = false;
    if (b.payment === "due") b.payment = "none";
    else if (b.payment === "paid") {
      refund = target > back;
      if (refund) { b.refundTarget = target; b.payment = "refund_failed"; } // refund_failed until the refund succeeds
      else b.payment = "kept";
    }
    return { ok: true as const, booking: { ...b }, refund };
  });
  if (!out.ok) return out;
  const booking = out.refund && out.booking.paymentIntent ? await finishRefund(ref, "", opts.staffId) : out.booking;
  await Promise.all([notify(booking, "cancelled"), opts.origin && offerOpenedSlot(booking.serviceId, booking.date, booking.time, opts.origin)]);
  return { ok: true, booking };
}

/**
 * Record how an appointment went. A no-show keeps the fee; anything else paid online goes back, as the terms say.
 * `mayRefund` is false for people who can't move money.
 */
export async function setOutcome(ref: string, outcome: "completed" | "no_show" | null, mayRefund: boolean, staffId?: string): Promise<Result> {
  const out = await mutate((all) => {
    const b = all.find((x) => x.ref === ref);
    if (!b) return no(404, "Booking not found.");
    if (b.status !== "confirmed") return no(409, "Only a confirmed booking can be marked.");
    if (outcome && b.date > nowLocal().date) return no(409, "This appointment hasn't happened yet.");
    if (outcome === "no_show" && heldExtras(b) > 0) return no(409, "Refund the card payment taken by link first.");
    const owed = outcome === "no_show" && b.payment === "paid" ? chargeOf(b) - b.fee : 0;
    if (owed > (b.refunded ?? 0) && !mayRefund) return no(403, "This client paid in full, so the owner needs to mark the no-show.");
    // Undo a mistaken no-show while no money has moved.
    if (b.outcome === "no_show" && outcome !== "no_show" && b.payment === "kept" && !b.refunded) b.payment = "paid";
    if (outcome) b.outcome = outcome; else delete b.outcome;
    let refund = false;
    if (outcome === "no_show" && b.payment === "paid") {
      refund = owed > (b.refunded ?? 0);
      if (refund) { b.refundTarget = owed; b.payment = "refund_failed"; } else b.payment = "kept";
    }
    return { ok: true as const, booking: { ...b }, refund };
  });
  if (!out.ok) return out;
  return { ok: true, booking: out.refund && out.booking.paymentIntent ? await finishRefund(ref, "", staffId) : out.booking };
}

/** Move an appointment. Customers need notice and use up a reschedule; the studio can move anything, anyone. */
export async function reschedule(ref: string, date: string, time: string, origin: string, studio?: { staffId?: string; force?: boolean }): Promise<Result> {
  const out = await mutate(async (all) => {
    const { services, settings } = await getContent();
    const team = await diary(settings);
    const b = all.find((x) => x.ref === ref);
    if (!b) return no(404, "Booking not found.");
    const options = changeOptions(b, settings);
    if (!studio && !options.canReschedule)
      return no(409, `Online rescheduling needs ${options.changeHours} hours' notice and has a limit. Please contact Yuwa.`);
    if (studio && b.status !== "confirmed" && b.status !== "pending") return no(409, "A cancelled booking can't be moved.");
    const previous = { date: b.date, time: b.time };
    const sameTime = b.date === date && b.time === time;
    if (sameTime && (!studio || !studio.staffId || studio.staffId === b.staffId)) return no(400, "That is the current time.");
    const others = all.filter((x) => x.ref !== ref);
    const slug = b.service ?? findVariant(services.collections, b.serviceId)?.collection.slug ?? "";
    const free = freeStaff(team, date, toMins(time), b.mins, slug, others);
    if (studio) {
      const wanted = studio.staffId || b.staffId;
      if (!studio.force && (wanted ? !free.includes(wanted) : !free.length)) return no(409, "That time clashes with the diary (hours, time off or another booking).");
      if (studio.staffId) b.staffId = studio.staffId;
    } else {
      if (!slotsFor(team, date, b.mins, slug, others, nowLocal()).includes(time)) return no(409, "That time was just taken. Please pick another.");
      const next = b.staffId && free.includes(b.staffId) ? b.staffId : pickStaff(free, date, others);
      if (next !== "studio") b.staffId = next;
      b.rescheduled += 1;
    }
    b.date = date; b.time = time; delete b.outcome;
    return { ok: true as const, booking: { ...b }, moved: !sameTime, previous };
  });
  if (out.ok && out.moved) await Promise.all([
    notify(out.booking, "rescheduled", manageUrl(origin, out.booking)),
    offerOpenedSlot(out.booking.serviceId, out.previous.date, out.previous.time, origin),
  ]);
  return out;
}
