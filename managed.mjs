import { randomBytes, randomInt, createHash } from "node:crypto";
const hash = (t) => createHash("sha256").update(t).digest("hex");
const ticket = () => randomBytes(10).toString("hex").toUpperCase();
const ops = new Set([
  "manage",
  "list",
  "organize",
  "roster",
  "edit",
  "reset",
  "launch",
  "rotate",
  "mail",
  "erase",
  "redeem",
]);
export const managedOp = (op) => ops.has(op);
function requireThat(ok, msg) {
  if (!ok) throw Error(msg, { cause: 400 });
}
function name(s) {
  requireThat(
    typeof s === "string" && s.trim() && s.length <= 60 && !/[\r\n]/.test(s),
    "Check names and game title.",
  );
  return s.trim();
}
function roster(list) {
  requireThat(
    Array.isArray(list) && list.length <= 100,
    "Limit the exchange to 100 players.",
  );
  const names = new Set(),
    emails = new Set();
  return list.map((x) => {
    const n = name(x.name),
      email = String(x.email || "")
        .trim()
        .toLowerCase();
    requireThat(
      !names.has(n.toLowerCase()),
      "Give each player a different name.",
    );
    requireThat(
      !email ||
        (/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) &&
          email.length <= 200 &&
          !emails.has(email)),
      "Check for invalid or repeated email addresses.",
    );
    names.add(n.toLowerCase());
    if (email) emails.add(email);
    return { name: n, email };
  });
}
async function unwrap(q) {
  const { data, error } = await q;
  if (error) throw error;
  return data;
}
const changed = "Someone just updated this exchange. Refresh and try again.";
function canMail(user) {
  return !!(
    !user?.local &&
    user?.email_confirmed_at &&
    process.env.RESEND_API_KEY &&
    process.env.INVITE_FROM &&
    process.env.INVITE_ADMINS?.toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .includes(user.email?.toLowerCase()) &&
    (process.env.INVITE_ORIGIN || process.env.VERCEL_PROJECT_PRODUCTION_URL)
  );
}
async function sendMail(g, p) {
  const origin = new URL(
    process.env.INVITE_ORIGIN ||
      "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL,
  );
  requireThat(origin.protocol === "https:", "Use an HTTPS invitation domain.");
  const link = origin.origin + "/#invite=" + p.ticket;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "invite-" + hash(p.ticket + ":" + (p.sent || 0)),
    },
    body: JSON.stringify({
      from: process.env.INVITE_FROM,
      to: [p.email],
      subject: "Your private Secret Santa invitation",
      text: `Hi ${p.name},\n\nYou’re invited to ${g.title} by ${g.company}.\nBudget: ${g.budget} · Exchange: ${g.date}\n\nOpen your gift here:\n${link}\n\nOr enter this personal code: ${p.ticket}\nKeep it private. Only the first person to claim it can open this match.`,
    }),
    signal: AbortSignal.timeout(8500),
  }).catch(() => null);
  requireThat(
    res?.ok,
    "Couldn’t confirm the email. Check the sender settings or copy the private link.",
  );
  const receipt = await res.json();
  requireThat(receipt.id, "Email not confirmed. Use the private link.");
}
export async function managed(a, id, cloud, db, user) {
  const op = a.op,
    admin = op !== "redeem";
  if (admin)
    requireThat(
      user?.id === id && !user.is_anonymous && user.email_confirmed_at,
      "Sign in with your verified admin account.",
    );
  const find = async (code) =>
    cloud
      ? unwrap(
          cloud.from("exchanges").select("*").eq("code", code).maybeSingle(),
        )
      : db.prepare("SELECT * FROM games WHERE code=?").get(code);
  const read = (row) => (cloud ? row.body : JSON.parse(row.body));
  let code = a.code,
    row,
    g;
  if (op === "list") {
    const rows = cloud
      ? await unwrap(
          cloud
            .from("exchanges")
            .select("code,body")
            .contains("body", { owner: id }),
        )
      : db
          .prepare("SELECT * FROM games WHERE json_extract(body,'$.owner')=?")
          .all(id);
    return {
      games: rows.map((r) => {
        const x = read(r);
        return {
          title: x.title,
          code: r.code,
          count: x.players.length,
          locked: !!x.draw,
          date: x.date,
        };
      }),
    };
  }
  if (op === "organize") {
    requireThat(
      typeof a.requestId === "string" && /^[a-f0-9]{32}$/.test(a.requestId),
      "Please retry creation.",
    );
    code = hash(id + "|admin|" + a.requestId)
      .slice(0, 16)
      .toUpperCase();
    row = await find(code);
    if (!row) {
      requireThat(
        /^\d{4}-\d\d-\d\d$/.test(a.date) &&
          Number.isFinite(Date.parse(a.date)) &&
          a.date >= new Date(Date.now() - 86400000).toISOString().slice(0, 10),
        "Choose today or later.",
      );
      requireThat(
        +a.amount > 0 &&
          +a.amount <= 1e8 &&
          ["₹", "$", "€", "£"].includes(a.currency),
        "Check the budget.",
      );
      g = {
        owner: id,
        company: name(a.company),
        title: name(a.title),
        date: a.date,
        budget: a.currency + Number(a.amount),
        players: roster(a.players),
      };
    }
  } else if (op === "redeem") {
    const key = String(a.ticket || "")
      .replace(/[\s-]/g, "")
      .toUpperCase();
    requireThat(
      /^[A-F0-9]{20}$/.test(key),
      "Enter the 20 characters from your invitation.",
    );
    const signature = hash(key);
    row = cloud
      ? await unwrap(
          cloud
            .from("exchanges")
            .select("*")
            .contains("body", { players: [{ signature }] })
            .maybeSingle(),
        )
      : db
          .prepare(
            "SELECT games.* FROM games,json_each(games.body,'$.players') p WHERE json_extract(p.value,'$.signature')=?",
          )
          .get(signature);
    requireThat(
      row,
      "This invitation is no longer valid. Ask your organizer for a new link.",
    );
    g = read(row);
    code = row.code;
    const p = g.players.find((p) => p.signature === signature);
    requireThat(g.owner && g.draw && p, "This exchange isn’t ready.");
    if (p.id === id) return { code, reopened: true };
    requireThat(!p.id, "This invitation has already been used. Return on the original browser.");
    requireThat(
      !g.players.some((x) => x.id === id),
      "You already drew a name for this exchange. Each player needs their own browser.",
    );
    p.id = id;
    p.claimed = Date.now();
    delete p.ticket;
  } else {
    requireThat(/^[A-F0-9]{16}$/.test(code), "Choose an exchange.");
    row = await find(code);
    requireThat(row, "Exchange no longer available.");
  }
  if (!g) g = read(row);
  if (admin)
    requireThat(g.owner === id, "Only the organizer can manage this exchange.");
  if (op === "erase") {
    requireThat(
      a.confirm === g.title,
      "Type the exchange title to confirm deletion.",
    );
    if (cloud) {
      const result = await cloud
        .from("exchanges")
        .delete()
        .eq("code", code)
        .eq("rev", row.rev)
        .select("code");
      if (result.error?.code === "42501") {
        // Legacy projects only granted UPDATE. Remove the entire payload and leave a non-identifying key.
        const cleared = await unwrap(
          cloud
            .from("exchanges")
            .update({ body: { deleted: true }, rev: row.rev + 1 })
            .eq("code", code)
            .eq("rev", row.rev)
            .select("code"),
        );
        requireThat(cleared.length, changed);
      } else {
        if (result.error) throw result.error;
        requireThat(result.data.length, changed);
      }
    } else
      requireThat(
        db
          .prepare("DELETE FROM games WHERE code=? AND rev=?")
          .run(code, row.rev).changes,
        changed,
      );
    return { deleted: true };
  }
  if (op === "roster" || op === "launch") {
    requireThat(
      !g.draw,
      "Names have already been drawn. The roster is locked.",
    );
    requireThat(a.rev === row.rev, changed);
    if (a.title !== undefined) g.title = name(a.title);
    g.players = roster(a.players);
    if (op === "launch") {
      const order = g.players.map((_, i) => i);
      requireThat(order.length >= 3, "Add at least three players.");
      for (let j = order.length - 1; j > 0; j--) {
        const k = randomInt(j + 1);
        [order[k], order[j]] = [order[j], order[k]];
      }
      g.draw = [];
      order.forEach((i, j) => {
        g.draw[i] = order[(j + 1) % order.length];
        const key = ticket();
        Object.assign(g.players[i], { ticket: key, signature: hash(key) });
      });
    }
  }
  if (op === "edit") {
    requireThat(a.rev === row.rev, changed);
    if (a.title !== undefined) g.title = name(a.title);
    if (!g.draw && Array.isArray(a.players)) {
      g.players = roster(a.players);
    } else if (
      g.draw &&
      Array.isArray(a.players) &&
      a.players.length === g.players.length
    ) {
      const next = roster(a.players);
      g.players.forEach((p, i) => {
        p.name = next[i].name;
        if (next[i].email) p.email = next[i].email;
        else delete p.email;
      });
    }
  }
  if (op === "reset") {
    requireThat(a.rev === row.rev, changed);
    delete g.draw;
    delete g.messages;
    g.players = g.players.map(({ name: n, email }) => ({
      name: n,
      ...(email ? { email } : {}),
    }));
  }
  if (op === "rotate" || op === "mail") {
    const p = g.players[a.index];
    requireThat(
      g.draw && p && !p.id && p.ticket && p.ticket === a.ticket,
      "This invitation has changed or has already been claimed.",
    );
    if (op === "rotate") {
      p.ticket = ticket();
      p.signature = hash(p.ticket);
      delete p.sent;
    } else {
      requireThat(
        canMail(user),
        "Email isn’t configured for this organizer. Copy the private link instead.",
      );
      requireThat(p.email, "No email address. Share the link directly.");
      requireThat(
        !p.sent || Date.now() - p.sent > 60000,
        "Wait one minute before sending again.",
      );
      await sendMail(g, p);
      p.sent = Date.now();
    }
  }
  const save = op !== "manage" && !(op === "organize" && row);
  if (save) {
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
    requireThat(saved, changed);
  }
  if (!admin) return { code };
  return {
    title: g.title,
    code,
    date: g.date,
    company: g.company,
    budget: g.budget,
    locked: !!g.draw,
    rev: row ? row.rev + Number(save) : 0,
    mail: canMail(user),
    players: g.players.map(({ name, email, claimed, step, ticket, sent }) => ({
      name,
      email,
      claimed,
      step,
      ticket,
      sent,
    })),
  };
}
