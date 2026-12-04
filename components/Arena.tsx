"use client";
import { MatchPractice, type PracticeActions } from "./MatchPractice";
import { useEffect, useState } from "react";
import {
  Trophy,
  Users,
  RefreshCw,
  Gamepad2,
  KeyRound,
  Check,
  Medal,
  Radio,
  Timer,
} from "lucide-react";
import { arenaApi as api, startRace } from "../lib/arena-client";
import { FamilyLobby, FamilyRoom, InviteClock } from "./FamilyRoom";
import { RaceRoom, AnswerReview } from "./RaceRoom";
import { parseAnswer, prompt } from "../lib/maths";
import type { Viewer } from "../lib/identity";
import {
  matchSize,
  raceSeconds,
  type MatchSummary,
  type RaceMode,
  outcome,
  type ArenaState,
  type MatchView,
} from "../lib/arena-model";
import { stageLabel } from "../lib/progression";
import { Copy, LevelSelect } from "./Widgets";
function familyFromHash() {
  return typeof window === "undefined"
    ? null
    : /^#arena\/family\/([a-f0-9-]{36})(\/guest)?$/i.exec(location.hash);
}
function raceFromHash() {
  return typeof window !== "undefined"
    ? (/^#arena\/race\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null)
    : null;
}
function matchLabel(m: MatchSummary) {
  if (m.theirScore !== null)
    return outcome(m) + " · " + m.myScore + "–" + m.theirScore;
  if (!m.clock)
    return m.mine === matchSize ? "Waiting for friend" : m.mine + "/8 answered";
  if (m.clock.done) return "Waiting for friend";
  if (m.clock.start) return "In progress";
  if (m.clock.mode === "timed") return "Your turn is ready";
  return m.clock.peerReady ? m.name + " is ready" : "Join the lobby";
}
const modeNames = {
  live: "Live race",
  timed: "Timed turns",
  classic: "Classic",
};
export function Arena({
  user,
  level,
  onFinish,
  practice,
}: {
  user: Viewer | null;
  level: number;
  onFinish: () => void;
  practice: PracticeActions;
}) {
  const [connectionError, setConnectionError] = useState("");
  const [family, setFamily] = useState(familyFromHash);
  const [race, setRace] = useState(raceFromHash);
  const [mode, setMode] = useState<RaceMode | "classic">("live");
  const [seconds, setSeconds] = useState<number>(60);
  useEffect(() => {
    const route = () => {
      setRace(raceFromHash());
      setFamily(familyFromHash());
    };
    window.addEventListener("popstate", route);
    window.addEventListener("hashchange", route);
    return () => {
      window.removeEventListener("popstate", route);
      window.removeEventListener("hashchange", route);
    };
  }, []);
  function openRace(id: string) {
    history.replaceState(null, "", "#arena/race/" + id);
    setRace(id);
    window.scrollTo(0, 0);
  }
  function closeRace() {
    history.replaceState(null, "", "#arena");
    setRace(null);
    setFamily(null);
    setError("");
    setNotice("");
    window.scrollTo(0, 0);
  }
  const [data, setData] = useState<ArenaState | null>(null),
    [match, setMatch] = useState<MatchView | null>(null),
    [levelChoice, setLevel] = useState(level),
    [name, setName] = useState(
      user?.name === "Learner" ? "" : (user?.name ?? ""),
    ),
    [code, setCode] = useState(""),
    [typed, setTyped] = useState(""),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [edit, setEdit] = useState(false);
  async function load() {
    setData(await api<ArenaState>(""));
    setConnectionError("");
  }
  useEffect(() => {
    if (!user || race || family || match) return;
    let live = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const s = await api<ArenaState>("");
        if (live) {
          setData(s);
          setConnectionError("");
        }
      } catch (e) {
        if (live)
          setConnectionError(
            e instanceof Error ? e.message : "Could not load arena.",
          );
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    const id = setInterval(refresh, 6000);
    return () => {
      live = false;
      clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, [user, race, family, match]);
  const waiting =
    match?.mine === matchSize && match.theirScore === null ? match.id : null;
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    const id = setInterval(async () => {
      try {
        const latest = await api<MatchView>("?match=" + waiting);
        if (live) setMatch(latest);
      } catch {}
    }, 12000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [waiting]);
  async function task(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function mutate(body: object, msg: string) {
    await api("", body);
    await load();
    setNotice(msg);
  }
  async function play(id: string) {
    const m = await api<MatchView>("?match=" + id);
    setTyped("");
    setMatch(m);
  }
  async function submit(given: number | null) {
    if (!match) return;
    const m = await api<MatchView>("", {
      action: "answer",
      id: match.id,
      index: match.mine,
      given,
    });
    setMatch(m);
    setTyped("");
    if (m.mine === matchSize) {
      onFinish();
      await load();
    }
  }
  const alerts = (
    <>
      {(error || connectionError) && (
        <p role="alert" className="arena-error">
          {error || connectionError}{" "}
          <button
            className="text-btn"
            disabled={busy}
            onClick={() =>
              task(async () => {
                await load();
                if (match) await play(match.id);
              })
            }
          >
            Refresh
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="arena-note">
          {notice}
        </p>
      )}
    </>
  );
  const profile = data?.profile;
  const settled = data?.matches.filter((m) => m.theirScore !== null) ?? [];
  const wins = settled.filter((m) => outcome(m) === "You won").length;
  const draws = settled.filter((m) => outcome(m) === "Draw").length;
  const nameForm = (
    <form
      className="arena-form"
      onSubmit={(e) => {
        e.preventDefault();
        void task(async () => {
          await mutate(
            { action: "profile", name: name.trim() },
            "Player name saved.",
          );
          setEdit(false);
        });
      }}
    >
      <label>
        Player name
        <input
          value={name}
          maxLength={32}
          required
          placeholder="Choose a nickname"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <button className="btn blue" disabled={busy || !name.trim()}>
        {profile ? "Save name" : "Create player profile"}
      </button>
    </form>
  );
  if (family && (user || family[2]))
    return (
      <FamilyRoom
        key={family[0]}
        id={family[1]}
        guest={!!family[2]}
        back={closeRace}
        onFinish={onFinish}
        practice={family[2] ? undefined : practice}
      />
    );
  if (user && race)
    return (
      <RaceRoom
        key={race}
        id={race}
        back={closeRace}
        openRace={openRace}
        onFinish={onFinish}
        practice={practice}
      />
    );
  if (match)
    return (
      <div className="narrow arena-play">
        <button
          className="back"
          onClick={() => {
            setMatch(null);
            setError("");
            setNotice("");
          }}
        >
          Back to arena
        </button>
        <div className="date-line">
          <Gamepad2 size={16} />
          {stageLabel(match.level)}
        </div>
        <h1>You vs {match.name}</h1>
        {alerts}
        <div className="panel match-board">
          <div className="match-counter">
            <span>
              {match.current
                ? "Question " + (match.mine + 1) + " of " + matchSize
                : outcome(match)}
            </span>
            <b>
              {match.myScore} / {matchSize}
            </b>
          </div>
          <progress
            value={match.mine}
            max={matchSize}
            aria-label="Match progress"
          />
          {match.current ? (
            <>
              <h2 className="match-equation">{prompt(match.current)}</h2>
              {match.current.op === "root" && (
                <p>Round to the nearest whole number.</p>
              )}
              <form
                className="arena-answer"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = parseAnswer(typed);
                  if (n === null) {
                    setError("Enter a number or choose Skip.");
                    return;
                  }
                  void task(() => submit(n));
                }}
              >
                <label>
                  Your answer
                  <input
                    autoComplete="off"
                    inputMode="decimal"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                  />
                </label>
                <button className="btn blue" disabled={busy}>
                  Submit answer
                </button>
                <button
                  type="button"
                  className="text-btn"
                  disabled={busy}
                  onClick={() => task(() => submit(null))}
                >
                  Skip
                </button>
              </form>
            </>
          ) : (
            <>
              <Medal size={36} />
              <h2>
                {match.theirScore === null
                  ? "Your score is in"
                  : outcome(match)}
              </h2>
              <p>
                {match.theirScore === null
                  ? match.name +
                    " has answered " +
                    match.theirs +
                    " of eight. You can leave and come back for the result."
                  : "You scored " +
                    match.myScore +
                    "/8. " +
                    match.name +
                    " scored " +
                    match.theirScore +
                    "/8."}
              </p>
              <button
                className="btn light"
                disabled={busy}
                onClick={() => task(() => play(match.id))}
              >
                Refresh result
              </button>
            </>
          )}
        </div>
        <MatchPractice match={match} actions={practice} />
        {match.review && <AnswerReview entries={match.review} />}
      </div>
    );
  return (
    <>
      <section className="arena-hero">
        <div>
          <span className="welcome-chip">
            <Gamepad2 size={18} /> Friend challenges
          </span>
          <h1>Friends arena</h1>
          <p>
            Challenge a friend or bring everyone into a family game. Play live,
            take timed turns or go at your own pace.
          </p>
        </div>
        <div className="arena-emblem" aria-hidden="true">
          <Trophy size={55} strokeWidth={1.4} />
        </div>
      </section>
      {alerts}
      {!user ? (
        <section className="panel content arena-join">
          <KeyRound />
          <h2>
            {race ? "Join your friend’s race" : "Host a game or play a friend"}
          </h2>
          <p>
            {race
              ? "Sign in with the account your friend invited. You’ll go straight to the race."
              : "Sign in to host a family game or challenge a friend. Children can open a private guest link from the host without an account."}
          </p>
          <a
            className="btn blue"
            href={race ? "/login?next=arena&race=" + race : "/login?next=arena"}
          >
            Sign in to compete
          </a>
        </section>
      ) : !data ? (
        <p role="status">Loading your arena…</p>
      ) : !profile ? (
        <section className="panel content arena-join">
          <Users />
          <h2>Choose your player name</h2>
          <p>Your friends will see this name beside your match scores.</p>
          {nameForm}
        </section>
      ) : (
        <>
          <FamilyLobby
            level={level}
            friends={data.friends}
            cards={data.families ?? []}
            open={(id) => {
              history.replaceState(null, "", "#arena/family/" + id);
              setFamily(familyFromHash());
              window.scrollTo(0, 0);
            }}
          />
          {data.matches
            .filter((m) => m.clock && m.theirScore === null)
            .map((m) => (
              <section className="race-invite" key={m.id}>
                <div>
                  <strong>
                    {modeNames[m.clock!.mode]} with {m.name}
                  </strong>
                  <small>
                    {m.clock!.seconds}s · {stageLabel(m.level)} ·{" "}
                    {matchLabel(m)}
                  </small>
                  {!m.clock!.start && (
                    <InviteClock
                      compact
                      now={m.clock!.now}
                      deadline={m.clock!.inviteEnd}
                      live={m.clock!.mode === "live"}
                    />
                  )}
                </div>
                <button className="btn blue" onClick={() => openRace(m.id)}>
                  {m.clock!.done
                    ? "Watch result"
                    : m.clock!.start
                      ? "Resume race"
                      : "Join race"}
                </button>
              </section>
            ))}
          <section className="panel content arena-list">
            <div className="journey-title">
              <h2>Your friends</h2>
              <button
                className="btn light"
                disabled={busy}
                onClick={() => task(load)}
              >
                <RefreshCw size={15} />
                Refresh
              </button>
            </div>
            {!data.friends.length ? (
              <p>
                Exchange codes, then accept the request here to unlock your
                first match.
              </p>
            ) : (
              <>
                {data.friends.some((f) => f.status === "friend") && (
                  <>
                    <div
                      className="race-modes"
                      role="group"
                      aria-label="Challenge mode"
                    >
                      {(["live", "timed", "classic"] as const).map((option) => {
                        const Icon =
                          option === "live"
                            ? Radio
                            : option === "timed"
                              ? Timer
                              : Gamepad2;
                        return (
                          <button
                            key={option}
                            aria-pressed={mode === option}
                            onClick={() => setMode(option)}
                          >
                            <Icon size={19} />
                            {modeNames[option]}
                          </button>
                        );
                      })}
                    </div>
                    <p>
                      {mode === "live"
                        ? "Start together and see both scores, each question and every correct, missed or skipped answer as you play."
                        : mode === "timed"
                          ? "Play at different times with the same time limit. Compare scores when both turns finish."
                          : "Play whenever you like without a timer. Scores stay hidden until you both finish."}
                    </p>
                    {mode !== "classic" && (
                      <div
                        className="race-duration"
                        role="group"
                        aria-label="Time limit"
                      >
                        <b>Time limit</b>
                        {raceSeconds.map((n) => (
                          <button
                            key={n}
                            aria-pressed={seconds === n}
                            onClick={() => setSeconds(n)}
                          >
                            {n} sec
                          </button>
                        ))}
                      </div>
                    )}
                    <label className="arena-difficulty">
                      Challenge difficulty{" "}
                      <LevelSelect level={levelChoice} onChange={setLevel} />
                    </label>
                  </>
                )}
                {data.friends.map((f) => {
                  const open = data.matches.find(
                    (m) =>
                      m.peerCode === f.code &&
                      m.theirScore === null &&
                      (m.clock?.mode ?? "classic") === mode,
                  );
                  const meetings = settled.filter((m) => m.peerCode === f.code);
                  const won = meetings.filter(
                    (m) => outcome(m) === "You won",
                  ).length;
                  const drawn = meetings.filter(
                    (m) => outcome(m) === "Draw",
                  ).length;
                  return (
                    <div className="friend-row" key={f.code}>
                      <div>
                        <b>{f.name}</b>
                        <small>
                          {f.status === "received"
                            ? "Wants to be friends"
                            : f.status === "sent"
                              ? "Request sent"
                              : "Friend"}
                        </small>
                        {meetings.length > 0 && (
                          <small>
                            Your record · {won} won · {drawn} drawn ·{" "}
                            {meetings.length - won - drawn} lost
                          </small>
                        )}
                      </div>
                      <div className="actions">
                        {f.status === "friend" ? (
                          <button
                            className="btn blue"
                            disabled={busy}
                            onClick={() =>
                              task(async () => {
                                if (open) {
                                  if (open.clock) openRace(open.id);
                                  else await play(open.id);
                                  return;
                                }
                                if (mode !== "classic") {
                                  const result = await startRace(
                                    f.code,
                                    mode,
                                    seconds,
                                    levelChoice,
                                  );
                                  openRace(result.id);
                                  return;
                                }
                                const r = await api<{ id: string }>("", {
                                  action: "create",
                                  code: f.code,
                                  id: crypto.randomUUID(),
                                  level: levelChoice,
                                });
                                await load();
                                await play(r.id);
                              })
                            }
                          >
                            <Gamepad2 size={16} />
                            {open
                              ? "Open match"
                              : mode === "live"
                                ? "Invite to race"
                                : mode === "timed"
                                  ? "Send timed challenge"
                                  : "Challenge"}
                          </button>
                        ) : (
                          <>
                            {f.status === "received" && (
                              <button
                                disabled={busy}
                                className="btn blue"
                                onClick={() =>
                                  task(() =>
                                    mutate(
                                      {
                                        action: "friend",
                                        code: f.code,
                                        choice: "accept",
                                      },
                                      "Friend added.",
                                    ),
                                  )
                                }
                              >
                                <Check size={16} />
                                Accept
                              </button>
                            )}
                            <button
                              className="text-btn"
                              disabled={busy}
                              onClick={() =>
                                task(() =>
                                  mutate(
                                    {
                                      action: "friend",
                                      code: f.code,
                                      choice: "dismiss",
                                    },
                                    "Request closed.",
                                  ),
                                )
                              }
                            >
                              {f.status === "received"
                                ? "Decline"
                                : "Cancel request"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </section>
          <div className="arena-grid">
            <section className="panel content">
              <div className="journey-title">
                <h2>{profile.name}</h2>
                <button
                  className="text-btn"
                  onClick={() => {
                    setName(profile.name);
                    setEdit(!edit);
                  }}
                >
                  {edit ? "Close editor" : "Edit name"}
                </button>
              </div>
              {edit && nameForm}
              <p>
                Share your friend code with someone who has access to this
                studio.
              </p>
              <div className="friend-code">
                <code>{profile.code}</code>
                <Copy value={profile.code} label="Copy code" />
              </div>
            </section>
            <section className="panel content">
              <h2>Add a friend</h2>
              <form
                className="arena-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void task(async () => {
                    await mutate(
                      { action: "request", code },
                      "Request checked. See the status in Your friends.",
                    );
                    setCode("");
                  });
                }}
              >
                <label>
                  Friend code
                  <input
                    required
                    autoComplete="off"
                    maxLength={14}
                    value={code}
                    placeholder="12-character code"
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\s|-/g, "").toUpperCase())
                    }
                  />
                </label>
                <button
                  className="btn blue"
                  disabled={busy || code.length !== 12}
                >
                  Send request
                </button>
              </form>
            </section>
          </div>
          <section className="panel content arena-list">
            <div className="journey-title">
              <h2>Scoreboard</h2>
              <span className="small">
                {settled.length} {settled.length === 1 ? "match" : "matches"}{" "}
                finished
              </span>
            </div>
            {settled.length > 0 && (
              <p className="arena-note">
                {wins} won · {draws} drawn · {settled.length - wins - draws}{" "}
                lost
              </p>
            )}
            {data.matches.length === 0 ? (
              <p>Your head-to-head matches will appear here.</p>
            ) : (
              data.matches.map((m) => (
                <div key={m.id} className="friend-row">
                  <div>
                    <b>You vs {m.name}</b>
                    <small>
                      {m.clock &&
                        modeNames[m.clock.mode] +
                          " · " +
                          m.clock.seconds +
                          "s · "}
                      {stageLabel(m.level)} · {matchLabel(m)}
                    </small>
                  </div>
                  <button
                    className="btn light"
                    disabled={busy}
                    onClick={() =>
                      m.clock ? openRace(m.id) : task(() => play(m.id))
                    }
                  >
                    {m.theirScore !== null || m.mine === 8
                      ? "View result"
                      : m.mine
                        ? "Resume match"
                        : "Play match"}
                  </button>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </>
  );
}
