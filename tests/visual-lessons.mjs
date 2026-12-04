import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { build } from "esbuild";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
export * from "./lib/visual-lessons";
export * from "./lib/lesson-check";
export {lessons,application} from "./lib/curriculum";
export {answer,key,prompt} from "./lib/maths";
export {working} from "./lib/guide-maths";
export {validSession} from "./lib/validate-session";
export {lessonState} from "./lib/study-plan";`,
  },
  platform: "node",
  format: "esm",
  bundle: true,
  write: false,
});
const {
  examples,
  story,
  ideas,
  createLesson,
  middle,
  marks,
  finishLesson,
  freshSet,
  lessons,
  application,
  answer,
  key,
  prompt,
  working,
  validSession,
  lessonState,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const now = Date.UTC(2026, 11, 4);
let count = 0,
  lines = 0;
assert.equal(lessons.length, 18);
for (const l of lessons) {
  const demos = examples(l);
  assert.equal(new Set(demos.map(key)).size, 5);
  const info = ideas[l.id];
  assert.ok(
    info.notice && info.fit && info.explain && info.distractors.length === 2,
  );
  for (const q of demos) {
    const { steps, other } = story(l.id, q);
    assert.equal(steps.length, 3);
    assert.ok(other.length > 35);
    for (const step of steps) {
      assert.ok(step.heading && step.body && step.line);
      for (const line of step.line.split(/\s+·\s+/)) {
        if (line.includes("?") || !line.includes("=")) continue;
        assert.ok("value" in working(line), line);
        lines++;
      }
    }
    const last = steps[2].line;
    assert.equal(Number(last.split(/[=≈]/).at(-1)), answer(q), last);
  }
  for (let i = 0; i < 50; i++) {
    const d = createLesson(l, [], randomUUID());
    assert.equal(
      new Set([...demos, d.practice, d.choice, d.test].map(key)).size,
      8,
    );
    assert.ok(application(l, d.test).length > 10);
    assert.notEqual(info.distractors[d.foil][0], prompt(d.choice));
    const m = middle(l, d.practice);
    d.checked = true;
    d.given = m.target.value;
    d.selected = d.slot;
    d.note = "My explanation";
    const s = finishLesson(l, d, answer(d.test), 1210, now);
    assert.ok(validSession.safeParse(s).success, JSON.stringify(s));
    assert.deepEqual(marks(l, s), [true, true, true]);
    assert.equal(lessonState(l, [s], now).stage, 0);
    const assisted = finishLesson(
      l,
      { ...d, hint: true, selected: 1 - d.slot, testHint: true },
      answer(d.test),
      0,
      now,
    );
    assert.deepEqual(marks(l, assisted), [false, false, false]);
    assert.deepEqual(
      marks(l, finishLesson(l, { ...d, given: null }, null, 0, now)),
      [false, true, false],
    );
    for (const bad of [
      { ...s, complete: false },
      { ...s, entries: [] },
      { ...s, mode: "lesson" },
      { ...s, cfg: { ...s.cfg, lessonId: "unknown" } },
      { ...s, cfg: { ...s.cfg, visual: { ...s.cfg.visual, selected: -1 } } },
    ])
      assert.equal(validSession.safeParse(bad).success, false);
    const qs = freshSet(l, 5, randomUUID(), [s]);
    assert.equal(new Set(qs.map(key)).size, 5);
    assert.ok(!qs.some((q) => key(q) === key(d.test)));
    assert.equal(freshSet(l, 12, randomUUID(), [s]).length, 12);
    count++;
  }
}
console.log(
  "PASS 18 visual lessons, 90 demonstrations,",
  lines,
  "equations and",
  count,
  "practice sequences with scoring, fresh drills and saved results",
);
