import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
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
} from "lucide-react";

const captions = [
  [0, 0, 17, 35],
  [39, 52, 71, 87],
  [91, 103, 126, 140],
];
function syncTitles(i: number) {
  const story = document.querySelector<HTMLElement>(".journey");
  if (story) story.dataset.finished = String(i >= 105);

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
    const get = (i: number) => {
      if (i < 0 || i >= frames.length) return;
      if (!cache.has(i)) {
        const img = new Image();
        img.decoding = "async";
        img.src = "data:image/webp;base64," + frames[i];
        cache.set(i, img);
      }
      return cache.get(i);
    };
    const onScroll = () => {
      if (!raf && active && screen === "home")
        raf = requestAnimationFrame(paint);
      target = clamp(
        window.scrollY /
          Math.max(1, document.documentElement.scrollHeight - innerHeight),
      );
    };
    function paint(t: number) {
      raf = 0;
      if (!active) return;
      let i: number;
      if (screen === "home") {
        pos = motionOff
          ? [0, 60, 110][Math.round(target * 2)] / 110
          : pos + (target - pos) * 0.14;
        i = Math.round(pos * 110);
      } else if (screen === "lobby") i = 64;
      else if (screen === "draw" || screen === "finale") {
        i = opening
          ? Math.min(191, 144 + Math.floor((t - start) * 0.016))
          : motionOff
            ? 144
            : Math.min(144, 110 + Math.floor((t - start) * 0.025));
      } else i = 191;
      const img = get(i);
      if (i !== last && img?.complete && img.naturalWidth) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        last = i;
        c.dataset.frame = String(i);
        if (screen === "home") syncTitles(i);
      }
      for (let j = 1; j <= 4; j++) get(i + j * (target < pos ? -1 : 1));
      for (const key of cache.keys())
        if (Math.abs(i - key) > 7) cache.delete(key);
      if (
        (screen === "home" && !motionOff && Math.abs(pos - target) > 0.0002) ||
        last !== i ||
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
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [screen, opening, motionOff]);
  return (
    <div className="film" aria-hidden>
      <canvas width={1440} height={810} ref={canvas} />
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

export function Journey({ offline, M, startDemo, claim, busy, last }) {
  function advance() {
    const frame = Number(document.querySelector("canvas")?.dataset.frame || 0);
    const next = [60, 110].find((n) => n > frame + 3) ?? 110;
    scrollTo({
      top: ((document.documentElement.scrollHeight - innerHeight) * next) / 110,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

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
      <button className="scrollPrompt" onClick={advance}>
        Scroll
        <ChevronDown aria-hidden="true" />
      </button>
      <div className="nextActions">
        {offline ? (
          <>
            <button className="lead" onClick={startDemo}>
              <Play aria-hidden="true" />
              Start a sample game
            </button>
            <button className="soft" onClick={() => M("Play with friends")}>
              <Users aria-hidden="true" />
              Play with friends
            </button>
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
                  placeholder="Enter your secret code"
                />
              </label>
              <button disabled={busy} className="lead">
                Open my gift <ArrowRight />
              </button>
            </form>
            <div className="under">
              <button onClick={() => M("Admin access")}>Admin access</button>
              {last && (
                <button onClick={() => M("Saved match")}>My match</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export function Pill({ M, screen, home, sound, S }) {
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
        <button
          className="guide"
          onClick={() => M("How to play")}
          aria-label="How to play"
        >
          <CircleHelp />
          <span>How to play</span>
        </button>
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
