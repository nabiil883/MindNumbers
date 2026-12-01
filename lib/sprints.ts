import { solo, operations, type Config, type Session } from "./maths";

export const sprintScore = (s: Session) => s.entries.filter(solo).length;

export function sprintSettings(cfg: Config) {
  return [cfg.scale ?? 1, cfg.duration, cfg.level, ...[...cfg.ops].sort()].join(
    "/",
  );
}

export function sprintLabel(cfg: Config) {
  return cfg.ops.map((op) => operations[op]).join(" + ");
}

type SprintRecord = {
  latest: Session;
  best: number;
  rounds: number;
};

export function sprintRecords(history: Session[]) {
  const records = new Map<string, SprintRecord>();
  for (const s of history) {
    if (s.mode !== "sprint" || !s.complete || !s.entries.length) continue;
    const key = sprintSettings(s.cfg);
    const old = records.get(key);
    records.set(key, {
      latest: old && old.latest.finished > s.finished ? old.latest : s,
      best: Math.max(old?.best ?? 0, sprintScore(s)),
      rounds: (old?.rounds ?? 0) + 1,
    });
  }
  return records;
}
