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
  async function cancel(ref: string) {
    if (!confirm(`Cancel ${ref}?`)) return;
    await fetch(`/api/admin/bookings?ref=${ref}`, { method: "DELETE", headers: h() }); load();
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
            <li key={b.ref} className={`grid gap-2 py-4 md:grid-cols-[9rem_1fr_auto] ${b.status === "cancelled" ? "opacity-40" : ""}`}>
              <div><p className="label">{b.date}</p><p>{b.time} · {b.mins}m</p></div>
              <div><p className="font-medium">{b.serviceName}</p><p className="text-sm text-muted">{b.name} · {b.phone} · {b.email}</p>{(b.extensionColour || b.notes) && <p className="text-sm">{b.extensionColour} {b.notes}</p>}</div>
              <div className="label flex items-center gap-4">{b.ref}{b.status === "confirmed" ? <button onClick={() => cancel(b.ref)} className="link-u text-rose">Cancel</button> : <span>Cancelled</span>}</div>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
