import { Music } from "./Music";
import { Action } from "./button";
import { hdSource, loadSection } from "./film-hd";
import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  Snowflake,
  ArrowRight,
  Ticket,
  Users,
  Play,
  ChevronDown,
  CircleHelp,
  History,
} from "lucide-react";

const captions = [
  [0, 0, 17, 35],
  [39, 52, 71, 87],
  [91, 103, 126, 140],
];
function syncTitles(i: number) {
  const story = document.querySelector<HTMLElement>(".journey");
  if (story) {
    const done = i >= 105 || (story.dataset.finished === "true" && i >= 99);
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
    const alpha = Math.min(
      b === a ? 1 : clamp((i - a) / (b - a)),
      clamp((d - i) / (d - c)),
    );
    el.style.opacity = String(alpha);
    el.style.transform =
      "translateY(" + (1 - alpha) * (i < c ? 15 : -15) + "px)";
    el.setAttribute("aria-hidden", String(!alpha));
  });
}
// @ts-ignore Vite embeds the WebP sequence for offline playback.
import film from "./film.bin?raw";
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
export function Film({ screen, opening }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    motionOff = useReducedMotion();
  useEffect(() => {
    const c = canvas.current,
      ctx = c.getContext("2d", { alpha: false }),
      cache = new Map<number, HTMLImageElement>();
    let raf = 0,
      last = -1,
      active = true,
      start = performance.now(),
      target = 0,
      pos = 0;
    const sharp = new Map<number, HTMLImageElement>();
    const watching = new Set<Promise<void>>();
    const redraw = () => {
      if (active && !raf) raf = requestAnimationFrame(paint);
    };
    const get = (i: number, preview = false, hd = true) => {
      if (i < 0 || i >= frames.length) return;
      const src = hd && hdSource(i);
      if (src && !sharp.has(i)) {
        const image = new Image();
        image.decoding = "async";
        image.onload = redraw;
        image.src = src;
        sharp.set(i, image);
      }
      const image = sharp.get(i);
      if (image?.complete && image.naturalWidth) return image;
      if (hd && !src) {
        const loading = loadSection(i);
        if (loading && !watching.has(loading)) {
          watching.add(loading);
          loading.then(() => {
            watching.delete(loading);
            redraw();
          });
        }
      }
      if (!preview) return;
      i = previews[i];
      if (!cache.has(i)) {
        const img = new Image();
        img.decoding = "async";
        img.onload = redraw;
        img.src = "data:image/webp;base64," + frames[i];
        cache.set(i, img);
      }
      return cache.get(i);
    };
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    let drawn: HTMLImageElement;
    let direction = 1,
      lastTime = 0,
      lastMove = 0,
      settle = 0;
    const onScroll = () => {
      if (!active || screen !== "home") return;
      const root = document.documentElement;
      const max = Math.max(1, root.scrollHeight - root.clientHeight);
      target = clamp(scrollY / max);
      lastMove = performance.now();
      clearTimeout(settle);
      settle = window.setTimeout(redraw, 120);
      redraw();
    };
    function paint(t: number) {
      raf = 0;
      if (!active) return;
      let i: number;
      if (screen === "home") {
        const dt = lastTime ? Math.min(80, t - lastTime) : 80;
        lastTime = t;
        const immediate =
          motionOff || document.activeElement?.matches(".claim input");
        if (motionOff) pos = [0, 60, 110][Math.round(target * 2)] / 110;
        else if (immediate || Math.abs(target - pos) < 0.0005) pos = target;
        else pos += (target - pos) * (1 - Math.exp(-dt / 54));
        i = Math.round(pos * 110);
        // Never make input visibility or the captions wait on image decoding.
        if (i !== last) syncTitles(i);
      } else if (screen === "lobby") i = 64;
      else if (screen === "draw" || screen === "finale") {
        i = opening
          ? Math.min(191, 144 + Math.floor((t - start) * 0.016))
          : motionOff
            ? 144
            : Math.min(144, 110 + Math.floor((t - start) * 0.025));
      } else i = 191;
      if (i !== last) direction = i < last ? -1 : 1;
      const moving =
        screen === "home" &&
        !motionOff &&
        t - lastMove < 110 &&
        Math.abs(pos - target) > 0.001;
      const img = get(i, true, !moving || !!hdSource(i));
      if ((img !== drawn || i !== last) && img?.complete && img.naturalWidth) {
        if (img !== drawn) {
          drawn = img;
          c.dataset.quality = String(img.naturalWidth);
          ctx.drawImage(img, 0, 0, c.width, c.height);
        }
        c.dataset.sourceFrame = String(img === sharp.get(i) ? i : previews[i]);
        last = i;
        c.dataset.frame = String(i);
      }

      for (let j = 1; j <= 3; j++) {
        const next = i + j * direction;
        if (screen !== "home") get(next);
        else if (next <= 110) get(next, true, !moving || !!hdSource(next));
      }
      for (const key of sharp.keys())
        if (Math.abs(i - key) > 4) sharp.delete(key);
      for (const key of cache.keys())
        if (Math.abs(i - key) > 7) cache.delete(key);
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
      clearTimeout(settle);
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [screen, opening, motionOff]);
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

export function Journey({ offline, M, startDemo, claim, busy, hasSaved }) {
  const ride = useRef(0);
  function cancelRide() {
    cancelAnimationFrame(ride.current);
    ride.current = 0;
  }
  useEffect(() => {
    const events = [
      "wheel",
      "touchstart",
      "pointerdown",
      "keydown",
      "pagehide",
    ];
    events.forEach((name) =>
      window.addEventListener(name, cancelRide, { passive: true }),
    );
    return () => {
      cancelRide();
      events.forEach((name) => window.removeEventListener(name, cancelRide));
    };
  }, []);
  function advance() {
    cancelRide();
    const start = performance.now(),
      from = window.scrollY,
      root = document.documentElement;
    const span = () => Math.max(1, root.scrollHeight - root.clientHeight);
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : Math.max(500, 3900 * (1 - from / span()));
    function step(t: number) {
      const u = duration ? clamp((t - start) / duration) : 1;
      scrollTo({
        top: from + (span() - from) * u * u * (3 - 2 * u),
        behavior: "instant",
      });
      if (u < 1) ride.current = requestAnimationFrame(step);
    }
    step(start);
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
    syncTitles(Number(document.querySelector("canvas")?.dataset.frame || 0));
  }, []);
  return (
    <div className="journey">
      <h1 className="storyTitle">
        The magic is
        <br />
        in the <em>giving.</em>
      </h1>
      <h2 className="storyTitle">
        Gather your <em>people.</em>
      </h2>
      <h2 className="storyTitle">
        Draw a name.
        <br />
        <em>Keep it secret.</em>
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
            <div className="giftUtilities">
              {hasSaved && (
                <button
                  className="instructions"
                  onClick={() => M("Saved exchanges")}
                >
                  <History />
                  Saved exchanges
                </button>
              )}
              <button className="instructions" onClick={() => M("How to play")}>
                <CircleHelp size={15} /> How to play
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export function Pill({ M, screen, home, offline }) {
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
        {atHome && !offline && (
          <button className="guide" onClick={() => M("Sign in")}>
            Admin Login
          </button>
        )}
        <Music />
      </nav>
    </header>
  );
}
