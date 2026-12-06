import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse, rand } from "../../lib/anim";
import { Chip } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, HEAD, Label, MONO, Morph, SOFT, Tag, vis } from "./kit";
import { EdgePulse } from "./graph";

/* ======================================================================= *
 * THE WEIGHTED ROAD — ep15's own pieces: the heap column (time, node      *
 * pairs, smallest on top), the best-time table, the heights grid, the     *
 * route burst, and the small text helpers ep14 kept in its scenes file.   *
 * ======================================================================= */

const SUPS: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
export const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => SUPS[c])
    .join("");
/** 395960400 -> "4.0·10⁸" */
export const sci = (x: number, digits = 1) => {
  const e = Math.floor(Math.log10(x));
  return `${(x / 10 ** e).toFixed(digits)}·10${sup(e)}`;
};
export const fmtK = (n: number) => n.toLocaleString("en-US");

/** a readout line that cross-fades between states */
export const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; until?: number; dur?: number; dy?: number }> = ({ x, y, w, states, until, dur = 10, dy = 14 }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <Morph dur={dur} dy={dy} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w }}>{s.text}</div> }))]} />
    </div>
  );
};
export const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 32, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
/** a block that eases in and out */
export const Column: React.FC<{ x: number; y: number; w: number; at: number; until?: number; children: React.ReactNode }> = ({ x, y, w, at, until, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>{children}</div>;
};
export const Code: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.cyan, size = 28, style }) => (
  <div style={{ ...MONO, fontSize: size, color, padding: "10px 16px 8px", background: alpha("#081017", 0.94), border: `2px solid ${alpha(color, 0.7)}`, clipPath: cut(10), display: "inline-block", ...style }}>{children}</div>
);
/** a light panel with a title */
export const Card: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; title?: React.ReactNode; color?: string; children?: React.ReactNode }> = ({ x, y, w, h, at, until, title, color = C.line, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${color}`, clipPath: cut(20), boxSizing: "border-box" }} />
      {title ? <div style={{ position: "absolute", left: 26, top: 20, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      {children}
    </div>
  );
};
/** a counter that cross-fades between values (never a hard swap) */
export const Count: React.FC<{ x: number; y: number; w: number; label: string; states: { at: number; v: React.ReactNode }[]; color?: string; until?: number; at: number; size?: number }> = ({ x, y, w, label, states, color = C.text, until, at, size = 56 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <div style={{ ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>{label}</div>
      <Morph dur={8} dy={10} style={{ height: size + 4, marginTop: 4 }} states={states.map((s) => ({ at: s.at, text: <Big size={size} color={color}>{s.v}</Big> }))} />
    </div>
  );
};
/** a big mono line */
export const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 28, color = C.text, style }) => <div style={{ ...MONO, fontSize: size, color, ...style }}>{children}</div>;

export const ProblemTag: React.FC<{ id: number; x: number; y: number; at: number; until?: number; extra?: string }> = ({ id, x, y, at, until, extra }) => {
  const p = PROBLEMS[id];
  return (
    <Tag at={at} until={until} x={x} y={y}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Chip text={`#${p.id} · ${p.title.toUpperCase()}`} color={C.red} size={24} />
        <Label size={20}>{extra ?? `${p.difficulty.toUpperCase()} · ≈${p.rating} EST.`}</Label>
      </div>
    </Tag>
  );
};

/** dots that keep travelling along some edges from `from` until `until`: one lap per `period` frames */
export const flow = (keys: string[], from: number, until: number, color: string = C.mint, period = 40, dur = 16, stagger = 7, r?: number): EdgePulse[] => {
  const out: EdgePulse[] = [];
  keys.forEach((key, j) => {
    for (let t = from + j * stagger; t + dur <= until; t += period) out.push({ key, at: t, dur, color, r });
  });
  return out;
};

/** an edge's travel time, riding on the edge */
export const WLabel: React.FC<{ w: React.ReactNode; color?: string; size?: number; solid?: boolean }> = ({ w, color = C.text, size = 26, solid }) => (
  <div
    style={{
      ...MONO,
      fontSize: size,
      lineHeight: 1,
      padding: `${Math.round(size * 0.22)}px ${Math.round(size * 0.36)}px ${Math.round(size * 0.18)}px`,
      color: solid ? C.bg : color,
      background: solid ? color : alpha(C.bgDeep, 0.94),
      border: `2px solid ${solid ? color : alpha(color, 0.55)}`,
      clipPath: cut(6),
    }}
  >
    {w}
  </div>
);

/** a small time pill under / above a node (cross-fades between values) */
export const TimePill: React.FC<{ states: { at: number; v: React.ReactNode; color?: string }[]; size?: number }> = ({ states, size = 24 }) => (
  <Morph
    dur={8}
    dy={8}
    center
    states={states.map((s) => ({
      at: s.at,
      text: (
        <div style={{ ...MONO, fontSize: size, lineHeight: 1, padding: "5px 10px 4px", color: s.color ?? C.mint, background: alpha(C.bgDeep, 0.92), border: `2px solid ${alpha(s.color ?? C.mint, 0.7)}`, clipPath: cut(6), whiteSpace: "nowrap" }}>{s.v}</div>
      ),
    }))}
  />
);

/* ======================================================================= *
 * HEAP COLUMN — (time, node) pairs, smallest on top. A pair keeps its id: *
 * a push slides it in from the right at its sorted slot, the others glide *
 * to make room; a pop lifts the top pair out to the left. A stale pair    *
 * greys out and gets a strike before it leaves.                            *
 * ======================================================================= */
export type HeapState = { at: number; ids: string[] };
export type HeapItem = { t: number; node: number };
export const HeapCol: React.FC<{
  x: number;
  y: number;
  states: HeapState[];
  items: Record<string, HeapItem>;
  at: number;
  until?: number;
  chipW?: number;
  chipH?: number;
  gap?: number;
  slots?: number;
  title?: React.ReactNode;
  /** a colour role on a pair (a later entry blends over an earlier one) */
  roles?: { at: number; until?: number; id: string; color: string }[];
  /** the pair is stale from `at`: grey + strike */
  stale?: { at: number; id: string }[];
  emptyText?: string;
}> = ({ x, y, states, items, at, until, chipW = 250, chipH = 66, gap = 14, slots = 3, title, roles = [], stale = [], emptyText = "EMPTY" }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const slotY = (i: number) => y + 16 + i * (chipH + gap);
  const boxH = 32 + slots * chipH + (slots - 1) * gap;
  const allIds = Array.from(new Set(states.flatMap((s) => s.ids)));
  let si = -1;
  states.forEach((s, i) => {
    if (s.at <= f) si = i;
  });
  const cur = si >= 0 ? states[si] : null;
  const emptyO = cur && cur.ids.length === 0 ? prog(f, cur.at + 8, 8, SOFT) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {title ? <div style={{ position: "absolute", left: x, top: y - 40, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      <div style={{ position: "absolute", left: x, top: y, width: chipW + 32, height: boxH, border: `2px solid ${alpha(C.text, 0.16)}`, borderTop: `2px dashed ${alpha(C.text, 0.3)}`, clipPath: cut(12), boxSizing: "border-box", background: alpha(C.bgDeep, 0.5) }} />
      <div style={{ position: "absolute", left: x + chipW + 44, top: slotY(0) + chipH / 2 - 12, ...HEAD, fontSize: 18, letterSpacing: 3, color: C.dim }}>◀ SMALLEST</div>
      {emptyO > 0 ? <div style={{ position: "absolute", left: x + 30, top: slotY(0) + chipH / 2 - 14, ...HEAD, fontSize: 26, letterSpacing: 5, color: C.dim, opacity: emptyO }}>{emptyText}</div> : null}
      {allIds.map((id) => {
        // track the pair: enter (slide from the right), glide between slots, leave (lift out to the left)
        let pos: number | null = null;
        let from = 0;
        let start = -1e9;
        let enterAt: number | null = null;
        let leaveAt: number | null = null;
        let lastSlot = 0;
        for (const s of states) {
          if (s.at > f) break;
          const i = s.ids.indexOf(id);
          if (i < 0) {
            if (pos !== null && leaveAt === null) leaveAt = s.at;
            continue;
          }
          if (pos === null) {
            enterAt = s.at;
            pos = i;
            from = i;
            start = s.at;
            lastSlot = i;
            continue;
          }
          from = mix(from, pos, prog(s.at, start, 10, EASE_IN_OUT));
          pos = i;
          start = s.at;
          lastSlot = i;
        }
        if (pos === null || enterAt === null) return null;
        const p = leaveAt !== null ? lastSlot : mix(from, pos, prog(f, start, 10, EASE_IN_OUT));
        const tin = prog(f, enterAt, 10, SOFT);
        const tout = leaveAt !== null ? prog(f, leaveAt, 12, EASE_IN_OUT) : 0;
        const op = tin * (1 - tout);
        if (op <= 0) return null;
        let col = C.amber;
        let on = 0;
        for (const r of roles) {
          if (r.id !== id || f < r.at) continue;
          const t = prog(f, r.at, 8, SOFT) * (r.until !== undefined ? 1 - prog(f, r.until, 8, EASE_IN_OUT) : 1);
          if (t <= 0) continue;
          col = mixCss(col, r.color, t);
          on = Math.max(on, t);
        }
        const st = stale.find((s) => s.id === id && f >= s.at);
        const sT = st ? prog(f, st.at, 10, EASE_IN_OUT) : 0;
        col = mixCss(col, C.dim, sT);
        const it = items[id];
        return (
          <div
            key={id}
            style={{
              position: "absolute",
              left: x + 16,
              top: slotY(p),
              width: chipW,
              height: chipH,
              opacity: op,
              translate: `${(1 - tin) * 40 - tout * 70}px 0px`,
              background: mixCss(C.panelSolid, alpha(col, 0.2), 0.8),
              border: `3px solid ${col}`,
              clipPath: cut(10),
              boxSizing: "border-box",
              boxShadow: `0 0 ${12 + 14 * on}px ${alpha(col, 0.3 + 0.25 * on)}`,
              display: "flex",
              alignItems: "center",
              gap: 16,
              paddingLeft: 18,
            }}
          >
            <span style={{ fontFamily: FONT.display, fontSize: Math.round(chipH * 0.64), lineHeight: 1, color: mixCss(C.text, C.dim, sT), paddingTop: 4, minWidth: 40 }}>{it.t}</span>
            <span style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: mixCss(C.muted, C.dim, sT) }}>NODE {it.node}</span>
            {sT > 0 ? <div style={{ position: "absolute", left: 10, top: chipH / 2 - 3, height: 5, width: (chipW - 20) * sT, background: C.red, boxShadow: `0 0 10px ${alpha(C.red, 0.7)}`, rotate: "-6deg" }} /> : null}
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * BEST-TIME TABLE — one cell per node; a changed cell flashes amber, a    *
 * node whose time is final gets a mint frame.                              *
 * ======================================================================= */
export const DistTable: React.FC<{
  x: number;
  y: number;
  states: { at: number; vals: (number | null)[] }[];
  at: number;
  until?: number;
  cellW?: number;
  gap?: number;
  title?: React.ReactNode;
  labels?: (string | number)[];
  final?: { at: number; i: number }[];
  hot?: { at: number; until?: number; i: number; color: string }[];
  valueSize?: number;
}> = ({ x, y, states, at, until, cellW = 118, gap = 14, title = "BEST TIME", labels, final = [], hot = [], valueSize = 46 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const n = states[0].vals.length;
  const show = (v: number | null) => (v === null ? "∞" : String(v));
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {title ? <div style={{ position: "absolute", left: x, top: y - 40, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      {Array.from({ length: n }, (_, i) => {
        const cx = x + i * (cellW + gap);
        let changedAt: number | null = null;
        for (let k = 1; k < states.length; k++) if (states[k].at <= f && states[k].vals[i] !== states[k - 1].vals[i]) changedAt = states[k].at;
        const flash = changedAt !== null ? prog(f, changedAt, 6, SOFT) * (1 - prog(f, changedAt + 18, 16, EASE_IN_OUT)) : 0;
        const fin = final.filter((q) => q.i === i && f >= q.at).pop();
        const finT = fin ? prog(f, fin.at, 10, SOFT) : 0;
        const hk = hot.filter((h) => h.i === i && f >= h.at).pop();
        const ht = hk ? prog(f, hk.at, 8, SOFT) * (hk.until !== undefined ? 1 - prog(f, hk.until, 10, EASE_IN_OUT) : 1) : 0;
        const hc = hk?.color ?? C.amber;
        const valStates = states
          .filter((s, k) => k === 0 || s.vals[i] !== states[k - 1].vals[i])
          .map((s) => ({ at: s.at, text: <div style={{ width: cellW, textAlign: "center", fontFamily: FONT.display, fontSize: valueSize, lineHeight: 1, color: s.vals[i] === null ? C.dim : C.text }}>{show(s.vals[i])}</div> }));
        let border = mixCss(C.line, C.amber, flash);
        border = mixCss(border, hc, ht);
        border = mixCss(border, C.mint, finT * (1 - ht));
        return (
          <div key={i} style={{ position: "absolute", left: cx, top: y, width: cellW, height: 76 }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: mixCss(mixCss(mixCss(C.panel2, alpha(C.amber, 0.25), flash), alpha(hc, 0.2), ht), alpha(C.mint, 0.14), finT * (1 - ht)),
                border: `3px solid ${border}`,
                clipPath: cut(10),
                boxSizing: "border-box",
                boxShadow: flash > 0 || finT > 0 ? `0 0 ${18 * Math.max(flash, finT * 0.6)}px ${alpha(flash > finT ? C.amber : C.mint, 0.4)}` : undefined,
              }}
            />
            <div style={{ position: "absolute", left: 0, top: 16 }}>
              <Morph dur={8} dy={12} states={valStates} />
            </div>
            <div style={{ position: "absolute", left: 0, width: cellW, top: 86, textAlign: "center", ...HEAD, fontSize: 20, letterSpacing: 3, color: mixCss(C.dim, C.mint, finT) }}>
              {labels ? labels[i] : `NODE ${i + 1}`}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * HEIGHTS GRID — cells with their heights; routes drawn through the cell  *
 * centres with each step's height change on the segment.                   *
 * ======================================================================= */
export type GridRoute = { at: number; until?: number; cells: [number, number][]; color: string; dashed?: boolean; labels?: boolean; width?: number; offset?: number; dur?: number; walk?: { from: number; step?: number; pause?: number } };
/** where a walker is on a route at frame f: (cell index, 0..1 progress to the next cell), looping */
export const walkerAt = (f: number, n: number, walk: { from: number; step?: number; pause?: number }) => {
  const step = walk.step ?? 12;
  const pause = walk.pause ?? 6;
  const per = step + pause;
  const lap = (n - 1) * per + 24;
  const t = Math.max(0, f - walk.from) % lap;
  const i = Math.min(n - 1, Math.floor(t / per));
  const u = i >= n - 1 ? 0 : Math.min(1, (t - i * per) / step);
  return { i, u: EASE_IN_OUT(u), per, lap };
};
export const HeightGrid: React.FC<{
  x: number;
  y: number;
  cell: number;
  grid: number[][];
  at: number;
  until?: number;
  routes?: GridRoute[];
  cellFx?: { at: number; until?: number; cells: [number, number][]; color: string }[];
  labelSize?: number;
}> = ({ x, y, cell, grid, at, until, routes = [], cellFx = [], labelSize = 22 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const R = grid.length;
  const Cn = grid[0].length;
  const gap = 10;
  const cx = (c: number) => x + c * (cell + gap) + cell / 2;
  const cy = (r: number) => y + r * (cell + gap) + cell / 2;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {grid.map((row, r) =>
        row.map((h, c) => {
          const t = prog(f, at + (r * Cn + c) * 2, 10, SOFT);
          let col: string | null = null;
          let on = 0;
          for (const fx of cellFx) {
            if (f < fx.at || !fx.cells.some(([a, b]) => a === r && b === c)) continue;
            const w = prog(f, fx.at, 8, SOFT) * (fx.until !== undefined ? 1 - prog(f, fx.until, 8, EASE_IN_OUT) : 1);
            if (w <= 0) continue;
            col = col ? mixCss(col, fx.color, w) : fx.color;
            on = Math.max(on, w);
          }
          const corner = (r === 0 && c === 0) || (r === R - 1 && c === Cn - 1);
          return (
            <div
              key={`${r}-${c}`}
              style={{
                position: "absolute",
                left: x + c * (cell + gap),
                top: y + r * (cell + gap),
                width: cell,
                height: cell,
                opacity: t,
                scale: String(0.9 + 0.1 * t),
                background: col ? mixCss(C.panel2, alpha(col, 0.22), on) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
                border: `3px solid ${col ? mixCss(corner ? alpha(C.text, 0.55) : C.line, col, on) : corner ? alpha(C.text, 0.55) : C.line}`,
                clipPath: cut(12),
                boxSizing: "border-box",
              }}
            />
          );
        }),
      )}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {routes.map((rt, k) => {
          const ro = vis(f, rt.at, rt.until, 8, 10);
          if (ro <= 0 || rt.cells.length < 2) return null;
          const off = rt.offset ?? 0;
          const pts = rt.cells.map(([r, c]) => [cx(c) + off, cy(r) + off]);
          const d = pts.map((p, i) => `${i ? "L" : "M"} ${p[0]} ${p[1]}`).join(" ");
          const t = prog(f, rt.at, rt.dur ?? 30, EASE_IN_OUT);
          return (
            <g key={k} opacity={ro}>
              <path d={d} pathLength={1} fill="none" stroke={alpha(rt.color, 0.22)} strokeWidth={(rt.width ?? 8) * 3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
              <path d={d} pathLength={1} fill="none" stroke={rt.color} strokeWidth={rt.width ?? 8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={rt.dashed ? undefined : "1 1"} strokeDashoffset={rt.dashed ? undefined : 1 - t} style={rt.dashed ? { opacity: t } : { filter: `drop-shadow(0 0 8px ${alpha(rt.color, 0.7)})` }} />
            </g>
          );
        })}
      </svg>
      {grid.map((row, r) =>
        row.map((h, c) => {
          const t = prog(f, at + (r * Cn + c) * 2, 10, SOFT);
          if (t <= 0) return null;
          return (
            <div
              key={`n${r}-${c}`}
              style={{
                position: "absolute",
                left: x + c * (cell + gap),
                top: y + r * (cell + gap),
                width: cell,
                height: cell,
                opacity: t,
                scale: String(0.9 + 0.1 * t),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONT.display,
                fontSize: Math.round(cell * 0.46),
                lineHeight: 1,
                paddingTop: 6,
                color: C.text,
                textShadow: `0 0 6px ${C.bgDeep}, 0 0 14px ${C.bgDeep}, 0 0 2px ${C.bgDeep}`,
              }}
            >
              {h}
            </div>
          );
        }),
      )}
      {routes.map((rt, k) => {
        if (!rt.walk || f < rt.walk.from) return null;
        const ro = vis(f, rt.walk.from, rt.until, 8, 10);
        if (ro <= 0) return null;
        const off = rt.offset ?? 0;
        const { i, u } = walkerAt(f, rt.cells.length, rt.walk);
        const [r0, c0] = rt.cells[i];
        const [r1, c1] = rt.cells[Math.min(rt.cells.length - 1, i + 1)];
        const wx = mix(cx(c0), cx(c1), u) + off;
        const wy = mix(cy(r0), cy(r1), u) + off;
        const R = 20 + 3 * pulse(f, 24);
        return <div key={`w${k}`} style={{ position: "absolute", left: wx - R, top: wy - R, width: 2 * R, height: 2 * R, borderRadius: "50%", background: alpha(rt.color, 0.85), boxShadow: `0 0 24px ${alpha(rt.color, 0.9)}`, opacity: ro }} />;
      })}
      {routes.map((rt, k) => {
        if (!rt.labels) return null;
        const ro = vis(f, rt.at, rt.until, 8, 10);
        if (ro <= 0) return null;
        const off = rt.offset ?? 0;
        const n = rt.cells.length - 1;
        return rt.cells.slice(1).map(([r, c], i) => {
          const [r0, c0] = rt.cells[i];
          const dh = Math.abs(grid[r][c] - grid[r0][c0]);
          const lt = prog(f, rt.at + ((rt.dur ?? 30) * (i + 0.6)) / n, 8, SOFT);
          if (lt <= 0) return null;
          const mx = (cx(c) + cx(c0)) / 2 + off;
          const my = (cy(r) + cy(r0)) / 2 + off;
          return (
            <div key={`${k}-${i}`} style={{ position: "absolute", left: mx, top: my, translate: "-50% -50%", opacity: ro * lt, scale: String(0.8 + 0.2 * lt) }}>
              <WLabel w={dh} color={rt.color} size={labelSize} />
            </div>
          );
        });
      })}
    </div>
  );
};

/* ======================================================================= *
 * ROUTE BURST — a complete network on a ring; random simple routes from   *
 * the left node to the right one keep flashing (seeded, 30 Hz steps)      *
 * ======================================================================= */
export const RouteBurst: React.FC<{ cx: number; cy: number; r: number; m: number; at: number; until?: number; period?: number; color?: string }> = ({ cx, cy, r, m, at, until, period = 9, color = C.amber }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const P = Array.from({ length: m }, (_, i) => {
    const a = Math.PI + (i * 2 * Math.PI) / m;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });
  const s = 0;
  const t = Math.floor(m / 2);
  const route = (seed: number) => {
    const rest = Array.from({ length: m }, (_, i) => i).filter((i) => i !== s && i !== t);
    const len = Math.floor(rand(seed * 3.1 + 1.7) * (rest.length + 1));
    const pick: number[] = [];
    const pool = rest.slice();
    for (let k = 0; k < len; k++) {
      const j = Math.floor(rand(seed * 7.3 + k * 1.9 + 0.3) * pool.length);
      pick.push(pool.splice(j, 1)[0]);
    }
    return [s, ...pick, t];
  };
  const step = Math.floor((f - at) / period);
  const live = [0, 1, 2].map((k) => step - k).filter((k) => k >= 0);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {P.map((a, i) =>
          P.slice(i + 1).map((b, j) => <line key={`${i}-${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={alpha(C.text, 0.1)} strokeWidth={2} />),
        )}
        {live.map((k) => {
          const pts = route(k + 11).map((i) => P[i]);
          const d = pts.map((p, i) => `${i ? "L" : "M"} ${p[0]} ${p[1]}`).join(" ");
          const age = (f - at - k * period) / (period * 3);
          const op = Math.max(0, 1 - age) * Math.min(1, (f - at - k * period) / 3);
          return <path key={k} d={d} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" opacity={op} style={{ filter: `drop-shadow(0 0 6px ${alpha(color, 0.7)})` }} />;
        })}
      </svg>
      {P.map((p, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: p[0] - 16,
            top: p[1] - 16,
            width: 32,
            height: 32,
            borderRadius: 16,
            background: i === s || i === t ? alpha(C.amber, 0.3) : C.panel2,
            border: `3px solid ${i === s || i === t ? C.amber : alpha(C.text, 0.4)}`,
            boxSizing: "border-box",
            scale: String(1 + (i === s || i === t ? 0.08 * pulse(f, 30) : 0)),
          }}
        />
      ))}
    </div>
  );
};

/** horizontal bars on a log scale (steps) */
export const LogBars: React.FC<{ x: number; y: number; w: number; lo: number; hi: number; bars: { at: number; label: string; v: number; color: string; note: string }[]; until?: number; rowH?: number }> = ({ x, y, w, lo, hi, bars, until, rowH = 118 }) => {
  const f = useCurrentFrame();
  return (
    <>
      {bars.map((b, k) => {
        const o = vis(f, b.at - 4, until, 10, 10);
        if (o <= 0) return null;
        const t = prog(f, b.at, 20, EASE_IN_OUT);
        const frac = (Math.log10(b.v) - lo) / (hi - lo);
        return (
          <div key={k} style={{ position: "absolute", left: x, top: y + k * rowH, width: w, opacity: o }}>
            <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: b.color }}>{b.label}</div>
            <div style={{ position: "absolute", left: 0, top: 36, width: Math.max(6, w * frac * t), height: 30, background: `linear-gradient(90deg, ${alpha(b.color, 0.35)}, ${alpha(b.color, 0.9)})`, boxShadow: `0 0 16px ${alpha(b.color, 0.35)}`, clipPath: cut(6), overflow: "hidden" }}>
              {f > b.at + 24 ? (
                <div style={{ position: "absolute", top: 0, left: -120 + (w * frac + 240) * EASE_IN_OUT(((f - b.at - 24 + k * 23) % 80) / 80), width: 90, height: 30, background: `linear-gradient(90deg, transparent, ${alpha("#FFFFFF", 0.28)}, transparent)` }} />
              ) : null}
            </div>
            <div style={{ position: "absolute", left: 0, top: 76, ...MONO, fontSize: 24, color: C.text, opacity: prog(f, b.at + 10, 10, SOFT) }}>{b.note}</div>
          </div>
        );
      })}
    </>
  );
};

/** a check line that eases in: ✓ / ✗ + text */
export const CheckLine: React.FC<{ at: number; ok?: boolean; children: React.ReactNode; size?: number; color?: string }> = ({ at, ok = true, children, size = 28, color }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 10, SOFT);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: t, translate: `${(1 - t) * 14}px 0px`, whiteSpace: "nowrap" }}>
      <span style={{ fontFamily: FONT.display, fontSize: size + 6, lineHeight: 1, color: ok ? C.mint : C.red }}>{ok ? "✓" : "✗"}</span>
      <span style={{ ...HEAD, fontSize: size, letterSpacing: 3, color: color ?? C.text }}>{children}</span>
    </div>
  );
};

/* ======================================================================= *
 * GRID SWEEP — a big grid of moves; a bright band passes over it again   *
 * and again: each Bellman-Ford sweep reads every move                      *
 * ======================================================================= */
export const GridSweep: React.FC<{ x: number; y: number; n: number; cell: number; gap?: number; at: number; until?: number; period?: number; color?: string }> = ({ x, y, n, cell, gap = 3, at, until, period = 40, color = C.red }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const size = n * cell + (n - 1) * gap;
  const pass = Math.max(0, f - at - 8) / period;
  const band = (pass % 1) * (2 * n + 6) - 3; // the band's diagonal index
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x - 10, top: y - 10, width: size + 20, height: size + 20, border: `2px solid ${alpha(C.text, 0.16)}`, clipPath: cut(14), boxSizing: "border-box" }} />
      {Array.from({ length: n * n }, (_, k) => {
        const r = Math.floor(k / n);
        const c = k % n;
        const d = Math.abs(r + c - band);
        const lit = f > at + 8 ? Math.max(0, 1 - d / 2.5) * prog(f, at + 8, 10, SOFT) : 0;
        const t = prog(f, at + (r + c) * 0.6, 8, SOFT);
        return <div key={k} style={{ position: "absolute", left: x + c * (cell + gap), top: y + r * (cell + gap), width: cell, height: cell, background: mixCss(C.panel2, color, 0.85 * lit), opacity: t, borderRadius: 2 }} />;
      })}
    </div>
  );
};

/* ======================================================================= *
 * MAX SCAN — the best times, a cursor that scans them, and the answer     *
 * (the largest, or -1 when one of them is still infinity)                  *
 * ======================================================================= */
export const MaxScan: React.FC<{ x: number; y: number; vals: (number | null)[]; at: number; until?: number; step?: number; cellW?: number; label?: React.ReactNode }> = ({ x, y, vals, at, until, step = 9, cellW = 76, label }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const gap = 10;
  const n = vals.length;
  const scanStart = at + 14;
  const k = Math.min(n - 1, Math.max(0, (f - scanStart) / step));
  const done = scanStart + (n - 1) * step + 6;
  const hasInf = vals.some((v) => v === null);
  const best = hasInf ? null : Math.max(...(vals as number[]));
  const bestI = hasInf ? vals.indexOf(null) : vals.indexOf(best);
  const resT = prog(f, done, 10, SOFT);
  const col = hasInf ? C.red : C.mint;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {label ? <div style={{ position: "absolute", left: x, top: y - 34, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted }}>{label}</div> : null}
      {vals.map((v, i) => {
        const t = prog(f, at + i * 3, 10, SOFT);
        const hit = i === bestI ? resT : 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + i * (cellW + gap),
              top: y,
              width: cellW,
              height: 64,
              opacity: t,
              background: mixCss(C.panel2, alpha(col, 0.25), hit),
              border: `3px solid ${mixCss(C.line, col, hit)}`,
              clipPath: cut(8),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT.display,
              fontSize: 38,
              paddingTop: 5,
              color: v === null ? C.red : C.text,
            }}
          >
            {v === null ? "∞" : v}
          </div>
        );
      })}
      {f >= scanStart && f < done + 20 ? (
        <div style={{ position: "absolute", left: x - 6 + k * (cellW + gap), top: y - 6, width: cellW + 12, height: 76, border: `3px solid ${C.amber}`, clipPath: cut(10), boxSizing: "border-box", opacity: prog(f, scanStart, 6, SOFT) * (1 - prog(f, done + 6, 12, EASE_IN_OUT)), boxShadow: `0 0 16px ${alpha(C.amber, 0.5)}` }} />
      ) : null}
      <div style={{ position: "absolute", left: x + n * (cellW + gap) + 14, top: y + 6, opacity: resT, translate: `${(1 - resT) * 16}px 0px`, whiteSpace: "nowrap" }}>
        <span style={{ fontFamily: FONT.display, fontSize: 48, lineHeight: 1, color: col }}>{hasInf ? "→ −1" : `→ ${best}`}</span>
      </div>
    </div>
  );
};
