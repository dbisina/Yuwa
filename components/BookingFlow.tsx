"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collections, findVariant, fmtDuration, fmtPrice } from "@/content/services";

type Avail = { today: string; horizon: number; days: Record<string, string[]> };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pretty = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const t12 = (t: string) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

export default function BookingFlow({ initialService }: { initialService?: number }) {
  const [serviceId, setServiceId] = useState<number | null>(initialService && findVariant(initialService) ? initialService : null);
  const [avail, setAvail] = useState<Avail | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", extensionColour: "", notes: "", company: "" });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ ref: string; emailed: boolean } | null>(null);

  const v = serviceId ? findVariant(serviceId) : null;

  useEffect(() => {
    if (!serviceId) return;
    setAvail(null); setDate(null); setTime(null); setLoadErr("");
    fetch(`/api/availability?service=${serviceId}`).then((r) => r.json()).then((a: Avail) => {
      setAvail(a);
      const first = Object.keys(a.days)[0] ?? a.today;
      const [y, m] = first.split("-").map(Number); setView({ y, m: m - 1 });
    }).catch(() => setLoadErr("Could not load available times. Please refresh."));
  }, [serviceId]);

  const grid = useMemo(() => {
    if (!view) return [];
    const first = new Date(Date.UTC(view.y, view.m, 1));
    const lead = (first.getUTCDay() + 6) % 7;
    const n = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
    return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => `${view.y}-${String(view.m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`)];
  }, [view]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setState("sending"); setErr("");
    const r = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, serviceId, date, time }) }).catch(() => null);
    const j = r ? await r.json() : { message: "Network error. Please try again." };
    if (r?.ok) { setDone(j); setState("done"); }
    else {
      setErr(j.message); setState("idle");
      if (r?.status === 409 && serviceId) { setTime(null); fetch(`/api/availability?service=${serviceId}`).then((x) => x.json()).then(setAvail); }
    }
  }

  const input = "mt-2 block w-full min-h-12 border-b border-ink/40 bg-transparent py-3 text-base outline-none transition-colors focus:border-rose";
  const step = !serviceId ? 1 : !(date && time) ? 2 : 3;

  if (state === "done" && done && v && date && time) {
    return (
      <div className="py-10">
        <p className="label text-rose">Booked</p>
        <h2 className="display mt-4 text-[clamp(3rem,8vw,7rem)]">See you <em>soon.</em></h2>
        <p className="mt-8 max-w-lg text-lg">{v.collection.title}: {v.name}<br />{pretty(date)} at {t12(time)}</p>
        <p className="label mt-6">Reference {done.ref}</p>
        <p className="mt-6 max-w-lg text-sm text-muted">{done.emailed ? "A confirmation email is on its way." : "Please keep this reference. Email confirmations are not switched on yet."} Prep: hair clean, fully blow-dried and free of oils or leave-in products where your service requires it.</p>
        <Link href="/" className="label link-u mt-10 inline-block pb-1">Back home →</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-12 md:grid-cols-12">
      <div className="md:col-span-7">
        <ol className="label mb-10 flex gap-6 text-muted" aria-label="Progress">
          {["Service", "Date & time", "Your details"].map((s, i) => (
            <li key={s} aria-current={step === i + 1 ? "step" : undefined} className={step === i + 1 ? "text-ink" : step > i + 1 ? "text-rose" : ""}>{String(i + 1).padStart(2, "0")} {s}</li>
          ))}
        </ol>

        {/* 1 SERVICE */}
        {step === 1 && (
          <div className="space-y-3">
            {collections.map((c) => (
              <details key={c.slug} className="group border-t hair py-4" open={c.slug === "care-consultation" ? false : undefined}>
                <summary className="display flex cursor-pointer list-none items-center justify-between text-3xl md:text-4xl">{c.title}<span className="label transition-transform group-open:rotate-45" aria-hidden>+</span></summary>
                <ul className="mt-4">
                  {c.variants.map((x) => (
                    <li key={x.id}>
                      <button onClick={() => setServiceId(x.id)} className="grid min-h-14 w-full grid-cols-[1fr_auto] items-center gap-4 border-t hair py-3 text-left transition-colors hover:text-rose">
                        <span><span className="block font-medium">{x.name}</span><span className="text-xs text-muted">{fmtDuration(x.mins)}{x.note ? ` · ${x.note}` : ""}</span></span>
                        <span className="display text-2xl">{fmtPrice(x.price)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        )}

        {/* 2 DATE & TIME */}
        {step === 2 && (
          <div>
            <button onClick={() => setServiceId(null)} className="label link-u mb-8 pb-1">← Change service</button>
            {loadErr && <p role="alert" className="text-rose">{loadErr}</p>}
            {!avail && !loadErr && <p className="text-muted">Loading available times…</p>}
            {avail && view && (
              Object.keys(avail.days).length === 0 ? (
                <p className="max-w-md">This service needs more time than a single day currently allows online, or the diary is full. <Link href="/contact" className="link-u">Get in touch</Link> to arrange it.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <h2 className="display text-4xl">{MONTHS[view.m]} {view.y}</h2>
                    <div className="label flex gap-2">
                      <button aria-label="Previous month" className="min-h-11 min-w-11 border hair hover:border-rose" onClick={() => setView(view.m === 0 ? { y: view.y - 1, m: 11 } : { ...view, m: view.m - 1 })}>←</button>
                      <button aria-label="Next month" className="min-h-11 min-w-11 border hair hover:border-rose" onClick={() => setView(view.m === 11 ? { y: view.y + 1, m: 0 } : { ...view, m: view.m + 1 })}>→</button>
                    </div>
                  </div>
                  <div className="label mt-6 grid grid-cols-7 gap-1 text-center text-[0.6rem] text-muted">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
                  <div className="mt-2 grid grid-cols-7 gap-1">
                    {grid.map((d, i) => d === null ? <span key={i} /> : (
                      <button key={d} disabled={!avail.days[d]} onClick={() => { setDate(d); setTime(null); }} aria-pressed={date === d}
                        className={`h-12 text-sm transition-colors ${date === d ? "bg-ink text-porcelain" : avail.days[d] ? "border hair hover:border-rose hover:text-rose" : "text-ink/25"}`}>
                        {Number(d.slice(8))}
                      </button>
                    ))}
                  </div>
                  {date && avail.days[date] && (
                    <div className="mt-10">
                      <h3 className="label mb-4">{pretty(date)}</h3>
                      <div className="flex flex-wrap gap-2">
                        {avail.days[date].map((t) => (
                          <button key={t} onClick={() => setTime(t)} aria-pressed={time === t} className="label min-h-11 border hair px-5 transition-colors hover:border-rose hover:text-rose">{t12(t)}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )
            )}
          </div>
        )}

        {/* 3 DETAILS */}
        {step === 3 && v && (
          <form onSubmit={submit} className="space-y-8">
            <button type="button" onClick={() => setTime(null)} className="label link-u pb-1">← Change time</button>
            <label className="label block">Full name<input required autoComplete="name" className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="label block">Email<input required type="email" autoComplete="email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="label block">Mobile<input required type="tel" autoComplete="tel" className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label className="label block">Preferred extension colour (if applicable)<input className={input} value={form.extensionColour} onChange={(e) => setForm({ ...form, extensionColour: e.target.value })} /></label>
            <label className="label block">Notes (current style, anything we should know)<textarea rows={3} className={input} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            <ul className="space-y-2 border-t hair pt-5 text-sm text-muted">{v.collection.prep.map((p) => <li key={p}>• {p}</li>)}</ul>
            {err && <p role="alert" className="text-rose">{err}</p>}
            <button disabled={state === "sending"} className="label min-h-14 bg-rose px-10 text-white transition-colors hover:bg-ink disabled:opacity-50">{state === "sending" ? "Booking…" : "Confirm booking"}</button>
          </form>
        )}
      </div>

      {/* SUMMARY */}
      <aside className="md:col-span-4 md:col-start-9" aria-label="Booking summary">
        <div className="tone-blush p-6 md:sticky md:top-28">
          <p className="label text-rose">Your booking</p>
          {v ? (
            <>
              <p className="display mt-4 text-3xl">{v.name}</p>
              <p className="mt-1 text-sm text-muted">{v.collection.title}</p>
              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex justify-between"><dt>Duration</dt><dd>{fmtDuration(v.mins)}</dd></div>
                <div className="flex justify-between"><dt>Price</dt><dd>{fmtPrice(v.price)}</dd></div>
                <div className="flex justify-between"><dt>When</dt><dd className="text-right">{date ? `${pretty(date)}${time ? `, ${t12(time)}` : ""}` : "Not chosen"}</dd></div>
              </dl>
              <p className="mt-6 text-xs text-muted">A 15% surcharge applies on public holidays. Final price and payment are confirmed by Yuwa.</p>
            </>
          ) : <p className="mt-4 text-sm text-muted">Choose a service to begin. Not sure? Start with the free 15-minute consultation.</p>}
        </div>
      </aside>
    </div>
  );
}
