import React from "react";
import { Easing } from "remotion";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, clamp01, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";

/* ======================================================================= *
 * THE MARKET — shared pieces for raid03: the price chart, the heap tray   *
 * of price tickets, the event tape, the profit counter and the NO-OP pin. *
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
export const glide = (f: number, keys: { at: number; v: number }[], dur = 12) => {
  if (!keys.length) return 0;
  let from = keys[0].v;
  let to = keys[0].v;
  let start = -1e9;
  for (const k of keys) {
    if (k.at > f) break;
    from = mix(from, to, prog(k.at, start, dur, EASE_IN_OUT));
    to = k.v;
    start = k.at;
  }
  return mix(from, to, prog(f, start, dur, EASE_IN_OUT));
};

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
export const Tag: React.FC<{ at: number; until?: number; x: number; y: number; children: React.ReactNode; style?: React.CSSProperties; dy?: number; dx?: number; center?: boolean }> = ({
  at,
  until,
  x,
  y,
  children,
  style,
  dy = 14,
  dx = 0,
  center,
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
        translate: `calc(${center ? "-50%" : "0px"} + ${(1 - t) * dx}px) ${(1 - t) * dy}px`,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A struck-through term (the y's that cancel). */
export const Cancel: React.FC<{ at: number; color?: string; children: React.ReactNode }> = ({ at, color = C.amber, children }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 14, EASE_IN_OUT);
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span style={{ color: mixCss(C.text, C.dim, t) }}>{children}</span>
      <span style={{ position: "absolute", left: -5, top: "50%", height: 4, width: `calc(${t * 100}% + ${10 * t}px)`, background: color, boxShadow: `0 0 10px ${alpha(color, 0.7)}`, opacity: t > 0 ? 1 : 0 }} />
    </span>
  );
};

/* ======================================================================= *
 * PRICE CHART — days left to right, prices bottom to top.                 *
 * Bars + a price line + dots, a price cell under every day.               *
 * ======================================================================= */
export type ChartGeo = { x: number; y: number; w: number; h: number; lo: number; hi: number };
export const dayX = (g: ChartGeo, n: number, i: number) => g.x + (i + 0.5) * (g.w / n);
export const priceY = (g: ChartGeo, p: number) => g.y + g.h - ((p - g.lo) / (g.hi - g.lo)) * g.h;

export type Marker = { day: number; kind: "buy" | "sell"; at: number; until?: number; dimAt?: number; label?: string };
/** a trade: dashed guide at the buy price from day a to day b, then a rising gain arrow at day b */
export type Trade = { a: number; b: number; at: number; until?: number; label?: string; color?: string; dimAt?: number };
export type StepMark = { i: number; at: number; until?: number; color: string; label?: string; skip?: boolean };
export type Wash = { a: number; b: number; at: number; until?: number; color: string; label?: string };

type SegStyle = { col: string; w: number; op: number; glow: number; gcol: string };
const SEG_BASE: SegStyle = { col: alpha(C.text, 0.85), w: 4, op: 1, glow: 0, gcol: C.text };
const lerpSeg = (a: SegStyle, b: SegStyle, k: number): SegStyle => ({ col: mixCss(a.col, b.col, k), w: mix(a.w, b.w, k), op: mix(a.op, b.op, k), glow: mix(a.glow, b.glow, k), gcol: mixCss(a.gcol, b.gcol, k) });
/** style of price-line segment i at frame f: every step eases in from whatever the segment looked like before it */
const segStyle = (steps: StepMark[], i: number, f: number): SegStyle => {
  let cur = SEG_BASE;
  for (const s of steps.filter((q) => q.i === i).sort((a, b) => a.at - b.at)) {
    if (f < s.at) break;
    cur = lerpSeg(cur, { col: s.color, w: 9, op: s.skip ? 0.45 : 1, glow: s.skip ? 0 : 1, gcol: s.color }, prog(f, s.at, 10, SOFT));
    if (s.until !== undefined && f >= s.until) cur = lerpSeg(cur, SEG_BASE, prog(f, s.until, 10, EASE_IN_OUT));
  }
  return cur;
};

const Tri: React.FC<{ x: number; y: number; up: boolean; color: string; s?: number }> = ({ x, y, up, color, s = 14 }) => (
  <path d={up ? `M ${x} ${y} L ${x + s} ${y + 1.6 * s} L ${x - s} ${y + 1.6 * s} Z` : `M ${x} ${y} L ${x + s} ${y - 1.6 * s} L ${x - s} ${y - 1.6 * s} Z`} fill={color} />
);

export const Chart: React.FC<{
  geo: ChartGeo;
  prices: number[];
  at: number;
  until?: number;
  /** frame each point appears (default: staggered over `draw` frames from `at`) */
  reveal?: number[];
  draw?: number;
  opacity?: number;
  markers?: Marker[];
  trades?: Trade[];
  steps?: StepMark[];
  washes?: Wash[];
  cursor?: { day: number; at: number }[];
  cursorUntil?: number;
  cursorLabel?: string;
  low?: { p: number; at: number }[];
  lowUntil?: number;
  cellHl?: { day: number; at: number; until?: number; color: string }[];
  dayLabel?: (i: number) => string;
  cells?: boolean;
}> = ({ geo: g, prices, at, until, reveal, draw = 24, opacity = 1, markers = [], trades = [], steps = [], washes = [], cursor = [], cursorUntil, cursorLabel = "TODAY", low = [], lowUntil, cellHl = [], dayLabel, cells = true }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 14, 12) * opacity;
  if (o <= 0) return null;
  const n = prices.length;
  const cw = g.w / n;
  const base = g.y + g.h;
  const rv = reveal ?? prices.map((_, i) => at + (n > 1 ? (draw * i) / (n - 1) : 0));
  const X = (i: number) => dayX(g, n, i);
  const Y = (i: number) => priceY(g, prices[i]);
  const ptT = (i: number) => prog(f, rv[i] - 2, 10, SOFT);
  // cursor
  const curO = cursor.length ? prog(f, cursor[0].at, 10) * (cursorUntil !== undefined ? 1 - prog(f, cursorUntil, 10, EASE_IN_OUT) : 1) : 0;
  const curX = cursor.length ? glide(f, cursor.map((c) => ({ at: c.at, v: X(c.day) })), 12) : 0;
  // low line
  const lowO = low.length ? prog(f, low[0].at, 10) * (lowUntil !== undefined ? 1 - prog(f, lowUntil, 10, EASE_IN_OUT) : 1) : 0;
  const lowY = low.length ? glide(f, low.map((l) => ({ at: l.at, v: priceY(g, l.p) })), 14) : 0;
  return (
    <div style={{ ...FULL, opacity: o }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {/* washes behind everything */}
        {washes.map((w, k) => {
          const t = vis(f, w.at, w.until, 12, 10);
          if (t <= 0) return null;
          const x0 = g.x + w.a * cw + 4;
          const x1 = g.x + (w.b + 1) * cw - 4;
          return (
            <g key={`w${k}`} opacity={t}>
              <rect x={x0} y={g.y - 20} width={x1 - x0} height={base - g.y + 20} fill={alpha(w.color, 0.1)} />
              <line x1={x0} x2={x1} y1={g.y - 20} y2={g.y - 20} stroke={w.color} strokeWidth={3} />
            </g>
          );
        })}
        {/* bars */}
        {prices.map((_, i) => {
          const t = prog(f, rv[i] - 6, 14, SOFT);
          if (t <= 0) return null;
          const top = mix(base, Y(i), t);
          return (
            <g key={`b${i}`}>
              <rect x={X(i) - cw * 0.3} y={top} width={cw * 0.6} height={base - top} fill={alpha(C.text, 0.05)} />
              <line x1={X(i) - cw * 0.3} x2={X(i) + cw * 0.3} y1={top} y2={top} stroke={alpha(C.text, 0.18)} strokeWidth={2} />
            </g>
          );
        })}
        <line x1={g.x - 10} x2={g.x + g.w + 10} y1={base + 1} y2={base + 1} stroke={C.line} strokeWidth={3} />
        {/* low line */}
        {lowO > 0 ? (
          <g opacity={lowO}>
            <line x1={g.x - 6} x2={g.x + g.w + 6} y1={lowY} y2={lowY} stroke={C.cyan} strokeWidth={3} strokeDasharray="12 10" />
          </g>
        ) : null}
        {/* price line, segment by segment */}
        {prices.slice(0, -1).map((_, i) => {
          const d = Math.min(14, Math.max(6, rv[i + 1] - rv[i]));
          const t = prog(f, rv[i + 1] - d, d, EASE_IN_OUT);
          if (t <= 0) return null;
          // restyles blend one into the next (never back through the plain line), so a segment never snaps thin
          const st = segStyle(steps, i, f);
          const x1 = mix(X(i), X(i + 1), t);
          const y1 = mix(Y(i), Y(i + 1), t);
          return (
            <line
              key={`s${i}`}
              x1={X(i)}
              y1={Y(i)}
              x2={x1}
              y2={y1}
              stroke={st.col}
              strokeWidth={st.w}
              strokeLinecap="round"
              opacity={st.op}
              style={{ filter: st.glow > 0.01 ? `drop-shadow(0 0 ${8 * st.glow}px ${alpha(st.gcol, 0.6)})` : undefined }}
            />
          );
        })}
        {/* trades: guide + gain arrow */}
        {trades.map((tr, k) => {
          const t = vis(f, tr.at, tr.until, 10, 10) * (tr.dimAt !== undefined ? 1 - 0.7 * prog(f, tr.dimAt, 12) : 1);
          if (t <= 0) return null;
          const col = tr.color ?? (prices[tr.b] >= prices[tr.a] ? C.mint : C.red);
          const ya = Y(tr.a);
          const yb = Y(tr.b);
          const gT = prog(f, tr.at, 12, EASE_IN_OUT);
          const aT = prog(f, tr.at + 8, 14, EASE_IN_OUT);
          const ax = X(tr.b) + 30;
          const gx = mix(X(tr.a), ax, gT);
          const ay = mix(ya, yb, aT);
          const up = yb < ya;
          return (
            <g key={`t${k}`} opacity={t}>
              <line x1={X(tr.a)} x2={gx} y1={ya} y2={ya} stroke={alpha(col, 0.8)} strokeWidth={3} strokeDasharray="10 8" />
              {aT > 0 ? <line x1={ax} x2={ax} y1={ya} y2={ay} stroke={col} strokeWidth={5} /> : null}
              {aT > 0.6 ? <Tri x={ax} y={ay + (up ? -4 : 4)} up={up} color={col} s={10} /> : null}
            </g>
          );
        })}
        {/* dots */}
        {prices.map((_, i) => {
          const t = ptT(i);
          if (t <= 0) return null;
          const hl = cellHl.filter((c) => c.day === i && f >= c.at - 1).pop();
          const hk = hl ? vis(f, hl.at, hl.until, 8, 8) : 0;
          return <circle key={`d${i}`} cx={X(i)} cy={Y(i)} r={9 * t + 3 * hk} fill={C.bg} stroke={hl ? mixCss(C.text, hl.color, hk) : C.text} strokeWidth={4} />;
        })}
        {/* markers */}
        {markers.map((m, k) => {
          const t = vis(f, m.at, m.until, 12, 10) * (m.dimAt !== undefined ? 1 - 0.7 * prog(f, m.dimAt, 12) : 1);
          if (t <= 0) return null;
          const buy = m.kind === "buy";
          const col = buy ? C.cyan : C.mint;
          const y0 = Y(m.day);
          const slide = (1 - prog(f, m.at, 12, SOFT)) * 18;
          return (
            <g key={`m${k}`} opacity={t}>
              {buy ? <Tri x={X(m.day)} y={y0 + 18 + slide} up color={col} /> : <Tri x={X(m.day)} y={y0 - 18 - slide} up={false} color={col} />}
            </g>
          );
        })}
        {/* cursor */}
        {curO > 0 ? (
          <g opacity={curO}>
            <line x1={curX} x2={curX} y1={g.y - 34} y2={base} stroke={C.red} strokeWidth={3} style={{ filter: `drop-shadow(0 0 8px ${alpha(C.red, 0.8)})` }} />
          </g>
        ) : null}
      </svg>
      {/* step badges */}
      {steps.map((s, k) => {
        if (!s.label) return null;
        const t = vis(f, s.at, s.until, 10, 10);
        if (t <= 0) return null;
        const mx = (X(s.i) + X(s.i + 1)) / 2;
        const my = (Y(s.i) + Y(s.i + 1)) / 2;
        return (
          <div key={`sl${k}`} style={{ position: "absolute", left: mx, top: my - 22, translate: "-50% 0px", opacity: t * (s.skip ? 0.85 : 1), scale: String(0.85 + 0.15 * t), ...MONO, fontSize: 30, lineHeight: "40px", padding: "0 10px", color: s.color, background: C.bg, border: `2px solid ${s.color}`, clipPath: cut(8) }}>
            {s.label}
          </div>
        );
      })}
      {/* trade labels */}
      {trades.map((tr, k) => {
        if (!tr.label) return null;
        const t = vis(f, tr.at + 16, tr.until, 10, 10) * (tr.dimAt !== undefined ? 1 - 0.7 * prog(f, tr.dimAt, 12) : 1);
        if (t <= 0) return null;
        const col = tr.color ?? (prices[tr.b] >= prices[tr.a] ? C.mint : C.red);
        return (
          <div key={`tl${k}`} style={{ position: "absolute", left: X(tr.b) + 44, top: (Y(tr.a) + Y(tr.b)) / 2 - 22, opacity: t, ...MONO, fontSize: 34, color: col, textShadow: `0 0 14px ${alpha(C.bg, 1)}` }}>
            {tr.label}
          </div>
        );
      })}
      {/* wash labels */}
      {washes.map((w, k) => {
        if (!w.label) return null;
        const t = vis(f, w.at + 4, w.until, 12, 10);
        if (t <= 0) return null;
        return (
          <div key={`wl${k}`} style={{ position: "absolute", left: (g.x + w.a * cw + g.x + (w.b + 1) * cw) / 2, top: g.y - 54, translate: "-50% 0px", opacity: t, ...HEAD, fontSize: 22, letterSpacing: 3, color: w.color }}>
            {w.label}
          </div>
        );
      })}
      {curO > 0 ? (
        <div style={{ position: "absolute", left: curX, top: g.y - 66, translate: "-50% 0px", opacity: curO, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.red }}>{cursorLabel}</div>
      ) : null}
      {lowO > 0 ? <div style={{ position: "absolute", left: g.x + g.w + 14, top: lowY - 18, opacity: lowO, ...MONO, fontSize: 26, color: C.cyan }}>low</div> : null}
      {/* price cells + day labels */}
      {cells
        ? prices.map((p, i) => {
            const t = prog(f, rv[i] - 4, 12, SOFT);
            if (t <= 0) return null;
            const hl = cellHl.filter((c) => c.day === i && f >= c.at - 1).pop();
            const hk = hl ? vis(f, hl.at, hl.until, 8, 8) : 0;
            const col = hl ? mixCss(C.line, hl.color, hk) : C.line;
            // BUY / SELL labels live under the cell (the day label steps aside); a second marker stacks below
            const mk = markers
              .filter((m) => m.day === i)
              .map((m) => ({ m, k: vis(f, m.at, m.until, 12, 10) * (m.dimAt !== undefined ? 1 - 0.7 * prog(f, m.dimAt, 12) : 1) }));
            const mkK = mk.reduce((a, q) => Math.max(a, q.k), 0);
            let row = 0;
            return (
              <div key={`c${i}`} style={{ position: "absolute", left: X(i) - cw / 2 + 10, top: base + 16, width: cw - 20, opacity: t, translate: `0px ${(1 - t) * 10}px` }}>
                <div style={{ height: 56, display: "flex", alignItems: "center", justifyContent: "center", background: hl ? mixCss(C.panel, alpha(hl.color, 0.16), hk) : C.panel, border: `2px solid ${col}`, clipPath: cut(10), ...MONO, fontSize: 32, color: C.text }}>
                  {p}
                </div>
                <div style={{ position: "relative", height: 24, marginTop: 6 }}>
                  <div style={{ position: "absolute", left: 0, top: 0, width: "100%", textAlign: "center", ...HEAD, fontSize: 18, letterSpacing: 3, color: C.dim, opacity: 1 - mkK }}>{dayLabel ? dayLabel(i) : `DAY ${i + 1}`}</div>
                  {mk.map((q, j) => {
                    if (q.k <= 0) return null;
                    const r = row++;
                    const buy = q.m.kind === "buy";
                    return (
                      <div key={j} style={{ position: "absolute", left: 0, top: r * 26 - 2, width: "100%", textAlign: "center", ...HEAD, fontSize: 22, letterSpacing: 3, color: buy ? C.cyan : C.mint, opacity: q.k, translate: `0px ${(1 - prog(f, q.m.at, 12, SOFT)) * 8}px` }}>
                        {buy ? "▲ " : "▼ "}
                        {q.m.label ?? (buy ? "BUY" : "SELL")}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        : null}
    </div>
  );
};

/* ======================================================================= *
 * HEAP TRAY — price tickets in a row, cheapest at the front (left).       *
 * offer = cyan, undo ticket = amber (notched). Items glide to new slots.  *
 * ======================================================================= */
export type TItem = {
  id: string;
  p: number;
  kind: "offer" | "ticket";
  in: number;
  out?: number;
  /** fly in from / out to these screen points (else drop in / lift out) */
  from?: [number, number];
  to?: [number, number];
  /** tie-break among equal prices (lower = nearer the front) */
  tie?: number;
};

const TICKET_NOTCH = (w: number, h: number) => {
  const r = 11;
  return `M 0 0 L ${w} 0 L ${w} ${h / 2 - r} A ${r} ${r} 0 0 0 ${w} ${h / 2 + r} L ${w} ${h} L 0 ${h} L 0 ${h / 2 + r} A ${r} ${r} 0 0 0 0 ${h / 2 - r} Z`;
};
const CUT_RECT = (w: number, h: number, c = 12) => `M 0 0 L ${w - c} 0 L ${w} ${c} L ${w} ${h} L ${c} ${h} L 0 ${h - c} Z`;

/** One price ticket (offer or undo ticket), drawn at (0,0) of its own box. */
export const TicketCard: React.FC<{ p: number; kind: "offer" | "ticket"; w: number; h: number; front?: number; flash?: number }> = ({ p, kind, w, h, front = 0, flash = 0 }) => {
  const col = kind === "offer" ? C.cyan : C.amber;
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <svg width={w + 2} height={h + 2} style={{ position: "absolute", left: -1, top: -1, overflow: "visible", filter: front > 0 ? `drop-shadow(0 0 ${14 * front}px ${alpha(C.red, 0.7 * front)})` : undefined }}>
        <g transform="translate(1, 1)">
          <path d={kind === "offer" ? CUT_RECT(w, h) : TICKET_NOTCH(w, h)} fill={mixCss(kind === "offer" ? C.panel2 : alpha(C.amber, 0.14), alpha(col, 0.35), flash)} stroke={mixCss(col, C.red, front * 0.85)} strokeWidth={3} />
          {kind === "ticket" ? <line x1={10} x2={w - 10} y1={30} y2={30} stroke={alpha(C.amber, 0.55)} strokeWidth={2} strokeDasharray="5 5" /> : null}
        </g>
      </svg>
      <div style={{ position: "absolute", left: 0, top: 6, width: w, textAlign: "center", ...HEAD, fontSize: 16, letterSpacing: 3, color: col }}>{kind === "offer" ? "OFFER" : "UNDO"}</div>
      <div style={{ position: "absolute", left: 0, top: 30, width: w, height: h - 30, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 42, color: kind === "offer" ? C.text : C.amber }}>{p}</div>
    </div>
  );
};

type TrayState = { times: number[]; slots: Map<string, number>[] };
const trayState = (items: TItem[], heapAt: number): TrayState => {
  const times = [...new Set([...items.flatMap((it) => (it.out !== undefined ? [it.in, it.out] : [it.in])), heapAt])].sort((a, b) => a - b);
  const slots = times.map((t) => {
    const live = items.filter((it) => it.in <= t && (it.out === undefined || it.out > t));
    if (t >= heapAt) live.sort((a, b) => a.p - b.p || (a.tie ?? 0) - (b.tie ?? 0) || a.in - b.in);
    else live.sort((a, b) => a.in - b.in);
    const m = new Map<string, number>();
    live.forEach((it, k) => m.set(it.id, k));
    return m;
  });
  return { times, slots };
};
const slotAt = (st: TrayState, id: string, f: number, dur = 14) => {
  let from = NaN;
  let to = NaN;
  let start = -1e9;
  for (let k = 0; k < st.times.length && st.times[k] <= f; k++) {
    const target = st.slots[k].get(id);
    if (target === undefined) continue;
    const cur = isNaN(to) ? target : mix(from, to, prog(st.times[k], start, dur, EASE_IN_OUT));
    from = cur;
    to = target;
    start = st.times[k];
  }
  return isNaN(to) ? NaN : mix(from, to, prog(f, start, dur, EASE_IN_OUT));
};

export const TRAY = { sw: 112, th: 104, gap: 16, pad: 22 };
/** frames for a ticket flight of `dist` px: 16 for short hops, up to 30 across the screen */
const flightDur = (dist: number) => Math.round(Math.min(30, Math.max(16, 12 + dist / 70)));
/** screen x of tray slot k (left edge of the ticket) */
export const traySlotX = (x: number, k: number) => x + TRAY.pad + k * (TRAY.sw + TRAY.gap);

export const Tray: React.FC<{
  x: number;
  y: number;
  items: TItem[];
  at: number;
  until?: number;
  slots: number;
  /** when the row becomes a min-heap: label + heap[0] frame appear and the tickets sort (default: from the start) */
  heapAt?: number;
  listLabel?: string;
  heapLabel?: string;
  opacity?: number;
  frontLabel?: boolean;
}> = ({ x, y, items, at, until, slots, heapAt, listLabel = "OPEN OFFERS", heapLabel = "MIN-HEAP · heapq", opacity = 1, frontLabel = true }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 14, 12) * opacity;
  if (o <= 0) return null;
  const hAt = heapAt ?? at - 1000;
  const st = trayState(items, hAt);
  const W = TRAY.pad * 2 + slots * (TRAY.sw + TRAY.gap) - TRAY.gap;
  const hk = prog(f, hAt, 12, SOFT);
  const sx = (s: number) => x + TRAY.pad + s * (TRAY.sw + TRAY.gap);
  return (
    <div style={{ ...FULL, opacity: o }}>
      <div style={{ position: "absolute", left: x, top: y - 18, width: W, height: TRAY.th + 36, background: alpha(C.bgDeep, 0.75), border: `2px solid ${C.line}`, clipPath: cut(16) }} />
      <div style={{ position: "absolute", left: x + 4, top: y - 58 }}>
        <Morph
          states={[
            { at: -1e6, text: <span style={{ ...HEAD, fontSize: 24, color: heapAt === undefined ? C.text : C.muted }}>{heapAt === undefined ? heapLabel : listLabel}</span> },
            ...(heapAt !== undefined ? [{ at: hAt, text: <span style={{ ...HEAD, fontSize: 24, color: C.text }}>{heapLabel}</span> }] : []),
          ]}
        />
      </div>
      {/* the front slot: heap[0] */}
      {hk > 0 ? (
        <>
          <div style={{ position: "absolute", left: sx(0) - 8, top: y - 8, width: TRAY.sw + 16, height: TRAY.th + 16, border: `3px solid ${alpha(C.red, 0.9 * hk)}`, clipPath: cut(14), opacity: hk }} />
          {frontLabel ? <div style={{ position: "absolute", left: sx(0) + TRAY.sw / 2, top: y + TRAY.th + 24, translate: "-50% 0px", opacity: hk, ...MONO, fontSize: 22, color: C.red }}>heap[0]</div> : null}
        </>
      ) : null}
      {items.map((it) => {
        if (f < it.in) return null;
        const gone = it.out !== undefined && f >= it.out;
        const s = gone ? slotAt(st, it.id, it.out as number) : slotAt(st, it.id, f);
        if (isNaN(s)) return null;
        let px = sx(s);
        let py = y;
        let op = 1;
        // enter (long flights take longer, so nothing streaks across the screen)
        if (it.from) {
          const t = prog(f, it.in, flightDur(Math.hypot(it.from[0] - TRAY.sw / 2 - px, it.from[1] - TRAY.th / 2 - py)), EASE_IN_OUT);
          px = mix(it.from[0] - TRAY.sw / 2, px, t);
          py = mix(it.from[1] - TRAY.th / 2, py, t);
          op = prog(f, it.in, 8, SOFT);
        } else {
          const t = prog(f, it.in, 14, SOFT);
          py -= (1 - t) * 44;
          op = prog(f, it.in, 10);
        }
        // exit
        if (gone) {
          if (it.to) {
            const d = flightDur(Math.hypot(it.to[0] - TRAY.sw / 2 - px, it.to[1] - TRAY.th / 2 - py));
            const t = prog(f, it.out as number, d, EASE_IN_OUT);
            px = mix(px, it.to[0] - TRAY.sw / 2, t);
            py = mix(py, it.to[1] - TRAY.th / 2, t);
            op *= 1 - prog(f, (it.out as number) + d - 4, 8);
          } else {
            const t = prog(f, it.out as number, 18, EASE_IN_OUT);
            py -= t * 56;
            op *= 1 - prog(f, it.out as number, 14);
          }
          if (op <= 0) return null;
        }
        // the red heap[0] outline fades off a popped ticket instead of vanishing in one frame
        const front = hk * clamp01(1 - Math.abs(s)) * (gone ? 1 - prog(f, it.out as number, 10, EASE_IN_OUT) : 1);
        const flash = gone ? 0.8 * prog(f, it.out as number, 12, SOFT) : 0;
        return (
          <div key={it.id} style={{ position: "absolute", left: px, top: py, opacity: op, zIndex: gone ? 2 : 1 }}>
            <TicketCard p={it.p} kind={it.kind} w={TRAY.sw} h={TRAY.th} front={front} flash={flash} />
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * EVENT TAPE — offers (cyan) and customers (mint), processed left→right.  *
 * ======================================================================= */
export type Ev = { kind: "offer" | "customer"; p: number };
export const TAPE = { cw: 190, ch: 124, gap: 22 };
export const tapeCX = (x: number, i: number, cw = TAPE.cw, gap = TAPE.gap) => x + i * (cw + gap) + cw / 2;

export const Tape: React.FC<{
  x: number;
  y: number;
  events: Ev[];
  at: number;
  until?: number;
  cw?: number;
  gap?: number;
  stagger?: number;
  opacity?: number;
  cursor?: { i: number; at: number }[];
  cursorUntil?: number;
  done?: { i: number; at: number }[];
  notes?: { i: number; at: number; until?: number; text: string; color: string }[];
  glow?: { kind: "offer" | "customer"; at: number; until?: number }[];
  skip?: { i: number; at: number; until?: number }[];
  focus?: { i: number; at: number; until?: number; color: string }[];
}> = ({ x, y, events, at, until, cw = TAPE.cw, gap = TAPE.gap, stagger = 5, opacity = 1, cursor = [], cursorUntil, done = [], notes = [], glow = [], skip = [], focus = [] }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 12) * opacity;
  if (o <= 0) return null;
  const ch = TAPE.ch;
  const cx = (i: number) => x + i * (cw + gap);
  const curO = cursor.length ? prog(f, cursor[0].at, 10) * (cursorUntil !== undefined ? 1 - prog(f, cursorUntil, 10, EASE_IN_OUT) : 1) : 0;
  const curX = cursor.length ? glide(f, cursor.map((c) => ({ at: c.at, v: cx(c.i) })), 12) : 0;
  return (
    <div style={{ ...FULL, opacity: o }}>
      {events.map((e, i) => {
        const t = prog(f, at + i * stagger, 12, SOFT);
        if (t <= 0) return null;
        const offer = e.kind === "offer";
        const col = offer ? C.cyan : C.mint;
        const g = glow.filter((q) => q.kind === e.kind).reduce((m, q) => Math.max(m, vis(f, q.at, q.until, 10, 10)), 0);
        const d = done.filter((q) => q.i === i).reduce((m, q) => Math.max(m, prog(f, q.at, 12)), 0);
        const sk = skip.filter((q) => q.i === i).reduce((m, q) => Math.max(m, vis(f, q.at, q.until, 12, 10)), 0);
        const fc = focus.filter((q) => q.i === i).map((q) => ({ k: vis(f, q.at, q.until, 10, 10), c: q.color })).find((q) => q.k > 0);
        const border = fc ? mixCss(alpha(col, 0.55 + 0.45 * g), fc.c, fc.k) : alpha(col, 0.55 + 0.45 * g);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: cx(i),
              top: y,
              width: cw,
              height: ch,
              opacity: t * (1 - 0.5 * d) * (1 - 0.45 * sk),
              translate: `0px ${(1 - t) * 18}px`,
              background: mixCss(C.panel, alpha(col, 0.16), g),
              border: `3px solid ${border}`,
              clipPath: cut(14),
              boxSizing: "border-box",
              boxShadow: g > 0 ? `0 0 ${24 * g}px ${alpha(col, 0.35)}` : undefined,
            }}
          >
            <div style={{ position: "absolute", left: 0, top: 10, width: cw - 6, textAlign: "center", ...HEAD, fontSize: 21, letterSpacing: 3, color: col }}>{offer ? "OFFER" : "CUSTOMER"}</div>
            <div style={{ position: "absolute", left: 0, top: 36, width: cw - 6, textAlign: "center", fontFamily: FONT.display, fontSize: 78, lineHeight: 1, color: sk > 0 ? mixCss(C.text, C.dim, sk) : C.text }}>
              {offer ? "" : <span style={{ fontSize: 34, color: C.muted, marginRight: 8, verticalAlign: "middle" }}>PAYS</span>}
              {e.p}
            </div>
          </div>
        );
      })}
      {skip.map((q, k) => {
        const t = vis(f, q.at, q.until, 12, 10);
        if (t <= 0) return null;
        return (
          <div key={`sk${k}`} style={{ position: "absolute", left: cx(q.i) + cw / 2, top: y + ch / 2 - 22, translate: "-50% 0px", rotate: "-8deg", opacity: t, scale: String(1.3 - 0.3 * t), ...HEAD, fontSize: 30, letterSpacing: 4, padding: "6px 14px 2px", color: C.muted, border: `3px solid ${C.muted}`, background: alpha(C.bg, 0.85) }}>
            SKIPPED
          </div>
        );
      })}
      {curO > 0 ? <div style={{ position: "absolute", left: curX - 8, top: y - 8, width: cw + 16, height: ch + 16, border: `4px solid ${C.red}`, clipPath: cut(16), opacity: curO, boxShadow: `0 0 24px ${alpha(C.red, 0.5)}` }} /> : null}
      {notes.map((n, k) => {
        const t = vis(f, n.at, n.until, 10, 10);
        if (t <= 0) return null;
        return (
          <div key={`n${k}`} style={{ position: "absolute", left: cx(n.i) + cw / 2, top: y + ch + 14, translate: `-50% ${(1 - t) * 10}px`, opacity: t, ...MONO, fontSize: 28, color: n.color }}>
            {n.text}
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * PROFIT counter + the NO-OP pin card                                     *
 * ======================================================================= */
export const fmtSigned = (v: number) => (v < 0 ? `−${Math.abs(v)}` : `${v}`);

export const Profit: React.FC<{ x: number; y: number; at: number; until?: number; states: { at: number; v: number }[]; label?: string; size?: number; opacity?: number }> = ({
  x,
  y,
  at,
  until,
  states,
  label = "PROFIT",
  size = 120,
  opacity = 1,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10) * opacity;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>
      <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>{label}</div>
      <Morph
        dur={9}
        dy={12}
        states={states.map((s) => ({
          at: s.at,
          text: <div style={{ fontFamily: FONT.display, fontSize: size, lineHeight: 1, color: s.v < 0 ? C.red : C.mint, textShadow: `0 0 26px ${alpha(s.v < 0 ? C.red : C.mint, 0.35)}` }}>{fmtSigned(s.v)}</div>,
        }))}
      />
    </div>
  );
};

/** The NO-OP card, pinned to the wall in rung 2 and brought back later. */
export const NoOpPin: React.FC<{ x: number; y: number; at: number; until?: number; w?: number; glowAt?: number }> = ({ x, y, at, until, w = 520, glowAt }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 16, SOFT);
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const g = glowAt !== undefined ? prog(f, glowAt, 10) * (0.6 + 0.4 * pulse(f - glowAt, 30)) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, rotate: `${mix(-7, -2, t)}deg`, translate: `0px ${(1 - t) * -30}px` }}>
      <div style={{ padding: "26px 28px 20px", background: mixCss(alpha(C.amber, 0.1), alpha(C.amber, 0.2), g), border: `3px solid ${C.amber}`, clipPath: cut(16), boxShadow: `0 0 ${18 + 24 * g}px ${alpha(C.amber, 0.25 + 0.3 * g)}` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontFamily: FONT.display, fontSize: 60, lineHeight: 1, color: C.amber }}>NO-OP</span>
          <span style={{ ...HEAD, fontSize: 22, color: C.muted }}>PINNED · RUNG 2</span>
        </div>
        <div style={{ ...MONO, fontSize: 28, color: C.text, marginTop: 10 }}>
          sell at p, buy back at p
        </div>
        <div style={{ ...MONO, fontSize: 28, color: C.amber, marginTop: 4 }}>= nothing changed</div>
      </div>
      {/* the pin */}
      <svg width={60} height={60} style={{ position: "absolute", left: w / 2 - 30, top: -26 }}>
        <circle cx={30} cy={30} r={15} fill={C.red} stroke={C.redDeep} strokeWidth={3} />
        <circle cx={25} cy={25} r={5} fill={alpha("#ffffff", 0.6)} />
      </svg>
    </div>
  );
};
