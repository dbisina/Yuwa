"use client";
import Link from "next/link";
import { useState } from "react";

export default function TestPay({ bookingRef, token, request }: { bookingRef: string; token: string; request?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const back = `/manage/${bookingRef}?t=${token}`;
  async function pay() {
    setBusy(true); setErr("");
    const r = await fetch("/api/pay/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: bookingRef, t: token, r: request }) }).catch(() => null);
    if (r?.ok) window.location.assign(`${back}&paid=1`);
    else { setErr((await r?.json().catch(() => null))?.message ?? "Could not reach the server."); setBusy(false); }
  }
  return (
    <div className="mt-8 flex flex-wrap items-center gap-4">
      <button onClick={pay} disabled={busy} className="label press min-h-14 rounded-full bg-rose px-8 text-white disabled:opacity-50">{busy ? "Working…" : "Simulate successful payment"}</button>
      <Link href={back} className="label link-u pb-1">Go back without paying</Link>
      {err && <p role="alert" className="w-full text-rose">{err}</p>}
    </div>
  );
}
