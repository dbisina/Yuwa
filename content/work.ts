// Portfolio. Currently REFERENCE imagery (see content/images.ts), not Yuwa's work.
// To add real work: drop the file in /public/work and set `src` (e.g. "/work/fulani-01.jpg"), and remove `ref`.
import { img, type Img } from "./images";

export type WorkItem = {
  id: string; title: string; category: "Braids" | "Cornrows" | "Weaves & Wigs" | "Makeup";
  service: string; // collection slug
  src: string | null; alt: string; ratio: "portrait" | "landscape" | "square" | "tall"; tone: "blush" | "rose" | "ink" | "porcelain";
  ref?: Img; // set while using reference imagery
};
const w = (id: string, title: string, category: WorkItem["category"], service: string, ref: Img, ratio: WorkItem["ratio"], tone: WorkItem["tone"]): WorkItem =>
  ({ id, title, category, service, src: ref.src, alt: ref.alt, ratio, tone, ref });

export const work: WorkItem[] = [
  w("w1", "Long braids with beads", "Braids", "goddess-boho-braids", img.goddess, "tall", "rose"),
  w("w2", "Statement box braids", "Braids", "fulani-braids", img.hero, "portrait", "blush"),
  w("w3", "Soft, glossy makeup", "Makeup", "makeup", img.makeup, "portrait", "porcelain"),
  w("w4", "Neat cornrows", "Cornrows", "cornrows-crochet", img.cornrows, "tall", "ink"),
  w("w5", "Wavy install with half-up bun", "Weaves & Wigs", "wigs-weaves", img.wavy, "tall", "rose"),
  w("w6", "Braids, outdoors", "Braids", "braids-by-size", img.outdoor, "portrait", "blush"),
  w("w7", "Natural curls and glow", "Makeup", "makeup", img.curls, "tall", "ink"),
  w("w8", "Braided and smiling", "Braids", "braids-by-size", img.smile, "portrait", "porcelain"),
];
export const workCategories = ["All", "Braids", "Cornrows", "Weaves & Wigs", "Makeup"] as const;
