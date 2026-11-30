"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useContent } from "./Content";
import { bookUrl } from "@/content/site";

const links = [
  { href: "/about", label: "Our Story" }, { href: "/services", label: "Services" }, { href: "/work", label: "Lookbook" },
  { href: "/app", label: "The App" }, { href: "/journal", label: "Journal" }, { href: "/contact", label: "Contact" },
];

export default function Nav() {
  const path = usePathname();
  const { announcement, site } = useContent();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-6">
      <nav aria-label="Primary" className="relative z-10 mx-auto flex h-16 max-w-[1500px] items-center justify-between rounded-full bg-porcelain/95 pl-6 pr-2 text-ink shadow-[0_8px_30px_-12px_oklch(0.36_0.135_358/0.35)] backdrop-blur">
        <Link href="/" className="poster text-4xl tracking-[0.06em] text-rose" aria-label={`${site.name}, home`}>{site.short}</Link>
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={path === l.href ? "page" : undefined}
                className={`label press inline-flex min-h-11 items-center rounded-full px-3 xl:px-4 ${path === l.href ? "bg-blush text-berry" : "hover:bg-blush"}`}>{l.label}</Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Link href={bookUrl()} className="label press inline-flex min-h-12 items-center rounded-full bg-rose px-5 text-white hover:bg-ink">Book<span className="hidden sm:inline">&nbsp;now</span></Link>
          <button className="label press flex min-h-12 min-w-16 items-center justify-center rounded-full bg-blush px-4 lg:hidden" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </nav>
      {announcement && <p role="note" className="mx-auto mt-2 w-fit max-w-full rounded-3xl bg-butter px-5 py-2 text-center text-sm font-semibold text-ink shadow-md">{announcement}</p>}
      {open && (
        <div id="mobile-menu" className="on-rose fixed inset-0 flex flex-col justify-between gap-6 overflow-y-auto bg-rose px-5 pb-8 pt-28 text-white lg:hidden">
          <ul>
            {links.map((l) => (
              <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className="poster block py-1.5 text-6xl">{l.label}</Link></li>
            ))}
          </ul>
          <Link href={bookUrl()} onClick={() => setOpen(false)} className="label flex min-h-14 shrink-0 items-center justify-center rounded-full bg-butter text-ink">Book appointment →</Link>
        </div>
      )}
    </header>
  );
}
