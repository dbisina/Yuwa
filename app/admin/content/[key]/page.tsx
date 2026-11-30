"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Fields } from "@/components/crm/Editor";
import { api, Button, Card, Loading, Title, useAction, useApi, type Options } from "@/components/crm/ui";
import { docs } from "@/content/schema";
import type { ContentKey } from "@/content/model";

type Doc = Record<string, unknown>;

export default function Edit() {
  const { key } = useParams<{ key: string }>();
  const doc = docs[key as ContentKey];
  const { data, error } = useApi<{ value: Doc; edited: boolean }>(doc ? `content/${key}` : null);
  const options = useApi<Options>("options");
  const act = useAction();
  const [value, setValue] = useState<Doc | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (data) { setValue(data.value); setDirty(false); } }, [data]);

  // Warn before leaving with unsaved words: closing the tab, or following a link.
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]");
      if (a && a.getAttribute("target") !== "_blank" && !confirm("Leave without saving your changes?")) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", click, true); };
  }, [dirty]);

  if (!doc) return <p>There is no page called that. <Link className="underline" href="/admin/content">Back to the list</Link></p>;
  if (!value || !options.data) return <Loading error={error || options.error} />;

  const replace = async (work: () => Promise<{ value: Doc }>, done: string) =>
    act.run(async () => { const r = await work(); setValue(r.value); setDirty(false); await options.reload(); }, done);
  const save = () => replace(() => api(`content/${key}`, "PUT", { value }), "Saved. It's live now.");
  const reset = () => confirm("Throw away your edits to this page and go back to the starting content?") && replace(() => api(`content/${key}`, "DELETE"), "Back to the starting content.");

  return (
    <>
      <Title sub={doc.note} actions={doc.path && <a href={doc.path} target="_blank" className="press inline-flex min-h-11 items-center rounded-full border-2 border-ink/20 px-5 text-sm font-bold">See it on the site</a>}>{doc.title}</Title>
      <Link href="/admin/content" className="link-u text-sm font-bold">← All pages</Link>
      <Card><Fields fields={doc.fields} value={value} options={options.data} onChange={(v) => { setValue(v); setDirty(true); }} /></Card>
      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-3xl bg-ink p-3 text-porcelain shadow-xl">
        <Button disabled={act.busy || !dirty} onClick={save}>{act.busy ? "Saving…" : "Save changes"}</Button>
        <span className="text-sm">{dirty ? "Not saved yet" : "Up to date"}</span>
        <Button small tone="ghost" className="ml-auto !border-porcelain/40" disabled={act.busy} onClick={reset}>Restore starting content</Button>
        {act.note && <div className="w-full text-ink empty:hidden">{act.note}</div>}
      </div>
    </>
  );
}
