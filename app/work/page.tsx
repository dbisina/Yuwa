import WorkGallery from "@/components/WorkGallery";
import BookLink from "@/components/BookLink";
import { meta } from "@/lib/seo";
import { work } from "@/content/work";

export const metadata = meta("Our Work", "Braids, cornrows, installs and makeup by Yuwa Hair World, Adelaide. Browse the portfolio by category.", "/work");

export default function Work() {
  return (
    <div className="mx-auto max-w-[1500px] px-5 pt-36 md:px-10">
      <p className="label text-rose">Portfolio</p>
      <h1 className="display mt-4 text-[clamp(3.4rem,11vw,10rem)]">Our <em>work</em></h1>
      <p className="mb-14 mt-8 max-w-xl text-muted">Reference photography for now: these images show the kind of work Yuwa offers but are not Yuwa&apos;s own. Filter by category, tap any image for full screen.</p>
      <WorkGallery />
      <div className="mt-24 flex justify-center"><BookLink>Book your look</BookLink></div>
      <p className="mt-16 text-[0.7rem] text-muted">Photo credits (Unsplash): {work.map((w, i) => w.ref && <span key={w.id}>{i > 0 && ", "}<a className="link-u" rel="noopener" href={w.ref.page}>{w.ref.author}</a></span>)}.</p>
    </div>
  );
}
