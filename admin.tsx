import React, { useState as state, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Plus,
  Trash2,
  Copy,
  Mail,
  RefreshCw,
  Link2,
  LogOut,
  ChevronLeft,
  Lock,
  Check,
} from "lucide-react";
let adminClient;
export function Admin({ request, day, future }) {
  const [mode, set] = state("loading"),
    [busy, wait] = state(false),
    [error, fail] = state(""),
    [note, tell] = state(""),
    [games, list] = state<any[]>([]),
    [game, view] = state<any>(),
    [players, edit] = state<any[]>([]),
    [company, org] = state(""),
    [confirm, ask] = state(""),
    [lan, network] = state(""),
    [email, identify] = state("");
  const key = useRef(""),
    local = useRef(false);
  async function task(fn) {
    if (busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  async function post(a) {
    let token = local.current
      ? localStorage.adminToken
      : (await adminClient.auth.getSession()).data.session?.access_token;
    return request("/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (token || ""),
      },
      body: JSON.stringify(a),
    });
  }
  async function refresh() {
    const r = await post({ op: "list" });
    list(r.games);
    view(null);
    ask("");
    set("games");
  }
  useEffect(() => {
    let live = true;
    (async () => {
      const c = await request("/config");
      if (!live) return;
      local.current = !c.url;
      network(c.lan?.[0] || "");
      if (c.url)
        adminClient ??= createClient(c.url, c.pub, {
          auth: {
            storageKey: "santa-organizer",
            detectSessionInUrl: location.search === "?admin=1",
          },
        });
      const session = local.current
        ? localStorage.adminToken
        : (await adminClient.auth.getSession()).data.session;
      if (!session) {
        set("signin");
        return;
      }
      org(
        session.user?.user_metadata?.company || localStorage.adminCompany || "",
      );
      identify(session.user?.email || "");
      await refresh();
    })().catch((e) => {
      fail(e.message);
      set("signin");
    });
    return () => {
      live = false;
    };
  }, []);
  async function login(e) {
    e.preventDefault();
    const a: any = Object.fromEntries(new FormData(e.currentTarget));
    await task(async () => {
      if (local.current) {
        const r = await post({
          ...a,
          op: mode === "signup" ? "register" : "login",
        });
        localStorage.adminToken = r.token;
        localStorage.adminCompany = r.company;
        org(r.company);
      } else {
        const { data, error } =
          mode === "signup"
            ? await adminClient.auth.signUp({
                email: a.email,
                password: a.password,
                options: {
                  data: { company: a.company },
                  emailRedirectTo: location.origin + "/?admin=1",
                },
              })
            : await adminClient.auth.signInWithPassword({
                email: a.email,
                password: a.password,
              });
        if (error) throw error;
        if (!data.session) {
          set("signin");
          tell("Check your inbox to confirm your account, then sign in here.");
          return;
        }
        org(data.user.user_metadata.company || "");
      }
      identify(a.email);
      await refresh();
    });
  }
  function load(g) {
    view(g);
    edit(g.players);
    ask("");
    set("manage");
  }
  useEffect(() => {
    if (!game?.locked || busy || confirm || mode !== "manage") return;
    let done = false;
    const t = setInterval(() => {
      if (!document.hidden)
        post({ op: "manage", code: game.code })
          .then((g) => {
            if (!done) view(g);
          })
          .catch((e) => {
            if (!done) fail(e.message);
          });
    }, 10000);
    return () => {
      done = true;
      clearInterval(t);
    };
  }, [game?.code, game?.locked, busy, confirm, mode]);
  function create(e) {
    e.preventDefault();
    const a = Object.fromEntries(new FormData(e.currentTarget));
    task(async () => {
      const r = await post({
        ...a,
        op: "organize",
        players,
        requestId: key.current,
      });
      load(r);
    });
  }
  function update(op, extra: any = {}, success = "") {
    task(async () => {
      const r = await post({ op, code: game.code, ...extra });
      if (op === "erase") await refresh();
      else load(r);
      tell(success);
    });
  }
  function copy(value) {
    navigator.clipboard
      ?.writeText(value)
      .then(() => tell("Copied"))
      .catch(() => prompt("Copy this invitation", value)) ??
      prompt("Copy this invitation", value);
  }
  function link(p) {
    return (lan || location.origin) + location.pathname + "#invite=" + p.ticket;
  }
  const roster = (
    <>
      <div className="row">
        <b>Players · {players.length}</b>
        <button
          type="button"
          onClick={() => edit([...players, { name: "", email: "" }])}
        >
          <Plus size={16} /> Add player
        </button>
      </div>
      {players.map((x, i) => (
        <div key={i} className="row">
          {["name", "email"].map((k) => (
            <input
              aria-label={"Player " + (i + 1) + " " + k}
              key={k}
              required={k === "name"}
              type={k === "name" ? "text" : "email"}
              value={x[k] || ""}
              placeholder={k === "name" ? "Name" : "Email (optional)"}
              maxLength={k === "name" ? 40 : 200}
              onChange={(e) =>
                edit(
                  players.map((p, j) =>
                    i === j ? { ...p, [k]: e.target.value } : p,
                  ),
                )
              }
            />
          ))}
          <button
            type="button"
            aria-label={"Remove player " + (i + 1)}
            onClick={() => edit(players.filter((_, j) => i !== j))}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <small>
        Include yourself if you’re playing. Three or more players are needed to
        draw.
      </small>
    </>
  );
  const remaining =
    game?.players.filter((p) => !p.claimed && p.email && !p.sent) || [];
  return (
    <section className="organizer">
      {mode === "loading" ? (
        <p>Opening admin access…</p>
      ) : ["signin", "signup"].includes(mode) ? (
        <form onSubmit={login}>
          {mode === "signup" && (
            <label>
              Company name
              <input
                name="company"
                maxLength={60}
                placeholder="Company or group"
                required
              />
            </label>
          )}
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              minLength={8}
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              required
            />
          </label>
          <button className="btn" disabled={busy}>
            {mode === "signup" ? "Create account" : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              set(mode === "signup" ? "signin" : "signup");
              fail("");
              tell("");
            }}
          >
            {mode === "signup"
              ? "Already registered? Sign in"
              : "Create an admin account"}
          </button>
          {local.current && (
            <small>Local server account. Use a unique password.</small>
          )}
        </form>
      ) : mode === "games" ? (
        <>
          <div className="row">
            <span>{company || email || "Organizer"}</span>
            <button
              disabled={busy}
              onClick={() =>
                task(async () => {
                  if (local.current) {
                    await post({ op: "logout" });
                    delete localStorage.adminToken;
                  } else await adminClient.auth.signOut({ scope: "local" });
                  set("signin");
                })
              }
            >
              <LogOut size={16} />
              Sign out
            </button>
          </div>
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              key.current = Array.from(
                crypto.getRandomValues(new Uint8Array(16)),
                (b) => b.toString(16).padStart(2, "0"),
              ).join("");
              edit(Array.from({ length: 3 }, () => ({ name: "", email: "" })));
              set("new");
              fail("");
              tell("");
            }}
          >
            <Plus />
            Create exchange
          </button>
          {games.length === 0 ? (
            <small>No exchanges yet.</small>
          ) : (
            games.map((g) => (
              <button
                className="entry"
                key={g.code}
                onClick={() => updateGame(g.code)}
                disabled={busy}
              >
                {g.title}
                <small>
                  {g.count} players · {g.locked ? "Draw locked" : "Draft"} ·{" "}
                  {g.date}
                </small>
              </button>
            ))
          )}
        </>
      ) : (
        <>
          <button disabled={busy} onClick={() => task(refresh)}>
            <ChevronLeft size={16} /> Exchanges
          </button>
          {mode === "new" ? (
            <form onSubmit={create}>
              <label>
                Exchange name
                <input
                  name="title"
                  required
                  maxLength={60}
                  placeholder="Christmas crew"
                />
              </label>
              <label>
                Company or group
                <input
                  name="company"
                  required
                  maxLength={60}
                  defaultValue={company}
                />
              </label>
              <div className="fields">
                <label>
                  Budget
                  <div className="money">
                    <select aria-label="Currency" name="currency">
                      {["₹", "$", "€", "£"].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                    <input
                      name="amount"
                      type="number"
                      required
                      min="1"
                      max="100000000"
                    />
                  </div>
                </label>
                <label>
                  Exchange date
                  <input
                    name="date"
                    type="date"
                    min={day()}
                    defaultValue={future}
                    required
                  />
                </label>
              </div>
              {roster}
              <button disabled={busy} className="btn">
                Save exchange
              </button>
            </form>
          ) : (
            <>
              <h3>{game.title}</h3>
              <small>
                {game.budget} · {game.date}
              </small>
              {confirm === "delete" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    update(
                      "erase",
                      { confirm: new FormData(e.currentTarget).get("confirm") },
                      "Exchange deleted.",
                    );
                  }}
                >
                  <label>
                    Type “{game.title}” to permanently delete this game and all
                    matches.
                    <input name="confirm" required />
                  </label>
                  <button className="btn" disabled={busy}>
                    Delete permanently
                  </button>
                  <button type="button" onClick={() => ask("")}>
                    Cancel
                  </button>
                </form>
              ) : confirm === "lock" ? (
                <>
                  <p>
                    Draw for {players.length} players? Names and matches will be
                    locked. Each invitation can be claimed once.
                  </p>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => update("launch", { players, rev: game.rev })}
                  >
                    Lock and draw
                  </button>
                  <button onClick={() => ask("")}>Cancel</button>
                </>
              ) : !game.locked ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                        "value",
                      ) === "lock"
                    )
                      ask("lock");
                    else
                      update(
                        "roster",
                        { players, rev: game.rev },
                        "Players saved",
                      );
                  }}
                >
                  {roster}
                  <button className="btn" disabled={busy}>
                    Save players
                  </button>
                  <button
                    value="lock"
                    className="btn"
                    disabled={busy || players.length < 3}
                  >
                    <Lock />
                    Draw names
                  </button>
                </form>
              ) : (
                <>
                  <div className="row">
                    <b>
                      {game.players.filter((p) => p.claimed).length} of{" "}
                      {game.players.length} opened
                    </b>
                    <button
                      aria-label="Refresh status"
                      disabled={busy}
                      onClick={() => updateGame(game.code)}
                    >
                      <RefreshCw size={17} />
                    </button>
                  </div>
                  {!game.mail ? (
                    <small>
                      Direct email is off. Copy each person’s private link or
                      code.
                    </small>
                  ) : (
                    remaining.length > 0 && (
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() =>
                          task(async () => {
                            let sent = 0;
                            for (const p of remaining) {
                              const g = await post({
                                op: "mail",
                                code: game.code,
                                index: game.players.indexOf(p),
                                ticket: p.ticket,
                              });
                              view(g);
                              tell(++sent + " accepted for sending");
                            }
                          })
                        }
                      >
                        <Mail />
                        Email {remaining.length} invitations
                      </button>
                    )
                  )}
                  {game.players.map((p, i) => (
                    <div className="entry" key={p.name}>
                      <div className="row">
                        <b>{p.name}</b>
                        <small>
                          {p.claimed
                            ? ["Opened", "Purchased", "Wrapped", "Ready"][
                                p.step || 0
                              ]
                            : p.sent
                              ? "Email accepted"
                              : "Unopened"}
                        </small>
                      </div>
                      <small>{p.email}</small>
                      {p.ticket && (
                        <>
                          <button
                            className="code"
                            onClick={() => copy(p.ticket)}
                          >
                            <Copy size={14} />
                            {p.ticket.match(/.{4}/g).join(" ")}
                          </button>
                          <div className="row">
                            <button onClick={() => copy(link(p))}>
                              <Link2 size={15} />
                              Copy link
                            </button>
                            {game.mail && p.email && (
                              <button
                                disabled={busy}
                                onClick={() =>
                                  update(
                                    "mail",
                                    { index: i, ticket: p.ticket },
                                    "Accepted for sending",
                                  )
                                }
                              >
                                <Mail size={15} />
                                {p.sent ? "Resend" : "Email"}
                              </button>
                            )}
                            <button
                              disabled={busy}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Replace this code? The old link will stop working.",
                                  )
                                )
                                  update(
                                    "rotate",
                                    { index: i, ticket: p.ticket },
                                    "New invitation created.",
                                  );
                              }}
                            >
                              Replace
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </>
              )}
              {!confirm && (
                <button
                  disabled={busy}
                  className="dangerLink"
                  onClick={() => {
                    ask("delete");
                    fail("");
                    tell("");
                  }}
                >
                  <Trash2 size={15} />
                  Delete exchange
                </button>
              )}
            </>
          )}
        </>
      )}
      {(error || note || busy) && (
        <div role="status" className="feedback">
          {error || note || "Working…"}
        </div>
      )}
    </section>
  );
  function updateGame(code) {
    task(async () => load(await post({ op: "manage", code })));
  }
}
