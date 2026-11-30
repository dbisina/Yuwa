"use client";
// The photo library: upload, describe, and choose.
import { useState } from "react";
import type { Img } from "@/content/images";
import { api, Button, input, Loading, Notice, useApi } from "./ui";

export type Photo = Img & { id?: string; width?: number; height?: number };
export type Library = { uploads: Photo[]; reference: Photo[] };

export function Upload({ onDone }: { onDone: (added: Photo[]) => void }) {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    const added: Photo[] = [], failed: string[] = [];
    setError("");
    for (const [i, file] of files.entries()) {
      setStatus(`Uploading ${i + 1} of ${files.length}…`);
      const form = new FormData();
      form.set("file", file);
      try { added.push((await api<{ media: Photo }>("media", "POST", form)).media); }
      catch (err) { failed.push(`${file.name}: ${(err as Error).message}`); }
    }
    setStatus(""); setError(failed.join(" "));
    if (added.length) onDone(added);
  }
  return (
    <div className="space-y-2">
      <label className="press inline-flex min-h-11 cursor-pointer items-center rounded-full bg-rose px-5 text-sm font-bold text-white focus-within:outline focus-within:outline-2">
        {status || "Upload photos"}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={!!status} onChange={pick} />
      </label>
      <Notice error={error} />
    </div>
  );
}

// Plain img: these are small previews of photos that are already resized.
export const Thumb = ({ src, alt, className = "" }: { src: string; alt: string; className?: string }) =>
  // eslint-disable-next-line @next/next/no-img-element
  <img src={src.replace("w=1600", "w=400")} alt={alt} loading="lazy" className={`bg-blush object-cover ${className}`} />;

export function Picker({ onPick, onClose }: { onPick: (p: Img) => void; onClose: () => void }) {
  const { data, error, reload } = useApi<Library>("media");
  const choose = ({ src, alt, author, page }: Photo) => { onPick({ src, alt, author, page }); onClose(); };
  const grid = (photos: Photo[]) => (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
      {photos.map((p) => <li key={p.src}><button type="button" className="block w-full overflow-hidden rounded-xl ring-rose hover:ring-4" onClick={() => choose(p)} aria-label={`Use ${p.alt || "this photo"}`}><Thumb src={p.src} alt={p.alt} className="aspect-[3/4] w-full" /></button></li>)}
    </ul>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label="Choose a photo" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-3" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="max-h-[90vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-3xl bg-white p-5">
        <div className="flex items-center justify-between"><h2 className="display text-3xl">Choose a photo</h2><Button tone="ghost" small autoFocus onClick={onClose}>Close</Button></div>
        <Upload onDone={(added) => (added.length === 1 ? choose(added[0]) : reload())} />
        {!data ? <Loading error={error} /> : (
          <>
            <h3 className="label">Your photos</h3>
            {data.uploads.length ? grid(data.uploads) : <p className="text-sm text-muted">Nothing uploaded yet.</p>}
            <h3 className="label">Reference photos (not Yuwa&apos;s work)</h3>
            {grid(data.reference)}
          </>
        )}
      </div>
    </div>
  );
}
