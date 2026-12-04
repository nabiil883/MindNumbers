import { z } from "zod";
import { familyGuest, listFamilies } from "../lib/family-service.ts";
import { listRaces } from "../lib/arena-races.ts";
import { arenaRoutes } from "../lib/arena-service.ts";
import { validSession } from "../lib/validate-session.ts";
import materials from "../lib/deep-material.json" with { type: "json" };

const levelChange = z.object({
  id: z.string().uuid(), level: z.number().int().min(1).max(6),
  at: z.number().int().positive().max(4102444800000), reason: z.enum(["selected", "promoted"]),
});
const lesson = z.string().refine(id => Object.hasOwn(materials, id));
const journalEntry = z.discriminatedUnion("field", [
  z.object({id:lesson, field:z.literal("pick"), value:z.number().int().min(0).max(2)}),
  z.object({id:lesson, field:z.literal("note"), value:z.string().max(1200)}),
]);
export const result = (body, status = 200) => Response.json(body, {status, headers: {"Cache-Control":"private, no-store"}});
function arenaDatabase(sql) {
  return {
    prepare(template) {
      let index = 0;
      const query = template.replace(/\?/g, () => "$" + ++index);
      return { bind(...args) {
        const execute = client => client.unsafe(query, args);
        return {execute, first: async () => (await execute(sql))[0],
          all: async () => ({results:await execute(sql)}),
          run: async () => ({meta:{changes:(await execute(sql)).count}})};
      }};
    },
    batch: jobs => sql.begin(async tx => { for (const job of jobs) await job.execute(tx); }),
  };
}
export const guestApi = (req,sql) => familyGuest(arenaDatabase(sql),req);
export async function accountApi(req, sql, owner) {
  const url = new URL(req.url);
  if (url.pathname === "/api/arena") {
    const routes = arenaRoutes(() => arenaDatabase(sql), async () => owner,
      "jsonb_array_length(first::jsonb) < 8 OR jsonb_array_length(second::jsonb) < 8");
    return routes[req.method](req);
  }
  const read = req.method === "GET";
  if (!read && !req.headers.get("content-type")?.includes("application/json")) return result({error:"Expected JSON."},415);
  const input = read ? null : await req.json().catch(() => null);
  if (url.pathname === "/api/practice") {
    if (read) {
      const offset = Number(url.searchParams.get("offset") || 0);
      if (!Number.isSafeInteger(offset) || offset < 0) return result({error:"Invalid page."},400);
      if (offset === 0) await Promise.all([listRaces(arenaDatabase(sql), owner, true),listFamilies(arenaDatabase(sql),owner)]);
      const rows = await sql.unsafe("SELECT data FROM practice_sessions WHERE owner=$1 ORDER BY finished DESC,id DESC LIMIT 100 OFFSET $2",[owner,offset]);
      return result({sessions:rows.map(r=>JSON.parse(r.data)),next:rows.length===100?offset+100:null});
    }
    const parsed = validSession.safeParse(input);
    if (!parsed.success) return result({error:"Invalid session."},400);
    const s = parsed.data;
    await sql.unsafe("INSERT INTO practice_sessions(owner,id,finished,data) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[owner,s.id,s.finished,JSON.stringify(s)]);
  } else if (url.pathname === "/api/stages") {
    if (read) {
      const rows=await sql.unsafe("SELECT id,level,at,reason FROM stage_changes WHERE owner=$1 ORDER BY at DESC,id DESC",[owner]);
      return result(rows.map(r=>({...r,at:Number(r.at)})));
    }
    const parsed = levelChange.safeParse(input);
    if (!parsed.success) return result({error:"Invalid level."},400);
    const c=parsed.data;
    await sql.unsafe("INSERT INTO stage_changes(owner,id,at,level,reason) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",[owner,c.id,c.at,c.level,c.reason]);
  } else if (url.pathname === "/api/learning") {
    if (read) {
      const id=url.searchParams.get("lesson");
      if (!lesson.safeParse(id).success) return result({error:"Unknown lesson."},400);
      const rows=await sql.unsafe("SELECT pick,note FROM lesson_journal WHERE owner=$1 AND lesson=$2",[owner,id]);
      return result(rows[0] ?? {pick:null,note:""});
    }
    const parsed=journalEntry.safeParse(input);
    if (!parsed.success) return result({error:"Invalid exercise."},400);
    const {field,id,value}=parsed.data;
    await sql.unsafe("INSERT INTO lesson_journal(owner,lesson,"+field+") VALUES($1,$2,$3) ON CONFLICT(owner,lesson) DO UPDATE SET "+field+"=excluded."+field,[owner,id,value]);
  } else return result({error:"Unknown route."},404);
  return result({saved:true});
}
