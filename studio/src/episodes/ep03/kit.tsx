import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog } from "../../lib/anim";
import type { TreeLayout, TreeSpec } from "../../components/Tree";

/* ======================================================================= *
 *  Small timing helpers                                                    *
 * ======================================================================= */
/** Visible window: fades in at `a`, fades out at `b` (b may be Infinity). */
export const win = (f: number, a: number, b = Infinity, fin = 10, fout = 10) =>
  f < a ? 0 : Math.min(prog(f, a, fin), b === Infinity ? 1 : 1 - prog(f, b, fout));

/** Last event (sorted by `at`) that has happened by frame f. */
export const lastAt = <E extends { at: number }>(f: number, evs: E[]): { ev: E; i: number } | null => {
  let idx = -1;
  for (let i = 0; i < evs.length; i++) if (evs[i].at <= f) idx = i;
  return idx < 0 ? null : { ev: evs[idx], i: idx };
};

/* ======================================================================= *
 *  Polylines (maze runner, trails)                                         *
 * ======================================================================= */
export type Pt = [number, number];
export const polyLen = (pts: Pt[]) => {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
};
/** Sub-polyline between arclengths d0 and d1. */
export const slicePoly = (pts: Pt[], d0: number, d1: number): Pt[] => {
  const out: Pt[] = [];
  let acc = 0;
  const lerp = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const s0 = acc;
    const s1 = acc + L;
    if (s1 >= d0 && s0 <= d1 && L > 0) {
      const t0 = Math.max(0, (d0 - s0) / L);
      const t1 = Math.min(1, (d1 - s0) / L);
      if (out.length === 0) out.push(lerp(a, b, t0));
      out.push(lerp(a, b, t1));
    }
    acc = s1;
  }
  return out;
};
export const pointAt = (pts: Pt[], d: number): Pt => {
  const s = slicePoly(pts, 0, Math.max(0, d));
  return s.length ? s[s.length - 1] : pts[0];
};
export const ptsAttr = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

/** Ids on the path from the root to `id` (inclusive). */
export const pathTo = (layout: TreeLayout, id: string): string[] => {
  const out: string[] = [];
  let cur: string | undefined = id;
  while (cur) {
    out.unshift(cur);
    cur = layout.byId[cur]?.parent;
  }
  return out;
};

/** Ids of `id` and all of its descendants. */
export const subtree = (layout: TreeLayout, id: string): string[] =>
  layout.nodes.filter((n) => pathTo(layout, n.id).includes(id)).map((n) => n.id);

/**
 * Cursor position gliding between tree nodes. Each glide starts from wherever the cursor actually is
 * when the next key arrives, so keys closer together than `glide` never make it jump back.
 */
export const cursorAt = (f: number, keys: { at: number; id: string }[], layout: TreeLayout, glide = 7) => {
  const k = lastAt(f, keys);
  if (!k) return null;
  let x = layout.byId[keys[0].id].x;
  let y = layout.byId[keys[0].id].y;
  for (let i = 1; i <= k.i; i++) {
    const tgt = layout.byId[keys[i - 1].id];
    const t = i - 1 === 0 ? 1 : prog(keys[i].at, keys[i - 1].at, glide, EASE_IN_OUT);
    x = mix(x, tgt.x, t);
    y = mix(y, tgt.y, t);
  }
  const cur = layout.byId[k.ev.id];
  const t = k.i === 0 ? 1 : prog(f, k.ev.at, glide, EASE_IN_OUT);
  return { x: mix(x, cur.x, t), y: mix(y, cur.y, t), id: k.ev.id };
};

/** Euler tour (enter + every return to the parent) of a tree spec, as node ids. */
export const eulerTour = (spec: TreeSpec): string[] => {
  const out: string[] = [];
  const walk = (n: TreeSpec) => {
    out.push(n.id);
    (n.children ?? []).forEach((c) => {
      walk(c);
      out.push(n.id);
    });
  };
  walk(spec);
  return out;
};

/* ======================================================================= *
 *  DTree — immediate-mode tree renderer (the scene decides every look)     *
 * ======================================================================= */
export type NodeView = {
  v: number;
  label?: string;
  sub?: string;
  subColor?: string;
  accent?: string;
  tint?: number;
  glow?: number;
  dim?: number;
  textColor?: string;
  badge?: { text: string; color: string; t: number };
  under?: { text: string; color: string; t: number; size?: number };
  dashed?: boolean;
};
export type EdgeView = {
  v: number;
  color?: string;
  width?: number;
  dash?: string;
  glow?: number;
  dim?: number;
  label?: { text: string; color: string; t: number };
};

export const DTree: React.FC<{
  layout: TreeLayout;
  node: (id: string) => NodeView | null;
  edge?: (id: string) => EdgeView | null;
  nodeW: number;
  nodeH: number;
  font: number;
  subFont?: number;
  edgeFont?: number;
  cursor?: { x: number; y: number; o: number; color?: string } | null;
  opacity?: number;
}> = ({ layout, node, edge, nodeW, nodeH, font, subFont = 20, edgeFont = 24, cursor, opacity = 1 }) => {
  const views: Record<string, NodeView | null> = {};
  layout.nodes.forEach((n) => (views[n.id] = node(n.id)));
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {layout.nodes.map((n) => {
          if (!n.parent || !edge) return null;
          const ev = edge(n.id);
          if (!ev || ev.v <= 0) return null;
          const p = layout.byId[n.parent];
          const x1 = p.x;
          const y1 = p.y + nodeH / 2;
          const x2 = n.x;
          const y2 = n.y - nodeH / 2;
          const len = Math.hypot(x2 - x1, y2 - y1);
          const col = ev.color ?? alpha(C.text, 0.38);
          const w = ev.width ?? 3;
          const op = 1 - 0.8 * (ev.dim ?? 0);
          // label sits off the edge on its outer side (perpendicular offset), never on the line
          const goesLeft = x2 < x1 - 1;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const nx = Math.abs(dx) < 1 ? 1 : goesLeft ? -dy / len : dy / len;
          const ny = Math.abs(dx) < 1 ? 0 : goesLeft ? dx / len : -dx / len;
          const lx = (x1 + x2) / 2 + nx * 16;
          const ly = (y1 + y2) / 2 + ny * 16;
          const anchor = goesLeft ? "end" : "start";
          return (
            <g key={n.id} opacity={op}>
              {ev.glow ? (
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={w + 10} strokeLinecap="round" opacity={0.22 * ev.glow} />
              ) : null}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={col}
                strokeWidth={w}
                strokeLinecap="round"
                strokeDasharray={ev.dash ?? len}
                strokeDashoffset={ev.dash ? 0 : len * (1 - Math.min(1, ev.v))}
                opacity={ev.dash ? Math.min(1, ev.v) : 1}
              />
              {ev.label && ev.label.t > 0 ? (
                <text
                  x={lx}
                  y={ly + edgeFont * 0.1}
                  fill={ev.label.color}
                  fontFamily={FONT.head}
                  fontWeight={700}
                  fontSize={edgeFont}
                  letterSpacing={1.5}
                  textAnchor={anchor}
                  opacity={ev.label.t}
                >
                  {ev.label.text}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {layout.nodes.map((n) => {
        const nv = views[n.id];
        if (!nv || nv.v <= 0) return null;
        const dim = nv.dim ?? 0;
        const accent = nv.accent;
        const op = Math.min(1, nv.v) * (1 - 0.78 * dim);
        const sc = 0.82 + 0.18 * Math.min(1, nv.v);
        // when a tint ramp is given, the accent border / fill ease in with it instead of switching on in one frame
        const tb = nv.tint !== undefined ? Math.min(1, nv.tint * 1.5) : 1;
        const border = accent ? mixCss(alpha(C.text, 0.65), accent, tb) : alpha(C.text, 0.65);
        return (
          <div key={n.id}>
            {nv.glow && accent ? (
              <div
                style={{
                  position: "absolute",
                  left: n.x - nodeW / 2,
                  top: n.y - nodeH / 2,
                  width: nodeW,
                  height: nodeH,
                  boxShadow: `0 0 ${10 + 22 * nv.glow}px ${alpha(accent, 0.55 * nv.glow)}`,
                  opacity: op,
                }}
              />
            ) : null}
            <div
              style={{
                position: "absolute",
                left: n.x - nodeW / 2,
                top: n.y - nodeH / 2,
                width: nodeW,
                height: nodeH,
                opacity: op,
                scale: String(sc),
                background: accent && nv.tint ? mixCss(C.panelSolid, mixCss(C.bg, accent, 0.07 + 0.15 * nv.tint), tb) : C.panelSolid,
                border: `3px ${nv.dashed ? "dashed" : "solid"} ${border}`,
                clipPath: nv.dashed ? undefined : cut(10),
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ fontFamily: FONT.mono, fontWeight: 500, fontSize: font, lineHeight: 1.05, color: nv.textColor ?? C.text }}>
                {nv.label ?? n.label}
              </span>
              {nv.sub ? (
                <span
                  style={{
                    fontFamily: FONT.head,
                    fontWeight: 700,
                    fontSize: subFont,
                    letterSpacing: 1.5,
                    lineHeight: 1,
                    color: nv.subColor ?? C.muted,
                  }}
                >
                  {nv.sub}
                </span>
              ) : null}
            </div>
            {nv.badge && nv.badge.t > 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: n.x + nodeW / 2 - 16,
                  top: n.y - nodeH / 2 - 18,
                  minWidth: 30,
                  textAlign: "center",
                  fontFamily: FONT.head,
                  fontWeight: 800,
                  fontSize: 20,
                  lineHeight: 1,
                  padding: "4px 7px 3px",
                  background: nv.badge.color,
                  color: C.bg,
                  opacity: nv.badge.t * op,
                  scale: String(0.6 + 0.4 * nv.badge.t),
                  clipPath: cut(5),
                  whiteSpace: "nowrap",
                }}
              >
                {nv.badge.text}
              </div>
            ) : null}
            {nv.under && nv.under.t > 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: n.x - 160,
                  width: 320,
                  top: n.y + nodeH / 2 + 8,
                  textAlign: "center",
                  fontFamily: FONT.head,
                  fontWeight: 800,
                  fontSize: nv.under.size ?? 22,
                  letterSpacing: 2,
                  color: nv.under.color,
                  opacity: nv.under.t,
                  translate: `0px ${(1 - nv.under.t) * -8}px`,
                  whiteSpace: "nowrap",
                }}
              >
                {nv.under.text}
              </div>
            ) : null}
          </div>
        );
      })}
      {cursor && cursor.o > 0 ? (
        <div
          style={{
            position: "absolute",
            left: cursor.x - nodeW / 2 - 9,
            top: cursor.y - nodeH / 2 - 9,
            width: nodeW + 18,
            height: nodeH + 18,
            border: `4px solid ${cursor.color ?? C.red}`,
            boxShadow: `0 0 22px ${alpha(cursor.color ?? C.red, 0.6)}`,
            opacity: cursor.o,
            boxSizing: "border-box",
          }}
        />
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 *  Icons (drawn, so they never depend on font glyph coverage)              *
 * ======================================================================= */
export const Scissors: React.FC<{ x: number; y: number; size?: number; color?: string; rotate?: number; opacity?: number }> = ({
  x,
  y,
  size = 26,
  color = C.red,
  rotate = 0,
  opacity = 1,
}) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${size / 26})`} opacity={opacity}>
    <circle cx={-7} cy={8} r={4.5} fill="none" stroke={color} strokeWidth={2.6} />
    <circle cx={7} cy={8} r={4.5} fill="none" stroke={color} strokeWidth={2.6} />
    <line x1={-4} y1={4.5} x2={7} y2={-11} stroke={color} strokeWidth={2.6} strokeLinecap="round" />
    <line x1={4} y1={4.5} x2={-7} y2={-11} stroke={color} strokeWidth={2.6} strokeLinecap="round" />
  </g>
);

export const CheckMark: React.FC<{ size?: number; color?: string; t?: number }> = ({ size = 28, color = C.mint, t = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" style={{ display: "inline-block", verticalAlign: "middle" }}>
    <path
      d="M 5 15 L 11.5 21 L 23 7"
      fill="none"
      stroke={color}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={34}
      strokeDashoffset={34 * (1 - t)}
    />
  </svg>
);

export const XMark: React.FC<{ size?: number; color?: string; t?: number }> = ({ size = 28, color = C.red, t = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" style={{ display: "inline-block", verticalAlign: "middle" }}>
    <g opacity={t}>
      <line x1={6} y1={6} x2={22} y2={22} stroke={color} strokeWidth={4} strokeLinecap="round" />
      <line x1={22} y1={6} x2={6} y2={22} stroke={color} strokeWidth={4} strokeLinecap="round" />
    </g>
  </svg>
);

/* ======================================================================= *
 *  Text helpers                                                            *
 * ======================================================================= */
export const Caps: React.FC<{
  x: number;
  y: number;
  children: React.ReactNode;
  size?: number;
  color?: string;
  o?: number;
  ls?: number;
  w?: number;
  align?: "left" | "center" | "right";
  weight?: number;
  dy?: number;
}> = ({ x, y, children, size = 24, color = C.muted, o = 1, ls = 5, w, align = "left", weight = 800, dy = 0 }) =>
  o <= 0 ? null : (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        textAlign: align,
        fontFamily: FONT.head,
        fontWeight: weight,
        fontSize: size,
        letterSpacing: ls,
        lineHeight: 1.1,
        color,
        opacity: o,
        translate: `0px ${dy}px`,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  );

/** "O(2ⁿ · n)"-style complexity, with a real superscript (Bebas has no ⁿ glyph). */
export const BigO: React.FC<{ base: React.ReactNode; size: number; color: string }> = ({ base, size, color }) => (
  <span style={{ fontFamily: FONT.display, fontSize: size, lineHeight: 1, color, letterSpacing: 2, whiteSpace: "nowrap" }}>{base}</span>
);
/** Raised exponent that does not grow the line box (relative offset instead of vertical-align). */
export const Sup: React.FC<{ children: React.ReactNode; scale?: number }> = ({ children, scale = 0.55 }) => (
  <span style={{ fontSize: `${scale}em`, position: "relative", top: `${-0.47 / scale}em`, lineHeight: 0, marginLeft: 2, marginRight: 2 }}>{children}</span>
);

/** A small "list" readout chip in mono (e.g. res entries). */
export const MonoChip: React.FC<{ text: string; color?: string; w?: number; h?: number; size?: number; style?: React.CSSProperties }> = ({
  text,
  color = C.mint,
  w,
  h = 56,
  size = 28,
  style,
}) => (
  <div
    style={{
      width: w,
      height: h,
      boxSizing: "border-box",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: FONT.mono,
      fontSize: size,
      color: C.text,
      background: alpha(color, 0.1),
      border: `2px solid ${color}`,
      clipPath: cut(10),
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {text}
  </div>
);
