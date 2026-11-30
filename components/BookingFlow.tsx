"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BookingReceipt from "./BookingReceipt";
import { useContent } from "./Content";
import SlotPicker from "./SlotPicker";
import { canPayFull, feeFor } from "@/content/model";
import { findVariant, fmtDuration, fmtPrice } from "@/content/services";
import { prettyDate, t12 } from "@/lib/format";

type Avail = { today: string; days: Record<string, string[]> };

export default function BookingFlow({ initialService }: { initialService?: number }) {
  const router = useRouter();
  const { services: { collections }, settings, book } = useContent();
  const [serviceId, setServiceId] = useState<number | null>(initialService && findVariant(collections, initialService) ? initialService : null);
  const [avail, setAvail] = useState<Avail | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", extensionColour: "", notes: "", company: "" });
  const [payFull, setPayFull] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");

  const v = serviceId ? findVariant(collections, serviceId) : null;
  const fee = v ? feeFor(v.price, settings.bookingFee) : 0;
  const offerFull = !!v && canPayFull(v.price, settings);
  const full = offerFull && payFull;
  const charge = full ? v!.price! : fee;

  // Only the newest request may answer: a slow reply for a previous service must not overwrite this one.
  const latest = useRef(0);
  const load = (id: number) => {
    const mine = ++latest.current;
    return fetch(`/api/availability?service=${id}`).then(async (r) => { if (!r.ok) throw 0; const a = await r.json(); if (mine === latest.current) setAvail(a); })
      .catch(() => { if (mine === latest.current) setLoadErr("Could not load available times. Please refresh."); });
  };

  useEffect(() => {
    if (!serviceId) return;
    setAvail(null); setDate(null); setTime(null); setLoadErr(""); setPayFull(false);
    load(serviceId);
  }, [serviceId]);

  // Coming back from the payment page with the browser's back button restores this page mid-send.
  useEffect(() => {
    const wake = (e: PageTransitionEvent) => { if (e.persisted) setSending(false); };
    window.addEventListener("pageshow", wake);
    return () => window.removeEventListener("pageshow", wake);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSending(true); setErr("");
    const r = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, serviceId, date, time, agreed, payFull: full }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (r?.ok && j) {
      if (j.checkoutUrl) window.location.assign(j.checkoutUrl);
      else router.push(`/manage/${j.ref}?t=${j.token}`);
      return;
    }
    setErr(j?.message ?? "Network error. Please try again."); setSending(false);
    if (r?.status === 409 && serviceId) { setTime(null); load(serviceId); }
  }

  const input = "mt-2 block w-full min-h-12 border-b border-ink/40 bg-transparent py-3 text-base outline-none transition-colors focus:border-rose";
  const step = !serviceId ? 1 : !(date && time) ? 2 : 3;

  return (
    <div className="grid gap-12 md:grid-cols-12">
      <div className="md:col-span-7">
        <ol className="label mb-10 flex gap-6 text-muted" aria-label="Progress">
          {["Service", "Date & time", "Details & payment"].map((s, i) => (
            <li key={s} aria-current={step === i + 1 ? "step" : undefined} className={step === i + 1 ? "text-ink" : step > i + 1 ? "text-rose" : ""}>{String(i + 1).padStart(2, "0")} {s}</li>
          ))}
        </ol>

        {/* 1 SERVICE */}
        {step === 1 && (
          <div className="space-y-3">
            {collections.map((c) => (
              <details key={c.slug} className="group border-t hair py-4">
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
            {err && <p role="alert" className="mb-6 text-rose">{err}</p>}
            {!avail && !loadErr && <p className="text-muted">Loading available times…</p>}
            {avail && (Object.keys(avail.days).length === 0
              ? <p className="max-w-md">No times are open online for this service. <Link href="/contact" className="link-u">Get in touch</Link> to arrange it.</p>
              : <SlotPicker days={avail.days} date={date} time={time} onDate={(d) => { setDate(d); setTime(null); }} onTime={(t) => { setTime(t); setErr(""); }} />)}
          </div>
        )}

        {/* 3 DETAILS & PAYMENT */}
        {step === 3 && v && date && time && (
          <form onSubmit={submit} className="space-y-8">
            <button type="button" onClick={() => setTime(null)} className="label link-u pb-1">← Change time</button>
            <label className="label block">Full name<input required autoComplete="name" className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="label block">Email<input required type="email" autoComplete="email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="label block">Mobile<input required type="tel" autoComplete="tel" className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label className="label block">Preferred extension colour (if applicable)<input className={input} value={form.extensionColour} onChange={(e) => setForm({ ...form, extensionColour: e.target.value })} /></label>
            <label className="label block">Notes (current style, anything we should know)<textarea rows={3} className={input} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            <ul className="space-y-2 border-t hair pt-5 text-sm text-muted">{v.collection.prep.map((p) => <li key={p}>• {p}</li>)}</ul>

            {offerFull && (
              <fieldset className="space-y-3">
                <legend className="label mb-3">How much to pay now</legend>
                {([[false, fee > 0 ? `Booking fee, $${fee}` : "Nothing now", `$${v.price! - fee} later`], [true, `Full price, $${v.price}`, "Nothing more to pay for the listed service"]] as const).map(([value, title, hint]) => (
                  <label key={title} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-3xl border-2 px-5 py-3 ${payFull === value ? "border-rose bg-blush" : "hair"}`}>
                    <input type="radio" name="pay" className="size-5 accent-rose" checked={payFull === value} onChange={() => setPayFull(value)} />
                    <span><span className="block font-semibold">{title}</span><span className="text-sm text-muted">{hint}</span></span>
                  </label>
                ))}
              </fieldset>
            )}
            {fee > 0 && (
              <section aria-label="Booking and cancellation fee" className="rounded-[2rem] bg-butter p-6">
                <h2 className="poster text-4xl">{book.feeTitle}</h2>
                <ul className="mt-3 space-y-1.5 text-sm">{[...book.feeSummary, ...(offerFull ? [book.fullPayNote] : [])].map((s) => <li key={s}>• {s}</li>)}</ul>
              </section>
            )}
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-rose" />
              <span>I agree to the <Link href="/terms" target="_blank" className="font-semibold underline">Terms &amp; Conditions</Link> and <Link href="/privacy" target="_blank" className="font-semibold underline">Privacy Policy</Link>
                {fee > 0 && `, including the $${fee} booking fee and the ${settings.freeChangeHours}-hour cancellation rule`}.</span>
            </label>
            <LateWarning date={date} time={time} fee={fee} hours={settings.freeChangeHours} />
            {err && <p role="alert" className="text-rose">{err}</p>}
            <button disabled={sending} className="label press min-h-14 rounded-full bg-rose px-10 text-white hover:bg-ink disabled:opacity-50">
              {sending ? (charge ? "Opening payment…" : "Booking…") : charge ? `Pay $${charge} & confirm` : "Confirm booking"}
            </button>
          </form>
        )}
      </div>

      {/* SUMMARY */}
      <aside className="md:col-span-4 md:col-start-9" aria-label="Booking summary">
        <BookingReceipt item={v ? { name: v.name, mins: v.mins, price: v.price, slug: v.collection.slug, collection: v.collection.title } : null} payFull={full}
          when={date ? `${prettyDate(date)}${time ? `, ${t12(time)}` : ""}` : "Not chosen"} />
      </aside>
    </div>
  );
}

/** Say plainly, before payment, when an appointment is too close for the fee to ever be refunded. */
function LateWarning({ date, time, fee, hours }: { date: string; time: string; fee: number; hours: number }) {
  // The visitor's clock may differ from Adelaide's; allow a day's margin so the warning errs on the side of showing.
  const hoursAway = (Date.parse(`${date}T${time}:00Z`) - Date.now()) / 3600_000;
  if (!fee || hoursAway > hours + 12) return null;
  return <p role="note" className="text-sm font-semibold text-berry">This appointment is soon. If it is less than {hours} hours away, the ${fee} fee cannot be refunded or the time changed online.</p>;
}
