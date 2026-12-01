import { z } from "zod";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import { sessions } from "../db/schema";
import type { Session, Entry } from "./maths";
import { placementStep } from "./progression";

const operation = z.enum(["add", "sub", "mul", "div", "pct", "sq", "root"]);
const number = z.number().finite().min(0).max(1000000);
const problem = z
  .object({ op: operation, a: number, b: number })
  .refine((q) => q.op !== "div" || q.b > 0);
export const entry = z.object({
  q: problem,
  level: z.number().int().min(1).max(6).optional(),
  given: z.number().finite().min(-1e9).max(1e9).nullable(),
  ms: z.number().int().min(0).max(31_536_000_000),
  hinted: z.boolean(),
});
export const validSession = z
  .object({
    id: z.string().uuid(),
    mode: z.enum([
      "daily",
      "custom",
      "sprint",
      "review",
      "coach",
      "lesson",
      "placement",
      "example",
    ]),
    cfg: z.object({
      level: z.number().int().min(1).max(6),
      ops: z.array(operation).min(1).max(7),
      count: z.number().int().min(1).max(1500),
      scale: z.literal(2).optional(),
      lessonId: z.string().max(40).optional(),
      duration: z.number().int().min(0).max(120),
    }),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    finished: z.number().int().positive().max(4102444800000),
    elapsed: z.number().int().nonnegative().max(31_536_000_000),
    entries: z.array(entry).min(1).max(1500),
    complete: z.boolean(),
  })
  .superRefine((round, ctx) => {
    if (round.mode !== "placement") return;
    const checked: Entry[] = [];
    for (const item of round.entries) {
      const step = placementStep(checked);
      if (step.done || item.level !== step.level || item.hinted) {
        ctx.addIssue({
          code: "custom",
          message: "Unexpected placement stage.",
        });
        return;
      }
      checked.push(item);
    }
    const step = placementStep(checked);
    if (
      round.complete !== step.done ||
      (round.complete && round.cfg.level !== step.assigned)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Placement result does not match the recorded answers.",
      });
    }
  });
export async function getSessions(
  owner: string,
  limit = 100,
  offset = 0,
): Promise<Session[]> {
  const rows = await getDb()
    .select({ data: sessions.data })
    .from(sessions)
    .where(eq(sessions.owner, owner))
    .orderBy(desc(sessions.finished), desc(sessions.id))
    .limit(limit)
    .offset(offset);
  return rows.map((r) => JSON.parse(r.data));
}
export async function saveSession(owner: string, s: Session) {
  const db = getDb();
  await db
    .insert(sessions)
    .values({ owner, id: s.id, finished: s.finished, data: JSON.stringify(s) })
    .onConflictDoNothing();
  const stored = await db
    .select({ data: sessions.data })
    .from(sessions)
    .where(and(eq(sessions.owner, owner), eq(sessions.id, s.id)))
    .limit(1);
  return JSON.parse(stored[0].data) as Session;
}

import { stageChanges } from "../db/schema";
import type { StageChange } from "./progression";
export async function getStageChanges(owner: string): Promise<StageChange[]> {
  const rows = await getDb()
    .select({
      id: stageChanges.id,
      level: stageChanges.level,
      at: stageChanges.at,
      reason: stageChanges.reason,
    })
    .from(stageChanges)
    .where(eq(stageChanges.owner, owner))
    .orderBy(desc(stageChanges.at), desc(stageChanges.id));
  return rows as StageChange[];
}
export async function saveStageChange(owner: string, change: StageChange) {
  await getDb()
    .insert(stageChanges)
    .values({ owner, ...change })
    .onConflictDoNothing();
}

export async function lastPlacement(owner: string): Promise<Session[]> {
  const rows = await getDb()
    .select({ data: sessions.data })
    .from(sessions)
    .where(
      and(
        eq(sessions.owner, owner),
        sql`json_extract(${sessions.data}, '$.mode') = 'placement' and json_extract(${sessions.data}, '$.complete') = 1`,
      ),
    )
    .orderBy(desc(sessions.finished), desc(sessions.id))
    .limit(1);
  return rows.map((r) => JSON.parse(r.data));
}
