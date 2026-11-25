"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { bookUrl } from "@/content/site";

const links = [
  { href: "/", label: "Home" }, { href: "/about", label: "About" }, { href: "/services", label: "Services" },
  { href: "/work", label: "Our Work" }, { href: "/journal", label: "Journal" }, { href: "/contact", label: "Contact" },
];

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; }, [open]);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${solid || open ? "bg-porcelain/92 backdrop-blur-sm" : "bg-transparent"}`}>
      <nav aria-label="Primary" className="mx-auto flex h-16 max-w-[1500px] items-center justify-between px-5 md:h-20 md:px-10">
        <Link href="/" className="display text-3xl tracking-[0.18em]" aria-label="Yuwa Hair World, home">YUWA</Link>
        <ul className="hidden items-center gap-8 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={path === l.href ? "page" : undefined}
                className={`label link-u pb-1 ${path === l.href ? "text-rose" : ""}`}>{l.label}</Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <Link href={bookUrl()} className="label hidden min-h-11 items-center bg-rose px-5 text-white transition-colors hover:bg-ink sm:inline-flex">Book Appointment</Link>
          <button className="label flex min-h-11 min-w-11 items-center justify-center lg:hidden" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </nav>
      {open && (
        <div id="mobile-menu" className="fixed inset-0 top-16 flex flex-col justify-between bg-porcelain px-5 pb-8 pt-8 lg:hidden">
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.href}><Link href={l.href} className="display block py-2 text-6xl">{l.label}</Link></li>
            ))}
          </ul>
          <Link href={bookUrl()} className="label flex min-h-14 items-center justify-center bg-rose text-white">Book Appointment →</Link>
        </div>
      )}
    </header>
  );
}
