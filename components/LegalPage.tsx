import Link from "next/link";
import PageHead from "./PageHead";
import { legalIsDraft, type LegalDoc } from "@/content/legal";
import { policy } from "@/content/policy";

export default function LegalPage({ doc, other }: { doc: LegalDoc; other: { href: string; label: string } }) {
  return (
    <>
      <PageHead kicker="The fine print" title={doc.title}><p>{doc.intro}</p></PageHead>
      <div className="mx-auto max-w-3xl px-5 pt-14">
        {legalIsDraft && <p role="note" className="rounded-3xl bg-butter px-5 py-4 text-sm font-semibold">Draft. Yuwa&apos;s legal business details and a legal review are still to come.</p>}
        <p className="label mt-6 text-muted">Version {policy.version}</p>
        {doc.sections.map((s) => (
          <section key={s.heading} className="mt-10 border-t hair pt-6">
            <h2 className="display text-3xl">{s.heading}</h2>
            {s.body.map((p) => <p key={p} className="mt-4 leading-relaxed">{p}</p>)}
          </section>
        ))}
        <Link href={other.href} className="label link-u mt-12 inline-block pb-1">{other.label} →</Link>
      </div>
    </>
  );
}
