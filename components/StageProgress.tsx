import { levels, solo, type Session } from "../lib/maths";
import {
  entriesAt,
  promotionEvidence,
  stageLabel,
  type StageChange,
} from "../lib/progression";
import { seconds, pace, type Plan } from "../lib/study-plan";
import { GraduationCap } from "lucide-react";
export function StageProgress({
  history,
  changes,
  level,
  place,
  plan,
  next,
}: {
  history: Session[];
  changes: StageChange[];
  level: number;
  place: () => void;
  plan: Plan;
  next: () => void;
}) {
  const evidence = promotionEvidence(history, level);
  return (
    <section className="panel content stage-progress">
      <div className="stage-progress-head">
        <div>
          <span className="example-label">
            <GraduationCap size={16} />
            Your practice level
          </span>
          <h2>{stageLabel(level)}</h2>
        </div>
        <button className="btn light" onClick={place}>
          {changes.some((c) => c.reason === "placed")
            ? "Retake placement"
            : "Take placement check"}
        </button>
      </div>
      <p>
        {level < 6
          ? "To earn a move-up recommendation, finish two mixed rounds of at least five questions each with 90% unaided accuracy in each. Across both rounds, answer at least 12 different questions and solve " +
            evidence.requiredOps +
            " different operations unaided."
          : "At Expert, keep practising unfamiliar examples and compare your pace on matching drills."}
      </p>
      {level < 6 && (
        <p className="stage-evidence">
          <b>{evidence.rounds}/2</b> completed mixed rounds sampled ·{" "}
          <b>
            {evidence.correct}/{evidence.total}
          </b>{" "}
          unaided correct ·{" "}
          <b>
            {evidence.coverage}/{evidence.requiredOps}
          </b>{" "}
          operations covered
        </p>
      )}
      <div className="stage-table-wrap">
        <table className="stage-table">
          <caption>All marked answers by stage</caption>
          <thead>
            <tr>
              <th>Stage</th>
              <th>Questions</th>
              <th>Unaided correct</th>
              <th>Median pace</th>
            </tr>
          </thead>
          <tbody>
            {levels.map((name, i) => {
              const entries = history.flatMap((s) => entriesAt(s, i + 1));
              return (
                <tr key={name} className={i + 1 === level ? "here" : ""}>
                  <th>
                    {i + 1} · {name}
                  </th>
                  <td>{entries.length}</td>
                  <td>
                    {entries.length
                      ? entries.filter(solo).length + "/" + entries.length
                      : "—"}
                  </td>
                  <td>{seconds(pace(entries))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <details className="level-history">
        <summary>Level changes ({changes.length})</summary>
        {changes.length ? (
          <ol>
            {changes.map((c) => (
              <li key={c.id}>
                <strong>{stageLabel(c.level)}</strong>
                <span>
                  {c.reason === "placed"
                    ? "Placement result"
                    : c.reason === "promoted"
                      ? "Accepted move up"
                      : "Selected manually"}{" "}
                  ·{" "}
                  {new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Europe/London",
                  }).format(c.at)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p>
            Your first placement result or level selection will appear here.
          </p>
        )}
      </details>
      <div className="progress-next">
        <div>
          <small>Recommended next</small>
          <strong>{plan.title}</strong>
        </div>
        <button className="btn blue" onClick={next}>
          {plan.action}
        </button>
      </div>
    </section>
  );
}
