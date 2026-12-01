import { verifiedOwner } from "../../../lib/identity";
import { z } from "zod";
import { getStageChanges, saveStageChange } from "../../../lib/records";
export const dynamic = "force-dynamic";
const output = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const change = z.object({
  id: z.string().uuid(),
  level: z.number().int().min(1).max(6),
  at: z.number().int().positive().max(4102444800000),
  reason: z.enum(["selected", "promoted"]),
});
export async function GET(req: Request) {
  const owner = await verifiedOwner(req);
  return owner
    ? output(await getStageChanges(owner))
    : output({ error: "Sign in to sync levels." }, 401);
}
export async function POST(req: Request) {
  const owner = await verifiedOwner(req);
  if (!owner) return output({ error: "Sign in to sync levels." }, 401);
  if (!req.headers.get("content-type")?.includes("application/json"))
    return output({ error: "Expected JSON" }, 415);
  const parsed = change.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return output({ error: "Invalid level selection." }, 400);
  await saveStageChange(owner, parsed.data);
  return output({ saved: true });
}
