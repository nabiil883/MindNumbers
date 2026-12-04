import { answer, key, seeded, solo, type Problem, type Session } from "./maths";
import { lessonById, lessonDeck, type Lesson } from "./curriculum";
import {
  path,
  related,
  same,
  strategy,
  supported,
  submitted,
  type Move,
} from "./guide-maths";

export type Turn = {
  tries: string[];
  help: number;
  why?: boolean;
  shown: boolean;
};
export type Guided = {
  skill: string;
  source: Problem;
  course: boolean;
  recall: boolean;
  turns: Turn[];
};
export type Draft = Guided & {
  id: string;
  test: Problem;
  level: number;
  index: number;
  hint: boolean;
  input: string;
};
export type Launch = {
  q?: Problem;
  lesson?: Lesson;
  level?: number;
  review?: Session;
};
export const blank = (): Turn => ({ tries: [], help: 0, shown: false });
export function correct(m: Move, s: string) {
  const r = submitted(s);
  return (
    "value" in r &&
    (same(r.value, m.value) || !!m.alternatives?.includes(s.replace(/\s/g, "")))
  );
}
export const solved = (m: Move, t: Turn) =>
  t.shown || correct(m, t.tries.at(-1) ?? "");
export const first = (m: Move, t: Turn) =>
  !t.shown &&
  !t.why &&
  !t.help &&
  t.tries.length === 1 &&
  correct(m, t.tries[0]);
export function respond(m: Move, s: string, q: Problem) {
  const r = submitted(s);
  if ("error" in r) {
    if (r.mismatch && q.op === "div" && /[÷/]/.test(s))
      return "Check the equals sign. Moving units between numbers can preserve an addition, but division compares group sizes. Keep the divisor fixed, or multiply both numbers by the same non-zero factor.";
    return r.error;
  }
  if (correct(m, s)) return "That works. " + m.why;
  const trap = m.traps.find(([x]) => same(x, r.value));
  if (trap) return trap[1] + " " + m.hint;
  if (same(r.value, answer(q)))
    return (
      "You have the final answer. This question asks for just one part. " +
      m.hint
    );
  if (q.op === "div" && m.value === answer(q))
    return (
      "Check by multiplying. " +
      Number(r.value.toFixed(6)) +
      " × " +
      q.b +
      " gives " +
      Number((r.value * q.b).toFixed(6)) +
      ". It needs to give " +
      q.a +
      ". Keep the group size fixed."
    );
  if (m.value * r.value < 0) return "Check the sign. " + m.hint;
  if (
    m.value !== 0 &&
    (same(r.value, 10 * m.value) || same(r.value * 10, m.value))
  )
    return (
      "Check the place value. Your result is off by a factor of ten. " + m.hint
    );
  return (
    "That gives " +
    Number(r.value.toFixed(7)) +
    ", which is " +
    (r.value > m.value ? "too high. " : "too low. ") +
    m.hint
  );
}
const fact = (q: Problem) =>
  ["add", "mul"].includes(q.op) && q.a > q.b
    ? key({ ...q, a: q.b, b: q.a })
    : key(q);
function choose(pool: Problem[], history: Session[], avoid: Problem[]) {
  const skip = new Set(avoid.map(fact));
  const recent = new Map<string, number>();
  for (const s of history.slice(0, 60)) {
    for (const q of [
      ...s.entries.map((e) => e.q),
      ...(s.cfg.guided ? [s.cfg.guided.source] : []),
    ])
      recent.set(fact(q), Math.max(s.finished, recent.get(fact(q)) ?? 0));
  }
  return pool
    .filter((q) => !skip.has(fact(q)))
    .sort((a, b) => (recent.get(fact(a)) ?? 0) - (recent.get(fact(b)) ?? 0))[0];
}
function neighbours(q: Problem, id: string) {
  const { op, a, b } = q,
    r = seeded(id),
    pool: Problem[] = [];
  for (let n = 1; n <= 32; n++) {
    for (const d of [n, -n]) {
      if (op === "div") {
        pool.push(
          { op, a: a + b * d, b },
          { op, a: (a * (b + d)) / b, b: b + d },
          { op, a: a + 2 * d, b },
        );
      } else if (op === "pct")
        pool.push({ op, a, b: b + 4 * d }, { op, a, b: b + 20 * d });
      else if (op === "root")
        pool.push(
          { op, a: a + d, b: 0 },
          { op, a: (Math.floor(Math.sqrt(a)) + d) ** 2, b: 0 },
        );
      else if (op === "sq")
        pool.push({ op, a: a + 10 * d, b: 0 }, { op, a: a + d, b: 0 });
      else
        pool.push(
          { op, a: a + d, b },
          { op, a, b: b + d },
          { op, a: a + d, b: b + d },
          { op, a: a + d, b: b - d },
        );
    }
  }
  const good = pool.filter(
    (p) =>
      supported(p) &&
      fact(p) !== fact(q) &&
      answer(p) !== answer(q) &&
      strategy(p) === strategy(q),
  );
  const close = good.slice(0, 18);
  for (let i = close.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [close[i], close[j]] = [close[j], close[i]];
  }
  return close.length
    ? close
    : pool.filter((p) => supported(p) && answer(p) !== answer(q));
}
export function begin(
  request: Launch,
  history: Session[],
  level: number,
  id: string,
): Draft {
  const prev = request.review?.cfg.guided;
  const course = !!request.lesson || !!prev?.course;
  const l =
    request.lesson ?? (prev?.course ? lessonById(prev.skill) : undefined);
  const pool = l ? lessonDeck(l, 32, id) : [];
  const source = prev?.source ?? request.q ?? choose(pool, history, [])!;
  const skill = l?.id ?? strategy(source);
  const avoid = [source, ...(request.review?.entries.map((e) => e.q) ?? [])];
  const nearby = course ? pool : neighbours(source, id);
  const list =
    nearby.length >= 2
      ? nearby
      : [...nearby, ...lessonDeck(related(skill), 12, id)];
  const test = choose(list, history, avoid) ?? choose(list, history, [source]);
  if (!test) throw Error("Could not find a fresh example.");
  const recall = !!prev;
  return {
    id,
    course,
    skill,
    source,
    recall,
    test,
    level: l?.level ?? request.review?.cfg.level ?? request.level ?? level,
    index: 0,
    turns: recall ? [] : path(skill, source).map(blank),
    hint: false,
    input: "",
  };
}
export function makeSession(
  d: Draft,
  given: number | null,
  ms: number,
  now: number,
): Session {
  const {
    skill,
    source,
    course,
    recall,
    turns,
    test: q,
    level,
    hint: hinted,
    id,
  } = d;
  return {
    id,
    mode: "guided",
    day: new Date(now).toISOString().slice(0, 10),
    finished: now,
    elapsed: ms,
    complete: true,
    cfg: {
      level,
      scale: 2,
      count: 1,
      duration: 0,
      ops: [q.op],
      guided: { skill, source, course, recall, turns },
    },
    entries: [{ q, given, hinted, ms, level }],
  };
}
export const guideKey = (g: Guided) =>
  g.course ? "course/" + g.skill : "own/" + fact(g.source);
export function reviews(history: Session[]) {
  const map = new Map<
    string,
    { last: Session; due: number; passed: boolean }
  >();
  for (const s of history
    .filter((x) => x.cfg.guided)
    .sort((a, b) => a.finished - b.finished)) {
    const g = s.cfg.guided!,
      k = guideKey(g),
      old = map.get(k),
      ok = solo(s.entries[0]);
    const passed = !!(ok && g.recall && old && s.finished >= old.due);
    if (old && ok && !passed) continue;
    map.set(k, {
      last: s,
      due: passed ? Infinity : s.finished + 86400000,
      passed,
    });
  }
  return [...map.values()].sort((a, b) => a.due - b.due);
}
export function missed(history: Session[]) {
  const seen = new Set<string>(),
    items = [];
  for (const s of history)
    for (const e of [...s.entries].reverse()) {
      const k = fact(e.q);
      if (seen.has(k)) continue;
      seen.add(k);
      if (!solo(e) && supported(e.q))
        items.push({ e, level: e.level ?? s.cfg.level });
      if (items.length === 6) return items;
    }
  return items;
}
