import Image from "next/image";
import BookLink from "@/components/BookLink";
import PageHead from "@/components/PageHead";
import ScrollWords from "@/components/ScrollWords";
import { Mask, Reveal } from "@/components/Reveal";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { about } = await getContent();
  return meta(about.seoTitle, about.seoDescription, "/about");
}

export default async function About() {
  const { about: a } = await getContent();
  return (
    <>
      <PageHead kicker={a.kicker} title={<>{a.title.before} <em>{a.title.accent}</em></>}>
        {a.intro && <p>{a.intro}</p>}
      </PageHead>
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <ScrollWords className="display mx-auto max-w-5xl py-24 text-center text-[clamp(2rem,4.8vw,4.6rem)] !leading-[1.14] md:py-40" text={a.statement} />
        {a.beliefs.map((b, i) => (
          <section key={`${b.accent}-${i}`} className="grid items-center gap-10 py-12 md:grid-cols-12 md:py-20">
            <Reveal className={`md:col-span-5 ${i % 2 ? "md:order-2 md:col-start-8" : ""}`}>
              <h2 className="display text-[clamp(3rem,6.5vw,6.5rem)]">{b.title} <em>{b.accent}</em></h2>
              <p className="mt-6 max-w-sm text-lg text-muted">{b.body}</p>
            </Reveal>
            <div className={`grid grid-cols-2 items-start gap-3 md:col-span-6 md:gap-5 ${i % 2 ? "md:order-1 md:col-start-1" : "md:col-start-7"}`}>
              {[b.photo1, b.photo2].map((p, j) => (
                <Mask key={`${p.src}-${j}`} delay={j * 0.1} className={j ? "mt-14" : ""}>
                  <div className={`zoom relative aspect-[3/4] overflow-hidden ${j ? "rounded-b-full" : "rounded-t-full"}`}><Image src={p.src} alt={p.alt} fill sizes="(min-width:768px) 25vw, 45vw" className="object-cover" /></div>
                </Mask>
              ))}
            </div>
          </section>
        ))}
        <section className="mt-16 grid items-center gap-8 rounded-[2.5rem] bg-blush p-8 md:flex md:p-16">
          {a.founderPhoto.src && <div className="relative aspect-[3/4] w-full max-w-xs shrink-0 overflow-hidden rounded-t-full"><Image src={a.founderPhoto.src} alt={a.founderPhoto.alt} fill sizes="320px" className="object-cover" /></div>}
          <div>
            <p className="label text-berry">{a.founderKicker}</p>
            <p className="display mt-4 max-w-3xl text-4xl md:text-5xl">{a.founderTitle.before} <em>{a.founderTitle.accent}</em></p>
            <p className="mt-5 max-w-xl whitespace-pre-line text-muted">{a.founderText}</p>
            <div className="mt-8"><BookLink /></div>
          </div>
        </section>
      </div>
    </>
  );
}
