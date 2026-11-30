"use client";
// The diary: a week at a glance, or one day with a column for each stylist.
import Link from "next/link";
import { useState } from "react";
import { addDays, toMins, weekday, type Booking, type TimeOff } from "@/lib/booking-core";
import { Button, LinkButton, Loading, shortDate, Title, useApi, type Options, type Row } from "@/components/crm/ui";

const tones = ["bg-rose text-white", "bg-butter", "bg-pink", "bg-berry text-porcelain", "bg-dusty"];
const live = (b: Pick<Booking, "status">) => b.status === "confirmed" || b.status === "pending";
const PX = 1; // pixels per minute in the day view

export default function Calendar() {
  const { data: options, error } = useApi<Options>("options");
  const [view, setView] = useState<"week" | "day">("week");
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? options?.today ?? null;
  const from = date; // the week view runs seven days from the chosen date, so today is always first
  const to = from && (view === "week" ? addDays(from, 6) : from);
  const bookings = useApi<{ bookings: Row[] }>(from ? `bookings?status=live&from=${from}&to=${to}` : null);
  const off = useApi<{ timeOff: TimeOff[] }>("timeoff");
  if (!options || !date || !from || !bookings.data || !off.data) return <Loading error={error || bookings.error || off.error} />;

  const team = options.staff.filter((s) => s.active && s.bookable);
  const tone = (id?: string) => { const i = team.findIndex((s) => s.id === id); return i < 0 ? "bg-white ring-2 ring-ink/20" : tones[i % tones.length]; };
  const name = (id?: string | null) => options.staff.find((s) => s.id === id)?.name ?? (id === null ? "Studio" : "Unassigned");
  const offOn = (d: string) => off.data!.timeOff.filter((t) => d >= t.from && d <= t.to);
  const list = bookings.data.bookings.filter(live);
  const step = view === "week" ? 7 : 1;

  // Day view: the grid runs from the earliest start to the latest finish.
  const spans = [...team.map((s) => s.hours[weekday(date)]).filter((h) => h?.on).flatMap((h) => [toMins(h.from), toMins(h.to)]), ...list.filter((b) => b.date === date).flatMap((b) => [toMins(b.time), toMins(b.time) + b.mins])];
  const top = Math.floor(Math.min(...spans, 540) / 60) * 60, bottom = Math.ceil(Math.max(...spans, 1020) / 60) * 60;
  const unassigned = list.filter((b) => b.date === date && !team.some((s) => s.id === b.staffId));
  const columns = [...team.map((s) => ({ id: s.id, name: s.name })), ...(unassigned.length ? [{ id: "", name: "Unassigned" }] : [])];

  return (
    <>
      <Title sub={view === "week" ? `${shortDate(from)} to ${shortDate(to!)}` : shortDate(date)} actions={<LinkButton href="/admin/bookings/new">New booking</LinkButton>}>Calendar</Title>
      <div className="flex flex-wrap items-center gap-2">
        <Button tone="ghost" small onClick={() => setPicked(addDays(date, -step))}>← Earlier</Button>
        <Button tone="ghost" small onClick={() => setPicked(null)}>Today</Button>
        <Button tone="ghost" small onClick={() => setPicked(addDays(date, step))}>Later →</Button>
        <input type="date" aria-label="Go to date" className="min-h-9 rounded-full border-2 border-ink/20 bg-white px-3 text-sm" value={date} onChange={(e) => e.target.value && setPicked(e.target.value)} />
        <span className="ml-auto flex gap-2">{(["week", "day"] as const).map((v) => <Button key={v} small tone={view === v ? "dark" : "ghost"} aria-pressed={view === v} onClick={() => setView(v)}>{v === "week" ? "Week" : "Day"}</Button>)}</span>
      </div>
      <ul className="flex flex-wrap gap-2 text-xs font-bold">{team.map((s) => <li key={s.id} className={`rounded-full px-3 py-1 ${tone(s.id)}`}>{s.name}</li>)}</ul>

      {view === "week" ? (
        <ol className="grid gap-3 md:grid-cols-7 md:gap-2">
          {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => (
            <li key={d} className={`min-w-0 rounded-2xl p-2 ${d === options.today ? "bg-blush" : "bg-white"}`}>
              <button className="link-u mb-2 text-sm font-bold" onClick={() => { setPicked(d); setView("day"); }}>{shortDate(d)}</button>
              <div className="space-y-1.5">
                {offOn(d).map((t) => <p key={t.id} className="rounded-xl border-2 border-dashed border-ink/30 px-2 py-1 text-xs">{name(t.staffId)} away{t.start ? ` ${t.start}-${t.end}` : ""}</p>)}
                {list.filter((b) => b.date === d).map((b) => (
                  <Link key={b.ref} href={`/admin/bookings/${b.ref}`} className={`block rounded-xl px-2 py-1.5 text-xs ${tone(b.staffId)}`}>
                    <strong className="tabular-nums">{b.time}</strong> {b.name}<span className="block truncate opacity-80">{b.serviceName.split(": ").pop()}</span>
                    {b.status === "pending" && <span className="font-bold">Unpaid</span>}
                  </Link>
                ))}
                {!list.some((b) => b.date === d) && <p className="text-xs text-muted">Free</p>}
              </div>
            </li>
          ))}
        </ol>
      ) : columns.length === 0 ? <p>No one is set to take bookings. Check Team &amp; hours.</p> : (
        <div className="overflow-x-auto rounded-3xl bg-white p-3">
          <div className="grid min-w-fit gap-2" style={{ gridTemplateColumns: `3.5rem repeat(${columns.length}, minmax(10rem, 1fr))` }}>
            <span />
            {columns.map((c) => <p key={c.id} className="pb-2 text-center text-sm font-bold">{c.name}</p>)}
            <div className="relative" style={{ height: (bottom - top) * PX }}>
              {Array.from({ length: (bottom - top) / 60 }, (_, i) => <span key={i} className="absolute right-1 text-xs text-muted tabular-nums" style={{ top: i * 60 * PX }}>{String(top / 60 + i).padStart(2, "0")}:00</span>)}
            </div>
            {columns.map((c) => {
              const h = team.find((s) => s.id === c.id)?.hours[weekday(date)];
              const mine = c.id ? list.filter((b) => b.date === date && b.staffId === c.id) : unassigned;
              return (
                <div key={c.id} className="relative overflow-hidden rounded-xl bg-ink/5" style={{ height: (bottom - top) * PX, backgroundImage: `repeating-linear-gradient(transparent 0 ${60 * PX - 1}px, #0001 0 ${60 * PX}px)` }}>
                  {h?.on && <div className="absolute inset-x-0 bg-porcelain/80" style={{ top: (toMins(h.from) - top) * PX, height: (toMins(h.to) - toMins(h.from)) * PX }} />}
                  {offOn(date).filter((t) => t.staffId === null || t.staffId === c.id).map((t) => {
                    const a = t.start ? toMins(t.start) : top, z = t.end ? toMins(t.end) : bottom;
                    return <p key={t.id} className="absolute inset-x-0 overflow-hidden bg-ink/15 px-2 py-1 text-xs font-bold" style={{ top: (a - top) * PX, height: (z - a) * PX }}>Away{t.reason ? `: ${t.reason}` : ""}</p>;
                  })}
                  {mine.map((b) => (
                    <Link key={b.ref} href={`/admin/bookings/${b.ref}`} className={`absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-xs shadow ${tone(b.staffId)}`} style={{ top: (toMins(b.time) - top) * PX, height: Math.max(28, b.mins * PX - 2) }}>
                      <strong>{b.time}</strong> {b.name}<span className="block truncate opacity-80">{b.serviceName.split(": ").pop()}</span>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
