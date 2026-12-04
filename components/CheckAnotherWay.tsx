"use client";
import { useState } from "react";
import { key, parseAnswer, type Problem } from "../lib/maths";
import { same } from "../lib/guide-maths";
import { proof } from "../lib/memory";

export function CheckAnotherWay({ q }: { q: Problem }) {
  return <Check key={key(q)} q={q} />;
}
function Check({ q }: { q: Problem }) {
  const [input, set] = useState(""),
    [reply, tell] = useState(""),
    [shown, reveal] = useState(false);
  const check = proof(q);
  return (
    <details className="ml-proof">
      <summary>Check it another way</summary>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const n = parseAnswer(input);
          if (n === null) {
            tell("Enter a number, using a decimal point if needed.");
            return;
          }
          if (same(n, check.value)) {
            tell("That checks out.");
            reveal(true);
          } else tell("Try again. " + check.hint);
        }}
      >
        <label>
          {check.ask}
          <input
            inputMode="decimal"
            autoComplete="off"
            placeholder="Your check"
            value={input}
            onChange={(e) => {
              set(e.target.value);
              tell("");
              reveal(false);
            }}
          />
        </label>
        <small>Optional practice. This won’t change your score.</small>
        <div>
          <button className="btn light">Check my reasoning</button>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              tell("");
              reveal(!shown);
            }}
          >
            {shown ? "Hide working" : "Show working"}
          </button>
        </div>
        <div role="status">
          {reply && <p>{reply}</p>}
          {shown && <p>{check.why}</p>}
        </div>
      </form>
    </details>
  );
}
