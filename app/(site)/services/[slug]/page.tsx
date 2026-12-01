import Link from "next/link";
import { notFound } from "next/navigation";
import BookLink from "@/components/BookLink";
import Frame from "@/components/Frame";
import { Mask, Reveal } from "@/components/Reveal";
import { bySlug, fmtDuration, fmtPrice, startingPrice, type Collection } from "@/content/services";
import type { Service } from "@/content/model";
import { getContent } from "@/lib/content";
import { Ld, breadcrumbLd, meta } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
const find = (list: Service[], slug: string) => bySlug(list as Collection[], slug) as Service | undefined;

export async function generateMetadata({ params }: Props) {
  const c = find((await getContent()).services.collections, (await params).slug);
  if (!c) return {};
  const from = startingPrice(c);
  return meta(`${c.title} in Adelaide`, `${c.blurb}${from ? ` From $${from}.` : ""} See durations and book online.`, `/services/${c.slug}`);
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const { site, services: { collections }, lookbook, servicesPage } = await getContent();
  const c = find(collections, slug);
  if (!c) notFound();
  const related = lookbook.items.filter((w) => w.service === c.slug).slice(0, 3);
  const others = collections.filter((o) => o.slug !== c.slug).slice(0, 3);
  const serviceLd = {
    "@context": "https://schema.org", "@type": "Service", name: c.title, description: c.blurb,
    provider: { "@type": "HairSalon", name: site.name }, areaServed: { "@type": "City", name: site.city },
    offers: c.variants.filter((v) => v.price).map((v) => ({ "@type": "Offer", name: v.name, price: v.price, priceCurrency: "AUD", url: `${site.url}/services/${c.slug}` })),
  };

  return (
    <article className="pt-32">
      <Ld data={serviceLd} />
      <Ld data={breadcrumbLd(site.url, [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }, { name: c.title, path: `/services/${c.slug}` }])} />
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <nav aria-label="Breadcrumb" className="label text-muted">
          <Link href="/" className="link-u">Home</Link> / <Link href="/services" className="link-u">Services</Link> / <span className="text-ink">{c.title}</span>
        </nav>
        <div className="mt-10 grid gap-10 md:grid-cols-12">
          <div className="md:col-span-7">
            <p className="label text-rose">{c.kicker}</p>
            <h1 className="display mt-4 text-[clamp(3.2rem,9vw,8.5rem)]">{c.title}</h1>
            <p className="mt-8 max-w-lg text-lg">{c.result}</p>
            <div className="mt-8"><BookLink /></div>
          </div>
          <Mask className="md:col-span-4 md:col-start-9"><Frame src={c.image.src} alt={c.image.alt || c.title} ratio="tall" tone={c.tone} priority /></Mask>
        </div>

        <section className="mt-24" aria-labelledby="opts">
          <h2 id="opts" className="label mb-6">Options, duration &amp; price</h2>
          <ul>
            {c.variants.map((v) => (
              <li key={v.id} className="grid items-center gap-3 border-t hair py-5 md:grid-cols-12">
                <p className="display text-3xl md:col-span-5">{v.name}</p>
                <p className="text-sm text-muted md:col-span-3">{fmtDuration(v.mins)}{v.note ? ` · ${v.note}` : ""}</p>
                <p className="display text-3xl md:col-span-2">{fmtPrice(v.price)}</p>
                <div className="md:col-span-2 md:text-right"><BookLink id={v.id} variant="ghost">Book</BookLink></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-24 grid gap-10 md:grid-cols-2">
          <Reveal><h2 className="label mb-4 text-rose">Preparation</h2><ul className="space-y-3">{c.prep.map((p) => <li key={p} className="border-t hair pt-3">{p}</li>)}</ul></Reveal>
          <Reveal delay={0.1}>
            <h2 className="label mb-4 text-rose">Aftercare</h2>
            {c.aftercare?.length ? <ul className="space-y-3">{c.aftercare.map((p) => <li key={p} className="border-t hair pt-3">{p}</li>)}</ul>
              : <p className="border-t hair pt-3 text-muted">{servicesPage.aftercareFallback}</p>}
          </Reveal>
        </section>

        {related.length > 0 && (
          <section className="mt-24"><h2 className="label mb-6">From the portfolio</h2>
            <div className="grid gap-4 md:grid-cols-3">{related.map((w) => <Frame key={w.id} src={w.image.src} alt={w.image.alt} ratio="portrait" tone={c.tone} label={w.title} />)}</div>
          </section>
        )}

        <section className="mt-24 border-t hair pt-10"><h2 className="label mb-6">Continue exploring</h2>
          <ul className="grid gap-4 md:grid-cols-3">{others.map((o) => (
            <li key={o.slug}><Link href={`/services/${o.slug}`} className="display link-u text-4xl">{o.title}</Link></li>))}</ul>
        </section>
      </div>
    </article>
  );
}
