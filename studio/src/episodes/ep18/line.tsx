import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, glide, HEAD, MONO, SOFT, vis } from "./kit";

/* ======================================================================= *
 * INTERVALS & SWEEP — the number line: an axis, interval bars that glide   *
 * between lanes and grow or shrink their ends, a probe, sweep events and a *
 * running-count step chart. Every bar is a capsule from s − CAP to e + CAP *
 * so a one-point interval still shows, and touching intervals visibly      *
 * share their end point.                                                    *
 * ======================================================================= */
export type NL = { x0: number; unit: number; lo: number; hi: number; y: number };
export const nx = (g: NL, v: number) => g.x0 + (v - g.lo) * g.unit;
export const CAP = 9;

/** the axis: a line that draws in from the left, a tick per step, labels underneath */
export const Axis: React.FC<{ g: NL; at: number; until?: number; step?: number; size?: number; color?: string; fmt?: (v: number) => string; pad?: number; labels?: boolean }> = ({
  g,
  at,
  until,
  step = 1,
  size = 22,
  color = C.muted,
  fmt = (v) => String(v),
  pad = 34,
  labels = true,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const t = prog(f, at, 18, EASE_IN_OUT);
  const x1 = nx(g, g.lo) - pad;
  const x2 = nx(g, g.hi) + pad;
  const ticks: number[] = [];
  for (let v = g.lo; v <= g.hi + 1e-9; v += step) ticks.push(v);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x1, top: g.y - 1.5, width: (x2 - x1) * t, height: 3, background: alpha(C.text, 0.4) }} />
      {ticks.map((v, k) => {
        const tt = prog(f, at + 4 + k * 0.8, 10, SOFT);
        if (tt <= 0) return null;
        return (
          <React.Fragment key={k}>
            <div style={{ position: "absolute", left: nx(g, v) - 1.5, top: g.y - 9, width: 3, height: 18, background: alpha(C.text, 0.4), opacity: tt }} />
            {labels ? (
              <div style={{ position: "absolute", left: nx(g, v), top: g.y + 16, translate: "-50% 0px", ...MONO, fontWeight: 500, fontSize: size, color, opacity: tt }}>
                {fmt(v)}
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export type BarKey = { at: number; y?: number; s?: number; e?: number; color?: string; dur?: number };
type BarProps = {
  g: NL;
  s: number;
  e: number;
  y: number;
  h?: number;
  at: number;
  until?: number;
  color?: string;
  label?: React.ReactNode;
  labelPos?: "in" | "above" | "below" | "left" | "right";
  labelSize?: number;
  keys?: BarKey[];
  /** 0..1 fill strength */
  fill?: number;
  /** a soft pulsing glow while lit */
  glow?: { at: number; until?: number; color?: string }[];
  ghost?: boolean;
  dash?: boolean;
  dy?: number;
  /** the label fades in from this frame (a bar that grows from a point shows its label once it is wide) */
  labelAt?: number;
};

/** the latest colour, blended over 10 frames at each key (never switches in one frame) */
const colorAt = (f: number, base: string, keys?: BarKey[]) => {
  let c = base;
  for (const k of keys ?? []) {
    if (!k.color || f < k.at) continue;
    c = mixCss(c, k.color, prog(f, k.at, 10, SOFT));
  }
  return c;
};

export const Bar: React.FC<BarProps> = ({ g, s, e, y, h = 44, at, until, color = C.cyan, label, labelPos = "in", labelSize, keys = [], fill = 1, glow = [], ghost, dash, dy = 16, labelAt }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const tin = prog(f, at, 12, SOFT);
  const ky = keys.filter((k) => k.y !== undefined).map((k) => ({ at: k.at, v: k.y as number }));
  const ks = keys.filter((k) => k.s !== undefined).map((k) => ({ at: k.at, v: k.s as number }));
  const ke = keys.filter((k) => k.e !== undefined).map((k) => ({ at: k.at, v: k.e as number }));
  const durOf = (list: BarKey[]) => list.find((k) => k.dur)?.dur ?? 16;
  const yy = ky.length ? glide(f, [{ at: -1e9, v: y }, ...ky], durOf(keys.filter((k) => k.y !== undefined))) : y;
  const ss = ks.length ? glide(f, [{ at: -1e9, v: s }, ...ks], durOf(keys.filter((k) => k.s !== undefined))) : s;
  const ee = ke.length ? glide(f, [{ at: -1e9, v: e }, ...ke], durOf(keys.filter((k) => k.e !== undefined))) : e;
  const col = colorAt(f, color, keys);
  let gl = 0;
  let glc = col;
  for (const w of glow) {
    if (f < w.at) continue;
    const t = prog(f, w.at, 10, SOFT) * (w.until !== undefined ? 1 - prog(f, w.until, 12, EASE_IN_OUT) : 1);
    if (t > gl) {
      gl = t;
      glc = w.color ?? col;
    }
  }
  const x1 = nx(g, ss) - CAP;
  const x2 = nx(g, ee) + CAP;
  const w = Math.max(2 * CAP, x2 - x1);
  const fs = labelSize ?? Math.round(h * 0.5);
  const lab =
    label !== undefined ? (
      <div
        style={{
          position: "absolute",
          ...(labelPos === "in"
            ? { left: 0, width: w, top: 0, height: h, display: "flex", alignItems: "center", justifyContent: "center" }
            : labelPos === "above"
              ? { left: w / 2, top: -fs - 12, translate: "-50% 0px" }
              : labelPos === "below"
                ? { left: w / 2, top: h + 8, translate: "-50% 0px" }
                : labelPos === "left"
                  ? { right: w + 14, top: 0, height: h, display: "flex", alignItems: "center" }
                  : { left: w + 14, top: 0, height: h, display: "flex", alignItems: "center" }),
          ...MONO,
          fontSize: fs,
          color: labelPos === "in" ? mixCss(C.text, col, 0.15) : col,
          whiteSpace: "nowrap",
          textShadow: labelPos === "in" ? undefined : `0 0 8px ${C.bg}`,
          opacity: labelAt !== undefined ? prog(f, labelAt, 10, SOFT) : 1,
        }}
      >
        {label}
      </div>
    ) : null;
  return (
    <div style={{ position: "absolute", left: x1, top: yy - h / 2, width: w, height: h, opacity: o * (ghost ? 0.4 : 1), translate: `0px ${(1 - tin) * dy}px`, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: h / 2,
          background: `linear-gradient(180deg, ${alpha(col, 0.34 * fill)}, ${alpha(col, 0.16 * fill)})`,
          border: `3px ${dash ? "dashed" : "solid"} ${col}`,
          boxSizing: "border-box",
          boxShadow: gl > 0 ? `0 0 ${14 + 14 * gl + 6 * pulse(f, 40) * gl}px ${alpha(glc, 0.55 * gl)}` : `0 0 10px ${alpha(col, 0.18)}`,
        }}
      />
      {lab}
    </div>
  );
};

/** a vertical probe line at a value that glides between keys, with an optional label above */
export const Probe: React.FC<{ g: NL; keys: { at: number; v: number }[]; y1: number; y2: number; at: number; until?: number; color?: string; label?: (v: number) => React.ReactNode; dur?: number; width?: number }> = ({
  g,
  keys,
  y1,
  y2,
  at,
  until,
  color = C.amber,
  label,
  dur = 18,
  width = 4,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const v = glide(f, [{ at: -1e9, v: keys[0]?.v ?? g.lo }, ...keys], dur);
  const x = nx(g, v);
  const grow = prog(f, at, 14, EASE_IN_OUT);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x - width / 2, top: y1, width, height: (y2 - y1) * grow, background: color, boxShadow: `0 0 ${12 + 6 * pulse(f, 40)}px ${alpha(color, 0.7)}` }} />
      <div style={{ position: "absolute", left: x - 9, top: y1 - 9, width: 18, height: 18, rotate: "45deg", background: color, opacity: grow }} />
      {label ? <div style={{ position: "absolute", left: x, top: y1 - 52, translate: "-50% 0px", ...HEAD, fontSize: 24, letterSpacing: 3, color, opacity: grow }}>{label(v)}</div> : null}
    </div>
  );
};

/** a sweep line moving at constant speed from value a (frame t0) to value b (frame t1) */
export const sweepV = (f: number, t0: number, t1: number, a: number, b: number) => mix(a, b, Math.max(0, Math.min(1, (f - t0) / (t1 - t0))));

/** a small +1 / −1 event chip at a value; it pulses when the sweep counts it */
export const EventChip: React.FC<{ g: NL; v: number; y: number; d: 1 | -1; at: number; until?: number; hitAt?: number; dim?: number; label?: string; size?: number }> = ({ g, v, y, d, at, until, hitAt, dim = 0, label, size = 22 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const col = d > 0 ? C.mint : C.red;
  const hit = hitAt !== undefined ? prog(f, hitAt, 6, SOFT) * (1 - prog(f, hitAt + 10, 16, EASE_IN_OUT)) : 0;
  const done = hitAt !== undefined ? prog(f, hitAt, 8, SOFT) : 0;
  const tin = prog(f, at, 12, SOFT);
  return (
    <div
      style={{
        position: "absolute",
        left: nx(g, v),
        top: y,
        translate: `-50% ${(1 - tin) * -14}px`,
        scale: String(1 + 0.25 * hit),
        opacity: o * (1 - dim),
        ...MONO,
        fontSize: size,
        color: mixCss(col, C.text, 0.15 * done),
        padding: "4px 8px 2px",
        background: mixCss(alpha("#081017", 0.92), alpha(col, 0.28), 0.4 * done + 0.6 * hit),
        border: `2px solid ${alpha(col, 0.75)}`,
        clipPath: cut(6),
        boxShadow: hit > 0 ? `0 0 ${18 * hit}px ${alpha(col, 0.8)}` : undefined,
        whiteSpace: "nowrap",
      }}
    >
      {label ?? (d > 0 ? "+1" : "−1")}
    </div>
  );
};

/** the running count as a step chart that draws itself up to the sweep line (value vNow) */
export const StepChart: React.FC<{ g: NL; steps: { x: number; count: number }[]; base: number; unitH: number; vNow: number; at: number; until?: number; color?: string; peak?: number; peakAt?: number }> = ({
  g,
  steps,
  base,
  unitH,
  vNow,
  at,
  until,
  color = C.cyan,
  peak,
  peakAt,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  // the count is constant between steps: build the path from g.lo up to vNow
  let cnt = 0;
  let d = `M ${nx(g, g.lo)} ${base}`;
  let lastX = nx(g, g.lo);
  for (const st of steps) {
    if (st.x > vNow) break;
    const x = nx(g, st.x);
    d += ` L ${x} ${base - cnt * unitH} L ${x} ${base - st.count * unitH}`;
    cnt = st.count;
    lastX = x;
  }
  const xn = Math.max(lastX, nx(g, vNow));
  d += ` L ${xn} ${base - cnt * unitH}`;
  const pk = peakAt !== undefined ? prog(f, peakAt, 12, SOFT) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={nx(g, g.lo) - 20} y1={base} x2={nx(g, g.hi) + 20} y2={base} stroke={alpha(C.text, 0.2)} strokeWidth={2} />
        {peak !== undefined ? <line x1={nx(g, g.lo) - 20} y1={base - peak * unitH} x2={nx(g, g.hi) + 20} y2={base - peak * unitH} stroke={alpha(C.amber, 0.7 * pk)} strokeWidth={2} strokeDasharray="8 8" /> : null}
        <path d={d} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 6px ${alpha(color, 0.6)})` }} />
      </svg>
    </div>
  );
};

/** a bracket under a value range with a label */
export const RangeMark: React.FC<{ g: NL; s: number; e: number; y: number; at: number; until?: number; color: string; label?: React.ReactNode; size?: number }> = ({ g, s, e, y, at, until, color, label, size = 22 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const t = prog(f, at, 16, EASE_IN_OUT);
  const x1 = nx(g, s) - CAP;
  const x2 = nx(g, e) + CAP;
  const xm = (x1 + x2) / 2;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={`M ${mix(xm, x1, t)} ${y - 12} L ${mix(xm, x1, t)} ${y} L ${mix(xm, x2, t)} ${y} L ${mix(xm, x2, t)} ${y - 12}`} fill="none" stroke={color} strokeWidth={3} />
      </svg>
      {label ? <div style={{ position: "absolute", left: xm, top: y + 10, translate: "-50% 0px", ...HEAD, fontSize: size, letterSpacing: 3, color, opacity: prog(f, at + 8, 10, SOFT) }}>{label}</div> : null}
    </div>
  );
};

/** a soft column over a value range (an overlap, a shared point) between two heights */
export const Column2: React.FC<{ g: NL; s: number; e: number; y1: number; y2: number; at: number; until?: number; color: string; label?: React.ReactNode; labelY?: number }> = ({ g, s, e, y1, y2, at, until, color, label, labelY }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const x1 = nx(g, s) - (s === e ? 4 : 0);
  const x2 = nx(g, e) + (s === e ? 4 : 0);
  const p = 0.12 + 0.06 * pulse(f, 48);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x1, top: y1, width: x2 - x1, height: y2 - y1, background: alpha(color, p), borderLeft: `2px dashed ${alpha(color, 0.8)}`, borderRight: `2px dashed ${alpha(color, 0.8)}`, boxSizing: "border-box" }} />
      {label ? <div style={{ position: "absolute", left: (x1 + x2) / 2, top: labelY ?? y1 - 34, translate: "-50% 0px", ...HEAD, fontSize: 20, letterSpacing: 3, color, opacity: prog(f, at + 6, 10, SOFT) }}>{label}</div> : null}
    </div>
  );
};

export const fmtIv = (iv: number[]) => `[${iv[0]}, ${iv[1]}]`;
export const fmtList = (l: number[][]) => `[${l.map(fmtIv).join(", ")}]`;
export const LaneLabel: React.FC<{ x: number; y: number; at: number; until?: number; children: React.ReactNode; color?: string; size?: number }> = ({ x, y, at, until, children, color = C.muted, size = 22 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, translate: "-100% -50%", opacity: o, ...HEAD, fontSize: size, letterSpacing: 3, color, whiteSpace: "nowrap" }}>{children}</div>;
};
