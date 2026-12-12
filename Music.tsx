import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

// Original eight-bar winter waltz. Schedule against the audio clock so
// film decoding and changes to the scroll position don't pitch-shift notes.
function createScore() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const bars = [
    [48, 55, 64, 76, 79, 83],
    [43, 55, 62, 81, 79, 74],
    [45, 52, 60, 72, 76, 79],
    [41, 48, 57, 77, 76, 72],
    [40, 47, 55, 71, 74, 79],
    [45, 52, 60, 81, 84, 83],
    [38, 45, 53, 81, 77, 74],
    [43, 50, 59, 79, 74, 71],
  ];
  let playing = false,
    beat = 0,
    next = 0,
    progress = 0,
    target = 0;
  function dynamics() {
    const span = document.documentElement.scrollHeight - innerHeight;
    target = span > 1 ? Math.min(1, Math.max(0, scrollY / span)) : 1;
    master.gain.setTargetAtTime(
      playing && !document.hidden ? 0.42 - 0.21 * target : 0,
      ctx.currentTime,
      0.38,
    );
  }
  function voice(key: number, start: number, duration: number, level: number) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = 440 * 2 ** ((key - 69) / 12);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(
      level,
      start + (duration > 3 ? 0.58 : 0.045),
    );
    gain.gain.exponentialRampToValueAtTime(0.00001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration);
  }
  const clock = setInterval(() => {
    if (!playing || document.hidden || ctx.state !== "running") return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.03;
    while (next < ctx.currentTime + 0.15) {
      progress += (target - progress) * 0.32;
      const bar = bars[Math.floor(beat / 3) % bars.length],
        i = beat % 3;
      if (!i)
        bar.slice(0, 3).forEach((n, j) => voice(n, next + j * 0.06, 5, 0.052));
      const note = bar[3 + i] - (Math.floor(beat / 24) % 2 ? 12 : 0);
      if (beat % 12 !== 11) {
        voice(note, next, 2.8, 0.035);
        voice(note + 12, next, 1.3, 0.006);
      }
      next += 60 / (86 - 24 * progress);
      beat++;
    }
  }, 60);
  window.addEventListener("scroll", dynamics, { passive: true });
  document.addEventListener("visibilitychange", dynamics);
  return {
    async enable(on: boolean) {
      if (on) await ctx.resume();
      playing = on;
      dynamics();
    },
    dispose() {
      clearInterval(clock);
      window.removeEventListener("scroll", dynamics);
      document.removeEventListener("visibilitychange", dynamics);
      void ctx.close();
    },
  };
}
export function Music() {
  const score = useRef<ReturnType<typeof createScore>>(null);
  const [on, set] = useState(false),
    [failed, error] = useState(false);
  async function toggle(value: boolean) {
    try {
      score.current ??= createScore();
      await score.current.enable(value);
      set(value);
      localStorage.winterMusic = String(value);
      error(false);
    } catch {
      error(true);
    }
  }
  useEffect(() => {
    function resume(e: Event) {
      if (
        !(e.target as Element)?.closest?.(".music") &&
        localStorage.winterMusic === "true" &&
        !score.current
      )
        void toggle(true);
    }
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      score.current?.dispose();
    };
  }, []);
  return (
    <button
      type="button"
      className="music"
      aria-label={on ? "Mute music" : "Enable music"}
      onClick={() => toggle(!on)}
    >
      {on ? <Volume2 size={19} /> : <VolumeX size={19} />}
      {failed && <span role="alert">Audio unavailable</span>}
    </button>
  );
}
