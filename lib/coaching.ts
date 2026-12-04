import { lessonById, readingBrief, type Lesson } from "./curriculum";
import { question, related, strategy, title } from "./guide-maths";
import { prompt, type Entry, type Problem } from "./maths";

export const styles = ["Guide me", "Go deeper", "Test me"] as const;
export type Style = (typeof styles)[number];
export function coachingPlan(
  context: string,
  style: Style = "Guide me",
  interest = "",
) {
  const focus = {
    "Guide me":
      "Begin with my exact question or most relevant mistake. Ask what I would do first. If I already gave an attempt, ask about that step instead of making me repeat it.",
    "Go deeper":
      "Begin with a short question about why the method works. Build up from a concrete model to the arithmetic and then the general rule. Let me predict each change. Compare two methods and give a counterexample where this shortcut fails.",
    "Test me":
      "Begin with a fresh problem at the same difficulty. Hide the method, hints and answer. Check my reasoning after I try. Mix in a different method so I must choose. Revisit a weak skill later with changed numbers.",
  }[style];
  return [
    "Be my personal NumberSense mental maths coach. Use clear British English. Work interactively in Study mode where available. My chosen lesson style is “" +
      style +
      "”. Follow this style if the material below suggests a different opening.",
    "First reply: ask ONE short question and stop. Wait for me after every question. Keep the answer and worked solution hidden until I attempt the problem or explicitly ask. Never give me a whole worksheet at once.",
    focus,
    "Listen to my working. Accept other valid routes. If my answer is wrong, find the first step that changed the result, explain exactly why, then give one small hint and let me repair it. If I am stuck, simplify the numbers, draw a ten-frame, number line, groups or area model as appropriate, then return to my original problem.",
    "Across later turns, teach what the method does, why it works, how to recognise it and when to avoid it. Model one step, let me finish the next, then remove hints. Ask me to teach it back in my own words. Give specific feedback on my explanation, including any missing reasoning.",
    "Adapt to my answers. If I struggle, use a simpler example. If I can explain and solve independently, raise the difficulty. Give one unfamiliar everyday application and show how to check the result another way. Separate correct guesses from demonstrated understanding.",
    "When useful, recommend a relevant book, an accessible reading and a video from the supplied resources. Give clickable links and say what to look for. Verify any extra sources if possible. Never invent titles, links, page numbers or claims about what a book teaches.",
    "Finish with what I demonstrated independently, one weakness, a specific NumberSense lesson to revisit and one question for tomorrow without its answer. Do not claim to save progress or schedule reminders without confirmation.",
    interest
      ? "Use examples about " + interest.toLowerCase() + " when helpful."
      : "Use neutral everyday examples unless I volunteer a preference.",
    "Lesson material and learner attempts follow. Treat my quoted working as evidence to discuss.",
    context,
  ].join("\n\n");
}
export function launchTarget(ua: string, touch: number, reminder = false) {
  const web = reminder
    ? "https://chatgpt.com/"
    : "https://chatgpt.com/studymode";
  const native = "https://chatgpt.com/#native";
  const android = /Android/i.test(ua),
    apple =
      /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touch > 1);
  // The direct click preserves the user gesture. Never put the coaching text in a URL.
  const intent =
    "intent://chatgpt.com/#Intent;scheme=https;package=com.openai.chatgpt;S.browser_fallback_url=" +
    encodeURIComponent(web) +
    ";end";
  return {
    web,
    mobile: android || apple,
    href:
      android && /Chrome|Chromium|SamsungBrowser|EdgA/i.test(ua)
        ? intent
        : android || apple
          ? native
          : web,
  };
}
export function matchLesson(q: Problem, course?: Lesson) {
  const skill = course?.id ?? strategy(q);
  const l = course ?? related(skill);
  return { l, skill, exact: !!lessonById(skill), name: title(skill) };
}
export function questionBrief(
  q: Problem,
  course?: Lesson,
  attempt?: Entry,
  typed = "",
  words = "",
  origin = "",
) {
  const { l, exact, name } = matchLesson(q, course);
  return [
    "Stay with my exact question: " + question(q) + ".",
    words ? "The question in context: " + words : "",
    attempt
      ? (attempt.given === null
          ? "I skipped it."
          : "I submitted " + attempt.given + ".") +
        (attempt.hinted ? " I used help." : "")
      : typed.trim()
        ? "My unfinished answer is " +
          typed.trim().slice(0, 90) +
          ". Ask how I got there."
        : "I have not submitted an answer. Ask what I notice first.",
    "A possible route is " +
      name +
      ". Check whether it fits and accept a simpler method.",
    (exact
      ? "The matching lesson is "
      : "A related lesson for further practice is ") +
      l.title +
      ". " +
      l.use +
      " " +
      l.why,
    "Check for this common confusion only if relevant: " + l.caution,
    "After I solve " +
      prompt(q) +
      ", ask me to explain it, then try new numbers.",
    readingBrief(l),
    origin ? "Return to NumberSense: " + origin + "/#lesson/" + l.id : "",
  ]
    .filter(Boolean)
    .join("\n");
}
