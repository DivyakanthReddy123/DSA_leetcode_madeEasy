import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, mix, mixColor, prog, pulse } from "../../lib/anim";
import type { TreeLayout, TreeSpec } from "../../components/Tree";

/* ===================================================================== *
 *  Small shared bits for EP02                                            *
 * ===================================================================== */
export type XY = { x: number; y: number };

/** fib values used for return pills */
export const FIBV: Record<number, number> = { 0: 0, 1: 1, 2: 1, 3: 2, 4: 3, 5: 5, 6: 8, 7: 13 };
/** "fib(4)" -> 4 */
export const nOf = (label: string) => Number(label.replace(/\D/g, ""));

/** Hex colours (mixColor needs hex) for node states. */
export const NODE_IDLE = mixColor(C.bg, C.text, 0.72);
export const NODE_GHOST = mixColor(C.bg, C.text, 0.2);
export const EDGE_IDLE = mixColor(C.bg, C.text, 0.42);
export const EDGE_GHOST = mixColor(C.bg, C.text, 0.16);
export const VISITED = mixColor(NODE_IDLE, C.red, 0.45);

/** Full-frame layer with fade in/out (frame-driven). */
export const Layer: React.FC<{ at?: number; until?: number; fade?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  at = 0,
  until,
  fade = 12,
  children,
  style,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const tIn = prog(f, at, fade);
  const tOut = until !== undefined ? prog(f, until, fade) : 0;
  if (tOut >= 1) return null;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: tIn * (1 - tOut), ...style }}>{children}</div>
  );
};

/** Single-line absolutely-positioned text with a slide-up entrance. */
export const Txt: React.FC<{
  x: number;
  y: number;
  at: number;
  until?: number;
  w?: number;
  align?: "left" | "center" | "right";
  size?: number;
  color?: string;
  font?: string;
  weight?: number;
  ls?: number;
  dy?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ x, y, at, until, w = 1200, align = "left", size = 30, color = C.text, font = FONT.head, weight = 700, ls = 0, dy = 14, children, style }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 12);
  const out = until !== undefined ? prog(f, until, 10) : 0;
  if (out >= 1) return null;
  const left = align === "left" ? x : align === "center" ? x - w / 2 : x - w;
  return (
    <div
      style={{
        position: "absolute",
        left,
        top: y,
        width: w,
        textAlign: align,
        fontFamily: font,
        fontWeight: weight,
        fontSize: size,
        letterSpacing: ls,
        lineHeight: 1.1,
        color,
        whiteSpace: "nowrap",
        opacity: t * (1 - out),
        translate: `0px ${(1 - t) * dy}px`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A math variable (Bebas has no lowercase — b, d, n must stay lowercase). */
export const V: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color }) => (
  <span style={{ fontFamily: FONT.body, fontStyle: "italic", fontWeight: 600, color, letterSpacing: 0 }}>{children}</span>
);

/** base^exp with a raised exponent (no reliance on unicode superscripts). */
export const Pow: React.FC<{ b: React.ReactNode; e: React.ReactNode; eColor?: string; scale?: number }> = ({ b, e, eColor, scale = 0.55 }) => (
  <span style={{ whiteSpace: "nowrap" }}>
    {b}
    <span style={{ display: "inline-block", fontSize: `${scale}em`, translate: "0.04em -0.62em", marginRight: "0.12em", color: eColor }}>{e}</span>
  </span>
);

/* ===================================================================== *
 *  FibTreeView — local tree renderer                                     *
 *  (shared Tree has no position morphing and puts values/badges where    *
 *   edges run; this one draws edges from the parent's bottom corners so  *
 *   a value pill can sit on the bottom border, badges sit top-right)     *
 * ===================================================================== */
export type NodeState = { at: number; color: string; tint?: number; dim?: boolean };
export type ValuePill = { at: number; text: string; color?: string; until?: number };
export type NodeBadge = { at: number; text: string; color: string; until?: number };

type Res = { color: string; tint: number; dim: number };
const resolve = (list: NodeState[] | undefined, f: number, base: Res): Res => {
  if (!list || list.length === 0) return base;
  const s = [...list].sort((a, b) => a.at - b.at);
  let i = -1;
  for (let k = 0; k < s.length; k++) if (s[k].at <= f) i = k;
  if (i < 0) return base;
  const prev: Res = i > 0 ? { color: s[i - 1].color, tint: s[i - 1].tint ?? 0, dim: s[i - 1].dim ? 1 : 0 } : base;
  const cur = s[i];
  const t = prog(f, cur.at, 8);
  return { color: mixColor(prev.color, cur.color, t), tint: mix(prev.tint, cur.tint ?? 0, t), dim: mix(prev.dim, cur.dim ? 1 : 0, t) };
};

export const FibTreeView: React.FC<{
  layout: TreeLayout;
  /** per-frame position overrides (for morphs) */
  pos?: Record<string, XY>;
  labels?: Record<string, string>;
  appear: Record<string, number>;
  hidden?: Record<string, number>;
  pruned?: Record<string, number>;
  states?: Record<string, NodeState[]>;
  base?: { color: string; tint?: number; dim?: boolean };
  values?: Record<string, ValuePill>;
  badges?: Record<string, NodeBadge>;
  cursor?: { at: number; id: string }[];
  cursorUntil?: number;
  /** keyed by CHILD id: colour of the edge parent → child */
  edgeStates?: Record<string, NodeState[]>;
  pings?: { at: number; id: string; color?: string }[];
  nodeW?: number;
  nodeH?: number;
  fontSize?: number;
  opacity?: number;
}> = ({
  layout,
  pos,
  labels,
  appear,
  hidden = {},
  pruned = {},
  states = {},
  base,
  values = {},
  badges = {},
  cursor = [],
  cursorUntil,
  edgeStates = {},
  pings = [],
  nodeW = 130,
  nodeH = 56,
  fontSize = 26,
  opacity = 1,
}) => {
  const f = useCurrentFrame();
  const P = (id: string): XY => pos?.[id] ?? layout.byId[id];
  const baseRes: Res = { color: base?.color ?? NODE_IDLE, tint: base?.tint ?? 0, dim: base?.dim ? 1 : 0 };
  const vis = (id: string) => {
    const a = appear[id];
    if (a === undefined || f < a) return 0;
    const h = hidden[id];
    return prog(f, a, 10) * (h !== undefined ? 1 - prog(f, h, 12) : 1);
  };
  const prT = (id: string) => (pruned[id] !== undefined ? prog(f, pruned[id], 10) : 0);
  const spreadOff = nodeW / 2 - 16;
  const pillH = Math.round(nodeH * 0.6);

  // cursor
  const cs = [...cursor].sort((a, b) => a.at - b.at);
  const ci = cs.reduce((acc, c, i) => (c.at <= f ? i : acc), -1);
  let cursorEl: React.ReactNode = null;
  if (ci >= 0 && (cursorUntil === undefined || f < cursorUntil + 10)) {
    const cur = P(cs[ci].id);
    const prv = ci > 0 ? P(cs[ci - 1].id) : cur;
    const t = prog(f, cs[ci].at, 7);
    const cx = mix(prv.x, cur.x, t);
    const cy = mix(prv.y, cur.y, t);
    const fadeOut = cursorUntil !== undefined ? prog(f, cursorUntil, 10) : 0;
    const fadeIn = prog(f, cs[0].at, 8);
    cursorEl = (
      <div
        style={{
          position: "absolute",
          left: cx - nodeW / 2 - 9,
          top: cy - nodeH / 2 - 9,
          width: nodeW + 18,
          height: nodeH + 18,
          border: `4px solid ${C.red}`,
          boxShadow: `0 0 ${18 + 12 * pulse(f, 24)}px ${alpha(C.red, 0.6)}`,
          opacity: fadeIn * (1 - fadeOut),
          boxSizing: "border-box",
        }}
      />
    );
  }

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {layout.nodes.map((n) => {
          if (!n.parent) return null;
          const v = Math.min(vis(n.id), vis(n.parent) > 0 ? 1 : 0);
          if (v <= 0) return null;
          const a = P(n.parent);
          const b = P(n.id);
          const dx = b.x - a.x;
          const off = Math.max(-1, Math.min(1, dx / 70)) * spreadOff;
          const x1 = a.x + off;
          const y1 = a.y + nodeH / 2;
          const x2 = b.x;
          const y2 = b.y - nodeH / 2;
          const len = Math.hypot(x2 - x1, y2 - y1);
          const draw = prog(f, appear[n.id] ?? 0, 10);
          const child = resolve(states[n.id], f, baseRes);
          const es = resolve(edgeStates[n.id], f, { color: EDGE_IDLE, tint: 0, dim: 0 });
          const pr = prT(n.id);
          const col = pr > 0 ? C.red : mixColor(es.color, EDGE_GHOST, child.dim * (1 - es.tint));
          return (
            <line
              key={n.id}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={col}
              strokeWidth={3 + 2 * es.tint}
              strokeDasharray={pr > 0 ? "10 8" : `${len} ${len}`}
              strokeDashoffset={pr > 0 ? 0 : len * (1 - draw)}
              opacity={v * (1 - 0.5 * pr)}
            />
          );
        })}
      </svg>
      {layout.nodes.map((n) => {
        const v = vis(n.id);
        if (v <= 0) return null;
        const p = P(n.id);
        const st = resolve(states[n.id], f, baseRes);
        const pr = prT(n.id);
        const label = labels?.[n.id] ?? n.label;
        return (
          <div
            key={n.id}
            style={{
              position: "absolute",
              left: p.x - nodeW / 2,
              top: p.y - nodeH / 2,
              width: nodeW,
              height: nodeH,
              opacity: v * (1 - 0.55 * pr),
              scale: String(0.75 + 0.25 * v),
              background: mixColor(C.panelSolid, st.color, 0.9 * st.tint),
              border: `3px solid ${pr > 0 ? C.red : st.color}`,
              clipPath: cut(10),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT.mono,
              fontWeight: 500,
              fontSize,
              color: mixColor(C.text, C.dim, st.dim),
              boxSizing: "border-box",
              whiteSpace: "nowrap",
            }}
          >
            {label}
            {pr > 0 ? (
              <svg width={nodeW} height={nodeH} style={{ position: "absolute", left: -3, top: -3, opacity: pr }}>
                <line x1={10} y1={8} x2={nodeW - 10} y2={nodeH - 8} stroke={C.red} strokeWidth={4} />
                <line x1={nodeW - 10} y1={8} x2={10} y2={nodeH - 8} stroke={C.red} strokeWidth={4} />
              </svg>
            ) : null}
          </div>
        );
      })}
      {Object.entries(values).map(([id, val]) => {
        const v = vis(id);
        if (v <= 0 || f < val.at) return null;
        const t = prog(f, val.at, 10);
        const out = val.until !== undefined ? prog(f, val.until, 8) : 0;
        if (out >= 1) return null;
        const p = P(id);
        const col = val.color ?? C.mint;
        return (
          <div
            key={`v-${id}`}
            style={{
              position: "absolute",
              left: p.x - 60,
              width: 120,
              top: p.y + nodeH / 2 - 5,
              height: pillH,
              display: "flex",
              justifyContent: "center",
              opacity: v * t * (1 - out),
            }}
          >
            <div
              style={{
                minWidth: pillH + 6,
                height: pillH,
                padding: "0 10px",
                boxSizing: "border-box",
                background: col,
                color: C.bg,
                fontFamily: FONT.display,
                fontSize: pillH * 0.92,
                lineHeight: `${pillH + 3}px`,
                textAlign: "center",
                clipPath: cut(6),
                scale: String(0.5 + 0.5 * t),
                whiteSpace: "nowrap",
                boxShadow: `0 0 0 3px ${C.bg}`,
              }}
            >
              {val.text}
            </div>
          </div>
        );
      })}
      {Object.entries(badges).map(([id, b]) => {
        const v = vis(id);
        if (v <= 0 || f < b.at) return null;
        const t = prog(f, b.at, 10);
        const out = b.until !== undefined ? prog(f, b.until, 8) : 0;
        if (out >= 1) return null;
        const p = P(id);
        return (
          <div
            key={`b-${id}`}
            style={{
              position: "absolute",
              left: p.x + nodeW / 2 - 26,
              top: p.y - nodeH / 2 - 22,
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: Math.max(20, fontSize * 0.82),
              lineHeight: 1,
              letterSpacing: 1,
              padding: "5px 9px 3px",
              background: b.color,
              color: C.bg,
              clipPath: cut(6),
              whiteSpace: "nowrap",
              opacity: v * t * (1 - out),
              scale: String(0.6 + 0.4 * t),
            }}
          >
            {b.text}
          </div>
        );
      })}
      {pings.map((pg, k) => {
        if (f < pg.at || f > pg.at + 22) return null;
        if (vis(pg.id) <= 0) return null;
        const t = prog(f, pg.at, 22);
        const p = P(pg.id);
        const grow = 8 + 34 * t;
        return (
          <div
            key={`p-${k}`}
            style={{
              position: "absolute",
              left: p.x - nodeW / 2 - grow,
              top: p.y - nodeH / 2 - grow,
              width: nodeW + grow * 2,
              height: nodeH + grow * 2,
              border: `3px solid ${pg.color ?? C.mint}`,
              opacity: 1 - t,
              boxSizing: "border-box",
            }}
          />
        );
      })}
      {cursorEl}
    </div>
  );
};

/** The memoized call tree for fib(n): left spine + one cheap right child per level. */
export const memoSpec = (n: number, id = "r"): TreeSpec => ({
  id,
  label: `fib(${n})`,
  children: n < 2 ? undefined : [memoSpec(n - 1, id + "L"), { id: id + "R", label: `fib(${n - 2})` }],
});

/** Bounding box of a set of node ids. */
export const bbox = (layout: TreeLayout, ids: string[], nodeW: number, nodeH: number, pad: number) => {
  const xs = ids.map((id) => layout.byId[id].x);
  const ys = ids.map((id) => layout.byId[id].y);
  return {
    x: Math.min(...xs) - nodeW / 2 - pad,
    y: Math.min(...ys) - nodeH / 2 - pad,
    w: Math.max(...xs) - Math.min(...xs) + nodeW + pad * 2,
    h: Math.max(...ys) - Math.min(...ys) + nodeH + pad * 2,
  };
};
