// Everything shown to the public, for the mobile app.
import { NextResponse } from "next/server";
import { getContent } from "@/lib/content";

export const dynamic = "force-dynamic";
export const GET = async () => NextResponse.json(await getContent(), { headers: { "Cache-Control": "no-store" } });
