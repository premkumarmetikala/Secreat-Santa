import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { managed } from "./managed.mjs";
import { exchange } from "./exchange.mjs";
const db = new DatabaseSync(":memory:");
db.exec(
  "CREATE TABLE games(code TEXT PRIMARY KEY,body TEXT,rev INTEGER DEFAULT 0)",
);
const run = (a, id = "admin") =>
  managed(a, id, null, db, {
    id,
    email: "admin@example.org",
    email_confirmed_at: "yes",
  });
const players = ["Ana", "Jenny", "John"].map((name) => ({
  name,
  email: name.toLowerCase() + "@example.org",
}));
const { code, rev } = await run({
  op: "organize",
  company: "Office",
  title: "Party",
  date: "2099-12-25",
  requestId: "a".repeat(32),
  amount: 80,
  currency: "$",
  players,
});
const lock = { op: "launch", players, code, rev };
const initial = await run(lock);
assert(!initial.draw);
await assert.rejects(run(lock), /already/);
await assert.rejects(run({ op: "manage", code }, "stranger"));
const old = initial.players[0].ticket;
const game = await run({ op: "rotate", code, index: 0, ticket: old });
await assert.rejects(run({ op: "redeem", ticket: old }, "first"));
Object.assign(process.env, {
  INVITE_ADMINS: "admin@example.org",
  INVITE_ORIGIN: "https://example.org",
  INVITE_FROM: "santa@example.org",
  RESEND_API_KEY: "mock",
});
global.fetch = async (url, opts) => {
  const body = JSON.parse(opts.body);
  assert.equal(url, "https://api.resend.com/emails");
  assert.deepEqual(body.to, ["ana@example.org"]);
  assert(body.text.includes("#invite=" + game.players[0].ticket));
  return Response.json({ id: "mock" });
};
await run({ op: "mail", code, index: 0, ticket: game.players[0].ticket });
const matches = new Set();
for (const [i, p] of game.players.entries()) {
  const claim = { op: "redeem", ticket: p.ticket };
  await run(claim, p.name);
  assert.deepEqual(await run(claim, p.name), { code, reopened: true });
  await assert.rejects(run(claim, "someone"), /used/);
  await assert.rejects(
    run({ op: "redeem", ticket: game.players[(i + 1) % 3].ticket }, p.name),
  );
  const r = await exchange({ op: "read", code }, p.name, null, db);
  assert(!JSON.stringify(r).includes("@"));
  assert.notEqual(r.recipient.name, p.name);
  matches.add(r.recipient.name);
}
assert.equal(matches.size, 3);
await run({ op: "erase", code, confirm: "Party" });
assert.deepEqual((await run({ op: "list" })).games, []);
console.log(
  "Passed managed privacy, draw, rotation, simulated mail and deletion",
);
