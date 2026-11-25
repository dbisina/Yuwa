import PageHead from "@/components/PageHead";
import WorkGallery from "@/components/WorkGallery";
import BookLink from "@/components/BookLink";
import { meta } from "@/lib/seo";
import { img } from "@/content/images";

export const metadata = meta("Our Work", "Braids, cornrows, installs and makeup by Yuwa Hair World, Adelaide. Browse the portfolio by category.", "/work");

export default function Work() {
  return (
    <>
    <PageHead kicker="Lookbook" title={<>Find your <em>next look</em></>}>
      <p>Reference photography for now: these images show the kind of looks Yuwa offers but are not Yuwa&apos;s own. Filter, then tap any image for full screen.</p>
    </PageHead>
    <div className="mx-auto max-w-[1500px] px-5 pt-14 md:px-10">
      <WorkGallery />
      <div className="mt-24 flex justify-center"><BookLink>Book your look</BookLink></div>
      <p id="credits" className="mt-16 scroll-mt-28 text-xs text-muted">Photo credits (Unsplash): {Object.values(img).map((p, i) => <span key={p.page}>{i > 0 && ", "}<a className="underline" rel="noopener" href={p.page}>{p.author}</a></span>)}.</p>
    </div>
    </>
  );
}
