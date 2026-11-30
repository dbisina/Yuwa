"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useContent } from "./Content";
import Frame from "./Frame";

export default function WorkGallery() {
  const { lookbook, services } = useContent();
  const [cat, setCat] = useState("All");
  const [open, setOpen] = useState<number | null>(null);
  const items = lookbook.items.filter((w) => cat === "All" || w.category === cat);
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
        {lookbook.categories.map(({ name }) => (
          <button key={name} onClick={() => { setCat(name); setOpen(null); }} aria-pressed={cat === name}
            className={`press min-h-11 rounded-full px-5 ${cat === name ? "bg-rose text-white" : "bg-blush hover:bg-dusty"}`}>{name}</button>
        ))}
      </div>
      {items.length === 0 && <p className="mt-12 text-muted">No looks in this category yet.</p>}
      <motion.ul layout className="mt-12 columns-2 gap-3 lg:columns-3 xl:columns-4 md:gap-5">
        <AnimatePresence mode="popLayout">
          {items.map((w, i) => (
            <motion.li layout key={w.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="mb-3 break-inside-avoid md:mb-5">
              <button onClick={() => setOpen(i)} className="group zoom relative block w-full overflow-hidden rounded-[1.5rem] text-left" aria-label={`View ${w.title} full screen`}>
                <Frame src={w.image.src} alt={w.image.alt || w.title} ratio={w.ratio} label={w.title} sizes="(min-width:1280px) 25vw, (min-width:1024px) 33vw, 50vw" />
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
              <div className="w-full max-w-md"><Frame src={cur.image.src} alt={cur.image.alt || cur.title} ratio={cur.ratio} label={cur.title} sizes="90vw" /></div>
              <button onClick={() => step(1)} aria-label="Next" className="label min-h-11 min-w-11 md:min-w-16">→</button>
            </div>
            <div className="text-center" onClick={(e) => e.stopPropagation()}>
              {cur.image.author && <p className="mb-2 text-xs text-white/60">Reference photo by <a className="link-u" rel="noopener" href={cur.image.page}>{cur.image.author}</a> / Unsplash. Not Yuwa&apos;s work.</p>}
              {services.collections.some((c) => c.slug === cur.service) && <Link href={`/services/${cur.service}`} className="label link-u">View this service →</Link>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
