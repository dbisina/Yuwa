import PageHead from "@/components/PageHead";
import Link from "next/link";
import BookLink from "@/components/BookLink";
import { Reveal } from "@/components/Reveal";
import { fmtDuration, fmtPrice } from "@/content/services";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { servicesPage } = await getContent();
  return meta(servicesPage.seoTitle, servicesPage.seoDescription, "/services");
}

export default async function Services() {
  const { servicesPage: p, services: { collections } } = await getContent();
  return (
    <>
    <PageHead kicker={p.kicker} title={<>{p.title.before} <em>{p.title.accent}</em></>}>
      {p.intro && <p>{p.intro}</p>}
    </PageHead>
    <div className="mx-auto max-w-[1500px] px-5 pb-12 md:px-10">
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
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b hair py-4 first:border-t">
                    <div>
                      <p className="font-medium">{v.name}</p>
                      <p className="text-xs text-muted">{fmtDuration(v.mins)}{v.note ? ` · ${v.note}` : ""}</p>
                    </div>
                    <div className="flex items-center gap-5">
                      <span className="display text-2xl md:text-3xl">{fmtPrice(v.price)}</span>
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
    </>
  );
}
