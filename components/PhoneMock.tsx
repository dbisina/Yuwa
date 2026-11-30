import Image from "next/image";
import type { WorkItem } from "@/content/work";

const Slot = ({ t, on }: { t: string; on?: boolean }) => <span className={`rounded-full px-2 py-1.5 text-center text-[0.65rem] font-bold ${on ? "bg-rose text-white" : "bg-blush"}`}>{t}</span>;

const screens = (looks: WorkItem[]) => ({
  book: (
    <>
      <p className="poster text-3xl text-rose">Book</p>
      <div className="rounded-2xl bg-blush p-3"><p className="text-xs font-bold">Fulani braids, medium</p><p className="text-[0.65rem] text-muted">3 hr · $270</p></div>
      <p className="text-[0.6rem] font-bold uppercase tracking-widest">Pick a time</p>
      <div className="grid grid-cols-3 gap-1.5"><Slot t="9:00" /><Slot t="9:30" /><Slot t="10:00" on /><Slot t="11:30" /><Slot t="12:00" /><Slot t="1:00" /></div>
      <span className="mt-auto rounded-full bg-ink py-3 text-center text-xs font-bold text-porcelain">Confirm</span>
    </>
  ),
  looks: (
    <>
      <p className="poster text-3xl text-rose">Saved looks</p>
      <div className="grid grid-cols-2 gap-1.5">
        {looks.slice(0, 4).map((w) => (
          <div key={w.id} className="relative aspect-[3/4] overflow-hidden rounded-xl"><Image src={w.image.src} alt="" fill sizes="120px" className="object-cover" /></div>
        ))}
      </div>
    </>
  ),
  remind: (
    <>
      <p className="poster text-3xl text-rose">Tomorrow</p>
      <div className="rounded-2xl bg-rose p-3 text-white"><p className="text-xs font-bold">See you at 10:00</p><p className="text-[0.65rem]">Fulani braids, medium</p></div>
      <p className="text-[0.6rem] font-bold uppercase tracking-widest">Your prep</p>
      {["Wash your hair", "Blow-dry straight", "No oils or leave-in", "Choose extension colour"].map((t, i) => (
        <p key={t} className="flex items-center gap-2 border-t hair pt-2 text-[0.7rem]"><span className={`size-3.5 shrink-0 rounded-full border-2 border-rose ${i < 2 ? "bg-rose" : ""}`} />{t}</p>
      ))}
    </>
  ),
});

const names = { book: "booking", looks: "saved looks", remind: "reminder and prep checklist" };

/** Concept screens for the app in development. Illustrative only. */
export default function PhoneMock({ screen, looks, className = "" }: { screen: keyof typeof names; looks: WorkItem[]; className?: string }) {
  return (
    <div role="img" aria-label={`Concept preview of the Yuwa app ${names[screen]} screen`} className={`w-[240px] shrink-0 self-start rounded-[2.4rem] bg-ink p-2.5 shadow-[0_30px_60px_-20px_oklch(0.1_0.05_355/0.6)] ring-1 ring-white/20 ${className}`}>
      <div aria-hidden className="flex aspect-[9/18.5] flex-col gap-3 overflow-hidden rounded-[1.9rem] bg-porcelain p-3.5 text-ink">
        <span className="mx-auto h-4 w-16 shrink-0 rounded-full bg-ink" />
        {screens(looks)[screen]}
      </div>
    </div>
  );
}
