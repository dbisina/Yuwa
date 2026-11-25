import { NextResponse } from "next/server";

// Sends via Resend when RESEND_API_KEY and CONTACT_TO are set. Otherwise it refuses honestly rather than pretending to send.
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.name !== "string" || typeof b.email !== "string" || typeof b.message !== "string")
    return NextResponse.json({ message: "Please complete every field." }, { status: 400 });
  if (b.company) return NextResponse.json({ message: "Thank you." }); // honeypot
  if (!/^\S+@\S+\.\S+$/.test(b.email) || b.message.length > 4000 || b.name.length > 200)
    return NextResponse.json({ message: "Please check your details." }, { status: 400 });

  const key = process.env.RESEND_API_KEY, to = process.env.CONTACT_TO;
  if (!key || !to)
    return NextResponse.json({ message: "Messaging is not switched on yet. Please book a free consultation instead." }, { status: 503 });

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.CONTACT_FROM ?? "Yuwa Website <onboarding@resend.dev>", to, reply_to: b.email, subject: `Website enquiry from ${b.name}`, text: b.message }),
  });
  return r.ok ? NextResponse.json({ message: "Thank you. We will be in touch soon." }) : NextResponse.json({ message: "We could not send that. Please try again shortly." }, { status: 502 });
}
