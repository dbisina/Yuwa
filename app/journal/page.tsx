import Link from "next/link";
import Frame from "@/components/Frame";
import { articles } from "@/content/journal";
import { meta } from "@/lib/seo";

export const metadata = meta("Journal", "Styling guides and beauty inspiration from Yuwa Hair World, Adelaide.", "/journal");

export default function Journal() {
  return (
    <div className="mx-auto max-w-[1500px] px-5 pt-36 md:px-10">
      <p className="label text-rose">Journal</p>
      <h1 className="display mt-4 text-[clamp(3.4rem,11vw,10rem)]">The <em>journal</em></h1>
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
  );
}
