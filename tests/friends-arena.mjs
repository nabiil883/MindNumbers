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
  console.log(
    "Passed two-player requests, acceptance, duplicate submissions, identical Expert questions, private scores, win, draw, rematch, isolated histories, and saved lesson notes.",
  );
} finally {
  await worker.dispose();
}
