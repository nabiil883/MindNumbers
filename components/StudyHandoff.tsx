"use client";
import { useRef, useState } from "react";
import { Sparkles, X, ArrowUpRight, Copy, Check } from "lucide-react";
import {
  coachingPlan,
  launchTarget,
  styles,
  type Style,
} from "../lib/coaching";

export function CoachLink({
  text,
  label = "Learn with ChatGPT",
  onOpen,
  reminder = false,
  initialStyle = "Guide me",
}: {
  text: string;
  label?: string;
  onOpen?: () => void;
  reminder?: boolean;
  initialStyle?: Style;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    field = useRef<HTMLTextAreaElement>(null);
  const [interest, setInterest] = useState(""),
    [style, choose] = useState<Style>(initialStyle),
    [copied, setCopied] = useState(""),
    [manual, setManual] = useState(false);
  const [target, route] = useState(() => launchTarget("", 0, reminder));
  const value = reminder ? text : coachingPlan(text, style, interest),
    ready = copied === value;
  const select = () => {
    field.current?.focus({ preventScroll: true });
    field.current?.select();
    field.current?.setSelectionRange(0, value.length);
  };
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setManual(false);
    } catch {
      select();
      setManual(true);
    }
  }
  // A phone must launch directly from the tap. Waiting for an asynchronous
  // clipboard promise first can lose that gesture. If synchronous copy fails,
  // stay here for an explicit second tap after copying.
  function launch(e: React.MouseEvent<HTMLAnchorElement>) {
    if (ready || manual) return;
    select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    if (ok) {
      setCopied(value);
      field.current?.blur();
      return;
    }
    e.preventDefault();
    void copy();
  }
  return (
    <>
      <button
        type="button"
        className="btn dark"
        onClick={() => {
          route(
            launchTarget(
              navigator.userAgent,
              navigator.maxTouchPoints,
              reminder,
            ),
          );
          setCopied("");
          setManual(false);
          onOpen?.();
          dialog.current?.showModal();
        }}
      >
        <Sparkles size={16} />
        {label}
      </button>
      <dialog
        ref={dialog}
        className="study-dialog"
        aria-label={
          reminder ? "Create a practice reminder" : "Study with ChatGPT"
        }
      >
        <button
          type="button"
          className="study-close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
        <h2>{reminder ? "Create your reminder" : "Your ChatGPT coach"}</h2>
        <p>
          {reminder
            ? "Paste the copied schedule into ChatGPT and send it. Check that ChatGPT confirms the reminder."
            : "Choose how you want to learn. In ChatGPT, select Study and learn if available, paste your coaching plan and send it. Your coach will ask one question at a time."}
        </p>
        {!reminder && (
          <>
            <div
              className="coach-styles"
              role="group"
              aria-label="Coaching style"
            >
              {styles.map((s) => (
                <button
                  type="button"
                  key={s}
                  aria-pressed={style === s}
                  onClick={() => {
                    choose(s);
                    setManual(false);
                    setCopied("");
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            <small>
              {style === "Guide me"
                ? "Work through the question with hints that gradually disappear."
                : style === "Go deeper"
                  ? "Explore why it works, compare methods and explain it back."
                  : "Try new questions without being told which shortcut to use."}
            </small>
            <label>
              Examples I enjoy
              <select
                value={interest}
                onChange={(e) => {
                  setInterest(e.target.value);
                  setCopied("");
                  setManual(false);
                }}
              >
                <option value="">Everyday examples</option>
                {[
                  "Cooking",
                  "Sport",
                  "Games",
                  "Science",
                  "Everyday shopping",
                  "Music",
                  "Travel",
                  "Engineering",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          {reminder ? "Your schedule" : "Your lesson and resources"}
          <textarea
            ref={field}
            readOnly
            value={value}
            rows={4}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
        <small>
          Review what you’re copying. Nothing is sent automatically.
        </small>
        <div className="coach-launch">
          <a
            className="btn blue"
            href={target.href}
            target={target.mobile ? "_self" : "_blank"}
            rel="noopener noreferrer"
            onClick={launch}
          >
            {ready || manual ? "Open ChatGPT" : "Copy and open ChatGPT"}{" "}
            <ArrowUpRight size={17} />
          </a>
          <button type="button" className="btn light" onClick={copy}>
            {ready ? <Check size={16} /> : <Copy size={16} />}
            {ready ? "Copied ✓" : reminder ? "Copy schedule" : "Copy lesson"}
          </button>
        </div>
        <small role="status">
          {manual
            ? "Automatic copying was blocked. Select the text above, copy it on your device, then tap Open ChatGPT."
            : ready
              ? "Copied. Open ChatGPT, paste and send."
              : target.mobile
                ? "Your phone will try the ChatGPT app first. If the app cannot open, the link can continue on the web."
                : "Opens ChatGPT in a new tab."}
        </small>
        {target.mobile && (
          <details className="coach-fallback">
            <summary>Having trouble opening the app?</summary>
            <p>
              Tap Copy first, then open the ChatGPT app yourself and paste. On
              Android, allow ChatGPT to open supported links in your phone
              settings. Some in-app browsers keep links on the web.
            </p>
            <a href={target.web} target="_blank" rel="noopener noreferrer">
              Use ChatGPT in a browser instead
            </a>
          </details>
        )}
      </dialog>
    </>
  );
}
