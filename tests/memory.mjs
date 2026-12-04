import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { build } from "esbuild";
const b = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
 export * from "./lib/memory";
 export {lessons,application,lessonById} from "./lib/curriculum";
 export {path} from "./lib/guide-maths";
 export {answer,key} from "./lib/maths";
 export {validSession} from "./lib/validate-session";
 export {promotionEvidence} from "./lib/progression";`,
  },
  platform: "node",
  bundle: true,
  format: "esm",
  write: false,
});
const {
  proof,
  situation,
  makeMix,
  finishMix,
  feedback,
  secure,
  risk,
  recallMap,
  reminder,
  lessons,
  application,
  lessonById,
  path,
  answer,
  key,
  validSession,
  promotionEvidence,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(b.outputFiles[0].contents).toString("base64")
);
const day = 86400000,
  now = Date.UTC(2026, 0, 12, 15),
  tested = new Set();
function entry(i) {
  return {
    q: i.q,
    ms: 1900,
    level: lessonById(i.skill).level,
    given: answer(i.q),
    hinted: false,
    memory: { skill: i.skill, confidence: "sure", applied: i.applied },
  };
}
let count = 0,
  total = 0;
for (let level = 1; level <= 6; level++)
  for (const n of [3, 6, 9])
    for (let j = 0; j < 50; j++) {
      const d = makeMix([], level, n, randomUUID(), now);
      assert.equal(d.items.length, n);
      assert.deepEqual(makeMix([], level, n, d.id, now), d);
      assert.ok(d.items.some((i) => lessonById(i.skill).level === level));
      assert.equal(
        new Set(d.items.flatMap((i) => [key(i.q), key(i.extra)])).size,
        2 * n,
      );
      d.entries = d.items.map((i, k) => {
        tested.add(i.skill);
        const l = lessonById(i.skill);
        assert.ok(l.level <= level);
        if (k) assert.notEqual(d.items[k - 1].skill, i.skill);
        assert.equal(i.applied, k % 3 === 2);
        assert.ok(application(l, i.q).length > 12);
        for (const q of [i.q, i.extra]) {
          assert.ok(Math.abs(path(l.id, q).at(-1).value - answer(q)) < 1e-6);
          const check = proof(q);
          assert.ok(
            Number.isFinite(check.value) &&
              check.ask.length > 12 &&
              check.why.length > 12,
          );
          assert.equal(
            check.value,
            q.op === "root"
              ? (Math.floor(Math.sqrt(q.a)) + 0.5) ** 2
              : q.op === "sq"
                ? (q.a - 1) ** 2
                : q.op === "pct"
                  ? q.b
                  : q.a,
          );
          assert.ok(situation(l, q).length > 12);
          total++;
        }
        const e = entry(i);
        assert.ok(secure(e));
        assert.ok(feedback(e));
        const bad = {
          ...e,
          given: -1,
          memory: {
            ...e.memory,
            retry: { q: i.extra, given: answer(i.extra) },
          },
        };
        assert.equal(risk(bad), 4);
        assert.ok(feedback(bad).length > 5);
        return k === 0 ? bad : e;
      });
      const s = finishMix(d, now);
      assert.ok(validSession.safeParse(s).success, JSON.stringify(s));
      assert.equal(s.elapsed, n * 1900);
      assert.equal(promotionEvidence([s], level).ready, false);
      const row = recallMap([s]).find((r) => r.l.id === d.items[0].skill);
      assert.equal(row.due, now);
      assert.equal(row.priority, 4);
      assert.equal(row.stage, 0);
      assert.ok(row.revisit);
      count++;
    }
assert.equal(tested.size, lessons.length);
const d = makeMix([], 1, 3, randomUUID(), now),
  e = entry(d.items[0]),
  id = e.memory.skill;
const round = (time, item = e) =>
  finishMix({ ...d, id: randomUUID(), entries: [item] }, time);
const row = (...history) => recallMap(history).find((r) => r.l.id === id);
const a = round(now),
  early = round(now + day - 1),
  later = round(now + day);
assert.equal(a.complete, false);
assert.ok(validSession.safeParse(a).success);
assert.equal(row(a, early).due, now + day);
assert.equal(row(a, early).held, 0);
assert.equal(row(later, a, early).due, now + 4 * day);
assert.equal(row(later, a, early).held, 1);
const long = [a, later];
for (const gap of [7, 14, 30, 30]) {
  const t = row(...long).due;
  long.push(round(t));
  assert.equal(row(...long).due, t + gap * day);
}
for (const changed of [{ hinted: true }, { given: null }, { given: -1 }]) {
  const miss = round(now + 2 * day, { ...e, ...changed });
  assert.equal(row(a, later, miss).stage, 0);
  assert.ok(row(a, later, miss).revisit);
  assert.equal(row(a, later, miss, round(now + 3 * day)).revisit, undefined);
}
const guess = round(now + day, {
  ...e,
  memory: { ...e.memory, confidence: "guess" },
});
assert.equal(row(a, guess).stage, 0);
assert.equal(row(a, guess).due, now + 2 * day);
assert.equal(row(a, guess).held, 0);
const other = {
  ...a,
  mode: "lesson",
  complete: true,
  cfg: { ...a.cfg, lessonId: id },
};
assert.equal(row(other).due, now + day);
assert.equal(row(other).stage, 0);
const forced = makeMix([a], 6, 3, randomUUID(), now, [id]);
assert.ok(forced.items.some((i) => i.skill === id));
assert.ok(!forced.items.some((i) => key(i.q) === key(e.q)));
for (const invalid of [
  { ...a, complete: true },
  { ...a, mode: "daily" },
  { ...a, entries: [{ ...e, memory: undefined }] },
  { ...a, entries: [{ ...e, memory: { ...e.memory, skill: "unknown" } }] },
  { ...a, entries: [{ ...e, memory: { ...e.memory, confidence: "invalid" } }] },
])
  assert.ok(!validSession.safeParse(invalid).success);
const cal = reminder(now + day, now, "https://example.org", 6);
assert.match(cal, /DTSTART:20260113T150000Z\r\n/);
assert.match(cal, /URL:https:\/\/example.org\/#memory\/6/);
assert.match(cal, /BEGIN:VALARM/);
console.log(
  "PASS",
  count,
  "mixed rounds,",
  total,
  "question and retry solutions,",
  tested.size,
  "skills, confidence, partial saves, calendar, delayed recall and promotion isolation",
);
