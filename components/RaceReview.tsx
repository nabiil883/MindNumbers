"use client";
import { useState } from "react";
import { Check, ChevronDown, Minus, X } from "lucide-react";
import type { RaceComparison, RaceMark } from "../lib/arena-model";
import {
  answer,
  method,
  parseAnswer,
  prompt,
  right,
  type Entry,
  type Problem,
} from "../lib/maths";

import { QuestionHelp } from "./QuestionHelp";
function Retry({ question, entry }: { question: Problem; entry?: Entry }) {
  const [value, setValue] = useState("");
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState(false);
  const guide = method(question);
  return (
    <div className="retry-question">
      <p>
        {!entry
          ? "You ran out of time here."
          : entry.given === null
            ? "You skipped this one."
            : "Your answer was " + entry.given + "."}{" "}
        Try it again at your own pace. Your match score is final.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const given = parseAnswer(value);
          if (given === null) {
            setFeedback("Enter a number first.");
            return;
          }
          const correct = right({ q: question, given, ms: 0, hinted: false });
          setFeedback(
            correct
              ? "Correct. " + prompt(question) + " = " + answer(question) + "."
              : "Have another go. " + guide.hint,
          );
        }}
      >
        <label>
          {prompt(question)}
          {question.op === "root" ? " (nearest whole number)" : ""}
          <input
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setFeedback("");
            }}
          />
        </label>
        <button className="btn blue">Check</button>
        <button
          className="text-btn"
          type="button"
          aria-pressed={hint}
          onClick={() => setHint(!hint)}
        >
          {hint ? "Hide hint" : "Hint"}
        </button>
      </form>
      {hint && <p>{guide.hint}</p>}
      <p role="status">{feedback}</p>
      <details>
        <summary>Show the method and answer</summary>
        <strong>{guide.name}</strong>
        <ol>
          {guide.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        <b>
          {prompt(question)} = {answer(question)}
        </b>
      </details>
    </div>
  );
}

function Split({ mark, ms }: { mark?: RaceMark; ms?: number }) {
  if (!mark) return <span className="split">Unanswered</span>;
  const Icon = mark === "correct" ? Check : mark === "skip" ? Minus : X;
  const label =
    mark === "correct" ? "Correct" : mark === "skip" ? "Skipped" : "Incorrect";
  return (
    <span className={"split " + mark}>
      <Icon size={16} aria-label={label} />
      {ms === undefined ? "" : (ms / 1000).toFixed(1) + "s"}
    </span>
  );
}

export function RaceReview({
  rows,
  entries,
  peer,
}: {
  rows: RaceComparison[];
  entries: Entry[];
  peer: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const focus = rows.findIndex((_, i) => !entries[i] || !right(entries[i]));
  const slowest = entries.reduce(
    (best, e, i) => (e.ms > (entries[best]?.ms ?? 0) ? i : best),
    0,
  );
  const suggested = focus < 0 ? slowest : focus;
  const recommendation =
    focus < 0
      ? "Try your slowest question with a different method"
      : !entries[focus]
        ? "Finish the first question you ran out of time for"
        : "Retry your first missed question";
  return (
    <section className="panel race-review">
      <h2>Question by question</h2>
      <button
        className="review-tip"
        onClick={() => {
          setOpen(suggested);
          requestAnimationFrame(() =>
            document
              .getElementById("retry-" + suggested)
              ?.scrollIntoView({ block: "center" }),
          );
        }}
      >
        {recommendation} · <b>{prompt(rows[suggested].question)}</b>
      </button>
      <div className="split-row split-header">
        <span>Tap to practise</span>
        <span>You</span>
        <span>{peer}</span>
        <span />
      </div>
      {rows.map(({ question, peer: other }, i) => {
        const entry = entries[i];
        const mark = !entry
          ? undefined
          : entry.given === null
            ? "skip"
            : right(entry)
              ? "correct"
              : "miss";
        return (
          <div className="split-item" id={"retry-" + i} key={i}>
            <button
              className="split-row"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <b>{prompt(question)}</b>
              <Split mark={mark} ms={entry?.ms} />
              <Split mark={other?.mark} ms={other?.ms} />
              <ChevronDown size={17} aria-hidden="true" />
            </button>
            {open === i && (
              <>
                <Retry question={question} entry={entry} />
                <QuestionHelp q={question} attempt={entry} />
              </>
            )}
          </div>
        );
      })}
      <p className="split-caption">
        Times include the connection to the server. A dash marks a skip.
        Unanswered questions have no time.
      </p>
    </section>
  );
}
