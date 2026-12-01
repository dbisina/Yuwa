import Link from "next/link";
import { isReference } from "@/content/model";
import { getContent } from "@/lib/content";
import BookLink from "./BookLink";

export default async function Footer() {
  const { site, general, lookbook } = await getContent();
  const socials = Object.entries(site.social).filter(([, v]) => v) as [string, string][];
  return (
    <footer className="on-dark mt-24 overflow-hidden rounded-t-[2.5rem] bg-berry text-porcelain md:rounded-t-[4rem]">
      <div className="mx-auto max-w-[1500px] px-5 pt-20 md:px-10 md:pt-28">
        <p className="display max-w-5xl text-[clamp(2.8rem,7.5vw,7.5rem)]">{general.footerTitle.before} <em>{general.footerTitle.accent}</em> {general.footerAfter}</p>
        <div className="mt-10"><BookLink variant="light" /></div>
        <div className="mt-20 grid gap-12 border-t border-white/20 pt-10 md:grid-cols-3">
          <nav aria-label="Footer" className="label grid grid-cols-2 content-start gap-3">
            {[["/about", "Our Story"], ["/services", "Services"], ["/work", "Lookbook"], ["/app", "The App"], ["/journal", "Journal"], ["/contact", "Contact"], ["/terms", "Terms"], ["/privacy", "Privacy"]].map(([h, l]) => (
              <Link key={h} href={h} className="link-u block w-fit">{l}</Link>
            ))}
          </nav>
          <div className="space-y-2 text-sm text-white/80">
            <p className="label text-pink">Studio</p>
            <p>{site.address ? `${site.address.street}, ${site.address.suburb} ${site.address.postcode}` : site.addressNote}</p>
            {site.phone && <p><a href={`tel:${site.phone}`}>{site.phone}</a></p>}
            {site.email && <p><a href={`mailto:${site.email}`}>{site.email}</a></p>}
          </div>
          <div className="space-y-2 text-sm text-white/80">
            <p className="label text-pink">Follow</p>
            {socials.length ? socials.map(([k, v]) => <p key={k}><a className="link-u capitalize" href={v} rel="noopener">{k}</a></p>) : <p>Social links coming soon.</p>}
          </div>
        </div>
        <p className="mt-14 text-xs text-white/75">© {new Date().getFullYear()} {site.name}, {site.city} {site.region}. Website by DeusX.
          {lookbook.items.some((w) => isReference(w.image)) && <> Reference photography from Unsplash, <Link href="/work#credits" className="underline">credited here</Link>.</>}</p>
        <p aria-hidden className="poster mt-8 select-none text-center text-[42vw] !leading-[0.78] text-rose min-[1500px]:text-[39rem]">{site.short}</p>
      </div>
    </footer>
  );
}
