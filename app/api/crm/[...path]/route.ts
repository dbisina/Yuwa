// Every CRM request goes through one table of routes in lib/crm.ts.
import { handle } from "@/lib/crm";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ path: string[] }> };
const run = async (req: Request, ctx: Ctx) => handle(req, (await ctx.params).path);

export { run as DELETE, run as GET, run as PATCH, run as POST, run as PUT };
