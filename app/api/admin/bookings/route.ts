import { NextResponse } from "next/server";
import { cancelBooking, listBookings } from "@/lib/store";

export const dynamic = "force-dynamic";
const ok = (req: Request) => {
  const t = process.env.ADMIN_TOKEN;
  return !!t && req.headers.get("authorization") === `Bearer ${t}`;
};

export async function GET(req: Request) {
  if (!ok(req)) return NextResponse.json({ message: "Unauthorised" }, { status: 401 });
  return NextResponse.json({ bookings: (await listBookings()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) });
}
export async function DELETE(req: Request) {
  if (!ok(req)) return NextResponse.json({ message: "Unauthorised" }, { status: 401 });
  const ref = new URL(req.url).searchParams.get("ref") ?? "";
  return (await cancelBooking(ref)) ? NextResponse.json({ ok: true }) : NextResponse.json({ message: "Not found" }, { status: 404 });
}
