import type { MetadataRoute } from "next";
import { getContent } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { site, services, journal } = await getContent();
  const pages = ["", "/about", "/services", "/work", "/app", "/journal", "/book", "/contact"];
  return [
    ...pages.map((p) => ({ url: `${site.url}${p}`, priority: p === "" ? 1 : 0.8 })),
    ...services.collections.map((c) => ({ url: `${site.url}/services/${c.slug}`, priority: 0.7 })),
    ...journal.articles.filter((a) => !a.draft).map((a) => ({ url: `${site.url}/journal/${a.slug}`, priority: 0.5 })),
  ];
}
