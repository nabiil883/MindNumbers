import type { TutorPlan } from "../lib/tutor";
import { marks as visualMarks } from "../lib/lesson-check";
import { marks } from "../lib/reasoning";
import type { StartTutor } from "./Tutor";
import {
  historyAt,
  stageNotes,
  stageExample,
  stageLabel,
} from "../lib/progression";
import { useState } from "react";
import {
  CalendarDays,
  Clock3,
  Flame,
  SlidersHorizontal,
  Timer,
  RotateCcw,
  Sparkles,
  BarChart3,
  ChevronRight,
  Check,
  Copy as CopyIcon,
  BookOpen,
  Printer,
  Bell,
  Lightbulb,
  ArrowRight,
} from "lucide-react";
import { lessons, lessonById, type Lesson } from "../lib/curriculum";
import { pace, seconds, type Plan } from "../lib/study-plan";
import { SprintHistory } from "./Sprints";
import { Abacus, TileArt } from "./Artwork";
import {
  type Session,
  type Config,
  type Op,
  type Problem,
  levels,
  allowed,
  operations,
  signs,
  correctCount,
  dailyStreak,
  reviewQueue,
  utcDay,
  modes,
  prompt,
  answer,
  method,
  right,
} from "../lib/maths";
export const longDate = (when: number) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(when);
export const timeLabel = (ms: number) => {
  const sec = Math.round(ms / 1000);
  return Math.floor(sec / 60) + "m " + String(sec % 60).padStart(2, "0") + "s";
};
export { CoachLink } from "./StudyHandoff";
export function Copy({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState("idle");
  return (
    <>
      <button
        className="btn light"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setState("done");
            setTimeout(() => setState("idle"), 1800);
          } catch {
            setState("manual");
          }
        }}
      >
        {state === "done" ? <Check size={15} /> : <CopyIcon size={15} />}{" "}
        {state === "done" ? "Copied" : label}
      </button>
      {state === "manual" && (
        <textarea
          aria-label="Text to copy"
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
export function LevelSelect({
  level,
  onChange,
}: {
  level: number;
  onChange: (n: number) => void;
}) {
  return (
    <select
      aria-label="Difficulty level"
      value={level}
      onChange={(e) => onChange(+e.target.value)}
    >
      {levels.map((l, i) => (
        <option key={l} value={i + 1}>
          Level {i + 1} · {l}
        </option>
      ))}
    </select>
  );
}
export function ConfigForm({
  cfg,
  change,
  mode,
}: {
  cfg: Config;
  change: (c: Config) => void;
  mode: "custom" | "sprint";
}) {
  const ops = allowed(cfg.level);
  return (
    <>
      <label className="field-title">Difficulty</label>
      <LevelSelect
        level={cfg.level}
        onChange={(level) => {
          const allSelected = allowed(cfg.level).every((op) =>
            cfg.ops.includes(op),
          );
          const list = allSelected
            ? allowed(level)
            : cfg.ops.filter((o) => allowed(level).includes(o));
          change({ ...cfg, level, ops: list.length ? list : allowed(level) });
        }}
      />
      <fieldset>
        <legend>Operations</legend>
        {cfg.level < 4 && (
          <p className="small">
            Squares start at Level 3, percentages at Level 4 and square roots at
            Level 5.
          </p>
        )}
        <div className="chips">
          {ops.map((op) => (
            <button
              key={op}
              type="button"
              className={"chip " + (cfg.ops.includes(op) ? "chosen" : "")}
              aria-pressed={cfg.ops.includes(op)}
              onClick={() => {
                const list = cfg.ops.includes(op)
                  ? cfg.ops.filter((o) => o !== op)
                  : [...cfg.ops, op];
                if (list.length) change({ ...cfg, ops: list });
              }}
            >
              <b>{signs[op]}</b>
              {operations[op]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{mode === "sprint" ? "Time limit" : "Questions"}</legend>
        <div className="seg">
          {(mode === "sprint" ? [30, 60, 90, 120] : [5, 10, 12, 20, 40]).map(
            (n) => (
              <button
                type="button"
                key={n}
                aria-pressed={
                  n === (mode === "sprint" ? cfg.duration : cfg.count)
                }
                className={
                  n === (mode === "sprint" ? cfg.duration : cfg.count)
                    ? "chosen"
                    : ""
                }
                onClick={() =>
                  change({
                    ...cfg,
                    [mode === "sprint" ? "duration" : "count"]: n,
                  })
                }
              >
                {n}
                {mode === "sprint" ? "s" : ""}
              </button>
            ),
          )}
        </div>
      </fieldset>
    </>
  );
}
export function Weekly({ data, now }: { data: Session[]; now: number }) {
  const today = utcDay(now);
  const days = Array.from({ length: 7 }, (_, i) => {
    const stamp = now - (6 - i) * 86400000;
    const day = utcDay(stamp);
    return {
      day,
      label: new Intl.DateTimeFormat("en-GB", {
        weekday: "narrow",
        timeZone: "UTC",
      }).format(stamp),
      total: data
        .filter((s) => utcDay(s.finished) === day)
        .reduce((t, s) => t + s.entries.length, 0),
    };
  });
  const total = days.reduce((n, d) => n + d.total, 0),
    active = days.filter((d) => d.total).length,
    max = Math.max(1, ...days.map((d) => d.total));
  return (
    <section className="weekly panel">
      <div className="card-title">
        <span className="inline-icon">
          <BarChart3 size={18} />
        </span>
        <h3>Weekly activity</h3>
      </div>
      <div className="weekly-total">
        {total}
        <span>questions practised</span>
      </div>
      <div className="chart" aria-label="Practice over the past seven days">
        {days.map((d) => (
          <div
            key={d.day}
            className={"chart-col " + (d.day === today ? "today" : "")}
            title={d.day + " · " + d.total + " questions"}
          >
            <div className="chart-track">
              <i
                style={{
                  height: d.total
                    ? Math.max(10, (100 * d.total) / max) + "%"
                    : "0",
                }}
              />
            </div>
            <b>{d.label}</b>
          </div>
        ))}
      </div>
      <div className="chart-foot">
        <i />
        {active} active {active === 1 ? "day" : "days"} in the last 7
      </div>
    </section>
  );
}
export function Dashboard({
  guide,
  reasoning,
  tutor,
  data,
  now,
  start,
  setup,
  coach,
  learn,
  remind,
  plan,
  startPlan,
  openResult,
  activeRound,
  resume,
  level,
  onLevel,
  placement,
}: {
  data: Session[];
  now: number;
  start: () => void;
  setup: (m: "custom" | "sprint" | "review") => void;
  coach: () => void;
  learn: (l: Lesson) => void;
  remind: () => void;
  plan: Plan;
  startPlan: () => void;
  openResult: (s: Session) => void;
  activeRound: { title: string; count: number; level: number } | null;
  resume: () => void;
  level: number;
  onLevel: (n: number) => void;
  placement: () => void;
  guide: React.ReactNode;
  reasoning: React.ReactNode;
  tutor: { plan: TutorPlan; start: StartTutor; done: boolean };
}) {
  const due = reviewQueue(historyAt(data, level), now).length;
  const today = utcDay(now);
  const completed = data.find(
    (s) =>
      s.mode === "daily" &&
      s.cfg.level === level &&
      s.cfg.scale === 2 &&
      s.day === today &&
      s.complete,
  );
  const adaptive =
    !activeRound && plan.kind !== "baseline" && plan.kind !== "promote";
  const beginTutor = () => tutor.start(tutor.plan.target, tutor.plan.recall);
  const latest = data[0];
  const methodLesson =
    plan.lesson ?? lessons.find((l) => l.level === level && l.op === plan.op);
  const relevantLessons = lessons.filter((l) => l.level === level);
  const dailyTip =
    relevantLessons[Math.floor(now / 86400000) % relevantLessons.length];
  const tiles = [
    {
      id: "custom",
      title: "Custom drill",
      body: "Choose your operations, level and session length.",
      cta: "Build a drill",
      icon: SlidersHorizontal,
    },
    {
      id: "sprint",
      title: "Timed sprint",
      body: "Race the clock in a 30 to 120 second round.",
      cta: "Set a timer",
      icon: Timer,
    },
    {
      id: "review",
      title: "Mistake review",
      body: "Revisit tricky questions with spaced practice.",
      cta: due ? due + " ready to review" : "Open review",
      icon: RotateCcw,
    },
  ] as const;
  return (
    <>
      <div className="title-row">
        <div>
          <div className="date-line">
            <CalendarDays size={15} />
            {longDate(now)}
          </div>
          <h1>Practice studio</h1>
        </div>
        <LevelSelect level={level} onChange={onLevel} />
      </div>
      <section className="stage-strip" aria-live="polite">
        <div className="stage-strip-copy">
          <strong>
            {plan.kind === "baseline" ? "Starting preview · " : ""}
            {stageLabel(level)}
          </strong>
          <span>{stageNotes[level - 1]}</span>
        </div>
        <span
          className="sample-sum"
          aria-label={"Example question " + stageExample[level - 1]}
        >
          {stageExample[level - 1]}
        </span>
        <button className="text-btn" onClick={placement}>
          Check my level
        </button>
      </section>
      <div className="dashboard-top focus-layout">
        <section className="daily focus-hero">
          <Abacus />
          <div className="daily-content">
            <span className="daily-tag">
              <span />
              {activeRound
                ? "In progress"
                : adaptive
                  ? tutor.done
                    ? "Adaptive tutor · Practised today"
                    : "Today’s adaptive tutor"
                  : "Recommended for you"}
            </span>
            <h2>
              {activeRound?.title ?? (adaptive ? tutor.plan.title : plan.title)}
            </h2>
            <p>
              {activeRound
                ? "Level " +
                  activeRound.level +
                  " · " +
                  activeRound.count +
                  (activeRound.count === 1
                    ? " answer marked"
                    : " answers marked")
                : adaptive
                  ? tutor.plan.reason
                  : plan.reason}
            </p>
            {adaptive && (
              <div className="hero-route">
                8 questions · Untimed · Adapts as you go
              </div>
            )}
            <div className="hero-actions">
              <button
                className="btn cream"
                onClick={
                  activeRound ? resume : adaptive ? beginTutor : startPlan
                }
              >
                {activeRound
                  ? "Resume session"
                  : adaptive
                    ? "Start adaptive practice"
                    : plan.action}
                <ArrowRight size={16} />
              </button>
              {adaptive && (
                <button className="hero-method" onClick={coach}>
                  How it works
                </button>
              )}
              {!activeRound &&
                !adaptive &&
                methodLesson &&
                plan.kind !== "lesson" && (
                  <button
                    className="hero-method"
                    onClick={() => learn(methodLesson)}
                  >
                    Explore a method
                  </button>
                )}
            </div>
          </div>
        </section>
        {adaptive ? (
          <section className="daily-side panel next-side">
            <div className="daily-side-head">
              <span className="section-kicker">Next step</span>
              <span className="streak">
                <Flame size={14} />
                {dailyStreak(data, now)} day streak
              </span>
            </div>
            <h2>{plan.title}</h2>
            <p>{plan.reason}</p>
            <div className="actions">
              <button className="text-btn" onClick={startPlan}>
                {plan.action}
                <ChevronRight size={16} />
              </button>
              {methodLesson && plan.kind !== "lesson" && (
                <button
                  className="text-btn"
                  onClick={() => learn(methodLesson)}
                >
                  Explore a method
                </button>
              )}
            </div>
          </section>
        ) : (
          <section className="daily-side panel">
            <div className="daily-side-head">
              <span className="daily-calendar">
                <CalendarDays size={20} />
              </span>
              <span className="streak">
                <Flame size={14} />
                {dailyStreak(data, now)} day streak
              </span>
            </div>
            <h2>Daily workout</h2>
            <p>
              {completed
                ? correctCount(completed) +
                  "/" +
                  completed.entries.length +
                  " correct in today’s workout."
                : "Twelve mixed questions, one at a time. Take as long as you need."}
            </p>
            <div className="daily-side-bottom">
              <small>
                Level {level} · {completed ? "Completed" : "Untimed"}
              </small>
              {completed || !activeRound ? (
                <button
                  className="text-btn"
                  onClick={() => (completed ? openResult(completed) : start())}
                >
                  {completed ? "View results" : "Start workout"}
                  <ChevronRight size={16} />
                </button>
              ) : (
                <small>Round in progress</small>
              )}
            </div>
          </section>
        )}
      </div>
      {!activeRound && !adaptive && (
        <section className="panel tutor-shortcut">
          <div>
            <b>Adaptive tutor</b>
            <p>
              Eight questions that adjust to your answers. Finish with an
              everyday problem.
            </p>
          </div>
          <button className="btn blue" onClick={beginTutor}>
            Start adaptive practice <ArrowRight size={16} />
          </button>
        </section>
      )}
      {adaptive && (
        <section className="panel tutor-shortcut">
          <div>
            <b>Daily workout</b>
            <p>
              {completed
                ? correctCount(completed) +
                  "/" +
                  completed.entries.length +
                  " correct today."
                : "Twelve mixed questions at Level " +
                  level +
                  ". Take as long as you need."}
            </p>
          </div>
          <button
            className="btn light"
            onClick={() => (completed ? openResult(completed) : start())}
          >
            {completed ? "View results" : "Start workout"}{" "}
            <ChevronRight size={16} />
          </button>
        </section>
      )}
      {guide}
      {reasoning}
      <div className="section-heading">
        <h2>Practice modes</h2>
      </div>
      <div className="mode-grid">
        {tiles.map((t) => (
          <button key={t.id} className="mode-card" onClick={() => setup(t.id)}>
            <TileArt type={t.id} />
            <div className="mode-text">
              <h3>{t.title}</h3>
              <p>{t.body}</p>
              <span className="tile-cta">
                {t.cta}
                <ChevronRight size={16} />
              </span>
            </div>
          </button>
        ))}
      </div>
      <div className="week-and-tools">
        <Weekly data={data} now={now} />
        <div className="home-tools">
          {latest && (
            <button
              className="home-feature panel"
              onClick={() => openResult(latest)}
            >
              <span className="tool-icon session-icon">
                <Clock3 />
              </span>
              <span>
                <strong>Your last round</strong>
                <small>
                  {latest.cfg.visual ? (
                    <>
                      Visual lesson · {lessonById(latest.cfg.lessonId)?.title} ·{" "}
                      {
                        visualMarks(
                          lessonById(latest.cfg.lessonId)!,
                          latest,
                        ).filter(Boolean).length
                      }
                      /3 checks
                    </>
                  ) : latest.cfg.reason ? (
                    <>
                      Spot the mistake ·{" "}
                      {lessonById(latest.cfg.reason.lesson)?.title} ·{" "}
                      {marks(latest).filter(Boolean).length}/4 steps
                    </>
                  ) : (
                    <>
                      {lessonById(latest.cfg.lessonId)?.title ??
                        modes[latest.mode]}{" "}
                      · {correctCount(latest)}/{latest.entries.length} correct
                    </>
                  )}
                  {latest.complete ? "" : " · Partial round"}
                </small>
              </span>
              <ChevronRight size={18} />
            </button>
          )}

          <button
            className="home-feature panel"
            onClick={() => learn(dailyTip)}
          >
            <span className="tool-icon">
              <Lightbulb />
            </span>
            <span>
              <strong>Today’s shortcut · {prompt(dailyTip.example)}</strong>
              <small>{dailyTip.title}. See the worked method.</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <button className="home-feature panel" onClick={remind}>
            <span className="tool-icon amber">
              <Bell />
            </span>
            <span>
              <strong>Practice reminders</strong>
              <small>Choose your days and time with ChatGPT.</small>
            </span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
      <div className="coach-strip">
        <div className="coach-symbol">
          <Sparkles />
        </div>
        <div>
          <h3>ChatGPT coach</h3>
          <p>Talk through your method, one question at a time.</p>
        </div>
        <button className="btn light" onClick={coach}>
          Open coach
        </button>
      </div>
    </>
  );
}
export function Progress({
  data,
  now,
  open,
  repeat,
  setup,
  journey,
}: {
  data: Session[];
  now: number;
  open: (s: Session) => void;
  repeat: (cfg: Config) => void;
  setup: () => void;
  journey: React.ReactNode;
}) {
  const entries = data.flatMap((s) => s.entries);
  const correct = entries.filter(right).length;
  return (
    <>
      <div className="title-row">
        <div className="title-text">
          <div className="date-line">
            <BarChart3 size={16} />
            Training history
          </div>
          <h1>Your progress</h1>
        </div>
      </div>
      <div className="stat-grid">
        {[
          [data.length, "Sessions"],
          [entries.length, "Questions practised"],
          [
            entries.length
              ? Math.round((100 * correct) / entries.length) + "%"
              : "—",
            "Accuracy",
          ],
          [dailyStreak(data, now), "Daily streak"],
        ].map(([v, l]) => (
          <div className="panel stat" key={l}>
            <b>{v}</b>
            <span>{l}</span>
          </div>
        ))}
      </div>
      {journey}
      <SprintHistory history={data} repeat={repeat} setup={setup} />
      <div className="two-panels">
        <section className="panel content">
          <h2>Accuracy and pace</h2>
          <p className="small">
            Median solving time for timed, unaided correct answers.
          </p>
          {(Object.keys(operations) as Op[]).map((o) => {
            const group = entries.filter((e) => e.q.op === o),
              n = group.filter(right).length;
            return (
              <div className="op-row" key={o}>
                <b>{signs[o]}</b>
                <div>
                  {operations[o]}
                  <div className="meter">
                    <i
                      style={{
                        width:
                          (group.length ? (100 * n) / group.length : 0) + "%",
                      }}
                    />
                  </div>
                </div>
                <span>
                  {group.length ? n + "/" + group.length : "—"} ·{" "}
                  {seconds(pace(group))}
                </span>
              </div>
            );
          })}
        </section>
        <Weekly data={data} now={now} />
      </div>
      <section className="panel content">
        <h2>Session history</h2>
        {data.length ? (
          data.map((s) => (
            <button className="history-row" key={s.id} onClick={() => open(s)}>
              <div>
                <strong>
                  {s.cfg.visual
                    ? "Visual lesson · " + lessonById(s.cfg.lessonId)?.title
                    : s.cfg.guided
                      ? (s.cfg.guided.recall
                          ? "Memory check · "
                          : "Coaching · ") +
                        prompt(
                          s.cfg.guided.recall
                            ? s.entries[0].q
                            : s.cfg.guided.source,
                        )
                      : s.cfg.reason
                        ? "Spot the mistake · " +
                          lessonById(s.cfg.reason.lesson)?.title
                        : (lessonById(s.cfg.lessonId)?.title ?? modes[s.mode])}
                </strong>
                <small>
                  {longDate(s.finished)} · Level {s.cfg.level}
                  {s.complete ? "" : " · Partial session"}
                </small>
              </div>
              <b>
                {s.cfg.visual
                  ? visualMarks(lessonById(s.cfg.lessonId)!, s).filter(Boolean)
                      .length + "/3"
                  : s.cfg.reason
                    ? marks(s).filter(Boolean).length + "/4"
                    : correctCount(s) + "/" + s.entries.length}
              </b>
              <ChevronRight size={18} />
            </button>
          ))
        ) : (
          <p>
            Your first completed round will appear here with its questions,
            timing and accuracy.
          </p>
        )}
      </section>
    </>
  );
}
export function Worksheet({ qs, close }: { qs: Problem[]; close: () => void }) {
  const [show, setShow] = useState(false);
  const body = qs
    .map(
      (q, i) =>
        i +
        1 +
        ". " +
        prompt(q) +
        (q.op === "root" ? " (nearest whole number)" : "") +
        " = " +
        (show ? answer(q) + " · " + method(q).name : "________"),
    )
    .join("\n");
  return (
    <section className="panel content sheet">
      <div className="section-heading">
        <h2>{show ? "Answer key" : "Practice worksheet"}</h2>
        <button className="btn light no-print" onClick={close}>
          Close
        </button>
      </div>
      <div className="actions no-print">
        <button className="btn light" onClick={() => setShow(!show)}>
          <BookOpen size={16} />
          {show ? "Show questions" : "Show answer key"}
        </button>
        <Copy value={body} label={show ? "Copy key" : "Copy questions"} />
        <button className="btn light" onClick={() => window.print()}>
          <Printer size={16} />
          Print
        </button>
      </div>
      <ol className="worksheet">
        {qs.map((q, i) => (
          <li key={i}>
            {prompt(q)}
            {q.op === "root" ? " (nearest whole number)" : ""} ={" "}
            {show ? (
              <>
                <strong>{answer(q)}</strong> <small>({method(q).name})</small>
              </>
            ) : (
              "________"
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
