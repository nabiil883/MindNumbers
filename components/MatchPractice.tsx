"use client";
import { ArrowRight, BookOpen, CalendarDays, Target } from "lucide-react";
import type { MatchView } from "../lib/arena-model";
import { lessonById, type Lesson } from "../lib/curriculum";
import {
  method,
  operations,
  solo,
  type Problem,
  type Session,
} from "../lib/maths";
import { matchFocus, relatedLesson, type Recall } from "../lib/match-practice";

export type PracticeActions = {
  practise: (level: number, q: Problem, exclude?: Problem[]) => void;
  learn: (lesson: Lesson) => void;
};

function LessonButton({
  q,
  learn,
}: {
  q: Problem;
  learn: PracticeActions["learn"];
}) {
  const lesson = lessonById(relatedLesson(q));
  if (!lesson) return null;
  return (
    <button className="text-btn" onClick={() => learn(lesson)}>
      <BookOpen size={16} /> {lesson.title}
    </button>
  );
}

export function MatchPractice({
  match,
  actions,
}: {
  match: MatchView;
  actions: PracticeActions;
}) {
  const focus = matchFocus(match);
  if (!focus) return null;
  return (
    <section className="panel focus-card">
      <div className="focus-label">
        <Target size={17} /> Your next five · Level {match.level}
      </div>
      <h2>{method(focus.q).name}</h2>
      <p>{focus.reason}</p>
      <p>
        Practise {operations[focus.q.op].toLowerCase()} at your own pace. Your
        answers go into your private history and your match score stays the
        same.
      </p>
      <div className="actions">
        <button
          className="btn blue"
          onClick={() =>
            actions.practise(match.level, focus.q, focus.questions)
          }
        >
          Practise 5 new questions <ArrowRight size={17} />
        </button>
        <LessonButton q={focus.q} learn={actions.learn} />
      </div>
    </section>
  );
}

function when(due: number) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(Math.ceil(due / 60000) * 60000);
}

export function RecallCard({
  check,
  now,
  actions,
  waiting,
}: {
  check: Recall;
  now: number;
  actions: PracticeActions;
  waiting: number;
}) {
  const ready = now >= check.due;
  return (
    <section className="panel focus-card">
      <div className="focus-label">
        <CalendarDays size={17} /> Match practice · Level {check.level}
      </div>
      <h2>{ready ? "Ready to try from memory?" : "Your next memory check"}</h2>
      <p>
        <strong>
          {operations[check.q.op]}
          {!ready && " · " + method(check.q).name}
        </strong>
      </p>
      <p>Last scheduled set · {check.score}/5 correct without hints</p>
      <p>
        {ready
          ? "Try five questions before looking at the method. Aim for four correct without hints."
          : "Come back on " +
            when(check.due) +
            ". You can practise again in the meantime."}
      </p>
      {waiting > 1 && <p>{waiting} checks are due. This is the oldest.</p>}
      <div className="actions">
        <button
          className="btn blue"
          onClick={() => actions.practise(check.level, check.q)}
        >
          {ready ? "Start memory check" : "Practise early"}{" "}
          <ArrowRight size={17} />
        </button>
        <LessonButton q={check.q} learn={actions.learn} />
      </div>
    </section>
  );
}

export function FocusResult({
  result,
  check,
  now,
  actions,
  arena,
}: {
  result: Session;
  check?: Recall;
  now: number;
  actions: PracticeActions;
  arena: () => void;
}) {
  const q = result.cfg.focus!;
  const score = result.entries.filter(solo).length;
  return (
    <section className="panel focus-card">
      <div className="focus-label">
        <Target size={17} /> {method(q).name}
      </div>
      <h2>
        {score} of {result.entries.length} correct without hints
      </h2>
      <p>
        {!result.complete
          ? "Finish a full set of five to schedule a memory check."
          : score >= 4
            ? "Explain one solution in your own words. What made the calculation easier?"
            : "Open a missed or hinted question below. Cover the answer and explain the first step before trying again."}
      </p>
      {check && (
        <p>
          {!Number.isFinite(check.due)
            ? "You passed the two-week check. Try this skill in a mixed round."
            : now >= check.due
              ? "Your next memory check is ready in Practice."
              : "Your next memory check will be ready in Practice on " +
                when(check.due) +
                "."}
        </p>
      )}
      <div className="actions">
        <button
          className="btn blue"
          onClick={() =>
            actions.practise(
              result.cfg.level,
              q,
              result.entries.map((e) => e.q),
            )
          }
        >
          Try another five
        </button>
        <button className="btn light" onClick={arena}>
          Back to Arena
        </button>
        <LessonButton q={q} learn={actions.learn} />
      </div>
    </section>
  );
}
