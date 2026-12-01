type Guide = { recognise: string; mistake: string; check: string };
export const guides: Record<string, Guide> = {
  "near-double": {
    recognise: "Choose neighbours, such as 8 and 9, when you know a double.",
    mistake:
      "For 8 + 9, double 8 and add one. Doubling 9 calls for subtracting one.",
    check: "Count up from 9 by 8 to check 17.",
  },
  "count-up": {
    recognise:
      "Look for a small gap or friendly multiples of ten along the way.",
    mistake:
      "From 47 to 50 is a jump of three, even though you say four number names if you include 47.",
    check:
      "Add the gap to the smaller number. You should land on the larger one.",
  },
  "times-five": {
    recognise: "Try it when you see five identical groups.",
    mistake:
      "For 47 × 5, halving gives 23.5. If that feels awkward, do 470 ÷ 2 first.",
    check:
      "Double the product. It should make ten copies of the original number.",
  },
  "percent-parts": {
    recognise: "Look for rates ending in 5 that split into tens and a five.",
    mistake:
      "35% of 240 is 30% plus 5% of 240. Taking 5% of the 30% share changes the amount.",
    check:
      "35% is greater than one quarter and less than half. Check the exact sum against these bounds.",
  },
  "diff-squares": {
    recognise:
      "Find two factors equally far from a number whose square you know.",
    mistake: "For 68 × 72 the offset from 70 is 2. Subtract 4 from 4,900.",
    check: "Expand 68 × (70 + 2) to check 4,896 by another route.",
  },
  "divide-25": {
    recognise:
      "Use this with a divisor of exactly 25, including when the answer has decimals.",
    mistake:
      "650 × 4 gives 2,600. Divide by 100 to get 26 groups, each worth 25.",
    check:
      "Multiply the answer by 25 and check that the original quantity comes back.",
  },
  bridge: {
    recognise:
      "Look at the first number and ask how many more make ten. Split the second number into that gap and a leftover part.",
    mistake:
      "With 28 + 7, move 2 across and keep the other 5. You now have 30 + 5. The operation is still addition.",
    check:
      "Work backwards. If the answer is 35, taking away the original 7 should return 28.",
  },
  place: {
    recognise:
      "Keep one number whole. Name the tens and units of the other aloud before you start.",
    mistake:
      "In 46 + 37, adding 30 takes you to 76. The 7 is still waiting to be added.",
    check: "Round 37 to 40. The exact total should be three less than 46 + 40.",
  },
  round: {
    recognise:
      "Look for a number just below a multiple of ten, such as 29 or 48. A gap of one or two is easy to correct.",
    mistake:
      "For 74 − 29, subtracting 30 gives 44. You took one extra, so put one back to get 45.",
    check: "Add your result to the amount removed. 45 + 29 returns you to 74.",
  },
  divide: {
    recognise:
      "Look for a common factor. If dividend and divisor are both even, halve both and check again.",
    mistake:
      "168 ÷ 24 becomes 84 ÷ 12. Changing only 168 changes the quotient.",
    check:
      "Multiply the quotient by the original divisor. Seven groups of 24 make 168.",
  },
  anchor: {
    recognise:
      "Nine groups are one fewer than ten. Eleven groups are one more. Decide the direction before multiplying.",
    mistake:
      "Ten trays of 22 seeds hold 220 seeds. For nine trays, remove all 22 seeds from one tray.",
    check:
      "Nine trays should hold fewer than 220 seeds. Check backwards: 198 + 22 restores 220.",
  },
  quarters: {
    recognise:
      "Read the question carefully. It may ask for the discount or for the amount you pay afterwards.",
    mistake:
      "A 25% discount on an 84-credit item saves 21 credits. The payment is 63 credits. Both numbers can appear in the same problem.",
    check:
      "The discount and the payment must add back to the price on the label.",
  },
  "ending-five": {
    recognise:
      "The last digit must be 5. Take the digits before it as a single number, even when there are several.",
    mistake:
      "For 115² the leading part is 11. Multiply 11 by 12, then put 25 after 132 to get 13,225.",
    check: "Use a second route. 115 × (100 + 15) gives 11,500 + 1,725.",
  },
  eleven: {
    recognise:
      "Imagine a zero on each end and move from right to left. Keep one carry in mind.",
    mistake:
      "For 58 × 11, 5 + 8 gives 13. Write the 3 in the middle and carry 1 to the 5, giving 638.",
    check: "Calculate ten copies plus one copy. 580 + 58 also gives 638.",
  },
  "near-base": {
    recognise:
      "Choose 100 when both factors are close. Say each signed offset aloud before you cross-add.",
    mistake:
      "For 97 × 104 the offsets are −3 and +4. Their product is −12, so 10,100 becomes 10,088.",
    check: "Calculate 104 × (100 − 3) independently. Subtract 312 from 10,400.",
  },
  root: {
    recognise:
      "Start with two neighbouring squares that enclose the area. The halfway point between their roots decides the rounding.",
    mistake:
      "For √156, the candidates are 12 and 13. The threshold is 12.5² = 156.25, so round down to 12.",
    check:
      "State the precision you used. Squaring the rounded answer gives a nearby area rather than the exact original.",
  },
  eighth: {
    recognise:
      "Choose this when the rate is 12.5%. Halve the whole, then halve the result, then halve once more.",
    mistake:
      "For 12.5% of 376, 94 is only the second halving. One more brings you to 47.",
    check: "Double 47 three times. You get 94, 188 and finally 376.",
  },
  "split-large": {
    recognise:
      "Separate tens and units when the multiplier has two digits. Do the larger partial product first.",
    mistake:
      "In 216 × 43, 216 × 4 is 864. Forty groups are worth 8,640. Add the remaining 648 to get 9,288.",
    check:
      "Estimate with 200 × 43 = 8,600. The extra 16 × 43 = 688 brings you to the same result.",
  },
};
