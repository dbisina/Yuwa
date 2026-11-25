// Stand-in for Stripe's payment page while no Stripe key is set (local development only).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TestPay from "@/components/TestPay";
import { policy } from "@/content/policy";
import { paymentMode } from "@/lib/payments";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Test payment", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string; t?: string }> }) {
  if (paymentMode() !== "test") notFound();
  const { ref = "", t = "" } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl px-5 pt-36">
      <p className="label w-fit rounded-full bg-butter px-4 py-2">Test mode · no real money</p>
      <h1 className="display mt-6 text-5xl">Pay the ${policy.bookingFee} <em>booking fee</em></h1>
      <p className="mt-5">Stripe isn&apos;t connected yet, so this page stands in for it. Booking {ref}.</p>
      <TestPay bookingRef={ref} token={t} />
    </div>
  );
}
