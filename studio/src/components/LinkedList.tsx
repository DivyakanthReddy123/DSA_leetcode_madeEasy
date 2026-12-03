import React from "react";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, mixCss, prog, pulse } from "../lib/anim";

export type LLKey = {
  at: number;
  /** next[i] = index of the node that node i points to, or null for None. */
  next: (number | null)[];
  /** where to draw a None stub for each node with next = null */
  nullDir?: Record<number, "left" | "right" | "down">;
  /** node fill colours */
  color?: Record<number, string>;
  /** arrow colours keyed by source node */
  arrowColor?: Record<number, string>;
  /** small labels above nodes (e.g. head, new_head) */
  labels?: Record<number, string>;
  /** horizontal order of nodes (slot index per node). Lets nodes slide to new positions. */
  order?: number[];
};

const ARROW_DRAW = 14;
/** scene frames for nodes to travel to new slots (in-out eased: no one-frame jump) */
const MOVE = 16;
/** px of arc per slot travelled, so nodes crossing each other pass at different heights */
const LIFT = 44;
/** recolour / relabel cross-fade */
const RECOLOR = 10;

/**
 * Linked list with animated pointer changes. Each key describes the full pointer state;
 * when an arrow changes, the old one fades and the new one draws on.
 */
export const LinkedList: React.FC<{
  values: (string | number)[];
  keys: LLKey[];
  x: number;
  y: number;
  gap?: number;
  size?: number;
  appearAt?: number;
  disappearAt?: number;
  trust?: { from: number; to: number; at: number; until?: number; label?: string };
  showNone?: boolean;
}> = ({ values, keys, x, y, gap = 230, size = 116, appearAt = 0, disappearAt, trust, showNone = true }) => {
  const f = useCurrentFrame();
  const inT = prog(f, appearAt, 14);
  const outT = disappearAt !== undefined ? prog(f, disappearAt, 12, EASE_IN_OUT) : 0;
  if (inT <= 0) return null;
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  const ci = sorted.reduce((acc, k, i) => (k.at <= f ? i : acc), 0);
  const cur = sorted[ci];
  const prev = ci > 0 ? sorted[ci - 1] : undefined;
  const tCol = prev ? prog(f, cur.at, RECOLOR) : 1;

  const slotX = (k: LLKey | undefined, i: number) => x + (k?.order ? k.order[i] : i) * gap;
  const moving = !!prev && JSON.stringify(prev.order ?? null) !== JSON.stringify(cur.order ?? null);
  const tMove = moving ? prog(f, cur.at, MOVE, EASE_IN_OUT) : 1;
  const reordering = moving && f < cur.at + MOVE + ARROW_DRAW + 6;
  const nodeX = (i: number) => {
    const a = slotX(prev ?? cur, i);
    const b = slotX(cur, i);
    return a + (b - a) * tMove;
  };
  /** signed slots travelled by node i in the current reorder (+ = to the right) */
  const travel = (i: number) => (reordering && prev ? (slotX(cur, i) - slotX(prev, i)) / gap : 0);
  /** nodes arc while they swap places: left-movers over the top, right-movers underneath, higher the
   *  further they travel, so crossing nodes pass at different heights (a carousel turn for a reversal) */
  const nodeLift = (i: number) => Math.sin(Math.PI * tMove) * LIFT * (travel(i) / 2);
  /** -1..1: right-movers swing to the front (bigger, drawn on top), left-movers to the back */
  const nodeDepth = (i: number) => (Math.sin(Math.PI * tMove) * travel(i)) / Math.max(1, values.length - 1);
  const cy = y + size / 2;

  const arrowColorOf = (k: LLKey, from: number) => k.arrowColor?.[from] ?? alpha(C.text, 0.85);
  const arrow = (from: number, to: number | null, k: LLKey, visible: number, draw: number, key: string, colorOverride?: string) => {
    if (visible <= 0.001) return null;
    const color = colorOverride ?? arrowColorOf(k, from);
    if (to === null) {
      if (!showNone) return null;
      const dir = k.nullDir?.[from] ?? "right";
      if (dir === "down") {
        const dx = nodeX(from) + size / 2;
        const sy = y + size + 4;
        const ey = sy + 56;
        return (
          <g key={key} opacity={visible}>
            <line x1={dx} y1={sy} x2={dx} y2={ey} stroke={color} strokeWidth={4} strokeDasharray={56} strokeDashoffset={56 * (1 - draw)} />
            <line x1={dx - 18} y1={ey} x2={dx + 18} y2={ey} stroke={color} strokeWidth={4} opacity={draw} />
            <line x1={dx - 10} y1={ey + 9} x2={dx + 10} y2={ey + 9} stroke={color} strokeWidth={4} opacity={draw} />
          </g>
        );
      }
      const sx = dir === "right" ? nodeX(from) + size : nodeX(from);
      const ex = dir === "right" ? sx + 70 : sx - 70;
      const len = 70;
      return (
        <g key={key} opacity={visible}>
          <line
            x1={sx}
            y1={cy}
            x2={ex}
            y2={cy}
            stroke={color}
            strokeWidth={4}
            strokeDasharray={len}
            strokeDashoffset={len * (1 - draw)}
          />
          <line x1={ex} y1={cy - 16} x2={ex} y2={cy + 16} stroke={color} strokeWidth={4} opacity={draw} />
          <line x1={ex + (dir === "right" ? 9 : -9)} y1={cy - 9} x2={ex + (dir === "right" ? 9 : -9)} y2={cy + 9} stroke={color} strokeWidth={4} opacity={draw} />
        </g>
      );
    }
    const fx = nodeX(from);
    const tx = nodeX(to);
    const forward = tx > fx;
    const adjacent = Math.abs(tx - fx) < gap * 1.2;
    let d: string;
    let len: number;
    let hx: number;
    let hy: number;
    let ang: number;
    if (adjacent) {
      // straight arrow between neighbours, slightly above / below centre if both directions exist
      const both = k.next[to] === from;
      const off = both ? (forward ? -22 : 22) : 0;
      const sx = forward ? fx + size + 8 : fx - 8;
      const ex = forward ? tx - 14 : tx + size + 14;
      d = `M ${sx} ${cy + off} L ${ex} ${cy + off}`;
      len = Math.abs(ex - sx);
      hx = ex;
      hy = cy + off;
      ang = forward ? 0 : 180;
    } else {
      // arc under the nodes
      const sx = fx + size / 2;
      const ex = tx + size / 2;
      const depth = 90 + Math.abs(tx - fx) * 0.12;
      d = `M ${sx} ${cy + size / 2 + 6} C ${sx} ${cy + size / 2 + depth}, ${ex} ${cy + size / 2 + depth}, ${ex} ${cy + size / 2 + 16}`;
      len = Math.abs(ex - sx) + depth * 1.6;
      hx = ex;
      hy = cy + size / 2 + 16;
      ang = -90;
    }
    return (
      <g key={key} opacity={visible}>
        <path d={d} stroke={color} strokeWidth={4} fill="none" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
        <g transform={`translate(${hx} ${hy}) rotate(${ang})`} opacity={draw > 0.85 ? 1 : 0}>
          <path d="M 0 0 L -16 -10 L -16 10 Z" fill={color} />
        </g>
      </g>
    );
  };

  const arrows: React.ReactNode[] = [];
  values.forEach((_, i) => {
    const nowTo = cur.next[i];
    const wasTo = prev ? prev.next[i] : nowTo;
    if (reordering) {
      // old pointers fade out as the nodes start to travel, then the new ones draw fresh in the new layout
      if (prev) arrows.push(arrow(i, wasTo, prev, 1 - prog(f, cur.at, 6), 1, `ro-${i}`));
      const t = prog(f, cur.at + MOVE, ARROW_DRAW);
      arrows.push(arrow(i, nowTo, cur, tMove >= 1 ? 1 : 0, t, `r-${i}`));
      return;
    }
    if (prev && wasTo !== nowTo) {
      arrows.push(arrow(i, wasTo, prev, 1 - prog(f, cur.at, 8), 1, `old-${i}`));
      arrows.push(arrow(i, nowTo, cur, 1, prog(f, cur.at + 4, ARROW_DRAW), `new-${i}`));
    } else {
      // unchanged pointer: if the key recoloured it, ease the colour instead of snapping
      const col = prev ? mixCss(arrowColorOf(prev, i), arrowColorOf(cur, i), tCol) : undefined;
      arrows.push(arrow(i, nowTo, cur, 1, prev ? 1 : prog(f, appearAt + 6 + i * 3, ARROW_DRAW), `a-${i}`, col));
    }
  });

  const width = x + gap * values.length + 300;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: inT * (1 - outT), pointerEvents: "none" }}>
      {trust && f >= trust.at ? (
        (() => {
          const t = prog(f, trust.at, 14);
          const tout = trust.until !== undefined ? prog(f, trust.until, 12, EASE_IN_OUT) : 0;
          const left = nodeX(trust.from) - 34;
          const right = nodeX(trust.to) + size + 34;
          return (
            <div
              style={{
                position: "absolute",
                left,
                top: y - 70,
                width: right - left,
                height: size + 170,
                border: `3px dashed ${C.cyan}`,
                background: alpha(C.cyan, 0.06 + 0.03 * pulse(f, 40)),
                opacity: t * (1 - tout),
                scale: String(0.96 + 0.04 * t),
                boxShadow: `0 0 40px ${alpha(C.cyan, 0.18)}`,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 16,
                  top: -20,
                  background: C.bg,
                  padding: "2px 12px",
                  fontFamily: FONT.head,
                  fontWeight: 800,
                  fontSize: 24,
                  letterSpacing: 4,
                  color: C.cyan,
                }}
              >
                {trust.label ?? "TRUST"}
              </div>
            </div>
          );
        })()
      ) : null}
      <svg width={Math.max(1920, width)} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {arrows}
      </svg>
      {values.map((v, i) => {
        const tIn = prog(f, appearAt + i * 3, 12);
        const fill = cur.color?.[i];
        const fillWas = prev ? prev.color?.[i] : fill;
        // node colours cross-fade between keys (fills are opaque so crossing nodes never show through)
        const bgOf = (c?: string) => (c ? mixCss(C.bg, c, 0.18) : C.panelSolid);
        const colorNow = mixCss(fillWas ?? C.text, fill ?? C.text, tCol);
        const label = cur.labels?.[i];
        const prevLabel = prev?.labels?.[i];
        const labelT = label !== prevLabel ? prog(f, cur.at, RECOLOR) : 1;
        const labelColor = mixCss(fillWas ?? C.amber, fill ?? C.amber, tCol);
        const depth = nodeDepth(i);
        const z = reordering ? Math.round(100 + depth * 50) : undefined;
        const labelStyle = (o: number): React.CSSProperties => ({
          position: "absolute",
          left: nodeX(i) - 40,
          width: size + 80,
          top: y - 52 + nodeLift(i),
          textAlign: "center",
          fontFamily: FONT.mono,
          fontWeight: 700,
          fontSize: 24,
          color: labelColor,
          opacity: o * (1 - 0.6 * Math.abs(depth)),
          zIndex: z,
        });
        return (
          <div key={i}>
            <div
              style={{
                position: "absolute",
                left: nodeX(i),
                top: y + nodeLift(i),
                width: size,
                height: size,
                opacity: tIn * (1 - 0.35 * Math.max(0, -depth)),
                scale: String((0.7 + 0.3 * tIn) * (1 + 0.18 * depth)),
                zIndex: z,
                background: mixCss(bgOf(fillWas), bgOf(fill), tCol),
                border: `3px solid ${mixCss(fillWas ?? alpha(C.text, 0.75), fill ?? alpha(C.text, 0.75), tCol)}`,
                clipPath: cut(14),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONT.display,
                fontSize: size * 0.56,
                color: colorNow,
                boxSizing: "border-box",
                paddingTop: 6,
              }}
            >
              {v}
            </div>
            {prevLabel && prevLabel !== label && labelT < 1 ? <div style={labelStyle(1 - labelT)}>{prevLabel}</div> : null}
            {label ? <div style={labelStyle(labelT)}>{label}</div> : null}
          </div>
        );
      })}
    </div>
  );
};
