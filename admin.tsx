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
  const [google, enableGoogle] = state(false);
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
      const callback = new URLSearchParams(location.hash.slice(1));
      const recovery = callback.get("type") === "recovery";
      if (c.url) {
        fetch(c.url + "/auth/v1/settings", { headers: { apikey: c.pub } })
          .then((r) => r.json())
          .then((s) => {
            if (live) enableGoogle(!!s.external?.google);
          })
          .catch(() => {});
        adminClient ??= createClient(c.url, c.pub, {
          auth: {
            storageKey: "santa-organizer",
            detectSessionInUrl: true,
          },
        });
      }
      const session = local.current
        ? localStorage.adminToken
        : (await adminClient.auth.getSession()).data.session;
      if (!live) return;
      if (
        callback.has("access_token") ||
        callback.has("error_description") ||
        location.search === "?admin=1"
      )
        history.replaceState(null, "", location.pathname);
      if (callback.has("error_description")) {
        fail("That link expired or was already used. Request a fresh one.");
        set("link");
        return;
      }
      if (!session) {
        set(local.current ? "signin" : "link");
        return;
      }
      org(
        session.user?.user_metadata?.company || localStorage.adminCompany || "",
      );
      identify(session.user?.email || "");
      if (recovery && session.access_token === callback.get("access_token")) {
        set("reset");
        return;
      }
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
        if (mode === "link" || mode === "forgot") {
          const { error } =
            mode === "forgot"
              ? await adminClient.auth.resetPasswordForEmail(a.email, {
                  redirectTo: location.origin + "/",
                })
              : await adminClient.auth.signInWithOtp({
                  email: a.email,
                  options: {
                    shouldCreateUser: true,
                    emailRedirectTo: location.origin + "/",
                  },
                });
          if (error) throw error;
          tell(
            mode === "forgot"
              ? "Check your inbox for a password reset link."
              : "Open the link in your email to continue. Your account will be ready when you confirm.",
          );
          set("sent");
          return;
        }
        if (mode === "reset") {
          const { error } = await adminClient.auth.updateUser({
            password: a.password,
          });
          if (error) throw error;
          tell("Password updated.");
          await refresh();
          return;
        }
        const { data, error } = await adminClient.auth.signInWithPassword({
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
  function switchMode(next: string) {
    set(next);
    fail("");
    tell("");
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
        <p>Opening your workspace…</p>
      ) : mode === "sent" ? (
        <button onClick={() => switchMode("link")}>Back to sign in</button>
      ) : ["signin", "signup", "forgot", "reset", "link"].includes(mode) ? (
        <form className="auth" onSubmit={login}>
          {google && ["link", "signin"].includes(mode) && (
            <>
              <button
                className="google"
                type="button"
                disabled={busy}
                onClick={() =>
                  task(async () => {
                    const { error } = await adminClient.auth.signInWithOAuth({
                      provider: "google",
                      options: { redirectTo: location.origin + "/" },
                    });
                    if (error) throw error;
                  })
                }
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.05 5.05 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.54H2.15v2.84A11 11 0 0 0 12 23Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.15a11 11 0 0 0 0 9.86Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.85 6.07l3.69 2.84C6.71 7.3 9.14 5.37 12 5.37Z"
                  />
                </svg>
                Continue with Google
              </button>
              <span className="divider">or</span>
            </>
          )}
          {mode === "signup" && (
            <label>
              Company name
              <input name="company" maxLength={60} required />
            </label>
          )}
          {mode !== "reset" && (
            <label>
              Email
              <input
                name="email"
                type="email"
                placeholder="you@company.com"
                autoComplete="email"
                required
              />
            </label>
          )}
          {["signin", "signup", "reset"].includes(mode) && (
            <label>
              {mode === "reset" ? "New password" : "Password"}
              <input
                type="password"
                name="password"
                minLength={mode === "signin" ? 1 : 8}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                required
              />
            </label>
          )}
          <button className="btn" disabled={busy}>
            {
              {
                link: "Email me a sign-in link",
                forgot: "Send reset link",
                reset: "Save new password",
                signup: "Create account",
                signin: "Sign in",
              }[mode]
            }
          </button>
          <div className="links">
            {local.current ? (
              <button
                type="button"
                onClick={() =>
                  switchMode(mode === "signup" ? "signin" : "signup")
                }
              >
                {mode === "signup"
                  ? "Already registered? Sign in"
                  : "Create an admin account"}
              </button>
            ) : (
              <>
                {mode === "signin" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => switchMode("forgot")}
                  >
                    Forgot password?
                  </button>
                )}
                {mode !== "reset" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      switchMode(mode === "link" ? "signin" : "link")
                    }
                  >
                    {mode === "link"
                      ? "Use a password"
                      : mode === "forgot"
                        ? "Back to sign in"
                        : "Use an email link"}
                  </button>
                )}
              </>
            )}
          </div>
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
                  switchMode(local.current ? "signin" : "link");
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
