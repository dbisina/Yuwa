import Link from "next/link";
import BookLink from "@/components/BookLink";
import PageHead from "@/components/PageHead";
import PhoneMock from "@/components/PhoneMock";
import { Reveal } from "@/components/Reveal";
import { appFeatures } from "@/content/story";
import { meta } from "@/lib/seo";

export const metadata = meta("The Yuwa App (Coming Soon)", "A Yuwa Hair World app is in development: booking, reminders, prep checklists and saved looks.", "/app");

const screens = ["book", "remind", "looks"] as const;
const tones = ["bg-blush", "bg-pink", "bg-butter", "bg-dusty"];

export default function AppPage() {
  return (
    <>
      <PageHead kicker="Coming soon" title={<>Your chair, <em>in your pocket.</em></>}>
        <p>We are building a Yuwa app. It is not in the app stores yet, and the screens below are concepts that may change.</p>
      </PageHead>
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <div tabIndex={0} role="group" aria-label="App concept screens" className="flex snap-x snap-mandatory gap-6 overflow-x-auto py-16 md:justify-center-safe md:gap-12 md:py-24">
          {screens.map((s, i) => <PhoneMock key={s} screen={s} className={`snap-center ${i === 1 ? "md:-translate-y-8" : ""}`} />)}
        </div>
        <h2 className="poster text-[clamp(3.5rem,10vw,9rem)] text-rose">What we are planning</h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-2">
          {appFeatures.map(([t, d], i) => (
            <li key={t}>
              <Reveal delay={i * 0.06} className={`h-full rounded-[2rem] p-8 md:p-12 ${tones[i]}`}>
                <h3 className="display text-4xl md:text-5xl">{t}</h3>
                <p className="mt-4 max-w-sm">{d}</p>
              </Reveal>
            </li>
          ))}
        </ul>
        <section className="mt-24 text-center">
          <h2 className="display text-[clamp(2.4rem,5vw,4.5rem)]">Until then, book <em>right here.</em></h2>
          <p className="mx-auto mt-5 max-w-md text-muted">Online booking already works on this site. Want to hear when the app launches? Send us a note.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <BookLink />
            <Link href="/contact" className="label press inline-flex min-h-12 items-center rounded-full border-2 border-ink px-6 hover:bg-ink hover:text-porcelain">Ask about the app</Link>
          </div>
        </section>
      </div>
    </>
  );
}
