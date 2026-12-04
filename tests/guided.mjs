import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { build } from "esbuild";
const file = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `export * from "./lib/guide";export * from "./lib/guide-maths";export * from "./lib/maths";export {lessons} from "./lib/curriculum";export {validSession} from "./lib/validate-session";`,
  },
  platform: "node",
  format: "esm",
  bundle: true,
  write: false,
});
const {
  submitted,
  correct,
  begin,
  makeSession,
  missed,
  reviews,
  first,
  respond,
  path,
  strategy,
  supported,
  ownProblem,
  working,
  lessons,
  answer,
  allowed,
  deck,
  validSession,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(file.outputFiles[0].contents).toString("base64")
);
for (const [e, value] of [
  ["10 − 7 = 3", 3],
  ["(5+3) × 4 ÷ 2", 16],
  ["2+3*4", 14],
  ["-3 × (-4)", 12],
  ["0.25 = 1/4", 0.25],
  ["12.5% of 80", 10],
  ["3² + 4^2 = 25", 25],
  ["√81", 9],
])
  assert.equal(working(e).value, value, e);
for (const e of [
  "",
  "2/0",
  "12++",
  "=3",
  "3=4",
  "1 2",
  "abc",
  "2(4)",
  "1=1=3",
  "3+()",
  "√(-4)",
  "8.".repeat(100),
])
  assert.ok(working(e).error, e);
assert.equal(working("7+3=11").mismatch, true);
for (const e of [
  "1/0",
  "10÷3",
  "0+3",
  "12.34+2",
  "3+2+1",
  "4% of -20",
  "99999²",
  "1^20",
  "4.323% of 5",
])
  assert.equal(ownProblem(e), null, e);
const at = Date.UTC(2026, 0, 2),
  day = 86400000;
let checked = 0,
  lines = 0;
function verify(skill, q) {
  assert.ok(supported(q), JSON.stringify(q));
  const ms = path(skill, q);
  assert.equal(ms.at(-1).value, answer(q), JSON.stringify([skill, q]));
  for (const m of ms) {
    assert.ok(m.ask && m.hint && m.why);
    if (!m.line.includes("≈")) {
      const r = working(m.line);
      assert.ok(
        "value" in r && Math.abs(r.value - m.value) < 1e-7,
        JSON.stringify([skill, q, m.line, r]),
      );
    } else assert.equal(m.value, Math.round(Math.sqrt(q.a)));
    lines++;
  }
  return ms;
}
function check(request, level = 1) {
  const d = begin(request, [], level, randomUUID());
  assert.notDeepEqual(d.source, d.test);
  assert.equal(d.test.op, d.source.op);
  const steps = verify(d.skill, d.source);
  verify(d.course ? d.skill : strategy(d.test), d.test);
  d.turns = steps.map((m) => ({
    tries: [String(m.value)],
    help: 0,
    shown: false,
  }));
  const s = makeSession(d, answer(d.test), 2500, at);
  assert.ok(validSession.safeParse(s).success, JSON.stringify(s));
  checked++;
  return s;
}
for (const lesson of lessons) for (let i = 0; i < 40; i++) check({ lesson });
for (let level = 1; level <= 6; level++)
  for (const q of deck({ ops: allowed(level), level }, 100, "coach"))
    check({ q }, level);
for (const input of [
  "8+7",
  "28+7",
  "28÷7",
  "1÷8",
  "15% of 80",
  "6.25% of 235",
  "√400",
  "sqrt 785",
  "3^2",
  "95²",
  "23x11",
  "1−9",
  "1/1",
  "9999²",
  "100000/100000",
  "1% of 1",
  "1+1",
  "1×1",
  "√1",
  "1÷16",
  "99*101",
  "750/25",
  "24/16",
])
  check({ q: ownProblem(input) });
assert.ok(submitted("10-8").error);
assert.ok(correct(path("bridge", ownProblem("8+7"))[0], "8 + 2 = 10"));
assert.equal(correct(path("bridge", ownProblem("8+7"))[0], "10-8"), false);
const q = ownProblem("28÷7"),
  steps = path(strategy(q), q);
assert.match(respond(steps[0], "28 ÷ 7 = 30 ÷ 5", q), /group sizes/);
assert.match(respond(steps.at(-1), "6", q), /6 × 7 gives 42/);
const s = check({ q }),
  g = s.cfg.guided;
assert.equal(first(steps[0], g.turns[0]), true);
for (const patch of [
  { why: true },
  { help: 1 },
  { shown: true },
  { tries: ["1", String(steps[0].value)] },
])
  assert.equal(first(steps[0], { ...g.turns[0], ...patch }), false);
assert.equal(reviews([s])[0].due, at + day);
const d = begin({ review: s }, [s], 1, randomUUID());
assert.equal(d.turns.length, 0);
assert.notDeepEqual(d.test, s.entries[0].q);
const delayed = makeSession(d, answer(d.test), 0, at + day);
assert.ok(validSession.safeParse(delayed).success);
assert.equal(reviews([delayed, s])[0].passed, true);
assert.equal(
  reviews([s, { ...delayed, finished: at + day - 1 }])[0].passed,
  false,
);
const hinted = makeSession({ ...d, hint: true }, answer(d.test), 0, at + day);
assert.equal(reviews([s, hinted])[0].due, at + day * 2);
assert.deepEqual(missed([hinted])[0].e.q, d.test);
assert.equal(missed([delayed, hinted]).length, 0);
for (const invalid of [
  { ...s, complete: false },
  { ...s, mode: "lesson" },
  { ...s, entries: [] },
  { ...s, cfg: { ...s.cfg, guided: { ...g, skill: "unknown" } } },
  { ...s, cfg: { ...s.cfg, guided: { ...g, turns: [] } } },
])
  assert.equal(validSession.safeParse(invalid).success, false);
console.log(
  "PASS",
  checked,
  "guided pairs,",
  lines,
  "worked steps, expression checks, review timing and saved results",
);
