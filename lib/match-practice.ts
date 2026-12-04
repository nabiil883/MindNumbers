import {
  deck,
  key,
  method,
  prompt,
  right,
  solo,
  type Entry,
  type Problem,
  type Session,
} from "./maths";
import type { MatchView } from "./arena-model";

const skill = (q: Problem) => q.op + "/" + method(q).name;
export const focusId = (level: number, q: Problem) => level + "/" + skill(q);

// Prefer a repeated difficulty to an isolated slip. Running out of time
// gives no evidence about accuracy, so keep that separate from errors.
export function matchFocus(match: MatchView) {
  if (match.theirScore === null || !match.review) return null;
  const entries = match.review;
  const questions =
    match.comparison?.map((r) => r.question) ?? entries.map((e) => e.q);
  if (!questions.length) return null;
  const misses = entries.filter((e) => !right(e));
  const count = (e: Entry) =>
    misses.filter((m) => skill(m.q) === skill(e.q)).length;
  const missed = [...misses].sort(
    (a, b) =>
      count(b) - count(a) ||
      Number(a.given === null) - Number(b.given === null),
  )[0];
  const slow = [...entries].sort((a, b) => b.ms - a.ms)[0];
  const q = missed?.q ?? questions[entries.length] ?? slow.q;
  const reason = missed
    ? count(missed) > 1
      ? "You missed or skipped " +
        count(missed) +
        " questions that use this method, including " +
        prompt(q) +
        "."
      : "You " +
        (missed.given === null ? "skipped " : "missed ") +
        prompt(q) +
        "."
    : entries.length < questions.length
      ? "Time ran out before you finished " +
        prompt(q) +
        ". Try the same skill without a countdown."
      : slow.ms > 0
        ? "All correct. Your longest recorded time was " +
          (slow.ms / 1000).toFixed(1) +
          "s on " +
          prompt(q) +
          "."
        : "All correct. Try the method behind " +
          prompt(q) +
          " with different numbers.";
  return { q, questions, reason };
}

export function relatedLesson(q: Problem) {
  switch (method(q).name) {
    case "Bridge a ten":
      return q.op === "add" ? "bridge" : undefined;
    case "Round and adjust":
      return q.op === "sub" && q.b % 10 >= 8 ? "round" : undefined;
    case "Split by place value":
      return q.op === "add" ? "place" : undefined;
    case "Split a factor":
      return q.b >= 10 ? "split-large" : "anchor";
    case "Round a square root":
      return "root";
    case "Use quarters":
      return "quarters";
    case "Turn it into a fraction":
      if (q.a === 12.5) return "eighth";
      if (q.a === 25 || q.a === 50) return "quarters";
      return "percent-parts";
    case "Build from 10%":
    case "Use one per cent":
      return "percent-parts";
    default:
      return undefined;
  }
}

// Keep the race questions out, prefer the same technique and vary the
// numbers on later checks. Small square tables can exhaust a whole band.
export function focusDeck(
  level: number,
  q: Problem,
  exclude: Problem[],
  recent: Problem[],
  seed: string,
) {
  const fact = (p: Problem) =>
    (p.op === "add" || p.op === "mul") && p.a > p.b
      ? key({ ...p, a: p.b, b: p.a })
      : key(p);
  const blocked = new Set([q, ...exclude].map(fact));
  const seen = new Set(recent.map(fact));
  const pool = deck({ level, ops: [q.op], count: 5, duration: 0 }, 160, seed);
  if (q.op === "sq") {
    for (let d = 1; d <= 15; d++) {
      for (const a of [q.a + d, q.a - d])
        if (a >= 2) pool.push({ op: "sq", a, b: 0 });
    }
  }
  // Keep the ordering that best demonstrates the method when both
  // 7 + 5 and 5 + 7 occur. They count as a single fact.
  const target = skill(q);
  const candidates = pool
    .filter((p) => !blocked.has(fact(p)))
    .map((p) => ({
      p,
      rank:
        (skill(p) === target ? 0 : 4) +
        (seen.has(fact(p)) ? 2 : 0) +
        (q.op === "pct" && p.a !== q.a ? 1 : 0),
    }));
  const selected: Problem[] = [];
  for (const { p } of candidates.sort((a, b) => a.rank - b.rank)) {
    if (blocked.has(fact(p))) continue;
    blocked.add(fact(p));
    selected.push(p);
    if (selected.length === 5) break;
  }
  return selected;
}

const gaps = [1, 3, 7, 14];
export type Recall = {
  q: Problem;
  level: number;
  due: number;
  stage: number;
  score: number;
};
export function focusSchedule(history: Session[]) {
  const schedule = new Map<string, Recall>();
  const rounds = history
    .filter(
      (s) =>
        s.mode === "focus" &&
        s.cfg.focus &&
        s.complete &&
        s.entries.length === 5,
    )
    .sort((a, b) => a.finished - b.finished);
  for (const s of rounds) {
    const q = s.cfg.focus!;
    const level = s.cfg.level;
    const id = focusId(level, q);
    const previous = schedule.get(id);
    const score = s.entries.filter(solo).length;
    // Early practice cannot count as successful delayed recall.
    if (score >= 4 && previous && s.finished < previous.due) continue;
    const stage = score < 4 ? 0 : previous ? previous.stage + 1 : 0;
    const due =
      stage >= gaps.length ? Infinity : s.finished + gaps[stage] * 86400000;
    schedule.set(id, { q, level, due, stage, score });
  }
  return schedule;
}
