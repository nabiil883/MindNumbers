"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Lightbulb,
  MessagesSquare,
  PencilLine,
  RotateCcw,
  Send,
} from "lucide-react";
import {
  books,
  lessonById,
  lessons,
  readingBrief,
  type Lesson,
} from "../lib/curriculum";
import {
  answer,
  levels,
  parseAnswer,
  prompt,
  right,
  solo,
  type Problem,
  type Session,
} from "../lib/maths";
import {
  ownProblem,
  path,
  question,
  related,
  strategy,
  title,
  submitted,
  type Move,
} from "../lib/guide-maths";
import {
  first,
  guideKey,
  makeSession,
  missed,
  respond,
  reviews,
  solved,
  type Draft,
  type Guided,
  type Launch,
  type Turn,
} from "../lib/guide";
import { studyLinks } from "../lib/study-links";
import { readLocal, setLocal } from "../lib/local-practice";
import { QuestionHelp } from "./QuestionHelp";
import { CoachLink } from "./StudyHandoff";

export type StartGuide = (request: Launch) => void;
const draftList = () => readLocal<Draft[]>("guide-drafts", []);
export const savedGuides = (data: Session[]) =>
  draftList().filter((d) => !data.some((s) => s.id === d.id));
export function keepGuide(d: Draft, remove = false) {
  const others = draftList().filter((x) => x.id !== d.id);
  return setLocal("guide-drafts", remove ? others : [d, ...others]);
}
const when = (t: number) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(Math.ceil(t / 60000) * 60000);
const name = (g: Guided) => (g.course ? title(g.skill) : question(g.source));
type HomeProps = {
  data: Session[];
  now: number;
  start: StartGuide;
  resume: (d: Draft) => void;
};
export function GuideShortcut({
  data,
  now,
  open,
}: {
  data: Session[];
  now: number;
  open: () => void;
}) {
  const recent = useMemo(() => savedGuides(data)[0], [data]),
    queue = useMemo(() => reviews(data), [data]);
  const due = queue.find((x) => x.due <= now);
  return (
    <button className="gc-shortcut" onClick={open}>
      <span className="gc-avatar">
        <MessagesSquare size={20} />
      </span>
      <span>
        <b>
          {recent
            ? "Continue with your coach"
            : due
              ? "Try a question from memory"
              : "Work through a question"}
        </b>
        <small>
          {recent
            ? question(recent.recall ? recent.test : recent.source)
            : due
              ? name(due.last.cfg.guided!)
              : "Bring your own sum or revisit a mistake, one step at a time."}
        </small>
      </span>
      <ChevronRight size={19} />
    </button>
  );
}
export function GuideDesk({
  data,
  now,
  level,
  start,
  resume,
}: { level: number } & HomeProps) {
  const [discard, askDiscard] = useState(""),
    [removed, hide] = useState<string[]>([]);
  const [tab, setTab] = useState(0),
    [query, type] = useState(""),
    [error, warn] = useState(""),
    [skill, pick] = useState(lessons.find((l) => l.level === level)!.id);
  const errors = useMemo(() => missed(data), [data]),
    queue = useMemo(() => reviews(data), [data]),
    drafts = useMemo(
      () => savedGuides(data).filter((d) => !removed.includes(d.id)),
      [data, removed],
    );
  const l = lessonById(skill)!;
  return (
    <section className="panel gc-desk">
      <div className="gc-banner">
        <div>
          <div className="gc-kicker">
            <MessagesSquare size={17} />
            Step-by-step coaching
          </div>
          <h2>Let’s work it out together.</h2>
          <p>
            Show me your working. I’ll check each line, give you a clue if you
            get stuck, then try you on fresh numbers.
          </p>
        </div>
        <div className="gc-sketch" aria-hidden="true">
          <b>8 + 7</b>
          <span>↙ &nbsp; ↘</span>
          <i>10 + 5</i>
        </div>
      </div>
      <div className="gc-body">
        {!!drafts.length && (
          <div className="gc-stack">
            <strong>Continue on this device</strong>
            {drafts.map((d) => (
              <div className="gc-draft" key={d.id}>
                <button className="gc-row" onClick={() => resume(d)}>
                  <PencilLine size={18} />
                  <span>
                    {question(d.recall ? d.test : d.source)}
                    <small>
                      {d.index === d.turns.length
                        ? "Independent question"
                        : "Step " + (d.index + 1) + " of " + d.turns.length}
                    </small>
                  </span>
                  <ChevronRight size={17} />
                </button>
                {discard === d.id ? (
                  <div className="gc-tools">
                    <small>
                      Remove this unfinished session from this device?
                    </small>
                    <button className="text-btn" onClick={() => askDiscard("")}>
                      Keep it
                    </button>
                    <button
                      className="text-btn"
                      onClick={() => {
                        keepGuide(d, true);
                        askDiscard("");
                        hide([...removed, d.id]);
                      }}
                    >
                      Remove draft
                    </button>
                  </div>
                ) : (
                  <button
                    className="text-btn gc-discard"
                    onClick={() => askDiscard(d.id)}
                  >
                    Discard
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <Due queue={queue} now={now} start={start} compact />
        <div className="gc-tabs" role="group" aria-label="Choose coaching">
          {["My question", "Lessons", "Mistakes"].map((t, i) => (
            <button key={t} aria-pressed={tab === i} onClick={() => setTab(i)}>
              {t}
            </button>
          ))}
        </div>
        {tab === 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = ownProblem(query);
              if (!q) {
                warn(
                  "Try a single question such as 28 ÷ 7, 15% of 80, 45² or √70. Use positive whole numbers and a division that ends within four decimal places.",
                );
                return;
              }
              start({ q });
            }}
          >
            <label>
              What would you like to solve?
              <input
                autoComplete="off"
                maxLength={48}
                value={query}
                onChange={(e) => {
                  type(e.target.value);
                  warn("");
                }}
                placeholder="Write a sum, such as 28 ÷ 7"
              />
            </label>
            <div className="gc-chips">
              {["8 + 7", "28 ÷ 7", "35% of 240", "95²"].map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => {
                    type(x);
                    warn("");
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="btn blue">
              Teach me this <ArrowRight size={17} />
            </button>
            <details className="gc-help">
              <summary>Which questions can I enter?</summary>
              <p>
                Use +, −, ×, ÷, a percentage of a number, a square or a square
                root. You can type * and /, or write 45^2 and sqrt 70. Roots
                round to the nearest whole number.
              </p>
              <p>
                Use positive whole numbers up to 100,000, or up to 9,999 for
                squares. Rates can have two decimal places. Division answers
                must end within four decimal places. Results must fit within one
                billion.
              </p>
            </details>
          </form>
        )}
        {tab === 1 && (
          <>
            <label>
              Choose a technique
              <select value={skill} onChange={(e) => pick(e.target.value)}>
                {levels.map((v, i) => (
                  <optgroup key={v} label={i + 1 + " · " + v}>
                    {lessons
                      .filter((x) => x.level === i + 1)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <p>{l.use}</p>
            <button className="btn blue" onClick={() => start({ lesson: l })}>
              Guide me through it <ArrowRight size={17} />
            </button>
          </>
        )}
        {tab === 2 && (
          <div className="gc-stack">
            {errors.length ? (
              <>
                <b>Revisit a question</b>
                <small>
                  Recent misses, skips and questions where you used a hint. Each
                  opens the exact calculation.
                </small>
                {errors.map(({ e, level: n }) => (
                  <button
                    className="gc-row"
                    key={prompt(e.q)}
                    onClick={() => start({ q: e.q, level: n })}
                  >
                    <RotateCcw size={18} />
                    <span>
                      {question(e.q)}
                      <small>
                        {e.given === null
                          ? "Skipped"
                          : "Your answer was " + e.given}
                        {e.hinted ? " · Used a hint" : ""}
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
              </>
            ) : (
              <>
                <b>You’re up to date.</b>
                <p>
                  Questions you miss, skip or solve with a hint will appear
                  here. Choose a lesson to practise now.
                </p>
                <button className="btn light" onClick={() => setTab(1)}>
                  Choose a lesson
                </button>
              </>
            )}
          </div>
        )}
        <small className="gc-foot">
          This built-in coach uses maths rules and lesson scripts. For open
          questions in your own words, use the optional ChatGPT link.
        </small>
      </div>
    </section>
  );
}
function Due({
  queue,
  now,
  start,
  compact = false,
}: {
  queue: ReturnType<typeof reviews>;
  now: number;
  start: StartGuide;
  compact?: boolean;
}) {
  const pending = queue.filter((x) => !x.passed),
    due = pending.filter((x) => x.due <= now);
  const list = compact ? due.slice(0, 1) : pending;
  if (!list.length) return null;
  return (
    <div className="gc-stack">
      <b>{compact ? "Ready to try from memory" : "Memory checks"}</b>
      {list.map((x) => (
        <button
          key={x.last.id}
          className="gc-row"
          disabled={x.due > now}
          onClick={() => start({ review: x.last })}
        >
          <Brain size={19} />
          <span>
            {name(x.last.cfg.guided!)}
            <small>
              {x.due > now
                ? "Available " + when(x.due)
                : "One new question without a walkthrough"}
            </small>
          </span>
          {x.due <= now && <ChevronRight size={17} />}
        </button>
      ))}
      {compact && due.length > 1 && (
        <small>See Progress for {due.length - 1} more.</small>
      )}
    </div>
  );
}
export function GuideProgress({ data, now, start }: Omit<HomeProps, "resume">) {
  const queue = useMemo(() => reviews(data), [data]),
    sessions = data.filter((s) => s.cfg.guided);
  if (!sessions.length) return null;
  const tests = sessions.filter((s) => !s.cfg.guided!.recall),
    passed = queue.filter((x) => x.passed);
  const weak = tests.flatMap((s) => {
    const g = s.cfg.guided!,
      ms = path(g.skill, g.source),
      i = ms.findIndex((m, j) => !first(m, g.turns[j]));
    return i < 0 ||
      passed.some((x) => guideKey(x.last.cfg.guided!) === guideKey(g))
      ? []
      : [{ s, g, m: ms[i] }];
  })[0];
  return (
    <section className="panel content gc-report">
      <div className="gc-kicker">
        <GraduationCap size={17} />
        Your coach
      </div>
      <h2>What you can do on your own</h2>
      <p>
        You solved{" "}
        <b>
          {tests.filter((s) => solo(s.entries[0])).length} of {tests.length}
        </b>{" "}
        fresh questions without a hint after a walkthrough. You’ve also passed a
        delayed check on{" "}
        <b>
          {passed.length} of {queue.length}
        </b>{" "}
        coached topics.
      </p>
      <Due queue={queue} now={now} start={start} />
      {weak && (
        <>
          <h3>One step to revisit</h3>
          <p>
            {prompt(weak.g.source)} · {weak.m.ask}
          </p>
          <button
            className="text-btn"
            onClick={() =>
              start({
                q: weak.g.source,
                lesson: weak.g.course ? lessonById(weak.g.skill) : undefined,
                level: weak.s.cfg.level,
              })
            }
          >
            Practise that step in context <ArrowRight size={16} />
          </button>
        </>
      )}
    </section>
  );
}
function Frame({
  q,
  index,
  done,
}: {
  q: Problem;
  index: number;
  done: boolean;
}) {
  const moved = index > 0 || done ? 10 - q.a : 0;
  return (
    <div
      className="gc-frame"
      role="img"
      aria-label={
        q.a +
        " starting units, " +
        moved +
        " moved into the ten and " +
        (q.b - moved) +
        " remaining"
      }
    >
      <div>
        {Array.from({ length: 10 }, (_, i) => (
          <i
            key={i}
            className={i < q.a ? "filled" : i < q.a + moved ? "moved" : ""}
          />
        ))}
      </div>
      <span>+</span>
      <div>
        {Array.from({ length: q.b - moved }, (_, i) => (
          <i className="moved" key={i} />
        ))}
      </div>
    </div>
  );
}
function Transcript({
  g,
  limit = g.turns.length,
}: {
  g: Guided;
  limit?: number;
}) {
  const moves = path(g.skill, g.source);
  return (
    <details className="gc-log">
      <summary>
        Review my working · {limit} {limit === 1 ? "step" : "steps"}
      </summary>
      {moves.slice(0, limit).map((m, i) => (
        <div key={i}>
          <b>
            {i + 1}. {m.ask}
          </b>
          {g.turns[i].tries.map((x, j) => (
            <p key={j}>
              You entered <strong>{x}</strong>. {respond(m, x, g.source)}
            </p>
          ))}
          <p>
            {g.turns[i].shown
              ? "Revealed"
              : g.turns[i].help || g.turns[i].why
                ? "Used a clue"
                : "Checked"}{" "}
            · {m.line}
          </p>
          <small>{m.why}</small>
        </div>
      ))}
    </details>
  );
}
function clue(m: Move, t: Turn) {
  return t.help === 1
    ? m.hint
    : t.help === 2
      ? m.hint +
        " Try this calculation first. " +
        m.line.split(/ = | ≈ /)[0] +
        " = ?"
      : null;
}
export function GuideRoom({
  initial,
  back,
  finish,
}: {
  initial: Draft;
  back: () => void;
  finish: (s: Session) => void;
}) {
  const [d, set] = useState(initial),
    [error, warn] = useState(""),
    [stored, save] = useState(true);
  const clock = useRef<number | null>(null),
    sent = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  const moves = path(d.skill, d.source),
    test = d.index === d.turns.length,
    m = moves[d.index],
    t = d.turns[d.index],
    done = !test && solved(m, t);
  const testMove = path(d.course ? d.skill : strategy(d.test), d.test)[0];
  useEffect(() => {
    const stop = () => {
      if (document.hidden) clock.current = null;
    };
    document.addEventListener("visibilitychange", stop);
    return () => document.removeEventListener("visibilitychange", stop);
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [d.index, done]);
  function change(p: Partial<Draft>) {
    const next = { ...d, ...p };
    set(next);
    save(keepGuide(next));
    warn("");
  }
  function turn(p: Partial<Turn>) {
    change({
      turns: d.turns.map((x, i) => (i === d.index ? { ...x, ...p } : x)),
      input: p.tries || p.shown ? "" : d.input,
    });
  }
  function complete(given: number | null) {
    if (sent.current) return;
    sent.current = true;
    const now = Date.now(),
      ms = clock.current === null ? 0 : Math.max(1, now - clock.current);
    keepGuide(d, true);
    finish(makeSession(d, given, ms, now));
  }
  function submit() {
    if (test) {
      const v = parseAnswer(d.input);
      if (v === null) {
        warn("Enter just the final number, or skip to see the method.");
        return;
      }
      complete(v);
      return;
    }
    const r = submitted(d.input);
    if ("error" in r && !r.mismatch) {
      warn(r.error);
      return;
    }
    turn({ tries: [...t.tries, d.input.trim()] });
  }
  const main = test ? d.test : d.source,
    last = t?.tries.at(-1);
  return (
    <div className="narrow gc-room">
      <button className="back" onClick={back}>
        <ChevronLeft size={16} />
        Back to Coach
      </button>
      <div className="gc-top">
        <span className="gc-kicker">
          <MessagesSquare size={18} />
          {d.recall ? "Memory check" : test ? "Your turn" : title(d.skill)}
        </span>
        <small>
          {test
            ? "Independent question"
            : "Step " + (d.index + 1) + " of " + moves.length}
        </small>
      </div>
      <div className="gc-meter" aria-hidden="true">
        {Array.from({ length: d.turns.length + 1 }, (_, i) => (
          <i key={i} className={i <= d.index ? "on" : ""} />
        ))}
      </div>
      <section className="panel gc-paper">
        <div className="gc-board">
          <span>{prompt(main)}</span>
          {main.op === "root" && (
            <small>Round to the nearest whole number.</small>
          )}
          {!test && d.skill === "bridge" && (
            <Frame q={main} index={d.index} done={done} />
          )}
        </div>
        <div className="gc-body">
          {!test && d.index > 0 && (
            <div className="gc-previous">
              {moves.slice(0, d.index).map((x) => (
                <span key={x.ask}>{x.line}</span>
              ))}
            </div>
          )}
          <div className="gc-voice">
            <span className="gc-avatar">
              <GraduationCap size={21} />
            </span>
            <h1 tabIndex={-1} ref={heading}>
              {test
                ? d.recall
                  ? "What do you remember?"
                  : "Can you solve this one on your own?"
                : m.ask}
            </h1>
          </div>
          {test && (
            <p>
              Enter only the final number. This is the one question that counts
              towards your usual maths accuracy.
            </p>
          )}
          {!test && last && <div className="gc-answer">{last}</div>}
          {!test && (last || done) && (
            <div
              role="status"
              className={"gc-reply " + (done ? "gc-good" : "")}
            >
              {done ? (
                <>
                  <b>
                    {t.shown ? "Here’s this step" : "That works"} · {m.line}
                  </b>
                  <p>{m.why}</p>
                </>
              ) : (
                respond(m, last!, d.source)
              )}
            </div>
          )}
          {!test && !done && t.why && (
            <p className="gc-clue" role="status">
              <b>Why this step matters</b>
              <br />
              {m.why}
            </p>
          )}
          {!test && !done && t.help > 0 && (
            <p role="status" className="gc-clue">
              {clue(m, t)}
            </p>
          )}
          {test && d.hint && (
            <p role="status" className="gc-clue">
              {testMove.ask} {testMove.hint}
            </p>
          )}
          {done ? (
            <button
              className="btn blue gc-next"
              onClick={() => {
                if (d.index + 1 === d.turns.length) clock.current = Date.now();
                change({ index: d.index + 1, input: "" });
              }}
            >
              {d.index + 1 === d.turns.length
                ? "Try a fresh question"
                : "Next step"}
              <ArrowRight size={17} />
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              {test || t.tries.length < 8 ? (
                <>
                  <label>
                    {test ? "Final answer" : "Your working"}
                    <input
                      autoComplete="off"
                      autoCapitalize="off"
                      maxLength={96}
                      inputMode={test && main.op !== "sub" ? "decimal" : "text"}
                      value={d.input}
                      onChange={(e) => change({ input: e.target.value })}
                      placeholder={
                        test
                          ? "Your answer"
                          : "A number or a completed equation"
                      }
                    />
                  </label>
                  {!test && (
                    <small>
                      Try a number or a completed equation such as 6 + 2 = 8.
                      Use × or *, ÷ or /, and brackets.
                    </small>
                  )}
                  {error && <p role="alert">{error}</p>}
                  <button className="btn blue gc-next">
                    {test ? "Finish and review" : "Check my step"}{" "}
                    <Send size={16} />
                  </button>
                </>
              ) : (
                <p>
                  Let’s look at this step together. Reveal it below to continue.
                </p>
              )}
              <div className="gc-tools">
                {!test && !t.why && (
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => turn({ why: true })}
                  >
                    Why this step?
                  </button>
                )}
                {(test ? !d.hint : t.help < 2) && (
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() =>
                      test ? change({ hint: true }) : turn({ help: t.help + 1 })
                    }
                  >
                    <Lightbulb size={16} />
                    {!test && t.help ? "Set it up for me" : "Give me a hint"}
                  </button>
                )}
                <button
                  type="button"
                  className="text-btn"
                  onClick={() =>
                    test ? complete(null) : turn({ shown: true })
                  }
                >
                  {test ? "Skip and see solution" : "Show this step"}
                </button>
              </div>
            </form>
          )}
          {!test && !done && (
            <details className="gc-help">
              <summary>Ask a longer question in ChatGPT</summary>
              <p>
                Preview the question and your attempts, then copy them into
                Study mode if you want to discuss your reasoning.
              </p>
              <CoachLink
                onOpen={() => turn({ help: Math.max(t.help, 1) })}
                label="Preview my question"
                text={[
                  "Coach me in British English. Wait for my answer after one question. Do not reveal the solution yet.",
                  "I am solving " +
                    question(d.source) +
                    ". The step I am on is " +
                    m.ask,
                  "So far I tried " +
                    (t.tries.join(", ") || "no answers") +
                    ". Ask me where I am stuck, check my reasoning and give the smallest useful hint.",
                  readingBrief(related(d.skill)),
                ].join("\n")}
              />
            </details>
          )}
          {!test && d.index > 0 && <Transcript g={d} limit={d.index} />}
        </div>
      </section>
      <QuestionHelp
        q={main}
        course={d.course ? lessonById(d.skill) : undefined}
        typed={d.input}
        words={test ? "" : m.ask}
        guide={false}
        assist={
          !test && done
            ? undefined
            : () => {
                clock.current = null;
                if (test) change({ hint: true });
                else turn({ help: Math.max(t.help, 1) });
              }
        }
      />
      <small className="gc-foot">
        {stored
          ? "You can leave and resume on this device. Finish to save your working and result."
          : "This device couldn’t save the draft. Stay on this page to finish."}
      </small>
    </div>
  );
}
export function GuideResult({
  s,
  data,
  now,
  start,
  learn,
  back,
}: {
  s: Session;
  data: Session[];
  now: number;
  start: StartGuide;
  learn: (l: Lesson) => void;
  back: () => void;
}) {
  const g = s.cfg.guided!,
    e = s.entries[0],
    l = related(g.skill),
    book = books[l.book],
    moves = path(g.skill, g.source),
    testMoves = path(g.course ? g.skill : strategy(e.q), e.q);
  const state = reviews(data).find(
      (x) => guideKey(x.last.cfg.guided!) === guideKey(g),
    ),
    ok = solo(e);
  const n = g.turns.filter((t, i) => first(moves[i], t)).length;
  const context = [
    "Teach me in British English, one question at a time. Wait for me to explain my reasoning. Use the evidence below to address my first difficulty and then test me with different numbers. Avoid giving the answer before I try.",
    ...g.turns.map(
      (t, i) =>
        moves[i].ask +
        " My attempts were " +
        (t.tries.join(", ") || "none") +
        ". " +
        (t.shown
          ? "I revealed this step."
          : t.help || t.why
            ? "I asked for a clue."
            : ""),
    ),
    "On " +
      question(e.q) +
      " I " +
      (e.given === null ? "skipped the question" : "answered " + e.given) +
      (e.hinted ? " with help." : "."),
    readingBrief(l),
  ].join("\n");
  return (
    <div className="narrow gc-room">
      <button className="back" onClick={back}>
        <ChevronLeft size={16} />
        Back to Coach
      </button>
      <section className="panel gc-paper">
        <div className="gc-banner">
          <div>
            <div className="gc-kicker">
              <Check size={17} />
              {g.recall ? "Memory check" : "Coaching complete"}
            </div>
            <h1>
              {ok
                ? "Solved independently"
                : right(e)
                  ? "Solved with a clue"
                  : "Let’s revisit this one"}
            </h1>
            {!g.recall && (
              <p>
                {n} of {moves.length} guided steps correct on your first try
                without hints.
              </p>
            )}
          </div>
        </div>
        <div className="gc-body">
          <h2>
            {prompt(e.q)} {e.q.op === "root" ? "≈" : "="} {answer(e.q)}
          </h2>
          <p>
            {e.given === null
              ? "You skipped this question."
              : "Your answer was " + e.given + "."}
          </p>
          <ol className="gc-solution">
            {testMoves.map((m) => (
              <li key={m.ask}>
                <b>{m.line}</b>
                <small>{m.why}</small>
              </li>
            ))}
          </ol>
          {!g.recall && <Transcript g={g} />}
          <div className="gc-clue">
            <b>
              {state?.passed
                ? "Delayed check passed"
                : state && state.due <= now
                  ? "Your memory check is ready"
                  : "Your next memory check"}
            </b>
            <p>
              {state?.passed
                ? "You solved a different question at least a day later without clues. Try another technique."
                : state
                  ? "Return to Coach " +
                    (state.due <= now ? "now" : "from " + when(state.due)) +
                    " for a fresh question before any teaching."
                  : "Your next check appears in Coach."}
            </p>
          </div>
          <div className="actions">
            {state && state.due <= now && (
              <button
                className="btn blue"
                onClick={() => start({ review: state.last })}
              >
                Try from memory
              </button>
            )}
            {!ok && (
              <button
                className="btn blue"
                onClick={() =>
                  start({
                    q: e.q,
                    level: s.cfg.level,
                    lesson: g.course ? lessonById(g.skill) : undefined,
                  })
                }
              >
                Walk me through this question
              </button>
            )}
            <button
              className={"btn " + (ok ? "blue" : "light")}
              onClick={() => learn(l)}
            >
              <BookOpen size={16} />
              Related lesson
            </button>
            <button className="btn light" onClick={back}>
              Choose another question
            </button>
          </div>
        </div>
      </section>
      <section className="panel content gc-reading">
        <h2>Study the method</h2>
        <p>
          Related reading ·{" "}
          <a href={book.url} target="_blank" rel="noreferrer">
            {book.title}
          </a>{" "}
          by {book.author}
        </p>
        {studyLinks(l.id).map((x) => (
          <p key={x.url}>
            <a href={x.url} target="_blank" rel="noreferrer">
              {x.kind} · {x.title}
            </a>
            <small>{x.note}</small>
          </p>
        ))}
        <CoachLink text={context} label="Discuss my working in ChatGPT" />
        <small>
          Preview your steps and copy them into ChatGPT if you want a longer
          conversation.
        </small>
      </section>
    </div>
  );
}
