"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Sparkles,
  Target,
} from "lucide-react";
import {
  levels,
  method,
  operations,
  parseAnswer,
  prompt,
  solo,
  utcDay,
  type Entry,
  type Problem,
  type Session,
} from "../lib/maths";
import { lessonById, readingBrief, type Lesson } from "../lib/curriculum";
import { relatedLesson } from "../lib/match-practice";
import { seconds } from "../lib/study-plan";
import {
  feedback,
  scaffold,
  skillMap,
  weekReport,
  type TutorPlan,
} from "../lib/tutor";
import { CoachLink } from "./StudyHandoff";

export type StartTutor = (
  target?: Problem,
  recall?: boolean,
  level?: number,
) => void;
export function TutorInvite({
  plan,
  start,
  coach,
  compact = false,
  done = false,
}: {
  plan: TutorPlan;
  start: StartTutor;
  coach?: () => void;
  compact?: boolean;
  done?: boolean;
}) {
  return (
    <section className={"tutor-invite panel" + (compact ? " compact" : "")}>
      <div className="tutor-copy">
        <div className="tutor-tag">
          <Sparkles size={17} /> Adaptive tutor ·{" "}
          {done ? "Practised today" : "Today’s plan"}
        </div>
        <h2>{plan.title}</h2>
        <p>{plan.reason}</p>
        <div className="actions">
          <button
            className="btn blue"
            onClick={() => start(plan.target, plan.recall)}
          >
            Start adaptive practice <ArrowRight size={16} />
          </button>
          {coach && (
            <button className="text-btn" onClick={coach}>
              See my plan
            </button>
          )}
        </div>
      </div>
      {!compact && (
        <ol className="tutor-path">
          <li>
            <b>01</b>
            <span>
              <strong>Recall</strong>Start from memory
            </span>
          </li>
          <li>
            <b>02–07</b>
            <span>
              <strong>Adapt</strong>Adjust after each answer
            </span>
          </li>
          <li>
            <b>08</b>
            <span>
              <strong>Apply</strong>Solve an everyday problem
            </span>
          </li>
        </ol>
      )}
    </section>
  );
}

export function StepGuide({ q }: { q: Problem }) {
  const step = scaffold(q);
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [shown, setShown] = useState(false);
  function check() {
    const x = parseAnswer(value);
    if (x === null) {
      setMessage("Enter a number to try this step.");
      return;
    }
    if (Math.abs(x - step.value) < 0.000001) {
      setShown(true);
      setMessage("That’s right.");
    } else setMessage("Try that step again, or reveal it below.");
  }
  return (
    <div className="step-guide">
      {method(q).name === "Bridge a ten" && q.op === "add" && q.a < 10 && (
        <div className="bridge-visual">
          <div
            aria-label={q.a + " filled out of 10 before moving any units"}
            role="img"
          >
            {Array.from({ length: 10 }, (_, i) => (
              <i
                key={i}
                className={i < q.a ? "filled" : shown ? "moved" : ""}
              />
            ))}
          </div>
          <small>
            {shown
              ? q.a + " + " + step.value + " fills the ten."
              : "Count the empty spaces to find the first step."}
          </small>
        </div>
      )}
      <label>
        {step.ask}
        <input
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setMessage("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              check();
            }
          }}
        />
      </label>
      <div className="actions">
        <button type="button" className="btn light" onClick={check}>
          Check step
        </button>
        <button
          type="button"
          className="text-btn"
          onClick={() => {
            setShown(true);
            setMessage("");
          }}
        >
          Show step
        </button>
      </div>
      <div role="status">
        {message}
        {shown && (
          <p>
            This step gives <b>{step.value}</b>. {step.link} Enter your final
            answer above.
          </p>
        )}
      </div>
    </div>
  );
}

export function coachFor(entry: Entry, explanation = "") {
  const lesson = lessonById(relatedLesson(entry.q));
  return [
    "Teach me mental maths in British English, one question at a time. Wait for my answer.",
    "I tried " +
      prompt(entry.q) +
      " and " +
      (entry.given === null ? "skipped it" : "answered " + entry.given) +
      (entry.hinted ? " with help." : " without a hint."),
    explanation.trim()
      ? "My explanation was “" +
        explanation.trim() +
        "”. Check my reasoning, accept other valid methods and ask me about one unclear step."
      : "Ask how I worked it out before suggesting a method.",
    "Try a new example using " +
      method(entry.q).name +
      ". Let me explain it back. Finish with a different real-world example.",
    lesson
      ? readingBrief(lesson)
      : "Suggest a relevant resource and include a verified link if available.",
  ].join("\n");
}

export function Explain({ entry }: { entry: Entry }) {
  const [text, setText] = useState("");
  const [compare, setCompare] = useState(false);
  return (
    <details className="teach-back">
      <summary>Explain it in your own words</summary>
      <p>How did you start, and why does that step work?</p>
      <textarea
        aria-label="Your explanation"
        maxLength={900}
        rows={3}
        value={text}
        placeholder="First I… because…"
        onChange={(e) => setText(e.target.value)}
      />
      <button
        className="text-btn"
        onClick={() => setCompare(!compare)}
        aria-expanded={compare}
      >
        {compare ? "Hide explanation" : "Compare with an explanation"}
      </button>
      {compare && (
        <p>
          {scaffold(entry.q).why} A different method can also work. Can you show
          that your steps give the same result?
        </p>
      )}
      <CoachLink
        text={coachFor(entry, text)}
        label="Discuss my reasoning in ChatGPT"
      />
      <small>
        Your draft clears when you move on. You choose what to copy into
        ChatGPT.
      </small>
    </details>
  );
}
export function TutorFeedback({ entry }: { entry: Entry }) {
  return <p className="tutor-feedback">{feedback(entry)}</p>;
}

const rate = (score: number, total: number) =>
  total ? Math.round((100 * score) / total) + "%" : "—";
export function TutorReport({
  data,
  level: initialLevel,
  now,
  start,
  learn,
}: {
  data: Session[];
  level: number;
  now: number;
  start: StartTutor;
  learn: (l: Lesson) => void;
}) {
  const [level, setLevel] = useState(initialLevel);
  const day = utcDay(now);
  const report = useMemo(
    () => weekReport(data, level, Date.parse(day)),
    [data, level, day],
  );
  const skills = useMemo(() => skillMap(data, level), [data, level]);
  const { days, current, previous } = report;
  const peak = Math.max(1, ...days.map((d) => d.entries.length));
  return (
    <section className="tutor-report">
      <label className="report-level">
        View skills at
        <select
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
        >
          {levels.map((name, i) => (
            <option key={name} value={i + 1}>
              Level {i + 1} · {name}
            </option>
          ))}
        </select>
      </label>
      <article className="panel content">
        <div className="tutor-tag">Level {level} · Last 7 days</div>
        <h2>Your week from memory</h2>
        <div className="tutor-numbers">
          <div>
            <b>
              {current.score}/{current.total}
            </b>
            <small>Unaided</small>
          </div>
          <div>
            <b>{current.active}/7</b>
            <small>Days active</small>
          </div>
          <div>
            <b>{seconds(current.ms)}</b>
            <small>Median time</small>
          </div>
        </div>
        <div className="tutor-bars">
          {days.map((d) => (
            <div
              key={d.date}
              role="img"
              aria-label={
                d.date +
                ", " +
                d.score +
                " correct unaided out of " +
                d.entries.length
              }
              title={
                d.date + " · " + d.score + "/" + d.entries.length + " unaided"
              }
            >
              <b>{d.score}</b>
              <span>
                <i style={{ height: (100 * d.entries.length) / peak + "%" }} />
                <i style={{ height: (100 * d.score) / peak + "%" }} />
              </span>
              <small>
                {new Date(d.date).toLocaleDateString("en-GB", {
                  weekday: "short",
                  timeZone: "UTC",
                })}
              </small>
            </div>
          ))}
        </div>
        <p className="bar-key">
          <i />
          Correct unaided <i />
          Other attempts
        </p>
        <p>
          {current.total
            ? "This week you solved " +
              rate(current.score, current.total) +
              " without hints."
            : "Complete some questions at this level to see your trend."}{" "}
          {previous.total
            ? "The previous seven days were " +
              rate(previous.score, previous.total) +
              " (" +
              previous.score +
              "/" +
              previous.total +
              ")."
            : "There’s no earlier week to compare yet."}
        </p>
        <small>
          Times use independently correct answers with recorded times. Dates use
          UTC. Worked examples are excluded.
        </small>
      </article>
      <article className="panel content technique-map">
        <div className="tutor-tag">
          <Target size={16} /> Level {level}
        </div>
        <h2>Your technique map</h2>
        <p>
          Open a skill to practise it. The least accurate skills come first.
        </p>
        {!skills.length && (
          <button
            className="btn blue"
            onClick={() => start(undefined, false, level)}
          >
            Build my first skill <ArrowRight size={16} />
          </button>
        )}
        {skills.map((s) => {
          const l = lessonById(relatedLesson(s.q));
          return (
            <details key={s.q.op + method(s.q).name}>
              <summary>
                <span>
                  <b>{method(s.q).name}</b>
                  <small>
                    {operations[s.q.op]} · {s.state}
                  </small>
                </span>
                <strong>
                  {s.score}/{s.total}
                </strong>
                <ChevronDown size={17} />
              </summary>
              <progress
                max={s.total}
                value={s.score}
                aria-label="Correct without hints"
              />
              <p>
                {s.days} {s.days === 1 ? "day" : "days"} with independent
                success · Median {seconds(s.ms)}
              </p>
              <p>Example · {prompt(s.q)}</p>
              <div className="actions">
                <button
                  className="btn blue"
                  onClick={() => start(s.q, false, level)}
                >
                  Train this skill
                </button>
                {l && (
                  <button className="text-btn" onClick={() => learn(l)}>
                    <BookOpen size={16} /> {l.title}
                  </button>
                )}
              </div>
            </details>
          );
        })}
        <small>
          Each row uses your last ten attempts or fewer, grouped by the
          suggested method. Consistent means at least 80% unaided, five
          different facts and success on three separate days.
        </small>
      </article>
    </section>
  );
}

export function TutorResult({
  result,
  start,
  progress,
  learn,
}: {
  result: Session;
  start: StartTutor;
  progress: () => void;
  learn: (l: Lesson) => void;
}) {
  const independent = result.entries.filter(solo);
  const target =
    result.entries.find((e) => !solo(e)) ??
    [...independent].sort((a, b) => b.ms - a.ms)[0];
  if (!target) return null;
  const l = lessonById(relatedLesson(target.q));
  const levels = result.entries.map((e) => e.level ?? result.cfg.level);
  return (
    <section className="panel focus-card">
      <div className="focus-label">
        <Check size={17} /> Your tutor review
      </div>
      <h2>
        {independent.length} of {result.entries.length} solved independently
      </h2>
      <p>
        Started at Level {result.cfg.level}. Highest level attempted ·{" "}
        {Math.max(...levels)}. Your usual level stays the same until you choose
        to move.
      </p>
      <p>
        {solo(target)
          ? "You solved every question without help. Try a new example using "
          : "Your first question to revisit is " +
            prompt(target.q) +
            ". Practise "}
        <b>{method(target.q).name}</b>.
      </p>
      <div className="actions">
        <button
          className="btn blue"
          onClick={() => start(target.q, false, target.level)}
        >
          Train this skill
        </button>
        <button className="btn light" onClick={progress}>
          See my progress
        </button>
        {l && (
          <button className="text-btn" onClick={() => learn(l)}>
            {l.title}
          </button>
        )}
      </div>
    </section>
  );
}
