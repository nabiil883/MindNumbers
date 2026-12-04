"use client";
import { useMemo, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  Lightbulb,
  SearchCheck,
  RotateCcw,
} from "lucide-react";
import {
  books,
  lessons,
  lessonById,
  lessonMethod,
  readingBrief,
  type Lesson,
} from "../lib/curriculum";
import {
  answer,
  parseAnswer,
  prompt,
  right,
  utcDay,
  type Session,
} from "../lib/maths";
import {
  claims,
  explanations,
  makeCheck,
  marks,
  nextCheck,
  reasoningPlan,
} from "../lib/reasoning";
import { readLocal, setLocal } from "../lib/local-practice";
import { QuestionHelp } from "./QuestionHelp";
import { CoachLink } from "./StudyHandoff";

type Open = (l: Lesson) => void;
type History = { data: Session[]; now: number; open: Open };
const names = ["Spot", "Fix", "Explain", "Apply"];
const date = (time: number) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(Math.ceil(time / 60000) * 60000);
const draftKey = (l: Lesson) => "reason-draft:" + l.id;
type Draft = ReturnType<typeof makeCheck> & {
  id: string;
  step: number;
  picked?: number;
  repair?: number | null;
  input?: string;
  helped?: boolean;
  reflection?: string;
  choice?: number;
  hint?: boolean;
};
function newDraft(l: Lesson, data: Session[]): Draft {
  const saved = readLocal<Draft | null>(draftKey(l), null);
  if (saved && !data.some((s) => s.id === saved.id)) return saved;
  const id = crypto.randomUUID();
  return { id, ...makeCheck(l, data, id), step: 0 };
}
export function ReasonCard({
  data,
  now,
  level,
  open,
}: { level: number } & History) {
  const plan = useMemo(() => reasoningPlan(data), [data]);
  const pending = useMemo(
    () =>
      lessons
        .map((l) => ({ l, d: readLocal<Draft | null>(draftKey(l), null) }))
        .find(({ d }) => d && d.step > 0 && !data.some((s) => s.id === d.id)),
    [data],
  );
  const l = pending?.l ?? nextCheck(data, level, now, plan);
  const record = plan.get(l.id);
  const due = record && record.due <= now;
  return (
    <section className="panel reason-invite">
      <div className="reason-emblem" aria-hidden="true">
        <SearchCheck size={28} />
      </div>
      <div>
        <span className="reason-label">
          {pending
            ? "In progress"
            : due
              ? "Memory check due"
              : "Reasoning challenge"}{" "}
          · Level {l.level}
        </span>
        <h2>Spot the mistake</h2>
        <p>
          {l.title} · Find one wrong line, fix it and test your method on fresh
          numbers.
        </p>
      </div>
      <button className="btn dark" onClick={() => open(l)}>
        {pending
          ? "Continue challenge"
          : due
            ? "Start memory check"
            : "Try the challenge"}
        <ArrowRight size={16} />
      </button>
    </section>
  );
}

export function ReasonGame({
  lesson: l,
  data,
  open,
  finish,
  back,
}: {
  lesson: Lesson;
  data: Session[];
  open: Open;
  finish: (s: Session) => void;
  back: () => void;
}) {
  const [d, set] = useState(() => newDraft(l, data)),
    [input, type] = useState(d.input ?? ""),
    [error, warn] = useState("");
  const started = useRef<number | null>(null),
    submitted = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!submitted.current) setLocal(draftKey(l), d);
  }, [l, d]);
  const lines = claims(l.id, d.source),
    bad = lines[d.wrong],
    options = explanations(l.id, d.id);
  const repaired = d.repair != null && Math.abs(d.repair - bad.value) < 1e-6;
  useEffect(() => {
    const stop = () => {
      if (document.hidden) started.current = null;
    };
    document.addEventListener("visibilitychange", stop);
    return () => document.removeEventListener("visibilitychange", stop);
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [d.step, d.choice, d.repair]);
  function change(p: Partial<Draft>) {
    const next = { ...d, ...p, input: "" };
    set(next);
    type("");
    warn("");
  }
  function submit(now: number, skip = false) {
    const given = skip ? null : parseAnswer(input);
    if (!skip && given === null) {
      warn("Enter a number, or use the option to skip.");
      return;
    }
    if (d.step === 1) {
      change({ repair: given });
      return;
    }
    if (submitted.current) return;
    submitted.current = true;
    const ms = started.current ? Math.max(1, now - started.current) : 0;
    const session: Session = {
      id: d.id,
      mode: "reason",
      day: utcDay(now),
      finished: now,
      elapsed: ms,
      complete: true,
      cfg: {
        level: l.level,
        ops: [l.op],
        scale: 2,
        count: 1,
        duration: 0,
        reason: {
          lesson: l.id,
          source: d.source,
          wrong: d.wrong,
          picked: d.picked!,
          repair: d.repair ?? null,
          choice: d.choice!,
          helped: !!d.helped,
          reflection: d.reflection?.trim() || undefined,
        },
      },
      entries: [{ q: d.fresh, given, ms, hinted: !!d.hint, level: l.level }],
    };
    setLocal(draftKey(l), null);
    finish(session);
  }
  const next = (label: string) => (
    <button
      className="btn blue"
      onClick={() => {
        if (d.step === 2) started.current = Date.now();
        change({ step: d.step + 1 });
      }}
    >
      {label}
      <ArrowRight size={16} />
    </button>
  );
  const numeric = (fix: boolean) => (
    <form
      className="reason-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit(Date.now());
      }}
    >
      <label>
        {fix ? "Correct number" : "Your answer"}
        <input
          inputMode={fix && l.id === "near-base" ? "text" : "decimal"}
          autoComplete="off"
          value={input}
          onChange={(e) => {
            type(e.target.value);
            set({ ...d, input: e.target.value });
            warn("");
          }}
        />
      </label>
      {error && (
        <p role="alert" className="miss">
          {error}
        </p>
      )}
      <button className="btn blue">
        {fix ? "Check correction" : "Check and finish"}
      </button>
      <div className="actions">
        <button
          type="button"
          className="text-btn"
          disabled={!!(fix ? d.helped : d.hint)}
          onClick={() => {
            const patch = fix ? { helped: true } : { hint: true };
            set({ ...d, ...patch });
          }}
        >
          <Lightbulb size={16} /> Get a hint
        </button>
        <button
          type="button"
          className="text-btn"
          onClick={() => submit(Date.now(), true)}
        >
          {fix ? "Show correction" : "Skip and finish"}
        </button>
      </div>
      {(fix ? d.helped : d.hint) && (
        <p className="reason-note">
          {fix ? bad.why : lessonMethod(l, d.fresh).hint}
        </p>
      )}
    </form>
  );
  return (
    <div className="narrow reason-game">
      <button className="back" onClick={back}>
        <ChevronLeft size={16} />
        Learning studio
      </button>
      <div className="reason-head">
        <span className="reason-label">Spot the mistake · Level {l.level}</span>
        <label>
          Skill
          <select
            value={l.id}
            onChange={(e) => open(lessonById(e.target.value)!)}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <optgroup key={n} label={"Level " + n}>
                {lessons
                  .filter((x) => x.level === n)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <ol className="reason-steps" aria-label="Challenge progress">
        {names.map((name, i) => (
          <li
            key={name}
            aria-current={i === d.step ? "step" : undefined}
            className={i < d.step ? "done" : ""}
          >
            {i + 1} · {name}
          </li>
        ))}
      </ol>
      <section className="panel reason-paper">
        <h1 tabIndex={-1} ref={heading}>
          {
            [
              "Which line is wrong?",
              "Repair the mistake",
              "Why does the method work?",
              "Try it on fresh numbers",
            ][d.step]
          }
        </h1>
        {d.step !== 2 && (
          <div className="reason-sum">
            {prompt(d.step === 3 ? d.fresh : d.source)}
          </div>
        )}
        {l.op === "root" && d.step !== 2 && (
          <p>Round the square root to the nearest whole number.</p>
        )}
        {d.step === 0 && (
          <>
            <p>
              Two lines are true. Check each one separately and tap the line
              with the incorrect number.
            </p>
            <div className="claim-list">
              {lines.map((x, i) => (
                <button key={i} onClick={() => change({ picked: i, step: 1 })}>
                  <span>{String.fromCharCode(65 + i)}</span>
                  <span>{x.label}</span>
                  <b>{i === d.wrong ? x.slip : x.value}</b>
                </button>
              ))}
            </div>
            <small>
              Only your first attempt counts for each step. You can use hints
              whenever you need them.
            </small>
          </>
        )}
        {d.step === 1 && (
          <>
            <p>
              {d.picked === d.wrong
                ? "You found it."
                : "The line you chose was true. " + lines[d.picked!].why}{" "}
              Line {String.fromCharCode(65 + d.wrong)} needs fixing.
            </p>
            <div className="repair-line">
              <span>{bad.label}</span>
              <s>{bad.slip}</s>
              <strong>{d.repair === undefined ? "?" : bad.value}</strong>
            </div>
            {d.repair === undefined ? (
              numeric(true)
            ) : (
              <>
                <p className="reason-note" role="status">
                  <b>
                    {repaired
                      ? "Correct. "
                      : d.repair === null
                        ? "Here’s the correction. "
                        : "You entered " + d.repair + ". "}
                  </b>
                  {bad.why}
                </p>
                {next("Explain why")}
              </>
            )}
          </>
        )}
        {d.step === 2 && (
          <>
            <p>
              Think about how you would teach {prompt(d.source)} to a friend.
            </p>
            <label className="reason-write">
              In your own words (optional)
              <textarea
                rows={3}
                maxLength={400}
                value={d.reflection ?? ""}
                readOnly={d.choice !== undefined}
                onChange={(e) => set({ ...d, reflection: e.target.value })}
                placeholder="I would start by… This works because…"
              />
            </label>
            <small>
              Your words are saved with this result and included in the optional
              ChatGPT study prompt. Only the choice below is scored.
            </small>
            <h2>Which explanation works?</h2>
            <div className="why-list">
              {options.map((o, i) => (
                <button
                  key={i}
                  disabled={d.choice !== undefined}
                  className={
                    d.choice === undefined
                      ? ""
                      : o.correct
                        ? "yes"
                        : i === d.choice
                          ? "no"
                          : ""
                  }
                  onClick={() => change({ choice: i })}
                >
                  {d.choice !== undefined && o.correct && (
                    <b>Correct principle · </b>
                  )}
                  {d.choice === i && !o.correct && <b>Your choice · </b>}
                  {o.text}
                </button>
              ))}
            </div>
            {d.choice !== undefined && (
              <>
                <p className="reason-note" role="status">
                  <b>
                    {options[d.choice].correct
                      ? "Exactly. "
                      : "Check the principle above. "}
                  </b>
                  {l.why}
                </p>
                <details className="reason-work">
                  <summary>See the corrected calculation</summary>
                  <Working l={l} q={d.source} />
                </details>
                {next("Try fresh numbers")}
              </>
            )}
          </>
        )}
        {d.step === 3 && (
          <>
            <p>
              Use the same idea without looking back. Only this calculation
              counts towards your usual maths accuracy.
            </p>
            {numeric(false)}
          </>
        )}
      </section>
      {(d.step === 1 || d.step === 3) && (
        <QuestionHelp
          q={d.step === 1 ? d.source : d.fresh}
          course={l}
          typed={input}
          words={d.step === 1 ? "I am correcting a faulty step." : ""}
          assist={() => {
            started.current = null;
            set({
              ...d,
              ...(d.step === 1 ? { helped: true } : { hint: true }),
            });
          }}
        />
      )}
      <small>
        Finish all four steps to save the result. Unfinished steps stay on this
        device when local storage is available.
      </small>
    </div>
  );
}
function Working({
  l,
  q,
}: {
  l: Lesson;
  q: ReturnType<typeof makeCheck>["source"];
}) {
  return (
    <ol>
      {lessonMethod(l, q).steps.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  );
}
const status = (due: number, now: number) =>
  !Number.isFinite(due)
    ? "Seven-day check passed"
    : due <= now
      ? "Ready to revisit"
      : "Next check · " + date(due);
export function ReasonResult({
  guide,
  result,
  data,
  now,
  open,
  learn,
  home,
}: {
  guide: () => void;
  result: Session;
  learn: Open;
  home: () => void;
} & History) {
  const r = result.cfg.reason!,
    l = lessonById(r.lesson)!,
    e = result.entries[0],
    score = marks(result);
  const state = reasoningPlan(data).get(l.id);
  const line = claims(l.id, r.source)[r.wrong],
    choice = explanations(l.id, result.id)[r.choice];
  const book = books[l.book];
  const coaching = [
    "Teach me " +
      l.title +
      " in British English. Ask one question at a time and wait. Start with a new example and ask me to explain my method before showing yours.",
    "I checked " +
      prompt(r.source) +
      ". The wrong line was “" +
      line.label +
      "” with " +
      line.slip +
      ". I " +
      (score[0] ? "found it" : "missed it") +
      " and " +
      (r.repair === null
        ? "revealed the correction"
        : "entered " + r.repair + (r.helped ? " with a hint" : "")) +
      ". My explanation choice was “" +
      choice.text +
      "” (" +
      (choice.correct ? "correct" : "incorrect") +
      ").",
    ...(r.reflection
      ? [
          "My own explanation was " +
            JSON.stringify(r.reflection) +
            ". Please check it for gaps, even if I chose the right option.",
        ]
      : []),
    "I then tried " +
      prompt(e.q) +
      " and " +
      (e.given === null ? "skipped it" : "answered " + e.given) +
      (e.hinted ? " with a hint." : "."),
    "Focus on the first step I needed help with. Give a smaller hint if I get stuck, then test the method again with unfamiliar numbers.",
    readingBrief(l),
  ].join("\n");
  const details = [
    score[0] ? "Found the wrong line" : "Picked a true line",
    r.repair === null
      ? "Revealed the correction"
      : (score[1]
          ? "Fixed independently"
          : r.helped
            ? "Used a hint"
            : "Needs another try") +
        " · " +
        r.repair,
    choice.correct ? "Chose the correct principle" : "Review the principle",
    right(e)
      ? e.hinted
        ? "Correct with a hint"
        : "Solved independently"
      : e.given === null
        ? "Skipped"
        : "Review the calculation",
  ];
  return (
    <div className="narrow reason-game">
      <button className="back" onClick={home}>
        <ChevronLeft size={16} />
        Practice studio
      </button>
      <span className="reason-label">Spot the mistake · {l.title}</span>
      <h1>{score.filter(Boolean).length} of 4 independent steps</h1>
      <section className="panel reason-paper">
        <ol className="reason-marks">
          {names.map((n, i) => (
            <li key={n}>
              <span className={score[i] ? "pass" : "retry"}>
                {score[i] ? (
                  <Check aria-label="Passed" size={18} />
                ) : (
                  <RotateCcw aria-label="Review" size={16} />
                )}
              </span>
              <b>{n}</b>
              <span>{details[i]}</span>
            </li>
          ))}
        </ol>
        <h2>
          {prompt(e.q)} {l.op === "root" ? "≈" : "="} {answer(e.q)}
        </h2>
        <p>
          {e.given === null
            ? "You skipped this calculation."
            : "Your answer was " + e.given + "."}
        </p>
        <Working l={l} q={e.q} />
        {r.reflection && (
          <section className="reason-comparison">
            <h2>Compare your explanation</h2>
            <b>Your words</b>
            <p>{r.reflection}</p>
            <b>The key idea</b>
            <p>{l.why}</p>
          </section>
        )}
        <details className="reason-work">
          <summary>Review the original mistake</summary>
          <h3>{prompt(r.source)}</h3>
          <p>
            {line.label} · <s>{line.slip}</s> → <b>{line.value}</b>
          </p>
          <p>{line.why}</p>
          <p>
            You chose “{choice.text}” (
            {choice.correct ? "correct" : "incorrect"}).
          </p>
          <p>{l.why}</p>
          <Working l={l} q={r.source} />
        </details>
        <div className="reason-note">
          <b>{state ? status(state.due, now) : "Your next step"}</b>
          <p>
            {state?.stage === 4
              ? "You passed the seven-day check. Try another skill or revisit this one whenever you like."
              : score.every(Boolean)
                ? "Try the skill again from memory when it comes due. Early repeats count as practice."
                : [
                    "Check each line against the original question before moving on.",
                    line.why,
                    l.why,
                    "Try a new example and explain the first step aloud.",
                  ][score.indexOf(false)]}
          </p>
          <small>
            Independent passes unlock checks after 1, 3 and 7 days. A miss or
            hint brings the skill back the next day.
          </small>
        </div>
        <div className="actions">
          <button className="btn blue" onClick={() => open(l)}>
            Try another
          </button>
          <button className="btn light" onClick={() => learn(l)}>
            <BookOpen size={16} />
            Open lesson
          </button>
          <button className="btn light" onClick={guide}>
            Coach me through this sum
          </button>
        </div>
      </section>
      <section className="panel content">
        <h2>Go deeper</h2>
        <p>
          Related reading ·{" "}
          <a href={book.url} target="_blank" rel="noreferrer">
            {book.title}
          </a>{" "}
          by {book.author}
        </p>
        <CoachLink text={coaching} label="Explore my reasoning in ChatGPT" />
      </section>
    </div>
  );
}
export function ReasonProgress({ data, now, open }: History) {
  const rows = [...reasoningPlan(data).values()].sort((a, b) => a.due - b.due);
  if (!rows.length) return null;
  const all = data
    .filter((s) => s.mode === "reason" && s.cfg.reason)
    .map(marks);
  return (
    <section className="panel content reason-history">
      <span className="reason-label">Spot the mistake</span>
      <h2>Reasoning over time</h2>
      <p>
        Independent steps across {all.length} completed{" "}
        {all.length === 1 ? "challenge" : "challenges"}.
      </p>
      <div className="reason-counts">
        {names.map((name, i) => (
          <div key={name}>
            <b>
              {all.filter((m) => m[i]).length}/{all.length}
            </b>
            <small>{name}</small>
          </div>
        ))}
      </div>
      {rows.map(({ lesson, due }) => (
        <button key={lesson.id} onClick={() => open(lesson)}>
          <span>
            <b>{lesson.title}</b>
            <small>{status(due, now)}</small>
          </span>
          <ArrowRight size={16} />
        </button>
      ))}
    </section>
  );
}
