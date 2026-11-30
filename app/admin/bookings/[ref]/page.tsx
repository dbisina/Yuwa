"use client";
// One booking: what happened, moving it, cancelling it, and every dollar in or out.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/components/crm/Shell";
import { api, Button, Card, Check, Empty, Field, input, Loading, money, Pill, shortDate, Title, useAction, useApi, type Options, type Row } from "@/components/crm/ui";
import { chargeOf, nowLocal } from "@/lib/booking-core";
import type { Client, Entry } from "@/lib/store";

type Data = { booking: Row; client?: Client; payments: Entry[]; options: { changeHours: number }; manageLink: string | null };

export default function BookingPage() {
  const { ref } = useParams<{ ref: string }>();
  const me = useMe();
  const { data, error, reload } = useApi<Data>(`bookings/${ref}`);
  const { data: options } = useApi<Options>("options");
  const act = useAction();
  const [move, setMove] = useState({ date: "", time: "", staffId: "", force: false });
  const [pay, setPay] = useState({ amount: "", method: "cash", note: "", refund: false });
  const [back, setBack] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");

  const b = data?.booking;
  useEffect(() => {
    if (!b) return;
    setMove((m) => ({ ...m, date: b.date, time: b.time, staffId: b.staffId ?? "" }));
    setPrice(b.price === null ? "" : String(b.price));
    setNotes(b.staffNotes ?? "");
  }, [b?.ref, b?.date, b?.time, b?.staffId, b?.price, b?.staffNotes]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data || !b || !options) return <Loading error={error} />;
  const owner = me.role === "owner", cash = owner || me.canTakePayments;
  const live = b.status === "confirmed" || b.status === "pending";
  const past = b.date <= nowLocal().date;
  const online = b.payment === "paid" || b.payment === "refund_failed";
  const charge = chargeOf(b as never), returned = b.refunded ?? 0;
  const owing = b.price === null ? null : b.price * 100 - (b.paidCents ?? 0);
  const staffName = options.staff.find((s) => s.id === b.staffId)?.name ?? "Unassigned";

  /** Send a change, then show the booking as it now is. */
  const send = (path: string, body: object, done: string, method = "POST") => act.run(async () => { try { await api(`bookings/${ref}${path}`, method, body); } finally { await reload(); } }, done);
  const cancel = (keep: "nothing" | "fee" | "all", question: string) => confirm(question) && send("/cancel", { keep }, "Cancelled.");

  const facts: [string, React.ReactNode][] = [
    ["When", `${shortDate(b.date)}, ${b.time} · ${b.mins} min`], ["With", staffName], ["Service", b.serviceName],
    ["Client", data.client ? <Link className="underline" href={`/admin/clients/${data.client.id}`}>{b.name}</Link> : b.name],
    ["Mobile", b.phone ? <a className="underline" href={`tel:${b.phone}`}>{b.phone}</a> : "-"], ["Email", b.email ? <a className="underline" href={`mailto:${b.email}`}>{b.email}</a> : "-"],
    ["Extension colour", b.extensionColour || "-"], ["Client's note", b.notes || "-"], ["Booked", `${b.source === "studio" ? "By the studio" : "Online"} on ${new Date(b.createdAt).toLocaleDateString("en-AU")}`],
  ];

  return (
    <>
      <Title sub={<>{b.name} · <Pill b={b} /></>}>{b.ref}</Title>
      {act.note}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <Card title="Appointment">
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="font-bold">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
            {data.manageLink && <p className="mt-4"><Button small tone="ghost" onClick={() => { if (navigator.clipboard) navigator.clipboard.writeText(data.manageLink!); else prompt("Client's private link", data.manageLink!); }}>Copy client&apos;s private link</Button></p>}
          </Card>
          <Card title="Studio notes">
            <textarea aria-label="Studio notes" rows={3} className={input} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Only the team sees these." />
            <Button small className="mt-3" disabled={act.busy || notes === (b.staffNotes ?? "")} onClick={() => send("", { staffNotes: notes }, "Notes saved.", "PATCH")}>Save notes</Button>
          </Card>
          {b.status === "confirmed" && past && (
            <Card title="How did it go?">
              <div className="flex flex-wrap gap-2">
                <Button disabled={act.busy || b.outcome === "completed"} onClick={() => send("/outcome", { outcome: "completed" }, "Marked as completed.")}>Completed</Button>
                <Button tone="danger" disabled={act.busy || b.outcome === "no_show"} onClick={() => confirm(online && charge > b.fee ? `Mark as no-show? $${b.fee} is kept and $${charge - b.fee} is refunded.` : "Mark as no-show? The booking fee is kept.") && send("/outcome", { outcome: "no_show" }, "Marked as no-show.")}>No-show</Button>
                {b.outcome && <Button tone="ghost" disabled={act.busy} onClick={() => send("/outcome", { outcome: null }, "Mark removed.")}>Undo</Button>}
              </div>
            </Card>
          )}
          {live && !b.outcome && (
            <Card title="Move">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Date"><input type="date" className={input} value={move.date} onChange={(e) => setMove({ ...move, date: e.target.value })} /></Field>
                <Field label="Time"><input type="time" className={input} value={move.time} onChange={(e) => setMove({ ...move, time: e.target.value })} /></Field>
                {owner && <Field label="Stylist"><select className={input} value={move.staffId} onChange={(e) => setMove({ ...move, staffId: e.target.value })}><option value="">Keep / automatic</option>{options.staff.filter((s) => s.active && s.bookable).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
              </div>
              {act.error.includes("clashes") && <Check label="Move it anyway, over the diary" checked={move.force} onChange={(force) => setMove({ ...move, force })} />}
              <Button className="mt-3" disabled={act.busy} onClick={() => send("/reschedule", move, "Booking moved. The client is emailed if the time changed.")}>Save new time</Button>
            </Card>
          )}
          {live && (owner || !online) && (
            <Card title="Cancel">
              {online ? (
                <>
                  <p className="mb-3 text-sm">${charge - returned} is held from the online payment. Cancelling for the studio&apos;s reasons means a full refund.</p>
                  <div className="flex flex-wrap gap-2">
                    <Button tone="danger" disabled={act.busy} onClick={() => cancel("nothing", `Cancel and refund $${charge - returned}?`)}>Refund everything</Button>
                    {charge > b.fee && <Button tone="ghost" disabled={act.busy} onClick={() => cancel("fee", `Cancel, keep the $${b.fee} fee and refund $${Math.max(0, charge - b.fee - returned)}?`)}>Keep the ${b.fee} fee</Button>}
                    <Button tone="ghost" disabled={act.busy} onClick={() => cancel("all", `Cancel and KEEP $${charge - returned}? Only when the terms allow it (late cancellation).`)}>{charge > b.fee ? "Keep everything" : "Keep the fee"}</Button>
                  </div>
                  <p className="mt-3 text-xs text-muted">Client cancellations need {data.options.changeHours} hours&apos; notice for a refund.</p>
                </>
              ) : <Button tone="danger" disabled={act.busy} onClick={() => cancel("nothing", "Cancel this booking? No online payment is held.")}>Cancel booking</Button>}
            </Card>
          )}
        </div>

        {cash && (
          <div className="space-y-5">
            <Card title="Money">
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[["Price", b.price === null ? "Not set" : money(b.price * 100)], ["Received", money(b.paidCents ?? 0)], ["Still owing", !live || owing === null ? "-" : money(Math.max(0, owing))]].map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-blush p-3"><dt className="label">{k}</dt><dd className="display mt-1 text-2xl">{v}</dd></div>
                ))}
              </dl>
              <div className="mt-4 flex items-end gap-2">
                <Field label="Final price ($)" className="flex-1"><input type="number" min={0} step={1} className={input} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Set at appointment" /></Field>
                <Button tone="ghost" disabled={act.busy || price === (b.price === null ? "" : String(b.price))} onClick={() => send("", { price }, "Price updated.", "PATCH")}>Update</Button>
              </div>
            </Card>
            <Card title="Payment history">
              {data.payments.length === 0 ? <Empty>Nothing recorded yet.</Empty> : (
                <ul className="divide-y hair text-sm">{data.payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3 py-2">
                    <span className="capitalize">{p.kind} · {p.method}<span className="block text-xs normal-case text-muted">{new Date(p.at).toLocaleString("en-AU")}{p.note ? ` · ${p.note}` : ""}</span></span>
                    <strong className={p.cents < 0 ? "text-rose" : ""}>{money(p.cents)}</strong>
                  </li>
                ))}</ul>
              )}
              {b.payment === "refund_failed" && owner && <Button className="mt-3" disabled={act.busy} onClick={() => send("/retry-refund", {}, "Refund sent.")}>Try the failed refund again</Button>}
            </Card>
            {owner && b.extras?.some((e) => e.cents > e.refunded) && (
              <Card title="Card payments by link">
                <ul className="divide-y hair text-sm">{b.extras.filter((e) => e.cents > e.refunded).map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                    <span><strong>{money(e.cents - e.refunded)}</strong> held</span>
                    <Button small tone="danger" disabled={act.busy} onClick={() => confirm(`Refund ${money(e.cents - e.refunded)} to the card now?`) && send("/card-refund", { id: e.id, amount: (e.cents - e.refunded) / 100 }, "Refunded.")}>Refund</Button>
                  </li>
                ))}</ul>
                <p className="mt-2 text-xs text-muted">Refund these before cancelling the booking or marking a no-show.</p>
              </Card>
            )}
            <Card title="Record money taken in person">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Amount ($)"><input type="number" min={0.01} step={0.01} className={input} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
                <Field label="How"><select className={input} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>{["cash", "card", "transfer", "other"].map((m) => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}</select></Field>
                <Field label="Note" className="sm:col-span-2"><input className={input} value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} /></Field>
              </div>
              {owner && <Check label="This is money given back to the client" checked={pay.refund} onChange={(refund) => setPay({ ...pay, refund })} />}
              <Button className="mt-3" disabled={act.busy || !(Number(pay.amount) > 0)} onClick={async () => { if (await send("/payment", pay, "Recorded.")) setPay({ ...pay, amount: "", note: "", refund: false }); }}>{pay.refund ? "Record refund" : "Record payment"}</Button>
            </Card>
            {owner && (b.payment === "paid" || b.payment === "kept") && charge - returned > 0 && (
              <Card title="Refund to the client's card">
                <p className="mb-3 text-sm">Up to ${charge - returned} of the online payment can be returned without cancelling.</p>
                <div className="flex items-end gap-2">
                  <Field label="Amount ($)" className="flex-1"><input type="number" min={1} max={charge - returned} step={1} className={input} value={back} onChange={(e) => setBack(e.target.value)} /></Field>
                  <Button tone="danger" disabled={act.busy || !(Number(back) >= 1)} onClick={async () => { if (confirm(`Refund $${back} to the card now?`) && (await send("/refund", { amount: Number(back) }, "Refunded."))) setBack(""); }}>Refund</Button>
                </div>
              </Card>
            )}
          </div>
        )}
      </div>
    </>
  );
}
