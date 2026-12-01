import PageHead from "@/components/PageHead";
import Link from "next/link";
import Frame from "@/components/Frame";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { journalPage } = await getContent();
  return meta(journalPage.seoTitle, journalPage.seoDescription, "/journal");
}

export default async function Journal() {
  const { journalPage: p, journal: { articles } } = await getContent();
  return (
    <>
    <PageHead kicker={p.kicker} title={<>{p.title.before} <em>{p.title.accent}</em></>}>{p.intro && <p>{p.intro}</p>}</PageHead>
    <div className="mx-auto max-w-[1500px] px-5 md:px-10">
      {articles.length === 0 && <p className="mt-16 text-muted">No articles yet.</p>}
      <ul className="mt-16 grid gap-12 md:grid-cols-2">
        {articles.map((a) => (
          <li key={a.slug}>
            <Link href={`/journal/${a.slug}`} className="group block">
              <div className="overflow-hidden"><div className="transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.03]"><Frame src={a.image.src} alt={a.image.alt} ratio="landscape" tone="blush" /></div></div>
              <p className="label mt-5 text-rose">{a.category} · {a.mins} min read{a.draft ? " · Draft" : ""}</p>
              <h2 className="display mt-2 text-4xl md:text-5xl">{a.title}</h2>
              <p className="mt-3 max-w-md text-sm text-muted">{a.dek}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
    </>
  );
}
