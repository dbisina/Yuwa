import { NextResponse } from "next/server";
import { feeFor, policy } from "@/content/policy";
import { findVariant } from "@/content/services";
import { isDate, nowLocal, slotsFor, type Booking } from "@/lib/booking-core";
import { manageUrl, releaseStale, siteOrigin } from "@/lib/bookings";
import { notify } from "@/lib/email";
import { createCheckout, expireCheckout, paymentMode } from "@/lib/payments";
import { mutate, newRef, newToken } from "@/lib/store";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const fail = (message: string, status = 400) => NextResponse.json({ message }, { status });

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b) return fail("Invalid request.");
  if (b.company) return NextResponse.json({ ref: "YW-000000" }); // honeypot

  const v = findVariant(Number(b.serviceId));
  const date = b.date, time = clean(b.time, 5);
  const name = clean(b.name, 120), mail = clean(b.email, 200), phone = clean(b.phone, 40);
  if (!v) return fail("Please choose a service.");
  if (!isDate(date) || !/^\d{2}:\d{2}$/.test(time)) return fail("Please choose a date and time.");
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(mail) || phone.replace(/\D/g, "").length < 8)
    return fail("Please enter your name, a valid email and a phone number.");
  if (b.agreed !== true) return fail("Please accept the terms, privacy policy and fee rules.");

  const fee = feeFor(v.price);
  if (fee > 0 && paymentMode() === "off") return fail("Online payment isn't switched on yet. Please contact Yuwa to book.", 503);

  const origin = siteOrigin(req);
  await releaseStale(origin);

  const res = await mutate((all) => {
    // One unpaid hold per customer: starting again drops the previous one.
    // Both email and mobile must match, so knowing someone's email isn't enough to drop their hold.
    const digits = (p: string) => p.replace(/\D/g, "");
    const mine = all.filter((x) => x.status === "pending" && x.email.toLowerCase() === mail.toLowerCase() && digits(x.phone) === digits(phone));
    if (!slotsFor(date, v.mins, all.filter((x) => !mine.includes(x)), nowLocal()).includes(time)) return { error: "That time was just taken. Please pick another." };
    const superseded = mine.map((x) => { x.status = "expired"; delete x.checkoutUrl; return x.sessionId; });
    const booking: Booking = {
      ref: newRef(), serviceId: v.id, serviceName: `${v.collection.title}: ${v.name}`, mins: v.mins, price: v.price, date, time,
      name, email: mail, phone, notes: clean(b.notes, 1000), extensionColour: clean(b.extensionColour, 120),
      status: fee ? "pending" : "confirmed", createdAt: new Date().toISOString(), token: newToken(),
      fee, payment: fee ? "due" : "none", rescheduled: 0, termsVersion: policy.version, agreedAt: new Date().toISOString(),
      ...(fee && { holdUntil: new Date(Date.now() + (policy.holdMinutes + 2) * 60000).toISOString() }),
    };
    all.push(booking);
    return { booking, superseded };
  });
  if ("error" in res) return fail(res.error!, 409);
  const { booking } = res;
  await Promise.all(res.superseded.map((id) => id && expireCheckout(id).catch(() => {}))); // a late payment is refunded anyway

  const link = manageUrl(origin, booking);
  if (!fee) {
    const emailed = await notify(booking, "confirmed", link);
    return NextResponse.json({ ref: booking.ref, token: booking.token, status: booking.status, fee, emailed });
  }
  try {
    const checkout = await createCheckout(booking, link);
    await mutate((all) => { const x = all.find((y) => y.ref === booking.ref)!; x.sessionId = checkout.sessionId; x.checkoutUrl = checkout.url; });
    return NextResponse.json({ ref: booking.ref, token: booking.token, status: booking.status, fee, checkoutUrl: checkout.url, emailed: false });
  } catch (e) {
    console.error(e);
    await mutate((all) => { all.find((y) => y.ref === booking.ref)!.status = "expired"; });
    return fail("We couldn't start the payment. Nothing was charged. Please try again.", 502);
  }
}
