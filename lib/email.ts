import { site as defaults } from "@/content/site";
import { chargeOf, type Booking } from "./booking-core";

export async function send(to: string, subject: string, text: string, replyTo?: string, idempotencyKey?: string) {
  const key = process.env.RESEND_API_KEY; if (!key || !to) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }) },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({ from: process.env.CONTACT_FROM ?? "Yuwa Hair World <onboarding@resend.dev>", to, subject, text, ...(replyTo && { reply_to: replyTo }) }),
  }).catch(() => null);
  return !!r?.ok;
}

export function moneyLine(b: Booking) {
  const what = chargeOf(b) > b.fee ? "Payment" : "Booking fee";
  const back = b.refunded ?? 0;
  if (b.payment === "paid") return `${what} received: $${chargeOf(b) - back}${chargeOf(b) > b.fee ? "" : " (comes off your price)"}.`;
  if (b.payment === "refunded") return `$${back} refunded to your card.`;
  if (b.payment === "kept") return `The $${b.fee} booking fee is kept as the cancellation fee.${back ? ` $${back} was refunded to your card.` : ""}`;
  if (b.payment === "refund_failed") return `Your $${(b.refundTarget ?? chargeOf(b)) - back} refund is still being processed. Yuwa will follow up.`;
  return "";
}

/** Tell the customer and the owner. Returns true if the customer's copy was sent. */
export async function notify(b: Booking, what: "confirmed" | "rescheduled" | "cancelled", manageUrl?: string) {
  const summary = `${b.serviceName}\n${b.date} at ${b.time} (${defaults.city} time)\nRef ${b.ref}`;
  const money = moneyLine(b);
  const manage = manageUrl && what !== "cancelled" ? `\n\nCancel or reschedule (keep this link private):\n${manageUrl}` : "";
  const owner = process.env.CONTACT_TO;
  const [sent] = await Promise.all([
    b.email ? send(b.email, `Your Yuwa booking ${b.ref} is ${what}`, `Hi ${b.name},\n\nYour appointment is ${what}.\n\n${summary}\n${money}${manage}\n\nYuwa Hair World`) : Promise.resolve(false),
    owner ? send(owner, `Booking ${what} ${b.ref}: ${b.name}`, `${summary}\n${money}\n\n${b.name}\n${b.email}\n${b.phone}\nExtension colour: ${b.extensionColour || "-"}\nNotes: ${b.notes || "-"}`, b.email || undefined) : Promise.resolve(false),
  ]);
  return sent;
}
