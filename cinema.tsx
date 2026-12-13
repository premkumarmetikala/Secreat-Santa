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
type FilmAudioState = {
  ctx: AudioContext | null;
  gain: GainNode | null;
  filter: BiquadFilterNode | null;
  rawBytes: Promise<ArrayBuffer> | null;
  buffer: AudioBuffer | null;
  revBuffer: AudioBuffer | null;
  loopSrc: AudioBufferSourceNode | null;
  doorSrc: AudioBufferSourceNode | null;
  doorGain: GainNode | null;
  doorDir: number;
  startedAt: number;
  startedOffset: number;
  rate: number;
  unlocked: boolean;
};
const filmAudio: FilmAudioState = {
  ctx: null,
  gain: null,
  filter: null,
  rawBytes: null,
  buffer: null,
  revBuffer: null,
  loopSrc: null,
  doorSrc: null,
  doorGain: null,
  doorDir: 0,
  startedAt: 0,
  startedOffset: 0,
  rate: 1,
  unlocked: false,
};
function reverseAudioBuffer(ctx: AudioContext, buf: AudioBuffer) {
  const rev = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const src = buf.getChannelData(ch);
    const dst = rev.getChannelData(ch);
    for (let i = 0, n = src.length; i < n; i++) dst[i] = src[n - 1 - i];
  }
  return rev;
}
function preloadAudioBytes() {
  if (!filmAudio.rawBytes && typeof window !== "undefined") {
    filmAudio.rawBytes = fetch(filmAudioUrl)
      .then((r) => r.arrayBuffer())
      .catch(() => new ArrayBuffer(0));
  }
  return filmAudio.rawBytes;
}
function ensureAudioGraph(onReady?: () => void) {
  if (typeof window === "undefined") return;
  if (!filmAudio.ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx: AudioContext = new AC();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 4800;
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    filter.connect(gain);
    gain.connect(ctx.destination);
    filmAudio.ctx = ctx;
    filmAudio.filter = filter;
    filmAudio.gain = gain;
  }
  if (!filmAudio.buffer && filmAudio.ctx) {
    const ctx = filmAudio.ctx;
    preloadAudioBytes()
      ?.then((ab) => (ab.byteLength ? ctx.decodeAudioData(ab.slice(0)) : null))
      .then((buf) => {
        if (!buf) return;
        filmAudio.buffer = buf;
        filmAudio.revBuffer = reverseAudioBuffer(ctx, buf);
        startAmbientLoop();
        onReady?.();
      })
      .catch(() => {});
  }
}
function startAmbientLoop() {
  const { ctx, buffer, filter, loopSrc, unlocked } = filmAudio;
  if (!ctx || !buffer || !filter || loopSrc || !unlocked) return;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = 0.4;
  src.loopEnd = Math.min(8.4, Math.max(2, buffer.duration - 3.4));
  src.connect(filter);
  src.start(0, src.loopStart);
  filmAudio.loopSrc = src;
}
function updateAmbientAudio(
  enabled: boolean,
  gainTarget: number,
  freqTarget: number,
  tau = 0.22,
) {
  const { ctx, gain, filter, unlocked } = filmAudio;
  if (!ctx || !gain || !filter) return;
  const now = ctx.currentTime;
  if (!enabled || !unlocked || document.hidden || ctx.state !== "running") {
    gain.gain.setTargetAtTime(0, now, 0.08);
    return;
  }
  startAmbientLoop();
  gain.gain.setTargetAtTime(gainTarget, now, tau);
  filter.frequency.setTargetAtTime(freqTarget, now, tau);
}
function stopDoorCue(tau = 0.12) {
  const { ctx, doorSrc, doorGain } = filmAudio;
  if (!ctx || !doorSrc || !doorGain) {
    filmAudio.doorDir = 0;
    return;
  }
  const now = ctx.currentTime;
  doorGain.gain.cancelScheduledValues(now);
  doorGain.gain.setTargetAtTime(0, now, tau);
  const old = doorSrc;
  setTimeout(() => {
    try {
      old.stop();
      old.disconnect();
    } catch {}
  }, Math.round(tau * 4500));
  filmAudio.doorSrc = null;
  filmAudio.doorGain = null;
  filmAudio.doorDir = 0;
}
function syncDoorCue(enabled: boolean, pos: number, target: number, dt: number) {
  const { ctx, buffer, revBuffer, unlocked } = filmAudio;
  if (
    !ctx ||
    !buffer ||
    !revBuffer ||
    !unlocked ||
    !enabled ||
    document.hidden ||
    ctx.state !== "running"
  ) {
    stopDoorCue(0.08);
    return;
  }
  const diff = target - pos;
  const absDiff = Math.abs(diff);
  // Only sync the door opening/entering and closing cue in the doorway zone (~frame 50..110).
  if (pos < 0.45 || absDiff <= 0.0005) {
    stopDoorCue(0.14);
    return;
  }
  const now = ctx.currentTime;
  const dir = diff > 0 ? 1 : -1;
  const videoTime = clamp(pos) * ((110 / 192) * 12);
  const desiredOffset = Math.max(
    0,
    Math.min(
      buffer.duration - 0.1,
      dir === 1 ? videoTime : buffer.duration - videoTime,
    ),
  );
  const frameDeltaSec = ((absDiff * 110) / 192) * 12;
  const desiredRate = Math.max(
    0.75,
    Math.min(2.1, (frameDeltaSec / Math.max(0.01, dt)) * 0.22 + 0.85),
  );
  const estOffset =
    filmAudio.startedOffset + (now - filmAudio.startedAt) * filmAudio.rate;
  if (
    filmAudio.doorDir !== dir ||
    !filmAudio.doorSrc ||
    !filmAudio.doorGain ||
    Math.abs(estOffset - desiredOffset) > 0.45
  ) {
    stopDoorCue(0.035);
    const src = ctx.createBufferSource();
    src.buffer = dir === 1 ? buffer : revBuffer;
    src.playbackRate.value = desiredRate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.55, now + 0.045);
    src.connect(g);
    g.connect(ctx.destination);
    src.start(0, desiredOffset);
    filmAudio.doorSrc = src;
    filmAudio.doorGain = g;
    filmAudio.doorDir = dir;
    filmAudio.startedAt = now;
    filmAudio.startedOffset = desiredOffset;
    filmAudio.rate = desiredRate;
  } else {
    filmAudio.doorSrc.playbackRate.setTargetAtTime(desiredRate, now, 0.06);
    filmAudio.doorGain.gain.setTargetAtTime(0.55, now, 0.06);
    filmAudio.rate = desiredRate;
  }
}
function playGiftRevealAudio(enabled: boolean) {
  const { ctx, buffer, unlocked } = filmAudio;
  if (!enabled || !unlocked || !ctx || !buffer) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  stopDoorCue(0.08);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const g = ctx.createGain();
  const now = ctx.currentTime;
  g.gain.setValueAtTime(0.01, now);
  g.gain.linearRampToValueAtTime(0.85, now + 0.12);
  g.gain.setTargetAtTime(0, now + 2.8, 0.25);
  src.connect(g);
  g.connect(ctx.destination);
  const offset = Math.min(8.8, Math.max(0, buffer.duration - 3.2));
  src.start(0, offset, Math.max(0.5, buffer.duration - offset));
}
export function Film({ screen, opening, locked = false, sound = true }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    motionOff = useReducedMotion(),
    soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => {
    if (!sound) {
      updateAmbientAudio(false, 0, 2800, 0.08);
      stopDoorCue(0.08);
    } else if (filmAudio.unlocked) {
      updateAmbientAudio(
        true,
        screen === "home" ? 0.24 : 0.18,
        screen === "home" ? 3200 : 2600,
        0.25,
      );
    }
  }, [sound, screen]);
  useEffect(() => {
    preloadAudioBytes();
    const applyState = () => {
      if (soundRef.current && filmAudio.unlocked) {
        updateAmbientAudio(
          true,
          screen === "home" ? 0.44 : 0.28,
          screen === "home" ? 5600 : 3800,
          0.22,
        );
      }
    };
    const unlock = () => {
      ensureAudioGraph(applyState);
      const ctx = filmAudio.ctx;
      if (!ctx) return;
      const markRunning = () => {
        if (ctx.state === "running") {
          filmAudio.unlocked = true;
          startAmbientLoop();
          applyState();
        }
      };
      if (ctx.state === "running") markRunning();
      else ctx.resume().then(markRunning).catch(() => {});
    };
    const onVis = () => {
      if (document.hidden) {
        updateAmbientAudio(false, 0, 2800, 0.06);
        stopDoorCue(0.06);
      } else if (soundRef.current && filmAudio.unlocked) {
        applyState();
      }
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("click", unlock, { passive: true });
    window.addEventListener("film-audio-unlock", unlock);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("film-audio-unlock", unlock);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [screen]);
  useEffect(() => {
    if ((screen === "draw" || screen === "finale") && opening) {
      updateAmbientAudio(soundRef.current, 0.12, 2000, 0.18);
      playGiftRevealAudio(soundRef.current);
    } else if (screen !== "home") {
      stopDoorCue(0.08);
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
        if (soundRef.current && filmAudio.unlocked && !locked) {
          const motion = clamp(Math.abs(target - pos) * 14);
          const gainTarget = 0.42 + motion * 0.43;
          const freqTarget = 4800 + pos * 3600 + motion * 8500;
          updateAmbientAudio(
            true,
            gainTarget,
            freqTarget,
            motion > 0.05 ? 0.14 : 0.45,
          );
          syncDoorCue(true, pos, target, dt);
        } else {
          stopDoorCue(0.08);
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
