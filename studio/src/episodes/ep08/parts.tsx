import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, glide, HEAD, MONO, Morph, SOFT, vis } from "./kit";

/* ======================================================================= *
 * ep08's own pieces: temperature bars, the stack column (waiting days,    *
 * wider = warmer, so a monotonic stack reads as a pyramid), the answer    *
 * row and the scan triangle of the brute force.                           *
 * ======================================================================= */

type Win = { at: number; until?: number };
/** 0..1 weight of the windows in `list` at frame f (ease in 10, out 10) */
export const wnd = (f: number, list: Win[]) =>
  list.reduce((m, q) => Math.max(m, f < q.at ? 0 : prog(f, q.at, 10, SOFT) * (q.until !== undefined ? 1 - prog(f, q.until, 10, EASE_IN_OUT) : 1)), 0);

/** colour of a thing that takes on `roles` over time (each eases in over 10 frames, later ones blend over earlier ones) */
export const roleColor = (f: number, base: string, roles: (Win & { color: string })[]) => {
  let col = base;
  let on = 0;
  for (const r of roles) {
    if (f < r.at) continue;
    const t = prog(f, r.at, 10, SOFT) * (r.until !== undefined ? 1 - prog(f, r.until, 10, EASE_IN_OUT) : 1);
    if (t <= 0) continue;
    col = mixCss(col, r.color, t);
    on = Math.max(on, t);
  }
  return { col, on };
};

/* ------------------------------ TEMPERATURE BARS ------------------------------ */
export type BarGeo = { x: number; base: number; bw: number; gap: number; unit: number; t0: number };
export const barX = (g: BarGeo, i: number) => g.x + i * (g.bw + g.gap);
export const barCX = (g: BarGeo, i: number) => barX(g, i) + g.bw / 2;
export const barTop = (g: BarGeo, t: number) => g.base - (t - g.t0) * g.unit;
export const barsW = (g: BarGeo, n: number) => n * g.bw + (n - 1) * g.gap;
export type BarRole = Win & { i: number; color: string };

export const TempBars: React.FC<{
  g: BarGeo;
  temps: number[];
  /** rise frame (one for all, staggered by 4, or one per bar) */
  at: number | number[];
  until?: number;
  /** colour roles over time (today = red, waiting = amber, answered = mint) */
  roles?: BarRole[];
  /** bars faded back over a window (future days, ruled out …) */
  dim?: (Win & { i: number; amount?: number })[];
  /** pulsing attention outline */
  pulseOn?: (Win & { i: number; color: string })[];
  labelSize?: number;
  dayLabels?: boolean;
  dayText?: (i: number) => string;
  degree?: boolean;
}> = ({ g, temps, at, until, roles = [], dim = [], pulseOn = [], labelSize = 30, dayLabels = true, dayText = (i) => `day ${i}`, degree = true }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: g.x - 16, top: g.base, width: barsW(g, temps.length) + 32, height: 3, background: alpha(C.text, 0.22), opacity: prog(f, Array.isArray(at) ? at[0] : at, 12, SOFT) }} />
      {temps.map((t, i) => {
        const a = Array.isArray(at) ? at[i] ?? at[at.length - 1] : at + i * 4;
        const rise = prog(f, a, 14, SOFT);
        if (rise <= 0) return null;
        const { col, on } = roleColor(f, alpha(C.text, 0.55), roles.filter((r) => r.i === i));
        const dT = dim.filter((d) => d.i === i).reduce((m, d) => Math.max(m, (d.amount ?? 0.6) * wnd(f, [d])), 0);
        const pl = pulseOn.filter((p) => p.i === i);
        const pT = wnd(f, pl);
        const pc = pl.length ? pl[pl.length - 1].color : C.amber;
        const h = (t - g.t0) * g.unit * rise;
        const glow = Math.max(on * 0.7, pT * (0.55 + 0.45 * pulse(f, 30)));
        const gc = pT > 0 ? pc : col;
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: "absolute",
                left: barX(g, i),
                top: g.base - h,
                width: g.bw,
                height: h,
                opacity: 1 - dT,
                background: `linear-gradient(180deg, ${mixCss(alpha(C.text, 0.26), alpha(col, 0.46), on)}, ${mixCss(alpha(C.text, 0.06), alpha(col, 0.1), on)})`,
                border: `2px solid ${mixCss(mixCss(alpha(C.text, 0.4), col, on), pc, pT)}`,
                borderTopWidth: 4,
                boxShadow: glow > 0 ? `0 0 ${26 * glow}px ${alpha(gc, 0.45 * glow)}` : undefined,
                boxSizing: "border-box",
              }}
            />
            <div style={{ position: "absolute", left: barCX(g, i), top: barTop(g, t) - labelSize - 14, translate: "-50% 0px", ...MONO, fontSize: labelSize, lineHeight: 1, color: mixCss(C.text, col, on * 0.85), opacity: prog(f, a + 6, 10, SOFT) * (1 - dT * 0.8) }}>
              {t}
              {degree ? <span style={{ fontSize: labelSize * 0.62, color: C.muted }}>°</span> : null}
            </div>
            {dayLabels ? (
              <div style={{ position: "absolute", left: barCX(g, i), top: g.base + 10, translate: "-50% 0px", ...HEAD, fontWeight: 700, fontSize: 20, letterSpacing: 2, color: mixCss(C.dim, col, on * 0.6), opacity: rise * (1 - dT * 0.6) }}>
                {dayText(i)}
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/* -------------------------------- STACK COLUMN -------------------------------- */
/** one item on a stack: a day (temperature + index) or anything else; `w` = its width (wider = warmer) */
export type SItem = { id: string; w: number; main: React.ReactNode; sub?: React.ReactNode };
export type SOp = { at: number; op: "push"; item: SItem; color?: string } | { at: number; op: "pop"; color?: string };
type Live = { item: SItem; slot: number; pushAt: number; popAt?: number; popColor: string; color: string };

/** replay a list of pushes / pops (sorted by frame) into items with fixed slots */
const replay = (ops: SOp[]) => {
  const all: Live[] = [];
  const st: Live[] = [];
  for (const o of ops) {
    if (o.op === "push") {
      const l: Live = { item: o.item, slot: st.length, pushAt: o.at, popColor: C.mint, color: o.color ?? C.amber };
      st.push(l);
      all.push(l);
    } else {
      const l = st.pop();
      if (l) {
        l.popAt = o.at;
        l.popColor = o.color ?? C.mint;
      }
    }
  }
  return all;
};

/** a vertical stack that grows upward from baseY (centred on x); pops lift the top item out and fade it */
export const StackCol: React.FC<{
  x: number;
  baseY: number;
  cellH: number;
  gap?: number;
  ops: SOp[];
  at?: number;
  until?: number;
  /** outline colour windows per item id */
  hl?: (Win & { id: string; color: string })[];
  /** the TOP marker to the right of the top item */
  top?: Win & { label?: string };
  floorW?: number;
  fontSize?: number;
  subSize?: number;
  /** where a popped item flies (px over its exit) */
  exitDx?: number;
  exitDy?: number;
}> = ({ x, baseY, cellH, gap = 10, ops, at = 0, until, hl = [], top, floorW = 380, fontSize = 34, subSize = 20, exitDx = 70, exitDy = -24 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const items = replay(ops);
  const slotY = (s: number) => baseY - (s + 1) * (cellH + gap) + gap;
  // the current top: the highest slot alive now (glides)
  const keys: { at: number; v: number }[] = [{ at: -1e6, v: -1 }];
  const wkeys: { at: number; v: number }[] = [{ at: -1e6, v: 0 }];
  const events = [...new Set(items.flatMap((l) => [l.pushAt, ...(l.popAt !== undefined ? [l.popAt] : [])]))].sort((a, b) => a - b);
  for (const e of events) {
    const alive = items.filter((l) => l.pushAt <= e && (l.popAt === undefined || l.popAt > e));
    const t = alive.length ? alive.reduce((m, l) => (l.slot > m.slot ? l : m)) : null;
    keys.push({ at: e, v: t ? t.slot : -1 });
    wkeys.push({ at: e, v: t ? t.item.w : 0 });
  }
  const topSlot = glide(f, keys, 10);
  const topW = glide(f, wkeys, 10);
  const topT = top ? vis(f, top.at, top.until, 12, 10) * Math.min(1, Math.max(0, topSlot + 1)) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {/* the floor */}
      <div style={{ position: "absolute", left: x - floorW / 2, top: baseY + 6, width: floorW, height: 4, background: alpha(C.text, 0.28), clipPath: cut(2) }} />
      <div style={{ position: "absolute", left: x - floorW / 2, top: baseY + 6, width: 4, height: 16, background: alpha(C.text, 0.28) }} />
      <div style={{ position: "absolute", left: x + floorW / 2 - 4, top: baseY + 6, width: 4, height: 16, background: alpha(C.text, 0.28) }} />
      {items.map((l) => {
        if (f < l.pushAt) return null;
        const enter = prog(f, l.pushAt, 12, SOFT);
        const ex = l.popAt !== undefined ? prog(f, l.popAt + 6, 16, EASE_IN_OUT) : 0;
        if (ex >= 1) return null;
        const flash = l.popAt !== undefined ? prog(f, l.popAt, 6, SOFT) : 0;
        const { col, on } = roleColor(f, l.color, hl.filter((h) => h.id === l.item.id));
        const c = mixCss(col, l.popColor, flash);
        const glowT = Math.max(on * 0.8, flash);
        return (
          <div
            key={l.item.id + l.pushAt}
            style={{
              position: "absolute",
              left: x - l.item.w / 2,
              top: slotY(l.slot),
              width: l.item.w,
              height: cellH,
              opacity: enter * (1 - ex),
              translate: `${ex * exitDx}px ${(1 - enter) * -44 + ex * exitDy}px`,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: `linear-gradient(180deg, ${alpha(c, 0.2)}, ${alpha(c, 0.06)}), linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
                border: `3px solid ${c}`,
                boxShadow: glowT > 0 ? `0 0 ${24 * glowT}px ${alpha(c, 0.45 * glowT)}` : undefined,
                clipPath: cut(10),
                boxSizing: "border-box",
              }}
            />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 14, paddingTop: 2 }}>
              <span style={{ ...MONO, fontSize, lineHeight: 1, color: C.text }}>{l.item.main}</span>
              {l.item.sub ? <span style={{ ...HEAD, fontWeight: 700, fontSize: subSize, letterSpacing: 2, color: mixCss(C.muted, c, 0.4) }}>{l.item.sub}</span> : null}
            </div>
          </div>
        );
      })}
      {top && topT > 0 ? (
        <div style={{ position: "absolute", left: x + topW / 2 + 16, top: slotY(topSlot) + cellH / 2, translate: "0px -50%", display: "flex", alignItems: "center", gap: 8, opacity: topT }}>
          <svg width={20} height={24} style={{ overflow: "visible" }}>
            <path d="M 0 12 L 20 0 L 20 24 Z" fill={C.red} style={{ filter: `drop-shadow(0 0 6px ${alpha(C.red, 0.7)})` }} />
          </svg>
          <span style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: C.red }}>{top.label ?? "TOP"}</span>
        </div>
      ) : null}
    </div>
  );
};

/* --------------------------------- ANSWER ROW --------------------------------- */
/** one cell per day under the bars: "?" until the day is answered, then its wait (or its 0) */
export const AnswerRow: React.FC<{
  g: BarGeo;
  y: number;
  h?: number;
  n: number;
  at: number;
  until?: number;
  fills: { i: number; at: number; v: number | string; color?: string }[];
  /** a final glow on every cell (they all match) */
  allAt?: number;
  fontSize?: number;
}> = ({ g, y, h = 62, n, at, until, fills, allAt, fontSize = 34 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const allT = allAt !== undefined ? prog(f, allAt, 12, SOFT) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {Array.from({ length: n }, (_, i) => {
        const t = prog(f, at + i * 2, 10, SOFT);
        const mine = fills.filter((q) => q.i === i).sort((a, b) => a.at - b.at);
        const done = mine.filter((q) => f >= q.at);
        const last = done[done.length - 1];
        const prev = done.length > 1 ? done[done.length - 2] : undefined;
        const fillT = last ? prog(f, last.at, 10, SOFT) : 0;
        const col = last ? last.color ?? C.mint : C.dim;
        const prevCol = prev ? prev.color ?? C.mint : undefined;
        const flash = Math.sin(Math.PI * fillT);
        const c = mixCss(mixCss(prevCol ?? C.line, col, fillT), C.mint, allT * (last ? 1 : 0));
        return (
          <div key={i} style={{ position: "absolute", left: barX(g, i), top: y, width: g.bw, height: h, opacity: t, translate: `0px ${(1 - t) * 10}px` }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                border: `2px solid ${c}`,
                background: mixCss(prevCol ? alpha(prevCol, 0.14) : alpha(C.text, 0.03), alpha(col, 0.14), fillT),
                boxShadow: flash > 0.01 ? `0 0 ${18 * flash}px ${alpha(col, 0.55 * flash)}` : allT > 0 && last ? `0 0 ${14 * allT}px ${alpha(C.mint, 0.35)}` : undefined,
                clipPath: cut(8),
                boxSizing: "border-box",
              }}
            />
            <Morph
              dur={8}
              dy={8}
              style={{ position: "absolute", left: 0, top: 0, width: g.bw, height: h }}
              states={[
                { at: -1e6, text: <div style={{ width: g.bw, height: h, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: fontSize * 0.8, color: C.dim }}>?</div> },
                ...mine.map((q) => ({
                  at: q.at,
                  text: <div style={{ width: g.bw, height: h, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize, color: q.color ?? C.mint }}>{q.v}</div>,
                })),
              ]}
            />
          </div>
        );
      })}
    </div>
  );
};

/* -------------------------------- SCAN TRIANGLE ------------------------------- */
/** n days with no warmer day: day i scans every later day, a triangle of n(n-1)/2 cells */
export const ScanTriangle: React.FC<{ x: number; y: number; n: number; cell: number; gap: number; at: number; dur: number; until?: number }> = ({ x, y, n, cell, gap, at, dur, until }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const rows = n - 1;
  const per = dur / rows;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {Array.from({ length: rows }, (_, i) => {
        const ra = at + i * per;
        return (
          <React.Fragment key={i}>
            {/* day i, then the days it scans */}
            <div style={{ position: "absolute", left: x + i * (cell + gap), top: y + i * (cell + gap), width: cell, height: cell, background: alpha(C.red, 0.7), opacity: prog(f, ra, 6, SOFT), clipPath: cut(3) }} />
            {Array.from({ length: n - 1 - i }, (_, k) => {
              const t = prog(f, ra + 2 + k * (per / Math.max(1, n - 1 - i)) * 0.8, 5, SOFT);
              return <div key={k} style={{ position: "absolute", left: x + (i + 1 + k) * (cell + gap), top: y + i * (cell + gap), width: cell, height: cell, background: alpha(C.amber, 0.18 + 0.4 * t), border: `1px solid ${alpha(C.amber, 0.6 * t)}`, boxSizing: "border-box", opacity: t }} />;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/* ------------------------------ small text helpers ---------------------------- */
export const Deg: React.FC<{ t: number; size?: number; color?: string }> = ({ t, size = 34, color = C.text }) => (
  <span style={{ ...MONO, fontSize: size, color, lineHeight: 1 }}>
    {t}
    <span style={{ fontSize: size * 0.62, color: C.muted }}>°</span>
  </span>
);

export const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 34, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
