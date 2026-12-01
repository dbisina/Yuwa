// Photo uploads. Every file is decoded and re-saved, which rejects non-images and strips camera data such as location.
import { mkdirSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { dataDir, db } from "./db";
import { newId } from "./store";

export type Media = { id: string; file: string; width: number; height: number; bytes: number; alt: string; createdAt: string };
export const MAX_UPLOAD = 15 * 1024 * 1024;
const folder = () => path.join(dataDir(), "uploads");
export const FILE_NAME = /^[a-f0-9]{16}\.webp$/;
export const srcOf = (m: Pick<Media, "file">) => `/media/${m.file}`;

export const listMedia = async () =>
  await db().prepare('SELECT id, file, width, height, bytes, alt, created_at AS "createdAt" FROM media ORDER BY created_at DESC').all() as unknown as Media[];

export async function addMedia(input: Buffer, alt: string): Promise<Media | null> {
  let out;
  try {
    out = await sharp(input, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  } catch { return null; }
  const id = newId();
  const m: Media = { id, file: `${id}.webp`, width: out.info.width, height: out.info.height, bytes: out.data.length, alt, createdAt: new Date().toISOString() };
  mkdirSync(folder(), { recursive: true });
  await writeFile(path.join(folder(), m.file), out.data);
  await db().prepare("INSERT INTO media (id, file, width, height, bytes, alt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(m.id, m.file, m.width, m.height, m.bytes, m.alt, m.createdAt);
  return m;
}

export const setMediaAlt = async (id: string, alt: string) => { await db().prepare("UPDATE media SET alt = ? WHERE id = ?").run(alt, id); };

/** Deleting a photo that a page still shows would leave a hole, so it is refused. */
export async function removeMedia(id: string) {
  const m = (await listMedia()).find((x) => x.id === id);
  if (!m) return "gone" as const;
  const used = await db().prepare("SELECT key FROM content WHERE data LIKE ?").all("%" + srcOf(m) + "%") as { key: string }[];
  if (used.length) return used.map((u) => u.key);
  await db().prepare("DELETE FROM media WHERE id = ?").run(id);
  return m;
}

export const removeMediaFile = (file: string) => rm(path.join(folder(), file), { force: true });

export const readMedia = (file: string) => (FILE_NAME.test(file) ? readFile(path.join(folder(), file)).catch(() => null) : Promise.resolve(null));
