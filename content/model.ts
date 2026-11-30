// Everything the CRM can edit, with the starting values. The website and the app both build on this file:
// saved changes from the CRM are laid over these defaults.
import { bookingConfig } from "./booking";
import { img, serviceImage, type Img } from "./images";
import { articles, type Article } from "./journal";
import { legalIsDraft, privacy, terms, type LegalDoc } from "./legal";
import { policy } from "./policy";
import { collections, type Collection } from "./services";
import { site, type Site } from "./site";
import { appFeatures, chapters } from "./story";
import { work, workCategories, type WorkItem } from "./work";

/** Weekly hours, index 0 = Sunday. */
export type DayHours = { on: boolean; from: string; to: string };
export type Settings = {
  hours: DayHours[]; hoursConfirmed: boolean;
  slotStepMins: number; minNoticeHours: number; horizonDays: number; bufferMins: number;
  bookingFee: number; allowFullPayment: boolean; freeChangeHours: number; onlineReschedules: number;
};
export type Service = Collection & { image: Img };
export type Headline = { before: string; accent: string };
type Seo = { seoTitle: string; seoDescription: string };
type Head = Seo & { kicker: string; title: Headline; intro: string };

const seo = (seoTitle: string, seoDescription: string): Seo => ({ seoTitle, seoDescription });
const head = (kicker: string, before: string, accent: string, intro: string) => ({ kicker, title: { before, accent }, intro });

const settings: Settings = {
  hours: [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const w = bookingConfig.hours[d];
    return { on: !!w, from: w?.[0] ?? "09:00", to: w?.[1] ?? "17:00" };
  }),
  hoursConfirmed: bookingConfig.hoursAreConfirmed,
  slotStepMins: bookingConfig.slotStepMins, minNoticeHours: bookingConfig.minNoticeHours,
  horizonDays: bookingConfig.horizonDays, bufferMins: bookingConfig.bufferMins,
  bookingFee: policy.bookingFee, allowFullPayment: true,
  freeChangeHours: policy.freeChangeHours, onlineReschedules: policy.onlineReschedules,
};

export const defaultContent = {
  settings,
  site: site as Site,
  services: { collections: collections.map((c): Service => ({ ...c, image: serviceImage[c.slug] ?? img.hero })) },
  lookbook: {
    allCover: img.headwrap, savedCover: img.flowers,
    categories: workCategories.map((name) => ({
      name: name as string,
      cover: ({ Braids: img.honeyBraids, Cornrows: img.cornrows, "Weaves & Wigs": img.wavy, Makeup: img.redGlam } as Record<string, Img>)[name] ?? img.headwrap,
    })),
    items: work as WorkItem[],
  },
  home: {
    ...seo("Yuwa Hair World | Braids, Hair & Beauty in Adelaide", "Braids, cornrows, wig installs and makeup in Adelaide. See every service with price and duration, then book online."),
    kicker: "Hair & beauty · Adelaide", line1: "Your beauty,", line2: "your expression,", line3: "your moment.",
    lookbookLink: "Open the lookbook",
    heroPhotos: [img.braidBun, img.headwrap, img.honeyBraids, img.pinkLaugh] as Img[],
    ticker: ["Goddess braids", "Fulani", "Boho", "Cornrows", "Faux locs", "Sew-ins", "Frontals", "Soft glam"],
    statement: "At Yuwa, beauty is more than the final look. It is the experience, the confidence and the artistry behind every detail.",
    storyTitle: "A day in the chair",
    chapters: chapters.map(({ when, title, accent, body, image }) => ({ when, title, accent, body, image: image as Img })),
    consultButton: "Start with a free consultation",
    servicesTitle: { before: "Pick your", accent: "flavour" }, servicesLink: "All services & prices",
    lookTitle: "The lookbook", lookNote: "Mood and inspiration for now. These are reference photos, not Yuwa's own work, which will replace them.",
    appBadge: "Coming soon", appTitle: { before: "Yuwa, in your", accent: "pocket." },
    appText: "We are building a Yuwa app. Here is what we are planning for it.", appButton: "Peek at the app",
  },
  about: {
    ...seo("Our Story", "The philosophy behind Yuwa Hair World: braiding, installs and makeup in Adelaide, done with care."),
    ...head("Our story", "Beauty is", "an art.", "Braids, cornrows, crochet, installs and makeup in Adelaide."),
    statement: "At Yuwa, beauty is more than the final look. It is the experience, the confidence and the artistry behind every detail.",
    beliefs: [
      { title: "Clarity", accent: "first.", body: "Every service lists its price and duration up front, so there is no guessing before you sit down.", photo1: img.pinkFro as Img, photo2: img.brickBraids as Img },
      { title: "Prepared", accent: "together.", body: "Clear preparation guidance means your appointment starts on time and your style sits beautifully.", photo1: img.closeTwists as Img, photo2: img.backBraids as Img },
      { title: "Start by", accent: "talking.", body: "A complimentary 15-minute consultation, by phone or in person, for anyone unsure where to begin.", photo1: img.pinkLaugh as Img, photo2: img.flowers as Img },
    ],
    founderKicker: "Founder story, coming", founderTitle: { before: "This space is reserved for the founder's", accent: "own words." },
    founderText: "Portrait, team and credentials will be added once supplied, and not before.",
    founderPhoto: { src: "", alt: "", author: "", page: "" } as Img,
  },
  servicesPage: {
    ...seo("Services & Prices", "Braids, cornrows, crochet, wig installs, sew-ins and makeup in Adelaide, with every price and duration listed."),
    ...head("Services", "Choose your", "style", "Every price and duration is listed. A 15% surcharge applies on public holidays."),
    aftercareFallback: "Aftercare guidance to be supplied by Yuwa. Ask at your appointment.",
  },
  workPage: {
    ...seo("Our Work", "Braids, cornrows, installs and makeup by Yuwa Hair World, Adelaide. Browse the portfolio by category."),
    ...head("Lookbook", "Find your", "next look", "Reference photography for now: these images show the kind of looks Yuwa offers but are not Yuwa's own. Filter, then tap any image for full screen."),
    button: "Book your look",
  },
  appPage: {
    ...seo("The Yuwa App (Coming Soon)", "A Yuwa Hair World app is in development: booking, reminders, prep checklists and saved looks."),
    ...head("Coming soon", "Your chair,", "in your pocket.", "We are building a Yuwa app. It is not in the app stores yet, and the screens below are concepts that may change."),
    planTitle: "What we are planning",
    features: appFeatures.map(([title, body]) => ({ title: title as string, body: body as string })),
    closingTitle: { before: "Until then, book", accent: "right here." },
    closingText: "Online booking already works on this site. Want to hear when the app launches? Send us a note.",
  },
  journalPage: {
    ...seo("Journal", "Styling guides and beauty inspiration from Yuwa Hair World, Adelaide."),
    ...head("Journal", "The", "journal", ""),
  },
  journal: { articles: articles as Article[] },
  contact: {
    ...seo("Contact", "Contact Yuwa Hair World in Adelaide, or book an appointment online."),
    ...head("Contact", "Say", "hello", ""),
    consultText: "Unsure where to start? The 15-minute consultation is complimentary.",
  },
  book: {
    ...seo("Book an Appointment", "Choose your service, pick a time and book online with Yuwa Hair World in Adelaide."),
    ...head("Book", "Book your", "moment", ""),
    feeTitle: "Fee & cancelling",
    feeSummary: [
      "A ${fee} booking fee confirms your appointment and comes off the price.",
      "Cancel {hours} hours or more before and the fee is refunded.",
      "Cancel later, or miss the appointment, and Yuwa keeps the fee as the cancellation fee.",
      "You can reschedule {reschedules} online, {hours} hours or more before.",
    ],
    fullPayNote: "You can also pay the full price now. If you cancel late, only the ${fee} fee is kept and the rest is refunded.",
    receiptNote: "A 15% surcharge applies on public holidays. Final price is confirmed by Yuwa.",
    signoff: "See you in the chair",
    consultServiceId: 59433565,
  },
  general: {
    footerTitle: { before: "Your next beauty", accent: "moment" }, footerAfter: "starts here.",
    announcement: "",
  },
  legal: {
    draft: legalIsDraft as boolean, version: policy.version as string,
    terms: terms as LegalDoc, privacy: privacy as LegalDoc,
  },
  /** Screens of the mobile app. */
  app: {
    homeGreeting: "What would you like to do?",
    startBadge: "Start here", startTitle: "Book your next look", startImage: img.headwrap as Img,
    consultBadge: "Free", consultTitle: "Not sure? Start with a chat", consultImage: img.pinkLaugh as Img,
    welcome: [
      { title: "Find your", accent: "next look.", text: "Browse the lookbook, save what you love and show it at your appointment.", image: img.headwrap as Img },
      { title: "Book in", accent: "three steps.", text: "Choose a style, pick an open time and confirm with a ${fee} booking fee that comes off your price.", image: { src: "", alt: "", author: "", page: "" } as Img },
      { title: "Stay in", accent: "control.", text: "See your prep list and reminders. Reschedule or cancel from My visits; {hours} hours' notice keeps your fee refundable.", image: img.pinkLaugh as Img },
    ],
    lookbookTip: "Tap a photo to see it and book that style. Tap the heart to save it for your appointment.",
  },
};

export type Content = typeof defaultContent;
export type ContentKey = keyof Content;

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** Swap {fee}, {hours} and {reschedules} in any text for the current booking settings. */
export function fill<T>(value: T, s: Settings): T {
  if (typeof value === "string")
    return value.replace(/\{fee\}/g, String(s.bookingFee)).replace(/\{hours\}/g, String(s.freeChangeHours)).replace(/\{reschedules\}/g, times(s.onlineReschedules)) as T;
  if (Array.isArray(value)) return value.map((v) => fill(v, s)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, s)])) as T;
  return value;
}

/** Saved documents laid over the defaults. A field added later keeps its default until it is edited. */
export function mergeContent(saved: Partial<Record<string, unknown>>): Content {
  return Object.fromEntries(Object.entries(defaultContent).map(([k, v]) => [k, { ...v, ...((saved[k] as object) ?? {}) }])) as Content;
}

/** Free services (price 0) carry no fee. The fee never exceeds a listed price. */
export const feeFor = (price: number | null, bookingFee: number) => (price === 0 ? 0 : price === null ? bookingFee : Math.min(bookingFee, price));

/** Paying everything up front only makes sense for a listed price above the fee. */
export const canPayFull = (price: number | null, s: Settings) => s.allowFullPayment && price !== null && price > feeFor(price, s.bookingFee);

/** Reference photography carries a photographer's name; Yuwa's own uploads do not. */
export const isReference = (i: Img) => !!i.author;
