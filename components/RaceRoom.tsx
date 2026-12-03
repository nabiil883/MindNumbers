"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Clock3,
  Flag,
  Minus,
  Radio,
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
import { arenaApi } from "../lib/arena-client";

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
  onFinish,
}: {
  id: string;
  back: () => void;
  onFinish: () => void;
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
  const syncTime = useRef(0);
  const apply = useCallback(
    (m: MatchView) => {
      if (!m.clock) return;
      const prior = current.current;
      current.current = m;
      syncTime.current = performance.now();
      setNow(m.clock.now);
      setMatch(m);
      setOffline(false);
      if (m.mine !== prior?.mine) setTyped("");
      if (m.clock.done && !prior?.clock?.done && m.mine > 0) onFinish();
    },
    [onFinish],
  );

  const refresh = useCallback(async () => {
    if (writing.current || document.hidden) return;
    const request = ++version.current;
    try {
      const m = await arenaApi<MatchView>("?race=" + id);
      if (request === version.current) apply(m);
    } catch (e) {
      if (request !== version.current) return;
      if (
        e instanceof Error &&
        e.message.includes("invitation was cancelled")
      ) {
        setError(e.message);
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
      const server = current.current?.clock?.now;
      if (server) setNow(server + performance.now() - syncTime.current);
    }, 100);
    return () => clearInterval(timer);
  }, [running]);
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
    action: "ready" | "cancelRace" | "raceAnswer",
    given?: number | null,
  ) {
    if (writing.current || !match) return;
    writing.current = true;
    version.current++;
    setBusy(true);
    setError("");
    try {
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
      apply(m);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      writing.current = false;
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
          Reconnecting… The clock keeps running.{" "}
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
                Time to the tying score · You {secondsLabel(clock.mineAt)} ·{" "}
                {match.name} {secondsLabel(clock.theirsAt!)}
              </p>
            )}
            <p>
              {match.mine} of 8 answered.{" "}
              {matchSize - match.mine > 0
                ? matchSize - match.mine + " unanswered when time ran out."
                : ""}
            </p>
            <button className="btn blue" onClick={back}>
              View scoreboard
            </button>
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
              if you leave.
            </p>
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
              {live
                ? "Unstarted invitations expire after 15 minutes."
                : "Start your turn within seven days."}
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
      {match.review && <AnswerReview entries={match.review} />}
    </div>
  );
}
