import { z } from "zod";
import { matchDeck, type RaceMark } from "./arena-model";
import {
  capacity,
  defaultTeams,
  teamsFilled,
  validTeams,
  type Side,
  cleanNickname,
  validNickname,
  type Access,
  quarter,
  day,
  littleDeck,
  type Settings,
  type FamilyView,
  type Card,
  type Seat,
} from "./family";
import { allowed, right, utcDay, type Entry, type Session } from "./maths";
type DB = Pick<D1Database, "prepare" | "batch">;
type Player = {
  side?: Side;
  captain?: boolean;
  id: string;
  owner: string | null;
  guest: string | null;
  name: string;
  nickname?: string;
  animal: number;
  level: number;
  ready: boolean;
  pending: boolean;
  start: number;
  entries: Entry[];
  saved: boolean;
};
type Room = Settings & {
  id: string;
  created: number;
  deadline: number;
  opened: number;
  seed: string;
  players: Player[];
  access?: Access;
  removed?: string[];
};
type Row = { id: string; revision: number; data: string };
const uuid = z.string().uuid(),
  level = z.number().int().min(-1).max(6);
const access = z.enum(["instant", "approval", "closed"]);
const nickname = z
  .string()
  .max(60)
  .transform(cleanNickname)
  .refine(validNickname);
const side = z.union([z.literal(0), z.literal(1)]);
const teams = z.tuple([nickname, nickname]).refine(validTeams);
const create = z.object({
  teams: teams.optional(),
  access: access.default("approval"),
  action: z.literal("familyCreate"),
  mode: z.enum(["live", "timed", "classic"]),
  team: z.boolean(),
  level,
  seconds: z.union([
    z.literal(30),
    z.literal(60),
    z.literal(120),
    z.literal(180),
  ]),
  codes: z.array(z.string().regex(/^[A-F0-9]{12}$/)).max(capacity - 1),
});
const command = z.discriminatedUnion("action", [
  z.object({
    action: z.enum([
      "familyView",

      "familyExtend",
      "familyCancel",
      "familyStart",
      "familyTurn",
      "familyLeave",
    ]),
    id: uuid,
  }),
  z.object({
    action: z.literal("familyJoin"),
    id: uuid,
    nickname: nickname.default(""),
  }),
  z.object({
    action: z.literal("familySide"),
    id: uuid,
    side,
    seat: uuid.optional(),
  }),
  z.object({
    action: z.literal("familyCaptain"),
    id: uuid,
    side,
    seat: uuid.nullable(),
  }),
  z.object({ action: z.literal("familyTeamNames"), id: uuid, teams }),
  z.object({ action: z.literal("familyNickname"), id: uuid, nickname }),
  z.object({ action: z.literal("familyAccess"), id: uuid, access }),
  z.object({
    action: z.literal("familyReady"),
    id: uuid,
    ready: z.boolean(),
    side: side.nullish(),
    level,
    animal: z
      .number()
      .int()
      .min(0)
      .max(capacity - 1),
  }),
  z.object({
    action: z.enum(["familyAllow", "familyRemove"]),
    id: uuid,
    seat: uuid,
  }),
  z.object({
    action: z.literal("familyAnswer"),
    id: uuid,
    index: z.number().int().min(0).max(7),
    given: z.number().finite().min(-1e9).max(1e9).nullable(),
  }),
]);
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 409) => reply({ error }, status);
const gone = () =>
  fail(
    "This room has closed or your place is no longer available. Ask the host for a new invitation.",
    404,
  );
function player(
  owner: string | null,
  guest: string | null,
  name: string,
  animal: number,
  level: number,
): Player {
  return {
    id: crypto.randomUUID(),
    owner,
    guest,
    name,
    animal,
    level,
    ready: false,
    pending: !!guest,
    start: 0,
    entries: [],
    saved: false,
  };
}
function deck(r: Room, p: Player) {
  return p.level < 1 ? littleDeck(p.level, r.seed) : matchDeck(p.level, r.seed);
}
const elapsed = (p: Player) => p.entries.reduce((a, e) => a + e.ms, 0);
function end(r: Room, p: Player) {
  if (!r.opened) return r.deadline;
  if (!p.start || r.mode === "classic") return r.opened + 7 * day;
  return p.start + r.seconds * 1000;
}
const done = (r: Room, p: Player, now: number) =>
  !!r.opened && (p.entries.length === 8 || now >= end(r, p));
const current = (r: Room, p: Player, now: number) =>
  p.start && p.start <= now && !done(r, p, now)
    ? deck(r, p)[p.entries.length]
    : null;
function score(p: Player) {
  let points = 0,
    time = 0,
    at = 0;
  const marks: RaceMark[] = p.entries.map((e) => {
    time += e.ms;
    if (right(e)) {
      points++;
      at = time;
      return "correct";
    }
    return e.given === null ? "skip" : "miss";
  });
  return { points, at, marks };
}
function card(r: Room, p: Player, now: number): Card {
  return {
    id: r.id,
    created: r.created,
    now,
    deadline: r.deadline,
    mode: r.mode,
    team: r.team,
    teams: r.teams,
    seconds: r.seconds,
    level: r.level,
    host: r.players[0] === p,
    access: r.access ?? "approval",
    count: r.players.filter((x) => !x.pending).length,
    mineDone: done(r, p, now),
    phase: !r.opened
      ? "lobby"
      : r.players.every((x) => done(r, x, now))
        ? "finished"
        : "playing",
  };
}
// Compare exact averages. Rounding is for display only, including in close finishes.
function standings(r: Room): FamilyView["standings"] {
  const totals: [number, number] = [0, 0],
    sizes = [0, 0];
  for (const p of r.players) {
    if (p.side == null) return null;
    totals[p.side] += score(p).points;
    sizes[p.side]++;
  }
  const diff = totals[0] * sizes[1] - totals[1] * sizes[0];
  return { totals, leader: diff === 0 ? null : diff > 0 ? 0 : 1 };
}
function view(
  r: Room,
  p: Player | undefined,
  now: number,
  revision: number,
): FamilyView {
  const base = card(r, p ?? r.players[0], now),
    host = !!p && base.host,
    finished = base.phase === "finished",
    limited = !p || p.pending;
  const ranks = r.players.map(score);
  const players: Seat[] = r.players
    .filter((x) => (limited ? x === p : host || !x.pending))
    .map((x) => {
      const mine = x === p,
        visible = mine || finished || r.mode === "live",
        s = score(x);
      const better = ranks.filter(
        (y) =>
          y.points > s.points ||
          (r.mode !== "classic" && y.points === s.points && y.at < s.at),
      ).length;
      return {
        id: x.id,
        side: x.side ?? null,
        captain: !!x.captain,
        animal: x.animal,
        name: host || mine ? x.name : "",
        nickname: x.nickname ?? "",
        guest: !!x.guest,
        level: x.level,
        pending: x.pending,
        ready: x.ready,
        done: done(r, x, now),
        count: x.entries.length,
        score: visible ? s.points : null,
        marks: visible ? s.marks : [],
        rank: finished && !r.team ? better + 1 : null,
        question: r.mode === "live" ? current(r, x, now) : null,
      };
    });
  return {
    ...base,
    // The invitation page can advertise team play without revealing custom names.
    teams: limited && r.teams ? defaultTeams : r.teams,
    waitingApproval: !limited && r.players.some((x) => x.pending),
    standings:
      !limited && r.teams && r.opened && (finished || r.mode === "live")
        ? standings(r)
        : null,
    host,
    mineDone: !!p && base.mineDone,
    players,
    revision,
    me: p?.id ?? "",
    pending: !!p?.pending,
    canJoin:
      !p && !r.opened && r.access !== "closed" && r.players.length < capacity,
    start: p?.start ?? 0,
    end: p ? end(r, p) : r.deadline,
    current: p ? current(r, p, now) : null,
    review: finished && p ? p.entries : null,
    questionList: finished && p ? deck(r, p) : null,
    last: p?.entries.at(-1) ?? null,
  };
}
// Store signed-in free-response rounds once. Picture choices stay in family
// results so they do not distort independent recall. Guests have no account
// history. The revision guard also protects timeout reads racing an answer.
async function saveScores(db: DB, row: Row, r: Room, now: number) {
  const jobs = [];
  for (const p of r.players) {
    if (
      !p.owner ||
      p.level < 1 ||
      p.saved ||
      !p.entries.length ||
      !done(r, p, now)
    )
      continue;
    const finished = p.entries.length === 8 ? p.start + elapsed(p) : end(r, p),
      level = Math.max(1, p.level);
    const session: Session = {
      id: r.id,
      mode: "duel",
      day: utcDay(finished),
      finished,
      complete: true,
      elapsed: elapsed(p),
      entries: p.entries,
      cfg: {
        level,
        ops: allowed(level),
        count: 8,
        duration: r.mode === "classic" ? 0 : r.seconds,
        scale: 2,
      },
    };
    jobs.push(
      db
        .prepare(
          "INSERT INTO practice_sessions(owner,id,finished,data) SELECT ?,?,?,? FROM family_rooms WHERE id=? AND revision=? ON CONFLICT DO NOTHING",
        )
        .bind(
          p.owner,
          r.id,
          finished,
          JSON.stringify(session),
          r.id,
          row.revision,
        ),
    );
    p.saved = true;
  }
  if (jobs.length) {
    jobs.push(
      db
        .prepare(
          "UPDATE family_rooms SET data=?,revision=revision+1 WHERE id=? AND revision=?",
        )
        .bind(JSON.stringify(r), r.id, row.revision),
    );
    await db.batch(jobs);
  }
}
export async function listFamilies(db: DB, owner: string) {
  const now = Date.now(),
    cards: Card[] = [];
  const rows = await db
    .prepare(
      "SELECT r.id,r.revision,r.data FROM family_rooms r JOIN family_members m ON r.id=m.room WHERE m.owner=? AND r.purge_at>?",
    )
    .bind(owner, now)
    .all<Row>();
  for (const row of rows.results) {
    const r: Room = JSON.parse(row.data),
      p = r.players.find((x) => x.owner === owner);
    if (!p || (!r.opened && now >= r.deadline)) continue;
    await saveScores(db, row, r, now);
    cards.push(card(r, p, now));
  }
  return cards.sort((a, b) => b.created - a.created);
}
async function make(db: DB, owner: string, input: unknown) {
  const parsed = create.safeParse(input);
  if (!parsed.success)
    return fail("Check the room settings and invite up to ten friends.", 400);
  const { level, mode, seconds, team, codes } = parsed.data;
  if (new Set(codes).size !== codes.length)
    return fail("Choose each friend once.");
  const host = await db
    .prepare("SELECT name FROM arena_players WHERE owner=?")
    .bind(owner)
    .first<{ name: string }>();
  if (!host) return fail("Choose a player name first.", 403);
  const friends = await db
    .prepare(
      "SELECT p.owner,p.code,p.name FROM arena_friends f JOIN arena_players p ON p.owner=CASE WHEN f.low=? THEN f.high ELSE f.low END WHERE (f.low=? OR f.high=?) AND f.status='accepted'",
    )
    .bind(owner, owner, owner)
    .all<{ owner: string; code: string; name: string }>();
  const players = [player(owner, null, host.name, 0, level)];
  for (const code of codes) {
    const f = friends.results.find((x) => x.code === code);
    if (!f) return fail("Choose accepted friends or share a guest link.");
    players.push(player(f.owner, null, f.name, players.length, level));
  }
  const now = Date.now(),
    deadline = now + (mode === "live" ? quarter : 7 * day);
  const r: Room = {
    id: crypto.randomUUID(),
    access: parsed.data.access,
    created: now,
    deadline,
    opened: 0,
    seed: crypto.randomUUID(),
    players,
    teams: parsed.data.teams,
    team: parsed.data.teams ? true : team,
    level,
    mode,
    seconds,
  };
  await db.batch([
    db.prepare("DELETE FROM family_rooms WHERE purge_at<=?").bind(now),
    db
      .prepare("INSERT INTO family_rooms(id,purge_at,data) VALUES(?,?,?)")
      .bind(r.id, deadline, JSON.stringify(r)),
    ...players.map((p) =>
      db
        .prepare("INSERT INTO family_members(owner,room) VALUES(?,?)")
        .bind(p.owner, r.id),
    ),
  ]);
  return reply({ id: r.id });
}
type Actor =
  { owner: string; guest?: never } | { guest: string; owner?: never };
export async function familyGuest(db: DB, req: Request) {
  const key = req.headers.get("x-family-seat");
  if (
    req.method !== "POST" ||
    !key ||
    !uuid.safeParse(key).success ||
    !req.headers.get("content-type")?.includes("application/json")
  )
    return fail("Open the private guest link.", 403);
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  const guest = Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  return familyAction(db, { guest }, await req.json().catch(() => null));
}
export async function familyAction(db: DB, actor: Actor, input: unknown) {
  if (
    actor.owner &&
    (input as { action?: string } | null)?.action === "familyCreate"
  )
    return make(db, actor.owner, input);
  const parsed = command.safeParse(input);
  if (!parsed.success) return fail("Check your room and try again.", 400);
  const a = parsed.data;
  // A single revision covers all seats. Retry simultaneous submissions against
  // the newest roster so two players can score in the same millisecond.
  for (let retry = 0; retry < 28; retry++) {
    const row = await db
      .prepare(
        "SELECT id,revision,data FROM family_rooms WHERE id=? AND purge_at>?",
      )
      .bind(a.id, Date.now())
      .first<Row>();
    if (!row) return gone();
    const r: Room = JSON.parse(row.data),
      now = Date.now(),
      lobby = !r.opened;
    if (lobby && now >= r.deadline) return gone();
    let p = r.players.find((x) =>
      actor.owner ? x.owner === actor.owner : x.guest === actor.guest,
    );
    const host = !!p && p === r.players[0];
    if (!p && (!actor.guest || !lobby)) return gone();
    if (actor.guest && r.removed?.includes(actor.guest))
      return fail("The host removed this place. Ask them for a new game.", 403);
    if (a.action === "familyView" || (a.action === "familyJoin" && p)) {
      if (p) await saveScores(db, row, r, now);
      return reply(view(r, p, now, row.revision));
    }
    if (
      (a.action === "familyJoin" || a.action === "familyNickname") &&
      a.nickname &&
      r.players.some(
        (x) =>
          x !== p && x.nickname?.toLowerCase() === a.nickname.toLowerCase(),
      )
    )
      return fail("That nickname is taken. Try another or use your animal.");
    if (a.action === "familyJoin" && actor.guest && lobby) {
      if (r.access === "closed")
        return fail("The host has closed guest entry.");
      if (r.players.length >= capacity)
        return fail("This room is full. Ask the host to free a place.");
      let animal = 0;
      while (r.players.some((x) => x.animal === animal)) animal++;
      p = player(null, actor.guest, "", animal, r.level);
      p.nickname = a.nickname;
      p.pending = r.access !== "instant";
      r.players.push(p);
    } else if (!p) return gone();
    else if (a.action === "familyLeave" && !host && lobby)
      r.players = r.players.filter((x) => x !== p);
    else if (a.action === "familyNickname" && lobby) {
      p.nickname = a.nickname;
    } else if (a.action === "familyAccess" && host && lobby) {
      r.access = a.access;
    } else if (p.pending) return fail("Wait for the host to let you in.", 403);
    else if (a.action === "familyCancel" && host && lobby) {
      const res = await db
        .prepare("DELETE FROM family_rooms WHERE id=? AND revision=?")
        .bind(r.id, row.revision)
        .run();
      if (!res.meta.changes) continue;
      return reply({ ok: true });
    } else if (a.action === "familyExtend" && host && lobby)
      r.deadline += r.mode === "live" ? quarter : day;
    else if (
      (a.action === "familyAllow" || a.action === "familyRemove") &&
      host &&
      lobby
    ) {
      const target = r.players.find((x) => x.id === a.seat);
      if (!target || target === p) return fail("That place has changed.");
      if (a.action === "familyAllow") target.pending = false;
      else {
        if (target.guest) (r.removed ??= []).push(target.guest);
        r.players = r.players.filter((x) => x !== target);
      }
    } else if (r.teams && lobby && host && a.action === "familyTeamNames") {
      r.teams = a.teams;
    } else if (r.teams && lobby && a.action === "familySide") {
      if (!host && a.seat && a.seat !== p.id)
        return fail("Only the host can help another player choose.", 403);
      const target = a.seat ? r.players.find((x) => x.id === a.seat) : p;
      if (!target || target.pending)
        return fail("Choose a player in the lobby.");
      if (target.side !== a.side) {
        target.side = a.side;
        target.ready = false;
        // Never grant start rights to a guest just because they joined first.
        target.captain =
          target === r.players[0] &&
          !r.players.some(
            (x) => x !== target && x.side === a.side && x.captain,
          );
      }
    } else if (r.teams && lobby && host && a.action === "familyCaptain") {
      if (
        a.seat &&
        !r.players.some(
          (x) => x.id === a.seat && !x.pending && x.side === a.side,
        )
      )
        return fail("Choose someone already on this team.");
      for (const x of r.players)
        if (x.side === a.side) x.captain = x.id === a.seat;
    } else if (
      a.action === "familyReady" &&
      (lobby || (r.team && !p.start && r.mode !== "live" && !done(r, p, now)))
    ) {
      if (r.players.some((x) => x !== p && x.animal === a.animal))
        return fail("Someone has that animal. Pick another.");
      if (r.teams && a.ready && p.side == null)
        return fail("Choose your team first.");
      if (r.teams && a.ready && a.side !== p.side)
        return fail("Your team changed. Check your side and tap ready again.");
      p.animal = a.animal;
      p.level = r.team ? a.level : r.level;
      p.ready = a.ready;
    } else if (
      a.action === "familyStart" &&
      (host || (r.teams && p.captain)) &&
      lobby
    ) {
      if (r.players.some((x) => x.pending))
        return fail("Accept or remove the waiting guests first.");
      if (r.players.length < 2)
        return fail("Invite at least one other player.");
      if (r.teams && !teamsFilled(r.players))
        return fail(
          "Everyone needs a team, with at least one player on each side.",
        );
      if (r.mode === "live" && r.players.some((x) => !x.ready))
        return fail("Wait for everyone to be ready or remove absent players.");
      r.opened = now;
      if (r.mode === "live") for (const x of r.players) x.start = now + 5000;
    } else if (
      a.action === "familyTurn" &&
      !lobby &&
      r.mode !== "live" &&
      !done(r, p, now)
    ) {
      if (!p.start) p.start = now + (r.mode === "classic" ? 0 : 3000);
    } else if (a.action === "familyAnswer" && !lobby) {
      if (a.index < p.entries.length && p.entries[a.index].given === a.given)
        return reply(view(r, p, now, row.revision));
      if (done(r, p, now)) {
        await saveScores(db, row, r, now);
        return reply(view(r, p, now, row.revision));
      }
      const q = current(r, p, now);
      if (!q || a.index !== p.entries.length)
        return fail("Wait for the next question.");
      p.entries.push({
        q,
        level: Math.max(1, p.level),
        given: a.given,
        hinted: p.level <= 0,
        ms: Math.max(0, now - p.start - elapsed(p)),
      });
    } else
      return fail(
        "That action is unavailable. Check the room and your place.",
        403,
      );
    const data = JSON.stringify(r);
    const changed = await db
      .prepare(
        "UPDATE family_rooms SET data=?,revision=revision+1,purge_at=? WHERE id=? AND revision=?",
      )
      .bind(
        data,
        r.opened ? r.opened + 30 * day : r.deadline,
        r.id,
        row.revision,
      )
      .run();
    if (!changed.meta.changes) continue;
    if (a.action === "familyLeave") return reply({ ok: true });
    await saveScores(db, { ...row, revision: row.revision + 1, data }, r, now);
    return reply(view(r, p, now, row.revision + 1));
  }
  return fail("Several players moved together. Please try again.");
}
