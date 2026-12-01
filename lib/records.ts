import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import { sessions } from "../db/schema";
import type { Session } from "./maths";
export { entry, validSession } from "./validate-session";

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
