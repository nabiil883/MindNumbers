import type { Lesson } from "./curriculum";
import type { Op, Problem } from "./maths";
const q = (op: Op, a: number, b: number): Problem => ({ op, a, b });
export const extraLessons: Lesson[] = [
  {
    id: "near-double",
    title: "Use a near double",
    stage: "Beginner",
    level: 1,
    op: "add",
    book: "kelly",
    use: "Double one number, then adjust for the difference.",
    why: "Two equal groups make a double. If one group is a little bigger, add the extra units once.",
    caution:
      "Choose the smaller number to double if you want to add the difference.",
    explain: "How could doubling the larger number give the same answer?",
    example: q("add", 7, 8),
    make: (i) => {
      const a = i(2, 8);
      return q("add", a, a + i(1, 2));
    },
    work: ({ a, b }) => ({
      hint: "How much is twice " + a + "?",
      steps: [
        a + " + " + a + " = " + 2 * a,
        b + " has " + (b - a) + " extra.",
        2 * a + " + " + (b - a) + " = " + (a + b),
      ],
    }),
  },
  {
    id: "count-up",
    title: "Subtract by counting up",
    stage: "Beginner",
    level: 2,
    op: "sub",
    book: "kelly",
    use: "Find a difference by jumping from the smaller number to the larger one.",
    why: "The total distance between the two numbers equals the amount left by subtraction.",
    caution:
      "Count the size of each jump. Counting both endpoints adds an extra unit.",
    explain:
      "Why do your jumps add to the difference even if someone else uses different jumps?",
    example: q("sub", 72, 48),
    make: (i) => {
      const b = i(14, 58);
      return q("sub", 10 * Math.ceil(b / 10) + 10 + i(1, 9), b);
    },
    work: ({ a, b }) => {
      const m = 10 * Math.floor(b / 10) + 10;
      return {
        hint: "Start at " + b + " and jump to " + m + ".",
        steps: [
          b + " to " + m + " adds " + (m - b),
          m + " to " + a + " adds " + (a - m),
          m - b + " + " + (a - m) + " = " + (a - b),
        ],
      };
    },
  },
  {
    id: "times-five",
    title: "Multiply by five with a half",
    stage: "Intermediate",
    level: 3,
    op: "mul",
    book: "benjamin",
    use: "Multiply by ten, then take half.",
    why: "Five groups are exactly half as many as ten groups. This works for odd starting numbers too.",
    caution:
      "With an odd number it can be easier to multiply by ten before halving.",
    explain: "Why is halving the tenfold total the same as taking five groups?",
    example: q("mul", 47, 5),
    make: (i) => q("mul", i(11, 99), 5),
    work: ({ a }) => ({
      hint: "Find ten copies of " + a + ".",
      steps: [a + " × 10 = " + 10 * a, 10 * a + " ÷ 2 = " + 5 * a],
    }),
  },
  {
    id: "percent-parts",
    title: "Build a percentage from parts",
    stage: "Intermediate",
    level: 4,
    op: "pct",
    book: "kelly",
    use: "Use 10% and 5% as building blocks for a less familiar rate.",
    why: "Percentages of the same whole can be added because each part uses the same unit of one hundredth.",
    caution: "Work out every share from the original whole.",
    explain:
      "How would you change a 35% calculation to find 45% of the same amount?",
    example: q("pct", 35, 240),
    make: (i) => q("pct", 10 * i(1, 5) + 5, 20 * i(3, 25)),
    work: ({ a, b }) => {
      const n = (a - 5) / 10;
      return {
        hint: "Find 10% by dividing by ten. Halve it for 5%.",
        steps: [
          "10% = " + b / 10 + " and 5% = " + b / 20,
          a - 5 + "% = " + n + " × " + b / 10 + " = " + (n * b) / 10,
          (n * b) / 10 + " + " + b / 20 + " = " + (a * b) / 100,
        ],
      };
    },
  },
  {
    id: "diff-squares",
    title: "Multiply either side of a midpoint",
    stage: "Advanced",
    level: 5,
    op: "mul",
    book: "handley",
    use: "For equally spaced factors, square their midpoint and subtract the squared gap.",
    why: "The opposite shifts cancel their linear parts when you expand the product, leaving the midpoint squared minus the gap squared.",
    caution:
      "Use the distance from one factor to the midpoint, which is half the full gap.",
    explain: "What makes this easier for 48 × 52 than for 43 × 68?",
    example: q("mul", 68, 72),
    make: (i) => {
      const m = 10 * i(3, 9),
        d = i(1, 8);
      return q("mul", m - d, m + d);
    },
    work: ({ a, b }) => {
      const m = (a + b) / 2,
        d = b - m;
      return {
        hint: "What number lies halfway between the factors?",
        steps: [
          "Midpoint " + m + ", gap " + d,
          m + "² = " + m * m + " and " + d + "² = " + d * d,
          m * m + " − " + d * d + " = " + a * b,
        ],
      };
    },
  },
  {
    id: "divide-25",
    title: "Turn division by 25 into hundredths",
    stage: "Expert",
    level: 6,
    op: "div",
    book: "kelly",
    use: "Multiply the dividend by four, then divide by one hundred.",
    why: "Four lots of 25 make 100. Multiplying both dividend and divisor by four preserves the quotient.",
    caution:
      "When dividing by 100, move the decimal point two places. The answer can include a fraction.",
    explain: "What would you change to divide by 125 using a similar idea?",
    example: q("div", 2475, 25),
    make: (i) => q("div", i(151, 799) * 5, 25),
    work: ({ a }) => ({
      hint: "What does 25 become if you multiply it by four?",
      steps: [
        a + " × 4 = " + a * 4,
        "25 × 4 = 100",
        a * 4 + " ÷ 100 = " + a / 25,
      ],
    }),
  },
];
