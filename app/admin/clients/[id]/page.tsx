"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/components/crm/Shell";
import { api, BookingList, Button, Card, Field, input, LinkButton, Loading, money, Title, useAction, useApi, type Row } from "@/components/crm/ui";
import type { Client } from "@/lib/store";

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<{ client: Client; bookings: Row[] }>(`clients/${id}`);
  const act = useAction();
  const [f, setF] = useState<Client | null>(null);
  useEffect(() => { if (data) setF(data.client); }, [data]);
  if (!data || !f) return <Loading error={error} />;
  const owner = me.role === "owner";
  const spent = data.bookings.reduce((n, b) => n + (b.paidCents ?? 0), 0);
  const set = (k: keyof Client) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <Title sub={`${data.bookings.length} bookings${owner || me.canTakePayments ? ` · ${money(spent)} received` : ""}`} actions={<LinkButton href="/admin/bookings/new">New booking</LinkButton>}>{data.client.name}</Title>
      <Card title="Details">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Name"><input className={input} disabled={!owner} value={f.name} onChange={set("name")} /></Field>
          <Field label="Mobile"><input className={input} disabled={!owner} value={f.phone} onChange={set("phone")} /></Field>
          <Field label="Email"><input className={input} disabled={!owner} value={f.email} onChange={set("email")} /></Field>
          <Field label="Tags" help="Such as VIP or student." className="md:col-span-3"><input className={input} value={f.tags} onChange={set("tags")} /></Field>
          <Field label="Notes" help="Hair type, preferences, allergies. Only the team sees these." className="md:col-span-3"><textarea rows={5} className={input} value={f.notes} onChange={set("notes")} /></Field>
        </div>
        <Button className="my-3" disabled={act.busy} onClick={() => act.run(async () => { await api(`clients/${id}`, "PATCH", f); await reload(); })}>Save client</Button>
        {act.note}
      </Card>
      <Card title="History"><BookingList bookings={data.bookings} /></Card>
      {owner && (
        <Card title="Privacy request">
          <p className="mb-3 text-sm">Removes this person&apos;s name, contact details and notes. Appointment dates and payment amounts stay in your records. This can&apos;t be undone.</p>
          <Button tone="danger" disabled={act.busy} onClick={() => confirm(`Permanently remove ${data.client.name}'s details?`) && act.run(async () => { await api(`clients/${id}`, "DELETE"); router.push("/admin/clients"); })}>Remove personal details</Button>
        </Card>
      )}
    </>
  );
}
