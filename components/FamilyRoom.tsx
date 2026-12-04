"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock3,
  Plus,
  Star,
  Users,
  Flag,
  Check,
  Trophy,
  Link2,
  Settings2,
} from "lucide-react";
import { ChooseTeams, TeamBoard } from "./TeamPlay";
import { arenaApi, ArenaError } from "../lib/arena-client";
import {
  defaultTeams,
  gameName,
  teamsFilled,
  sides,
  animals,
  capacity,
  choices,
  clockText,
  difficulty,
  modes,
  type FamilyView,
  type Card,
  type Access,
  type Settings,
  type Seat,
} from "../lib/family";
import {
  answer,
  method,
  parseAnswer,
  prompt,
  right,
  type Problem,
} from "../lib/maths";
import type { Friend } from "../lib/arena-model";
import type { PracticeActions } from "./MatchPractice";
import {
  AccessPicker,
  displayPlayer,
  InvitePanel,
  NameForm,
} from "./InviteTools";

function useTime(server: number, active: boolean) {
  const [time, set] = useState(server);
  useEffect(() => {
    if (!active) return;
    const start = performance.now();
    const tick = () => set(server + performance.now() - start);
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [server, active]);
  return Math.max(server, time);
}
export function InviteClock({
  now,
  deadline,
  live,
  extend,
  busy,
  compact = false,
}: {
  now: number;
  deadline: number;
  live: boolean;
  extend?: () => void;
  busy?: boolean;
  compact?: boolean;
}) {
  const left = deadline - useTime(now, true);
  return (
    <div
      className={
        "invite-watch" +
        (compact ? " compact" : "") +
        (left < 120000 ? " soon" : "")
      }
    >
      <Clock3 size={18} />
      <span>{left <= 0 ? "Checking invitation…" : "Invite expires in"}</span>
      <strong role="timer" aria-label="Invitation time remaining">
        {clockText(left)}
      </strong>
      {extend && (
        <button
          className="btn light"
          disabled={busy || left <= 0}
          onClick={extend}
        >
          <Plus size={16} />
          {live ? "Extend 15 min" : "Extend 1 day"}
        </button>
      )}
    </div>
  );
}
function Safari() {
  return (
    <svg className="safari-art" viewBox="0 0 290 162" aria-hidden="true">
      <circle cx="183" cy="93" r="90" fill="#5651c9" />
      <circle cx="183" cy="93" r="70" fill="#7268eb" />
      <path d="M2 152 Q93 102 151 139 Q231 100 300 129 V170H0" fill="#353590" />
      {[
        [34, 55],
        [87, 19],
        [245, 38],
        [169, 28],
        [206, 14],
        [23, 112],
        [264, 88],
      ].map(([x, y], i) => (
        <path
          key={x}
          transform={
            "translate(" + x + " " + y + ") scale(" + (i % 2 ? 0.55 : 1) + ")"
          }
          d="M0 -12L4 -4L13 0L4 4L0 12L-4 4L-13 0L-4 -4Z"
          fill="#ffe283"
        />
      ))}
      <g transform="translate(46 49) rotate(-9 46 55)">
        <path
          d="M6 53L1 7Q1 1 8 5L35 22Q49 18 62 22L90 5Q96 1 96 9L90 55Q93 78 49 97Q3 82 6 53"
          fill="#ff964c"
        />
        <path
          d="M6 51Q37 50 49 76Q64 49 90 52Q91 77 49 97Q7 79 6 51"
          fill="#ffefd0"
        />
        <path d="M11 19L27 30L14 38M85 19L70 30L82 38" fill="#9b462c" />
        <ellipse cx="32" cy="53" rx="3.5" ry="5" />
        <ellipse cx="65" cy="53" rx="3.5" ry="5" />
        <path d="M41 72Q49 68 57 72Q50 85 41 72" />
      </g>
      <g transform="translate(148 47) rotate(9 49 49)">
        <circle cx="14" cy="18" r="19" fill="#192339" />
        <circle cx="86" cy="18" r="19" fill="#192339" />
        <rect x="0" y="10" width="100" height="87" rx="43" fill="#fff9ed" />
        {[29, 71].map((x, i) => (
          <g key={x}>
            <ellipse
              cx={x}
              cy="51"
              rx="13"
              ry="17"
              transform={"rotate(" + (i ? -28 : 28) + " " + x + " 51)"}
              fill="#192339"
            />
            <circle cx={x + (i ? -2 : 2)} cy="48" r="3" fill="white" />
            <ellipse cx={x} cy="72" rx="7" ry="3" fill="#ffaf99" />
          </g>
        ))}
        <path
          d="M44 62Q50 59 56 62Q50 71 44 62M42 72Q50 81 58 72"
          stroke="#192339"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M143 6L150 21L166 23L154 35L157 51L143 43L128 51L131 35L119 23L136 21Z"
        fill="#ffd651"
        stroke="#ffed9b"
        strokeWidth="3"
      />
    </svg>
  );
}
function Level({
  value,
  change,
  label = "Your numbers",
}: {
  value: number;
  change: (n: number) => void;
  label?: string;
}) {
  return (
    <label className="fam-field">
      {label}
      <select value={value} onChange={(e) => change(+e.target.value)}>
        {difficulty.map((name, i) => (
          <option key={name} value={i - 1}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function RoomCards({
  cards,
  open,
  finished = false,
}: {
  cards: Card[];
  open: (id: string) => void;
  finished?: boolean;
}) {
  const rooms = (finished: boolean) =>
    cards
      .filter((c) => (c.phase === "finished") === finished)
      .map((c) => (
        <div className="fam-card" key={c.id}>
          <div>
            <b>
              {gameName(c)}
              {c.teams ? " · " + c.teams.join(" vs ") : ""} · {c.count}{" "}
              {c.count === 1 ? "player" : "players"}
            </b>
            <small>
              {modes[c.mode]} ·{" "}
              {new Date(c.created).toLocaleString("en-GB", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              {c.host ? "· Hosting" : ""} ·{" "}
              {c.phase === "lobby"
                ? "Waiting"
                : c.phase === "playing"
                  ? "In play"
                  : "Finished"}
            </small>
            {c.phase === "lobby" && (
              <InviteClock
                compact
                now={c.now}
                deadline={c.deadline}
                live={c.mode === "live"}
              />
            )}
          </div>
          <button className="btn light" onClick={() => open(c.id)}>
            {finished
              ? "See results"
              : c.phase === "lobby"
                ? "Open lobby"
                : c.mineDone
                  ? "Watch scores"
                  : "Play now"}
          </button>
        </div>
      ));
  return <>{rooms(finished)}</>;
}
export function FamilyLobby({
  friends,
  open,
  level,
}: {
  friends: Friend[];

  open: (id: string) => void;
  level: number;
}) {
  const [show, setShow] = useState(false),
    [access, setAccess] = useState<Access>("instant"),
    [style, setStyle] = useState<"safari" | "sides" | "race">("safari"),
    [mode, setMode] = useState<Settings["mode"]>("live"),
    [seconds, setSeconds] = useState(120),
    [chosen, setLevel] = useState(level),
    [codes, select] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const team = style !== "race";
  async function create() {
    setBusy(true);
    setError("");
    try {
      const r = await arenaApi<{ id: string }>("", {
        action: "familyCreate",
        access,
        teams: style === "sides" ? defaultTeams : undefined,
        team,
        mode,
        seconds,
        level: chosen,
        codes,
      });
      setShow(false);
      open(r.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="fam-entry">
      <div className="safari-banner">
        <div>
          <span className="fam-kicker">
            <Users size={16} />
            2–11 players · No sign-up for guests
          </span>
          <h2>Invite by link</h2>
          <p>Share one link. Everyone picks a nickname.</p>
        </div>
        <Safari />
      </div>
      <div className="link-setup">
        <div
          className="fam-pick game-styles"
          role="group"
          aria-label="Game style"
        >
          <button
            aria-pressed={style === "safari"}
            onClick={() => setStyle("safari")}
          >
            <Star />
            Star Safari<small>One shared goal</small>
          </button>
          <button
            aria-pressed={style === "sides"}
            onClick={() => setStyle("sides")}
          >
            <Users />
            Team up<small>Two teams</small>
          </button>
          <button
            aria-pressed={style === "race"}
            onClick={() => setStyle("race")}
          >
            <Trophy />
            Family race<small>Every player for themselves</small>
          </button>
        </div>
        <div className="link-summary">
          <div>
            <b>
              {style === "sides"
                ? "Pick sides in the lobby"
                : team
                  ? "Collect stars together"
                  : "Race on the same questions"}
            </b>
            <small>
              {modes[mode]} ·{" "}
              {mode === "classic" ? "No race clock" : seconds + " seconds"} ·{" "}
              {team ? "Choose your own level" : difficulty[chosen + 1]}
            </small>
          </div>
          <button
            className="btn light"
            aria-expanded={show}
            onClick={() => setShow(!show)}
          >
            <Settings2 size={17} />
            {show ? "Hide settings" : "Game settings"}
          </button>
        </div>
        {style === "sides" && (
          <small>
            Name the teams and choose captains after creating the link. Teams
            can be different sizes. The highest average stars per player wins.
          </small>
        )}
        {show && (
          <div className="fam-setup">
            <label className="fam-field">
              When to play
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as Settings["mode"])}
              >
                {Object.entries(modes).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {mode === "live"
                ? "Everyone starts together. The host can extend the 15-minute invitation."
                : mode === "timed"
                  ? "Open the game together or take separate timed turns over seven days."
                  : "No race clock. Take up to seven days to finish. Great for a first game."}
            </p>
            <div className="fam-fields">
              <Level
                value={chosen}
                change={setLevel}
                label={team ? "Starting level for everyone" : "Race difficulty"}
              />
              {mode !== "classic" && (
                <label className="fam-field">
                  Time to play
                  <select
                    value={seconds}
                    onChange={(e) => setSeconds(+e.target.value)}
                  >
                    {[30, 60, 120, 180].map((n) => (
                      <option key={n} value={n}>
                        {n} seconds
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <p>
              Little stars and Explorers use counting pictures and three big
              answer buttons. These scores stay in family results. Signed-in
              players at Foundations through Expert also get their typed-answer
              rounds in personal practice history.
            </p>
            {friends.some((f) => f.status === "friend") && (
              <>
                <h3>Also invite saved friends · {codes.length} of 10</h3>
                <p>
                  Optional. Selected friends get a place in their Arena. Leave
                  spaces for guests joining by link.
                </p>
              </>
            )}
            {friends
              .filter((f) => f.status === "friend")
              .map((f) => (
                <label key={f.code} className="fam-check">
                  <input
                    type="checkbox"
                    checked={codes.includes(f.code)}
                    disabled={!codes.includes(f.code) && codes.length >= 10}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...codes, f.code]
                          : codes.filter((c) => c !== f.code),
                      )
                    }
                  />
                  {f.name}
                </label>
              ))}
          </div>
        )}
        {codes.length > 0 && (
          <small>
            {codes.length} saved {codes.length === 1 ? "friend" : "friends"}{" "}
            selected · {10 - codes.length} guest places left
          </small>
        )}
        <AccessPicker value={access} onChange={setAccess} setup />
        {error && <p role="alert">{error}</p>}
        <button className="btn blue" disabled={busy} onClick={create}>
          <Link2 size={19} />
          {busy ? "Creating room…" : "Create invite link"}
        </button>
        <small>
          You’ll get a link and QR code to share.{" "}
          {style === "sides"
            ? "You or a captain can start the game."
            : "The game waits for you to start it."}
        </small>
      </div>
    </section>
  );
}
function Counters({ q }: { q: Problem }) {
  const add = q.op === "add",
    total = add ? q.a + q.b : q.a;
  return (
    <div
      className="fam-dots"
      aria-label={
        add ? "Count both colours together" : "Count the dots without a cross"
      }
    >
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          className={
            add ? (i >= q.a ? "gold" : "") : i >= q.a - q.b ? "cross" : ""
          }
        />
      ))}
    </div>
  );
}
function Review({
  v,
  practice,
}: {
  v: FamilyView;
  practice?: PracticeActions;
}) {
  const [fixed, set] = useState<number[]>([]),
    [wrong, miss] = useState<number[]>([]);
  return (
    <section className="panel content fam-review">
      <h2>Your eight questions</h2>
      <p>Try missed questions again. Your race score stays the same.</p>
      {v.questionList?.map((q, i) => {
        const e = v.review?.[i],
          ok = e && right(e),
          solved = fixed.includes(i),
          m = method(q);
        return (
          <div key={i}>
            <b>
              {prompt(q)} {ok || solved ? "= " + answer(q) : ""}
            </b>
            <small>
              {ok
                ? "⭐ Correct"
                : solved
                  ? "✓ Solved on retry"
                  : !e
                    ? "Unanswered"
                    : e.given === null
                      ? "Skipped"
                      : "You chose " + e.given}
            </small>
            {!ok && !solved && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const n = parseAnswer(
                    String(new FormData(event.currentTarget).get("n")),
                  );
                  if (n === answer(q)) set([...fixed, i]);
                  else miss([...wrong, i]);
                }}
              >
                <input
                  name="n"
                  inputMode="decimal"
                  required
                  aria-label={"Try " + prompt(q)}
                />
                <button className="btn light">Try again</button>
              </form>
            )}
            {wrong.includes(i) && !solved && <p role="status">{m.hint}</p>}
            <details>
              <summary>Show me how</summary>
              {m.steps.map((s, j) => (
                <p key={j}>{s}</p>
              ))}
              <b>Answer · {answer(q)}</b>
            </details>
            {!ok && practice && (
              <button
                className="text-btn"
                onClick={() =>
                  practice.practise(
                    Math.max(1, v.players.find((x) => x.id === v.me)!.level),
                    q,
                  )
                }
              >
                Practise 5 more
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
function guestKey(id: string) {
  const key = "numbersense.family." + id;
  let seat = localStorage.getItem(key);
  if (!seat) {
    seat = crypto.randomUUID();
    localStorage.setItem(key, seat);
  }
  return seat;
}
async function request(
  id: string,
  guest: boolean,
  action: string,
  extra: object = {},
) {
  const body = { id, action, ...extra };
  if (!guest) return arenaApi<FamilyView>("", body);
  const res = await fetch("/api/arena", {
    method: "POST",
    credentials: "omit",
    headers: {
      "content-type": "application/json",
      "x-family-seat": guestKey(id),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(14000),
    cache: "no-store",
  });
  const data = (await res.json()) as FamilyView & { error?: string };
  if (!res.ok)
    throw new ArenaError(data.error || "Please try again.", res.status);
  return data as FamilyView;
}
function Scores({ v }: { v: FamilyView }) {
  const final = v.phase === "finished";
  const players = [...v.players].sort(
    (a, b) => (a.side ?? 0) - (b.side ?? 0) || (a.rank ?? 0) - (b.rank ?? 0),
  );
  return (
    <section className="panel content fam-scores">
      <h2>{final ? "Final scores" : "Everyone playing"}</h2>
      {players.map((p) => (
        <div key={p.id} className={"fam-lane" + (p.id === v.me ? " mine" : "")}>
          <div>
            <b>
              {p.rank ? "#" + p.rank + " " : ""}
              {displayPlayer(p)}{" "}
              {p.id === v.me
                ? "· You"
                : p.name && !p.nickname
                  ? "· " + p.name
                  : ""}
            </b>
            <strong>
              {p.score === null ? p.count + "/8" : p.score + " ⭐"}
            </strong>
          </div>
          {v.teams && p.side !== null && (
            <small className={"team-tag side-" + p.side}>
              {v.teams[p.side]}
              {p.captain ? " · Captain" : ""}
            </small>
          )}
          <div className="fam-track" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <i key={i} className={p.marks[i] ?? (i < p.count ? "sent" : "")}>
                {p.marks[i] === "correct" ? "★" : p.marks[i] ? "·" : ""}
              </i>
            ))}
          </div>
          <small>
            {p.done
              ? "Finished"
              : p.question
                ? "Q" + (p.count + 1) + " · " + prompt(p.question)
                : p.count + " of 8 answered"}
          </small>
        </div>
      ))}
      {!v.team && v.mode !== "classic" && (
        <p>
          Ties go to whoever reached that score in less playing time. Identical
          times share a place.
        </p>
      )}
      {!final && v.mode !== "live" && (
        <p>Other scores appear when everyone finishes.</p>
      )}
    </section>
  );
}
function Mission({ v }: { v: FamilyView }) {
  const stars = v.players.reduce((a, p) => a + (p.score ?? 0), 0),
    goal = v.count * 4,
    hide = v.mode !== "live" && v.phase !== "finished";
  if (hide) return <p>Your team total appears when the game ends.</p>;
  return (
    <div className="fam-goal">
      <div>
        <strong>
          {stars >= goal
            ? "You reached the moon!"
            : "Team mission · Reach the moon"}
        </strong>
        <b>
          {stars} / {goal} ⭐
        </b>
      </div>
      <div
        className="fam-sky"
        role="progressbar"
        aria-label="Team stars"
        aria-valuemax={goal}
        aria-valuemin={0}
        aria-valuenow={Math.min(stars, goal)}
      >
        <span style={{ left: Math.min(100, (stars / goal) * 100) + "%" }}>
          🚀
        </span>
        🌙
      </div>
    </div>
  );
}

function Outfit({
  v,
  me,
  send,
  busy,
}: {
  v: FamilyView;
  me: Seat;
  send: (a: string, e?: object) => void;
  busy: boolean;
}) {
  const update = (values: object) =>
    send("familyReady", {
      animal: me.animal,
      side: me.side,
      level: me.level,
      ready: false,
      ...values,
    });
  return (
    <div className="fam-outfit">
      <h3>Pick your animal</h3>
      <div className="fam-animals">
        {animals.map((name, i) => (
          <button
            key={name}
            aria-label={name}
            title={name}
            aria-pressed={me.animal === i}
            disabled={
              busy || v.players.some((p) => p.id !== me.id && p.animal === i)
            }
            onClick={() => update({ animal: i })}
          >
            {name.split(" ")[0]}
          </button>
        ))}
      </div>
      {v.team ? (
        <Level value={me.level} change={(level) => update({ level })} />
      ) : (
        <b>{difficulty[me.level + 1]}</b>
      )}
      {v.teams && me.side !== null && (
        <strong role="status">
          Playing for {v.teams[me.side]}
          {me.captain ? " · Captain" : ""}
        </strong>
      )}
      {v.mode === "live" && (
        <button
          className={"btn " + (me.ready ? "light" : "blue")}
          disabled={busy || (!!v.teams && me.side === null)}
          onClick={() => update({ ready: !me.ready })}
        >
          <Check size={18} />
          {v.teams && me.side === null
            ? "Choose a team first"
            : me.ready
              ? "Ready · undo"
              : "I’m ready"}
        </button>
      )}
    </div>
  );
}
export function FamilyRoom({
  id,
  guest = false,
  back,
  onFinish,
  practice,
}: {
  id: string;
  guest?: boolean;
  back?: () => void;
  onFinish?: () => void;
  practice?: PracticeActions;
}) {
  const [v, set] = useState<FamilyView | null>(null),
    [error, err] = useState(""),
    [offline, off] = useState(false),
    [closed, close] = useState(false),
    [busy, setBusy] = useState(false),
    [typed, type] = useState(""),
    [counting, showDots] = useState(true);
  const latest = useRef<FamilyView | null>(null),
    version = useRef(0),
    writing = useRef(false),
    input = useRef<HTMLInputElement>(null);
  const apply = useCallback(
    (next: FamilyView) => {
      const old = latest.current;
      if (old && old.revision > next.revision) return;
      const count = (w: FamilyView | null) =>
        w?.players.find((p) => p.id === w.me)?.count;
      if (count(old) !== count(next)) type("");
      latest.current = next;
      set(next);
      off(false);
      if (next.mineDone && !old?.mineDone && !guest) onFinish?.();
    },
    [guest, onFinish],
  );
  const poll = useCallback(async () => {
    if (document.hidden || writing.current) return;
    const n = ++version.current;
    try {
      const r = await request(id, guest, "familyView");
      if (n === version.current) apply(r);
    } catch (e) {
      if (n !== version.current) return;
      if (e instanceof ArenaError && [401, 403, 404].includes(e.status)) {
        err(e.message);
        close(true);
      } else off(true);
    }
  }, [id, guest, apply]);
  const final = v?.phase === "finished";
  useEffect(() => {
    if (v?.phase) window.scrollTo(0, 0);
  }, [v?.phase]);
  useEffect(() => {
    if (closed || final) return;
    let stopped = false,
      timer = 0;
    const check = async () => {
      await poll();
      if (stopped) return;
      const r = latest.current;
      timer = window.setTimeout(
        check,
        r?.phase === "playing" && r.mode === "live"
          ? 1200
          : r?.phase === "lobby"
            ? 2400
            : 4800,
      );
    };
    void check();
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("online", poll);
    };
  }, [poll, closed, final]);
  async function send(a: string, extra: object = {}) {
    if (writing.current) return false;
    writing.current = true;
    version.current++;
    setBusy(true);
    err("");
    try {
      const r = await request(id, guest, a, extra);
      if (a === "familyCancel" || a === "familyLeave") {
        if (back) back();
        else {
          close(true);
          err("You’ve left the lobby.");
        }
        return true;
      }
      apply(r);
      return true;
    } catch (e) {
      err(e instanceof Error ? e.message : "Please try again.");
      window.scrollTo(0, 0);
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  const me = v?.players.find((p) => p.id === v.me),
    now = useTime(v?.now ?? 0, !closed && !final),
    before = v?.start ? Math.ceil((v.start - now) / 1000) : 0;
  const expired = !!v && v.phase === "playing" && now >= v.end;
  const boundary =
    !!v &&
    !final &&
    ((!!v.start && before <= 0 && !v.current && !v.mineDone) ||
      (expired && !v.mineDone));
  useEffect(() => {
    if (!boundary) return;
    const timer = window.setTimeout(poll, 0);
    return () => clearTimeout(timer);
  }, [boundary, poll]);
  const playable = !!v?.current;
  useEffect(() => {
    if (playable) input.current?.focus({ preventScroll: true });
  }, [playable, me?.count]);
  const top = (
    <>
      {back && (
        <button className="back" disabled={busy} onClick={back}>
          Back to arena
        </button>
      )}
      {error && (
        <p className="arena-error" role="alert">
          {error}
        </p>
      )}
      {offline && !closed && (
        <p role="status">
          Reconnecting… The clock keeps running.{" "}
          <button className="text-btn" onClick={poll}>
            Retry
          </button>
        </p>
      )}
    </>
  );
  if (closed || !v)
    return (
      <div className="narrow">
        {top}
        {!closed && !offline && <p>Opening the family room…</p>}
        {closed && !guest && (
          <a className="btn light" href={"#arena/family/" + id + "/guest"}>
            Try joining as a guest
          </a>
        )}
      </div>
    );
  const lobby = v.phase === "lobby",
    live = v.mode === "live",
    relaxed = v.mode === "classic",
    url = location.origin + "/#arena/family/" + id + "/guest";
  const ready = v.players.filter((p) => p.ready).length,
    canStart =
      v.count >= 2 &&
      !v.waitingApproval &&
      (!v.teams || teamsFilled(v.players)) &&
      (!live || ready === v.count);
  const title = gameName(v);
  const heading = (
    <div className="fam-heading">
      <span className="fam-kicker">
        <Users size={17} />
        {modes[v.mode]} · {relaxed ? "No race clock" : v.seconds + " seconds"} ·
        8 questions
      </span>
      <h1>{title}</h1>
    </div>
  );
  const clock = lobby && (
    <InviteClock
      now={v.now}
      deadline={v.deadline}
      live={live}
      busy={busy}
      extend={v.host ? () => send("familyExtend") : undefined}
    />
  );
  if (!me || v.pending)
    return (
      <div className="fam-room">
        {top}
        {heading}
        {clock}
        <section className="panel content fam-stack">
          <h2>{me ? displayPlayer(me) + " is waiting" : "Join this game"}</h2>
          {me ? (
            <>
              <p>
                Show the host your animal and badge so they know who to let in.
              </p>
              <strong className="fam-badge">
                {me.id.slice(0, 4).toUpperCase()}
              </strong>
              <p role="status">Waiting for the host…</p>
              <button
                className="text-btn"
                disabled={busy}
                onClick={() => send("familyLeave")}
              >
                Leave lobby
              </button>
            </>
          ) : (
            <>
              <p>
                No account needed.{" "}
                {v.access === "approval"
                  ? "The host will check your badge before letting you in."
                  : v.teams
                    ? "Join the lobby, pick your team and choose your animal."
                    : "Join the lobby and choose your animal."}
              </p>
              {v.canJoin ? (
                <NameForm
                  busy={busy}
                  instant={v.access === "instant"}
                  submit={(nickname) => send("familyJoin", { nickname })}
                />
              ) : (
                <p>
                  {v.access === "closed"
                    ? "The host has paused guest entry. Ask them to reopen it."
                    : "This room is full."}
                </p>
              )}
              <small>
                Only join games with people you know. Other players see your
                game name, progress and score. Reopen this link in the same
                browser to return. Played rooms are available for 30 days.
              </small>
            </>
          )}
        </section>
      </div>
    );
  const q = v.current,
    small = me.level < 1;
  const answerNow = (given: number | null) =>
    send("familyAnswer", { index: me.count, given });
  const feedback = v.last && (
    <p key={me.count} className="fam-feedback" role="status">
      {right(v.last)
        ? "⭐ Brilliant! One more star."
        : v.last.given === null
          ? "Skipped. You can try it after the game."
          : "Good try. We’ll revisit that one afterwards."}
    </p>
  );
  return (
    <div className="fam-room">
      {top}
      {heading}
      {clock}
      {lobby ? (
        <>
          {v.host && (
            <InvitePanel
              url={url}
              access={v.access}
              busy={busy}
              change={(access) => send("familyAccess", { access })}
            />
          )}
          {v.host && v.players.some((x) => x.pending) && (
            <button
              className="btn light"
              onClick={() =>
                document.getElementById("room-roster")?.scrollIntoView()
              }
            >
              {v.players.filter((x) => x.pending).length} waiting for approval ·
              Review guests
            </button>
          )}
          {v.teams && <ChooseTeams {...{ v, busy, send }} />}
          <section className="panel content fam-stack">
            <h2>You’re {displayPlayer(me)}</h2>
            <NameForm
              key={me.nickname}
              seat={me}
              busy={busy}
              submit={(nickname) => send("familyNickname", { nickname })}
            />
            {v.team && !v.teams && (
              <p>
                Choose numbers that suit you. Each correct answer adds a star to
                the family rocket. Aim for {v.count * 4} stars together with the
                current team.
              </p>
            )}
            <Outfit {...{ v, me, send, busy }} />
            <p>
              {v.teams
                ? live
                  ? "Everyone taps ready. The host or a captain starts the five-second countdown. Changing your level or animal also resets your ready button."
                  : "The host or a captain opens the game. You then have seven days to play."
                : live
                  ? "Everyone taps ready. The host starts a five-second countdown. Changing your animal or level resets your ready button."
                  : "The host opens the game once everyone has a place. You then have seven days to play."}
            </p>
          </section>
          <section id="room-roster" className="panel content fam-stack">
            <h2>
              {v.count} of {capacity} places taken
            </h2>
            {v.host || me.captain ? (
              <>
                <p role="status">
                  {v.waitingApproval
                    ? "The host needs to review waiting guests."
                    : v.teams && !teamsFilled(v.players)
                      ? "Put everyone on a team, with at least one player on each side."
                      : live
                        ? ready +
                          " of " +
                          v.count +
                          " ready. " +
                          (canStart
                            ? "You can start the countdown."
                            : "Everyone needs to tap ready.")
                        : "Open the game when everyone has joined."}
                </p>
                <button
                  className="btn blue"
                  disabled={busy || !canStart}
                  onClick={() => send("familyStart")}
                >
                  <Flag size={18} />
                  {live
                    ? v.teams
                      ? "Start team game"
                      : "Start family race"
                    : "Open game for everyone"}
                </button>
              </>
            ) : (
              <p role="status">
                {v.teams
                  ? "Waiting for the host or a captain to start."
                  : "Waiting for the host to start."}
              </p>
            )}
            {v.players.map((x) => (
              <div className="fam-player" key={x.id}>
                <div>
                  <b>
                    {displayPlayer(x)}{" "}
                    {x.id === me.id ? "· You" : x.name ? "· " + x.name : ""}
                  </b>
                  <small>
                    {x.pending
                      ? "Check badge " + x.id.slice(0, 4).toUpperCase()
                      : (x === v.players[0]
                          ? "Host"
                          : x.guest
                            ? "Guest"
                            : "Friend") +
                        " · " +
                        (live
                          ? x.ready
                            ? "✓ Ready"
                            : "Getting ready"
                          : difficulty[x.level + 1])}
                  </small>
                  {v.teams && !x.pending && (
                    <small>
                      {x.side === null ? "Choosing a team" : v.teams[x.side]}
                      {x.captain ? " · Captain" : ""}
                    </small>
                  )}
                </div>
                {v.host && x.id !== me.id && (
                  <div className="actions">
                    {v.teams && !x.pending && (
                      <label className="fam-field team-move">
                        <select
                          aria-label={"Team for " + displayPlayer(x)}
                          value={x.side ?? ""}
                          disabled={busy}
                          onChange={(e) =>
                            send("familySide", {
                              side: Number(e.target.value),
                              seat: x.id,
                            })
                          }
                        >
                          <option value="" disabled>
                            Assign team
                          </option>
                          {sides.map((s) => (
                            <option key={s} value={s}>
                              {v.teams![s]}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {x.pending && (
                      <button
                        className="btn blue"
                        disabled={busy}
                        onClick={() => send("familyAllow", { seat: x.id })}
                      >
                        Let in
                      </button>
                    )}
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() => send("familyRemove", { seat: x.id })}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            ))}
            {v.host ? (
              <button
                className="text-btn"
                disabled={busy}
                onClick={() => send("familyCancel")}
              >
                Cancel invitation
              </button>
            ) : (
              <button
                className="text-btn"
                disabled={busy}
                onClick={() => send("familyLeave")}
              >
                Leave lobby
              </button>
            )}
          </section>
        </>
      ) : (
        <>
          {v.teams ? <TeamBoard v={v} /> : v.team && <Mission v={v} />}
          {final ? (
            <section className="panel content fam-stack fam-finish">
              <Trophy size={38} />
              <h2>
                {v.teams
                  ? "Your round"
                  : v.team
                    ? "Safari complete!"
                    : me.rank === 1
                      ? "First place!"
                      : "Race complete!"}
              </h2>
              <b>
                {displayPlayer(me)} · {me.score} of 8 stars
              </b>
              <p>
                {me.score === 8
                  ? "A perfect round!"
                  : me.count === 8
                    ? "You reached the finish line. Try the tricky ones again below."
                    : "Every question is ready to explore below, including the ones you missed."}
              </p>
              {back && (
                <button className="btn light" onClick={back}>
                  Back to family games
                </button>
              )}
            </section>
          ) : (
            <section className="panel content fam-stack fam-game">
              <div className="fam-hud">
                <b>
                  {displayPlayer(me)} · {me.score} ⭐
                </b>
                {!v.mineDone && !!v.start && !relaxed && before <= 0 && (
                  <strong role="timer">{clockText(v.end - now)}</strong>
                )}
              </div>
              {v.mineDone || expired ? (
                <>
                  <h2>Your turn is complete!</h2>
                  {feedback}
                  <p>
                    Watch the others finish. You can review the answers once
                    everyone is done.
                  </p>
                </>
              ) : !v.start ? (
                <>
                  <h2>Take your turn</h2>
                  {v.team && <Outfit {...{ v, me, send, busy }} />}
                  <p>
                    Finish by {new Date(v.end).toLocaleString("en-GB")}.{" "}
                    {relaxed
                      ? "Take your time."
                      : "Your clock keeps running if you leave."}
                  </p>
                  <button
                    className="btn blue"
                    disabled={busy}
                    onClick={() => send("familyTurn")}
                  >
                    Start my turn
                  </button>
                </>
              ) : before > 0 ? (
                <>
                  <h2>Get ready!</h2>
                  <strong className="fam-number" role="timer">
                    {before}
                  </strong>
                </>
              ) : q ? (
                <>
                  <span>Question {me.count + 1} of 8</span>
                  <h2 className="fam-number">{prompt(q)}</h2>
                  {q.op === "root" && <p>Round to the nearest whole number.</p>}
                  {small ? (
                    <>
                      {counting && <Counters q={q} />}
                      <div className="fam-choices">
                        {choices(q, me.level).map((n) => (
                          <button
                            key={me.count + "-" + n}
                            disabled={busy}
                            onClick={() => answerNow(n)}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <button
                        className="text-btn"
                        aria-pressed={counting}
                        onClick={() => showDots(!counting)}
                      >
                        {counting ? "Hide counting dots" : "Show counting dots"}
                      </button>
                    </>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const n = parseAnswer(typed);
                        if (n === null) {
                          err("Enter a number or skip this question.");
                          return;
                        }
                        answerNow(n);
                      }}
                    >
                      <input
                        ref={input}
                        aria-label="Your answer"
                        autoComplete="off"
                        inputMode="decimal"
                        value={typed}
                        readOnly={busy}
                        onChange={(e) => type(e.target.value)}
                      />
                      <button className="btn blue" disabled={busy}>
                        Submit
                      </button>
                    </form>
                  )}
                  <button
                    className="text-btn"
                    disabled={busy}
                    onClick={() => answerNow(null)}
                  >
                    Skip question
                  </button>
                  {feedback}
                </>
              ) : (
                <p>Getting your question…</p>
              )}
            </section>
          )}
          <Scores v={v} />
          {final && <Review v={v} practice={practice} />}
        </>
      )}
    </div>
  );
}
export function FamilyGuest({ id }: { id: string }) {
  return (
    <main className="shell family-guest">
      <b>NumberSense · Family play</b>
      <FamilyRoom id={id} guest />
    </main>
  );
}
