import { joinWaitlist, WaitlistError } from "@/lib/waitlist";

const attempts = new Map<string, { count: number; until: number }>();

export async function POST(req: Request) {
  const respond = (status: number, data: object) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  if (!req.headers.get("content-type")?.startsWith("application/json")) return respond(415, { message: "Send JSON." });
  const reader = req.body?.getReader();
  if (!reader) return respond(400, { message: "Missing waitlist details." });
  const decoder = new TextDecoder();
  let size = 0;
  let raw = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2048) { await reader.cancel(); return respond(413, { message: "Request is too large." }); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } catch { return respond(400, { message: "Could not read waitlist details." }); }

  let input: unknown;
  try { input = JSON.parse(raw); } catch { return respond(400, { message: "Invalid waitlist details." }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return respond(400, { message: "Invalid waitlist details." });
  const data = input as Record<string, unknown>;
  if (data.company) return respond(200, { ok: true });

  const now = Date.now();
  const ip = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim().slice(0, 80) || "local";
  if (attempts.size >= 1024) {
    for (const [key, item] of attempts) if (item.until <= now) attempts.delete(key);
    if (attempts.size >= 1024 && !attempts.has(ip)) return respond(429, { message: "Please try again later." });
  }
  const previous = attempts.get(ip);
  const counter = previous && previous.until > now ? previous : { count: 0, until: now + 600_000 };
  if (++counter.count > 10) return respond(429, { message: "Please try again later." });
  attempts.set(ip, counter);
  try {
    await joinWaitlist(data);
    return respond(200, { ok: true });
  } catch (error) {
    if (error instanceof WaitlistError) return respond(error.status, { message: error.message });
    console.error("Could not save waitlist request", error);
    return respond(500, { message: "Could not save your waitlist request. Please try again." });
  }
}
