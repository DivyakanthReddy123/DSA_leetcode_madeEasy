import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixColor, prog, pulse } from "../../lib/anim";
import { Chip } from "../../components/Frame";

/* ===================================================================== *
 *  Interval timeline toolkit for EP05 (greedy scheduling).               *
 *  A Scale maps time values to pixels; Bars draws one bar per interval   *
 *  whose state (row, colour, locked, struck, faded, tag…) is keyframed.  *
 * ===================================================================== */

export type Scale = { x: number; w: number; lo: number; hi: number };
/** time value → pixel x */
export const sx = (sc: Scale, v: number) => sc.x + ((v - sc.lo) / (sc.hi - sc.lo)) * sc.w;

/* ---------------- keyframed values ---------------- */
type Keyed = { at: number; d?: number };

/**
 * Value of a keyed property at frame f (keys sorted by `at`). The value starts at `init` — or at the first
 * key's value when the FIRST key defines it (the appearance state). Every later key eases the value toward its
 * own target over `d` (or `dur`) frames, starting at its own `at`; chaining the mixes keeps motion continuous
 * even when two keys overlap. A property first defined by a later key therefore animates from `init` at that time.
 */
export function chainNum<K extends Keyed>(f: number, keys: K[], get: (k: K) => number | undefined, init: number, dur = 14): number {
  let v = init;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const kv = get(k);
    if (kv === undefined) continue;
    if (i === 0) {
      v = kv;
      continue;
    }
    if (f < k.at) break;
    v = mix(v, kv, prog(f, k.at, k.d ?? dur));
  }
  return v;
}

export function chainColor<K extends Keyed>(f: number, keys: K[], get: (k: K) => string | undefined, init: string, dur = 14): string {
  let v = init;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const kv = get(k);
    if (kv === undefined) continue;
    if (i === 0) {
      v = kv;
      continue;
    }
    if (f < k.at) break;
    v = mixColor(v, kv, prog(f, k.at, k.d ?? dur));
  }
  return v;
}

/** Latest key (at ≤ f) that satisfies `has`. Keys must be sorted by `at`. */
export function latest<K extends { at: number }>(f: number, keys: K[], has: (k: K) => boolean): K | undefined {
  let r: K | undefined;
  for (const k of keys) {
    if (k.at > f) break;
    if (has(k)) r = k;
  }
  return r;
}

const byAt = <K extends { at: number }>(keys: K[]) => [...keys].sort((p, q) => p.at - q.at);

/* ---------------- small icons ---------------- */
export const LockIcon: React.FC<{ size?: number; color?: string }> = ({ size = 24, color = C.text }) => (
  <svg width={size} height={size * 1.2} viewBox="0 0 20 24" style={{ display: "block" }}>
    <path d="M5 11 V7 a5 5 0 0 1 10 0 V11" fill="none" stroke={color} strokeWidth={2.8} />
    <rect x={1.5} y={10.5} width={17} height={13} rx={2} fill={color} />
    <rect x={9} y={15} width={2} height={4} fill={C.bg} />
  </svg>
);

/* ---------------- fade wrapper (full-frame, so text never wraps) ---------------- */
export const Fade: React.FC<{ from: number; to?: number; dur?: number; children: React.ReactNode; dim?: { at: number; to: number } }> = ({
  from,
  to,
  dur = 12,
  children,
  dim,
}) => {
  const f = useCurrentFrame();
  const o = prog(f, from, dur) * (to !== undefined ? 1 - prog(f, to, dur) : 1);
  if (o <= 0) return null;
  const d = dim ? mix(1, dim.to, prog(f, dim.at, 12)) : 1;
  return <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o * d }}>{children}</div>;
};

/* ===================================================================== *
 *  Axis — line, integer ticks, labels, optional faint grid               *
 * ===================================================================== */
export const Axis: React.FC<{ sc: Scale; y: number; at: number; step?: number; gridTop?: number; label?: string; fontSize?: number }> = ({
  sc,
  y,
  at,
  step = 1,
  gridTop,
  label,
  fontSize = 22,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 18);
  const xa = sx(sc, sc.lo) - 20;
  const xb = sx(sc, sc.hi) + 20;
  const ticks: number[] = [];
  for (let v = sc.lo; v <= sc.hi + 1e-6; v += step) ticks.push(Math.round(v * 100) / 100);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }}>
      {gridTop !== undefined
        ? ticks.map((v) => (
            <div
              key={`g${v}`}
              style={{
                position: "absolute",
                left: sx(sc, v),
                top: gridTop,
                width: 0,
                height: Math.max(0, (y - gridTop) * t),
                borderLeft: `1px dashed ${alpha(C.text, 0.1)}`,
              }}
            />
          ))
        : null}
      <div style={{ position: "absolute", left: xa, top: y - 1, width: (xb - xa) * t, height: 3, background: alpha(C.text, 0.5) }} />
      {ticks.map((v, i) => {
        const tv = prog(f, at + 3 + i * 1.5, 10);
        return (
          <React.Fragment key={v}>
            <div style={{ position: "absolute", left: sx(sc, v) - 1.5, top: y - 7, width: 3, height: 15, background: alpha(C.text, 0.5), opacity: tv }} />
            <div
              style={{
                position: "absolute",
                left: sx(sc, v) - 40,
                width: 80,
                top: y + 14,
                textAlign: "center",
                fontFamily: FONT.mono,
                fontSize,
                color: C.muted,
                opacity: tv,
              }}
            >
              {v}
            </div>
          </React.Fragment>
        );
      })}
      {label ? (
        <div
          style={{
            position: "absolute",
            left: xa - 14 - 160,
            width: 160,
            top: y - 13,
            textAlign: "right",
            fontFamily: FONT.head,
            fontWeight: 700,
            fontSize: 22,
            letterSpacing: 4,
            color: C.dim,
            opacity: t,
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};

/* ===================================================================== *
 *  Bars — one bar per interval, every visual property keyframed          *
 * ===================================================================== */
export type BarKey = Keyed & {
  row?: number; // row / lane index (fractional = mid-move)
  op?: number; // opacity
  fill?: number; // 0 = outline, 1 = solid "locked in"
  strike?: number; // red strike-through 0..1
  glow?: number; // steady glow 0..1
  hot?: number; // pulsing attention glow 0..1
  lock?: number; // padlock icon 0..1
  endHot?: number; // amber cap on the END edge (sort-by-end cue)
  dx?: number; // pixel offset (drag / slide)
  dy?: number;
  color?: string; // hex
  tag?: string | null; // status chip (null clears)
  tagColor?: string;
};
export type BarSpec = { id: string; s: number; e: number; label?: string; range?: boolean; keys: BarKey[] };

type NumProp = "row" | "op" | "fill" | "strike" | "glow" | "hot" | "lock" | "endHot" | "dx" | "dy";
const DEF: Record<NumProp, number> = { row: 0, op: 1, fill: 0, strike: 0, glow: 0, hot: 0, lock: 0, endHot: 0, dx: 0, dy: 0 };

export const Bars: React.FC<{
  sc: Scale;
  top: number;
  rowH: number;
  barH: number;
  bars: BarSpec[];
  /** x of the status-tag column; omit to place each tag just right of its bar */
  tagX?: number;
  dur?: number;
  rangeSize?: number;
  labelSize?: number;
  tagSize?: number;
}> = ({ sc, top, rowH, barH, bars, tagX, dur = 14, rangeSize = 22, labelSize, tagSize = 22 }) => {
  const f = useCurrentFrame();
  const lbl = labelSize ?? Math.round(barH * 0.62);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }}>
      {bars.map((b) => {
        const keys = byAt(b.keys);
        const appear = keys.length ? keys[0].at : 0;
        if (f < appear) return null;
        const n = (p: NumProp) => chainNum(f, keys, (k) => k[p], DEF[p], dur);
        const row = n("row");
        const op = n("op");
        const fill = n("fill");
        const strike = n("strike");
        const glow = n("glow");
        const hot = n("hot");
        const lock = n("lock");
        const endHot = n("endHot");
        const dx = n("dx");
        const dy = n("dy");
        const color = chainColor(f, keys, (k) => k.color, C.muted, dur);
        const tIn = prog(f, appear, 12);
        const x1 = sx(sc, b.s) + dx;
        const w = sx(sc, b.e) - sx(sc, b.s);
        const y = top + row * rowH + dy;
        const g = Math.max(glow, hot * (0.3 + 0.7 * pulse(f, 24)));
        const tagK = latest(f, keys, (k) => k.tag !== undefined);
        const chipH = tagSize + tagSize * 0.66 + 4;
        if (op <= 0.003) return null;
        return (
          <div key={b.id} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: op }}>
            <div
              style={{
                position: "absolute",
                left: x1,
                top: y,
                width: w,
                height: barH,
                filter: g > 0.02 ? `drop-shadow(0 0 ${4 + 16 * g}px ${alpha(color, Math.min(0.9, 0.35 + 0.55 * g))})` : undefined,
              }}
            >
              <div style={{ position: "absolute", left: 0, top: 0, width: w * tIn, height: barH, overflow: "hidden" }}>
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: w,
                    height: barH,
                    boxSizing: "border-box",
                    // tint over an opaque base, so markers / grid behind a bar never show through its text
                    background: `linear-gradient(${alpha(color, 0.14 + 0.32 * fill)}, ${alpha(color, 0.14 + 0.32 * fill)}), ${C.bg}`,
                    border: `3px solid ${color}`,
                    clipPath: cut(10),
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    paddingLeft: 14,
                    whiteSpace: "nowrap",
                  }}
                >
                  {b.label ? (
                    <span style={{ fontFamily: FONT.display, fontSize: lbl, lineHeight: 1, color: C.text, paddingTop: 4, letterSpacing: 1 }}>{b.label}</span>
                  ) : null}
                  {b.range !== false ? (
                    <span style={{ fontFamily: FONT.mono, fontSize: rangeSize, color: alpha(C.text, 0.8) }}>
                      [{b.s}, {b.e}]
                    </span>
                  ) : null}
                  {endHot > 0.01 ? (
                    <div style={{ position: "absolute", right: 0, top: 0, width: 9, height: barH, background: C.amber, opacity: endHot }} />
                  ) : null}
                  {lock > 0.01 ? (
                    <div
                      style={{
                        position: "absolute",
                        right: 14,
                        top: (barH - 6 - 24 * 1.2) / 2,
                        opacity: lock,
                        scale: String(1.6 - 0.6 * lock),
                      }}
                    >
                      <LockIcon size={24} color={C.text} />
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
            {strike > 0.01 ? (
              <div
                style={{
                  position: "absolute",
                  left: x1 - 8,
                  top: y + barH / 2 - 2,
                  width: (w + 16) * strike,
                  height: 4,
                  background: C.red,
                  opacity: Math.min(1, strike * 2.5),
                  boxShadow: `0 0 10px ${alpha(C.red, 0.7)}`,
                }}
              />
            ) : null}
            {tagK && tagK.tag ? (
              <div
                style={{
                  position: "absolute",
                  left: tagX ?? x1 + w + 16,
                  top: y + barH / 2 - chipH / 2,
                  opacity: prog(f, tagK.at, 10),
                  translate: `${(1 - prog(f, tagK.at, 10)) * -12}px 0px`,
                  background: C.bg,
                  clipPath: cut(Math.round(tagSize * 0.35)),
                  lineHeight: 0,
                }}
              >
                <Chip text={tagK.tag} color={tagK.tagColor ?? color} size={tagSize} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/* ===================================================================== *
 *  VMarker — vertical dashed time marker (optionally moving)             *
 * ===================================================================== */
export const VMarker: React.FC<{
  sc: Scale;
  v?: number;
  vKeys?: { at: number; v: number; d?: number }[];
  y1: number;
  y2: number;
  at: number;
  until?: number;
  color: string;
  label?: string;
  labelKeys?: { at: number; text: string }[];
  labelSize?: number;
  labelY?: number;
}> = ({ sc, v, vKeys, y1, y2, at, until, color, label, labelKeys, labelSize = 28, labelY }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 12);
  const out = until !== undefined ? prog(f, until, 10) : 0;
  if (out >= 1) return null;
  const val = vKeys ? chainNum(f, byAt(vKeys), (k) => k.v, 0, 16) : (v ?? 0);
  const x = sx(sc, val);
  const lab = labelKeys ? latest(f, byAt(labelKeys), () => true)?.text : label;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t * (1 - out) }}>
      <div
        style={{
          position: "absolute",
          left: x - 1.5,
          top: y1,
          width: 0,
          height: (y2 - y1) * t,
          borderLeft: `3px dashed ${color}`,
          filter: `drop-shadow(0 0 6px ${alpha(color, 0.6)})`,
        }}
      />
      {lab ? (
        <div
          style={{
            position: "absolute",
            left: x - 160,
            width: 320,
            top: labelY ?? y1 - labelSize - 12,
            textAlign: "center",
            fontFamily: FONT.mono,
            fontWeight: 700,
            fontSize: labelSize,
            lineHeight: 1,
            color,
            whiteSpace: "nowrap",
          }}
        >
          {lab}
        </div>
      ) : null}
    </div>
  );
};

/* ===================================================================== *
 *  Region — translucent time span (free time, clash zone, safe gap)      *
 * ===================================================================== */
export const Region: React.FC<{
  sc: Scale;
  from: number;
  to: number;
  keys?: { at: number; from?: number; to?: number; d?: number }[];
  y1: number;
  y2: number;
  at: number;
  until?: number;
  color: string;
  label?: string;
  labelKeys?: { at: number; text: string }[];
  labelY?: number;
  labelSize?: number;
  breathe?: boolean;
  /** false = edgeless translucent overlay (draw it ABOVE bars to tint a clash zone without cutting their text) */
  edges?: boolean;
}> = ({ sc, from, to, keys = [], y1, y2, at, until, color, label, labelKeys, labelY, labelSize = 22, breathe = true, edges = true }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const out = until !== undefined ? prog(f, until, 10) : 0;
  if (out >= 1) return null;
  const ks = byAt([{ at, from, to }, ...keys]);
  const a = chainNum(f, ks, (k) => k.from, from, 16);
  const b = chainNum(f, ks, (k) => k.to, to, 16);
  const xa = sx(sc, a);
  const xb = sx(sc, b);
  const lab = labelKeys ? latest(f, byAt(labelKeys), () => true)?.text : label;
  const p = breathe ? pulse(f, 40) : 0;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t * (1 - out) }}>
      <div
        style={{
          position: "absolute",
          left: xa,
          top: y1,
          width: Math.max(0, (xb - xa) * t),
          height: y2 - y1,
          background: edges
            ? `linear-gradient(180deg, ${alpha(color, 0.2 + 0.08 * p)}, ${alpha(color, 0.08 + 0.05 * p)})`
            : `repeating-linear-gradient(-45deg, ${alpha(color, 0.3 + 0.1 * p)} 0 10px, ${alpha(color, 0.14 + 0.06 * p)} 10px 20px)`,
          borderLeft: edges ? `3px solid ${alpha(color, 0.9)}` : undefined,
          borderRight: edges ? `3px solid ${alpha(color, 0.9)}` : undefined,
          boxSizing: "border-box",
        }}
      />
      {lab ? (
        <div
          style={{
            position: "absolute",
            left: (xa + xb) / 2 - 300,
            width: 600,
            top: labelY ?? y1 - labelSize - 14,
            textAlign: "center",
            fontFamily: FONT.head,
            fontWeight: 800,
            fontSize: labelSize,
            letterSpacing: 4,
            color,
            whiteSpace: "nowrap",
          }}
        >
          {lab}
        </div>
      ) : null}
    </div>
  );
};

/* ===================================================================== *
 *  Reticle — crosshair that locks on (scales + rotates in)               *
 * ===================================================================== */
export const Reticle: React.FC<{ x: number; y: number; at: number; until?: number; color?: string; r?: number }> = ({
  x,
  y,
  at,
  until,
  color = C.red,
  r = 42,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const out = until !== undefined ? prog(f, until, 10) : 0;
  if (out >= 1) return null;
  const R = r * (1.8 - 0.8 * t);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: t * (1 - out), overflow: "visible" }}>
      <g transform={`translate(${x} ${y}) rotate(${(1 - t) * 90})`}>
        <circle r={R} fill="none" stroke={color} strokeWidth={3} />
        <circle r={R * 0.32} fill="none" stroke={color} strokeWidth={2} opacity={0.75} />
        {[0, 90, 180, 270].map((a) => (
          <line key={a} x1={0} y1={-R - 14} x2={0} y2={-R + 12} stroke={color} strokeWidth={3} transform={`rotate(${a})`} />
        ))}
      </g>
    </svg>
  );
};

/* ===================================================================== *
 *  LockOn — four corner brackets that snap onto a target box             *
 *  (a "target acquired" cue that never covers the target's text)         *
 * ===================================================================== */
export const LockOn: React.FC<{ x1: number; y1: number; x2: number; y2: number; at: number; until?: number; color?: string; pad?: number; arm?: number }> = ({
  x1,
  y1,
  x2,
  y2,
  at,
  until,
  color = C.red,
  pad = 10,
  arm = 22,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 12);
  const out = until !== undefined ? prog(f, until, 10) : 0;
  if (out >= 1) return null;
  const g = (1 - t) * 36;
  const ax = x1 - pad - g;
  const ay = y1 - pad - g;
  const bx = x2 + pad + g;
  const by = y2 + pad + g;
  const corners: [number, number, number, number][] = [
    [ax, ay, 1, 1],
    [bx, ay, -1, 1],
    [ax, by, 1, -1],
    [bx, by, -1, -1],
  ];
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: t * (1 - out), overflow: "visible" }}>
      {corners.map(([cx, cy, dx, dy], i) => (
        <path
          key={i}
          d={`M ${cx} ${cy + dy * arm} L ${cx} ${cy} L ${cx + dx * arm} ${cy}`}
          fill="none"
          stroke={color}
          strokeWidth={4}
          strokeLinecap="square"
          style={{ filter: `drop-shadow(0 0 6px ${alpha(color, 0.7)})` }}
        />
      ))}
    </svg>
  );
};

/* ===================================================================== *
 *  KeyedChip / Caption — text that changes on cue                        *
 * ===================================================================== */
export type TextKey = { at: number; text: string; color?: string };

export const KeyedChip: React.FC<{
  x: number;
  y: number;
  keys: TextKey[];
  until?: number;
  size?: number;
  solid?: boolean;
  anchor?: "left" | "right";
}> = ({ x, y, keys, until, size = 22, solid = false, anchor = "left" }) => {
  const f = useCurrentFrame();
  const ks = byAt(keys);
  const cur = latest(f, ks, () => true);
  if (!cur) return null;
  const ci = ks.indexOf(cur);
  const prev = ci > 0 ? ks[ci - 1] : undefined;
  const t = prog(f, cur.at, 10);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  // the previous chip lifts away while the new one rises in (it used to vanish in one frame)
  const tPrev = prev ? 1 - prog(f, cur.at, 8, EASE_IN_OUT) : 0;
  const box = (k: TextKey, o: number, dy: number) => (
    <div
      key={k.at}
      style={{
        position: "absolute",
        top: y,
        ...(anchor === "right" ? { right: 1920 - x } : { left: x }),
        opacity: o * (1 - out),
        translate: `0px ${dy}px`,
      }}
    >
      <Chip text={k.text} color={k.color ?? C.red} size={size} solid={solid} />
    </div>
  );
  return (
    <>
      {prev && tPrev > 0 ? box(prev, tPrev, (1 - tPrev) * -8) : null}
      {box(cur, t, (1 - t) * 8)}
    </>
  );
};

/** Cross-fading caption line: each key replaces the previous one. */
export const Caption: React.FC<{
  x: number;
  y: number;
  w: number;
  keys: { at: number; node: React.ReactNode }[];
  until?: number;
  size?: number;
  align?: "left" | "center";
  color?: string;
}> = ({ x, y, w, keys, until, size = 34, align = "left", color = C.text }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 10) : 0;
  if (out >= 1) return null;
  const ks = byAt(keys);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - out }}>
      {ks.map((k, i) => {
        if (f < k.at) return null;
        const next = ks[i + 1];
        const tin = prog(f, k.at, 12);
        const tout = next ? prog(f, next.at - 8, 8, EASE_IN_OUT) : 0;
        if (tout >= 1) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: w,
              textAlign: align,
              fontFamily: FONT.body,
              fontWeight: 600,
              fontSize: size,
              lineHeight: 1.25,
              fontVariantLigatures: "none",
              color,
              opacity: tin * (1 - tout),
              translate: `0px ${(1 - tin) * 14}px`,
            }}
          >
            {k.node}
          </div>
        );
      })}
    </div>
  );
};
