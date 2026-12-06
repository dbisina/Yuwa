// The CRM's API. One table of routes, each saying who may call it.
// owner = everything. stylist = their own calendar, clients, hours and days off; money only if the owner allows it.
import { defaultContent, type Content, type ContentKey, type DayHours } from "@/content/model";
import { clean, docs, Invalid, slugify } from "@/content/schema";
import * as auth from "./auth";
import { changeOptions, isDate, isTime, nowLocal, addDays, type Booking } from "./booking-core";
import { cancel, checkRequest, closeRequest, createBooking, manageUrl, refundAmount, refundCardPayment, releaseStale, requestPayment, reschedule, retryRefund, setOutcome, siteOrigin, type Keep, type Result } from "./bookings";
import { editedContentKeys, isEdited, rawContent, resetContent, saveContent } from "./content";
import { addMedia, listMedia, MAX_UPLOAD, removeMedia, removeMediaFile, setMediaAlt, srcOf } from "./media";
import { paymentMode } from "./payments";
import { createStaff, endSessions, getStaff, listStaff, saveStaff, setPassword, checkPassword, type Staff } from "./staff";
import { db, tx } from "./db";
import * as store from "./store";
import { listWaitlist, offerWaitlist, WaitlistError } from "./waitlist";

class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
const die = (status: number, message: string): never => { throw new HttpError(status, message); };

type Ctx = { req: Request; user: Staff; args: string[]; body: Record<string, unknown>; query: URLSearchParams; origin: string };
type Access = "open" | "staff" | "owner";
type Handler = (c: Ctx) => unknown | Promise<unknown>;

const str = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const emailOk = (s: string) => /^\S+@\S+\.\S+$/.test(s);
const isOwner = (u: Staff) => u.role === "owner";
const canMoney = (u: Staff) => isOwner(u) || u.canTakePayments;
const newPassword = (v: unknown) => (typeof v === "string" && v.length >= 10 && v.length <= 200 ? v : die(400, "Use a password of at least 10 characters."));

/* ---------- bookings helpers ---------- */
const mine = (u: Staff, b: Booking) => isOwner(u) || b.staffId === u.id;
async function ownBooking(c: Ctx) {
  const b = await store.getBooking(c.args[0]);
  if (!b || !mine(c.user, b)) die(404, "Booking not found.");
  return b!;
}
const paidCents = async () => {
  const m = new Map<string, number>();
  for (const e of await store.listPayments()) m.set(e.ref, (m.get(e.ref) ?? 0) + e.cents);
  return m;
};
/** The customer's secret link and payment ids never leave the server. */
function row(u: Staff, b: Booking, paid: Map<string, number>) {
  const { token, checkoutUrl, sessionId, paymentIntent, request, extras, ...safe } = b;
  const money = { paidCents: paid.get(b.ref) ?? 0, request, extras: extras?.map(({ paymentIntent: _, ...e }) => e) };
  return { ...safe, ...(canMoney(u) ? money : { price: b.price, fee: 0, charge: 0, refunded: 0, refundTarget: 0 }) };
}
const done = async (u: Staff, r: Result) => (r.ok ? { booking: row(u, r.booking, await paidCents()) } : die(r.status, r.message));
const byTime = (a: Booking, b: Booking) => (a.date + a.time).localeCompare(b.date + b.time);

/* ---------- accounts ---------- */
const person = (u: Staff) => ({ id: u.id, name: u.name, email: u.email, role: u.role, canTakePayments: canMoney(u) });
/** Browsers get a cookie; the studio app gets the key itself, kept in the phone's secure storage. */
const signedIn = async (c: { req: Request }, s: Staff) => {
  const noStore = { "Cache-Control": "no-store" };
  if (auth.isApp(c.req)) return Response.json({ user: person(s), token: await auth.startSession(s.id, 30) }, { headers: noStore });
  return Response.json({ user: person(s) }, { headers: { ...noStore, "Set-Cookie": auth.sessionCookie(c.req, await auth.startSession(s.id)) } });
};

async function staffInput(body: Record<string, unknown>, base: Omit<Staff, "id" | "email">) {
  const name = body.name === undefined ? base.name : str(body.name, 120);
  if (name.length < 2) die(400, "Enter a name.");
  const hours = body.hours === undefined ? base.hours : (clean([{ k: "hours", label: "Hours", type: "week" }], body).hours as DayHours[]);
  const slugs = (await rawContent()).services.collections.map((c) => c.slug);
  const services = body.services === undefined ? base.services : (Array.isArray(body.services) ? body.services.filter((s): s is string => slugs.includes(s as string)) : []);
  return { ...base, name, hours, services };
}

/* ---------- content ---------- */
const contentKey = (k: string) => (Object.hasOwn(docs, k) ? (k as ContentKey) : die(404, "No such page."));
const unique = (base: string, used: Set<string>) => { let s = base, n = 2; while (used.has(s)) s = `${base}-${n++}`; used.add(s); return s; };
const nextVersion = (previous: string) => {
  const today = nowLocal().date;
  return previous.startsWith(today) ? `${today}.${Number(previous.split(".")[1] ?? 1) + 1}` : today;
};

/** Rules that involve more than one field: unique ids and web addresses, and the terms version. */
function finish<K extends ContentKey>(key: K, doc: Content[K], before: Content): Content[K] {
  if (key === "services") {
    const { collections } = doc as Content["services"];
    const slugs = new Set<string>(), ids = new Set<number>();
    let next = Math.max(100000000, ...before.services.collections.flatMap((c) => c.variants.map((v) => v.id)), ...collections.flatMap((c) => c.variants.map((v) => v.id)));
    for (const c of collections) {
      c.slug = unique(slugify(c.slug || c.title) || "collection", slugs);
      for (const v of c.variants) { if (!v.id || ids.has(v.id)) v.id = ++next; ids.add(v.id); }
      if (!c.aftercare?.length) c.aftercare = null;
      c.prep ??= [];
    }
  }
  if (key === "lookbook") {
    const l = doc as Content["lookbook"];
    l.categories[0].name = "All";
    const names = l.categories.map((c) => c.name);
    if (new Set(names).size !== names.length || names.includes("Saved")) die(400, "Category names must be different, and Saved is taken.");
    const ids = new Set<string>();
    for (const w of l.items) {
      w.id = w.id && !ids.has(w.id) ? w.id : store.newId(); ids.add(w.id);
      if (!names.slice(1).includes(w.category)) die(400, `Choose a category for "${w.title}".`);
    }
  }
  if (key === "journal") {
    const slugs = new Set<string>();
    for (const a of (doc as Content["journal"]).articles) a.slug = unique(slugify(a.slug || a.title) || "article", slugs);
  }
  if (key === "legal") (doc as Content["legal"]).version = nextVersion(before.legal.version);
  return doc;
}

async function save(key: ContentKey, value: unknown, by: string) {
  const before = await rawContent();
  const doc = finish(key, clean(docs[key].fields, value) as never, before);
  const references = Array.from(JSON.stringify(doc).matchAll(/"src":"(\/media\/[a-f0-9]{16}\.webp)"/g), ([, source]) => source);
  if (references.length) {
    const photos = new Set((await listMedia()).map(srcOf));
    if (references.some((source) => !photos.has(source))) die(400, "Choose an existing photo from the library.");
  }
  await saveContent(key, doc, by);
  // A change to the money rules changes what the terms say, so new bookings agree to a new version.
  if (key === "settings") {
    const s = doc as Content["settings"], o = before.settings;
    if (s.bookingFee !== o.bookingFee || s.freeChangeHours !== o.freeChangeHours || s.onlineReschedules !== o.onlineReschedules)
      await saveContent("legal", { ...before.legal, version: nextVersion(before.legal.version) }, by);
  }
  return doc;
}

/* ---------- reports ---------- */
const localDate = (iso: string) => nowLocal(new Date(iso)).date;
async function ledger(query: URLSearchParams) {
  const today = nowLocal().date;
  const from = isDate(query.get("from")) ? query.get("from")! : `${today.slice(0, 8)}01`;
  const to = isDate(query.get("to")) ? query.get("to")! : today;
  const names = new Map((await db().prepare("SELECT ref, data FROM bookings").all() as { ref: string; data: string }[]).map((r) => [r.ref, JSON.parse(r.data) as Booking]));
  const entries = (await store.listPayments()).map((e) => ({ ...e, date: localDate(e.at), name: names.get(e.ref)?.name ?? "", service: names.get(e.ref)?.serviceName ?? "" }))
    .filter((e) => e.date >= from && e.date <= to);
  const sum = (key: "method" | "kind") => entries.reduce<Record<string, number>>((m, e) => ({ ...m, [e[key]]: (m[e[key]] ?? 0) + e.cents }), {});
  return { from, to, entries, total: entries.reduce((n, e) => n + e.cents, 0), byMethod: sum("method"), byKind: sum("kind") };
}
// Spreadsheets run cells that start like a formula, so those get a leading apostrophe.
const cell = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+@\t\r]|^-(?!\d)/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

/* ---------- routes ---------- */
const routes: [string, string, Access, Handler][] = [
  ["GET", "me", "open", async ({ req }) => {
    const u = await auth.currentStaff(req);
    const setup = await auth.needsSetup();
    if (setup) auth.setupKey(); // write the key file so the owner can find it
    return { setup, setupKeyInEnv: !!process.env.ADMIN_TOKEN, user: u && person(u) };
  }],
  ["POST", "setup", "open", async (c) => {
    if (!await auth.needsSetup()) die(409, "The owner account already exists. Sign in instead.");
    if (auth.locked("setup")) die(429, "Too many tries. Wait a few minutes.");
    if (!auth.checkSetupKey(str(c.body.key, 200))) { auth.failed("setup"); die(403, "That setup key isn't right."); }
    const name = str(c.body.name, 120), email = str(c.body.email, 200).toLowerCase();
    if (name.length < 2 || !emailOk(email)) die(400, "Enter your name and a valid email.");
    const password = newPassword(c.body.password);
    const id = await createStaff(email, password, { name, role: "owner", active: true, bookable: true, canTakePayments: true, hours: (await rawContent()).settings.hours, services: [] });
    auth.clearSetupKey();
    const owner = await getStaff(id);
    if (!owner) return die(500, "The owner account couldn't be loaded.");
    return signedIn(c, owner);
  }],
  ["POST", "login", "open", async (c) => {
    const email = str(c.body.email, 200).toLowerCase();
    const key = `${email}|${c.req.headers.get("x-forwarded-for") ?? ""}`;
    // The address part can be faked, so each account also has its own, looser limit.
    if (auth.locked(key) || auth.locked(email, 30)) die(429, "Too many tries. Wait 15 minutes.");
    const result = await auth.signIn(email, typeof c.body.password === "string" ? c.body.password : "", (s) => signedIn(c, s));
    if (!result) { auth.failed(key); auth.failed(email); die(401, "That email and password don't match."); }
    auth.clearFails(key); auth.clearFails(email);
    return result;
  }],
  ["POST", "logout", "open", async ({ req }) => { await auth.endSession(req); return Response.json({ ok: true }, { headers: auth.isApp(req) ? {} : { "Set-Cookie": auth.sessionCookie(req, "", 0) } }); }],
  ["POST", "me/password", "staff", async (c) => {
    const stored = (await db().prepare("SELECT password FROM staff WHERE id = ?").get(c.user.id) as { password: string }).password;
    if (!checkPassword(str(c.body.current, 200), stored)) die(400, "Your current password isn't right.");
    await setPassword(c.user.id, newPassword(c.body.next));
    await endSessions(c.user.id);
    return signedIn(c, c.user);
  }],

  // What the forms need: services, the team, and which parts are still switched off.
  ["GET", "options", "staff", async ({ user }) => {
    const content = await rawContent();
    return {
      today: nowLocal().date,
      services: content.services.collections.map((c) => ({ slug: c.slug, title: c.title, variants: c.variants.map(({ id, name, mins, price }) => ({ id, name, mins, price })) })),
      categories: content.lookbook.categories.map((c) => c.name),
      staff: (await listStaff()).map((s) => (isOwner(user) || s.id === user.id ? s : { id: s.id, name: s.name, active: s.active, bookable: s.bookable })),
    };
  }],

  ["GET", "overview", "staff", async ({ user, origin }) => {
    await releaseStale(origin);
    const today = nowLocal().date, week = addDays(today, 7), paid = await paidCents();
    const all = (await store.listBookings()).filter((b) => mine(user, b)).sort(byTime);
    const live = all.filter((b) => b.status === "confirmed" || b.status === "pending");
    const base = {
      today: live.filter((b) => b.date === today).map((b) => row(user, b, paid)),
      upcoming: live.filter((b) => b.date > today && b.date <= week).map((b) => row(user, b, paid)),
      unmarked: live.filter((b) => b.date < today && b.status === "confirmed" && !b.outcome).map((b) => row(user, b, paid)),
    };
    // What clients did by themselves lately, so the app can point out anything new.
    const since = new Date(Date.now() - 14 * 86400_000).toISOString();
    const activity = (await store.listBookings()).filter((b) => mine(user, b)).flatMap((b) => {
      const item = (what: "booked" | "cancelled", at: string) => ({ ref: b.ref, what, at, name: b.name, serviceName: b.serviceName, date: b.date, time: b.time });
      return [
        ...(b.source !== "studio" && b.payment !== "due" && b.status !== "expired" && b.createdAt > since ? [item("booked", b.createdAt)] : []),
        ...(b.cancelledBy === "customer" && b.cancelledAt! > since ? [item("cancelled", b.cancelledAt!)] : []),
      ];
    }).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
    if (!isOwner(user)) return { ...base, activity };
    const month = await ledger(new URLSearchParams());
    const content = await rawContent();
    return {
      ...base, activity,
      monthCents: month.total, newEnquiries: (await store.listEnquiries()).filter((e) => !e.handled).length,
      failedRefunds: all.filter((b) => b.payment === "refund_failed").map((b) => row(user, b, paid)),
      todo: [
        paymentMode() !== "stripe" && "Card payments are in test mode: add the Stripe keys on the server before launch.",
        !process.env.RESEND_API_KEY && "Booking emails are off: add RESEND_API_KEY on the server.",
        !content.settings.hoursConfirmed && "Opening hours are still placeholders: check them under Website & app, Booking rules & fees.",
        content.legal.draft && "Terms and privacy are still marked as draft.",
        !content.site.address && !content.site.phone && "Add the studio address, phone and email under Business details.",
        content.lookbook.items.some((w) => w.image.author) && "The lookbook still shows reference photos. Upload Yuwa's own.",
      ].filter(Boolean),
    };
  }],

  ["GET", "bookings", "staff", async ({ user, query, origin }) => {
    await releaseStale(origin);
    const from = query.get("from"), to = query.get("to"), status = query.get("status"), staff = query.get("staff");
    const q = str(query.get("q")).toLowerCase(), paid = await paidCents();
    const list = (await store.listBookings()).filter((b) => mine(user, b)
      && (!from || b.date >= from) && (!to || b.date <= to) && (!staff || b.staffId === staff)
      && (!status || (status === "live" ? b.status === "confirmed" || b.status === "pending" : status === "completed" || status === "no_show" ? b.outcome === status : b.status === status))
      && (!q || `${b.ref} ${b.name} ${b.email} ${b.phone} ${b.serviceName}`.toLowerCase().includes(q))).sort(byTime);
    return { bookings: list.slice(0, 1000).map((b) => row(user, b, paid)), total: list.length };
  }],
  ["POST", "bookings", "staff", async ({ user, body, origin }) => {
    const name = str(body.name, 120), email = str(body.email, 200), phone = str(body.phone, 40), time = str(body.time, 5);
    if (name.length < 2) die(400, "Enter the client's name.");
    if (email && !emailOk(email)) die(400, "That email doesn't look right.");
    if (!isDate(body.date) || !isTime(time)) die(400, "Choose a date and time.");
    const staffId = isOwner(user) ? str(body.staffId, 40) || undefined : user.id;
    if (staffId && !await getStaff(staffId)) die(400, "Choose a team member.");
    const r = await createBooking({ serviceId: Number(body.serviceId), date: body.date as string, time, name, email, phone, notes: str(body.notes, 1000), extensionColour: str(body.extensionColour, 120), studio: { staffId, force: body.force === true } }, origin);
    return r.ok ? { booking: row(user, r.booking, await paidCents()), emailed: r.emailed } : die(r.status, r.message);
  }],
  ["GET", "bookings/:id", "staff", async (c) => {
    let b = await ownBooking(c);
    if (b.request && (await checkRequest(b.ref))) b = (await store.getBooking(b.ref))!;
    const client = b.clientId ? await store.getClient(b.clientId) : undefined;
    return {
      booking: row(c.user, b, await paidCents()), client,
      payments: canMoney(c.user) ? await store.listPayments(b.ref) : [],
      options: changeOptions(b, (await rawContent()).settings),
      manageLink: isOwner(c.user) && b.token ? manageUrl(c.origin, b) : null,
    };
  }],
  ["PATCH", "bookings/:id", "staff", async (c) => {
    const b = await ownBooking(c);
    const { body } = c;
    let price: number | null | undefined;
    if (body.price !== undefined) {
      if (!canMoney(c.user)) die(403, "Only the owner can change prices.");
      price = body.price === null || body.price === "" ? null : Number(body.price);
      if (price !== null && (!Number.isInteger(price) || price < 0 || price > 100000)) die(400, "Enter the price in whole dollars.");
    }
    await store.mutate((all) => {
      const x = all.find((y) => y.ref === b.ref)!;
      if (typeof body.staffNotes === "string") x.staffNotes = str(body.staffNotes, 2000);
      if (price !== undefined) x.price = price;
    });
    return { booking: row(c.user, (await store.getBooking(b.ref))!, await paidCents()) };
  }],
  ["POST", "bookings/:id/outcome", "staff", async (c) => {
    const b = await ownBooking(c);
    const o = c.body.outcome;
    if (o !== "completed" && o !== "no_show" && o !== null) die(400, "Unknown result.");
    return done(c.user, await setOutcome(b.ref, o as "completed" | "no_show" | null, isOwner(c.user), c.user.id));
  }],
  ["POST", "bookings/:id/reschedule", "staff", async (c) => {
    const b = await ownBooking(c);
    const time = str(c.body.time, 5);
    if (!isDate(c.body.date) || !isTime(time)) die(400, "Choose a date and time.");
    const staffId = isOwner(c.user) ? str(c.body.staffId, 40) || undefined : undefined;
    if (staffId && !await getStaff(staffId)) die(400, "Choose a team member.");
    return done(c.user, await reschedule(b.ref, c.body.date as string, time, c.origin, { staffId, force: c.body.force === true }));
  }],
  ["POST", "bookings/:id/cancel", "staff", async (c) => {
    const b = await ownBooking(c);
    if (!isOwner(c.user) && (b.payment === "paid" || b.payment === "refund_failed")) die(403, "This booking has a payment, so the owner needs to cancel it.");
    const keep = str(c.body.keep) as Keep;
    if (!["nothing", "fee", "all"].includes(keep)) die(400, "Choose what to refund.");
    return done(c.user, await cancel(b.ref, "studio", { keep, staffId: c.user.id, origin: c.origin }));
  }],
  // Card payments by QR code or link.
  ["POST", "bookings/:id/request", "staff", async (c) => {
    const b = await ownBooking(c);
    if (!canMoney(c.user)) die(403, "You can't take payments.");
    return done(c.user, await requestPayment(b.ref, Math.round(Number(c.body.amount) * 100), c.origin));
  }],
  ["DELETE", "bookings/:id/request", "staff", async (c) => {
    const b = await ownBooking(c);
    if (!canMoney(c.user)) die(403, "You can't take payments.");
    if ((await closeRequest(b.ref)) === "busy") die(409, "It may be being paid. Check again in a moment.");
    return { booking: row(c.user, (await store.getBooking(b.ref))!, await paidCents()) };
  }],
  ["POST", "bookings/:id/card-refund", "owner", async (c) => await done(c.user, await refundCardPayment(c.args[0], str(c.body.id, 200), Math.round(Number(c.body.amount) * 100), c.user.id))],

  // Money taken or given back in person.
  ["POST", "bookings/:id/payment", "staff", async (c) => {
    const b = await ownBooking(c);
    if (!canMoney(c.user)) die(403, "You can't record payments.");
    const cents = Math.round(Number(c.body.amount) * 100), method = str(c.body.method) as store.Entry["method"], giveBack = c.body.refund === true;
    if (!Number.isFinite(cents) || cents <= 0 || cents > 10_000_000) die(400, "Enter an amount.");
    if (!["cash", "card", "transfer", "other"].includes(method)) die(400, "Choose how it was paid.");
    if (giveBack && !isOwner(c.user)) die(403, "Only the owner can record refunds.");
    await store.addPayment({ ref: b.ref, kind: giveBack ? "refund" : "balance", method, cents: giveBack ? -cents : cents, note: str(c.body.note, 300), staffId: c.user.id });
    return { payments: await store.listPayments(b.ref) };
  }],
  ["POST", "bookings/:id/refund", "owner", async (c) => await done(c.user, await refundAmount(c.args[0], Number(c.body.amount), c.user.id, str(c.body.note, 300)))],
  ["POST", "bookings/:id/retry-refund", "owner", async (c) => await done(c.user, await retryRefund(c.args[0], c.user.id))],

  ["GET", "clients", "staff", async ({ user, query }) => {
    const bookings = await store.listBookings(), paid = await paidCents(), today = nowLocal().date;
    const q = str(query.get("q")).toLowerCase();
    return { clients: (await store.listClients()).map((c) => {
      const theirs = bookings.filter((b) => b.clientId === c.id);
      const live = theirs.filter((b) => b.status === "confirmed" || b.status === "pending");
      return {
        ...c, visible: isOwner(user) || theirs.some((b) => b.staffId === user.id),
        visits: live.length, noShows: theirs.filter((b) => b.outcome === "no_show").length,
        next: live.filter((b) => b.date >= today).sort(byTime)[0]?.date ?? null,
        last: live.filter((b) => b.date < today).sort(byTime).at(-1)?.date ?? null,
        spentCents: canMoney(user) ? theirs.reduce((n, b) => n + (paid.get(b.ref) ?? 0), 0) : null,
      };
    }).filter((c) => c.visible && (!q || `${c.name} ${c.email} ${c.phone} ${c.tags}`.toLowerCase().includes(q))) };
  }],
  ["POST", "clients", "staff", async ({ user, body }) => {
    if (!isOwner(user)) die(403, "Add a booking instead, and the client is saved with it.");
    const name = str(body.name, 120), email = str(body.email, 200), phone = str(body.phone, 40);
    if (name.length < 2) die(400, "Enter a name.");
    if (email && !emailOk(email)) die(400, "That email doesn't look right.");
    return { id: await store.addClient({ name, email, phone, notes: str(body.notes, 4000), tags: str(body.tags, 300) }) };
  }],
  ["GET", "clients/:id", "staff", async ({ user, args }) => {
    const client = await store.getClient(args[0]);
    const theirs = (await store.listBookings()).filter((b) => b.clientId === args[0]);
    if (!client || (!isOwner(user) && !theirs.some((b) => b.staffId === user.id))) die(404, "Client not found.");
    const paid = await paidCents();
    return { client, bookings: theirs.filter((b) => mine(user, b)).sort(byTime).reverse().map((b) => row(user, b, paid)) };
  }],
  ["PATCH", "clients/:id", "staff", async ({ user, args, body }) => {
    const client = await store.getClient(args[0]);
    if (!client || (!isOwner(user) && !(await store.listBookings()).some((b) => b.clientId === args[0] && b.staffId === user.id))) die(404, "Client not found.");
    const next = { ...client!, notes: body.notes === undefined ? client!.notes : str(body.notes, 4000), tags: body.tags === undefined ? client!.tags : str(body.tags, 300) };
    if (isOwner(user)) {
      if (body.name !== undefined) next.name = str(body.name, 120) || die(400, "Enter a name.");
      if (body.email !== undefined) next.email = str(body.email, 200);
      if (body.phone !== undefined) next.phone = str(body.phone, 40);
      if (next.email && !emailOk(next.email)) die(400, "That email doesn't look right.");
    }
    await store.saveClient(next);
    return { client: next };
  }],
  ["DELETE", "clients/:id", "owner", async ({ args }) => {
    const today = nowLocal().date;
    if ((await store.listBookings()).some((b) => b.clientId === args[0] && b.date >= today && (b.status === "confirmed" || b.status === "pending")))
      die(409, "This client has an upcoming appointment. Cancel it first.");
    await store.eraseClient(args[0]);
    return { ok: true };
  }],

  ["GET", "payments", "owner", async ({ query }) => await ledger(query)],
  ["GET", "payments.csv", "owner", async ({ query }) => {
    const l = await ledger(query);
    const lines = [["Date", "Booking", "Client", "Service", "Type", "Method", "Amount", "Note"], ...l.entries.map((e) => [e.date, e.ref, e.name, e.service, e.kind, e.method, (e.cents / 100).toFixed(2), e.note])];
    return new Response(lines.map((r) => r.map(cell).join(",")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="yuwa-payments-${l.from}-to-${l.to}.csv"`, "Cache-Control": "no-store" } });
  }],

  ["POST", "staff", "owner", async ({ body }) => {
    const email = str(body.email, 200).toLowerCase();
    if (!emailOk(email)) die(400, "Enter a valid email.");
    if ((await listStaff()).some((s) => s.email === email)) die(409, "Someone already uses that email.");
    const base = { name: "", role: body.role === "owner" ? "owner" as const : "stylist" as const, active: true, bookable: body.bookable !== false, canTakePayments: body.canTakePayments === true, hours: (await rawContent()).settings.hours, services: [] as string[] };
    return { id: await createStaff(email, newPassword(body.password), await staffInput(body, base)) };
  }],
  ["PATCH", "staff/:id", "staff", async ({ user, args, body }) => {
    const s = await getStaff(args[0]);
    if (!s || (!isOwner(user) && s.id !== user.id)) die(404, "Team member not found.");
    const { id, email, ...data } = s!;
    const next: Staff = { id, email, ...await staffInput(isOwner(user) ? body : { hours: body.hours, name: body.name }, data) };
    if (isOwner(user)) {
      if (body.email !== undefined) {
        next.email = str(body.email, 200).toLowerCase();
        if (!emailOk(next.email)) die(400, "Enter a valid email.");
        if ((await listStaff()).some((x) => x.id !== id && x.email === next.email)) die(409, "Someone already uses that email.");
      }
      if (body.role === "owner" || body.role === "stylist") next.role = body.role;
      for (const k of ["active", "bookable", "canTakePayments"] as const) if (typeof body[k] === "boolean") next[k] = body[k] as boolean;
      if (!(await listStaff()).some((x) => x.id !== id && x.role === "owner" && x.active) && (next.role !== "owner" || !next.active)) die(409, "There must always be an active owner.");
      if (body.password) { await setPassword(id, newPassword(body.password)); if (id !== user.id) await endSessions(id); }
      if (!next.active) await endSessions(id);
    }
    await saveStaff(next);
    return { staff: next };
  }],

  ["GET", "timeoff", "staff", async () => ({ timeOff: (await store.listTimeOff()).filter((t) => t.to >= addDays(nowLocal().date, -1)) })],
  ["POST", "timeoff", "staff", async ({ user, body }) => {
    const staffId = isOwner(user) ? str(body.staffId, 40) || null : user.id;
    const from = body.from, to = body.to || body.from, start = str(body.start, 5), end = str(body.end, 5);
    if (!isDate(from) || !isDate(to) || to < from) die(400, "Choose the dates.");
    if ((start || end) && (!isTime(start) || !isTime(end) || end <= start)) die(400, "Give both a start and a later finish time, or leave both empty for the whole day.");
    if (staffId && !await getStaff(staffId)) die(400, "Choose a team member.");
    await store.addTimeOff({ staffId, from: from as string, to: to as string, start: start || null, end: end || null, reason: str(body.reason, 200) });
    // Existing appointments are not moved; say which ones now clash.
    const clashes = (await store.listBookings()).filter((b) => (b.status === "confirmed" || b.status === "pending") && (!staffId || b.staffId === staffId) && b.date >= (from as string) && b.date <= (to as string));
    return { clashes: clashes.map((b) => `${b.date} ${b.time} ${b.name} (${b.ref})`) };
  }],
  ["DELETE", "timeoff/:id", "staff", async ({ user, args }) => {
    const t = (await store.listTimeOff()).find((x) => x.id === args[0]);
    if (!t || (!isOwner(user) && t.staffId !== user.id)) die(404, "Not found.");
    await store.removeTimeOff(args[0]);
    return { ok: true };
  }],

  ["GET", "content", "owner", async () => {
    const edited = await editedContentKeys();
    return { docs: Object.entries(docs).map(([key, d]) => ({ key, title: d.title, group: d.group, path: d.path, edited: edited.has(key) })) };
  }],
  ["GET", "content/:id", "owner", async ({ args }) => { const key = contentKey(args[0]); return { value: (await rawContent())[key], edited: await isEdited(key) }; }],
  ["PUT", "content/:id", "owner", async ({ user, args, body }) => ({ value: await save(contentKey(args[0]), body.value, user.id) })],
  ["DELETE", "content/:id", "owner", async ({ user, args }) => {
    const key = contentKey(args[0]), before = await rawContent();
    await resetContent(key);
    if (key === "settings" || key === "legal") await saveContent("legal", { ...(key === "legal" ? defaultContent.legal : before.legal), version: nextVersion(before.legal.version) }, user.id);
    return { value: (await rawContent())[key] };
  }],

  // The photo library: uploads, then the reference photos the site started with.
  ["GET", "media", "owner", async () => {
    const uploads = (await listMedia()).map((m) => ({ id: m.id, src: srcOf(m), alt: m.alt, author: "", page: "", width: m.width, height: m.height }));
    const refs = new Map<string, { src: string; alt: string; author: string; page: string }>();
    const walk = (v: unknown) => {
      if (!v || typeof v !== "object") return;
      const o = v as Record<string, unknown>;
      if (typeof o.src === "string" && o.src && typeof o.author === "string" && o.author) refs.set(o.src, o as never);
      else Object.values(o).forEach(walk);
    };
    walk(defaultContent);
    return { uploads, reference: [...refs.values()] };
  }],
  ["POST", "media", "owner", async ({ req }) => {
    if (Number(req.headers.get("content-length")) > MAX_UPLOAD + 100_000) die(413, "Photos must be under 15 MB.");
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof Blob) || !file.size) die(400, "Choose a photo.");
    if ((file as Blob).size > MAX_UPLOAD) die(413, "Photos must be under 15 MB.");
    const m = await addMedia(Buffer.from(await (file as Blob).arrayBuffer()), str(form!.get("alt"), 300));
    return m ? { media: { id: m.id, src: srcOf(m), alt: m.alt, author: "", page: "", width: m.width, height: m.height } } : die(415, "That file isn't a photo we can read. Use JPG, PNG or WebP.");
  }],
  ["PATCH", "media/:id", "owner", async ({ args, body }) => { await setMediaAlt(args[0], str(body.alt, 300)); return { ok: true }; }],
  ["DELETE", "media/:id", "owner", async ({ args, req }) => {
    const r = await tx(async () => {
      const current = await auth.currentStaff(req);
      if (!current || !isOwner(current)) die(403, "Only the owner can do this.");
      return removeMedia(args[0]);
    });
    if (Array.isArray(r)) die(409, `This photo is still used on: ${r.map((k) => docs[k as ContentKey]?.title ?? k).join(", ")}.`);
    if (typeof r === "object" && "file" in r) await removeMediaFile(r.file);
    return { ok: true };
  }],

  ["GET", "waitlist", "owner", async () => ({ entries: await listWaitlist() })],
  ["POST", "waitlist/:id/offer", "owner", async ({ args, body, origin }) => {
    try { return await offerWaitlist(args[0], body.date, body.time, origin); }
    catch (error) { if (error instanceof WaitlistError) die(error.status, error.message); throw error; }
  }],
  ["GET", "enquiries", "owner", async () => ({ enquiries: await store.listEnquiries() })],
  ["PATCH", "enquiries/:id", "owner", async ({ args, body }) => { await store.setEnquiryHandled(args[0], body.handled === true); return { ok: true }; }],
];

const diaryWrites = new Set([
  "POST setup", "POST staff", "PATCH staff/:id", "POST timeoff", "DELETE timeoff/:id",
  "PUT content/:id", "DELETE content/:id", "POST me/password",
]);

export async function handle(req: Request, path: string[]) {
  const url = new URL(req.url);
  const noStore = { "Cache-Control": "no-store" };
  const fail = (status: number, message: string) => Response.json({ message }, { status, headers: noStore });
  try {
    let args: string[] = [];
    const route = routes.find(([method, pattern]) => {
      const parts = pattern.split("/");
      if (method !== req.method || parts.length !== path.length || !parts.every((p, i) => p === ":id" || p === path[i])) return false;
      args = path.filter((_, i) => parts[i] === ":id");
      return true;
    });
    if (!route) return fail(404, "Not found.");
    const [method, pattern, access, handler] = route;
    if (req.method !== "GET" && !auth.isApp(req) && !auth.sameOrigin(req)) return fail(403, "This request didn't come from the Yuwa admin pages.");
    const body = req.headers.get("content-type")?.includes("application/json") ? await req.json().catch(() => null) : {};
    if (!body || typeof body !== "object") return fail(400, "Invalid request.");
    const run = async () => {
      const user = access === "open" ? null : await auth.currentStaff(req);
      if (access !== "open" && !user) return fail(401, "Please sign in.");
      if (access === "owner" && user!.role !== "owner") return fail(403, "Only the owner can do this.");
      return handler({ req, user: user!, args, body, query: url.searchParams, origin: await siteOrigin(req) });
    };
    const out = diaryWrites.has(method + " " + pattern) ? await tx(run) : await run();
    return out instanceof Response ? out : Response.json(out, { headers: noStore });
  } catch (e) {
    if (e instanceof HttpError) return fail(e.status, e.message);
    if (e instanceof Invalid) return fail(400, e.message);
    console.error(e);
    return fail(500, "Something went wrong on the server.");
  }
}
