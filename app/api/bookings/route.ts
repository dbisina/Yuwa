import { NextResponse } from "next/server";
import { isDate, isTime } from "@/lib/booking-core";
import { createBooking, siteOrigin } from "@/lib/bookings";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const fail = (message: string, status = 400) => NextResponse.json({ message }, { status });

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b) return fail("Invalid request.");
  if (b.company) return NextResponse.json({ ref: "YW-000000" }); // honeypot

  const date = b.date, time = clean(b.time, 5);
  const name = clean(b.name, 120), email = clean(b.email, 200), phone = clean(b.phone, 40);
  if (!isDate(date) || !isTime(time)) return fail("Please choose a date and time.");
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || phone.replace(/\D/g, "").length < 8)
    return fail("Please enter your name, a valid email and a phone number.");
  if (b.agreed !== true) return fail("Please accept the terms, privacy policy and fee rules.");

  const r = await createBooking({
    serviceId: Number(b.serviceId), date, time, name, email, phone, payFull: b.payFull === true,
    notes: clean(b.notes, 1000), extensionColour: clean(b.extensionColour, 120),
  }, await siteOrigin(req));
  if (!r.ok) return fail(r.message, r.status);
  const { booking } = r;
  return NextResponse.json({ ref: booking.ref, token: booking.token, status: booking.status, fee: booking.fee, charge: booking.charge, checkoutUrl: r.checkoutUrl, emailed: r.emailed });
}
