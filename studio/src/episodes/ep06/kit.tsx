import React from "react";
import { Easing } from "remotion";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { PROBLEMS, TIERS } from "../../lib/problems";

/* ======================================================================= *
 * SQUEEZE & SLIDE — shared pieces for ep06: the solver's loop ring (the   *
 * spine, copied from raid02), array tiles + L/R pointers, the pair grid,  *
 * the container bars, the terminal and a two-row match grid.              *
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

export const Big: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.text, size = 110, style }) => (
  <div style={{ fontFamily: FONT.display, fontSize: size, lineHeight: 1, color, whiteSpace: "nowrap", ...style }}>{children}</div>
);
export const Label: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.muted, size = 26, style }) => (
  <div style={{ ...HEAD, fontSize: size, color, ...style }}>{children}</div>
);
export const Check: React.FC<{ ok: boolean; size?: number }> = ({ ok, size = 34 }) => (
  <span style={{ fontFamily: FONT.display, fontSize: size, color: ok ? C.mint : C.red, lineHeight: 1 }}>{ok ? "✓" : "✗"}</span>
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
export const Arc: React.FC<{ a: [number, number]; b: [number, number]; at: number; until?: number; color: string; lift?: number; label?: string; labelDy?: number; width?: number; head?: boolean; labelSize?: number; travel?: { from: number; until: number; period?: number } }> = ({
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
  labelSize = 24,
  travel,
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
  const lx = 0.25 * a[0] + 0.5 * mx + 0.25 * b[0];
  const ly = 0.25 * a[1] + 0.5 * my + 0.25 * b[1];
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={d} pathLength={1} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
        {travel && f >= travel.from && f < travel.until + 10
          ? (() => {
              const per = travel.period ?? 45;
              const sT = ((f - travel.from) % per) / per;
              const q = (1 - sT) * (1 - sT);
              const px = q * a[0] + 2 * (1 - sT) * sT * mx + sT * sT * b[0];
              const py = q * a[1] + 2 * (1 - sT) * sT * my + sT * sT * b[1];
              const dotO = Math.sin(Math.PI * sT) * prog(f, travel.from, 8, SOFT) * (1 - prog(f, travel.until, 10, EASE_IN_OUT));
              return <circle cx={px} cy={py} r={8} fill={color} opacity={dotO} style={{ filter: `drop-shadow(0 0 8px ${alpha(color, 0.9)})` }} />;
            })()
          : null}
        {head && t > 0.9 ? (
          <path
            d={`M ${b[0]} ${b[1]} L ${b[0] - hs * Math.cos(ang - 0.45)} ${b[1] - hs * Math.sin(ang - 0.45)} L ${b[0] - hs * Math.cos(ang + 0.45)} ${b[1] - hs * Math.sin(ang + 0.45)} Z`}
            fill={color}
            opacity={prog(f, at + 13, 4, SOFT)}
          />
        ) : null}
      </svg>
      {label ? (
        <div style={{ position: "absolute", left: lx, top: ly - 18 + labelDy, translate: "-50% -50%", opacity: prog(f, at + 8, 10, SOFT), ...MONO, fontSize: labelSize, color, textShadow: `0 0 10px ${C.bg}, 0 0 4px ${C.bg}` }}>{label}</div>
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 * THE SOLVER'S LOOP — seven steps on a ring. Big once in the cold open,   *
 * then a compact HUD in the top-right corner of every scene.              *
 * (copied from raid02/odometer.tsx: episode folders never import each     *
 * other)                                                                   *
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
  const dockT = big ? prog(f, big.dock, 24, EASE_IN_OUT) : 1;
  const cx = big ? mix(960, LOOP_SMALL.cx, dockT) : LOOP_SMALL.cx;
  const cy = big ? mix(636, LOOP_SMALL.cy, dockT) : LOOP_SMALL.cy;
  const r = big ? mix(232, LOOP_SMALL.r, dockT) : LOOP_SMALL.r;
  const nodeR = big ? mix(17, LOOP_SMALL.node, dockT) : LOOP_SMALL.node;
  const labelsO = big ? 1 - prog(f, big.dock - 2, 10, EASE_IN_OUT) : 0;
  const hudO = big ? prog(f, big.dock + 14, 12, SOFT) : 1;
  const past = keys.filter((k) => f >= k.at);
  const cur = past.length ? past[past.length - 1] : null;
  const state = (step: number) => {
    const curT = cur && cur.step === step ? prog(f, cur.at, 10, SOFT) : 0;
    const wasCurrent = keys.some((k) => k.step === step && f >= k.at);
    const leftAt = (() => {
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
        {big && labelsO > 0 && f >= (big.nodeAts[LOOP.length - 1] ?? big.at) + 8
          ? (() => {
              // one lap every 4 s, clockwise from step 1: the loop is run again and again
              const start = (big.nodeAts[LOOP.length - 1] ?? big.at) + 8;
              const a = -Math.PI / 2 + (((f - start) / 120) % 1) * Math.PI * 2;
              const ro = prog(f, start, 12, SOFT) * labelsO;
              return (
                <g opacity={ro}>
                  <circle cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} r={14} fill={alpha(C.red, 0.18)} />
                  <circle cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} r={7} fill={C.red} style={{ filter: `drop-shadow(0 0 10px ${alpha(C.red, 0.8)})` }} />
                </g>
              );
            })()
          : null}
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
 * ARRAY TILES + L / R POINTERS                                             *
 * ======================================================================= */
export type TileGeo = { x: number; y: number; w: number; h: number; gap: number };
export const tileX = (g: TileGeo, i: number) => g.x + i * (g.w + g.gap);
export const tileCX = (g: TileGeo, i: number) => tileX(g, i) + g.w / 2;
export const tilesW = (g: TileGeo, n: number) => n * g.w + (n - 1) * g.gap;

type Win = { at: number; until?: number; cells: number[] };
/** weight 0..1 of the windows that cover cell i at frame f (eases in over 10, out over 10) */
const cover = (f: number, list: Win[] | undefined, i: number) => {
  let t = 0;
  for (const w of list ?? []) {
    if (!w.cells.includes(i) || f < w.at) continue;
    t = Math.max(t, prog(f, w.at, 10, SOFT) * (w.until !== undefined ? 1 - prog(f, w.until, 10, EASE_IN_OUT) : 1));
  }
  return t;
};

export const Tiles: React.FC<{
  g: TileGeo;
  values: (string | number)[];
  /** appear frame (one for all, or one per tile) */
  at: number | number[];
  until?: number;
  mono?: boolean;
  fontSize?: number;
  /** coloured outlines over time (a later entry blends over an earlier one) */
  hl?: (Win & { color: string })[];
  /** fade cells back (already ruled out) */
  dim?: (Win & { amount?: number })[];
  /** struck cells: a red bar through the value */
  strike?: (Win & { color?: string })[];
  /** index labels under the tiles (true = 0..n-1) */
  idx?: boolean | (string | number)[];
  idxAt?: number;
}> = ({ g, values, at, until, mono, fontSize, hl, dim, strike, idx, idxAt }) => {
  const f = useCurrentFrame();
  const fs = fontSize ?? Math.round(g.h * (mono ? 0.5 : 0.56));
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      {values.map((v, i) => {
        const a = Array.isArray(at) ? at[i] ?? at[at.length - 1] : at + i * 3;
        const t = prog(f, a, 12, SOFT);
        if (t <= 0) return null;
        // colour: the latest active highlight wins, blended over earlier ones
        let col: string | null = null;
        let ct = 0;
        for (const h of hl ?? []) {
          if (!h.cells.includes(i) || f < h.at) continue;
          const ht = prog(f, h.at, 10, SOFT) * (h.until !== undefined ? 1 - prog(f, h.until, 10, EASE_IN_OUT) : 1);
          if (ht <= 0) continue;
          col = col ? mixCss(col, h.color, ht) : h.color;
          ct = Math.max(ct, ht);
        }
        let dimT = 0;
        for (const d of dim ?? []) {
          if (!d.cells.includes(i) || f < d.at) continue;
          dimT = Math.max(dimT, (d.amount ?? 0.7) * prog(f, d.at, 12, SOFT) * (d.until !== undefined ? 1 - prog(f, d.until, 10, EASE_IN_OUT) : 1));
        }
        const st = strike?.find((s) => s.cells.includes(i) && f >= s.at);
        const sT = st ? prog(f, st.at, 12, EASE_IN_OUT) * (st.until !== undefined ? 1 - prog(f, st.until, 10, EASE_IN_OUT) : 1) : 0;
        const c = col ?? C.line;
        const idxText = idx === true ? String(i) : Array.isArray(idx) ? String(idx[i] ?? "") : null;
        return (
          <div key={i} style={{ position: "absolute", left: tileX(g, i), top: g.y, width: g.w, height: g.h, opacity: t * (1 - dimT), translate: `0px ${(1 - t) * 18}px` }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: col ? mixCss(C.panel, alpha(c, 0.16), ct) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
                border: `3px solid ${col ? mixCss(C.line, c, ct) : C.line}`,
                boxShadow: col && ct > 0 ? `0 0 ${24 * ct}px ${alpha(c, 0.35 * ct)}` : undefined,
                clipPath: cut(10),
                boxSizing: "border-box",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: mono ? 0 : 6,
                fontFamily: mono ? FONT.mono : FONT.display,
                fontWeight: mono ? 700 : 400,
                fontSize: fs,
                lineHeight: 1,
                color: col ? mixCss(C.text, c, ct * 0.35) : C.text,
              }}
            >
              {v}
            </div>
            {sT > 0 ? (
              <div style={{ position: "absolute", left: 10, top: g.h / 2 - 3, height: 6, width: (g.w - 20) * sT, background: st?.color ?? C.red, boxShadow: `0 0 10px ${alpha(st?.color ?? C.red, 0.7)}`, rotate: "-18deg" }} />
            ) : null}
            {idxText !== null ? (
              <div style={{ position: "absolute", left: 0, width: g.w, top: g.h + 10, textAlign: "center", ...MONO, fontWeight: 500, fontSize: 22, color: C.dim, opacity: idxAt !== undefined ? prog(f, idxAt, 10, SOFT) : 1 }}>
                {idxText}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export type PKey = { at: number; i: number };
/** L and R markers under a tile row; they glide between indices and step aside when they share a tile */
export const Pointers: React.FC<{
  g: TileGeo;
  y: number;
  L: PKey[];
  R: PKey[];
  atL: number;
  atR: number;
  until?: number;
  colorL?: string;
  colorR?: string;
  dur?: number;
  /** extra glow on L / R at these frames (the narration naming them) */
  glowL?: number[];
  glowR?: number[];
  labels?: [string, string];
  /** 1 = full size (glyph 34, label 46); smaller for mini tracks */
  scale?: number;
}> = ({ g, y, L, R, atL, atR, until, colorL = C.red, colorR = C.red, dur = 14, glowL = [], glowR = [], labels = ["L", "R"], scale = 1 }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  const xL = glide(f, L.map((k) => ({ at: k.at, v: tileCX(g, k.i) })), dur);
  const xR = glide(f, R.map((k) => ({ at: k.at, v: tileCX(g, k.i) })), dur);
  const near = Math.max(0, 1 - Math.abs(xR - xL) / 60);
  const sep = 26 * scale * near;
  const one = (x: number, label: string, color: string, at: number, glows: number[]) => {
    const t = prog(f, at, 12, SOFT);
    if (t <= 0) return null;
    const gk = glows.filter((gg) => f >= gg).pop();
    const gl = gk !== undefined ? prog(f, gk, 8, SOFT) * (1 - prog(f, gk + 24, 12, EASE_IN_OUT)) : 0;
    return (
      <div key={label} style={{ position: "absolute", left: x, top: y, translate: `-50% ${(1 - t) * 14}px`, opacity: t, display: "flex", flexDirection: "column", alignItems: "center", scale: String(1 + 0.18 * gl) }}>
        <svg width={34 * scale} height={20 * scale} style={{ overflow: "visible" }}>
          <path d={`M ${17 * scale} 0 L ${34 * scale} ${20 * scale} L 0 ${20 * scale} Z`} fill={color} style={{ filter: `drop-shadow(0 0 ${6 + 10 * gl}px ${alpha(color, 0.7)})` }} />
        </svg>
        <div style={{ fontFamily: FONT.display, fontSize: 46 * scale, lineHeight: 1, color, marginTop: 4 * scale, textShadow: `0 0 ${12 + 14 * gl}px ${alpha(color, 0.5)}` }}>{label}</div>
      </div>
    );
  };
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      {one(xL - sep, labels[0], colorL, atL, glowL)}
      {one(xR + sep, labels[1], colorR, atR, glowR)}
    </div>
  );
};

/** a window over tiles l..r (behind or around them), edges gliding */
export const WindowBox: React.FC<{ g: TileGeo; keys: { at: number; l: number; r: number }[]; at: number; until?: number; color?: (f: number) => string; pad?: number; dur?: number }> = ({
  g,
  keys,
  at,
  until,
  color,
  pad = 9,
  dur = 14,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const x0 = glide(f, keys.map((k) => ({ at: k.at, v: tileX(g, k.l) - pad })), dur);
  const x1 = glide(f, keys.map((k) => ({ at: k.at, v: tileX(g, k.r) + g.w + pad })), dur);
  const col = color ? color(f) : C.mint;
  return (
    <div
      style={{
        position: "absolute",
        left: x0,
        top: g.y - pad,
        width: Math.max(0, x1 - x0),
        height: g.h + 2 * pad,
        border: `4px solid ${col}`,
        background: alpha(col, 0.1),
        boxShadow: `0 0 ${26 + 10 * pulse(f, 70)}px ${alpha(col, 0.35)}`,
        clipPath: cut(14),
        opacity: o,
        boxSizing: "border-box",
      }}
    />
  );
};

/* ======================================================================= *
 * PAIR GRID — every pair (i < j) of a sorted array as an upper triangle    *
 * ======================================================================= */
export type PGGeo = { x: number; y: number; cw: number; ch: number; gx: number; gy: number; labelW: number; headH: number };
/** left/top of the cell for pair (i, j): row i, column j - 1 */
export const pgLT = (g: PGGeo, i: number, j: number) => [g.x + g.labelW + (j - 1) * (g.cw + g.gx), g.y + g.headH + i * (g.ch + g.gy)] as [number, number];
export const pgC = (g: PGGeo, i: number, j: number) => {
  const [x, y] = pgLT(g, i, j);
  return [x + g.cw / 2, y + g.ch / 2] as [number, number];
};

export type PGStrike = { cells: [number, number][]; at: number; dir: "row" | "col"; color?: string };
export const PairGrid: React.FC<{
  g: PGGeo;
  a: number[];
  at: number;
  until?: number;
  /** brute-force sweep: cells light one after another from `at`, `step` frames apart */
  scan?: { at: number; step: number; until: number };
  /** when a cell's sum is revealed */
  reveal?: Record<string, number>;
  /** the current check (red outline) */
  focus?: { i: number; j: number; at: number; until?: number }[];
  /** amber attention on cells (the narration pointing at them) */
  attn?: { cells: [number, number][]; at: number; until?: number; color?: string }[];
  strikes?: PGStrike[];
  found?: { i: number; j: number; at: number };
  target: number;
  /** row / column header glow (the current L row and R column) */
  rowHi?: { i: number; at: number; until?: number }[];
  colHi?: { j: number; at: number; until?: number }[];
}> = ({ g, a, at, until, scan, reveal = {}, focus = [], attn = [], strikes = [], found, target, rowHi = [], colHi = [] }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 12);
  if (o <= 0) return null;
  const n = a.length;
  const cells: [number, number][] = [];
  for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) cells.push([i, j]);
  const hiT = (list: { at: number; until?: number }[]) => list.reduce((m, h) => Math.max(m, f < h.at ? 0 : prog(f, h.at, 10, SOFT) * (h.until !== undefined ? 1 - prog(f, h.until, 10, EASE_IN_OUT) : 1)), 0);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {/* column headers: a[1..n-1]; row labels: a[0..n-2] */}
      {a.slice(1).map((v, c) => {
        const ht = hiT(colHi.filter((h) => h.j === c + 1));
        const [x] = pgLT(g, 0, c + 1);
        return (
          <div key={`c${c}`} style={{ position: "absolute", left: x, top: g.y, width: g.cw, height: g.headH - 8, display: "flex", alignItems: "flex-end", justifyContent: "center", fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: mixCss(C.muted, C.red, ht), textShadow: ht > 0 ? `0 0 ${14 * ht}px ${alpha(C.red, 0.6)}` : undefined, opacity: prog(f, at + 2 + c * 2, 10, SOFT) }}>
            {v}
          </div>
        );
      })}
      {a.slice(0, n - 1).map((v, r) => {
        const ht = hiT(rowHi.filter((h) => h.i === r));
        const [, y] = pgLT(g, r, 1);
        return (
          <div key={`r${r}`} style={{ position: "absolute", left: g.x, top: y, width: g.labelW - 16, height: g.ch, display: "flex", alignItems: "center", justifyContent: "flex-end", fontFamily: FONT.display, fontSize: 40, lineHeight: 1, paddingTop: 4, color: mixCss(C.muted, C.red, ht), textShadow: ht > 0 ? `0 0 ${14 * ht}px ${alpha(C.red, 0.6)}` : undefined, opacity: prog(f, at + 2 + r * 2, 10, SOFT) }}>
            {v}
          </div>
        );
      })}
      {cells.map(([i, j], k) => {
        const [x, y] = pgLT(g, i, j);
        const key = `${i},${j}`;
        const t = prog(f, at + 4 + k * 2, 10, SOFT);
        const sum = a[i] + a[j];
        const rv = reveal[key];
        const rt = rv !== undefined ? prog(f, rv, 12, SOFT) : 0;
        // the brute-force sweep: a short amber flash per cell
        let sc = 0;
        if (scan && f >= scan.at) {
          const ca = scan.at + k * scan.step;
          sc = prog(f, ca, 4, SOFT) * (1 - prog(f, ca + 10, 12, EASE_IN_OUT)) + 0.35 * prog(f, ca + 8, 8, SOFT) * (1 - prog(f, scan.until, 12, EASE_IN_OUT));
        }
        const fo = focus.filter((q) => q.i === i && q.j === j).reduce((m, q) => Math.max(m, f < q.at ? 0 : prog(f, q.at, 8, SOFT) * (q.until !== undefined ? 1 - prog(f, q.until, 10, EASE_IN_OUT) : 1)), 0);
        const at2 = attn.filter((q) => q.cells.some(([p, q2]) => p === i && q2 === j));
        const aT = at2.reduce((m, q) => Math.max(m, f < q.at ? 0 : prog(f, q.at, 8, SOFT) * (q.until !== undefined ? 1 - prog(f, q.until, 10, EASE_IN_OUT) : 1)), 0);
        const aCol = at2.length ? at2[at2.length - 1].color ?? C.amber : C.amber;
        const st = strikes.find((s) => s.cells.some(([p, q2]) => p === i && q2 === j) && f >= s.at);
        const sT = st ? prog(f, st.at + 8, 12, SOFT) : 0;
        const isFound = found && found.i === i && found.j === j;
        const fT = isFound ? prog(f, found!.at, 10, SOFT) : 0;
        let border = C.line;
        border = mixCss(border, C.amber, Math.min(1, sc));
        border = mixCss(border, aCol, aT);
        border = mixCss(border, C.red, fo);
        border = mixCss(border, C.mint, fT);
        const glowC = fT > 0 ? C.mint : fo > 0 ? C.red : aT > 0 ? aCol : C.amber;
        const glowT = Math.max(fT, fo, aT * 0.8, Math.min(1, sc) * 0.6);
        const sumCol = fT > 0 ? C.mint : sum > target ? C.text : C.text;
        return (
          <div key={key} style={{ position: "absolute", left: x, top: y, width: g.cw, height: g.ch, opacity: t * (1 - 0.72 * sT), translate: `0px ${(1 - t) * 14}px` }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: fT > 0 ? mixCss(C.panel, alpha(C.mint, 0.18), fT) : fo > 0 ? mixCss(C.panel, alpha(C.red, 0.14), fo) : C.panel,
                border: `3px solid ${border}`,
                boxShadow: glowT > 0 ? `0 0 ${24 * glowT}px ${alpha(glowC, 0.38 * glowT)}` : undefined,
                clipPath: cut(10),
                boxSizing: "border-box",
              }}
            />
            <div style={{ position: "absolute", left: 12, top: 8, ...MONO, fontWeight: 500, fontSize: 20, color: mixCss(C.dim, C.muted, Math.max(fo, aT)) }}>
              {a[i]}+{a[j]}
            </div>
            {rt > 0 ? (
              <div style={{ position: "absolute", right: 14, bottom: 6, fontFamily: FONT.display, fontSize: 54, lineHeight: 1, color: sumCol, opacity: rt, translate: `0px ${(1 - rt) * 16}px`, textShadow: fT > 0 ? `0 0 ${16 * fT}px ${alpha(C.mint, 0.6)}` : undefined }}>
                {sum}
              </div>
            ) : null}
          </div>
        );
      })}
      {/* strike lines through a deleted row / column */}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {strikes.map((s, k) => {
          if (f < s.at || !s.cells.length) return null;
          const t = prog(f, s.at, 14, EASE_IN_OUT);
          const pts = s.cells.map(([i, j]) => pgC(g, i, j));
          const xs = pts.map((p) => p[0]);
          const ys = pts.map((p) => p[1]);
          const col = s.color ?? C.red;
          const fade = 1 - 0.55 * prog(f, s.at + 40, 20, EASE_IN_OUT);
          if (s.dir === "row") {
            const x0 = Math.min(...xs) - g.cw / 2 + 6;
            const x1 = Math.max(...xs) + g.cw / 2 - 6;
            return <line key={k} x1={x0} x2={mix(x0, x1, t)} y1={ys[0]} y2={ys[0]} stroke={col} strokeWidth={6} strokeLinecap="round" opacity={fade} style={{ filter: `drop-shadow(0 0 8px ${alpha(col, 0.7)})` }} />;
          }
          const y0 = Math.min(...ys) - g.ch / 2 + 6;
          const y1 = Math.max(...ys) + g.ch / 2 - 6;
          return <line key={k} x1={xs[0]} x2={xs[0]} y1={y0} y2={mix(y0, y1, t)} stroke={col} strokeWidth={6} strokeLinecap="round" opacity={fade} style={{ filter: `drop-shadow(0 0 8px ${alpha(col, 0.7)})` }} />;
        })}
      </svg>
    </div>
  );
};

/* ======================================================================= *
 * CONTAINER BARS — heights as walls, water between L and R                 *
 * ======================================================================= */
export type BarGeo = { x: number; base: number; bw: number; gap: number; unit: number };
export const barCX = (g: BarGeo, i: number) => g.x + i * (g.bw + g.gap) + g.bw / 2;
export const Bars: React.FC<{
  g: BarGeo;
  h: number[];
  at: number;
  until?: number;
  /** pointer / water state over time */
  keys: { at: number; L: number; R: number }[];
  waterAt: number;
  ptrAt: number;
  /** dimmed (dropped) walls */
  dropped?: { i: number; at: number }[];
  /** ghost containers: outlines of other (L, R) pairs */
  ghosts?: { L: number; R: number; at: number; until: number; color?: string; label?: string }[];
  glowL?: number[];
  best?: { L: number; R: number; at: number; until?: number };
  /** a width marker under the walls (R - L) */
  span?: { L: number; R: number; at: number; until: number; label: string };
}> = ({ g, h, at, until, keys, waterAt, ptrAt, dropped = [], ghosts = [], glowL = [], best, span }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 12);
  if (o <= 0) return null;
  const xL = glide(f, keys.map((k) => ({ at: k.at, v: barCX(g, k.L) })), 12);
  const xR = glide(f, keys.map((k) => ({ at: k.at, v: barCX(g, k.R) })), 12);
  const wH = glide(f, keys.map((k) => ({ at: k.at, v: Math.min(h[k.L], h[k.R]) * g.unit })), 12);
  // how strongly wall i is one of the two current walls (eases from one wall to the next, never snaps)
  const wallOn = (i: number) => {
    let w = 0;
    keys.forEach((k, j) => {
      if (k.L !== i && k.R !== i) return;
      if (j > 0 && f < k.at) return;
      const next = keys[j + 1];
      const tin = j === 0 ? 1 : prog(f, k.at, 10, SOFT);
      const tout = next && next.L !== i && next.R !== i ? prog(f, next.at, 10, EASE_IN_OUT) : 0;
      w = Math.max(w, tin * (1 - tout));
    });
    return w;
  };
  const wT = prog(f, waterAt, 16, SOFT);
  const pT = prog(f, ptrAt, 12, SOFT);
  // before the pointers arrive, the two walls of the current container glow amber (a demo); then red (L / R)
  const wallT = Math.max(pT, prog(f, waterAt, 12, SOFT));
  const wallCol = mixCss(C.amber, C.red, pT);
  const gk = glowL.filter((x) => f >= x).pop();
  const gl = gk !== undefined ? prog(f, gk, 8, SOFT) * (1 - prog(f, gk + 30, 12, EASE_IN_OUT)) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {/* baseline */}
      <div style={{ position: "absolute", left: g.x - 20, top: g.base, width: h.length * (g.bw + g.gap) - g.gap + 40, height: 3, background: alpha(C.text, 0.25) }} />
      {/* best container (ghost, mint) */}
      {best && f >= best.at ? (
        (() => {
          const bt = vis(f, best.at, best.until, 12, 12);
          const x0 = barCX(g, best.L);
          const x1 = barCX(g, best.R);
          const hh = Math.min(h[best.L], h[best.R]) * g.unit;
          return <div style={{ position: "absolute", left: x0, top: g.base - hh, width: x1 - x0, height: hh, border: `3px dashed ${C.mint}`, background: alpha(C.mint, 0.08 + 0.05 * pulse(f, 40)), opacity: bt, boxSizing: "border-box" }} />;
        })()
      ) : null}
      {/* water */}
      {wT > 0 ? (
        <div
          style={{
            position: "absolute",
            left: xL,
            top: g.base - wH * wT,
            width: Math.max(0, xR - xL),
            height: wH * wT,
            background: `linear-gradient(180deg, ${alpha(C.cyan, 0.42)}, ${alpha(C.cyan, 0.16)})`,
            borderTop: `3px solid ${alpha(C.cyan, 0.9)}`,
            boxSizing: "border-box",
          }}
        />
      ) : null}
      {/* ghosts */}
      {ghosts.map((q, k) => {
        const gt = vis(f, q.at, q.until, 8, 10);
        if (gt <= 0) return null;
        const x0 = barCX(g, q.L);
        const x1 = barCX(g, q.R);
        const hh = Math.min(h[q.L], h[q.R]) * g.unit;
        const col = q.color ?? C.amber;
        return (
          <React.Fragment key={k}>
            <div style={{ position: "absolute", left: x0, top: g.base - hh, width: x1 - x0, height: hh, border: `3px solid ${col}`, background: alpha(col, 0.14), opacity: gt, boxSizing: "border-box" }} />
            {q.label ? (
              <div style={{ position: "absolute", left: (x0 + x1) / 2, top: g.base - hh - 40, translate: "-50% 0px", ...MONO, fontSize: 24, color: col, opacity: gt }}>{q.label}</div>
            ) : null}
          </React.Fragment>
        );
      })}
      {/* walls */}
      {h.map((v, i) => {
        const t = prog(f, at + 4 + i * 3, 12, SOFT);
        const isL = (keys.filter((k) => f >= k.at).pop() ?? keys[0]).L === i;
        const on = wallOn(i) * wallT;
        const dr = dropped.find((d) => d.i === i && f >= d.at);
        const dT = dr ? prog(f, dr.at, 12, SOFT) : 0;
        const col = mixCss(mixCss(C.muted, wallCol, on), C.amber, isL ? gl : 0);
        const hh = v * g.unit * t;
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: "absolute",
                left: g.x + i * (g.bw + g.gap),
                top: g.base - hh,
                width: g.bw,
                height: hh,
                background: `linear-gradient(180deg, ${mixCss(alpha(C.text, 0.55), col, on)}, ${mixCss(alpha(C.text, 0.18), alpha(col, 0.4), on)})`,
                border: `2px solid ${mixCss(alpha(C.text, 0.35), col, Math.max(on, isL ? gl : 0))}`,
                boxShadow: on > 0 ? `0 0 ${22 * on}px ${alpha(col, 0.45)}` : undefined,
                opacity: 1 - 0.7 * dT,
                boxSizing: "border-box",
              }}
            />
            <div style={{ position: "absolute", left: barCX(g, i), top: g.base - v * g.unit - 40, translate: "-50% 0px", ...MONO, fontSize: 28, color: mixCss(C.muted, col, on), opacity: t * (1 - 0.6 * dT) }}>
              {v}
            </div>
            <div style={{ position: "absolute", left: barCX(g, i), top: g.base + 10, translate: "-50% 0px", ...MONO, fontWeight: 500, fontSize: 20, color: C.dim, opacity: t }}>
              {i}
            </div>
          </React.Fragment>
        );
      })}
      {span && f >= span.at ? (
        (() => {
          const st = vis(f, span.at, span.until, 12, 10);
          const x0 = barCX(g, span.L);
          const x1 = barCX(g, span.R);
          const y = g.base + 52;
          return (
            <div style={{ ...FULL, opacity: st }}>
              <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
                <line x1={x0} x2={x1} y1={y} y2={y} stroke={C.amber} strokeWidth={3} />
                <line x1={x0} x2={x0} y1={y - 10} y2={y + 10} stroke={C.amber} strokeWidth={3} />
                <line x1={x1} x2={x1} y1={y - 10} y2={y + 10} stroke={C.amber} strokeWidth={3} />
              </svg>
              <div style={{ position: "absolute", left: (x0 + x1) / 2, top: y + 12, translate: "-50% 0px", ...MONO, fontSize: 26, color: C.amber }}>{span.label}</div>
            </div>
          );
        })()
      ) : null}
      {/* L / R markers under the index row */}
      {pT > 0
        ? [
            { x: xL - 22 * Math.max(0, 1 - Math.abs(xR - xL) / 60), label: "L" },
            { x: xR + 22 * Math.max(0, 1 - Math.abs(xR - xL) / 60), label: "R" },
          ].map((p) => (
            <div key={p.label} style={{ position: "absolute", left: p.x, top: g.base + 40, translate: `-50% ${(1 - pT) * 12}px`, opacity: pT, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <svg width={30} height={18}>
                <path d="M 15 0 L 30 18 L 0 18 Z" fill={C.red} />
              </svg>
              <div style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: C.red, marginTop: 2 }}>{p.label}</div>
            </div>
          ))
        : null}
    </div>
  );
};

/* ======================================================================= *
 * TERMINAL — test output, one row per line, scrolling                      *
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

/* ======================================================================= *
 * MATCH GRID — ten queued matches in two rows (the shared MatchCards row   *
 * only fits six); same card language: tier stripe, #id, title, rating.    *
 * ======================================================================= */
const tierOf = (r: number) => [...TIERS].reverse().find((t) => r >= t.min) ?? TIERS[0];
export const MatchGrid: React.FC<{ ids: number[]; at: number; until?: number; lit?: Record<number, number>; tags?: Record<number, { text: string; color: string }>; y?: number; perRow?: number }> = ({
  ids,
  at,
  until,
  lit = {},
  tags = {},
  y = 312,
  perRow = 5,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  const cardW = 310;
  const cardH = 298;
  const gap = 26;
  const rowGap = 24;
  const total = perRow * cardW + (perRow - 1) * gap;
  const x0 = 960 - total / 2;
  return (
    <div style={{ ...FULL, opacity: 1 - out }}>
      <div style={{ position: "absolute", left: x0, top: y - 60, ...HEAD, fontSize: 28, letterSpacing: 8, color: C.text, opacity: prog(f, at, 10, SOFT) }}>
        RANKED MATCHES <span style={{ color: C.red }}>// QUEUED</span>
      </div>
      <div style={{ position: "absolute", left: x0 + total, top: y - 56, translate: "-100% 0px", ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted, opacity: prog(f, at + 6, 10, SOFT) }}>
        {ids.length} PROBLEMS · RATINGS ARE ESTIMATES
      </div>
      {ids.map((id, k) => {
        const p = PROBLEMS[id];
        if (!p) return null;
        const row = Math.floor(k / perRow);
        const col = k % perRow;
        const t = prog(f, at + 6 + k * 4, 14, SOFT);
        const tier = tierOf(p.rating);
        const litT = lit[id] !== undefined ? prog(f, lit[id], 10, SOFT) : 0;
        const tag = tags[id];
        const diffColor = p.difficulty === "Easy" ? C.mint : p.difficulty === "Medium" ? C.amber : C.red;
        const long = p.title.length > 30;
        return (
          <div key={id} style={{ position: "absolute", left: x0 + col * (cardW + gap), top: y + row * (cardH + rowGap), width: cardW, height: cardH, opacity: t, translate: `0px ${(1 - t) * 40}px` }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
                clipPath: cut(20),
                border: `2px solid ${mixCss(C.line, C.red, litT)}`,
                boxShadow: litT > 0 ? `0 0 ${30 * litT}px ${alpha(C.red, 0.35 * litT)}` : undefined,
              }}
            />
            {(() => {
              // slow staggered sheen so the queued cards never sit frozen while the narration runs
              const cyc = f - at - 30 - k * 14;
              const s = cyc > 0 ? (cyc % 160) / 60 : -1;
              return s >= 0 && s <= 1 ? (
                <div style={{ position: "absolute", inset: 0, clipPath: cut(20), overflow: "hidden" }}>
                  <div style={{ position: "absolute", top: -40, left: -260 + (cardW + 420) * EASE_IN_OUT(s), width: 140, height: 400, background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.07)}, transparent)`, transform: "skewX(-20deg)" }} />
                </div>
              ) : null;
            })()}
            <div style={{ position: "absolute", left: 0, top: 0, width: cardW, height: 6, background: tier.color }} />
            <div style={{ position: "absolute", left: 24, top: 24, fontFamily: FONT.display, fontSize: 56, color: C.text, lineHeight: 1 }}>#{id}</div>
            {tag ? (
              <div style={{ position: "absolute", right: 20, top: 30, ...HEAD, fontSize: 18, letterSpacing: 3, color: C.bg, background: tag.color, padding: "6px 10px 4px", clipPath: cut(6) }}>{tag.text}</div>
            ) : null}
            <div style={{ position: "absolute", left: 24, right: 20, top: 94, fontFamily: FONT.head, fontWeight: 700, fontSize: long ? 27 : 30, lineHeight: 1.1, color: C.text }}>{p.title}</div>
            <div style={{ position: "absolute", left: 24, bottom: 78, ...HEAD, fontWeight: 700, fontSize: 21, letterSpacing: 3, color: diffColor }}>{p.difficulty.toUpperCase()}</div>
            <div style={{ position: "absolute", left: 24, bottom: 24, display: "flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 44, color: tier.color, lineHeight: 1 }}>≈{p.rating}</span>
              <span style={{ ...HEAD, fontWeight: 600, fontSize: 17, letterSpacing: 3, color: C.muted }}>EST. RATING</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
