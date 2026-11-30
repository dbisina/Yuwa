// Photos uploaded in the CRM. Names are random and never reused, so they can be cached for good.
import { readMedia } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const data = await readMedia((await params).file);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
