import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { Easing } from "remotion";
import { alpha, clamp01, EASE_IN_OUT, EASE_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";

/** ease-out-cubic: still snappy, but the first rendered frame never jumps (audit: POP on EASE_OUT starts) */
export const SOFT = Easing.bezier(0.33, 1, 0.68, 1);

/* ======================================================================= *
 * THE FENCE — planks as columns of unit squares, painted by strokes.      *
 * Rows are 1-based (row 1 sits on the ground), planks are 0-based.        *
 * ======================================================================= */

export type Geo = { x: number; baseY: number; pw: number; u: number };
/** left edge of plank i */
export const px = (g: Geo, i: number) => g.x + i * g.pw;
/** top edge of row r (1-based) */
export const ry = (g: Geo, r: number) => g.baseY - r * g.u;

export type Stroke = {
  /** "v": up plank `p`, rows a..b · "h": along row `r`, planks a..b (inclusive) */
  kind: "v" | "h";
  p?: number;
  r?: number;
  a: number;
  b: number;
  at: number;
  /** sweep length in scene frames */
  dur?: number;
  /** paint fades away from here (a demo plan being cleared) */
  until?: number;
  /** a hypothetical / blocked stroke: dashed outline only */
  ghost?: boolean;
  color?: string;
};
export type Lift = { a: number; b: number; floor: number; at: number; dy: number; until?: number };
export type Wall = { p: number; at: number; until?: number; tag?: boolean };
export type RowMark = { r: number; a: number; b: number; at: number; until?: number; color: string };
export type Box = { a: number; b: number; floor: number; top?: number; at: number; until?: number; color: string; dash?: boolean };

export const strokeT = (s: Stroke, f: number) => prog(f, s.at, s.dur ?? 16, EASE_IN_OUT);
/** number of strokes finished by frame f (fractional while one is sweeping) */
export const strokesDone = (list: Stroke[], f: number) => list.reduce((n, s) => n + (s.ghost ? 0 : strokeT(s, f)), 0);

/** Head (leading edge) of a stroke at progress t — where the brush tip is. */
export const strokeHead = (g: Geo, s: Stroke, t: number, heights: number[], cap = Infinity): [number, number] => {
  if (s.kind === "v") {
    const p = s.p ?? 0;
    const b = Math.min(s.b, Math.min(heights[p], cap));
    const len = b - s.a + 1;
    return [px(g, p) + g.pw / 2, g.baseY - (s.a - 1) * g.u - t * len * g.u];
  }
  const r = s.r ?? 1;
  const len = s.b - s.a + 1;
  return [px(g, s.a) + t * len * g.pw, ry(g, r) + g.u / 2];
};

export const Fence: React.FC<{
  geo: Geo;
  heights: number[];
  appearAt: number;
  until?: number;
  /** planks grow out of the ground one after another */
  rise?: boolean;
  riseGap?: number;
  strokes?: Stroke[];
  walls?: Wall[];
  lifts?: Lift[];
  rowMarks?: RowMark[];
  boxes?: Box[];
  /** at most this many rows are drawn; taller planks get a break mark */
  cap?: number;
  capLabel?: string;
  /** height numbers under the planks */
  labels?: boolean;
  dim?: number;
  ground?: boolean;
  paint?: string;
}> = ({
  geo,
  heights,
  appearAt,
  until,
  rise = true,
  riseGap = 3,
  strokes = [],
  walls = [],
  lifts = [],
  rowMarks = [],
  boxes = [],
  cap = Infinity,
  capLabel,
  labels = true,
  dim = 0,
  ground = true,
  paint = C.red,
}) => {
  const f = useCurrentFrame();
  const inT = prog(f, appearAt, 14, SOFT);
  const outT = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  if (inT <= 0 || outT >= 1) return null;
  const { x, baseY, pw, u } = geo;
  const n = heights.length;
  const drawn = (i: number) => Math.min(heights[i], cap);
  const liftT = (L: Lift) => prog(f, L.at, 20, EASE_IN_OUT) * (L.until !== undefined ? 1 - prog(f, L.until, 16, EASE_IN_OUT) : 1);
  const off = (i: number, r: number) => {
    let d = 0;
    for (const L of lifts) if (i >= L.a && i <= L.b && r > L.floor) d -= L.dy * liftT(L);
    return d;
  };
  const growT = (i: number) => (rise ? prog(f, appearAt + i * riseGap, 16, SOFT) : 1);
  const grow = (i: number, y: number) => baseY - (baseY - y) * growT(i);

  const cells: React.ReactNode[] = [];
  const outlines: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const h = drawn(i);
    for (let r = 1; r <= h; r++) {
      const y0 = grow(i, ry(geo, r) + off(i, r));
      const y1 = grow(i, ry(geo, r - 1) + off(i, r));
      cells.push(<rect key={`c${i}-${r}`} x={px(geo, i) + 1} y={y0} width={pw - 2} height={Math.max(0, y1 - y0)} fill={alpha(C.text, 0.055)} stroke={alpha(C.text, 0.09)} strokeWidth={1} />);
    }
    // outline per run of rows that share the same lift offset
    let r0 = 1;
    for (let r = 1; r <= h; r++) {
      if (r === h || off(i, r + 1) !== off(i, r)) {
        const yTop = grow(i, ry(geo, r) + off(i, r));
        const yBot = grow(i, ry(geo, r0 - 1) + off(i, r0));
        outlines.push(<rect key={`o${i}-${r0}`} x={px(geo, i) + 1} y={yTop} width={pw - 2} height={Math.max(0, yBot - yTop)} fill="none" stroke={alpha(C.text, 0.28)} strokeWidth={2} />);
        r0 = r + 1;
      }
    }
  }

  // paint
  const paintEls: React.ReactNode[] = [];
  const heads: React.ReactNode[] = [];
  strokes.forEach((s, k) => {
    const t = strokeT(s, f);
    if (t <= 0) return;
    const fade = s.until !== undefined ? 1 - prog(f, s.until, 12, EASE_IN_OUT) : 1;
    if (fade <= 0) return;
    const col = s.color ?? paint;
    const ins = Math.max(3, Math.round(pw * 0.07));
    if (s.kind === "v") {
      const p = s.p ?? 0;
      const b = Math.min(s.b, drawn(p));
      const len = b - s.a + 1;
      const L = t * len;
      for (let r = s.a; r <= b; r++) {
        const fr = clamp01(L - (r - s.a));
        if (fr <= 0) continue;
        const yb = grow(p, ry(geo, r - 1) + off(p, r));
        const yt = grow(p, ry(geo, r) + off(p, r));
        const hh = (yb - yt) * fr;
        paintEls.push(
          s.ghost ? (
            <rect key={`s${k}-${r}`} x={px(geo, p) + ins} y={yb - hh} width={pw - 2 * ins} height={hh} fill={alpha(col, 0.22 * fade)} stroke={alpha(col, 0.95 * fade)} strokeWidth={3} strokeDasharray="8 6" />
          ) : (
            <rect key={`s${k}-${r}`} x={px(geo, p) + ins} y={yb - hh} width={pw - 2 * ins} height={hh + (fr >= 1 && r < b ? 0.6 : 0)} fill={alpha(col, 0.86 * fade)} />
          ),
        );
      }
      if (t < 1 && !s.ghost) {
        const [hx, hy] = strokeHead(geo, s, t, heights, cap);
        heads.push(
          <g key={`h${k}`} opacity={fade * Math.min(1, t / 0.1) * Math.min(1, (1 - t) / 0.15)}>
            <rect x={px(geo, p) + ins - 6} y={hy - 10} width={pw - 2 * ins + 12} height={20} fill={alpha(C.text, 0.25)} rx={8} />
            <rect x={px(geo, p) + ins} y={hy - 3} width={pw - 2 * ins} height={6} fill={C.text} rx={3} />
            <circle cx={hx} cy={hy} r={pw * 0.55} fill={alpha(col, 0.18)} />
          </g>,
        );
      }
    } else {
      const r = s.r ?? 1;
      const len = s.b - s.a + 1;
      const L = t * len;
      for (let i = s.a; i <= s.b; i++) {
        const fr = clamp01(L - (i - s.a));
        if (fr <= 0) continue;
        const yt = grow(i, ry(geo, r) + off(i, r));
        const yb = grow(i, ry(geo, r - 1) + off(i, r));
        const xl = px(geo, i);
        paintEls.push(
          s.ghost ? (
            <rect key={`s${k}-${i}`} x={xl} y={yt + ins} width={pw * fr} height={Math.max(0, yb - yt - 2 * ins)} fill={alpha(col, 0.22 * fade)} stroke={alpha(col, 0.95 * fade)} strokeWidth={3} strokeDasharray="8 6" />
          ) : (
            <rect key={`s${k}-${i}`} x={xl} y={yt + ins} width={pw * fr + (fr >= 1 && i < s.b ? 0.6 : 0)} height={Math.max(0, yb - yt - 2 * ins)} fill={alpha(col, 0.86 * fade)} />
          ),
        );
      }
      if (t < 1 && !s.ghost) {
        const [hx, hy] = strokeHead(geo, s, t, heights, cap);
        const yt = ry(geo, r) + off(Math.min(s.b, Math.floor(s.a + L)), r);
        heads.push(
          <g key={`h${k}`} opacity={fade * Math.min(1, t / 0.1) * Math.min(1, (1 - t) / 0.15)}>
            <rect x={hx - 10} y={yt + ins - 6} width={20} height={u - 2 * ins + 12} fill={alpha(C.text, 0.25)} rx={8} />
            <rect x={hx - 3} y={yt + ins} width={6} height={u - 2 * ins} fill={C.text} rx={3} />
            <circle cx={hx} cy={hy} r={u * 0.7} fill={alpha(col, 0.18)} />
          </g>,
        );
      }
    }
  });

  // walls: finished planks glow mint
  const wallEls = walls.map((w, k) => {
    const t = prog(f, w.at, 14, SOFT) * (w.until !== undefined ? 1 - prog(f, w.until, 12, EASE_IN_OUT) : 1);
    if (t <= 0) return null;
    const h = drawn(w.p);
    const yt = grow(w.p, ry(geo, h));
    const glow = 0.75 + 0.25 * pulse(f, 40);
    return (
      <g key={`w${k}`} opacity={t}>
        <rect x={px(geo, w.p) - 3} y={yt - 3} width={pw + 6} height={baseY - yt + 6} fill="none" stroke={alpha(C.mint, 0.25 * glow)} strokeWidth={12} />
        <rect x={px(geo, w.p) + 1} y={yt} width={pw - 2} height={baseY - yt} fill={alpha(C.mint, 0.1)} stroke={C.mint} strokeWidth={3} />
        {w.tag !== false ? (
          <text x={px(geo, w.p) + pw / 2} y={yt - 14} textAnchor="middle" fill={C.mint} fontFamily={FONT.head} fontWeight={800} fontSize={Math.max(18, Math.min(24, pw * 0.22))} letterSpacing={3}>
            WALL
          </text>
        ) : null}
      </g>
    );
  });

  const rowEls = rowMarks.map((m, k) => {
    const t = prog(f, m.at, 12, SOFT) * (m.until !== undefined ? 1 - prog(f, m.until, 12, EASE_IN_OUT) : 1);
    if (t <= 0) return null;
    const yt = ry(geo, m.r) + off(m.a, m.r);
    return (
      <g key={`m${k}`} opacity={t}>
        <rect x={px(geo, m.a) - 8} y={yt - 4} width={(m.b - m.a + 1) * pw + 16} height={u + 8} fill={alpha(m.color, 0.12 + 0.08 * pulse(f, 30))} stroke={m.color} strokeWidth={3} strokeDasharray="12 7" rx={4} />
      </g>
    );
  });

  const boxEls = boxes.map((b, k) => {
    const t = prog(f, b.at, 14, SOFT) * (b.until !== undefined ? 1 - prog(f, b.until, 12, EASE_IN_OUT) : 1);
    if (t <= 0) return null;
    let top = b.top ?? 0;
    if (b.top === undefined) for (let i = b.a; i <= b.b; i++) top = Math.max(top, drawn(i));
    const o = off(b.a, b.floor + 1);
    const yt = ry(geo, top) + o - 10;
    const yb = ry(geo, b.floor) + o + 6;
    const xl = px(geo, b.a) - 10;
    const w = (b.b - b.a + 1) * pw + 20;
    return (
      <g key={`b${k}`} opacity={t}>
        <rect x={xl} y={yt} width={w} height={yb - yt} rx={10} fill={alpha(b.color, 0.07)} stroke={b.color} strokeWidth={3} strokeDasharray={b.dash ? "10 7" : undefined} />
      </g>
    );
  });

  // floor lines under lifted pieces
  const floorEls = lifts.map((L, k) => {
    const t = liftT(L);
    if (t <= 0.02) return null;
    const y = ry(geo, L.floor) - L.dy * t;
    return (
      <g key={`f${k}`} opacity={clamp01(t * 1.4)}>
        <line x1={px(geo, L.a) - 12} x2={px(geo, L.b + 1) + 12} y1={y + 4} y2={y + 4} stroke={C.cyan} strokeWidth={4} strokeDasharray="14 8" />
      </g>
    );
  });

  // capped (very tall) planks: a break mark + label
  const capEls: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    if (heights[i] <= cap) continue;
    const yt = grow(i, ry(geo, cap));
    const xl = px(geo, i);
    capEls.push(
      <g key={`cap${i}`} opacity={growT(i)}>
        <rect x={xl - 4} y={yt - 4} width={pw + 8} height={26} fill={C.bg} />
        <path d={`M ${xl - 4} ${yt + 6} l ${pw * 0.25} -10 l ${pw * 0.25} 10 l ${pw * 0.25} -10 l ${pw * 0.25 + 8} 10`} stroke={alpha(C.text, 0.55)} strokeWidth={3} fill="none" />
        <path d={`M ${xl - 4} ${yt + 18} l ${pw * 0.25} -10 l ${pw * 0.25} 10 l ${pw * 0.25} -10 l ${pw * 0.25 + 8} 10`} stroke={alpha(C.text, 0.55)} strokeWidth={3} fill="none" />
        {capLabel ? (
          <text x={xl + pw / 2} y={yt - 22} textAnchor="middle" fill={C.text} fontFamily={FONT.mono} fontWeight={700} fontSize={30}>
            {capLabel}
          </text>
        ) : null}
      </g>,
    );
  }

  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: inT * (1 - outT) * (1 - 0.6 * dim), overflow: "visible" }}>
      {ground ? <line x1={x - 50} x2={x + n * pw + 50} y1={baseY + 1.5} y2={baseY + 1.5} stroke={C.line} strokeWidth={3} /> : null}
      {cells}
      {paintEls}
      {outlines}
      {rowEls}
      {wallEls}
      {boxEls}
      {floorEls}
      {heads}
      {capEls}
      {labels
        ? heights.map((h, i) => (
            <text key={`l${i}`} x={px(geo, i) + pw / 2} y={baseY + 38} textAnchor="middle" fill={C.muted} fontFamily={FONT.mono} fontWeight={500} fontSize={Math.max(22, Math.min(28, pw * 0.3))} opacity={growT(i)}>
              {h > cap && capLabel ? capLabel : h}
            </text>
          ))
        : null}
    </svg>
  );
};

/* ======================================================================= *
 * Small HUD helpers                                                        *
 * ======================================================================= */

/** Cross-fading text: shows states[k].text from states[k].at on (with a short slide), never pops. */
export const Morph: React.FC<{ states: { at: number; text: React.ReactNode }[]; style?: React.CSSProperties; dur?: number; dy?: number }> = ({ states, style, dur = 10, dy = 14 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "relative", ...style }}>
      {states.map((s, k) => {
        const next = states[k + 1];
        const tin = prog(f, s.at, dur, SOFT);
        const tout = next ? prog(f, next.at, dur, EASE_IN_OUT) : 0;
        const o = tin * (1 - tout);
        if (o <= 0 && k > 0) return null;
        return (
          <div key={k} style={{ position: k === 0 ? "relative" : "absolute", left: 0, top: 0, whiteSpace: "nowrap", opacity: o, translate: `0px ${(1 - tin) * dy - tout * dy}px` }}>
            {s.text}
          </div>
        );
      })}
    </div>
  );
};

/** Stroke counter: 0 → 1 → 2 … one cross-fade per finished stroke (ghost strokes don't count). */
export const StrokeCount: React.FC<{ strokes: Stroke[]; from?: number; style?: React.CSSProperties; render?: (n: number) => React.ReactNode }> = ({ strokes, from = 0, style, render }) => {
  const real = strokes.filter((s) => !s.ghost);
  const show = (n: number) => (render ? render(n) : String(n));
  return (
    <Morph
      style={style}
      dur={8}
      dy={10}
      states={[{ at: -1e6, text: show(from) }, ...real.map((s, k) => ({ at: s.at + (s.dur ?? 16) - 4, text: show(from + k + 1) }))]}
    />
  );
};

/** A label that fades + slides in at `at` (and out at `until`). Absolutely positioned. */
export const Tag: React.FC<{ at: number; until?: number; x: number; y: number; children: React.ReactNode; style?: React.CSSProperties; dy?: number; center?: boolean }> = ({
  at,
  until,
  x,
  y,
  children,
  style,
  dy = 14,
  center,
}) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 12);
  const o = prog(f, at, 12, SOFT);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (t <= 0 || out >= 1) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity: o * (1 - out),
        translate: `${center ? "-50%" : "0px"} ${(1 - t) * dy}px`,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A bracket over planks a..b of a fence with a label (pieces). */
export const Bracket: React.FC<{ geo: Geo; a: number; b: number; y: number; at: number; until?: number; label: string; color?: string; size?: number; below?: boolean }> = ({
  geo,
  a,
  b,
  y,
  at,
  until,
  label,
  color = C.cyan,
  size = 26,
  below,
}) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 14, SOFT);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (t <= 0 || out >= 1) return null;
  const x0 = px(geo, a) + 6;
  const x1 = px(geo, b + 1) - 6;
  const w = (x1 - x0) * t;
  const cx = (x0 + x1) / 2;
  const s = below ? -1 : 1;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: (1 - out) * Math.min(1, t * 1.5) }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={`M ${cx - w / 2} ${y + 12 * s} L ${cx - w / 2} ${y} L ${cx + w / 2} ${y} L ${cx + w / 2} ${y + 12 * s}`} stroke={color} strokeWidth={3} fill="none" />
      </svg>
      <div
        style={{
          position: "absolute",
          left: cx,
          top: below ? y + 10 : y - size * 1.5 - 4,
          translate: "-50% 0px",
          fontFamily: FONT.mono,
          fontWeight: 700,
          fontSize: size,
          color,
          whiteSpace: "nowrap",
          opacity: t,
        }}
      >
        {label}
      </div>
    </div>
  );
};

/* ======================================================================= *
 * THE MIN() SCALE — weighs plan A against plan B, keeps the lighter one.   *
 * ======================================================================= */
export type ScaleState = { at: number; a: string; b: string; decideAt?: number; keep?: "a" | "b"; caption?: string };

export const MinScale: React.FC<{
  cx: number;
  y: number;
  at: number;
  until?: number;
  arm?: number;
  titleA: string;
  titleB: string;
  subA?: string;
  subB?: string;
  states: ScaleState[];
  cardW?: number;
}> = ({ cx, y, at, until, arm = 300, titleA, titleB, subA, subB, states, cardW = 300 }) => {
  const f = useCurrentFrame();
  const inT = prog(f, at, 16);
  const outT = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  if (inT <= 0 || outT >= 1) return null;
  const MAX = 9; // degrees
  const tiltOf = (s?: ScaleState) => (!s || !s.keep ? 0 : s.keep === "a" ? MAX : -MAX);
  let k = -1;
  for (let i = 0; i < states.length; i++) if (f >= states[i].at) k = i;
  const cur = k >= 0 ? states[k] : undefined;
  const prev = k > 0 ? states[k - 1] : undefined;
  let tilt = 0;
  if (cur) {
    const settle = prev ? mix(tiltOf(prev), 0, prog(f, cur.at, 16, EASE_IN_OUT)) : 0;
    tilt = cur.decideAt !== undefined && f >= cur.decideAt ? mix(settle, tiltOf(cur), prog(f, cur.decideAt, 22, EASE_IN_OUT)) : settle;
    // a touch of overshoot so the beam feels weighed, not slid
    if (cur.decideAt !== undefined && f >= cur.decideAt) tilt += Math.sin(clamp01((f - cur.decideAt - 14) / 24) * Math.PI) * 1.2 * Math.sign(tiltOf(cur));
  }
  const th = (tilt * Math.PI) / 180;
  const ax = cx - arm * Math.cos(th);
  const ay = y - arm * Math.sin(th);
  const bx = cx + arm * Math.cos(th);
  const by = y + arm * Math.sin(th);
  const STR = 70;
  const weigh = (side: "a" | "b", kept: boolean) =>
    states.reduce((acc, s, i) => {
      if (!s.keep || s.decideAt === undefined || (s.keep === side) !== kept) return acc;
      const next = states[i + 1];
      return acc + prog(f, s.decideAt + 10, 12, SOFT) * (next ? 1 - prog(f, next.at, 12, EASE_IN_OUT) : 1);
    }, 0);
  const decided = (side: "a" | "b") => weigh(side, true);
  const lost = (side: "a" | "b") => weigh(side, false);
  const card = (side: "a" | "b", ex: number, ey: number) => {
    const keep = decided(side);
    const lose = lost(side);
    const val = (s: ScaleState) => (side === "a" ? s.a : s.b);
    return (
      <div
        style={{
          position: "absolute",
          left: ex - cardW / 2,
          top: ey + STR,
          width: cardW,
          boxSizing: "border-box",
          padding: "16px 18px 14px",
          background: mixCss(C.panel, alpha(C.mint, 0.12), keep),
          border: `3px solid ${mixCss(side === "a" ? C.amber : C.cyan, C.mint, keep)}`,
          clipPath: cut(16),
          opacity: 1 - 0.55 * lose,
          textAlign: "center",
        }}
      >
        <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 4, color: mixCss(side === "a" ? C.amber : C.cyan, C.mint, keep) }}>{side === "a" ? titleA : titleB}</div>
        {(side === "a" ? subA : subB) ? <div style={{ fontFamily: FONT.mono, fontSize: 22, color: C.muted, marginTop: 4 }}>{side === "a" ? subA : subB}</div> : null}
        <Morph
          style={{ marginTop: 6, height: 74, display: "flex", justifyContent: "center" }}
          states={states.map((s) => ({
            at: s.at,
            text: /[a-z]/.test(val(s)) ? (
              <div style={{ width: cardW - 36, textAlign: "center", fontFamily: FONT.mono, fontWeight: 700, fontSize: 40, lineHeight: "74px", color: C.text }}>{val(s)}</div>
            ) : (
              <div style={{ width: cardW - 36, textAlign: "center", fontFamily: FONT.display, fontSize: val(s).length > 9 ? 52 : 72, lineHeight: "74px", color: C.text }}>{val(s)}</div>
            ),
          }))}
        />
        <div style={{ height: 34, marginTop: 4, opacity: keep, fontFamily: FONT.head, fontWeight: 800, fontSize: 26, letterSpacing: 6, color: C.mint }}>KEEP ✓</div>
      </div>
    );
  };
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: inT * (1 - outT), translate: `0px ${(1 - inT) * 24}px` }}>
      <div style={{ position: "absolute", left: cx, top: y - 118, translate: "-50% 0px", fontFamily: FONT.mono, fontWeight: 700, fontSize: 34, color: C.text, whiteSpace: "nowrap" }}>
        best = <span style={{ color: C.mint }}>min</span>(<span style={{ color: C.amber }}>A</span>, <span style={{ color: C.cyan }}>B</span>)
      </div>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {/* stand */}
        <path d={`M ${cx} ${y} L ${cx - 46} ${y + 170} L ${cx + 46} ${y + 170} Z`} fill={alpha(C.text, 0.08)} stroke={alpha(C.text, 0.35)} strokeWidth={3} />
        <line x1={cx - 90} x2={cx + 90} y1={y + 172} y2={y + 172} stroke={alpha(C.text, 0.35)} strokeWidth={4} />
        {/* beam */}
        <line x1={ax} y1={ay} x2={bx} y2={by} stroke={C.text} strokeWidth={8} strokeLinecap="round" />
        <circle cx={cx} cy={y} r={13} fill={C.bg} stroke={C.text} strokeWidth={4} />
        {/* strings */}
        <line x1={ax} y1={ay} x2={ax} y2={ay + STR} stroke={alpha(C.text, 0.5)} strokeWidth={3} />
        <line x1={bx} y1={by} x2={bx} y2={by + STR} stroke={alpha(C.text, 0.5)} strokeWidth={3} />
      </svg>
      {card("a", ax, ay)}
      {card("b", bx, by)}
      {states.map((s, i) => {
        if (!s.caption) return null;
        const next = states[i + 1];
        const o = prog(f, s.at, 12, SOFT) * (next ? 1 - prog(f, next.at, 10, EASE_IN_OUT) : 1);
        if (o <= 0) return null;
        return (
          <div key={i} style={{ position: "absolute", left: cx, top: y - 64, translate: "-50% 0px", opacity: o, fontFamily: FONT.head, fontWeight: 700, fontSize: 26, letterSpacing: 4, color: C.muted, whiteSpace: "nowrap" }}>
            {s.caption}
          </div>
        );
      })}
    </div>
  );
};
