import type { Metadata } from "next";
import ManageBooking from "@/components/ManageBooking";
import PageHead from "@/components/PageHead";

// Private link page: keep it out of search engines and don't leak the key to other sites.
export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ ref: string }>; searchParams: Promise<{ t?: string; paid?: string }> };

export default async function Manage({ params, searchParams }: Props) {
  const { ref } = await params;
  const { t, paid } = await searchParams;
  return (
    <>
      <PageHead kicker={ref} title={<>Your <em>booking</em></>} />
      <div className="mx-auto max-w-[1500px] px-5 pt-14 md:px-10">
        <ManageBooking bookingRef={ref} token={t ?? ""} returned={paid === "1"} />
      </div>
    </>
  );
}
