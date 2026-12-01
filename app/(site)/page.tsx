import Image from "next/image";
import Link from "next/link";
import BookLink from "@/components/BookLink";
import Marquee, { PausableRows } from "@/components/Marquee";
import PhoneMock from "@/components/PhoneMock";
import ScrollWords from "@/components/ScrollWords";
import { Lines, Mask, Reveal } from "@/components/Reveal";
import { isReference } from "@/content/model";
import type { Img } from "@/content/images";
import { fmtPrice, startingPrice } from "@/content/services";
import type { WorkItem } from "@/content/work";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { home } = await getContent();
  return { ...await meta(home.seoTitle, home.seoDescription, "/"), title: { absolute: home.seoTitle } };
}

const cardTones = ["bg-rose text-white", "bg-pink text-ink", "bg-butter text-ink", "bg-blush text-ink", "bg-berry text-porcelain", "bg-dusty text-ink", "bg-ink text-porcelain"];
const chapterTones = ["bg-blush text-ink", "bg-pink text-ink", "on-dark bg-berry text-porcelain", "on-rose bg-rose text-white"];
// The shape of each hero arch, left to right.
const hero = [
  { wrap: "", height: "h-[34svh] md:h-[52svh]" },
  { wrap: "", height: "h-[42svh] md:h-[66svh]" },
  { wrap: "hidden md:block", height: "h-[58svh]" },
  { wrap: "hidden md:block", height: "h-[46svh]" },
];

function Photo({ p, className, sizes, priority }: { p: Pick<Img, "src" | "alt">; className: string; sizes: string; priority?: boolean }) {
  return <div className={`zoom relative overflow-hidden ${className}`}><Image src={p.src} alt={p.alt} fill sizes={sizes} priority={priority} className="object-cover" /></div>;
}

const strip = (items: WorkItem[]) => items.map((w) => (
  <Link key={w.id} href="/work" className="mr-3 block w-[58vw] max-w-[320px] shrink-0 md:mr-5">
    <Photo p={w.image} className="aspect-[4/5] rounded-[1.75rem]" sizes="320px" />
    <span className="label mt-3 block">{w.title}</span>
  </Link>
));

export default async function Home() {
  const { home: h, services, lookbook, appPage, book } = await getContent();
  const looks = lookbook.items;
  const rows = [looks.slice(0, 8), looks.length > 8 ? looks.slice(8, 16) : looks.slice(0, 8).reverse()];
  return (
    <>
      {/* HERO */}
      <section className="on-rose overflow-hidden bg-rose pt-28 text-white md:pt-36">
        <div className="mx-auto max-w-[1500px] px-5 text-center md:px-10">
          <p className="label">{h.kicker}</p>
          <h1 className="display mx-auto mt-5 text-[clamp(3.1rem,10vw,10rem)] !leading-[0.94]">
            <Lines delay={0.1} lines={[h.line1, <em key="e">{h.line2}</em>, h.line3]} />
          </h1>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-6">
            <BookLink variant="light" />
            <Link href="/work" className="label link-u pb-1">{h.lookbookLink}</Link>
          </div>
        </div>
        <div className="mx-auto mt-14 grid max-w-[1500px] grid-cols-2 items-end gap-3 px-3 md:grid-cols-4 md:gap-5 md:px-10">
          {h.heroPhotos.slice(0, 4).map((p, i) => (
            <Mask key={`${p.src}-${i}`} delay={0.25 + i * 0.08} className={hero[i].wrap}>
              <Photo p={p} priority={i < 2} sizes="(min-width:768px) 25vw, 50vw" className={`rounded-t-full ${hero[i].height}`} />
            </Mask>
          ))}
        </div>
      </section>

      {/* TICKER */}
      <Marquee speed={32} className="bg-butter py-5 text-ink">
        {h.ticker.map((t) => <span key={t} className="poster flex items-center gap-8 whitespace-nowrap pr-8 text-5xl md:text-7xl">{t}<span aria-hidden className="text-rose">✿</span></span>)}
      </Marquee>

      {/* STATEMENT */}
      <section className="mx-auto max-w-[1300px] px-5 py-28 md:px-10 md:py-44">
        <ScrollWords className="display text-center text-[clamp(2.2rem,5.4vw,5.4rem)] !leading-[1.1]" text={h.statement} />
      </section>

      {/* STORY: stacked chapters */}
      <section aria-labelledby="story" className="mx-auto max-w-[1500px] px-3 md:px-10">
        <h2 id="story" className="poster mb-10 px-2 text-[clamp(4rem,13vw,12.5rem)] text-rose">{h.storyTitle}</h2>
        <ol>
          {h.chapters.map((c, i) => (
            <li key={`${c.when}-${i}`} className="sticky mb-6" style={{ top: `${5.5 + i * 0.9}rem` }}>
              <article className={`grid overflow-hidden rounded-[2rem] md:h-[min(72svh,640px)] md:grid-cols-2 ${chapterTones[i % chapterTones.length]}`}>
                <div className="flex flex-col justify-center gap-6 p-7 md:gap-10 md:p-14">
                  <p className="label">Chapter {i + 1} · {c.when}</p>
                  <div>
                    <h3 className="display text-[clamp(2.4rem,5vw,5.2rem)]">{c.title} <em className={i % 4 === 1 ? "!text-berry" : ""}>{c.accent}</em></h3>
                    <p className="mt-5 max-w-md md:text-lg">{c.body}</p>
                  </div>
                </div>
                <Photo p={c.image} className="h-[28svh] md:h-full" sizes="(min-width:768px) 50vw, 95vw" />
              </article>
            </li>
          ))}
        </ol>
        <div className="mt-6 text-center"><BookLink id={book.consultServiceId} variant="ghost">{h.consultButton}</BookLink></div>
      </section>

      {/* SERVICES: colour-coded cards */}
      <section className="mx-auto max-w-[1500px] px-3 py-24 md:px-10 md:py-40">
        <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-6 px-2">
          <h2 className="display text-[clamp(3rem,8vw,7.5rem)]">{h.servicesTitle.before} <em>{h.servicesTitle.accent}</em></h2>
          <Link href="/services" className="label link-u pb-1">{h.servicesLink} →</Link>
        </Reveal>
        <ul className="grid gap-3 sm:grid-cols-2 md:gap-5 lg:grid-cols-4">
          {services.collections.map((c, i) => (
            <li key={c.slug} className={i === 0 ? "sm:col-span-2" : ""}>
              <Link href={`/services/${c.slug}`} className={`press zoom flex h-full flex-col rounded-[2rem] p-3 ${cardTones[i % cardTones.length]}`}>
                <Photo p={c.image} className="h-64 rounded-[1.4rem] md:h-72" sizes="(min-width:1024px) 40vw, 95vw" />
                <div className="flex flex-1 flex-col gap-3 px-3 pb-3 pt-5">
                  <h3 className="poster text-5xl">{c.title}</h3>
                  <p className="text-sm">{c.blurb}</p>
                  <span className="label mt-auto w-fit rounded-full bg-porcelain px-4 py-2.5 text-ink">{startingPrice(c) !== null ? `From ${fmtPrice(startingPrice(c))}` : "See options"} →</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* LOOKBOOK strips */}
      <section aria-labelledby="looks" className="overflow-hidden bg-blush py-24 md:py-32">
        <div className="mx-auto mb-12 flex max-w-[1500px] flex-wrap items-end justify-between gap-6 px-5 md:px-10">
          <h2 id="looks" className="poster text-[clamp(4rem,13vw,12rem)] text-rose">{h.lookTitle}</h2>
          {h.lookNote && looks.some((w) => isReference(w.image)) && <p className="max-w-sm text-sm">{h.lookNote}</p>}
        </div>
        <PausableRows rows={rows.map(strip)} />
        <div className="mt-8 text-center"><Link href="/work" className="label press inline-flex min-h-12 items-center rounded-full bg-ink px-7 text-porcelain hover:bg-rose">See all {looks.length} looks →</Link></div>
      </section>

      {/* APP */}
      <section aria-labelledby="app" className="mx-auto max-w-[1500px] px-3 pt-24 md:px-10 md:pt-40">
        <div className="on-dark grid gap-12 overflow-hidden rounded-[2.5rem] bg-ink px-6 pt-12 text-porcelain md:grid-cols-2 md:p-16">
          <div className="self-center">
            {h.appBadge && <p className="label w-fit rounded-full bg-butter px-4 py-2 text-ink">{h.appBadge}</p>}
            <h2 id="app" className="display mt-6 text-[clamp(2.8rem,6vw,6rem)]">{h.appTitle.before} <em>{h.appTitle.accent}</em></h2>
            <p className="mt-6 max-w-md text-white/80">{h.appText}</p>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2">
              {appPage.features.map((f) => <li key={f.title} className="border-t border-white/20 pt-4"><p className="poster text-3xl text-pink">{f.title}</p><p className="mt-1 text-sm text-white/75">{f.body}</p></li>)}
            </ul>
            <Link href="/app" className="label press mt-10 inline-flex min-h-12 items-center rounded-full bg-rose px-7 text-white hover:bg-porcelain hover:text-ink">{h.appButton} →</Link>
          </div>
          <div className="flex h-[420px] items-start justify-center gap-4 md:h-auto md:items-center">
            <PhoneMock screen="book" looks={looks} className="-rotate-6 md:self-center" />
            <PhoneMock screen="looks" looks={looks} className="mt-16 hidden rotate-6 lg:block md:self-center" />
          </div>
        </div>
      </section>
    </>
  );
}
