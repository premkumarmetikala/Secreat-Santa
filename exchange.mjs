import { randomInt, randomBytes, createHash } from "node:crypto";
const token = () => randomBytes(24).toString("hex");
export function check(ok, msg = "Invalid entry") {
  if (!ok) throw new Error(msg, { cause: 400 });
}
function clean(s, max = 40) {
  check(typeof s === "string" && s.trim() && s.length <= max);
  return s.trim();
}
async function unwrap(q) {
  let { data, error } = await q;
  if (error) throw error;
  return data;
}
export async function exchange(a, id, cloud, db) {
  let { op, code } = a;
  let row, g;
  if (op === "create") {
    if (a.requestId) {
      check(/^[a-f0-9]{48}$/.test(a.requestId));
      code = createHash("sha256")
        .update(id + "|" + a.requestId)
        .digest("hex")
        .slice(0, 16)
        .toUpperCase();
      const exists = cloud
        ? await unwrap(
            cloud
              .from("exchanges")
              .select("code")
              .eq("code", code)
              .maybeSingle(),
          )
        : db.prepare("SELECT code FROM games WHERE code=?").get(code);
      if (exists) return exchange({ op: "read", code }, id, cloud, db);
    } else code = randomBytes(8).toString("hex").toUpperCase();
    check(
      /^\d{4}-\d\d-\d\d$/.test(a.date) &&
        isFinite(Date.parse(a.date)) &&
        a.date >= new Date(Date.now() - 86400000).toISOString().slice(0, 10),
      "Choose today or later",
    );
    check(
      +a.amount > 0 &&
        +a.amount <= 1e8 &&
        ["₹", "$", "€", "£"].includes(a.currency),
      "Check budget",
    );
    check(Array.isArray(a.invites) && a.invites.length <= 99);
    g = {
      title: clean(a.title),
      date: a.date,
      budget: a.currency + Number(a.amount),
      players: [{ name: clean(a.name), id }],
      pending: a.invites.map((i) => {
        check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email), "Check email");
        return {
          name: clean(i.name),
          email: clean(i.email, 200),
          ticket: token(),
        };
      }),
    };
    check(
      new Set([...g.players, ...g.pending].map((p) => p.name.toLowerCase()))
        .size ===
        1 + g.pending.length,
      "Use distinct names",
    );
  } else {
    check(/^[A-F0-9]{16}$/.test(code), "Check your invite code");
    row = cloud
      ? await unwrap(
          cloud.from("exchanges").select("*").eq("code", code).maybeSingle(),
        )
      : db.prepare("SELECT * FROM games WHERE code=?").get(code);
    check(row, "Game not found");
    g = cloud ? row.body : JSON.parse(row.body);
    check(!g.deleted, "This exchange was deleted.");
    if (g.owner)
      check(
        ["read", "wish", "progress", "message"].includes(op),
        "Use your private invitation. The draw cannot be repeated.",
      );
  }
  const p = g.players;
  let i = p.findIndex((m) => m.id === id);
  if (op === "join" && i < 0) {
    check(!g.draw && p.length < 100, "Joining has closed");
    let name = clean(a.name),
      inv = g.pending.find((x) => x.ticket === a.ticket);
    if (a.ticket) check(inv, "This invitation has been used");
    if (inv) {
      name = inv.name;
      g.pending.splice(g.pending.indexOf(inv), 1);
    }
    check(
      ![...p, ...g.pending].some(
        (x) => x.name.toLowerCase() === name.toLowerCase(),
      ),
      "Name taken or reserved. Use your personal link or another name.",
    );
    i = p.push({ id, name }) - 1;
  }
  check(i >= 0, "Open this game in the browser you joined with");
  let me = p[i];
  if (op === "draw") {
    check(!i && !g.draw && p.length >= 3, "Draw unavailable");
    const order = p.map((_, j) => j);
    for (let j = p.length - 1; j; j--) {
      let k = randomInt(j + 1);
      [order[j], order[k]] = [order[k], order[j]];
    }
    g.draw = [];
    order.forEach((j, k) => (g.draw[j] = order[(k + 1) % p.length]));
    g.pending = [];
  }
  if (op === "wish") me.wish = clean(a.value, 400);
  const to = p[g.draw?.[i]];
  if (op === "progress") {
    check(to && [0, 1, 2, 3].includes(a.value));
    me.step = a.value;
  }
  if (op === "message") {
    check(to);
    to.messages ??= [];
    check(to.messages.length < 30, "Message limit reached");
    to.messages.push(clean(a.value, 300));
  }
  if (op !== "read") {
    let saved;
    if (cloud) {
      const q = cloud.from("exchanges");
      saved = (
        await unwrap(
          (row
            ? q
                .update({ body: g, rev: row.rev + 1 })
                .eq("code", code)
                .eq("rev", row.rev)
            : q.insert({ code, body: g })
          ).select("code"),
        )
      ).length;
    } else
      saved = row
        ? db
            .prepare("UPDATE games SET body=?,rev=rev+1 WHERE code=? AND rev=?")
            .run(JSON.stringify(g), code, row.rev).changes
        : db
            .prepare("INSERT INTO games(code,body) VALUES(?,?)")
            .run(code, JSON.stringify(g)).changes;
    check(saved, "Someone just updated the game. Try again.");
  }
  return {
    code,
    title: g.title,
    date: g.date,
    budget: g.budget,
    players: p.map((x) => x.name),
    pending: i === 0 && !g.owner ? g.pending : [],
    managed: !!g.owner,
    i,
    wish: me.wish,
    step: me.step || 0,
    messages: me.messages || [],
    recipient: to && { name: to.name, wish: to.wish },
  };
}
