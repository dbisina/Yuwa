// Animated sticker for the booking card: a three-strand braid that keeps braiding itself (a lipstick for makeup).

const P = 72; // one full braid repeat, in viewBox units
const COLOURS = ["var(--color-rose)", "var(--color-berry)", "var(--color-pink)"];

// Each strand: x = sin(a), depth = sin(2a). Cutting at every depth change lets "over" pieces paint last.
const pieces = COLOURS.flatMap((colour, s) => {
  const phase = (s * 2 * Math.PI) / 3;
  return Array.from({ length: 16 }, (_, i) => {
    const from = ((i - 4) * Math.PI) / 2;
    const d = Array.from({ length: 13 }, (_, j) => {
      const a = from + (j / 12) * (Math.PI / 2);
      return `${j ? "L" : "M"}${(60 + 15 * Math.sin(a)).toFixed(2)} ${(((a - phase) / (2 * Math.PI)) * P + 30).toFixed(2)}`;
    }).join("");
    return { key: `${s}-${i}`, d, colour, over: Math.sin(2 * from + Math.PI / 2) > 0 };
  });
}).sort((a, b) => Number(a.over) - Number(b.over));

const Braid = () => (
  <g clipPath="url(#art-disc)">
    <g className="art-braid">
      {pieces.map((p) => (
        <g key={p.key} fill="none">
          <path d={p.d} stroke="var(--color-butter)" strokeWidth="16" />
          <path d={p.d} stroke={p.colour} strokeWidth="11.5" strokeLinecap="round" />
        </g>
      ))}
    </g>
  </g>
);

const Lipstick = () => (
  <g>
    <path className="art-swoosh" d="M34 79 C46 68 56 90 68 80 S82 70 88 76" pathLength="1" fill="none" stroke="var(--color-rose)" strokeWidth="6" strokeLinecap="round" />
    <g className="art-bob">
      <path d="M52 47 V36 Q52 31 57 29 L68 24 V47 Z" fill="var(--color-rose)" />
      <rect x="50" y="46" width="20" height="9" rx="2" fill="var(--color-pink)" />
      <rect x="47" y="54" width="26" height="19" rx="4" fill="var(--color-berry)" />
    </g>
  </g>
);

const sparkle = "M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z";

export default function BookingArt({ kind, className = "" }: { kind: "braid" | "makeup"; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={`art overflow-visible ${className}`} aria-hidden focusable="false">
      <defs>
        <clipPath id="art-disc"><circle cx="60" cy="60" r="35" /></clipPath>
        <path id="art-ring" d="M60 60 m0 -45.5 a45.5 45.5 0 1 1 0 91 a45.5 45.5 0 1 1 0 -91" />
      </defs>
      <circle cx="60" cy="60" r="56" fill="var(--color-ink)" />
      <g className="art-spin">
        <text fill="var(--color-porcelain)" fontSize="10.5" fontWeight="700" letterSpacing="1">
          <textPath href="#art-ring" textLength="283" lengthAdjust="spacing">YOUR MOMENT ✿ YUWA ✿ YOUR MOMENT ✿ YUWA ✿</textPath>
        </text>
      </g>
      <circle cx="60" cy="60" r="38" fill="var(--color-butter)" />
      {kind === "makeup" ? <Lipstick /> : <Braid />}
      <g transform="translate(106 18)"><path className="art-twinkle" d={sparkle} fill="var(--color-rose)" /></g>
      <g transform="translate(10 102) scale(0.7)"><path className="art-twinkle art-late" d={sparkle} fill="var(--color-rose)" /></g>
    </svg>
  );
}
