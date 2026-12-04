import {
  allowed,
  dailyConfig,
  deck,
  levels,
  solo,
  key,
  type Entry,
  type Op,
  type Session,
} from "./maths";

export const stageNotes = [
  "Single-digit sums and differences. Make a ten and keep track of what is left.",
  "Two-digit sums, subtraction and small times tables. Use place value and familiar facts.",
  "Larger two-digit sums, products, exact division and small squares. Choose an efficient method.",
  "Three-digit sums, larger products, squares and familiar percentages. Work in chunks.",
  "Larger three-digit sums, two-digit factors, mixed percentages and estimated roots.",
  "Four-digit sums, three-digit by two-digit products, fractional percentages and larger roots.",
];
export const stageExample = [
  "8 + 7",
  "32 − 18",
  "17 × 8",
  "143 + 289",
  "76 × 29",
  "186 × 47",
];
export const stageLabel = (n: number) => "Level " + n + " · " + levels[n - 1];
export type StageChange = {
  id: string;
  level: number;
  at: number;
  reason: "selected" | "promoted" | "placed";
};
export function stageTimeline(
  history: Session[],
  changes: StageChange[],
): StageChange[] {
  const placed = history
    .filter((s) => s.mode === "placement" && s.complete)
    .map((s) => ({
      id: s.id,
      level: s.cfg.level,
      at: s.finished,
      reason: "placed" as const,
    }));
  return [...changes, ...placed].sort(
    (a, b) => b.at - a.at || b.id.localeCompare(a.id),
  );
}
export function entriesAt(s: Session, level: number) {
  return s.entries.filter((e) => (e.level ?? s.cfg.level) === level);
}
export function historyAt(history: Session[], level: number): Session[] {
  return history
    .map((s) => ({ ...s, entries: entriesAt(s, level) }))
    .filter((s) => s.entries.length > 0);
}
// Each band samples distinct operations. Two independent answers establish a pass.
const probes: Op[][] = [
  ["add", "sub", "add"],
  ["sub", "mul", "div"],
  ["mul", "sq", "add"],
  ["pct", "div", "sub"],
  ["mul", "root", "pct"],
  ["pct", "mul", "root"],
];
export function placementQuestion(level: number, index: number, seed: string) {
  const op = probes[level - 1][index];
  return deck(
    { ...dailyConfig(level), ops: [op] },
    1,
    seed + "-" + level + "-" + index,
  )[0];
}
export function placementStep(entries: Entry[]): {
  level: number;
  index: number;
  done: boolean;
  assigned: number;
} {
  const level = entries.at(-1)?.level ?? 1;
  const band = entries.filter((e) => e.level === level);
  const correct = band.filter(solo).length;
  if (correct >= 2)
    return {
      level: Math.min(level + 1, 6),
      index: 0,
      done: level === 6,
      assigned: level,
    };
  if (band.length - correct >= 2)
    return {
      level,
      index: band.length,
      done: true,
      assigned: Math.max(1, level - 1),
    };
  return {
    level,
    index: band.length,
    done: false,
    assigned: Math.max(1, level - 1),
  };
}
export function promotionEvidence(history: Session[], level: number) {
  const rounds = history
    .filter(
      (s) =>
        s.cfg.level === level &&
        s.cfg.scale === 2 &&
        s.complete &&
        (s.mode === "custom" ||
          s.mode === "daily" ||
          s.mode === "sprint" ||
          (s.mode === "tutor" &&
            s.entries.every((e) => (e.level ?? level) >= level))) &&
        s.entries.length >= 5 &&
        new Set(s.entries.map((e) => e.q.op)).size >= 2,
    )
    .sort((a, b) => b.finished - a.finished)
    .slice(0, 2);
  const entries = rounds.flatMap((s) => s.entries);
  const correct = entries.filter(solo).length;
  const coverage = new Set(entries.filter(solo).map((e) => e.q.op)).size;
  const requiredOps = Math.min(3, allowed(level).length);
  const unique = new Set(entries.map((e) => key(e.q))).size;
  return {
    rounds: rounds.length,
    correct,
    total: entries.length,
    coverage,
    requiredOps,
    ready:
      rounds.length === 2 &&
      unique >= 12 &&
      coverage >= requiredOps &&
      rounds.every(
        (s) => s.entries.filter(solo).length / s.entries.length >= 0.9,
      ),
  };
}
