import Link from "next/link";
import Frame from "@/components/Frame";
import BookLink from "@/components/BookLink";
import { Lines, Mask, Reveal } from "@/components/Reveal";
import { collections, fmtPrice, startingPrice } from "@/content/services";
import { work } from "@/content/work";
import { img } from "@/content/images";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Yuwa Hair World | Braids, Hair & Beauty in Adelaide",
  "Braids, cornrows, wig installs and makeup in Adelaide. See every service with price and duration, then book online.",
  "/",
);

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section className="relative min-h-[100svh] overflow-hidden pt-24">
        <div className="mx-auto grid max-w-[1500px] gap-8 px-5 md:grid-cols-12 md:px-10">
          <div className="relative z-10 flex flex-col justify-end pb-10 md:col-span-8 md:pb-20">
            <p className="label mb-6 text-rose">Hair &amp; beauty · Adelaide</p>
            <h1 className="display whitespace-nowrap text-[clamp(3.4rem,9vw,9.5rem)]">
              <Lines delay={0.2} lines={["Your beauty.", <span key="e">Your <em>expression.</em></span>, "Your moment."]} />
            </h1>
            <div className="mt-10 flex flex-wrap items-center gap-6">
              <BookLink />
              <Link href="/services" className="label link-u pb-1">Explore services</Link>
            </div>
          </div>
          <div className="relative md:col-span-4 md:-mt-6">
            <Mask delay={0.4}><Frame src={img.hero.src} alt={img.hero.alt} ratio="tall" tone="rose" priority sizes="(min-width:768px) 33vw, 90vw" /></Mask>
            <p className="label absolute -left-2 top-1/2 hidden origin-left -rotate-90 text-[0.6rem] text-muted md:block">Braids · Cornrows · Installs · Makeup</p>
          </div>
        </div>
      </section>

      {/* STATEMENT */}
      <section className="mx-auto max-w-[1500px] px-5 py-32 md:px-10 md:py-48">
        <Reveal>
          <p className="display max-w-6xl text-[clamp(2.2rem,6vw,6rem)] !leading-[1.02]">
            At Yuwa, beauty is more than the final look. It is the experience, the <em>confidence</em> and the artistry behind every detail.
          </p>
        </Reveal>
      </section>

      {/* SERVICES: editorial index */}
      <section className="tone-blush py-24 md:py-40">
        <div className="mx-auto max-w-[1500px] px-5 md:px-10">
          <Reveal className="mb-16 flex flex-wrap items-end justify-between gap-6">
            <h2 className="display text-[clamp(3rem,9vw,8rem)]">The <em>collection</em></h2>
            <Link href="/services" className="label link-u pb-1">All services &amp; prices →</Link>
          </Reveal>
          <ol className="border-t hair">
            {collections.map((c, i) => (
              <li key={c.slug} className="border-b hair">
                <Link href={`/services/${c.slug}`} className="group grid items-center gap-4 py-8 md:grid-cols-12 md:py-10">
                  <span className="label text-rose md:col-span-1">{String(i + 1).padStart(2, "0")}</span>
                  <span className="display text-[clamp(2rem,5vw,4.6rem)] transition-transform duration-700 ease-out-expo group-hover:translate-x-3 md:col-span-6">{c.title}</span>
                  <span className="max-w-sm text-sm text-muted md:col-span-3">{c.blurb}</span>
                  <span className="label md:col-span-2 md:text-right">
                    {startingPrice(c) !== null ? `From ${fmtPrice(startingPrice(c))}` : "Complimentary"} <span aria-hidden className="inline-block transition-transform duration-500 group-hover:translate-x-1">→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* SIGNATURE WORK */}
      <section className="mx-auto max-w-[1500px] px-5 py-24 md:px-10 md:py-40">
        <Reveal className="mb-14 grid gap-6 md:grid-cols-12">
          <h2 className="display text-[clamp(3rem,9vw,8rem)] md:col-span-8">Signature <em>work</em></h2>
          <p className="self-end text-sm text-muted md:col-span-4">The work is the proof. Reference photography shown until Yuwa&apos;s own is added.</p>
        </Reveal>
        <div className="grid grid-cols-6 items-end gap-3 md:gap-6">
          {work.slice(0, 4).map((w, i) => (
            <Mask key={w.id} delay={i * 0.1} className={["col-span-4 md:col-span-3", "col-span-2 md:col-span-2 md:translate-y-16", "col-span-3 md:col-span-2", "col-span-3 md:col-span-3"][i]}>
              <Frame src={w.src} alt={w.alt} ratio={w.ratio} tone={w.tone} label={w.title} />
            </Mask>
          ))}
        </div>
        <div className="mt-24"><Link href="/work" className="label link-u pb-1">See the full portfolio →</Link></div>
      </section>

      {/* EXPERIENCE + HOW BOOKING WORKS */}
      <section className="tone-ink py-24 md:py-40">
        <div className="mx-auto grid max-w-[1500px] gap-16 px-5 md:grid-cols-12 md:px-10">
          <div className="md:col-span-5">
            <p className="label mb-6 text-pink">The Yuwa experience</p>
            <h2 className="display text-[clamp(2.6rem,6vw,6rem)]">Not sure where to <em className="!text-pink">start?</em></h2>
            <p className="mt-8 max-w-md text-white/75">Book the complimentary 15-minute consultation, by phone or in person. Sit down with a stylist, talk through your hair, and learn what results are achievable.</p>
            <div className="mt-8"><BookLink id={59433565} variant="light">Book a free consultation</BookLink></div>
          </div>
          <ol className="md:col-span-6 md:col-start-7">
            {[
              ["Browse", "Explore every service with its starting price and duration."],
              ["Select", "Choose the exact style, size and length you want."],
              ["Book", "Pick a day and time from live availability. Add your extension colour in the notes."],
              ["Confirm", "You get a reference straight away. Final price and payment are confirmed by Yuwa."],
            ].map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.08}>
                <li className="grid grid-cols-[3rem_1fr] gap-4 border-t border-white/15 py-6">
                  <span className="label text-pink">{String(i + 1).padStart(2, "0")}</span>
                  <div><p className="display text-4xl">{t}</p><p className="mt-2 text-sm text-white/70">{d}</p></div>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
