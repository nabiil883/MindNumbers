"use client";
import { useEffect, useState } from "react";
import {
  BookOpen,
  PlayCircle,
  Lightbulb,
  MessagesSquare,
  NotebookPen,
} from "lucide-react";
import { CheckAnotherWay } from "./CheckAnotherWay";
import material from "../lib/deep-material.json";
import { books, lessonBrief, type Lesson } from "../lib/curriculum";
import { studyLinks } from "../lib/study-links";
import { readLocal, setLocal, scopedFetch } from "../lib/local-practice";
import { coachingPlan } from "../lib/coaching";
import { CoachLink, Copy } from "./Widgets";
import { examples, ideas, story } from "../lib/visual-lessons";
import { prompt } from "../lib/maths";
type Note = { pick: number | null; note: string };
export function LessonSources({ lesson }: { lesson: Lesson }) {
  const book = books[lesson.book];
  return (
    <div className="study-links">
      <a href={book.url} target="_blank" rel="noreferrer">
        <BookOpen size={20} />
        <span>
          <small>Course book · {book.author}</small>
          <b>{book.title}</b>
          <span>{book.link}</span>
        </span>
      </a>
      {studyLinks(lesson.id).map((r) => (
        <a key={r.url} target="_blank" rel="noreferrer" href={r.url}>
          {r.kind === "Read online" ? (
            <NotebookPen size={20} />
          ) : (
            <PlayCircle size={20} />
          )}
          <span>
            <small>{r.kind}</small>
            <b>{r.title}</b>
            <span>{r.note}</span>
          </span>
        </a>
      ))}
    </div>
  );
}
export function DeepLesson({
  lesson: l,
  evidence,
  origin,
  guest,
  start,
}: {
  lesson: Lesson;
  evidence: string;
  origin: string;
  guest: boolean;
  start: (count: number) => void;
}) {
  const [example, choose] = useState(0);
  const choices = examples(l),
    comparison = story(l.id, choices[example]);
  const d = material[l.id as keyof typeof material];
  const id = l.id,
    key = "journal:" + id;
  const [note, setNote] = useState<Note>(() =>
      readLocal(key, { pick: null, note: "" }),
    ),
    [draft, setDraft] = useState(note.note),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(guest);
  useEffect(() => {
    if (guest) return;
    let live = true;
    scopedFetch("/api/learning?lesson=" + id, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const n = (await r.json()) as Note;
        if (live) {
          setNote(n);
          setDraft(n.note);
          setLocal(key, n);
        }
      })
      .catch(() => {
        if (live)
          setStatus(
            "Could not load your saved journal. Reopen this lesson to retry.",
          );
      })
      .finally(() => {
        if (live) setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [guest, id, key]);
  async function save(field: "pick" | "note", value: number | string) {
    setBusy(true);
    setStatus("");
    try {
      if (!guest) {
        const r = await scopedFetch("/api/learning", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, field, value }),
        });
        if (!r.ok) throw Error();
      }
      const next = { ...note, [field]: value };
      setNote(next);
      setLocal(key, next);
      setStatus(
        guest ? "Saved on this device." : "Saved to your learning journal.",
      );
    } catch {
      setStatus(
        "Could not save. Your text is still here. Try again when connected.",
      );
    } finally {
      setBusy(false);
    }
  }
  const coach =
    lessonBrief(l, evidence, origin, true, draft, choices[example]) +
    (note.pick !== null
      ? "\nIn the concept check I chose “" +
        d.choices[note.pick] +
        "” for “" +
        d.question +
        "”. Use that to decide what to teach next."
      : "");
  return (
    <section className="deep-path">
      <section className="deep-opening">
        <h2 className="journey-title" style={{ justifyContent: "flex-start" }}>
          <Lightbulb size={21} />
          The idea underneath
        </h2>
        <p>{d.intuition}</p>
      </section>
      <div className="deep-grid">
        <div>
          <section className="panel content">
            <h2>Follow one calculation</h2>
            <ol className="deep-steps">
              {d.walkthrough.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <h3>When the numbers change</h3>
            <p>{d.contrast}</p>
          </section>
          <section className="panel content vl-compare">
            <h2>Compare two methods</h2>
            <p>
              {ideas[l.id].notice} Try solving the same problem both ways. Which
              method leaves you with fewer numbers to remember?
            </p>
            <label>
              Compare methods for{" "}
              <select value={example} onChange={(e) => choose(+e.target.value)}>
                {choices.map((q, i) => (
                  <option key={i} value={i}>
                    {prompt(q)}
                  </option>
                ))}
              </select>
            </label>
            <div key={example}>
              <details className="vl-details">
                <summary>Work through {l.title.toLowerCase()}</summary>
                {comparison.steps.map((b) => (
                  <div key={b.heading}>
                    <h3>{b.heading}</h3>
                    <strong>{b.line}</strong>
                    <p>{b.body}</p>
                  </div>
                ))}
              </details>
              <details className="vl-details">
                <summary>See another route</summary>
                <p>{comparison.other}</p>
              </details>
            </div>
            <CheckAnotherWay q={choices[example]} />
            <p className="vl-note">
              <b>Explain it aloud</b>
              <br />
              {ideas[l.id].explain}
            </p>
          </section>
          {(l.id === "bridge" || l.id === "divide") && (
            <section className="panel content">
              <h2>Can you move two across?</h2>
              <p>
                Try the same change in two calculations. In each one, replace 28
                with 30 and 7 with 5. Which answer stays the same?
              </p>
              <p className="vl-equation">28 + 7 &nbsp; and &nbsp; 28 ÷ 7</p>
              <details className="vl-details">
                <summary>Check your reasoning</summary>
                <h3>Addition keeps the total</h3>
                <p>
                  28 + 7 = 30 + 5 = 35. Imagine two piles of counters. You moved
                  two counters between piles. You still own all 35.
                </p>
                <h3>Division counts equal groups</h3>
                <p>
                  28 ÷ 7 asks how many groups of seven fit into 28. Four fit
                  because 4 × 7 = 28. Changing to 30 ÷ 5 gives six groups. Both
                  the amount and the size of each group have changed.
                </p>
                <p>
                  To keep the group count, scale both numbers by the same
                  factor. Double the size of every group and double the total.
                  Now 56 ÷ 14 still gives four groups.
                </p>
                <p>
                  <b>Try it aloud.</b> How could you simplify 48 ÷ 12 without
                  changing the answer?
                </p>
                <details>
                  <summary>See one solution</summary>
                  <p>
                    Halve both numbers to get 24 ÷ 6 = 4. Check it in the
                    original calculation. Four groups of twelve make 48.
                  </p>
                </details>
              </details>
            </section>
          )}
          <section className="panel content concept">
            <h2>Test your reasoning</h2>
            <p>{d.question}</p>
            <div className="choice-list">
              {d.choices.map((c, i) => (
                <button
                  disabled={!loaded || busy}
                  aria-pressed={note.pick === i}
                  className={note.pick === i ? "picked" : ""}
                  key={c}
                  onClick={() => save("pick", i)}
                >
                  {c}
                </button>
              ))}
            </div>
            {note.pick !== null && (
              <p
                role="status"
                className={
                  note.pick === d.correct ? "answer-ok" : "answer-revisit"
                }
              >
                <b>{note.pick === d.correct ? "Exactly. " : "Look again. "}</b>
                {d.feedback[note.pick]}
              </p>
            )}
          </section>
          <section className="panel content">
            <h2>Explain it to someone else</h2>
            <p>{d.transfer}</p>
            <label className="teach-note">
              Your explanation
              <textarea
                maxLength={1200}
                value={draft}
                disabled={!loaded}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
              />
            </label>
            <button
              className="btn light"
              disabled={busy || !loaded || draft === note.note}
              onClick={() => save("note", draft)}
            >
              Save explanation
            </button>
            <p role="status" className="small">
              {status}
            </p>
          </section>
        </div>
        <aside>
          <section className="panel content tutor-deep">
            <MessagesSquare size={26} />
            <h2>Study it with ChatGPT</h2>
            <p>
              Bring this lesson, your explanation and its resources into Study
              mode. Your tutor will guide you through one question at a time.
            </p>
            <CoachLink
              initialStyle="Go deeper"
              label="Start deep tutorial"
              text={coach}
            />
            <details className="copy-fallback">
              <summary>Use an existing chat</summary>
              <Copy
                value={coachingPlan(coach, "Go deeper")}
                label="Copy deep tutorial"
              />
            </details>
          </section>
          <section className="panel content">
            <h2>Read, watch, practise</h2>
            <LessonSources lesson={l} />
          </section>
          <section className="panel content">
            <h2>Take the longer set</h2>
            <p>
              Work through 12 fresh questions. The last one puts the shortcut
              into an everyday situation.
            </p>
            <button className="btn blue" onClick={() => start(12)}>
              Start 12 exercises
            </button>
          </section>
        </aside>
      </div>
    </section>
  );
}
