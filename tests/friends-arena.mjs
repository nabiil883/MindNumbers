import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { build } from "esbuild";
import { Miniflare } from "miniflare";
const result = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `import * as arena from "./app/api/arena/route";import * as learn from "./app/api/learning/route";import * as practice from "./app/api/practice/route";export default {fetch(req){const routes={"/arena":arena,"/journal":learn,"/practice":practice};return routes[new URL(req.url).pathname][req.method](req)}}`,
  },
  bundle: true,
  platform: "browser",
  format: "esm",
  external: ["cloudflare:workers"],
  write: false,
});
const worker = new Miniflare({
  modules: true,
  script: result.outputFiles[0].text,
  compatibilityDate: "2026-05-15",
  d1Databases: ["DB"],
  cf: false,
});
async function call(user, path, body, extra = {}) {
  const headers = { "content-type": "application/json", ...extra };
  if (user) headers["oai-authenticated-user-id"] = user;
  const r = await worker.dispatchFetch("http://fixture.local" + path, {
    headers,
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  return [r.status, await r.json()];
}
async function ok(user, path, body) {
  const [status, data] = await call(user, path, body);
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}
function solve({ op, a, b }) {
  switch (op) {
    case "add":
      return a + b;
    case "sub":
      return a - b;
    case "mul":
      return a * b;
    case "div":
      return a / b;
    case "pct":
      return (a * b) / 100;
    case "sq":
      return a * a;
    case "root":
      return Math.round(Math.sqrt(a));
  }
}
try {
  const db = await worker.getD1Database("DB");
  for (const f of (await fs.readdir("drizzle"))
    .filter((p) => p.endsWith(".sql"))
    .sort())
    for (const sql of (await fs.readFile("drizzle/" + f, "utf8")).split(
      "--> statement-breakpoint",
    ))
      await db.prepare(sql.trim()).run();
  assert.equal((await call("", "/arena"))[0], 401);
  const users = ["player-a", "player-b", "unrelated"];
  for (const u of users) await ok(u, "/arena", { action: "profile", name: u });
  const [a, b] = await Promise.all(
    users.slice(0, 2).map((u) => ok(u, "/arena")),
  );
  assert.notEqual(a.profile.code, b.profile.code);
  const request = { action: "request", code: b.profile.code };
  await ok(users[0], "/arena", request);
  await ok(users[0], "/arena", request);
  assert.equal((await ok(users[1], "/arena")).friends[0].status, "received");
  const match = {
    action: "create",
    id: crypto.randomUUID(),
    code: b.profile.code,
    level: 6,
  };
  assert.equal((await call(users[0], "/arena", match))[0], 409);
  assert.equal(
    (
      await call(users[0], "/arena", {
        action: "friend",
        choice: "accept",
        code: b.profile.code,
      })
    )[0],
    409,
  );
  await ok(users[1], "/arena", {
    action: "friend",
    choice: "accept",
    code: a.profile.code,
  });
  assert.equal((await ok(users[0], "/arena")).friends.length, 1);
  await ok(users[0], "/arena", match);
  await ok(users[0], "/arena", match);
  assert.equal(
    (await call(users[0], "/arena", { ...match, id: crypto.randomUUID() }))[0],
    409,
  );
  const path = "/arena?match=" + match.id;
  assert.equal((await call(users[2], path))[0], 404);
  assert.deepEqual((await ok(users[2], "/arena")).matches, []);
  const deck = [];
  for (const [side, u] of users.slice(0, 2).entries()) {
    for (let i = 0; i < 8; i++) {
      const m = await ok(u, path);
      assert.equal(m.mine, i);
      assert.equal(m.theirScore, null);
      if (side === 0) deck.push(m.current);
      else assert.deepEqual(m.current, deck[i]);
      const value = side === 1 && i === 3 ? null : solve(m.current);
      const action = { action: "answer", id: match.id, index: i, given: value };
      const next = await ok(u, "/arena", action);
      assert.equal(next.mine, i + 1);
      const retry = await ok(u, "/arena", action);
      assert.equal(retry.mine, i + 1);
    }
    const history = await ok(u, "/practice");
    assert.equal(history.sessions.length, 1);
    assert.equal(history.sessions[0].mode, "duel");
  }
  const won = await ok(users[0], path);
  assert.equal(won.myScore, 8);
  assert.equal(won.theirScore, 7);
  assert.equal(won.review.length, 8);
  const rematch = { ...match, id: crypto.randomUUID(), level: 1 };
  await ok(users[0], "/arena", rematch);
  for (const u of users.slice(0, 2))
    for (let i = 0; i < 8; i++)
      await ok(u, "/arena", {
        action: "answer",
        id: rematch.id,
        index: i,
        given: null,
      });
  const draw = await ok(users[0], "/arena?match=" + rematch.id);
  assert.equal(draw.myScore, draw.theirScore);
  await ok(users[0], "/journal", {
    action: "save",
    id: "bridge",
    field: "pick",
    value: 0,
  });
  await ok(users[0], "/journal", {
    id: "bridge",
    field: "note",
    value: "I moved four units across.",
  });
  assert.deepEqual(await ok(users[0], "/journal?lesson=bridge"), {
    pick: 0,
    note: "I moved four units across.",
  });
  assert.deepEqual(await ok(users[1], "/journal?lesson=bridge"), {
    pick: null,
    note: "",
  });
  assert.equal(
    (
      await call(users[1], "/journal?lesson=bridge", undefined, {
        "x-number-studio-account": "old-tab",
      })
    )[0],
    401,
  );
  assert.equal(
    (await call("", "/journal", { id: "bridge", field: "pick", value: 1 }))[0],
    401,
  );
  const [alice, bob, other] = users;
  const newRace = (mode, seconds = 30) => ({
    action: "createRace",
    id: crypto.randomUUID(),
    code: b.profile.code,
    level: 1,
    mode,
    seconds,
  });
  const read = (u, id) => ok(u, "/arena?race=" + id);
  const ready = (u, id) => ok(u, "/arena", { action: "ready", id });
  const submit = (u, id, index, given) =>
    ok(u, "/arena", { action: "raceAnswer", id, index, given });
  const live = newRace("live");
  assert.equal((await call(other, "/arena", live))[0], 409);
  assert.equal((await call(alice, "/arena", { ...live, seconds: 4 }))[0], 400);
  const [invite, duplicate] = await Promise.all([
    ok(alice, "/arena", live),
    ok(alice, "/arena", newRace("live")),
  ]);
  assert.equal(invite.id, duplicate.id);
  const id = invite.id;
  assert.equal((await call(other, "/arena?race=" + id))[0], 404);
  assert.equal((await call(other, "/arena", { action: "ready", id }))[0], 404);
  assert.equal((await ready(alice, id)).clock.start, null);
  assert.equal((await read(bob, id)).clock.peerReady, true);
  const countdown = await ready(bob, id);
  assert.equal(countdown.current, null);
  assert.ok(countdown.clock.start > countdown.clock.now);
  assert.equal((await ready(alice, id)).clock.start, countdown.clock.start);
  assert.equal(
    (
      await call(alice, "/arena", {
        action: "raceAnswer",
        id,
        index: 0,
        given: 1,
      })
    )[0],
    409,
  );
  assert.equal(
    (await call(bob, "/arena", { action: "cancelRace", id }))[0],
    409,
  );
  // Move the fixture clocks instead of sleeping through the countdown and deadline.
  async function shift(id, offset) {
    await db
      .prepare(
        "UPDATE arena_races SET first_start=first_start-?,second_start=second_start-? WHERE id=?",
      )
      .bind(offset, offset, id)
      .run();
  }
  await shift(id, 6500);
  const first = await read(alice, id);
  assert.deepEqual(first.current, (await read(bob, id)).current);
  const a1 = await submit(alice, id, 0, solve(first.current));
  assert.equal((await submit(alice, id, 0, solve(first.current))).mine, 1);
  const b1 = await read(bob, id);
  assert.deepEqual(b1.activity.theirs, ["correct"]);
  assert.deepEqual(b1.activity.peerQuestion, a1.current);
  assert.equal(b1.activity.peerPoints, 1);
  assert.equal(b1.review, null);
  assert.equal(b1.comparison, undefined);
  await submit(bob, id, 0, null);
  assert.deepEqual((await read(alice, id)).activity.theirs, ["skip"]);
  await shift(id, 31000);
  const expired = await submit(alice, id, 1, solve(a1.current));
  assert.equal(expired.mine, 1);
  assert.equal(expired.current, null);
  assert.equal(expired.theirScore, 0);
  assert.equal(expired.myScore, 1);
  assert.equal(expired.comparison.length, 8);
  assert.equal(expired.comparison[0].peer.mark, "skip");
  assert.equal(expired.comparison[1].peer, null);
  assert.equal((await read(bob, id)).theirScore, 1);
  for (const u of [alice, bob]) {
    const saved = (await ok(u, "/practice")).sessions.filter(
      (s) => s.id === id,
    );
    assert.equal(saved.length, 1);
    assert.equal(saved[0].elapsed, 30000);
    assert.equal(saved[0].entries.length, 1);
    assert.ok(saved[0].entries[0].ms > 0);
  }
  const again = await ok(alice, "/arena", newRace("live", 120));
  await ok(bob, "/arena", { action: "cancelRace", id: again.id });
  assert.equal((await call(alice, "/arena?race=" + again.id))[0], 404);
  const simultaneous = await ok(alice, "/arena", newRace("live", 60));
  await Promise.all([
    ready(alice, simultaneous.id),
    ready(bob, simultaneous.id),
  ]);
  const starts = await Promise.all([
    read(alice, simultaneous.id),
    read(bob, simultaneous.id),
  ]);
  assert.ok(starts[0].clock.start);
  assert.equal(starts[0].clock.start, starts[1].clock.start);
  const timed = await ok(alice, "/arena", newRace("timed", 60));
  await ready(alice, timed.id);
  await shift(timed.id, 6500);
  for (let i = 0; i < 8; i++) {
    const m = await read(alice, timed.id);
    await submit(alice, timed.id, i, solve(m.current));
  }
  const sealed = await read(bob, timed.id);
  assert.equal(sealed.clock.start, null);
  assert.equal(sealed.clock.peerDone, true);
  assert.equal(sealed.theirScore, null);
  assert.equal(sealed.activity, undefined);
  assert.equal(sealed.review, null);
  assert.equal(sealed.comparison, undefined);
  await ready(bob, timed.id);
  await shift(timed.id, 9000);
  for (let i = 0; i < 8; i++) {
    const m = await read(bob, timed.id);
    await submit(bob, timed.id, i, solve(m.current));
  }
  const final = await read(bob, timed.id);
  assert.equal(final.theirScore, 8);
  assert.equal(final.myScore, 8);
  assert.equal(final.review.length, 8);
  assert.deepEqual(
    final.comparison.map((r) => r.question),
    final.review.map((e) => e.q),
  );
  assert.deepEqual(Object.keys(final.comparison[0].peer).sort(), [
    "mark",
    "ms",
  ]);
  assert.equal(final.comparison[0].peer.mark, "correct");
  assert.ok(final.clock.mineAt > final.clock.theirsAt);
  console.log(
    "Passed shared starts, live updates, deadlines, retries, cancellation, separate timed turns, sealed scores and timed history.",
  );
  console.log(
    "Passed two-player requests, acceptance, duplicate submissions, identical Expert questions, private scores, win, draw, rematch, isolated histories, and saved lesson notes.",
  );
  // Invitations use a separate deadline and preserve ready status.
  assert.equal(
    (
      await call(alice, "/arena", { action: "extendRace", id: simultaneous.id })
    )[0],
    409,
  );
  await shift(simultaneous.id, 70000);
  const oldInvite = (await ok(alice, "/arena", newRace("live"))).id;
  const initial = (await ready(alice, oldInvite)).clock;
  const extension = { action: "extendRace", id: oldInvite };
  assert.equal((await call(other, "/arena", extension))[0], 404);
  const extended = (await ok(bob, "/arena", extension)).clock;
  assert.equal(extended.inviteEnd, initial.inviteEnd + 900000);
  assert.equal(extended.peerReady, true);
  assert.equal(extended.seconds, initial.seconds);
  await db
    .prepare("UPDATE arena_races SET created=created-910000 WHERE id=?")
    .bind(oldInvite)
    .run();
  assert.ok((await read(alice, oldInvite)).clock.inviteEnd > Date.now());
  await db
    .prepare("UPDATE arena_races SET created=created-910000 WHERE id=?")
    .bind(oldInvite)
    .run();
  assert.equal((await call(alice, "/arena", extension))[0], 409);
  assert.equal((await call(bob, "/arena?race=" + oldInvite))[0], 404);
  const family = (mode, team = true, codes = [b.profile.code]) =>
    ok(alice, "/arena", {
      action: "familyCreate",
      mode,
      team,
      level: 1,
      seconds: 60,
      codes,
    });
  let room = (await family("live")).id;
  const guests = Array.from({ length: 10 }, () => crypto.randomUUID());
  const sendFamily = (u, action, extra = {}) =>
    call(
      typeof u === "number" ? "" : u,
      "/arena",
      { action, id: room, ...extra },
      typeof u === "number" ? { "x-family-seat": guests[u] } : {},
    );
  const play = async (...args) => {
    const [status, data] = await sendFamily(...args);
    assert.equal(status, 200, JSON.stringify(data));
    return data;
  };
  const see = (u) => play(u, "familyView");
  const original = room;
  room = (
    await ok(alice, "/arena", {
      action: "familyCreate",
      mode: "live",
      codes: [],
      team: true,
      seconds: 120,
      level: 1,
      access: "instant",
    })
  ).id;
  assert.equal((await see(0)).access, "instant");
  const instant = await play(0, "familyJoin", { nickname: "  Blue   Sky  " });
  assert.equal(instant.pending, false);
  assert.equal(instant.players[1].nickname, "Blue Sky");
  assert.equal(instant.players[0].name, "");
  assert.equal(
    (await sendFamily(1, "familyJoin", { nickname: "blue sky" }))[0],
    409,
  );
  assert.equal(
    (await sendFamily(1, "familyJoin", { nickname: "1234567890" }))[0],
    400,
  );
  assert.equal(
    (await sendFamily(1, "familyJoin", { nickname: "a".repeat(21) }))[0],
    400,
  );
  await play(alice, "familyNickname", { nickname: "Coach" });
  await play(0, "familyNickname", { nickname: "نور" });
  assert.deepEqual(
    (await see(0)).players.map((x) => x.nickname),
    ["Coach", "نور"],
  );
  assert.equal((await ok(alice, "/arena")).profile.name, a.profile.name);
  assert.equal(
    (await sendFamily(0, "familyAccess", { access: "instant" }))[0],
    403,
  );
  await play(alice, "familyAccess", { access: "closed" });
  assert.equal((await see(1)).canJoin, false);
  assert.equal((await sendFamily(1, "familyJoin"))[0], 409);
  assert.equal((await see(0)).me, instant.me);
  await play(alice, "familyAccess", { access: "approval" });
  const waitingGuest = await play(1, "familyJoin");
  assert.ok(waitingGuest.pending);
  assert.equal(waitingGuest.players.length, 1);
  await play(alice, "familyRemove", { seat: waitingGuest.me });
  await play(alice, "familyAccess", { access: "instant" });
  assert.equal((await sendFamily(1, "familyJoin"))[0], 403);
  await play(alice, "familyCancel");
  room = original;
  console.log(
    "PASS instant and approved guest entry, lock, nickname validation, multilingual names, account separation and removal.",
  );
  assert.equal((await ok(bob, "/arena")).families[0].id, room);
  assert.equal((await sendFamily(other, "familyView"))[0], 404);
  const expiry = (await see(alice)).deadline;
  assert.equal((await play(alice, "familyExtend")).deadline, expiry + 900000);
  assert.equal((await sendFamily(bob, "familyExtend"))[0], 403);
  const joined = await Promise.all(
    guests.slice(0, 9).map((_, i) => play(i, "familyJoin")),
  );
  assert.equal((await sendFamily(9, "familyJoin"))[0], 409);
  assert.equal(joined[0].players.length, 1);
  assert.equal((await sendFamily(0, "familyStart"))[0], 403);
  for (const j of joined) await play(alice, "familyAllow", { seat: j.me });
  const members = [alice, bob, ...joined.map((_, i) => i)];
  assert.equal((await see(0)).count, 11);
  assert.equal(
    (await see(0)).players.some((p) => p.name),
    false,
  );
  assert.equal((await sendFamily(alice, "familyStart"))[0], 409);
  await Promise.all(
    members.map(async (u) => {
      const v = await see(u);
      await play(u, "familyReady", {
        ready: true,
        animal: v.players.find((x) => x.id === v.me).animal,
        level: u === 0 ? -1 : 1,
      });
    }),
  );
  const begun = await play(alice, "familyStart");
  assert.equal(begun.current, null);
  assert.equal((await see(8)).start, begun.start);
  assert.equal((await sendFamily(alice, "familyExtend"))[0], 403);
  assert.equal((await sendFamily(9, "familyView"))[0], 404);
  const shiftRoom = async (ms) => {
    const r = JSON.parse(
      (
        await db
          .prepare("SELECT data FROM family_rooms WHERE id=?")
          .bind(room)
          .first()
      ).data,
    );
    r.players.forEach((p) => {
      if (p.start) p.start -= ms;
    });
    await db
      .prepare("UPDATE family_rooms SET data=? WHERE id=?")
      .bind(JSON.stringify(r), room)
      .run();
  };
  await shiftRoom(6000);
  const kid = await see(0);
  assert.ok(solve(kid.current) <= 10);
  const round = await Promise.all(
    members.map(async (u) => {
      const v = await see(u);
      return play(u, "familyAnswer", { index: 0, given: solve(v.current) });
    }),
  );
  assert.deepEqual(round[0].last.q, round[1].last.q);
  assert.equal(
    (await see(bob)).players.every((p) => p.score === 1),
    true,
  );
  assert.equal((await see(bob)).review, null);
  await play(0, "familyAnswer", { index: 0, given: solve(kid.current) });
  await shiftRoom(62000);
  const result = await see(alice);
  assert.equal(result.phase, "finished");
  assert.ok(result.players.every((p) => p.count === 1 && p.rank === null));
  assert.equal((await see(0)).review.length, 1);
  const records = await db
    .prepare("SELECT owner FROM practice_sessions WHERE id=?")
    .bind(room)
    .all();
  assert.deepEqual(
    records.results.map((r) => r.owner).sort(),
    [alice, bob].sort(),
  );
  for (const mode of ["timed", "classic"]) {
    room = (await family(mode, false)).id;
    await play(alice, "familyStart");
    for (const u of [alice, bob]) {
      await play(u, "familyTurn");
      if (mode === "timed") await shiftRoom(3500);
      for (let index = 0; index < 8; index++) {
        const v = await see(u);
        if (u === bob) assert.equal(v.players[0].score, null);
        await play(u, "familyAnswer", {
          index,
          given: u === alice ? solve(v.current) : null,
        });
      }
    }
    const scores = await see(bob);
    assert.deepEqual(
      scores.players.map((x) => x.rank),
      [1, 2],
    );
    assert.equal(scores.questionList.length, 8);
  }
  room = (await family("live", true, [])).id;
  const waiting = await play(0, "familyJoin");
  await play(alice, "familyRemove", { seat: waiting.me });
  assert.equal((await sendFamily(0, "familyView"))[0], 403);
  await play(alice, "familyCancel");
  assert.equal((await sendFamily(0, "familyView"))[0], 404);
  console.log(
    "PASS invitation extensions, expiry, 11 simultaneous players, guest approval, room limits, private scores, history, timed turns and relaxed rankings.",
  );
  // Two sides share a room, with explicit delegation and individual difficulty.
  const teamRoom = async (mode) =>
    (
      await ok(alice, "/arena", {
        action: "familyCreate",
        mode,
        team: true,
        teams: ["Suns", "Moons"],
        level: 1,
        seconds: 120,
        codes: [b.profile.code],
        access: "approval",
      })
    ).id;
  const side = (u, side, seat) => play(u, "familySide", { side, seat });
  const readyForTeam = (u, animal, level = 1, side = 0) =>
    play(u, "familyReady", { animal, level, side, ready: true });
  const blocked = async (...args) =>
    assert.ok(
      [400, 403, 409].includes((await sendFamily(...args))[0]),
      args[1],
    );
  room = (await family("live")).id;
  await blocked(alice, "familySide", { side: 0 });
  await play(alice, "familyCancel");
  room = await teamRoom("live");
  const friendId = (await see(bob)).me;
  await play(alice, "familyTeamNames", {
    teams: ["  Golden   Lions ", "Owls"],
  });
  await blocked(alice, "familyTeamNames", { teams: ["Owls", "owls"] });
  await blocked(bob, "familyTeamNames", { teams: ["One", "Two"] });
  const child = await play(0, "familyJoin", { nickname: "Sunny" });
  assert.deepEqual(child.teams, ["Suns", "Moons"]);
  await blocked(0, "familySide", { side: 0 });
  await play(alice, "familyAllow", { seat: child.me });
  assert.deepEqual((await see(0)).teams, ["Golden Lions", "Owls"]);
  await blocked(0, "familyReady", { ready: true, animal: 2, level: -1 });
  await blocked(0, "familySide", { side: 1, seat: friendId });
  await blocked(0, "familySide", { side: 2 });
  await Promise.all([side(alice, 0), side(bob, 0), side(alice, 0, child.me)]);
  await Promise.all([
    readyForTeam(alice, 0),
    readyForTeam(bob, 1),
    readyForTeam(0, 2, -1),
  ]);
  await blocked(alice, "familyStart"); // No opponents
  await side(bob, 1);
  assert.equal((await see(bob)).players[1].ready, false);
  await blocked(bob, "familyStart");
  await blocked(0, "familyCaptain", { seat: child.me, side: 0 });
  await blocked(alice, "familyCaptain", { seat: child.me, side: 1 });
  await play(alice, "familyCaptain", { seat: friendId, side: 1 });
  await side(bob, 0);
  assert.equal((await see(bob)).players[1].captain, false);
  await side(bob, 1);
  await play(alice, "familyCaptain", { seat: friendId, side: 1 });
  await blocked(bob, "familyCancel");
  await blocked(bob, "familyStart"); // Switched and needs to confirm
  await blocked(bob, "familyReady", {
    animal: 1,
    level: 1,
    ready: true,
    side: 0,
  });
  await readyForTeam(bob, 1, 1, 1);
  const late = await play(1, "familyJoin");
  assert.equal((await see(bob)).waitingApproval, true);
  await blocked(bob, "familyStart");
  await play(alice, "familyRemove", { seat: late.me });
  const kickoff = await play(bob, "familyStart");
  assert.equal(kickoff.host, false);
  await blocked(0, "familySide", { side: 1 });
  await blocked(alice, "familyCaptain", { seat: null, side: 1 });
  await shiftRoom(6000);
  const star = async (u, index) =>
    play(u, "familyAnswer", { index, given: solve((await see(u)).current) });
  await Promise.all([star(alice, 0), star(bob, 0), star(0, 0)]);
  assert.deepEqual((await see(0)).standings, { totals: [2, 1], leader: null });
  await Promise.all([star(alice, 1), star(bob, 1)]);
  assert.deepEqual((await see(alice)).standings, { totals: [3, 2], leader: 1 });
  await shiftRoom(125000);
  const ended = await see(0);
  assert.equal(ended.phase, "finished");
  assert.deepEqual(ended.standings, { totals: [3, 2], leader: 1 });
  assert.deepEqual(
    ended.players.map((p) => p.side),
    [0, 1, 0],
  );
  assert.ok(ended.players.every((p) => !p.name && p.rank === null));
  assert.deepEqual(
    (await ok(bob, "/arena")).families.find((c) => c.id === room).teams,
    ended.teams,
  );
  for (const mode of ["timed", "classic"]) {
    room = await teamRoom(mode);
    await side(alice, 0);
    await blocked(alice, "familyStart");
    await side(bob, 1);
    await play(alice, "familyStart");
    for (const u of [alice, bob]) {
      await play(u, "familyTurn");
      if (mode === "timed") await shiftRoom(3500);
      await blocked(u, "familySide", { side: 1 });
      await star(u, 0);
      assert.equal((await see(bob)).standings, null);
      for (let index = 1; index < 8; index++)
        await play(u, "familyAnswer", { index, given: null });
    }
    assert.deepEqual((await see(bob)).standings, {
      totals: [1, 1],
      leader: null,
    });
  }
  console.log(
    "PASS selectable sides, captains, mixed levels, fair uneven scores, switching, team locks, privacy, ties and replayed results.",
  );
} finally {
  await worker.dispose();
}

// Exercise the actual practice generator and recall schedule from the app.
const focusBundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `export * from "./lib/match-practice";export * from "./lib/maths";export {matchDeck} from "./lib/arena-model";export {validSession} from "./lib/validate-session";`,
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const fp = await import(
  "data:text/javascript;base64," +
    Buffer.from(focusBundle.outputFiles[0].contents).toString("base64")
);
for (let level = 1; level <= 6; level++) {
  for (let i = 0; i < 10; i++) {
    const race = fp.matchDeck(level, "race" + i);
    for (const q of race) {
      const set = fp.focusDeck(level, q, race, [], "practice" + i);
      assert.equal(new Set(set.map(fp.key)).size, 5);
      for (const item of set) {
        assert.equal(item.op, q.op);
        assert.ok(!race.map(fp.key).includes(fp.key(item)));
        if (item.op === "add" || item.op === "mul") {
          const reversed = fp.key({ op: item.op, a: item.b, b: item.a });
          assert.ok(!race.map(fp.key).includes(reversed));
          if (item.a !== item.b) assert.ok(!set.map(fp.key).includes(reversed));
        }
        assert.ok(
          Number.isFinite(fp.answer(item)) && fp.method(item).steps.length,
        );
      }
    }
  }
}
const bridge = { op: "add", a: 7, b: 5 };
const other = { op: "sub", a: 6, b: 3 };
const example = (q, ms, given = fp.answer(q)) => ({
  q,
  ms,
  hinted: false,
  given,
});
const mixed = [
  example(other, 5000, 1),
  example(bridge, 1000, 4),
  example({ ...bridge, a: 8 }, 2000, null),
];
assert.equal(fp.matchFocus({ theirScore: null, review: mixed }), null);
assert.deepEqual(fp.matchFocus({ theirScore: 2, review: mixed }).q, bridge);
assert.deepEqual(
  fp.matchFocus({
    theirScore: 0,
    review: [example(bridge, 10), example(other, 100)],
  }).q,
  other,
);
assert.deepEqual(
  fp.matchFocus({
    theirScore: 0,
    review: [],
    comparison: [{ question: bridge }],
  }).q,
  bridge,
);
assert.equal(fp.relatedLesson(bridge), "bridge");
const practice = fp.focusDeck(1, bridge, [bridge], [], "first");
assert.ok(practice.every((q) => fp.method(q).name === fp.method(bridge).name));
const dayMs = 86400000;
const focusRound = (day, hints = 0) => ({
  id: crypto.randomUUID(),
  day: "2026-01-01",
  finished: day * dayMs,
  mode: "focus",
  complete: true,
  elapsed: 5000,
  cfg: {
    level: 1,
    ops: ["add"],
    count: 5,
    duration: 0,
    focus: bridge,
    scale: 2,
  },
  entries: practice.map((q, i) => ({ ...example(q, 1000), hinted: i < hints })),
});
assert.ok(fp.validSession.safeParse(focusRound(1)).success);
assert.ok(
  !fp.validSession.safeParse({ ...focusRound(1), entries: mixed }).success,
);
const scheduled = (...rounds) =>
  fp.focusSchedule(rounds).get(fp.focusId(1, bridge));
assert.equal(scheduled({ ...focusRound(1), complete: false }), undefined);
assert.equal(scheduled(focusRound(1), focusRound(1.5)).due, 2 * dayMs);
assert.equal(scheduled(focusRound(2, 1), focusRound(1)).due, 5 * dayMs);
assert.equal(scheduled(focusRound(1), focusRound(2, 2)).due, 3 * dayMs);
assert.equal(
  scheduled(...[1, 2, 5, 12].map((d) => focusRound(d))).due,
  26 * dayMs,
);
assert.equal(
  scheduled(...[1, 2, 5, 12, 26].map((d) => focusRound(d))).due,
  Infinity,
);
console.log(
  "Passed five fresh problems across all six levels, focus selection, hint scoring, saved session validation and spaced recall.",
);

await import("./adaptive-tutor.mjs");
await import("./reasoning.mjs");
await import("./guided.mjs");
await import("./visual-lessons.mjs");
await import("./memory.mjs");
await import("./lesson-coach.mjs");
