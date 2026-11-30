"use client";
import { Thumb, Upload, type Library, type Photo } from "@/components/crm/Photos";
import { api, Button, Card, Empty, input, Loading, Title, useAction, useApi } from "@/components/crm/ui";

export default function Photos() {
  const { data, error, reload } = useApi<Library>("media");
  const act = useAction();
  if (!data) return <Loading error={error} />;
  const remove = (p: Photo) => confirm("Delete this photo for good?") && act.run(async () => { await api(`media/${p.id}`, "DELETE"); await reload(); }, "Photo deleted.");
  return (
    <>
      <Title sub="JPG, PNG or WebP up to 15 MB. Large photos are resized and location data is removed.">Photos</Title>
      <Upload onDone={reload} />
      {act.note}
      <p className="text-sm">To put a photo on a page, open <a className="underline" href="/admin/content">Website &amp; app</a> and choose it there. New lookbook pictures go under Lookbook photos.</p>
      <Card title={`Your photos (${data.uploads.length})`}>
        {data.uploads.length === 0 ? <Empty>Upload Yuwa&apos;s own work to replace the reference photos.</Empty> : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.uploads.map((p) => (
              <li key={p.id} className="space-y-2">
                <Thumb src={p.src} alt={p.alt} className="aspect-[3/4] w-full rounded-2xl" />
                <input aria-label="Description for screen readers" className={input} placeholder="Describe the photo" defaultValue={p.alt}
                  onBlur={(e) => e.target.value !== p.alt && act.run(async () => { await api(`media/${p.id}`, "PATCH", { alt: e.target.value }); await reload(); }, "Description saved.")} />
                <div className="flex items-center justify-between text-xs text-muted"><span>{p.width} × {p.height}</span><Button small tone="danger" disabled={act.busy} onClick={() => remove(p)}>Delete</Button></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Reference photos in use at the start">
        <p className="mb-3 text-sm text-muted">From Unsplash. They are not Yuwa&apos;s work and are credited on the lookbook page.</p>
        <ul className="grid grid-cols-4 gap-2 md:grid-cols-8">{data.reference.map((p) => <li key={p.src}><Thumb src={p.src} alt={p.alt} className="aspect-[3/4] w-full rounded-xl" /></li>)}</ul>
      </Card>
    </>
  );
}
