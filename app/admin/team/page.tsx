"use client";
// Accounts, working hours, services each person does, and days off.
import { useState } from "react";
import { useMe } from "@/components/crm/Shell";
import { api, Button, Card, Check, Empty, Field, input, Loading, shortDate, Title, useAction, useApi, type Options } from "@/components/crm/ui";
import WeekHours from "@/components/crm/WeekHours";
import type { TimeOff } from "@/lib/booking-core";
import type { Staff } from "@/lib/staff";

export default function Team() {
  const me = useMe();
  const { data: options, error, reload } = useApi<Options>("options");
  const owner = me.role === "owner";
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!options) return <Loading error={error} />;
  const editable = options.staff.filter((s) => owner || s.id === me.id);
  return (
    <>
      <Title sub="Online booking offers a time only when someone here is working and free."
        actions={owner && <Button onClick={() => setAdding(!adding)}>{adding ? "Close" : "Add team member"}</Button>}>Team &amp; hours</Title>
      {adding && <AddStaff onDone={() => { setAdding(false); reload(); }} />}
      {editable.map((s) => (
        <Card key={s.id}>
          <button className="flex w-full flex-wrap items-center justify-between gap-2 text-left" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
            <span><span className="display text-2xl">{s.name}</span><span className="block text-sm text-muted">{s.role} · {!s.active ? "access switched off" : s.bookable ? "takes bookings" : "no bookings"} · {s.email}</span></span>
            <span className="text-sm font-bold text-rose">{open === s.id ? "Close" : "Edit"}</span>
          </button>
          {open === s.id && <StaffForm key={s.id} staff={s} options={options} onSaved={reload} />}
        </Card>
      ))}
      <TimeOffCard staff={options.staff} />
      <Password />
    </>
  );
}

function AddStaff({ onDone }: { onDone: () => void }) {
  const act = useAction();
  const [f, setF] = useState({ name: "", email: "", password: "", role: "stylist" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Card title="New team member">
      <form className="grid gap-3 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act.run(async () => { await api("staff", "POST", f); onDone(); }); }}>
        <Field label="Name"><input required className={input} value={f.name} onChange={set("name")} /></Field>
        <Field label="Email"><input required type="email" className={input} value={f.email} onChange={set("email")} autoComplete="off" /></Field>
        <Field label="Temporary password" help="At least 10 characters. Ask them to change it after signing in."><input required type="password" minLength={10} className={input} value={f.password} onChange={set("password")} autoComplete="new-password" /></Field>
        <Field label="Role" help="Owners manage money, the website and the team. Stylists see their own diary and clients."><select className={input} value={f.role} onChange={set("role")}><option value="stylist">Stylist</option><option value="owner">Owner</option></select></Field>
        <div className="md:col-span-2">{act.note}<Button type="submit" className="mt-2" disabled={act.busy}>Create account</Button></div>
      </form>
    </Card>
  );
}

function StaffForm({ staff, options, onSaved }: { staff: Staff; options: Options; onSaved: () => void }) {
  const me = useMe();
  const owner = me.role === "owner";
  const act = useAction();
  const [s, setS] = useState(staff);
  const [password, setPassword] = useState("");
  const all = !s.services.length;
  return (
    <div className="mt-5 space-y-5 border-t hair pt-5">
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Name"><input className={input} value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></Field>
        {owner && <Field label="Email"><input type="email" className={input} value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })} /></Field>}
        {owner && <Field label="Role"><select className={input} value={s.role} onChange={(e) => setS({ ...s, role: e.target.value as Staff["role"] })}><option value="stylist">Stylist</option><option value="owner">Owner</option></select></Field>}
        {owner && s.id !== me.id && <Field label="Set a new password" help="Leave empty to keep the current one."><input type="password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field>}
      </div>
      {owner && (
        <div className="flex flex-wrap gap-x-8">
          <Check label="Takes bookings" checked={s.bookable} onChange={(bookable) => setS({ ...s, bookable })} />
          <Check label="May record payments taken in person" checked={s.role === "owner" || s.canTakePayments} disabled={s.role === "owner"} onChange={(canTakePayments) => setS({ ...s, canTakePayments })} />
          <Check label="Can sign in" checked={s.active} onChange={(active) => setS({ ...s, active })} />
        </div>
      )}
      <div><p className="mb-2 text-sm font-bold">Working hours</p><WeekHours value={s.hours} onChange={(hours) => setS({ ...s, hours })} /></div>
      {owner && (
        <div>
          <p className="mb-1 text-sm font-bold">Services</p>
          <Check label="Does everything" checked={all} onChange={(on) => setS({ ...s, services: on ? [] : options.services.map((c) => c.slug) })} />
          {!all && <div className="grid sm:grid-cols-2">{options.services.map((c) => <Check key={c.slug} label={c.title} checked={s.services.includes(c.slug)} onChange={(on) => setS({ ...s, services: on ? [...s.services, c.slug] : s.services.filter((x) => x !== c.slug) })} />)}</div>}
        </div>
      )}
      {act.note}
      <Button disabled={act.busy} onClick={() => act.run(async () => { await api(`staff/${s.id}`, "PATCH", { ...s, ...(password && { password }) }); setPassword(""); onSaved(); })}>Save</Button>
    </div>
  );
}

function TimeOffCard({ staff }: { staff: Options["staff"] }) {
  const me = useMe();
  const owner = me.role === "owner";
  const { data, error, reload } = useApi<{ timeOff: TimeOff[] }>("timeoff");
  const act = useAction();
  const empty = { staffId: owner ? "" : me.id, from: "", to: "", start: "", end: "", reason: "" };
  const [f, setF] = useState(empty);
  const [clashes, setClashes] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const name = (id: string | null) => (id === null ? "Whole studio" : staff.find((s) => s.id === id)?.name ?? "Former team member");
  const add = (e: React.FormEvent) => { e.preventDefault(); act.run(async () => { const r = await api<{ clashes: string[] }>("timeoff", "POST", f); setClashes(r.clashes); setF(empty); await reload(); }, "Time off added."); };
  return (
    <Card title="Days off, holidays and blocked time">
      <form onSubmit={add} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {owner && <Field label="Who"><select className={input} value={f.staffId} onChange={set("staffId")}><option value="">Whole studio (closed)</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
        <Field label="First day"><input required type="date" className={input} value={f.from} onChange={set("from")} /></Field>
        <Field label="Last day" help="Empty for one day."><input type="date" className={input} value={f.to} onChange={set("to")} /></Field>
        <Field label="From time" help="Leave both times empty for whole days."><input type="time" className={input} value={f.start} onChange={set("start")} /></Field>
        <Field label="To time"><input type="time" className={input} value={f.end} onChange={set("end")} /></Field>
        <Field label="Reason"><input className={input} value={f.reason} onChange={set("reason")} placeholder="Public holiday, training…" /></Field>
        <Button type="submit" disabled={act.busy}>Add time off</Button>
      </form>
      <div className="mt-4 space-y-3">
        {act.note}
        {clashes.length > 0 && <div role="alert" className="rounded-2xl bg-butter p-4 text-sm"><strong>These bookings fall in that time and have not been moved:</strong><ul className="list-disc pl-5">{clashes.map((c) => <li key={c}>{c}</li>)}</ul></div>}
        {!data ? <Loading error={error} /> : data.timeOff.length === 0 ? <Empty>No time off coming up.</Empty> : (
          <ul className="divide-y hair text-sm">{data.timeOff.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><strong>{name(t.staffId)}</strong> · {shortDate(t.from)}{t.to !== t.from ? ` to ${shortDate(t.to)}` : ""}{t.start ? ` · ${t.start}-${t.end}` : ""}{t.reason ? ` · ${t.reason}` : ""}</span>
              {(owner || t.staffId === me.id) && <Button small tone="danger" disabled={act.busy} onClick={() => confirm("Remove this time off?") && act.run(async () => { await api(`timeoff/${t.id}`, "DELETE"); await reload(); }, "Removed.")}>Remove</Button>}
            </li>
          ))}</ul>
        )}
      </div>
    </Card>
  );
}

function Password() {
  const act = useAction();
  const [f, setF] = useState({ current: "", next: "" });
  return (
    <Card title="Your password">
      <form className="grid items-end gap-3 md:grid-cols-3" onSubmit={(e) => { e.preventDefault(); act.run(async () => { await api("me/password", "POST", f); setF({ current: "", next: "" }); }, "Password changed. Other devices are signed out."); }}>
        <Field label="Current password"><input required type="password" className={input} value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} autoComplete="current-password" /></Field>
        <Field label="New password (10 or more)"><input required type="password" minLength={10} className={input} value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} autoComplete="new-password" /></Field>
        <Button type="submit" disabled={act.busy}>Change password</Button>
      </form>
      <div className="mt-3">{act.note}</div>
    </Card>
  );
}
