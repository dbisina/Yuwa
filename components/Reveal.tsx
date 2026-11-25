"use client";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";

const ease = [0.16, 1, 0.3, 1] as const;

/** Fade/rise on scroll. */
export function Reveal({ children, delay = 0, className = "", y = 28 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-8% 0px" }} transition={{ duration: 0.9, ease, delay }}>
      {children}
    </motion.div>
  );
}

/** Clip-path mask reveal for photography. */
export function Mask({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-6% 0px" });
  return (
    <div ref={ref} className={className}>
      <motion.div initial={reduce ? false : { clipPath: "inset(100% 0 0 0)" }} animate={seen ? { clipPath: "inset(0% 0 0 0)" } : undefined}
        transition={{ duration: 1.2, ease, delay }}>
        {children}
      </motion.div>
    </div>
  );
}

/** Line-by-line headline entrance. Lines are provided so line breaks stay intentional. */
export function Lines({ lines, className = "", delay = 0 }: { lines: ReactNode[]; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <span className={className}>
      {lines.map((l, i) => (
        <span key={i} className="-mb-[0.16em] block overflow-hidden px-[0.12em] pb-[0.24em]">
          <motion.span className="block" initial={reduce ? false : { y: "110%" }} animate={{ y: 0 }} transition={{ duration: 1.1, ease, delay: delay + i * 0.12 }}>
            {l}
          </motion.span>
        </span>
      ))}
    </span>
  );
}
