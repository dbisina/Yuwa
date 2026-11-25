import BookingFlow from "@/components/BookingFlow";
import { meta } from "@/lib/seo";

export const metadata = meta("Book an Appointment", "Choose your service, pick a time and book online with Yuwa Hair World in Adelaide.", "/book");

export default async function Book({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  return (
    <div className="mx-auto max-w-[1500px] px-5 pt-36 md:px-10">
      <p className="label text-rose">Book</p>
      <h1 className="display mt-4 mb-14 text-[clamp(3.4rem,11vw,10rem)]">Book your <em>moment</em></h1>
      <BookingFlow initialService={service ? Number(service) : undefined} />
    </div>
  );
}
