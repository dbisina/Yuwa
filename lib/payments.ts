// Online payments through Stripe Checkout (REST API, no SDK).
// Modes: "stripe" when STRIPE_SECRET_KEY is set; "test" (a pretend pay page) in local development without a key;
// "off" in production without a key, so nobody can confirm a paid booking for free.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { policy } from "@/content/policy";
import { chargeOf, type Booking } from "./booking-core";

export const paymentMode = () => (process.env.STRIPE_SECRET_KEY ? "stripe" : process.env.NODE_ENV !== "production" ? "test" : "off");

async function stripe<T>(path: string, body?: Record<string, string>, idempotencyKey?: string): Promise<T> {
  // STRIPE_API_BASE exists for local testing against a stand-in server; ignored in production.
  const base = (process.env.NODE_ENV !== "production" && process.env.STRIPE_API_BASE) || "https://api.stripe.com";
  const r = await fetch(`${base}/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      ...(body && { "Content-Type": "application/x-www-form-urlencoded" }),
      ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
    },
    body: body && new URLSearchParams(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(`Stripe ${path}: ${j?.error?.message ?? r.status}`), { code: j?.error?.code as string | undefined });
  return j as T;
}

type Session = { id: string; url: string | null; status: "open" | "complete" | "expired"; payment_status: string; payment_intent: string | null; amount_total?: number };

export async function createCheckout(b: Booking, manageUrl: string): Promise<{ sessionId: string; url: string }> {
  if (paymentMode() === "test") {
    const url = new URL(manageUrl);
    return { sessionId: `test_${b.ref}`, url: `${url.origin}/pay/test?ref=${b.ref}&t=${b.token}` };
  }
  const full = chargeOf(b) > b.fee;
  const s = await stripe<Session>("checkout/sessions", {
    mode: "payment",
    "payment_method_types[0]": "card", // delayed methods would confirm after the hold has gone
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "aud",
    "line_items[0][price_data][unit_amount]": String(Math.round(chargeOf(b) * 100)),
    "line_items[0][price_data][product_data][name]": `${full ? "Full payment" : "Booking fee"}: ${b.serviceName}`,
    "line_items[0][price_data][product_data][description]": `${b.date} ${b.time}. Ref ${b.ref}.${full ? "" : " Comes off your service price."}`,
    customer_email: b.email,
    client_reference_id: b.ref,
    "metadata[ref]": b.ref,
    "payment_intent_data[metadata][ref]": b.ref,
    success_url: `${manageUrl}&paid=1`,
    cancel_url: manageUrl,
    expires_at: String(Math.floor(Date.now() / 1000) + policy.holdMinutes * 60),
  }, `checkout-${b.ref}`);
  return { sessionId: s.id, url: s.url! };
}

/** A checkout for money the studio asks for in person: the client scans it or opens the link. */
export async function createBalanceCheckout(b: Booking, cents: number, manageUrl: string): Promise<{ sessionId: string; url: string }> {
  if (paymentMode() === "test") {
    const sessionId = `test_link_${b.ref}_${randomBytes(6).toString("hex")}`;
    return { sessionId, url: `${new URL(manageUrl).origin}/pay/test?ref=${b.ref}&t=${b.token}&r=${sessionId}` };
  }
  const s = await stripe<Session>("checkout/sessions", {
    mode: "payment",
    "payment_method_types[0]": "card",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "aud",
    "line_items[0][price_data][unit_amount]": String(cents),
    "line_items[0][price_data][product_data][name]": `Payment: ${b.serviceName}`,
    "line_items[0][price_data][product_data][description]": `${b.date} ${b.time}. Ref ${b.ref}.`,
    ...(b.email && { customer_email: b.email }),
    client_reference_id: b.ref,
    "metadata[ref]": b.ref,
    "metadata[kind]": "balance",
    "payment_intent_data[metadata][ref]": b.ref,
    success_url: `${manageUrl}&paid=1`,
    cancel_url: manageUrl,
    expires_at: String(Math.floor(Date.now() / 1000) + 23 * 3600), // Stripe allows at most a day
  });
  return { sessionId: s.id, url: s.url! };
}

/** Where a checkout stands. In test mode only the pretend pay page can mark it paid. */
export async function checkoutState(sessionId: string): Promise<{ paid: boolean; paymentIntent?: string; cents?: number }> {
  if (sessionId.startsWith("test_")) return { paid: false };
  const s = await stripe<Session>(`checkout/sessions/${encodeURIComponent(sessionId)}`);
  return { paid: s.payment_status === "paid", paymentIntent: s.payment_intent ?? undefined, cents: s.amount_total };
}

/** Close an unpaid checkout so it can no longer be paid. Throws if it is already complete. */
export async function expireCheckout(sessionId: string) {
  if (sessionId.startsWith("test_")) return;
  const path = `checkout/sessions/${encodeURIComponent(sessionId)}`;
  try { await stripe(`${path}/expire`, {}); }
  catch (e) { if ((await stripe<Session>(path)).status !== "expired") throw e; } // already closed is fine
}

/**
 * Make the total returned to the card equal `targetCents`. Stripe's own list of refunds is checked first, so a
 * retry after a lost reply can never refund the same money twice.
 */
export async function refundTo(paymentIntent: string, ref: string, targetCents: number, attempt = "") {
  if (paymentIntent.startsWith("test_")) return;
  const list = await stripe<{ data: { amount: number; status: string }[] }>(`refunds?payment_intent=${encodeURIComponent(paymentIntent)}&limit=100`);
  const done = list.data.filter((r) => r.status !== "failed" && r.status !== "canceled").reduce((n, r) => n + r.amount, 0);
  if (done >= targetCents) return;
  try {
    await stripe("refunds", { payment_intent: paymentIntent, amount: String(targetCents - done), "metadata[ref]": ref }, `refund-${paymentIntent}-${done}-${targetCents}${attempt}`);
  } catch (e) { if ((e as { code?: string }).code !== "charge_already_refunded") throw e; }
}

/** Stripe-Signature check: HMAC-SHA256 of "timestamp.body", five minute tolerance. */
export function verifyWebhook(body: string, header: string, secret: string, now = Date.now()) {
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  if (!t || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${body}`).digest("hex"));
  return parts.some(([k, v]) => k === "v1" && v.length === expected.length && timingSafeEqual(Buffer.from(v), expected));
}
