import { env } from "cloudflare:workers";
import { listFamilies } from "../../../lib/family-service";
import { listRaces } from "../../../lib/arena-races";
import { verifiedOwner } from "../../../lib/identity";
import { getSessions, saveSession, validSession } from "../../../lib/records";
export const dynamic = "force-dynamic";

const response = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req: Request) {
  const id = await verifiedOwner(req);
  if (!id) return response({ error: "Sign in to sync practice." }, 401);
  const offset = Number(new URL(req.url).searchParams.get("offset") || 0);
  if (!Number.isSafeInteger(offset) || offset < 0)
    return response({ error: "Invalid page" }, 400);
  if (offset === 0)
    await Promise.all([
      listRaces(env.DB!, id, true),
      listFamilies(env.DB!, id),
    ]);
  const records = await getSessions(id, 100, offset);
  return response({
    sessions: records,
    next: records.length === 100 ? offset + 100 : null,
  });
}
export async function POST(req: Request) {
  const id = await verifiedOwner(req);
  if (!id) return response({ error: "Sign in to sync practice." }, 401);
  if (!req.headers.get("content-type")?.includes("application/json"))
    return response({ error: "Expected JSON" }, 415);
  const parsed = validSession.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return response({ error: "Invalid session" }, 400);
  await saveSession(id, parsed.data);
  return response({ saved: true });
}
