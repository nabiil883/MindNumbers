import { extraLessons } from "./extra-lessons";
import { studyLinks } from "./study-links";
import { key, prompt, seeded } from "./maths";
import type { Method, Op, Problem } from "./maths";

export const books = {
  kelly: {
    title: "Short-Cut Math",
    author: "Gerard W. Kelly",
    stage: "Beginner onwards",
    theme:
      "The course anchor for regrouping numbers, simplifying division and using familiar fractions.",
    url: "https://www.overdrive.com/media/1348137/short-cut-math",
    link: "Read a sample or find a library",
    colour: "ocean",
  },
  benjamin: {
    title: "Secrets of Mental Math",
    author: "Arthur Benjamin & Michael Shermer",
    stage: "Beginner",
    theme:
      "Place value and left-to-right calculation. Start here if you lose track of intermediate answers.",
    url: "https://www.penguinrandomhouse.com/books/11339/secrets-of-mental-math-by-arthur-benjamin-and-michael-shermer-with-a-foreword-by-bill-nye/",
    link: "Explore the publisher’s edition",
    colour: "mint",
  },
  handley: {
    title: "Speed Mathematics",
    author: "Bill Handley",
    stage: "Intermediate to expert",
    theme:
      "Reference numbers for multiplication. The lessons build from familiar anchors to products on either side of 100.",
    url: "https://books.google.com/books/about/Speed_Mathematics.html?id=I30gJQAACAAJ",
    link: "View the book details",
    colour: "gold",
  },
  talwalkar: {
    title: "The Best Mental Math Tricks",
    author: "Presh Talwalkar",
    stage: "Intermediate to advanced",
    theme:
      "Shortcuts with reasons. Use the squaring lesson to see how a digit pattern follows from algebra.",
    url: "https://mindyourdecisions.com/blog/2015/02/26/now-available-the-best-mental-math-tricks/",
    link: "Read the author’s introduction",
    colour: "plum",
  },
  trachtenberg: {
    title: "The Trachtenberg Speed System of Basic Mathematics",
    author: "Jakow Trachtenberg",
    stage: "Advanced",
    theme:
      "Digit-by-digit multiplication. Our ×11 lesson introduces neighbouring digits and carries.",
    url: "https://brownsbfs.co.uk/Product/Trachtenberg-Jakow/The-Trachtenberg-Speed-System-of-Basic-Mathematics/9780285629165",
    link: "Explore the UK edition",
    colour: "coral",
  },
  doerfler: {
    title: "Dead Reckoning",
    author: "Ronald W. Doerfler",
    stage: "Expert",
    theme:
      "Mental calculation beyond basic arithmetic. Use the root-estimation lesson as a first step towards calculating without instruments.",
    url: "https://www.simonandschuster.com/books/Dead-Reckoning/Ronald-W-Doerfler/9780884150879",
    link: "Read about the book",
    colour: "slate",
  },
} as const;
export type BookId = keyof typeof books;
export const stages = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Expert",
] as const;
export type Lesson = {
  id: string;
  title: string;
  stage: (typeof stages)[number];
  level: number;
  op: Op;
  book: BookId;
  use: string;
  why: string;
  caution: string;
  explain: string;
  example: Problem;
  make: (int: (low: number, high: number) => number) => Problem;
  work: (q: Problem) => { hint: string; steps: string[] };
};
const q = (op: Op, a: number, b = 0): Problem => ({ op, a, b });
export const lessons: Lesson[] = [
  {
    id: "bridge",
    title: "Bridge to ten",
    stage: "Beginner",
    level: 1,
    op: "add",
    book: "kelly",
    use: "When a small addition crosses a ten, fill the gap first.",
    why: "Moving part of the second number into the first preserves the sum. A full ten is easier to hold in your head.",
    caution:
      "Keep track of the part you used. Adding it again counts it twice.",
    explain: "How much of the second number did you move, and what was left?",
    example: q("add", 8, 7),
    make: (i) => {
      const a = i(4, 9);
      return q("add", a, i(11 - a, 9));
    },
    work: ({ a, b }) => {
      const gap = 10 - a,
        left = b - gap;
      return {
        hint: "How much would bring " + a + " up to 10?",
        steps: [
          b + " = " + gap + " + " + left,
          a + " + " + gap + " = 10",
          "10 + " + left + " = " + (a + b),
        ],
      };
    },
  },
  {
    id: "place",
    title: "Add from the left",
    stage: "Beginner",
    level: 2,
    op: "add",
    book: "benjamin",
    use: "For two-digit addition, add the tens before the units.",
    why: "Place value lets you split one number into parts. You only need to remember one running total.",
    caution: "A units sum can take you across another ten.",
    explain: "Which number did you keep whole, and why?",
    example: q("add", 46, 37),
    make: (i) => q("add", i(21, 78), 10 * i(2, 7) + i(2, 8)),
    work: ({ a, b }) => {
      const tens = b - (b % 10);
      return {
        hint: "Split " + b + " into tens and units.",
        steps: [
          b + " = " + tens + " + " + (b % 10),
          a + " + " + tens + " = " + (a + tens),
          a + tens + " + " + (b % 10) + " = " + (a + b),
        ],
      };
    },
  },
  {
    id: "round",
    title: "Round, then give back",
    stage: "Beginner",
    level: 2,
    op: "sub",
    book: "kelly",
    use: "When subtracting 19, 29 or another awkward number just below a ten, subtract the full ten first.",
    why: "Subtracting the larger number takes away too much. Adding the excess back restores the difference.",
    caution: "The correction goes up after you subtract too much.",
    explain: "Why does the final correction use addition?",
    example: q("sub", 74, 29),
    make: (i) => {
      const b = 10 * i(2, 7) - i(1, 2);
      return q("sub", b + i(13, 55), b);
    },
    work: ({ a, b }) => {
      const base = Math.ceil(b / 10) * 10;
      return {
        hint: "Round " + b + " up. How much extra would you take away?",
        steps: [
          "Round " + b + " up to " + base + ".",
          a + " − " + base + " = " + (a - base),
          a - base + " + " + (base - b) + " = " + (a - b),
        ],
      };
    },
  },
  {
    id: "divide",
    title: "Shrink a division",
    stage: "Intermediate",
    level: 3,
    op: "div",
    book: "kelly",
    use: "When both numbers are even, try halving both before dividing.",
    why: "Dividing the dividend and divisor by the same non-zero number leaves their ratio unchanged.",
    caution:
      "Halve both numbers each time. Halving just the dividend halves the answer.",
    explain: "How could you check the quotient using multiplication?",
    example: q("div", 168, 24),
    make: (i) => {
      const b = 4 * i(3, 8);
      return q("div", b * i(4, 19), b);
    },
    work: ({ a, b }) => ({
      hint: "Can you halve both numbers twice?",
      steps: [
        a + " ÷ " + b + " = " + a / 2 + " ÷ " + b / 2,
        a / 2 + " ÷ " + b / 2 + " = " + a / 4 + " ÷ " + b / 4,
        a / 4 + " ÷ " + b / 4 + " = " + a / b,
      ],
    }),
  },
  {
    id: "anchor",
    title: "Multiply from a known fact",
    stage: "Intermediate",
    level: 3,
    op: "mul",
    book: "benjamin",
    use: "When a factor is just above or below ten, begin with ten groups and adjust.",
    why: "Multiplication distributes over addition and subtraction. Nine groups have the same value as ten groups with one group removed.",
    caution: "The adjustment is a whole group for each unit of difference.",
    explain:
      "A hall has nine rows of 22 seats. How could a tenth row help you count the seats in the nine real rows?",
    example: q("mul", 22, 9),
    make: (i) => q("mul", i(6, 36), [7, 8, 9, 11, 12][i(0, 4)]),
    work: ({ a, b }) => {
      const gap = b - 10;
      return {
        hint: "What are ten groups of " + a + " worth?",
        steps: [
          "10 × " + a + " = " + 10 * a,
          Math.abs(gap) +
            " more or fewer groups are worth " +
            Math.abs(gap) * a +
            ".",
          10 * a +
            (gap < 0 ? " − " : " + ") +
            Math.abs(gap) * a +
            " = " +
            a * b,
        ],
      };
    },
  },
  {
    id: "quarters",
    title: "Think in quarters",
    stage: "Intermediate",
    level: 4,
    op: "pct",
    book: "kelly",
    use: "For 25% and 75%, use a quarter of the whole as your unit.",
    why: "A percentage counts parts per hundred. Twenty-five parts per hundred are one quarter.",
    caution: "For 75%, take three quarters of the original whole.",
    explain:
      "If you knew 25% of a bill, how would you find both the discount and the amount left?",
    example: q("pct", 75, 84),
    make: (i) => q("pct", i(0, 1) ? 75 : 25, 4 * i(6, 48)),
    work: ({ a, b }) => ({
      hint: "Halve " + b + " twice to find a quarter.",
      steps: [
        "Half of " + b + " is " + b / 2 + ".",
        "Half again is " + b / 4 + ".",
        a === 25
          ? "25% is one quarter: " + b / 4 + "."
          : "75% is three quarters: 3 × " + b / 4 + " = " + (3 * b) / 4 + ".",
      ],
    }),
  },
  {
    id: "ending-five",
    title: "Square numbers ending in 5",
    stage: "Intermediate",
    level: 4,
    op: "sq",
    book: "talwalkar",
    use: "When the final digit is 5, one small product gives the leading digits of the square.",
    why: "For n tens and 5 units, (10n + 5)² = 100n(n + 1) + 25.",
    caution:
      "The last two digits are always 25. The shortcut depends on the original number ending in 5.",
    explain: "Why do you multiply the leading part by its neighbour?",
    example: q("sq", 65),
    make: (i) => q("sq", 10 * i(1, 19) + 5),
    work: ({ a }) => {
      const n = (a - 5) / 10;
      return {
        hint:
          "Ignore the final 5 for a moment. What is " +
          n +
          " times the next whole number?",
        steps: [
          n + " × " + (n + 1) + " = " + n * (n + 1),
          "Put 25 after " + n * (n + 1) + ".",
          a + "² = " + a * a,
        ],
      };
    },
  },
  {
    id: "eleven",
    title: "Multiply by 11 with carries",
    stage: "Advanced",
    level: 4,
    op: "mul",
    book: "trachtenberg",
    use: "Build an eleven-times product by adding neighbouring digits from the right.",
    why: "Eleven copies are ten copies plus one copy. Lining up those two place-value patterns explains each neighbour sum.",
    caution: "When a column reaches ten, keep its units digit and carry left.",
    explain:
      "Where does the carry go when two neighbouring digits add to more than nine?",
    example: q("mul", 587, 11),
    make: (i) => q("mul", 100 * i(1, 9) + 10 * i(3, 9) + i(3, 9), 11),
    work: ({ a }) => {
      const digits = [0, ...String(a).split("").map(Number), 0],
        steps: string[] = [];
      let carry = 0;
      for (let i = digits.length - 1; i > 0; i--) {
        const sum = digits[i] + digits[i - 1] + carry;
        steps.push(
          digits[i] +
            " + " +
            digits[i - 1] +
            (carry ? " + " + carry + " carried" : "") +
            " = " +
            sum +
            " → write " +
            (sum % 10) +
            (sum >= 10 ? ", carry 1." : "."),
        );
        carry = Math.floor(sum / 10);
      }
      if (carry) steps.push("Place the remaining 1 on the left.");
      steps.push(a + " × 11 = " + a * 11);
      return {
        hint: "Imagine a zero at each end. Start with the rightmost neighbouring pair.",
        steps,
      };
    },
  },
  {
    id: "near-base",
    title: "Multiply around 100",
    stage: "Advanced",
    level: 5,
    op: "mul",
    book: "handley",
    use: "For two numbers close to 100, work with their small signed distances from 100.",
    why: "(100 + x)(100 + y) = 100(100 + x + y) + xy. One large product becomes a shift and a small correction.",
    caution:
      "If one factor is above 100 and the other below, the correction is negative.",
    explain: "What tells you whether to add or subtract the final correction?",
    example: q("mul", 97, 104),
    make: (i) => {
      const off = () => i(1, 9) * (i(0, 1) ? 1 : -1);
      return q("mul", 100 + off(), 100 + off());
    },
    work: ({ a, b }) => {
      const x = a - 100,
        y = b - 100,
        base = (a + y) * 100;
      return {
        hint: "Find each factor’s signed distance from 100.",
        steps: [
          "Offsets from 100: " + x + " and " + y + ".",
          "Shift the first factor by " +
            y +
            " to get " +
            (a + y) +
            ". Multiply by 100 to get " +
            base +
            ".",
          "The correction is (" + x + ") × (" + y + ") = " + x * y + ".",
          base + (x * y < 0 ? " − " : " + ") + Math.abs(x * y) + " = " + a * b,
        ],
      };
    },
  },
  {
    id: "eighth",
    title: "Find one eighth",
    stage: "Advanced",
    level: 5,
    op: "pct",
    book: "kelly",
    use: "For 12.5% of a quantity, halve it three times.",
    why: "Two lots of 12.5% make 25%. Double twice more and you reach 100%, so the original part was one eighth.",
    caution:
      "Keep half of the last result each time. Starting again from the whole repeats the first step.",
    explain:
      "Why do three halvings give an eighth even when the whole is not 100?",
    example: q("pct", 12.5, 376),
    make: (i) => q("pct", 12.5, 8 * i(17, 99)),
    work: ({ b }) => ({
      hint: "What is half, and then half of that?",
      steps: [
        b + " ÷ 2 = " + b / 2,
        b / 2 + " ÷ 2 = " + b / 4,
        b / 4 + " ÷ 2 = " + b / 8,
      ],
    }),
  },
  {
    id: "split-large",
    title: "Split a two-digit multiplier",
    stage: "Expert",
    level: 6,
    op: "mul",
    book: "benjamin",
    use: "For a three-digit number times a two-digit number, hold the tens product and add the units product.",
    why: "Every group has the same size. Separating 43 groups into 40 groups and 3 groups accounts for all 43 exactly once.",
    caution:
      "A tens digit represents ten times its face value. Keep the zero when you form the tens product.",
    explain:
      "Which partial product is useful as a quick lower bound for the final answer?",
    example: q("mul", 216, 43),
    make: (i) => q("mul", i(104, 299), 10 * i(2, 7) + i(2, 8)),
    work: ({ a, b }) => {
      const tens = b - (b % 10);
      return {
        hint: "Split " + b + " into " + tens + " and " + (b % 10) + ".",
        steps: [
          a + " × " + tens + " = " + a * tens,
          a + " × " + (b % 10) + " = " + a * (b % 10),
          a * tens + " + " + a * (b % 10) + " = " + a * b,
        ],
      };
    },
  },
  {
    id: "root",
    title: "Estimate a square root",
    stage: "Expert",
    level: 6,
    op: "root",
    book: "doerfler",
    use: "Bound a square root between consecutive integers, then choose the nearest whole number.",
    why: "Squares increase with positive numbers. The square of the halfway point tells you which integer the root is nearer.",
    caution:
      "Compare with the square of the halfway point. Precision matters near the boundary.",
    explain:
      "Why does squaring the halfway point settle the rounding decision?",
    example: q("root", 5187),
    make: (i) => {
      const n = i(51, 99);
      return q("root", n * n + i(1, 2 * n));
    },
    work: ({ a }) => {
      const n = Math.floor(Math.sqrt(a)),
        mid = n + 0.5;
      return {
        hint:
          "Which two consecutive whole numbers have squares either side of " +
          a +
          "?",
        steps: [
          n + "² = " + n * n + " and " + (n + 1) + "² = " + (n + 1) ** 2 + ".",
          mid + "² = " + n + " × " + (n + 1) + " + 0.25 = " + mid ** 2 + ".",
          a +
            (a < mid ** 2 ? " is below " : " is above ") +
            mid ** 2 +
            ", so √" +
            a +
            " rounds to " +
            Math.round(Math.sqrt(a)) +
            ".",
        ],
      };
    },
  },
  ...extraLessons,
];
export const lessonById = (id?: string) => lessons.find((l) => l.id === id);
export function lessonDeck(l: Lesson, count: number, seed: string): Problem[] {
  const rng = seeded(seed),
    int = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  const seen = new Set([key(l.example)]),
    out: Problem[] = [];
  while (out.length < count) {
    let item = l.make(int);
    for (let i = 0; i < 32 && seen.has(key(item)); i++) item = l.make(int);
    out.push(item);
    seen.add(key(item));
  }
  return out;
}
export function lessonMethod(l: Lesson, q: Problem): Method {
  return { name: l.title, ...l.work(q) };
}
export function readingBrief(l: Lesson) {
  const book = books[l.book];
  return [
    "Further study for “" + l.title + "”. Give clickable links and explain what to look for in each source.",
    book.title + " by " + book.author + " — " + book.url + ". " + book.theme,
    ...studyLinks(l.id).map(
      (r) => r.kind + " · " + r.title + " — " + r.url + ". " + r.note,
    ),
  ].join("\n");
}
export function lessonBrief(
  l: Lesson,
  evidence: string,
  site: string,
  deep = false,
  reflection = "",
  selected?: Problem,
) {
  const practice = selected ?? lessonDeck(
    l,
    1,
    l.id + "-tutor-" + new Date().toISOString().slice(0, 10),
  )[0];
  return [
    "Be my NumberSense mental maths tutor. Use ChatGPT’s Study mode approach for “" + l.title + "”. Ask one short question per turn and wait for my reasoning.",
    "Use an interest or real-life context only if I choose one. Otherwise use neutral examples, such as counters, patterns or distances.",
    "The method applies here: " + l.use + " Its underlying idea: " + l.why,
    "Start with " +
      prompt(practice) +
      (l.op === "root" ? " to the nearest whole number" : "") +
      ". Ask what first step I would take. Let me attempt it before showing an answer.",
    "Listen for this possible misunderstanding: " + l.caution +
      " If I get stuck, ask one guiding question. After my attempt, work through the step I missed and let me retry with fresh numbers. If I solve it fluently and explain why, move on.",
    deep
      ? "Build the concept in stages across our conversation. Show a concrete model, connect it to the symbols, and let me predict the next step in a worked example. Give me a nearby case where the shortcut needs adjusting and ask me to explain the difference. Fade the hints with an independent problem, then let me choose a method in an unfamiliar problem."
      : "Offer a concise explanation using one small worked example after my attempt. Give me an independent problem and offer to explore the reasoning further.",
    "For my teach-back, use this question when appropriate: " + l.explain +
      " Finish with one specific next lesson or exercise based on my answers and a short problem to retrieve from memory tomorrow.",
    readingBrief(l),
    "Use original examples. Describe how the book, reading and video support the topic. Attribute particular claims to a source only when verified. Never invent page numbers or video timestamps.",
    reflection ? "My attempted explanation, for feedback: " + reflection : "",
    "If the NumberSense coaching connection is available, use only my own practice history and ask before saving genuine answers. Record 0 when a response time is unknown.",
    evidence,
    "Return to this lesson: " + site + "/#lesson/" + l.id,
  ]
    .filter(Boolean)
    .join("\n");
}

export function application(l: Lesson, p: Problem): string {
  const { a, b } = p;
  switch (l.id) {
    case "near-double":
    case "bridge":
      return `You have ${a} counters and add ${b} more. How many counters do you have now?`;
    case "place":
      return `One photo album contains ${a} pictures and another contains ${b}. How many pictures are there altogether?`;
    case "count-up":
    case "round":
      return `A game starts with ${a} tiles. Players remove ${b} tiles. How many remain?`;
    case "divide-25":
      return (
        "A roll contains " +
        a +
        " metres of ribbon. Express its length in units of 25 metres, including any fractional unit."
      );
    case "divide":
      return (
        "Share " +
        a +
        " items equally between " +
        b +
        " boxes. How many items go in each box?"
      );
    case "percent-parts":
    case "eighth":
    case "quarters":
      return `A path is ${b} metres long. How many metres is ${a}% of the path?`;
    case "anchor":
      return `There are ${b} rows of ${a} seats in a hall. How many seats are there altogether?`;
    case "eleven":
      return (
        "There are " +
        a +
        " labels on each roll. How many labels are on eleven full rolls?"
      );
    case "diff-squares":
    case "times-five":
    case "split-large":
    case "near-base":
      return `A mosaic has ${a} rows with ${b} tiles in each row. How many tiles make up the mosaic?`;
    case "ending-five":
      return (
        "A square panel has sides of " +
        a +
        " centimetres. What is its area in square centimetres?"
      );
    case "root":
      return (
        "A square plot has an area of " +
        a +
        " square metres. Estimate the length of one side to the nearest whole metre."
      );
    default:
      return prompt(p);
  }
}
