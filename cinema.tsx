import { Action } from "./button";
import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Signature } from "./signature";
import {
  Snowflake,
  ArrowRight,
  Ticket,
  Users,
  Play,
  Volume2,
  VolumeX,
  ChevronDown,
  CircleHelp,
  User,
} from "lucide-react";

const captions = [
  [0, 0, 17, 35],
  [39, 52, 71, 87],
  [91, 103, 126, 140],
];
const smoothstep = (x: number) => x * x * (3 - 2 * x);
function syncTitles(i: number) {
  const story = document.querySelector<HTMLElement>(".journey");
  if (story) {
    const done = i >= 103 || (story.dataset.finished === "true" && i >= 99);
    if (story.dataset.finished !== String(done)) {
      const fromPrompt = story.querySelector(".scrollPrompt:focus-visible");
      story.dataset.finished = String(done);
      if (done && fromPrompt)
        story
          .querySelector<HTMLElement>(".claim input")
          ?.focus({ preventScroll: true });
    }
  }

  document.querySelectorAll<HTMLElement>(".storyTitle").forEach((el, k) => {
    const [a, b, c, d] = captions[k];
    const raw = Math.min(
      b === a ? 1 : clamp((i - a) / (b - a)),
      clamp((d - i) / (d - c)),
    );
    const alpha = smoothstep(raw);
    el.style.opacity = String(alpha);
    el.style.transform =
      "translate3d(0," + (1 - alpha) * (i < c ? 16 : -16) + "px,0)";
    el.setAttribute("aria-hidden", String(raw <= 0.01));
  });
}
type SwashLetter = "G" | "P" | "S" | "E" | "M";
export function Swash({ ch }: { ch: SwashLetter }) {
  const cap = ch.toUpperCase() as SwashLetter;
  return <span className={"swash swash" + cap}>{cap}</span>;
}
// @ts-ignore Vite embeds the WebP sequence for offline playback.
import film from "./film.bin?raw";
// @ts-ignore Vite embeds the synced video audio track for offline playback.
import filmAudioUrl from "./film-audio.mp3";
const frames: string[] = film.trim().split("\n");
// A cold connection can still show the nearest available scene. Do not
// cross the closed-box boundary on the home screen.
const previews = frames.map((_, i) => {
  if (frames[i]) return i;
  for (let distance = 1; distance < frames.length; distance++) {
    if (frames[i - distance]) return i - distance;
    if (frames[i + distance] && (i > 110 || i + distance <= 110))
      return i + distance;
  }
  return 0;
});
const clamp = (n: number) => Math.max(0, Math.min(1, n));
let sharedAudio: HTMLAudioElement | null = null;
let audioUnlocked = false;
function getFilmAudio() {
  if (!sharedAudio) {
    sharedAudio = new Audio(filmAudioUrl);
    sharedAudio.preload = "auto";
  }
  return sharedAudio;
}
export function Film({ screen, opening, locked = false, sound = true }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    motionOff = useReducedMotion(),
    soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => {
    const audio = getFilmAudio();
    audio.muted = !sound;
    if (!sound) audio.pause();
  }, [sound]);
  useEffect(() => {
    const unlock = () => {
      audioUnlocked = true;
      const audio = getFilmAudio();
      audio.muted = !soundRef.current;
      if (soundRef.current && screen === "draw" && opening) {
        audio.currentTime = 9;
        audio.volume = 0.85;
        audio.play().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("wheel", unlock, { passive: true });
    window.addEventListener("film-audio-unlock", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("wheel", unlock);
      window.removeEventListener("film-audio-unlock", unlock);
    };
  }, [screen, opening]);
  useEffect(() => {
    const audio = getFilmAudio();
    if (soundRef.current && audioUnlocked && (screen === "draw" || screen === "finale") && opening) {
      audio.muted = false;
      audio.volume = 0.85;
      audio.currentTime = 9;
      audio.play().catch(() => {});
    } else if (screen !== "home") {
      audio.pause();
    }
  }, [screen, opening]);
  useEffect(() => {
    const c = canvas.current,
      ctx = c.getContext("2d", { alpha: false }),
      cache = new Map<number, HTMLImageElement>();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    let raf = 0,
      last = -1,
      active = true,
      warmTimer = 0,
      pauseTimer = 0,
      start = performance.now(),
      prevTime = 0,
      target = locked && screen === "home" ? 1 : 0,
      pos = locked && screen === "home" ? 1 : 0;
    const get = (i: number) => {
      if (i < 0 || i >= frames.length) return;
      if (!cache.has(i)) {
        const img = new Image();
        img.decoding = "async";
        const raw = frames[i];
        img.src =
          (raw.startsWith("/9j/")
            ? "data:image/jpeg;base64,"
            : "data:image/webp;base64,") + raw;
        const wake = () => {
          if (!raf && active) raf = requestAnimationFrame(paint);
        };
        img.decode ? img.decode().then(wake, wake) : (img.onload = wake);
        cache.set(i, img);
      }
      return cache.get(i);
    };
    let warmIdx = screen === "home" ? 0 : 110;
    const warmEnd = screen === "home" ? 110 : 191;
    const warmBatch = () => {
      if (!active || warmIdx > warmEnd) return;
      for (let k = 0; k < 6 && warmIdx <= warmEnd; k++, warmIdx++) get(warmIdx);
      warmTimer = window.setTimeout(warmBatch, 16);
    };
    warmBatch();
    const onScroll = () => {
      if (!raf && active && screen === "home")
        raf = requestAnimationFrame(paint);
      target =
        locked && screen === "home"
          ? 1
          : clamp(
              window.scrollY /
                Math.max(1, document.documentElement.scrollHeight - innerHeight),
            );
    };
    function paint(t: number) {
      raf = 0;
      if (!active) return;
      const dt = prevTime
        ? Math.min(0.05, Math.max(0.001, (t - prevTime) / 1000))
        : 1 / 60;
      prevTime = t;
      let i: number;
      if (screen === "home") {
        if (locked) pos = 1;
        else if (motionOff) pos = [0, 60, 110][Math.round(target * 2)] / 110;
        else {
          const diff = target - pos;
          pos =
            Math.abs(diff) <= 0.0002
              ? target
              : pos + diff * (1 - Math.exp(-8.5 * dt));
        }
        i = Math.round(pos * 110);
        syncTitles(pos * 110);
        if (soundRef.current && audioUnlocked && !locked) {
          const audio = getFilmAudio();
          const targetTime = ((pos * 110) / 192) * 12;
          if (Math.abs(pos - target) > 0.002) {
            clearTimeout(pauseTimer);
            audio.muted = false;
            audio.volume = 0.72;
            if (Math.abs(audio.currentTime - targetTime) > 0.35) {
              audio.currentTime = targetTime;
            }
            if (audio.paused) audio.play().catch(() => {});
            pauseTimer = window.setTimeout(() => {
              if (active) audio.pause();
            }, 260);
          }
        }
      } else if (screen === "invitation") i = 110;
      else if (screen === "lobby") i = 64;
      else if (screen === "draw" || screen === "finale") {
        i = opening
          ? Math.min(191, 144 + Math.floor((t - start) * 0.016))
          : motionOff
            ? 144
            : Math.min(144, 110 + Math.floor((t - start) * 0.025));
      } else i = 191;
      const ready = (idx: number) => {
        const im = get(idx);
        return im?.complete && im.naturalWidth ? im : undefined;
      };
      let drawIdx = i;
      let img = ready(i);
      if (!img) {
        for (let d = 1; d <= 6; d++) {
          const left = ready(i - d);
          const right = ready(i + d);
          if (left || right) {
            img = left || right;
            drawIdx = left ? i - d : i + d;
            break;
          }
        }
      }
      if (img && (drawIdx !== last || last === -1)) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        last = drawIdx;
        c.dataset.frame = String(drawIdx);
      }
      for (let j = 1; j <= 12; j++) {
        get(i + j * (target < pos ? -1 : 1));
        get(i - j * (target < pos ? -1 : 1));
      }
      if (
        (screen === "home" && !motionOff && Math.abs(pos - target) > 0.0002) ||
        ((screen === "draw" || screen === "finale") &&
          i < (opening ? 191 : 144))
      )
        raf = requestAnimationFrame(paint);
    }
    onScroll();
    if (!raf) raf = requestAnimationFrame(paint);
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      active = false;
      clearTimeout(warmTimer);
      clearTimeout(pauseTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [screen, opening, motionOff, locked]);
  return (
    <div className="film" aria-hidden>
      <canvas width={1920} height={1080} ref={canvas} />
      <div className="veil" />
      {Array.from({ length: 46 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37.79) % 100) + "%",
            width: 1 + (i % 4),
            animationDuration: 8 + (i % 11) + "s",
            animationDelay: -i * 1.77 + "s",
          }}
        />
      ))}
    </div>
  );
}

export function Journey({
  offline,
  M,
  startDemo,
  claim,
  busy,
  last = "",
  locked = false,
}) {
  const autoRaf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(autoRaf.current), []);
  function advance() {
    window.dispatchEvent(new Event("film-audio-unlock"));
    const endY = Math.max(
      0,
      document.documentElement.scrollHeight - innerHeight,
    );
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.scrollTo({ top: endY, behavior: "instant" });
      return;
    }
    cancelAnimationFrame(autoRaf.current);
    const startY = window.scrollY;
    const dist = endY - startY;
    if (Math.abs(dist) < 2) return;
    const duration = Math.max(
      1200,
      Math.round((Math.abs(dist) / Math.max(1, endY)) * 3200),
    );
    const t0 = performance.now();
    const cancel = () => {
      cancelAnimationFrame(autoRaf.current);
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchstart", cancel);
      window.removeEventListener("keydown", cancel);
    };
    window.addEventListener("wheel", cancel, { passive: true });
    window.addEventListener("touchstart", cancel, { passive: true });
    window.addEventListener("keydown", cancel, { passive: true });
    const step = (now: number) => {
      const p = clamp((now - t0) / duration);
      const eased =
        p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      window.scrollTo(0, startY + dist * eased);
      if (p < 1) autoRaf.current = requestAnimationFrame(step);
      else cleanup();
    };
    autoRaf.current = requestAnimationFrame(step);
  }

  React.useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const panel = document.querySelector<HTMLElement>(".journey");
    const fit = () => {
      const typing = document.activeElement?.matches(".claim input");
      const inset =
        typing && viewport
          ? Math.max(
              0,
              document.documentElement.clientHeight -
                viewport.height -
                viewport.offsetTop,
            )
          : 0;
      panel?.style.setProperty("--keyboard", inset + "px");
    };
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    document.addEventListener("focusout", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      document.removeEventListener("focusout", fit);
    };
  }, []);
  React.useLayoutEffect(() => {
    syncTitles(
      locked
        ? 110
        : Number(document.querySelector("canvas")?.dataset.frame || 0),
    );
  }, [locked]);
  return (
    <div className="journey">
      <h1 className="storyTitle">
        The magic is
        <br />
        in the{" "}
        <em>
          <Swash ch="G" />
          iving
        </em>
      </h1>
      <h2 className="storyTitle">
        Gather your{" "}
        <em>
          <Swash ch="P" />
          eople.
        </em>
      </h2>
      <h2 className="storyTitle">
        Draw a name.
        <br />
        Keep it{" "}
        <em>
          <Swash ch="S" />
          ecret.
        </em>
      </h2>
      {!offline && (
        <button
          className="skipStory"
          onClick={() => {
            scrollTo({
              top: document.documentElement.scrollHeight,
              behavior: "instant",
            });
            syncTitles(110);
            document
              .querySelector<HTMLElement>(".claim input")
              ?.focus({ preventScroll: true });
          }}
        >
          Skip to gift and team options
        </button>
      )}
      <button className="scrollPrompt" onClick={advance}>
        Scroll
        <ChevronDown aria-hidden="true" />
      </button>
      <div className="nextActions">
        {offline ? (
          <>
            <Action priority="primary" className="lead" onClick={startDemo}>
              <Play aria-hidden="true" />
              Start a sample game
            </Action>
            <Action
              priority="secondary"
              className="soft"
              onClick={() => M("Play with friends")}
            >
              <Users aria-hidden="true" />
              Play with friends
            </Action>
          </>
        ) : (
          <>
            <form
              className="claim"
              onSubmit={(e) => {
                e.preventDefault();
                claim(String(new FormData(e.currentTarget).get("secret")));
              }}
            >
              <label>
                <Ticket />
                <input
                  name="secret"
                  defaultValue={
                    new URLSearchParams(location.hash.slice(1)).get("invite") ||
                    ""
                  }
                  aria-label="Secret code"
                  spellCheck={false}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  autoComplete="off"
                  required
                  maxLength={64}
                  placeholder="Enter secret code"
                />
              </label>
              <Action disabled={busy} priority="primary" className="lead">
                Open my gift <ArrowRight />
              </Action>
            </form>
            <div className="under">
              <button onClick={() => M("How to play")}>
                <CircleHelp aria-hidden="true" />
                How to play
              </button>
              {last && (
                <button onClick={() => M("Saved match")}>My match</button>
              )}
            </div>
          </>
        )}
        <p className="credit">
          <span>Built in ❤️ with Hyderabad by</span>
          <Signature
            text="Prem Jones"
            fontSize={18}
            duration={0.85}
            className="creditSig"
            inView
            loop
          />
        </p>
      </div>
    </div>
  );
}
export function Pill({ M, screen, home, sound, S, offline = false }) {
  const atHome = screen === "home";
  return (
    <header>
      <nav aria-label="Game navigation">
        <button
          className="flake"
          aria-label="Return to the forest"
          onClick={() => {
            if (atHome)
              window.scrollTo({
                top: 0,
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              });
            else home();
          }}
        >
          <Snowflake aria-hidden="true" />
        </button>
        {offline ? (
          <button
            className="guide"
            onClick={() => M("How to play")}
            aria-label="How to play"
          >
            <CircleHelp />
            <span>How to play</span>
          </button>
        ) : (
          <button
            className="guide"
            onClick={() => M("Sign in")}
            aria-label="Admin access"
          >
            <User />
            <span>Admin access</span>
          </button>
        )}
        <button
          className="audioSwap"
          aria-label={sound ? "Mute" : "Enable sound"}
          onClick={() => S(!sound)}
        >
          <Volume2 aria-hidden={!sound} />
          <VolumeX aria-hidden={sound} />
        </button>
      </nav>
    </header>
  );
}
