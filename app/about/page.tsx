import Frame from "@/components/Frame";
import BookLink from "@/components/BookLink";
import { Mask, Reveal } from "@/components/Reveal";
import { meta } from "@/lib/seo";

export const metadata = meta("About", "The philosophy behind Yuwa Hair World: braiding, installs and makeup in Adelaide, done with care.", "/about");

export default function About() {
  return (
    <div className="mx-auto max-w-[1500px] px-5 pt-36 md:px-10">
      <p className="label text-rose">About</p>
      <h1 className="display mt-4 text-[clamp(3.4rem,11vw,10rem)]">Beauty is <em>an art.</em></h1>
      <div className="mt-20 grid gap-12 md:grid-cols-12">
        <Mask className="md:col-span-5"><Frame alt="Portrait of the Yuwa founder" ratio="tall" tone="rose" label="Founder portrait - to be supplied" /></Mask>
        <div className="space-y-8 md:col-span-6 md:col-start-7 md:pt-24">
          <Reveal><p className="display text-[clamp(1.9rem,3.6vw,3.2rem)] !leading-[1.1]">At Yuwa, beauty is more than the final look. It is the experience, the confidence and the artistry behind every detail.</p></Reveal>
          <Reveal delay={0.1}><p className="text-muted">Yuwa works across braids, cornrows, crochet, installs and makeup. New here? A complimentary 15-minute consultation, by phone or in person, gives you clear direction on what is achievable before you commit.</p></Reveal>
          <Reveal delay={0.15}><p className="border-l-2 border-rose pl-4 text-sm text-muted"><span className="label text-ink">Founder story - coming</span><br />This space is reserved for the founder&apos;s own words, team and credentials. They will be added once supplied, and not before.</p></Reveal>
        </div>
      </div>
      <section className="mt-32 grid gap-8 border-t hair pt-12 md:grid-cols-3">
        {[["Clarity first", "Every service lists its price and duration up front."],
          ["Prepared together", "Clear preparation guidance so your appointment runs smoothly."],
          ["Start with a conversation", "A free consultation for anyone unsure where to begin."]].map(([t, d], i) => (
          <Reveal key={t} delay={i * 0.08}><h2 className="display text-4xl">{t}</h2><p className="mt-3 text-sm text-muted">{d}</p></Reveal>
        ))}
      </section>
      <div className="mt-20"><BookLink /></div>
    </div>
  );
}
