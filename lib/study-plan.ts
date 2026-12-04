import { historyAt, promotionEvidence, stageLabel } from "./progression";
import {
  sprintScore,
  sprintLabel,
  sprintRecords,
  sprintSettings,
} from "./sprints";
import { lessons, lessonById, type Lesson } from "./curriculum";
import {
  allowed,
  operations,
  solo,
  reviewQueue,
  type Entry,
  type Session,
  type Op,
  type Problem,
} from "./maths";

const day = 86400000;
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b),
    m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
}
export const pace = (entries: Entry[]) =>
  median(entries.filter((e) => solo(e) && e.ms > 0).map((e) => e.ms));
export const seconds = (ms: number | null) =>
  ms === null || ms === 0 ? "—" : (ms / 1000).toFixed(1) + "s";
export function lessonState(l: Lesson, sessions: Session[], now: number) {
  const rounds = sessions
    .filter(
      (s) => s.mode === "lesson" && s.cfg.lessonId === l.id && s.entries.length,
    )
    .sort((a, b) => a.finished - b.finished);
  let stage = 0,
    due = 0;
  for (const s of rounds) {
    if (!s.complete) continue;
    if (
      s.entries.length < 5 ||
      s.entries.filter(solo).length / s.entries.length < 0.8
    ) {
      stage = 0;
      due = s.finished;
      continue;
    }
    if (due > s.finished) continue;
    stage = Math.min(4, stage + 1);
    due = s.finished + [1, 3, 7, 14][stage - 1] * day;
  }
  return {
    stage,
    due,
    ready: due > 0 && due <= now,
    started: !!rounds.length,
    completed: stage > 0,
  };
}
export type Plan = {
  kind:
    "baseline" | "promote" | "review" | "lesson" | "recall" | "speed" | "mixed";
  title: string;
  reason: string;
  action: string;
  level: number;
  op?: Op;
  lesson?: Lesson;
};
export function recommend(
  sessions: Session[],
  level: number,
  now: number,
  explicitlySelected = false,
): Plan {
  const latest = sessions
    .filter((s) => s.entries.length)
    .sort((a, b) => b.finished - a.finished);
  if (
    !explicitlySelected &&
    !latest.some((s) => s.mode !== "placement" || s.complete)
  )
    return {
      kind: "baseline",
      title: "Find your starting point",
      reason:
        "Start at Foundation. Two unaided correct answers at a stage move you up. Two misses finish the check and set your practice level. Take your time.",
      action: "Start placement check",
      level,
    };
  const pool = lessons.filter((l) => l.level === level);
  const promotion = promotionEvidence(latest, level);
  if (level < 6 && promotion.ready)
    return {
      kind: "promote",
      level: level + 1,
      title: "Ready for " + stageLabel(level + 1),
      reason:
        "You solved " +
        promotion.correct +
        " of " +
        promotion.total +
        " questions unaided across two mixed rounds starting at Level " +
        level +
        ". Try six questions at the next stage.",
      action: "Move up and practise",
    };
  const due = reviewQueue(historyAt(latest, level), now);
  if (due.length)
    return {
      kind: "review",
      title: "Recall a tricky question",
      reason:
        due.length +
        " " +
        (due.length === 1 ? "question is" : "questions are") +
        " due after a miss, a skip or a hint. Try again from memory, then check the method.",
      action: "Start review",
      level,
      op: due[0].op,
      lesson: pool.find((l) => l.op === due[0].op),
    };
  const scheduled = pool
    .map((l) => ({ l, state: lessonState(l, latest, now) }))
    .filter((a) => a.state.ready)
    .sort((a, b) => a.state.due - b.state.due)[0];
  if (scheduled)
    return {
      kind: "recall",
      title: scheduled.l.title,
      reason:
        "Your spaced review is due. Try the method on five fresh numbers before reopening the example.",
      action: "Start recall",
      level: scheduled.l.level,
      lesson: scheduled.l,
    };
  const comparable = historyAt(latest, level)
    .filter(
      (s) =>
        (s.cfg.level === level || s.mode === "tutor") &&
        s.cfg.scale === 2 &&
        !s.cfg.lessonId &&
        s.mode !== "review" &&
        s.mode !== "placement",
    )
    .slice(0, 24);
  const stats = allowed(level).map((op) => {
    const entries = comparable
      .flatMap((s) => [...s.entries].reverse())
      .filter((e) => e.q.op === op)
      .slice(0, 24);
    const sample = entries.slice(0, 8);
    const times = entries.filter((e) => solo(e) && e.ms > 0);
    const current = times.length >= 3 ? pace(times.slice(0, 3)) : null;
    const old = times.length >= 6 ? pace(times.slice(3, 9)) : null;
    return {
      op,
      sample,
      good: sample.filter(solo).length,
      current,
      old,
      ratio: current && old ? current / old : 0,
    };
  });
  const weak = stats
    .filter((o) => o.sample.length >= 3 && o.good / o.sample.length < 0.8)
    .sort((a, b) => a.good / a.sample.length - b.good / b.sample.length)[0];
  if (weak) {
    const l = pool.find((l) => l.op === weak.op);
    if (!l)
      return {
        kind: "mixed",
        level,
        op: weak.op,
        title: operations[weak.op] + " at " + stageLabel(level),
        reason:
          "Practise six new questions on the operation that needed the most help at this level.",
        action: "Start focused drill",
      };
    return {
      kind: "lesson",
      title: l.title,
      reason:
        weak.good +
        " of your last " +
        weak.sample.length +
        " " +
        operations[weak.op].toLowerCase() +
        " answers at level " +
        level +
        " were correct without a hint. Learn a method, then apply it.",
      action: "Open lesson",
      level,
      lesson: l,
    };
  }
  const slower = stats
    .filter((o) => o.ratio >= 1.25)
    .sort((a, b) => b.ratio - a.ratio)[0];
  if (slower)
    return {
      kind: "speed",
      title: operations[slower.op] + " pace drill",
      reason:
        "Your last three unaided correct answers at level " +
        level +
        " had a median of " +
        seconds(slower.current) +
        ". Earlier comparable answers took " +
        seconds(slower.old) +
        ". Try a 30-second sprint with this operation.",
      action: "Start 30s sprint",
      level,
      op: slower.op,
    };
  const sample = stats
    .filter(
      (o) =>
        o.current !== null &&
        o.good / o.sample.length >= 0.8 &&
        !comparable.some(
          (s) =>
            s.mode === "sprint" &&
            s.complete &&
            s.cfg.ops.length === 1 &&
            s.cfg.ops[0] === o.op &&
            s.finished > now - 7 * day,
        ),
    )
    .sort((a, b) => (b.current ?? 0) - (a.current ?? 0))[0];
  if (sample)
    return {
      kind: "speed",
      title: operations[sample.op] + " pace check",
      reason:
        "Your last three timed, unaided correct " +
        operations[sample.op].toLowerCase() +
        " answers at level " +
        level +
        " took a median of " +
        seconds(sample.current) +
        ". Try a 30-second set to establish a sprint score for this operation.",
      action: "Start 30s sprint",
      level,
      op: sample.op,
    };
  const first = pool.find((l) => !lessonState(l, latest, now).completed);
  if (first)
    return {
      kind: "lesson",
      title: first.title,
      reason:
        "Build your next technique with a worked example, five fresh questions and a later recall check.",
      action: "Open lesson",
      level: first.level,
      lesson: first,
    };
  return {
    kind: "mixed",
    title: "Mix your methods",
    reason:
      "Switch between operations and choose each method from memory. New review sets appear when they fall due.",
    action: "Start mixed set",
    level,
  };
}
export function paceNote(s: Session) {
  const p = pace(s.entries),
    n = s.entries.filter((e) => solo(e) && e.ms > 0).length;
  return p === null
    ? "No timed, unaided correct answers yet."
    : "Median " +
        seconds(p) +
        " across " +
        n +
        " timed, unaided correct " +
        (n === 1 ? "answer." : "answers.");
}
export function methodLesson(q: Problem) {
  const { a, b, op } = q;
  if (op === "add" && (a >= 10 || b >= 10)) return lessonById("place")!;
  if (op === "mul" && b === 11) return lessonById("eleven")!;
  if (op === "mul" && Math.abs(a - 100) <= 10 && Math.abs(b - 100) <= 10)
    return lessonById("near-base")!;
  return nextLessonFor(op);
}
export function nextLessonFor(op: Op) {
  return lessons.find((l) => l.op === op) ?? lessons[0];
}
export function coachingContext(
  sessions: Session[],
  level: number,
  now: number,
  last = sessions[0],
  explicitlySelected = false,
) {
  const rec = recommend(sessions, level, now, explicitlySelected);
  let sprintNote = "";
  if (last?.mode === "sprint") {
    const earlier = sessions.filter(
      (s) => s.id !== last.id && s.finished < last.finished,
    );
    const record = sprintRecords(earlier).get(sprintSettings(last.cfg));
    sprintNote =
      last.cfg.duration +
      "s " +
      sprintLabel(last.cfg) +
      ", level " +
      last.cfg.level +
      ". This round: " +
      sprintScore(last) +
      " correct without a hint." +
      (last.complete ? "" : " Partial sprint, excluded from records.") +
      (record
        ? " Previous completed score: " +
          sprintScore(record.latest) +
          ". Best before this round: " +
          record.best +
          "."
        : "");
  }
  return [
    last ? paceNote(last) : "",
    sprintNote,
    "Recommended: " + rec.title + ". " + rec.reason,
    last?.cfg.lessonId
      ? "Latest lesson: " + (lessonById(last.cfg.lessonId)?.title ?? "")
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
