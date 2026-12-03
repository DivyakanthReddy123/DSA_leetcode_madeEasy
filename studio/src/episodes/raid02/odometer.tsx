import React from "react";
import { Easing } from "remotion";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";

/* ======================================================================= *
 * THE ODOMETER — shared pieces for raid02: digit wheels, the solver's     *
 * loop ring (the spine of the episode), the DP grid and the terminal.     *
 * ======================================================================= */

/** ease-out-cubic: snappy, but the first rendered frame never jumps */
export const SOFT = Easing.bezier(0.33, 1, 0.68, 1);
export const HEAD: React.CSSProperties = { fontFamily: FONT.head, fontWeight: 800, letterSpacing: 5, whiteSpace: "nowrap" };
export const MONO: React.CSSProperties = { fontFamily: FONT.mono, fontWeight: 700, whiteSpace: "nowrap" };
export const FULL: React.CSSProperties = { position: "absolute", left: 0, top: 0, width: 1920, height: 1080 };

/** 0..1 visibility of something that eases in at `at` and out at `until` */
export const vis = (f: number, at: number, until?: number, din = 12, dout = 10) =>
  prog(f, at, din, SOFT) * (until !== undefined ? 1 - prog(f, until, dout, EASE_IN_OUT) : 1);

/** value of a step function [{at, v}] that glides between steps (EASE_IN_OUT over `dur`) */
export const glide = (f: number, keys: { at: number; v: number }[], dur = 12, ease: (t: number) => number = EASE_IN_OUT) => {
  if (!keys.length) return 0;
  let from = keys[0].v;
  let to = keys[0].v;
  let start = -1e9;
  for (const k of keys) {
    if (k.at > f) break;
    from = mix(from, to, prog(k.at, start, dur, ease));
    to = k.v;
    start = k.at;
  }
  return mix(from, to, prog(f, start, dur, ease));
};
/** sine in-out (peak speed 1.57 x average): rolling digits stay readable at 60 fps */
const SINE_IO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

export const Big: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.text, size = 110, style }) => (
  <div style={{ fontFamily: FONT.display, fontSize: size, lineHeight: 1, color, whiteSpace: "nowrap", ...style }}>{children}</div>
);
export const Label: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.muted, size = 26, style }) => (
  <div style={{ ...HEAD, fontSize: size, color, ...style }}>{children}</div>
);

/** Cross-fades between texts at given frames. */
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

/** A label that fades + slides in at `at` (and out at `until`). Absolutely positioned. */
export const Tag: React.FC<{ at: number; until?: number; x: number; y: number; children: React.ReactNode; style?: React.CSSProperties; dy?: number; dx?: number; center?: boolean; right?: boolean }> = ({
  at,
  until,
  x,
  y,
  children,
  style,
  dy = 14,
  dx = 0,
  center,
  right,
}) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 12, SOFT);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (t <= 0 || out >= 1) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity: t * (1 - out),
        translate: `calc(${center ? "-50%" : right ? "-100%" : "0px"} + ${(1 - t) * dx}px) ${(1 - t) * dy}px`,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A struck-through term. */
export const Strike: React.FC<{ at: number; color?: string; children: React.ReactNode }> = ({ at, color = C.red, children }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 14, EASE_IN_OUT);
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span style={{ opacity: 1 - 0.45 * t }}>{children}</span>
      <span style={{ position: "absolute", left: -6, top: "52%", height: 5, width: `calc(${t * 100}% + ${12 * t}px)`, background: color, boxShadow: `0 0 10px ${alpha(color, 0.7)}`, opacity: t > 0 ? 1 : 0 }} />
    </span>
  );
};

/** a curved arrow (drawn progressively) between two points, bulging by `lift` (negative = below) */
export const Arc: React.FC<{ a: [number, number]; b: [number, number]; at: number; until?: number; color: string; lift?: number; label?: string; labelDy?: number; width?: number; head?: boolean }> = ({
  a,
  b,
  at,
  until,
  color,
  lift = 60,
  label,
  labelDy = 0,
  width = 4,
  head = true,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 8, 10);
  if (o <= 0) return null;
  const t = prog(f, at, 16, EASE_IN_OUT);
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2 - lift;
  const d = `M ${a[0]} ${a[1]} Q ${mx} ${my} ${b[0]} ${b[1]}`;
  const ang = Math.atan2(b[1] - my, b[0] - mx);
  const hs = 13;
  // label sits on the curve's midpoint (the quadratic's t = 0.5 point)
  const lx = 0.25 * a[0] + 0.5 * mx + 0.25 * b[0];
  const ly = 0.25 * a[1] + 0.5 * my + 0.25 * b[1];
  return (
    <div style={{ ...FULL, opacity: o }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={d} pathLength={1} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
        {head && t > 0.9 ? (
          <path
            d={`M ${b[0]} ${b[1]} L ${b[0] - hs * Math.cos(ang - 0.45)} ${b[1] - hs * Math.sin(ang - 0.45)} L ${b[0] - hs * Math.cos(ang + 0.45)} ${b[1] - hs * Math.sin(ang + 0.45)} Z`}
            fill={color}
            opacity={prog(f, at + 13, 4, SOFT)}
          />
        ) : null}
      </svg>
      {label ? (
        <div style={{ position: "absolute", left: lx, top: ly - 18 + labelDy, translate: "-50% -50%", opacity: prog(f, at + 8, 10, SOFT), ...MONO, fontSize: 24, color, textShadow: `0 0 10px ${C.bg}, 0 0 4px ${C.bg}` }}>{label}</div>
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 * DIGIT WHEELS                                                             *
 * ======================================================================= */

/** One odometer drum. `v` is continuous: 2.3 is 30 % of the way from 2 to 3 (9.5 rolls toward 0).
 *  `face` replaces the digits with a fixed glyph (a blank "?" slot). */
export const Wheel: React.FC<{ v: number; w?: number; h?: number; color?: string; glow?: number; face?: string; fontSize?: number; faceColor?: string }> = ({
  v,
  w = 110,
  h = 150,
  color = C.text,
  glow = 0,
  face,
  fontSize,
  faceColor,
}) => {
  const f = useCurrentFrame();
  const fs = fontSize ?? Math.round(h * 0.7);
  const k = ((v % 10) + 10) % 10;
  const base = Math.floor(k + 1e-9);
  const frac = Math.max(0, k - base);
  const step = h * 0.8;
  const digits = face !== undefined ? [] : [-1, 0, 1, 2].map((o) => ({ o, d: (base + o + 10) % 10, y: (o - frac) * step }));
  return (
    <div
      style={{
        position: "relative",
        width: w,
        height: h,
        overflow: "hidden",
        clipPath: cut(10),
        background: `linear-gradient(180deg, ${C.bgDeep} 0%, ${C.panel2} 50%, ${C.bgDeep} 100%)`,
        boxShadow: `inset 0 0 0 2px ${mixCss(C.line, color, glow)}`,
        flexShrink: 0,
      }}
    >
      {digits.map(({ o, d, y }) => (
        <div
          key={o}
          style={{
            position: "absolute",
            left: 0,
            width: w,
            top: (h - fs) / 2 + y,
            height: fs,
            textAlign: "center",
            fontFamily: FONT.display,
            fontSize: fs,
            lineHeight: 1,
            color,
            textShadow: glow > 0 ? `0 0 ${18 * glow}px ${alpha(color, 0.7 * glow)}` : undefined,
          }}
        >
          {d}
        </div>
      ))}
      {face !== undefined ? (
        <div style={{ position: "absolute", left: 0, width: w, top: (h - fs) / 2, height: fs, textAlign: "center", fontFamily: FONT.display, fontSize: fs, lineHeight: 1, color: faceColor ?? alpha(C.amber, 0.55 + 0.45 * pulse(f, 30)) }}>{face}</div>
      ) : null}
      {/* drum shading: the wheel curves away at the top and bottom */}
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${alpha(C.bgDeep, 0.95)} 0%, ${alpha(C.bgDeep, 0)} 30%, ${alpha(C.bgDeep, 0)} 70%, ${alpha(C.bgDeep, 0.95)} 100%)` }} />
      <div style={{ position: "absolute", left: 6, right: 6, top: h / 2 - 1, height: 2, background: alpha(C.text, 0.05) }} />
      {glow > 0 ? <div style={{ position: "absolute", inset: 0, boxShadow: `inset 0 0 ${26 * glow}px ${alpha(color, 0.35 * glow)}` }} /> : null}
    </div>
  );
};

/** wheel values (most significant first) of a continuous reading R on an n-wheel odometer, with carries:
 *  a wheel only turns while every wheel to its right rolls from 9 to 0 */
export const wheelValues = (R: number, n: number) => {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = 10 ** i;
    const q = Math.floor(R / p + 1e-9);
    let v = q % 10;
    const lower = R - q * p;
    if (lower > p - 1) v += lower - (p - 1);
    out.unshift(v);
  }
  return out;
};

/** reading schedule -> continuous reading at frame f (each step rolls over `dur` frames) */
export const reading = (f: number, keys: { at: number; v: number }[], dur = 8) => glide(f, keys, dur, SINE_IO);

/* ======================================================================= *
 * THE SOLVER'S LOOP — seven steps on a ring. Big once in the cold open,   *
 * then a compact HUD in the top-right corner of every scene.              *
 * ======================================================================= */
export const LOOP = ["CONSTRAINTS", "BRUTE FORCE", "SMALL CASES", "REDUCE", "PROVE IT", "TEMPLATE", "STRESS TEST"];
const LOOP_SMALL = { cx: 1764, cy: 166, r: 34, node: 6.5 };
const nodeXY = (cx: number, cy: number, r: number, i: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / LOOP.length;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a), a] as const;
};

export type LoopKey = { at: number; step: number };
/**
 * keys: the step (1..7) that becomes current at each frame. visited: steps already done before this scene.
 * big: the ring is first shown large in the middle (labels around it) and glides into the corner at `big.dock`.
 * glowAt: extra highlight pulses on big-ring nodes (the narration naming them).
 */
export const LoopRing: React.FC<{
  keys: LoopKey[];
  visited?: number[];
  appearAt?: number;
  until?: number;
  big?: { at: number; dock: number; nodeAts: number[]; glowAt?: { step: number; at: number }[] };
  /** label when no step is current (the outro: every step done) */
  doneLabel?: string;
}> = ({ keys, visited = [], appearAt = 8, until, big, doneLabel }) => {
  const f = useCurrentFrame();
  const shown = big ? prog(f, big.at, 14, SOFT) : prog(f, appearAt, 14, SOFT);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  const o = shown * (1 - out);
  if (o <= 0) return null;
  // big -> small
  const dockT = big ? prog(f, big.dock, 24, EASE_IN_OUT) : 1;
  const cx = big ? mix(960, LOOP_SMALL.cx, dockT) : LOOP_SMALL.cx;
  const cy = big ? mix(636, LOOP_SMALL.cy, dockT) : LOOP_SMALL.cy;
  const r = big ? mix(232, LOOP_SMALL.r, dockT) : LOOP_SMALL.r;
  const nodeR = big ? mix(17, LOOP_SMALL.node, dockT) : LOOP_SMALL.node;
  const labelsO = big ? 1 - prog(f, big.dock - 2, 10, EASE_IN_OUT) : 0;
  const hudO = big ? prog(f, big.dock + 14, 12, SOFT) : 1;
  // node state at frame f
  const past = keys.filter((k) => f >= k.at);
  const cur = past.length ? past[past.length - 1] : null;
  const state = (step: number) => {
    // 0 = not yet, 1 = visited (mint), 2 = current (red)
    const curT = cur && cur.step === step ? prog(f, cur.at, 10, SOFT) : 0;
    const wasCurrent = keys.some((k) => k.step === step && f >= k.at);
    const leftAt = (() => {
      // when this step stopped being current (the first later key)
      let last = -1;
      keys.forEach((k, i) => {
        if (k.step === step && f >= k.at) last = i;
      });
      if (last < 0) return null;
      const nxt = keys[last + 1];
      return nxt && f >= nxt.at ? nxt.at : null;
    })();
    const visT = visited.includes(step) ? 1 : wasCurrent && leftAt !== null ? prog(f, leftAt, 10, SOFT) : 0;
    return { curT, visT };
  };
  const ringPts = Array.from({ length: 120 }, (_, k) => {
    const a = (k / 120) * Math.PI * 2;
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(" ");
  // arrowhead on the ring (clockwise), between node 7 and node 1
  const aHead = -Math.PI / 2 - (Math.PI / LOOP.length) * 0.9;
  const hx = cx + r * Math.cos(aHead);
  const hy = cy + r * Math.sin(aHead);
  const tang = aHead + Math.PI / 2;
  const hs = mix(16, 7, dockT);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {big && labelsO > 0 ? (
        <div style={{ position: "absolute", left: 0, width: 1920, top: 218, textAlign: "center", opacity: labelsO * prog(f, big.at, 12, SOFT) }}>
          <Label color={C.red} size={28}>
            THE SOLVER'S LOOP
          </Label>
          <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, color: C.muted, marginTop: 6 }}>run it on every problem</div>
        </div>
      ) : null}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <polygon points={ringPts} fill="none" stroke={alpha(C.text, 0.22)} strokeWidth={mix(4, 2.5, dockT)} />
        <path d={`M ${hx + hs * Math.cos(tang)} ${hy + hs * Math.sin(tang)} L ${hx - hs * 0.6 * Math.cos(tang) + hs * 0.7 * Math.cos(aHead)} ${hy - hs * 0.6 * Math.sin(tang) + hs * 0.7 * Math.sin(aHead)} L ${hx - hs * 0.6 * Math.cos(tang) - hs * 0.7 * Math.cos(aHead)} ${hy - hs * 0.6 * Math.sin(tang) - hs * 0.7 * Math.sin(aHead)} Z`} fill={alpha(C.text, 0.4)} />
        {LOOP.map((_, i) => {
          const step = i + 1;
          const [x, y] = nodeXY(cx, cy, r, i);
          const appear = big ? prog(f, big.nodeAts[i] ?? big.at, 10, SOFT) : 1;
          if (appear <= 0) return null;
          const { curT, visT } = state(step);
          const glowKey = big?.glowAt?.filter((g) => g.step === step && f >= g.at).pop();
          const gl = glowKey ? prog(f, glowKey.at, 8, SOFT) * (1 - prog(f, glowKey.at + 26, 14, EASE_IN_OUT)) : 0;
          const base = mixCss(C.panelSolid, alpha(C.mint, 0.9), visT);
          const fill = mixCss(base, C.red, curT);
          const stroke = mixCss(mixCss(C.dim, C.mint, visT), C.red, Math.max(curT, gl));
          const rr = nodeR * (0.6 + 0.4 * appear) * (1 + 0.35 * curT + 0.25 * gl);
          return (
            <g key={i}>
              {curT > 0 ? <circle cx={x} cy={y} r={rr + 7 + 4 * pulse(f, 36)} fill={alpha(C.red, 0.18 * curT)} /> : null}
              <circle cx={x} cy={y} r={rr} fill={fill} stroke={stroke} strokeWidth={mix(3, 2, dockT)} style={curT > 0 || gl > 0 ? { filter: `drop-shadow(0 0 ${8 + 8 * Math.max(curT, gl)}px ${alpha(C.red, 0.7)})` } : undefined} />
              {big && labelsO > 0 ? (
                <text x={x} y={y + 10} textAnchor="middle" fontFamily={FONT.display} fontSize={30} fill={mixCss(C.text, C.bg, Math.max(curT, visT))} opacity={labelsO}>
                  {step}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {big && labelsO > 0
        ? LOOP.map((name, i) => {
            const [x, y, a] = nodeXY(cx, cy, r + 40, i);
            const appear = prog(f, big.nodeAts[i] ?? big.at, 12, SOFT);
            const glowKey = big.glowAt?.filter((g) => g.step === i + 1 && f >= g.at).pop();
            const gl = glowKey ? prog(f, glowKey.at, 8, SOFT) * (1 - prog(f, glowKey.at + 26, 14, EASE_IN_OUT)) : 0;
            const cos = Math.cos(a);
            const anchor = Math.abs(cos) < 0.2 ? "-50%" : cos > 0 ? "0%" : "-100%";
            return (
              <div
                key={name}
                style={{
                  position: "absolute",
                  left: x,
                  top: y,
                  translate: `${anchor} -50%`,
                  opacity: appear * labelsO,
                  ...HEAD,
                  fontSize: 30,
                  color: mixCss(C.text, C.red, gl),
                  textShadow: gl > 0 ? `0 0 ${16 * gl}px ${alpha(C.red, 0.6)}` : undefined,
                }}
              >
                {name}
              </div>
            );
          })
        : null}
      {/* the HUD label next to the small ring */}
      {hudO > 0 ? (
        <div style={{ position: "absolute", left: LOOP_SMALL.cx - LOOP_SMALL.r - 26 - 470, top: 126, width: 470, textAlign: "right", opacity: hudO }}>
          <div style={{ ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>SOLVER'S LOOP</div>
          <Morph
            dy={10}
            style={{ marginTop: 4, height: 34, width: 470 }}
            states={[
              {
                at: -1e6,
                text: doneLabel ? (
                  <div style={{ ...HEAD, fontSize: 28, letterSpacing: 3, color: C.mint, width: 470, textAlign: "right" }}>{doneLabel}</div>
                ) : (
                  <div style={{ width: 470, height: 34 }} />
                ),
              },
              ...keys.map((k) => ({
                at: k.at,
                text: (
                  <div style={{ ...HEAD, fontSize: 28, letterSpacing: 3, color: C.text, width: 470, textAlign: "right" }}>
                    <span style={{ color: C.red }}>STEP {k.step}</span> · {LOOP[k.step - 1]}
                  </div>
                ),
              })),
            ]}
          />
        </div>
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 * DP GRID — a table of counts: header row of columns, a label per row.    *
 * ======================================================================= */
export type GCell = { v: React.ReactNode; at: number; color?: string; until?: number; size?: number } | null;
export type GridGeo = { x: number; y: number; cw: number; ch: number; gx: number; gy: number; labelW: number; headH: number };
export const cellXY = (g: GridGeo, r: number, c: number) => [g.x + g.labelW + c * (g.cw + g.gx) + g.cw / 2, g.y + g.headH + r * (g.ch + g.gy) + g.ch / 2] as [number, number];
export const cellTop = (g: GridGeo, r: number, c: number) => [cellXY(g, r, c)[0], g.y + g.headH + r * (g.ch + g.gy)] as [number, number];
export const cellBottom = (g: GridGeo, r: number, c: number) => [cellXY(g, r, c)[0], g.y + g.headH + r * (g.ch + g.gy) + g.ch] as [number, number];
/** right edge x of the grid */
export const gridRight = (g: GridGeo, cols: number) => g.x + g.labelW + cols * g.cw + (cols - 1) * g.gx;

export const Grid: React.FC<{
  g: GridGeo;
  cols: React.ReactNode[];
  rows: React.ReactNode[];
  cells: GCell[][];
  at: number;
  until?: number;
  rowAt?: number[];
  colColor?: (c: number) => string;
  hl?: { r: number; c: number; at: number; until?: number; color: string; badge?: string }[];
  fontSize?: number;
  opacity?: number;
  /** when each column header slides in (default: with the grid) */
  colAt?: number[];
}> = ({ g, cols, rows, cells, at, until, rowAt, colColor, hl = [], fontSize = 52, opacity = 1, colAt }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10) * opacity;
  if (o <= 0) return null;
  return (
    <div style={{ ...FULL, opacity: o }}>
      {cols.map((c, j) => {
        const ht = colAt ? prog(f, colAt[j], 16, SOFT) : prog(f, at + 4 + j * 2, 10, SOFT);
        return (
          <div key={j} style={{ position: "absolute", left: g.x + g.labelW + j * (g.cw + g.gx), top: g.y, width: g.cw, height: g.headH - 10, display: "flex", alignItems: "flex-end", justifyContent: "center", ...MONO, fontSize: 24, color: colColor ? colColor(j) : C.muted, opacity: ht, translate: colAt ? `${(1 - ht) * -90}px 0px` : undefined }}>
            {c}
          </div>
        );
      })}
      {rows.map((rw, i) => {
        const ra = rowAt?.[i] ?? at;
        const t = prog(f, ra, 12, SOFT);
        return (
          <React.Fragment key={i}>
            <div style={{ position: "absolute", left: g.x, top: g.y + g.headH + i * (g.ch + g.gy), width: g.labelW - 18, height: g.ch, display: "flex", alignItems: "center", justifyContent: "flex-end", ...HEAD, fontSize: 24, color: C.muted, opacity: t }}>
              {rw}
            </div>
            {cols.map((_, j) => {
              const [cx, cy] = cellXY(g, i, j);
              const cell = cells[i]?.[j] ?? null;
              const ct = cell ? prog(f, cell.at, 12, SOFT) * (cell.until !== undefined ? 1 - prog(f, cell.until, 10, EASE_IN_OUT) : 1) : 0;
              let hc = null as { col: string; t: number } | null;
              const badges: { text: string; color: string; t: number }[] = [];
              for (const h of hl) {
                if (h.r !== i || h.c !== j || f < h.at) continue;
                const ht = prog(f, h.at, 8, SOFT) * (h.until !== undefined ? 1 - prog(f, h.until, 10, EASE_IN_OUT) : 1);
                const prev: { col: string; t: number } | null = hc;
                hc = { col: prev ? mixCss(prev.col, h.color, ht) : h.color, t: Math.max(prev ? prev.t : 0, ht) };
                if (h.badge && ht > 0) badges.push({ text: h.badge, color: h.color, t: ht });
              }
              const border = hc ? mixCss(C.line, hc.col, hc.t) : C.line;
              const fillCol = cell?.color ?? C.text;
              return (
                <div
                  key={j}
                  style={{
                    position: "absolute",
                    left: cx - g.cw / 2,
                    top: cy - g.ch / 2,
                    width: g.cw,
                    height: g.ch,
                    boxSizing: "border-box",
                    background: hc ? mixCss(C.panel, alpha(hc.col, 0.16), hc.t) : C.panel,
                    border: `2px solid ${border}`,
                    boxShadow: hc && hc.t > 0 ? `0 0 ${22 * hc.t}px ${alpha(hc.col, 0.35)}` : undefined,
                    clipPath: cut(8),
                    opacity: t,
                  }}
                >
                  {ct > 0 ? (
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: cell?.size ?? fontSize, lineHeight: 1, paddingTop: 4, color: fillCol, opacity: ct, translate: `0px ${(1 - ct) * g.ch * 0.55}px` }}>
                      {cell?.v}
                    </div>
                  ) : null}
                  {badges.map((b, k) => (
                    <div key={k} style={{ position: "absolute", right: 8, bottom: 5, ...MONO, fontSize: 20, color: b.color, opacity: b.t }}>
                      {b.text}
                    </div>
                  ))}
                </div>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * TERMINAL — the stress test's output, one row per test, scrolling.       *
 * ======================================================================= */
export type TRow = { at: number; node: React.ReactNode; until?: number };
export const Terminal: React.FC<{ x: number; y: number; w: number; h: number; title: string; rows: TRow[]; at: number; until?: number; lineH?: number; status?: React.ReactNode; accent?: string }> = ({
  x,
  y,
  w,
  h,
  title,
  rows,
  at,
  until,
  lineH = 40,
  status,
  accent = C.cyan,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const bodyH = h - 64;
  const fit = Math.floor(bodyH / lineH);
  // scroll so the newest row stays visible (glides one line per new row)
  const keys = rows.map((r, i) => ({ at: r.at, v: Math.max(0, i + 1 - fit) }));
  const scroll = keys.length ? glide(f, [{ at: -1e6, v: 0 }, ...keys], 8) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, translate: `0px ${(1 - prog(f, at, 14, SOFT)) * 20}px` }}>
      <div style={{ position: "absolute", inset: 0, background: alpha("#081017", 0.94), border: `2px solid ${C.line}`, clipPath: cut(16) }} />
      <div style={{ position: "absolute", left: 22, top: 16, right: 22, display: "flex", alignItems: "center", gap: 10 }}>
        {[C.red, C.amber, C.mint].map((c) => (
          <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: alpha(c, 0.75) }} />
        ))}
        <span style={{ ...HEAD, fontSize: 20, letterSpacing: 4, color: accent, marginLeft: 10 }}>{title}</span>
        <span style={{ marginLeft: "auto" }}>{status}</span>
      </div>
      <div style={{ position: "absolute", left: 22, right: 22, top: 56, height: bodyH, overflow: "hidden" }}>
        {rows.map((r, i) => {
          const t = prog(f, r.at, 8, SOFT);
          if (t <= 0) return null;
          const out = r.until !== undefined ? prog(f, r.until, 8, EASE_IN_OUT) : 0;
          return (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: (i - scroll) * lineH, height: lineH, display: "flex", alignItems: "center", opacity: t * (1 - out), translate: `${(1 - t) * 16}px 0px` }}>
              {r.node}
            </div>
          );
        })}
      </div>
    </div>
  );
};
