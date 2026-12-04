"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import {
  application,
  lessonById,
  lessonMethod,
  readingBrief,
  type Lesson,
} from "../lib/curriculum";
import { answer, parseAnswer, prompt, right, type Session } from "../lib/maths";
import { question, same } from "../lib/guide-maths";
import {
  createLesson,
  finishLesson,
  marks,
  middle,
  type LessonDraft,
} from "../lib/lesson-check";
import { examples, ideas, story } from "../lib/visual-lessons";
import { readLocal, setLocal } from "../lib/local-practice";
import { LessonBoard } from "./LessonBoard";
import { LessonSources } from "./DeepLesson";
import { QuestionHelp } from "./QuestionHelp";
import { questionBrief } from "../lib/coaching";
import { CoachLink } from "./StudyHandoff";

const labels = ["See it", "Fill the gap", "Choose", "Apply"];
const draftKey = (l: Lesson) => "visual-lesson:" + l.id;
export function pendingLesson(l: Lesson, data: Session[]) {
  const d = readLocal<LessonDraft | null>(draftKey(l), null);
  return d && !data.some((s) => s.id === d.id) ? d : null;
}
const shown = (x: number | null) => (x === null ? "Skipped" : String(x));
const answerLine = (q: LessonDraft["test"]) =>
  prompt(q) + (q.op === "root" ? " ≈ " : " = ") + answer(q);
function Prediction({ target, hint }: { target: number; hint: string }) {
  const [value, setValue] = useState(""),
    [reply, setReply] = useState("");
  return (
    <form
      className="vl-form vl-predict"
      onSubmit={(e) => {
        e.preventDefault();
        const n = parseAnswer(value);
        setReply(
          n === null
            ? "Enter a number to check your prediction."
            : same(n, target)
              ? "That matches. Reveal the final step to see why."
              : "Try again. " + hint,
        );
      }}
    >
      <label>
        Predict the final answer (optional)
        <input
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder="Your prediction"
          onChange={(e) => {
            setValue(e.target.value);
            setReply("");
          }}
        />
      </label>
      <button className="btn light">Check prediction</button>
      <small>Try as often as you like. This won’t affect your score.</small>
      {reply && <p role="status">{reply}</p>}
    </form>
  );
}
function Steps({ lines }: { lines: string[] }) {
  return (
    <ol className="vl-lines">
      {lines.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ol>
  );
}
function Sources({ l }: { l: Lesson }) {
  return (
    <details className="vl-details vl-sources">
      <summary>Book, reading and video links</summary>
      <LessonSources lesson={l} />
    </details>
  );
}
type Actions = {
  guide: () => void;
  reason: () => void;
  practice: () => void;
  deep: () => void;
};
export function VisualLesson({
  l,
  data,
  finish,
  openResult,
  guide,
  reason,
  practice,
  deep,
}: {
  l: Lesson;
  data: Session[];
  finish: (s: Session) => void;
  openResult: (s: Session) => void;
} & Actions) {
  const [d, set] = useState(
    () => pendingLesson(l, data) ?? createLesson(l, data, crypto.randomUUID()),
  );
  const [error, warn] = useState(""),
    [stored, storage] = useState(true);
  const anchor = useRef<HTMLDivElement>(null),
    clock = useRef<number | null>(null),
    lastTyped = useRef<number | null>(null),
    sent = useRef(false);
  const latest = data.find(
    (s) => s.mode === "visual" && s.cfg.lessonId === l.id,
  );
  const idea = ideas[l.id],
    demos = examples(l),
    demo = demos[d.demo],
    model = story(l.id, demo),
    beat = model.steps[d.step],
    part = middle(l, d.practice);
  const distractor = idea.distractors[d.foil],
    options =
      d.slot === 0
        ? [prompt(d.choice), distractor[0]]
        : [distractor[0], prompt(d.choice)];
  const success = d.given !== null && same(d.given, part.target.value);
  useEffect(() => {
    const pause = () => {
      if (document.hidden) clock.current = null;
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, []);
  function update(p: Partial<LessonDraft>) {
    const next = { ...d, ...p };
    set(next);
    storage(setLocal(draftKey(l), next));
    warn("");
  }
  function move(stage: number, started: number | null = null) {
    if (stage === d.stage) return;
    clock.current = stage === 3 && d.progress < 3 ? started : null;
    update({ stage, progress: Math.max(stage, d.progress), input: d.input });
    anchor.current?.focus({ preventScroll: true });
    anchor.current?.scrollIntoView({ block: "start" });
  }
  function submit(skip: boolean, now: number) {
    const value = skip ? null : parseAnswer(d.input);
    if (!skip && value === null) {
      warn(
        "Enter a number. Use a decimal point for a fraction, or reveal the answer.",
      );
      return;
    }
    if (d.stage === 1) {
      update({ given: value, checked: true, input: "" });
      return;
    }
    if (sent.current || d.stage !== 3 || !d.checked || d.selected < 0) return;
    sent.current = true;
    const ms =
      clock.current && !skip && lastTyped.current
        ? Math.max(1, lastTyped.current - clock.current)
        : 0;
    setLocal(draftKey(l), null);
    finish(finishLesson(l, d, value, ms, now));
  }
  function numeric(final: boolean) {
    const hint = final ? d.testHint : d.hint;
    return (
      <>
        <form
          className="vl-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit(false, Date.now());
          }}
        >
          <label>
            {final ? "Your final answer" : "Missing number"}
            <input
              inputMode={!final && l.id === "near-base" ? "text" : "decimal"}
              autoComplete="off"
              value={d.input}
              onChange={(e) => {
                if (final) lastTyped.current = Date.now();
                update({ input: e.target.value });
              }}
              placeholder="Enter a number"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          {hint && (
            <p className="vl-note" role="status">
              {final ? lessonMethod(l, d.test).hint : part.target.hint}
            </p>
          )}
          {final && (
            <label>
              How did you work it out? (optional)
              <textarea
                rows={3}
                maxLength={500}
                placeholder="I chose this method because…"
                value={d.note}
                onChange={(e) => update({ note: e.target.value })}
              />
              <small>
                Saved with your result. You can compare your explanation with
                the method afterwards.
              </small>
            </label>
          )}
          <button className="btn blue">
            {final ? "Finish lesson" : "Check my step"} <ArrowRight size={17} />
          </button>
          <div className="vl-tools">
            {!hint && (
              <button
                type="button"
                className="text-btn"
                onClick={() =>
                  update(final ? { testHint: true } : { hint: true })
                }
              >
                <Lightbulb size={16} />
                Give me a clue
              </button>
            )}
            <button
              type="button"
              className="text-btn"
              onClick={() => submit(true, Date.now())}
            >
              {final ? "Skip and see solution" : "Show the missing step"}
            </button>
          </div>
        </form>
        <QuestionHelp
          q={final ? d.test : d.practice}
          course={l}
          words={
            final
              ? application(l, d.test)
              : "I am filling in a missing step. " + part.target.ask
          }
          typed={d.input}
          assist={() => {
            clock.current = null;
            update(final ? { testHint: true } : { hint: true });
          }}
        />
      </>
    );
  }
  return (
    <div className="vl-layout">
      <div className="vl-main" ref={anchor} tabIndex={-1}>
        <div className="vl-tabs" role="group" aria-label="Visual lesson stages">
          {labels.map((x, i) => (
            <button
              key={x}
              disabled={i > d.progress}
              aria-current={d.stage === i ? "step" : undefined}
              onClick={() => move(i)}
            >
              <span>{i < d.progress ? <Check size={14} /> : i + 1}</span>
              {x}
            </button>
          ))}
        </div>
        {d.stage === 0 && (
          <section className="panel vl-card">
            <div className="vl-select">
              <label>
                Change the numbers
                <select
                  value={d.demo}
                  onChange={(e) => update({ demo: +e.target.value })}
                >
                  {demos.map((q, i) => (
                    <option key={i} value={i}>
                      {prompt(q)}
                    </option>
                  ))}
                </select>
              </label>
              <small>Try the same step with a different example.</small>
            </div>
            <p className="vl-mobile-notice">{idea.notice}</p>
            <LessonBoard
              key={d.demo}
              id={l.id}
              q={demo}
              step={d.step}
              description={beat.heading + ". " + beat.line + ". " + beat.body}
            />
            <div className="vl-pad">
              <div className="vl-steer">
                <span className="vl-eyebrow">Step {d.step + 1} of 3</span>
                <div>
                  {model.steps.map((x, i) => (
                    <button
                      key={i}
                      aria-label={"Show step " + (i + 1)}
                      aria-pressed={d.step === i}
                      onClick={() => update({ step: i })}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div aria-live="polite">
                {l.id === "root" && d.step === 2 && (
                  <small>Original example · {prompt(demo)}</small>
                )}
                <h2>{beat.heading}</h2>
                <p className="vl-equation">{beat.line}</p>
                <p>{beat.body}</p>
              </div>
              {d.step === 1 && (
                <Prediction
                  key={d.demo}
                  target={answer(demo)}
                  hint={lessonMethod(l, demo).hint}
                />
              )}
              {d.step === 2 && (
                <details className="vl-details" key={d.demo}>
                  <summary>A second way to solve it</summary>
                  <p>{model.other}</p>
                </details>
              )}
              <div className="vl-tools">
                <button
                  className="btn light"
                  disabled={!d.step}
                  onClick={() => update({ step: d.step - 1 })}
                >
                  <ChevronLeft size={16} />
                  Back
                </button>
                {d.step < 2 ? (
                  <button
                    className="btn blue"
                    onClick={() => update({ step: d.step + 1 })}
                  >
                    Show next step <ChevronRight size={17} />
                  </button>
                ) : (
                  <button className="btn blue" onClick={() => move(1)}>
                    Try it yourself <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
        {d.stage === 1 && (
          <section className="panel vl-card vl-pad">
            <div className="vl-eyebrow">Finish one step</div>
            <h2>{question(d.practice)}</h2>
            {part.before.length > 0 && (
              <>
                <p>Here’s the start. Take over at the missing step.</p>
                <Steps lines={part.before.map((m) => m.line)} />
              </>
            )}
            <p className="vl-ask">{part.target.ask}</p>
            {!d.checked ? (
              numeric(false)
            ) : (
              <>
                <div className="vl-note" role="status">
                  <b>
                    {success
                      ? "That’s right."
                      : d.given === null
                        ? "Here’s the missing step."
                        : "You entered " + d.given + "."}
                  </b>
                  <p>{part.target.line}</p>
                  <p>{part.target.why}</p>
                </div>
                <details className="vl-details" open={!success}>
                  <summary>See the whole calculation</summary>
                  <Steps lines={lessonMethod(l, d.practice).steps} />
                </details>
                <button className="btn blue" onClick={() => move(2)}>
                  Choose the method <ArrowRight size={16} />
                </button>
              </>
            )}
          </section>
        )}
        {d.stage === 2 && (
          <section className="panel vl-card vl-pad">
            <div className="vl-eyebrow">Recognise the pattern</div>
            <h2>{idea.fit}</h2>
            <p>
              Choose by looking at the numbers. You don’t need to solve both.
            </p>
            <div className="vl-options">
              {options.map((x, i) => (
                <button
                  key={i}
                  disabled={d.selected >= 0}
                  aria-pressed={d.selected === i}
                  className={
                    d.selected < 0
                      ? ""
                      : i === d.slot
                        ? "pass"
                        : d.selected === i
                          ? "retry"
                          : ""
                  }
                  onClick={() => update({ selected: i })}
                >
                  {x}
                  {d.selected >= 0 && (
                    <small>
                      {i === d.slot
                        ? "Fits the rule"
                        : d.selected === i
                          ? "Your choice"
                          : "Different pattern"}
                    </small>
                  )}
                </button>
              ))}
            </div>
            {d.selected >= 0 && (
              <>
                <div className="vl-note" role="status">
                  <b>
                    {d.selected === d.slot
                      ? "You spotted the pattern."
                      : "Look at the difference."}
                  </b>
                  <p>
                    <strong>{prompt(d.choice)}</strong> ·{" "}
                    {lessonMethod(l, d.choice).steps[0]} {l.use}
                  </p>
                  <p>
                    <strong>{distractor[0]}</strong> · {distractor[1]}
                  </p>
                </div>
                <details className="vl-details">
                  <summary>Work through {prompt(d.choice)}</summary>
                  <Steps lines={lessonMethod(l, d.choice).steps} />
                </details>
                <button
                  className="btn blue"
                  onClick={() => move(3, Date.now())}
                >
                  Try a real situation <ArrowRight size={16} />
                </button>
              </>
            )}
          </section>
        )}
        {d.stage === 3 && (
          <section className="panel vl-card vl-pad">
            <div className="vl-eyebrow">Use it independently</div>
            <h2>{application(l, d.test)}</h2>
            <p>
              Pick your own method. Only this question counts towards your usual
              maths accuracy. A clue marks it as assisted.
            </p>
            {numeric(true)}
          </section>
        )}
        <small className="vl-save">
          {stored
            ? "Finish all four parts to save a result. You can resume unfinished work on this device."
            : "This device couldn’t save your draft. Keep the page open to finish."}
        </small>
      </div>
      <aside>
        <section className="panel vl-aside">
          {d.stage === 0 && (
            <div className="vl-desktop-notice">
              <div className="vl-eyebrow">
                <Lightbulb size={17} />
                What to notice
              </div>
              <p>{idea.notice}</p>
              <div className="vl-divider" />
            </div>
          )}
          {d.stage === 0 && (
            <CoachLink
              text={questionBrief(
                demo,
                l,
                undefined,
                "",
                "Use this visual example. I am on step " +
                  (d.step + 1) +
                  " of 3.",
                window.location.origin,
              )}
              label="Teach me in ChatGPT"
            />
          )}
          <h3>Choose your next step</h3>
          <button className="vl-link" onClick={guide}>
            <GraduationCap size={19} />
            Teach me step by step
            <ChevronRight size={16} />
          </button>
          <button className="vl-link" onClick={deep}>
            <BookOpen size={18} />
            Go deeper into the method
            <ChevronRight size={16} />
          </button>
          <button className="vl-link" onClick={reason}>
            <RotateCcw size={17} />
            Spot the mistake
            <ChevronRight size={16} />
          </button>
          <button className="vl-link" onClick={practice}>
            <ArrowRight size={17} />
            Practise five questions
            <ChevronRight size={16} />
          </button>
          {latest && (
            <button className="vl-link" onClick={() => openResult(latest)}>
              <Check size={17} />
              Last lesson result · {marks(l, latest).filter(Boolean).length}/3
              <ChevronRight size={16} />
            </button>
          )}
        </section>
        <Sources l={l} />
      </aside>
    </div>
  );
}
export function VisualResult({
  s,
  open,
  guide,
  practice,
  reason,
  home,
}: {
  s: Session;
  open: () => void;
  guide: () => void;
  practice: () => void;
  reason: () => void;
  home: () => void;
}) {
  const l = lessonById(s.cfg.lessonId)!,
    v = s.cfg.visual!,
    e = s.entries[0],
    idea = ideas[l.id],
    score = marks(l, s),
    target = middle(l, v.practice).target,
    foil = idea.distractors[v.foil];
  const advice = !score[0]
    ? ([
        "Strengthen the missing step",
        "Revisit the same example with the coach. Focus on this step. " +
          target.ask,
        "Practise with the coach",
        guide,
      ] as const)
    : !score[1]
      ? ([
          "Practise choosing a method",
          "You handled the calculation. Now look for the feature that makes the shortcut useful.",
          "Spot the mistake",
          reason,
        ] as const)
      : !score[2]
        ? ([
            "Try the application with help",
            "Work through the last question one step at a time, then try a new one.",
            "Coach me through this question",
            guide,
          ] as const)
        : ([
            "Ready for five questions",
            "Try five fresh calculations. Four correct without hints can move your lesson recall schedule forward when the check is due.",
            "Start five questions",
            practice,
          ] as const);
  const coaching = [
    "Teach me " +
      l.title +
      " in British English. Ask one question at a time. Wait before revealing the next step.",
    "For " +
      prompt(v.practice) +
      ", my missing step was " +
      target.ask +
      " I answered " +
      shown(v.given) +
      (v.hint ? " with a clue." : "."),
    "When asked “" +
      idea.fit +
      "” the options were " +
      prompt(v.choice) +
      " and " +
      foil[0] +
      ". I chose " +
      (v.selected === v.slot ? prompt(v.choice) : foil[0]) +
      ".",
    "For “" +
      application(l, e.q) +
      "” I answered " +
      shown(e.given) +
      (e.hinted ? " with a clue." : "."),
    v.note
      ? "My explanation was “" +
        v.note +
        "”. Check it against the principle and ask me to repair any gaps."
      : "Ask me to explain my method before showing yours.",
    "Give a contrasting example and then an unfamiliar application. " +
      readingBrief(l),
  ].join("\n");
  return (
    <div className="narrow vl-result">
      <button className="back" onClick={home}>
        <ChevronLeft size={16} />
        Learning studio
      </button>
      <div className="vl-eyebrow">Visual lesson · {l.title}</div>
      <h1>{score.filter(Boolean).length} of 3 checks independent</h1>
      <section className="panel vl-card vl-pad">
        <div className="vl-scores">
          {["Missing step", "Method choice", "Application"].map((x, i) => (
            <span key={x} className={score[i] ? "pass" : "retry"}>
              {score[i] ? <Check size={16} /> : <RotateCcw size={16} />}
              {x}
              <small>{score[i] ? "Independent" : "Revisit"}</small>
            </span>
          ))}
        </div>
        <h2>{answerLine(e.q)}</h2>
        <p>{application(l, e.q)}</p>
        <p>
          {e.given === null
            ? "You skipped this question."
            : "You answered " +
              e.given +
              (e.hinted
                ? " with a clue."
                : right(e)
                  ? "."
                  : ". Check the working below.")}
        </p>
        <Steps lines={lessonMethod(l, e.q).steps} />
        <div className="vl-note">
          <b>Could you teach it?</b>
          <p>{idea.explain}</p>
          {v.note && (
            <>
              <b>Your explanation</b>
              <p className="vl-note-copy">{v.note}</p>
            </>
          )}
          <b>Compare the key idea</b>
          <p>{l.why}</p>
        </div>
        <details className="vl-details">
          <summary>Review the first two checks</summary>
          <h3>{prompt(v.practice)}</h3>
          <p>
            {target.ask} · {shown(v.given)}
            {v.hint ? " with a clue" : ""}
          </p>
          <p>
            {target.line}. {target.why}
          </p>
          <h3>{idea.fit}</h3>
          <p>
            You chose {v.selected === v.slot ? prompt(v.choice) : foil[0]}. The
            matching example is {prompt(v.choice)}.{" "}
            {lessonMethod(l, v.choice).steps[0]}
          </p>
          <p>
            {foil[0]} · {foil[1]}
          </p>
        </details>
        <h2>{advice[0]}</h2>
        <p>{advice[1]}</p>
        <div className="vl-tools">
          <button className="btn blue" onClick={advice[3]}>
            {advice[2]} <ArrowRight size={16} />
          </button>
          <button className="text-btn" onClick={open}>
            <ArrowLeft size={16} />
            Reopen lesson
          </button>
        </div>
      </section>
      <section className="panel vl-card vl-pad">
        <h2>Discuss your reasoning</h2>
        <p>
          Preview your answers, explanation and sources. Copy them into ChatGPT
          Study mode if you want feedback in your own words.
        </p>
        <CoachLink text={coaching} label="Review with ChatGPT" />
        <Sources l={l} />
      </section>
    </div>
  );
}
