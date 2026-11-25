import { NextResponse } from "next/server";
import { bookingConfig as cfg } from "@/content/booking";
import { findVariant } from "@/content/services";
import { daysFor, nowLocal } from "@/lib/booking-core";
import { releaseStale, siteOrigin } from "@/lib/bookings";
import { listBookings } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/availability?service=ID  ->  { days: { "YYYY-MM-DD": ["09:00", ...] } } for the booking horizon. */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("service"));
  const v = findVariant(id);
  if (!v) return NextResponse.json({ message: "Unknown service." }, { status: 400 });
  await releaseStale(siteOrigin(req));
  const now = nowLocal();
  return NextResponse.json({ today: now.date, horizon: cfg.horizonDays, mins: v.mins, days: daysFor(v.mins, await listBookings(), now) });
}
