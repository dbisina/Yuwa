import Link from "next/link";
import BookLink from "@/components/BookLink";
import PageHead from "@/components/PageHead";
import PhoneMock from "@/components/PhoneMock";
import { Reveal } from "@/components/Reveal";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { appPage } = await getContent();
  return meta(appPage.seoTitle, appPage.seoDescription, "/app");
}

const screens = ["book", "remind", "looks"] as const;
const tones = ["bg-blush", "bg-pink", "bg-butter", "bg-dusty"];

export default async function AppPage() {
  const { appPage: p, lookbook } = await getContent();
  return (
    <>
      <PageHead kicker={p.kicker} title={<>{p.title.before} <em>{p.title.accent}</em></>}>
        {p.intro && <p>{p.intro}</p>}
      </PageHead>
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <div tabIndex={0} role="group" aria-label="App concept screens" className="flex snap-x snap-mandatory gap-6 overflow-x-auto py-16 md:justify-center-safe md:gap-12 md:py-24">
          {screens.map((s, i) => <PhoneMock key={s} screen={s} looks={lookbook.items} className={`snap-center ${i === 1 ? "md:-translate-y-8" : ""}`} />)}
        </div>
        <h2 className="poster text-[clamp(3.5rem,10vw,9rem)] text-rose">{p.planTitle}</h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-2">
          {p.features.map((f, i) => (
            <li key={f.title}>
              <Reveal delay={i * 0.06} className={`h-full rounded-[2rem] p-8 md:p-12 ${tones[i % tones.length]}`}>
                <h3 className="display text-4xl md:text-5xl">{f.title}</h3>
                <p className="mt-4 max-w-sm">{f.body}</p>
              </Reveal>
            </li>
          ))}
        </ul>
        <section className="mt-24 text-center">
          <h2 className="display text-[clamp(2.4rem,5vw,4.5rem)]">{p.closingTitle.before} <em>{p.closingTitle.accent}</em></h2>
          <p className="mx-auto mt-5 max-w-md text-muted">{p.closingText}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <BookLink />
            <Link href="/contact" className="label press inline-flex min-h-12 items-center rounded-full border-2 border-ink px-6 hover:bg-ink hover:text-porcelain">Ask about the app</Link>
          </div>
        </section>
      </div>
    </>
  );
}
