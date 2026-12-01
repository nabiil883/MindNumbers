"use client";
import { useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";

export function CoachLink({
  text, label = "Start ChatGPT Study mode", onOpen, reminder = false,
}: { text: string; label?: string; onOpen?: () => void; reminder?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [interest, setInterest] = useState("");
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const value = text + (reminder ? "" : "\n" + (interest
    ? "For this lesson, use examples about " + interest.toLowerCase() + "."
    : "Ask whether I have a preferred example or language. Everyday examples are fine."));
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setManual(true);
      field.current?.focus();
      field.current?.select();
    }
  }
  return <>
    <button className="btn dark" onClick={() => {
      setCopied(false); setManual(false); dialog.current?.showModal();
    }}><Sparkles size={16} />{label}</button>
    <dialog ref={dialog} className="study-dialog" aria-label={reminder ? "Create a practice reminder" : "Study with ChatGPT"}>
      <button className="study-close" aria-label="Close" onClick={() => dialog.current?.close()}><X size={20} /></button>
      <h2>{reminder ? "Create your reminder" : "Study with ChatGPT"}</h2>
      <p>{reminder ? "Copy your schedule, open ChatGPT and send it. ChatGPT will confirm whether the reminder is active." : "Copy your lesson, open Study mode and paste it into the chat. Try the first question before asking for a hint."}</p>
      {!reminder && <label>Examples I enjoy
        <select value={interest} onChange={e => { setInterest(e.target.value); setCopied(false); }}>
          <option value="">Ask me in the lesson</option>
          {["Cooking", "Sport", "Games", "Science", "Everyday shopping", "Music"].map(x => <option key={x}>{x}</option>)}
        </select></label>}
      <label>{reminder ? "Your schedule" : "Your lesson and resources"}
        <textarea ref={field} readOnly value={value} rows={5} />
      </label>
      <div className="actions">
        <button className="btn light" onClick={copy}>{copied ? "Copied ✓" : reminder ? "Copy schedule" : "Copy lesson"}</button>
        <a className="btn blue" href={reminder ? "https://chatgpt.com/" : "https://chatgpt.com/studymode"}
           target="_blank" rel="noopener noreferrer" onClick={onOpen}>{reminder ? "Open ChatGPT" : "Open Study mode"}</a>
      </div>
      <small aria-live="polite">{manual ? "Select the text above and copy it with your device’s copy command." : copied ? "Ready to paste into your chat." : ""}</small>
    </dialog>
  </>;
}
