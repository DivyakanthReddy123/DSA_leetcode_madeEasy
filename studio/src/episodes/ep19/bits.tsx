import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, glide, HEAD, MONO, SOFT, vis } from "./kit";

/* ======================================================================= *
 * BITS — ep19's own pieces: rows of bit cells (most significant bit on    *
 * the left) whose cells cross-fade between 0 / 1 / ? and never switch in  *
 * one frame, fading highlight overlays, a soft column band that glides    *
 * between columns, a carry chip, and number tiles that glide (gentle      *
 * ease-in-out) between positions.                                          *
 * ======================================================================= */

export type BitGeo = { x: number; y: number; cell: number; gap: number; h?: number };
export const bx = (g: BitGeo, k: number) => g.x + k * (g.cell + g.gap);
export const bcx = (g: BitGeo, k: number) => bx(g, k) + g.cell / 2;
export const bh = (g: BitGeo) => g.h ?? g.cell;
export const bcy = (g: BitGeo) => g.y + bh(g) / 2;
export const rowW = (g: BitGeo, n: number) => n * g.cell + (n - 1) * g.gap;
/** a row geometry centred on cx */
export const centred = (cx: number, y: number, n: number, cell: number, gap: number, h?: number): BitGeo => ({ x: cx - (n * cell + (n - 1) * gap) / 2, y, cell, gap, h });

/** weight 0..1 of a timed effect (eases in over din, out over dout) */
export const wOf = (f: number, at: number, until?: number, din = 10, dout = 10) => prog(f, at, din, SOFT) * (until !== undefined ? 1 - prog(f, until, dout, EASE_IN_OUT) : 1);

export type Fx = { at: number; until?: number; cells: number[]; color: string; fill?: number };
export type Dim = { at: number; until?: number; cells: number[]; amount?: number };

/**
 * A row of bit cells. `states` hold the row's characters over time ('0', '1', '?' or ' ' for an empty cell); the first
 * state's `at` is when the row appears. Every cell glides between states (fill, border and digit cross-fade over `tdur`
 * frames), highlights are separate fading overlays, and `shift` slides the whole row by whole cells (glide), fading the
 * cells that leave `clip`.
 */
export const BitRow: React.FC<{
  g: BitGeo;
  states: { at: number; bits: string }[];
  until?: number;
  color?: string;
  stagger?: number;
  hl?: Fx[];
  dim?: Dim[];
  places?: (string | number)[];
  placesAt?: number;
  placeColor?: string;
  fontSize?: number;
  shift?: { at: number; v: number }[];
  shiftDur?: number;
  clip?: [number, number];
  breathe?: boolean;
  tdur?: number;
  ghostZero?: boolean;
}> = ({ g, states, until, color = C.cyan, stagger = 3, hl = [], dim = [], places, placesAt, placeColor = C.muted, fontSize, shift = [], shiftDur = 22, clip, breathe = true, tdur = 10, ghostZero }) => {
  const f = useCurrentFrame();
  if (!states.length) return null;
  const at0 = states[0].at;
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (f < at0 || out >= 1) return null;
  const n = states[0].bits.length;
  const h = bh(g);
  const fs = fontSize ?? Math.round(Math.min(g.cell, h) * 0.52);
  const off = shift.length ? glide(f, [{ at: -1e9, v: 0 }, ...shift], shiftDur) : 0;
  const level = (k: number, ch: string) => glide(f, [{ at: -1e9, v: states[0].bits[k] === ch ? 1 : 0 }, ...states.map((s) => ({ at: s.at, v: s.bits[k] === ch ? 1 : 0 }))], tdur);
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      {Array.from({ length: n }, (_, k) => {
        const t = prog(f, at0 + k * stagger, 12, SOFT);
        if (t <= 0) return null;
        const pos = k + off;
        let co = 1;
        if (clip) {
          const d = Math.max(clip[0] - pos, pos - clip[1], 0);
          co = Math.max(0, 1 - d * 1.25);
          if (co <= 0) return null;
        }
        const one = level(k, "1");
        const q = level(k, "?");
        const empty = level(k, " ");
        const zero = Math.max(0, 1 - one - q - empty);
        let dimT = 0;
        for (const d of dim) if (d.cells.includes(k)) dimT = Math.max(dimT, (d.amount ?? 0.75) * wOf(f, d.at, d.until, 12, 12));
        const ovs = hl.filter((e) => e.cells.includes(k) && f >= e.at).map((e) => ({ e, w: wOf(f, e.at, e.until) })).filter((o) => o.w > 0);
        const glow = breathe ? 0.5 + 0.5 * pulse(f + k * 9, 96) : 1;
        return (
          <div key={k} style={{ position: "absolute", left: bx(g, 0) + pos * (g.cell + g.gap), top: g.y, width: g.cell, height: h, opacity: t * co * (1 - dimT) * (1 - empty * 0.85), translate: `0px ${(1 - t) * 14}px` }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `2px solid ${C.line}`, clipPath: cut(8), boxSizing: "border-box" }} />
            <div style={{ position: "absolute", inset: 0, background: alpha(color, 0.24 * one), border: `3px solid ${alpha(color, 0.9 * one)}`, clipPath: cut(8), boxSizing: "border-box", boxShadow: one > 0 ? `0 0 ${10 + 10 * glow}px ${alpha(color, 0.3 * one)}` : undefined }} />
            {ovs.map(({ e, w }, i) => (
              <div key={i} style={{ position: "absolute", inset: -5, border: `3px solid ${alpha(e.color, w)}`, background: alpha(e.color, (e.fill ?? 0.14) * w), clipPath: cut(10), boxSizing: "border-box", boxShadow: `0 0 ${18 * w}px ${alpha(e.color, 0.45 * w)}` }} />
            ))}
            {[
              { ch: "0", o: zero * (ghostZero ? 0.55 : 1), c: C.dim },
              { ch: "1", o: one, c: mixCss(C.text, color, 0.25) },
              { ch: "?", o: q, c: C.amber },
            ].map((d) =>
              d.o > 0.001 ? (
                <div key={d.ch} style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: fs, lineHeight: 1, color: d.c, opacity: d.o }}>
                  {d.ch}
                </div>
              ) : null,
            )}
          </div>
        );
      })}
      {places
        ? places.map((p, k) => {
            const pt = prog(f, (placesAt ?? at0) + k * 2, 10, SOFT);
            if (pt <= 0) return null;
            return (
              <div key={`p${k}`} style={{ position: "absolute", left: bcx(g, k + off), top: g.y + h + 10, translate: "-50% 0px", ...MONO, fontWeight: 500, fontSize: Math.max(20, Math.round(fs * 0.5)), color: placeColor, opacity: pt }}>
                {p}
              </div>
            );
          })
        : null}
    </div>
  );
};

/** a soft vertical band over one column (it glides between columns; feathered top and bottom, never a thin line) */
export const ColumnBand: React.FC<{ g: BitGeo; keys: { at: number; col: number }[]; y1: number; y2: number; at: number; until?: number; color?: string; dur?: number; pad?: number; strength?: number }> = ({
  g,
  keys,
  y1,
  y2,
  at,
  until,
  color = C.amber,
  dur = 18,
  pad = 14,
  strength = 0.16,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 12);
  if (o <= 0 || !keys.length) return null;
  const col = glide(f, [{ at: -1e9, v: keys[0].col }, ...keys.map((k) => ({ at: k.at, v: k.col }))], dur);
  const x = bcx(g, col);
  const w = g.cell + 2 * pad;
  const s = strength * (0.8 + 0.2 * pulse(f, 60));
  const mask = "linear-gradient(180deg, transparent, black 14%, black 86%, transparent)";
  return (
    <div style={{ position: "absolute", left: x - w / 2, top: y1, width: w, height: y2 - y1, opacity: o, pointerEvents: "none", background: `linear-gradient(90deg, transparent, ${alpha(color, s)} 30%, ${alpha(color, s)} 70%, transparent)`, maskImage: mask, WebkitMaskImage: mask }} />
  );
};

/** a small glowing chip that sits over a cell index; `kAt(f)` gives its (fractional) cell index at frame f */
export const CarryChip: React.FC<{ g: BitGeo; kAt: (f: number) => number; y: number; at: number; until?: number; label?: string; color?: string; size?: number }> = ({ g, kAt, y, at, until, label = "1", color = C.amber, size = 40 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const x = bcx(g, kAt(f));
  return (
    <div
      style={{
        position: "absolute",
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: size / 2,
        opacity: o,
        background: alpha(color, 0.22),
        border: `3px solid ${color}`,
        boxSizing: "border-box",
        boxShadow: `0 0 ${14 + 8 * pulse(f, 30)}px ${alpha(color, 0.75)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...MONO,
        fontSize: Math.round(size * 0.55),
        color,
      }}
    >
      {label}
    </div>
  );
};

/** a number tile that glides between positions (EASE_IN_OUT: a gentle start, so a long move never jumps on frame 1) */
export const NumTile: React.FC<{
  x: number;
  y: number;
  w?: number;
  h?: number;
  v: React.ReactNode;
  at: number;
  until?: number;
  moves?: { at: number; x?: number; y?: number }[];
  moveDur?: number;
  hl?: { at: number; until?: number; color: string; fill?: number }[];
  dim?: { at: number; until?: number; amount?: number }[];
  color?: string;
  fontSize?: number;
  mono?: boolean;
  float?: number;
}> = ({ x, y, w = 96, h = 96, v, at, until, moves = [], moveDur = 24, hl = [], dim = [], color = C.line, fontSize, mono, float = 0 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const mx = moves.filter((m) => m.x !== undefined).map((m) => ({ at: m.at, v: m.x as number }));
  const my = moves.filter((m) => m.y !== undefined).map((m) => ({ at: m.at, v: m.y as number }));
  const xx = mx.length ? glide(f, [{ at: -1e9, v: x }, ...mx], moveDur) : x;
  const yy = my.length ? glide(f, [{ at: -1e9, v: y }, ...my], moveDur) : y;
  const t = prog(f, at, 12, SOFT);
  let dimT = 0;
  for (const d of dim) dimT = Math.max(dimT, (d.amount ?? 0.7) * wOf(f, d.at, d.until, 12, 12));
  const ovs = hl.filter((e) => f >= e.at).map((e) => ({ e, w: wOf(f, e.at, e.until) })).filter((q) => q.w > 0);
  const fl = float ? float * Math.sin((f + x * 0.37) / 26) : 0;
  return (
    <div style={{ position: "absolute", left: xx, top: yy + fl, width: w, height: h, opacity: o * (1 - dimT), translate: `0px ${(1 - t) * 16}px`, pointerEvents: "none" }}>
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${color}`, clipPath: cut(10), boxSizing: "border-box" }} />
      {ovs.map(({ e, w: ww }, i) => (
        <div key={i} style={{ position: "absolute", inset: 0, border: `3px solid ${alpha(e.color, ww)}`, background: alpha(e.color, (e.fill ?? 0.16) * ww), clipPath: cut(10), boxSizing: "border-box", boxShadow: `0 0 ${22 * ww}px ${alpha(e.color, 0.4 * ww)}` }} />
      ))}
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: mono ? 0 : 6, fontFamily: mono ? FONT.mono : FONT.display, fontWeight: mono ? 700 : 400, fontSize: fontSize ?? Math.round(h * (mono ? 0.42 : 0.56)), lineHeight: 1, color: C.text }}>{v}</div>
    </div>
  );
};

/** a short label left of a row (right-aligned to x, centred on y) */
export const RowLabel: React.FC<{ x: number; y: number; at: number; until?: number; children: React.ReactNode; color?: string; size?: number; mono?: boolean }> = ({ x, y, at, until, children, color = C.muted, size = 24, mono }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, translate: "-100% -50%", opacity: o, ...(mono ? { ...MONO, fontSize: size } : { ...HEAD, fontSize: size, letterSpacing: 3 }), color, whiteSpace: "nowrap" }}>{children}</div>;
};

/** a thin bracket under a span of tiles with a label (it draws out from the middle) */
export const Bracket: React.FC<{ x1: number; x2: number; y: number; at: number; until?: number; color: string; label?: React.ReactNode; size?: number }> = ({ x1, x2, y, at, until, color, label, size = 24 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const t = prog(f, at, 14, EASE_IN_OUT);
  const xm = (x1 + x2) / 2;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={`M ${mix(xm, x1, t)} ${y - 14} L ${mix(xm, x1, t)} ${y} L ${mix(xm, x2, t)} ${y} L ${mix(xm, x2, t)} ${y - 14}`} fill="none" stroke={color} strokeWidth={3} />
      </svg>
      {label !== undefined ? <div style={{ position: "absolute", left: xm, top: y + 10, translate: "-50% 0px", ...MONO, fontSize: size, color, opacity: prog(f, at + 8, 10, SOFT) }}>{label}</div> : null}
    </div>
  );
};

/** binary string of v, w wide */
export const bin = (v: number, w: number) => (v >>> 0).toString(2).padStart(w, "0").slice(-w);
