type Source = {
  kind: "Read online" | "Watch on YouTube";
  title: string;
  url: string;
  note: string;
};
const read = (title: string, url: string, note: string): Source => ({
  kind: "Read online",
  title,
  url,
  note,
});
const watch = (title: string, id: string, note: string): Source => ({
  kind: "Watch on YouTube",
  title,
  url: "https://www.youtube.com/watch?v=" + id,
  note,
});
const links = {
  bridge: [
    read(
      "Oak National Academy · Bridging through 10",
      "https://www.thenational.academy/pupils/lessons/addition-by-bridging-through-10/overview",
      "Use the ten-frame to see which units move.",
    ),
    watch(
      "Making ten to add",
      "DFsqigZCNpU",
      "Pause before the split and predict how many units are left.",
    ),
  ],
  place: [
    read(
      "Oak National Academy · Partition two-digit numbers",
      "https://www.thenational.academy/teachers/lessons/partition-two-digit-numbers-into-tens-and-ones",
      "Use the examples to name the tens and ones aloud.",
    ),
    watch(
      "Khan Academy · Breaking apart two-digit addition",
      "UjfmOmPARyk",
      "Compare splitting one addend with splitting both.",
    ),
  ],
  round: [
    read(
      "Oak National Academy · Efficient subtraction",
      "https://www.thenational.academy/teachers/lessons/use-efficient-methods-to-solve-subtraction-equations",
      "Choose which subtractions suit compensation.",
    ),
    watch(
      "Khan Academy · Alternate mental subtraction",
      "GBtcGO44e-A",
      "Track the direction of the adjustment.",
    ),
  ],
  divide: [
    read(
      "Oak National Academy · Scaling both sides of division",
      "https://www.thenational.academy/pupils/lessons/explain-the-effect-on-the-quotient-when-scaling-the-dividend-and-the-divisor-by-the-same-amount/overview",
      "Check what happens to the quotient as both numbers change.",
    ),
    watch(
      "Khan Academy · Dividing multiples of ten",
      "dejocl4sYfw",
      "A related example of using place value to simplify division.",
    ),
  ],
  groups: [
    read(
      "Oak National Academy · Use known facts to multiply",
      "https://www.thenational.academy/teachers/programmes/maths-primary-ks2/units/apply-the-distributive-law-to-multiplication/lessons/use-knowledge-of-the-distributive-law-to-calculate-products-using-known-times-tables",
      "Compare two ways to split a group.",
    ),
    watch(
      "Khan Academy · The distributive property",
      "zRgnVbh6psI",
      "Look for the partial products and explain how they recombine.",
    ),
  ],
  percent: [
    read(
      "Corbettmaths · Percentages without a calculator",
      "https://corbettmaths.com/2012/08/20/percentages-of-amounts-non-calculator/",
      "Use the practice questions to test a benchmark share of an amount.",
    ),
    watch(
      "Corbettmaths · Percentages of amounts",
      "9QKc5bZPLv0",
      "Watch for familiar fractions and percentages of the same whole.",
    ),
  ],
  five: [
    read(
      "Harvey Mudd College · Squares ending in 5",
      "https://math.hmc.edu/funfacts/squares-ending-in-5/",
      "Read the algebra underneath the last two digits.",
    ),
    watch(
      "Mathematics with Juan · Squaring without a calculator",
      "p9YSWOpSmzg",
      "Follow the example for numbers ending in five, then try another.",
    ),
  ],
  eleven: [
    read(
      "Harvey Mudd College · Multiplication by 11",
      "https://math.hmc.edu/funfacts/multiplication-by-11/",
      "Trace the carry when two neighbouring digits add to ten or more.",
    ),
    watch(
      "tecmath · Multiply by eleven",
      "YyttDL3M5e0",
      "Try a new two-digit number before the explanation.",
    ),
  ],
  near: [
    read(
      "Mind Your Decisions · Multiply close to 100",
      "https://mindyourdecisions.com/blog/2025/10/26/multiply-numbers-close-to-100-in-your-head/",
      "Follow the signed offsets above and below the base.",
    ),
    watch(
      "Mind Your Decisions · Multiplication near 100",
      "chJAVzySoyA",
      "Predict whether the correction will be positive or negative.",
    ),
  ],
  roots: [
    read(
      "Khan Academy · Approximate square roots",
      "https://www.khanacademy.org/math/cc-eighth-grade-math/cc-8th-numbers-operations/cc-8th-approximating-irrational-numbers/e/square_roots_2",
      "Find the two neighbouring integer roots before you round.",
    ),
    watch(
      "Khan Academy · Approximating square roots",
      "EFVrAk61xjE",
      "Practise bracketing first, then use the lesson’s halfway test.",
    ),
  ],
  doubles: [
    read(
      "Oak National Academy · Calculate near doubles",
      "https://www.thenational.academy/teachers/lessons/use-knowledge-of-doubles-to-calculate-near-doubles",
      "Compare doubling the smaller number with doubling the larger one.",
    ),
    watch(
      "Near doubles strategy",
      "kTJUBavywCE",
      "Pause when the pair differs by one and choose your anchor.",
    ),
  ],
  count: [
    read(
      "PBS Math Mights · Two-digit differences",
      "https://www.pbs.org/video/differences-with-2-digit-numbers-qy1v9k/",
      "Use the number-line jumps to keep track of the distance.",
    ),
    watch(
      "Subtraction by counting up",
      "uXITCu-O4tw",
      "Name the size of each jump before adding them.",
    ),
  ],
  times: [
    read(
      "Oak National Academy · Five and ten times tables",
      "https://www.thenational.academy/teachers/lessons/use-knowledge-of-the-5-and-10-times-tables-to-solve-problems",
      "Relate ten groups to half as many groups.",
    ),
    watch(
      "Multiplying by 5 · Half of ten",
      "dkbM_FZtmSw",
      "Try the same operation with an odd starting number.",
    ),
  ],
  squares: [
    read(
      "Harvey Mudd College · Difference of squares",
      "https://math.hmc.edu/funfacts/difference-of-squares/",
      "Use the midpoint to turn a product into two squares.",
    ),
    watch(
      "Khan Academy · Difference of squares",
      "bFtjG45-Udk",
      "Background on the algebraic identity behind the arithmetic trick.",
    ),
  ],
  twentyfive: [
    read(
      "Mental calculation guide · Division by 25",
      "https://www.bacupstsavioursprimary.co.uk/wp-content/uploads/2024/03/Mental-Calculations-Policy-Multiplication-and-Division-NC2014-final-1.pdf#page=55",
      "Find the worked division-by-25 method in the PDF.",
    ),
    watch(
      "How to divide by 25",
      "1cbxhr-bDVk",
      "Check how multiplying by four turns twenty-five into a hundred.",
    ),
  ],
};
const map: Record<string, keyof typeof links> = {
  bridge: "bridge",
  place: "place",
  round: "round",
  divide: "divide",
  anchor: "groups",
  quarters: "percent",
  "ending-five": "five",
  eleven: "eleven",
  "near-base": "near",
  eighth: "percent",
  "split-large": "groups",
  root: "roots",
  "near-double": "doubles",
  "count-up": "count",
  "times-five": "times",
  "percent-parts": "percent",
  "diff-squares": "squares",
  "divide-25": "twentyfive",
};
export function studyLinks(id: string): Source[] {
  return links[map[id]] ?? [];
}
