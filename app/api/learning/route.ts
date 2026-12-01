import { env } from "cloudflare:workers";
import { z } from "zod";
import { verifiedOwner } from "../../../lib/identity";
import material from "../../../lib/deep-material.json";
export const dynamic = "force-dynamic";
const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const valid = (id: string) => Object.hasOwn(material, id);
const schema = z.discriminatedUnion("field", [
  z.object({
    id: z.string(),
    field: z.literal("pick"),
    value: z.number().int().min(0).max(2),
  }),
  z.object({
    id: z.string(),
    field: z.literal("note"),
    value: z.string().max(1200),
  }),
]);
export async function GET(req: Request) {
  const owner = await verifiedOwner(req);
  if (!owner)
    return reply({ error: "Sign in to sync your learning journal." }, 401);
  const id = new URL(req.url).searchParams.get("lesson") ?? "";
  if (!valid(id)) return reply({ error: "Unknown lesson." }, 400);
  const record = await env
    .DB!.prepare(
      "SELECT pick,note FROM lesson_journal WHERE owner=? AND lesson=?",
    )
    .bind(owner, id)
    .first();
  return reply(record ?? { pick: null, note: "" });
}
export async function POST(req: Request) {
  const owner = await verifiedOwner(req);
  if (!owner)
    return reply({ error: "Sign in to sync your learning journal." }, 401);
  if (!req.headers.get("content-type")?.includes("application/json"))
    return reply({ error: "Expected JSON." }, 415);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !valid(parsed.data.id))
    return reply({ error: "Invalid exercise." }, 400);
  const { field, id, value } = parsed.data;
  await env
    .DB!.prepare(
      "INSERT INTO lesson_journal(owner,lesson," +
        field +
        ") VALUES(?,?,?) ON CONFLICT(owner,lesson) DO UPDATE SET " +
        field +
        "=excluded." +
        field,
    )
    .bind(owner, id, value)
    .run();
  return reply({ saved: true });
}
