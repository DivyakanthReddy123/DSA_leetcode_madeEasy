import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog } from "../../lib/anim";
import { FULL, HEAD, MONO, SOFT, vis } from "./kit";

/* ======================================================================= *
 * FLOOD THE MAP — maps, floods, stacks and graphs for ep12.               *
 * A cell is [row, col]. Colours keep the series' meaning:                 *
 *   red = the cell in focus (being popped / scanned), amber = waiting     *
 *   (in the stack or queue), mint = marked / done, cyan = trust.          *
 * ======================================================================= */
export type Cell = [number, number];
export type GridGeo = { x: number; y: number; cell: number; gap: number };
export const cellX = (g: GridGeo, c: number) => g.x + c * (g.cell + g.gap);
export const cellY = (g: GridGeo, r: number) => g.y + r * (g.cell + g.gap);
export const cellCX = (g: GridGeo, c: number) => cellX(g, c) + g.cell / 2;
export const cellCY = (g: GridGeo, r: number) => cellY(g, r) + g.cell / 2;
export const gridW = (g: GridGeo, cols: number) => cols * g.cell + (cols - 1) * g.gap;
export const gridH = (g: GridGeo, rows: number) => rows * g.cell + (rows - 1) * g.gap;
export const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
export const key = (c: Cell) => `${c[0]},${c[1]}`;
export const cellName = (c: Cell) => `(${c[0]}, ${c[1]})`;

/** a colour role on some cells from `at` (until `until`); a later entry blends over an earlier one */
export type Fx = { at: number; until?: number; color: string; cells: Cell[]; fill?: number; din?: number };
/** text inside one cell */
export type CellLabel = { at: number; until?: number; cell: Cell; text: React.ReactNode; color?: string; size?: number; mono?: boolean };

const fxWeight = (f: number, e: Fx) => prog(f, e.at, e.din ?? 8, SOFT) * (e.until !== undefined ? 1 - prog(f, e.until, 8, EASE_IN_OUT) : 1);

/** the blended role colour + strength of one cell at frame f */
export const roleOf = (f: number, fx: Fx[], r: number, c: number) => {
  let col: string | null = null;
  let on = 0;
  let fill = 0;
  for (const e of fx) {
    if (f < e.at) continue;
    if (!e.cells.some((x) => x[0] === r && x[1] === c)) continue;
    const w = fxWeight(f, e);
    if (w <= 0) continue;
    col = col ? mixCss(col, e.color, w) : e.color;
    on = Math.max(on, w);
    fill = Math.max(fill, w * (e.fill ?? 1));
  }
  return { col, on, fill };
};

/* ======================================================================= *
 * GRIDMAP — land / water tiles, colour roles, labels, a scan cursor, and  *
 * an optional morph into a graph (tiles shrink to nodes)                  *
 * ======================================================================= */
export const GridMap: React.FC<{
  g: GridGeo;
  grid: string[];
  /** which characters are land (default "1") */
  landChars?: string;
  at: number;
  until?: number;
  /** per-cell appear stagger (frames per reading-order step) */
  stagger?: number;
  fx?: Fx[];
  labels?: CellLabel[];
  /** show each cell's raw character (1 / 0) from `digitsAt` */
  digitsAt?: number;
  digitsUntil?: number;
  /** digits that appear one cell at a time: frame per cell (reading order) */
  digitsPer?: number[];
  cursor?: { at: number; cell: Cell }[];
  cursorUntil?: number;
  cursorColor?: string;
  /** 0 = tiles, 1 = graph nodes (water fades, land shrinks to circles) */
  nodeAt?: number;
  nodeUntil?: number;
  /** draw water at all (false: only land tiles) */
  water?: boolean;
  /** custom glyph drawn on top of a cell */
  glyph?: (r: number, c: number, f: number) => React.ReactNode;
  /** dim everything except these cells */
  dimOthers?: { at: number; until?: number; cells: Cell[]; amount?: number }[];
}> = ({ g, grid, landChars = "1", at, until, stagger = 2, fx = [], labels = [], digitsAt, digitsUntil, digitsPer, cursor, cursorUntil, cursorColor = C.red, nodeAt, nodeUntil, water = true, glyph, dimOthers = [] }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const R = grid.length;
  const Cn = grid[0].length;
  const nodeT = nodeAt !== undefined ? prog(f, nodeAt, 18, EASE_IN_OUT) * (nodeUntil !== undefined ? 1 - prog(f, nodeUntil, 16, EASE_IN_OUT) : 1) : 0;
  const isLand = (r: number, c: number) => landChars.includes(grid[r][c]);
  const dimOf = (r: number, c: number) => {
    let d = 0;
    for (const e of dimOthers) {
      if (f < e.at || e.cells.some((x) => x[0] === r && x[1] === c)) continue;
      d = Math.max(d, (e.amount ?? 0.7) * prog(f, e.at, 10, SOFT) * (e.until !== undefined ? 1 - prog(f, e.until, 10, EASE_IN_OUT) : 1));
    }
    return d;
  };
  // cursor: glides between cells
  let cur: { x: number; y: number; o: number } | null = null;
  if (cursor && cursor.length && f >= cursor[0].at) {
    let fromR = cursor[0].cell[0];
    let fromC = cursor[0].cell[1];
    let toR = fromR;
    let toC = fromC;
    let start = cursor[0].at;
    for (const k of cursor) {
      if (k.at > f) break;
      const t = prog(k.at, start, 7, EASE_IN_OUT);
      fromR = mix(fromR, toR, t);
      fromC = mix(fromC, toC, t);
      toR = k.cell[0];
      toC = k.cell[1];
      start = k.at;
    }
    const t = prog(f, start, 7, EASE_IN_OUT);
    const rr = mix(fromR, toR, t);
    const cc = mix(fromC, toC, t);
    cur = { x: g.x + cc * (g.cell + g.gap), y: g.y + rr * (g.cell + g.gap), o: prog(f, cursor[0].at, 8, SOFT) * (cursorUntil !== undefined ? 1 - prog(f, cursorUntil, 8, EASE_IN_OUT) : 1) };
  }
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {grid.map((row, r) =>
        row.split("").map((ch, c) => {
          const land = isLand(r, c);
          if (!land && !water) return null;
          const t = prog(f, at + (r * Cn + c) * stagger * 0.5 + (r + c) * stagger * 0.5, 12, SOFT);
          if (t <= 0) return null;
          const { col, on, fill } = roleOf(f, fx, r, c);
          const dim = dimOf(r, c);
          const x = cellX(g, c);
          const y = cellY(g, r);
          if (!land) {
            const wo = t * (1 - 0.75 * nodeT) * (1 - dim * 0.8);
            const ph = (f / 50 + r * 0.7 + c * 0.45) % (Math.PI * 2);
            return (
              <div key={`w${r}-${c}`} style={{ position: "absolute", left: x, top: y, width: g.cell, height: g.cell, opacity: wo, scale: String(0.9 + 0.1 * t) }}>
                <div style={{ position: "absolute", inset: 0, background: on > 0 && col ? mixCss(alpha(C.bgDeep, 0.85), alpha(col, 0.18), fill) : alpha(C.bgDeep, 0.85), border: `2px solid ${on > 0 && col ? mixCss(alpha(C.text, 0.05), col, on) : alpha(C.text, 0.05)}`, clipPath: cut(Math.max(4, g.cell * 0.1)), boxSizing: "border-box" }} />
                <svg width={g.cell} height={g.cell} style={{ position: "absolute", left: 0, top: 0 }}>
                  {[0.38, 0.66].map((yy, k) => (
                    <path
                      key={k}
                      d={`M ${g.cell * 0.2} ${g.cell * yy + Math.sin(ph + k) * 1.5} q ${g.cell * 0.15} ${-g.cell * 0.08} ${g.cell * 0.3} 0 t ${g.cell * 0.3} 0`}
                      stroke={alpha(C.muted, 0.16)}
                      strokeWidth={Math.max(1.5, g.cell * 0.025)}
                      fill="none"
                      strokeLinecap="round"
                    />
                  ))}
                </svg>
              </div>
            );
          }
          // land: a raised tile that can shrink into a graph node
          const size = mix(g.cell, g.cell * 0.46, nodeT);
          const off = (g.cell - size) / 2;
          const c0 = col ?? C.line;
          return (
            <div
              key={`l${r}-${c}`}
              style={{
                position: "absolute",
                left: x + off,
                top: y + off,
                width: size,
                height: size,
                opacity: t * (1 - dim),
                scale: String(0.86 + 0.14 * t),
                borderRadius: `${50 * nodeT}%`,
                background: on > 0 && col ? mixCss(`${C.panel2}`, mixCss(C.panel2, col, 0.32), fill) : C.panel2,
                border: `${Math.max(2, Math.round(g.cell * 0.035))}px solid ${on > 0 ? mixCss(C.line, c0, on) : alpha(C.text, 0.22)}`,
                boxShadow: on > 0 && col ? `0 0 ${18 * on}px ${alpha(col, 0.35 * on)}, inset 0 1px 0 ${alpha(C.text, 0.08)}` : `inset 0 1px 0 ${alpha(C.text, 0.08)}, 0 6px 14px ${alpha("#000000", 0.25)}`,
                clipPath: nodeT > 0.02 ? undefined : cut(Math.max(4, g.cell * 0.12)),
                boxSizing: "border-box",
              }}
            />
          );
        }),
      )}
      {/* raw digits (1 / 0) */}
      {digitsAt !== undefined || digitsPer
        ? grid.map((row, r) =>
            row.split("").map((ch, c) => {
              const da = digitsPer ? digitsPer[r * Cn + c] : (digitsAt as number);
              if (da === undefined) return null;
              const dt = prog(f, da, 6, SOFT) * (digitsUntil !== undefined ? 1 - prog(f, digitsUntil, 8, EASE_IN_OUT) : 1) * (1 - nodeT);
              if (dt <= 0) return null;
              const land = isLand(r, c);
              return (
                <div key={`d${r}-${c}`} style={{ position: "absolute", left: cellX(g, c), top: cellY(g, r), width: g.cell, height: g.cell, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: Math.round(g.cell * 0.42), color: land ? C.text : alpha(C.muted, 0.6), opacity: dt * (1 - dimOf(r, c)), translate: `0px ${(1 - dt) * 6}px` }}>
                  {ch}
                </div>
              );
            }),
          )
        : null}
      {/* custom glyphs */}
      {glyph
        ? grid.map((row, r) =>
            row.split("").map((_, c) => {
              const t = prog(f, at + (r * Cn + c) * stagger * 0.5 + (r + c) * stagger * 0.5, 12, SOFT);
              if (t <= 0) return null;
              return (
                <div key={`g${r}-${c}`} style={{ position: "absolute", left: cellX(g, c), top: cellY(g, r), width: g.cell, height: g.cell, opacity: t * (1 - dimOf(r, c)) }}>
                  {glyph(r, c, f)}
                </div>
              );
            }),
          )
        : null}
      {/* labels */}
      {labels.map((lb, k) => {
        const lt = prog(f, lb.at, 8, SOFT) * (lb.until !== undefined ? 1 - prog(f, lb.until, 8, EASE_IN_OUT) : 1);
        if (lt <= 0) return null;
        const [r, c] = lb.cell;
        return (
          <div
            key={`t${k}`}
            style={{
              position: "absolute",
              left: cellX(g, c),
              top: cellY(g, r),
              width: g.cell,
              height: g.cell,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: lb.mono ? FONT.mono : FONT.display,
              fontWeight: lb.mono ? 700 : 400,
              fontSize: lb.size ?? Math.round(g.cell * 0.5),
              lineHeight: 1,
              paddingTop: lb.mono ? 0 : Math.round(g.cell * 0.05),
              color: lb.color ?? C.text,
              opacity: lt * (1 - dimOf(r, c)),
              scale: String(0.7 + 0.3 * lt),
              textShadow: `0 0 8px ${C.bg}, 0 0 3px ${C.bg}`,
            }}
          >
            {lb.text}
          </div>
        );
      })}
      {cur && cur.o > 0 ? (
        <div style={{ position: "absolute", left: cur.x - 6, top: cur.y - 6, width: g.cell + 12, height: g.cell + 12, border: `4px solid ${cursorColor}`, boxShadow: `0 0 18px ${alpha(cursorColor, 0.55)}`, clipPath: cut(Math.max(5, g.cell * 0.14)), boxSizing: "border-box", opacity: cur.o }} />
      ) : null}
    </div>
  );
};

/** fx that light cells one after another (a flood front): cell i at ats[i] */
export const waveFx = (cells: Cell[], ats: number[], color: string, until?: number, fill = 1): Fx[] => cells.map((cl, i) => ({ at: ats[i], until, color, cells: [cl], fill }));

/* ======================================================================= *
 * EDGES — lines between cell centres (the grid as a graph)                *
 * ======================================================================= */
export const Edges: React.FC<{ g: GridGeo; edges: [Cell, Cell][]; ats: number[]; until?: number; color?: string; width?: number; dashed?: boolean; colors?: (string | undefined)[]; trim?: number }> = ({ g, edges, ats, until, color = C.text, width = 5, dashed, colors, trim = 0 }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: 1 - out, pointerEvents: "none" }}>
      {edges.map(([a, b], i) => {
        const t = prog(f, ats[i] ?? ats[ats.length - 1], 12, EASE_IN_OUT);
        if (t <= 0) return null;
        const ax = cellCX(g, a[1]);
        const ay = cellCY(g, a[0]);
        const bx = cellCX(g, b[1]);
        const by = cellCY(g, b[0]);
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const ux = (bx - ax) / len;
        const uy = (by - ay) / len;
        // trimmed at both ends (stop at the tiles' rims instead of running through them)
        const x1 = ax + ux * trim;
        const y1 = ay + uy * trim;
        const x2 = bx - ux * trim;
        const y2 = by - uy * trim;
        const col = colors?.[i] ?? color;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={mix(x1, x2, t)}
            y2={mix(y1, y2, t)}
            stroke={col}
            strokeWidth={width}
            strokeLinecap="round"
            strokeDasharray={dashed ? `${width * 2} ${width * 2.2}` : undefined}
            opacity={0.9}
            style={{ filter: `drop-shadow(0 0 6px ${alpha(col, 0.5)})` }}
          />
        );
      })}
    </svg>
  );
};

/* ======================================================================= *
 * BADGE — a numbered disc pinned to a cell's corner (island numbers)      *
 * ======================================================================= */
export type Corner = "tl" | "tr" | "bl" | "br" | "c";
export const Badge: React.FC<{ g: GridGeo; cell: Cell; at: number; until?: number; text: React.ReactNode; color?: string; size?: number; corner?: Corner; inset?: number }> = ({ g, cell, at, until, text, color = C.mint, size = 38, corner = "tl", inset = 0 }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 10, SOFT) * (until !== undefined ? 1 - prog(f, until, 8, EASE_IN_OUT) : 1);
  if (t <= 0) return null;
  // a corner of the cell's box, moved `inset` px toward the centre
  const right = corner === "tr" || corner === "br";
  const bottom = corner === "bl" || corner === "br";
  const x = corner === "c" ? cellCX(g, cell[1]) : right ? cellX(g, cell[1]) + g.cell - inset : cellX(g, cell[1]) + inset;
  const y = corner === "c" ? cellCY(g, cell[0]) : bottom ? cellY(g, cell[0]) + g.cell - inset : cellY(g, cell[0]) + inset;
  return (
    <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, background: color, color: C.bg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: size * 0.68, lineHeight: 1, paddingTop: size * 0.06, boxSizing: "border-box", opacity: t, scale: String(0.5 + 0.5 * t), boxShadow: `0 0 ${14 * t}px ${alpha(color, 0.6)}` }}>
      {text}
    </div>
  );
};

/* ======================================================================= *
 * STRIP — a stack or a queue of chips; each chip has an id and glides     *
 * between slots as the states change (push: slides in; pop: lifts out)    *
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
  /** "stack": the top is the right end; "queue": the front is the left end */
  kind?: "stack" | "queue";
  fontSize?: number;
  slots?: number;
}> = ({ x, y, states, label, colorOf, at, until, chipW = 120, chipH = 58, gap = 12, title, kind = "stack", fontSize = 24, slots = 4 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const allIds = Array.from(new Set(states.flatMap((s) => s.ids)));
  const slotX = (i: number) => x + 20 + i * (chipW + gap);
  const boxW = 40 + slots * chipW + (slots - 1) * gap;
  // the state index at frame f
  let si = -1;
  states.forEach((s, i) => {
    if (s.at <= f) si = i;
  });
  const cur = si >= 0 ? states[si] : null;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {title ? <div style={{ position: "absolute", left: x, top: y - 40, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      <div style={{ position: "absolute", left: x, top: y, width: boxW, height: chipH + 24, border: `2px solid ${alpha(C.text, 0.18)}`, borderLeft: kind === "stack" ? `4px solid ${alpha(C.text, 0.35)}` : `2px dashed ${alpha(C.text, 0.25)}`, borderRight: kind === "queue" ? `2px dashed ${alpha(C.text, 0.25)}` : `2px dashed ${alpha(C.text, 0.18)}`, clipPath: cut(12), boxSizing: "border-box", background: alpha(C.bgDeep, 0.5) }} />
      {cur && cur.ids.length === 0 ? (
        <div style={{ position: "absolute", left: x + 24, top: y + 12 + chipH / 2 - 14, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.dim, opacity: prog(f, cur.at + 4, 8, SOFT) }}>EMPTY</div>
      ) : null}
      {allIds.map((id) => {
        // slot index over time: glide between the slots of consecutive states; fade in on entry, out on exit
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
            // re-entered (a second push of the same id)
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
              translate: `${(1 - tin) * (kind === "stack" ? 30 : 30)}px ${-tout * 34}px`,
              background: mixCss(C.panelSolid, alpha(col, 0.2), 0.8),
              border: `2px solid ${col}`,
              clipPath: cut(8),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              ...MONO,
              fontSize,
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
 * GRAPH — free nodes (circles or pills) and edges                         *
 * ======================================================================= */
export type GNode = { id: string; x: number; y: number; label: React.ReactNode; at: number; until?: number; w?: number; h?: number; pill?: boolean; size?: number };
export type GEdge = { a: string; b: string; at: number; until?: number; color?: string; dashed?: boolean; width?: number; arrow?: boolean };
export const GraphView: React.FC<{ nodes: GNode[]; edges: GEdge[]; fx?: { at: number; until?: number; ids: string[]; color: string }[]; r?: number }> = ({ nodes, edges, fx = [], r = 34 }) => {
  const f = useCurrentFrame();
  const byId: Record<string, GNode> = {};
  nodes.forEach((n) => (byId[n.id] = n));
  const roleN = (id: string) => {
    let col: string | null = null;
    let on = 0;
    for (const e of fx) {
      if (f < e.at || !e.ids.includes(id)) continue;
      const w = prog(f, e.at, 8, SOFT) * (e.until !== undefined ? 1 - prog(f, e.until, 8, EASE_IN_OUT) : 1);
      if (w <= 0) continue;
      col = col ? mixCss(col, e.color, w) : e.color;
      on = Math.max(on, w);
    }
    return { col, on };
  };
  const rim = (n: GNode, tx: number, ty: number) => {
    // distance from the centre to the node's outline toward (tx, ty)
    const dx = tx - n.x;
    const dy = ty - n.y;
    const len = Math.hypot(dx, dy) || 1;
    if (!n.pill) return { x: n.x + (dx / len) * (r + 4), y: n.y + (dy / len) * (r + 4) };
    const hw = (n.w ?? 120) / 2 + 4;
    const hh = (n.h ?? 56) / 2 + 4;
    const s = Math.min(hw / Math.max(1e-6, Math.abs(dx)), hh / Math.max(1e-6, Math.abs(dy)));
    return { x: n.x + dx * s, y: n.y + dy * s };
  };
  return (
    <div style={{ ...FULL, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {edges.map((e, i) => {
          const A = byId[e.a];
          const B = byId[e.b];
          if (!A || !B) return null;
          const t = prog(f, e.at, 14, EASE_IN_OUT) * (e.until !== undefined ? 1 - prog(f, e.until, 10, EASE_IN_OUT) : 1);
          if (t <= 0) return null;
          const p1 = rim(A, B.x, B.y);
          const p2 = rim(B, A.x, A.y);
          const x2 = mix(p1.x, p2.x, Math.min(1, prog(f, e.at, 14, EASE_IN_OUT)));
          const y2 = mix(p1.y, p2.y, Math.min(1, prog(f, e.at, 14, EASE_IN_OUT)));
          const col = e.color ?? alpha(C.text, 0.55);
          const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
          return (
            <g key={i} opacity={t}>
              <line x1={p1.x} y1={p1.y} x2={x2} y2={y2} stroke={col} strokeWidth={e.width ?? 4} strokeLinecap="round" strokeDasharray={e.dashed ? "10 9" : undefined} />
              {e.arrow && prog(f, e.at, 14, EASE_IN_OUT) > 0.95 ? (
                <path d={`M ${p2.x} ${p2.y} L ${p2.x - 14 * Math.cos(ang - 0.45)} ${p2.y - 14 * Math.sin(ang - 0.45)} L ${p2.x - 14 * Math.cos(ang + 0.45)} ${p2.y - 14 * Math.sin(ang + 0.45)} Z`} fill={col} />
              ) : null}
            </g>
          );
        })}
      </svg>
      {nodes.map((n) => {
        const t = prog(f, n.at, 12, SOFT) * (n.until !== undefined ? 1 - prog(f, n.until, 10, EASE_IN_OUT) : 1);
        if (t <= 0) return null;
        const { col, on } = roleN(n.id);
        const w = n.pill ? n.w ?? 120 : 2 * r;
        const h = n.pill ? n.h ?? 56 : 2 * r;
        return (
          <div
            key={n.id}
            style={{
              position: "absolute",
              left: n.x - w / 2,
              top: n.y - h / 2,
              width: w,
              height: h,
              borderRadius: n.pill ? 12 : "50%",
              background: on > 0 && col ? mixCss(C.panel2, mixCss(C.panel2, col, 0.3), on) : C.panel2,
              border: `3px solid ${on > 0 && col ? mixCss(alpha(C.text, 0.3), col, on) : alpha(C.text, 0.3)}`,
              boxShadow: on > 0 && col ? `0 0 ${18 * on}px ${alpha(col, 0.4 * on)}` : `0 6px 14px ${alpha("#000000", 0.3)}`,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: n.pill ? FONT.mono : FONT.display,
              fontWeight: n.pill ? 700 : 400,
              fontSize: n.size ?? (n.pill ? 26 : r * 1.05),
              lineHeight: 1,
              paddingTop: n.pill ? 0 : 4,
              color: C.text,
              opacity: t,
              scale: String(0.7 + 0.3 * t),
              whiteSpace: "nowrap",
            }}
          >
            {n.label}
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * MEGAGRID — the 300 x 300 constraint map (an SVG pattern, not 90,000     *
 * elements). sweepAt: one pass over every cell (a few visits per cell).   *
 * snakeAt: the recursive flood — it visits column 0 downward, column 1    *
 * upward, … (the order compute_numbers.py checks): the visited region     *
 * grows column by column, its head glows; limitAt turns it red.           *
 * ======================================================================= */
export const MegaGrid: React.FC<{ x: number; y: number; size: number; n: number; at: number; until?: number; sweepAt?: number; snakeAt?: number; snakeDur?: number; limitAt?: number }> = ({ x, y, size, n, at, until, sweepAt, snakeAt, snakeDur = 60, limitAt }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const px = size / n;
  const limitT = limitAt !== undefined ? prog(f, limitAt, 10, SOFT) : 0;
  const col = mixCss(C.amber, C.red, limitT);
  // the snake: cells visited so far (= the call depth: nothing returns until the very end)
  const st = snakeAt !== undefined ? prog(f, snakeAt, snakeDur, (q) => q) : 0;
  const depth = Math.round(st * n * n);
  const fullCols = Math.floor(depth / n);
  const rem = depth - fullCols * n;
  const headCol = Math.min(n - 1, fullCols);
  const down = headCol % 2 === 0;
  const headRow = fullCols >= n ? (n % 2 === 0 ? 0 : n - 1) : down ? Math.max(0, rem - 1) : n - Math.max(1, rem);
  const hx = x + headCol * px + px / 2;
  const hy = y + headRow * px + px / 2;
  // the sweep: a bright band passing over the whole grid once
  const sw = sweepAt !== undefined ? prog(f, sweepAt, 24, EASE_IN_OUT) : 0;
  const swO = sweepAt !== undefined ? prog(f, sweepAt, 6, SOFT) * (1 - prog(f, sweepAt + 22, 10, EASE_IN_OUT)) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <pattern id="ep12mega" x={x} y={y} width={px * 10} height={px * 10} patternUnits="userSpaceOnUse">
            <rect width={px * 10} height={px * 10} fill={alpha(C.panel2, 0.9)} />
            {Array.from({ length: 10 }, (_, k) => (
              <React.Fragment key={k}>
                <line x1={k * px} y1={0} x2={k * px} y2={px * 10} stroke={alpha(C.text, k === 0 ? 0.16 : 0.06)} strokeWidth={k === 0 ? 1 : 0.6} />
                <line x1={0} y1={k * px} x2={px * 10} y2={k * px} stroke={alpha(C.text, k === 0 ? 0.16 : 0.06)} strokeWidth={k === 0 ? 1 : 0.6} />
              </React.Fragment>
            ))}
          </pattern>
          <linearGradient id="ep12sweep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.mint} stopOpacity={0} />
            <stop offset="0.85" stopColor={C.mint} stopOpacity={0.45} />
            <stop offset="1" stopColor={C.mint} stopOpacity={0.9} />
          </linearGradient>
        </defs>
        <rect x={x} y={y} width={size} height={size} fill="url(#ep12mega)" stroke={alpha(C.text, 0.35)} strokeWidth={2} />
        {swO > 0 ? <rect x={x} y={y} width={size} height={Math.max(2, size * sw)} fill="url(#ep12sweep)" opacity={swO} /> : null}
        {depth > 0 ? (
          <g>
            {fullCols > 0 ? <rect x={x} y={y} width={Math.min(n, fullCols) * px} height={size} fill={alpha(col, 0.5)} /> : null}
            {fullCols < n && rem > 0 ? <rect x={x + fullCols * px} y={down ? y : y + size - rem * px} width={px} height={rem * px} fill={alpha(col, 0.8)} /> : null}
            <circle cx={hx} cy={hy} r={7} fill={col} style={{ filter: `drop-shadow(0 0 8px ${alpha(col, 0.9)})` }} />
          </g>
        ) : null}
      </svg>
    </div>
  );
};
