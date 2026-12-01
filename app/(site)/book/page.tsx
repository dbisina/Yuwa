import PageHead from "@/components/PageHead";
import BookingFlow from "@/components/BookingFlow";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { book } = await getContent();
  return meta(book.seoTitle, book.seoDescription, "/book");
}

export default async function Book({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  const { book: p } = await getContent();
  return (
    <>
    <PageHead kicker={p.kicker} title={<>{p.title.before} <em>{p.title.accent}</em></>}>{p.intro && <p>{p.intro}</p>}</PageHead>
    <div className="mx-auto max-w-[1500px] px-5 pt-14 md:px-10">
      <BookingFlow initialService={service ? Number(service) : undefined} />
    </div>
    </>
  );
}
