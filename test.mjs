import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const server = spawn(process.execPath, ["server.mjs"], {
  env: { PATH: process.env.PATH, PORT: "3899", DB: ":memory:" },
});
try {
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", reject);
  });
  let users = Array.from({ length: 12 }, () => randomBytes(32).toString("hex")),
    code;
  async function call(i, op, data = {}, fail = false) {
    const r = await fetch("http://localhost:3899/api", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + users[i],
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ op, code, ...data }),
    });
    let g = await r.json();
    assert.equal(r.ok, !fail, JSON.stringify(g));
    assert(!g.draw);
    return g;
  }
  for (let n = 3; n <= 10; n++) {
    let host = await call(0, "create", {
      name: "0",
      date: "2099-12-25",
      currency: "₹",
      amount: 500,
      title: "Party",
      invites: [{ name: "1", email: "a@b.in" }],
    });
    code = host.code;
    await call(1, "read", {}, true);
    await call(1, "join", { name: "1" }, true);
    await call(1, "join", { name: "1", ticket: host.pending[0].ticket });
    await call(0, "draw", {}, true);
    for (let j = 2; j < n; j++) await call(j, "join", { name: String(j) });
    await call(1, "draw", {}, true);
    await call(0, "draw");
    await call(0, "draw", {}, true);
    await call(n, "join", { name: "Late" }, true);
    let targets = new Set();
    for (let j = 0; j < n; j++) {
      let r = await call(j, "read"),
        k = +r.recipient.name;
      assert.notEqual(j, k);
      targets.add(k);
      await call(j, "message", { value: "hello" + j });
      assert.deepEqual((await call(k, "read")).messages, ["hello" + j]);
      await call(k, "wish", { value: "books" });
      await call(j, "progress", { value: 3 });
      let again = await call(j, "read");
      assert.equal(again.step, 3);
      assert.equal(again.recipient.name, String(k));
      assert.equal(again.recipient.wish, "books");
    }
    assert.equal(targets.size, n);
  }
  console.log(
    "Passed 3–10 player draws, access, invitations, messages, wishes and progress",
  );
} finally {
  server.kill();
}
