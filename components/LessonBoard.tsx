"use client";
import { useState } from "react";
import { answer, type Problem, prompt } from "../lib/maths";
const ink = "#193250",
  blue = "#3458cb",
  gold = "#efae36",
  rust = "#914b00",
  mint = "#138364",
  faint = "#c0cde1",
  sky = "#dce7ff",
  cream = "#ffebba";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const txt = (
  x: number,
  y: number,
  value: string | number,
  fill = ink,
  size = 16,
) => (
  <text
    x={x}
    y={y}
    textAnchor="middle"
    fontSize={size}
    fontWeight="650"
    fill={fill}
  >
    {value}
  </text>
);
function tile(
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  value: string | number,
  colour = ink,
  size = 17,
) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill={fill} />
      {txt(x + w / 2, y + h / 2 + size * 0.33, value, colour, size)}
    </g>
  );
}
function jumps(
  start: number,
  mid: number,
  end: number,
  s: number,
  reverse = false,
  knownEnd = false,
) {
  const x = reverse ? [302, 38, 105] : [38, 177, 322],
    v = [start, mid, end];
  return (
    <>
      <path d="M20 103H340" stroke={faint} strokeWidth="2" />
      {x.map((p, i) => (
        <g key={i}>
          <circle
            cx={p}
            cy={103}
            r={6}
            fill={i > s ? faint : i === 2 ? rust : blue}
          />
          {txt(
            p,
            132,
            i <= s || (knownEnd && i === 2) ? v[i] : "?",
            i > s ? "#68768a" : ink,
            21,
          )}
        </g>
      ))}
      {[0, 1].map((i) => {
        const a = x[i],
          b = x[i + 1],
          c = i ? rust : blue,
          d = v[i + 1] - v[i],
          dir = b > a ? 1 : -1;
        return (
          <g key={i} opacity={s > i ? 1 : 0.25}>
            <path
              d={`M${a} 93 C${a} ${i ? 46 : 10} ${b} ${i ? 46 : 10} ${b} 90`}
              fill="none"
              stroke={c}
              strokeWidth="3"
            />
            <path
              d={`M${b - dir * 6} 82 L${b} 92 L${b + dir * 6} 82`}
              fill="none"
              stroke={c}
              strokeWidth="3"
            />
            {s > i &&
              txt(
                (a + b) / 2,
                i ? 52 : 26,
                (d > 0 ? "+" : "−") + Math.abs(d),
                c,
                18,
              )}
          </g>
        );
      })}
      {txt(180, 166, "Jumps shown at different scales", "#53657a", 12)}
    </>
  );
}
function grid(v: (string | number)[], s: number) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          {tile(
            55 + (i % 2) * 126,
            25 + Math.floor(i / 2) * 65,
            122,
            61,
            i === 0 ? sky : i === 3 ? cream : "#d6f0e7",
            i === 0 || s >= 2 || (s === 1 && i !== 3) ? v[i] : "?",
            i === 3 ? rust : ink,
            18,
          )}
        </g>
      ))}
      {txt(180, 174, "Four parts of the product · schematic", "#50627c", 12)}
    </>
  );
}
function parts(n: number, k: number, each: string, label: string) {
  return (
    <>
      {txt(180, 34, label, ink, 18)}
      {range(n).map((i) => (
        <g key={i}>
          <rect
            x={16 + (i * 328) / n}
            y="60"
            width={328 / n - 3}
            height="58"
            rx="5"
            fill={i < k ? blue : sky}
          />
          {n <= 5 &&
            txt(
              16 + ((i + 0.5) * 328) / n - 1,
              95,
              each,
              i < k ? "white" : ink,
              17,
            )}
        </g>
      ))}
      {txt(
        180,
        151,
        k +
          " of " +
          n +
          " equal shares" +
          (n > 5 && each ? " · " + each + " each" : ""),
        blue,
        16,
      )}
    </>
  );
}
function ratio(a: number, b: number, s: number, quarter: boolean) {
  const row = (y: number, x: number | string, z: number | string) => (
    <>
      {tile(32, y, 116, 33, sky, x)}
      {txt(180, y + 22, "÷")}
      {tile(212, y, 116, 33, cream, z)}
    </>
  );
  const scale = (y: number, label: string) => (
    <>
      {[90, 270].map((x) => (
        <g key={x}>{txt(x, y, "↓  " + label, mint, 15)}</g>
      ))}
    </>
  );
  return (
    <>
      {txt(90, 17, "Total", blue, 15)}
      {txt(270, 17, "Group size", rust, 15)}
      {row(24, a, b)}
      {quarter ? (
        <>
          {scale(82, "× 4")}
          {row(94, s ? 4 * a : "?", 100)}
          {s === 2 && txt(180, 159, a / b + " groups", mint, 19)}
        </>
      ) : (
        <>
          {scale(77, "÷ 2")}
          {row(84, s ? a / 2 : "?", s ? b / 2 : "?")}
          {scale(137, "÷ 2")}
          {row(144, s === 2 ? a / 4 : "?", s === 2 ? b / 4 : "?")}
        </>
      )}
    </>
  );
}
function picture(id: string, q: Problem, s: number, manual = 0) {
  const { a, b } = q,
    z = answer(q);
  switch (id) {
    case "bridge": {
      const moved = s ? 10 - a : manual;
      return (
        <>
          {txt(
            99,
            28,
            a + moved === 10 ? "One full ten" : "Fill the frame",
            blue,
          )}
          {txt(265, 28, moved ? "Left outside" : "To move", rust)}
          <rect
            x="18"
            y="45"
            width="162"
            height="72"
            fill="white"
            stroke={faint}
            rx="9"
          />
          {range(10).map((i) => (
            <rect
              key={i}
              x={25 + (i % 5) * 31}
              y={52 + Math.floor(i / 5) * 31}
              width="24"
              height="24"
              rx="6"
              fill={i < a ? blue : "white"}
              stroke={i < a ? blue : faint}
              strokeDasharray="3 2"
            />
          ))}
          {range(b).map((i) => {
            const j = i - moved,
              x = i < moved ? 37 + ((a + i) % 5) * 31 : 209 + (j % 5) * 28,
              y =
                i < moved
                  ? 64 + Math.floor((a + i) / 5) * 31
                  : 64 + Math.floor(j / 5) * 31;
            return (
              <circle
                key={i}
                r="12"
                fill={gold}
                stroke={rust}
                style={{ transform: "translate(" + x + "px," + y + "px)" }}
              />
            );
          })}
          {txt(99, 150, a + moved, blue, 23)}
          {txt(182, 150, "+")}
          {txt(265, 150, b - moved, rust, 23)}
        </>
      );
    }
    case "near-double":
      return (
        <>
          {[a, b].map((n, row) => (
            <g key={row}>
              {txt(27, 67 + row * 49, n)}
              {range(n).map((i) => (
                <circle
                  key={i}
                  cx={60 + i * 29}
                  cy={61 + row * 49}
                  r={11}
                  fill={i < a ? blue : s ? gold : faint}
                />
              ))}
            </g>
          ))}
          {txt(
            180,
            161,
            s
              ? "Matching pairs plus " + (b - a) + " extra"
              : "Look for the matching pairs",
            blue,
          )}
        </>
      );
    case "place":
      return jumps(a, a + b - (b % 10), z, s);
    case "round":
      return jumps(a, a - Math.ceil(b / 10) * 10, z, s, true);
    case "count-up":
      return jumps(b, Math.floor(b / 10) * 10 + 10, a, s, false, true);
    case "divide":
    case "divide-25":
      return ratio(a, b, s, id === "divide-25");
    case "quarters":
      return parts(
        4,
        s === 2 ? a / 25 : 1,
        s ? String(b / 4) : "25%",
        "Whole = " + b,
      );
    case "eighth": {
      const n = 2 ** (s + 1);
      return parts(
        n,
        1,
        String(b / n),
        "Whole = " + b + " · keep " + 100 / n + "%",
      );
    }
    case "times-five":
      return parts(10, s === 1 ? 10 : 5, String(a), "Ten groups of " + a);
    case "anchor":
      return (
        <>
          {txt(180, 31, "Each box holds " + a)}
          {range(Math.max(10, b)).map((i) => (
            <g key={i}>
              {tile(
                20 + (i % 6) * 54,
                47 + Math.floor(i / 6) * 43,
                48,
                37,
                i >= 10 ? cream : i >= b && s ? "#f7dfd6" : sky,
                i >= 10 && !s ? "?" : a,
                i >= 10 ? rust : blue,
                16,
              )}
              {i >= b && s > 0 && (
                <path
                  d={
                    "M" +
                    (23 + (i % 6) * 54) +
                    " " +
                    (78 + Math.floor(i / 6) * 43) +
                    "l42 -26"
                  }
                  stroke="#a33220"
                  strokeWidth="3"
                />
              )}
            </g>
          ))}
          {txt(
            180,
            161,
            s ? b + " groups after adjustment" : "Start with ten groups",
            blue,
          )}
        </>
      );
    case "percent-parts":
      return (
        <>
          {txt(180, 29, "100% = " + b)}
          {range(20).map((i) => (
            <rect
              key={i}
              x={19 + i * 16.2}
              y={58}
              width={i % 2 ? 13 : 16}
              height={54}
              rx={2}
              fill={
                i < (s === 2 ? a / 5 - 1 : 2)
                  ? blue
                  : s > 0 && i === (s === 2 ? a / 5 - 1 : 2)
                    ? gold
                    : sky
              }
            />
          ))}
          {txt(
            180,
            145,
            s === 0
              ? "Two small pieces make 10%"
              : s === 1
                ? "Gold is one 5% piece"
                : a - 5 + "% in blue and 5% in gold",
            blue,
          )}
        </>
      );
    case "ending-five": {
      const t = a - 5;
      return (
        <>
          {grid([t * t, t * 5, t * 5, 25], s)}
          {txt(116, 18, t, blue, 14)}
          {txt(240, 18, 5, rust, 14)}
          {txt(34, 62, t, blue, 14)}
          {txt(34, 124, 5, rust, 14)}
        </>
      );
    }
    case "near-base": {
      const x = a - 100,
        y = b - 100;
      return (
        <>
          {grid([10000, x * 100, y * 100, x * y], s)}
          {txt(116, 18, 100, blue, 14)}
          {txt(240, 18, x, rust, 14)}
          {txt(32, 62, 100, blue, 14)}
          {txt(32, 124, y, rust, 14)}
        </>
      );
    }
    case "diff-squares": {
      const m = (a + b) / 2,
        d = (b - a) / 2;
      return (
        <>
          {grid([m * m, m * d, -m * d, -d * d], s)}
          {txt(116, 18, m, blue, 14)}
          {txt(240, 18, "+" + d, rust, 14)}
          {txt(33, 62, m, blue, 14)}
          {txt(33, 124, "−" + d, rust, 14)}
        </>
      );
    }
    case "split-large": {
      const t = b - (b % 10),
        u = b % 10;
      return (
        <>
          {txt(147, 29, t, blue, 19)}
          {txt(280, 29, u, rust, 19)}
          {txt(29, 94, a, ink, 15)}
          {tile(54, 45, 184, 91, sky, s ? a * t : "?", blue, 22)}
          {tile(241, 45, 79, 91, cream, s === 2 ? a * u : "?", rust, 18)}
          {txt(
            180,
            166,
            "Same height in both blocks · schematic",
            "#50627c",
            13,
          )}
        </>
      );
    }
    case "eleven": {
      const u = a % 10,
        t = Math.floor(a / 10) % 10,
        h = Math.floor(a / 100),
        c = Math.floor((t + u) / 10),
        v = Math.floor((t + h + c) / 10);
      const digits = (n: number, y: number, col: string, hide: number) =>
        String(n)
          .split("")
          .reverse()
          .map((x, i) => (
            <g key={i}>{txt(275 - 46 * i, y, i < hide ? x : "?", col, 26)}</g>
          ));
      return (
        <>
          {digits(a * 10, 59, blue, 6)}
          {txt(44, 101, "+", ink, 24)}
          {digits(a, 101, rust, 6)}
          <path d="M50 116H305" stroke={ink} strokeWidth="2" />
          {digits(z, 151, ink, s === 0 ? 1 : s === 1 ? 2 : 6)}
          {s >= 1 && c === 1 && txt(183, 25, "+1", mint, 15)}
          {s === 2 && v === 1 && txt(137, 25, "+1", mint, 15)}
        </>
      );
    }
    case "root": {
      const n = Math.floor(Math.sqrt(a)),
        lo = n * n,
        hi = (n + 1) ** 2,
        m = (n + 0.5) ** 2,
        x = (v: number) => 35 + (290 * (v - lo)) / (hi - lo);
      return (
        <>
          {txt(180, 21, "Area of the square", ink, 15)}
          <path d="M35 94H325" stroke={blue} strokeWidth="4" />
          {[lo, hi].map((v) => (
            <g key={v}>
              <circle cx={x(v)} cy="94" r="5" fill={blue} />
              {txt(x(v), 123, v, blue, 16)}
            </g>
          ))}
          {s >= 1 && (
            <>
              <path
                d={`M${x(m)} 70v58`}
                stroke={rust}
                strokeDasharray="4 3"
                strokeWidth="2"
              />
              {txt(x(m), 147, m, rust, 16)}
              {txt(x(m), 166, "Halfway side squared", rust, 12)}
            </>
          )}
          <circle cx={x(a)} cy="94" r="8" fill={mint} />
          {txt(x(a), 59, a, mint, 17)}
          <path d={`M${x(a)} 66v18`} stroke={mint} strokeWidth="2" />
        </>
      );
    }
  }
}
export function LessonBoard({
  id,
  q,
  step,
  description,
}: {
  id: string;
  q: Problem;
  step: number;
  description: string;
}) {
  const [moved, setMoved] = useState(0),
    [area, setArea] = useState(q.a);
  const bridge = id === "bridge" && step === 0,
    n = Math.floor(Math.sqrt(q.a)),
    root = id === "root" && step === 2,
    visible = root ? { ...q, a: area } : q;
  return (
    <div className="vl-board">
      <strong>{prompt(visible)}</strong>
      <svg
        viewBox="0 0 360 184"
        role="img"
        aria-label={
          bridge
            ? q.a + moved + " in the frame and " + (q.b - moved) + " outside"
            : root
              ? "Area " + area + " compared with " + (n + 0.5) ** 2
              : description
        }
      >
        {picture(id, visible, step, moved)}
      </svg>
      {bridge && (
        <div className="vl-experiment">
          <div>
            <button disabled={moved === 0} onClick={() => setMoved(moved - 1)}>
              Move one back
            </button>
            <button
              disabled={moved === 10 - q.a}
              onClick={() => setMoved(moved + 1)}
            >
              Move one in
            </button>
          </div>
          <small role="status">
            {moved === 10 - q.a
              ? "The frame is full. What can you add to ten?"
              : moved
                ? "The total is unchanged. Keep filling the frame."
                : "Move the gold counters until the frame is full."}
          </small>
        </div>
      )}
      {root && (
        <div className="vl-experiment">
          <label>
            Change the area
            <input
              type="range"
              min={n * n + 1}
              max={(n + 1) ** 2 - 1}
              value={area}
              onChange={(e) => setArea(+e.target.value)}
            />
          </label>
          <small aria-live="polite">
            √{area} rounds to {Math.round(Math.sqrt(area))}. The result changes
            at {(n + 0.5) ** 2}.
          </small>
          <button onClick={() => setArea(q.a)}>Reset to {q.a}</button>
        </div>
      )}
    </div>
  );
}
