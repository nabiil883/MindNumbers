import { levels, seeded, answer, type Problem, type Entry } from "./maths";
import type { RaceMark } from "./arena-model";
export const capacity = 11,
  day = 86400000,
  quarter = 900000;
export const animals = [
  "🦊 Fox",
  "🐼 Panda",
  "🐯 Tiger",
  "🐨 Koala",
  "🐸 Frog",
  "🐧 Penguin",
  "🦁 Lion",
  "🐰 Rabbit",
  "🐬 Dolphin",
  "🐢 Turtle",
  "🦉 Owl",
];
export const difficulty = [
  "Little stars · up to 10",
  "Explorers · up to 20",
  ...levels,
];
export const modes = {
  live: "Live together",
  timed: "Timed turns",
  classic: "Relaxed play",
};
export const accessOptions = {
  instant: "Join instantly",
  approval: "Ask me first",
  closed: "Close guest entry",
} as const;
export type Access = keyof typeof accessOptions;
export const cleanNickname = (s: string) =>
  s.normalize("NFC").trim().replace(/ +/g, " ");
export const validNickname = (s: string) =>
  !s ||
  (s.length <= 20 && /^[\p{L}\p{M}\p{N} '’-]+$/u.test(s) && /\p{L}/u.test(s));
export const sides = [0, 1] as const;
export type Side = (typeof sides)[number];
export type TeamNames = [string, string];
export const defaultTeams: TeamNames = ["Suns", "Moons"];
export function validTeams(names: TeamNames) {
  return (
    names.every((n) => !!n && validNickname(n)) &&
    names[0].toLowerCase() !== names[1].toLowerCase()
  );
}
export function gameName(game: Settings) {
  return game.teams ? "Team up" : game.team ? "Star Safari" : "Family race";
}
export function teamsFilled(players: { side?: Side | null }[]) {
  return (
    players.every((p) => p.side != null) &&
    sides.every((s) => players.some((p) => p.side === s))
  );
}
export type Settings = {
  teams?: TeamNames;
  mode: keyof typeof modes;
  team: boolean;
  level: number;
  seconds: number;
};
export type Card = Settings & {
  id: string;
  now: number;
  created: number;
  deadline: number;
  phase: "lobby" | "playing" | "finished";
  count: number;
  host: boolean;
  access: Access;
  mineDone: boolean;
};
export type Seat = {
  side: Side | null;
  captain: boolean;
  id: string;
  animal: number;
  name: string;
  nickname: string;
  level: number;
  ready: boolean;
  done: boolean;
  score: number | null;
  marks: RaceMark[];
  count: number;
  rank: number | null;
  pending: boolean;
  guest: boolean;
  question: Problem | null;
};
export type FamilyView = Card & {
  waitingApproval: boolean;
  standings: { totals: [number, number]; leader: Side | null } | null;
  me: string;
  players: Seat[];
  start: number;
  end: number;
  current: Problem | null;
  review: Entry[] | null;
  pending: boolean;
  canJoin: boolean;
  revision: number;
  last: Entry | null;
  questionList: Problem[] | null;
};
export function clockText(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000)),
    pad = (x: number) => String(x).padStart(2, "0");
  return (
    (s >= 86400 ? Math.floor(s / 86400) + "d " : "") +
    (s >= 3600 ? pad(Math.floor(s / 3600) % 24) + ":" : "") +
    pad(Math.floor(s / 60) % 60) +
    ":" +
    pad(s % 60)
  );
}
export function littleDeck(level: number, seed: string) {
  const rng = seeded(seed),
    out: Problem[] = [],
    limit = level === -1 ? 10 : 20;
  while (out.length < 8) {
    const total = 2 + Math.floor(rng() * (limit - 1)),
      part = 1 + Math.floor(rng() * (total - 1));
    const q: Problem =
      out.length % 2
        ? { op: "sub", a: total, b: part }
        : { op: "add", a: total - part, b: part };
    if (!out.some((x) => x.a === q.a && x.b === q.b && x.op === q.op))
      out.push(q);
  }
  return out;
}
export function choices(q: Problem, level: number) {
  const n = answer(q),
    max = level === -1 ? 10 : 20,
    rng = seeded(JSON.stringify(q));
  const pool = [n - 1, n + 1, n - 2, n + 2, n - 3, n + 3].filter(
    (x) => x >= 0 && x <= max,
  );
  const values = [n];
  while (values.length < 3)
    values.push(...pool.splice(Math.floor(rng() * pool.length), 1));
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}
