import React from "react";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../lib/anim";

/* ---------------------------------------------------------------------------------- *
 *  Tree layout                                                                         *
 * ---------------------------------------------------------------------------------- */
export type TreeSpec = { id: string; label: string; edge?: string; children?: TreeSpec[] };
export type TreeNode = {
  id: string;
  label: string;
  edge?: string;
  x: number; // centre x
  y: number; // centre y
  depth: number;
  parent?: string;
  pre: number; // DFS pre-order index
  post: number; // DFS post-order index
  isLeaf: boolean;
};
export type TreeLayout = {
  nodes: TreeNode[];
  byId: Record<string, TreeNode>;
  /** ids in DFS pre-order (the order Python visits calls) */
  pre: string[];
  /** ids in DFS post-order (the order calls RETURN) */
  post: string[];
  /** ids grouped by depth */
  levels: string[][];
};

/**
 * Tidy-ish layout: leaves get consecutive x slots in DFS order, parents sit centred over
 * their children. Positions are scaled into the box {x, y, w, h}.
 */
export const layoutTree = (spec: TreeSpec, box: { x: number; y: number; w: number; h: number }): TreeLayout => {
  const raw: (Omit<TreeNode, "x" | "y"> & { sx: number })[] = [];
  let leafSlot = 0;
  let preI = 0;
  let postI = 0;
  let maxDepth = 0;
  const walk = (n: TreeSpec, depth: number, parent?: string): number => {
    maxDepth = Math.max(maxDepth, depth);
    const entry = { id: n.id, label: n.label, edge: n.edge, depth, parent, pre: preI++, post: -1, isLeaf: !n.children?.length, sx: 0 };
    raw.push(entry);
    if (!n.children || n.children.length === 0) {
      entry.sx = leafSlot++;
    } else {
      const xs = n.children.map((c) => walk(c, depth + 1, n.id));
      entry.sx = (xs[0] + xs[xs.length - 1]) / 2;
    }
    entry.post = postI++;
    return entry.sx;
  };
  walk(spec, 0);
  const span = Math.max(1, leafSlot - 1);
  const nodes: TreeNode[] = raw.map((r) => ({
    id: r.id,
    label: r.label,
    edge: r.edge,
    depth: r.depth,
    parent: r.parent,
    pre: r.pre,
    post: r.post,
    isLeaf: r.isLeaf,
    x: leafSlot === 1 ? box.x + box.w / 2 : box.x + (r.sx / span) * box.w,
    y: maxDepth === 0 ? box.y : box.y + (r.depth / maxDepth) * box.h,
  }));
  const byId: Record<string, TreeNode> = {};
  nodes.forEach((n) => (byId[n.id] = n));
  const pre = [...nodes].sort((a, b) => a.pre - b.pre).map((n) => n.id);
  const post = [...nodes].sort((a, b) => a.post - b.post).map((n) => n.id);
  const levels: string[][] = [];
  nodes.forEach((n) => {
    (levels[n.depth] = levels[n.depth] ?? []).push(n.id);
  });
  return { nodes, byId, pre, post, levels };
};

/* ---------------------------------------------------------------------------------- *
 *  Handy tree builders                                                                 *
 * ---------------------------------------------------------------------------------- */
/** Naive fib(n) recursion tree. ids are paths: "r", "rL", "rR", "rLL", … */
export const fibTree = (n: number, id = "r"): TreeSpec => ({
  id,
  label: `fib(${n})`,
  children: n < 2 ? undefined : [fibTree(n - 1, id + "L"), fibTree(n - 2, id + "R")],
});

/** Include/exclude decision tree for subsets. Left = take, right = skip. */
export const subsetsTree = (nums: number[], i = 0, path: number[] = [], id = "r", edge?: string): TreeSpec => {
  const label = `[${path.join(",")}]`;
  if (i === nums.length) return { id, label, edge };
  return {
    id,
    label,
    edge,
    children: [
      subsetsTree(nums, i + 1, [...path, nums[i]], id + "T", `+${nums[i]}`),
      subsetsTree(nums, i + 1, path, id + "S", "skip"),
    ],
  };
};

/** Permutations tree: each level picks an unused number. */
export const permsTree = (nums: number[], path: number[] = [], id = "r", edge?: string): TreeSpec => {
  const label = path.length ? path.join("") : "[ ]";
  if (path.length === nums.length) return { id, label, edge };
  return {
    id,
    label,
    edge,
    children: nums.filter((x) => !path.includes(x)).map((x) => permsTree(nums, [...path, x], id + x, `${x}`)),
  };
};

/* ---------------------------------------------------------------------------------- *
 *  Tree renderer                                                                       *
 * ---------------------------------------------------------------------------------- */
export type TreeProps = {
  layout: TreeLayout;
  /** frame each node appears; nodes not listed are hidden. Use revealAll() for convenience. */
  appear: Record<string, number>;
  /** return values shown under nodes (mint by default) */
  values?: Record<string, { at: number; text: string; color?: string }>;
  /** colour marks (e.g. duplicates in amber) with optional badge */
  marks?: Record<string, { at: number; color: string; badge?: string; until?: number }>;
  /** greyed out + red X (pruned branch) */
  pruned?: Record<string, number>;
  /** faded away completely */
  hidden?: Record<string, number>;
  /** red cursor path: the call currently executing */
  cursor?: { at: number; id: string }[];
  cursorUntil?: number;
  edgeLabels?: boolean;
  nodeW?: number;
  nodeH?: number;
  fontSize?: number;
  opacity?: number;
};

export const revealAll = (layout: TreeLayout, at: number) => {
  const r: Record<string, number> = {};
  layout.nodes.forEach((n) => (r[n.id] = at));
  return r;
};
/** Reveal level by level starting at `at`, `step` frames apart. */
export const revealByLevel = (layout: TreeLayout, at: number, step: number) => {
  const r: Record<string, number> = {};
  layout.levels.forEach((ids, d) => ids.forEach((id) => (r[id] = at + d * step)));
  return r;
};
/** Reveal in DFS pre-order (call order) starting at `at`, `step` frames apart. */
export const revealByPre = (layout: TreeLayout, at: number, step: number) => {
  const r: Record<string, number> = {};
  layout.pre.forEach((id, i) => (r[id] = at + i * step));
  return r;
};

export const Tree: React.FC<TreeProps> = ({
  layout,
  appear,
  values = {},
  marks = {},
  pruned = {},
  hidden = {},
  cursor = [],
  cursorUntil,
  edgeLabels = false,
  nodeW = 150,
  nodeH = 58,
  fontSize = 26,
  opacity = 1,
}) => {
  const f = useCurrentFrame();
  const vis = (id: string) => {
    const a = appear[id];
    if (a === undefined || f < a) return 0;
    const h = hidden[id];
    const hT = h !== undefined ? prog(f, h, 12, EASE_IN_OUT) : 0;
    return prog(f, a, 10) * (1 - hT);
  };
  const prunedT = (id: string) => (pruned[id] !== undefined ? prog(f, pruned[id], 10) : 0);

  // cursor position
  const cs = [...cursor].sort((a, b) => a.at - b.at);
  const ci = cs.reduce((acc, c, i) => (c.at <= f ? i : acc), -1);
  let cursorEl: React.ReactNode = null;
  if (ci >= 0 && (cursorUntil === undefined || f < cursorUntil + 10)) {
    // in-out glide that starts from wherever the cursor is when the next key arrives
    // (keys closer than the glide used to make it jump back to the previous node)
    const GLIDE = 8;
    let sx = layout.byId[cs[0].id].x;
    let sy = layout.byId[cs[0].id].y;
    for (let i = 2; i <= ci; i++) {
      const tgt = layout.byId[cs[i - 1].id];
      const tt = prog(cs[i].at, cs[i - 1].at, GLIDE, EASE_IN_OUT);
      sx = mix(sx, tgt.x, tt);
      sy = mix(sy, tgt.y, tt);
    }
    const curN = layout.byId[cs[ci].id];
    const t = ci === 0 ? 1 : prog(f, cs[ci].at, GLIDE, EASE_IN_OUT);
    const cx = mix(sx, curN.x, t);
    const cy = mix(sy, curN.y, t);
    const fadeOut = cursorUntil !== undefined ? prog(f, cursorUntil, 10) : 0;
    cursorEl = (
      <div
        style={{
          position: "absolute",
          left: cx - nodeW / 2 - 10,
          top: cy - nodeH / 2 - 10,
          width: nodeW + 20,
          height: nodeH + 20,
          border: `4px solid ${C.red}`,
          boxShadow: `0 0 ${20 + 12 * pulse(f, 24)}px ${alpha(C.red, 0.6)}`,
          opacity: 1 - fadeOut,
        }}
      />
    );
  }

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {layout.nodes.map((n) => {
          if (!n.parent) return null;
          const p = layout.byId[n.parent];
          const v = Math.min(vis(n.id), vis(p.id) > 0 ? 1 : 0);
          if (v <= 0) return null;
          const x1 = p.x;
          const y1 = p.y + nodeH / 2;
          const x2 = n.x;
          const y2 = n.y - nodeH / 2;
          const len = Math.hypot(x2 - x1, y2 - y1);
          const pr = prunedT(n.id);
          const draw = prog(f, appear[n.id] ?? 0, 10);
          return (
            <g key={n.id} opacity={v * (1 - 0.75 * pr)}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={pr > 0 ? C.red : alpha(C.text, 0.4)}
                strokeWidth={3}
                strokeDasharray={len}
                strokeDashoffset={len * (1 - draw)}
              />
              {edgeLabels && n.edge ? (
                <text
                  x={(x1 + x2) / 2 + (x2 >= x1 ? 12 : -12)}
                  y={(y1 + y2) / 2}
                  fill={n.edge === "skip" ? C.dim : C.amber}
                  fontFamily={FONT.head}
                  fontWeight={700}
                  fontSize={fontSize * 0.8}
                  letterSpacing={2}
                  textAnchor={x2 >= x1 ? "start" : "end"}
                  opacity={draw}
                >
                  {n.edge}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {layout.nodes.map((n) => {
        const v = vis(n.id);
        if (v <= 0) return null;
        const m = marks[n.id];
        const mT = m && f >= m.at ? prog(f, m.at, 10) * (m.until !== undefined ? 1 - prog(f, m.until, 10, EASE_IN_OUT) : 1) : 0;
        const pr = prunedT(n.id);
        const val = values[n.id];
        const valT = val && f >= val.at ? prog(f, val.at, 10) : 0;
        // colours ease with the mark / value fade instead of snapping on the first frame
        const baseBorder = alpha(C.text, 0.7);
        const valBorder = valT > 0 ? mixCss(baseBorder, alpha(val!.color ?? C.mint, 0.9), valT) : baseBorder;
        const border = mT > 0 ? mixCss(valBorder, m!.color, mT) : valBorder;
        return (
          <div key={n.id}>
            <div
              style={{
                position: "absolute",
                left: n.x - nodeW / 2,
                top: n.y - nodeH / 2,
                width: nodeW,
                height: nodeH,
                opacity: v * (1 - 0.7 * pr),
                scale: String(0.75 + 0.25 * v),
                background: mT > 0 ? mixCss(C.panelSolid, mixCss(C.bg, m!.color, 0.16), mT) : C.panelSolid,
                border: `3px solid ${border}`,
                boxShadow: mT > 0 ? `0 0 ${14 + 8 * pulse(f, 30)}px ${alpha(m!.color, 0.45 * mT)}` : undefined,
                clipPath: cut(10),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONT.mono,
                fontWeight: 500,
                fontSize,
                color: C.text,
                boxSizing: "border-box",
                whiteSpace: "nowrap",
              }}
            >
              {n.label}
            </div>
            {pr > 0 ? (
              <svg
                width={nodeW}
                height={nodeH}
                style={{ position: "absolute", left: n.x - nodeW / 2, top: n.y - nodeH / 2, opacity: pr * v }}
              >
                <line x1={8} y1={8} x2={nodeW - 8} y2={nodeH - 8} stroke={C.red} strokeWidth={4} />
                <line x1={nodeW - 8} y1={8} x2={8} y2={nodeH - 8} stroke={C.red} strokeWidth={4} />
              </svg>
            ) : null}
            {m?.badge && mT > 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: n.x + nodeW / 2 - 18,
                  top: n.y - nodeH / 2 - 22,
                  fontFamily: FONT.head,
                  fontWeight: 800,
                  fontSize: fontSize * 0.75,
                  letterSpacing: 1,
                  padding: "3px 8px 2px",
                  background: m.color,
                  color: C.bg,
                  opacity: mT * v,
                  clipPath: cut(5),
                }}
              >
                {m.badge}
              </div>
            ) : null}
            {val && valT > 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: n.x - 50,
                  width: 100,
                  top: n.y + nodeH / 2 + 4,
                  textAlign: "center",
                  fontFamily: FONT.head,
                  fontWeight: 800,
                  fontSize: fontSize * 0.95,
                  color: val.color ?? C.mint,
                  opacity: valT * v,
                  translate: `0px ${(1 - valT) * -10}px`,
                }}
              >
                {val.text}
              </div>
            ) : null}
          </div>
        );
      })}
      {cursorEl}
    </div>
  );
};
