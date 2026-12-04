import {
  allowed,
  answer,
  deck,
  key,
  method,
  operations,
  reviewQueue,
  right,
  solo,
  utcDay,
  type Entry,
  type Op,
  type Problem,
  type Session,
} from "./maths";
import { historyAt } from "./progression";
import { pace, seconds } from "./study-plan";

export const tutorSize = 8;
const day = 86400000;
const skill = (q: Problem) => q.op + "/" + method(q).name;
const fact = (q: Problem) =>
  (q.op === "add" || q.op === "mul") && q.a > q.b
    ? key({ ...q, a: q.b, b: q.a })
    : key(q);
type Sample = Entry & { day: string; finished: number };
function samples(history: Session[], level: number): Sample[] {
  return history
    .filter((s) => s.mode !== "example")
    .sort((a, b) => b.finished - a.finished)
    .flatMap((s) =>
      s.entries
        .filter(
          (e) =>
            (e.level ?? s.cfg.level) === level &&
            allowed(level).includes(e.q.op),
        )
        .reverse()
        .map((e) => ({ ...e, day: s.day, finished: s.finished })),
    );
}

export function skillMap(history: Session[], level: number) {
  const groups = new Map<string, Sample[]>();
  for (const e of samples(history, level)) {
    const id = skill(e.q);
    const group = groups.get(id) ?? [];
    if (group.length < 10) group.push(e);
    groups.set(id, group);
  }
  return [...groups.values()]
    .map((group) => {
      const independent = group.filter(solo);
      const days = new Set(independent.map((e) => e.day)).size;
      const unique = new Set(independent.map((e) => fact(e.q))).size;
      const score = independent.length;
      const state =
        score / group.length < 0.8
          ? "Needs practice"
          : days >= 3 && unique >= 5
            ? "Consistent"
            : days >= 2
              ? "Recalled"
              : "Building";
      return {
        q: group[0].q,
        total: group.length,
        score,
        days,
        state,
        ms: pace(group),
      };
    })
    .sort((a, b) => a.score / a.total - b.score / b.total);
}

export function weekReport(history: Session[], level: number, now: number) {
  const all = samples(history, level);
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = utcDay(now - (13 - i) * day);
    const entries = all.filter((e) => e.day === date);
    return { date, entries, score: entries.filter(solo).length };
  });
  const summary = (list: typeof days) => {
    const entries = list.flatMap((d) => d.entries);
    return {
      total: entries.length,
      score: entries.filter(solo).length,
      ms: pace(entries),
      active: list.filter((d) => d.entries.length).length,
    };
  };
  return {
    days: days.slice(7),
    current: summary(days.slice(7)),
    previous: summary(days.slice(0, 7)),
  };
}

export type TutorPlan = {
  title: string;
  reason: string;
  target?: Problem;
  recall?: boolean;
};
export function tutorPlan(
  history: Session[],
  level: number,
  now: number,
): TutorPlan {
  const pool = samples(history, level);
  const due = reviewQueue(historyAt(history, level), now).find(
    (q) =>
      allowed(level).includes(q.op) && pool.some((e) => key(e.q) === key(q)),
  );
  if (due)
    return {
      title: "Try one from memory",
      target: due,
      recall: true,
      reason:
        "Revisit a question from your " +
        operations[due.op].toLowerCase() +
        " practice. Try it without a hint, then use the idea with fresh numbers.",
    };
  const weak = skillMap(history, level).find(
    (g) => g.state === "Needs practice" && g.total >= 2,
  );
  if (weak)
    return {
      title: method(weak.q).name,
      target: weak.q,
      reason:
        "You solved " +
        weak.score +
        " of your last " +
        weak.total +
        " questions of this kind without help. Let’s work through one together.",
    };
  const revisit = pool.find(
    (e) =>
      solo(e) &&
      now - e.finished >= day &&
      !pool.some((r) => skill(r.q) === skill(e.q) && now - r.finished < day),
  );
  if (revisit)
    return {
      title: "Can you still do it?",
      target: revisit.q,
      reason:
        "You used " +
        operations[revisit.q.op].toLowerCase() +
        " on an earlier day. Try a fresh example from memory, then apply it to an everyday problem.",
    };
  for (const op of allowed(level)) {
    const timed = pool
      .filter((e) => e.q.op === op && solo(e) && e.ms > 0)
      .slice(0, 6);
    if (timed.length < 4) continue;
    const baseline = pace(timed.slice(1))!;
    if (timed[0].ms > 1.6 * baseline)
      return {
        title: "Find a smoother method",
        target: timed[0].q,
        reason:
          "Your last timed, independent " +
          operations[op].toLowerCase() +
          " answer took " +
          seconds(timed[0].ms) +
          ". Your recent median was " +
          seconds(baseline) +
          ". Try another at your own pace.",
      };
  }
  return {
    title: pool.length ? "Stretch your range" : "Find your rhythm",
    reason: pool.length
      ? "Mix familiar skills with a new challenge. Two independent answers can unlock a harder question."
      : "Start at your chosen level. Each answer shapes the next question, with hints whenever you need them.",
  };
}

export type Turn = { q: Problem; level: number; reason: string };
const floorFor = (op: Op) =>
  [1, 2, 3, 4, 5, 6].find((n) => allowed(n).includes(op))!;
function fresh(
  level: number,
  op: Op,
  seed: string,
  used: Problem[],
  past: Problem[],
  like?: Problem,
  easier = false,
) {
  const blocked = new Set(used.map(fact)),
    seen = new Set(past.map(fact));
  const pool = deck({ level, ops: [op], count: 1, duration: 0 }, 64, seed);
  // The smallest square table has only eight facts.
  if (op === "sq" && level === 3)
    for (let a = 13; a < 19; a++) pool.push({ op, a, b: 0 });
  const rank = (q: Problem) =>
    (blocked.has(fact(q)) ? 1000 : 0) +
    (seen.has(fact(q)) ? 4 : 0) +
    (like && skill(q) !== skill(like) ? 8 : 0) +
    (easier ? Math.log10(1 + q.a + q.b) : 0);
  return pool
    .map((q) => ({ q, rank: rank(q) }))
    .sort((a, b) => a.rank - b.rank)[0].q;
}
export function tutorTurn(
  base: number,
  history: Session[],
  entries: Entry[],
  seed: string,
  target?: Problem,
  recall = false,
): Turn {
  const previous = samples(history, base).slice(0, 80);
  const past = previous.map((e) => e.q);
  const used = entries.map((e) => e.q);
  const n = entries.length,
    last = entries.at(-1),
    prior = entries.at(-2);
  const mix = (band: number) => {
    const ops = allowed(band);
    const weight = (op: Op) =>
      entries.filter((e) => e.q.op === op).length * 20 +
      previous.slice(0, 12).filter((e) => e.q.op === op).length;
    return [...ops].sort((a, b) => weight(a) - weight(b))[0];
  };
  const pick = (
    level: number,
    op: Op,
    reason: string,
    like?: Problem,
    easier = false,
  ): Turn => ({
    q: fresh(level, op, seed + "-" + n, used, past, like, easier),
    level,
    reason,
  });
  if (!last) {
    if (recall && target)
      return {
        q: target,
        level: base,
        reason: "Recall · Try this one again before opening a hint.",
      };
    return pick(
      base,
      target?.op ?? mix(base),
      target
        ? "Warm-up · Try this skill with different numbers."
        : "Warm-up · Take your time. Your answer guides what comes next.",
      target,
    );
  }
  const band = last.level ?? base;
  const low = Math.max(1, base - 1),
    high = Math.min(6, base + 1);
  if (!solo(last)) {
    const repeat = !!prior && !solo(prior);
    const level = repeat ? Math.max(low, band - 1, floorFor(last.q.op)) : band;
    return pick(
      level,
      last.q.op,
      level < band
        ? "Smaller numbers · Let’s rebuild this skill one step at a time."
        : last.hinted && right(last)
          ? "Fade the hint · Try the same skill on your own."
          : "Try again · New numbers, with a guided first step if you need it.",
      last.q,
      repeat,
    );
  }
  // Leave two intervening turns before checking an earlier miss. A
  // successful delayed attempt retires it for the rest of this round.
  const earlier = entries
    .slice(0, -2)
    .map((e, i) => ({ e, i }))
    .reverse()
    .find(
      ({ e, i }) =>
        !solo(e) &&
        !entries.slice(i + 3).some((r) => r.q.op === e.q.op && solo(r)),
    )?.e;
  if (earlier)
    return pick(
      earlier.level ?? base,
      earlier.q.op,
      "Recall · Come back to an earlier difficulty with fresh numbers.",
      earlier.q,
    );
  const times = [
    ...entries
      .slice(0, -1)
      .reverse()
      .filter((e) => e.level === band),
    ...samples(history, band),
  ]
    .filter((e) => e.q.op === last.q.op && solo(e) && e.ms > 0)
    .slice(0, 8);
  if (
    times.length >= 3 &&
    last.ms > 1.6 * pace(times)! &&
    prior?.q.op !== last.q.op
  )
    return pick(
      band,
      last.q.op,
      "Accuracy first · That took longer than usual. Try another without a clock.",
      last.q,
    );
  const pair = prior && solo(prior) && prior.level === band;
  const level = pair ? Math.min(high, band + 1) : band;
  if (n === tutorSize - 1) {
    const apply = target ?? entries.find((e) => !solo(e))?.q ?? last.q;
    return pick(
      Math.max(level, floorFor(apply.op)),
      apply.op,
      "Apply it · Use what you have practised in an everyday situation.",
      apply,
    );
  }
  if (level > band)
    return pick(
      level,
      target?.op ?? mix(level),
      "Stretch · Two correct without hints. Try Level " +
        level +
        " for this round.",
      target,
    );
  if (target && n % 3 !== 2 && allowed(level).includes(target.op))
    return pick(
      level,
      target.op,
      "Build fluency · Try your chosen skill again.",
      target,
    );
  return pick(
    level,
    mix(level),
    level === 6 && pair
      ? "Expert mix · Switch methods while keeping your accuracy."
      : "Mix it up · Choose a method for a different calculation.",
  );
}

export function everyday(q: Problem) {
  const { a, b } = q;
  switch (q.op) {
    case "add":
      return (
        "A library lends " +
        a +
        " books in the morning and " +
        b +
        " later. How many books did it lend altogether?"
      );
    case "sub":
      return (
        "A venue has " +
        a +
        " seats. If " +
        b +
        " are booked, how many are still available?"
      );
    case "mul":
      return (
        "A printer makes " +
        a +
        " labels per sheet. How many labels are on " +
        b +
        " full sheets?"
      );
    case "div":
      return (
        "A team packs " +
        a +
        " items equally into " +
        b +
        " boxes. How many go in each box?"
      );
    case "pct":
      return (
        "A shop takes " +
        a +
        "% off a price of " +
        b +
        ". How much do you save? Enter the discount amount."
      );
    case "sq":
      return (
        "A square floor has " +
        a +
        " tiles along each side. How many tiles cover it?"
      );
    case "root":
      return (
        "A square garden covers " +
        a +
        " square metres. How long is one side, to the nearest whole metre?"
      );
  }
}

export function scaffold(q: Problem) {
  const { a, b, op } = q;
  const step = (ask: string, value: number, why: string, link: string) => ({
    ask,
    value,
    why,
    link,
  });
  if (op === "add" || op === "sub") {
    const add = op === "add",
      sign = add ? 1 : -1,
      rounded = 10 * Math.round(b / 10);
    if (method(q).name === "Round and adjust")
      return step(
        "Replace " +
          b +
          " with " +
          rounded +
          ". What is " +
          a +
          (add ? " + " : " − ") +
          rounded +
          "?",
        a + sign * rounded,
        "Rounding changes the calculation. Undo the extra amount to keep the original result.",
        "Now adjust by " +
          Math.abs(rounded - b) +
          ". Should the answer go up or down?",
      );
    if (method(q).name === "Bridge a ten") {
      const gap = add ? 10 - (a % 10) : a % 10;
      return step(
        "Starting at " +
          a +
          ", how much of " +
          b +
          " do you need to " +
          (add ? "add" : "subtract") +
          " to reach " +
          (a + sign * gap) +
          "?",
        gap,
        "Splitting the second number keeps the total change the same. Reaching a ten makes the remaining step easier.",
        "You have " +
          (b - gap) +
          " left to " +
          (add ? "add" : "subtract") +
          ".",
      );
    }
    if (b >= 10)
      return step(
        "How many whole tens are in " + b + "?",
        Math.floor(b / 10),
        "Tens and units can be handled separately because together they make the original number.",
        "Move by those tens, then by " + (b % 10) + " units.",
      );
    const moves = Math.max(1, Math.floor(b / 2));
    return step(
      "Start at " +
        a +
        ". Where do you land after " +
        moves +
        (moves === 1 ? " step " : " steps ") +
        (add ? "forward?" : "back?"),
      a + sign * moves,
      "Count each move once. The starting number is where you begin, before you make any moves.",
      b === moves
        ? "That was the only move."
        : "You still have " +
            (b - moves) +
            " to " +
            (add ? "add." : "subtract."),
    );
  }
  if (op === "div") {
    const quotient = a / b;
    const groups =
      quotient >= 10 ? Math.floor(quotient / 10) * 10 : quotient >= 5 ? 5 : 2;
    return step(
      "How many items are in " + groups + " groups of " + b + "?",
      groups * b,
      "Division asks how many equal groups fit. Keep the group size fixed as you split the total into easier multiples.",
      groups === quotient
        ? "Those groups use the whole total. How many groups did you count?"
        : "That leaves " +
            (a - groups * b) +
            ". How many more groups of " +
            b +
            " fit? Add them to the first " +
            groups +
            ".",
    );
  }
  if (op === "mul") {
    if (method(q).name === "Double and halve")
      return step(
        "What is half of " + b + "?",
        b / 2,
        "Doubling the size of each group and halving the number of groups keeps the total unchanged.",
        "Now multiply by twice " + a + ".",
      );
    const anchor =
      b === 2 ? 1 : b > 10 ? Math.floor(b / 10) * 10 : b >= 7 ? 10 : 5;
    return step(
      "What is " + anchor + " × " + a + "?",
      anchor * a,
      "Split the multiplier into familiar groups. Adding or removing whole groups keeps the calculation exact.",
      b === anchor
        ? "That covers all the groups."
        : (b > anchor ? "Add " : "Remove ") +
            Math.abs(b - anchor) +
            (Math.abs(b - anchor) === 1 ? " group of " : " groups of ") +
            a +
            ".",
    );
  }
  if (op === "pct")
    return step(
      "What is 1% of " + b + "?",
      b / 100,
      "One per cent means one hundredth. Scaling that part gives any percentage of the same whole.",
      "Multiply that part by " + a + ", or combine familiar fractions.",
    );
  if (op === "sq")
    return step(
      "Which multiple of ten is nearest to " + a + "? Round a halfway case up.",
      Math.round(a / 10) * 10,
      "A square counts equal rows of equal length. A nearby multiple of ten gives an easy product to adjust.",
      "Multiply that round number by " +
        a +
        ", then adjust for the extra or missing rows.",
    );
  const low = Math.floor(Math.sqrt(a));
  return step(
    "Which whole number squared sits just below " + a + "?",
    low,
    "The halfway point between two possible side lengths decides which is closer. Compare the area with the square of that halfway point.",
    "Compare the area with " + (low + 0.5) + " squared.",
  );
}

export function feedback(e: Entry) {
  const { q, given } = e,
    correct = answer(q);
  if (solo(e))
    return "You solved this independently. Can you explain why your method works?";
  if (right(e))
    return "Correct with support. Try the next one before reaching for a hint.";
  if (given === null)
    return "Start with the first line below. Cover the rest and see if you can finish.";
  if (q.op === "pct" && Math.abs(q.b - correct - given) < 0.000001)
    return "That is the amount left after taking the percentage off. The question asks for the part itself.";
  if (q.op === "sq" && given === 2 * q.a)
    return "That is double the number. Squaring means multiplying the number by itself.";
  if (q.op === "div") {
    const gap = (10 - (q.a % 10)) % 10;
    if (
      gap &&
      q.b > gap &&
      Math.abs((q.a + gap) / (q.b - gap) - given) < 0.000001
    )
      return (
        "Moving the same amount from one number to the other preserves a sum, but it changes a division. Keep groups of " +
        q.b +
        " and split " +
        q.a +
        " into multiples of " +
        q.b +
        "."
      );
  }
  if (q.op === "div" && given * q.b !== q.a)
    return (
      "Check by multiplying back. " +
      given +
      " × " +
      q.b +
      " gives " +
      given * q.b +
      ", and the total needs to be " +
      q.a +
      "."
    );
  if (
    (q.op === "add" || q.op === "sub") &&
    method(q).name === "Round and adjust"
  ) {
    const middle = q.a + (q.op === "add" ? 1 : -1) * 10 * Math.round(q.b / 10);
    if (given === middle)
      return "That matches the rounded calculation. There is one adjustment left.";
    if (given === 2 * middle - correct)
      return "Your adjustment went the other way. Check whether rounding made your first result too large or too small.";
  }
  if (Math.abs(given - correct) === 1)
    return "You were one away. Check the last step and count each move once.";
  return (
    "Your answer is " +
    Math.abs(Number((given - correct).toFixed(6))) +
    (given > correct ? " above" : " below") +
    " the result. Compare your first step with the method below."
  );
}
