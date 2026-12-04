import assert from "node:assert/strict";
import { build } from "esbuild";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
 export * from "./lib/coaching";
 export {lessons,lessonDeck} from "./lib/curriculum";
 export {freshSet} from "./lib/lesson-check";
 export {prompt,key} from "./lib/maths";`,
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
});
const {
  launchTarget,
  coachingPlan,
  styles,
  matchLesson,
  questionBrief,
  lessons,
  lessonDeck,
  freshSet,
  prompt,
  key,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
for (const reminder of [true, false]) {
  const web = reminder
    ? "https://chatgpt.com/"
    : "https://chatgpt.com/studymode";
  for (const ua of [
    "Android Chrome/131",
    "Android SamsungBrowser",
    "Android EdgA",
  ]) {
    const { href, mobile } = launchTarget(ua, 5, reminder);
    assert.ok(mobile);
    assert.match(
      href,
      /^intent:\/\/chatgpt\.com\/#Intent;scheme=https;package=com\.openai\.chatgpt;/,
    );
    assert.ok(
      href.endsWith(
        "S.browser_fallback_url=" + encodeURIComponent(web) + ";end",
      ),
    );
  }
  for (const ua of ["iPhone", "iPad", "Macintosh", "Android Firefox"])
    assert.equal(
      launchTarget(ua, 5, reminder).href,
      "https://chatgpt.com/#native",
    );
  for (const ua of ["Macintosh", "Windows", "Linux"])
    assert.deepEqual(launchTarget(ua, 0, reminder), {
      mobile: false,
      web,
      href: web,
    });
}
assert.equal(matchLesson({ op: "add", a: 7, b: 5 }).l.id, "bridge");
assert.equal(matchLesson({ op: "div", a: 28, b: 7 }).exact, false);
assert.equal(matchLesson({ op: "div", a: 225, b: 25 }).l.id, "divide-25");
for (const l of lessons) {
  const [q] = lessonDeck(l, 1, "hard");
  assert.equal(matchLesson(q, l).l.id, l.id);
  const text = questionBrief(
    q,
    l,
    undefined,
    "37",
    "My example",
    "https://example.org",
  );
  for (const style of styles) {
    const plan = coachingPlan(text, style, "Engineering");
    for (const phrase of [
      style,
      "ONE short question",
      prompt(q),
      "37",
      "My example",
      "engineering",
      "/#lesson/" + l.id,
      "https://",
      "teach it back",
    ])
      assert.ok(plan.includes(phrase), phrase);
  }
  const attempt = questionBrief(q, l, { q, given: 5, hinted: true, ms: 0 });
  assert.ok(attempt.includes("submitted 5") && attempt.includes("used help"));
  const extra = freshSet(l, 5, "new", [], [q]);
  assert.equal(extra.length, 5);
  assert.ok(!extra.some((x) => key(x) === key(q)));
}
console.log(
  "PASS app and web targets, reminder routing, three coaching styles, question context and extra practice across 18 lessons",
);
