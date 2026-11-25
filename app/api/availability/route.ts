import { NextResponse } from "next/server";
import { bookingConfig as cfg } from "@/content/booking";
import { findVariant } from "@/content/services";
import { addDays, isDate, nowLocal, slotsFor } from "@/lib/booking-core";
import { listBookings } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/availability?service=ID  ->  { days: { "YYYY-MM-DD": ["09:00", ...] } } for the booking horizon. */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("service"));
  const v = findVariant(id);
  if (!v) return NextResponse.json({ message: "Unknown service." }, { status: 400 });
  const existing = await listBookings();
  const now = nowLocal();
  const days: Record<string, string[]> = {};
  for (let i = 0; i <= cfg.horizonDays; i++) {
    const d = addDays(now.date, i);
    const s = slotsFor(d, v.mins, existing, now);
    if (s.length) days[d] = s;
  }
  return NextResponse.json({ today: now.date, horizon: cfg.horizonDays, mins: v.mins, days });
}
