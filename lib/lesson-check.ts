import { lessonDeck, type Lesson } from "./curriculum";
import { key, seeded, solo, utcDay, type Problem, type Session } from "./maths";
import { path, same } from "./guide-maths";
import { examples } from "./visual-lessons";

export type LessonCheck = {
  demo: number;
  practice: Problem;
  choice: Problem;
  slot: number;
  foil: number;
  selected: number;
  given: number | null;
  hint: boolean;
  note: string;
};
export type LessonDraft = LessonCheck & {
  id: string;
  test: Problem;
  stage: number;
  step: number;
  checked: boolean;
  testHint: boolean;
  input: string;
  progress: number;
};
const fact = (q: Problem) =>
  ["add", "mul"].includes(q.op) && q.a > q.b
    ? key({ ...q, a: q.b, b: q.a })
    : key(q);
export function createLesson(
  l: Lesson,
  history: Session[],
  id: string,
): LessonDraft {
  const seen = new Set(examples(l).map(fact)),
    recent = new Map<string, number>();
  for (const s of history.slice(0, 80)) {
    for (const q of [
      ...s.entries.map((e) => e.q),
      ...(s.cfg.visual ? [s.cfg.visual.practice, s.cfg.visual.choice] : []),
    ])
      recent.set(fact(q), Math.max(s.finished, recent.get(fact(q)) ?? 0));
  }
  const pool = lessonDeck(l, 30, id).sort(
    (a, b) => (recent.get(fact(a)) ?? 0) - (recent.get(fact(b)) ?? 0),
  );
  const fresh = pool.filter((q) => {
    const k = fact(q);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const [practice, choice, test] = fresh,
    r = seeded(id + "-choices");
  return {
    id,
    practice,
    choice,
    test,
    demo: 0,
    stage: 0,
    step: 0,
    progress: 0,
    checked: false,
    slot: Math.floor(r() * 2),
    foil: Math.floor(r() * 2),
    selected: -1,
    given: null,
    hint: false,
    note: "",
    testHint: false,
    input: "",
  };
}
export function middle(l: Lesson, q: Problem) {
  const moves = path(l.id, q),
    index = moves.length - 2;
  return { before: moves.slice(0, index), target: moves[index] };
}
export function marks(l: Lesson, s: Session) {
  const v = s.cfg.visual!;
  return [
    !v.hint &&
      v.given !== null &&
      same(v.given, middle(l, v.practice).target.value),
    v.selected === v.slot,
    solo(s.entries[0]),
  ];
}
export function finishLesson(
  l: Lesson,
  d: LessonDraft,
  answer: number | null,
  ms: number,
  now: number,
): Session {
  const { demo, practice, choice, slot, foil, selected, given, hint, note } = d;
  return {
    id: d.id,
    mode: "visual",
    day: utcDay(now),
    finished: now,
    elapsed: ms,
    complete: true,
    cfg: {
      level: l.level,
      scale: 2,
      lessonId: l.id,
      count: 1,
      duration: 0,
      ops: [l.op],
      visual: {
        demo,
        practice,
        choice,
        slot,
        foil,
        selected,
        given,
        hint,
        note: note.trim(),
      },
    },
    entries: [
      { q: d.test, given: answer, level: l.level, hinted: d.testHint, ms },
    ],
  };
}

// Prefer questions the learner has not just seen in a demonstration or test.
// Keep the full requested set even for techniques with a small question pool.
export function freshSet(
  l: Lesson,
  count: number,
  id: string,
  history: Session[],
  avoid: Problem[] = [],
) {
  const seen = new Map<string, number>(examples(l).map((q) => [fact(q), 1]));
  for (const s of history.slice(0, 80)) {
    if (s.cfg.lessonId !== l.id) continue;
    for (const q of [
      ...s.entries.map((e) => e.q),
      ...(s.cfg.visual ? [s.cfg.visual.practice, s.cfg.visual.choice] : []),
    ])
      seen.set(fact(q), Math.max(s.finished, seen.get(fact(q)) ?? 0));
  }
  for (const q of avoid) seen.set(fact(q), Number.MAX_SAFE_INTEGER);
  const pool = lessonDeck(l, Math.max(36, count), id),
    used = new Set<string>();
  const sorted = pool.sort(
    (a, b) => (seen.get(fact(a)) ?? 0) - (seen.get(fact(b)) ?? 0),
  );
  const unique = sorted.filter((q) => {
    if (used.has(fact(q))) return false;
    used.add(fact(q));
    return true;
  });
  return [...unique, ...sorted].slice(0, count);
}
