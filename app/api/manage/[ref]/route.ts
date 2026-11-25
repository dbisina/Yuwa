// Customer self-service for one booking. The secret key travels in the x-booking-token header.
import { NextResponse } from "next/server";
import { daysFor, isDate, nowLocal } from "@/lib/booking-core";
import { cancel, findOwned, publicView, releaseStale, reschedule, settle, siteOrigin } from "@/lib/bookings";
import { listBookings } from "@/lib/store";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ ref: string }> };
const json = (data: object, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const notFound = () => json({ message: "We couldn't find that booking. Check your private link." }, 404);
const owned = async (req: Request, ctx: Ctx) => findOwned((await ctx.params).ref, req.headers.get("x-booking-token"));

/** The booking. With ?slots=1, also the times it could move to. */
export async function GET(req: Request, ctx: Ctx) {
  let b = await owned(req, ctx);
  if (!b) return notFound();
  const origin = siteOrigin(req);
  await settle(b, origin);
  await releaseStale(origin);
  b = (await owned(req, ctx))!;
  const view = publicView(b);
  if (!new URL(req.url).searchParams.has("slots") || !view.canReschedule) return json({ booking: view });
  const others = (await listBookings()).filter((x) => x.ref !== b.ref);
  const now = nowLocal();
  const days = daysFor(b.mins, others, now);
  if (days[b.date]) days[b.date] = days[b.date].filter((t) => t !== b.time);
  if (days[b.date]?.length === 0) delete days[b.date];
  return json({ booking: view, days });
}

export async function POST(req: Request, ctx: Ctx) {
  const b = await owned(req, ctx);
  if (!b) return notFound();
  const body = await req.json().catch(() => null);
  const origin = siteOrigin(req);
  await settle(b, origin);

  if (body?.action === "cancel") {
    const r = await cancel(b.ref, "customer", { expectRefund: body.expectRefund === true });
    return r.ok ? json({ booking: publicView(r.booking) }) : json({ message: r.message }, r.status);
  }
  if (body?.action === "reschedule") {
    if (!isDate(body.date) || !/^\d{2}:\d{2}$/.test(body.time ?? "")) return json({ message: "Please choose a date and time." }, 400);
    await releaseStale(origin);
    const r = await reschedule(b.ref, body.date, body.time, origin);
    return r.ok ? json({ booking: publicView(r.booking) }) : json({ message: r.message }, r.status);
  }
  return json({ message: "Unknown action." }, 400);
}
