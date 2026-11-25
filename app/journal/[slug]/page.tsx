import Link from "next/link";
import { notFound } from "next/navigation";
import Frame from "@/components/Frame";
import BookLink from "@/components/BookLink";
import { articles } from "@/content/journal";
import { site } from "@/content/site";
import { Ld, breadcrumbLd, meta } from "@/lib/seo";

export const generateStaticParams = () => articles.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = articles.find((x) => x.slug === slug);
  return a ? meta(a.title, a.dek, `/journal/${a.slug}`, { noindex: a.draft }) : {};
}

export default async function Article({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = articles.find((x) => x.slug === slug);
  if (!a) notFound();
  const related = articles.filter((x) => x.slug !== a.slug);
  const url = encodeURIComponent(`${site.url}/journal/${a.slug}`);
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.dek, datePublished: a.date, author: { "@type": "Organization", name: a.author }, publisher: { "@type": "Organization", name: site.name } };
  return (
    <article className="mx-auto max-w-3xl px-5 pt-36 md:px-10">
      <Ld data={ld} /><Ld data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Journal", path: "/journal" }, { name: a.title, path: `/journal/${a.slug}` }])} />
      <nav aria-label="Breadcrumb" className="label text-muted"><Link href="/journal" className="link-u">Journal</Link> / {a.category}</nav>
      <h1 className="display mt-6 text-[clamp(2.8rem,8vw,6rem)]">{a.title}</h1>
      <p className="mt-6 text-lg text-muted">{a.dek}</p>
      <p className="label mt-6 text-rose">By {a.author} · {a.mins} min read · {a.date}{a.draft ? " · Draft" : ""}</p>
      <div className="my-12"><Frame src={a.image.src} alt={a.image.alt} ratio="landscape" tone="blush" /><p className="mt-2 text-[0.7rem] text-muted">Reference photo: <a className="link-u" rel="noopener" href={a.image.page}>{a.image.author} / Unsplash</a></p></div>
      <div className="space-y-6 text-lg leading-relaxed">{a.body.map((p, i) => <p key={i}>{p}</p>)}</div>
      <div className="label mt-14 flex flex-wrap items-center gap-6 border-t hair pt-6">
        <span>Share</span>
        <a className="link-u" rel="noopener" target="_blank" href={`https://www.facebook.com/sharer/sharer.php?u=${url}`}>Facebook</a>
        <a className="link-u" rel="noopener" target="_blank" href={`https://twitter.com/intent/tweet?url=${url}&text=${encodeURIComponent(a.title)}`}>X</a>
        <a className="link-u" href={`mailto:?subject=${encodeURIComponent(a.title)}&body=${url}`}>Email</a>
      </div>
      <div className="mt-16"><BookLink /></div>
      {related.length > 0 && (
        <section className="mt-24 border-t hair pt-10"><h2 className="label mb-6">Related</h2>
          {related.map((r) => <Link key={r.slug} href={`/journal/${r.slug}`} className="display link-u block text-4xl">{r.title}</Link>)}
        </section>
      )}
    </article>
  );
}
