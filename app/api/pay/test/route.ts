// Pretend payment for local development. Refuses unless payments are in test mode.
import { NextResponse } from "next/server";
import { findOwned, markPaid, recordCardPayment, siteOrigin } from "@/lib/bookings";
import { paymentMode } from "@/lib/payments";

export async function POST(req: Request) {
  if (paymentMode() !== "test") return NextResponse.json({ message: "Not available." }, { status: 404 });
  const body = await req.json().catch(() => null);
  const b = body && (await findOwned(String(body.ref), String(body.t)));
  if (b && body.r) { // a payment link made by the studio
    if (b.request?.id !== body.r) return NextResponse.json({ message: "This payment link is no longer open." }, { status: 409 });
    await recordCardPayment(b.ref, b.request!.id, `test_${b.request!.id}`, b.request!.cents);
    return NextResponse.json({ ok: true });
  }
  if (!b || b.status !== "pending") return NextResponse.json({ message: "This booking is no longer waiting for payment." }, { status: 409 });
  await markPaid(b.ref, `test_${b.ref}`, await siteOrigin(req));
  return NextResponse.json({ ok: true });
}
