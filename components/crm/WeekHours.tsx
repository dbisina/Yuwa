"use client";
import type { DayHours } from "@/content/model";
import { input } from "./ui";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Opening or working hours for each day, Monday first. */
export default function WeekHours({ value, onChange }: { value: DayHours[]; onChange: (v: DayHours[]) => void }) {
  const set = (i: number, change: Partial<DayHours>) => onChange(value.map((d, n) => (n === i ? { ...d, ...change } : d)));
  return (
    <ul className="space-y-2">
      {[1, 2, 3, 4, 5, 6, 0].map((i) => (
        <li key={i} className="flex flex-wrap items-center gap-3">
          <label className="flex min-h-11 w-32 cursor-pointer items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-rose" checked={value[i].on} onChange={(e) => set(i, { on: e.target.checked })} />{DAYS[i]}
          </label>
          {value[i].on ? (
            <span className="flex items-center gap-2">
              <input type="time" aria-label={`${DAYS[i]} start`} className={`${input} !w-32`} value={value[i].from} onChange={(e) => set(i, { from: e.target.value })} />
              <span className="text-sm">to</span>
              <input type="time" aria-label={`${DAYS[i]} finish`} className={`${input} !w-32`} value={value[i].to} onChange={(e) => set(i, { to: e.target.value })} />
            </span>
          ) : <span className="text-sm text-muted">Not working</span>}
        </li>
      ))}
    </ul>
  );
}
