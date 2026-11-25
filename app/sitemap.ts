import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { collections } from "@/content/services";
import { articles } from "@/content/journal";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/services", "/work", "/app", "/journal", "/book", "/contact"];
  return [
    ...pages.map((p) => ({ url: `${site.url}${p}`, priority: p === "" ? 1 : 0.8 })),
    ...collections.map((c) => ({ url: `${site.url}/services/${c.slug}`, priority: 0.7 })),
    ...articles.filter((a) => !a.draft).map((a) => ({ url: `${site.url}/journal/${a.slug}`, priority: 0.5 })),
  ];
}
