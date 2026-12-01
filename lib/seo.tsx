import type { Metadata } from "next";
import type { Content } from "@/content/model";
import { getContent } from "./content";

export async function meta(title: string, description: string, path: string, opts: { noindex?: boolean } = {}): Promise<Metadata> {
  const { site } = await getContent();
  const url = `${site.url}${path}`;
  return {
    title, description, alternates: { canonical: url },
    robots: opts.noindex ? { index: false, follow: true } : undefined,
    openGraph: { title, description, url, siteName: site.name, locale: "en_AU", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

// Only supplied fields are emitted. Add address, phone and socials in the CRM and they appear here automatically.
export function localBusinessLd({ site, services }: Content) {
  const sameAs = Object.values(site.social).filter(Boolean);
  return {
    "@context": "https://schema.org", "@type": "HairSalon", name: site.name, url: site.url,
    areaServed: { "@type": "City", name: site.city },
    ...(site.phone && { telephone: site.phone }),
    ...(site.email && { email: site.email }),
    ...(site.address && { address: { "@type": "PostalAddress", streetAddress: site.address.street, addressLocality: site.address.suburb, postalCode: site.address.postcode, addressRegion: site.region, addressCountry: site.country } }),
    ...(site.hours && { openingHours: site.hours.map((h) => `${h.day} ${h.time}`) }),
    ...(sameAs.length && { sameAs }),
    hasOfferCatalog: {
      "@type": "OfferCatalog", name: "Services",
      itemListElement: services.collections.map((c) => ({ "@type": "OfferCatalog", name: c.title, url: `${site.url}/services/${c.slug}` })),
    },
  };
}

export function breadcrumbLd(siteUrl: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${siteUrl}${it.path}` })),
  };
}

// The text now comes from an editor, so "<" is escaped to keep it from closing the script tag.
export const Ld = ({ data }: { data: object }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
);
