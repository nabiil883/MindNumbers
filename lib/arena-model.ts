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
};
export type ArenaState = {
  profile: { code: string; name: string } | null;
  friends: Friend[];
  matches: MatchSummary[];
};
export type MatchView = MatchSummary & {
  current: Problem | null;
  review: Entry[] | null;
};
export const outcome = (m: MatchSummary) =>
  m.theirScore === null
    ? "In play"
    : m.myScore === m.theirScore
      ? "Draw"
      : m.myScore > m.theirScore
        ? "You won"
        : "Friend won";
