import PageHead from "@/components/PageHead";
import BookingFlow from "@/components/BookingFlow";
import { meta } from "@/lib/seo";

export const metadata = meta("Book an Appointment", "Choose your service, pick a time and book online with Yuwa Hair World in Adelaide.", "/book");

export default async function Book({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  return (
    <>
    <PageHead kicker="Book" title={<>Book your <em>moment</em></>} />
    <div className="mx-auto max-w-[1500px] px-5 pt-14 md:px-10">
      <BookingFlow initialService={service ? Number(service) : undefined} />
    </div>
    </>
  );
}
