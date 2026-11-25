"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Frame from "./Frame";
import { work, workCategories } from "@/content/work";

export default function WorkGallery() {
  const [cat, setCat] = useState<(typeof workCategories)[number]>("All");
  const [open, setOpen] = useState<number | null>(null);
  const items = work.filter((w) => cat === "All" || w.category === cat);
  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => setOpen((o) => (o === null ? o : (o + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (open === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); };
    window.addEventListener("keydown", k); document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, close, step]);

  const cur = open !== null ? items[open] : null;
  return (
    <>
      <div role="group" aria-label="Filter by category" className="label flex flex-wrap gap-3">
        {workCategories.map((c) => (
          <button key={c} onClick={() => { setCat(c); setOpen(null); }} aria-pressed={cat === c}
            className={`min-h-11 border px-5 transition-colors ${cat === c ? "border-ink bg-ink text-porcelain" : "hair hover:border-rose hover:text-rose"}`}>{c}</button>
        ))}
      </div>
      <motion.ul layout className="mt-12 columns-1 gap-4 sm:columns-2 lg:columns-3 md:gap-6">
        <AnimatePresence mode="popLayout">
          {items.map((w, i) => (
            <motion.li layout key={w.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="mb-4 break-inside-avoid md:mb-6">
              <button onClick={() => setOpen(i)} className="group relative block w-full overflow-hidden text-left" aria-label={`View ${w.title} full screen`}>
                <div className="transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.04]"><Frame src={w.src} alt={w.alt} ratio={w.ratio} tone={w.tone} label={w.title} /></div>
                <span className="label absolute inset-x-0 bottom-0 translate-y-full bg-porcelain/95 px-4 py-3 transition-transform duration-500 group-hover:translate-y-0 group-focus-visible:translate-y-0">{w.title} · {w.category}</span>
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      <AnimatePresence>
        {cur && (
          <motion.div role="dialog" aria-modal="true" aria-label={cur.title} className="fixed inset-0 z-[90] flex flex-col bg-ink/95 p-4 text-porcelain md:p-10"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
            <div className="label flex items-center justify-between">
              <span>{cur.title} · {open! + 1}/{items.length}</span>
              <button onClick={close} className="min-h-11 min-w-11" autoFocus>Close</button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => step(-1)} aria-label="Previous" className="label min-h-11 min-w-11 md:min-w-16">←</button>
              <div className="w-full max-w-md"><Frame src={cur.src} alt={cur.alt} ratio={cur.ratio} tone={cur.tone} label={cur.title} sizes="90vw" /></div>
              <button onClick={() => step(1)} aria-label="Next" className="label min-h-11 min-w-11 md:min-w-16">→</button>
            </div>
            <div className="text-center" onClick={(e) => e.stopPropagation()}>
              {cur.ref && <p className="mb-2 text-xs text-white/60">Reference photo by <a className="link-u" rel="noopener" href={cur.ref.page}>{cur.ref.author}</a> / Unsplash. Not Yuwa&apos;s work.</p>}
              <Link href={`/services/${cur.service}`} className="label link-u">View this service →</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
