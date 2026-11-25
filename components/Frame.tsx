import Image from "next/image";

const ratios = { portrait: "aspect-[4/5]", landscape: "aspect-[3/2]", square: "aspect-square", tall: "aspect-[3/4.4]" } as const;

type Props = {
  src?: string | null; alt: string; ratio?: keyof typeof ratios; tone?: "blush" | "rose" | "ink" | "porcelain";
  className?: string; label?: string; priority?: boolean; sizes?: string;
};

/** Photograph or, when no Yuwa image exists yet, an honest replaceable placeholder. */
export default function Frame({ src, alt, ratio = "portrait", tone = "blush", className = "", label, priority, sizes = "(min-width:768px) 40vw, 90vw" }: Props) {
  if (src) {
    return (
      <div className={`relative overflow-hidden ${ratios[ratio]} ${className}`}>
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  return (
    <div role="img" aria-label={`${alt} (placeholder - Yuwa photograph to be supplied)`} className={`relative overflow-hidden ${ratios[ratio]} tone-${tone} ${className}`}>
      <svg className="absolute inset-0 h-full w-full opacity-30" viewBox="0 0 400 500" preserveAspectRatio="none" aria-hidden>
        {Array.from({ length: 14 }).map((_, i) => (
          <path key={i} d={`M ${-20 + i * 32} -10 C ${120 + i * 14} 140, ${-40 + i * 36} 300, ${160 + i * 18} 520`} fill="none" stroke="currentColor" strokeWidth="1" />
        ))}
      </svg>
      <span className="label absolute bottom-3 left-3 right-3 text-[0.6rem] opacity-70">{label ?? "Photograph - to be supplied"}</span>
    </div>
  );
}
