// Exercise both serverless handlers and the real Supabase SDK with simulated network responses.
import assert from "node:assert/strict";
import config from "./api/config.js";
import game from "./api/game.js";
import { randomBytes } from "node:crypto";
delete process.env.SUPABASE_SERVICE_KEY;
async function call(handler, user, body, status = 200) {
  const res = {
    setHeader() {},
    end(data) {
      this.data = JSON.parse(data);
    },
  };
  await handler(
    {
      method: body ? "POST" : "GET",
      headers: {
        authorization: "Bearer " + user,
        "content-type": "application/json",
      },
      body,
    },
    res,
  );
  assert.equal(res.statusCode, status, JSON.stringify(res.data));
  return res.data;
}
await call(config, "", null, 503);
Object.assign(process.env, {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_KEY: "sb_secret_fake",
  SUPABASE_PUBLIC_KEY: "sb_publishable_fake",
});
assert.deepEqual(await call(config), {
  mode: "supabase",
  url: process.env.SUPABASE_URL,
  pub: process.env.SUPABASE_PUBLIC_KEY,
});
let row;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.pathname === "/auth/v1/user")
    return Response.json({
      id: request.headers.get("authorization").split(" ")[1],
    });
  assert.equal(url.pathname, "/rest/v1/exchanges");
  if (request.method === "GET") return Response.json(row ? [row] : []);
  const value = await request.json();
  if (request.method === "POST") {
    assert(!row);
    row = { ...value, rev: 0 };
  } else {
    assert.equal(url.searchParams.get("rev"), "eq." + row.rev);
    Object.assign(row, value);
  }
  return Response.json([{ code: row.code }]);
};
const a = {
  op: "create",
  date: "2099-12-25",
  amount: 500,
  currency: "₹",
  invites: [],
  name: "A",
  title: "Friends",
  requestId: randomBytes(24).toString("hex"),
};
const { code } = await call(game, "A", a);
assert.equal((await call(game, "A", a)).code, code);
for (const name of ["B", "C"])
  await call(game, name, { op: "join", code, name });
await call(game, "C", { op: "draw", code }, 400);
await call(game, "A", { op: "draw", code });
await call(game, "X", { op: "read", code }, 400);
const seen = new Set();
for (const user of ["A", "B", "C"]) {
  const data = await call(game, user, { op: "read", code });
  assert(!data.draw);
  assert.notEqual(data.recipient.name, user);
  seen.add(data.recipient.name);
}
assert.equal(seen.size, 3);
console.log("Hosted handlers passed with simulated Supabase responses");
