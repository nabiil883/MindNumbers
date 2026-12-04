"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Target,
} from "lucide-react";
import {
  answer,
  levels,
  parseAnswer,
  prompt,
  right,
  solo,
  type Entry,
  type Session,
} from "../lib/maths";
import { lessonById, readingBrief, type Lesson } from "../lib/curriculum";
import { path, question, same } from "../lib/guide-maths";
import {
  situation,
  equation,
  feedback,
  finishMix,
  makeMix,
  recallMap,
  reminder,
  risk,
  secure,
  when,
  type Draft,
  type Recall,
} from "../lib/memory";
import { readLocal, setLocal } from "../lib/local-practice";
import { pace, seconds } from "../lib/study-plan";
import { QuestionHelp } from "./QuestionHelp";
import { CheckAnotherWay } from "./CheckAnotherWay";
import { CoachLink } from "./StudyHandoff";
const storage = "mixed-memory-v1";
type Base = { data: Session[]; level: number; now: number };
const pending = (data: Session[]) => {
  const d = readLocal<Draft | null>(storage, null);
  return d && !data.some((s) => s.id === d.id) ? d : null;
};
const due = (r: Recall, t: number) => r.due > 0 && r.due <= t;
const confidence = { guess: "Guess", unsure: "Unsure", sure: "Sure" };
const follow = (e: Entry) => e.memory!.retry;
const outcome = (e: Entry) =>
  e.given === null
    ? "Skipped"
    : !right(e)
      ? "Missed"
      : e.hinted
        ? "With a clue"
        : e.memory?.confidence === "guess"
          ? "Correct guess"
          : "Independent";
function DeckArt() {
  return (
    <div className="ml-art" aria-hidden="true">
      <i>÷</i>
      <i>×</i>
      <i>?</i>
    </div>
  );
}
export function MemoryCard({
  data,
  level,
  now,
  open,
}: Base & { open: () => void }) {
  const map = useMemo(() => recallMap(data), [data]),
    n = map.filter((r) => r.l.level <= labLevel(level) && due(r, now)).length,
    d = pending(data);
  return (
    <button className="ml-launch" onClick={open}>
      <span className="ml-icon">
        <Brain size={24} />
      </span>
      <span>
        <b>Memory Lab</b>
        <small>
          {d
            ? "Resume your mixed review · " +
              d.entries.length +
              " of " +
              d.items.length +
              " answered"
            : n
              ? n +
                " " +
                (n === 1 ? "skill is" : "skills are") +
                " due for mixed review"
              : "Mix shortcuts, test recall and see what sticks."}
        </small>
      </span>
      <ChevronRight size={21} />
    </button>
  );
}
function Calendar({ rows, now }: { rows: Recall[]; now: number }) {
  const first = rows
    .filter((r) => r.due > now)
    .sort((a, b) => a.due - b.due)[0];
  if (!first) return null;
  return (
    <div className="ml-calendar">
      <CalendarPlus size={21} />
      <div>
        <b>Next scheduled check · {when(first.due)}</b>
        <small>
          Local time. Import this one-off reminder into your calendar. It won’t
          update if your plan changes.
        </small>
        <a
          download="NumberSense-review.ics"
          href={
            "data:text/calendar;charset=utf-8," +
            encodeURIComponent(
              reminder(
                first.due,
                now,
                window.location.origin,
                Math.max(...rows.map((r) => r.l.level)),
              ),
            )
          }
        >
          Download calendar reminder
        </a>
      </div>
    </div>
  );
}
function MapView({
  start,
  count,
  rows,
  now,
  learn,
}: {
  rows: Recall[];
  start?: (id: string) => void;
  count: number;
  now: number;
  learn: (l: Lesson) => void;
}) {
  const [filter, set] = useState("All");
  const filtered = rows.filter(
    (r) =>
      filter === "All" ||
      (filter === "Due" && due(r, now)) ||
      (filter === "Later" && r.due > now) ||
      (filter === "Untried" && !r.seen),
  );
  return (
    <section className="panel ml-box">
      <h2>Your memory map</h2>
      <p>
        Each row tracks how well you solved that type of problem with the method
        hidden. Open a row for your next step.
      </p>
      <div className="ml-pills" role="group" aria-label="Filter memory map">
        {["All", "Due", "Later", "Untried"].map((x) => (
          <button key={x} aria-pressed={x === filter} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
      {!filtered.length && <p>No matching skills in this level range.</p>}
      {filtered.map((r) => (
        <details className="ml-row" key={r.l.id}>
          <summary>
            <span>
              <small>Level {r.l.level}</small>
              <b>{r.l.title}</b>
            </span>
            <span
              className={
                "ml-status " +
                (due(r, now) ? "ml-warm" : r.due ? "ml-good" : "")
              }
            >
              {due(r, now) ? "Due now" : r.due ? when(r.due) : "Untried"}
            </span>
          </summary>
          <p>{r.reason}</p>
          <div
            className="ml-ladder"
            aria-label={
              "Current review interval " +
              [0, 1, 3, 7, 14, 30][r.stage] +
              " days"
            }
          >
            {[1, 3, 7, 14, 30].map((x, i) => (
              <span key={x} className={i < r.stage ? "filled" : ""}>
                {x}d
              </span>
            ))}
          </div>
          <p>
            {r.seen} mixed questions · {r.held} successful delayed reviews
          </p>
          <button className="text-btn" onClick={() => learn(r.l)}>
            <BookOpen size={16} />
            Open {r.l.title}
          </button>
          {start && (
            <button className="btn light ml-wide" onClick={() => start(r.l.id)}>
              Include in a {count}-question mix
            </button>
          )}
        </details>
      ))}
      <details className="ml-help">
        <summary>How do the review dates work?</summary>
        <p>
          A completed lesson activity can put a skill on the list for the next
          day. A first independent mixed check starts a new sequence. Recall it
          again when due to move through gaps of 1, 3, 7, 14 and 30 days.
        </p>
        <p>
          A miss, skip or clue makes the skill due again. A correct guess
          schedules another check in one day. Answering early cannot lengthen
          the gap. If a skill appears twice, both first attempts count and the
          weaker one sets the date.
        </p>
        <p>
          These intervals are practice targets. The five-question lesson checks
          and level placement keep their own rules. You can use any valid method
          here.
        </p>
      </details>
    </section>
  );
}
function Working({ e, expanded = false }: { e: Entry; expanded?: boolean }) {
  const l = lessonById(e.memory!.skill)!,
    steps = path(l.id, e.q);
  return (
    <>
      <p>{feedback(e)}</p>
      <details className="ml-work" open={expanded}>
        <summary>One way to solve it · {l.title}</summary>
        <ol>
          {steps.map((m, i) => (
            <li key={i}>
              <b>{m.line}</b>
              <small>{m.why}</small>
            </li>
          ))}
        </ol>
        <p>{l.why}</p>
      </details>
      <CheckAnotherWay q={e.q} />
    </>
  );
}
function RetryResult({ e }: { e: Entry }) {
  const r = follow(e);
  if (!r) return null;
  const ok = same(r.given, answer(r.q));
  return (
    <div className={"ml-note " + (ok ? "ml-good" : "ml-warm")}>
      <b>
        {ok ? "Correct on fresh numbers" : "Keep practising"} · {prompt(r.q)}
        {equation(r.q)}
      </b>
      <p>You answered {r.given}. Your first score stays the same.</p>
      {!ok && (
        <Working e={{ ...e, q: r.q, given: r.given, hinted: false }} expanded />
      )}
    </div>
  );
}
function AnswerInput({
  retry,
  value,
  change,
}: {
  retry: boolean;
  value: string;
  change: (v: string, t: number) => void;
}) {
  return (
    <label className="ml-answer">
      {retry ? "Fresh answer" : "Your answer"}
      <input
        autoComplete="off"
        inputMode="decimal"
        placeholder="Enter a number"
        value={value}
        onChange={(ev) => change(ev.target.value, Date.now())}
      />
    </label>
  );
}
function ReviewRound({
  initial,
  resumed,
  save,
  leave,
  stored,
}: {
  initial: Draft;
  resumed: boolean;
  save: (s: Session) => void;
  leave: () => void;
  stored: boolean;
}) {
  const [d, set] = useState(initial),
    [error, warn] = useState(""),
    [ok, local] = useState(stored),
    [end, confirm] = useState(false);
  const sent = useRef(false),
    start = useRef<number | null>(null),
    typed = useRef<number | null>(null),
    top = useRef<HTMLDivElement>(null);
  const item = d.items[d.index],
    e = d.entries[d.index],
    l = lessonById(item.skill)!,
    last = d.index === d.items.length - 1;
  useEffect(() => {
    start.current = initial.index === d.index && resumed ? null : Date.now();
    typed.current = null;
    const pause = () => {
      if (document.hidden) start.current = null;
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, [d.index, initial.index, resumed]);
  function update(p: Partial<Draft>, scroll = false) {
    const n = { ...d, ...p };
    set(n);
    local(setLocal(storage, n));
    warn("");
    if (scroll) {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: "start" });
    }
  }
  function complete() {
    if (sent.current || !d.entries.length) return;
    sent.current = true;
    save(finishMix(d, Date.now()));
    setLocal(storage, null);
  }
  function submit(skip = false) {
    const n = skip ? null : parseAnswer(d.input);
    if (n === null && !skip) {
      warn("Enter a number. Use a decimal point if needed.");
      return;
    }
    if (e) {
      if (!d.retrying || n === null || follow(e)) return;
      update(
        {
          entries: [
            ...d.entries.slice(0, d.index),
            {
              ...e,
              memory: { ...e.memory!, retry: { q: item.extra, given: n } },
            },
          ],
          retrying: false,
          input: "",
        },
        true,
      );
      return;
    }
    const ms =
      !skip && start.current && typed.current
        ? Math.max(1, typed.current - start.current)
        : 0;
    update(
      {
        entries: [
          ...d.entries,
          {
            q: item.q,
            level: l.level,
            given: n,
            ms,
            hinted: d.hint,
            memory: {
              skill: l.id,
              confidence: skip ? null : d.confidence,
              applied: item.applied,
            },
          },
        ],
        input: "",
      },
      true,
    );
  }
  const input = (
    <AnswerInput
      retry={!!e}
      value={d.input}
      change={(v, t) => {
        typed.current = t;
        update({ input: v });
      }}
    />
  );
  return (
    <div className="narrow ml" ref={top} tabIndex={-1}>
      <button className="back" onClick={leave}>
        <ChevronLeft size={17} />
        Pause and return to the lab
      </button>
      <section className="panel ml-box">
        <div className="ml-top">
          <span className="ml-kicker">
            <Shuffle size={16} />
            Mixed review
          </span>
          <b>
            {d.index + 1} of {d.items.length}
          </b>
        </div>
        <div className="ml-track" aria-hidden="true">
          {d.items.map((_, i) => (
            <span
              key={i}
              className={
                d.entries[i]
                  ? secure(d.entries[i])
                    ? "done"
                    : "again"
                  : i === d.index
                    ? "here"
                    : ""
              }
            />
          ))}
        </div>
        {!e ? (
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              submit();
            }}
          >
            <div className="ml-problem">
              <small>
                {item.applied ? "Use it in context" : "Choose your own method"}
              </small>
              <h1 className={item.applied ? "word" : ""}>
                {item.applied ? situation(l, item.q) : question(item.q)}
              </h1>
            </div>
            {d.hint && (
              <div className="ml-note" role="status">
                {path(l.id, item.q)[0].hint}
              </div>
            )}
            {input}
            <fieldset>
              <legend>
                How sure are you? <small>Optional</small>
              </legend>
              <div className="ml-pills">
                {(["guess", "unsure", "sure"] as const).map((x) => (
                  <button
                    type="button"
                    key={x}
                    aria-pressed={d.confidence === x}
                    onClick={() =>
                      update({ confidence: d.confidence === x ? null : x })
                    }
                  >
                    {confidence[x]}
                  </button>
                ))}
              </div>
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <button className="btn blue ml-wide">
              Check answer <ArrowRight size={17} />
            </button>
            <div className="ml-actions">
              {!d.hint && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => update({ hint: true })}
                >
                  <Lightbulb size={16} />
                  Use a clue
                </button>
              )}
              <button
                type="button"
                className="text-btn"
                onClick={() => submit(true)}
              >
                Skip and learn
              </button>
            </div>
          </form>
        ) : (
          <>
            <div
              className={"ml-note " + (secure(e) ? "ml-good" : "ml-warm")}
              role="status"
            >
              <b>
                {outcome(e)}
                {e.given !== null ? " · You answered " + e.given : ""}
              </b>
              <h2>
                {prompt(e.q)}
                {equation(e.q)}
              </h2>
            </div>
            <Working e={e} expanded={!secure(e)} />
            <RetryResult e={e} />
            {!follow(e) &&
              (!secure(e) || risk(e) > 0) &&
              (d.retrying ? (
                <form
                  className="ml-retry"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    submit();
                  }}
                >
                  <h3>Try the same idea again</h3>
                  <p>This extra attempt won’t change your first score.</p>
                  <h2>{question(item.extra)}</h2>
                  {input}
                  {error && <p role="alert">{error}</p>}
                  <div className="ml-actions">
                    <button className="btn blue">Check fresh answer</button>
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => update({ retrying: false, input: "" })}
                    >
                      Leave retry
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  className="btn light ml-wide"
                  onClick={() => update({ retrying: true })}
                >
                  <RotateCcw size={16} />
                  Try fresh numbers
                </button>
              ))}
            {!d.retrying && (
              <button
                className="btn blue ml-wide"
                onClick={() =>
                  last
                    ? complete()
                    : update(
                        {
                          index: d.index + 1,
                          hint: false,
                          input: "",
                          confidence: null,
                        },
                        true,
                      )
                }
              >
                {last ? "See my review" : "Next question"}{" "}
                <ArrowRight size={17} />
              </button>
            )}
          </>
        )}
      </section>
      <QuestionHelp
        key={d.index}
        q={e && d.retrying ? item.extra : item.q}
        course={l}
        attempt={d.retrying ? undefined : e}
        typed={d.input}
        words={!d.retrying && item.applied ? situation(l, item.q) : ""}
        assist={
          e
            ? undefined
            : () => {
                start.current = null;
                update({ hint: true });
              }
        }
      />
      <small role="status">
        {ok
          ? "This round resumes on this device. Finish to save the result."
          : "Your device couldn’t save this draft. Keep the page open."}
      </small>
      {!!d.entries.length &&
        d.entries.length < d.items.length &&
        (end ? (
          <div className="ml-actions">
            <button className="btn light" onClick={complete}>
              Save partial result
            </button>
            <button className="text-btn" onClick={() => confirm(false)}>
              Keep going
            </button>
          </div>
        ) : (
          <button className="text-btn ml-end" onClick={() => confirm(true)}>
            Finish early
          </button>
        ))}
    </div>
  );
}
function labLevel(level: number) {
  const fromLink = Number(
    window.location.hash.match(/^#memory\/([1-6])$/)?.[1],
  );
  return fromLink || readLocal<number>("mix-level-" + level, level);
}
export function MemoryLab({
  autoResume = false,
  data,
  level,
  now,
  learn,
  guide,
  save,
  open,
  back,
}: Base & {
  learn: (l: Lesson) => void;
  autoResume?: boolean;
  guide: (l: Lesson, e: Entry) => void;
  save: (s: Session) => void;
  open: (s: Session) => void;
  back: () => void;
}) {
  const [d, set] = useState<Draft | null>(() =>
      autoResume ? pending(data) : null,
    ),
    [stored, local] = useState(true),
    [resumed, continuing] = useState(autoResume),
    [max, limit] = useState(() => pending(data)?.level ?? labLevel(level)),
    [count, size] = useState(6);
  const resume = pending(data),
    map = useMemo(() => recallMap(data), [data]),
    rows = map.filter((r) => r.l.level <= max),
    ready = rows.filter((r) => due(r, now)).length,
    notebook = rows
      .filter((r) => r.revisit)
      .sort((a, b) => b.priority - a.priority || a.last - b.last),
    latest = data.find((s) => s.mode === "memory");
  function begin(focus: string[] = []) {
    continuing(!!resume);
    setLocal("mix-level-" + level, max);
    const next =
      resume ??
      makeMix(data, max, count, crypto.randomUUID(), Date.now(), focus);
    local(setLocal(storage, next));
    set(next);
    window.scrollTo(0, 0);
  }
  if (d && !data.some((s) => s.id === d.id))
    return (
      <ReviewRound
        key={d.id}
        initial={d}
        resumed={resumed}
        stored={stored}
        leave={() => {
          set(null);
          window.scrollTo(0, 0);
        }}
        save={save}
      />
    );
  return (
    <div className="ml ml-home">
      <button className="back" onClick={back}>
        <ChevronLeft size={17} />
        Learning studio
      </button>
      <section className="ml-hero">
        <div>
          <span className="ml-kicker">
            <Brain size={19} />
            Mixed practice
          </span>
          <h1>Memory Lab</h1>
          <p>
            Can you spot the shortcut without the lesson title? Solve first,
            then compare your method and try fresh numbers.
          </p>
        </div>
        <DeckArt />
      </section>
      <div className="ml-stats">
        {[
          [ready, "Due now"],
          [
            rows.filter((r) => r.seen).length + " / " + rows.length,
            "Skills tested",
          ],
          [rows.filter((r) => r.held).length, "Recalled after a delay"],
        ].map(([n, label]) => (
          <div key={label}>
            <b>{n}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <div className="ml-columns">
        <div>
          <section className="panel ml-box">
            <h2>
              {resume ? "Pick up where you left off" : "Today’s mixed review"}
            </h2>
            {resume ? (
              <p>
                {resume.entries.length} of {resume.items.length} answered · Up
                to {levels[resume.level - 1]}. Finish this round to choose
                another mix.
              </p>
            ) : (
              <>
                <p>
                  {ready ? "Due skills come first. " : ""}Expect a mix up to
                  your chosen level, including a word problem every third
                  question. Take your time.
                </p>
                <label className="ml-limit">
                  Include skills up to
                  <select
                    value={max}
                    onChange={(e) => {
                      limit(+e.target.value);
                      setLocal("mix-level-" + level, +e.target.value);
                      window.history.replaceState(
                        null,
                        "",
                        "#memory/" + e.target.value,
                      );
                    }}
                  >
                    {levels.map((name, i) => (
                      <option key={name} value={i + 1}>
                        {i + 1} · {name}
                      </option>
                    ))}
                  </select>
                </label>
                <small>
                  This only changes the mix. Your usual practice level stays the
                  same.
                </small>
                <fieldset>
                  <legend>Questions</legend>
                  <div className="ml-pills">
                    {[3, 6, 9].map((n) => (
                      <button
                        key={n}
                        aria-pressed={count === n}
                        onClick={() => size(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            <button className="btn blue ml-wide" onClick={() => begin()}>
              {resume ? "Resume mixed review" : "Start mixed review"}
              <ArrowRight size={17} />
            </button>
            {latest && (
              <button className="text-btn ml-end" onClick={() => open(latest)}>
                Review my last mix <ChevronRight size={16} />
              </button>
            )}
          </section>
          <section className="panel ml-box">
            <h2>Mistake notebook</h2>
            <p>
              {notebook.length
                ? "These skills needed a clue, a guess or another attempt. Each leaves the notebook after a new mixed round where you solve it independently."
                : "No open mistakes in this range. Missed, assisted and guessed skills from mixed reviews will appear here."}
            </p>
            {notebook.map((r) => (
              <details key={r.l.id} className="ml-row">
                <summary>
                  <span>
                    <small>
                      {r.priority === 4
                        ? "Confident miss"
                        : outcome(r.revisit!)}
                    </small>
                    <b>{prompt(r.revisit!.q)}</b>
                  </span>
                  <span className="ml-status">{r.l.title}</span>
                </summary>
                <p>
                  You answered {r.revisit!.given ?? "nothing"}. The answer is{" "}
                  {answer(r.revisit!.q)}.
                </p>
                <Working e={r.revisit!} expanded />
                <RetryResult e={r.revisit!} />
                <button
                  className="text-btn"
                  onClick={() => guide(r.l, r.revisit!)}
                >
                  Coach me on this mistake
                </button>
              </details>
            ))}
            {!!notebook.length && !resume && (
              <button
                className="btn light ml-wide"
                onClick={() => begin(notebook.map((r) => r.l.id))}
              >
                Prioritise these skills · {count} questions
              </button>
            )}
          </section>
          <Calendar rows={rows} now={now} />
          <section className="panel ml-box">
            <h2>Read your confidence</h2>
            <p>
              Before checking an answer, mark how sure you feel. A confident
              miss is worth investigating. A correct guess needs another check
              tomorrow.
            </p>
            <p>
              Only the first answer counts towards maths accuracy. A clue or a
              guess keeps the question out of your independent recall score.
            </p>
          </section>
        </div>
        <MapView
          start={resume ? undefined : (id) => begin([id])}
          count={count}
          rows={rows}
          now={now}
          learn={learn}
        />
      </div>
    </div>
  );
}
export function MemoryResult({
  s,
  data,
  now,
  home,
  learn,
  guide,
}: {
  s: Session;
  data: Session[];
  now: number;
  home: () => void;
  learn: (l: Lesson) => void;
  guide: (l: Lesson, e: Entry) => void;
}) {
  const items = s.entries,
    ranked = items.slice().sort((a, b) => risk(b) - risk(a) || b.ms - a.ms),
    target = ranked[0],
    l = lessonById(target.memory!.skill)!;
  const rows = useMemo(
    () => recallMap(data.some((x) => x.id === s.id) ? data : [s, ...data]),
    [data, s],
  ).filter((r) => items.some((e) => e.memory?.skill === r.l.id));
  const missed = items.filter((e) => risk(e) === 4).length,
    guessed = items.filter(
      (e) => solo(e) && e.memory?.confidence === "guess",
    ).length,
    unsure = items.filter(
      (e) => solo(e) && e.memory?.confidence === "unsure",
    ).length;
  const discuss = [
    "Be my mental maths tutor. Use British English. Ask one question at a time and wait for my working before giving a solution.",
    "In a mixed review the method was hidden. Here are my first attempts.",
    ...items.map(
      (e) =>
        (e.memory!.applied
          ? situation(lessonById(e.memory!.skill)!, e.q)
          : question(e.q)) +
        " — " +
        (e.given ?? "skipped") +
        " (" +
        outcome(e) +
        ", confidence " +
        (e.memory?.confidence ?? "unrated") +
        ")." +
        (e.memory?.retry
          ? " On a fresh example " +
            question(e.memory.retry.q) +
            " I answered " +
            e.memory.retry.given +
            "."
          : ""),
    ),
    "Start with " +
      question(target.q) +
      ". Ask how I approached it. Compare two legitimate routes, then give me a contrasting problem where the shortcut would be a poor choice. Finish with a fresh problem without naming the method.",
    readingBrief(l),
  ].join("\n");
  return (
    <div className="ml narrow">
      <button className="back" onClick={home}>
        <ChevronLeft size={17} />
        Memory Lab
      </button>
      <span className="ml-kicker">
        <Brain size={17} />
        {s.complete ? "Mixed review" : "Partial mixed review"}
      </span>
      <h1>
        {items.filter(secure).length} of {items.length} recalled independently
      </h1>
      <div className="ml-stats">
        <div>
          <b>
            {items.filter(right).length}/{items.length}
          </b>
          <small>Correct overall</small>
        </div>
        <div>
          <b>{seconds(pace(items.filter(secure)))}</b>
          <small>Median independent time</small>
        </div>
        <div>
          <b>
            {
              items.filter((e) => {
                const t = follow(e);
                return t && same(t.given, answer(t.q));
              }).length
            }
          </b>
          <small>Successful retries</small>
        </div>
      </div>
      <section className="panel ml-box">
        <span className="ml-kicker">
          <Target size={18} />
          Your next step
        </span>
        <h2>
          {risk(target) === 4
            ? "Check a confident answer"
            : risk(target) >= 2
              ? "Revisit " + l.title
              : risk(target) === 1
                ? "Trust and test your reasoning"
                : "Try again after a delay"}
        </h2>
        <p>
          {missed
            ? missed + " confident " + (missed === 1 ? "miss" : "misses") + ". "
            : ""}
          {guessed ? guessed + " correct by guessing. " : ""}
          {unsure ? unsure + " correct while unsure. " : ""}
          {risk(target)
            ? question(target.q) +
              " is a good place to start. Explain your first step, then check the working."
            : "You solved the mix without clues or reported guesses. Come back when a skill is due to see what you remember."}
        </p>
        <div className="ml-actions">
          {risk(target) > 0 ? (
            <button className="btn blue" onClick={() => guide(l, target)}>
              Coach me through this <ArrowRight size={16} />
            </button>
          ) : (
            <button className="btn blue" onClick={home}>
              See my memory map <ArrowRight size={16} />
            </button>
          )}
          <button className="text-btn" onClick={() => learn(l)}>
            Open {l.title}
          </button>
        </div>
      </section>
      <section className="panel ml-box">
        <h2>Review your answers</h2>
        <p>
          Open any question for a worked solution. Review dates reflect your
          latest saved practice.
        </p>
        {items.map((e, i) => {
          const lesson = lessonById(e.memory!.skill)!,
            row = rows.find((r) => r.l.id === lesson.id)!;
          return (
            <details key={i} className="ml-row">
              <summary>
                <span>
                  <small>
                    Question {i + 1}
                    {e.ms ? " · " + seconds(e.ms) : ""}
                  </small>
                  <b>{prompt(e.q)}</b>
                </span>
                <span
                  className={"ml-status " + (secure(e) ? "ml-good" : "ml-warm")}
                >
                  {outcome(e)}
                </span>
              </summary>
              {e.memory!.applied && <p>{situation(lesson, e.q)}</p>}
              <h3>
                {prompt(e.q)}
                {equation(e.q)}
              </h3>
              <p>
                Your answer · {e.given ?? "Skipped"}
                {e.hinted ? " with a clue" : ""}
                <br />
                Confidence ·{" "}
                {e.memory!.confidence
                  ? confidence[e.memory!.confidence]
                  : "Unrated"}
              </p>
              <Working e={e} expanded />
              <RetryResult e={e} />
              <p>
                <b>
                  {due(row, now) ? "Due now" : "Next check · " + when(row.due)}
                </b>
                <br />
                {row.reason}
              </p>
              <div className="ml-actions">
                <button className="text-btn" onClick={() => guide(lesson, e)}>
                  Work through this question
                </button>
                <button className="text-btn" onClick={() => learn(lesson)}>
                  Study {lesson.title}
                </button>
              </div>
            </details>
          );
        })}
        <button className="btn light ml-wide" onClick={home}>
          Plan another mix <ArrowRight size={16} />
        </button>
      </section>
      <Calendar rows={rows} now={now} />
      <section className="panel ml-box">
        <h2>Explain your thinking</h2>
        <p>
          Preview your answers and confidence ratings. Copy them into ChatGPT
          Study mode for a discussion with reading and video links.
        </p>
        <CoachLink text={discuss} label="Discuss my mix with ChatGPT" />
      </section>
    </div>
  );
}
