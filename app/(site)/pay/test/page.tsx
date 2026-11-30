// Stand-in for Stripe's payment page while no Stripe key is set (local development only).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TestPay from "@/components/TestPay";
import { chargeOf } from "@/lib/booking-core";
import { findOwned } from "@/lib/bookings";
import { paymentMode } from "@/lib/payments";

export const metadata: Metadata = { title: "Test payment", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string; t?: string; r?: string }> }) {
  if (paymentMode() !== "test") notFound();
  const { ref = "", t = "", r } = await searchParams;
  const booking = await findOwned(ref, t);
  if (!booking) notFound();
  const asked = r && booking.request?.id === r ? booking.request : null;
  if (r && !asked) return <p className="mx-auto max-w-2xl px-5 pt-36">This payment link is no longer open. If you have just paid, you are all done.</p>;
  const full = chargeOf(booking) > booking.fee;
  return (
    <div className="mx-auto max-w-2xl px-5 pt-36">
      <p className="label w-fit rounded-full bg-butter px-4 py-2">Test mode · no real money</p>
      <h1 className="display mt-6 text-5xl">{asked ? <>Pay ${(asked.cents / 100).toFixed(2)} <em>to Yuwa</em></> : <>Pay the ${chargeOf(booking)} <em>{full ? "in full" : "booking fee"}</em></>}</h1>
      <p className="mt-5">Stripe isn&apos;t connected yet, so this page stands in for it. Booking {ref}.</p>
      <TestPay bookingRef={ref} token={t} request={asked?.id} />
    </div>
  );
}
