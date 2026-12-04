import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { build } from "esbuild";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `export * from "./lib/reasoning";export * from "./lib/maths";export {lessons} from "./lib/curriculum";export {validSession} from "./lib/validate-session";`,
  },
  platform: "node",
  format: "esm",
  bundle: true,
  write: false,
});
const {
  claims,
  makeCheck,
  explanations,
  marks,
  reasoningPlan,
  nextCheck,
  lessons,
  validSession,
  answer,
  utcDay,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const day = 86400000,
  start = Date.UTC(2026, 0, 1);
function round(l, seed, history = []) {
  const id = randomUUID(),
    { source, fresh, wrong } = makeCheck(l, history, seed);
  const lines = claims(l.id, source),
    options = explanations(l.id, id);
  assert.equal(lines.length, 3);
  for (const c of lines) {
    assert.ok(Number.isFinite(c.value) && Number.isFinite(c.slip));
    assert.notEqual(c.value, c.slip, JSON.stringify([l.id, source, c]));
  }
  assert.equal(lines[2].value, answer(source));
  assert.notDeepEqual(source, fresh);
  assert.equal(options.filter((o) => o.correct).length, 1);
  const s = {
    id,
    mode: "reason",
    day: utcDay(start),
    finished: start,
    elapsed: 2000,
    complete: true,
    cfg: {
      level: l.level,
      ops: [l.op],
      count: 1,
      duration: 0,
      scale: 2,
      reason: {
        lesson: l.id,
        source,
        wrong,
        picked: wrong,
        repair: lines[wrong].value,
        helped: false,
        choice: options.findIndex((o) => o.correct),
      },
    },
    entries: [
      {
        q: fresh,
        given: answer(fresh),
        ms: 2000,
        hinted: false,
        level: l.level,
      },
    ],
  };
  assert.ok(validSession.safeParse(s).success, JSON.stringify(s));
  assert.deepEqual(marks(s), [true, true, true, true]);
  return s;
}
assert.equal(lessons.length, 18);
for (const l of lessons) {
  const indices = new Set();
  let prev;
  for (let i = 0; i < 50; i++) {
    const s = round(l, "case-" + i, prev ? [prev] : []);
    if (prev)
      for (const q of [s.cfg.reason.source, s.entries[0].q])
        for (const old of [prev.cfg.reason.source, prev.entries[0].q])
          assert.notDeepEqual(q, old);
    indices.add(s.cfg.reason.wrong);
    prev = s;
  }
  assert.equal(indices.size, 3);
  assert.equal(nextCheck([], l.level, start).level, l.level);
}
const l = lessons[0],
  s = round(l, "test"),
  r = s.cfg.reason;
const missed = {
  ...s,
  cfg: {
    ...s.cfg,
    reason: {
      ...r,
      picked: (r.wrong + 1) % 3,
      helped: true,
      choice: (r.choice + 1) % 3,
    },
  },
  entries: [{ ...s.entries[0], hinted: true }],
};
assert.deepEqual(marks(missed), [false, false, false, false]);
for (const invalid of [
  { ...s, complete: false },
  { ...s, entries: [] },
  { ...s, entries: [...s.entries, ...s.entries] },
  { ...s, cfg: { ...s.cfg, reason: { ...r, lesson: "unknown" } } },
  { ...s, mode: "sprint" },
])
  assert.equal(validSession.safeParse(invalid).success, false);
const history = [];
function check(days, stage, due, record = s) {
  history.push({ ...record, id: record.id, finished: start + day * days });
  const state = reasoningPlan(history).get(l.id);
  assert.equal(state.stage, stage);
  assert.equal(state.due, start + due * day);
}
check(0, 1, 1);
check(0.5, 1, 1);
assert.equal(nextCheck(history, 6, start + day).id, l.id);
check(1, 2, 4);
check(3, 2, 4);
check(4, 3, 11);
check(11, 4, Infinity);
check(12, 4, Infinity);
check(13, 0, 14, missed);
console.log(
  "PASS 900 reasoning exercises across 18 lessons, independent scoring, validation and delayed checks",
);
