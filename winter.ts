import { useEffect, useRef } from "react";
let context: AudioContext, output: GainNode;
export function audioBus() {
  return output;
}
export function useWinter(enabled: boolean, volume: number) {
  const settings = useRef({ enabled, volume });
  const update = useRef<() => void>(undefined);
  useEffect(() => {
    settings.current = { enabled, volume };
    update.current?.();
    localStorage.santaSound = String(enabled);
    localStorage.santaVolume = String(volume);
  }, [enabled, volume]);
  useEffect(() => {
    let timer: number,
      beat = 0;
    function fade() {
      const { enabled, volume } = settings.current;
      if (output)
        output.gain.setTargetAtTime(
          enabled && !document.hidden ? volume : 0,
          context.currentTime,
          0.15,
        );
    }
    function note(midi: number, length: number, peak: number, delay: number) {
      const start = context.currentTime + delay,
        osc = context.createOscillator(),
        env = context.createGain();
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(peak, start + length * 0.13);
      env.gain.exponentialRampToValueAtTime(0.00001, start + length);
      osc.connect(env).connect(output);
      osc.start(start);
      osc.stop(start + length);
    }
    function score() {
      if (
        document.hidden ||
        !settings.current.enabled ||
        !settings.current.volume
      )
        return;
      const progress =
        scrollY /
        Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const chord = [
        [48, 55, 64, 71],
        [45, 52, 60, 67],
        [41, 48, 57, 64],
        [43, 50, 59, 62],
        [40, 47, 55, 62],
        [45, 52, 60, 64],
        [41, 48, 55, 69],
        [43, 50, 60, 62],
      ][beat++ % 8];
      chord.forEach((pitch, i) => note(pitch, 7, 0.044, i * 0.17));
      for (let i = 0; i < 2 + Math.round(progress * 3); i++) {
        const key = chord[(i + Math.floor(Math.random() * 3)) % 4] + 24;
        note(key, 2.9, 0.021, i * 0.75);
        note(key + 12, 1.1, 0.005, i * 0.75);
      }
    }
    function start() {
      if (!settings.current.enabled || !window.AudioContext) return;
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.gain.value = 0;
        output.connect(context.destination);
      }
      if (context.state === "suspended") void context.resume();
      fade();
      if (!timer) {
        score();
        timer = window.setInterval(score, 4500);
      }
    }
    update.current = () => {
      fade();
      if (!settings.current.enabled) {
        clearInterval(timer);
        timer = 0;
      } else if (navigator.userActivation?.isActive || context) start();
    };

    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    document.addEventListener("visibilitychange", fade);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      document.removeEventListener("visibilitychange", fade);
    };
  }, []);
  useEffect(() => {
    const media = matchMedia(
      "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
    );
    let last = 0;
    const flakes = new Set<HTMLElement>();
    function snow(e: PointerEvent) {
      if (
        !media.matches ||
        e.pointerType !== "mouse" ||
        e.timeStamp - last < 57 ||
        flakes.size >= 28 ||
        !(e.target instanceof Element) ||
        e.target.closest("input,textarea,select,[contenteditable]")
      )
        return;
      last = e.timeStamp;
      const dot = document.createElement("i"),
        hot = e.target.closest("button,a");
      dot.className = "iceTrail";
      dot.setAttribute("aria-hidden", "true");
      dot.style.cssText =
        "left:" +
        e.clientX +
        "px;top:" +
        e.clientY +
        "px;background:" +
        (hot ? "#ffdb89" : "white");
      flakes.add(dot);
      document.body.append(dot);
      dot.animate(
        [
          { opacity: 0.8, transform: "scale(" + (0.5 + Math.random()) + ")" },
          {
            opacity: 0,
            transform:
              "translate(" + (Math.random() * 48 - 24) + "px,100px) scale(.2)",
          },
        ],
        1200 + Math.random() * 500,
      ).onfinish = () => {
        dot.remove();
        flakes.delete(dot);
      };
    }
    window.addEventListener("pointermove", snow);
    return () => {
      window.removeEventListener("pointermove", snow);
      flakes.forEach((f) => f.remove());
    };
  }, []);
}
