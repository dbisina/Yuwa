// Staff sign-in: a random session key in an http-only cookie; only its hash is stored.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataDir, db } from "./db";
import { checkPassword, getStaff, hashPassword, type Staff } from "./staff";

export const COOKIE = "yuwa_crm";
const DAYS = 14;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export const cookieValue = (req: Request, name: string) =>
  req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

const secure = (req: Request) => (process.env.SITE_URL ?? req.url).startsWith("https:") || req.headers.get("x-forwarded-proto") === "https";

export function sessionCookie(req: Request, token: string, maxAge = DAYS * 86400) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(req) ? "; Secure" : ""}`;
}

export function startSession(staffId: string, days = DAYS) {
  const token = randomBytes(32).toString("base64url");
  db().prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
  db().prepare("INSERT INTO sessions (token, staff_id, expires) VALUES (?, ?, ?)").run(sha(token), staffId, Date.now() + days * 86400_000);
  return token;
}
/**
 * The studio app sends its key in a header instead of a cookie. Another website cannot add these headers to a
 * visitor's request, so app requests need no origin check; cookies are ignored for them.
 */
export const isApp = (req: Request) => req.headers.get("x-yuwa-app") === "studio";
const sessionKey = (req: Request) => (isApp(req) ? req.headers.get("authorization")?.match(/^Bearer ([\w-]+)$/)?.[1] : cookieValue(req, COOKIE));

export const endSession = (req: Request) => {
  const t = sessionKey(req);
  if (t) db().prepare("DELETE FROM sessions WHERE token = ?").run(sha(t));
};

export function currentStaff(req: Request): Staff | null {
  const t = sessionKey(req);
  if (!t) return null;
  const row = db().prepare("SELECT staff_id AS id FROM sessions WHERE token = ? AND expires > ?").get(sha(t), Date.now()) as { id: string } | undefined;
  const s = row && getStaff(row.id);
  return s?.active ? s : null;
}

/** Changes must come from our own pages, not from another website using the visitor's cookie. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const allowed = [req.headers.get("x-forwarded-host") ?? req.headers.get("host")];
  if (process.env.SITE_URL) allowed.push(new URL(process.env.SITE_URL).host);
  try { return allowed.includes(new URL(origin).host); } catch { return false; }
}

/* Slow down password guessing. Memory is enough for a single server. */
const fails = new Map<string, number[]>();
const WINDOW = 15 * 60_000;
export const locked = (key: string, limit = 8) => (fails.get(key) ?? []).filter((t) => t > Date.now() - WINDOW).length >= limit;
export const failed = (key: string) => { fails.set(key, [...(fails.get(key) ?? []).filter((t) => t > Date.now() - WINDOW), Date.now()]); };
export const clearFails = (key: string) => { fails.delete(key); };

const dummy = hashPassword(randomBytes(12).toString("hex"));
/** Returns the person if the email and password match. Takes the same time either way. */
export function signIn(email: string, password: string) {
  const row = db().prepare("SELECT id, password FROM staff WHERE email = ?").get(email.toLowerCase()) as { id: string; password: string } | undefined;
  const ok = checkPassword(password, row?.password ?? dummy);
  const s = row && ok ? getStaff(row.id) : undefined;
  return s?.active ? s : null;
}

/* ---------- first owner account ---------- */
// Creating the first account needs a key only someone with access to the server can read.
const keyFile = () => path.join(dataDir(), "setup-key.txt");
export const needsSetup = () => !db().prepare("SELECT 1 FROM staff LIMIT 1").get();
export function setupKey() {
  if (process.env.ADMIN_TOKEN) return process.env.ADMIN_TOKEN;
  db(); // makes sure the folder exists
  if (!existsSync(keyFile())) writeFileSync(keyFile(), randomBytes(18).toString("base64url"), { mode: 0o600 });
  return readFileSync(keyFile(), "utf8").trim();
}
export function checkSetupKey(given: string) {
  const a = Buffer.from(sha(given)), b = Buffer.from(sha(setupKey()));
  return timingSafeEqual(a, b);
}
export const clearSetupKey = () => rmSync(keyFile(), { force: true });
