import { lessonById, lessonDeck, lessons, type Lesson } from "./curriculum";
import {
  answer,
  key,
  prompt,
  seeded,
  solo,
  utcDay,
  type Problem,
  type Session,
} from "./maths";

export type ReasonRecord = {
  lesson: string;
  source: Problem;
  wrong: number;
  picked: number;
  repair: number | null;
  helped: boolean;
  reflection?: string;
  choice: number;
};
export type Claim = { label: string; value: number; slip: number; why: string };
const claim = (
  label: string,
  value: number,
  slip: number,
  why: string,
): Claim => ({ label, value, slip, why });

// Each line stands on its own. Exactly one displayed value changes, so a
// mistake never turns a later, otherwise valid statement into a second error.
export function claims(id: string, q: Problem): Claim[] {
  const { a, b } = q,
    result = answer(q);
  const total = (slip: number, why: string) =>
    claim(
      prompt(q) +
        (q.op === "root" ? " rounded to the nearest whole number" : ""),
      result,
      slip,
      why,
    );
  switch (id) {
    case "bridge": {
      const gap = 10 - a,
        left = b - gap;
      return [
        claim(
          "Units needed to take " + a + " to 10",
          gap,
          gap + 1,
          "Subtract the starting number from ten to find the gap.",
        ),
        claim(
          "Amount left from " + b + " after filling the ten",
          left,
          b,
          "The units that filled the ten have already been used. Take them out of the second number.",
        ),
        total(
          10 + b,
          "Add only what is left to the full ten. Adding the whole second number counts the moved units twice.",
        ),
      ];
    }
    case "near-double": {
      const extra = b - a;
      return [
        claim(
          "Double " + a,
          2 * a,
          2 * a + 1,
          "A double uses the same number twice.",
        ),
        claim(
          "How much larger " + b + " is than " + a,
          extra,
          extra + 1,
          "Count the jumps between the two numbers. The starting point is zero jumps.",
        ),
        total(
          2 * a,
          "Start with the smaller double, then add the difference between the two numbers.",
        ),
      ];
    }
    case "place": {
      const t = b - (b % 10);
      return [
        claim(
          "Value of the tens in " + b,
          t,
          t / 10,
          "The tens digit counts groups of ten. Multiply it by ten to get its value.",
        ),
        claim(
          a + " plus just the tens from " + b,
          a + t,
          a + t / 10,
          "Add the full value of the tens first.",
        ),
        total(a + t, "The units still need to be added after the tens."),
      ];
    }
    case "round": {
      const up = Math.ceil(b / 10) * 10,
        d = up - b;
      return [
        claim(
          "Next multiple of ten above " + b,
          up,
          up - 10,
          "Go up to the next whole ten.",
        ),
        claim(
          "Extra amount subtracted if you subtract " + up + " instead",
          d,
          10 - d,
          "Find the distance from the original number to the rounded one.",
        ),
        total(
          a - up - d,
          "Subtracting the rounded number takes away too much. Add the extra amount back.",
        ),
      ];
    }
    case "count-up": {
      const m = Math.floor(b / 10) * 10 + 10;
      return [
        claim(
          "Distance from " + b + " to " + m,
          m - b,
          m - b + 1,
          "Count the jumps, excluding the starting number.",
        ),
        claim(
          "Distance from " + m + " to " + a,
          a - m,
          a - m - 1,
          "Subtract the starting point of this jump from its end.",
        ),
        total(
          a - m,
          "Join both jumps. The distance starts at the smaller number, before the round ten.",
        ),
      ];
    }
    case "divide":
      return [
        claim(
          "Dividend after halving both numbers once",
          a / 2,
          a / 4,
          "The dividend is the number being divided. Halve it once.",
        ),
        claim(
          "Divisor after halving both numbers once",
          b / 2,
          b,
          "Scale both numbers by the same factor to preserve their ratio.",
        ),
        total(
          result / 2,
          "Halving just the dividend halves the quotient. Halve both numbers, then check by multiplying back.",
        ),
      ];
    case "anchor":
      return [
        claim(
          "Ten groups of " + a,
          10 * a,
          100 * a,
          "Multiplying by ten shifts each digit one place.",
        ),
        claim(
          "Number of groups to " +
            (b < 10 ? "remove from" : "add to") +
            " ten to make " +
            b,
          Math.abs(10 - b),
          Math.abs(10 - b) + 1,
          "Measure the gap between the multiplier and ten.",
        ),
        total(
          a * (20 - b),
          b < 10
            ? "Ten groups are too many. Subtract the surplus groups."
            : "Ten groups are too few. Add the missing groups.",
        ),
      ];
    case "times-five":
      return [
        claim(
          "Ten times " + a,
          10 * a,
          10 * a + 10,
          "Use ten copies of the original number.",
        ),
        claim(
          "Number of equal parts to split ten groups into to get five per part",
          2,
          5,
          "Two groups of five make ten.",
        ),
        total(
          10 * a,
          "Five copies are half of ten copies. Halve the ten-times product.",
        ),
      ];
    case "quarters":
      return [
        claim(
          "One quarter of " + b,
          b / 4,
          b / 2,
          "A whole contains four equal quarters.",
        ),
        claim(
          "Number of quarters in " + a + "%",
          a / 25,
          4 - a / 25,
          "Each quarter accounts for 25 percentage points.",
        ),
        total(
          b - result,
          "Multiply one quarter by the number of quarters requested. The remaining part is a different amount.",
        ),
      ];
    case "ending-five": {
      const n = (a - 5) / 10;
      return [
        claim(
          "Whole tens in " + a,
          n,
          n + 1,
          "Remove the final five before counting the tens.",
        ),
        claim(
          n + " multiplied by the next whole number",
          n * (n + 1),
          n * n,
          "Use two consecutive numbers. The second is one larger.",
        ),
        total(
          n * n * 100 + 25,
          "Multiply the leading part by its successor and put 25 at the end. Squaring the leading part misses the cross term.",
        ),
      ];
    }
    case "eleven": {
      const u = a % 10,
        t = Math.floor(a / 10) % 10;
      return [
        claim(
          "Units digit of the product",
          u,
          t === u ? (u + 1) % 10 : t,
          "Eleven times a number is ten copies plus one more. Only the last copy contributes to the units column.",
        ),
        claim(
          "Tens digit after carrying",
          (u + t) % 10,
          (u + t + 1) % 10,
          "Add the last two digits. Write the units digit of that sum and carry any ten to the left.",
        ),
        total(
          result + (u + t >= 10 ? -100 : 100),
          "Line up ten copies and one copy. Carry a hundred only if the tens column reaches ten tens.",
        ),
      ];
    }
    case "near-base": {
      const x = a - 100,
        y = b - 100;
      return [
        claim(
          "Signed distance of " + a + " from 100",
          x,
          -x,
          "Subtract 100. A number below the base has a negative offset.",
        ),
        claim(
          "Product of the two signed offsets",
          x * y,
          -x * y,
          "Matching signs give a positive product. Opposite signs give a negative product.",
        ),
        total(
          result - x * y,
          "The shifted hundreds cover the base and both linear terms. Add the signed product of the offsets as well.",
        ),
      ];
    }
    case "eighth":
      return [
        claim(
          "Number of equal 12.5% shares in a whole",
          8,
          4,
          "Divide 100 by 12.5 to count the shares.",
        ),
        claim(
          "A quarter of " + b,
          b / 4,
          b / 2,
          "Halving twice gives a quarter.",
        ),
        total(b / 4, "12.5% is half of 25%. Halve the quarter once more."),
      ];
    case "percent-parts": {
      const n = (a - 5) / 10;
      return [
        claim("10% of " + b, b / 10, b / 100, "Ten per cent is one tenth."),
        claim(
          "5% of " + b,
          b / 20,
          b / 5,
          "Five per cent is half of ten per cent. One fifth is twenty per cent.",
        ),
        total(
          (n * b) / 10,
          "Combine the full ten-per-cent parts and the remaining five per cent.",
        ),
      ];
    }
    case "split-large": {
      const ones = b % 10;
      return [
        claim(
          "Value of the tens in " + b,
          b - ones,
          (b - ones) / 10,
          "The tens digit represents whole groups of ten.",
        ),
        claim(
          "Product of " + a + " and the units digit of " + b,
          a * ones,
          a + ones,
          "Multiply the first number by the units digit.",
        ),
        total(
          a * ((b - ones) / 10 + ones),
          "The tens partial product needs its place value. Multiply the tens digit product by ten before adding the units product.",
        ),
      ];
    }
    case "diff-squares": {
      const m = (a + b) / 2,
        d = (b - a) / 2;
      return [
        claim(
          "Midpoint between " + a + " and " + b,
          m,
          m + 1,
          "Add the two numbers and halve the sum.",
        ),
        claim(
          "Distance from the midpoint to either factor",
          d,
          2 * d,
          "The total gap spans both sides. Take half of it.",
        ),
        total(
          m * m + d * d,
          "The two middle terms cancel. The product is the midpoint squared minus the distance squared.",
        ),
      ];
    }
    case "divide-25":
      return [
        claim(
          "Factor that turns 25 into 100",
          4,
          5,
          "Find how many lots of 25 make 100.",
        ),
        claim(
          "New dividend when the divisor is scaled to 100",
          4 * a,
          a,
          "Multiply both numbers by four to preserve the quotient.",
        ),
        total(
          a / 100,
          "Changing only the divisor makes the answer four times too small. Divide the scaled dividend by 100.",
        ),
      ];
    case "root": {
      const n = Math.floor(Math.sqrt(a));
      return [
        claim(
          "Whole number immediately below the square root",
          n,
          n + 1,
          "Find consecutive squares on either side of the number. Use the lower root.",
        ),
        claim(
          "Square of the halfway point between the two roots",
          (n + 0.5) ** 2,
          n * (n + 1),
          "Squaring the halfway point gives the product of the neighbouring integers plus one quarter.",
        ),
        total(
          result === n ? n + 1 : n,
          "Compare the original number with the square of the halfway point to decide which root is nearer.",
        ),
      ];
    }
    default:
      throw new Error("No reasoning exercise for this lesson.");
  }
}

const fact = (q: Problem) =>
  q.op === "add" || q.op === "mul"
    ? q.op + "/" + [q.a, q.b].sort((a, b) => a - b).join("/")
    : key(q);
export function makeCheck(l: Lesson, history: Session[], seed: string) {
  const recent = history
    .filter((s) => s.cfg.reason?.lesson === l.id)
    .sort((a, b) => b.finished - a.finished)
    .slice(0, 8);
  const seen = new Map<string, number>();
  recent.forEach((s, i) => {
    for (const q of [s.cfg.reason!.source, ...s.entries.map((e) => e.q)])
      if (!seen.has(fact(q))) seen.set(fact(q), recent.length - i);
  });
  const pool = lessonDeck(l, 24, seed).sort(
    (a, b) => (seen.get(fact(a)) ?? 0) - (seen.get(fact(b)) ?? 0),
  );
  const source = pool[0],
    fresh = pool.find((q) => fact(q) !== fact(source))!;
  const wrong = Math.floor(seeded(seed + "-line")() * 3);
  return { source, fresh, wrong };
}
export function marks(s: Session) {
  const r = s.cfg.reason!;
  const line = claims(r.lesson, r.source)[r.wrong];
  return [
    r.picked === r.wrong,
    r.repair !== null && Math.abs(r.repair - line.value) < 1e-6 && !r.helped,
    explanations(r.lesson, s.id)[r.choice].correct,
    solo(s.entries[0]),
  ];
}
const day = 86400000;
export function reasoningPlan(history: Session[]) {
  const map = new Map<
    string,
    { lesson: Lesson; stage: number; due: number; last: Session }
  >();
  const rounds = history
    .filter(
      (s) =>
        s.mode === "reason" &&
        s.cfg.reason &&
        lessonById(s.cfg.reason.lesson) &&
        s.entries.length,
    )
    .sort((a, b) => a.finished - b.finished);
  for (const s of rounds) {
    const l = lessonById(s.cfg.reason!.lesson)!;
    const prev = map.get(l.id);
    const passed = marks(s).every(Boolean);
    // A same-day repeat is useful practice, but cannot demonstrate delayed recall.
    const stage = !passed
      ? 0
      : !prev || !prev.stage
        ? 1
        : s.finished >= prev.due
          ? Math.min(4, prev.stage + 1)
          : prev.stage;
    const due =
      stage === 4
        ? Infinity
        : passed && prev?.stage && s.finished < prev.due
          ? prev.due
          : s.finished + [1, 1, 3, 7][stage] * day;
    map.set(l.id, { lesson: l, stage, due, last: s });
  }
  return map;
}
export function nextCheck(
  history: Session[],
  level: number,
  now: number,
  plan = reasoningPlan(history),
) {
  const due = [...plan.values()]
    .filter((x) => x.due <= now)
    .sort((a, b) => a.due - b.due)[0];
  if (due) return due.lesson;
  const pool = lessons.filter((l) => l.level === level);
  const recent = history
    .filter(
      (s) =>
        s.cfg.level === level &&
        s.cfg.lessonId &&
        s.entries.some((e) => !solo(e)),
    )
    .sort((a, b) => b.finished - a.finished);
  const weak = recent
    .map((s) => pool.find((l) => l.id === s.cfg.lessonId))
    .find((l) => l && !plan.has(l.id));
  if (weak) return weak;
  const fresh = pool.filter((l) => !plan.has(l.id));
  const choices = fresh.length ? fresh : pool;
  return choices[Math.floor(seeded(utcDay(now) + level)() * choices.length)];
}

// The first statement is the principle. Shuffle the choices for each attempt.
const principles: Record<string, [string, string, string]> = {
  bridge: [
    "Move some units from one addend to the other. Their sum stays the same.",
    "Once the first number reaches ten, add the entire second number.",
    "Add the same amount to both numbers to keep the sum equal.",
  ],
  place: [
    "Splitting one addend into tens and units preserves its full value.",
    "A tens digit and a units digit contribute the same value per digit.",
    "Adding the tens first means any extra ten from the units can be ignored.",
  ],
  round: [
    "Subtracting a rounded-up number removes too much, so give the difference back.",
    "Subtracting a rounded-up number removes too little, so subtract the difference again.",
    "Rounding the number being subtracted leaves the difference unchanged.",
  ],
  divide: [
    "Scaling both numbers by the same non-zero factor keeps the ratio fixed.",
    "Moving units from the divisor to the dividend keeps the ratio fixed.",
    "Subtracting the same amount from both numbers always keeps the ratio fixed.",
  ],
  anchor: [
    "Each group added or removed changes the total by the full group size.",
    "Each group added or removed changes the total by one unit.",
    "Starting from ten groups always means subtracting the adjustment.",
  ],
  quarters: [
    "A quarter is one of four equal shares. Three quarters use three such shares.",
    "A quarter means dividing by four, so three quarters means dividing by twelve.",
    "Three quarters and one quarter give equal amounts because both use the same whole.",
  ],
  "ending-five": [
    "For a number ten times n plus five, the cross term contributes another hundred times n.",
    "The cross term disappears when you square a sum, so just square each part.",
    "The final 25 accounts for the cross term as well as five squared.",
  ],
  eleven: [
    "Eleven copies are ten copies plus one. Adding the aligned columns explains the neighbouring digits and carries.",
    "Eleven copies are ten copies plus one unit. Only the last column changes.",
    "Neighbour sums above nine can be reduced to their last digit without a carry.",
  ],
  "near-base": [
    "The shifted hundreds omit the product of the two signed offsets. That product completes the expansion.",
    "The product of the offsets is always positive because both numbers are near 100.",
    "The shifted hundreds already include the product of the two offsets.",
  ],
  eighth: [
    "Three halvings leave one eighth, which is 12.5% of the whole.",
    "Two halvings leave one eighth because each step removes two quarters.",
    "One eighth of the whole means eight per cent of it.",
  ],
  "split-large": [
    "Each part of the multiplier contributes its own product, including the full value of the tens.",
    "Multiply by the two digits separately and add the products without shifting either.",
    "Multiply by the tens part, then add the units digit just once.",
  ],
  root: [
    "Compare the area with the square of the halfway side length. Squaring preserves order for positive lengths.",
    "Round towards the larger root whenever the area is above the lower square.",
    "Compare the area directly with the halfway side length without squaring it.",
  ],
  "near-double": [
    "Doubling the smaller number leaves one difference still to add.",
    "Doubling the smaller number leaves two differences still to add.",
    "Doubling the larger number leaves one difference still to add.",
  ],
  "count-up": [
    "The difference is the total distance between the numbers, so consecutive jumps add together.",
    "The difference counts both endpoints as well as every number between them.",
    "When both jumps go forward, subtract the shorter jump from the longer.",
  ],
  "times-five": [
    "Five equal groups contain half as much as ten equal groups.",
    "Five equal groups contain five fewer items than ten equal groups, whatever their size.",
    "Halving both the number of groups and the size of each group halves the total.",
  ],
  "percent-parts": [
    "Percentage parts add when they refer to the same original whole.",
    "Take each percentage from the amount left after the previous part.",
    "Five per cent is always five units, regardless of the size of the whole.",
  ],
  "diff-squares": [
    "The opposite shifts cancel the linear terms and leave a negative gap squared.",
    "Both shifts disappear completely, leaving the midpoint squared.",
    "The opposite shifts leave a positive gap squared because squaring removes the sign.",
  ],
  "divide-25": [
    "Multiplying both dividend and divisor by four preserves the quotient and makes the divisor 100.",
    "Multiplying the divisor alone by four preserves the quotient and makes division easier.",
    "Adding 75 to both numbers preserves the quotient and makes the divisor 100.",
  ],
};
export function explanations(id: string, seed: string) {
  const values = principles[id].map((text, i) => ({ text, correct: i === 0 }));
  const rand = seeded(seed + "-why");
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}
