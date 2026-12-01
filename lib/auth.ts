// Staff sign-in: a random session key in an http-only cookie; only its hash is stored.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataDir, db, tx } from "./db";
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

export async function startSession(staffId: string, days = DAYS) {
  const token = randomBytes(32).toString("base64url");
  await db().prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
  await db().prepare("INSERT INTO sessions (token, staff_id, expires) VALUES (?, ?, ?)").run(sha(token), staffId, Date.now() + days * 86400_000);
  return token;
}
/**
 * The studio app sends its key in a header instead of a cookie. Another website cannot add these headers to a
 * visitor's request, so app requests need no origin check; cookies are ignored for them.
 */
export const isApp = (req: Request) => req.headers.get("x-yuwa-app") === "studio";
const sessionKey = (req: Request) => (isApp(req) ? req.headers.get("authorization")?.match(/^Bearer ([\w-]+)$/)?.[1] : cookieValue(req, COOKIE));

export const endSession = async (req: Request) => {
  const t = sessionKey(req);
  if (t) await db().prepare("DELETE FROM sessions WHERE token = ?").run(sha(t));
};

export async function currentStaff(req: Request): Promise<Staff | null> {
  const t = sessionKey(req);
  if (!t) return null;
  const row = await db().prepare("SELECT staff_id AS id FROM sessions WHERE token = ? AND expires > ?").get(sha(t), Date.now()) as { id: string } | undefined;
  const s = row && await getStaff(row.id);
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
/** Keep password hashing outside the write lock and recheck before issuing a session. */
export async function signIn<T>(email: string, password: string, issue: (staff: Staff) => Promise<T>) {
  const row = await db().prepare("SELECT id, password FROM staff WHERE email = ?").get(email.toLowerCase()) as { id: string; password: string } | undefined;
  const ok = checkPassword(password, row?.password ?? dummy);
  if (!row || !ok) return null;
  return tx(async () => {
    const latest = await db().prepare("SELECT password FROM staff WHERE id = ? AND email = ?")
      .get(row.id, email.toLowerCase()) as { password: string } | undefined;
    if (latest?.password !== row.password) return null;
    const staff = await getStaff(row.id);
    return staff?.active ? issue(staff) : null;
  });
}

/* ---------- first owner account ---------- */
// Creating the first account needs a key only someone with access to the server can read.
const keyFile = () => path.join(dataDir(), "setup-key.txt");
export const needsSetup = async () => !await db().prepare("SELECT 1 FROM staff LIMIT 1").get();
export function setupKey() {
  if (process.env.ADMIN_TOKEN) return process.env.ADMIN_TOKEN;
  mkdirSync(dataDir(), { recursive: true });
  if (!existsSync(keyFile())) {
    try { writeFileSync(keyFile(), randomBytes(18).toString("base64url"), { flag: "wx", mode: 0o600 }); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  return readFileSync(keyFile(), "utf8").trim();
}
export function checkSetupKey(given: string) {
  const a = Buffer.from(sha(given)), b = Buffer.from(sha(setupKey()));
  return timingSafeEqual(a, b);
}
export const clearSetupKey = () => rmSync(keyFile(), { force: true });
