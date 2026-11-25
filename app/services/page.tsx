import Link from "next/link";
import BookLink from "@/components/BookLink";
import { Reveal } from "@/components/Reveal";
import { collections, fmtDuration, fmtPrice } from "@/content/services";
import { meta } from "@/lib/seo";

export const metadata = meta("Services & Prices", "Braids, cornrows, crochet, wig installs, sew-ins and makeup in Adelaide, with every price and duration listed.", "/services");

export default function Services() {
  return (
    <div className="mx-auto max-w-[1500px] px-5 pb-12 pt-36 md:px-10">
      <p className="label text-rose">Services</p>
      <h1 className="display mt-4 text-[clamp(3.4rem,11vw,10rem)]">Choose your <em>style</em></h1>
      <p className="mt-8 max-w-xl text-muted">Every price and duration is listed. A 15% surcharge applies on public holidays.</p>
      <nav aria-label="Service collections" className="label mt-12 flex flex-wrap gap-x-8 gap-y-3 border-y hair py-5">
        {collections.map((c) => <a key={c.slug} href={`#${c.slug}`} className="link-u">{c.title}</a>)}
      </nav>

      <div className="mt-8 divide-y hair">
        {collections.map((c) => (
          <section key={c.slug} id={c.slug} className="scroll-mt-28 py-16 md:py-24">
            <div className="grid gap-10 md:grid-cols-12">
              <Reveal className="md:col-span-5">
                <p className="label text-rose">{c.kicker}</p>
                <h2 className="display mt-3 text-[clamp(2.6rem,6vw,5.5rem)]">{c.title}</h2>
                <p className="mt-6 max-w-sm text-muted">{c.blurb}</p>
                <Link href={`/services/${c.slug}`} className="label link-u mt-8 inline-block pb-1">Details, prep &amp; aftercare →</Link>
              </Reveal>
              <ul className="md:col-span-7">
                {c.variants.map((v) => (
                  <li key={v.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 border-b hair py-4 first:border-t">
                    <div>
                      <p className="font-medium">{v.name}</p>
                      <p className="text-xs text-muted">{fmtDuration(v.mins)}{v.note ? ` · ${v.note}` : ""}</p>
                    </div>
                    <div className="flex items-center gap-5">
                      <span className="display text-3xl">{fmtPrice(v.price)}</span>
                      <BookLink id={v.id} variant="ghost" className="!px-4">Book</BookLink>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
