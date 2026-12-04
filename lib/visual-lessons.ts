import { answer, type Problem } from "./maths";
import type { Lesson } from "./curriculum";

type Contrast = [string, string];
type Idea = {
  variants: [number, number][];
  notice: string;
  fit: string;
  distractors: [Contrast, Contrast];
  explain: string;
};
export const ideas: Record<string, Idea> = {
  bridge: {
    variants: [
      [7, 5],
      [9, 4],
      [6, 8],
      [5, 9],
    ],
    notice:
      "Watch the gold counters. Can you fill the ten without changing the total?",
    fit: "Which addition has enough units to fill the first ten and still leave some over?",
    distractors: [
      [
        "6 + 3",
        "Six needs four more. Three cannot fill the ten, so counting on is quicker.",
      ],
      ["4 + 6", "This makes exactly ten. There is no leftover part to add."],
    ],
    explain:
      "Explain where the moved units came from and why you count only the leftover ones after ten.",
  },
  "near-double": {
    variants: [
      [5, 6],
      [8, 10],
      [6, 7],
      [4, 6],
    ],
    notice:
      "Imagine two rows of seats. Make the rows equal in your head, then restore the extras.",
    fit: "Which pair differs by only one or two, so a double needs just a small adjustment?",
    distractors: [
      ["3 + 9", "The gap is six. Making ten with 9 + 1 takes less adjustment."],
      ["2 + 8", "These already make ten. Doubling either leaves a large gap."],
    ],
    explain:
      "Name the number you doubled and explain whether you added or removed the gap.",
  },
  place: {
    variants: [
      [32, 24],
      [58, 36],
      [67, 25],
      [49, 48],
    ],
    notice:
      "Keep the first number intact. See what happens when the units cross a ten.",
    fit: "Which second number has both tens and units to add?",
    distractors: [
      [
        "56 + 40",
        "The second number has no units left over. Add four tens in one jump.",
      ],
      ["43 + 8", "Eight has no tens. A jump to fifty is useful here."],
    ],
    explain:
      "Say what each digit of the second number is worth and how you dealt with any extra ten.",
  },
  round: {
    variants: [
      [63, 19],
      [85, 38],
      [102, 49],
      [51, 28],
    ],
    notice:
      "Subtracting a little too much is fine if you can see which way to move back.",
    fit: "Which subtraction becomes easier by taking away the next ten and giving back one or two?",
    distractors: [
      [
        "74 − 31",
        "Use 30 and take away one more. This correction goes in the opposite direction.",
      ],
      [
        "63 − 40",
        "Forty is already a full ten multiple. There is nothing to give back.",
      ],
    ],
    explain:
      "Say how much too much you removed and why the correction is positive.",
  },
  "count-up": {
    variants: [
      [53, 47],
      [81, 59],
      [62, 38],
      [94, 67],
    ],
    notice:
      "Think of the difference as a distance. Use the next ten as a stopping point.",
    fit: "Which pair is less than 30 apart with a multiple of ten between them?",
    distractors: [
      [
        "92 − 20",
        "Two tens can come straight off. Counting up would cover 72 units.",
      ],
      ["83 − 2", "Stepping back two is shorter than counting up from two."],
    ],
    explain:
      "Name the stopping point and explain why the two distances add up to the difference.",
  },
  divide: {
    variants: [
      [84, 12],
      [144, 16],
      [252, 28],
      [320, 32],
    ],
    notice:
      "Watch the size of each group shrink while the number of groups stays the same.",
    fit: "Which division lets you halve both numbers twice and still have whole numbers?",
    distractors: [
      [
        "28 ÷ 7",
        "Seven is odd. Think of seven times a missing number. Moving units between the two numbers would change the division.",
      ],
      [
        "54 ÷ 6",
        "One halving gives 27 ÷ 3. A second halving would introduce fractions.",
      ],
    ],
    explain:
      "Explain why scaling both quantities keeps the group count fixed, and what would happen if you halved just one.",
  },
  anchor: {
    variants: [
      [14, 11],
      [18, 8],
      [26, 12],
      [32, 7],
    ],
    notice:
      "Start with ten equal groups. Watch the correction switch direction as you cross ten.",
    fit: "Which second number is one, two or three away from ten?",
    distractors: [
      [
        "24 × 5",
        "Five is half of ten. Halving the ten-group total is useful here.",
      ],
      [
        "16 × 10",
        "The starting fact is already the answer. No adjustment is needed.",
      ],
    ],
    explain:
      "Name the number of groups you adjusted by and how many units each group contains.",
  },
  "times-five": {
    variants: [
      [24, 5],
      [63, 5],
      [85, 5],
      [98, 5],
    ],
    notice:
      "Five groups are half of ten groups, even when each group contains an odd number.",
    fit: "Which product can you find exactly by multiplying the first factor by ten and halving once?",
    distractors: [
      [
        "38 × 50",
        "Halving ten copies gives five copies. For fifty, halve a hundred copies.",
      ],
      [
        "68 × 25",
        "Twenty-five is a quarter of a hundred. Halve a hundred copies twice.",
      ],
    ],
    explain:
      "Explain why multiplying first keeps the halving easy, even for an odd number.",
  },
  quarters: {
    variants: [
      [25, 84],
      [75, 120],
      [25, 156],
      [75, 44],
    ],
    notice:
      "The whole stays fixed. Change the percentage and watch how many equal shares you need.",
    fit: "Which rate is exactly one or three quarters of the whole?",
    distractors: [
      ["20% of 80", "Twenty per cent is one fifth. Divide by five."],
      [
        "12.5% of 80",
        "This is half a quarter. Halve three times to find an eighth.",
      ],
    ],
    explain:
      "State the value of one share and the number of shares requested. Distinguish the share from the amount left.",
  },
  "percent-parts": {
    variants: [
      [15, 160],
      [25, 320],
      [45, 180],
      [55, 400],
    ],
    notice:
      "Build the rate from ten per cent pieces and one half-piece, all from the same whole.",
    fit: "Which rate is a whole number of ten per cent pieces plus exactly one five per cent piece?",
    distractors: [
      [
        "30% of 240",
        "Three full pieces already make 30%. Adding half a piece would overshoot.",
      ],
      [
        "32% of 240",
        "The extra two per cent needs a smaller unit, such as one per cent.",
      ],
    ],
    explain:
      "Explain how you made five per cent and why every share uses the original whole.",
  },
  "ending-five": {
    variants: [
      [15, 0],
      [35, 0],
      [95, 0],
      [115, 0],
    ],
    notice:
      "Split each side of a square into full tens and a strip of five. Find where the final 25 comes from.",
    fit: "Which square allows you to multiply the leading part by its successor and append 25?",
    distractors: [
      [
        "56²",
        "The final digit is six. The corner and both strips change, so appending 25 fails.",
      ],
      [
        "150²",
        "The number must end in five. You could square 15 and multiply the result by 100.",
      ],
    ],
    explain:
      "Explain why the two strips add another hundred times the leading part and why the corner contributes 25.",
  },
  eleven: {
    variants: [
      [213, 11],
      [347, 11],
      [689, 11],
      [999, 11],
    ],
    notice:
      "Watch the columns from right to left. A carry can push the next column over ten too.",
    fit: "Which multiplier makes one shifted copy plus one original copy?",
    distractors: [
      [
        "347 × 12",
        "Twelve copies require ten copies plus two originals. Neighbour sums alone miss one copy.",
      ],
      [
        "347 × 101",
        "The shifted copy moves two columns. Adjacent digits no longer line up.",
      ],
    ],
    explain:
      "Show how you carried into the next column, including any extra leading digit.",
  },
  "near-base": {
    variants: [
      [98, 96],
      [103, 106],
      [99, 108],
      [92, 104],
    ],
    notice:
      "Treat a shortfall as negative. Watch the final correction change sign when just one factor crosses 100.",
    fit: "Which pair has both factors within ten of 100?",
    distractors: [
      [
        "99 × 42",
        "Only one factor is near 100. Use 42 × 100 minus one copy of 42.",
      ],
      [
        "48 × 52",
        "Both factors are near 50. Squaring 50 and subtracting 2² uses their symmetry.",
      ],
    ],
    explain:
      "Give both offsets with their signs. Explain why their product must be included.",
  },
  eighth: {
    variants: [
      [12.5, 80],
      [12.5, 152],
      [12.5, 248],
      [12.5, 600],
    ],
    notice:
      "Each cut halves what is left. Track the fraction of the original whole after each cut.",
    fit: "Which rate is exactly three successive halvings of the whole?",
    distractors: [
      [
        "12% of 400",
        "An eighth would give 12.5%. For 12%, combine 10% and 2%.",
      ],
      ["6.25% of 400", "This is half an eighth. You need a fourth halving."],
    ],
    explain:
      "Name the three fractions in order and explain why an eighth is 12.5%.",
  },
  "split-large": {
    variants: [
      [125, 24],
      [146, 32],
      [208, 56],
      [304, 72],
    ],
    notice:
      "Imagine rows of seats. A block of forty rows and a block of three rows both have the same width.",
    fit: "Which multiplier has a non-zero tens part and a non-zero units part, with no hundreds?",
    distractors: [
      ["216 × 40", "There are no extra units. Multiply by four, then by ten."],
      [
        "216 × 103",
        "Split into one hundred and three. The same grouping idea works, but the large part is hundreds.",
      ],
    ],
    explain:
      "Explain the place value of the tens digit and why both partial products use the full first factor.",
  },
  root: {
    variants: [
      [5256, 0],
      [5257, 0],
      [5300, 0],
      [9900, 0],
    ],
    notice:
      "A square root is a side length. Keep an eye on the area of the square with a halfway side.",
    fit: "Which question needs a decision between two neighbouring whole roots?",
    distractors: [
      [
        "√4900",
        "This is exactly 70 because 70² is 4,900. No rounding is needed.",
      ],
      [
        "√6400",
        "This is exactly 80 because 80² is 6,400. No midpoint test is needed.",
      ],
    ],
    explain:
      "Name the two bounding roots and explain why you square the halfway side length before comparing areas.",
  },
  "diff-squares": {
    variants: [
      [49, 51],
      [76, 84],
      [93, 107],
      [32, 48],
    ],
    notice:
      "The two factors sit equally far from a friendly midpoint. The missing piece is a small square.",
    fit: "Which pair sits equally far either side of a multiple of ten?",
    distractors: [
      [
        "68 × 71",
        "The midpoint is 69.5. The identity still works, but the square is less convenient.",
      ],
      [
        "64 × 68",
        "These centre on 66. The identity works, but squaring the midpoint takes more effort.",
      ],
    ],
    explain:
      "Explain why the opposite middle terms cancel and why you subtract the square of the distance.",
  },
  "divide-25": {
    variants: [
      [650, 25],
      [775, 25],
      [830, 25],
      [1245, 25],
    ],
    notice:
      "Four lots of 25 make 100. Scale the amount by four as well and watch where the decimal point goes.",
    fit: "Which divisor turns into exactly 100 when multiplied by four?",
    distractors: [
      [
        "650 ÷ 20",
        "Twenty needs a factor of five to reach 100. Multiply both numbers by five.",
      ],
      [
        "650 ÷ 50",
        "Fifty needs a factor of two to reach 100. Double both numbers.",
      ],
    ],
    explain:
      "Explain why you multiply the amount by four before dividing by 100, including what any decimal part represents.",
  },
};
export function examples(l: Lesson): Problem[] {
  return [
    l.example,
    ...ideas[l.id].variants.map(([a, b]) => ({ op: l.op, a, b })),
  ];
}
export type Beat = { heading: string; line: string; body: string };
const beat = (heading: string, line: string, body: string): Beat => ({
  heading,
  line,
  body,
});
export function story(
  id: string,
  q: Problem,
): { steps: Beat[]; other: string } {
  const { a, b } = q,
    z = answer(q);
  const show = (x: Beat, y: Beat, w: Beat, other: string) => ({
    steps: [x, y, w],
    other,
  });
  switch (id) {
    case "bridge": {
      const gap = 10 - a,
        r = b - gap;
      return show(
        beat(
          "Find the empty places",
          a + " + ? = 10",
          "The blue counters stay put. Count the empty spaces in their frame. That tells you how much to borrow from the gold group.",
        ),
        beat(
          "Move only what you need",
          b + " = " + gap + " + " + r,
          "Move " +
            gap +
            " gold counters into the frame. You still have " +
            r +
            " outside. Nothing was added or lost.",
        ),
        beat(
          "Read the full ten and the rest",
          "10 + " + r + " = " + z,
          "The moved counters already belong to the ten. Count only the ones still outside.",
        ),
        "Start from the other side. Give " +
          (10 - b) +
          " of the " +
          a +
          " to the " +
          b +
          ". That makes 10 + " +
          (z - 10) +
          " again. Either direction preserves the total. This move would change a division such as 28 ÷ 7.",
      );
    }
    case "near-double": {
      const d = b - a;
      return show(
        beat(
          "Find the matching rows",
          a + " + " + a + " = " + 2 * a,
          "Cover the extra gold dots. The matching rows give you a double you may already know.",
        ),
        beat(
          "Count what you covered",
          b + " − " + a + " = " + d,
          "The longer row has " +
            d +
            " extra. Doubling the shorter row leaves these out.",
        ),
        beat(
          "Restore the extras",
          2 * a + " + " + d + " = " + z,
          "The rows now contain exactly the original two amounts.",
        ),
        "Double the larger number instead. That gives " +
          2 * b +
          ". Remove the " +
          d +
          " extra you counted twice to get " +
          z +
          ".",
      );
    }
    case "place": {
      const u = b % 10,
        t = b - u;
      return show(
        beat(
          "Read the digit values",
          b + " = " + t + " + " + u,
          "The left digit counts tens. Leave the first number intact so you only have one running total.",
        ),
        beat(
          "Take the large jump",
          a + " + " + t + " = " + (a + t),
          "Adding whole tens keeps the units digit unchanged.",
        ),
        beat(
          "Finish with the short jump",
          a + t + " + " + u + " = " + z,
          (a % 10) + u >= 10
            ? "The units make another ten. It is already included in the jump."
            : "Here the units fit without making another ten.",
        ),
        "Group by place instead. The full tens give " +
          (a - (a % 10) + t) +
          " and the units give " +
          ((a % 10) + u) +
          ". Combine them to get " +
          z +
          ".",
      );
    }
    case "round": {
      const m = Math.ceil(b / 10) * 10,
        d = m - b;
      return show(
        beat(
          "Choose a friendly amount",
          b + " = " + m + " − " + d,
          "The next full ten is just " + d + " above the amount to remove.",
        ),
        beat(
          "Go a little too far",
          a + " − " + m + " = " + (a - m),
          "The large backwards jump takes away " +
            d +
            " too much. Predict which direction the next jump must go.",
        ),
        beat(
          "Undo the excess",
          a - m + " + " + d + " = " + z,
          "The short jump goes forward. Subtracting again would double the error.",
        ),
        "Keep the gap fixed by increasing both numbers by " +
          d +
          ". Now compute " +
          (a + d) +
          " − " +
          m +
          " = " +
          z +
          ". Both endpoints moved together.",
      );
    }
    case "count-up": {
      const m = Math.ceil(b / 10) * 10;
      return show(
        beat(
          "Start at the smaller number",
          b + " → " + a,
          "Think of subtraction as the distance between two positions. You can travel forwards to measure it.",
        ),
        beat(
          "Stop at a full ten",
          b + " + " + (m - b) + " = " + m,
          "Count the gaps between positions. Counting the starting point adds one too many.",
        ),
        beat(
          "Combine both distances",
          m - b + " + " + (a - m) + " = " + z,
          "The second jump takes you from " +
            m +
            " to " +
            a +
            ". Both jumps together cover the whole gap.",
        ),
        "Subtract in parts. Start with " +
          a +
          " − " +
          (b - (b % 10)) +
          " = " +
          (a - b + (b % 10)) +
          ". Then remove " +
          (b % 10) +
          " more to get " +
          z +
          ". Check by adding " +
          b +
          " back.",
      );
    }
    case "divide":
      return show(
        beat(
          "Ask how many groups fit",
          a + " ÷ " + b,
          "Imagine cutting a length into equal pieces. Measure both the full length and one piece in units twice as large.",
        ),
        beat(
          "Halve both measurements",
          a / 2 + " ÷ " + b / 2,
          "Both readings halve. The physical length and the number of pieces stay the same. Halve both again.",
        ),
        beat(
          "Divide the smaller pair",
          a / 4 + " ÷ " + b / 4 + " = " + z,
          "Scaling both numbers by the same non-zero factor keeps their ratio. Moving units from one number to the other would change it.",
        ),
        "Count groups by multiplication. " +
          (z - 1) +
          " groups of " +
          b +
          " use " +
          (a - b) +
          ". Exactly " +
          b +
          " remains, so one more group fits. Check " +
          z +
          " × " +
          b +
          " = " +
          a +
          ".",
      );
    case "anchor": {
      const d = Math.abs(b - 10),
        sign = b < 10 ? "−" : "+";
      return show(
        beat(
          "Price up ten groups",
          a + " × 10 = " + 10 * a,
          "Imagine ten equal boxes. You can value them all with a single shift in place value.",
        ),
        beat(
          b < 10 ? "Remove surplus boxes" : "Find the extra boxes",
          d + " × " + a + " = " + d * a,
          "The gap counts boxes. Each box contains " +
            a +
            " units, so adjust by the whole value of those boxes.",
        ),
        beat(
          "Adjust in the right direction",
          10 * a + " " + sign + " " + d * a + " = " + z,
          b < 10
            ? "Fewer than ten boxes must cost less."
            : "More than ten boxes must cost more.",
        ),
        "Split the other factor. " +
          (a - (a % 10)) +
          " × " +
          b +
          " gives " +
          (a - (a % 10)) * b +
          " and " +
          (a % 10) +
          " × " +
          b +
          " gives " +
          (a % 10) * b +
          ". The total is " +
          z +
          ".",
      );
    }
    case "times-five":
      return show(
        beat(
          "Picture five equal packs",
          "5 = 10 ÷ 2",
          "Two identical sets of five packs would give ten. Make the bigger calculation first.",
        ),
        beat(
          "Find ten packs",
          a + " × 10 = " + 10 * a,
          "The result ends in zero, so you can always halve it without a fraction when the starting number is whole.",
        ),
        beat(
          "Keep one of the two sets",
          10 * a + " ÷ 2 = " + z,
          "The two halves have the same value. Either half represents five packs.",
        ),
        "Halve first and multiply by ten. " +
          a +
          " ÷ 2 = " +
          a / 2 +
          ", then " +
          a / 2 +
          " × 10 = " +
          z +
          ". " +
          (a % 2
            ? "The decimal is why multiplying first can feel easier."
            : "Here both orders keep whole numbers."),
      );
    case "quarters": {
      const n = a / 25;
      return show(
        beat(
          "Share the whole equally",
          "100% ÷ 4 = 25%",
          "Four equal shares cover the whole. Each represents the same fraction, whatever the starting amount.",
        ),
        beat(
          "Value one share",
          b + " ÷ 4 = " + b / 4,
          "Halve to get " +
            b / 2 +
            ", then halve again. Each quarter is worth " +
            b / 4 +
            ".",
        ),
        beat(
          "Select the requested shares",
          n + " × " + b / 4 + " = " + z,
          a +
            "% takes " +
            n +
            " of the four equal shares. The unselected amount is " +
            (b - z) +
            ".",
        ),
        a === 75
          ? "Take away the missing quarter. " +
              b +
              " − " +
              b / 4 +
              " = " +
              z +
              ". This is often faster than multiplying by three."
          : "Use 20% plus 5%. One fifth is " +
              b / 5 +
              " and a quarter of that is " +
              b / 20 +
              ". Together they make " +
              z +
              ".",
      );
    }
    case "percent-parts": {
      const n = (a - 5) / 10;
      return show(
        beat(
          "Build one tenth",
          b + " ÷ 10 = " + b / 10,
          "All the pieces refer to the original whole. Each full piece represents ten per cent.",
        ),
        beat(
          "Make a half-piece",
          b / 10 + " ÷ 2 = " + b / 20,
          "One half of ten per cent is five per cent. Combine it with " +
            n +
            " full pieces.",
        ),
        beat(
          "Add shares of the same whole",
          (n * b) / 10 + " + " + b / 20 + " = " + z,
          a -
            5 +
            "% contributes " +
            (n * b) / 10 +
            ". The remaining 5% contributes " +
            b / 20 +
            ".",
        ),
        "Use only five per cent pieces. You need " +
          a / 5 +
          " of them, so " +
          a / 5 +
          " × " +
          b / 20 +
          " = " +
          z +
          ".",
      );
    }
    case "ending-five": {
      const n = (a - 5) / 10;
      return show(
        beat(
          "Cut the square into four parts",
          a + " = " + 10 * n + " + 5",
          "The large square contributes " +
            100 * n * n +
            ". The two strips each measure " +
            10 * n +
            " by 5. The small corner measures 5 by 5.",
        ),
        beat(
          "Join the two strips",
          n + " × " + (n + 1) + " = " + n * (n + 1),
          "Together the strips add " +
            100 * n +
            ". Measured in hundreds, the large square and strips give " +
            n +
            "² + " +
            n +
            " = " +
            n +
            " × " +
            (n + 1) +
            ".",
        ),
        beat(
          "Put the corner back",
          100 * n * (n + 1) + " + 25 = " + z,
          "The corner always contributes 25. Multiplying the leading product by 100 leaves exactly two places for it. Keep every digit before the final five.",
        ),
        "Expand directly. " +
          100 * n * n +
          " + " +
          50 * n +
          " + " +
          50 * n +
          " + 25 = " +
          z +
          ". This longer route explains the shortcut.",
      );
    }
    case "eleven": {
      const u = a % 10,
        t = Math.floor(a / 10) % 10,
        h = Math.floor(a / 100),
        c = Math.floor((t + u) / 10),
        v = h + t + c;
      return show(
        beat(
          "Line up ten copies and one more",
          a + " × 11 = " + 10 * a + " + " + a,
          "Start on the right. The units digit is " +
            u +
            ". In the next column, the neighbouring digits meet.",
        ),
        beat(
          "Write one digit and carry the rest",
          t + " + " + u + " = " + (t + u),
          "Write " +
            ((t + u) % 10) +
            " in the tens column. Carry " +
            c +
            " to the hundreds. There you get " +
            h +
            " + " +
            t +
            " + " +
            c +
            " = " +
            v +
            ".",
        ),
        beat(
          "Finish the left side",
          a + " × 11 = " + z,
          "Write " +
            (v % 10) +
            " in the hundreds column. The leading part is " +
            h +
            " + " +
            Math.floor(v / 10) +
            " = " +
            Math.floor(z / 1000) +
            ". Keep both digits if that makes ten.",
        ),
        "Split by place. " +
          100 * h +
          " × 11 gives " +
          1100 * h +
          ", " +
          10 * t +
          " × 11 gives " +
          110 * t +
          " and " +
          u +
          " × 11 gives " +
          11 * u +
          ". They total " +
          z +
          ".",
      );
    }
    case "near-base": {
      const x = a - 100,
        y = b - 100;
      return show(
        beat(
          "Measure from 100",
          a + " − 100 = " + x + "   ·   " + b + " − 100 = " + y,
          "Keep the signs. Below the base means a negative offset. Above it means a positive one.",
        ),
        beat(
          "Combine the full hundreds",
          "100 × (100 + (" + x + ") + (" + y + ")) = " + 100 * (a + y),
          "Expanding the two factors gives the base square, two strips and a corner. This line covers everything except the corner.",
        ),
        beat(
          "Include the signed corner",
          100 * (a + y) + " + (" + x * y + ") = " + z,
          "The corner is (" +
            x +
            ") × (" +
            y +
            ") = " +
            x * y +
            (x * y < 0
              ? ". The offsets have opposite signs, so subtract the corner."
              : x < 0
                ? ". Both strips were removed, counting their overlap twice. Add that corner back once."
                : ". The two extra strips leave a corner to fill. Add its area."),
        ),
        "Split only the second factor. " +
          a +
          " × 100 = " +
          100 * a +
          ". Then adjust by " +
          a +
          " × (" +
          y +
          ") = " +
          a * y +
          ". This also gives " +
          z +
          ".",
      );
    }
    case "eighth":
      return show(
        beat(
          "Halve the whole",
          b + " ÷ 2 = " + b / 2,
          "Two equal shares each contain 50% of the original amount. Keep one.",
        ),
        beat(
          "Halve that share",
          b / 2 + " ÷ 2 = " + b / 4,
          "Each of the four equal shares is now 25% of the original.",
        ),
        beat(
          "Halve once more",
          b / 4 + " ÷ 2 = " + z,
          "One of eight equal shares is 100% ÷ 8 = 12.5%. Halving again would give 6.25%.",
        ),
        "Start from a tenth. 10% is " +
          b / 10 +
          ". A quarter of that is 2.5%, or " +
          b / 40 +
          ". Add them to get " +
          z +
          ".",
      );
    case "split-large": {
      const u = b % 10,
        t = b - u;
      return show(
        beat(
          "Split the width of a rectangle",
          b + " = " + t + " + " + u,
          "Keep the height fixed at " +
            a +
            ". Every column contains that many units.",
        ),
        beat(
          "Find the large block",
          a + " × " + t + " = " + a * t,
          "Multiply by " +
            t / 10 +
            " and then by ten. The tens digit stands for whole groups of ten columns.",
        ),
        beat(
          "Add the narrow block",
          a * t + " + " + a * u + " = " + z,
          "The remaining " +
            u +
            " columns contribute " +
            a * u +
            ". The two rectangles cover the original area exactly.",
        ),
        "Split the height instead. " +
          (a - (a % 100)) +
          " × " +
          b +
          " gives " +
          (a - (a % 100)) * b +
          ". The other " +
          (a % 100) +
          " rows give " +
          (a % 100) * b +
          ". Together they give " +
          z +
          ".",
      );
    }
    case "root": {
      const n = Math.floor(Math.sqrt(a)),
        m = (n + 0.5) ** 2;
      return show(
        beat(
          "Find the neighbouring side lengths",
          n + "² = " + n * n + "   ·   " + (n + 1) + "² = " + (n + 1) ** 2,
          "The area is between these squares. The side must lie between " +
            n +
            " and " +
            (n + 1) +
            ".",
        ),
        beat(
          "Square the halfway side",
          n + 0.5 + "² = " + m,
          "We are rounding a length. The dividing point is the area of a square whose side is halfway between the two possible lengths.",
        ),
        beat(
          a < m ? "Choose the lower root" : "Choose the upper root",
          "√" + a + " ≈ " + z,
          a +
            " is " +
            (a < m ? "below " : "above ") +
            m +
            ". Try the two examples either side of this boundary and watch the rounded result change.",
        ),
        "A quicker exact boundary is " +
          n +
          " × " +
          (n + 1) +
          " + 0.25 = " +
          m +
          ". Expanding (" +
          n +
          " + 0.5)² gives the same expression.",
      );
    }
    case "diff-squares": {
      const m = (a + b) / 2,
        d = (b - a) / 2;
      return show(
        beat(
          "Find the centre",
          "(" + a + " + " + b + ") ÷ 2 = " + m,
          "Each factor is " +
            d +
            " away from the midpoint. One is smaller by exactly as much as the other is larger.",
        ),
        beat(
          "Find the missing square",
          d + "² = " + d * d,
          "In (" +
            m +
            " − " +
            d +
            ") × (" +
            m +
            " + " +
            d +
            "), the two strips of area " +
            m * d +
            " cancel. The remaining corner has a minus sign.",
        ),
        beat(
          "Subtract the correction",
          m * m + " − " + d * d + " = " + z,
          "The rectangle is slightly smaller than the midpoint square. Adding the correction would make it larger.",
        ),
        "Work from the smaller factor. " +
          a +
          " × " +
          m +
          " = " +
          a * m +
          ". Add " +
          a +
          " × " +
          d +
          " = " +
          a * d +
          " to get " +
          z +
          ".",
      );
    }
    case "divide-25":
      return show(
        beat(
          "Turn 25 into a hundred",
          "25 × 4 = 100",
          "Imagine measuring in quarter-units. The group size becomes four times as large in the new units.",
        ),
        beat(
          "Scale the amount as well",
          a + " × 4 = " + 4 * a,
          "Both readings change together. The number of groups that fit stays fixed.",
        ),
        beat(
          "Read groups of a hundred",
          4 * a + " ÷ 100 = " + z,
          "Dividing by 100 shifts the decimal point two places left. Keep any fractional part because part of a group can remain.",
        ),
        "Divide by five twice because 25 = 5 × 5. " +
          a +
          " ÷ 5 = " +
          a / 5 +
          ", then " +
          a / 5 +
          " ÷ 5 = " +
          z +
          ".",
      );
    default:
      throw Error("Missing visual lesson");
  }
}
