import { NextResponse } from "next/server";
import { findVariant } from "@/content/services";
import { site } from "@/content/site";
import { isDate, nowLocal, slotsFor, type Booking } from "@/lib/booking-core";
import { insertBooking, newRef } from "@/lib/store";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function email(to: string, subject: string, text: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY; if (!key) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.CONTACT_FROM ?? "Yuwa Hair World <onboarding@resend.dev>", to, subject, text, ...(replyTo && { reply_to: replyTo }) }),
  }).catch(() => null);
  return !!r?.ok;
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ message: "Invalid request." }, { status: 400 });
  if (b.company) return NextResponse.json({ ref: "YW-000000" }); // honeypot

  const v = findVariant(Number(b.serviceId));
  const date = b.date, time = clean(b.time, 5);
  const name = clean(b.name, 120), mail = clean(b.email, 200), phone = clean(b.phone, 40);
  if (!v) return NextResponse.json({ message: "Please choose a service." }, { status: 400 });
  if (!isDate(date) || !/^\d{2}:\d{2}$/.test(time)) return NextResponse.json({ message: "Please choose a date and time." }, { status: 400 });
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(mail) || phone.replace(/\D/g, "").length < 8)
    return NextResponse.json({ message: "Please enter your name, a valid email and a phone number." }, { status: 400 });

  const res = await insertBooking((existing) => {
    if (!slotsFor(date, v.mins, existing, nowLocal()).includes(time)) return { error: "That time was just taken. Please pick another." };
    const booking: Booking = {
      ref: newRef(), serviceId: v.id, serviceName: `${v.collection.title}: ${v.name}`, mins: v.mins, price: v.price, date, time,
      name, email: mail, phone, notes: clean(b.notes, 1000), extensionColour: clean(b.extensionColour, 120),
      status: "confirmed", createdAt: new Date().toISOString(),
    };
    return booking;
  });
  if ("error" in res) return NextResponse.json({ message: res.error }, { status: 409 });

  const summary = `${res.serviceName}\n${res.date} at ${res.time} (${site.city} time)\nRef ${res.ref}`;
  const owner = process.env.CONTACT_TO;
  const sent = await Promise.all([
    email(mail, `Your Yuwa booking ${res.ref}`, `Hi ${name},\n\nYour appointment is confirmed.\n\n${summary}\n\nIf you need to change anything, reply to this email.\n\nYuwa Hair World`),
    owner ? email(owner, `New booking ${res.ref}: ${name}`, `${summary}\n\n${name}\n${mail}\n${phone}\nExtension colour: ${res.extensionColour || "-"}\nNotes: ${res.notes || "-"}`, mail) : Promise.resolve(false),
  ]);
  return NextResponse.json({ ref: res.ref, emailed: sent[0] });
}
