import { Action } from "./button";
import React, { useState as state, useEffect, useRef } from "react";

import { Eye, EyeOff, MailCheck, Snowflake } from "lucide-react";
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
  ChevronRight,
  Lock,
  Check,
  Pencil,
  RotateCcw,
  Loader2,
} from "lucide-react";
function messageFor(error) {
  if (error.code === "over_email_send_rate_limit" || error.status === 429)
    return "Too many requests. Wait a few minutes before requesting another email.";
  if (error.code === "email_address_not_authorized")
    return "Email delivery is restricted by the site’s mail provider. Contact the site owner.";
  if (/sending .*email/i.test(error.message))
    return "The email service couldn’t send this message. Try again later or contact the site owner.";
  if (error.code === "invalid_credentials")
    return "Email or password didn’t match. Try again or choose Forgot password.";
  if (error.name === "AuthRetryableFetchError")
    return "Can’t reach sign-in. Check your connection and try again.";
  return error.message;
}
let adminClient;
export function Admin({ request, day, future, initial }) {
  const [address, addressTo] = state(""),
    [companyName, setCompanyName] = state(""),
    [visible, reveal] = state(false),
    [kind, sentFor] = state(""),
    [seconds, count] = state(0),
    [invalid, warn] = state(""),
    [field, flag] = state("");
  function validationProps(name: string) {
    return field === name && invalid
      ? { "aria-invalid": true, "aria-describedby": "account-error" }
      : {};
  }
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => count(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  const [dirty, mark] = state(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const [google, enableGoogle] = state(false);
  const [ready, setReady] = state(false);
  const connection = useRef<(() => Promise<void>) | null>(null);
  const [mode, set] = state(() =>
      localStorage.adminToken ||
      localStorage.getItem("santa-organizer") ||
      /access_token=|error_description=/.test(location.hash) ||
      location.search === "?admin=1"
        ? "loading"
        : initial,
    ),
    [busy, wait] = state(false),
    [error, fail] = state(""),
    [note, tell] = state(""),
    [games, list] = state<any[]>([]),
    [game, view] = state<any>(),
    [players, edit] = state<any[]>([]),
    [titleEdit, setTitleEdit] = state(""),
    [company, org] = state(""),
    [confirm, ask] = state(""),
    [lan, network] = state(""),
    [email, identify] = state("");
  const key = useRef(""),
    local = useRef(false);
  React.useLayoutEffect(() => {
    const title = heading.current;
    if (!title) return;
    title.closest(".sheet")?.scrollTo(0, 0);
    if (mode !== "loading") title.focus({ preventScroll: true });
  }, [mode, confirm]);
  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  async function task(fn) {
    if (busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      await fn();
    } catch (e) {
      fail(messageFor(e));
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
  function newExchange() {
    key.current = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    edit(Array.from({ length: 3 }, () => ({ name: "", email: "" })));
    set("new");
    fail("");
    tell("");
  }
  async function refresh(landing = false) {
    const r = await post({ op: "list" });
    mark(false);
    list(r.games);
    view(null);
    ask("");
    if (landing && !r.games.length) newExchange();
    else set("games");
  }
  useEffect(() => {
    let live = true;
    async function initialize() {
      const c = await request("/config");
      if (!live) throw Error("Sign-in closed.");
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
      const hasSession =
        !!localStorage.getItem("santa-organizer") ||
        callback.has("access_token") ||
        callback.has("error_description");
      const session = local.current
        ? localStorage.adminToken
        : hasSession
          ? (await adminClient.auth.getSession()).data.session
          : null;
      if (!live) throw Error("Sign-in closed.");
      if (
        callback.has("access_token") ||
        callback.has("error_description") ||
        location.search === "?admin=1"
      )
        history.replaceState(null, "", location.pathname);
      setReady(true);
      if (
        callback.has("error_description") ||
        (callback.has("access_token") &&
          session?.access_token !== callback.get("access_token"))
      ) {
        fail(
          "This link is invalid or expired. Request a new link or sign in again.",
        );
        set(recovery ? "forgot" : "signin");
        return;
      }
      if (!session) {
        set((current) => (current === "loading" ? initial : current));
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
      await refresh(true);
    }
    let pending: Promise<void> | undefined;
    connection.current = () =>
      (pending ??= initialize().catch((e) => {
        pending = undefined;
        throw e;
      }));
    connection.current().catch((e) => {
      if (!live) return;
      fail(messageFor(e));
      set((current) => (current === "loading" ? "signin" : current));
    });
    return () => {
      live = false;
    };
  }, []);
  async function sendAgain(which: string) {
    const email = address.trim();
    const redirect = location.origin + "/";
    const { error } =
      which === "forgot"
        ? await adminClient.auth.resetPasswordForEmail(email, {
            redirectTo: redirect,
          })
        : which === "signup"
          ? await adminClient.auth.resend({
              type: "signup",
              email,
              options: { emailRedirectTo: redirect },
            })
          : await adminClient.auth.signInWithOtp({
              email,
              options: { shouldCreateUser: false, emailRedirectTo: redirect },
            });
    if (error) {
      if (error.status === 429) count(60);
      throw error;
    }
    if (mode === "sent")
      tell("Request accepted. Use the newest link in your inbox.");
    sentFor(which);
    count(60);
    set("sent");
  }
  async function login(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const password = String(new FormData(form).get("password") || "");
    const email = address.trim();
    const signup = mode === "signup";
    function reject(name: string, reason: string) {
      flag(name);
      warn(reason);
      form.elements.namedItem(name)?.focus();
    }
    if (signup && !companyName.trim())
      return reject("companyName", "Enter your company name.");
    if (mode !== "reset" && (!email || !form.elements.email.validity.valid))
      return reject("email", "Enter a valid email address.");
    if ((signup || mode === "reset") && password.length < 8)
      return reject("password", "Use at least 8 characters for your password.");
    if (mode === "signin" && !password)
      return reject("password", "Enter your password.");
    warn("");
    await task(async () => {
      await connection.current!();
      if (local.current) {
        const r = await post({
          email,
          password,
          company: companyName.trim(),
          op: signup ? "register" : "login",
        });
        localStorage.adminToken = r.token;
        localStorage.adminCompany = r.company;
        org(r.company);
      } else if (mode === "forgot" || mode === "link") {
        return sendAgain(mode);
      } else if (mode === "reset") {
        const { error } = await adminClient.auth.updateUser({ password });
        if (error) throw error;
        await refresh(true);
        tell("Password updated.");
        return;
      } else {
        const { data, error } = signup
          ? await adminClient.auth.signUp({
              email,
              password,
              options: {
                data: { company: companyName.trim() },
                emailRedirectTo: location.origin + "/",
              },
            })
          : await adminClient.auth.signInWithPassword({ email, password });
        if (error) {
          if (error.code === "email_not_confirmed") {
            sentFor("signup");
            count(0);
            set("sent");
            return;
          }
          throw error;
        }
        if (signup && !data.session && data.user?.identities?.length === 0) {
          switchMode("signin");
          tell(
            "If you already registered, sign in or reset your password. Check your inbox for an earlier confirmation link.",
          );
          return;
        }
        if (!data.session) {
          sentFor("signup");
          count(60);
          set("sent");
          return;
        }
        org(data.user.user_metadata?.company || "");
      }
      identify(email);
      await refresh(true);
    });
  }
  function switchMode(next: string) {
    set(next);
    reveal(false);
    fail("");
    tell("");
    warn("");
  }
  function load(g) {
    mark(false);
    view(g);
    edit(g.players);
    setTitleEdit(g.title || "");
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
            if (!done) fail(messageFor(e));
          });
    }, 10000);
    return () => {
      done = true;
      clearInterval(t);
    };
  }, [game?.code, game?.locked, busy, confirm, mode]);
  function validateRoster(form: HTMLFormElement) {
    for (const key of ["name", "email"]) {
      const seen = new Set<string>();
      for (const field of form.querySelectorAll<HTMLInputElement>(
        `[data-player-field="${key}"]`,
      )) {
        const value = field.value.trim().toLowerCase();
        if (!value && key === "email") continue;
        const message = !value
          ? "Enter this player's name."
          : seen.has(value)
            ? `This ${key} is already used by another player.`
            : key === "email" &&
                !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(value)
              ? "Enter a complete email address, or leave it blank."
              : "";
        if (message) {
          field.setCustomValidity(message);
          field.reportValidity();
          field.setCustomValidity("");
          return false;
        }
        seen.add(value);
      }
    }
    return true;
  }
  function create(e) {
    e.preventDefault();
    if (!validateRoster(e.currentTarget)) return;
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
  const [copied, setCopied] = state("");
  const [bulkOpen, setBulkOpen] = state(false);
  const [bulkText, setBulkText] = state("");
  const [gameFilter, setGameFilter] = state("");
  const [playerFilter, setPlayerFilter] = state<"all" | "pending" | "opened">("all");
  const [confirmReplace, setConfirmReplace] = state<number | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  function formatDate(d: string) {
    if (!d) return "";
    const parsed = new Date(d + "T00:00");
    if (Number.isNaN(parsed.getTime())) return d;
    return parsed.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  function addBulkPlayers() {
    const lines = bulkText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) {
      setBulkOpen(false);
      return;
    }
    const parsed = lines.map((line) => {
      const parts = line.split(/[,;\t]+/).map((s) => s.trim());
      if (parts.length >= 2 && /@/.test(parts[1])) {
        return { name: parts[0].slice(0, 40), email: parts[1].slice(0, 200) };
      }
      const match = line.match(/^(.+?)\s+<([^>]+@[^>]+)>$/);
      if (match) {
        return { name: match[1].trim().slice(0, 40), email: match[2].trim().slice(0, 200) };
      }
      return { name: parts[0].slice(0, 40), email: "" };
    });
    const existing = players.filter((p) => p.name.trim() || p.email.trim());
    const next = [...existing, ...parsed].slice(0, 100);
    mark(true);
    edit(next);
    setBulkText("");
    setBulkOpen(false);
  }
  function copy(value) {
    fail("");
    tell("");
    navigator.clipboard
      ?.writeText(value)
      .then(() => setCopied(value))
      .catch(() => prompt("Copy this invitation", value)) ??
      prompt("Copy this invitation", value);
  }
  function link(p) {
    return (lan || location.origin) + location.pathname + "#invite=" + p.ticket;
  }
  const readyCount = players.filter((p) => p.name.trim()).length;
  const roster = (
    <div className="adminSection">
      <div className="row rosterHead">
        <div>
          <b>Participants · {players.length}</b>
          <small className="rosterSub">
            {readyCount < 3
              ? `Add ${3 - readyCount} more ${3 - readyCount === 1 ? "person" : "people"} to draw`
              : "Ready to draw · include yourself if playing"}
          </small>
        </div>
        <div className="row adminQuickTools">
          <button
            type="button"
            className="miniPillBtn"
            disabled={busy || players.length >= 100}
            onClick={() => setBulkOpen((v) => !v)}
          >
            {bulkOpen ? "Close paste" : "Paste list"}
          </button>
          <button
            type="button"
            className="miniPillBtn isAccent"
            disabled={busy || players.length >= 100}
            onClick={() => {
              mark(true);
              edit([...players, { name: "", email: "" }]);
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLInputElement>(
                    '[aria-label="Player ' + (players.length + 1) + ' name"]',
                  )
                  ?.focus(),
              );
            }}
          >
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
      {bulkOpen && (
        <div className="bulkPasteBox">
          <textarea
            aria-label="Paste participants"
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"Maya, maya@company.com\nRavi, ravi@company.com\nNoah"}
            rows={3}
          />
          <div className="row bulkPasteActions">
            <small>One per line. Email optional.</small>
            <button
              type="button"
              className="miniPillBtn isAccent"
              onClick={addBulkPlayers}
            >
              Add to roster
            </button>
          </div>
        </div>
      )}
      <div className="rosterRows">
        {players.map((x, i) => (
          <div key={i} className="row playerInputs">
            <span className="rowIndex tabular" aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            {["name", "email"].map((k) => (
              <input
                aria-label={"Player " + (i + 1) + " " + k}
                key={k}
                data-player-field={k}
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
              disabled={busy}
              onClick={() => {
                mark(true);
                edit(players.filter((_, j) => i !== j));
                requestAnimationFrame(() => {
                  const names = document.querySelectorAll<HTMLInputElement>(
                    "[data-player-field=name]",
                  );
                  const next =
                    names[Math.min(i, names.length - 1)] ??
                    document.querySelector<HTMLButtonElement>(".miniPillBtn.isAccent");
                  next?.focus();
                });
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
  const remaining =
    game?.players.filter((p) => !p.claimed && p.email && !p.sent) || [];
  const account = [
    "loading",
    "signin",
    "signup",
    "forgot",
    "link",
    "reset",
    "sent",
  ].includes(mode);
  return (
    <section
      data-dirty={dirty}
      data-mode={mode}
      className={"organizer" + (account ? " account" : "")}
    >
      {account && (
        <div className="accountMark" aria-hidden>
          <Snowflake size={24} />
        </div>
      )}
      <h2 ref={heading} tabIndex={-1}>
        {
          {
            loading: "Sign in to Secret Santa",
            signin: "Sign in to Secret Santa",
            signup: "Create your account",
            forgot: "Forgot your password?",
            reset: "Set a new password",
            link: "Sign in by email",
            sent: "Check your inbox",
            games: "Your exchanges",
            new: "Create an exchange",
            manage: game?.title,
          }[mode]
        }
      </h2>
      {mode === "loading" ? (
        <div
          role="status"
          aria-label="Loading account"
          className="authSkeleton"
        >
          <Loader2 className="spin" size={22} />
          <span>Checking your session…</span>
        </div>
      ) : mode === "sent" ? (
        <div className="inbox">
          <MailCheck size={36} />
          <p role="status">
            {kind === "signup"
              ? "Confirm your email to finish creating your account. Check spam or request another link below."
              : kind === "forgot"
                ? "If you have an account, you’ll receive a password reset link."
                : "Use the sign-in link to open your exchanges. Check spam if you don’t see it."}
          </p>
          <strong>{address.trim()}</strong>
          <Action
            priority="primary"
            loading={busy}
            loadingLabel="Sending…"
            disabled={seconds > 0}
            onClick={() => task(() => sendAgain(kind))}
          >
            {seconds ? "Resend in " + seconds + "s" : "Resend email"}
          </Action>
          <button
            className="textLink"
            disabled={busy}
            onClick={() => switchMode("signin")}
          >
            Back to sign in
          </button>
        </div>
      ) : ["signin", "signup", "forgot", "reset", "link"].includes(mode) ? (
        <>
          {" "}
          <form
            key={mode}
            className="auth"
            noValidate
            onSubmit={login}
            onInput={(e) => {
              if ((e.target as HTMLInputElement).name === field) warn("");
              fail("");
            }}
          >
            <p>
              {
                {
                  signup: "Set up your company’s Secret Santa exchange.",
                  signin: "Pick up where you left off.",
                  forgot: "Enter your email to get a reset link.",
                  reset: "Choose a password with at least 8 characters.",
                  link: "We’ll send a link to your existing account.",
                }[mode]
              }
            </p>
            {!ready && mode === "signin" && (
              <div className="inlineLoader" role="status">
                <Loader2 className="spin" size={14} />
                <span>Connecting sign-in…</span>
              </div>
            )}
            {ready && !local.current && google && mode === "signin" && (
              <>
                <div className="methods">
                  {google && (
                    <button
                      className="google"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        task(async () => {
                          const { error } =
                            await adminClient.auth.signInWithOAuth({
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
                      Google
                    </button>
                  )}
                </div>
                <span className="divider">or with password</span>
              </>
            )}
            {mode === "signup" && (
              <label>
                Company name
                <input
                  name="companyName"
                  {...validationProps("companyName")}
                  autoComplete="organization"
                  placeholder="Acme Corporation"
                  maxLength={60}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
              </label>
            )}
            {mode !== "reset" && (
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  {...validationProps("email")}
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={address}
                  onChange={(e) => addressTo(e.target.value)}
                  required
                />
              </label>
            )}
            {["signup", "signin", "reset"].includes(mode) && (
              <div className="passField">
                <section className="passwordRow">
                  <label htmlFor="teamPassword">
                    {mode === "signin"
                      ? "Password"
                      : mode === "reset"
                        ? "New password"
                        : "Password"}
                  </label>{" "}
                  {mode === "signin" && ready && !local.current && (
                    <button
                      type="button"
                      className="forgot textLink"
                      disabled={busy}
                      onClick={() => switchMode("forgot")}
                    >
                      Forgot password?
                    </button>
                  )}
                </section>
                <div>
                  <input
                    id="teamPassword"
                    name="password"
                    {...validationProps("password")}
                    type={visible ? "text" : "password"}
                    placeholder={
                      mode === "signin"
                        ? "Enter your password"
                        : "At least 8 characters"
                    }
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    required
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    onClick={() => reveal(!visible)}
                  >
                    {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>
            )}
            {invalid && (
              <small id="account-error" role="alert">
                {invalid}
              </small>
            )}
            <Action
              priority="primary"
              loading={busy}
              loadingLabel={
                {
                  signin: "Signing in…",
                  signup: "Creating account…",
                  link: "Sending link…",
                  forgot: "Sending reset link…",
                  reset: "Saving password…",
                }[mode]
              }
            >
              {
                {
                  signin: "Sign in",
                  signup: "Create account",
                  link: "Email me a sign-in link",
                  forgot: "Send reset link",
                  reset: "Save new password",
                }[mode]
              }
            </Action>
            {mode === "signin" && ready && !local.current && (
              <button
                className="textLink emailAlternative"
                type="button"
                disabled={busy}
                onClick={() => switchMode("link")}
              >
                <Mail size={16} />
                Sign in with an email link
              </button>
            )}
            {local.current && <small>Local account on this server only.</small>}
          </form>
          {mode !== "reset" && (
            <div className="switchAuth">
              {mode === "signup"
                ? "Already have an account?"
                : mode === "signin"
                  ? "New here?"
                  : ""}{" "}
              <button
                className="textLink"
                type="button"
                disabled={busy}
                onClick={() =>
                  switchMode(mode === "signin" ? "signup" : "signin")
                }
              >
                {mode === "signup"
                  ? "Sign in"
                  : mode === "signin"
                    ? "Create an account"
                    : "Back to sign in"}
              </button>
            </div>
          )}
        </>
      ) : mode === "games" ? (
        <>
          <div className="row adminHeader">
            <div className="orgIdentity">
              <span className="orgLabel">Organizer</span>
              <span className="orgName">{company || email || "Workspace"}</span>
            </div>
            <button
              className="signOutBtn"
              disabled={busy}
              onClick={() =>
                task(async () => {
                  if (local.current) {
                    await post({ op: "logout" });
                    delete localStorage.adminToken;
                    delete localStorage.adminCompany;
                  } else {
                    const { error } = await adminClient.auth.signOut({
                      scope: "local",
                    });
                    if (error) throw error;
                  }
                  list([]);
                  identify("");
                  addressTo("");
                  setCompanyName("");
                  org("");
                  edit([]);
                  switchMode("signin");
                })
              }
            >
              {busy ? <Loader2 className="spin" size={14} /> : <LogOut size={14} />}
              Sign out
            </button>
          </div>
          <div className="row adminDashboardBar">
            <span className="adminCount tabular">
              {games.length} {games.length === 1 ? "exchange" : "exchanges"}
            </span>
            <Action
              priority="primary"
              className="compactAction"
              disabled={busy}
              onClick={newExchange}
            >
              <Plus size={16} />
              Create exchange
            </Action>
          </div>
          {games.length >= 4 && (
            <input
              type="search"
              className="adminSearch"
              aria-label="Filter exchanges"
              placeholder="Filter exchanges…"
              value={gameFilter}
              onChange={(e) => setGameFilter(e.target.value)}
            />
          )}
          {games.length === 0 ? (
            <div className="emptyState">
              <Snowflake size={22} aria-hidden="true" />
              <p>No exchanges yet</p>
              <small>Create your first Secret Santa in under a minute.</small>
            </div>
          ) : (
            <div className="exchangeListAdmin">
              {games
                .filter(
                  (g) =>
                    !gameFilter.trim() ||
                    g.title.toLowerCase().includes(gameFilter.trim().toLowerCase()),
                )
                .map((g) => (
                  <button
                    className="entry exchangeCard"
                    key={g.code}
                    onClick={() => updateGame(g.code)}
                    disabled={busy}
                  >
                    <div className="exchangeCardBody">
                      <div className="exchangeCardTop">
                        <strong>{g.title}</strong>
                        <span
                          className={
                            "statusTag " + (g.locked ? "isDrawn" : "isDraft")
                          }
                        >
                          <i aria-hidden="true" />
                          {g.locked ? "Drawn" : "Draft"}
                        </span>
                      </div>
                      <small className="tabular">
                        {g.count} players · {formatDate(g.date)}
                      </small>
                    </div>
                    <ChevronRight size={16} className="entryArrow" aria-hidden="true" />
                  </button>
                ))}
            </div>
          )}
        </>
      ) : (
        <>
          <button
            disabled={busy}
            className="teamBack"
            onClick={() => {
              if (
                !dirty ||
                window.confirm("Discard your unsaved exchange changes?")
              )
                task(() => refresh());
            }}
          >
            <ChevronLeft size={16} /> Exchanges
          </button>
          {mode === "new" ? (
            <form onChange={() => mark(true)} onSubmit={create}>
              <div className="adminSection">
                <label>
                  Exchange name
                  <input
                    name="title"
                    pattern={".*\\S.*"}
                    required
                    maxLength={60}
                    placeholder="Christmas crew"
                  />
                </label>
                <label>
                  Company or group
                  <input
                    name="company"
                    autoComplete="organization"
                    pattern={".*\\S.*"}
                    required
                    maxLength={60}
                    defaultValue={company}
                  />
                </label>
                <div className="fields">
                  <div className="budgetField">
                    <label htmlFor="exchangeBudget">Gift budget</label>
                    <div className="money">
                      <select aria-label="Currency" name="currency">
                        {["₹", "$", "€", "£"].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                      <input
                        inputMode="decimal"
                        step="0.01"
                        aria-label="Gift budget"
                        placeholder="Amount"
                        id="exchangeBudget"
                        name="amount"
                        type="number"
                        required
                        min="0.01"
                        max="100000000"
                      />
                    </div>
                  </div>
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
              </div>
              {roster}
              <Action loading={busy} loadingLabel="Saving exchange…" priority="primary">
                Save exchange
              </Action>
            </form>
          ) : (
            <>
              <div className="summaryStrip">
                <span className={"statusTag " + (game.locked ? "isDrawn" : "isDraft")}>
                  <i aria-hidden="true" />
                  {game.locked ? "Matches drawn" : "Draft"}
                </span>
                <span className="summaryDot" aria-hidden="true">·</span>
                <span className="summaryMeta">{game.budget}</span>
                <span className="summaryDot" aria-hidden="true">·</span>
                <span className="summaryMeta tabular">{formatDate(game.date)}</span>
              </div>
              {confirm === "delete" ? (
                <form
                  className="confirmCard isDanger"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const field = e.currentTarget.elements.namedItem(
                      "confirm",
                    ) as HTMLInputElement;
                    if (field.value !== game.title) {
                      field.setCustomValidity(
                        "Enter the exchange name exactly as shown.",
                      );
                      field.reportValidity();
                      field.setCustomValidity("");
                      return;
                    }
                    update(
                      "erase",
                      { confirm: new FormData(e.currentTarget).get("confirm") },
                      "Exchange deleted.",
                    );
                  }}
                >
                  <h3>Delete exchange</h3>
                  <label>
                    Type “{game.title}” to permanently delete this game and all
                    matches.
                    <input name="confirm" required />
                  </label>
                  <div className="confirmActions">
                    <button
                      type="button"
                      className="btn supporting"
                      onClick={() => ask("")}
                    >
                      Cancel
                    </button>
                    <Action
                      priority="destructive"
                      loading={busy}
                      loadingLabel="Deleting…"
                    >
                      Delete permanently
                    </Action>
                  </div>
                </form>
              ) : confirm === "lock" ? (
                <div className="confirmCard">
                  <h3>Lock roster and draw names?</h3>
                  <p>
                    Draw for {players.length} players. Names and matches will be
                    locked, and each invitation can be claimed once.
                  </p>
                  <div className="confirmActions">
                    <button
                      type="button"
                      className="btn supporting"
                      onClick={() => ask("")}
                    >
                      Cancel
                    </button>
                    <Action
                      priority="primary"
                      loading={busy}
                      loadingLabel="Drawing names…"
                      onClick={() => update("launch", { players, title: titleEdit, rev: game.rev })}
                    >
                      Lock and draw
                    </Action>
                  </div>
                </div>
              ) : confirm === "edit" ? (
                <form
                  className="confirmCard"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!validateRoster(e.currentTarget)) return;
                    update(
                      "edit",
                      { title: titleEdit, players, rev: game.rev },
                      "Game updated.",
                    );
                  }}
                >
                  <h3>Edit names</h3>
                  <label>
                    Game name
                    <input
                      value={titleEdit}
                      onChange={(e) => setTitleEdit(e.target.value)}
                      pattern={".*\\S.*"}
                      maxLength={60}
                      required
                    />
                  </label>
                  {players.map((p, i) => (
                    <div className="row playerRow" key={i}>
                      <span className="rowIndex tabular" aria-hidden="true">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <input
                        placeholder={`Player ${i + 1}`}
                        value={p.name}
                        maxLength={60}
                        pattern={".*\\S.*"}
                        required
                        onChange={(e) =>
                          edit(
                            players.map((x, j) =>
                              i === j ? { ...x, name: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                  <div className="confirmActions">
                    <button
                      type="button"
                      className="btn supporting"
                      onClick={() => ask("")}
                    >
                      Cancel
                    </button>
                    <Action
                      priority="primary"
                      loading={busy}
                      loadingLabel="Saving changes…"
                    >
                      Save changes
                    </Action>
                  </div>
                </form>
              ) : confirm === "reset" ? (
                <div className="confirmCard isDanger">
                  <h3>Reset draw?</h3>
                  <p>
                    Resetting clears all drawn matches and invite links so you
                    can add, remove, or edit players.
                  </p>
                  <div className="confirmActions">
                    <button
                      type="button"
                      className="btn supporting"
                      onClick={() => ask("")}
                    >
                      Cancel
                    </button>
                    <Action
                      priority="destructive"
                      loading={busy}
                      loadingLabel="Resetting…"
                      onClick={() =>
                        update("reset", { rev: game.rev }, "Game reset.")
                      }
                    >
                      Confirm reset
                    </Action>
                  </div>
                </div>
              ) : !game.locked ? (
                <form
                  onChange={() => mark(true)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!validateRoster(e.currentTarget)) return;
                    if (
                      (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                        "value",
                      ) === "lock"
                    )
                      ask("lock");
                    else
                      update(
                        "roster",
                        { players, title: titleEdit, rev: game.rev },
                        "Game saved",
                      );
                  }}
                >
                  <div className="adminSection">
                    <label>
                      Game name
                      <input
                        value={titleEdit}
                        onChange={(e) => {
                          setTitleEdit(e.target.value);
                          mark(true);
                        }}
                        pattern={".*\\S.*"}
                        maxLength={60}
                        required
                      />
                    </label>
                  </div>
                  {roster}
                  <div className="adminActionRow">
                    <Action
                      priority="secondary"
                      className="saveDraft"
                      disabled={busy || !dirty}
                    >
                      Save changes
                    </Action>
                    <Action
                      value="lock"
                      priority="primary"
                      disabled={
                        busy ||
                        players.length < 3 ||
                        players.some((p) => !p.name.trim())
                      }
                    >
                      <Lock size={16} />
                      Draw names
                    </Action>
                  </div>
                </form>
              ) : (
                <>
                  {(() => {
                    const openedCount = game.players.filter((p) => p.claimed).length;
                    const unclaimed = game.players.filter((p) => p.ticket);
                    const pct = Math.round(
                      (openedCount / Math.max(1, game.players.length)) * 100,
                    );
                    const visiblePlayers = game.players.filter((p) =>
                      playerFilter === "pending"
                        ? !p.claimed
                        : playerFilter === "opened"
                          ? p.claimed
                          : true,
                    );
                    return (
                      <>
                        <div className="adminStatusBlock">
                          <div className="row">
                            <div className="statusMetric">
                              <b className="tabular">
                                {openedCount} of {game.players.length} opened
                              </b>
                              <small className="tabular">
                                {pct === 100 ? "Everyone is in" : `${pct}% claimed`}
                              </small>
                            </div>
                            <div className="row adminQuickTools">
                              {unclaimed.length > 0 && (
                                <button
                                  type="button"
                                  className="miniPillBtn"
                                  onClick={() =>
                                    copy(
                                      unclaimed
                                        .map((p) => `${p.name}: ${link(p)}`)
                                        .join("\n"),
                                    )
                                  }
                                >
                                  <Copy size={13} />
                                  {copied.includes("\n")
                                    ? "Copied all"
                                    : "Copy all links"}
                                </button>
                              )}
                              <button
                                aria-label="Refresh status"
                                className="miniIconBtn"
                                disabled={busy}
                                onClick={() => updateGame(game.code)}
                              >
                                <RefreshCw size={14} />
                              </button>
                            </div>
                          </div>
                          <div className="adminProgressTrack" aria-hidden="true">
                            <div
                              className="adminProgressFill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        {!game.mail ? (
                          <small className="subtleHint">
                            Share each private link or code with its owner.
                          </small>
                        ) : (
                          remaining.length > 0 && (
                            <Action
                              priority="primary"
                              loading={busy}
                              loadingLabel="Sending invitations…"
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
                            </Action>
                          )
                        )}
                        {game.players.length >= 5 && (
                          <div className="segmentedFilter" role="tablist" aria-label="Filter players">
                            {(
                              [
                                ["all", `All (${game.players.length})`],
                                ["pending", `Unopened (${game.players.length - openedCount})`],
                                ["opened", `Opened (${openedCount})`],
                              ] as const
                            ).map(([id, label]) => (
                              <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={playerFilter === id}
                                className={playerFilter === id ? "isActive" : ""}
                                onClick={() => setPlayerFilter(id)}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="playerList">
                          {visiblePlayers.map((p) => {
                            const i = game.players.indexOf(p);
                            const statusLabel = p.claimed
                              ? ["Opened", "Purchased", "Wrapped", "Ready"][
                                  p.step || 0
                                ]
                              : p.sent
                                ? "Sent"
                                : "Unopened";
                            const statusClass = p.claimed
                              ? "isDrawn"
                              : p.sent
                                ? "isDraft"
                                : "isMuted";
                            return (
                              <div
                                className="playerItem"
                                role="group"
                                aria-label={p.name}
                                key={p.name}
                              >
                                <div className="playerItemHead">
                                  <span className="playerBadge" aria-hidden="true">
                                    {p.name.slice(0, 1).toUpperCase()}
                                  </span>
                                  <div className="playerIdentity">
                                    <b>{p.name}</b>
                                    {p.email && <small>{p.email}</small>}
                                  </div>
                                  <span className={"statusTag " + statusClass}>
                                    <i aria-hidden="true" />
                                    {statusLabel}
                                  </span>
                                </div>
                                {p.ticket && (
                                  <div className="inviteBar">
                                    <button
                                      className="codeChip"
                                      aria-label={"Copy code for " + p.name}
                                      onClick={() => copy(p.ticket)}
                                    >
                                      {copied === p.ticket ? (
                                        <span role="status" className="copied">
                                          Copied
                                        </span>
                                      ) : (
                                        <Copy size={12} />
                                      )}
                                      <span>
                                        {p.ticket.match(/.{4}/g).join(" ")}
                                      </span>
                                    </button>
                                    <button
                                      className="miniPillBtn"
                                      aria-label={"Copy link for " + p.name}
                                      onClick={() => copy(link(p))}
                                    >
                                      <Link2 size={13} />
                                      {copied === link(p) ? "Copied" : "Link"}
                                    </button>
                                    {game.mail && p.email && (
                                      <button
                                        className="miniPillBtn"
                                        disabled={busy}
                                        onClick={() =>
                                          update(
                                            "mail",
                                            { index: i, ticket: p.ticket },
                                            "Accepted for sending",
                                          )
                                        }
                                      >
                                        <Mail size={13} />
                                        {p.sent ? "Resend" : "Email"}
                                      </button>
                                    )}
                                    {confirmReplace === i ? (
                                      <span className="inlineConfirm">
                                        <button
                                          type="button"
                                          className="miniPillBtn isDanger"
                                          disabled={busy}
                                          onClick={() => {
                                            setConfirmReplace(null);
                                            update(
                                              "rotate",
                                              { index: i, ticket: p.ticket },
                                              "New invitation created.",
                                            );
                                          }}
                                        >
                                          Confirm replace
                                        </button>
                                        <button
                                          type="button"
                                          className="miniPillBtn"
                                          onClick={() => setConfirmReplace(null)}
                                        >
                                          Cancel
                                        </button>
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        className="miniPillBtn isSubtle"
                                        disabled={busy}
                                        onClick={() => setConfirmReplace(i)}
                                      >
                                        Replace
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </>
              )}
              {!confirm && game.locked && (
                <div className="row adminManageRow">
                  <button
                    type="button"
                    disabled={busy}
                    className="adminSecondaryAction"
                    onClick={() => {
                      setTitleEdit(game.title || "");
                      edit(
                        game.players.map((p) => ({
                          name: p.name,
                          email: p.email || "",
                        })),
                      );
                      ask("edit");
                      fail("");
                      tell("");
                    }}
                  >
                    <Pencil size={15} />
                    Edit game
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="adminSecondaryAction"
                    onClick={() => {
                      ask("reset");
                      fail("");
                      tell("");
                    }}
                  >
                    <RotateCcw size={15} />
                    Reset game
                  </button>
                </div>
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
        <div role={error ? "alert" : "status"} className="feedback">
          {error || note || (
            <>
              <Loader2 className="spin" size={15} />
              <span>Working…</span>
            </>
          )}
        </div>
      )}
    </section>
  );
  function updateGame(code) {
    task(async () => load(await post({ op: "manage", code })));
  }
}
