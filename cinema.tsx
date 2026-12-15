import { Action } from "./button";
import React, { useEffect, useRef, useState } from "react";
const useReducedMotion = () => {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
};
const LazySignature = React.lazy(() =>
  import("./signature").then((m) => ({ default: m.Signature })),
);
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
  Loader2,
} from "lucide-react";

const captions = [
  [0, 0, 17, 35],
  [39, 52, 71, 87],
  [91, 103, 126, 140],
];
const smoothstep = (x: number) => x * x * (3 - 2 * x);
let creditWarmed = false;
function warmCredit() {
  if (creditWarmed || typeof window === "undefined") return;
  creditWarmed = true;
  window.dispatchEvent(new Event("film-credit-ready"));
}
function syncTitles(i: number) {
  if (i >= 75) warmCredit();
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
// @ts-ignore Vite embeds the synced video audio track for offline playback.
import filmAudioUrl from "./film-audio.mp3";
// @ts-ignore Vite embeds the uploaded bells audio track for offline playback.
import bellsAudioUrl from "./bells-audio.mp3";
let frames: string[] = Array(192).fill("");
let homePromise: Promise<void> | null = null;
let revealPromise: Promise<void> | null = null;
let homeComplete = false;
let revealComplete = false;
let filmAbort: AbortController | null = null;
const homeListeners = new Set<(idx: number) => void>();
const revealListeners = new Set<(idx: number) => void>();

function pauseFilmDownloads() {
  if (filmAbort) {
    filmAbort.abort();
    filmAbort = null;
    if (!homeComplete) homePromise = null;
    if (!revealComplete) revealPromise = null;
  }
}

async function streamFrames(
  url: string,
  offset: number,
  maxCount: number,
  listeners: Set<(idx: number) => void>,
  signal: AbortSignal,
  onFinished: () => void,
) {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return;
    if (!res.body?.getReader) {
      const text = await res.text();
      const lines = text.trim().split("\n");
      for (let i = 0; i < lines.length && i < maxCount; i++) {
        if (!frames[offset + i]) {
          frames[offset + i] = lines[i];
          listeners.forEach((fn) => fn(offset + i));
        }
      }
      onFinished();
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let carry = "";
    let idx = 0;
    while (idx < maxCount) {
      const { value, done } = await reader.read();
      if (done) break;
      carry += decoder.decode(value, { stream: true });
      let nl = carry.indexOf("\n");
      while (nl !== -1 && idx < maxCount) {
        const line = carry.slice(0, nl).trim();
        carry = carry.slice(nl + 1);
        if (line) {
          if (!frames[offset + idx]) {
            frames[offset + idx] = line;
            const readyIdx = offset + idx;
            listeners.forEach((fn) => fn(readyIdx));
          }
          idx++;
        }
        nl = carry.indexOf("\n");
      }
    }
    carry += decoder.decode();
    const tail = carry.trim();
    if (tail && idx < maxCount && !frames[offset + idx]) {
      frames[offset + idx] = tail;
      listeners.forEach((fn) => fn(offset + idx));
      idx++;
    }
    if (idx >= maxCount) onFinished();
  } catch {
    // Aborted or transient offline read; can resume on next loadFilmFrames call
  }
}

function loadFilmFrames(
  part: "home" | "reveal",
  onFrame?: (idx: number) => void,
  onDone?: () => void,
) {
  if (part === "home") {
    if (onFrame) homeListeners.add(onFrame);
    if (!homePromise && typeof window !== "undefined") {
      filmAbort?.abort();
      const ac = new AbortController();
      filmAbort = ac;
      homePromise = streamFrames(
        "/film-home.bin",
        0,
        111,
        homeListeners,
        ac.signal,
        () => {
          homeComplete = true;
        },
      );
    }
    homePromise?.then(() => {
      if (onFrame) homeListeners.delete(onFrame);
      onDone?.();
    });
    return homePromise;
  }
  if (onFrame) revealListeners.add(onFrame);
  if (!revealPromise && typeof window !== "undefined") {
    filmAbort?.abort();
    const ac = new AbortController();
    filmAbort = ac;
    revealPromise = streamFrames(
      "/film-reveal.bin",
      111,
      81,
      revealListeners,
      ac.signal,
      () => {
        revealComplete = true;
      },
    );
  }
  revealPromise?.then(() => {
    if (onFrame) revealListeners.delete(onFrame);
    onDone?.();
  });
  return revealPromise;
}
const clamp = (n: number) => Math.max(0, Math.min(1, n));
type FilmAudioState = {
  ctx: AudioContext | null;
  gain: GainNode | null;
  filter: BiquadFilterNode | null;
  rawBytes: Promise<ArrayBuffer> | null;
  rawBellsBytes: Promise<ArrayBuffer> | null;
  buffer: AudioBuffer | null;
  bellsBuffer: AudioBuffer | null;
  loopSrc: AudioBufferSourceNode | null;
  doorSrc: AudioBufferSourceNode | null;
  doorGain: GainNode | null;
  doorActive: boolean;
  unlocked: boolean;
  justUnlockedAt: number;
};
const filmAudio: FilmAudioState = {
  ctx: null,
  gain: null,
  filter: null,
  rawBytes: null,
  rawBellsBytes: null,
  buffer: null,
  bellsBuffer: null,
  loopSrc: null,
  doorSrc: null,
  doorGain: null,
  doorActive: false,
  unlocked: false,
  justUnlockedAt: 0,
};
function preloadAudioBytes() {
  if (!filmAudio.rawBytes && typeof window !== "undefined") {
    filmAudio.rawBytes = fetch(filmAudioUrl)
      .then((r) => r.arrayBuffer())
      .catch(() => new ArrayBuffer(0));
  }
  if (!filmAudio.rawBellsBytes && typeof window !== "undefined") {
    filmAudio.rawBellsBytes = fetch(bellsAudioUrl)
      .then((r) => r.arrayBuffer())
      .catch(() => new ArrayBuffer(0));
  }
}
function unlockMobileAudio(ctx: AudioContext) {
  try {
    if (typeof navigator !== "undefined" && "audioSession" in navigator) {
      (navigator as any).audioSession.type = "playback";
    }
    const silent = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = silent;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
}
function ensureAudioGraph(onReady?: () => void) {
  if (typeof window === "undefined") return;
  if (!filmAudio.ctx) {
    if (typeof navigator !== "undefined" && "audioSession" in navigator) {
      try {
        (navigator as any).audioSession.type = "playback";
      } catch {}
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx: AudioContext = new AC();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 6500;
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    filter.connect(gain);
    gain.connect(ctx.destination);
    filmAudio.ctx = ctx;
    filmAudio.filter = filter;
    filmAudio.gain = gain;
  }
  if ((!filmAudio.buffer || !filmAudio.bellsBuffer) && filmAudio.ctx) {
    const ctx = filmAudio.ctx;
    preloadAudioBytes();
    if (!filmAudio.buffer) {
      filmAudio.rawBytes
        ?.then((ab) => (ab.byteLength ? ctx.decodeAudioData(ab.slice(0)) : null))
        .then((buf) => {
          if (!buf) return;
          filmAudio.buffer = buf;
        })
        .catch(() => {});
    }
    if (!filmAudio.bellsBuffer) {
      filmAudio.rawBellsBytes
        ?.then((ab) => (ab.byteLength ? ctx.decodeAudioData(ab.slice(0)) : null))
        .then((buf) => {
          if (!buf) return;
          filmAudio.bellsBuffer = buf;
          startAmbientLoop();
          onReady?.();
        })
        .catch(() => {});
    }
  }
}
function startAmbientLoop() {
  const { ctx, bellsBuffer, filter, loopSrc, unlocked } = filmAudio;
  if (!ctx || !bellsBuffer || !filter || loopSrc || !unlocked) return;
  const src = ctx.createBufferSource();
  src.buffer = bellsBuffer;
  src.loop = true;
  src.connect(filter);
  src.start(0);
  filmAudio.loopSrc = src;
}
function updateAmbientAudio(
  enabled: boolean,
  gainTarget: number,
  freqTarget = 6500,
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
function stopDoorMusic(tau = 0.18) {
  const { ctx, doorSrc, doorGain } = filmAudio;
  filmAudio.doorActive = false;
  if (!ctx || !doorSrc || !doorGain) return;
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
}
function syncDoorMusic(enabled: boolean, pos: number): boolean {
  const { ctx, buffer, unlocked } = filmAudio;
  if (
    !ctx ||
    !buffer ||
    !unlocked ||
    !enabled ||
    document.hidden ||
    ctx.state !== "running"
  ) {
    stopDoorMusic(0.14);
    return false;
  }
  // Only play & blend door music once while the doors crack open (~frame 72..106).
  if (pos < 0.65 || pos > 0.96) {
    if (filmAudio.doorActive) stopDoorMusic(0.28);
    return false;
  }
  const now = ctx.currentTime;
  const p = clamp((pos - 0.65) / 0.31);
  const targetGain = Math.sin(p * Math.PI) * 0.48;
  if (!filmAudio.doorActive || !filmAudio.doorSrc || !filmAudio.doorGain) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const startOffset = Math.min(buffer.duration - 0.5, 4.5 + p * 1.4);
    const dur = Math.max(0.4, Math.min(2.6, buffer.duration - startOffset));
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(4200, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.setTargetAtTime(targetGain, now, 0.22);
    src.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    src.onended = () => {
      if (filmAudio.doorSrc === src) {
        filmAudio.doorSrc = null;
        filmAudio.doorGain = null;
        filmAudio.doorActive = false;
      }
    };
    src.start(0, startOffset, dur);
    filmAudio.doorSrc = src;
    filmAudio.doorGain = g;
    filmAudio.doorActive = true;
  } else {
    filmAudio.doorGain.gain.setTargetAtTime(targetGain, now, 0.16);
  }
  return true;
}
function playGiftRevealAudio(enabled: boolean) {
  const { ctx, buffer, unlocked } = filmAudio;
  if (!enabled || !unlocked || !ctx || !buffer) return;
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  stopDoorMusic(0.1);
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
export function Film({
  screen,
  opening,
  locked = false,
  sound = true,
  paused = false,
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    motionOff = useReducedMotion(),
    soundRef = useRef(sound),
    [buffering, setBuffering] = useState(false);
  soundRef.current = sound;
  useEffect(() => {
    if (paused) pauseFilmDownloads();
  }, [paused]);
  useEffect(() => {
    if (!sound) {
      updateAmbientAudio(false, 0, 6500, 0.08);
      stopDoorMusic(0.1);
    } else if (filmAudio.unlocked) {
      updateAmbientAudio(
        true,
        screen === "home" ? 0.42 : 0.24,
        6500,
        0.25,
      );
    }
  }, [sound, screen]);
  useEffect(() => {
    const applyState = () => {
      if (soundRef.current && filmAudio.unlocked) {
        updateAmbientAudio(
          true,
          screen === "home" ? 0.42 : 0.24,
          6500,
          0.22,
        );
      }
    };
    const unlock = (ev?: Event) => {
      ensureAudioGraph(applyState);
      const ctx = filmAudio.ctx;
      if (!ctx) return;
      const markRunning = () => {
        if (ctx.state === "running") {
          if (!filmAudio.unlocked) {
            filmAudio.unlocked = true;
            filmAudio.justUnlockedAt = performance.now();
          }
          unlockMobileAudio(ctx);
          startAmbientLoop();
          applyState();
        }
      };
      if (ctx.state === "running") markRunning();
      else {
        ctx.resume().then(markRunning).catch(() => {});
        if (ev && ev.isTrusted) unlockMobileAudio(ctx);
      }
    };
    if ((navigator as any).userActivation?.hasBeenActive) {
      unlock();
    }
    const onVis = () => {
      if (document.hidden) {
        updateAmbientAudio(false, 0, 6500, 0.06);
        stopDoorMusic(0.08);
      } else if (soundRef.current && filmAudio.unlocked) {
        applyState();
      }
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("touchend", unlock, { passive: true });
    window.addEventListener("click", unlock, { passive: true });
    window.addEventListener("wheel", unlock, { passive: true });
    window.addEventListener("scroll", unlock, { passive: true });
    window.addEventListener("film-audio-unlock", unlock);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("wheel", unlock);
      window.removeEventListener("scroll", unlock);
      window.removeEventListener("film-audio-unlock", unlock);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [screen]);
  useEffect(() => {
    if ((screen === "draw" || screen === "finale") && opening) {
      updateAmbientAudio(soundRef.current, 0.16, 4000, 0.18);
      playGiftRevealAudio(soundRef.current);
    } else if (screen !== "home") {
      stopDoorMusic(0.1);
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
    const wake = () => {
      if (!raf && active) raf = requestAnimationFrame(paint);
    };
    const poster = new Image();
    poster.decoding = "async";
    poster.onload = wake;
    poster.src =
      screen === "home" && !locked
        ? window.innerWidth <= 640
          ? "/hero-poster-mobile.webp"
          : "/hero-poster.webp"
        : "/og-image.jpg";
    const get = (i: number) => {
      if (i < 0 || i >= frames.length || !frames[i]) return;
      if (!cache.has(i)) {
        const img = new Image();
        img.decoding = "async";
        const raw = frames[i];
        img.src =
          (raw.startsWith("/9j/")
            ? "data:image/jpeg;base64,"
            : "data:image/webp;base64,") + raw;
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
    let filmStarted = false;
    let idleTimer = 0;
    const startFilm = () => {
      if (filmStarted || !active || paused) return;
      filmStarted = true;
      const part = screen === "home" || screen === "lobby" ? "home" : "reveal";
      loadFilmFrames(
        part,
        (idx) => {
          if (!active) return;
          get(idx);
          wake();
        },
        () => {
          if (!active) return;
          setBuffering(false);
          warmBatch();
          wake();
        },
      );
    };
    const kick = () => {
      clearTimeout(idleTimer);
      startFilm();
    };
    if (paused) {
      pauseFilmDownloads();
    } else if (screen !== "home" || locked) {
      startFilm();
    } else {
      idleTimer = window.setTimeout(startFilm, 800);
      window.addEventListener("scroll", kick, { once: true, passive: true });
      window.addEventListener("wheel", kick, { once: true, passive: true });
      window.addEventListener("touchstart", kick, { once: true, passive: true });
      window.addEventListener("pointerdown", kick, { once: true, passive: true });
    }
    let lastWidth = window.innerWidth;
    let bottomLatched = false;
    const onScroll = () => {
      if (!raf && active && screen === "home")
        raf = requestAnimationFrame(paint);
      if (locked && screen === "home") {
        target = 1;
        return;
      }
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight -
          Math.max(window.innerHeight, document.documentElement.clientHeight),
      );
      if (window.scrollY >= maxScroll - 48) bottomLatched = true;
      else if (window.scrollY < maxScroll - 96) bottomLatched = false;
      target = bottomLatched ? 1 : clamp(window.scrollY / maxScroll);
    };
    const onResize = () => {
      const w = window.innerWidth;
      // Ignore mobile URL-bar height-only resizes near the bottom so the last frame doesn't bounce.
      if (Math.abs(w - lastWidth) < 2 && target >= 0.94) return;
      lastWidth = w;
      onScroll();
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
          const doorPlaying = syncDoorMusic(true, pos);
          updateAmbientAudio(
            true,
            doorPlaying ? 0.24 : 0.42,
            doorPlaying ? 5200 : 6500,
            0.25,
          );
        } else {
          stopDoorMusic(0.14);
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
        setBuffering(false);
      } else if (last === -1 && poster.complete && poster.naturalWidth) {
        ctx.drawImage(poster, 0, 0, c.width, c.height);
      } else if (screen === "home" && target > 0.02 && !frames[i]) {
        setBuffering(true);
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
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      active = false;
      clearTimeout(warmTimer);
      clearTimeout(idleTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("wheel", kick);
      window.removeEventListener("touchstart", kick);
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [screen, opening, motionOff, locked, paused]);
  return (
    <div className="film" aria-hidden>
      {(screen !== "home" || locked) && (
        <img
          className="poster"
          src="/og-image.jpg"
          alt=""
          decoding="async"
          fetchPriority="high"
        />
      )}
      <canvas width={1920} height={1080} ref={canvas} />
      <div className="veil" />
      {buffering && (
        <div className="sceneLoader" role="status">
          <Loader2 className="spin" size={14} />
          <span>Loading scene…</span>
        </div>
      )}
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
  hasSaved = false,
  locked = false,
}) {
  const autoRaf = useRef(0);
  const [creditReady, setCreditReady] = useState(locked || offline);
  useEffect(() => () => cancelAnimationFrame(autoRaf.current), []);
  useEffect(() => {
    if (creditReady) return;
    const onReady = () => setCreditReady(true);
    window.addEventListener("film-credit-ready", onReady, { once: true });
    return () => window.removeEventListener("film-credit-ready", onReady);
  }, [creditReady]);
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
            warmCredit();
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
                {busy ? (
                  <>
                    <Loader2 className="spin" size={16} />
                    Opening…
                  </>
                ) : (
                  <>
                    Open my gift <ArrowRight />
                  </>
                )}
              </Action>
            </form>
            <div className="under">
              <button type="button" onClick={() => M("How to play")}>
                <CircleHelp aria-hidden="true" />
                How to play
              </button>
              {hasSaved && (
                <>
                  <span className="underDot" aria-hidden="true">·</span>
                  <button type="button" onClick={() => M("Saved exchanges")}>
                    Saved exchanges
                  </button>
                </>
              )}
            </div>
          </>
        )}
        <p className="credit">
          <span>Built in ❤️ with Hyderabad by</span>
          {creditReady ? (
            <React.Suspense fallback={<span>Prem Jones</span>}>
              <LazySignature
                text="Prem Jones"
                fontSize={18}
                duration={0.85}
                className="creditSig"
                inView
                loop
              />
            </React.Suspense>
          ) : (
            <span>Prem Jones</span>
          )}
        </p>
      </div>
    </div>
  );
}
export function Pill({
  M,
  screen,
  home,
  sound,
  S,
  offline = false,
  warmAdmin,
}: {
  M: (v: string) => void;
  screen: string;
  home: () => void;
  sound: boolean;
  S: React.Dispatch<React.SetStateAction<boolean>>;
  offline?: boolean;
  warmAdmin?: () => void;
}) {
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
            onPointerEnter={warmAdmin}
            onFocus={warmAdmin}
            onTouchStart={warmAdmin}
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
          onClick={() => {
            if (
              sound &&
              (!filmAudio.unlocked ||
                performance.now() - filmAudio.justUnlockedAt < 400)
            ) {
              window.dispatchEvent(new Event("film-audio-unlock"));
              return;
            }
            S(!sound);
          }}
        >
          <Volume2 aria-hidden={!sound} />
          <VolumeX aria-hidden={sound} />
        </button>
      </nav>
    </header>
  );
}
