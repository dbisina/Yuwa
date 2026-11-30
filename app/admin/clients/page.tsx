"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/components/crm/Shell";
import { api, Button, Card, Empty, Field, input, Loading, money, shortDate, Title, useAction, useApi } from "@/components/crm/ui";
import type { Client } from "@/lib/store";

type Summary = Client & { visits: number; noShows: number; next: string | null; last: string | null; spentCents: number | null };

export default function Clients() {
  const me = useMe();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", email: "" });
  const { data, error } = useApi<{ clients: Summary[] }>(`clients?q=${encodeURIComponent(q)}`);
  const act = useAction();
  const add = (e: React.FormEvent) => { e.preventDefault(); act.run(async () => { const r = await api<{ id: string }>("clients", "POST", f); router.push(`/admin/clients/${r.id}`); }); };
  return (
    <>
      <Title sub={data && `${data.clients.length} ${data.clients.length === 1 ? "person" : "people"}`}
        actions={me.role === "owner" && <Button onClick={() => setAdding(!adding)}>{adding ? "Close" : "Add client"}</Button>}>Clients</Title>
      {adding && (
        <Card title="New client">
          <form onSubmit={add} className="grid items-end gap-3 md:grid-cols-4">
            <Field label="Name"><input required className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Mobile"><input type="tel" className={input} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Email"><input type="email" className={input} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Button type="submit" disabled={act.busy}>Save</Button>
          </form>
          {act.note}
        </Card>
      )}
      <input aria-label="Search clients" className={input} placeholder="Search by name, mobile, email or tag" value={q} onChange={(e) => setQ(e.target.value)} />
      {!data ? <Loading error={error} /> : data.clients.length === 0 ? <Empty>{q ? "No one matches." : "Clients appear here after their first booking."}</Empty> : (
        <Card>
          <ul className="divide-y hair">
            {data.clients.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/clients/${c.id}`} className="grid gap-1 rounded-xl px-2 py-3 hover:bg-blush sm:grid-cols-[1fr_auto] sm:items-center">
                  <span><span className="font-semibold">{c.name}</span>{c.tags && <span className="ml-2 rounded-full bg-butter px-2 py-0.5 text-xs font-bold">{c.tags}</span>}<span className="block text-sm text-muted">{[c.phone, c.email].filter(Boolean).join(" · ") || "No contact details"}</span></span>
                  <span className="text-sm sm:text-right">{c.visits} {c.visits === 1 ? "booking" : "bookings"}{c.noShows ? ` · ${c.noShows} no-show` : ""}{c.spentCents !== null ? ` · ${money(c.spentCents)}` : ""}
                    <span className="block text-muted">{c.next ? `Next ${shortDate(c.next)}` : c.last ? `Last ${shortDate(c.last)}` : "No dates yet"}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
