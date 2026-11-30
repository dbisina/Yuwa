"use client";
import { useState } from "react";
import { useMe } from "@/components/crm/Shell";
import { BookingList, Card, Field, input, LinkButton, Loading, Title, useApi, type Options, type Row } from "@/components/crm/ui";

export default function Bookings() {
  const me = useMe();
  const [f, setF] = useState({ q: "", status: "", staff: "", from: "", to: "" });
  const query = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, error } = useApi<{ bookings: Row[]; total: number }>(`bookings?${query}`);
  const { data: options } = useApi<Options>("options");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <Title sub={data && `${data.total} found`} actions={<LinkButton href="/admin/bookings/new">New booking</LinkButton>}>Bookings</Title>
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Search"><input className={input} placeholder="Name, phone, ref" value={f.q} onChange={set("q")} /></Field>
          <Field label="Status"><select className={input} value={f.status} onChange={set("status")}>
            {[["", "All"], ["live", "Booked"], ["pending", "Awaiting payment"], ["completed", "Completed"], ["no_show", "No-show"], ["cancelled", "Cancelled"], ["expired", "Expired"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select></Field>
          {me.role === "owner" && <Field label="Stylist"><select className={input} value={f.staff} onChange={set("staff")}><option value="">Everyone</option>{options?.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
          <Field label="From"><input type="date" className={input} value={f.from} onChange={set("from")} /></Field>
          <Field label="To"><input type="date" className={input} value={f.to} onChange={set("to")} /></Field>
        </div>
      </Card>
      {data ? <Card><BookingList bookings={[...data.bookings].reverse()} staff={options?.staff} empty="No bookings match." /></Card> : <Loading error={error} />}
    </>
  );
}
