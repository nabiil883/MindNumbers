import {
  matchDeck,
  matchSize,
  type MatchSummary,
  type MatchView,
  type RaceMark,
  type RaceMode,
} from "./arena-model";
import { allowed, solo, utcDay, type Entry, type Session } from "./maths";

type Database = Pick<D1Database, "prepare" | "batch">;
type Race = {
  id: string;
  creator: string;
  opponent: string;
  mode: RaceMode;
  level: number;
  seconds: number;
  seed: string;
  created: number;
  active: string | null;
  extra_ms: number;
  recorded: number;
  first_start: number | null;
  second_start: number | null;
  first: string;
  second: string;
  name: string;
  peerCode: string;
};
type Action =
  | { action: "ready" | "cancelRace" | "extendRace"; id: string }
  | { action: "raceAnswer"; id: string; index: number; given: number | null };

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const unavailable = () =>
  json(
    {
      error:
        "This race is unavailable. Check that you signed in with the invited account, or ask your friend for a fresh race link.",
    },
    404,
  );
const countdown = 5000;
const select = `SELECT r.*, p.name, p.code AS "peerCode" FROM arena_races r
  JOIN arena_players p ON p.owner=CASE WHEN r.creator=? THEN r.opponent ELSE r.creator END
  WHERE (r.creator=? OR r.opponent=?)`;

// Null means waiting, zero means ready in a shared lobby, positive values
// are server timestamps. Postgres returns bigint timestamps as strings.
function player(row: Race, side: "first" | "second", now: number) {
  const raw = side === "first" ? row.first_start : row.second_start;
  const start = Number(raw) || null;
  const entries: Entry[] = JSON.parse(row[side]);
  const inviteEnd =
    Number(row.created) +
    Number(row.extra_ms) +
    (row.mode === "live" ? 15 * 60000 : 7 * 86400000);
  const end = start ? start + row.seconds * 1000 : inviteEnd;
  let elapsed = 0,
    points = 0,
    scoredAt = 0;
  const marks: RaceMark[] = entries.map((entry) => {
    elapsed += entry.ms;
    if (solo(entry)) {
      points++;
      scoredAt = elapsed;
      return "correct";
    }
    return entry.given === null ? "skip" : "miss";
  });
  const full = entries.length === matchSize;
  return {
    start,
    ready: raw !== null,
    end,
    entries,
    elapsed,
    points,
    scoredAt,
    marks,
    done: full || now >= end,
    finished: full ? Number(start) + elapsed : end,
  };
}

function snapshot(row: Race, owner: string, now: number) {
  const first = player(row, "first", now),
    second = player(row, "second", now);
  const [me, peer] = row.creator === owner ? [first, second] : [second, first];
  const complete = me.done && peer.done;
  const summary: MatchSummary = {
    id: row.id,
    name: row.name,
    peerCode: row.peerCode,
    created: Number(row.created),
    level: row.level,
    mine: me.entries.length,
    theirs: peer.entries.length,
    myScore: me.points,
    theirScore: complete ? peer.points : null,
    clock: {
      mode: row.mode,
      seconds: row.seconds,
      now,
      start: me.start,
      ready: me.ready,
      peerReady: peer.ready,
      done: me.done,
      peerDone: peer.done,
      canCancel: !me.start && !peer.start,
      inviteEnd: me.start ? peer.end : me.end,
      mineAt: me.scoredAt,
      theirsAt: complete ? peer.scoredAt : null,
    },
  };
  return { first, second, me, peer, complete, summary };
}

// Finalise a timeout on the next read, even if both players closed the page.
// Guard against an answer or a ready click racing this snapshot.
async function settle(
  db: Database,
  row: Race,
  state: ReturnType<typeof snapshot>,
) {
  if (!row.active) return;
  const { first, second, complete } = state;
  // One bit per player keeps frequent scoreboard reads free of repeat writes.
  const recorded = (first.done ? 1 : 0) | (second.done ? 2 : 0);
  if (recorded === row.recorded) return;
  const guard =
    "id=? AND active=? AND recorded=? AND extra_ms=? AND first=? AND second=? AND COALESCE(first_start,-1)=? AND COALESCE(second_start,-1)=?";
  const args = [
    row.id,
    row.active,
    row.recorded,
    row.extra_ms,
    row.first,
    row.second,
    row.first_start ?? -1,
    row.second_start ?? -1,
  ];
  const jobs = [];
  for (const [owner, side, bit] of [
    [row.creator, first, 1],
    [row.opponent, second, 2],
  ] as const) {
    if (!side.done || !side.entries.length || row.recorded & bit) continue;
    const session: Session = {
      id: row.id,
      mode: "duel",
      complete: true,
      finished: side.finished,
      day: utcDay(side.finished),
      elapsed: side.finished - Number(side.start),
      entries: side.entries,
      cfg: {
        level: row.level,
        ops: allowed(row.level),
        count: matchSize,
        duration: row.seconds,
        scale: 2,
      },
    };
    jobs.push(
      db
        .prepare(
          "INSERT INTO practice_sessions(owner,id,finished,data) SELECT ?,?,?,? FROM arena_races WHERE " +
            guard +
            " ON CONFLICT DO NOTHING",
        )
        .bind(owner, row.id, side.finished, JSON.stringify(session), ...args),
    );
  }
  if (complete && !first.start && !second.start) {
    jobs.push(
      db.prepare("DELETE FROM arena_races WHERE " + guard).bind(...args),
    );
  } else {
    jobs.push(
      db
        .prepare("UPDATE arena_races SET recorded=?, active=? WHERE " + guard)
        .bind(recorded, complete ? null : row.active, ...args),
    );
  }
  await db.batch(jobs);
}

async function get(db: Database, owner: string, id: string) {
  return db
    .prepare(select + " AND r.id=?")
    .bind(owner, owner, owner, id)
    .first<Race>();
}
export async function listRaces(
  db: Database,
  owner: string,
  activeOnly = false,
) {
  const rows = await db
    .prepare(select + (activeOnly ? " AND r.active IS NOT NULL" : ""))
    .bind(owner, owner, owner)
    .all<Race>();
  const matches: MatchSummary[] = [];
  const now = Date.now();
  for (const row of rows.results) {
    const state = snapshot(row, owner, now);
    await settle(db, row, state);
    if (!state.complete || state.me.start || state.peer.start)
      matches.push(state.summary);
  }
  return matches;
}

export async function raceView(db: Database, owner: string, id: string) {
  const row = await get(db, owner, id);
  if (!row) return unavailable();
  const now = Date.now();
  const state = snapshot(row, owner, now);
  await settle(db, row, state);
  const { me, peer, complete, summary } = state;
  if (complete && !me.start && !peer.start) return unavailable();
  const questions = matchDeck(row.level, row.seed);
  const current = (side: typeof me) =>
    side.start && now >= side.start && !side.done
      ? questions[side.entries.length]
      : null;
  const view: MatchView = {
    ...summary,
    current: current(me),
    review: complete ? me.entries : null,
    // Share timing and outcomes only after both clocks have stopped.
    comparison: complete
      ? questions.map((question, index) => ({
          question,
          peer: peer.entries[index]
            ? { mark: peer.marks[index], ms: peer.entries[index].ms }
            : null,
        }))
      : undefined,
    activity:
      row.mode === "live"
        ? {
            mine: me.marks,
            theirs: peer.marks,
            peerQuestion: current(peer),
            peerPoints: peer.points,
          }
        : undefined,
  };
  return json(view);
}

export async function createRace(
  db: Database,
  owner: string,
  peer: string,
  input: { id: string; level: number; mode: RaceMode; seconds: number },
) {
  await listRaces(db, owner, true);
  const [low, high] = [owner, peer].sort();
  const key = JSON.stringify([low, high, input.mode]);
  await db
    .prepare(
      `INSERT INTO arena_races(id,creator,opponent,mode,level,seconds,seed,created,active)
    SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM arena_friends WHERE low=? AND high=? AND status='accepted')
    AND NOT EXISTS(SELECT 1 FROM arena_duels WHERE id=?) ON CONFLICT DO NOTHING`,
    )
    .bind(
      input.id,
      owner,
      peer,
      input.mode,
      input.level,
      input.seconds,
      crypto.randomUUID(),
      Date.now(),
      key,
      low,
      high,
      input.id,
    )
    .run();
  const row = await db
    .prepare(
      "SELECT id FROM arena_races WHERE active=? OR (id=? AND creator=? AND opponent=?) ORDER BY created DESC LIMIT 1",
    )
    .bind(key, input.id, owner, peer)
    .first<{ id: string }>();
  return row
    ? json({ id: row.id })
    : json({ error: "Add this player as a friend before racing." }, 409);
}

export async function raceAction(db: Database, owner: string, input: Action) {
  const row = await get(db, owner, input.id);
  if (!row) return unavailable();
  const now = Date.now();
  const { me } = snapshot(row, owner, now);
  const side = owner === row.creator ? "first" : "second";
  const other = side === "first" ? "second" : "first";
  const mine = side + "_start",
    theirs = other + "_start";
  if (input.action === "extendRace") {
    const add = row.mode === "live" ? 900000 : 86400000;
    const result = await db
      .prepare(
        "UPDATE arena_races SET extra_ms=extra_ms+? WHERE id=? AND active IS NOT NULL AND COALESCE(first_start,0)=0 AND COALESCE(second_start,0)=0 AND created+extra_ms+?>?",
      )
      .bind(add, row.id, row.mode === "live" ? 900000 : 604800000, now)
      .run();
    if (!result.meta.changes)
      return json({ error: "Only a waiting invitation can be extended." }, 409);
    return raceView(db, owner, row.id);
  }
  if (input.action === "cancelRace") {
    const deleted = await db
      .prepare(
        "DELETE FROM arena_races WHERE id=? AND active IS NOT NULL AND COALESCE(first_start,0)=0 AND COALESCE(second_start,0)=0",
      )
      .bind(row.id)
      .run();
    return deleted.meta.changes
      ? json({ ok: true })
      : json(
          { error: "The clock has already started. Reopen your race." },
          409,
        );
  }
  if (input.action === "ready" && !me.done && !me.ready) {
    const start = now + countdown;
    if (row.mode === "live") {
      // Both clocks are set in the same update, including simultaneous taps.
      await db
        .prepare(
          "UPDATE arena_races SET " +
            mine +
            "=CASE WHEN " +
            theirs +
            "=0 THEN CAST(? AS BIGINT) ELSE 0 END, " +
            theirs +
            "=CASE WHEN " +
            theirs +
            "=0 THEN CAST(? AS BIGINT) ELSE " +
            theirs +
            " END WHERE id=? AND active IS NOT NULL AND " +
            mine +
            " IS NULL",
        )
        .bind(start, start, row.id)
        .run();
    } else {
      await db
        .prepare(
          "UPDATE arena_races SET " +
            mine +
            "=? WHERE id=? AND active IS NOT NULL AND " +
            mine +
            " IS NULL",
        )
        .bind(start, row.id)
        .run();
    }
  }
  if (input.action === "raceAnswer") {
    if (
      input.index < me.entries.length &&
      me.entries[input.index].given === input.given
    )
      return raceView(db, owner, row.id);
    if (!me.start || now < me.start)
      return json({ error: "Wait for the countdown to finish." }, 409);
    if (me.done) return raceView(db, owner, row.id);
    if (input.index !== me.entries.length)
      return json(
        { error: "This question has changed. Refresh the race." },
        409,
      );
    const entry: Entry = {
      q: matchDeck(row.level, row.seed)[input.index],
      level: row.level,
      given: input.given,
      hinted: false,
      ms: Math.max(0, now - me.start - me.elapsed),
    };
    const updated = await db
      .prepare(
        "UPDATE arena_races SET " +
          side +
          "=? WHERE id=? AND active IS NOT NULL AND " +
          side +
          "=?",
      )
      .bind(JSON.stringify([...me.entries, entry]), row.id, row[side])
      .run();
    if (!updated.meta.changes) {
      const latest = await get(db, owner, row.id);
      if (
        !latest ||
        snapshot(latest, owner, Date.now()).me.entries[input.index]?.given !==
          input.given
      )
        return json(
          { error: "This race changed. Refresh to see the latest score." },
          409,
        );
    }
  }
  return raceView(db, owner, row.id);
}
