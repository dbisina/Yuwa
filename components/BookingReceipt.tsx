"use client";
import { useContent } from "./Content";
import { feeFor } from "@/content/model";
import { fmtDuration, fmtPrice } from "@/content/services";
import type { PaymentStatus } from "@/lib/booking-core";
import BookingArt from "./BookingArt";
import Logo from "./Logo";

const Rule = () => <div aria-hidden className="my-4 border-t-2 border-dashed border-berry/30" />;

const Line = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-end gap-2">
    <dt className="label shrink-0">{label}</dt>
    <span aria-hidden className="mb-1 min-w-4 flex-1 border-b-2 border-dotted border-berry/30" />
    <dd className="max-w-[65%] text-right font-semibold tabular-nums">{value}</dd>
  </div>
);

// Decorative bars only. It encodes nothing.
const Barcode = () => (
  <div aria-hidden className="flex h-9 items-stretch justify-center gap-[3px]">
    {Array.from({ length: 42 }, (_, i) => <span key={i} className="bg-ink" style={{ width: [1, 3, 1, 2, 4, 1, 2][(i * 5) % 7] }} />)}
  </div>
);

const feeNote: Record<PaymentStatus, string> = {
  none: "Not charged", due: "Due now", paid: "Paid", refunded: "Refunded", kept: "Kept as cancellation fee", refund_failed: "Refund pending",
};

export type ReceiptItem = { name: string; mins: number; price: number | null; slug: string; collection: string };
/** What a taken booking has actually been charged, as opposed to what today's price list says. */
export type ReceiptMoney = { fee: number; charge: number; refunded: number; payment: PaymentStatus };
type Props = { item: ReceiptItem | null; when: string; reference?: string; money?: ReceiptMoney; payFull?: boolean; heading?: string };

/** The booking summary, printed as a till slip. */
export default function BookingReceipt({ item: v, when, reference, money, payFull, heading = "Your booking" }: Props) {
  const { settings, book } = useContent();
  const fee = money ? money.fee : v ? feeFor(v.price, settings.bookingFee) : 0;
  const charge = money ? money.charge : payFull && v?.price ? v.price : fee;
  const full = charge > fee;
  const status = money?.payment ?? "due";
  const price = v?.price ?? null;
  // Before payment "Pay later" is what will be left after paying online; afterwards, what is still owed.
  const later = price === null ? null : price - (money ? (status === "paid" || status === "due" ? charge - money.refunded : fee) : charge);
  return (
    <div className="relative md:top-28 md:[@media(min-height:820px)]:sticky">
      <BookingArt kind={v?.slug === "makeup" ? "makeup" : "braid"} className="absolute -top-10 right-2 z-10 size-28 md:-right-5" />
      <div className="drop-shadow-[0_18px_24px_oklch(0.36_0.135_358/0.18)]">
        <div className="receipt tone-blush px-6 pb-7 pt-7">
          <Logo />
          <p className="label mt-4 text-rose">{heading}</p>
          <Rule />
          {v ? (
            <>
              <p className="display text-3xl">{v.name}</p>
              <p className="mt-1 text-sm text-muted">{v.collection}</p>
              <dl className="mt-5 space-y-3 text-sm">
                <Line label="Duration" value={fmtDuration(v.mins)} />
                <Line label="When" value={when} />
                {reference && <Line label="Ref" value={reference} />}
              </dl>
              <Rule />
              <dl className="flex items-end justify-between gap-4">
                <dt className="poster text-3xl">Price</dt>
                <dd className={`display text-rose ${v.price ? "text-4xl" : "text-2xl"}`}>{fmtPrice(v.price)}</dd>
              </dl>
              {charge > 0 || fee > 0 ? (
                <dl className="mt-3 space-y-2 text-sm">
                  {full ? <Line label="Paid online" value={`$${charge} · ${status === "kept" ? "Fee kept" : feeNote[status]}`} />
                    : <Line label="Booking fee" value={`$${fee} · ${feeNote[status]}`} />}
                  {!!money?.refunded && <Line label="Refunded" value={`$${money.refunded}`} />}
                  {status !== "refunded" && status !== "kept" && <Line label="Pay later" value={later === null ? "Set by Yuwa" : `$${Math.max(0, later)}`} />}
                </dl>
              ) : <p className="mt-1 text-right text-xs font-semibold">Nothing to pay online</p>}
              <Rule />
              <p className="text-center text-xs text-muted">
                {fee > 0 && `Cancel ${settings.freeChangeHours} hours or more before for a refund. `}{book.receiptNote}
              </p>
            </>
          ) : <p className="text-sm text-muted">Choose a service to begin. Not sure? Start with the free 15-minute consultation.</p>}
          <Rule />
          <Barcode />
          <p className="display mt-3 text-center text-xl"><em>{book.signoff}</em></p>
        </div>
      </div>
    </div>
  );
}
