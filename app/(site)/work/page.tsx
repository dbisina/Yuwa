import PageHead from "@/components/PageHead";
import WorkGallery from "@/components/WorkGallery";
import BookLink from "@/components/BookLink";
import { isReference } from "@/content/model";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { workPage } = await getContent();
  return meta(workPage.seoTitle, workPage.seoDescription, "/work");
}

export default async function Work() {
  const content = await getContent();
  const p = content.workPage;
  // Every reference photo still shown anywhere is credited here.
  const credits = new Map<string, string>();
  const walk = (v: unknown) => {
    if (!v || typeof v !== "object") return;
    const o = v as { src?: string; author?: string; page?: string };
    if (typeof o.src === "string" && o.src && o.author && o.page) credits.set(o.page, o.author);
    else Object.values(v).forEach(walk);
  };
  walk(content);
  const anyReference = content.lookbook.items.some((w) => isReference(w.image));
  return (
    <>
    <PageHead kicker={p.kicker} title={<>{p.title.before} <em>{p.title.accent}</em></>}>
      {p.intro && <p>{p.intro}</p>}
    </PageHead>
    <div className="mx-auto max-w-[1500px] px-5 pt-14 md:px-10">
      <WorkGallery />
      <div className="mt-24 flex justify-center"><BookLink>{p.button}</BookLink></div>
      {(anyReference || credits.size > 0) && <p id="credits" className="mt-16 scroll-mt-28 text-xs text-muted">Photo credits (Unsplash): {[...credits].map(([page, author], i) => <span key={page}>{i > 0 && ", "}<a className="underline" rel="noopener" href={page}>{author}</a></span>)}.</p>}
    </div>
    </>
  );
}
