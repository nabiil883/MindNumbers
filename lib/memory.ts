import {
  application,
  lessons,
  lessonById,
  lessonDeck,
  type Lesson,
} from "./curriculum";
import {
  answer,
  key,
  right,
  solo,
  seeded,
  utcDay,
  type Entry,
  type Problem,
  type Session,
} from "./maths";
import { path, same } from "./guide-maths";
import { examples } from "./visual-lessons";

export type Confidence = "guess" | "unsure" | "sure" | null;
export type MemoryMark = {
  skill: string;
  confidence: Confidence;
  applied: boolean;
  retry?: { q: Problem; given: number };
};
export type Item = {
  skill: string;
  q: Problem;
  extra: Problem;
  applied: boolean;
};
export type Draft = {
  id: string;
  level: number;
  items: Item[];
  entries: Entry[];
  index: number;
  input: string;
  confidence: Confidence;
  hint: boolean;
  retrying: boolean;
};
export type Recall = {
  l: Lesson;
  stage: number;
  due: number;
  seen: number;
  held: number;
  last: number;
  reason: string;
  priority: number;
  revisit?: Entry;
  ms: number;
};
const day = 86400000;
export const intervals = [1, 3, 7, 14, 30];
export const secure = (e: Entry) => solo(e) && e.memory?.confidence !== "guess";
export const risk = (e: Entry) =>
  !right(e) && e.memory?.confidence === "sure"
    ? 4
    : !solo(e)
      ? 3
      : e.memory?.confidence === "guess"
        ? 2
        : e.memory?.confidence === "unsure"
          ? 1
          : 0;
export function recallMap(history: Session[]): Recall[] {
  const rows: Recall[] = lessons.map((l) => ({
    l,
    stage: 0,
    due: 0,
    seen: 0,
    held: 0,
    last: 0,
    reason: "No mixed check yet",
    priority: 0,
    ms: 0,
  }));
  const byId = new Map(rows.map((r) => [r.l.id, r]));
  for (const s of [...history].sort(
    (a, b) => a.finished - b.finished || a.id.localeCompare(b.id),
  )) {
    if (s.mode !== "memory") {
      const id =
        s.cfg.lessonId ??
        s.cfg.reason?.lesson ??
        (s.cfg.guided?.course ? s.cfg.guided.skill : undefined);
      const r = byId.get(id ?? "");
      if (r && !r.due && s.complete && s.entries.length) {
        r.due = s.finished + day;
        r.reason = "Practised in a lesson. Try it in a mix after a day.";
      }
      continue;
    }
    // Each skill can advance once per round. A replay never erases the first attempt.
    const groups = new Map<string, Entry[]>();
    for (const e of s.entries)
      if (e.memory)
        groups.set(e.memory.skill, [...(groups.get(e.memory.skill) ?? []), e]);
    for (const [id, items] of groups) {
      const r = byId.get(id);
      if (!r) continue;
      const worst = [...items].sort((a, b) => risk(b) - risk(a))[0];
      const spaced = r.stage > 0 && s.finished >= r.due;
      r.seen += items.length;
      r.last = s.finished;
      r.priority = risk(worst);
      r.revisit = secure(worst) ? undefined : worst;
      r.ms = Math.max(...items.map((e) => e.ms));
      if (!solo(worst)) {
        r.stage = 0;
        r.due = s.finished;
        r.reason =
          r.priority === 4
            ? "Confident miss. Check the method on new numbers."
            : worst.hinted
              ? "Used a clue. Try again independently."
              : "Try again with fresh numbers.";
      } else if (!secure(worst)) {
        r.stage = 0;
        r.due = s.finished + day;
        r.reason = "Correct guess. Check again tomorrow.";
      } else if (!r.stage || spaced) {
        if (spaced) r.held++;
        r.stage = Math.min(intervals.length, r.stage + 1);
        r.due = s.finished + intervals[r.stage - 1] * day;
        r.reason = spaced
          ? "Recalled independently after a delay."
          : "First independent check in this sequence.";
      } else
        r.reason = "Correct early practice. Your review date stays the same.";
    }
  }
  return rows.sort((a, b) => a.l.level - b.l.level);
}
const fact = (q: Problem) =>
  key(
    (q.op === "mul" || q.op === "add") && q.a > q.b
      ? { ...q, a: q.b, b: q.a }
      : q,
  );
export function makeMix(
  history: Session[],
  level: number,
  count: number,
  id: string,
  now: number,
  focus: string[] = [],
): Draft {
  const rand = seeded(id),
    rows = recallMap(history).filter((r) => r.l.level <= level);
  const rank = (r: Recall) =>
    focus.includes(r.l.id)
      ? 6
      : r.due && r.due <= now
        ? 5
        : r.l.level === level && !r.seen
          ? 4
          : r.l.level === level
            ? 3
            : r.seen
              ? 2
              : 1;
  const ordered = rows
    .map((r) => ({ r, t: rand() }))
    .sort(
      (a, b) =>
        rank(b.r) - rank(a.r) ||
        b.r.priority - a.r.priority ||
        a.r.due - b.r.due ||
        b.r.ms - a.r.ms ||
        a.t - b.t,
    )
    .map((x) => x.r);
  const chosen = ordered.slice(0, Math.min(count, 6));
  if (!chosen.some((r) => r.l.level === level) && !focus.length)
    chosen[chosen.length - 1] = ordered.find((r) => r.l.level === level)!;
  // Rotate the order so neither the priority nor a lesson title gives the method away.
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  const seen = new Map<string, number>(),
    used = new Set<string>();
  for (const s of history)
    for (const q of [
      ...s.entries.flatMap((e) =>
        e.memory?.retry ? [e.q, e.memory.retry.q] : [e.q],
      ),
      ...(s.cfg.visual ? [s.cfg.visual.choice, s.cfg.visual.practice] : []),
    ]) {
      const k = fact(q);
      seen.set(k, Math.max(s.finished, seen.get(k) ?? 0));
    }
  const items = Array.from({ length: count }, (_, i) => {
    const { l } = chosen[i % chosen.length];
    for (const q of examples(l)) if (!seen.has(fact(q))) seen.set(fact(q), 1);
    const pool = lessonDeck(l, 40, id + "-" + i);
    const take = () => {
      const q = pool
        .slice()
        .sort(
          (a, b) =>
            Number(used.has(fact(a))) - Number(used.has(fact(b))) ||
            (seen.get(fact(a)) ?? 0) - (seen.get(fact(b)) ?? 0),
        )[0];
      used.add(fact(q));
      return q;
    };
    return {
      skill: l.id,
      q: take(),
      extra: take(),
      applied: (i + 1) % 3 === 0,
    };
  });
  return {
    id,
    level,
    items,
    entries: [],
    index: 0,
    input: "",
    confidence: null,
    hint: false,
    retrying: false,
  };
}
export function finishMix(d: Draft, now: number): Session {
  return {
    id: d.id,
    mode: "memory",
    cfg: {
      level: d.level,
      scale: 2,
      count: d.items.length,
      duration: 0,
      ops: [...new Set(d.entries.map((e) => e.q.op))],
    },
    entries: d.entries,
    elapsed: d.entries.reduce((n, e) => n + e.ms, 0),
    day: utcDay(now),
    finished: now,
    complete: d.entries.length === d.items.length,
  };
}
export function feedback(e: Entry) {
  const l = lessonById(e.memory!.skill)!;
  if (e.given === null)
    return "Start with the first line below and cover the rest. Can you finish it?";
  if (right(e))
    return e.hinted
      ? "Correct with a clue. Try a fresh example without one."
      : e.memory?.confidence === "guess"
        ? "Your guess was correct. Try explaining why it works."
        : e.memory?.confidence === "unsure"
          ? "You were right even though you felt unsure. Compare your reasoning below."
          : "Correct. Compare your route with this one.";
  const steps = path(l.id, e.q);
  const trap = steps.at(-1)?.traps.find(([n]) => same(n, e.given!));
  if (trap) return "One possibility to check. " + trap[1];
  const part = steps.slice(0, -1).find((m) => same(m.value, e.given!));
  if (part)
    return (
      "Your number matches an intermediate step. " +
      part.line +
      ". Check what still needs to be done."
    );
  return l.caution;
}
export const equation = (q: Problem) =>
  q.op === "root" ? " ≈ " + answer(q) : " = " + answer(q);
export const when = (t: number) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(t);
export function reminder(
  t: number,
  now: number,
  origin: string,
  level: number,
) {
  const stamp = (n: number) =>
    new Date(n)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d+Z/, "Z");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NumberSense//Memory Lab//EN",
    "BEGIN:VEVENT",
    "UID:memory-" + t + "@numbersense",
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(t),
    "DTEND:" + stamp(t + 300000),
    "SUMMARY:NumberSense mixed review",
    "DESCRIPTION:Try fresh questions from memory.",
    "URL:" + origin + "/#memory/" + level,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Time for a mixed review",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

// A different calculation that can confirm or disprove the proposed answer.
export function proof(q: Problem) {
  const { op, a, b } = q,
    z = answer(q);
  switch (op) {
    case "add":
      return {
        ask: "Undo the addition. What is " + z + " − " + b + "?",
        value: a,
        why:
          z +
          " − " +
          b +
          " = " +
          a +
          ". Taking back the second amount restores the first.",
        hint: "Subtract the second amount from the proposed total.",
      };
    case "sub":
      return {
        ask: "Put the removed amount back. What is " + z + " + " + b + "?",
        value: a,
        why:
          z +
          " + " +
          b +
          " = " +
          a +
          ". Adding back what you removed should restore the starting amount.",
        hint: "Add the difference to the smaller number.",
      };
    case "mul":
      return {
        ask:
          "Split the total into " +
          b +
          " equal groups. What is " +
          z +
          " ÷ " +
          b +
          "?",
        value: a,
        why:
          z +
          " ÷ " +
          b +
          " = " +
          a +
          ". Each group has the original number of items.",
        hint: "How many items fit in each group?",
      };
    case "div":
      return {
        ask: "Rebuild the original total. What is " + z + " × " + b + "?",
        value: a,
        why:
          z +
          " × " +
          b +
          " = " +
          a +
          ". The number of groups times their size gives the total. This works for part of a group too.",
        hint: "Multiply the proposed answer by the divisor.",
      };
    case "pct":
      return {
        ask: "Recover the whole. If " + a + "% is " + z + ", what is 100%?",
        value: b,
        why:
          "One per cent is " +
          z +
          " ÷ " +
          a +
          " = " +
          Number((b / 100).toFixed(6)) +
          ". Multiply by 100 to recover " +
          b +
          ".",
        hint: "Divide the part by the percentage number to find 1%, then scale to 100%.",
      };
    case "sq":
      return {
        ask: "Check using the neighbouring square. What is " + (a - 1) + "²?",
        value: (a - 1) ** 2,
        why:
          "Starting with " +
          (a - 1) +
          "² = " +
          (a - 1) ** 2 +
          ", add a row of " +
          (a - 1) +
          " and a column of " +
          a +
          " including the new corner. That gives " +
          z +
          ".",
        hint:
          "Multiply " +
          (a - 1) +
          " by itself. Then check the gap to the proposed square.",
      };
    case "root": {
      const floor = Math.floor(Math.sqrt(a)),
        mid = floor + 0.5,
        bound = mid * mid;
      return {
        ask:
          "The two closest whole candidates are " +
          floor +
          " and " +
          (floor + 1) +
          ". What area has a side length of " +
          mid +
          "?",
        value: bound,
        why:
          mid +
          "² = " +
          bound +
          ". The area " +
          a +
          " is " +
          (a < bound ? "below" : "above") +
          " that boundary, so the nearest whole side length is " +
          z +
          ".",
        hint:
          "Square the halfway length. You can use " +
          floor +
          "² + " +
          floor +
          " + 0.25.",
      };
    }
  }
}
export function situation(l: Lesson, q: Problem) {
  const { op, a, b } = q;
  const choice = Math.floor(seeded("context-" + key(q))() * 3);
  if (!choice) return application(l, q);
  const first = choice === 1;
  switch (op) {
    case "add":
      return first
        ? "A walk has two stages of " +
            a +
            " km and " +
            b +
            " km. How many kilometres is the full walk?"
        : "A shelf holds " +
            a +
            " books. You put another " +
            b +
            " beside them. How many books are there now?";
    case "sub":
      return first
        ? "A runner aims for " +
            a +
            " km this month and has covered " +
            b +
            " km. How many kilometres remain?"
        : "A theatre has " +
            a +
            " seats and " +
            b +
            " are booked. How many seats are free?";
    case "mul":
      return first
        ? "A printer produces " +
            a +
            " pages a minute for " +
            b +
            " minutes. How many pages does it print?"
        : "Each box holds " +
            a +
            " pencils. How many pencils fill " +
            b +
            " boxes?";
    case "div":
      return first
        ? "A " +
            a +
            " km route is split into " +
            b +
            " equal stages. How long is each stage in kilometres?"
        : "Share " +
            a +
            " litres equally between " +
            b +
            " tanks. How many litres go into each tank?";
    case "pct":
      return first
        ? "A jacket costs £" +
            b +
            ". The discount is " +
            a +
            "%. How many pounds do you save?"
        : "A tank holds " +
            b +
            " litres when full. It is " +
            a +
            "% full. How many litres are in it?";
    case "sq":
      return first
        ? "A square garden is " +
            a +
            " metres wide. How many square metres does it cover?"
        : "A display has " +
            a +
            " rows and the same number of lights in every row as there are rows. How many lights are there?";
    case "root":
      return first
        ? "A square courtyard covers " +
            a +
            " square metres. How wide is it to the nearest metre?"
        : "A square print covers " +
            a +
            " square centimetres. What is its height to the nearest centimetre?";
  }
}
