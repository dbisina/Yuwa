import { site } from "@/content/site";
import type { Booking } from "./booking-core";

async function send(to: string, subject: string, text: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY; if (!key) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.CONTACT_FROM ?? "Yuwa Hair World <onboarding@resend.dev>", to, subject, text, ...(replyTo && { reply_to: replyTo }) }),
  }).catch(() => null);
  return !!r?.ok;
}

/** Tell the customer and the owner. Returns true if the customer's copy was sent. */
export async function notify(b: Booking, what: "confirmed" | "rescheduled" | "cancelled", manageUrl?: string) {
  const summary = `${b.serviceName}\n${b.date} at ${b.time} (${site.city} time)\nRef ${b.ref}`;
  const money =
    b.payment === "paid" ? `Booking fee paid: $${b.fee} (comes off your price).`
    : b.payment === "refunded" ? `Booking fee of $${b.fee} refunded.`
    : b.payment === "kept" ? `Booking fee of $${b.fee} kept as the cancellation fee.`
    : b.payment === "refund_failed" ? `Your $${b.fee} refund is still being processed. Yuwa will follow up.`
    : "";
  const manage = manageUrl && what !== "cancelled" ? `\n\nCancel or reschedule (keep this link private):\n${manageUrl}` : "";
  const owner = process.env.CONTACT_TO;
  const [sent] = await Promise.all([
    send(b.email, `Your Yuwa booking ${b.ref} is ${what}`, `Hi ${b.name},\n\nYour appointment is ${what}.\n\n${summary}\n${money}${manage}\n\nYuwa Hair World`),
    owner ? send(owner, `Booking ${what} ${b.ref}: ${b.name}`, `${summary}\n${money}\n\n${b.name}\n${b.email}\n${b.phone}\nExtension colour: ${b.extensionColour || "-"}\nNotes: ${b.notes || "-"}`, b.email) : Promise.resolve(false),
  ]);
  return sent;
}
