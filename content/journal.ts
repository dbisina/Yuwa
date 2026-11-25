// Journal. Drafts are placeholders for the owner to rewrite in her own voice; they are noindex until draft=false.
import { img, type Img } from "./images";

export type Article = {
  image: Img; slug: string; title: string; dek: string; category: string; date: string; mins: number;
  author: string; draft: boolean; body: string[];
};

export const articles: Article[] = [
  {
    image: img.outdoor, slug: "arrive-ready-for-braids", title: "How to arrive ready for your braiding appointment",
    dek: "A short preparation guide so your appointment starts on time and your style sits beautifully.",
    category: "Styling guides", date: "2026-11-24", mins: 2, author: "Yuwa Hair World", draft: true,
    body: [
      "Good braids begin before you sit in the chair. For most braiding services, Yuwa asks that hair is at least four inches long, clean, fully blow-dried straight, and free of oils or leave-in products.",
      "If you would rather not do this at home, a shampoo and blow-dry can be added to your booking for an additional fee, so mention it when you book.",
      "Extensions are included in most braiding services. Add your preferred extension colour to the appointment notes so everything is ready when you arrive.",
      "Not sure which style suits you? Book the complimentary 15-minute consultation, by phone or in person, and talk it through first.",
    ],
  },
  {
    image: img.smile, slug: "choosing-your-braid-size", title: "Choosing your braid size and length",
    dek: "Small, medium or large, shoulder to waist: what the choice means for time and cost.",
    category: "Styling guides", date: "2026-11-24", mins: 2, author: "Yuwa Hair World", draft: true,
    body: [
      "Yuwa's braids by size are priced by size and length, so you can see the trade-off before you book. Large braids at shoulder length take around three hours; small braids at waist length take around seven and a half.",
      "Smaller braids mean more time in the chair and a higher price. Larger braids are quicker and lighter. Longer lengths add time at every size.",
      "Browse every option with its duration and starting price on the services page, then book the exact one you want.",
    ],
  },
];
