import { NextResponse } from "next/server";
import { send } from "@/lib/email";
import { addEnquiry } from "@/lib/store";

// Saved to the CRM inbox; also emailed to the owner when email is switched on.
const recent = new Map<string, number[]>();
const tooMany = (ip: string) => {
  const list = (recent.get(ip) ?? []).filter((t) => t > Date.now() - 600_000);
  recent.set(ip, [...list, Date.now()]);
  return list.length >= 5;
};

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.name !== "string" || typeof b.email !== "string" || typeof b.message !== "string")
    return NextResponse.json({ message: "Please complete every field." }, { status: 400 });
  if (b.company) return NextResponse.json({ message: "Thank you." }); // honeypot
  const name = b.name.trim(), email = b.email.trim(), message = b.message.trim();
  if (!name || !message || !/^\S+@\S+\.\S+$/.test(email) || email.length > 200 || message.length > 4000 || name.length > 200)
    return NextResponse.json({ message: "Please check your details." }, { status: 400 });
  if (tooMany(req.headers.get("x-forwarded-for") ?? "local"))
    return NextResponse.json({ message: "That's a few messages in a row. Please try again later." }, { status: 429 });

  await addEnquiry({ name, email, message });
  await send(process.env.CONTACT_TO ?? "", `Website enquiry from ${name}`, message, email);
  return NextResponse.json({ message: "Thank you. We will be in touch soon." });
}
