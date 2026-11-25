/** Yuwa mark: two strands that meet as a Y and braid down the stem, beside the wordmark. */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span role="img" aria-label="Yuwa Hair World" className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 48 48" className="size-12 shrink-0" aria-hidden focusable="false">
        <circle cx="24" cy="24" r="24" fill="var(--color-rose)" />
        <g fill="none" strokeWidth="4.2" strokeLinecap="round">
          <path d="M35 11C34 19 29 21 24 25S18 33 24 35S28 39 24 41" stroke="var(--color-butter)" />
          <path d="M13 11C14 19 19 21 24 25S30 33 24 35S20 39 24 41" stroke="var(--color-porcelain)" />
        </g>
      </svg>
      <span aria-hidden className="flex flex-col">
        <span className="poster text-[2.6rem] !leading-[0.8] tracking-[0.04em] text-rose">Yuwa</span>
        <span className="mt-1 text-[0.55rem] font-bold uppercase tracking-[0.3em] text-berry">Hair World</span>
      </span>
    </span>
  );
}
