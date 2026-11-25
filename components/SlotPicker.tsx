"use client";
// Month calendar plus start times, used to book and to reschedule.
import { useEffect, useState } from "react";
import { prettyDate, t12 } from "@/lib/format";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthOf = (d?: string) => { const x = d ? new Date(`${d}T00:00:00Z`) : new Date(); return { y: x.getUTCFullYear(), m: x.getUTCMonth() }; };

type Props = { days: Record<string, string[]>; date: string | null; time: string | null; onDate: (d: string) => void; onTime: (t: string) => void };

export default function SlotPicker({ days, date, time, onDate, onTime }: Props) {
  const first = Object.keys(days)[0];
  const [view, setView] = useState(() => monthOf(date ?? first));
  useEffect(() => { setView(monthOf(date ?? first)); }, [first]); // eslint-disable-line react-hooks/exhaustive-deps

  const lead = (new Date(Date.UTC(view.y, view.m, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const grid = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${view.y}-${String(view.m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`)] as (string | null)[];
  const arrow = "min-h-11 min-w-11 rounded-full border hair hover:border-rose";

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="display text-3xl md:text-4xl">{MONTHS[view.m]} {view.y}</h2>
        <div className="label flex gap-2">
          <button type="button" aria-label="Previous month" className={arrow} onClick={() => setView(view.m === 0 ? { y: view.y - 1, m: 11 } : { ...view, m: view.m - 1 })}>←</button>
          <button type="button" aria-label="Next month" className={arrow} onClick={() => setView(view.m === 11 ? { y: view.y + 1, m: 0 } : { ...view, m: view.m + 1 })}>→</button>
        </div>
      </div>
      <div className="label mt-6 grid grid-cols-7 gap-1 text-center text-[0.6rem] text-muted">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {grid.map((d, i) => d === null ? <span key={i} /> : (
          <button type="button" key={d} disabled={!days[d]} onClick={() => onDate(d)} aria-pressed={date === d} aria-label={prettyDate(d)}
            className={`h-12 rounded-full text-sm transition-colors ${date === d ? "bg-ink text-porcelain" : days[d] ? "border hair hover:border-rose hover:text-rose" : "text-ink/25"}`}>
            {Number(d.slice(8))}
          </button>
        ))}
      </div>
      {date && days[date] && (
        <div className="mt-10">
          <h3 className="label mb-4">{prettyDate(date)}</h3>
          <div className="flex flex-wrap gap-2">
            {days[date].map((t) => (
              <button type="button" key={t} onClick={() => onTime(t)} aria-pressed={time === t}
                className={`label min-h-11 rounded-full border px-5 transition-colors ${time === t ? "border-rose bg-rose text-white" : "hair hover:border-rose hover:text-rose"}`}>{t12(t)}</button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
