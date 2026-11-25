// REFERENCE imagery (Unsplash) used during development. These are NOT Yuwa's work and must never be presented as such.
// Replace each with real Yuwa photography: drop files in /public/work and point `src` at them, then delete the credit.
export type Img = { src: string; alt: string; author: string; page: string };
const u = (id: string) => `https://unsplash.com/photos/${id}`;

export const img = {
  hero: { src: "/ref/hero.jpg", alt: "Portrait of a woman with large box braids against an orange backdrop", author: "Gama. Films", page: u("tZx2TIOBQnQ") },
  goddess: { src: "/ref/goddess.jpg", alt: "Woman with long braids and beads looking away", author: "Ufoma Ojo", page: u("QIm_0C3D-Jo") },
  cornrows: { src: "/ref/cornrows.jpg", alt: "Woman with neat cornrows in a denim jacket", author: "Ben Iwara", page: u("w_zA_e8TRfM") },
  outdoor: { src: "/ref/braids-outdoor.jpg", alt: "Young woman with braided hair outdoors", author: "Michael Kyule", page: u("Ln_2SIooJTs") },
  smile: { src: "/ref/braids-smile.jpg", alt: "Smiling young woman with braided hair", author: "Ufoma Ojo", page: u("4Vroia0RXGg") },
  makeup: { src: "/ref/makeup.jpg", alt: "Portrait with glossy lips and soft makeup", author: "Good Faces", page: u("62wQhEghaw0") },
  curls: { src: "/ref/curls.jpg", alt: "Portrait of a woman with voluminous natural curls", author: "Jabari Timothy", page: u("4-UWyfTsFws") },
  wavy: { src: "/ref/wavy.jpg", alt: "Studio portrait with long wavy installed hair and a half-up bun", author: "Joecalih", page: u("tcBb4NykdAU") },
} satisfies Record<string, Img>;

export const serviceImage: Record<string, Img> = {
  "goddess-boho-braids": img.goddess,
  "fulani-braids": img.hero,
  "braids-by-size": img.smile,
  "cornrows-crochet": img.cornrows,
  "wigs-weaves": img.wavy,
  "makeup": img.makeup,
  "care-consultation": img.curls,
};
