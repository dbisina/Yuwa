// Stripe tells us about payments here, even if the customer closes the page. Set STRIPE_WEBHOOK_SECRET.
import { NextResponse } from "next/server";
import { markPaid, siteOrigin } from "@/lib/bookings";
import { verifyWebhook } from "@/lib/payments";
import { mutate } from "@/lib/store";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const body = await req.text();
  if (!secret || !verifyWebhook(body, req.headers.get("stripe-signature") ?? "", secret))
    return NextResponse.json({ message: "Bad signature" }, { status: 400 });

  const event = JSON.parse(body);
  const session = event.data?.object;
  const ref: string | undefined = session?.metadata?.ref;
  if (ref && event.type === "checkout.session.completed" && session.payment_status === "paid")
    await markPaid(ref, session.payment_intent, siteOrigin(req));
  if (ref && event.type === "checkout.session.expired")
    await mutate((all) => {
      const b = all.find((x) => x.ref === ref && x.sessionId === session.id);
      if (b?.status === "pending") { b.status = "expired"; delete b.checkoutUrl; }
    });
  return NextResponse.json({ received: true });
}
