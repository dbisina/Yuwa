"use client";
import { useState } from "react";
import type { Booking } from "@/lib/booking-core";

// Minimal owner view. Set ADMIN_TOKEN in the environment; enter it here. Not linked from the public site.
export default function Admin() {
  const [token, setToken] = useState("");
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [err, setErr] = useState("");
  const h = () => ({ Authorization: `Bearer ${token}` });
  async function load() {
    const r = await fetch("/api/admin/bookings", { headers: h() });
    if (!r.ok) { setErr("Wrong token, or ADMIN_TOKEN is not set on the server."); setRows(null); return; }
    setErr(""); setRows((await r.json()).bookings);
  }
  async function change(ref: string, method: "DELETE" | "POST", refund = true, question = "") {
    if (question && !confirm(question)) return;
    const r = await fetch(`/api/admin/bookings?ref=${ref}&refund=${refund ? 1 : 0}`, { method, headers: h() });
    await load();
    if (!r.ok) setErr((await r.json()).message);
  }
  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-36">
      <meta name="robots" content="noindex" />
      <h1 className="display text-6xl">Bookings</h1>
      <div className="mt-8 flex gap-3">
        <input type="password" placeholder="Admin token" value={token} onChange={(e) => setToken(e.target.value)} className="min-h-12 flex-1 border-b border-ink/40 bg-transparent" />
        <button onClick={load} className="label min-h-12 bg-ink px-6 text-porcelain">Load</button>
      </div>
      {err && <p className="mt-4 text-rose">{err}</p>}
      {rows && (rows.length === 0 ? <p className="mt-10 text-muted">No bookings yet.</p> : (
        <ul className="mt-10 divide-y hair border-y hair">
          {rows.map((b) => (
            <li key={b.ref} className={`grid gap-2 py-4 md:grid-cols-[9rem_1fr_auto] ${b.status === "cancelled" || b.status === "expired" ? "opacity-50" : ""}`}>
              <div><p className="label">{b.date}</p><p>{b.time} · {b.mins}m</p></div>
              <div><p className="font-medium">{b.serviceName}</p><p className="text-sm text-muted">{b.name} · {b.phone} · {b.email}</p>{(b.extensionColour || b.notes) && <p className="text-sm">{b.extensionColour} {b.notes}</p>}</div>
              <div className="label flex flex-wrap items-center gap-4">
                <span>{b.ref}</span><span>{b.status}{b.fee ? ` · $${b.fee} ${b.payment?.replace("_", " ")}` : ""}</span>
                {(b.status === "confirmed" || b.status === "pending") && (b.payment === "paid" ? (
                  <>
                    <button onClick={() => change(b.ref, "DELETE", true, `Cancel ${b.ref} and refund $${b.fee}?`)} className="link-u text-rose">Cancel + refund</button>
                    <button onClick={() => change(b.ref, "DELETE", false, `Cancel ${b.ref} and KEEP the $${b.fee} fee? Only for no-shows or late cancellations.`)} className="link-u">Cancel, keep fee</button>
                  </>
                ) : <button onClick={() => change(b.ref, "DELETE", false, `Cancel ${b.ref}?`)} className="link-u text-rose">Cancel</button>)}
                {b.payment === "refund_failed" && <button onClick={() => change(b.ref, "POST")} className="link-u text-rose">Retry refund</button>}
              </div>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
