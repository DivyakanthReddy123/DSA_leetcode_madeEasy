import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, glide, HEAD, MONO, SOFT, vis } from "./kit";

/* ======================================================================= *
 * THE WEIGHTED ROAD — weighted graphs for ep15 (copied from ep14's       *
 * graph.tsx: episode folders never import each other).                 *
 * A node id is its label as a string; an edge "a>b" is the directed edge  *
 * a -> b (arrow head at b; head: false draws a plain link), its label is  *
 * its travel time. Colours keep the series' meaning:                      *
 *   red = in focus / broken, amber = being relaxed / waiting in the heap, *
 *   mint = finished / correct.                                            *
 * ======================================================================= */
export type XY = [number, number];
export type PosMap = Record<string, XY>;
/** node positions over time: each key glides in over `dur` frames (EASE_IN_OUT) */
export type PosKey = { at: number; pos: PosMap; dur?: number };

export const posAt = (f: number, keys: PosKey[], id: string): XY => {
  const first = keys.find((k) => k.pos[id]);
  if (!first) return [0, 0];
  let from: XY = first.pos[id];
  let to: XY = first.pos[id];
  let start = -1e9;
  let dur = 20;
  for (const k of keys) {
    if (k.at > f) break;
    const p = k.pos[id];
    if (!p) continue;
    const t0 = prog(k.at, start, dur, EASE_IN_OUT);
    from = [mix(from[0], to[0], t0), mix(from[1], to[1], t0)];
    to = p;
    start = k.at;
    dur = k.dur ?? 20;
  }
  const t = prog(f, start, dur, EASE_IN_OUT);
  return [mix(from[0], to[0], t), mix(from[1], to[1], t)];
};

export type NodeSpec = { id: string; label?: React.ReactNode; at: number; until?: number; pill?: { w: number; h: number }; size?: number };
/** a colour role on some nodes from `at` (until `until`); a later entry blends over an earlier one.
 *  fill: how much of the colour tints the inside; bg: a solid fill instead (DFS grey / black); ink: label colour */
export type NodeFx = { at: number; until?: number; ids: string[]; color: string; fill?: number; bg?: string; ink?: string; din?: number };
export type EdgeSpec = {
  a: string;
  b: string;
  at: number;
  until?: number;
  bend?: number;
  bends?: { at: number; v: number }[];
  dashed?: boolean;
  width?: number;
  color?: string;
  draw?: number;
  /** arrow head at b (default true); false = an undirected link */
  head?: boolean;
  /** a label riding on the middle of the edge (cost, input order …) */
  label?: React.ReactNode;
  labelAt?: number;
  labelUntil?: number;
};
export type EdgeFx = { at: number; until?: number; keys: string[]; color: string; width?: number };
export type EdgeDim = { at: number; until?: number; keys: string[]; amount?: number };
export type EdgePulse = { key: string; at: number; dur?: number; color?: string; /** dot radius (default 9) */ r?: number };
export type NodeBurst = { id: string; at: number; color: string; dur?: number; size?: number };
export type BadgeSpec = { id: string; states: { at: number; v: number | string | null }[] };
export type NodeNote = { id: string; at: number; until?: number; text: React.ReactNode; dx?: number; dy?: number; center?: boolean };
export type NodeRing = { id: string; at: number; until?: number; color: string };
export const ek = (a: string | number, b: string | number) => `${a}>${b}`;

const fxw = (f: number, at: number, until: number | undefined, din = 8, dout = 8) => prog(f, at, din, SOFT) * (until !== undefined ? 1 - prog(f, until, dout, EASE_IN_OUT) : 1);

const norm = (x: number, y: number): XY => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};

export const DagView: React.FC<{
  nodes: NodeSpec[];
  pos: PosMap | PosKey[];
  r?: number;
  edges?: EdgeSpec[];
  nodeFx?: NodeFx[];
  edgeFx?: EdgeFx[];
  dims?: EdgeDim[];
  pulses?: EdgePulse[];
  badges?: BadgeSpec[];
  notes?: NodeNote[];
  rings?: NodeRing[];
  /** ripples that grow out of a node and fade */
  bursts?: NodeBurst[];
  cursor?: { at: number; id: string }[];
  cursorUntil?: number;
  cursorColor?: string;
  at?: number;
  until?: number;
  fontSize?: number;
  /** arrow-head size */
  head?: number;
  badgeR?: number;
}> = ({ nodes, pos, r = 42, edges = [], nodeFx = [], edgeFx = [], dims = [], pulses = [], badges = [], notes = [], rings = [], bursts = [], cursor, cursorUntil, cursorColor = C.red, at = -1e6, until, fontSize, head = 15, badgeR = 19 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const keys: PosKey[] = Array.isArray(pos) ? pos : [{ at: -1e6, pos }];
  const P = (id: string) => posAt(f, keys, id);
  const byId: Record<string, NodeSpec> = {};
  nodes.forEach((n) => (byId[n.id] = n));
  /** distance from a node's centre to its outline in direction (sx, sy) */
  const rim = (id: string, s: XY) => {
    const n = byId[id];
    if (!n?.pill) return r + 3;
    const hw = n.pill.w / 2 + 3;
    const hh = n.pill.h / 2 + 3;
    return Math.min(hw / Math.max(1e-6, Math.abs(s[0])), hh / Math.max(1e-6, Math.abs(s[1])));
  };
  const geom = (e: EdgeSpec) => {
    const A = P(e.a);
    const B = P(e.b);
    const [ux, uy] = norm(B[0] - A[0], B[1] - A[1]);
    const bend = e.bends ? glide(f, e.bends, 20) : e.bend ?? 0;
    const cx = (A[0] + B[0]) / 2 - uy * bend;
    const cy = (A[1] + B[1]) / 2 + ux * bend;
    const s1 = norm(cx - A[0], cy - A[1]);
    const s2 = norm(B[0] - cx, B[1] - cy);
    const ra = rim(e.a, s1);
    const rb = rim(e.b, s2) + (e.head === false ? 0 : head * 0.15);
    const p1: XY = [A[0] + s1[0] * ra, A[1] + s1[1] * ra];
    const p2: XY = [B[0] - s2[0] * rb, B[1] - s2[1] * rb];
    return { p1, p2, c: [cx, cy] as XY, dir: s2 };
  };
  const nodeOp = (id: string) => {
    const n = byId[id];
    if (!n) return 0;
    return prog(f, n.at, 12, SOFT) * (n.until !== undefined ? 1 - prog(f, n.until, 10, EASE_IN_OUT) : 1);
  };
  const roleN = (id: string) => {
    let col: string | null = null;
    let on = 0;
    let fill = 0;
    let bg: string | null = null;
    let bgT = 0;
    let ink: string | null = null;
    let inkT = 0;
    for (const e of nodeFx) {
      if (f < e.at || !e.ids.includes(id)) continue;
      const w = fxw(f, e.at, e.until, e.din ?? 8);
      if (w <= 0) continue;
      col = col ? mixCss(col, e.color, w) : e.color;
      on = Math.max(on, w);
      fill = Math.max(fill, w * (e.fill ?? 0.35));
      if (e.bg) {
        bg = bg ? mixCss(bg, e.bg, w) : e.bg;
        bgT = Math.max(bgT, w);
      }
      if (e.ink) {
        ink = ink ? mixCss(ink, e.ink, w) : e.ink;
        inkT = Math.max(inkT, w);
      }
    }
    return { col, on, fill, bg, bgT, ink, inkT };
  };
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {edges.map((e, i) => {
          const key = ek(e.a, e.b);
          const t = prog(f, e.at, e.draw ?? 14, EASE_IN_OUT);
          const out = e.until !== undefined ? prog(f, e.until, 10, EASE_IN_OUT) : 0;
          const ends = Math.min(nodeOp(e.a), nodeOp(e.b));
          if (t <= 0 || out >= 1 || ends <= 0) return null;
          const { p1, p2, c, dir } = geom(e);
          let col = e.color ?? alpha(C.text, 0.5);
          let wid = e.width ?? 4;
          let glow = 0;
          for (const fx of edgeFx) {
            if (f < fx.at || !fx.keys.includes(key)) continue;
            const w = fxw(f, fx.at, fx.until);
            if (w <= 0) continue;
            col = mixCss(col, fx.color, w);
            wid = mix(wid, fx.width ?? wid + 1, w);
            glow = Math.max(glow, w);
          }
          let dimT = 0;
          for (const d of dims) {
            if (f < d.at || !d.keys.includes(key)) continue;
            dimT = Math.max(dimT, (d.amount ?? 0.78) * fxw(f, d.at, d.until, 10));
          }
          const op = (1 - out) * ends * (1 - dimT);
          const d = `M ${p1[0]} ${p1[1]} Q ${c[0]} ${c[1]} ${p2[0]} ${p2[1]}`;
          const ang = Math.atan2(dir[1], dir[0]);
          const hs = head;
          const tipX = p2[0] + dir[0] * hs * 0.15;
          const tipY = p2[1] + dir[1] * hs * 0.15;
          return (
            <g key={i} opacity={op} style={glow > 0 ? { filter: `drop-shadow(0 0 ${7 * glow}px ${alpha(col.startsWith("#") ? col : C.text, 0.6)})` } : undefined}>
              {e.dashed ? (
                <path d={d} stroke={col} strokeWidth={wid} fill="none" strokeLinecap="round" strokeDasharray="10 9" opacity={t} />
              ) : (
                <path d={d} pathLength={1} stroke={col} strokeWidth={wid} fill="none" strokeLinecap="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
              )}
              {t > 0.85 && e.head !== false ? (
                <path
                  d={`M ${tipX} ${tipY} L ${tipX - hs * Math.cos(ang - 0.42)} ${tipY - hs * Math.sin(ang - 0.42)} L ${tipX - hs * Math.cos(ang + 0.42)} ${tipY - hs * Math.sin(ang + 0.42)} Z`}
                  fill={col}
                  opacity={prog(f, e.at + (e.draw ?? 14) * 0.85, 5, SOFT)}
                />
              ) : null}
            </g>
          );
        })}
      </svg>
      {edges.map((e, i) => {
        if (e.label === undefined || e.label === null) return null;
        const t = prog(f, e.labelAt ?? e.at + (e.draw ?? 14) * 0.6, 10, SOFT);
        const out = Math.max(e.until !== undefined ? prog(f, e.until, 10, EASE_IN_OUT) : 0, e.labelUntil !== undefined ? prog(f, e.labelUntil, 10, EASE_IN_OUT) : 0);
        const ends = Math.min(nodeOp(e.a), nodeOp(e.b));
        if (t <= 0 || out >= 1 || ends <= 0) return null;
        const { p1, p2, c } = geom(e);
        const lx = 0.25 * p1[0] + 0.5 * c[0] + 0.25 * p2[0];
        const ly = 0.25 * p1[1] + 0.5 * c[1] + 0.25 * p2[1];
        return (
          <div key={`l${i}`} style={{ position: "absolute", left: lx, top: ly, translate: "-50% -50%", opacity: t * (1 - out) * ends, scale: String(0.8 + 0.2 * t), whiteSpace: "nowrap" }}>
            {e.label}
          </div>
        );
      })}
      {bursts.map((b, i) => {
        // a ripple: a translucent disk and a ring that grow from the node and fade (a node coming off, a signal leaving)
        const dur = b.dur ?? 26;
        if (f < b.at || f > b.at + dur) return null;
        const t = (f - b.at) / dur;
        const [x, y] = P(b.id);
        const rr = r * (1 + (b.size ?? 1.8) * EASE_IN_OUT(t));
        const o = (1 - t) * nodeOp(b.id);
        return (
          <div key={`b${i}`} style={{ position: "absolute", left: x - rr, top: y - rr, width: 2 * rr, height: 2 * rr, borderRadius: "50%", background: alpha(b.color, 0.22 * o), border: `5px solid ${alpha(b.color, 0.85 * o)}`, boxSizing: "border-box" }} />
        );
      })}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {pulses.map((p, i) => {
          const e = edges.find((x) => ek(x.a, x.b) === p.key);
          if (!e) return null;
          const dur = p.dur ?? 14;
          if (f < p.at || f > p.at + dur + 6) return null;
          const s = prog(f, p.at, dur, EASE_IN_OUT);
          const { p1, p2, c } = geom(e);
          const q = 1 - s;
          const x = q * q * p1[0] + 2 * q * s * c[0] + s * s * p2[0];
          const y = q * q * p1[1] + 2 * q * s * c[1] + s * s * p2[1];
          const po = prog(f, p.at, 6, EASE_IN_OUT) * (1 - prog(f, p.at + dur, 6, EASE_IN_OUT));
          const col = p.color ?? C.amber;
          return <circle key={`p${i}`} cx={x} cy={y} r={p.r ?? 9} fill={col} opacity={po} style={{ filter: `drop-shadow(0 0 ${8 + ((p.r ?? 9) - 9)}px ${alpha(col, 0.9)})` }} />;
        })}
      </svg>
      {rings.map((rg, i) => {
        const t = fxw(f, rg.at, rg.until, 10, 10);
        if (t <= 0) return null;
        const [x, y] = P(rg.id);
        const n = byId[rg.id];
        const w = (n?.pill ? n.pill.w : 2 * r) + 24 + 6 * pulse(f, 30);
        const h = (n?.pill ? n.pill.h : 2 * r) + 24 + 6 * pulse(f, 30);
        return <div key={`r${i}`} style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: n?.pill ? 16 : "50%", border: `4px solid ${rg.color}`, opacity: t * nodeOp(rg.id), boxShadow: `0 0 18px ${alpha(rg.color, 0.5)}`, boxSizing: "border-box" }} />;
      })}
      {nodes.map((n) => {
        const t = nodeOp(n.id);
        if (t <= 0) return null;
        const [x, y] = P(n.id);
        const { col, on, fill, bg, bgT, ink, inkT } = roleN(n.id);
        const w = n.pill ? n.pill.w : 2 * r;
        const h = n.pill ? n.pill.h : 2 * r;
        let back = on > 0 && col ? mixCss(C.panel2, mixCss(C.panel2, col, 0.34), fill / Math.max(0.01, on) * on) : C.panel2;
        if (bg) back = mixCss(back, bg, bgT);
        const border = on > 0 && col ? mixCss(alpha(C.text, 0.35), col, on) : alpha(C.text, 0.35);
        const txt = ink ? mixCss(C.text, ink, inkT) : C.text;
        return (
          <div
            key={n.id}
            style={{
              position: "absolute",
              left: x - w / 2,
              top: y - h / 2,
              width: w,
              height: h,
              borderRadius: n.pill ? 14 : "50%",
              background: back,
              border: `3px solid ${border}`,
              boxShadow: on > 0 && col ? `0 0 ${18 * on}px ${alpha(col, 0.4 * on)}` : `0 6px 14px ${alpha("#000000", 0.3)}`,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: n.pill ? FONT.head : FONT.display,
              fontWeight: n.pill ? 700 : 400,
              letterSpacing: n.pill ? 2 : 0,
              fontSize: n.size ?? fontSize ?? (n.pill ? 26 : r * 1.12),
              lineHeight: 1,
              paddingTop: n.pill ? 0 : Math.round(r * 0.1),
              color: txt,
              opacity: t,
              scale: String(0.7 + 0.3 * t),
              whiteSpace: "nowrap",
            }}
          >
            {n.label ?? n.id}
          </div>
        );
      })}
      {badges.map((b) => {
        const nt = nodeOp(b.id);
        if (nt <= 0) return null;
        const [x, y] = P(b.id);
        const bx = x + r * 0.74;
        const by = y - r * 0.74;
        return b.states.map((s, k) => {
          const next = b.states[k + 1];
          if (f < s.at || s.v === null) return null;
          const tin = prog(f, s.at, 8, SOFT);
          const tout = next ? prog(f, next.at, 8, EASE_IN_OUT) : 0;
          const op = tin * (1 - tout) * nt;
          if (op <= 0) return null;
          const zero = s.v === 0 || s.v === "0";
          const bc = zero ? C.mint : C.amber;
          return (
            <div
              key={`${b.id}-${k}`}
              style={{
                position: "absolute",
                left: bx - badgeR,
                top: by - badgeR,
                width: 2 * badgeR,
                height: 2 * badgeR,
                borderRadius: badgeR,
                background: zero ? C.mint : C.bgDeep,
                border: `3px solid ${bc}`,
                color: zero ? C.bg : C.amber,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                ...MONO,
                fontSize: Math.round(badgeR * 1.15),
                lineHeight: 1,
                boxSizing: "border-box",
                opacity: op,
                scale: String(0.6 + 0.4 * tin + 0.12 * Math.sin(Math.PI * tin)),
                boxShadow: `0 0 10px ${alpha(bc, 0.45)}`,
              }}
            >
              {s.v}
            </div>
          );
        });
      })}
      {notes.map((nt, k) => {
        const t = fxw(f, nt.at, nt.until, 10, 8) * nodeOp(nt.id);
        if (t <= 0) return null;
        const [x, y] = P(nt.id);
        return (
          <div key={`n${k}`} style={{ position: "absolute", left: x + (nt.dx ?? 0), top: y + (nt.dy ?? r + 14), translate: nt.center === false ? `0px ${(1 - t) * 8}px` : `-50% ${(1 - t) * 8}px`, opacity: t, whiteSpace: "nowrap" }}>
            {nt.text}
          </div>
        );
      })}
      {cursor && cursor.length && f >= cursor[0].at
        ? (() => {
            // a ring that glides between nodes (12-frame in-out glide from wherever it is)
            let from = P(cursor[0].id);
            let to = from;
            let start = cursor[0].at;
            for (const c of cursor) {
              if (c.at > f) break;
              const t0 = prog(c.at, start, 12, EASE_IN_OUT);
              from = [mix(from[0], to[0], t0), mix(from[1], to[1], t0)];
              to = P(c.id);
              start = c.at;
            }
            const t = prog(f, start, 12, EASE_IN_OUT);
            const x = mix(from[0], to[0], t);
            const y = mix(from[1], to[1], t);
            const co = prog(f, cursor[0].at, 8, SOFT) * (cursorUntil !== undefined ? 1 - prog(f, cursorUntil, 8, EASE_IN_OUT) : 1);
            const s = 2 * r + 30;
            return <div style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: "50%", border: `5px solid ${cursorColor}`, boxShadow: `0 0 20px ${alpha(cursorColor, 0.6)}`, opacity: co, boxSizing: "border-box" }} />;
          })()
        : null}
    </div>
  );
};

/* ======================================================================= *
 * STRIP — a queue of chips; each chip has an id and glides between slots  *
 * as the states change (push: slides in from the right; pop: lifts out)   *
 * (copied from ep12's grid.tsx: episode folders never import each other)  *
 * ======================================================================= */
export type StripState = { at: number; ids: string[] };
export const Strip: React.FC<{
  x: number;
  y: number;
  states: StripState[];
  label: (id: string) => React.ReactNode;
  colorOf?: (id: string, f: number) => string;
  at: number;
  until?: number;
  chipW?: number;
  chipH?: number;
  gap?: number;
  title?: React.ReactNode;
  fontSize?: number;
  slots?: number;
  emptyText?: string;
}> = ({ x, y, states, label, colorOf, at, until, chipW = 84, chipH = 58, gap = 12, title, fontSize = 30, slots = 4, emptyText = "EMPTY" }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const allIds = Array.from(new Set(states.flatMap((s) => s.ids)));
  const slotX = (i: number) => x + 20 + i * (chipW + gap);
  const boxW = 40 + slots * chipW + (slots - 1) * gap;
  let si = -1;
  states.forEach((s, i) => {
    if (s.at <= f) si = i;
  });
  const cur = si >= 0 ? states[si] : null;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {title ? <div style={{ position: "absolute", left: x, top: y - 38, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      <div style={{ position: "absolute", left: x, top: y, width: boxW, height: chipH + 24, border: `2px solid ${alpha(C.text, 0.18)}`, borderLeft: `2px dashed ${alpha(C.text, 0.3)}`, borderRight: `2px dashed ${alpha(C.text, 0.3)}`, clipPath: cut(12), boxSizing: "border-box", background: alpha(C.bgDeep, 0.5) }} />
      {cur && cur.ids.length === 0 ? (
        <div style={{ position: "absolute", left: x + 26, top: y + 12 + chipH / 2 - 13, ...HEAD, fontSize: 24, letterSpacing: 4, color: C.dim, opacity: prog(f, cur.at + 4, 8, SOFT) }}>{emptyText}</div>
      ) : null}
      {allIds.map((id) => {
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
          if (leaveAt !== null) {
            leaveAt = null;
            enterAt = s.at;
            pos = i;
            from = i;
            start = s.at;
            lastSlot = i;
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
        const tout = leaveAt !== null ? prog(f, leaveAt, 10, EASE_IN_OUT) : 0;
        const op = tin * (1 - tout);
        if (op <= 0) return null;
        const col = colorOf ? colorOf(id, f) : C.amber;
        return (
          <div
            key={id}
            style={{
              position: "absolute",
              left: slotX(p),
              top: y + 12,
              width: chipW,
              height: chipH,
              opacity: op,
              translate: `${(1 - tin) * 30}px ${-tout * 34}px`,
              background: mixCss(C.panelSolid, alpha(col, 0.2), 0.8),
              border: `2px solid ${col}`,
              clipPath: cut(8),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT.display,
              fontSize,
              lineHeight: 1,
              paddingTop: 4,
              color: C.text,
              boxShadow: `0 0 12px ${alpha(col, 0.3)}`,
            }}
          >
            {label(id)}
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * ORDER ROW — n slots that fill left to right as courses are taken        *
 * ======================================================================= */
export const OrderRow: React.FC<{
  x: number;
  y: number;
  n: number;
  items: { at: number; v: React.ReactNode; color?: string }[];
  at: number;
  until?: number;
  slotW?: number;
  slotH?: number;
  gap?: number;
  title?: React.ReactNode;
  fontSize?: number;
  /** pulse a slot (by index) at given frames */
  flash?: { at: number; i: number; color?: string }[];
  emptySlots?: boolean;
}> = ({ x, y, n, items, at, until, slotW = 74, slotH = 70, gap = 10, title, fontSize = 40, flash = [], emptySlots = true }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {title ? <div style={{ position: "absolute", left: x, top: y - 38, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      {emptySlots
        ? Array.from({ length: n }, (_, i) => (
            <div key={`s${i}`} style={{ position: "absolute", left: x + i * (slotW + gap), top: y, width: slotW, height: slotH, border: `2px dashed ${alpha(C.text, 0.2)}`, clipPath: cut(8), boxSizing: "border-box" }} />
          ))
        : null}
      {items.map((it, i) => {
        const t = prog(f, it.at, 10, SOFT);
        if (t <= 0 || i >= n) return null;
        const col = it.color ?? C.mint;
        const fl = flash.filter((q) => q.i === i && f >= q.at).pop();
        const ft = fl ? prog(f, fl.at, 6, SOFT) * (1 - prog(f, fl.at + 10, 12, EASE_IN_OUT)) : 0;
        const fc = fl?.color ?? C.text;
        return (
          <div
            key={`i${i}`}
            style={{
              position: "absolute",
              left: x + i * (slotW + gap),
              top: y,
              width: slotW,
              height: slotH,
              opacity: t,
              translate: `0px ${(1 - t) * -22}px`,
              scale: String(1 + 0.12 * ft),
              background: mixCss(C.panelSolid, alpha(col, 0.22), 0.85),
              border: `3px solid ${mixCss(col, fc, ft)}`,
              boxShadow: `0 0 ${10 + 16 * ft}px ${alpha(col, 0.35 + 0.3 * ft)}`,
              clipPath: cut(8),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT.display,
              fontSize,
              lineHeight: 1,
              paddingTop: 5,
              color: C.text,
            }}
          >
            {it.v}
          </div>
        );
      })}
    </div>
  );
};
