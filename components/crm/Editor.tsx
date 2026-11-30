"use client";
// One form for every editable document, drawn from content/schema.ts.
import { useState } from "react";
import { Picker, Thumb } from "./Photos";
import WeekHours from "./WeekHours";
import { Button, Check, Field as Labelled, input, type Options } from "./ui";
import type { Field } from "@/content/schema";
import type { Img } from "@/content/images";

type Obj = Record<string, unknown>;
type Props = { field: Field; value: unknown; onChange: (v: unknown) => void; options: Options };

const noImage: Img = { src: "", alt: "", author: "", page: "" };
const week = () => Array.from({ length: 7 }, (_, i) => ({ on: i > 0, from: "09:00", to: "17:00" }));

/** A fresh value for a new list entry. */
function blank(f: Field, options: Options): unknown {
  switch (f.type) {
    case "bool": return f.k === "draft";
    case "number": return f.empty === "null" ? null : Math.max(f.min, f.k === "mins" ? 60 : 1);
    case "id": return 0;
    case "image": return noImage;
    case "lines": return [];
    case "week": return week();
    case "list": return f.min ? [item(f.of, options)] : [];
    case "group": return item(f.fields, options);
    case "select": return f.options[0];
    case "category": return options.categories[1] ?? "";
    case "collection": return options.services[0]?.slug ?? "";
    case "date": return options.today;
    default: return "";
  }
}
const item = (fields: Field[], options: Options) => (fields.length === 1 && fields[0].k === "" ? blank(fields[0], options) : Object.fromEntries(fields.map((f) => [f.k, blank(f, options)])));

export function Fields({ fields, value, onChange, options }: { fields: Field[]; value: Obj; onChange: (v: Obj) => void; options: Options }) {
  return (
    <div className="space-y-5">
      {fields.map((f) => <One key={f.k} field={f} value={value?.[f.k]} options={options} onChange={(v) => onChange({ ...value, [f.k]: v })} />)}
    </div>
  );
}

function One({ field: f, value, onChange, options }: Props) {
  const text = (value ?? "") as string;
  const change = (e: { target: { value: string } }) => onChange(e.target.value);
  const wrap = (control: React.ReactNode, help = f.help) => <Labelled label={`${f.label}${f.optional ? " (optional)" : ""}`} help={help}>{control}</Labelled>;
  const select = (choices: [string | number, string][]) => wrap(<select className={input} value={text} onChange={change}>{choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>);
  switch (f.type) {
    case "id": return null;
    case "key": return text ? <p className="text-xs text-muted">{f.label}: {text}</p> : null;
    case "text": case "url": return wrap(<input className={input} type={f.type === "url" ? "url" : "text"} value={text} onChange={change} />);
    case "date": return wrap(<input className={input} type="date" value={text} onChange={change} />);
    case "long": return wrap(<textarea className={input} rows={3} value={text} onChange={change} />);
    // Blank lines are kept while typing and removed when saved.
    case "lines": return wrap(<textarea className={input} rows={Math.min(14, Math.max(3, ((value as string[] | null)?.length ?? 0) + 1))} value={((value as string[] | null) ?? []).join("\n")} onChange={(e) => onChange(e.target.value.split("\n"))} />);
    case "number": return wrap(<input className={`${input} max-w-48`} type="number" min={f.min} max={f.max} step={1} value={value === null || value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />);
    case "bool": return <div><Check label={f.label} checked={value === true} onChange={onChange} />{f.help && <p className="text-xs text-muted">{f.help}</p>}</div>;
    case "select": return select(f.options.map((o) => [o, o]));
    case "category": return select(options.categories.slice(1).map((c) => [c, c]));
    case "collection": return select(options.services.map((c) => [c.slug, c.title]));
    case "service": return wrap(<select className={input} value={text} onChange={(e) => onChange(Number(e.target.value))}>{options.services.flatMap((c) => c.variants.map((v) => <option key={v.id} value={v.id}>{c.title}: {v.name}</option>))}</select>);
    case "week": return <fieldset><legend className="mb-2 text-sm font-semibold">{f.label}</legend><WeekHours value={(value as ReturnType<typeof week>) ?? week()} onChange={onChange} />{f.help && <p className="mt-1 text-xs text-muted">{f.help}</p>}</fieldset>;
    case "image": return <ImageField field={f} value={(value as Img) ?? noImage} onChange={onChange} />;
    case "group": return (
      <fieldset className="rounded-2xl border-2 border-ink/10 p-4"><legend className="px-2 text-sm font-bold">{f.label}{f.optional ? " (optional)" : ""}</legend>
        <Fields fields={f.fields} value={(value as Obj) ?? {}} onChange={onChange} options={options} />
      </fieldset>
    );
    case "list": return <List field={f} value={(value as unknown[]) ?? []} onChange={onChange} options={options} />;
  }
}

function ImageField({ field, value, onChange }: { field: Field; value: Img; onChange: (v: Img) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">{field.label}</p>
      <div className="flex flex-wrap items-start gap-4">
        {value.src ? <Thumb src={value.src} alt={value.alt} className="h-36 w-28 rounded-xl" /> : <div className="flex h-36 w-28 items-center justify-center rounded-xl bg-blush text-xs">No photo</div>}
        <div className="min-w-52 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2"><Button small tone="dark" onClick={() => setOpen(true)}>{value.src ? "Change photo" : "Choose photo"}</Button>
            {field.optional && value.src && <Button small tone="ghost" onClick={() => onChange(noImage)}>Remove</Button>}</div>
          {value.src && <input aria-label={`${field.label} description`} className={input} placeholder="Describe the photo for screen readers" value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value })} />}
          {value.author && <p className="text-xs text-muted">Reference photo by {value.author}. Not Yuwa&apos;s work.</p>}
        </div>
      </div>
      {open && <Picker onPick={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** What to call an entry in a list. */
function summary(v: unknown) {
  const o = v as Obj & { image?: Img };
  return String(o?.title || o?.name || o?.heading || o?.when || o?.day || "");
}

function List({ field: f, value, onChange, options }: { field: Extract<Field, { type: "list" }>; value: unknown[]; onChange: (v: unknown[]) => void; options: Options }) {
  const bare = f.of.length === 1 && f.of[0].k === "";
  const [open, setOpen] = useState<number | null>(null);
  const move = (i: number, by: number) => {
    const next = [...value];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
    setOpen((o) => (o === i ? i + by : o === i + by ? i : o));
  };
  const remove = (i: number) => { if (confirm(`Remove this ${f.name}? It is only final once you save.`)) { onChange(value.filter((_, n) => n !== i)); setOpen(null); } };
  const add = () => { onChange([...value, item(f.of, options)]); setOpen(value.length); };
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-bold">{f.label} ({value.length})</legend>
      {f.help && <p className="mb-2 text-xs text-muted">{f.help}</p>}
      <ol className="space-y-2">
        {value.map((v, i) => {
          const image = bare ? (v as Img) : (v as { image?: Img }).image;
          return (
            // Keyed by position: entries hold no state of their own beyond what is passed in.
            <li key={i} className="rounded-2xl border-2 border-ink/10 bg-white">
              <div className="flex flex-wrap items-center gap-2 p-2">
                <button type="button" aria-expanded={open === i} className="flex min-h-11 min-w-0 flex-1 basis-60 items-center gap-3 text-left" onClick={() => setOpen(open === i ? null : i)}>
                  {image?.src && <Thumb src={image.src} alt="" className="size-11 shrink-0 rounded-lg" />}
                  <span className="truncate font-semibold">{open === i ? "▾" : "▸"} {summary(v) || `${f.name[0].toUpperCase()}${f.name.slice(1)} ${i + 1}`}</span>
                </button>
                {!f.fixed && (
                  <>
                    <Button small tone="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                    <Button small tone="ghost" aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)}>↓</Button>
                    <Button small tone="danger" disabled={value.length <= (f.min ?? 0)} onClick={() => remove(i)}>Remove</Button>
                  </>
                )}
              </div>
              {open === i && (
                <div className="border-t hair p-4">
                  {bare ? <One field={{ ...f.of[0], label: f.of[0].label }} value={v} options={options} onChange={(next) => onChange(value.map((x, n) => (n === i ? next : x)))} />
                    : <Fields fields={f.of} value={v as Obj} options={options} onChange={(next) => onChange(value.map((x, n) => (n === i ? next : x)))} />}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!f.fixed && value.length < (f.max ?? 300) && <Button tone="ghost" small className="mt-2" onClick={add}>+ Add {f.name}</Button>}
    </fieldset>
  );
}
