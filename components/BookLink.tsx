import Link from "next/link";
import { bookUrl } from "@/content/site";

type Props = { id?: number; children?: React.ReactNode; variant?: "solid" | "ghost" | "light"; className?: string };

/** Every appointment CTA goes through here so the destination is always our own /book flow. */
export default function BookLink({ id, children = "Book appointment", variant = "solid", className = "" }: Props) {
  const base = "group inline-flex min-h-12 items-center gap-3 px-6 label transition-colors duration-500";
  const styles = {
    solid: "bg-ink text-porcelain hover:bg-rose",
    ghost: "border border-ink text-ink hover:bg-ink hover:text-porcelain",
    light: "bg-porcelain text-ink hover:bg-pink hover:text-white",
  }[variant];
  return (
    <Link href={bookUrl(id)} className={`${base} ${styles} ${className}`}>
      {children}
      <span aria-hidden className="transition-transform duration-500 group-hover:translate-x-1">→</span>
    </Link>
  );
}
