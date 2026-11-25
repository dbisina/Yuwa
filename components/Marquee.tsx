"use client";
import { useState, type CSSProperties, type ReactNode } from "react";

/** Seamless CSS loop: children render twice, the copy is inert and hidden from assistive tech. */
export default function Marquee({ children, speed = 40, reverse = false, className = "", paused: forced }: { children: ReactNode; speed?: number; reverse?: boolean; className?: string; paused?: boolean }) {
  return (
    <div className={`marquee-wrap overflow-hidden ${className}`} data-paused={forced}>
      <div className={`marquee ${reverse ? "marquee-reverse" : ""}`} style={{ "--speed": `${speed}s` } as CSSProperties}>
        <div className="flex shrink-0">{children}</div>
        <div className="flex shrink-0 motion-reduce:hidden" aria-hidden inert>{children}</div>
      </div>
    </div>
  );
}

/** Wraps moving galleries with a pause control. */
export function PausableRows({ rows }: { rows: ReactNode[] }) {
  const [paused, setPaused] = useState(false);
  return (
    <>
      <div className="space-y-8">
        {rows.map((r, i) => <Marquee key={i} speed={70 + i * 10} reverse={i % 2 === 1} paused={paused}>{r}</Marquee>)}
      </div>
      <div className="mt-8 text-center motion-reduce:hidden">
        <button onClick={() => setPaused(!paused)} aria-pressed={paused} className="label press min-h-11 rounded-full border-2 border-ink px-5">{paused ? "Play" : "Pause"} gallery</button>
      </div>
    </>
  );
}
