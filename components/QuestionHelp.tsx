"use client";
import { createContext, useContext, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  GraduationCap,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { lessons, lessonById, type Lesson } from "../lib/curriculum";
import { supported, question } from "../lib/guide-maths";
import { matchLesson, questionBrief } from "../lib/coaching";
import { key, levels, type Problem, type Entry } from "../lib/maths";
import { CoachLink } from "./StudyHandoff";

type Actions = {
  go: (
    action: "learn" | "practice" | "guide",
    l: Lesson,
    q: Problem,
    course?: Lesson,
  ) => void;
};
const HelpContext = createContext<Actions | null>(null);
export function HelpShell({
  value,
  children,
}: {
  value: Actions;
  children: React.ReactNode;
}) {
  return (
    <HelpContext.Provider value={value}>
      <main className="shell">{children}</main>
    </HelpContext.Provider>
  );
}
type Props = {
  q: Problem;
  course?: Lesson;
  attempt?: Entry;
  typed?: string;
  words?: string;
  assist?: () => void;
  chat?: boolean;
  guide?: boolean;
  timed?: boolean;
};
export function QuestionHelp(props: Props) {
  return (
    <Options
      key={key(props.q) + (props.attempt ? "review" : "try")}
      {...props}
    />
  );
}
function Options({
  q,
  course,
  attempt,
  typed,
  words,
  assist,
  chat = true,
  guide = true,
  timed = false,
}: Props) {
  const actions = useContext(HelpContext),
    match = matchLesson(q, course);
  const [expanded, toggle] = useState(false),
    [choice, select] = useState(match.l.id);
  const chosen = lessonById(choice) ?? match.l;
  if (!actions) return null;
  return (
    <div className="question-help">
      <button
        type="button"
        className="qh-toggle"
        aria-expanded={expanded}
        onClick={() => {
          if (!expanded) assist?.();
          toggle(!expanded);
        }}
      >
        <BookOpen size={19} />
        <span>Choose a lesson or practise more</span>
        <ChevronDown size={18} />
      </button>
      {!expanded && assist && (
        <small>
          Opening help marks this question as assisted.
          {timed ? " The timer keeps running." : ""}
        </small>
      )}
      {expanded && (
        <div className="qh-panel">
          <div className="qh-current">
            <strong>{question(q)}</strong>
            <small>
              {match.exact ? "Suggested lesson" : "Related lesson"} ·{" "}
              {match.l.title}
            </small>
          </div>
          {!match.exact && (
            <p>
              The exact question uses “{match.name}”. The related lesson builds
              a nearby skill. Choose step-by-step coaching for these exact
              numbers.
            </p>
          )}
          {guide && supported(q) && (
            <button
              type="button"
              className="btn blue"
              onClick={() => actions.go("guide", match.l, q, course)}
            >
              <GraduationCap size={18} />
              Teach me this question
            </button>
          )}
          <label>
            Choose a lesson
            <select value={choice} onChange={(e) => select(e.target.value)}>
              {levels.map((name, i) => (
                <optgroup key={name} label={"Level " + (i + 1) + " · " + name}>
                  {lessons
                    .filter((l) => l.level === i + 1)
                    .map((l) => (
                      <option value={l.id} key={l.id}>
                        {l.title}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <p>{chosen.use}</p>
          <div className="qh-actions">
            <button
              type="button"
              className="btn light"
              onClick={() => actions.go("learn", chosen, q, course)}
            >
              Revisit lesson <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="btn light"
              onClick={() => actions.go("practice", chosen, q, course)}
            >
              <RotateCcw size={16} />
              Practise 5 more
            </button>
          </div>
          <small>
            {timed
              ? "The sprint clock keeps running. Finish the sprint before starting a separate drill."
              : "Extra practice uses the selected lesson’s level and keeps your usual level."}
          </small>
          {chat && (
            <CoachLink
              label="Coach me in ChatGPT"
              text={questionBrief(
                q,
                course,
                attempt,
                typed,
                words,
                window.location.origin,
              )}
            />
          )}
        </div>
      )}
    </div>
  );
}
