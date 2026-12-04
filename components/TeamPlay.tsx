"use client";
import { useState } from "react";
import { Sun, MoonStar, Crown, Check, Trophy } from "lucide-react";
import {
  cleanNickname,
  sides,
  validTeams,
  type FamilyView,
  type Side,
  type TeamNames,
} from "../lib/family";
import { displayPlayer } from "./InviteTools";

type Controls = {
  v: FamilyView;
  busy: boolean;
  send: (a: string, e?: object) => Promise<boolean>;
};
function Emblem({ side }: { side: Side }) {
  const Icon = side === 0 ? Sun : MoonStar;
  return <Icon aria-hidden="true" strokeWidth={2.4} />;
}
function Rename({
  names,
  busy,
  send,
}: { names: TeamNames } & Pick<Controls, "send" | "busy">) {
  const [draft, set] = useState(names);
  const next: TeamNames = [cleanNickname(draft[0]), cleanNickname(draft[1])];
  const valid = validTeams(next);
  return (
    <form
      className="team-edit"
      onSubmit={async (e) => {
        e.preventDefault();
        const panel = e.currentTarget.closest("details");
        if (valid && (await send("familyTeamNames", { teams: next })) && panel)
          panel.open = false;
      }}
    >
      <div className="fam-fields">
        {sides.map((s) => (
          <label className="fam-field" key={s}>
            {s === 0 ? "Sun team name" : "Moon team name"}
            <input
              maxLength={20}
              required
              autoComplete="off"
              value={draft[s]}
              onChange={(e) =>
                set(
                  s === 0
                    ? [e.target.value, draft[1]]
                    : [draft[0], e.target.value],
                )
              }
            />
          </label>
        ))}
      </div>
      {!valid && (
        <small role="alert">
          Use two different names with at least one letter. Keep each to 20
          characters. Spaces, numbers, apostrophes and hyphens are fine.
        </small>
      )}
      <button className="btn light" disabled={!valid || busy}>
        Save team names
      </button>
    </form>
  );
}
export function ChooseTeams({ v, busy, send }: Controls) {
  const names = v.teams;
  if (!names) return null;
  const me = v.players.find((p) => p.id === v.me)!;
  const waiting = v.players.filter((p) => !p.pending && p.side === null);
  return (
    <section className="panel content fam-stack team-pick">
      <h2>Choose your team</h2>
      <p>
        Pick a side and play at your own level. Each correct answer earns a
        star. The team with the most stars per player wins.
      </p>
      <div className="team-pair">
        {sides.map((s) => {
          const players = v.players.filter((p) => p.side === s);
          const mine = me.side === s;
          return (
            <div
              className={"team-side side-" + s + (mine ? " selected" : "")}
              key={s}
            >
              <div className="team-title">
                <Emblem side={s} />
                <b>{names[s]}</b>
              </div>
              <small>
                {players.length} {players.length === 1 ? "player" : "players"}
              </small>
              <button
                className="team-join"
                aria-label={"Join " + names[s]}
                aria-pressed={mine}
                disabled={busy || mine}
                onClick={() => send("familySide", { side: s })}
              >
                {mine ? (
                  <>
                    <Check size={18} /> Your team
                  </>
                ) : (
                  "Join " + names[s]
                )}
              </button>
              {!players.length && <small>Be the first to join!</small>}
              {[...players]
                .sort((a, b) => Number(b.captain) - Number(a.captain))
                .map((p) => (
                  <div className="team-member" key={p.id}>
                    {displayPlayer(p)}
                    {p.id === v.me ? " (you)" : ""}
                    {p.captain && (
                      <strong>
                        <Crown size={15} /> Captain
                      </strong>
                    )}
                  </div>
                ))}
            </div>
          );
        })}
      </div>
      <small role="status">
        {waiting.length
          ? "Still choosing · " + waiting.map(displayPlayer).join(", ")
          : sides.some((s) => !v.players.some((p) => p.side === s))
            ? "Each team needs at least one player."
            : "Both teams have players."}{" "}
        You can switch until the game starts.
        {v.mode === "live" ? " Tap ready again after switching." : ""}
      </small>
      {v.host && (
        <details className="team-controls">
          <summary>Team names and captains</summary>
          <p>
            Give each side a nickname the children will recognise. Everyone in
            the room can see it.
          </p>
          <Rename
            key={JSON.stringify(names)}
            names={names}
            busy={busy}
            send={send}
          />
          <h3>Choose captains</h3>
          <p>
            Captains can start the game. Only you can manage invitations and
            players. Choose a captain once they’ve joined that side. Switching
            sides clears their captain role.
          </p>
          <div className="fam-fields">
            {sides.map((s) => {
              const players = v.players.filter((p) => p.side === s);
              return (
                <label key={s} className="fam-field">
                  {names[s]} captain
                  <select
                    disabled={busy || !players.length}
                    value={players.find((p) => p.captain)?.id ?? ""}
                    onChange={(e) =>
                      send("familyCaptain", {
                        side: s,
                        seat: e.target.value || null,
                      })
                    }
                  >
                    <option value="">
                      {players.length ? "No captain" : "Waiting for players"}
                    </option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {displayPlayer(p)}
                        {p.id === v.me ? " (you)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
        </details>
      )}
    </section>
  );
}
export function TeamBoard({ v }: { v: FamilyView }) {
  const names = v.teams;
  if (!names) return null;
  const final = v.phase === "finished",
    stats = v.standings,
    mine = v.players.find((p) => p.id === v.me)?.side;
  const title = !stats
    ? "Scores appear when everyone finishes"
    : stats.leader === null
      ? final
        ? "It’s a draw!"
        : "Teams are level"
      : names[stats.leader] + (final ? " win!" : " in front");
  return (
    <section className="team-board" aria-label="Team scores">
      <h2 role="status">
        {final && <Trophy size={22} />}
        {title}
      </h2>
      <div className="team-pair">
        {sides.map((s) => {
          const players = v.players.filter((p) => p.side === s);
          const stars = stats?.totals[s] ?? 0,
            avg = stars / players.length;
          return (
            <div
              key={s}
              className={
                "team-side side-" + s + (mine === s ? " selected" : "")
              }
            >
              <div className="team-title">
                <Emblem side={s} />
                <b>{names[s]}</b>
              </div>
              <small>
                {mine === s ? "Your team · " : ""}
                {players.length} {players.length === 1 ? "player" : "players"}
              </small>
              {stats ? (
                <>
                  <b className="team-value">{Number(avg.toFixed(2))} / 8</b>
                  <div className="team-meter" aria-hidden="true">
                    <i style={{ width: (avg / 8) * 100 + "%" }} />
                  </div>
                  <small>
                    {stars} ★ ÷ {players.length}{" "}
                    {players.length === 1 ? "player" : "players"}
                  </small>
                </>
              ) : (
                <b>{players.filter((p) => p.done).length} finished</b>
              )}
            </div>
          );
        })}
      </div>
      {stats && (
        <small>
          Stars per player · Each person can earn up to 8. Equal averages share
          the win.
        </small>
      )}
    </section>
  );
}
