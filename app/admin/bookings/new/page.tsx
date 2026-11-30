"use client";
// Bookings the studio takes itself: phone calls, walk-ins, regulars.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/components/crm/Shell";
import { api, Button, Card, Check, Field, input, Loading, shortDate, Title, useAction, useApi, type Options } from "@/components/crm/ui";
import type { Client } from "@/lib/store";

export default function NewBooking() {
  const me = useMe();
  const router = useRouter();
  const { data: options, error } = useApi<Options>("options");
  const clients = useApi<{ clients: Client[] }>("clients");
  const { busy, run, note, error: failed } = useAction();
  const [f, setF] = useState({ serviceId: "", date: "", time: "", staffId: "", name: "", email: "", phone: "", extensionColour: "", notes: "" });
  const [force, setForce] = useState(false);
  const [days, setDays] = useState<Record<string, string[]>>({});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  // Open times as the website would offer them. Any other time can still be typed in.
  useEffect(() => {
    setDays({});
    if (!f.serviceId) return;
    let current = true;
    fetch(`/api/availability?service=${f.serviceId}`).then((r) => r.json()).then((a) => current && setDays(a.days ?? {})).catch(() => {});
    return () => { current = false; };
  }, [f.serviceId]);

  if (!options) return <Loading error={error} />;

  const pick = (id: string) => {
    const c = clients.data?.clients.find((x) => x.id === id);
    setF((x) => ({ ...x, name: c?.name ?? "", email: c?.email ?? "", phone: c?.phone ?? "" }));
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const r = await api<{ booking: { ref: string } }>("bookings", "POST", { ...f, serviceId: Number(f.serviceId), force });
      router.push(`/admin/bookings/${r.booking.ref}`);
    });
  };

  return (
    <>
      <Title sub="No online payment is taken. Record what the client pays on the booking.">New booking</Title>
      <form onSubmit={submit} className="space-y-5">
        <Card title="Appointment">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Service" className="md:col-span-2"><select required className={input} value={f.serviceId} onChange={set("serviceId")}>
              <option value="">Choose a service</option>
              {options.services.map((c) => <optgroup key={c.slug} label={c.title}>{c.variants.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.mins} min · {v.price === null ? "price at appointment" : `$${v.price}`}</option>)}</optgroup>)}
            </select></Field>
            {me.role === "owner" && <Field label="Stylist" help="Leave on automatic to give it to whoever is free."><select className={input} value={f.staffId} onChange={set("staffId")}><option value="">Automatic</option>{options.staff.filter((s) => s.active && s.bookable).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
            <Field label="Date"><input required type="date" className={input} value={f.date} onChange={set("date")} /></Field>
            <Field label="Start time"><input required type="time" className={input} value={f.time} onChange={set("time")} /></Field>
          </div>
          {f.date && days[f.date] && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-semibold">Open online on {shortDate(f.date)}</p>
              <div className="flex flex-wrap gap-2">{days[f.date].map((t) => <Button key={t} small tone={f.time === t ? "dark" : "ghost"} onClick={() => setF({ ...f, time: t })}>{t}</Button>)}</div>
            </div>
          )}
        </Card>
        <Card title="Client">
          <div className="grid gap-4 md:grid-cols-2">
            {!!clients.data?.clients.length && <Field label="Returning client" className="md:col-span-2"><select className={input} defaultValue="" onChange={(e) => pick(e.target.value)}><option value="">Someone new</option>{clients.data.clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}</select></Field>}
            <Field label="Name"><input required className={input} value={f.name} onChange={set("name")} /></Field>
            <Field label="Mobile"><input type="tel" className={input} value={f.phone} onChange={set("phone")} /></Field>
            <Field label="Email" help="A confirmation is sent if email is switched on."><input type="email" className={input} value={f.email} onChange={set("email")} /></Field>
            <Field label="Extension colour"><input className={input} value={f.extensionColour} onChange={set("extensionColour")} /></Field>
            <Field label="Notes" className="md:col-span-2"><textarea rows={3} className={input} value={f.notes} onChange={set("notes")} /></Field>
          </div>
        </Card>
        {note}
        {failed.includes("clashes") && <Check label="Book it anyway, over the diary" checked={force} onChange={setForce} />}
        <Button type="submit" disabled={busy}>{busy ? "Booking…" : "Create booking"}</Button>
      </form>
    </>
  );
}
