import { Admin } from "./admin";
import { Friends } from "./friends";
import React, { useEffect, useState as state, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  motion,
  MotionConfig,
  useDragControls,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";
import * as Dialog from "@radix-ui/react-dialog";
import {
  History,
  Hand,
  Gift,
  Plus,
  Ticket,
  CircleHelp,
  Play,
  ChevronRight,
  Check,
  X,
  Copy,
  Mail,
  Lock,
  ArrowLeft,
  Sparkles,
  CalendarDays,
  Users,
  Heart,
  Eye,
  EyeOff,
  Share2,
} from "lucide-react";
import { Action } from "./button";
import { Film, Journey, Pill, Swash } from "./cinema";
import { Snowflake, ArrowRight, Pointer } from "lucide-react";
import confetti from "canvas-confetti";
import { createClient } from "@supabase/supabase-js";
import "./style.css";
type Invite = { name: string; email: string; ticket?: string };
type Game = {
  title: string;
  code: string;
  budget: string;
  date: string;
  players: string[];
  pending: Invite[];
  i: number;
  wish?: string;
  messages: string[];
  step: number;
  managed?: boolean;
  recipient?: { name: string; wish?: string };
};
const day = (d = new Date()) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const future = day(new Date(Date.now() + 7 * 864e5));
const params = new URLSearchParams(location.hash.slice(1)),
  invite = params.get("code"),
  copiedLink = params.has("invite") || params.has("code"),
  hosted = document.documentElement.dataset.exchange === "vercel",
  offline = !hosted && document.documentElement.dataset.exchange !== "online";
let client, ctx: AudioContext;
let networkHosts: string[] = [];
class TransportError extends Error {}
async function requestJSON(path: string, options: RequestInit = {}) {
  if (hosted) path = path === "/config" ? "/api/config" : "/api/game";
  let res: Response, text: string;
  try {
    res = await fetch(path, {
      ...options,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    text = await res.text();
  } catch {
    throw new TransportError(
      "Can’t reach the game server. Check your connection and try again.",
    );
  }
  let result;
  try {
    result = JSON.parse(text);
  } catch {
    throw new TransportError(
      "The game server didn’t respond correctly. Please try again.",
    );
  }
  if (!result || typeof result !== "object" || Array.isArray(result))
    throw new TransportError(
      "The game server returned an incomplete response. Please try again.",
    );
  if (!res.ok || result.error)
    throw Error(
      typeof result.error === "string"
        ? result.error
        : "Couldn’t save your changes. Please try again.",
    );
  return result;
}
async function auth() {
  if (offline)
    throw Error(
      "Open the included server version to play with friends. The demo works here.",
    );
  if (client === undefined) {
    const { url, pub, mode, lan } = await requestJSON("/config").catch(
      (error) => {
        if (error instanceof TransportError) return requestJSON("/config");
        throw error;
      },
    );
    if (mode !== "sqlite" && !(mode === "supabase" && url && pub))
      throw new TransportError(
        "The game server is not configured. Please try again.",
      );
    if (Array.isArray(lan))
      networkHosts = lan.filter(
        (x) =>
          typeof x === "string" &&
          /^http:\/\/([0-9]+\.){3}[0-9]+:[0-9]+$/.test(x),
      );
    client = url
      ? createClient(url, pub, { auth: { detectSessionInUrl: false } })
      : null;
  }
  if (client) {
    const session =
      (await client.auth.getSession()).data.session ||
      (await client.auth.signInAnonymously()).data.session;
    if (!session) throw Error("Anonymous sign-in unavailable");
    return session.access_token;
  }
  return (
    localStorage.keySanta ??
    (localStorage.keySanta = Array.from(
      crypto.getRandomValues(new Uint8Array(32)),
      (b) => b.toString(16).padStart(2, "0"),
    ).join(""))
  );
}
async function api(a): Promise<Game> {
  const authorization = "Bearer " + (await auth());
  const send = async () => {
    const r = await requestJSON("/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authorization,
      },
      body: JSON.stringify(a),
    });
    if (
      !r.code ||
      !Array.isArray(r.players) ||
      !Array.isArray(r.pending) ||
      !Array.isArray(r.messages) ||
      !Number.isInteger(r.i) ||
      !r.players[r.i]
    )
      throw new TransportError("Missing exchange details. Please try again.");
    return r;
  };
  try {
    return await send();
  } catch (e) {
    if (!(e instanceof TransportError) || !["read", "create"].includes(a.op))
      throw e;
    return send();
  }
}
function celebrate() {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    confetti({
      particleCount: 145,
      spread: 108,
      origin: { y: 0.59 },
      colors: ["#ffd479", "#b93646", "#68b999", "#ffffff"],
      zIndex: 100,
    });
}
function FrostedCard({ children }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card"
    >
      {children}
    </motion.section>
  );
}
function FestiveModal({ title, close, children }) {
  const organizer = title === "Sign in";
  const controls = useDragControls();
  const trigger = useRef(document.activeElement as HTMLElement);
  const [isMobile, setIsMobile] = state(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 640px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const sheetMode = isMobile || organizer;
  const closeSheet = () => {
    if (
      document.querySelector(".organizer[data-dirty=true]") &&
      !window.confirm("Discard your unsaved exchange changes?")
    )
      return;
    close();
  };
  const reduced = useReducedMotion();
  return (
    <Dialog.Root open onOpenChange={(v) => !v && closeSheet()}>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          asChild
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (trigger.current?.isConnected) {
              event.preventDefault();
              trigger.current.focus({ preventScroll: true });
            }
          }}
        >
          <motion.div
            className={"sheet" + (organizer ? " teamSheet" : "")}
            initial={
              sheetMode
                ? { opacity: 0, y: reduced ? 0 : isMobile ? 48 : 25 }
                : false
            }
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", duration: 0.36, bounce: 0 }}
            drag={sheetMode ? "y" : false}
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.65 }}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              if (
                info.offset.y > 90 ||
                (info.offset.y > 24 && info.velocity.y > 420)
              )
                closeSheet();
            }}
          >
            {sheetMode && (
              <div
                className="grab"
                aria-hidden
                onPointerDown={(e) => controls.start(e)}
              />
            )}
            {!organizer && (
              <div
                className={isMobile ? "sheetHead" : undefined}
                onPointerDown={
                  isMobile ? (e) => controls.start(e) : undefined
                }
              >
                <Dialog.Title>{title}</Dialog.Title>
              </div>
            )}
            <Dialog.Close className="round close" aria-label="Close">
              <X size={18} />
            </Dialog.Close>
            {children}
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function ParticipantAvatar({ name, i, you, managed }) {
  return (
    <div className="avatar">
      <div aria-hidden="true" style={{ animationDelay: -i * 0.4 + "s" }}>
        {name.slice(0, 1).toUpperCase()}
        {(!managed || you) && <b>✓</b>}
      </div>
      {name}
      {you && name !== "You" ? " (you)" : ""}
      {!managed && <small>{!i ? "Host · Ready" : "Ready"}</small>}
    </div>
  );
}
function CountdownTimer({ date, now }) {
  let n = Math.max(0, +new Date(date + "T00:00") - now);
  return (
    <div className="timer">
      {n
        ? [86400, 3600, 60, 1].map((d, i) => (
            <div key={d}>
              {String(
                Math.floor(n / 1000 / d) % (i ? (i === 1 ? 24 : 60) : Infinity),
              ).padStart(2, "0")}
              <small>{["Days", "Hours", "Min", "Sec"][i]}</small>
            </div>
          ))
        : "Exchange day is here!"}
    </div>
  );
}
function GiftProgressTracker({ step, save, busy }) {
  return (
    <div className="track" role="group" aria-label="Gift progress">
      {["Purchased", "Wrapped", "Ready"].map((s, i) => (
        <button
          key={s}
          aria-label={s}
          disabled={busy}
          aria-pressed={i < step}
          onClick={() => save(step === i + 1 ? i : i + 1)}
        >
          <motion.b
            aria-hidden
            animate={{ scale: i < step ? [0.8, 1.2, 1] : 1 }}
          >
            {i < step ? <Check size={17} /> : i + 1}
          </motion.b>
          {s}
        </button>
      ))}
    </div>
  );
}
function InviteCodeCard({ g, notify }) {
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
    location.hostname,
  );
  const [host, choose] = state(loopback ? networkHosts[0] : location.origin);
  const link = host + location.pathname + "#code=" + g.code;
  async function copy(s) {
    try {
      await navigator.clipboard.writeText(s);
      notify("Copied!");
    } catch {
      prompt("Copy this invitation", s);
    }
  }
  return (
    <div className="invite">
      <button onClick={() => copy(g.code)}>
        {g.code} <Copy size={16} />
      </button>
      {host ? (
        <button
          onClick={async () => {
            if (navigator.share) {
              try {
                await navigator.share({ title: g.title, url: link });
                return;
              } catch (e) {
                if (e.name === "AbortError") return;
              }
            }
            await copy(link);
          }}
        >
          <Share2 size={17} />
          {loopback ? "Share Wi-Fi invite" : "Share link"}
        </button>
      ) : (
        <p>Connect to Wi-Fi and reload to share with other devices.</p>
      )}
      {loopback && host && (
        <div className="wifiInfo">
          {networkHosts.length > 1 && (
            <select
              aria-label="Network address"
              value={host}
              onChange={(e) => choose(e.target.value)}
            >
              {networkHosts.map((url) => (
                <option key={url}>{url}</option>
              ))}
            </select>
          )}
          <small>
            Keep this server running. Friends must use the same trusted Wi-Fi.
          </small>
          <button onClick={() => copy(link)}>
            Copy invite link <Copy size={15} />
          </button>
        </div>
      )}
      {host &&
        g.pending.map((p) => {
          let url =
            link +
            "&ticket=" +
            p.ticket +
            "&name=" +
            encodeURIComponent(p.name);
          return (
            <div key={p.name} className="row">
              <span>{p.name} · Pending</span>
              <a
                aria-label={"Email " + p.name}
                href={
                  "mailto:" +
                  encodeURIComponent(p.email) +
                  "?subject=" +
                  encodeURIComponent(g.title) +
                  "&body=" +
                  encodeURIComponent(
                    "Join my Secret Santa, " +
                      p.name +
                      "! Open your personal link privately: " +
                      url,
                  )
                }
              >
                <Mail />
              </a>
              <button aria-label="Copy personal link" onClick={() => copy(url)}>
                <Copy />
              </button>
            </div>
          );
        })}
    </div>
  );
}
function ChristmasLoader() {
  return (
    <div className="busy" role="status">
      <Snowflake />
      <p>Just a moment…</p>
      <div className="bulbs">
        {[1, 2, 3, 4, 5].map((i) => (
          <b key={i} style={{ animationDelay: i * 0.15 + "s" }}>
            ·
          </b>
        ))}
      </div>
    </div>
  );
}
function PlayerTools({ modal, g }) {
  return (
    <div className="row tools">
      <button onClick={() => modal("My wishlist")}>
        <Heart /> My wishlist
      </button>
      <button onClick={() => modal("Inbox")}>
        <Mail /> Inbox ({g.messages.length})
      </button>
    </div>
  );
}
function SecretRevealCard({ g, act, modal, finale, busy }) {
  return (
    <FrostedCard>
      <small className="eyebrow">
        <Lock size={14} /> {g.title}
      </small>
      <p>You’re gifting to</p>
      <h2>{g.recipient.name}</h2>
      <div className="paper">
        <strong>Gift ideas</strong>
        <p>{g.recipient.wish || "No wishes yet. A surprise works too!"}</p>
      </div>
      <Details g={g} />
      <GiftProgressTracker
        busy={busy}
        step={g.step}
        save={(v) => act("progress", { value: v })}
      />
      <Action priority="secondary" onClick={() => modal("Send a secret note")}>
        <Mail /> Send a secret note
      </Action>
      <PlayerTools modal={modal} g={g} />
      {finale}
    </FrostedCard>
  );
}
function Details({ g }) {
  return (
    <div className="details">
      <span>
        <Gift />
        {g.budget}
      </span>
      <span>
        <CalendarDays />
        {new Date(g.date + "T00:00").toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </span>
    </div>
  );
}
function AdminPage({ close }) {
  function leave() {
    if (
      document.querySelector(".organizer[data-dirty=true]") &&
      !confirm("Discard your unsaved exchange changes?")
    )
      return;
    close();
  }
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") leave();
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <main className="adminContent">
      <div className="teamSheet">
        <button
          type="button"
          aria-label="Close"
          className="adminReturn"
          onClick={leave}
        >
          <ArrowLeft size={17} /> Back
        </button>
        <Admin
          initial="signin"
          request={requestJSON}
          day={day}
          future={future}
        />
      </div>
    </main>
  );
}
function App() {
  const [fromInvitation, setFromInvitation] = state(!offline && (params.has("invite") || !!invite));
  const [g, set] = state<Game>(null),
    [screen, go] = state(fromInvitation ? "invitation" : "home"),
    [invited, setInvited] = state(copiedLink),
    [modal, M] = state(
      invite
        ? offline
          ? "Play with friends"
          : "Join an exchange"
        : (params.has("access_token") ||
              params.has("error_description") ||
              location.hash === "#admin" ||
              location.search === "?admin=1") &&
            !offline
          ? "Sign in"
          : "",
    ),
    [busy, B] = state(false),
    [toast, T] = state(""),
    [now, N] = state(Date.now()),
    [invites, I] = state<Invite[]>([]),
    [selected, P] = state(-1),
    [sound, S] = state(true),
    [recent, R] = state<Record<string, string>>(
      JSON.parse(localStorage.games || "{}"),
    );
  const [personal, remember] = state<string>(localStorage.santaLast || "");
  const seq = useRef(0),
    timer = useRef<any>(null),
    reduced = useReducedMotion(),
    demo = g?.code === "DEMO";
  const toastScreen = useRef(screen);
  useEffect(() => {
    if (reduced) return;
    let last = 0;
    const onMove = (event: MouseEvent) => {
      const now = performance.now();
      if (now - last < 22) return;
      last = now;
      const snowflake = document.createElement("div");
      snowflake.className = "cursorSnowflake";
      snowflake.style.left = `${event.clientX}px`;
      snowflake.style.top = `${event.clientY}px`;
      const size = Math.random() * 8 + 2;
      snowflake.style.width = `${size}px`;
      snowflake.style.height = `${size}px`;
      snowflake.style.animationDuration = `${Math.random() * 3 + 2}s`;
      document.body.appendChild(snowflake);
      setTimeout(() => {
        snowflake.remove();
      }, 3000);
    };
    document.addEventListener("mousemove", onMove, { passive: true });
    return () => document.removeEventListener("mousemove", onMove);
  }, [reduced]);
  function notify(s) {
    toastScreen.current = screen;
    T(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(""), 3800);
  }
  function saveTitle(code: string, title: string) {
    const games = { ...recent, [code]: title };
    if (personal && personal !== code && !recent[personal])
      games[personal] = "Previous exchange";
    localStorage.games = JSON.stringify(games);
    R(games);
  }
  const saved = [
    ...new Set([personal, ...Object.keys(recent).reverse()]),
  ].filter((code) => /^[A-F0-9]{16}$/.test(code));
  function removeDeleted(code: string) {
    const remaining = { ...recent };
    delete remaining[code];
    localStorage.games = JSON.stringify(remaining);
    R(remaining);
    if (personal === code) {
      localStorage.removeItem("santaLast");
      remember("");
    }
  }
  function home() {
    setFromInvitation(false);
    P(-1);
    seq.current++;
    set(null);
    setInvited(false);
    go("home");
    M("");
    B(false);
    params.delete("invite");
    history.replaceState(null, "", location.pathname);
  }
  useEffect(() => {
    if (!g) return;
    N(Date.now());
    let t = setInterval(() => N(Date.now()), screen === "lobby" ? 1000 : 30000);
    return () => clearInterval(t);
  }, [screen, g?.code]);
  useEffect(() => {
    if (!g || demo) return;
    let pending = false;
    const t = setInterval(async () => {
      if (busy || pending || document.hidden) return;
      pending = true;
      let n = seq.current;
      try {
        let r = await api({ op: "read", code: g.code });
        if (n === seq.current) set(r);
      } catch (e) {
        if (n !== seq.current) return;
        if (/deleted|Game not found|browser you joined/.test(e.message)) {
          removeDeleted(g.code);
          home();
          notify(e.message);
          return;
        }
        notify("Connection lost. Retrying…");
      } finally {
        pending = false;
      }
    }, 5000);
    return () => clearInterval(t);
  }, [g?.code, busy]);
  async function claim(ticket: string) {
    if (busy) return;
    if (!/^[a-f0-9]{20}$/i.test(ticket.replace(/[\s-]/g, ""))) {
      notify("Enter the 20 characters from your invitation.");
      document
        .querySelector<HTMLInputElement>(".claim input")
        ?.focus({ preventScroll: true });
      return;
    }
    const n = ++seq.current;
    B(true);
    try {
      const result = await requestJSON("/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (await auth()),
        },
        body: JSON.stringify({ op: "redeem", ticket }),
      });
      if (seq.current !== n) return;

      localStorage.santaLast = result.code;
      remember(result.code);
      const next = await api({ op: "read", code: result.code });
      if (seq.current !== n) return;
      saveTitle(next.code, next.title);
      set(next);
      M("");
      go(result.reopened ? "mission" : "draw");
    } catch (e) {
      if (n === seq.current) notify(e.message);
    } finally {
      if (n === seq.current) B(false);
    }
  }
  function startDemo() {
    set({
      title: "North Pole Club",
      code: "DEMO",
      budget: "₹1500",
      date: future,
      players: ["You", "Mia", "Ravi", "Noah", "Zoe", "Ava"],
      pending: [],
      messages: ["Hope you like surprises!"],
      step: 0,
      i: 0,
    });
    go("lobby");
  }
  const pendingCreate = useRef({ form: "", key: "" });
  async function act(op, data: any = {}) {
    if (busy) return;
    let n = ++seq.current;
    B(true);
    try {
      let r: Game;
      if (demo) {
        r = { ...g };
        if (op === "draw")
          r.recipient = {
            name: g.players[1 + Math.floor(Math.random() * 5)],
            wish: "A cozy scarf, dark chocolate or a good mystery novel.",
          };
        if (op === "wish") r.wish = data.value;
        if (op === "progress") r.step = data.value;
        if (op === "message")
          r.messages = [...r.messages, "Demo reply · Thank you, Santa!"];
      } else {
        if (op === "create") {
          const form = JSON.stringify(data);
          if (pendingCreate.current.form !== form)
            pendingCreate.current = {
              form,
              key: Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
                b.toString(16).padStart(2, "0"),
              ).join(""),
            };
          data = { ...data, requestId: pendingCreate.current.key };
        }
        r = await api({ op, code: g?.code, ...data });
        if (op === "create") pendingCreate.current = { form: "", key: "" };
      }
      if (n !== seq.current) return;
      set(r);
      M("");
      if (["create", "join", "read"].includes(op)) {
        saveTitle(r.code, r.title);
        go("lobby");
        I([]);
        if (op === "read" && r.managed) go("mission");
        if (op === "join") {
          celebrate();
          notify("You’re in!");
        }
      }
      if (op === "draw") go("draw");
      if (op === "message")
        notify(
          demo ? "Demo note delivered to the character" : "Sent anonymously!",
        );
      if (op === "wish") notify("Wishlist saved");
      if (op === "progress" && r.step === 3) celebrate();
    } catch (e) {
      if (n !== seq.current) return;
      if (
        /deleted|Game not found|browser you joined/.test(e.message) &&
        op === "read"
      ) {
        removeDeleted(data.code);
        M("");
      }
      notify(e.message);
    } finally {
      if (n === seq.current) B(false);
    }
  }
  const done = g?.date <= day(new Date(now)),
    finale =
      g?.recipient && (done || demo) ? (
        <Action
          priority="primary"

          onClick={() => {
            P(-1);
            go("finale");
          }}
        >
          <Sparkles />
          {demo ? "See the finale" : "Celebrate together"}
        </Action>
      ) : null;
  const create = modal === "Host an exchange",
    join = modal === "Join an exchange",
    wish = modal === "My wishlist";
  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const noteField = e.currentTarget.elements.namedItem("value");
    if (noteField && !String(data.value).trim()) {
      noteField.setCustomValidity(wish ? "Write a wish before saving." : "Write a note before sending.");
      noteField.reportValidity();
      noteField.setCustomValidity("");
      return;
    }
    if (create) act("create", { ...data, invites });
    else if (join)
      act("join", {
        ...data,
        code: String(data.code).trim().toUpperCase(),
        ticket: data.code === invite ? params.get("ticket") : undefined,
      });
    else act(wish ? "wish" : "message", data);
  }
  React.useLayoutEffect(() => {
    if (toastScreen.current !== screen && screen !== "home") T("");
    scrollTo(0, 0);
    P(-1);
  }, [screen]);
  const previousY = useRef(0);
  React.useLayoutEffect(() => {
    if (modal !== "Sign in") return;
    window.scrollTo(0, 0);
    return () => {
      requestAnimationFrame(() => {
        scrollTo(0, previousY.current);
        document
          .querySelector<HTMLElement>("nav .guide")
          ?.focus({ preventScroll: true });
      });
    };
  }, [modal]);
  const openGift = (i) => {
    if (selected >= 0) return;
    P(i);
    const n = seq.current;
    setTimeout(
      () => {
        if (n !== seq.current) return;
        celebrate();
        go(screen === "draw" ? "mission" : "end");
        P(-1);
      },
      reduced ? 0 : 2980,
    );
  };
  return (
    <div
      className={
        "experience " +
        (modal === "Sign in" ? "adminScreen" : screen) +
        (selected >= 0 ? " opening" : "") +
        (invited ? " invited" : "")
      }
      onPointerDown={() => {
        if (sound && window.AudioContext) {
          ctx ??= new AudioContext();
          ctx.resume();
        }
      }}
    >
      <Film
        screen={screen}
        opening={selected >= 0}
        locked={invited}
        sound={sound}
      />
      {!invited && !fromInvitation && modal !== "Sign in" && (
        <Pill
          M={(v) => {
            previousY.current = scrollY;
            M(v);
          }}
          screen={screen}
          home={home}
          sound={sound}
          S={S}
          offline={offline}
        />
      )}
      {modal === "Sign in" ? (
        <AdminPage close={() => M("")} />
      ) : (
        <main>
          <AnimatePresence mode="wait">
            <motion.div
              key={screen}
              className="page"
              tabIndex={-1}
              onAnimationComplete={() => {
                if (
                  screen !== "home" &&
                  !document.querySelector("[role=dialog]") &&
                  document.activeElement === document.body
                )
                  document
                    .querySelector<HTMLElement>(".page")
                    ?.focus({ preventScroll: true });
              }}
              initial={{ opacity: 0, y: 14, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: -10,
                scale: 0.995,
                transition: {
                  duration: screen === "mission" || reduced ? 0 : 0.14,
                },
              }}
              transition={{
                duration: reduced ? 0 : 0.32,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {screen === "invitation" ? (
                <div className="privateEntry">
                  <h1>Your gift awaits.</h1>
                  <Action
                    priority="primary"
                    disabled={busy}
                    onClick={() =>
                      invite
                        ? M("Join an exchange")
                        : claim(params.get("invite") || "")
                    }
                  >
                    {busy ? "Opening…" : invite ? "Join exchange" : "Open my gift"}
                  </Action>
                </div>
              ) : screen === "home" ? (
                <Journey
                  {...{
                    offline,
                    M,
                    startDemo,
                    claim,
                    busy,
                    last: personal,
                    locked: invited,
                  }}
                />
              ) : (
                <>
                  {(screen === "lobby" || screen === "mission") && (
                    <button
                      className="back"
                      onClick={() => {
                        if (screen === "lobby") home();
                        else {
                          seq.current++;
                          P(-1);
                          go("lobby");
                        }
                      }}
                    >
                      {screen === "mission" ? (
                        <>
                          <EyeOff size={16} />
                          Hide recipient
                        </>
                      ) : (
                        <>
                          <ArrowLeft size={16} />
                          Home
                        </>
                      )}
                    </button>
                  )}
                  {screen === "lobby" && (
                    <FrostedCard>
                      <small className="eyebrow">
                        <Users size={15} /> Gift exchange
                      </small>
                      <h2>{g.title}</h2>
                      <Details g={g} />
                      <CountdownTimer date={g.date} now={now} />
                      {!g.recipient && !demo && !g.managed && (
                        <InviteCodeCard g={g} notify={notify} />
                      )}
                      <Details g={g} />
                      <CountdownTimer date={g.date} now={now} />
                      {!g.recipient && !demo && !g.managed && (
                        <InviteCodeCard g={g} notify={notify} />
                      )}
                      <div className="row">
                        <strong>
                          {g.players.length} {g.managed ? "players" : "joined"}
                        </strong>
                        <span>
                          {g.recipient
                            ? "Draw complete"
                            : g.players.length < 3
                              ? "Need " + (3 - g.players.length) + " more"
                              : "Ready to draw"}
                        </span>
                      </div>
                      <div className="bar">
                        <motion.div
                          animate={{
                            width:
                              Math.min(100, (g.players.length / 3) * 100) + "%",
                          }}
                        />
                      </div>
                      <div className="people">
                        {g.players.map((name, i) => (
                          <ParticipantAvatar
                            key={i}
                            name={name}
                            i={i}
                            you={i === g.i}
                            managed={g.managed}
                          />
                        ))}
                      </div>
                      <p>
                        One gift each. Stay within budget and keep your identity
                        secret until exchange day.
                      </p>
                      <PlayerTools modal={M} g={g} />
                      {g.recipient ? (
                        <Action
                          priority={finale ? "secondary" : "primary"}
                          onClick={() => go("mission")}
                        >
                          <Eye /> View saved match
                        </Action>
                      ) : g.i === 0 ? (
                        <Action
                          priority="primary"
                          disabled={g.players.length < 3 || busy}
                          onClick={() =>
                            g.pending.length
                              ? M("Start without pending guests?")
                              : act("draw")
                          }
                        >
                          <Gift /> Draw names
                        </Action>
                      ) : (
                        <p>Waiting for the host to start the draw…</p>
                      )}
                      {finale}
                    </FrostedCard>
                  )}
                {screen === "mission" && (
                  <SecretRevealCard
                    busy={busy}
                    g={g}
                    act={act}
                    modal={M}
                    finale={finale}
                  />
                )}
                {["draw", "finale", "end"].includes(screen) && (
                  <div className="cinema">
                    {screen === "end" ? (
                      <>
                        <h2>
                          The best gifts are the{" "}
                          <em>
                            <Swash ch="M" />
                            emories
                          </em>{" "}
                          we make.
                        </h2>
                        <Action priority="primary" onClick={home}>
                          Return home
                        </Action>
                      </>
                    ) : (
                      <>
                        <h2>
                          {screen === "draw" ? (
                            <>
                              A{" "}
                              <em>
                                <Swash ch="G" />
                                ift
                              </em>{" "}
                              awaits.
                            </>
                          ) : (
                            <>
                              It’s{" "}
                              <em>
                                <Swash ch="E" />
                                xchange
                              </em>{" "}
                              day.
                            </>
                          )}
                        </h2>
                        <button
                          className="present"
                          disabled={selected >= 0}
                          aria-label="Tap the gift to reveal your recipient"
                          onClick={() => openGift(0)}
                        >
                          <span className="tapGesture" aria-hidden="true">
                            <span className="tapRing" />
                            <Pointer />
                          </span>
                        </button>
                        <p className="tapPrompt">
                          Tap the gift to reveal your recipient
                        </p>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      )}
      {modal && modal !== "Sign in" && (
        <FestiveModal title={modal} close={() => M("")}>
          {modal === "Saved exchanges" ? (
            <>
              <p>Open your exchange in private. Your match stays the same.</p>
              <div className="exchangeList">
                {saved.map((code) => (
                  <button
                    className="exchangeRow"
                    key={code}
                    disabled={busy}
                    onClick={() => act("read", { code })}
                  >
                    <Gift />
                    <span>{recent[code] || "View saved match"}</span>
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </>
          ) : modal === "Play with friends" ? (
            <Friends
              close={() => M("")}
              invite={invite}
              celebrate={() => celebrate()}
            />
          ) : modal === "How to play" ? (
            <>
              <div className="guideSteps">
                <section>
                  <Ticket />
                  <div>
                    <h3>Open your invitation</h3>
                    <p>
                      Follow your private link or enter your code, then choose{" "}
                      <strong>Open my gift</strong>.
                    </p>
                    {saved.length > 0 && (
                      <Action
                        priority="utility"
                        onClick={() => M("Saved exchanges")}
                      >
                        <History size={16} />
                        Saved exchanges
                      </Action>
                    )}
                  </div>
                </section>
                <section>
                  <Gift />
                  <div>
                    <h3>Reveal your match</h3>
                    <p>
                      Tap the gift to see who you’re shopping for. Keep their
                      name a secret.
                    </p>
                  </div>
                </section>
                <section>
                  <Heart />
                  <div>
                    <h3>Plan your gift</h3>
                    <p>
                      Check their wishlist, send a secret note and track your
                      gift.
                    </p>
                  </div>
                </section>
              </div>
              {!offline && (
                <p className="hostHint">
                  Hosting an exchange? Choose <strong>Admin access</strong> to
                  invite your group.
                </p>
              )}
              <div className="guideFooter">
                <Action
                  priority="utility"
                  onClick={() => {
                    M("");
                    startDemo();
                  }}
                >
                  <Play size={16} />
                  Try a sample game
                </Action>
              </div>
            </>
          ) : modal === "Inbox" ? (
            g.messages.length ? (
              g.messages.map((m, i) => (
                <p className="paper" key={i}>
                  {m}
                </p>
              ))
            ) : (
              <p>No secret notes yet.</p>
            )
          ) : modal.startsWith("Start without") ? (
            <>
              <p>
                Only the {g.players.length} {g.managed ? "players" : "joined"}{" "}
                players will be included. All invitations will close
                permanently.
              </p>
              <Action priority="primary" onClick={() => act("draw")}>
                Draw now
              </Action>
            </>
          ) : (
            <form onSubmit={submit}>
              {create && (
                <>
                  <label>
                    Game name
                    <input
                      name="title"
                      pattern={".*\\S.*"}
                      placeholder="The Christmas crew"
                      required
                      maxLength={40}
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
                          id="exchangeBudget"
                          name="amount"
                          type="number"
                          aria-label="Gift budget"
                          step="0.01"
                          inputMode="decimal"
                          min="0.01"
                          max="100000000"
                          placeholder="1000"
                          required
                        />
                      </div>
                    </div>
                    <label>
                      Exchange date
                      <input
                        type="date"
                        name="date"
                        required
                        min={day()}
                        defaultValue={future}
                      />
                    </label>
                  </div>
                </>
              )}
              {join && (
                <label>
                  Invite code
                  <input
                    name="code"
                    required
                    placeholder="Enter your code"
                    defaultValue={invite || ""}
                  />
                </label>
              )}
              {create || join ? (
                <>
                  <label>
                    Your name
                    <input
                      name="name"
                      autoComplete="given-name"
                      pattern={".*\\S.*"}
                      required
                      maxLength={40}
                      placeholder="First name"
                      defaultValue={join ? params.get("name") || "" : ""}
                    />
                  </label>
                  {create && (
                    <>
                      <strong>Invite friends · {invites.length}</strong>
                      {invites.map((v, i) => (
                        <div key={i} className="row">
                          {["name", "email"].map((k) => (
                            <input
                              key={k}
                              aria-label={"Guest " + (i + 1) + " " + k}
                              type={k === "email" ? k : "text"}
                              required
                              maxLength={k === "name" ? 40 : 200}
                              pattern={k === "name" ? ".*\\S.*" : undefined}
                              placeholder={k}
                              value={v[k]}
                              onChange={(e) =>
                                I(
                                  invites.map((x, j) =>
                                    i === j ? { ...x, [k]: e.target.value } : x,
                                  ),
                                )
                              }
                            />
                          ))}
                          <button
                            type="button"
                            aria-label={"Remove guest " + (i + 1)}
                            onClick={() => I(invites.filter((_, j) => j !== i))}
                          >
                            <X />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="add"
                        onClick={() => I([...invites, { name: "", email: "" }])}
                      >
                        <Plus />
                        Add participant
                      </button>
                      <small>
                        Send personal links from the lobby, or share a group
                        code.
                      </small>
                    </>
                  )}
                  <small>
                    Return in this browser. Clearing site data removes access.
                  </small>
                </>
              ) : (
                <textarea
                  aria-label={wish ? "My wishlist" : "Anonymous note"}
                  name="value"
                  required
                  maxLength={wish ? 400 : 300}
                  defaultValue={wish ? g.wish : ""}
                  placeholder={
                    wish
                      ? "What would make you smile?"
                      : "Write a note without signing your name…"
                  }
                />
              )}
              <Action priority="primary" disabled={busy}>
                {create
                  ? "Create exchange"
                  : join
                    ? "Join exchange"
                    : wish
                      ? "Save wishlist"
                      : "Send anonymously"}
              </Action>
            </form>
          )}
        </FestiveModal>
      )}
      {busy && <ChristmasLoader />}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.querySelector("#root")).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
);
