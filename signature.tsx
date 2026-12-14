/**
 * Adapted from Spell UI Signature component (MIT License).
 * https://spell.sh/docs/signature
 */

import React, { useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
// @ts-ignore Vite bundles the signature font for instant offline availability.
import signatureFontUrl from "./signature-font.ttf";

type SignatureGlyph = {
  advanceWidth?: number;
  getPath: (
    x: number,
    y: number,
    fontSize: number,
  ) => {
    toPathData: (decimalPlaces?: number) => string;
    getBoundingBox: () => { x1: number; y1: number; x2: number; y2: number };
  };
};

type SignatureFont = {
  unitsPerEm: number;
  charToGlyph: (char: string) => SignatureGlyph;
};

const SVG_HEIGHT = 100;
const PATH_DELAY_STEP = 0.14;
const OPACITY_DELAY_OFFSET = 0.01;
const REMOTE_SIGNATURE_FONT =
  "https://cdn.21st.dev/assets/mirror/ea/ea10671acddc81fd2249abd93465cf056b157d688cfb1a860adb18e00a6162b4.ttf";
const fontCache = new Map<string, SignatureFont>();

function getFontCacheKey(path: string): string {
  try {
    return new URL(path, window.location.origin).href;
  } catch {
    return path;
  }
}

function getPathTransition(index: number, duration: number, delay: number) {
  const pathDelay = delay + index * PATH_DELAY_STEP;

  return {
    pathLength: {
      delay: pathDelay,
      duration,
      ease: "easeInOut" as const,
    },
    opacity: {
      delay: pathDelay + OPACITY_DELAY_OFFSET,
      duration: 0.01,
    },
  };
}

async function loadFontFromPaths(fontPaths: string[]): Promise<SignatureFont> {
  for (const path of fontPaths) {
    try {
      const cacheKey = getFontCacheKey(path);
      const cachedFont = fontCache.get(cacheKey);
      if (cachedFont) return cachedFont;

      const response = await fetch(path);
      if (!response.ok) continue;

      const { parse: parseFont } = await import("opentype.js");
      const fontBuffer = await response.arrayBuffer();
      const font = parseFont(fontBuffer) as SignatureFont;
      fontCache.set(cacheKey, font);
      return font;
    } catch {
      // Try next fallback path
    }
  }

  throw new Error(
    `Font could not be loaded from the provided path${fontPaths.length === 1 ? "" : "s"}: ${fontPaths.join(", ")}`,
  );
}

async function buildSignaturePaths({
  text,
  fontSize,
  baseline,
  horizontalPadding,
}: {
  text: string;
  fontSize: number;
  baseline: number;
  horizontalPadding: number;
}): Promise<{
  paths: string[];
  viewBox: string;
  width: number;
  height: number;
  descenderFraction: number;
}> {
  const font = await loadFontFromPaths([signatureFontUrl, REMOTE_SIGNATURE_FONT]);

  let x = horizontalPadding;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const nextPaths: string[] = [];

  for (const char of text) {
    const glyph = font.charToGlyph(char);
    const path = glyph.getPath(x, baseline, fontSize);
    const d = path.toPathData(3);
    if (d) {
      const bb = path.getBoundingBox();
      if (Number.isFinite(bb.x1) && bb.x2 > bb.x1) {
        minX = Math.min(minX, bb.x1);
        minY = Math.min(minY, bb.y1);
        maxX = Math.max(maxX, bb.x2);
        maxY = Math.max(maxY, bb.y2);
      }
    }
    nextPaths.push(d);

    const advanceWidth = glyph.advanceWidth ?? font.unitsPerEm;
    x += advanceWidth * (fontSize / font.unitsPerEm);
  }

  const pad = Math.max(3, fontSize * 0.18);
  if (!Number.isFinite(minX)) {
    const fallbackW = x + horizontalPadding;
    return {
      paths: nextPaths,
      viewBox: `0 0 ${fallbackW} ${SVG_HEIGHT}`,
      width: fallbackW,
      height: SVG_HEIGHT,
      descenderFraction: 0.35,
    };
  }

  const vx = Math.floor((minX - pad) * 10) / 10;
  const vy = Math.floor((minY - pad) * 10) / 10;
  const vw = Math.ceil((maxX - minX + pad * 2) * 10) / 10;
  const vh = Math.ceil((maxY - minY + pad * 2) * 10) / 10;
  const descenderFraction = Math.max(0, (vy + vh - baseline) / vh);

  return {
    paths: nextPaths,
    viewBox: `${vx} ${vy} ${vw} ${vh}`,
    width: vw,
    height: vh,
    descenderFraction,
  };
}

const PATH_VARIANTS = {
  hidden: { pathLength: 0, opacity: 0 },
  visible: { pathLength: 1, opacity: 1 },
};

function renderMotionPaths({
  paths,
  stroke,
  strokeWidth,
  strokeLinecap,
  strokeLinejoin,
  duration,
  delay,
}: {
  paths: string[];
  stroke: string;
  strokeWidth: number;
  strokeLinecap: "round" | "butt";
  strokeLinejoin: "round";
  duration: number;
  delay: number;
}) {
  return paths.map((d, index) => (
    <motion.path
      key={index}
      d={d}
      stroke={stroke}
      strokeWidth={strokeWidth}
      fill="none"
      variants={PATH_VARIANTS}
      transition={getPathTransition(index, duration, delay)}
      vectorEffect="non-scaling-stroke"
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
    />
  ));
}

export interface SignatureProps {
  text?: string;
  color?: string;
  accentColor?: string;
  fontSize?: number;
  duration?: number;
  delay?: number;
  className?: string;
  inView?: boolean;
  once?: boolean;
  loop?: boolean;
  repeatDelay?: number;
}

export function Signature({
  text = "Signature",
  color = "#fff5dd",
  accentColor = "#ffda91",
  fontSize = 18,
  duration = 1.0,
  delay = 0,
  className,
  inView = false,
  once = true,
  loop = false,
  repeatDelay = 2.0,
}: SignatureProps) {
  const [paths, setPaths] = useState<string[]>([]);
  const [replay, setReplay] = useState(0);
  const [fading, setFading] = useState(false);
  const [visibleInView, setVisibleInView] = useState(!inView);
  const svgRef = useRef<SVGSVGElement>(null);
  const motionOff = useReducedMotion();
  const [box, setBox] = useState({
    viewBox: `0 0 ${text.length * fontSize * 0.6} ${SVG_HEIGHT}`,
    width: text.length * fontSize * 0.6,
    height: SVG_HEIGHT,
    descenderFraction: 0.43,
  });
  const horizontalPadding = fontSize * 0.45;
  const topMargin = Math.max(5, (SVG_HEIGHT - fontSize) / 2);
  const baseline = Math.min(SVG_HEIGHT - 5, topMargin + fontSize);
  const uid = useId().replace(/:/g, "");
  const maskId = `signature-reveal-${uid}`;
  const gradId = `signature-ink-${uid}`;

  useEffect(() => {
    if (!inView || visibleInView) return;
    const el = svgRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisibleInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, visibleInView]);

  useEffect(() => {
    if (!visibleInView) return;
    let isCancelled = false;

    async function loadSignaturePaths() {
      try {
        const next = await buildSignaturePaths({
          text,
          fontSize,
          baseline,
          horizontalPadding,
        });
        if (isCancelled) return;
        setPaths(next.paths);
        setBox({
          viewBox: next.viewBox,
          width: next.width,
          height: next.height,
          descenderFraction: next.descenderFraction,
        });
      } catch {
        if (isCancelled) return;
        setPaths([]);
        setBox({
          viewBox: `0 0 ${text.length * fontSize * 0.6} ${SVG_HEIGHT}`,
          width: text.length * fontSize * 0.6,
          height: SVG_HEIGHT,
          descenderFraction: 0.43,
        });
      }
    }

    void loadSignaturePaths();
    return () => {
      isCancelled = true;
    };
  }, [text, fontSize, baseline, horizontalPadding, visibleInView]);

  useEffect(() => {
    if (!loop || motionOff || paths.length === 0) return;
    const drawMs =
      (delay + Math.max(0, paths.length - 1) * PATH_DELAY_STEP + duration) *
      1000;
    const holdMs = repeatDelay * 1000;
    const fadeMs = 350;
    const tFade = setTimeout(() => setFading(true), drawMs + holdMs);
    const tLoop = setTimeout(() => {
      setFading(false);
      setReplay((n) => n + 1);
    }, drawMs + holdMs + fadeMs);
    return () => {
      clearTimeout(tFade);
      clearTimeout(tLoop);
    };
  }, [loop, motionOff, paths.length, replay, delay, duration, repeatDelay]);

  return (
    <motion.svg
      ref={svgRef}
      key={`${paths.length}-${replay}`}
      width={box.width}
      height={box.height}
      viewBox={box.viewBox}
      fill="none"
      className={className}
      aria-label={text}
      style={
        {
          "--sig-drop": box.descenderFraction,
          opacity: fading ? 0 : 1,
          transition: "opacity 0.35s ease",
        } as React.CSSProperties
      }
      onClick={() => {
        setFading(false);
        setReplay((n) => n + 1);
      }}
      initial={motionOff ? "visible" : "hidden"}
      whileInView={inView ? "visible" : undefined}
      animate={inView ? undefined : "visible"}
      viewport={{ once: loop ? false : once }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={color} />
          <stop offset="52%" stopColor={accentColor} />
          <stop offset="100%" stopColor={color} />
        </linearGradient>
        <mask id={maskId} maskUnits="userSpaceOnUse">
          {renderMotionPaths({
            paths,
            stroke: "white",
            strokeWidth: fontSize * 0.2,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            duration,
            delay,
          })}
        </mask>
      </defs>

      {renderMotionPaths({
        paths,
        stroke: `url(#${gradId})`,
        strokeWidth: 0.65,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        duration,
        delay,
      })}

      <g mask={`url(#${maskId})`}>
        {paths.map((d, index) => (
          <path key={index} d={d} fill={`url(#${gradId})`} />
        ))}
      </g>
    </motion.svg>
  );
}
