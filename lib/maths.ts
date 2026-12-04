export const operations = {
  add: "Addition",
  sub: "Subtraction",
  mul: "Multiplication",
  div: "Division",
  pct: "Percentages",
  sq: "Squares",
  root: "Square roots",
} as const;
export type Op = keyof typeof operations;
export const signs: Record<Op, string> = {
  add: "+",
  sub: "−",
  mul: "×",
  div: "÷",
  pct: "%",
  sq: "n²",
  root: "√",
};
export const levels = [
  "Foundations",
  "Building fluency",
  "Everyday fluency",
  "Stretch",
  "Advanced",
  "Expert",
];
export const modes = {
  placement: "Placement check",
  example: "Worked example",
  daily: "Daily workout",
  custom: "Custom drill",
  sprint: "Timed sprint",
  review: "Mistake review",
  coach: "Coached practice",
  duel: "Friend challenge",
  focus: "Match practice",
  tutor: "Adaptive tutor",
  memory: "Memory Lab",
  visual: "Visual lesson",
  guided: "Step-by-step coaching",
  reason: "Spot the mistake",
  lesson: "Lesson practice",
} as const;
export type Mode = keyof typeof modes;
export type Config = {
  level: number;
  ops: Op[];
  count: number;
  duration: number;
  lessonId?: string;
  focus?: Problem;
  visual?: import("./lesson-check").LessonCheck;
  guided?: import("./guide").Guided;
  reason?: import("./reasoning").ReasonRecord;
  scale?: number;
};
export type Problem = { op: Op; a: number; b: number };
export type Entry = {
  memory?: import("./memory").MemoryMark;
  q: Problem;
  level?: number;
  given: number | null;
  ms: number;
  hinted: boolean;
};
export type Session = {
  id: string;
  mode: Mode;
  cfg: Config;
  day: string;
  finished: number;
  elapsed: number;
  entries: Entry[];
  complete: boolean;
};
export const utcDay = (time = Date.now()) =>
  new Date(time).toISOString().slice(0, 10);
export const allowed = (level: number): Op[] =>
  level === 1
    ? ["add", "sub"]
    : level === 2
      ? ["add", "sub", "mul", "div"]
      : level === 3
        ? ["add", "sub", "mul", "div", "sq"]
        : level === 4
          ? ["add", "sub", "mul", "div", "pct", "sq"]
          : ["add", "sub", "mul", "div", "pct", "sq", "root"];
export const dailyConfig = (level: number): Config => ({
  level,
  ops: allowed(level),
  count: 12,
  duration: 60,
});
export function seeded(key: string) {
  let hash = 2166136261;
  for (const ch of key) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return () => {
    hash = (hash + 0x6d2b79f5) | 0;
    let n = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(list: T[], rng: () => number) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function randomProblem(op: Op, level: number, rng: () => number): Problem {
  const int = (lo: number, hi: number) =>
    lo + Math.floor(rng() * (hi - lo + 1));
  let a = 0,
    b = 0;
  if (op === "add" || op === "sub") {
    const low = [1, 10, 35, 100, 300, 1200][level - 1],
      high = [9, 34, 99, 299, 999, 7999][level - 1];
    a = int(low, high);
    b = int(low, high);
    if (op === "sub" && a === b) b = b === high ? b - 1 : b + 1;
    if (op === "sub" && a < b) [a, b] = [b, a];
  } else if (op === "mul" || op === "div") {
    a = int(
      [2, 2, 11, 20, 43, 104][level - 1],
      [5, 9, 19, 42, 99, 299][level - 1],
    );
    b = int([2, 2, 3, 7, 13, 23][level - 1], [5, 9, 9, 16, 35, 79][level - 1]);
    if (op === "div") a *= b;
  } else if (op === "pct") {
    const opts =
      level === 4
        ? [10, 25, 50, 75]
        : level === 5
          ? [5, 12.5, 15, 35, 60, 85]
          : [6.25, 17.5, 37.5, 62.5, 87.5];
    a = opts[int(0, opts.length - 1)];
    b =
      level === 6
        ? int(11, 49) * 16
        : int(level === 5 ? 13 : 2, level === 4 ? 12 : 49) *
          (a === 12.5 ? 8 : 4);
  } else if (op === "root") {
    const n = level === 6 ? int(51, 99) : int(11, 40);
    a = n * n + int(1, 2 * n);
  } else {
    a = int(
      [2, 2, 5, 13, 28, 101][level - 1],
      [5, 8, 12, 27, 79, 249][level - 1],
    );
  }
  return { op, a, b };
}
export function deck(cfg: Config, count: number, seed: string): Problem[] {
  const rng = seeded(seed);
  const out: Problem[] = [];
  const seen = new Set<string>();
  if (!cfg.ops.length) return out;
  while (out.length < count) {
    for (const op of shuffle(cfg.ops, rng)) {
      let q = randomProblem(op, cfg.level, rng);
      for (let tries = 0; tries < 20 && seen.has(key(q)); tries++)
        q = randomProblem(op, cfg.level, rng);
      seen.add(key(q));
      out.push(q);
      if (out.length === count) break;
    }
  }
  return out;
}
export const key = (q: Problem) => [q.op, q.a, q.b].join("/");
export function prompt(q: Problem) {
  if (q.op === "root") return "√" + q.a;
  return q.op === "sq"
    ? q.a + "²"
    : q.op === "pct"
      ? q.a + "% of " + q.b
      : q.a + " " + signs[q.op] + " " + q.b;
}
const tidy = (n: number) => Math.round(n * 100000) / 100000;
export function answer({ a, b, op }: Problem) {
  switch (op) {
    case "add":
      return a + b;
    case "sub":
      return a - b;
    case "mul":
      return a * b;
    case "div":
      return a / b;
    case "pct":
      return tidy((a * b) / 100);
    case "root":
      return Math.round(Math.sqrt(a));
    case "sq":
      return a * a;
  }
}
export function parseAnswer(text: string): number | null {
  const clean = text.trim();
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return null;
  const value = Number(clean);
  return Number.isFinite(value) && Math.abs(value) <= 1e9 ? value : null;
}
export const right = (e: Entry) =>
  e.given !== null && Math.abs(e.given - answer(e.q)) < 0.000001;
export const solo = (e: Entry) => right(e) && !e.hinted;
export type Method = { name: string; hint: string; steps: string[] };
export function method(q: Problem): Method {
  const { op, a, b } = q,
    result = answer(q);
  if (op === "add" || op === "sub") {
    const add = op === "add",
      sign = add ? " + " : " − ",
      nearest = 10 * Math.round(b / 10);
    if (nearest !== b && Math.abs(nearest - b) <= 2 && nearest > 0) {
      const diff = nearest - b,
        adjust = add ? -diff : diff,
        middle = add ? a + nearest : a - nearest;
      return {
        name: "Round and adjust",
        hint:
          "Round " +
          b +
          " to " +
          nearest +
          ". Which way will you need to adjust?",
        steps: [
          a + sign + nearest + " = " + middle,
          middle +
            (adjust < 0 ? " − " : " + ") +
            Math.abs(adjust) +
            " = " +
            result,
        ],
      };
    }
    if (b < 10) {
      const gap = add ? 10 - (a % 10) : a % 10;
      if (gap > 0 && gap < b) {
        const mid = add ? a + gap : a - gap;
        return {
          name: "Bridge a ten",
          hint: "Use part of " + b + " to reach the nearest ten first.",
          steps: [
            a + sign + gap + " = " + mid,
            mid + sign + (b - gap) + " = " + result,
          ],
        };
      }
      return {
        name: add ? "Count on" : "Count back",
        hint:
          "Start at " +
          a +
          " and count " +
          b +
          (b === 1 ? " step " : " steps ") +
          (add ? "up." : "back."),
        steps: [
          "Start at " + a + ". Each step changes the number by one.",
          Array.from({ length: b + 1 }, (_, i) => a + (add ? i : -i)).join(
            " → ",
          ),
        ],
      };
    }
    const tens = b - (b % 10),
      middle = add ? a + tens : a - tens;
    return {
      name: "Split by place value",
      hint:
        "Split " +
        b +
        " into " +
        tens +
        " and " +
        (b % 10) +
        ". Work with the tens first.",
      steps: [
        a + sign + tens + " = " + middle,
        middle + sign + (b % 10) + " = " + result,
      ],
    };
  }
  if (op === "mul") {
    if (b === 2)
      return {
        name: "Double it",
        hint: "Add " + a + " to itself.",
        steps: [a + " + " + a + " = " + result],
      };
    if (b % 2 === 0 && (a % 5 === 0 || a % 2 !== 0))
      return {
        name: "Double and halve",
        hint:
          "Double " + a + " and halve " + b + ". The product stays the same.",
        steps: [
          a + " × 2 = " + 2 * a + "; " + b + " ÷ 2 = " + b / 2,
          2 * a + " × " + b / 2 + " = " + result,
        ],
      };
    const anchor = b > 10 ? Math.floor(b / 10) * 10 : b >= 7 ? 10 : 5,
      diff = b - anchor;
    return {
      name: "Split a factor",
      hint:
        "Use " +
        anchor +
        " groups of " +
        a +
        (diff ? " and adjust by " + Math.abs(diff) + " more or fewer." : "."),
      steps: [
        a + " × " + anchor + " = " + a * anchor,
        ...(diff
          ? [
              a * anchor +
                (diff < 0 ? " − " : " + ") +
                a * Math.abs(diff) +
                " = " +
                result,
            ]
          : []),
      ],
    };
  }
  if (op === "div") {
    if (b === 2)
      return {
        name: "Halve it",
        hint: "Split " + a + " into two equal groups.",
        steps: [result + " + " + result + " = " + a, a + " ÷ 2 = " + result],
      };
    const anchor =
        result >= 10 ? Math.floor(result / 10) * 10 : result >= 5 ? 5 : 2,
      rem = a - b * anchor;
    return {
      name: "Build up in groups",
      hint:
        "Find " +
        anchor +
        " groups of " +
        b +
        " first. How many groups remain?",
      steps: [
        anchor + " × " + b + " = " + anchor * b,
        ...(rem
          ? [
              rem + " ÷ " + b + " = " + rem / b,
              anchor + " + " + rem / b + " = " + result,
            ]
          : [a + " ÷ " + b + " = " + result]),
      ],
    };
  }
  if (op === "root") {
    const n = Math.floor(Math.sqrt(a)),
      mid = n + 0.5;
    return {
      name: "Round a square root",
      hint: "Bracket the number with two known squares. Compare it to the square of their roots’ midpoint.",
      steps: [
        n + "² = " + n * n + ", " + (n + 1) + "² = " + (n + 1) ** 2,
        mid + "² = " + mid * mid,
        "√" + a + " to the nearest whole number = " + result,
      ],
    };
  }
  if (op === "sq") {
    const base = Math.round(a / 10) * 10 || 5,
      diff = a - base;
    if (!diff)
      return {
        name: "Square a round number",
        hint: "Multiply " + a + " by itself.",
        steps: [a + " × " + a + " = " + result],
      };
    return {
      name: "Use a nearby square",
      hint:
        "Use " +
        base +
        " as an anchor. Multiply two numbers equally spaced around " +
        a +
        ", then add the gap squared.",
      steps: [
        a +
          "² = " +
          base +
          " × " +
          (2 * a - base) +
          " + " +
          Math.abs(diff) +
          "²",
        base * (2 * a - base) + " + " + diff * diff + " = " + result,
      ],
    };
  }
  const fraction: Record<number, number> = {
    5: 20,
    10: 10,
    12.5: 8,
    20: 5,
    25: 4,
    50: 2,
  };
  if (fraction[a])
    return {
      name: "Turn it into a fraction",
      hint:
        a +
        "% is one part in " +
        fraction[a] +
        ". Divide the whole by " +
        fraction[a] +
        ".",
      steps: [
        a + "% = 1/" + fraction[a],
        b + " ÷ " + fraction[a] + " = " + result,
      ],
    };
  if (a === 75)
    return {
      name: "Use quarters",
      hint: "Find one quarter, then take three of them.",
      steps: [b + " ÷ 4 = " + b / 4, b / 4 + " × 3 = " + result],
    };
  const tens = Math.floor(a / 10),
    rest = a % 10;
  if (rest !== 0 && rest !== 5)
    return {
      name: "Use one per cent",
      hint: "Divide " + b + " by 100 to find 1%, then multiply by " + a + ".",
      steps: [
        "1% of " + b + " = " + tidy(b / 100),
        tidy(b / 100) + " × " + a + " = " + result,
      ],
    };
  return {
    name: "Build from 10%",
    hint:
      "Find 10% of " +
      b +
      ". Combine " +
      tens +
      " lots of 10%" +
      (rest ? " with another 5%." : "."),
    steps: [
      "10% of " + b + " = " + tidy(b / 10),
      tens +
        " × " +
        tidy(b / 10) +
        (rest ? " + " + tidy(b / 20) : "") +
        " = " +
        result,
    ],
  };
}
export const correctCount = (s: Session) => s.entries.filter(right).length;
export function reviewQueue(sessions: Session[], now = Date.now()) {
  const map = new Map<string, { q: Problem; stage: number; due: number }>();
  for (const s of [...sessions].sort((a, b) => a.finished - b.finished))
    for (const e of s.entries) {
      const k = key(e.q),
        old = map.get(k);
      if (!right(e) || e.hinted) {
        map.set(k, { q: e.q, stage: 0, due: s.finished });
      } else if (
        old &&
        (s.mode === "review" || s.mode === "tutor") &&
        old.due <= s.finished
      ) {
        if (old.stage === 2) map.delete(k);
        else
          map.set(k, {
            q: e.q,
            stage: old.stage + 1,
            due: s.finished + 86400000 * (old.stage === 0 ? 1 : 3),
          });
      }
    }
  return [...map.values()]
    .filter((x) => x.due <= now)
    .sort((a, b) => a.due - b.due)
    .map((x) => x.q);
}
export function dailyStreak(sessions: Session[], now = Date.now()) {
  const days = new Set(
    sessions
      .filter((s) => (s.mode === "daily" || s.mode === "tutor") && s.complete)
      .map((s) => s.day),
  );
  let n = 0,
    t = now;
  if (!days.has(utcDay(t))) t -= 86400000;
  while (days.has(utcDay(t))) {
    n++;
    t -= 86400000;
  }
  return n;
}
export function brief(sessions: Session[], focus?: Problem) {
  const lines = [
    "Be my NumberSense mental maths coach in ChatGPT. Use the Study mode approach. Teach one question at a time and wait for my attempt. Ask how I worked it out. Use a context I have chosen, or use neutral numbers and quantities.",
    "Notice where my reasoning changes direction. If I am stuck, give a small hint, explain the step that caused difficulty after I try, then let me solve a fresh problem unaided. If I can solve and explain a method, increase the challenge. End with one specific next step and a question to revisit tomorrow.",
    "If I share timing data, compare my own attempts at similar problems. Use errors and hints alongside timing to choose the next exercise. Ask whether I want to practise accuracy, reasoning or speed when the evidence is unclear.",
  ];
  if (focus)
    lines.push(
      "I am working on " +
        prompt(focus) +
        (focus.op === "root" ? " to the nearest whole number" : "") +
        ". Give me one small hint first and let me solve it.",
    );
  for (const s of sessions.slice(0, 3)) {
    const errors = s.entries.filter((e) => !right(e) || e.hinted).slice(0, 5);
    lines.push(
      modes[s.mode] +
        ", " +
        s.day +
        ", level " +
        s.cfg.level +
        ", " +
        correctCount(s) +
        "/" +
        s.entries.length +
        " correct, " +
        ((s.mode === "coach" || s.mode === "example") && !s.elapsed
          ? "time unrecorded"
          : Math.round(s.elapsed / 1000) + " seconds") +
        ", " +
        s.entries.filter((e) => e.hinted).length +
        " hint(s) used.",
    );
    const timedAnswers = s.entries
      .filter((e) => solo(e) && e.ms > 0)
      .sort((a, b) => b.ms - a.ms);
    if (timedAnswers.length > 1) {
      const longest = timedAnswers[0];
      lines.push(
        "Of my independently correct answers in this session, " +
          prompt(longest.q) +
          " took the longest (" +
          (longest.ms / 1000).toFixed(1) +
          " seconds).",
      );
    }
    if (errors.length)
      lines.push(
        "Review: " +
          errors
            .map(
              (e) =>
                prompt(e.q) +
                (e.q.op === "root" ? " to the nearest whole number" : "") +
                " (my answer " +
                (e.given ?? "skipped") +
                (e.hinted ? ", used a hint" : "") +
                ")",
            )
            .join(", ") +
          ".",
      );
  }
  if (!sessions.length && !focus)
    lines.push(
      "I have no recorded sessions yet. Start with a short, untimed baseline.",
    );
  return lines.join("\n");
}
