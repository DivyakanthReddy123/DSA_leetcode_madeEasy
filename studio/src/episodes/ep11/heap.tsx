import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, HEAD, MONO, SOFT, glide, vis } from "./kit";

/* ======================================================================= *
 * ep11's binary heap: ONE list of items drawn twice — as a tree (index i  *
 * at level ⌊log₂(i+1)⌋, its children at 2i+1, 2i+2) and as the list      *
 * itself. Every item keeps its id, so a swap is two items gliding past    *
 * each other in BOTH views at once. The states come from compute_numbers  *
 * (the textbook sift-up / sift-down, checked against heapq): a keyframe   *
 * is {at, ids}: the item id at each index (null = an empty root slot      *
 * while a pop moves the last item up).                                    *
 * ======================================================================= */
export type HKey = { at: number; ids: (string | null)[] };
export type HStep = { k: "push" | "swap" | "take" | "move"; id?: string; v?: number; a?: number; b?: number; ids: (string | null)[] };
export type TreeGeo = { cx: number; top: number; w: number; levelH: number; r: number };
export type RowGeo = { x: number; y: number; cw: number; ch: number; gap: number };
type Win = { at: number; until?: number };

export const levelOf = (i: number) => Math.floor(Math.log2(i + 1));
/** centre of tree slot i */
export const slotXY = (g: TreeGeo, i: number) => {
  const d = levelOf(i);
  const n = 2 ** d;
  const p = i - (n - 1);
  return { x: g.cx - g.w / 2 + (p + 0.5) * (g.w / n), y: g.top + d * g.levelH };
};
/** top-left of list cell i */
export const cellXY = (g: RowGeo, i: number) => ({ x: g.x + i * (g.cw + g.gap), y: g.y });
export const cellC = (g: RowGeo, i: number) => ({ x: g.x + i * (g.cw + g.gap) + g.cw / 2, y: g.y + g.ch / 2 });

/** keyframes from a list of steps: the state before them at `start`, then one step every `gap` frames (or at `ats`) */
export const keysFrom = (startIds: (string | null)[], start: number, steps: HStep[], gap: number, ats?: number[]): HKey[] => [
  { at: start, ids: startIds },
  ...steps.map((s, k) => ({ at: ats ? ats[k] : start + (k + 1) * gap, ids: s.ids })),
];

/** 0..1 weight of the windows in `list` at frame f */
export const wnd = (f: number, list: Win[]) =>
  list.reduce((m, q) => Math.max(m, f < q.at ? 0 : prog(f, q.at, 10, SOFT) * (q.until !== undefined ? 1 - prog(f, q.until, 10, EASE_IN_OUT) : 1)), 0);
const roleColor = (f: number, base: string, roles: (Win & { color: string })[]) => {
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

type Seg = { at: number; idx: number; move?: boolean };
type Track = { segs: Seg[]; leave: number | null };
/** a and b are parent and child: a swap. Anything else (the last item jumping to the root) is a move. */
const isEdge = (a: number, b: number) => Math.floor((Math.max(a, b) - 1) / 2) === Math.min(a, b);
const trackOf = (keys: HKey[], id: string): Track => {
  const segs: Seg[] = [];
  let leave: number | null = null;
  for (const k of keys) {
    const idx = k.ids.indexOf(id);
    if (idx >= 0) {
      if (leave !== null) continue;
      const prev = segs[segs.length - 1];
      if (prev && prev.idx === idx) continue; // same slot: the glide in progress just carries on
      segs.push({ at: k.at, idx, move: prev ? !isEdge(prev.idx, idx) : false });
    } else if (segs.length && leave === null) leave = k.at;
  }
  return { segs, leave };
};
type P = { x: number; y: number };
/** where an item is at frame f along its segments (each glide eases over `dur`; a glide that is cut short is
 *  continued from wherever the item was); `bow` bends the path sideways so two swapping items pass each other */
const smooth = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
const posAt = (f: number, segs: Seg[], at: (i: number) => P, dur: number, bow: number, plateau = false, moveBow?: number): P => {
  let k = -1;
  for (let i = 0; i < segs.length; i++) if (segs[i].at <= f) k = i;
  if (k <= 0) return at(segs[Math.max(0, k)].idx);
  const from = posAt(segs[k].at, segs.slice(0, k), at, dur, bow, plateau, moveBow);
  const to = at(segs[k].idx);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  // a short hop (a glide cut short) bows less; a jump to the root may bow its own way, around the other nodes
  const b = (segs[k].move && moveBow !== undefined ? moveBow : bow) * Math.min(1, len / 60);
  let t: number;
  let s: number;
  if (plateau) {
    // lift, slide, drop: the item leaves the row before it moves along it, so it never slides across a neighbour
    const u = Math.max(0, Math.min(1, (f - segs[k].at) / dur));
    t = EASE_IN_OUT(Math.max(0, Math.min(1, (u - 0.2) / 0.6)));
    s = len > 1 ? b * smooth(Math.min(u, 1 - u) / 0.24) : 0;
  } else {
    t = prog(f, segs[k].at, dur, EASE_IN_OUT);
    s = len > 1 ? Math.sin(Math.PI * t) * b : 0;
  }
  // rotate the direction by +90°: the two items of a swap move in opposite directions, so they bow apart
  return { x: mix(from.x, to.x, t) + (len > 1 ? (-dy / len) * s : 0), y: mix(from.y, to.y, t) + (len > 1 ? (dx / len) * s : 0) };
};

export type HTag = Win & { id?: string; slot?: number; text: React.ReactNode; color: string; side?: "left" | "right" | "above" | "below"; size?: number; solid?: boolean; inRow?: boolean };
export type HExit = { x: number; y: number; stay?: boolean; until?: number };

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

export const HeapView: React.FC<{
  keys: HKey[];
  vals: Record<string, number>;
  tree?: TreeGeo;
  row?: RowGeo;
  /** appear frame of the whole view (the first keyframe's items appear with it, or at `appear[id]`) */
  at: number;
  until?: number;
  appear?: Record<string, number>;
  /** list cells / tree edges show up per slot at these frames (defaults to `at`) */
  rowAt?: number;
  edgesAt?: Record<number, number>;
  roles?: (Win & { id: string; color: string })[];
  slotRings?: (Win & { slot: number; color: string; row?: boolean })[];
  tags?: HTag[];
  exits?: Record<string, HExit>;
  /** "≤" on every edge */
  le?: Win;
  /** glowing path over tree slots */
  paths?: (Win & { slots: number[]; color: string })[];
  idx?: boolean;
  dur?: number;
  label?: (v: number) => React.ReactNode;
  fontSize?: number;
  /** dim the tree (e.g. while another visual is the focus) */
  dim?: Win & { amount?: number };
  /** bow of a jump to the root in the tree (sign picks the side; it should arc around the other nodes) */
  moveBow?: number;
  /** list tiles of the first keyframe's items appear at these frames (default: with their node) */
  rowAppear?: Record<string, number>;
}> = ({ keys, vals, tree, row, at, until, appear = {}, rowAt, edgesAt = {}, roles = [], slotRings = [], tags = [], exits = {}, le, paths = [], idx = true, dur = 8, label, fontSize, dim, moveBow, rowAppear = {} }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 12);
  if (o <= 0) return null;
  const dimT = dim ? (dim.amount ?? 0.6) * wnd(f, [dim]) : 0;
  // slots in use: glide 0/1 per slot index (edges and list cells fade with the size of the list)
  const maxLen = Math.max(...keys.map((k) => k.ids.length));
  const slotOn = (i: number) => glide(f, keys.map((k) => ({ at: k.at, v: i < k.ids.length ? 1 : 0 })), 8);
  const R = tree?.r ?? 36;
  const fs = fontSize ?? Math.round(R * 1.05);
  const ids = Object.keys(vals).filter((id) => keys.some((k) => k.ids.includes(id)));
  const treeAt = (i: number) => (tree ? slotXY(tree, i) : { x: 0, y: 0 });
  const rowAtFn = (i: number) => (row ? cellC(row, i) : { x: 0, y: 0 });
  const leO = le ? wnd(f, [le]) : 0;
  // list tiles arc clear of the row while they move (a tile is ch tall; the arc lifts it past its neighbours)
  const rowBow = row ? row.ch + 10 : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {/* ---------- tree: edges, paths ---------- */}
      {tree ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: 1 - dimT }}>
          {Array.from({ length: maxLen }, (_, i) => i)
            .filter((i) => i > 0)
            .map((i) => {
              const on = slotOn(i) * prog(f, edgesAt[i] ?? at, 12, SOFT);
              if (on <= 0) return null;
              const a = slotXY(tree, Math.floor((i - 1) / 2));
              const b = slotXY(tree, i);
              const len = Math.hypot(b.x - a.x, b.y - a.y);
              const ux = (b.x - a.x) / len;
              const uy = (b.y - a.y) / len;
              const L = len - 2 * R;
              return <line key={i} x1={a.x + ux * R} y1={a.y + uy * R} x2={b.x - ux * R} y2={b.y - uy * R} stroke={alpha(C.text, 0.4)} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - on)} />;
            })}
          {paths.map((p, k) => {
            const po = vis(f, p.at, p.until, 8, 10);
            if (po <= 0 || p.slots.length < 2) return null;
            const pts = p.slots.map((s) => slotXY(tree, s));
            const d = pts.map((q, i) => `${i ? "L" : "M"} ${q.x} ${q.y}`).join(" ");
            const t = prog(f, p.at, 26, EASE_IN_OUT);
            return (
              <g key={k} opacity={po}>
                <path d={d} pathLength={1} fill="none" stroke={alpha(p.color, 0.25)} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} />
                <path d={d} pathLength={1} fill="none" stroke={p.color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - t} style={{ filter: `drop-shadow(0 0 8px ${alpha(p.color, 0.8)})` }} />
              </g>
            );
          })}
        </svg>
      ) : null}
      {/* "≤" on the edges (parent ≤ child) */}
      {tree && leO > 0
        ? Array.from({ length: maxLen }, (_, i) => i)
            .filter((i) => i > 0 && slotOn(i) > 0.5)
            .map((i) => {
              const a = slotXY(tree, Math.floor((i - 1) / 2));
              const b = slotXY(tree, i);
              const t = prog(f, (le?.at ?? 0) + i * 4, 10, SOFT);
              return (
                <div key={`le${i}`} style={{ position: "absolute", left: (a.x + b.x) / 2, top: (a.y + b.y) / 2, translate: "-50% -50%", opacity: leO * t, scale: String(0.7 + 0.3 * t) }}>
                  <Pill text="≤" color={C.amber} size={20} />
                </div>
              );
            })
        : null}
      {/* ---------- list: cell frames + index labels ---------- */}
      {row
        ? Array.from({ length: maxLen }, (_, i) => {
            const on = slotOn(i) * prog(f, (rowAt ?? at) + i * 2, 10, SOFT);
            if (on <= 0) return null;
            const p = cellXY(row, i);
            return (
              <React.Fragment key={`c${i}`}>
                <div style={{ position: "absolute", left: p.x, top: p.y, width: row.cw, height: row.ch, opacity: on * 0.9, border: `2px dashed ${alpha(C.text, 0.18)}`, clipPath: cut(10), boxSizing: "border-box" }} />
                {idx ? (
                  <div style={{ position: "absolute", left: p.x, width: row.cw, top: p.y - 32, textAlign: "center", ...MONO, fontWeight: 500, fontSize: 22, color: C.dim, opacity: on }}>
                    {i}
                  </div>
                ) : null}
              </React.Fragment>
            );
          })
        : null}
      {/* slot rings (comparisons) */}
      {slotRings.map((s, k) => {
        const so = wnd(f, [s]);
        if (so <= 0) return null;
        if (s.row && row) {
          const p = cellXY(row, s.slot);
          return <div key={`sr${k}`} style={{ position: "absolute", left: p.x - 8, top: p.y - 8, width: row.cw + 16, height: row.ch + 16, border: `3px solid ${alpha(s.color, 0.9 * so)}`, clipPath: cut(12), boxShadow: `0 0 ${16 * so}px ${alpha(s.color, 0.5 * so)}`, boxSizing: "border-box" }} />;
        }
        if (!tree) return null;
        const p = slotXY(tree, s.slot);
        return <div key={`sr${k}`} style={{ position: "absolute", left: p.x - R - 12 - 3 * pulse(f, 26), top: p.y - R - 12 - 3 * pulse(f, 26), width: 2 * R + 24 + 6 * pulse(f, 26), height: 2 * R + 24 + 6 * pulse(f, 26), borderRadius: "50%", border: `3px solid ${alpha(s.color, 0.9 * so)}`, boxShadow: `0 0 ${18 * so}px ${alpha(s.color, 0.5 * so)}`, boxSizing: "border-box" }} />;
      })}
      {/* ---------- items ---------- */}
      {ids.map((id) => {
        const tr = trackOf(keys, id);
        if (!tr.segs.length) return null;
        const a0 = tr.segs[0].at === keys[0].at && appear[id] !== undefined ? appear[id] : tr.segs[0].at;
        const inT = prog(f, a0, 10, SOFT);
        if (inT <= 0) return null;
        const v = vals[id];
        const { col, on } = roleColor(f, alpha(C.text, 0.72), roles.filter((r) => r.id === id));
        // leaving (popped): fly to the exit (and stay there) or float up and fade
        let leaveT = 0;
        let exitTo: P | null = null;
        const ex = exits[id];
        if (tr.leave !== null && f >= tr.leave) {
          leaveT = prog(f, tr.leave, Math.round(dur * 1.6), EASE_IN_OUT);
        }
        const fade = tr.leave !== null && f >= tr.leave ? (ex?.stay ? (ex.until !== undefined ? 1 - prog(f, ex.until, 10, EASE_IN_OUT) : 1) : 1 - prog(f, tr.leave + dur, dur, EASE_IN_OUT)) : 1;
        if (fade <= 0) return null;
        const nodes: React.ReactNode[] = [];
        if (tree) {
          let p = posAt(Math.min(f, tr.leave ?? f), tr.segs, treeAt, dur, 16, false, moveBow);
          if (tr.leave !== null && f >= tr.leave) {
            const from = posAt(tr.leave, tr.segs, treeAt, dur, 16, false, moveBow);
            exitTo = ex ? { x: ex.x, y: ex.y } : { x: from.x, y: from.y - 70 };
            p = { x: mix(from.x, exitTo.x, leaveT), y: mix(from.y, exitTo.y, leaveT) };
          }
          nodes.push(
            <div key={`t${id}`} style={{ position: "absolute", left: p.x - R, top: p.y - R, width: 2 * R, height: 2 * R, opacity: inT * fade * (1 - dimT), scale: String(0.6 + 0.4 * inT) }}>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                  background: `radial-gradient(circle at 38% 32%, ${mixCss(C.panel2, mixCss(C.panel2, col, 0.3), on)}, ${mixCss(C.panelSolid, mixCss(C.panelSolid, col, 0.12), on)} 70%)`,
                  border: `3px solid ${col}`,
                  boxShadow: `0 6px 18px ${alpha("#000000", 0.35)}${on > 0 ? `, 0 0 ${22 * on}px ${alpha(col, 0.42 * on)}` : ""}`,
                  boxSizing: "border-box",
                }}
              />
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: fs * 0.08, fontFamily: FONT.display, fontSize: fs, lineHeight: 1, color: mixCss(C.text, col, on * 0.25) }}>{label ? label(v) : v}</div>
            </div>,
          );
        }
        if (row) {
          let p = posAt(Math.min(f, tr.leave ?? f), tr.segs, rowAtFn, Math.round(dur * 1.25), rowBow, true);
          let ro = 1;
          if (tr.leave !== null && f >= tr.leave) {
            const from = posAt(tr.leave, tr.segs, rowAtFn, Math.round(dur * 1.25), rowBow, true);
            p = { x: from.x, y: from.y - 40 * leaveT };
            ro = 1 - prog(f, tr.leave, dur, EASE_IN_OUT);
          }
          const rowIn = rowAppear[id] !== undefined ? prog(f, rowAppear[id], 8, SOFT) : inT;
          if (ro > 0 && rowIn > 0) {
            nodes.push(
              <div key={`r${id}`} style={{ position: "absolute", left: p.x - row.cw / 2, top: p.y - row.ch / 2, width: row.cw, height: row.ch, opacity: rowIn * ro }}>
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
                    border: `3px solid ${mixCss(C.line, col, on)}`,
                    boxShadow: on > 0 ? `0 0 ${20 * on}px ${alpha(col, 0.32 * on)}` : undefined,
                    clipPath: cut(10),
                    boxSizing: "border-box",
                  }}
                />
                {on > 0 ? <div style={{ position: "absolute", inset: 3, background: alpha(col, 0.16 * on), clipPath: cut(9) }} /> : null}
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 5, fontFamily: FONT.display, fontSize: Math.round(row.ch * 0.6), lineHeight: 1, color: mixCss(C.text, col, on * 0.3) }}>
                  {label ? label(v) : v}
                </div>
              </div>,
            );
          }
        }
        return <React.Fragment key={id}>{nodes}</React.Fragment>;
      })}
      {/* ---------- tags (next to a slot, or next to wherever an item is) ---------- */}
      {tags.map((tg, k) => {
        const to = vis(f, tg.at, tg.until, 10, 10);
        if (to <= 0) return null;
        let p: P | null = null;
        let rr = R;
        if (tg.inRow && row) {
          const slot = tg.slot ?? (tg.id ? keys.filter((kk) => kk.at <= f).pop()?.ids.indexOf(tg.id) ?? -1 : -1);
          if (slot < 0) return null;
          p = cellC(row, slot);
          rr = row.ch / 2;
        } else if (tree) {
          if (tg.slot !== undefined) p = slotXY(tree, tg.slot);
          else if (tg.id) {
            const tr = trackOf(keys, tg.id);
            if (!tr.segs.length) return null;
            p = posAt(Math.min(f, tr.leave ?? f), tr.segs, treeAt, dur, 16, false, moveBow);
          }
        }
        if (!p) return null;
        const side = tg.side ?? "right";
        const pos =
          side === "left"
            ? { left: p.x - rr - 12, top: p.y, tr: "-100% -50%" }
            : side === "above"
              ? { left: p.x, top: p.y - rr - 10, tr: "-50% -100%" }
              : side === "below"
                ? { left: p.x, top: p.y + rr + 10, tr: "-50% 0%" }
                : { left: p.x + rr + 12, top: p.y, tr: "0% -50%" };
        const pop = prog(f, tg.at, 10, SOFT);
        return (
          <div key={`g${k}`} style={{ position: "absolute", left: pos.left, top: pos.top, translate: pos.tr, opacity: to, scale: String(0.85 + 0.15 * pop) }}>
            <Pill text={tg.text} color={tg.color} solid={tg.solid} size={tg.size ?? 22} glow={Math.sin(Math.PI * pop)} />
          </div>
        );
      })}
    </div>
  );
};

/** a label above a list, e.g. "THE LIST" — absolutely positioned */
export const RowLabel: React.FC<{ g: RowGeo; at: number; until?: number; children: React.ReactNode; dy?: number }> = ({ g, at, until, children, dy = -72 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: g.x, top: g.y + dy, opacity: o, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{children}</div>;
};
