import { NextResponse } from "next/server";
import { cancel, releaseStale, retryRefund, siteOrigin } from "@/lib/bookings";
import { listBookings } from "@/lib/store";

export const dynamic = "force-dynamic";
const ok = (req: Request) => {
  const t = process.env.ADMIN_TOKEN;
  return !!t && req.headers.get("authorization") === `Bearer ${t}`;
};
const denied = () => NextResponse.json({ message: "Unauthorised" }, { status: 401 });

export async function GET(req: Request) {
  if (!ok(req)) return denied();
  await releaseStale(siteOrigin(req));
  const bookings = (await listBookings())
    .map(({ token, checkoutUrl, sessionId, ...b }) => b) // customer secrets stay on the server
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return NextResponse.json({ bookings });
}

/** DELETE ?ref=..&refund=0|1 cancels. POST ?ref=.. retries a failed refund. */
export async function DELETE(req: Request) {
  if (!ok(req)) return denied();
  const q = new URL(req.url).searchParams;
  const r = await cancel(q.get("ref") ?? "", "studio", { refundFee: q.get("refund") !== "0" });
  return r.ok ? NextResponse.json({ ok: true, payment: r.booking.payment }) : NextResponse.json({ message: r.message }, { status: r.status });
}
export async function POST(req: Request) {
  if (!ok(req)) return denied();
  const r = await retryRefund(new URL(req.url).searchParams.get("ref") ?? "");
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ message: r.message }, { status: r.status });
}
