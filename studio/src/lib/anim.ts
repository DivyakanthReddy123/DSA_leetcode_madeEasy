import { Easing, interpolate, spring } from "remotion";

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);
export const EASE_IN = Easing.bezier(0.55, 0, 1, 0.45);

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 → 1 over `dur` frames starting at `start` (eased, clamped). */
export const prog = (frame: number, start: number, dur = 15, ease = EASE_OUT) =>
  interpolate(frame, [start, start + Math.max(1, dur)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

/** 1 → 0 over `dur` frames starting at `start`. */
export const progOut = (frame: number, start: number, dur = 12, ease = EASE_IN_OUT) => 1 - prog(frame, start, dur, ease);

/** Visible window: fades in at `start`, fades out at `end` (end may be Infinity). */
export const windowed = (frame: number, start: number, end = Infinity, fade = 10) =>
  Math.min(prog(frame, start, fade), end === Infinity ? 1 : progOut(frame, end - fade, fade));

/** Springy 0 → ~1 pop (overshoots slightly). */
export const pop = (frame: number, start: number, fps = 30, damping = 13) =>
  frame < start ? 0 : spring({ frame: frame - start, fps, config: { damping, stiffness: 180, mass: 0.7 } });

/** Gentle repeating pulse 0..1 (for "attention" glows). */
export const pulse = (frame: number, period = 36) => 0.5 - 0.5 * Math.cos((frame / period) * Math.PI * 2);

/** Number counter that eases from `from` to `to`. */
export const countUp = (frame: number, start: number, dur: number, from: number, to: number, ease = EASE_IN_OUT) =>
  mix(from, to, prog(frame, start, dur, ease));

export const fmtInt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Deterministic pseudo-random in [0,1) from an integer seed (frame-derived seeds: Math.floor them first). */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Mix two hex colours. */
export const mixColor = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(mix((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(mix((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(mix(pa & 255, pb & 255, t));
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
};

/** Parse "#rrggbb" or "rgb(a)(r, g, b[, a])" → [r, g, b, a]; anything else (e.g. "transparent") → fully transparent. */
const parseCss = (c: string): [number, number, number, number] => {
  if (c.startsWith("#")) {
    const p = parseInt(c.slice(1, 7), 16);
    return [(p >> 16) & 255, (p >> 8) & 255, p & 255, 1];
  }
  const m = /rgba?\(([^)]+)\)/.exec(c);
  if (m) {
    const v = m[1].split(",").map((s) => parseFloat(s));
    return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1];
  }
  return [0, 0, 0, 0];
};

/** hex (or rgb/rgba) → rgba string with opacity multiplied by `a` */
export const alpha = (hex: string, a: number) => {
  if (hex.startsWith("#")) {
    const p = parseInt(hex.slice(1), 16);
    return `rgba(${(p >> 16) & 255}, ${(p >> 8) & 255}, ${p & 255}, ${a})`;
  }
  const [r, g, b, a0] = parseCss(hex);
  return `rgba(${r}, ${g}, ${b}, ${+(a0 * a).toFixed(4)})`;
};

/**
 * Cross-fade any two CSS colours (#hex / rgb / rgba / transparent) → rgba string.
 * Use it for state changes (border turns red, node turns mint …) so colours ease instead of snapping.
 */
export const mixCss = (a: string, b: string, t: number) => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const A = parseCss(a);
  const B = parseCss(b);
  // a fully transparent side takes the other side's hue, so fades don't pass through black
  const ca = A[3] === 0 ? B : A;
  const cb = B[3] === 0 ? A : B;
  const ch = (k: number) => Math.round(mix(ca[k], cb[k], t));
  return `rgba(${ch(0)}, ${ch(1)}, ${ch(2)}, ${+mix(A[3], B[3], t).toFixed(4)})`;
};

/** Seed for rand() from a (fractional) scene frame: steps at whole frames, so jitter keeps its 30-fps character. */
export const frameSeed = (frame: number) => Math.floor(frame);
