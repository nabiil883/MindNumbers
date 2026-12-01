import { Timer, RotateCcw, Trophy } from "lucide-react";
import type { Config, Session } from "../lib/maths";
import {
  sprintLabel,
  sprintRecords,
  sprintScore,
  sprintSettings,
} from "../lib/sprints";

type Props = { history: Session[]; repeat: (cfg: Config) => void };

export function SprintComparison({
  round,
  history,
  repeat,
}: Props & { round: Session }) {
  const earlier = history.filter(
    (s) => s.id !== round.id && s.finished < round.finished,
  );
  const record = sprintRecords(earlier).get(sprintSettings(round.cfg));
  const score = sprintScore(round);
  const previous = record ? sprintScore(record.latest) : null;
  const change = previous === null ? 0 : score - previous;
  let title = "Your first sprint score";
  let note = "Repeat these settings to compare your next score.";
  if (!round.complete || !round.entries.length) {
    title = "Sprint practice";
    note = "Finish the timer with at least one marked answer to set a score.";
  } else if (record) {
    title = score > record.best ? "New personal best" : "Sprint comparison";
    note =
      change === 0
        ? "You matched your previous score."
        : Math.abs(change) +
          (Math.abs(change) === 1 ? " answer " : " answers ") +
          (change > 0 ? "above" : "below") +
          " your previous score.";
  }
  return (
    <section className="panel content sprint-report">
      <div className="example-label">
        <Timer size={16} /> {round.cfg.duration}s · Level {round.cfg.level}
      </div>
      <h2>{title}</h2>
      <p>{sprintLabel(round.cfg)} · Correct answers without a hint</p>
      <dl className="scoreboard">
        <div>
          <dt>This round</dt>
          <dd>{score}</dd>
        </div>
        <div>
          <dt>Previous</dt>
          <dd>{previous ?? "—"}</dd>
        </div>
        <div>
          <dt>Best score</dt>
          <dd>
            {round.complete && round.entries.length
              ? Math.max(score, record?.best ?? 0)
              : (record?.best ?? "—")}
          </dd>
        </div>
      </dl>
      <p>{note}</p>
      <button className="btn light" onClick={() => repeat(round.cfg)}>
        <RotateCcw size={15} />{" "}
        {round.cfg.scale ? "Repeat this sprint" : "Try current question ranges"}
      </button>
    </section>
  );
}

export function SprintHistory({
  history,
  repeat,
  setup,
}: Props & { setup: () => void }) {
  const records = [...sprintRecords(history).values()].sort(
    (a, b) => b.latest.finished - a.latest.finished,
  );
  return (
    <section className="panel content sprint-history">
      <div className="card-title">
        <Trophy size={19} />
        <h2>Sprint records</h2>
      </div>
      <p>
        Compare unaided correct answers at the same level, time limit and mix of
        operations.
      </p>
      {records.length ? (
        records.map(({ latest, best, rounds }) => (
          <div className="sprint-record" key={sprintSettings(latest.cfg)}>
            <div>
              <strong>{sprintLabel(latest.cfg)}</strong>
              <small>
                {latest.cfg.duration}s · Level {latest.cfg.level}
                {!latest.cfg.scale ? " · Earlier question ranges" : ""} ·{" "}
                {rounds} {rounds === 1 ? "sprint" : "sprints"}
              </small>
            </div>
            <div className="score-pair">
              <span>
                Latest <b>{sprintScore(latest)}</b>
              </span>
              <span>
                Best <b>{best}</b>
              </span>
            </div>
            <button
              className="btn light"
              onClick={() => repeat(latest.cfg)}
              aria-label={
                "Repeat " +
                sprintLabel(latest.cfg) +
                ", " +
                latest.cfg.duration +
                " seconds, level " +
                latest.cfg.level
              }
            >
              Repeat
            </button>
          </div>
        ))
      ) : (
        <button className="btn light" onClick={setup}>
          <Timer size={16} /> Set up your first sprint
        </button>
      )}
    </section>
  );
}
