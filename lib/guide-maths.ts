import { answer, prompt, type Problem } from "./maths";
import { lessonById } from "./curriculum";

export const same = (a: number, b: number) => Math.abs(a - b) < 1e-7;
const clean = (n: number) => Number(n.toFixed(8));
const normal = (s: string) =>
  s
    .trim()
    .replace(/[−–]/g, "-")
    .replace(/[×xX]/g, "*")
    .replace(/÷/g, "/")
    .replace(/\^2/g, "²");
export const question = (q: Problem) =>
  prompt(q) + (q.op === "root" ? " (nearest whole number)" : "");

// A small arithmetic grammar. Only the listed maths symbols have meaning.
function arithmetic(s: string): number {
  const tokens = s.match(/\d+(?:\.\d*)?|\.\d+|[^\s]/gu) ?? [];
  let i = 0;
  function bounded(x: number) {
    if (!Number.isFinite(x) || Math.abs(x) > 1e12)
      throw Error("Keep each number within a trillion.");
    return x;
  }
  function atom(): number {
    if (tokens[i] === "√") {
      i++;
      const x = atom();
      if (x < 0) throw Error("Use a non-negative number under the root.");
      return Math.sqrt(x);
    }
    if (tokens[i] === "-") {
      i++;
      return -atom();
    }
    if (tokens[i] === "+") {
      i++;
      return atom();
    }
    let n: number;
    if (tokens[i] === "(") {
      i++;
      n = sum();
      if (tokens[i++] !== ")") throw Error("Check the brackets.");
    } else {
      const t = tokens[i++];
      if (!t || !/^([0-9]+(\.\d*)?|\.\d+)$/.test(t))
        throw Error("Use numbers and maths signs, for example 10 − 7 = 3.");
      n = Number(t);
    }
    if (tokens[i] === "²") {
      i++;
      n = n * n;
    }
    if (tokens[i] === "%") {
      i++;
      n /= 100;
    }
    return bounded(n);
  }
  function product() {
    let v = atom();
    while (["*", "/"].includes(tokens[i])) {
      const op = tokens[i++],
        n = atom();
      if (op === "/" && n === 0)
        throw Error("You cannot divide by zero. Try a different line.");
      v = bounded(op === "*" ? v * n : v / n);
    }
    return v;
  }
  function sum() {
    let v = product();
    while (["+", "-"].includes(tokens[i])) {
      const op = tokens[i++],
        n = product();
      v = bounded(op === "+" ? v + n : v - n);
    }
    return v;
  }
  const result = sum();
  if (i !== tokens.length)
    throw Error(
      "Use a number or a calculation. Include a sign between numbers.",
    );
  return result;
}
export function working(
  raw: string,
): { value: number } | { error: string; mismatch?: boolean } {
  try {
    if (!raw.trim() || raw.length > 96)
      throw Error("Enter a short number or calculation.");
    const parts = normal(raw)
      .replace(/%\s*of\s*/gi, "%*")
      .split("=");
    const values = parts.map(arithmetic);
    for (let i = 1; i < values.length; i++)
      if (!same(values[i - 1], values[i]))
        return {
          mismatch: true,
          error:
            "Check the equals sign. " +
            parts[i - 1].trim() +
            " and " +
            parts[i].trim() +
            " have different values. Try just one step.",
        };
    return { value: values[0] };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
export function supported(q: Problem) {
  const { a, b, op } = q;
  if (!(a > 0 && a <= 100000 && b >= 0 && b <= 100000 && Number.isInteger(b)))
    return false;
  if (op === "pct") {
    if (!same(a * 100, Math.round(a * 100))) return false;
  } else if (!Number.isInteger(a)) return false;
  if (op === "root" || op === "sq")
    return b === 0 && a <= (op === "sq" ? 9999 : 100000);
  if (b === 0 || Math.abs(answer(q)) > 1e9) return false;
  return op !== "div" || (a * 10000) % b === 0;
}
export function ownProblem(raw: string): Problem | null {
  const s = normal(raw)
    .replace(/\s*=\s*$/, "")
    .trim();
  const pair = s.match(/^(\d+)\s*([+*/-])\s*(\d+)$/),
    pct = s.match(/^(\d+(?:\.\d{1,2})?)\s*%\s*(?:of|\*)?\s*(\d+)$/i),
    sq = s.match(/^(\d+)\s*²$/),
    root = s.match(/^(?:√|sqrt)\s*(\d+)$/i);
  const ops = { "+": "add", "-": "sub", "*": "mul", "/": "div" } as const;
  const q: Problem | null = pair
    ? { op: ops[pair[2] as keyof typeof ops], a: +pair[1], b: +pair[3] }
    : pct
      ? { op: "pct", a: +pct[1], b: +pct[2] }
      : sq
        ? { op: "sq", a: +sq[1], b: 0 }
        : root
          ? { op: "root", a: +root[1], b: 0 }
          : null;
  return q && supported(q) ? q : null;
}
export const general = {
  bridgeUp: ["Bridge to the next ten", "bridge"],
  sum: ["Split the addition", "place"],
  difference: ["Subtract in parts", "count-up"],
  groups: ["Split the groups", "anchor"],
  sharing: ["Think in groups", "divide"],
  percent: ["Build from one per cent", "percent-parts"],
  square: ["Build a square", "ending-five"],
  exact: ["Find the square root", "root"],
} as const;
export function strategy(q: Problem) {
  const { op, a, b } = q;
  switch (op) {
    case "add":
      return a < 10 && a + b > 10 && b < 10
        ? "bridge"
        : a % 10 >= 6 && b > 10 - (a % 10) && b < 20
          ? "bridgeUp"
          : b === a + 1 || b === a + 2
            ? "near-double"
            : b >= 10 && b < 100 && b % 10
              ? "place"
              : "sum";
    case "sub":
      return a > b && b % 10 >= 7
        ? "round"
        : a > Math.floor(b / 10) * 10 + 10
          ? "count-up"
          : "difference";
    case "mul":
      return b === 5
        ? "times-five"
        : b === 11 && a >= 10
          ? "eleven"
          : Math.abs(b - 10) <= 3 && b !== 10
            ? "anchor"
            : a >= 85 && a <= 115 && b >= 85 && b <= 115
              ? "near-base"
              : a < b && (a + b) % 20 === 0
                ? "diff-squares"
                : b >= 12 && b < 100 && b % 10
                  ? "split-large"
                  : "groups";
    case "div":
      return b === 25
        ? "divide-25"
        : a % 2 === 0 && b % 2 === 0
          ? "divide"
          : "sharing";
    case "pct":
      return a === 25 || a === 75
        ? "quarters"
        : a === 12.5
          ? "eighth"
          : a >= 15 && a % 10 === 5
            ? "percent-parts"
            : "percent";
    case "sq":
      return a % 10 === 5 && a >= 15 ? "ending-five" : "square";
    case "root":
      return Number.isInteger(Math.sqrt(a)) ? "exact" : "root";
  }
}
export function related(id: string) {
  const ref = general[id as keyof typeof general];
  return lessonById(ref?.[1] ?? id)!;
}
export const title = (id: string) =>
  lessonById(id)?.title ??
  general[id as keyof typeof general]?.[0] ??
  "Guided maths";
// Requiring an explicit result prevents the coach solving the learner’s
// own unfinished expression and crediting it as an independent answer.
export function submitted(raw: string) {
  const r = working(raw);
  if ("error" in r) return r;
  if (
    !normal(raw)
      .split("=")
      .some((part) => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part.trim()))
  )
    return {
      error:
        "Finish the calculation yourself. Enter the number or add an equals sign and your result.",
      mismatch: false,
    };
  return r;
}
export type Move = {
  alternatives?: string[];
  ask: string;
  value: number;
  hint: string;
  line: string;
  why: string;
  traps: [number, string][];
};
export function path(id: string, q: Problem): Move[] {
  const { a, b } = q,
    z = answer(q),
    out: Move[] = [];
  const add = (
    ask: string,
    value: number,
    hint: string,
    expression: string,
    why: string,
    traps: [number, string][] = [],
  ) =>
    out.push({
      ask,
      value: clean(value),
      hint,
      line: expression + " = " + clean(value),
      why,
      traps,
    });
  const finish = (
    hint: string,
    expression: string,
    why: string,
    traps: [number, string][] = [],
  ) => add("Now solve " + question(q) + ".", z, hint, expression, why, traps);
  const ten = Math.floor(b / 10) * 10;
  switch (id) {
    case "bridgeUp": {
      const target = Math.floor(a / 10) * 10 + 10,
        gap = target - a,
        left = b - gap;
      add(
        "How many units take " + a + " to " + target + "?",
        gap,
        "Find the gap to the next multiple of ten.",
        target + " − " + a,
        "A full ten is easier to hold in your head.",
      );
      add(
        "Move " + gap + " from " + b + ". How many are left?",
        left,
        "Remove the part that filled the ten.",
        b + " − " + gap,
        "Adding to one number and taking the same amount from the other preserves their sum.",
      );
      finish(
        "Add the leftover units to " + target + ".",
        target + " + " + left,
        "Moving units between addends works because their total stays fixed. Division needs a different rule.",
        [[target + b, "That counts the moved units twice."]],
      );
      break;
    }
    case "bridge": {
      const gap = 10 - a,
        left = b - gap;
      add(
        "How many units does " + a + " need to reach ten?",
        gap,
        "Count the empty places in the frame.",
        "10 − " + a,
        "Fill the first ten using just part of the second number.",
        [[10, "Ten is the target. How many places are still empty?"]],
      );
      add(
        "Move " + gap + " from " + b + ". How many are left to add?",
        left,
        "Split " + b + " into " + gap + " and a leftover part.",
        b + " − " + gap,
        "Moving units keeps the total fixed.",
        [[b, "Some of those units are already inside the ten."]],
      );
      finish(
        "Add the leftover units to the full ten.",
        "10 + " + left,
        "Each unit is counted once.",
        [
          [10 + b, "That counts the moved units twice. Add only what is left."],
          [10, "You filled the ten. There are still units outside it."],
        ],
      );
      break;
    }
    case "near-double":
      add(
        "What is double " + a + "?",
        2 * a,
        "Add the first number to itself.",
        a + " + " + a,
        "Start with two equal groups.",
      );
      add(
        "How much larger is " + b + " than " + a + "?",
        b - a,
        "Find the gap.",
        b + " − " + a,
        "The second group has this many extra units.",
      );
      finish(
        "Add the gap to the double.",
        2 * a + " + " + (b - a),
        "The extra units restore the original second number.",
        [[2 * a, "You found the double. Include the extra units."]],
      );
      break;
    case "place":
    case "sum":
    case "difference":
    case "split-large":
    case "groups": {
      const mul = q.op === "mul",
        sub = q.op === "sub",
        sign = mul ? "×" : sub ? "−" : "+";
      const part = b >= 10 ? ten : Math.floor(b / 2),
        rest = b - part;
      const first = mul ? a * part : sub ? a - part : a + part;
      add(
        "Split " +
          b +
          " into " +
          part +
          " and one more part. What is that other part?",
        rest,
        "Subtract the known part from the whole.",
        b + " − " + part,
        "The two parts must rebuild the original number.",
      );
      add(
        "What is " + a + " " + sign + " " + part + "?",
        first,
        "Work with just the first part.",
        a + " " + sign + " " + part,
        "Keep the second part for the next step.",
      );
      if (mul)
        add(
          "What is " + a + " × " + rest + "?",
          a * rest,
          "Each remaining group also contains " + a + ".",
          a + " × " + rest,
          "Distributing the multiplication counts every group.",
        );
      finish(
        mul
          ? "Add the two products."
          : sub
            ? "Subtract the remaining part."
            : "Add the remaining part.",
        first + " " + (sub ? "−" : "+") + " " + (mul ? a * rest : rest),
        "Both parts have now been included.",
        [
          [
            first,
            "You stopped at the first part. Include the second part too.",
          ],
        ],
      );
      break;
    }
    case "round": {
      const up = ten + 10,
        d = up - b;
      add(
        "How far below " + up + " is " + b + "?",
        d,
        "Find the gap to the next ten.",
        up + " − " + b,
        "Rounding up will remove these extra units.",
      );
      add(
        "Temporarily subtract " + up + " from " + a + ". What remains?",
        a - up,
        "Subtract whole tens, even if the result goes below zero.",
        a + " − " + up,
        "This intermediate answer is too small.",
      );
      finish(
        "You removed too much. Put the extra units back.",
        a - up + " + " + d,
        "Giving back the excess restores the exact difference.",
        [
          [
            a - up - d,
            "You subtracted the adjustment twice. Which direction undoes an extra subtraction?",
          ],
        ],
      );
      break;
    }
    case "count-up": {
      const m = ten + 10;
      add(
        "Count up from " + b + " to " + m + ". How far did you jump?",
        m - b,
        "Count the spaces between numbers.",
        m + " − " + b,
        "Subtraction measures the gap.",
      );
      add(
        "How far is the next jump from " + m + " to " + a + "?",
        a - m,
        "Subtract the starting point of this jump.",
        a + " − " + m,
        "Both jumps go in the same direction.",
      );
      finish(
        "Combine the lengths of the two jumps.",
        m - b + " + " + (a - m),
        "The jumps cover the entire gap.",
      );
      break;
    }
    case "divide":
      add(
        "Halve " + a + ". What is the new dividend?",
        a / 2,
        "Split the quantity into two equal parts.",
        a + " ÷ 2",
        "Division compares two quantities. Scale both by the same factor.",
      );
      add(
        "What must " + b + " become when it is halved too?",
        b / 2,
        "Divide the group size by two as well.",
        b + " ÷ 2",
        "Halving both numbers preserves the number of groups.",
        [[b, "Halving just one number changes the quotient."]],
      );
      finish(
        "Divide the two smaller numbers.",
        a / 2 + " ÷ " + b / 2,
        "Multiply the answer by the original divisor to check it.",
        [[z / 2, "That halves only the dividend. Halve the divisor too."]],
      );
      break;
    case "sharing": {
      if (z < 2) {
        if (z === 1) {
          add(
            "How many units are in one complete group?",
            b,
            "The divisor gives the group size.",
            b + " × 1",
            "The dividend is exactly the size of one group.",
          );
          finish(
            "Count the complete groups.",
            a + " ÷ " + b,
            "Any non-zero number divided by itself gives one.",
          );
          break;
        }
        const scale = [10, 100, 1000, 10000].find((x) => (a * x) % b === 0)!;
        add(
          "To work in smaller units, multiply " +
            a +
            " by " +
            scale +
            ". What do you get?",
          a * scale,
          "Shift the digits left for each zero.",
          a + " × " + scale,
          "Temporarily scaling just the dividend scales the quotient by the same factor.",
        );
        add(
          "How many groups of " + b + " fit into " + a * scale + "?",
          (a * scale) / b,
          "Use multiplication to find the missing factor.",
          a * scale + " ÷ " + b,
          "This result is still scaled up.",
        );
        finish(
          "Undo the scaling by dividing by " + scale + ".",
          (a * scale) / b + " ÷ " + scale,
          "Multiply the final quotient by the divisor to check it.",
        );
        break;
      }

      const n = Math.floor(z),
        base = n >= 10 ? Math.floor(n / 10) * 10 : Math.floor(n / 2),
        rest = a - base * b;
      add(
        "Start with " +
          base +
          " groups of " +
          b +
          ". How many units do they use?",
        base * b,
        "Multiply the number of groups by their size.",
        base + " × " + b,
        "Keep the group size fixed. Moving units between the two numbers works for addition but changes a division.",
      );
      add(
        "How many units remain from " + a + "?",
        rest,
        "Take away the units already grouped.",
        a + " − " + base * b,
        "The remaining units still form groups of the original size.",
      );
      add(
        "How many groups of " +
          b +
          " do those " +
          rest +
          " units make, including any fractional group?",
        rest / b,
        "Think of the missing factor. What times " + b + " gives " + rest + "?",
        rest + " ÷ " + b,
        "A partial group can be written as a decimal.",
      );
      finish(
        "Add the group counts. Check by multiplying by " + b + ".",
        base + " + " + clean(rest / b),
        "The group count multiplied by " + b + " must give " + a + ".",
      );
      break;
    }
    case "divide-25":
      add(
        "What multiplier turns 25 into 100?",
        4,
        "Count the quarters in one whole.",
        "100 ÷ 25",
        "Scaling both numbers keeps their ratio fixed.",
      );
      add(
        "Scale " + a + " by the same factor. What do you get?",
        4 * a,
        "Double twice.",
        a + " × 4",
        "You now have an equivalent division by 100.",
      );
      finish(
        "Move the decimal point two places left.",
        4 * a + " ÷ 100",
        "Both numbers were multiplied by four.",
        [
          [
            a / 100,
            "You changed the divisor alone. Scale the dividend as well.",
          ],
        ],
      );
      break;
    case "anchor":
    case "times-five":
      add(
        "What are ten groups of " + a + " worth?",
        10 * a,
        "Shift each digit one place left.",
        a + " × 10",
        "Ten groups give a convenient starting point.",
      );
      if (id === "anchor")
        add(
          "How many units are in the " +
            Math.abs(10 - b) +
            " groups you must " +
            (b < 10 ? "remove" : "add") +
            "?",
          a * Math.abs(10 - b),
          "Each group contains " + a + " units.",
          a + " × " + Math.abs(10 - b),
          "Adjust by whole groups.",
        );
      finish(
        b === 5
          ? "Halve the ten groups."
          : b < 10
            ? "Remove the extra groups."
            : "Add the missing groups.",
        b === 5
          ? 10 * a + " ÷ 2"
          : 10 * a + (b < 10 ? " − " : " + ") + a * Math.abs(10 - b),
        "The adjustment leaves exactly " + b + " groups.",
        [
          [
            a * (20 - b),
            "Check the direction. Is the target above or below ten groups?",
          ],
        ],
      );
      break;
    case "quarters":
    case "eighth":
    case "percent-parts":
    case "percent": {
      const unit =
        id === "quarters"
          ? 25
          : id === "eighth"
            ? 12.5
            : id === "percent-parts"
              ? 5
              : 1;
      if (unit === 12.5) {
        add(
          "What is half of " + b + "?",
          b / 2,
          "Divide by two.",
          b + " ÷ 2",
          "Each halving doubles the number of equal shares.",
        );
        add(
          "Halve that again. What is one quarter?",
          b / 4,
          "Divide the half by two.",
          b / 2 + " ÷ 2",
          "A quarter is two eighths.",
        );
        finish(
          "Halve the quarter once more.",
          b / 4 + " ÷ 2",
          "Three halvings give one eighth, which is 12.5%.",
        );
        break;
      }
      if (unit === 25) {
        add(
          "How many equal quarters make " + a + "%?",
          a / 25,
          "One quarter is 25%.",
          a + " ÷ 25",
          "Count the shares before finding their size.",
        );
        if (a === 75)
          add(
            "What is one quarter of " + b + "?",
            b / 4,
            "Halve twice.",
            b + " ÷ 4",
            "Each share has the same size.",
          );
        finish(
          "Take " +
            a / 25 +
            " quarter" +
            (a === 25 ? "" : "s") +
            " of the whole.",
          b + " ÷ 4 × " + a / 25,
          "The percentage is a share of the original whole.",
        );
        break;
      }
      if (unit === 5) {
        add(
          "What is 10% of " + b + "?",
          b / 10,
          "Divide the whole by ten.",
          b + " ÷ 10",
          "One tenth is ten per cent.",
        );
        add(
          "What is 5% of that same whole?",
          b / 20,
          "Halve the ten per cent share.",
          b / 10 + " ÷ 2",
          "Both shares use the same starting amount.",
        );
        add(
          "What is " + (a - 5) + "% of " + b + "?",
          ((a - 5) * b) / 100,
          "Multiply the 10% share by " + (a - 5) / 10 + ".",
          b / 10 + " × " + (a - 5) / 10,
          "These are the complete tens of the rate.",
        );
        finish(
          "Add the 5% share.",
          ((a - 5) * b) / 100 + " + " + b / 20,
          "Shares of the same whole add together.",
        );
        break;
      }
      add(
        "What is 1% of " + b + "?",
        b / 100,
        "Divide the whole by 100.",
        b + " ÷ 100",
        "One per cent means one hundredth.",
      );
      finish(
        "Multiply the 1% share by the requested rate.",
        b / 100 + " × " + a,
        "The rate counts how many hundredths to take.",
      );
      break;
    }
    case "ending-five": {
      const n = (a - 5) / 10;
      add(
        "What remains when you remove the final 5 from " + a + "?",
        n,
        "Keep all the digits to its left.",
        "(" + a + " − 5) ÷ 10",
        "Call this leading part n.",
      );
      add(
        "Multiply " + n + " by the next whole number. What do you get?",
        n * (n + 1),
        "Use " + n + " × " + (n + 1) + ".",
        n + " × " + (n + 1),
        "Squaring (10n + 5) gives 100n(n + 1) + 25.",
      );
      finish(
        "Put 25 after the product.",
        n * (n + 1) + " × 100 + 25",
        "Multiplying by 100 leaves two places for 25.",
      );
      break;
    }
    case "eleven":
      add(
        "First find ten copies of " + a + ".",
        a * 10,
        "Shift the digits one place left.",
        a + " × 10",
        "Eleven copies are ten copies plus one more.",
      );
      add(
        "Add the last two digits of " +
          a +
          ". What is their sum before carrying?",
        (a % 10) + (Math.floor(a / 10) % 10),
        "Use the units and tens digits of the original number.",
        (a % 10) + " + " + (Math.floor(a / 10) % 10),
        "Carry any extra ten into the next column.",
      );
      finish(
        "Add one more copy, carrying as needed.",
        10 * a + " + " + a,
        "Column addition explains the neighbouring-digit shortcut.",
      );
      break;
    case "near-base": {
      const x = a - 100,
        y = b - 100;
      add(
        "What is the signed offset of " + a + " from 100?",
        x,
        "Use a negative number below 100.",
        a + " − 100",
        "Keep the sign of each offset.",
      );
      add(
        "Multiply that offset by the signed offset of " +
          b +
          ". What is the correction?",
        x * y,
        "Multiply both differences from 100.",
        "(" + x + ") × (" + y + ")",
        "Opposite signs give a negative product.",
        [[-x * y, "Check both signs before multiplying."]],
      );
      add(
        "What is 100 times the sum of 100 and both offsets?",
        100 * (a + y),
        "Add the second offset to the first factor, then multiply by 100.",
        "100 × (" + a + " + (" + y + "))",
        "The expansion still needs the product of the offsets.",
      );
      finish(
        "Add the signed correction.",
        100 * (a + y) + " + (" + x * y + ")",
        "This includes every term in the expansion.",
      );
      break;
    }
    case "diff-squares": {
      const m = (a + b) / 2,
        d = (b - a) / 2;
      add(
        "What is halfway between the two factors?",
        m,
        "Add the factors and halve.",
        "(" + a + " + " + b + ") ÷ 2",
        "The factors lie equally far from the midpoint.",
      );
      add(
        "What is the square of the distance from the midpoint to either factor?",
        d * d,
        "Find the distance first, then square it.",
        d + "²",
        "The two equal distances give one squared correction.",
      );
      finish(
        "Subtract the squared distance from the squared midpoint.",
        m + "² − " + d * d,
        "The opposite middle terms cancel.",
        [
          [
            m * m + d * d,
            "The offsets have opposite signs. Their product must be subtracted.",
          ],
        ],
      );
      break;
    }
    case "square": {
      const m = a >= 10 ? Math.floor(a / 10) * 10 : Math.floor(a / 2),
        d = a - m;
      add(
        "What is " + a + " × " + m + "?",
        a * m,
        "Start with the first part of the second factor.",
        a + " × " + m,
        "Squaring means multiplying the number by itself.",
      );
      add(
        "What is " + a + " × " + d + "?",
        a * d,
        "Use the remaining part of the second factor.",
        a + " × " + d,
        "These two parts cover the full second factor.",
      );
      finish(
        "Add the partial products.",
        a * m + " + " + a * d,
        "Both products use the same first factor.",
      );
      break;
    }
    case "root":
    case "exact": {
      const n = Math.floor(Math.sqrt(a));
      if (id === "exact") {
        const lower = n >= 10 ? Math.floor(n / 10) * 10 : Math.max(0, n - 2),
          upper = lower + (n >= 10 ? 10 : 4);
        add(
          "Let’s narrow the range. What is " + lower + " squared?",
          lower * lower,
          "Multiply the number by itself.",
          lower + "²",
          "This square is at or below the target.",
        );
        add(
          "Now square " + upper + ". What is the upper bound?",
          upper * upper,
          "Multiply the upper number by itself.",
          upper + "²",
          "The root lies between the two trial numbers, including the lower one.",
        );
        finish(
          "Find the whole number whose square gives " + a + ".",
          "√" + a,
          "Check by squaring your answer.",
        );
        break;
      }
      add(
        "Which whole number squared lands just below " + a + "?",
        n,
        "Look for consecutive squares on either side of the area.",
        "√" + n * n,
        "This is the lower of the two possible rounded roots.",
      );
      add(
        "What is the square of " + (n + 0.5) + "?",
        (n + 0.5) ** 2,
        "Multiply the neighbouring whole numbers and add 0.25.",
        "(" + n + " + 0.5)²",
        "This is the area exactly halfway in side length.",
      );
      out.push({
        ask: "Which whole number is nearest to √" + a + "?",
        value: z,
        hint: "Compare the original area with that halfway square.",
        line: "√" + a + " ≈ " + z,
        why: "Square roots increase as area increases. The midpoint decides which neighbour is closer.",
        traps: [],
      });
      break;
    }
    default:
      throw Error("Unknown teaching method");
  }
  if (id === "bridge" || id === "bridgeUp") {
    const gap = out[0].value,
      target = a + gap,
      left = b - gap;
    out[0].alternatives = [
      a + "+" + gap + "=" + target,
      gap + "+" + a + "=" + target,
    ];
    out[1].alternatives = [
      gap + "+" + left + "=" + b,
      left + "+" + gap + "=" + b,
      b + "=" + gap + "+" + left,
      b + "=" + left + "+" + gap,
    ];
  }
  return out;
}
