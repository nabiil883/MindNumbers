import assert from "node:assert/strict";
import { build } from "esbuild";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
export * from "./lib/tutor";export * from "./lib/maths";
export {promotionEvidence} from "./lib/progression";export {validSession} from "./lib/validate-session";`,
  },
  platform: "node",
  format: "esm",
  bundle: true,
  write: false,
});
const t = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const day = 86400000,
  now = Date.UTC(2026, 5, 20);
const entry = (q, level = 1, ms = 2000) => ({
  q,
  level,
  ms,
  given: t.answer(q),
  hinted: false,
});
const session = (entries, level = 1, at = now) => ({
  id: crypto.randomUUID(),
  mode: "tutor",
  cfg: { level, ops: t.allowed(level), scale: 2, count: 8, duration: 0 },
  day: t.utcDay(at),
  finished: at,
  elapsed: 10000,
  entries,
  complete: entries.length === 8,
});
const bridge = { op: "add", a: 7, b: 5 };
const miss = { ...entry(bridge), given: 11 };
assert.equal(t.scaffold(bridge).value, 3);
assert.match(t.feedback(miss), /one away/);
assert.match(
  t.feedback({ ...entry({ op: "div", a: 28, b: 7 }, 2), given: 6 }),
  /preserves a sum/,
);
assert.match(
  t.feedback({ ...entry({ op: "pct", a: 25, b: 80 }, 4), given: 60 }),
  /amount left/,
);
assert.match(
  t.feedback({ ...entry({ op: "sq", a: 15, b: 0 }, 4), given: 30 }),
  /double/,
);
const plan = t.tutorPlan([session([miss])], 1, now);
assert.equal(plan.recall, true);
assert.deepEqual(t.tutorTurn(1, [], [], "a", plan.target, true).q, bridge);
assert.equal(
  t.reviewQueue(
    [session([miss]), session([entry(bridge)], 1, now + 100)],
    now + 200,
  ).length,
  0,
);
assert.equal(
  t.reviewQueue(
    [session([miss]), session([entry(bridge)], 1, now + 100)],
    now + day + 200,
  ).length,
  1,
);
const helped = { ...entry(bridge), hinted: true };
const follow = t.tutorTurn(1, [], [helped], "b");
assert.equal(t.method(follow.q).name, t.method(bridge).name);
assert.notDeepEqual(follow.q, bridge);
assert.equal(
  t.tutorTurn(1, [], [entry(bridge), entry(follow.q)], "up").level,
  2,
);
assert.equal(
  t.tutorTurn(
    3,
    [],
    [
      { ...miss, level: 3 },
      { ...miss, level: 3 },
    ],
    "down",
  ).level,
  2,
);
assert.equal(
  t.tutorTurn(
    1,
    [],
    [miss, entry(follow.q), entry({ op: "sub", a: 7, b: 3 })],
    "return",
  ).q.op,
  "add",
);
const timed = [session([entry(bridge), entry(bridge), entry(bridge)])];
assert.match(
  t.tutorTurn(1, timed, [entry(bridge, 1, 9000)], "slow").reason,
  /longer/,
);
assert.doesNotMatch(
  t.tutorTurn(1, timed, [entry(bridge, 1, 0)], "unknown").reason,
  /longer/,
);
const rows = [
  session([entry(bridge), helped, miss]),
  session([entry(bridge)], 1, now - 8 * day),
  session([entry(bridge, 2)], 2),
];
assert.equal(t.weekReport(rows, 1, now).current.score, 1);
assert.equal(t.weekReport(rows, 1, now).current.total, 3);
assert.equal(t.weekReport(rows, 1, now).previous.total, 1);
assert.equal(t.skillMap(rows, 1)[0].state, "Needs practice");
const practice = [
  { a: 7, b: 5 },
  { a: 6, b: 5 },
  { a: 8, b: 4 },
  { a: 9, b: 3 },
  { a: 7, b: 4 },
].map((p) => entry({ op: "add", ...p }));
assert.equal(t.skillMap([session(practice)], 1)[0].state, "Building");
assert.equal(
  t.skillMap(
    [0, 1, 2].map((i) =>
      session(i === 0 ? practice : practice.slice(0, 1), 1, now - i * day),
    ),
    1,
  )[0].state,
  "Consistent",
);
for (let level = 1; level <= 6; level++) {
  const strong = [];
  for (let run = 0; run < 27; run++) {
    const entries = [],
      facts = new Set();
    for (let i = 0; i < 8; i++) {
      const turn = t.tutorTurn(level, strong, entries, level + "-" + run);
      const { q } = turn;
      assert.ok(
        turn.level >= 1 && turn.level <= 6 && Math.abs(turn.level - level) <= 1,
      );
      assert.ok(t.allowed(turn.level).includes(q.op));
      const fact = ["add", "mul"].includes(q.op)
        ? q.op + [q.a, q.b].sort().join("/")
        : t.key(q);
      assert.ok(!facts.has(fact));
      facts.add(fact);
      assert.ok(
        Number.isFinite(t.scaffold(q).value) && /[.?]$/.test(t.everyday(q)),
      );
      const e = entry(q, turn.level);
      if (run > 2 && (run + i) % 3 === 0) e.given = null;
      if (run > 2 && (run + i) % 5 === 0) e.hinted = true;
      entries.push(e);
    }
    const s = session(entries, level);
    assert.ok(t.validSession.safeParse(s).success);
    assert.ok(
      !t.validSession.safeParse({ ...s, entries: entries.slice(0, 7) }).success,
    );
    if (run < 2) strong.push(s);
  }
  assert.equal(t.dailyStreak(strong, now), 1);
  assert.ok(t.promotionEvidence(strong, level).ready);
}
console.log(
  "Passed adaptive practice at all six levels, error feedback, recall, weekly stats, hint handling, timing, promotion and persistence validation.",
);
