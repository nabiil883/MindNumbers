import { familyAction, familyGuest, listFamilies } from "./family-service";
import { createRace, listRaces, raceAction, raceView } from "./arena-races";
import { z } from "zod";
import { matchDeck, matchSize, type MatchSummary } from "./arena-model";
import { allowed, solo, utcDay, type Session, type Entry } from "./maths";
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
type Player = { owner: string; code: string; name: string };
type Row = {
  id: string;
  creator: string;
  opponent: string;
  level: number;
  created: number;
  seed: string;
  first: string;
  second: string;
  peerCode: string;
  name: string;
};
const uuid = z.string().uuid(),
  code = z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-F0-9]{12}$/);
const answerFields = {
  id: uuid,
  index: z
    .number()
    .int()
    .min(0)
    .max(matchSize - 1),
  given: z.number().finite().min(-1e9).max(1e9).nullable(),
};
const body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("profile"),
    name: z.string().trim().min(1).max(32),
  }),
  z.object({ action: z.literal("request"), code }),
  z.object({
    action: z.literal("friend"),
    code,
    choice: z.enum(["accept", "dismiss", "remove"]),
  }),
  z.object({
    action: z.literal("create"),
    code,
    id: uuid,
    level: z.number().int().min(1).max(6),
  }),
  z.object({ action: z.literal("answer"), ...answerFields }),
  z.object({ action: z.literal("raceAnswer"), ...answerFields }),
  z.object({ action: z.literal("ready"), id: uuid }),
  z.object({ action: z.literal("extendRace"), id: uuid }),
  z.object({ action: z.literal("cancelRace"), id: uuid }),
  z.object({
    action: z.literal("createRace"),
    id: uuid,
    code,
    mode: z.enum(["live", "timed"]),
    level: z.number().int().min(1).max(6),
    seconds: z.union([z.literal(30), z.literal(60), z.literal(120)]),
  }),
]);
export function arenaRoutes(
  db: () => Pick<D1Database, "prepare" | "batch">,
  verifiedOwner: (request: Request) => Promise<string | null>,
  hasUnfinishedPlayer = "json_array_length(first) < 8 OR json_array_length(second) < 8",
) {
  const profile = (owner: string) =>
    db()
      .prepare("SELECT owner,code,name FROM arena_players WHERE owner=?")
      .bind(owner)
      .first<Player>();
  const selectMatches =
    'SELECT d.*,p.name,p.code as "peerCode" FROM arena_duels d JOIN arena_players p ON p.owner=CASE WHEN d.creator=? THEN d.opponent ELSE d.creator END WHERE (d.creator=? OR d.opponent=?)';
  const getMatch = (owner: string, id: string) =>
    db()
      .prepare(selectMatches + " AND d.id=?")
      .bind(owner, owner, owner, id)
      .first<Row>();
  function parts(row: Row, owner: string): [Entry[], Entry[]] {
    return row.creator === owner
      ? [JSON.parse(row.first), JSON.parse(row.second)]
      : [JSON.parse(row.second), JSON.parse(row.first)];
  }
  function summary(row: Row, owner: string): MatchSummary {
    const [a, b] = parts(row, owner);
    return {
      id: row.id,
      name: row.name,
      peerCode: row.peerCode,
      level: row.level,
      created: Number(row.created),
      mine: a.length,
      theirs: b.length,
      myScore: a.filter(solo).length,
      theirScore:
        a.length === matchSize && b.length === matchSize
          ? b.filter(solo).length
          : null,
    };
  }
  function view(row: Row, owner: string) {
    const result = summary(row, owner);
    return {
      ...result,
      current:
        result.mine < matchSize
          ? matchDeck(row.level, row.seed)[result.mine]
          : null,
      review: result.theirScore !== null ? parts(row, owner)[0] : null,
    };
  }
  async function GET(req: Request) {
    const owner = await verifiedOwner(req);
    if (!owner)
      return json({ error: "Sign in to use the friends arena." }, 401);
    const params = new URL(req.url).searchParams;
    const race = params.get("race");
    if (race) return raceView(db(), owner, race);
    const match = params.get("match");
    if (match) {
      const row = await getMatch(owner, match);
      return row
        ? json(view(row, owner))
        : json({ error: "Match unavailable." }, 404);
    }
    const me = await profile(owner);
    if (!me) return json({ profile: null, friends: [], matches: [] });
    const [relations, rounds, races, families] = await Promise.all([
      db()
        .prepare(
          "SELECT p.name,p.code,CASE WHEN f.status='accepted' THEN 'friend' WHEN f.sender=? THEN 'sent' ELSE 'received' END status FROM arena_friends f JOIN arena_players p ON p.owner=CASE WHEN f.low=? THEN f.high ELSE f.low END WHERE f.low=? OR f.high=? ORDER BY p.name",
        )
        .bind(owner, owner, owner, owner)
        .all(),
      db()
        .prepare(selectMatches + " ORDER BY d.created DESC,d.id DESC")
        .bind(owner, owner, owner)
        .all<Row>(),
      listRaces(db(), owner),
      listFamilies(db(), owner),
    ]);
    return json({
      profile: { code: me.code, name: me.name },
      friends: relations.results,
      families,
      matches: [...rounds.results.map((r) => summary(r, owner)), ...races].sort(
        (a, b) => b.created - a.created,
      ),
    });
  }
  async function POST(req: Request) {
    if (req.headers.has("x-family-seat")) return familyGuest(db(), req);
    const owner = await verifiedOwner(req);
    if (!owner)
      return json({ error: "Sign in to use the friends arena." }, 401);
    if (!req.headers.get("Content-Type")?.includes("application/json"))
      return json({ error: "Expected JSON." }, 415);
    const raw = (await req.json().catch(() => null)) as {
      action?: unknown;
    } | null;
    if (typeof raw?.action === "string" && raw.action.startsWith("family"))
      return familyAction(db(), { owner }, raw);
    const parsed = body.safeParse(raw);
    if (!parsed.success)
      return json(
        {
          error: "Check the player name, friend code or answer and try again.",
        },
        400,
      );
    const input = parsed.data;
    if (input.action === "profile") {
      if (/[\u0000-\u001f\u007f]/.test(input.name))
        return json({ error: "Use a one-line player name." }, 400);
      const token = crypto
        .randomUUID()
        .replaceAll("-", "")
        .slice(0, 12)
        .toUpperCase();
      await db()
        .prepare(
          "INSERT INTO arena_players(owner,code,name) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name",
        )
        .bind(owner, token, input.name)
        .run();
      return json({ ok: true });
    }
    if (
      input.action === "ready" ||
      input.action === "extendRace" ||
      input.action === "cancelRace" ||
      input.action === "raceAnswer"
    )
      return raceAction(db(), owner, input);
    if (!(await profile(owner)))
      return json({ error: "Choose your player name first." }, 403);
    if (input.action === "answer") {
      const row = await getMatch(owner, input.id);
      if (!row) return json({ error: "Match unavailable." }, 404);
      const [mine] = parts(row, owner);
      if (input.index < mine.length && mine[input.index].given === input.given)
        return json(view(row, owner));
      if (input.index !== mine.length)
        return json(
          {
            error:
              "This question was already answered. Reopen the match for the latest score.",
          },
          409,
        );
      const field = row.creator === owner ? "first" : "second";
      const item: Entry = {
        q: matchDeck(row.level, row.seed)[input.index],
        level: row.level,
        given: input.given,
        hinted: false,
        ms: 0,
      };
      const entries = [...mine, item];
      const updated = db()
        .prepare(
          "UPDATE arena_duels SET " +
            field +
            "=? WHERE id=? AND " +
            field +
            "=?",
        )
        .bind(JSON.stringify(entries), row.id, JSON.stringify(mine));
      const jobs = [updated];
      if (entries.length === matchSize) {
        const finished = Date.now();
        const session: Session = {
          id: row.id,
          cfg: {
            level: row.level,
            ops: allowed(row.level),
            count: matchSize,
            duration: 0,
            scale: 2,
          },
          mode: "duel",
          complete: true,
          finished,
          elapsed: 0,
          day: utcDay(finished),
          entries,
        };
        jobs.push(
          db()
            .prepare(
              "INSERT INTO practice_sessions(owner,id,finished,data) SELECT ?,?,?,? FROM arena_duels WHERE id=? AND " +
                field +
                "=? ON CONFLICT DO NOTHING",
            )
            .bind(
              owner,
              row.id,
              finished,
              JSON.stringify(session),
              row.id,
              JSON.stringify(entries),
            ),
        );
      }
      await db().batch(jobs);
      const latest = await getMatch(owner, row.id);
      if (
        !latest ||
        parts(latest, owner)[0][input.index]?.given !== input.given
      )
        return json(
          { error: "Your match changed. Reopen it to continue." },
          409,
        );
      return json(view(latest, owner));
    }
    const peer = await db()
      .prepare("SELECT owner FROM arena_players WHERE code=?")
      .bind(input.code)
      .first<{ owner: string }>();
    if (!peer || peer.owner === owner)
      return json(
        { error: "Use another player’s 12-character friend code." },
        400,
      );
    if (input.action === "createRace")
      return createRace(db(), owner, peer.owner, input);
    const [low, high] = [owner, peer.owner].sort();
    if (input.action === "request") {
      await db()
        .prepare(
          "INSERT INTO arena_friends(low,high,sender,status) VALUES(?,?,?,'pending') ON CONFLICT DO NOTHING",
        )
        .bind(low, high, owner)
        .run();
      return json({ ok: true });
    }
    if (input.action === "friend") {
      const op =
        input.choice === "accept"
          ? "UPDATE arena_friends SET status='accepted' WHERE low=? AND high=? AND status='pending' AND sender<>?"
          : input.choice === "dismiss"
            ? "DELETE FROM arena_friends WHERE low=? AND high=? AND status='pending'"
            : "DELETE FROM arena_friends WHERE low=? AND high=? AND status='accepted'";
      const args = input.choice === "accept" ? [low, high, owner] : [low, high];
      const r = await db()
        .prepare(op)
        .bind(...args)
        .run();
      return r.meta.changes
        ? json({ ok: true })
        : json({ error: "This request has changed. Refresh your arena." }, 409);
    }
    const r = await db()
      .prepare(
        "INSERT INTO arena_duels(id,creator,opponent,level,seed,created) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM arena_friends WHERE low=? AND high=? AND status='accepted') AND NOT EXISTS(SELECT 1 FROM arena_races WHERE id=?) AND NOT EXISTS(SELECT 1 FROM arena_duels WHERE ((creator=? AND opponent=?) OR (creator=? AND opponent=?)) AND (" +
          hasUnfinishedPlayer +
          ")) ON CONFLICT DO NOTHING",
      )
      .bind(
        input.id,
        owner,
        peer.owner,
        input.level,
        crypto.randomUUID(),
        Date.now(),
        low,
        high,
        input.id,
        owner,
        peer.owner,
        peer.owner,
        owner,
      )
      .run();
    if (!r.meta.changes) {
      const existing = await getMatch(owner, input.id);
      if (
        existing &&
        existing.creator === owner &&
        existing.opponent === peer.owner
      )
        return json({ id: existing.id });
      return json(
        {
          error:
            "Accept the friend request and finish your existing match together before starting another.",
        },
        409,
      );
    }
    return json({ id: input.id });
  }
  return { GET, POST };
}
