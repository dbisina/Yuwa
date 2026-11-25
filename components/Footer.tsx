import Link from "next/link";
import { site } from "@/content/site";
import BookLink from "./BookLink";

export default function Footer() {
  const socials = Object.entries(site.social).filter(([, v]) => v) as [string, string][];
  return (
    <footer className="tone-ink mt-32">
      <div className="mx-auto max-w-[1500px] px-5 py-20 md:px-10">
        <p className="display max-w-5xl text-[clamp(3rem,9vw,9rem)]">Your next beauty <em className="!text-pink">moment</em> starts here.</p>
        <div className="mt-10"><BookLink variant="light" /></div>
        <div className="mt-20 grid gap-12 border-t border-white/15 pt-10 md:grid-cols-4">
          <div>
            <p className="display text-4xl tracking-[0.18em]">YUWA</p>
            <p className="mt-3 text-sm text-white/70">Hair &amp; beauty, {site.city} {site.region}.</p>
          </div>
          <nav aria-label="Footer" className="label space-y-3">
            {[["/about", "About"], ["/services", "Services"], ["/work", "Our Work"], ["/journal", "Journal"], ["/contact", "Contact"]].map(([h, l]) => (
              <Link key={h} href={h} className="link-u block w-fit">{l}</Link>
            ))}
          </nav>
          <div className="space-y-2 text-sm text-white/80">
            <p className="label text-white/50">Studio</p>
            <p>{site.address ? `${site.address.street}, ${site.address.suburb} ${site.address.postcode}` : site.addressNote}</p>
            {site.phone && <p><a href={`tel:${site.phone}`}>{site.phone}</a></p>}
            {site.email && <p><a href={`mailto:${site.email}`}>{site.email}</a></p>}
          </div>
          <div className="space-y-2 text-sm text-white/80">
            <p className="label text-white/50">Follow</p>
            {socials.length ? socials.map(([k, v]) => <p key={k}><a className="link-u capitalize" href={v} rel="noopener">{k}</a></p>) : <p>Social links coming soon.</p>}
          </div>
        </div>
        <p className="mt-16 text-xs text-white/50">© {new Date().getFullYear()} {site.name}. Website by DeusX.</p>
      </div>
    </footer>
  );
}
