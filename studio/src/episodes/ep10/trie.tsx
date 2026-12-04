import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, HEAD, MONO, SOFT, vis } from "./kit";

/* ======================================================================= *
 * ep10's tries. A node's id IS the prefix it spells ("" is the root, "c", *
 * "ca", "car" …), so its depth is id.length and its subtree is every id   *
 * that starts with it. Children keep insertion order (as Python dicts     *
 * do); compute_numbers.py gives every node a leaf `slot` (leaves in DFS    *
 * order, a parent centred over its first and last child).                 *
 * ======================================================================= */
export type TNode = { id: string; ch: string; p: string | null; d: number; end: boolean; kids: string[]; slot: number };
export type TrieSpec = { nodes: TNode[]; leaves: number; pre: string[]; words: string[]; depth: number };
export type TrieGeo = { cx: number; top: number; dx: number; levelH: number; r: number };
type Win = { at: number; until?: number };

export const findNode = (spec: TrieSpec, id: string) => spec.nodes.find((n) => n.id === id);
/** centre of node `id` (the drawing is centred on its leaf span) */
export const trieXY = (spec: TrieSpec, g: TrieGeo, id: string) => {
  const n = findNode(spec, id);
  const slot = n ? n.slot : 0;
  return { x: g.cx + (slot - (spec.leaves - 1) / 2) * g.dx, y: g.top + id.length * g.levelH };
};
/** every id in `spec` that appears at `at` + depth * step (the root first) */
export const byDepth = (spec: TrieSpec, at: number, step: number, only?: (id: string) => boolean) => {
  const r: Record<string, number> = {};
  spec.nodes.forEach((n) => {
    if (!only || only(n.id)) r[n.id] = at + n.d * step;
  });
  return r;
};
export const allAt = (spec: TrieSpec, at: number, only?: (id: string) => boolean) => byDepth(spec, at, 0, only);
/** the ids along the path that spells `word` (root excluded) */
export const pathOf = (word: string) => Array.from({ length: word.length }, (_, k) => word.slice(0, k + 1));

/** 0..1 weight of the windows in `list` at frame f (ease in 10, out 10) */
export const wnd = (f: number, list: Win[]) =>
  list.reduce((m, q) => Math.max(m, f < q.at ? 0 : prog(f, q.at, 10, SOFT) * (q.until !== undefined ? 1 - prog(f, q.until, 10, EASE_IN_OUT) : 1)), 0);
/** colour of something that takes on `roles` over time (later ones blend over earlier ones) */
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

export const Pill: React.FC<{ text: React.ReactNode; color: string; solid?: boolean; size?: number; glow?: number }> = ({ text, color, solid, size = 22, glow = 0 }) => (
  <div
    style={{
      ...MONO,
      fontSize: size,
      lineHeight: 1,
      padding: `${size * 0.3}px ${size * 0.42}px ${size * 0.26}px`,
      color: solid ? C.bg : color,
      background: solid ? color : alpha(C.bg, 0.86),
      border: `2px solid ${color}`,
      clipPath: cut(Math.round(size * 0.3)),
      boxShadow: glow > 0 ? `0 0 ${14 * glow}px ${alpha(color, 0.6 * glow)}` : undefined,
      whiteSpace: "nowrap",
    }}
  >
    {text}
  </div>
);

export type TTag = Win & { id: string; text: React.ReactNode; color: string; side?: "right" | "left" | "below" | "above" | "ur" | "ul" | "dr" | "dl"; solid?: boolean; size?: number; dx?: number; dy?: number };
export type TToken = { from: string; to: string; at: number; dur?: number; text: React.ReactNode; color: string; size?: number };
export type TPath = Win & { ids: string[]; color: string; dur?: number; width?: number };
export type THull = Win & { root: string; color: string; label?: string; labelPos?: "above" | "below" | "right" | "left"; pad?: number; only?: string[] };
export type TCursor = { at: number; id: string }[];

const placeTag = (p: { x: number; y: number }, r: number, side: NonNullable<TTag["side"]>, dx = 0, dy = 0) => {
  const { x, y } = p;
  switch (side) {
    case "left":
      return { left: x - r - 12 + dx, top: y + dy, tr: "-100% -50%" };
    case "below":
      return { left: x + dx, top: y + r + 10 + dy, tr: "-50% 0%" };
    case "above":
      return { left: x + dx, top: y - r - 10 + dy, tr: "-50% -100%" };
    case "ul":
      return { left: x - r * 0.62 + dx, top: y - r * 0.78 + dy, tr: "-100% -100%" };
    case "ur":
      return { left: x + r * 0.62 + dx, top: y - r * 0.78 + dy, tr: "0% -100%" };
    case "dl":
      return { left: x - r * 0.62 + dx, top: y + r * 0.78 + dy, tr: "-100% 0%" };
    case "dr":
      return { left: x + r * 0.62 + dx, top: y + r * 0.78 + dy, tr: "0% 0%" };
    default:
      return { left: x + r + 12 + dx, top: y + dy, tr: "0% -50%" };
  }
};

export const TrieView: React.FC<{
  spec: TrieSpec;
  geo: TrieGeo;
  /** appear frame per node id (a node missing from the map never shows) */
  appear: Record<string, number>;
  /** a node leaves (fades and shrinks) at this frame … */
  gone?: Record<string, number>;
  /** … and comes back at this one */
  back?: Record<string, number>;
  until?: number;
  /** glide from another layout (the same ids, or a subset) into this one */
  morph?: { from: TrieSpec; fromGeo?: TrieGeo; at: number; dur?: number };
  roles?: (Win & { id: string; color: string })[];
  dim?: (Win & { id: string; amount?: number })[];
  rings?: (Win & { id: string; color: string })[];
  /** end-of-word marks: the frame each node's mark appears (and optionally leaves) */
  ends?: Record<string, number>;
  endsOff?: Record<string, number>;
  /** extra end-mark windows (a mark that comes and goes more than once) */
  endWins?: (Win & { id: string })[];
  /** extra glow on end marks */
  endGlow?: (Win & { id: string })[];
  tags?: TTag[];
  tokens?: TToken[];
  paths?: TPath[];
  hulls?: THull[];
  cursor?: TCursor;
  cursorUntil?: number;
  cursorColor?: string;
  rootLabel?: string;
  fontSize?: number;
}> = ({
  spec,
  geo,
  appear,
  gone = {},
  back = {},
  until,
  morph,
  roles = [],
  dim = [],
  rings = [],
  ends = {},
  endsOff = {},
  endWins = [],
  endGlow = [],
  tags = [],
  tokens = [],
  paths = [],
  hulls = [],
  cursor = [],
  cursorUntil,
  cursorColor = C.red,
  rootLabel,
  fontSize,
}) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  const R = geo.r;
  const fs = fontSize ?? Math.round(R * 1.0);
  const mt = morph ? prog(f, morph.at, morph.dur ?? 24, EASE_IN_OUT) : 1;
  const xy = (id: string) => {
    const b = trieXY(spec, geo, id);
    if (!morph || mt >= 1) return b;
    const a = findNode(morph.from, id) ? trieXY(morph.from, morph.fromGeo ?? geo, id) : b;
    return { x: mix(a.x, b.x, mt), y: mix(a.y, b.y, mt) };
  };
  const rr = (id: string) => (id === "" ? R * 0.72 : R);
  const shown = (id: string) => {
    if (appear[id] === undefined) return 0;
    let t = prog(f, appear[id], 12, SOFT);
    if (gone[id] !== undefined) t *= 1 - prog(f, gone[id], 12, EASE_IN_OUT);
    if (back[id] !== undefined) t = Math.max(t, prog(f, back[id], 12, SOFT));
    return t;
  };
  const dimT = (id: string) => dim.filter((d) => d.id === id).reduce((m, d) => Math.max(m, (d.amount ?? 0.65) * wnd(f, [d])), 0);
  // cursor: glides between keys (starts from wherever it is when the next key arrives)
  let cursorEl: React.ReactNode = null;
  const cs = [...cursor].sort((a, b) => a.at - b.at);
  const ci = cs.reduce((acc, c, i) => (c.at <= f ? i : acc), -1);
  if (ci >= 0 && (cursorUntil === undefined || f < cursorUntil + 10)) {
    let p = xy(cs[0].id);
    let cr = rr(cs[0].id);
    for (let i = 1; i <= ci; i++) {
      const tgt = xy(cs[i].id);
      const from = xy(cs[i - 1].id);
      // 8 frames for a neighbour, up to 20 for a long trip (about 11 px per video frame at most)
      const dur = Math.max(8, Math.min(20, Math.hypot(tgt.x - from.x, tgt.y - from.y) / 22));
      const tt = i < ci ? prog(cs[i + 1].at, cs[i].at, dur, EASE_IN_OUT) : prog(f, cs[i].at, dur, EASE_IN_OUT);
      p = { x: mix(p.x, tgt.x, tt), y: mix(p.y, tgt.y, tt) };
      cr = mix(cr, rr(cs[i].id), tt);
    }
    const co = prog(f, cs[0].at, 8, SOFT) * (cursorUntil !== undefined ? 1 - prog(f, cursorUntil, 10, EASE_IN_OUT) : 1);
    cursorEl = (
      <div
        style={{
          position: "absolute",
          left: p.x - cr - 12,
          top: p.y - cr - 12,
          width: 2 * cr + 24,
          height: 2 * cr + 24,
          borderRadius: "50%",
          border: `4px solid ${cursorColor}`,
          boxShadow: `0 0 ${18 + 10 * pulse(f, 24)}px ${alpha(cursorColor, 0.6)}`,
          opacity: co,
          boxSizing: "border-box",
        }}
      />
    );
  }
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      {/* subtree outlines (behind everything) */}
      {hulls.map((h, k) => {
        const o = vis(f, h.at, h.until, 12, 10);
        if (o <= 0) return null;
        const ids = (h.only ?? spec.nodes.filter((n) => n.id.startsWith(h.root) && shown(n.id) > 0).map((n) => n.id)).map((id) => xy(id));
        if (!ids.length) return null;
        const pad = h.pad ?? 18;
        const x0 = Math.min(...ids.map((p) => p.x)) - R - pad;
        const x1 = Math.max(...ids.map((p) => p.x)) + R + pad;
        const y0 = Math.min(...ids.map((p) => p.y)) - R - pad;
        const y1 = Math.max(...ids.map((p) => p.y)) + R + pad;
        const grow = prog(f, h.at, 14, SOFT);
        const lp = h.labelPos ?? "below";
        const lpos =
          lp === "above"
            ? { left: (x0 + x1) / 2, top: y0 - 10, tr: "-50% -100%" }
            : lp === "right"
              ? { left: x1 + 14, top: (y0 + y1) / 2, tr: "0% -50%" }
              : lp === "left"
                ? { left: x0 - 14, top: (y0 + y1) / 2, tr: "-100% -50%" }
                : { left: (x0 + x1) / 2, top: y1 + 10, tr: "-50% 0%" };
        return (
          <React.Fragment key={`h${k}`}>
            <div
              style={{
                position: "absolute",
                left: x0,
                top: y0,
                width: x1 - x0,
                height: y1 - y0,
                border: `3px dashed ${alpha(h.color, 0.85)}`,
                background: alpha(h.color, 0.06),
                borderRadius: 26,
                opacity: o,
                scale: String(0.94 + 0.06 * grow),
                boxShadow: `0 0 ${16 + 6 * pulse(f, 50)}px ${alpha(h.color, 0.18)}`,
                boxSizing: "border-box",
              }}
            />
            {h.label ? (
              <div style={{ position: "absolute", left: lpos.left, top: lpos.top, translate: lpos.tr, ...HEAD, fontSize: 20, letterSpacing: 3, lineHeight: 1.2, whiteSpace: "pre", textAlign: lp === "left" ? "right" : lp === "right" ? "left" : "center", color: h.color, opacity: o * prog(f, h.at + 6, 10, SOFT) }}>{h.label}</div>
            ) : null}
          </React.Fragment>
        );
      })}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {/* edges: drawn from the parent's rim as the child appears */}
        {spec.nodes.map((n) => {
          if (n.p === null) return null;
          const t = shown(n.id) * (shown(n.p) > 0 ? 1 : 0);
          if (t <= 0) return null;
          const a = xy(n.p);
          const b = xy(n.id);
          const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
          const ux = (b.x - a.x) / len;
          const uy = (b.y - a.y) / len;
          const ra = rr(n.p);
          const x1 = a.x + ux * ra;
          const y1 = a.y + uy * ra;
          const x2 = b.x - ux * R;
          const y2 = b.y - uy * R;
          const L = Math.max(1, len - ra - R);
          const dm = Math.max(dimT(n.id), dimT(n.p));
          return <line key={`e${n.id}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={alpha(C.text, 0.42 * (1 - dm * 0.8))} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - Math.min(1, t * 1.15))} />;
        })}
        {/* glowing paths through node centres (under the nodes) */}
        {paths.map((p, k) => {
          const o = vis(f, p.at, p.until, 6, 10);
          if (o <= 0 || p.ids.length < 2) return null;
          const pts = p.ids.map((id) => xy(id));
          const d = pts.map((q, i) => `${i ? "L" : "M"} ${q.x} ${q.y}`).join(" ");
          const t = prog(f, p.at, p.dur ?? 24, EASE_IN_OUT);
          return (
            <g key={`p${k}`} opacity={o}>
              <path d={d} pathLength={1} fill="none" stroke={alpha(p.color, 0.28)} strokeWidth={(p.width ?? 9) * 2.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
              <path d={d} pathLength={1} fill="none" stroke={p.color} strokeWidth={p.width ?? 9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} style={{ filter: `drop-shadow(0 0 8px ${alpha(p.color, 0.8)})` }} />
            </g>
          );
        })}
      </svg>
      {/* nodes */}
      {spec.nodes.map((n) => {
        const t = shown(n.id);
        if (t <= 0) return null;
        const { x, y } = xy(n.id);
        const r = rr(n.id);
        const { col, on } = roleColor(f, alpha(C.text, 0.7), roles.filter((q) => q.id === n.id));
        const dm = dimT(n.id);
        const ring = rings.filter((q) => q.id === n.id);
        const rT = wnd(f, ring);
        const rc = ring.length ? ring[ring.length - 1].color : C.amber;
        const eT = Math.max(
          ends[n.id] !== undefined ? prog(f, ends[n.id], 12, SOFT) * (endsOff[n.id] !== undefined ? 1 - prog(f, endsOff[n.id], 12, EASE_IN_OUT) : 1) : 0,
          wnd(f, endWins.filter((q) => q.id === n.id)),
        );
        const eg = wnd(f, endGlow.filter((q) => q.id === n.id));
        const isRoot = n.id === "";
        return (
          <div key={`n${n.id}`} style={{ position: "absolute", left: x - r, top: y - r, width: 2 * r, height: 2 * r, opacity: t * (1 - dm), scale: String(0.6 + 0.4 * t) }}>
            {eT > 0 ? (
              <div
                style={{
                  position: "absolute",
                  inset: -9,
                  borderRadius: "50%",
                  border: `3px solid ${alpha(C.mint, 0.95)}`,
                  scale: String(1.25 - 0.25 * eT),
                  opacity: eT,
                  boxShadow: `0 0 ${10 + 16 * eg + 6 * eg * pulse(f, 30)}px ${alpha(C.mint, 0.35 + 0.4 * eg)}`,
                  boxSizing: "border-box",
                }}
              />
            ) : null}
            {rT > 0 ? <div style={{ position: "absolute", inset: -16 - 4 * pulse(f, 28), borderRadius: "50%", border: `3px solid ${alpha(rc, 0.85 * rT)}`, boxShadow: `0 0 ${16 * rT}px ${alpha(rc, 0.45 * rT)}` }} /> : null}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                // opaque fill: edges and paths pass behind a node, never through it
                background: `radial-gradient(circle at 38% 32%, ${mixCss(C.panel2, mixCss(C.panel2, col, 0.3), on)}, ${mixCss(C.panelSolid, mixCss(C.panelSolid, col, 0.12), on)} 70%)`,
                border: `3px solid ${col}`,
                boxShadow: on > 0 ? `0 0 ${22 * on}px ${alpha(col, 0.42 * on)}` : `0 6px 18px ${alpha("#000000", 0.35)}`,
                boxSizing: "border-box",
              }}
            />
            {isRoot ? (
              <div style={{ position: "absolute", left: r - 5, top: r - 5, width: 10, height: 10, borderRadius: 5, background: alpha(C.text, 0.55) }} />
            ) : (
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: fs, lineHeight: 1, paddingBottom: fs * 0.06, color: mixCss(C.text, col, on * 0.25) }}>{n.ch}</div>
            )}
            {isRoot && rootLabel ? (
              <div style={{ position: "absolute", left: r, top: -12, translate: "-50% -100%", ...HEAD, fontSize: 18, letterSpacing: 3, color: C.muted }}>{rootLabel}</div>
            ) : null}
          </div>
        );
      })}
      {/* tokens travelling along edges */}
      {tokens.map((tk, k) => {
        const dur = tk.dur ?? 16;
        if (f < tk.at || f > tk.at + dur + 2) return null;
        const A = xy(tk.from);
        const B = xy(tk.to);
        const len = Math.max(1, Math.hypot(B.x - A.x, B.y - A.y));
        const a = { x: A.x + ((B.x - A.x) / len) * rr(tk.from), y: A.y + ((B.y - A.y) / len) * rr(tk.from) };
        const b = { x: B.x - ((B.x - A.x) / len) * rr(tk.to), y: B.y - ((B.y - A.y) / len) * rr(tk.to) };
        const t = prog(f, tk.at, dur, EASE_IN_OUT);
        const o = Math.min(prog(f, tk.at, 5, SOFT), 1 - prog(f, tk.at + dur - 3, 5, EASE_IN_OUT));
        return (
          <div key={`k${k}`} style={{ position: "absolute", left: mix(a.x, b.x, t), top: mix(a.y, b.y, t), translate: "-50% -50%", opacity: o }}>
            <Pill text={tk.text} color={tk.color} solid size={tk.size ?? 20} glow={1} />
          </div>
        );
      })}
      {cursorEl}
      {/* tags next to nodes (on top) */}
      {tags.map((tg, k) => {
        const o = vis(f, tg.at, tg.until, 10, 10);
        if (o <= 0) return null;
        const p = placeTag(xy(tg.id), rr(tg.id) + (ends[tg.id] !== undefined || endWins.some((q) => q.id === tg.id) ? 8 : 0), tg.side ?? "right", tg.dx, tg.dy);
        const pop = prog(f, tg.at, 10, SOFT);
        return (
          <div key={`t${k}`} style={{ position: "absolute", left: p.left, top: p.top, translate: p.tr, opacity: o, scale: String(0.8 + 0.2 * pop) }}>
            <Pill text={tg.text} color={tg.color} solid={tg.solid} size={tg.size ?? 20} glow={Math.sin(Math.PI * pop)} />
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * LETTER TILES — a word (or query) as tiles, with a read head             *
 * ======================================================================= */
export const WordTiles: React.FC<{
  x: number;
  y: number;
  word: string;
  at: number;
  until?: number;
  size?: number;
  gap?: number;
  /** per-letter colour windows */
  hl?: (Win & { cells: number[]; color: string })[];
  /** the read head sits under letter k from frame `at` */
  head?: { at: number; k: number }[];
  headUntil?: number;
  headColor?: string;
  stagger?: number;
  center?: boolean;
}> = ({ x, y, word, at, until, size = 64, gap = 10, hl = [], head = [], headUntil, headColor = C.red, stagger = 3, center }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0 || f < at) return null;
  const total = word.length * size + (word.length - 1) * gap;
  const x0 = center ? x - total / 2 : x;
  const hs = [...head].sort((a, b) => a.at - b.at);
  const hi = hs.reduce((acc, h, i) => (h.at <= f ? i : acc), -1);
  let hx = 0;
  if (hi >= 0) {
    hx = hs[0].k;
    for (let i = 1; i <= hi; i++) {
      const tt = i < hi ? prog(hs[i + 1].at, hs[i].at, 8, EASE_IN_OUT) : prog(f, hs[i].at, 8, EASE_IN_OUT);
      hx = mix(hx, hs[i].k, tt);
    }
  }
  const ho = hi >= 0 ? prog(f, hs[0].at, 8, SOFT) * (headUntil !== undefined ? 1 - prog(f, headUntil, 10, EASE_IN_OUT) : 1) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {word.split("").map((ch, i) => {
        const t = prog(f, at + i * stagger, 12, SOFT);
        if (t <= 0) return null;
        const { col, on } = roleColor(f, C.line, hl.filter((h) => h.cells.includes(i)).map((h) => ({ at: h.at, until: h.until, color: h.color })));
        return (
          <div key={i} style={{ position: "absolute", left: x0 + i * (size + gap), top: y, width: size, height: size, opacity: t, translate: `0px ${(1 - t) * 14}px` }}>
            <div style={{ position: "absolute", inset: 0, background: on > 0 ? mixCss(C.panel, alpha(col, 0.16), on) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${col}`, clipPath: cut(Math.round(size * 0.16)), boxShadow: on > 0 ? `0 0 ${20 * on}px ${alpha(col, 0.35 * on)}` : undefined, boxSizing: "border-box" }} />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: size * 0.56, lineHeight: 1, paddingBottom: size * 0.04, color: on > 0 ? mixCss(C.text, col, on * 0.3) : C.text }}>{ch}</div>
          </div>
        );
      })}
      {ho > 0 ? <div style={{ position: "absolute", left: x0 + hx * (size + gap) + 6, top: y + size + 8, width: size - 12, height: 5, background: headColor, borderRadius: 3, opacity: ho, boxShadow: `0 0 ${10 + 6 * pulse(f, 24)}px ${alpha(headColor, 0.8)}` }} /> : null}
    </div>
  );
};

/* ======================================================================= *
 * BOARD — LC 212's letter grid, with cell roles and a path overlay         *
 * ======================================================================= */
export const Board: React.FC<{
  x: number;
  y: number;
  cell: number;
  gap?: number;
  board: string[][];
  at: number;
  until?: number;
  roles?: (Win & { cells: [number, number][]; color: string })[];
  paths?: (Win & { cells: [number, number][]; color: string; dur?: number })[];
}> = ({ x, y, cell, gap = 12, board, at, until, roles = [], paths = [] }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const cxy = (r: number, c: number) => ({ x: x + c * (cell + gap) + cell / 2, y: y + r * (cell + gap) + cell / 2 });
  const cellState = (r: number, c: number) => {
    const t = prog(f, at + (r * board[0].length + c) * 3, 12, SOFT);
    const rc = roleColor(f, C.line, roles.filter((q) => q.cells.some(([a, b]) => a === r && b === c)).map((q) => ({ at: q.at, until: q.until, color: q.color })));
    return { t, ...rc };
  };
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {/* layer 1: tiles; layer 2: the path; layer 3: the letters (a path never hides a letter) */}
      {board.map((row, r) =>
        row.map((_, c) => {
          const { t, col, on } = cellState(r, c);
          return (
            <div key={`b${r}-${c}`} style={{ position: "absolute", left: x + c * (cell + gap), top: y + r * (cell + gap), width: cell, height: cell, opacity: t, scale: String(0.85 + 0.15 * t), background: on > 0 ? mixCss(C.panelSolid, mixCss(C.panelSolid, col, 0.2), on) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${col}`, clipPath: cut(14), boxShadow: on > 0 ? `0 0 ${22 * on}px ${alpha(col, 0.35 * on)}` : undefined, boxSizing: "border-box" }} />
          );
        }),
      )}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {paths.map((p, k) => {
          const po = vis(f, p.at, p.until, 6, 10);
          if (po <= 0 || p.cells.length < 2) return null;
          const pts = p.cells.map(([r, c]) => cxy(r, c));
          const d = pts.map((q, i) => `${i ? "L" : "M"} ${q.x} ${q.y}`).join(" ");
          const t = prog(f, p.at, p.dur ?? 20, EASE_IN_OUT);
          return (
            <g key={k} opacity={po}>
              <path d={d} pathLength={1} fill="none" stroke={alpha(p.color, 0.25)} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
              <path d={d} pathLength={1} fill="none" stroke={p.color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} style={{ filter: `drop-shadow(0 0 8px ${alpha(p.color, 0.8)})` }} />
              {t > 0 ? <circle cx={pts[0].x} cy={pts[0].y} r={9} fill={p.color} opacity={Math.min(1, t * 4)} /> : null}
            </g>
          );
        })}
      </svg>
      {board.map((row, r) =>
        row.map((ch, c) => {
          const { t, col, on } = cellState(r, c);
          return (
            <div key={`l${r}-${c}`} style={{ position: "absolute", left: x + c * (cell + gap), top: y + r * (cell + gap), width: cell, height: cell, opacity: t, scale: String(0.85 + 0.15 * t), display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: cell * 0.5, lineHeight: 1, paddingBottom: cell * 0.04, color: on > 0 ? mixCss(C.text, col, on * 0.3) : C.text, textShadow: `0 0 8px ${C.bg}, 0 0 3px ${C.bg}` }}>
              {ch}
            </div>
          );
        }),
      )}
    </div>
  );
};
