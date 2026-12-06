// Bookings, money and the CRM, exercised through the real route handlers against a stand-in Stripe.
// Run with `npm test`. Data goes to a fresh temporary folder, never the project's.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdtempSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

process.env.YUWA_DATA_DIR = mkdtempSync(path.join(tmpdir(), "yuwa-test-"));
delete process.env.RESEND_API_KEY;
delete process.env.YUWA_BOOKING_DATABASE_URL;
if (process.env.YUWA_TEST_BOOKING_POSTGRES_URL) {
  process.env.YUWA_BOOKING_DATABASE_URL = process.env.YUWA_TEST_BOOKING_POSTGRES_URL;
};

/* ---------- stand-in Stripe ---------- */
const sessions: Record<string, any> = {};
const refunds: { pi: string; amount: number }[] = [];
const sent: { path: string; form: URLSearchParams }[] = [];
let failRefunds: false | "before" | "after" = false, n = 0;
const mock = http.createServer((req, res) => {
  let raw = ""; req.on("data", (d) => (raw += d)); req.on("end", () => {
    const form = new URLSearchParams(raw); const url = new URL(req.url!, "http://x"); const p = url.pathname.replace("/v1/", "");
    sent.push({ path: p, form });
    const reply = (code: number, body: object) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
    if (p === "checkout/sessions") { const id = `cs_${++n}`; sessions[id] = { id, url: `https://pay.example/${id}`, status: "open", payment_status: "unpaid", payment_intent: null, amount_total: Number(form.get("line_items[0][price_data][unit_amount]")), metadata: { ref: form.get("metadata[ref]"), kind: form.get("metadata[kind]") } }; return reply(200, sessions[id]); }
    const m = p.match(/^checkout\/sessions\/([^/]+)(\/expire)?$/);
    if (m) { const s = sessions[m[1]]; if (m[2]) { if (s.status !== "open") return reply(400, { error: { message: "not open" } }); s.status = "expired"; } return reply(200, s); }
    if (p === "refunds" && req.method === "GET") return reply(200, { data: refunds.filter((r) => r.pi === url.searchParams.get("payment_intent")).map((r) => ({ amount: r.amount, status: "succeeded" })) });
    if (p === "refunds") {
      if (failRefunds === "before") return reply(500, { error: { message: "boom" } });
      refunds.push({ pi: form.get("payment_intent")!, amount: Number(form.get("amount")) });
      return failRefunds === "after" ? reply(500, { error: { message: "reply lost" } }) : reply(200, { id: "re_1" });
    }
    reply(404, {});
  });
});
await new Promise<void>((r) => mock.listen(0, r));
Object.assign(process.env, { STRIPE_SECRET_KEY: "sk_test_dummy", STRIPE_API_BASE: `http://127.0.0.1:${(mock.address() as any).port}`, STRIPE_WEBHOOK_SECRET: "whsec_dummy", ADMIN_TOKEN: "setup-key-for-tests", SITE_URL: "http://site.test" });

const bookings = await import("../app/api/bookings/route");
const availability = await import("../app/api/availability/route");
const manage = await import("../app/api/manage/[ref]/route");
const webhook = await import("../app/api/stripe/webhook/route");
const testPay = await import("../app/api/pay/test/route");
const contentApi = await import("../app/api/content/route");
const media = await import("../app/media/[file]/route");
const { handle } = await import("../lib/crm");
const core = await import("../lib/booking-core");
const store = await import("../lib/store");
const { default: sharp } = await import("sharp");

const PAID = 93714002, PRICE = 70, BIG = 10070641 /* $270 */, FREE = 59433565;

/* ---------- helpers ---------- */
const body = async (r: Response) => ({ code: r.status, ...((await r.json()) as any) });
const slots = async (id: number) => (await (await availability.GET(new Request(`http://x/api/availability?service=${id}`))).json()).days as Record<string, string[]>;
const book = (id: number, date: string, time: string, email: string, extra: object = {}) =>
  bookings.POST(new Request("http://x/api/bookings", { method: "POST", body: JSON.stringify({ serviceId: id, date, time, name: "Test Person", email, phone: "0400000000", agreed: true, ...extra }) })).then(body);
const ctx = (ref: string) => ({ params: Promise.resolve({ ref }) });
const view = (b: any, q = "", token = b.token) => manage.GET(new Request(`http://x/api/manage/${b.ref}${q}`, { headers: { "x-booking-token": token } }), ctx(b.ref)).then(body);
const act = (b: any, payload: object) => manage.POST(new Request(`http://x/api/manage/${b.ref}`, { method: "POST", headers: { "x-booking-token": b.token }, body: JSON.stringify(payload) }), ctx(b.ref)).then(body);
const row = async (ref: string) => (await store.getBooking(ref))!;
const edit = (ref: string, change: (b: any) => void) => store.mutate((all) => change(all.find((x) => x.ref === ref)));
const ledger = async (ref: string) => (await store.listPayments(ref)).map((e) => e.cents);
const pay = async (ref: string) => Object.assign(sessions[(await row(ref)).sessionId!], { status: "complete", payment_status: "paid", payment_intent: `pi_${ref}` });
const hook = async (type: string, ref: string, secret = "whsec_dummy") => {
  const payload = JSON.stringify({ type, data: { object: { ...sessions[(await row(ref)).sessionId!], metadata: { ref } } } });
  const t = Math.floor(Date.now() / 1000);
  return webhook.POST(new Request("http://x/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}` } }));
};
let skip = 0;
/** A fresh open time more than three days away (each call uses a different day). */
const far = async (id = PAID) => { const d = await slots(id); const dates = Object.keys(d).filter((x) => core.minutesUntil(x, "09:00") > 72 * 60); const date = dates[skip++ % dates.length]; return [date, d[date][0]] as const; };
/** Book, pay and confirm in one go. */
const paidBooking = async (email: string, id = PAID, extra: object = {}) => { const [d, t] = await far(id); const b = await book(id, d, t, email, extra); assert.equal(b.code, 200, b.message); await pay(b.ref); await view(b); return b; };

type Who = { cookie?: string };
async function crm(who: Who, method: string, url: string, payload?: object | FormData, origin = "http://x") {
  const u = new URL(`http://x/api/crm/${url}`);
  const form = payload instanceof FormData;
  const r = await handle(new Request(u, { method, headers: { host: "x", origin, ...(who.cookie && { cookie: who.cookie }), ...(payload && !form && { "content-type": "application/json" }) }, body: form ? payload : payload && JSON.stringify(payload) }), u.pathname.replace("/api/crm/", "").split("/"));
  const set = r.headers.get("set-cookie");
  if (set && !set.includes("Max-Age=0")) who.cookie = set.split(";")[0];
  const text = await r.text();
  try { return { code: r.status, ...JSON.parse(text) }; } catch { return { code: r.status, text }; }
}
const owner: Who = {}, stylist: Who = {};
let stylistId = "", ownerId = "";

/* ---------- public booking ---------- */
test("terms must be accepted", async () => {
  const [d, t] = await far(); assert.equal((await book(PAID, d, t, "a@example.com", { agreed: false })).code, 400);
});

test("a free consultation confirms with no payment and no Stripe call", async () => {
  const before = sent.length; const [d, t] = await far(FREE);
  const r = await book(FREE, d, t, "free@example.com");
  assert.equal(r.code, 200); assert.equal(r.fee, 0); assert.equal((await row(r.ref)).status, "confirmed"); assert.equal(sent.length, before);
});

let main: any;
test("a paid booking holds the slot and opens a $30 AUD card checkout", async () => {
  const [d, t] = await far(); main = await book(PAID, d, t, "main@example.com");
  assert.equal(main.code, 200); assert.equal((await row(main.ref)).status, "pending"); assert.match(main.checkoutUrl, /pay\.example/);
  const f = sent.filter((s) => s.path === "checkout/sessions").at(-1)!.form;
  assert.equal(f.get("line_items[0][price_data][unit_amount]"), "3000"); assert.equal(f.get("line_items[0][price_data][currency]"), "aud");
  assert.equal(f.get("payment_method_types[0]"), "card");
  assert.match(f.get("success_url")!, /^http:\/\/site\.test\/manage\/.*paid=1$/);
  assert.ok(!(await slots(PAID))[d]?.includes(t), "held slot still offered");
  assert.equal((await book(PAID, d, t, "other@example.com")).code, 409);
});

test("a wrong key sees nothing, and test payments are refused when Stripe is set", async () => {
  assert.equal((await view(main, "", "nope")).code, 404);
  assert.equal((await testPay.POST(new Request("http://x/p", { method: "POST", body: JSON.stringify({ ref: main.ref, t: main.token }) }))).status, 404);
});

test("payment confirms on return and is written to the ledger once", async () => {
  await pay(main.ref); const r = await view(main); await view(main);
  assert.equal(r.booking.status, "confirmed"); assert.equal(r.booking.payment, "paid"); assert.equal(r.booking.refundAmount, 30); assert.ok(!r.booking.token);
  assert.deepEqual(await ledger(main.ref), [3000]);
});

test("one online reschedule, which frees the old time", async () => {
  const old = await row(main.ref); const r = await view(main, "?slots=1");
  const date = Object.keys(r.days).filter((x) => core.minutesUntil(x, "09:00") > 96 * 60 && x !== old.date)[1]; const time = r.days[date][0];
  const m = await act(main, { action: "reschedule", date, time });
  assert.equal(m.code, 200, m.message); assert.equal(m.booking.date, date); assert.equal(m.booking.canReschedule, false);
  assert.ok((await slots(PAID))[old.date].includes(old.time), "old slot not freed");
  assert.equal((await act(main, { action: "reschedule", date: old.date, time: old.time })).code, 409);
});

test("early cancel refunds the fee, and a stale screen is rejected first", async () => {
  assert.equal((await act(main, { action: "cancel", expectAmount: 0 })).code, 409);
  const r = await act(main, { action: "cancel", expectAmount: 30 });
  assert.equal(r.booking.payment, "refunded"); assert.deepEqual(refunds.at(-1), { pi: `pi_${main.ref}`, amount: 3000 }); assert.deepEqual(await ledger(main.ref), [3000, -3000]);
  const count = refunds.length; assert.equal((await act(main, { action: "cancel", expectAmount: 0 })).code, 409); assert.equal(refunds.length, count);
});

test("late cancel keeps the fee and blocks online reschedule", async () => {
  const d = await slots(PAID); const date = Object.keys(d)[0]; const time = d[date][0];
  assert.ok(core.minutesUntil(date, time) < 48 * 60, "no slot inside 48h to test with");
  const b = await book(PAID, date, time, "late@example.com"); await pay(b.ref);
  const v = await view(b); assert.equal(v.booking.canReschedule, false); assert.equal(v.booking.refundAmount, 0);
  const count = refunds.length; const r = await act(b, { action: "cancel", expectAmount: 0 });
  assert.equal(r.booking.payment, "kept"); assert.equal(refunds.length, count);
});

test("paying in full charges the price; cancelling early returns it all", async () => {
  const b = await paidBooking("full@example.com", BIG, { payFull: true });
  assert.equal(sent.filter((s) => s.path === "checkout/sessions").at(-1)!.form.get("line_items[0][price_data][unit_amount]"), "27000");
  assert.equal((await view(b)).booking.refundAmount, 270);
  const r = await act(b, { action: "cancel", expectAmount: 270 });
  assert.equal(r.booking.payment, "refunded"); assert.deepEqual(await ledger(b.ref), [27000, -27000]);
});

test("paying in full then cancelling late keeps only the fee", async () => {
  const b = await paidBooking("fulllate@example.com", PAID, { payFull: true });
  const d = await slots(PAID); const date = Object.keys(d)[0];
  await edit(b.ref, (x) => { x.date = date; x.time = d[date][0]; });
  assert.equal((await view(b)).booking.refundAmount, PRICE - 30);
  const r = await act(b, { action: "cancel", expectAmount: PRICE - 30 });
  assert.equal(r.booking.payment, "kept"); assert.equal(r.booking.refunded, 40); assert.deepEqual(await ledger(b.ref), [7000, -4000]);
});

test("webhook rejects bad signatures and confirms with good ones", async () => {
  const [d, t] = await far(); const b = await book(PAID, d, t, "hook@example.com"); await pay(b.ref);
  assert.equal((await hook("checkout.session.completed", b.ref, "wrong")).status, 400); assert.equal((await row(b.ref)).status, "pending");
  assert.equal((await hook("checkout.session.completed", b.ref)).status, 200); await hook("checkout.session.completed", b.ref);
  assert.equal((await row(b.ref)).status, "confirmed"); assert.deepEqual(await ledger(b.ref), [3000]);
});

test("an unpaid hold is released; money arriving afterwards goes back", async () => {
  const [d, t] = await far(); const b = await book(PAID, d, t, "slow@example.com");
  await edit(b.ref, (x) => (x.holdUntil = new Date(Date.now() - 1000).toISOString()));
  assert.ok((await slots(PAID))[d].includes(t)); assert.equal((await row(b.ref)).status, "expired");
  await pay(b.ref); await hook("checkout.session.completed", b.ref);
  assert.equal((await row(b.ref)).payment, "refunded"); assert.deepEqual(await ledger(b.ref), [3000, -3000]);
});

test("a payment after a cancel that raced checkout creation is still refunded", async () => {
  const [d, t] = await far(); const b = await book(PAID, d, t, "race@example.com");
  const sid = (await row(b.ref)).sessionId; await edit(b.ref, (x) => delete x.sessionId);
  await act(b, { action: "cancel", expectAmount: 0 }); await edit(b.ref, (x) => (x.sessionId = sid));
  await pay(b.ref); await hook("checkout.session.completed", b.ref);
  assert.equal((await row(b.ref)).payment, "refunded");
});

test("holds: orphaned ones release, expired checkouts cancel, strangers can't drop mine, completing ones stay", async () => {
  const [d, t] = await far(); const orphan = await book(PAID, d, t, "orphan@example.com");
  await edit(orphan.ref, (x) => { delete x.sessionId; x.holdUntil = new Date(Date.now() - 1000).toISOString(); });
  await slots(PAID); assert.equal((await row(orphan.ref)).status, "expired");

  const [d2, t2] = await far(); const gone = await book(PAID, d2, t2, "gone@example.com"); sessions[(await row(gone.ref)).sessionId!].status = "expired";
  assert.equal((await act(gone, { action: "cancel", expectAmount: 0 })).code, 200);

  const [d3, t3] = await far(); const mine = await book(PAID, d3, t3, "victim@example.com");
  const [d4, t4] = await far(); await book(PAID, d4, t4, "victim@example.com", { phone: "0499999999" });
  assert.equal((await row(mine.ref)).status, "pending");
  const [d5, t5] = await far(); await book(PAID, d5, t5, "victim@example.com"); assert.equal((await row(mine.ref)).status, "expired");

  const [d6, t6] = await far(); const busy = await book(PAID, d6, t6, "busy@example.com"); sessions[(await row(busy.ref)).sessionId!].status = "complete";
  assert.equal((await act(busy, { action: "cancel", expectAmount: 0 })).code, 409); assert.equal((await row(busy.ref)).status, "pending");
});

test("notice is measured correctly across a daylight saving change", () => {
  assert.equal(core.minutesUntil("2027-04-05", "09:00", new Date("2027-04-02T22:30:00Z")), 49 * 60);
});

/* ---------- CRM: accounts and access ---------- */
test("the first owner needs the setup key, once", async () => {
  assert.equal((await crm({}, "GET", "me")).setup, true);
  const account = { name: "Owner One", email: "owner@example.com", password: "owner-test-password" };
  assert.equal((await crm(owner, "POST", "setup", { ...account, key: "wrong" })).code, 403);
  const attempts = await Promise.all([1, 2].map(() => crm(owner, "POST", "setup", { ...account, key: "setup-key-for-tests" })));
  assert.deepEqual(attempts.map(({ code }) => code).sort(), [200, 409]);
  ownerId = attempts.find(({ code }) => code === 200)!.user.id;
  assert.match(owner.cookie!, /^yuwa_crm=/);
  assert.equal((await crm({}, "POST", "setup", { ...account, email: "x@example.com", key: "setup-key-for-tests" })).code, 409);
});

test("signed-out people, other websites and wrong passwords are turned away", async () => {
  assert.equal((await crm({}, "GET", "bookings")).code, 401);
  assert.equal((await crm(owner, "POST", "staff", {}, "https://evil.example")).code, 403);
  assert.equal((await crm({}, "POST", "login", { email: "owner@example.com", password: "nope" })).code, 401);
  assert.equal((await crm({ cookie: "yuwa_crm=made-up" }, "GET", "overview")).code, 401);
});

test("a stylist sees their own diary and nothing about money or the website", async () => {
  const add = await crm(owner, "POST", "staff", { name: "Stylist Two", email: "two@example.com", password: "stylist-test-password" });
  assert.equal(add.code, 200, add.message); stylistId = add.id;
  assert.equal((await crm(stylist, "POST", "login", { email: "two@example.com", password: "stylist-test-password" })).code, 200);
  for (const url of ["payments", "content", "content/home", "media", "enquiries"]) assert.equal((await crm(stylist, "GET", url)).code, 403, url);
  assert.equal((await crm(stylist, "POST", "staff", {})).code, 403);
  assert.equal((await crm(stylist, "GET", `bookings/${main.ref}`)).code, 404);
  assert.deepEqual((await crm(stylist, "GET", "bookings")).bookings, []);
  assert.deepEqual((await crm(stylist, "GET", "clients")).clients, []);
  const team = (await crm(stylist, "GET", "options")).staff;
  assert.ok(!team.find((s: any) => s.id === ownerId).email, "stylist sees the owner's email");
});

test("the last owner can't be removed", async () => {
  assert.equal((await crm(owner, "PATCH", `staff/${ownerId}`, { role: "stylist" })).code, 409);
  assert.equal((await crm(owner, "PATCH", `staff/${ownerId}`, { active: false })).code, 409);
});

/* ---------- CRM: scheduling ---------- */
test("parallel booking requests share out two appointments and reject a third", async () => {
  const [d, t] = await far();
  const results = await Promise.all(["a", "b", "c"].map((suffix) => book(PAID, d, t, `pair-${suffix}@example.com`)));
  assert.deepEqual(results.map((result) => result.code).sort(), [200, 200, 409]);
  const [a, b] = results.filter((result) => result.code === 200);
  assert.notEqual((await row(a.ref)).staffId, (await row(b.ref)).staffId);
});

test("time off and services narrow who can be booked", async () => {
  const [d] = await far();
  const off = await crm(owner, "POST", "timeoff", { staffId: "", from: d, to: d });
  assert.equal(off.code, 200, off.message); assert.equal((await slots(PAID))[d], undefined, "studio closed day still offered");
  const t = (await crm(owner, "GET", "timeoff")).timeOff.at(-1); await crm(owner, "DELETE", `timeoff/${t.id}`);
  assert.ok((await slots(PAID))[d]);
  await crm(owner, "PATCH", `staff/${ownerId}`, { services: ["makeup"] }); await crm(owner, "PATCH", `staff/${stylistId}`, { services: ["makeup"] });
  assert.deepEqual(await slots(PAID), {});
  await crm(owner, "PATCH", `staff/${ownerId}`, { services: [] }); await crm(owner, "PATCH", `staff/${stylistId}`, { services: [] });
  assert.ok(Object.keys(await slots(PAID)).length);
});

let walkIn = "";
test("the studio can book, is warned about clashes, and can override", async () => {
  const [d, t] = await far();
  const input = { serviceId: PAID, date: d, time: t, name: "Walk In", phone: "0411111111", staffId: stylistId };
  const r = await crm(owner, "POST", "bookings", input);
  assert.equal(r.code, 200, r.message); walkIn = r.booking.ref; assert.equal(r.booking.status, "confirmed"); assert.equal(r.booking.payment, "none"); assert.ok(!r.booking.token);
  assert.equal((await crm(owner, "POST", "bookings", { ...input, name: "Clash" })).code, 409);
  assert.equal((await crm(owner, "POST", "bookings", { ...input, name: "Clash", force: true })).code, 200);
  assert.equal((await crm(stylist, "GET", `bookings/${walkIn}`)).code, 200);
});

test("only people allowed to take money can record it", async () => {
  assert.equal((await crm(stylist, "POST", `bookings/${walkIn}/payment`, { amount: 70, method: "cash" })).code, 403);
  assert.equal((await crm(stylist, "PATCH", `bookings/${walkIn}`, { price: 1 })).code, 403);
  await crm(owner, "PATCH", `staff/${stylistId}`, { canTakePayments: true });
  assert.equal((await crm(stylist, "POST", `bookings/${walkIn}/payment`, { amount: 70.5, method: "cash" })).code, 200);
  assert.equal((await crm(stylist, "POST", `bookings/${walkIn}/payment`, { amount: 10, method: "cash", refund: true })).code, 403);
  assert.deepEqual(await ledger(walkIn), [7050]);
});

/* ---------- CRM: money ---------- */
test("a failed refund is retried without ever paying twice", async () => {
  const b = await paidBooking("fail@example.com");
  failRefunds = "after"; const r = await act(b, { action: "cancel", expectAmount: 30 }); assert.equal(r.booking.payment, "refund_failed");
  failRefunds = false; const before = refunds.length;
  const retry = await crm(owner, "POST", `bookings/${b.ref}/retry-refund`, {});
  assert.equal(retry.code, 200, retry.message); assert.equal((await row(b.ref)).payment, "refunded"); assert.equal(refunds.length, before); assert.deepEqual(await ledger(b.ref), [3000, -3000]);

  const c = await paidBooking("fail2@example.com");
  failRefunds = "before"; await act(c, { action: "cancel", expectAmount: 30 }); assert.deepEqual(await ledger(c.ref), [3000]);
  failRefunds = false; await crm(owner, "POST", `bookings/${c.ref}/retry-refund`, {}); assert.deepEqual(await ledger(c.ref), [3000, -3000]);
});

test("the owner can part-refund, then cancel for the rest", async () => {
  const b = await paidBooking("part@example.com", BIG, { payFull: true });
  assert.equal((await crm(owner, "POST", `bookings/${b.ref}/refund`, { amount: 500 })).code, 400);
  assert.equal((await crm(owner, "POST", `bookings/${b.ref}/refund`, { amount: 50 })).code, 200);
  assert.equal((await view(b)).booking.refundAmount, 220);
  const r = await crm(owner, "POST", `bookings/${b.ref}/cancel`, { keep: "fee" });
  assert.equal(r.code, 200, r.message); assert.equal(r.booking.payment, "kept"); assert.deepEqual(await ledger(b.ref), [27000, -5000, -19000]);
});

test("studio cancel can keep the fee, and a stylist can't cancel paid bookings", async () => {
  const b = await paidBooking("keep@example.com"); await edit(b.ref, (x) => (x.staffId = stylistId));
  assert.equal((await crm(stylist, "POST", `bookings/${b.ref}/cancel`, { keep: "nothing" })).code, 403);
  const count = refunds.length; await crm(owner, "POST", `bookings/${b.ref}/cancel`, { keep: "all" });
  assert.equal((await row(b.ref)).payment, "kept"); assert.equal(refunds.length, count);
});

test("a no-show keeps the fee and returns the rest of a full payment", async () => {
  const b = await paidBooking("noshow@example.com", BIG, { payFull: true });
  assert.equal((await crm(owner, "POST", `bookings/${b.ref}/outcome`, { outcome: "no_show" })).code, 409, "future bookings can't be marked");
  await edit(b.ref, (x) => { x.date = "2026-01-05"; x.staffId = stylistId; });
  assert.equal((await crm(stylist, "POST", `bookings/${b.ref}/outcome`, { outcome: "no_show" })).code, 403);
  const r = await crm(owner, "POST", `bookings/${b.ref}/outcome`, { outcome: "no_show" });
  assert.equal(r.code, 200, r.message); assert.equal(r.booking.payment, "kept"); assert.deepEqual(await ledger(b.ref), [27000, -24000]);
});

test("reports add up and the spreadsheet can't run formulas", async () => {
  await store.mutate((all) => { all.find((x) => x.ref === walkIn)!.name = "=HYPERLINK(1)"; });
  const r = await crm(owner, "GET", "payments");
  assert.equal(r.total, (await store.listPayments()).reduce((n, e) => n + e.cents, 0));
  assert.match((await crm(owner, "GET", "payments.csv")).text, /"'=HYPERLINK\(1\)"/);
});

test("clients are matched, annotated and can be erased", async () => {
  const list = (await crm(owner, "GET", "clients?q=main@example.com")).clients;
  assert.equal(list.length, 1);
  await crm(owner, "PATCH", `clients/${list[0].id}`, { notes: "Sensitive scalp" });
  assert.equal((await crm(owner, "GET", `clients/${list[0].id}`)).client.notes, "Sensitive scalp");
  assert.equal((await crm(owner, "DELETE", `clients/${list[0].id}`)).code, 200);
  assert.equal((await row(main.ref)).email, ""); assert.equal((await view(main)).code, 404); assert.deepEqual(await ledger(main.ref), [3000, -3000]);
});

/* ---------- CRM: website and app content ---------- */
const publicContent = async () => (await contentApi.GET()).json();

test("edited pages, prices and fees reach the website and app", async () => {
  const home = (await crm(owner, "GET", "content/home")).value;
  const saved = await crm(owner, "PUT", "content/home", { value: { ...home, line1: "New headline", injected: true } });
  assert.equal(saved.code, 200, saved.message); assert.ok(!("injected" in saved.value));
  assert.equal((await publicContent()).home.line1, "New headline");

  const services = (await crm(owner, "GET", "content/services")).value;
  services.collections[0].variants.push({ id: 0, name: "New option", mins: 60, price: 90, note: "" });
  const s = await crm(owner, "PUT", "content/services", { value: services });
  assert.equal(s.code, 200, s.message); const added = s.value.collections[0].variants.at(-1); assert.ok(added.id > 100000000);
  assert.ok(Object.keys(await slots(added.id)).length);

  const before = (await publicContent()).legal.version;
  const settings = (await crm(owner, "GET", "content/settings")).value;
  assert.equal((await crm(owner, "PUT", "content/settings", { value: { ...settings, bookingFee: 40 } })).code, 200);
  const now = await publicContent();
  assert.notEqual(now.legal.version, before); assert.match(now.book.feeSummary[0], /\$40 /); assert.match(now.legal.terms.sections[0].body[0], /\$40 booking fee/);
  const [d, t] = await far(); const b = await book(PAID, d, t, "newfee@example.com"); assert.equal(b.fee, 40);
  await crm(owner, "DELETE", "content/settings");
  assert.equal((await row(b.ref)).fee, 40, "an existing booking keeps its fee");
});

test("bad content is refused", async () => {
  const home = (await crm(owner, "GET", "content/home")).value;
  const bad = async (key: string, value: object) => (await crm(owner, "PUT", `content/${key}`, { value })).code;
  assert.equal(await bad("home", { ...home, line1: "" }), 400);
  assert.equal(await bad("home", { ...home, heroPhotos: [{ src: "https://evil.example/x.jpg", alt: "" }] }), 400);
  const site = (await crm(owner, "GET", "content/site")).value;
  assert.equal(await bad("site", { ...site, social: { instagram: "javascript:alert(1)" } }), 400);
  assert.equal(await bad("site", { ...site, social: {}, phone: "08 0000 0000" }), 200);
  assert.equal((await crm(owner, "GET", "content/nothing")).code, 404);
});

test("every document's starting content passes its own editor rules", async () => {
  const { docs } = await import("../content/schema");
  for (const key of Object.keys(docs)) {
    await crm(owner, "DELETE", `content/${key}`);
    const { value } = await crm(owner, "GET", `content/${key}`);
    const r = await crm(owner, "PUT", `content/${key}`, { value });
    assert.equal(r.code, 200, `${key}: ${r.message}`);
  }
});

test("photos are re-encoded, served, and protected while in use", async () => {
  const jpeg = await sharp({ create: { width: 2600, height: 1300, channels: 3, background: "#fc90bc" } }).jpeg().toBuffer();
  const upload = (data: Buffer | string, name: string) => { const f = new FormData(); f.set("file", new Blob([data as never]), name); return crm(owner, "POST", "media", f); };
  assert.equal((await upload("<svg onload=alert(1)>", "x.jpg")).code, 415);
  const r = await upload(jpeg, "look.jpg"); assert.equal(r.code, 200, r.message);
  assert.equal(r.media.width, 2000); assert.match(r.media.src, /^\/media\/[a-f0-9]{16}\.webp$/);
  const served = await media.GET(new Request("http://x"), { params: Promise.resolve({ file: r.media.src.split("/").pop()! }) });
  assert.equal(served.headers.get("content-type"), "image/webp");
  assert.equal((await media.GET(new Request("http://x"), { params: Promise.resolve({ file: "../yuwa.db" }) })).status, 404);
  const look = (await crm(owner, "GET", "content/lookbook")).value; look.items[0].image = { src: r.media.src, alt: "Our work" };
  assert.equal((await crm(owner, "PUT", "content/lookbook", { value: look })).code, 200);
  assert.equal((await publicContent()).lookbook.items[0].image.src, r.media.src);
  assert.equal((await crm(owner, "DELETE", `media/${r.media.id}`)).code, 409);
  await crm(owner, "DELETE", "content/lookbook");
  assert.equal((await crm(owner, "DELETE", `media/${r.media.id}`)).code, 200);
});

test("switching someone off signs them out", async () => {
  await crm(owner, "PATCH", `staff/${stylistId}`, { active: false });
  assert.equal((await crm(stylist, "GET", "overview")).code, 401);
  assert.equal((await crm({}, "POST", "login", { email: "two@example.com", password: "stylist-test-password" })).code, 401);
});

/* ---------- studio app ---------- */
const appCall = async (token: string, method: string, url: string, payload?: object, extra: Record<string, string> = {}) => {
  const u = new URL(`http://x/api/crm/${url}`);
  const r = await handle(new Request(u, { method, headers: { host: "x", "x-yuwa-app": "studio", ...(token && { authorization: `Bearer ${token}` }), ...(payload && { "content-type": "application/json" }), ...extra }, body: payload && JSON.stringify(payload) }), u.pathname.replace("/api/crm/", "").split("/"));
  return { code: r.status, cookie: r.headers.get("set-cookie"), ...((await r.json()) as any) };
};
let phone = "";
test("the studio app signs in with a key, never a cookie, and can sign out", async () => {
  const r = await appCall("", "POST", "login", { email: "owner@example.com", password: "owner-test-password" });
  assert.equal(r.code, 200, r.message); assert.ok(r.token); assert.equal(r.cookie, null); phone = r.token;
  assert.equal((await appCall(phone, "GET", "overview")).code, 200);
  assert.equal((await appCall("", "GET", "overview", undefined, { cookie: owner.cookie! })).code, 401, "app requests must ignore cookies");
  assert.equal((await crm({}, "GET", "overview")).code, 401);
  const web = new Request("http://x/api/crm/overview", { headers: { authorization: `Bearer ${phone}` } });
  assert.equal((await handle(web, ["overview"])).status, 401, "a key without the app header is not accepted");
  const other = (await appCall("", "POST", "login", { email: "owner@example.com", password: "owner-test-password" })).token;
  await appCall(other, "POST", "logout", {}); assert.equal((await appCall(other, "GET", "overview")).code, 401);
});

test("new online bookings and client cancellations show up as activity", async () => {
  const b = await paidBooking("activity@example.com");
  let a = (await appCall(phone, "GET", "overview")).activity;
  assert.ok(a.some((x: any) => x.ref === b.ref && x.what === "booked"));
  await act(b, { action: "cancel", expectAmount: 30 });
  a = (await appCall(phone, "GET", "overview")).activity;
  assert.ok(a.some((x: any) => x.ref === b.ref && x.what === "cancelled"));
});

const linkHook = async (ref: string, sessionId: string, type = "checkout.session.completed") => {
  const payload = JSON.stringify({ type, data: { object: sessions[sessionId] } });
  const t = Math.floor(Date.now() / 1000);
  return webhook.POST(new Request("http://x/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": `t=${t},v1=${createHmac("sha256", "whsec_dummy").update(`${t}.${payload}`).digest("hex")}` } }));
};
const paySession = (id: string) => Object.assign(sessions[id], { status: "complete", payment_status: "paid", payment_intent: `pi_${id}` });

test("a card link takes the balance once, however the news arrives", async () => {
  const b = await paidBooking("link@example.com");
  const ask = await appCall(phone, "POST", `bookings/${b.ref}/request`, { amount: 40 });
  assert.equal(ask.code, 200, ask.message); const id = ask.booking.request.id; assert.match(ask.booking.request.url, /pay\.example/);
  const f = sent.filter((s) => s.path === "checkout/sessions").at(-1)!.form;
  assert.equal(f.get("line_items[0][price_data][unit_amount]"), "4000"); assert.equal(f.get("metadata[kind]"), "balance");
  paySession(id);
  assert.equal((await linkHook(b.ref, id)).status, 200); await linkHook(b.ref, id); await appCall(phone, "GET", `bookings/${b.ref}`);
  assert.deepEqual(await ledger(b.ref), [3000, 4000]);
  const got = await appCall(phone, "GET", `bookings/${b.ref}`);
  assert.equal(got.booking.paidCents, 7000); assert.equal(got.booking.request, undefined); assert.ok(!got.booking.extras[0].paymentIntent);
  assert.equal((await row(b.ref)).payment, "paid", "the fee payment is untouched");

  const seen = await view(b); assert.equal(seen.booking.charge, 70); assert.equal(seen.booking.canCancel, false);
  assert.equal((await act(b, { action: "cancel", expectAmount: 30 })).code, 409);
  assert.equal((await appCall(phone, "POST", `bookings/${b.ref}/cancel`, { keep: "nothing" })).code, 409);
  assert.equal((await appCall(phone, "POST", `bookings/${b.ref}/card-refund`, { id, amount: 50 })).code, 400);
  assert.equal((await appCall(phone, "POST", `bookings/${b.ref}/card-refund`, { id, amount: 40 })).code, 200);
  assert.deepEqual(refunds.at(-1), { pi: `pi_${id}`, amount: 4000 });
  assert.equal((await appCall(phone, "POST", `bookings/${b.ref}/cancel`, { keep: "nothing" })).code, 200);
  assert.deepEqual(await ledger(b.ref), [3000, 4000, -4000, -3000]);
});

test("links are replaced, found paid by checking, withdrawn on cancel, and refunded if paid too late", async () => {
  const b = await paidBooking("link2@example.com");
  const one = (await appCall(phone, "POST", `bookings/${b.ref}/request`, { amount: 10 })).booking.request.id;
  const two = (await appCall(phone, "POST", `bookings/${b.ref}/request`, { amount: 20 })).booking.request.id;
  assert.equal(sessions[one].status, "expired"); assert.equal((await row(b.ref)).request!.id, two);
  paySession(two); await appCall(phone, "GET", `bookings/${b.ref}`); assert.deepEqual(await ledger(b.ref), [3000, 2000]);

  const c = await paidBooking("link3@example.com");
  const open = (await appCall(phone, "POST", `bookings/${c.ref}/request`, { amount: 15 })).booking.request.id;
  assert.equal((await appCall(phone, "POST", `bookings/${c.ref}/cancel`, { keep: "nothing" })).code, 200);
  assert.equal(sessions[open].status, "expired"); assert.equal((await row(c.ref)).request, undefined);
  paySession(open); await linkHook(c.ref, open);
  assert.deepEqual(await ledger(c.ref), [3000, -3000, 1500, -1500]);
});

test("only people allowed to take money can make a link", async () => {
  await crm(owner, "PATCH", `staff/${stylistId}`, { active: true, canTakePayments: false });
  await edit(walkIn, (x) => (x.staffId = stylistId));
  const token = (await appCall("", "POST", "login", { email: "two@example.com", password: "stylist-test-password" })).token;
  assert.equal((await appCall(token, "POST", `bookings/${walkIn}/request`, { amount: 10 })).code, 403);
  await crm(owner, "PATCH", `staff/${stylistId}`, { canTakePayments: true });
  assert.equal((await appCall(token, "POST", `bookings/${walkIn}/request`, { amount: 10 })).code, 200);
  assert.equal((await appCall(token, "POST", `bookings/${walkIn}/card-refund`, { id: "x", amount: 1 })).code, 403);
});

test("the pretend pay page settles a link in local testing", async () => {
  const key = process.env.STRIPE_SECRET_KEY; delete process.env.STRIPE_SECRET_KEY;
  try {
    await appCall(phone, "DELETE", `bookings/${walkIn}/request`);
    const r = await appCall(phone, "POST", `bookings/${walkIn}/request`, { amount: 12.5 });
    assert.equal(r.code, 200, r.message); assert.match(r.booking.request.url, /\/pay\/test\?ref=.*&r=test_link_/);
    const url = new URL(r.booking.request.url);
    const pay = () => testPay.POST(new Request("http://x/p", { method: "POST", body: JSON.stringify({ ref: walkIn, t: url.searchParams.get("t"), r: url.searchParams.get("r") }) }));
    assert.equal((await pay()).status, 200); assert.equal((await pay()).status, 409);
    assert.equal((await ledger(walkIn)).at(-1), 1250);
  } finally { process.env.STRIPE_SECRET_KEY = key; }
});

test("production without Stripe refuses paid bookings", async () => {
  const [d, t] = await far(); const key = process.env.STRIPE_SECRET_KEY;
  (process.env as any).NODE_ENV = "production"; delete process.env.STRIPE_SECRET_KEY;
  assert.equal((await book(PAID, d, t, "prod@example.com")).code, 503);
  (process.env as any).NODE_ENV = "test"; process.env.STRIPE_SECRET_KEY = key;
});

test("a failed booking change rolls back its payment ledger entry", async () => {
  const before = await row(main.ref);
  const payments = await ledger(main.ref);
  await assert.rejects(store.mutate(async (all) => {
    const booking = all.find(({ ref }) => ref === main.ref)!;
    booking.staffNotes = "uncommitted";
    await store.addPayment({ ref: main.ref, kind: "balance", method: "test", cents: 100 });
    throw new Error("rollback");
  }), /rollback/);
  assert.deepEqual(await row(main.ref), before);
  assert.deepEqual(await ledger(main.ref), payments);
});

test.after(() => mock.close());

test("password guessing is slowed even when the address changes", async () => {
  const guess = (n: number) => handle(new Request("http://x/api/crm/login", { method: "POST", headers: { host: "x", origin: "http://x", "content-type": "application/json", "x-forwarded-for": `10.0.0.${n}` }, body: JSON.stringify({ email: "guess@example.com", password: "wrong" }) }), ["login"]).then((r) => r.status);
  const codes = []; for (let n = 0; n < 32; n++) codes.push(await guess(n));
  assert.equal(codes[0], 401); assert.equal(codes.at(-1), 429);
});

/* ---------- waitlist ---------- */
const waitlist = await import("../app/api/waitlist/route");
const joinQueue = (payload: object) => waitlist.POST(new Request("http://x/api/waitlist", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
})).then(body);
const askQueue = (id: number, fromDate: string, toDate: string, email: string) =>
  ({ serviceId: id, name: "Waitlist Test", email, fromDate, toDate });

test("waitlist validates a service and date range, deduplicates concurrent requests and protects customer details", async () => {
  const [date, time] = await far();
  const data = askQueue(PAID, date, date, "Queue+Dedupe@Example.com");
  assert.equal((await joinQueue({ ...data, serviceId: -17 })).code, 400);
  assert.equal((await joinQueue({ ...data, toDate: core.addDays(date, -1) })).code, 400);
  const requests = await Promise.all([joinQueue(data), joinQueue({ ...data, email: data.email.toLowerCase() })]);
  assert.deepEqual(requests.map((result) => result.code), [200, 200]);
  assert.equal((await crm({}, "GET", "waitlist")).code, 401);
  const staff = (await appCall("", "POST", "login", { email: "two@example.com", password: "stylist-test-password" })).token;
  assert.ok(staff);
  assert.equal((await appCall(staff, "GET", "waitlist")).code, 403);
  const entries = (await appCall(phone, "GET", "waitlist")).entries;
  assert.equal(entries.filter((entry) => entry.email === data.email.toLowerCase()).length, 1);
  const entry = entries.find((entry) => entry.email === data.email.toLowerCase());
  assert.equal((await appCall(staff, "POST", `waitlist/${entry.id}/offer`, { date, time })).code, 403);
  assert.equal((await appCall(phone, "POST", `waitlist/${entry.id}/offer`, { date: core.addDays(date, 1), time })).code, 400);
});

test("a cancellation emails the oldest matching request, keeps booking security, and never reserves the slot", async () => {
  const appointment = await paidBooking("release@example.com");
  const booked = await row(appointment.ref);
  const { date, time } = booked;
  for (let other = 0; (await slots(PAID))[date]?.includes(time); other++) {
    assert.ok(other < 5, "test diary unexpectedly has more than five eligible stylists");
    const fill = await book(PAID, date, time, `queue-filler-${other}@example.com`);
    assert.equal(fill.code, 200, fill.message);
  }
  const inRange = "queue-slot@example.com";
  const later = "queue-later@example.com";
  assert.equal((await joinQueue(askQueue(PAID, date, date, inRange))).code, 200);
  assert.equal((await joinQueue(askQueue(PAID, date, date, later))).code, 200);
  const entries = (await appCall(phone, "GET", "waitlist")).entries;
  const entry = entries.find((person) => person.email === inRange);
  assert.equal((await appCall(phone, "POST", `waitlist/${entry.id}/offer`, { date, time })).code, 409);
  assert.equal((await view(appointment, "", "incorrect")).code, 404);
  assert.equal((await view(appointment)).booking.serviceId, PAID);

  const original = globalThis.fetch;
  const deliveries: { to: string; subject: string; text: string; key: string | null }[] = [];
  process.env.RESEND_API_KEY = "test-only";
  globalThis.fetch = async (url, request) => {
    if (String(url) !== "https://api.resend.com/emails") return original(url, request);
    deliveries.push({ ...JSON.parse(String(request?.body)), key: new Headers(request?.headers).get("Idempotency-Key") });
    return Response.json({ id: "test-email" });
  };
  try {
    assert.equal((await act(appointment, { action: "cancel", expectAmount: 30 })).code, 200);
    const sentOffers = deliveries.filter((entry) => entry.subject.startsWith("A Yuwa appointment"));
    assert.equal(sentOffers.length, 1);
    assert.equal(sentOffers[0].to, inRange);
    assert.match(sentOffers[0].text, new RegExp(`/book\\?service=${PAID}`));
    assert.ok(sentOffers[0].key);
    assert.equal((await appCall(phone, "POST", `waitlist/${entry.id}/offer`, { date, time })).code, 200);
    assert.equal(deliveries.filter((entry) => entry.subject.startsWith("A Yuwa appointment")).length, 1);
    assert.ok((await slots(PAID))[date]?.includes(time));
  } finally {
    delete process.env.RESEND_API_KEY;
    globalThis.fetch = original;
  }
});

test("an offer can be retried after an email failure without changing the appointment", async () => {
  const [date, time] = await far(FREE);
  const email = "queue-retry@example.com";
  assert.equal((await joinQueue(askQueue(FREE, date, date, email))).code, 200);
  const entry = (await appCall(phone, "GET", "waitlist")).entries.find((entry) => entry.email === email);
  const path = `waitlist/${entry.id}/offer`;
  const data = { date, time };
  assert.equal((await appCall(phone, "POST", path, data)).code, 502);
  assert.ok((await slots(FREE))[date]?.includes(time));
  const original = globalThis.fetch;
  process.env.RESEND_API_KEY = "test-only";
  globalThis.fetch = (url, request) => String(url) === "https://api.resend.com/emails"
    ? Promise.resolve(Response.json({ id: "test-email" })) : original(url, request);
  try {
    assert.equal((await appCall(phone, "POST", path, data)).code, 200);
    const saved = (await appCall(phone, "GET", "waitlist")).entries.find((record) => record.id === entry.id);
    assert.equal(saved.offeredTime, time);
    assert.ok(saved.offeredAt);
  } finally {
    delete process.env.RESEND_API_KEY;
    globalThis.fetch = original;
  }
});
