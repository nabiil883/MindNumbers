"use client";
import { VisualLesson, pendingLesson } from "./VisualLesson";
import { marks as visualMarks } from "../lib/lesson-check";
import { useState, useEffect } from "react";
import { QuestionHelp } from "./QuestionHelp";
import {
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Timer,
} from "lucide-react";
import {
  books,
  lessons,
  lessonBrief,
  lessonDeck,
  type Lesson,
  type BookId,
} from "../lib/curriculum";
import { lessonState, type Plan } from "../lib/study-plan";
import {
  answer,
  parseAnswer,
  prompt,
  key,
  type Session,
  type Entry,
} from "../lib/maths";
import { DeepLesson, LessonSources } from "./DeepLesson";
import { coachingPlan } from "../lib/coaching";
import { CoachLink, Copy } from "./Widgets";
import { readLocal, setLocal } from "../lib/local-practice";

export function Recommendation({
  plan,
  start,
  secondary,
}: {
  plan: Plan;
  start: () => void;
  secondary?: (l: Lesson) => void;
}) {
  const Icon =
    plan.kind === "speed"
      ? Timer
      : plan.kind === "review" || plan.kind === "recall"
        ? RotateCcw
        : GraduationCap;
  return (
    <section className="recommendation">
      <div className="rec-icon">
        <Icon size={23} />
      </div>
      <div className="rec-main">
        <span className="section-kicker">Recommended for you</span>
        <h3>{plan.title}</h3>
        <p>{plan.reason}</p>
      </div>
      <div className="rec-actions">
        <button className="btn blue" onClick={start}>
          {plan.action}
          <ArrowRight size={16} />
        </button>
        {secondary && plan.op && plan.lesson && (
          <button className="text-btn" onClick={() => secondary(plan.lesson!)}>
            Explore a method
          </button>
        )}
      </div>
    </section>
  );
}
function LessonRow({
  l,
  data,
  now,
  open,
}: {
  l: Lesson;
  data: Session[];
  now: number;
  open: (l: Lesson) => void;
}) {
  const state = lessonState(l, data, now),
    draft = pendingLesson(l, data),
    visual = data.find((s) => s.mode === "visual" && s.cfg.lessonId === l.id);
  return (
    <button className="lesson-row" onClick={() => open(l)}>
      <span
        className={"lesson-symbol " + books[l.book].colour}
        aria-hidden="true"
      >
        {prompt(l.example)}
      </span>
      <span>
        <strong>{l.title}</strong>
        <small>{books[l.book].title}</small>
      </span>
      <span className="row-state">
        {state.ready
          ? "Recall due"
          : draft
            ? "Resume · " + (draft.stage + 1) + "/4"
            : state.completed
              ? "Practised"
              : visual
                ? "Lesson · " +
                  visualMarks(l, visual).filter(Boolean).length +
                  "/3"
                : state.started
                  ? "In progress"
                  : ""}
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
import { levels } from "../lib/maths";
import { stageLabel } from "../lib/progression";
import { guides } from "../lib/teaching";
export function Academy({
  reasoning,
  data,
  now,
  open,
  resources,
  level,
  changeLevel,
}: {
  level: number;
  reasoning: React.ReactNode;
  changeLevel: (n: number) => void;
  data: Session[];
  now: number;
  open: (l: Lesson) => void;
  resources: () => void;
}) {
  const [browseAll, setBrowseAll] = useState(false);
  const pool = lessons.filter((l) => l.level === level);
  const recommended =
    pool.find((l) => lessonState(l, data, now).ready) ??
    pool.find((l) => pendingLesson(l, data)) ??
    pool.find((l) => !lessonState(l, data, now).completed) ??
    pool[0];
  const draft = pendingLesson(recommended, data),
    last = data.find(
      (s) => s.mode === "visual" && s.cfg.lessonId === recommended.id,
    ),
    due = lessonState(recommended, data, now).ready;
  const completed = pool.filter(
    (l) => lessonState(l, data, now).completed,
  ).length;
  return (
    <>
      <div className="title-row">
        <div>
          <div className="date-line">
            <GraduationCap size={16} />
            Learning studio
          </div>
          <h1>Mental maths shortcuts</h1>
        </div>
        <button className="btn light" onClick={resources}>
          <BookMarked size={17} />
          Resources
        </button>
      </div>
      <section className="course-intro">
        <div>
          <span className="section-kicker">
            {stageLabel(level)} · Your next lesson
          </span>
          <h2>{recommended.title}</h2>
          <p>
            {due
              ? "A recall check is due. Start with five questions before you look at the examples."
              : draft
                ? "Resume part " + (draft.stage + 1) + " of your visual lesson."
                : last
                  ? "You finished the visual lesson. Review your result or try five questions to build recall."
                  : recommended.use}
          </p>
          <button className="btn cream" onClick={() => open(recommended)}>
            {draft && !due
              ? "Resume lesson"
              : completed
                ? "Continue learning"
                : "Open recommended lesson"}{" "}
            <ArrowRight size={16} />
          </button>
        </div>
        <div className="course-paper" aria-hidden="true">
          <small>Mental arithmetic</small>
          <b>{prompt(recommended.example)}</b>
          <div className="paper-rule" />
        </div>
      </section>
      {reasoning}
      <div className="section-heading">
        <h2>Lessons</h2>
        <span className="small muted">
          {completed} of {pool.length} practised at this level
        </span>
      </div>
      <div className="seg course-filters" aria-label="Filter lessons by level">
        {levels.map((s, i) => (
          <button
            key={s}
            className={!browseAll && level === i + 1 ? "chosen" : ""}
            aria-pressed={!browseAll && level === i + 1}
            onClick={() => {
              setBrowseAll(false);
              if (level !== i + 1) changeLevel(i + 1);
            }}
          >
            {i + 1} · {s}
          </button>
        ))}
        <button
          className={browseAll ? "chosen" : ""}
          aria-pressed={browseAll}
          onClick={() => setBrowseAll(!browseAll)}
        >
          Browse all
        </button>
      </div>
      <div className="path-grid">
        {levels.map(
          (name, i) =>
            (browseAll || level === i + 1) && (
              <section className="panel path-card" key={name}>
                <h3>{stageLabel(i + 1)}</h3>
                {lessons
                  .filter((l) => l.level === i + 1)
                  .map((l) => (
                    <LessonRow
                      key={l.id}
                      l={l}
                      data={data}
                      now={now}
                      open={open}
                    />
                  ))}
              </section>
            ),
        )}
      </div>
    </>
  );
}
function WorkedExample({
  evidence,
  origin,
  lesson,
  record,
}: {
  evidence: string;
  origin: string;
  lesson: Lesson;
  record: (e: Entry) => void;
}) {
  const storage = "quick-example:" + lesson.id;
  const [saved] = useState(() =>
    readLocal(storage, {
      attempted: false,
      problem: lesson.example,
      value: "",
      feedback: "",
      solved: false,
      shown: 0,
    }),
  );
  const [attempted, setAttempted] = useState(saved.attempted),
    [problem, setProblem] = useState(saved.problem),
    [value, setValue] = useState(saved.value),
    [feedback, setFeedback] = useState(saved.feedback),
    [solved, setSolved] = useState(saved.solved),
    [shown, setShown] = useState(saved.shown);
  useEffect(() => {
    setLocal(storage, { attempted, problem, value, feedback, solved, shown });
  }, [storage, attempted, problem, value, feedback, solved, shown]);
  const coach =
    lessonBrief(lesson, evidence, origin, false, "", problem) +
    "\nI am looking at " +
    prompt(problem) +
    ". " +
    (value ? "My current answer is " + value.slice(0, 90) + ". " : "") +
    (feedback ? "Feedback so far: " + feedback + " " : "") +
    "I have revealed " +
    shown +
    " worked steps.";
  const example = lesson.work(problem);
  const total = example.steps.length;
  const revealed = shown === total;

  function check() {
    const entered = parseAnswer(value);
    if (entered !== null) {
      record({
        q: problem,
        given: entered,
        hinted: attempted || shown > 0,
        ms: 0,
      });
      setAttempted(true);
    }
    if (entered === null) {
      setFeedback("Enter a number to check your answer.");
    } else if (Math.abs(entered - answer(problem)) < 0.000001) {
      setSolved(true);
      setFeedback("Correct · " + answer(problem));
    } else {
      setFeedback("Have another go. " + example.hint);
    }
  }
  function newExample() {
    const options = lessonDeck(lesson, 2, crypto.randomUUID());
    setAttempted(false);
    setProblem(options.find((q) => key(q) !== key(problem)) ?? lesson.example);
    setValue("");
    setFeedback("");
    setSolved(false);
    setShown(0);
  }
  return (
    <>
      <section className="worked-page panel">
        <div className="example-label">
          <BookOpen size={16} /> Interactive example
        </div>
        <h2>
          {prompt(problem)}
          {lesson.op === "root" && <small>to the nearest whole number</small>}
        </h2>
        {!solved && !revealed && (
          <form
            className="example-form"
            onSubmit={(e) => {
              e.preventDefault();
              check();
            }}
          >
            <label htmlFor="example-answer">Try it in your head</label>
            <div>
              <input
                id="example-answer"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Your answer"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setFeedback("");
                }}
              />
              <button type="submit" className="btn blue">
                Check answer
              </button>
            </div>
          </form>
        )}
        <div
          className={solved ? "example-status good" : "example-status"}
          role="status"
        >
          {feedback}
        </div>
        {shown > 0 && (
          <ol aria-label="Worked steps">
            {example.steps.slice(0, shown).map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        )}
        <div className="example-controls">
          {!revealed && (
            <button
              className="btn light"
              onClick={() => {
                setShown(shown + 1);
                if (!solved) setFeedback("");
              }}
            >
              <Lightbulb size={16} />
              {shown ? "Next step" : "Show first step"}
              <small>
                {shown + 1}/{total}
              </small>
            </button>
          )}
          {(revealed || solved) && (
            <button className="text-btn" onClick={newExample}>
              <RotateCcw size={15} /> Try new numbers
            </button>
          )}
          {!revealed && total - shown > 1 && (
            <button
              className="text-btn"
              onClick={() => {
                setShown(total);
                if (!solved) setFeedback("");
              }}
            >
              Show all steps
            </button>
          )}
        </div>
        <QuestionHelp
          q={problem}
          course={lesson}
          typed={value}
          chat={false}
          assist={solved ? undefined : () => setAttempted(true)}
        />
      </section>{" "}
      <section className="panel content next-card">
        <Sparkles size={24} />
        <h2>Learn with ChatGPT</h2>
        <p>
          Your tutor will ask for your approach, respond to your answer and give
          you a new problem using this method.
        </p>
        <CoachLink
          label="Teach me in ChatGPT"
          text={coach}
          onOpen={() => setAttempted(true)}
        />
        <details
          className="copy-fallback"
          onToggle={(e) => {
            if (e.currentTarget.open) setAttempted(true);
          }}
        >
          <summary>Use an existing chat</summary>
          <Copy label="Copy lesson brief" value={coachingPlan(coach)} />
        </details>
      </section>
    </>
  );
}

export function LessonPage({
  initialTab = "visual",
  finish,
  openResult,
  guide,
  reason,
  l,
  guest,
  data,
  now,
  evidence,
  origin,
  record,
  back,
  start,
  recall,
  resources,
}: {
  l: Lesson;
  guest: boolean;
  data: Session[];
  now: number;
  evidence: string;
  origin: string;
  initialTab?: "visual" | "quick";
  record: (e: Entry) => void;
  back: () => void;
  start: (count?: number) => void;
  finish: (s: Session) => void;
  openResult: (s: Session) => void;
  guide: () => void;
  reason: () => void;
  recall: () => void;
  resources: () => void;
}) {
  const [tab, choose] = useState<"visual" | "quick" | "deep">(initialTab);
  const book = books[l.book],
    state = lessonState(l, data, now);
  return (
    <div className="lesson-shell">
      <button className="back" onClick={back}>
        <ChevronLeft size={16} />
        Learning studio
      </button>
      <div className="date-line">
        <GraduationCap size={16} />
        {stageLabel(l.level)} · {book.title}
      </div>
      <h1>{l.title}</h1>
      <p className="lesson-intro">{l.use}</p>
      {state.ready && (
        <div className="recall-notice">
          <RotateCcw size={18} />
          <span>
            Your recall check is due. Try five fresh questions from memory.
          </span>
          <button className="btn light" onClick={recall}>
            Start recall
          </button>
        </div>
      )}
      <div
        className="lesson-switch vl-switch"
        role="group"
        aria-label="Lesson format"
      >
        <button
          aria-pressed={tab === "visual"}
          onClick={() => choose("visual")}
        >
          Visual lesson
        </button>
        <button aria-pressed={tab === "quick"} onClick={() => choose("quick")}>
          Quick lesson
        </button>
        <button aria-pressed={tab === "deep"} onClick={() => choose("deep")}>
          Deep dive
        </button>
      </div>
      {tab !== "visual" && (
        <div className="vl-shortcuts">
          <button className="text-btn" onClick={guide}>
            Teach me step by step <ArrowRight size={16} />
          </button>
          <button className="text-btn" onClick={reason}>
            Spot the mistake <ArrowRight size={16} />
          </button>
        </div>
      )}
      {tab === "visual" ? (
        <VisualLesson
          l={l}
          data={data}
          finish={finish}
          openResult={openResult}
          guide={guide}
          reason={reason}
          practice={() => start(5)}
          deep={() => {
            choose("deep");
            window.scrollTo(0, 0);
          }}
        />
      ) : tab === "deep" ? (
        <DeepLesson
          lesson={l}
          guest={guest}
          evidence={evidence}
          origin={origin}
          start={start}
        />
      ) : (
        <>
          <div className="lesson-columns">
            <div>
              <WorkedExample
                evidence={evidence}
                origin={origin}
                lesson={l}
                record={record}
              />
              <section className="panel content insight">
                <h2>When to use it</h2>
                <p>{guides[l.id].recognise}</p>
                <h2>Why it works</h2>
                <p>{l.why}</p>
                <div className="tip-rule">
                  <Lightbulb size={17} />
                  <span>{l.caution}</span>
                </div>
                <h3>Watch the tricky step</h3>
                <p>{guides[l.id].mistake}</p>
                <h3>Check a different way</h3>
                <p>{guides[l.id].check}</p>
                <h3>Explain it back</h3>
                <p>{l.explain}</p>
              </section>
            </div>
            <aside>
              <section className="panel content next-card">
                <h2>Try it yourself</h2>
                <p>
                  Try four calculations, then use the shortcut in an everyday
                  problem. Four unaided correct answers out of five schedule
                  your next recall.
                </p>
                <button className="btn blue" onClick={() => start(5)}>
                  Practise this method <ArrowRight size={16} />
                </button>
                {state.due > 0 && !state.ready && (
                  <p className="small">
                    Next recall{" "}
                    {new Intl.DateTimeFormat("en-GB", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    }).format(state.due)}
                    .
                  </p>
                )}
              </section>
              <section className="source-note">
                <BookMarked size={18} />
                <div>
                  <small>Inspired by</small>
                  <a target="_blank" rel="noreferrer" href={book.url}>
                    {book.title} <ArrowUpRight size={14} />
                  </a>
                  <span>{book.author}</span>
                  <button className="text-btn" onClick={resources}>
                    All resources
                  </button>
                </div>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
export function Resources({ open }: { open: (l: Lesson) => void }) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Resource shelf</h1>
        </div>
      </div>
      <p className="page-intro">
        Six books behind the course. Each entry links to further reading and to
        an original NumberSense lesson.
      </p>
      <div className="book-grid">
        {(Object.entries(books) as [BookId, (typeof books)[BookId]][]).map(
          ([id, b]) => (
            <article className={"book-card panel " + b.colour} key={id}>
              <div className="book-ribbon" />
              <div className="book-body">
                <span className="section-kicker">
                  {id === "kelly" ? "Primary reference" : b.stage}
                </span>
                <h2>{b.title}</h2>
                <p className="book-author">{b.author}</p>
                <p>{b.theme}</p>
                <div className="book-actions">
                  <a href={b.url} target="_blank" rel="noreferrer">
                    {b.link} <ArrowUpRight size={15} />
                  </a>
                  <button
                    onClick={() => open(lessons.find((l) => l.book === id)!)}
                  >
                    Open a lesson <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </article>
          ),
        )}
      </div>
      <section className="panel content resource-index">
        <h2>Videos and websites by lesson</h2>
        <p>Choose a topic for its book, web tutorial and YouTube video.</p>
        {lessons.map((l) => (
          <details key={l.id}>
            <summary>{l.title}</summary>
            <LessonSources lesson={l} />
            <button className="text-btn" onClick={() => open(l)}>
              Open this lesson
            </button>
          </details>
        ))}
      </section>
      <section className="panel content evidence">
        <h2>How the practice is designed</h2>
        <p>
          <strong>Retrieve, then check.</strong> Try a calculation from memory,
          compare your method with a worked example and explain the step you
          missed. Repeat it after a gap.
        </p>
        <p>
          <strong>Mix methods.</strong> A daily mixed set makes you decide which
          strategy fits. Lesson drills isolate one method while it is new.
        </p>
        <p>
          <strong>Read the timing alongside accuracy.</strong> The studio uses
          the median of correct, unaided, timed answers. It excludes interrupted
          attempts and unknown times. Its drill thresholds and review intervals
          are coaching choices.
        </p>
        <div className="research-links">
          <a
            href="https://ies.ed.gov/ncee/wwc/PracticeGuide/1"
            target="_blank"
            rel="noreferrer"
          >
            IES guide to organising study <ArrowUpRight size={15} />
          </a>
          <a
            href="https://ies.ed.gov/use-work/awards/interleaved-mathematics-practice"
            target="_blank"
            rel="noreferrer"
          >
            IES research into mixed maths practice <ArrowUpRight size={15} />
          </a>
        </div>
      </section>
    </>
  );
}
const week = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
type ReminderSettings = { days: string[]; time: string };
export function Reminders({ origin }: { origin: string }) {
  const [prefs, setPrefs] = useState(() =>
    readLocal<ReminderSettings>("reminder-draft", {
      days: [...week],
      time: "18:00",
    }),
  );
  function update(next: ReminderSettings) {
    setPrefs(next);
    setLocal("reminder-draft", next);
  }
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const recurrence =
    prefs.days.length === 7
      ? "every day"
      : "every " + week.filter((d) => prefs.days.includes(d)).join(", ");
  const valid =
    !!prefs.days.length && /^([01]\d|2[0-3]):[0-5]\d$/.test(prefs.time);
  const text =
    "Set up a recurring ChatGPT task called ‘NumberSense practice’ for " +
    recurrence +
    " at " +
    prefs.time +
    " " +
    timeZone +
    " time. Check for an existing task with this name and update it if it already exists. When it runs, remind me to spend five minutes practising. Include this clickable return link: " +
    origin +
    "/#practice. If NumberSense is connected, read my latest coaching brief and suggest one drill based on my actual answers. Otherwise invite me to open my recommended drill. Confirm the schedule.";
  const [hours, minutes] = prefs.time.split(":");
  return (
    <section className="panel content reminder-panel" id="reminder">
      <h2>Choose when to come back</h2>
      <p>
        Choose your practice days. Copy the request and send it in ChatGPT. Your
        reminder is active once ChatGPT confirms the schedule.
      </p>
      <fieldset>
        <legend>Practice days</legend>
        <div className="seg day-picker">
          {week.map((d) => (
            <button
              key={d}
              aria-label={d}
              aria-pressed={prefs.days.includes(d)}
              className={prefs.days.includes(d) ? "chosen" : ""}
              onClick={() =>
                update({
                  ...prefs,
                  days: prefs.days.includes(d)
                    ? prefs.days.filter((x) => x !== d)
                    : [...prefs.days, d],
                })
              }
            >
              {d.slice(0, 3)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="reminder-clock">
        <legend>Time in {timeZone}</legend>
        <label>
          Hour
          <select
            value={hours}
            onChange={(e) =>
              update({ ...prefs, time: e.target.value + ":" + minutes })
            }
          >
            {Array.from({ length: 24 }, (_, n) =>
              String(n).padStart(2, "0"),
            ).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Minute
          <select
            value={minutes}
            onChange={(e) =>
              update({ ...prefs, time: hours + ":" + e.target.value })
            }
          >
            {Array.from({ length: 60 }, (_, n) =>
              String(n).padStart(2, "0"),
            ).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </fieldset>
      {valid ? (
        <div className="actions">
          <CoachLink reminder label="Set reminder in ChatGPT" text={text} />
          <Copy label="Copy reminder request" value={text} />
        </div>
      ) : (
        <p className="form-error">Choose at least one day and a valid time.</p>
      )}
    </section>
  );
}
