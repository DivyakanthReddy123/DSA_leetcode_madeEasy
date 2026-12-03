import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, HEAD, MONO, SOFT, vis } from "./kit";

/* ======================================================================= *
 * ep09's binary trees. The shared Tree.tsx is built for recursion trees   *
 * (a single child sits right under its parent); a binary tree must show   *
 * LEFT vs RIGHT, so nodes are laid out heap-style: the root at cx, each   *
 * step down halves the sideways offset. Node ids are paths from the root  *
 * ("r", "rL", "rLR" …), so a subtree is every id with that prefix.        *
 * ======================================================================= */
export type TNode = { id: string; v: number; l: string | null; r: string | null; d: number; p: string | null };
export type TSpec = { nodes: TNode[]; pre: string[]; post: string[]; bfs: string[]; empty: string[]; list: (number | null)[] };
export type TGeo = { cx: number; top: number; spread: number; levelH: number; r: number };
type Win = { at: number; until?: number };

/** centre of node (or empty slot) `id` */
export const nodeXY = (g: TGeo, id: string) => {
  let x = g.cx;
  for (let k = 1; k < id.length; k++) x += (id[k] === "L" ? -1 : 1) * (g.spread / 2 ** (k - 1));
  return { x, y: g.top + (id.length - 1) * g.levelH };
};
/** an empty child slot is drawn as a short stub: part of the way toward where the child would be */
export const emptyXY = (g: TGeo, id: string, k = 0.52) => {
  const p = nodeXY(g, id.slice(0, -1));
  const c = nodeXY(g, id);
  return { x: mix(p.x, c.x, k), y: mix(p.y, c.y, k) };
};
export const inSub = (root: string, id: string) => id.startsWith(root);
export const byLevel = (spec: TSpec, at: number, step: number) => {
  const r: Record<string, number> = {};
  spec.nodes.forEach((n) => (r[n.id] = at + n.d * step));
  return r;
};
export const allAt = (spec: TSpec, at: number) => {
  const r: Record<string, number> = {};
  spec.nodes.forEach((n) => (r[n.id] = at));
  return r;
};
export const valOf = (spec: TSpec, id: string) => spec.nodes.find((n) => n.id === id)?.v ?? 0;

/** 0..1 weight of the windows in `list` at frame f (ease in 10, out 10) */
export const wnd = (f: number, list: Win[]) =>
  list.reduce((m, q) => Math.max(m, f < q.at ? 0 : prog(f, q.at, 10, SOFT) * (q.until !== undefined ? 1 - prog(f, q.until, 10, EASE_IN_OUT) : 1)), 0);
/** colour of something that takes on `roles` over time (each eases in over 10 frames, later ones blend over earlier ones) */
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

export type TTag = Win & {
  id: string;
  text: React.ReactNode;
  color: string;
  /** auto: away from the parent edge (a left child's tag goes upper-left, a right child's upper-right, the root's right) */
  side?: "auto" | "left" | "right" | "below" | "above" | "ul" | "ur";
  solid?: boolean;
  size?: number;
  dx?: number;
  dy?: number;
};
export type TToken = { from: string; to: string; at: number; dur?: number; text: React.ReactNode; color: string; size?: number };
export type TPath = Win & { ids: string[]; color: string; dur?: number; width?: number };
export type THull = Win & { root: string; color: string; label?: string; labelPos?: "above" | "below"; pad?: number; dash?: boolean };
export type TEdgeMark = Win & { from: string; to: string; text: React.ReactNode; color: string; side?: number; size?: number; off?: number };
export type TEmpty = Win & { ids?: string[]; text?: (id: string) => React.ReactNode; color?: string; glow?: Win[] };
/** a glowing dot that glides from node to node (consecutive ids are adjacent, so it runs along the edges) */
export type TDot = { keys: { at: number; id: string }[]; until: number; color: string; glide?: number; size?: number };

const autoSide = (id: string): NonNullable<TTag["side"]> => (id.length === 1 ? "right" : id.endsWith("L") ? "ul" : "ur");

/** a chip next to a node (absolutely positioned at the node's side) */
const placeTag = (g: TGeo, id: string, side: NonNullable<TTag["side"]>, dx = 0, dy = 0) => {
  const { x, y } = nodeXY(g, id);
  const r = g.r;
  switch (side === "auto" ? autoSide(id) : side) {
    case "left":
      return { left: x - r - 10 + dx, top: y + dy, tr: "-100% -50%" };
    case "right":
      return { left: x + r + 10 + dx, top: y + dy, tr: "0% -50%" };
    case "below":
      return { left: x + dx, top: y + r + 8 + dy, tr: "-50% 0%" };
    case "above":
      return { left: x + dx, top: y - r - 8 + dy, tr: "-50% -100%" };
    case "ul":
      return { left: x - r * 0.62 + dx, top: y - r * 0.78 + dy, tr: "-100% -100%" };
    default:
      return { left: x + r * 0.62 + dx, top: y - r * 0.78 + dy, tr: "0% -100%" };
  }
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

export const BinTree: React.FC<{
  spec: TSpec;
  geo: TGeo;
  /** appear frame per node id (a node missing from the map never shows) */
  appear: Record<string, number>;
  until?: number;
  roles?: (Win & { id: string; color: string })[];
  dim?: (Win & { id: string; amount?: number })[];
  rings?: (Win & { id: string; color: string })[];
  empties?: TEmpty;
  tags?: TTag[];
  tokens?: TToken[];
  paths?: TPath[];
  hulls?: THull[];
  edgeMarks?: TEdgeMark[];
  cursor?: { at: number; id: string }[];
  cursorUntil?: number;
  dots?: TDot[];
  fontSize?: number;
  label?: (n: TNode) => React.ReactNode;
}> = ({ spec, geo, appear, until, roles = [], dim = [], rings = [], empties, tags = [], tokens = [], paths = [], hulls = [], edgeMarks = [], cursor = [], cursorUntil, dots = [], fontSize, label }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  const R = geo.r;
  const fs = fontSize ?? Math.round(R * 0.98);
  const shown = (id: string) => (appear[id] === undefined ? 0 : prog(f, appear[id], 12, SOFT));
  const dimT = (id: string) => dim.filter((d) => d.id === id).reduce((m, d) => Math.max(m, (d.amount ?? 0.65) * wnd(f, [d])), 0);
  const eo = empties ? vis(f, empties.at, empties.until, 12, 10) : 0;
  const emptyIds = empties ? empties.ids ?? spec.empty : [];
  // cursor: glides between keys (starts from wherever it is when the next key arrives)
  let cursorEl: React.ReactNode = null;
  const cs = [...cursor].sort((a, b) => a.at - b.at);
  const ci = cs.reduce((acc, c, i) => (c.at <= f ? i : acc), -1);
  if (ci >= 0 && (cursorUntil === undefined || f < cursorUntil + 10)) {
    let p = nodeXY(geo, cs[0].id);
    for (let i = 1; i <= ci; i++) {
      const tgt = nodeXY(geo, cs[i].id);
      const tt = i < ci ? prog(cs[i + 1].at, cs[i].at, 8, EASE_IN_OUT) : prog(f, cs[i].at, 8, EASE_IN_OUT);
      p = { x: mix(p.x, tgt.x, tt), y: mix(p.y, tgt.y, tt) };
    }
    const co = prog(f, cs[0].at, 8, SOFT) * (cursorUntil !== undefined ? 1 - prog(f, cursorUntil, 10, EASE_IN_OUT) : 1);
    cursorEl = (
      <div
        style={{
          position: "absolute",
          left: p.x - R - 11,
          top: p.y - R - 11,
          width: 2 * R + 22,
          height: 2 * R + 22,
          borderRadius: "50%",
          border: `4px solid ${C.red}`,
          boxShadow: `0 0 ${18 + 10 * pulse(f, 24)}px ${alpha(C.red, 0.6)}`,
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
        const ids = spec.nodes.filter((n) => inSub(h.root, n.id)).map((n) => nodeXY(geo, n.id));
        const pad = h.pad ?? 20;
        const x0 = Math.min(...ids.map((p) => p.x)) - R - pad;
        const x1 = Math.max(...ids.map((p) => p.x)) + R + pad;
        const y0 = Math.min(...ids.map((p) => p.y)) - R - pad;
        const y1 = Math.max(...ids.map((p) => p.y)) + R + pad;
        const grow = prog(f, h.at, 14, SOFT);
        return (
          <React.Fragment key={`h${k}`}>
            <div
              style={{
                position: "absolute",
                left: x0,
                top: y0,
                width: x1 - x0,
                height: y1 - y0,
                border: `3px ${h.dash === false ? "solid" : "dashed"} ${alpha(h.color, 0.85)}`,
                background: alpha(h.color, 0.06),
                borderRadius: 26,
                opacity: o,
                scale: String(0.94 + 0.06 * grow),
                boxShadow: `0 0 ${16 + 6 * pulse(f, 50)}px ${alpha(h.color, 0.18)}`,
                boxSizing: "border-box",
              }}
            />
            {h.label ? (
              <div style={{ position: "absolute", left: (x0 + x1) / 2, top: h.labelPos === "above" ? y0 - 10 : y1 + 10, translate: h.labelPos === "above" ? "-50% -100%" : "-50% 0%", ...HEAD, fontSize: 20, letterSpacing: 3, color: h.color, opacity: o * prog(f, h.at + 6, 10, SOFT) }}>
                {h.label}
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {/* edges */}
        {spec.nodes.map((n) => {
          if (!n.p) return null;
          const t = shown(n.id) * (shown(n.p) > 0 ? 1 : 0);
          if (t <= 0) return null;
          const a = nodeXY(geo, n.p);
          const b = nodeXY(geo, n.id);
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          const ux = (b.x - a.x) / len;
          const uy = (b.y - a.y) / len;
          const x1 = a.x + ux * R;
          const y1 = a.y + uy * R;
          const x2 = b.x - ux * R;
          const y2 = b.y - uy * R;
          const L = len - 2 * R;
          const dm = Math.max(dimT(n.id), dimT(n.p));
          return <line key={n.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={alpha(C.text, 0.42 * (1 - dm * 0.8))} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - t)} />;
        })}
        {/* empty-child stubs */}
        {eo > 0
          ? emptyIds.map((id) => {
              const a = nodeXY(geo, id.slice(0, -1));
              const b = emptyXY(geo, id);
              const len = Math.hypot(b.x - a.x, b.y - a.y);
              const ux = (b.x - a.x) / len;
              const uy = (b.y - a.y) / len;
              return <line key={`e${id}`} x1={a.x + ux * R} y1={a.y + uy * R} x2={b.x - ux * 17} y2={b.y - uy * 17} stroke={alpha(empties?.color ?? C.muted, 0.6 * eo)} strokeWidth={2.5} strokeDasharray="6 6" />;
            })
          : null}
        {/* glowing paths along nodes */}
        {paths.map((p, k) => {
          const o = vis(f, p.at, p.until, 6, 10);
          if (o <= 0 || p.ids.length < 2) return null;
          const pts = p.ids.map((id) => nodeXY(geo, id));
          const d = pts.map((q, i) => `${i ? "L" : "M"} ${q.x} ${q.y}`).join(" ");
          const t = prog(f, p.at, p.dur ?? 30, EASE_IN_OUT);
          return (
            <g key={`p${k}`} opacity={o}>
              <path d={d} pathLength={1} fill="none" stroke={alpha(p.color, 0.28)} strokeWidth={(p.width ?? 10) * 2.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
              <path d={d} pathLength={1} fill="none" stroke={p.color} strokeWidth={p.width ?? 10} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} style={{ filter: `drop-shadow(0 0 8px ${alpha(p.color, 0.8)})` }} />
            </g>
          );
        })}
      </svg>
      {/* empty-child circles */}
      {eo > 0
        ? emptyIds.map((id) => {
            const b = emptyXY(geo, id);
            const g = empties?.glow ? wnd(f, empties.glow) : 0;
            const col = mixCss(empties?.color ?? C.muted, C.mint, g);
            return (
              <div key={`ec${id}`} style={{ position: "absolute", left: b.x - 17, top: b.y - 17, width: 34, height: 34, borderRadius: "50%", border: `2px dashed ${col}`, background: alpha(C.bg, 0.9), opacity: eo, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: g > 0 ? `0 0 ${14 * g}px ${alpha(C.mint, 0.6 * g)}` : undefined, boxSizing: "border-box" }}>
                <span style={{ ...MONO, fontSize: 18, color: col, lineHeight: 1 }}>{empties?.text ? empties.text(id) : "∅"}</span>
              </div>
            );
          })
        : null}
      {/* dots travel under the nodes: visible along the edges, never over a label */}
      {dots.map((d, k) => {
        const ks = [...d.keys].sort((a, b) => a.at - b.at);
        if (!ks.length || f < ks[0].at || f > d.until + 12) return null;
        const G = d.glide ?? 12;
        let p = nodeXY(geo, ks[0].id);
        const last = ks.reduce((acc, q, i) => (q.at <= f ? i : acc), 0);
        for (let i = 1; i <= last; i++) {
          const tgt = nodeXY(geo, ks[i].id);
          const tt = i < last ? prog(ks[i + 1].at, ks[i].at, G, EASE_IN_OUT) : prog(f, ks[i].at, G, EASE_IN_OUT);
          p = { x: mix(p.x, tgt.x, tt), y: mix(p.y, tgt.y, tt) };
        }
        const o = prog(f, ks[0].at, 6, SOFT) * (1 - prog(f, d.until, 12, EASE_IN_OUT));
        const sz = d.size ?? 11;
        return (
          <div key={`d${k}`} style={{ position: "absolute", left: p.x - sz, top: p.y - sz, width: 2 * sz, height: 2 * sz, borderRadius: "50%", background: d.color, opacity: o, boxShadow: `0 0 ${14 + 6 * pulse(f, 20)}px ${alpha(d.color, 0.9)}, 0 0 4px ${alpha(C.text, 0.8)}` }} />
        );
      })}
      {/* nodes */}
      {spec.nodes.map((n) => {
        const t = shown(n.id);
        if (t <= 0) return null;
        const { x, y } = nodeXY(geo, n.id);
        const { col, on } = roleColor(f, alpha(C.text, 0.7), roles.filter((r) => r.id === n.id));
        const dm = dimT(n.id);
        const ring = rings.filter((r) => r.id === n.id);
        const rT = wnd(f, ring);
        const rc = ring.length ? ring[ring.length - 1].color : C.amber;
        return (
          <div key={n.id} style={{ position: "absolute", left: x - R, top: y - R, width: 2 * R, height: 2 * R, opacity: t * (1 - dm), scale: String(0.6 + 0.4 * t) }}>
            {rT > 0 ? <div style={{ position: "absolute", inset: -10 - 4 * pulse(f, 28), borderRadius: "50%", border: `3px solid ${alpha(rc, 0.8 * rT)}`, boxShadow: `0 0 ${16 * rT}px ${alpha(rc, 0.45 * rT)}` }} /> : null}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                // opaque fill (paths and edges pass behind a node, never through it)
                background: `radial-gradient(circle at 38% 32%, ${mixCss(C.panel2, mixCss(C.panel2, col, 0.3), on)}, ${mixCss(C.panelSolid, mixCss(C.panelSolid, col, 0.12), on)} 70%)`,
                border: `3px solid ${col}`,
                boxShadow: on > 0 ? `0 0 ${22 * on}px ${alpha(col, 0.42 * on)}` : `0 6px 18px ${alpha("#000000", 0.35)}`,
                boxSizing: "border-box",
              }}
            />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: fs * 0.08, fontFamily: FONT.display, fontSize: fs, lineHeight: 1, color: mixCss(C.text, col, on * 0.25) }}>{label ? label(n) : n.v}</div>
          </div>
        );
      })}
      {/* labels on edges */}
      {edgeMarks.map((m, k) => {
        const o = vis(f, m.at, m.until, 10, 10);
        if (o <= 0) return null;
        const a = nodeXY(geo, m.from);
        const b = nodeXY(geo, m.to);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const nx = -(b.y - a.y) / len;
        const ny = (b.x - a.x) / len;
        // label beside the edge, never on top of it: side 1 = the outer (upper) side, -1 = the inner side
        const sg = (ny <= 0 ? 1 : -1) * (m.side ?? 1);
        const off = m.off ?? 34;
        const px = (a.x + b.x) / 2 + nx * off * sg;
        const py = (a.y + b.y) / 2 + ny * off * sg;
        return (
          <div key={`m${k}`} style={{ position: "absolute", left: px, top: py, translate: "-50% -50%", opacity: o, scale: String(0.85 + 0.15 * prog(f, m.at, 10, SOFT)) }}>
            <Pill text={m.text} color={m.color} size={m.size ?? 22} />
          </div>
        );
      })}
      {/* tags next to nodes */}
      {tags.map((tg, k) => {
        const o = vis(f, tg.at, tg.until, 10, 10);
        if (o <= 0) return null;
        const p = placeTag(geo, tg.id, tg.side ?? "auto", tg.dx, tg.dy);
        const pop = prog(f, tg.at, 10, SOFT);
        return (
          <div key={`t${k}`} style={{ position: "absolute", left: p.left, top: p.top, translate: p.tr, opacity: o, scale: String(0.8 + 0.2 * pop) }}>
            <Pill text={tg.text} color={tg.color} solid={tg.solid} size={tg.size ?? 22} glow={Math.sin(Math.PI * pop)} />
          </div>
        );
      })}
      {/* tokens travelling along edges (reports up, information down) */}
      {tokens.map((tk, k) => {
        const dur = tk.dur ?? 16;
        if (f < tk.at || f > tk.at + dur + 2) return null;
        const pt = (id: string) => (id.startsWith("e:") ? emptyXY(geo, id.slice(2)) : nodeXY(geo, id));
        const ra = tk.from.startsWith("e:") ? 17 : R;
        const rb = tk.to.startsWith("e:") ? 17 : R;
        const A = pt(tk.from);
        const B = pt(tk.to);
        const len = Math.max(1, Math.hypot(B.x - A.x, B.y - A.y));
        // from rim to rim: a token never covers a node's label
        const a = { x: A.x + ((B.x - A.x) / len) * ra, y: A.y + ((B.y - A.y) / len) * ra };
        const b = { x: B.x - ((B.x - A.x) / len) * rb, y: B.y - ((B.y - A.y) / len) * rb };
        const t = prog(f, tk.at, dur, EASE_IN_OUT);
        const o = Math.min(prog(f, tk.at, 5, SOFT), 1 - prog(f, tk.at + dur - 3, 5, EASE_IN_OUT));
        return (
          <div key={`k${k}`} style={{ position: "absolute", left: mix(a.x, b.x, t), top: mix(a.y, b.y, t), translate: "-50% -50%", opacity: o }}>
            <Pill text={tk.text} color={tk.color} solid size={tk.size ?? 22} glow={1} />
          </div>
        );
      })}
      {cursorEl}
    </div>
  );
};

/** a horizontal queue of node chips: each item enters from the right and leaves from the left */
export type QItem = { id: string; text: React.ReactNode; in: number; out?: number };
export const QueueRow: React.FC<{ x: number; y: number; cw: number; ch: number; gap: number; items: QItem[]; at: number; until?: number; color?: string; label?: string }> = ({ x, y, cw, ch, gap, items, at, until, color = C.cyan, label }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  // an item's slot = how many items still in the queue entered before it (glides as the front leaves)
  const slotOf = (it: QItem) => {
    const alive = items.filter((q) => q.in <= f && q.in < it.in && (q.out === undefined || q.out + 8 > f));
    let s = 0;
    for (const q of alive) s += q.out !== undefined && f > q.out ? 1 - prog(f, q.out, 10, EASE_IN_OUT) : 1;
    return s;
  };
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {label ? <div style={{ position: "absolute", left: x, top: y - 36, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted }}>{label}</div> : null}
      <div style={{ position: "absolute", left: x - 12, top: y - 8, width: 8 * (cw + gap) + 16, height: ch + 16, border: `2px solid ${alpha(C.text, 0.14)}`, borderLeft: "none", borderRight: "none" }} />
      <div style={{ position: "absolute", left: x - 34, top: y + ch / 2, translate: "-100% -50%", ...HEAD, fontSize: 18, letterSpacing: 2, color: C.dim }}>FRONT</div>
      {items.map((it) => {
        if (f < it.in) return null;
        const enter = prog(f, it.in, 12, SOFT);
        const leave = it.out !== undefined ? prog(f, it.out, 12, EASE_IN_OUT) : 0;
        if (leave >= 1) return null;
        const sx = x + slotOf(it) * (cw + gap);
        return (
          <div key={it.id} style={{ position: "absolute", left: sx, top: y, width: cw, height: ch, opacity: enter * (1 - leave), translate: `${(1 - enter) * 40 - leave * 50}px ${leave * -18}px` }}>
            <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `3px solid ${color}`, background: alpha(color, 0.12), boxSizing: "border-box" }} />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: ch * 0.62, paddingTop: 3, color: C.text }}>{it.text}</div>
          </div>
        );
      })}
    </div>
  );
};
