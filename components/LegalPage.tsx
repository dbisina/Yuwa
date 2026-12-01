import Link from "next/link";
import PageHead from "./PageHead";
import type { LegalDoc } from "@/content/legal";
import { getContent } from "@/lib/content";

export default async function LegalPage({ which }: { which: "terms" | "privacy" }) {
  const { legal } = await getContent();
  const doc: LegalDoc = legal[which];
  const other = which === "terms" ? { href: "/privacy", label: "Privacy policy" } : { href: "/terms", label: "Terms & conditions" };
  return (
    <>
      <PageHead kicker="The fine print" title={doc.title}><p>{doc.intro}</p></PageHead>
      <div className="mx-auto max-w-3xl px-5 pt-14">
        {legal.draft && <p role="note" className="rounded-3xl bg-butter px-5 py-4 text-sm font-semibold">Draft. Yuwa&apos;s legal business details and a legal review are still to come.</p>}
        <p className="label mt-6 text-muted">Version {legal.version}</p>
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
