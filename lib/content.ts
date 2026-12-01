// What the website and app show: saved CRM changes laid over the defaults.
import { fill, mergeContent, type Content, type ContentKey } from "@/content/model";
import { db } from "./db";

const saved = async () => Object.fromEntries((await db().prepare("SELECT key, data FROM content").all() as { key: string; data: string }[]).map((r) => [r.key, JSON.parse(r.data)]));

/** Exactly as stored, with {fee} and friends left in place. For the editor. */
export const rawContent = async (): Promise<Content> => mergeContent(await saved());

/** Ready to show to visitors. */
export async function getContent(): Promise<Content> {
  const raw = await rawContent();
  return fill(raw, raw.settings);
}

export const isEdited = async (key: ContentKey) => !!await db().prepare("SELECT 1 FROM content WHERE key = ?").get(key);

export async function editedContentKeys() {
  const rows = await db().prepare("SELECT key FROM content").all() as { key: string }[];
  return new Set(rows.map(({ key }) => key));
}

export async function saveContent(key: ContentKey, value: unknown, by: string) {
  await db().prepare("INSERT INTO content (key, data, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at, updated_by=excluded.updated_by")
    .run(key, JSON.stringify(value), new Date().toISOString(), by);
}
export const resetContent = async (key: ContentKey) => { await db().prepare("DELETE FROM content WHERE key = ?").run(key); };

/** The part browsers need for booking and navigation. */
export function clientContent(c: Content) {
  return { settings: c.settings, site: c.site, services: c.services, lookbook: c.lookbook, book: c.book, legalVersion: c.legal.version, announcement: c.general.announcement };
}
export type ClientContent = ReturnType<typeof clientContent>;
