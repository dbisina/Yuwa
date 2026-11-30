"use client";
// Small building blocks shared by every CRM screen.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Booking } from "@/lib/booking-core";

export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

export async function api<T = unknown>(path: string, method = "GET", body?: object | FormData): Promise<T> {
  const form = body instanceof FormData;
  const r = await fetch(`/api/crm/${path}`, {
    method, cache: "no-store",
    headers: body && !form ? { "Content-Type": "application/json" } : undefined,
    body: form ? body : body && JSON.stringify(body),
  }).catch(() => null);
  const j = await r?.json().catch(() => null);
  if (!r || !r.ok || !j) {
    if (r?.status === 401 && path !== "login") window.dispatchEvent(new Event("crm:signed-out"));
    throw new ApiError(j?.message ?? "Can't reach the server. Try again.", r?.status ?? 0);
  }
  return j as T;
}

/** Load data for a screen. Only the newest request may answer. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const mine = ++latest.current;
    try { const d = await api<T>(path); if (mine === latest.current) { setData(d); setError(""); } }
    catch (e) { if (mine === latest.current) setError((e as Error).message); }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload, setData };
}

/** Run one action at a time and show what happened. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const run = async (work: () => Promise<unknown>, done = "Saved.") => {
    setBusy(true); setError(""); setOk("");
    try { await work(); setOk(done); return true; }
    catch (e) { setError((e as Error).message); return false; }
    finally { setBusy(false); }
  };
  const note = <Notice error={error} ok={ok} />;
  return { busy, error, run, note };
}

export const Notice = ({ error, ok }: { error?: string; ok?: string }) => (
  <>
    {error && <p role="alert" className="rounded-2xl bg-rose px-4 py-3 text-sm font-semibold text-white">{error}</p>}
    {!error && ok && <p role="status" className="rounded-2xl bg-butter px-4 py-3 text-sm font-semibold">{ok}</p>}
  </>
);
export const Loading = ({ error }: { error?: string }) => (error ? <Notice error={error} /> : <p role="status" className="text-muted">Loading…</p>);

export const input = "block w-full min-h-11 rounded-xl border-2 border-ink/15 bg-white px-3 py-2 text-[0.95rem] outline-none focus:border-rose disabled:bg-porcelain disabled:text-muted";

export function Field({ label, help, children, className = "" }: { label: string; help?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
      {help && <span className="mt-1 block text-xs text-muted">{help}</span>}
    </label>
  );
}
export const Check = ({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
    <input type="checkbox" className="size-5 accent-rose" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />{label}
  </label>
);

const styles = { solid: "bg-rose text-white hover:bg-berry", dark: "bg-ink text-porcelain hover:bg-berry", ghost: "border-2 border-ink/20 hover:border-ink", danger: "border-2 border-rose text-rose hover:bg-rose hover:text-white" };
const button = (tone: keyof typeof styles, small?: boolean) => `press inline-flex items-center justify-center gap-2 rounded-full font-bold disabled:opacity-40 ${small ? "min-h-9 px-3 text-xs" : "min-h-11 px-5 text-sm"} ${styles[tone]}`;
export function Button({ tone = "solid", small, className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof styles; small?: boolean }) {
  return <button type="button" {...p} className={`${button(tone, small)} ${className}`} />;
}
export const LinkButton = ({ href, tone = "solid", small, children }: { href: string; tone?: keyof typeof styles; small?: boolean; children: ReactNode }) => <Link href={href} className={button(tone, small)}>{children}</Link>;

export const Title = ({ children, sub, actions }: { children: ReactNode; sub?: ReactNode; actions?: ReactNode }) => (
  <header className="flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="poster text-5xl text-rose md:text-6xl">{children}</h1>{sub && <p className="mt-1 text-muted">{sub}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>
);
export const Card = ({ title, children, className = "" }: { title?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`rounded-3xl bg-white p-5 shadow-[0_10px_30px_-22px_oklch(0.36_0.135_358/0.6)] ${className}`}>
    {title && <h2 className="display mb-4 text-2xl">{title}</h2>}
    {children}
  </section>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-2xl bg-blush px-4 py-5 text-center text-sm">{children}</p>;

export const money = (cents: number) => `${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toLocaleString("en-AU", { minimumFractionDigits: cents % 100 ? 2 : 0 })}`;
export const shortDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export type Row = Omit<Booking, "token" | "checkoutUrl" | "sessionId" | "paymentIntent"> & { paidCents?: number };
export function statusOf(b: Pick<Booking, "status" | "outcome" | "payment">): [string, string] {
  if (b.payment === "refund_failed") return ["Refund failed", "bg-rose text-white"];
  if (b.outcome === "no_show") return ["No-show", "bg-ink text-porcelain"];
  if (b.outcome === "completed") return ["Completed", "bg-dusty"];
  return { pending: ["Awaiting payment", "bg-butter"], confirmed: ["Confirmed", "bg-pink"], cancelled: ["Cancelled", "bg-ink/10 text-muted"], expired: ["Expired", "bg-ink/10 text-muted"] }[b.status] as [string, string];
}
export const Pill = ({ b }: { b: Pick<Booking, "status" | "outcome" | "payment"> }) => {
  const [label, tone] = statusOf(b);
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${tone}`}>{label}</span>;
};

export function BookingList({ bookings, staff, empty = "No bookings." }: { bookings: Row[]; staff?: { id: string; name: string }[]; empty?: string }) {
  if (!bookings.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y hair">
      {bookings.map((b) => (
        <li key={b.ref}>
          <Link href={`/admin/bookings/${b.ref}`} className="grid gap-x-4 gap-y-1 rounded-xl px-2 py-3 hover:bg-blush sm:grid-cols-[8.5rem_1fr_auto] sm:items-center">
            <span className="font-bold tabular-nums">{shortDate(b.date)}<span className="ml-2 font-normal sm:ml-0 sm:block">{b.time} · {b.mins} min</span></span>
            <span><span className="block font-semibold">{b.name}</span><span className="text-sm text-muted">{b.serviceName}{staff && ` · ${staff.find((s) => s.id === b.staffId)?.name ?? "Unassigned"}`}</span></span>
            <span className="justify-self-start sm:justify-self-end"><Pill b={b} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type Options = {
  today: string; categories: string[];
  services: { slug: string; title: string; variants: { id: number; name: string; mins: number; price: number | null }[] }[];
  staff: import("@/lib/staff").Staff[];
};
