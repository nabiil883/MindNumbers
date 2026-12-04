import { dailyConfig, deck, type Problem, type Entry } from "./maths";
export const matchSize = 8;
export function matchDeck(level: number, seed: string): Problem[] {
  return deck(dailyConfig(level), matchSize, seed);
}
export type Friend = {
  code: string;
  name: string;
  status: "friend" | "received" | "sent";
};
export const raceSeconds = [30, 60, 120] as const;
export type RaceMode = "live" | "timed";
export type RaceMark = "correct" | "miss" | "skip";
export type RaceClock = {
  mode: RaceMode;
  seconds: number;
  now: number;
  start: number | null;
  ready: boolean;
  peerReady: boolean;
  done: boolean;
  peerDone: boolean;
  canCancel: boolean;
  inviteEnd: number;
  mineAt: number;
  theirsAt: number | null;
};
export type MatchSummary = {
  id: string;
  name: string;
  peerCode: string;
  level: number;
  created: number;
  mine: number;
  theirs: number;
  myScore: number;
  theirScore: number | null;
  clock?: RaceClock;
};
export type ArenaState = {
  families?: import("./family").Card[];
  profile: { code: string; name: string } | null;
  friends: Friend[];
  matches: MatchSummary[];
};
export type RaceComparison = {
  question: Problem;
  peer: { mark: RaceMark; ms: number } | null;
};
export type MatchView = MatchSummary & {
  comparison?: RaceComparison[];
  current: Problem | null;
  review: Entry[] | null;
  activity?: {
    mine: RaceMark[];
    theirs: RaceMark[];
    peerQuestion: Problem | null;
    peerPoints: number;
  };
};
export function outcome(m: MatchSummary) {
  if (m.theirScore === null) return "In play";
  const difference = m.myScore - m.theirScore;
  if (difference) return difference > 0 ? "You won" : "Friend won";
  // Equal points go to the player who reached that score first on their clock.
  if (
    m.clock &&
    m.myScore &&
    m.clock.theirsAt !== null &&
    m.clock.mineAt !== m.clock.theirsAt
  )
    return m.clock.mineAt < m.clock.theirsAt ? "You won" : "Friend won";
  return "Draw";
}
