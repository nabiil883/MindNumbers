"use client";
import { MatchPractice, type PracticeActions } from "./MatchPractice";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Clock3,
  Flag,
  Minus,
  Radio,
  RotateCcw,
  Timer,
  Trophy,
  X,
} from "lucide-react";
import {
  matchSize,
  outcome,
  type MatchView,
  type RaceMark,
} from "../lib/arena-model";
import { answer, parseAnswer, prompt, right, type Entry } from "../lib/maths";
import { stageLabel } from "../lib/progression";
import { ArenaError, arenaApi, startRace } from "../lib/arena-client";
import { Copy } from "./Widgets";
import { InviteClock } from "./FamilyRoom";
import { RaceReview } from "./RaceReview";

const formatClock = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
const secondsLabel = (ms: number) => (ms / 1000).toFixed(3) + " s";
const marks = {
  correct: { Icon: Check, label: "Correct" },
  miss: { Icon: X, label: "Incorrect" },
  skip: { Icon: Minus, label: "Skipped" },
};

function Lane({
  name,
  points,
  activity,
  status,
  peer = false,
}: {
  name: string;
  points: number;
  activity: RaceMark[];
  status: string;
  peer?: boolean;
}) {
  return (
    <section
      className={"race-lane" + (peer ? " peer" : "")}
      aria-label={name + " progress"}
    >
      <div className="lane-name">{name}</div>
      <div className="lane-score">
        {points}
        <small> correct</small>
      </div>
      <ol
        className="race-marks"
        aria-label={activity.length + " of eight answered"}
      >
        {Array.from({ length: matchSize }, (_, i) => {
          const mark = activity[i];
          const item = marks[mark];
          const label =
            "Question " + (i + 1) + " · " + (item?.label ?? "Unanswered");
          return (
            <li key={i} className={mark || ""} title={label} aria-label={label}>
              {item && <item.Icon size={15} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      <span className="lane-status">{status}</span>
    </section>
  );
}

export function AnswerReview({ entries }: { entries: Entry[] }) {
  if (!entries.length) return null;
  return (
    <section className="panel content">
      <h2>Your answer review</h2>
      <ul className="match-review">
        {entries.map((e, i) => (
          <li key={i}>
            <b>{prompt(e.q)}</b>
            <span>
              {right(e)
                ? "Correct"
                : e.given === null
                  ? "Skipped"
                  : "You entered " + e.given}{" "}
              · Answer {answer(e.q)}
              {e.ms > 0 ? " · " + (e.ms / 1000).toFixed(1) + " s" : ""}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RaceRoom({
  id,
  back,
  openRace,
  openFamily,
  results,
  onFinish,
  practice,
}: {
  id: string;
  back: () => void;
  openRace: (id: string) => void;
  openFamily: (id: string) => void;
  results: () => void;
  onFinish: () => void;
  practice: PracticeActions;
}) {
  const [match, setMatch] = useState<MatchView | null>(null);
  const [now, setNow] = useState(0);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const current = useRef<MatchView | null>(null);
  const writing = useRef(false);
  const version = useRef(0);
  // Anchor the display to the fastest round trip. A delayed poll must never
  // put time back on the clock. The server still decides which answers count.
  const timing = useRef({ offset: 0, best: Infinity });
  const readTime = useCallback(
    () => performance.now() + timing.current.offset,
    [],
  );
  const apply = useCallback(
    (m: MatchView, requested: number) => {
      if (!m.clock) return;
      const prior = current.current;
      current.current = m;
      const received = performance.now();
      const latency = received - requested;
      const sample = m.clock.now - received + latency / 2;
      const last = timing.current;
      if (latency < last.best)
        timing.current = { offset: sample, best: latency };
      setNow((previous) => Math.max(previous, m.clock!.now, readTime()));
      setMatch(m);
      setOffline(false);
      if (m.mine !== prior?.mine) setTyped("");
      if (m.clock.done && !prior?.clock?.done && m.mine > 0) onFinish();
    },
    [onFinish, readTime],
  );

  const refresh = useCallback(async () => {
    if (writing.current || document.hidden) return;
    const request = ++version.current;
    const requested = performance.now();
    try {
      const m = await arenaApi<MatchView>("?race=" + id);
      if (request === version.current) apply(m, requested);
    } catch (e) {
      if (request !== version.current) return;
      if (e instanceof ArenaError && [401, 403, 404].includes(e.status)) {
        setError(
          e.status === 404 && current.current?.clock?.canCancel
            ? "This invitation is unavailable. It expired or was cancelled. Return to the arena to invite again."
            : e.message,
        );
        setMatch(null);
        current.current = null;
      } else setOffline(true);
    }
  }, [apply, id]);

  // Only poll a visible, open room. Serial requests prevent older snapshots
  // overwriting a submitted answer on slower connections.
  const ended = match?.theirScore != null;
  const closed = !!error && !match;
  useEffect(() => {
    if (ended || closed) return;
    let live = true;
    let timer: number;
    async function poll() {
      await refresh();
      if (!live) return;
      const clock = current.current?.clock;
      const delay =
        clock?.mode === "live"
          ? clock.start
            ? 900
            : 1500
          : clock?.done
            ? 6000
            : 3000;
      timer = window.setTimeout(poll, delay);
    }
    void poll();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [refresh, ended, closed]);

  const clock = match?.clock;
  const start = clock?.start;
  const duration = clock?.seconds ?? 0;
  const remaining = start
    ? Math.max(0, Math.ceil((start + duration * 1000 - now) / 1000))
    : duration;
  const before = start ? Math.max(0, Math.ceil((start - now) / 1000)) : 0;
  const running = !!start && !ended && (!clock?.done || clock.mode === "live");
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const time = readTime();
      setNow((previous) => Math.max(previous, time));
    }, 100);
    return () => clearInterval(timer);
  }, [running, readTime]);
  const needBoundaryUpdate =
    !!start &&
    !before &&
    !ended &&
    ((!clock?.done && !match?.current) || !remaining);
  useEffect(() => {
    if (!needBoundaryUpdate) return;
    const timer = window.setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [needBoundaryUpdate, refresh]);
  const playable = !!match?.current && !before && remaining > 0;
  useEffect(() => {
    if (playable) input.current?.focus({ preventScroll: true });
  }, [playable, match?.mine]);

  async function send(
    action: "ready" | "cancelRace" | "extendRace" | "raceAnswer",
    given?: number | null,
  ) {
    if (writing.current || !match) return;
    writing.current = true;
    version.current++;
    setBusy(true);
    setError("");
    try {
      const requested = performance.now();
      const m = await arenaApi<MatchView>("", {
        action,
        id,
        index: match.mine,
        given,
      });
      if (action === "cancelRace") {
        back();
        return;
      }
      apply(m, requested);
    } catch (e) {
      if (e instanceof ArenaError && (e.status === 0 || e.status >= 500))
        setOffline(true);
      else setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  async function rematch() {
    if (!match?.clock || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await startRace(
        match.peerCode,
        match.clock.mode,
        match.clock.seconds,
        match.level,
      );
      openRace(result.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the rematch.");
    } finally {
      setBusy(false);
    }
  }
  const backButton = (
    <button className="back" disabled={busy} onClick={back}>
      Back to arena
    </button>
  );
  const alerts = (
    <>
      {offline && (
        <p className="arena-error" role="status">
          Reconnecting… An active timer keeps running.{" "}
          <button className="text-btn" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      {error && (
        <p className="arena-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
  if (!match || !clock)
    return (
      <div className="narrow">
        {backButton}
        {alerts}
        {!error && !offline && <p role="status">Opening your race…</p>}
      </div>
    );
  const live = clock.mode === "live";
  const activity = match.activity;
  const myStatus = clock.done
    ? match.mine === matchSize
      ? "Finished"
      : "Time up"
    : clock.ready
      ? "Ready"
      : "Getting ready";
  const peerStatus = clock.peerDone
    ? match.theirs === matchSize
      ? "Finished"
      : "Time up"
    : clock.peerReady
      ? "Ready"
      : "Getting ready";
  const question = match.current;
  const gap = match.myScore - (activity?.peerPoints ?? 0);
  const leader =
    gap > 0
      ? "You lead by " + gap
      : gap < 0
        ? match.name + " leads by " + Math.abs(gap)
        : "Level on points";
  const remainingFraction = start
    ? Math.min(
        1,
        Math.max(0, (start + duration * 1000 - now) / (duration * 1000)),
      )
    : 1;
  const tiedOnPoints =
    ended && match.myScore === match.theirScore && match.myScore > 0;
  return (
    <div className="race-room">
      {backButton}
      <div className="date-line">
        {live ? <Radio size={17} /> : <Timer size={17} />}{" "}
        {live ? "Live race" : "Timed turns"} · {stageLabel(match.level)} ·{" "}
        {duration}s
      </div>
      <h1>You vs {match.name}</h1>
      {alerts}
      {!start && !ended && (
        <InviteClock
          now={clock.now}
          deadline={clock.inviteEnd}
          live={live}
          busy={busy}
          extend={clock.canCancel ? () => send("extendRace") : undefined}
        />
      )}
      <section className="panel race-board">
        <div
          className={
            "race-clock" +
            (running && !before && remaining <= 10 ? " urgent" : "")
          }
        >
          {ended ? <Trophy size={24} /> : <Clock3 size={24} />}
          <span>
            {ended
              ? "Final result"
              : !start
                ? "Time per player"
                : before
                  ? "Starts in"
                  : clock.done && !live
                    ? "Your turn is over"
                    : "Time left"}
          </span>
          <strong role={ended ? undefined : "timer"}>
            {ended
              ? outcome(match)
              : before
                ? before
                : clock.done && !live
                  ? "Done"
                  : formatClock(remaining)}
          </strong>
        </div>
        {running && !before && (
          <div className="race-time-track" aria-hidden="true">
            <div style={{ transform: "scaleX(" + remainingFraction + ")" }} />
          </div>
        )}
        {activity && running && !before && (
          <div className="race-leader" role="status">
            {leader}
          </div>
        )}
        {activity ? (
          <div className="race-lanes">
            <Lane
              name="You"
              points={match.myScore}
              activity={activity.mine}
              status={playable ? "On question " + (match.mine + 1) : myStatus}
            />
            <Lane
              peer
              name={match.name}
              points={activity.peerPoints}
              activity={activity.theirs}
              status={
                activity.peerQuestion
                  ? "Q" +
                    (match.theirs + 1) +
                    " · " +
                    prompt(activity.peerQuestion)
                  : peerStatus
              }
            />
          </div>
        ) : (
          <div className="turn-progress">
            <b>You · {match.myScore} correct</b>
            <span>{match.mine}/8 answered</span>
            <progress
              value={match.mine}
              max={matchSize}
              aria-label="Your progress"
            />
            <small>
              {match.name} ·{" "}
              {clock.peerDone ? "Finished" : match.theirs + "/8 answered"}
            </small>
          </div>
        )}
        {ended ? (
          <div className="race-message">
            <h2>
              You {match.myScore} – {match.theirScore} {match.name}
            </h2>
            {tiedOnPoints && (
              <p>
                You reached {match.myScore} in {secondsLabel(clock.mineAt)} and{" "}
                {match.name} in {secondsLabel(clock.theirsAt!)}.{" "}
                {clock.mineAt === clock.theirsAt
                  ? "The times were identical."
                  : "The faster time broke the tie."}
              </p>
            )}
            <p>
              {match.mine} of 8 answered.{" "}
              {matchSize - match.mine > 0
                ? matchSize - match.mine + " unanswered when time ran out."
                : ""}
            </p>
            <div className="race-actions">
              <button className="btn blue" disabled={busy} onClick={rematch}>
                <RotateCcw size={17} />
                Rematch
              </button>
              <button className="btn light" disabled={busy} onClick={results}>
                View scoreboard
              </button>
            </div>
          </div>
        ) : !start ? (
          <div className="race-message">
            <h2>
              {live
                ? clock.ready
                  ? "Waiting for " + match.name
                  : clock.peerReady
                    ? match.name + " is ready"
                    : "Ready to race?"
                : "Start when you’re ready"}
            </h2>
            <p>
              {live
                ? "Open this race on both devices and tap Ready. A shared five-second countdown starts when both players are ready. Stay here once you’re ready."
                : "Each player gets their own five-second countdown and " +
                  duration +
                  " seconds. Scores appear when both turns finish."}
            </p>
            <p>
              Eight questions. Most correct wins. If points are tied, the first
              to reach that score on their clock wins. The timer keeps running
              if you leave. Afterwards you can compare times on each question.
            </p>
            <div className="race-actions">
              {!clock.ready && (
                <button
                  className="btn blue"
                  disabled={busy}
                  onClick={() => send("ready")}
                >
                  <Flag size={17} />
                  {live ? "Ready" : "Start my turn"}
                </button>
              )}
              <Copy
                label="Copy signed-in race link"
                value={window.location.origin + "/#arena/race/" + id}
              />
            </div>
            <small>This link requires {match.name} to sign in.</small>
            {clock.canCancel && (
              <details className="other-invite">
                <summary>Need a guest link instead?</summary>
                <p>
                  Create a separate game with the same difficulty and timer.
                  Guests can join instantly without an account. This private
                  invitation stays open until cancelled or expired.
                </p>
                <button
                  className="btn light"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      const r = await arenaApi<{ id: string }>("", {
                        action: "familyCreate",
                        mode: clock.mode,
                        team: false,
                        level: match.level,
                        seconds: duration,
                        codes: [],
                        access: "instant",
                      });
                      openFamily(r.id);
                    } catch (e) {
                      setError(
                        e instanceof Error ? e.message : "Please try again.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Create separate guest game
                </button>
              </details>
            )}
            {clock.canCancel && (
              <button
                className="text-btn"
                disabled={busy}
                onClick={() => send("cancelRace")}
              >
                Cancel invitation
              </button>
            )}
            <small>
              Extra time only changes the invitation. Your playing time stays
              the same.
            </small>
          </div>
        ) : before ? (
          <div className="race-message" role="status">
            <h2>Get ready</h2>
            <p>Your first question will appear here.</p>
          </div>
        ) : playable && question ? (
          <form
            className="race-answer"
            onSubmit={(e) => {
              e.preventDefault();
              const given = parseAnswer(typed);
              if (given === null) {
                setError("Enter a number or skip this question.");
                return;
              }
              void send("raceAnswer", given);
            }}
          >
            <span>Question {match.mine + 1} of 8</span>
            <h2>{prompt(question)}</h2>
            {question.op === "root" && (
              <p>Round to the nearest whole number.</p>
            )}
            <label htmlFor="race-answer">Your answer</label>
            <div>
              <input
                id="race-answer"
                ref={input}
                autoComplete="off"
                inputMode="decimal"
                value={typed}
                readOnly={busy}
                onChange={(e) => setTyped(e.target.value)}
              />
              <button className="btn blue" disabled={busy}>
                Submit
              </button>
            </div>
            <button
              type="button"
              className="text-btn"
              disabled={busy}
              onClick={() => send("raceAnswer", null)}
            >
              Skip question
            </button>
          </form>
        ) : (
          <div className="race-message" role="status">
            <h2>
              {clock.done
                ? "Your score is in"
                : remaining
                  ? "Starting…"
                  : "Time’s up"}
            </h2>
            <p>
              {clock.done
                ? "Waiting for " +
                  match.name +
                  ". You can come back to see the result."
                : "Updating the match…"}
            </p>
          </div>
        )}
      </section>
      <MatchPractice match={match} actions={practice} />
      {match.review &&
        (match.comparison ? (
          <RaceReview
            rows={match.comparison}
            entries={match.review}
            peer={match.name}
          />
        ) : (
          <AnswerReview entries={match.review} />
        ))}
    </div>
  );
}
