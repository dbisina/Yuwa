"use client";
// One booking, managed by its private link: pay, reschedule or cancel.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import BookingReceipt from "./BookingReceipt";
import { useContent } from "./Content";
import SlotPicker from "./SlotPicker";
import { findVariant } from "@/content/services";
import type { publicView } from "@/lib/bookings";
import { prettyDate, t12 } from "@/lib/format";

type View = Awaited<ReturnType<typeof publicView>> & { mins: number };

const headings: Record<View["status"], [string, string]> = {
  pending: ["Almost", "yours."], confirmed: ["See you", "soon."], cancelled: ["Booking", "cancelled."], expired: ["Time", "released."],
};

export default function ManageBooking({ bookingRef, token, returned }: { bookingRef: string; token: string; returned: boolean }) {
  const { services: { collections } } = useContent();
  const [b, setB] = useState<View | null>(null);
  const [days, setDays] = useState<Record<string, string[]> | null>(null);
  const [mode, setMode] = useState<"view" | "move" | "cancel">("view");
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const api = useCallback(async (query = "", body?: object) => {
    const r = await fetch(`/api/manage/${bookingRef}${query}`, {
      method: body ? "POST" : "GET", cache: "no-store",
      headers: { "x-booking-token": token, "Content-Type": "application/json" }, body: body && JSON.stringify(body),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error(j?.message ?? "Something went wrong. Please try again.");
    return j as { booking: View; days?: Record<string, string[]> };
  }, [bookingRef, token]);

  const refresh = useCallback(() => api().then((j) => setB(j.booking)).catch((e) => setMsg(e.message || "Could not load your booking.")), [api]);
  useEffect(() => { refresh(); }, [refresh]);

  // Just back from payment: keep checking for a short while until it shows as confirmed.
  const waiting = returned && b?.status === "pending";
  useEffect(() => {
    if (!waiting) return;
    let n = 0;
    const id = setInterval(() => { refresh(); if (++n >= 20) clearInterval(id); }, 3000);
    return () => clearInterval(id);
  }, [waiting, refresh]);

  async function act(body: object, done: string) {
    setBusy(true); setMsg("");
    try { const j = await api("", body); setB(j.booking); setMode("view"); setMsg(done); }
    catch (e) { setMsg((e as Error).message); await refresh(); setMode("view"); }
    finally { setBusy(false); }
  }

  async function openMove() {
    setMsg(""); setDays(null); setDate(null); setTime(null); setMode("move");
    try { const j = await api("?slots=1"); setB(j.booking); setDays(j.days ?? {}); }
    catch (e) { setMsg((e as Error).message); setMode("view"); }
  }

  if (!b) return <p role="status" className={msg ? "text-rose" : "text-muted"}>{msg || "Loading your booking…"}</p>;
  const [a, z] = headings[b.status];
  const solid = "label press inline-flex min-h-12 items-center justify-center rounded-full bg-rose px-7 text-white hover:bg-ink disabled:opacity-50";
  const ghost = "label press inline-flex min-h-12 items-center justify-center rounded-full border-2 border-ink px-6 hover:bg-ink hover:text-porcelain disabled:opacity-50";
  // The option may since have been renamed or removed; the booking keeps what was agreed.
  const v = findVariant(collections, b.serviceId);
  const item = {
    name: v?.name ?? b.serviceName.split(": ").slice(1).join(": "), mins: b.mins, price: b.price,
    slug: v?.collection.slug ?? "", collection: v?.collection.title ?? b.serviceName.split(": ")[0],
  };
  const kept = b.charge - b.refunded;

  return (
    <div className="grid gap-16 md:grid-cols-12">
      <div className="md:col-span-7">
        <h2 className="display text-[clamp(2.8rem,7vw,6rem)]">{a} <em>{z}</em></h2>
        {msg && <p role="status" className="mt-6 rounded-3xl bg-butter px-5 py-4">{msg}</p>}

        {mode === "view" && (
          <div className="mt-8 space-y-6">
            {b.status === "pending" && (
              <>
                <p className="max-w-lg">{waiting ? "Checking your payment…" : `Your time is held for a short while. Pay $${b.charge} to confirm it.`}</p>
                <div className="flex flex-wrap gap-3">
                  {b.checkoutUrl && <a href={b.checkoutUrl} className={solid}>Pay ${b.charge} &amp; confirm</a>}
                  <button disabled={busy} onClick={() => act({ action: "cancel", expectAmount: 0 }, "Your held time has been released. Nothing was charged.")} className={ghost}>Release this time</button>
                </div>
              </>
            )}
            {b.status === "confirmed" && (
              <>
                <p className="max-w-lg">{prettyDate(b.date)} at {t12(b.time)} (Adelaide time). Keep this page&apos;s link private: it is how you change your booking.</p>
                <div className="flex flex-wrap gap-3">
                  {b.canReschedule && <button onClick={openMove} className={solid}>Reschedule</button>}
                  {b.canCancel && <button onClick={() => { setMsg(""); setMode("cancel"); }} className={ghost}>Cancel booking</button>}
                  <button onClick={() => {
                    const link = location.href.replace("&paid=1", "");
                    // Clipboard access needs https; otherwise show the link to copy by hand.
                    if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => setCopied(true), () => window.prompt("Copy your private link", link));
                    else window.prompt("Copy your private link", link);
                  }} className="label link-u min-h-12 px-2">{copied ? "Link copied" : "Copy private link"}</button>
                </div>
                {!b.canReschedule && b.canCancel && <p className="text-sm text-muted">Online rescheduling needs {b.changeHours} hours&apos; notice and has a limit. <Link href="/contact" className="underline">Contact Yuwa</Link> for other changes.</p>}
              </>
            )}
            {(b.status === "cancelled" || b.status === "expired") && (
              <>
                <p className="max-w-lg">
                  {b.payment === "refunded" ? `$${b.refunded} has been refunded. Your bank decides how soon it appears.`
                    : b.payment === "kept" ? `$${kept} was kept as the cancellation fee.${b.refunded ? ` $${b.refunded} has been refunded.` : ""}`
                    : b.payment === "refund_failed" ? "Your refund hasn't gone through yet. Yuwa will follow up."
                    : b.status === "expired" ? "The payment wasn't made in time, so the slot was released." : "Nothing was charged online."}
                </p>
                <Link href={`/book?service=${b.serviceId}`} className={solid}>Book again</Link>
              </>
            )}
          </div>
        )}

        {mode === "cancel" && (
          <div role="group" aria-label="Confirm cancellation" className="mt-8 rounded-[2rem] bg-blush p-7">
            <h3 className="poster text-5xl">Cancel this booking?</h3>
            <p className="mt-3 max-w-md font-semibold">
              {b.payment !== "paid" ? "Nothing has been charged online."
                : b.refundAmount === 0 ? `It is less than ${b.changeHours} hours away, so $${kept} will be kept as the cancellation fee.`
                : b.refundAmount >= kept ? `$${b.refundAmount} will be refunded.`
                : `It is less than ${b.changeHours} hours away: $${kept - b.refundAmount} is kept as the cancellation fee and $${b.refundAmount} is refunded.`}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button disabled={busy} onClick={() => act({ action: "cancel", expectAmount: b.refundAmount }, "Your booking is cancelled.")} className={solid}>{busy ? "Cancelling…" : "Yes, cancel"}</button>
              <button disabled={busy} onClick={() => setMode("view")} className={ghost}>Keep booking</button>
            </div>
          </div>
        )}

        {mode === "move" && (
          <div className="mt-8">
            <button onClick={() => setMode("view")} className="label link-u mb-8 pb-1">← Keep current time</button>
            <p className="mb-6 text-sm">Anything you have paid moves with you.
              {b.payment === "paid" && <strong className="block">If the new time is less than {b.changeHours} hours away, the fee can no longer be refunded.</strong>}</p>
            {!days ? <p className="text-muted">Loading available times…</p>
              : Object.keys(days).length === 0 ? <p>No other times are open online. Please contact Yuwa.</p>
              : <SlotPicker days={days} date={date} time={time} onDate={(d) => { setDate(d); setTime(null); }} onTime={setTime} />}
            {date && time && (
              <button disabled={busy} onClick={() => act({ action: "reschedule", date, time }, "Done. Your booking has moved.")} className={`${solid} mt-10`}>
                {busy ? "Moving…" : `Move to ${prettyDate(date)}, ${t12(time)}`}
              </button>
            )}
          </div>
        )}
      </div>
      <aside className="md:col-span-4 md:col-start-9" aria-label="Booking receipt">
        <BookingReceipt item={item} when={`${prettyDate(b.date)}, ${t12(b.time)}`} reference={b.ref}
          money={{ fee: b.fee, charge: b.charge, refunded: b.refunded, payment: b.payment }}
          heading={b.status === "confirmed" ? "Booked" : b.status === "pending" ? "Awaiting payment" : "Not booked"} />
      </aside>
    </div>
  );
}
