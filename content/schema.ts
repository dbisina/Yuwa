// What the CRM's editor shows for each document, and what the server accepts when it is saved.
import type { ContentKey } from "./model";

type Base = { k: string; label: string; help?: string; optional?: boolean };
export type Field = Base & (
  | { type: "text" | "long" | "bool" | "image" | "lines" | "week" | "date" | "url" | "service" | "collection" | "category" }
  | { type: "number"; min: number; max: number; empty?: "null" }
  | { type: "select"; options: string[] }
  | { type: "key" } // stable text id, made from the title when new
  | { type: "id" } // stable number id
  | { type: "group"; fields: Field[] }
  | { type: "list"; of: Field[]; name: string; fixed?: boolean; min?: number; max?: number }
);

export type Doc = { title: string; group: "Pages" | "Catalogue" | "Studio" | "App"; path?: string; note?: string; fields: Field[] };

const t = (k: string, label: string, help?: string): Field => ({ k, label, type: "text", help });
const long = (k: string, label: string, help?: string): Field => ({ k, label, type: "long", help });
const opt = (f: Field): Field => ({ ...f, optional: true });
const photo = (k: string, label: string): Field => ({ k, label, type: "image" });
const lines = (k: string, label: string, help = "One per line."): Field => ({ k, label, type: "lines", help });
const bool = (k: string, label: string, help?: string): Field => ({ k, label, type: "bool", help });
const num = (k: string, label: string, min: number, max: number, help?: string): Field => ({ k, label, type: "number", min, max, help });
const group = (k: string, label: string, fields: Field[]): Field => ({ k, label, type: "group", fields });
const headline = (k: string, label: string) => group(k, label, [t("before", "First words"), opt(t("accent", "Accent words", "Shown in italics."))]);

const seo = [t("seoTitle", "Search title", "Shown in the browser tab and search results."), long("seoDescription", "Search description")];
const head = [t("kicker", "Small label"), headline("title", "Headline"), opt(long("intro", "Introduction"))];
const days: Field = { k: "hours", label: "Opening hours", type: "week", help: "Used until staff accounts exist, and as the starting hours for new staff." };

const legalDoc = (k: string, label: string): Field => group(k, label, [
  t("title", "Title"), long("intro", "Introduction"),
  { k: "sections", label: "Sections", type: "list", name: "section", of: [t("heading", "Heading"), lines("body", "Paragraphs", "One paragraph per line. {fee}, {hours} and {reschedules} fill in from settings.")] },
]);

export const docs: Record<ContentKey, Doc> = {
  home: { title: "Home page", group: "Pages", path: "/", fields: [
    t("kicker", "Small label"), t("line1", "Headline line 1"), t("line2", "Headline line 2 (italic)"), t("line3", "Headline line 3"), t("lookbookLink", "Lookbook link"),
    { k: "heroPhotos", label: "Top photos", type: "list", name: "photo", min: 1, max: 4, of: [photo("", "Photo")] },
    lines("ticker", "Scrolling words"), long("statement", "Statement"), t("storyTitle", "Story heading"),
    { k: "chapters", label: "Story chapters", type: "list", name: "chapter", max: 8, of: [t("when", "When"), t("title", "Title"), t("accent", "Accent words"), long("body", "Text"), photo("image", "Photo")] },
    t("consultButton", "Consultation button"), headline("servicesTitle", "Services heading"), t("servicesLink", "Services link"),
    t("lookTitle", "Lookbook heading"), opt(long("lookNote", "Lookbook note")),
    opt(t("appBadge", "App badge")), headline("appTitle", "App heading"), long("appText", "App text"), t("appButton", "App button"), ...seo,
  ] },
  about: { title: "Our story", group: "Pages", path: "/about", fields: [
    ...head, long("statement", "Statement"),
    { k: "beliefs", label: "Beliefs", type: "list", name: "belief", of: [t("title", "Title"), t("accent", "Accent words"), long("body", "Text"), photo("photo1", "First photo"), photo("photo2", "Second photo")] },
    t("founderKicker", "Founder label"), headline("founderTitle", "Founder heading"), long("founderText", "Founder story"), opt(photo("founderPhoto", "Founder portrait")), ...seo,
  ] },
  servicesPage: { title: "Services page", group: "Pages", path: "/services", note: "The services themselves are under Catalogue.", fields: [...head, long("aftercareFallback", "Text when a service has no aftercare"), ...seo] },
  workPage: { title: "Lookbook page", group: "Pages", path: "/work", note: "The photos are under Catalogue, Lookbook.", fields: [...head, t("button", "Booking button"), ...seo] },
  appPage: { title: "App page", group: "Pages", path: "/app", fields: [
    ...head, t("planTitle", "Plans heading"),
    { k: "features", label: "Features", type: "list", name: "feature", of: [t("title", "Title"), long("body", "Text")] },
    headline("closingTitle", "Closing heading"), long("closingText", "Closing text"), ...seo,
  ] },
  journalPage: { title: "Journal page", group: "Pages", path: "/journal", note: "Articles are under Catalogue, Journal articles.", fields: [...head, ...seo] },
  contact: { title: "Contact page", group: "Pages", path: "/contact", note: "Address, phone and socials are under Studio, Business details.", fields: [...head, long("consultText", "Consultation text"), ...seo] },
  book: { title: "Booking page", group: "Pages", path: "/book", fields: [
    ...head, t("feeTitle", "Fee box heading"), lines("feeSummary", "Fee rules", "One per line. {fee}, {hours} and {reschedules} fill in from settings."),
    long("fullPayNote", "Note about paying in full"), long("receiptNote", "Receipt small print"), t("signoff", "Receipt sign-off"),
    { k: "consultServiceId", label: "Free consultation service", type: "service" }, ...seo,
  ] },
  general: { title: "Header & footer", group: "Pages", fields: [
    opt(t("announcement", "Announcement bar", "A short notice across the top of every page. Leave empty to hide.")),
    headline("footerTitle", "Footer headline"), opt(t("footerAfter", "Footer headline ending")),
  ] },

  services: { title: "Services & prices", group: "Catalogue", path: "/services", fields: [
    { k: "collections", label: "Collections", type: "list", name: "collection", min: 1, of: [
      t("title", "Name"), { k: "slug", label: "Web address", type: "key" }, t("kicker", "Small label"), long("blurb", "Short description"), long("result", "What the client gets"),
      photo("image", "Photo"), { k: "tone", label: "Placeholder colour", type: "select", options: ["blush", "rose", "ink", "porcelain"] },
      { k: "variants", label: "Options", type: "list", name: "option", min: 1, of: [
        { k: "id", label: "Id", type: "id" }, t("name", "Option name"), num("mins", "Minutes", 5, 720),
        { k: "price", label: "Price in dollars", type: "number", min: 0, max: 100000, empty: "null", optional: true, help: "Empty means priced at the appointment. 0 means free." },
        opt(t("note", "Note")),
      ] },
      opt(lines("prep", "Preparation")), opt({ k: "aftercare", label: "Aftercare", type: "lines", help: "One per line." }),
    ] },
  ] },
  lookbook: { title: "Lookbook photos", group: "Catalogue", path: "/work", note: "Shown on the website and in the app. The first 16 also scroll across the home page.", fields: [
    { k: "items", label: "Looks", type: "list", name: "look", min: 8, help: "Keep at least 8 looks.", of: [
      { k: "id", label: "Id", type: "key" }, photo("image", "Photo"), t("title", "Title"), { k: "category", label: "Category", type: "category" },
      { k: "service", label: "Service", type: "collection" }, { k: "ratio", label: "Shape", type: "select", options: ["portrait", "tall", "square", "landscape"] },
    ] },
    { k: "categories", label: "Categories", type: "list", name: "category", min: 1, help: "The first one, All, shows everything.", of: [t("name", "Name"), opt(photo("cover", "Cover in the app"))] },
    photo("allCover", "App cover for All"), photo("savedCover", "App cover for Saved"),
  ] },
  journal: { title: "Journal articles", group: "Catalogue", path: "/journal", fields: [
    { k: "articles", label: "Articles", type: "list", name: "article", of: [
      t("title", "Title"), { k: "slug", label: "Web address", type: "key" }, long("dek", "Summary"), t("category", "Category"), { k: "date", label: "Date", type: "date" },
      num("mins", "Minutes to read", 1, 60), t("author", "Author"), bool("draft", "Draft", "Drafts are hidden from search engines."),
      photo("image", "Photo"), lines("body", "Paragraphs", "One paragraph per line."),
    ] },
  ] },

  site: { title: "Business details", group: "Studio", path: "/contact", note: "Only filled-in details are shown to visitors.", fields: [
    t("name", "Business name"), t("short", "Short name"), { k: "url", label: "Website address", type: "url" }, t("city", "City"), t("region", "State"), t("country", "Country code"),
    { k: "address", label: "Studio address", type: "group", optional: true, fields: [t("street", "Street"), t("suburb", "Suburb"), t("postcode", "Postcode")] },
    t("addressNote", "Text shown while there is no address"), opt(t("phone", "Phone")), opt(t("email", "Email")),
    { k: "hours", label: "Hours shown on the contact page", type: "list", name: "line", optional: true, of: [t("day", "Day"), t("time", "Time")] },
    group("social", "Social links", [opt({ k: "instagram", label: "Instagram", type: "url" }), opt({ k: "facebook", label: "Facebook", type: "url" }), opt({ k: "tiktok", label: "TikTok", type: "url" })]),
    opt(t("mapQuery", "Map search", "An address for the map on the contact page.")),
  ] },
  settings: { title: "Booking rules & fees", group: "Studio", note: "Changes apply to new bookings. Existing bookings keep the terms they agreed to.", fields: [
    days, bool("hoursConfirmed", "These hours are confirmed"),
    num("slotStepMins", "Start times every (minutes)", 5, 240), num("minNoticeHours", "Minimum notice (hours)", 0, 720), num("horizonDays", "Book up to (days ahead)", 1, 365), num("bufferMins", "Gap after each appointment (minutes)", 0, 240),
    num("bookingFee", "Booking fee ($)", 0, 1000, "0 turns the fee off."), bool("allowFullPayment", "Let clients pay the full price online"),
    num("freeChangeHours", "Notice for a refund or reschedule (hours)", 0, 720), num("onlineReschedules", "Online reschedules allowed", 0, 10),
  ] },
  legal: { title: "Terms & privacy", group: "Studio", path: "/terms", note: "Saving gives the terms a new version date. Have changes checked by someone qualified.", fields: [
    bool("draft", "Mark as draft", "Shows a draft notice and hides these pages from search engines."), { k: "version", label: "Version", type: "key" },
    legalDoc("terms", "Terms & conditions"), legalDoc("privacy", "Privacy policy"),
  ] },

  app: { title: "App screens", group: "App", note: "Photos and words in the mobile app. The app picks up changes when it is next opened.", fields: [
    t("homeGreeting", "Home subtitle"), t("startBadge", "Home main badge"), t("startTitle", "Home main title"), photo("startImage", "Home main photo"),
    t("consultBadge", "Consultation badge"), t("consultTitle", "Consultation title"), photo("consultImage", "Consultation photo"),
    { k: "welcome", label: "Welcome slides", type: "list", name: "slide", fixed: true, of: [t("title", "Title"), t("accent", "Accent words"), long("text", "Text"), opt(photo("image", "Photo (empty shows the sticker)"))] },
    long("lookbookTip", "Lookbook tip"),
  ] },
};

/* ---------- checking what comes back from the editor ---------- */

export class Invalid extends Error {}

const imageSrc = /^(\/media\/[a-f0-9]{16}\.webp|\/ref\/[\w.-]+|https:\/\/images\.unsplash\.com\/[^\s"']+)$/;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : "");
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
export const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

function image(v: unknown, label: string, optional?: boolean) {
  const o = obj(v), src = text(o.src, 600);
  if (!src) { if (optional) return { src: "", alt: "", author: "", page: "" }; throw new Invalid(`${label}: choose a photo.`); }
  if (!imageSrc.test(src)) throw new Invalid(`${label}: upload the photo here rather than linking to it.`);
  const page = text(o.page, 600);
  return { src, alt: text(o.alt, 300), author: text(o.author, 120), page: page.startsWith("https://") ? page : "" };
}

function one(f: Field, v: unknown, where: string): unknown {
  const label = `${where}${f.label}`;
  const need = (ok: unknown) => { if (!ok && !f.optional) throw new Invalid(`${label} is needed.`); };
  switch (f.type) {
    case "text": case "long": case "service": case "collection": case "category": case "key": case "select": case "date": case "url": {
      if (f.type === "service") { const n = Number(v); need(n); return n; }
      const s = text(v, f.type === "long" ? 5000 : 600);
      if (f.type === "key") return s; // filled in afterwards
      need(s);
      if (s && f.type === "url" && !/^https:\/\/[^\s"'<>]+$/.test(s)) throw new Invalid(`${label} must start with https://`);
      if (s && f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Invalid(`${label} must be a date.`);
      if (f.type === "select" && !f.options.includes(s)) throw new Invalid(`${label}: pick one of the choices.`);
      return s;
    }
    case "bool": return v === true;
    case "id": return Number.isInteger(v) && (v as number) > 0 ? v : 0;
    case "number": {
      if (v === "" || v === null || v === undefined) { if (f.empty === "null") return null; throw new Invalid(`${label} is needed.`); }
      const n = Number(v);
      if (!Number.isInteger(n) || n < f.min || n > f.max) throw new Invalid(`${label} must be a whole number from ${f.min} to ${f.max}.`);
      return n;
    }
    case "image": return image(v, label, f.optional);
    case "lines": {
      const a = (Array.isArray(v) ? v : []).map((x) => text(x, 3000)).filter(Boolean).slice(0, 100);
      need(a.length);
      return a;
    }
    case "week": {
      if (!Array.isArray(v) || v.length !== 7) throw new Invalid(`${label}: set all seven days.`);
      return v.map((d) => {
        const o = obj(d), from = text(o.from, 5), to = text(o.to, 5), on = o.on === true;
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(from) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(to) || (on && from >= to)) throw new Invalid(`${label}: each working day needs a start before its finish.`);
        return { on, from, to };
      });
    }
    case "group": {
      if (f.optional && Object.values(obj(v)).every((x) => !x)) return null;
      return clean(f.fields, v, `${label}, `);
    }
    case "list": {
      const a = Array.isArray(v) ? v : [];
      if (f.optional && !a.length) return null;
      if (a.length < (f.min ?? 0) || a.length > (f.max ?? 300)) throw new Invalid(`${label}: needs between ${f.min ?? 0} and ${f.max ?? 300} entries.`);
      // A list of bare values (such as photos) has one field with an empty key.
      return a.map((x, i) => (f.of.length === 1 && f.of[0].k === "" ? one(f.of[0], x, `${label} ${i + 1}: `) : clean(f.of, x, `${label} ${i + 1}, `)));
    }
  }
}

/** Keep only known fields, each in its expected shape. */
export function clean(fields: Field[], value: unknown, where = ""): Record<string, unknown> {
  const o = obj(value);
  return Object.fromEntries(fields.map((f) => {
    const v = one(f, o[f.k], where);
    // Optional single values that are empty are stored as null, which the pages treat as "not supplied".
    return [f.k, v === "" && f.optional ? null : v];
  }));
}
