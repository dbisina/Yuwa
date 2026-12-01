import { NextResponse } from "next/server";
import { findVariant } from "@/content/services";
import { addDays, daysFor, nowLocal } from "@/lib/booking-core";
import { releaseStale, siteOrigin } from "@/lib/bookings";
import { getContent } from "@/lib/content";
import { diary } from "@/lib/staff";
import { bookingsInRange } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/availability?service=ID  ->  { days: { "YYYY-MM-DD": ["09:00", ...] } } for the booking horizon. */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("service"));
  const { services, settings } = await getContent();
  const v = findVariant(services.collections, id);
  if (!v) return NextResponse.json({ message: "Unknown service." }, { status: 400 });
  await releaseStale(await siteOrigin(req));
  const now = nowLocal();
  const bookings = await bookingsInRange(now.date, addDays(now.date, settings.horizonDays));
  return NextResponse.json({ today: now.date, horizon: settings.horizonDays, mins: v.mins, days: daysFor(await diary(settings), v.mins, v.collection.slug, bookings, now) });
}
