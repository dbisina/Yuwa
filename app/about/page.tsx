import Image from "next/image";
import BookLink from "@/components/BookLink";
import PageHead from "@/components/PageHead";
import ScrollWords from "@/components/ScrollWords";
import { Mask, Reveal } from "@/components/Reveal";
import { img } from "@/content/images";
import { meta } from "@/lib/seo";

export const metadata = meta("Our Story", "The philosophy behind Yuwa Hair World: braiding, installs and makeup in Adelaide, done with care.", "/about");

const beliefs = [
  { title: "Clarity", accent: "first.", body: "Every service lists its price and duration up front, so there is no guessing before you sit down.", photos: [img.pinkFro, img.brickBraids] },
  { title: "Prepared", accent: "together.", body: "Clear preparation guidance means your appointment starts on time and your style sits beautifully.", photos: [img.closeTwists, img.backBraids] },
  { title: "Start by", accent: "talking.", body: "A complimentary 15-minute consultation, by phone or in person, for anyone unsure where to begin.", photos: [img.pinkLaugh, img.flowers] },
];

export default function About() {
  return (
    <>
      <PageHead kicker="Our story" title={<>Beauty is <em>an art.</em></>}>
        <p>Braids, cornrows, crochet, installs and makeup in Adelaide.</p>
      </PageHead>
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <ScrollWords className="display mx-auto max-w-5xl py-24 text-center text-[clamp(2rem,4.8vw,4.6rem)] !leading-[1.14] md:py-40"
          text="At Yuwa, beauty is more than the final look. It is the experience, the confidence and the artistry behind every detail." />
        {beliefs.map((b, i) => (
          <section key={b.accent} className="grid items-center gap-10 py-12 md:grid-cols-12 md:py-20">
            <Reveal className={`md:col-span-5 ${i % 2 ? "md:order-2 md:col-start-8" : ""}`}>
              <h2 className="display text-[clamp(3rem,6.5vw,6.5rem)]">{b.title} <em>{b.accent}</em></h2>
              <p className="mt-6 max-w-sm text-lg text-muted">{b.body}</p>
            </Reveal>
            <div className={`grid grid-cols-2 items-start gap-3 md:col-span-6 md:gap-5 ${i % 2 ? "md:order-1 md:col-start-1" : "md:col-start-7"}`}>
              {b.photos.map((p, j) => (
                <Mask key={p.src} delay={j * 0.1} className={j ? "mt-14" : ""}>
                  <div className={`zoom relative aspect-[3/4] overflow-hidden ${j ? "rounded-b-full" : "rounded-t-full"}`}><Image src={p.src} alt={p.alt} fill sizes="(min-width:768px) 25vw, 45vw" className="object-cover" /></div>
                </Mask>
              ))}
            </div>
          </section>
        ))}
        <section className="mt-16 rounded-[2.5rem] bg-blush p-8 md:p-16">
          <p className="label text-berry">Founder story, coming</p>
          <p className="display mt-4 max-w-3xl text-4xl md:text-5xl">This space is reserved for the founder&apos;s <em>own words.</em></p>
          <p className="mt-5 max-w-xl text-muted">Portrait, team and credentials will be added once supplied, and not before.</p>
          <div className="mt-8"><BookLink /></div>
        </section>
      </div>
    </>
  );
}
