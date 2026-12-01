import { Trophy, Flag, GraduationCap, Target } from "lucide-react";
import { solo, utcDay, type Session } from "../lib/maths";
import { lessonState } from "../lib/study-plan";
import { lessons } from "../lib/curriculum";
export function Journey({
  data,
  now,
  openArena,
  openLearn,
}: {
  data: Session[];
  now: number;
  openArena: () => void;
  openLearn: () => void;
}) {
  const rounds = data.filter((s) => s.mode !== "example");
  const score = rounds.reduce((n, s) => n + s.entries.filter(solo).length, 0);
  const today = rounds
    .filter((s) => s.day === utcDay(now))
    .reduce((n, s) => n + s.entries.filter(solo).length, 0);
  const mastered = lessons.filter(
    (l) => lessonState(l, data, now).completed,
  ).length;
  const returned = lessons.some((l) => lessonState(l, data, now).stage >= 2);
  const marks = [
    [Flag, "First finish", rounds.some((s) => s.complete), "Complete a round"],
    [GraduationCap, "Method maker", mastered > 0, "Pass a lesson set"],
    [Target, "Recall keeper", returned, "Pass a later recall"],
    [
      Trophy,
      "Arena debut",
      rounds.some((s) => s.mode === "duel" && s.complete),
      "Finish a friend challenge",
    ],
  ] as const;
  return (
    <section className="panel journey">
      <div className="journey-title">
        <div>
          <span className="date-line">
            <Flag size={15} /> Daily goal
          </span>
          <h2>Five from memory</h2>
        </div>
        <strong>{score * 10} XP</strong>
      </div>
      <p>
        {Math.min(today, 5)} of 5 unaided answers today. Each unaided answer in
        a round earns 10 XP.
      </p>
      <progress value={Math.min(today, 5)} max="5" aria-label="Daily goal" />
      <div className="milestone-list">
        {marks.map(([Icon, title, earned, detail]) => (
          <div className={earned ? "badge-earned" : ""} key={title}>
            <Icon size={21} />
            <span>
              <b>{title}</b>
              <small>{earned ? "Earned" : detail}</small>
            </span>
          </div>
        ))}
      </div>
      <div className="actions">
        <button className="btn blue" onClick={openArena}>
          <Trophy size={17} />
          Friends arena
        </button>
        <button className="btn light" onClick={openLearn}>
          Explore lessons
        </button>
      </div>
    </section>
  );
}
