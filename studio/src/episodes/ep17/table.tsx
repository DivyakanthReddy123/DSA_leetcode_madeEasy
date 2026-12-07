import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, glide, HEAD, MONO, Morph, SOFT, vis } from "./kit";

/* ======================================================================= *
 * KNAPSACK & INTERVAL DP — ep17's own pieces: the DP table (adapted from   *
 * ep16: number headers, an optional upper triangle, base cells), movable   *
 * number tiles, and the skip / take diagram for the knapsack cousins.      *
 * ======================================================================= */

export type Cell = [number, number];
export type TableGeo = { x: number; y: number; cell: number; gap: number };
export const cellX = (g: TableGeo, j: number) => g.x + j * (g.cell + g.gap);
export const cellY = (g: TableGeo, i: number) => g.y + i * (g.cell + g.gap);
export const cellCX = (g: TableGeo, j: number) => cellX(g, j) + g.cell / 2;
export const cellCY = (g: TableGeo, i: number) => cellY(g, i) + g.cell / 2;
/** header boxes: row labels left of column 0, column labels above row 0 */
export const HEAD_BOX = 62;
export const rowHeadCX = (g: TableGeo) => g.x - 14 - HEAD_BOX / 2;
export const colHeadCY = (g: TableGeo) => g.y - 14 - HEAD_BOX / 2;

export type ValEv = { at: number; v: string | number | null; color?: string };
export type CellFx = { at: number; until?: number; cells: Cell[]; color: string; fill?: number; width?: number };
export type CellPulse = { at: number; cells: Cell[]; color: string; dur?: number };
export type CellArrow = { from: Cell; to: Cell; at: number; until?: number; color: string; width?: number; dashed?: boolean; travel?: boolean; trim?: number; bend?: number };
export type HeaderFx = { at: number; until?: number; rows?: number[]; cols?: number[]; color: string; fill?: number };
export type Fly = { at: number; dur: number; rows: { cx: number; cy: number; size: number }[] };
export const key = (i: number, j: number) => `${i},${j}`;

/** weight 0..1 of a timed effect (eases in over `din`, out over `dout`) */
export const wOf = (f: number, at: number, until: number | undefined, din = 10, dout = 10) => prog(f, at, din, SOFT) * (until !== undefined ? 1 - prog(f, until, dout, EASE_IN_OUT) : 1);

export const DPTable: React.FC<{
  g: TableGeo;
  /** labels for every row / column, index 0 included ('{}' renders as the empty set) */
  rowLabels: string[];
  colLabels: string[];
  at: number;
  until?: number;
  headersAt?: number;
  indexAt?: number;
  /** index names shown in the corner ("i \\ c") and whether the column indices are drawn (their headers may already be them) */
  rowIndexName?: string;
  colIndexName?: string;
  colIndex?: boolean;
  rowIndex?: boolean;
  fly?: Fly;
  vals?: Record<string, ValEv[]>;
  fx?: CellFx[];
  pulses?: CellPulse[];
  arrows?: CellArrow[];
  headerFx?: HeaderFx[];
  cursor?: { at: number; cell: Cell }[];
  cursorUntil?: number;
  cursorColor?: string;
  cursorGlide?: number;
  dim?: { at: number; until?: number; amount: number }[];
  valueSize?: number;
  headSize?: number;
  stagger?: number;
  cellsAt?: number;
  /** which cells exist (default: all) */
  cellOn?: (i: number, j: number) => boolean;
  /** darker "base case" cells */
  baseCell?: (i: number, j: number) => boolean;
}> = ({
  g,
  rowLabels,
  colLabels,
  at,
  until,
  headersAt,
  indexAt,
  rowIndexName = "i",
  colIndexName = "j",
  colIndex = true,
  rowIndex = true,
  fly,
  vals = {},
  fx = [],
  pulses = [],
  arrows = [],
  headerFx = [],
  cursor = [],
  cursorUntil,
  cursorColor = C.amber,
  cursorGlide = 10,
  dim = [],
  valueSize,
  headSize = 36,
  stagger = 2,
  cellsAt,
  cellOn,
  baseCell,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const R = rowLabels.length;
  const Cn = colLabels.length;
  let dimT = 0;
  for (const d of dim) dimT = Math.max(dimT, d.amount * wOf(f, d.at, d.until, 12, 12));
  const vs = valueSize ?? Math.round(g.cell * 0.5);
  const hAt = headersAt ?? at;
  // per-cell overlays: one per active highlight and one per active read pulse, each fading on its own over a
  // constant base, so a highlight never switches the cell's background or border width in a single frame
  type Ov = { color: string; w: number; fill: number; width: number; glow: number };
  const overlaysOf = (i: number, j: number): Ov[] => {
    const ovs: Ov[] = [];
    for (const e of fx) {
      if (f < e.at || !e.cells.some(([a, b]) => a === i && b === j)) continue;
      const t = wOf(f, e.at, e.until, 10, 10);
      if (t > 0) ovs.push({ color: e.color, w: t, fill: e.fill ?? 0.16, width: e.width ?? 3, glow: 14 });
    }
    for (const q of pulses) {
      if (f < q.at || f > q.at + (q.dur ?? 16) + 16 || !q.cells.some(([a, b]) => a === i && b === j)) continue;
      const t = prog(f, q.at, 6, EASE_IN_OUT) * (1 - prog(f, q.at + (q.dur ?? 16), 14, EASE_IN_OUT));
      if (t > 0) ovs.push({ color: q.color, w: t, fill: 0.25, width: 3, glow: 20 });
    }
    return ovs;
  };
  const curO = cursor.length ? prog(f, cursor[0].at, 8, SOFT) * (cursorUntil !== undefined ? 1 - prog(f, cursorUntil, 10, EASE_IN_OUT) : 1) : 0;
  const curI = cursor.length ? glide(f, cursor.map((c) => ({ at: c.at, v: c.cell[0] })), cursorGlide) : 0;
  const curJ = cursor.length ? glide(f, cursor.map((c) => ({ at: c.at, v: c.cell[1] })), cursorGlide) : 0;
  const headerOverlays = (kind: "r" | "c", idx: number): Ov[] => {
    const ovs: Ov[] = [];
    for (const h of headerFx) {
      const list = kind === "r" ? h.rows : h.cols;
      if (!list || !list.includes(idx) || f < h.at) continue;
      const t = wOf(f, h.at, h.until, 10, 10);
      if (t > 0) ovs.push({ color: h.color, w: t, fill: h.fill ?? 0.2, width: 3, glow: 18 });
    }
    return ovs;
  };
  const headerBox = (kind: "r" | "c", idx: number, label: string) => {
    const flying = fly && kind === "r" && idx > 0 && fly.rows[idx - 1];
    const appear = flying ? fly.at : hAt + 3 * idx;
    const t = prog(f, appear, 12, SOFT);
    if (t <= 0) return null;
    let cx = kind === "r" ? rowHeadCX(g) : cellCX(g, idx);
    let cy = kind === "r" ? cellCY(g, idx) : colHeadCY(g);
    let size = HEAD_BOX;
    let fs = headSize;
    if (flying && fly) {
      const from = fly.rows[idx - 1];
      const flyT = prog(f, fly.at, fly.dur, EASE_IN_OUT);
      cx = mix(from.cx, cx, flyT);
      cy = mix(from.cy, cy, flyT);
      size = mix(from.size, HEAD_BOX, flyT);
      fs = mix(from.size * 0.56, headSize, flyT);
    }
    const hov = headerOverlays(kind, idx);
    const lead = hov.length ? hov.reduce((m, q) => (q.w > m.w ? q : m)) : null;
    const empty = label === "{}" || label === '""';
    return (
      <div
        key={`${kind}${idx}`}
        style={{
          position: "absolute",
          left: cx - size / 2,
          top: cy - size / 2,
          width: size,
          height: size,
          opacity: flying ? 1 : t,
          translate: flying ? undefined : kind === "r" ? `${(1 - t) * -14}px 0px` : `0px ${(1 - t) * -14}px`,
        }}
      >
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${alpha(C.text, 0.4)}`, clipPath: cut(Math.round(size * 0.14)), boxSizing: "border-box" }} />
        {hov.map((q, k) => (
          <div key={k} style={{ position: "absolute", inset: 0, opacity: q.w, background: alpha(q.color, Math.min(0.6, q.fill * 1.5)), border: `3px solid ${q.color}`, clipPath: cut(Math.round(size * 0.14)), boxSizing: "border-box", boxShadow: `0 0 ${q.glow}px ${alpha(q.color, 0.4)}` }} />
        ))}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: empty ? FONT.mono : FONT.display,
            fontWeight: empty ? 700 : 400,
            fontSize: empty ? Math.round(fs * 0.62) : fs,
            paddingTop: empty ? 0 : Math.round(fs * 0.1),
            lineHeight: 1,
            color: empty ? C.dim : lead ? mixCss(C.text, lead.color, 0.35 * lead.w) : C.text,
          }}
        >
          {label}
        </div>
      </div>
    );
  };
  return (
    <div style={{ ...FULL, opacity: o * (1 - dimT), pointerEvents: "none" }}>
      {indexAt !== undefined
        ? (() => {
            const t = prog(f, indexAt, 12, SOFT);
            if (t <= 0) return null;
            return (
              <>
                <div style={{ position: "absolute", left: rowHeadCX(g) - HEAD_BOX / 2 - 40, top: colHeadCY(g) - 14, ...MONO, fontSize: 20, color: C.amber, opacity: t }}>{`${rowIndexName}\\${colIndexName}`}</div>
                {(rowIndex ? rowLabels : []).map((_, i) => (
                  <div key={`ri${i}`} style={{ position: "absolute", left: rowHeadCX(g) - HEAD_BOX / 2 - 36, top: cellCY(g, i) - 13, width: 24, textAlign: "right", ...MONO, fontWeight: 500, fontSize: 21, color: C.amber, opacity: t * 0.85 }}>
                    {i}
                  </div>
                ))}
                {colIndex
                  ? colLabels.map((_, j) => (
                      <div key={`ci${j}`} style={{ position: "absolute", left: cellCX(g, j) - 20, width: 40, textAlign: "center", top: colHeadCY(g) - HEAD_BOX / 2 - 34, ...MONO, fontWeight: 500, fontSize: 21, color: C.amber, opacity: t * 0.85 }}>
                        {j}
                      </div>
                    ))
                  : null}
              </>
            );
          })()
        : null}
      {Array.from({ length: R }, (_, i) =>
        Array.from({ length: Cn }, (_, j) => {
          if (cellOn && !cellOn(i, j)) return null;
          const t = prog(f, (cellsAt ?? at) + (i + j) * stagger, 10, SOFT);
          if (t <= 0) return null;
          const ovs = overlaysOf(i, j);
          const evs = vals[key(i, j)] ?? [];
          const isBase = baseCell ? baseCell(i, j) : false;
          const bg0 = isBase ? alpha(C.bgDeep, 0.7) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`;
          const clip = cut(Math.round(g.cell * 0.13));
          return (
            <div key={key(i, j)} style={{ position: "absolute", left: cellX(g, j), top: cellY(g, i), width: g.cell, height: g.cell, opacity: t, scale: String(0.92 + 0.08 * t) }}>
              <div style={{ position: "absolute", inset: 0, background: bg0, border: `3px solid ${C.line}`, clipPath: clip, boxSizing: "border-box" }} />
              {ovs.map((q, k) => (
                <div key={k} style={{ position: "absolute", inset: 0, opacity: q.w, background: alpha(q.color, Math.min(0.6, q.fill * 1.6)), border: `${q.width}px solid ${q.color}`, clipPath: clip, boxSizing: "border-box", boxShadow: `0 0 ${q.glow}px ${alpha(q.color, 0.4)}` }} />
              ))}
              {evs.length ? (
                <div style={{ position: "absolute", left: 0, top: Math.round(g.cell / 2 - vs * 0.47), width: g.cell }}>
                  <Morph
                    dur={8}
                    dy={10}
                    center
                    states={[
                      { at: -1e6, text: <div style={{ width: g.cell, height: vs }} /> },
                      ...evs.map((e) => ({
                        at: e.at,
                        text: (
                          <div style={{ width: g.cell, textAlign: "center", fontFamily: FONT.display, fontSize: vs, lineHeight: 1, paddingTop: Math.round(vs * 0.06), color: e.color ?? C.text }}>
                            {e.v === null ? "" : e.v}
                          </div>
                        ),
                      })),
                    ]}
                  />
                </div>
              ) : null}
            </div>
          );
        }),
      )}
      {rowLabels.map((l, i) => headerBox("r", i, l))}
      {colLabels.map((l, j) => headerBox("c", j, l))}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {arrows.map((a, k) => {
          const ao = wOf(f, a.at, a.until, 6, 10);
          if (ao <= 0) return null;
          const x1 = cellCX(g, a.from[1]);
          const y1 = cellCY(g, a.from[0]);
          const x2 = cellCX(g, a.to[1]);
          const y2 = cellCY(g, a.to[0]);
          const len = Math.hypot(x2 - x1, y2 - y1);
          const trim = a.trim ?? g.cell * 0.3;
          const ux = (x2 - x1) / len;
          const uy = (y2 - y1) / len;
          const sx = x1 + ux * trim;
          const sy = y1 + uy * trim;
          const ex = x2 - ux * trim;
          const ey = y2 - uy * trim;
          const t = prog(f, a.at, 10, EASE_IN_OUT);
          const bend = a.bend ?? 0;
          // a gentle bend (perpendicular offset of the midpoint) keeps long arrows off the cells they pass
          const mx = (sx + ex) / 2 - uy * bend;
          const my = (sy + ey) / 2 + ux * bend;
          const qx = (u: number) => (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * mx + u * u * ex;
          const qy = (u: number) => (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * my + u * u * ey;
          const hs = 11;
          const tx = qx(Math.min(1, t)) - qx(Math.max(0, Math.min(1, t) - 0.02));
          const ty = qy(Math.min(1, t)) - qy(Math.max(0, Math.min(1, t) - 0.02));
          const ang = Math.atan2(ty, tx || 1e-6);
          const wdt = a.width ?? 5;
          const hx = qx(t);
          const hy = qy(t);
          const d = `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`;
          return (
            <g key={k} opacity={ao}>
              <path d={d} pathLength={a.dashed ? undefined : 1} stroke={a.color} strokeWidth={wdt} fill="none" strokeLinecap="round" strokeDasharray={a.dashed ? "8 8" : "1 1"} strokeDashoffset={a.dashed ? undefined : 1 - t * 0.985} style={{ filter: `drop-shadow(0 0 6px ${alpha(a.color, 0.7)})` }} />
              {t > 0.25 ? (
                <path d={`M ${hx} ${hy} L ${hx - hs * Math.cos(ang - 0.5)} ${hy - hs * Math.sin(ang - 0.5)} L ${hx - hs * Math.cos(ang + 0.5)} ${hy - hs * Math.sin(ang + 0.5)} Z`} fill={a.color} opacity={prog(f, a.at + 2, 6, SOFT)} />
              ) : null}
              {a.travel && f > a.at + 12
                ? (() => {
                    const per = 34;
                    const s = ((f - a.at - 12) % per) / per;
                    return <circle cx={qx(s)} cy={qy(s)} r={5} fill={a.color} opacity={Math.sin(Math.PI * s) * 0.9} />;
                  })()
                : null}
            </g>
          );
        })}
      </svg>
      {curO > 0 ? (
        <div
          style={{
            position: "absolute",
            left: g.x + curJ * (g.cell + g.gap) - 7,
            top: g.y + curI * (g.cell + g.gap) - 7,
            width: g.cell + 14,
            height: g.cell + 14,
            border: `4px solid ${cursorColor}`,
            clipPath: cut(Math.round(g.cell * 0.16)),
            boxSizing: "border-box",
            opacity: curO,
            boxShadow: `0 0 ${16 + 6 * pulse(f, 30)}px ${alpha(cursorColor, 0.6)}`,
          }}
        />
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 * MOVABLE TILES — number tiles that glide between key positions            *
 * (the job queue → two server lanes → the table's row headers)             *
 * ======================================================================= */
export type TileKey = { at: number; x: number; y: number; dur?: number; w?: number; h?: number };
export type MTile = { v: string | number; keys: TileKey[]; at: number; until?: number; color?: (f: number) => string | null; w?: number; h?: number };
export const MoveTiles: React.FC<{ tiles: MTile[]; size: number; fx?: { at: number; until?: number; idx: number[]; color: string }[]; strike?: { at: number; until?: number; idx: number[] }[]; outDur?: number }> = ({ tiles, size, fx = [], strike = [], outDur = 10 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ ...FULL, pointerEvents: "none" }}>
      {tiles.map((tl, k) => {
        const t = prog(f, tl.at, 12, SOFT);
        const out = tl.until !== undefined ? prog(f, tl.until, outDur, EASE_IN_OUT) : 0;
        if (t <= 0 || out >= 1) return null;
        // position: glide from key to key (each key eases over its own duration, starting from where the tile is)
        let x = tl.keys[0].x;
        let y = tl.keys[0].y;
        let w = tl.w ?? size;
        let h = tl.h ?? size;
        for (const kk of tl.keys.slice(1)) {
          const u = prog(f, kk.at, kk.dur ?? 16, EASE_IN_OUT);
          x = mix(x, kk.x, u);
          y = mix(y, kk.y, u);
          if (kk.w !== undefined) w = mix(w, kk.w, u);
          if (kk.h !== undefined) h = mix(h, kk.h, u);
        }
        const ovs: { color: string; w: number }[] = [];
        for (const e of fx) {
          if (!e.idx.includes(k) || f < e.at) continue;
          const q = wOf(f, e.at, e.until, 10, 10);
          if (q > 0) ovs.push({ color: e.color, w: q });
        }
        const lead = ovs.length ? ovs.reduce((m, q) => (q.w > m.w ? q : m)) : null;
        const st = strike.find((s) => s.idx.includes(k) && f >= s.at);
        const sT = st ? prog(f, st.at, 10, EASE_IN_OUT) * (st.until !== undefined ? 1 - prog(f, st.until, 10, EASE_IN_OUT) : 1) : 0;
        const fs = Math.round(h * 0.56);
        return (
          <div key={k} style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: t * (1 - out), translate: `0px ${(1 - t) * 16}px` }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${alpha(C.text, 0.4)}`, clipPath: cut(Math.round(Math.min(w, h) * 0.14)), boxSizing: "border-box" }} />
            {ovs.map((q, qi) => (
              <div key={qi} style={{ position: "absolute", inset: 0, opacity: q.w, background: alpha(q.color, 0.26), border: `3px solid ${q.color}`, clipPath: cut(Math.round(Math.min(w, h) * 0.14)), boxSizing: "border-box", boxShadow: `0 0 18px ${alpha(q.color, 0.4)}` }} />
            ))}
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: fs, paddingTop: Math.round(fs * 0.1), lineHeight: 1, color: lead ? mixCss(C.text, lead.color, 0.35 * lead.w) : C.text }}>{tl.v}</div>
            {sT > 0 ? <div style={{ position: "absolute", left: 8, top: h / 2 - 3, height: 6, width: (w - 16) * sT, background: C.red, boxShadow: `0 0 10px ${alpha(C.red, 0.7)}`, rotate: "-24deg" }} /> : null}
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * SKIP / TAKE DIAGRAM — the cell and the two cells it reads; each state    *
 * names one cousin (can / count / reuse / two limits)                      *
 * ======================================================================= */
export type STState = {
  at: number;
  /** the combine written in the cell (or, +, min, max) */
  op: string;
  opColor?: string;
  /** where the take reads from: the row above (0/1) or this row (reuse) */
  takeRow: "above" | "same";
  skipLabel?: string;
  takeLabel?: string;
  /** a second capacity axis drawn behind the cell */
  second?: boolean;
  note?: React.ReactNode;
};
export const SkipTake: React.FC<{ x: number; y: number; cell?: number; at: number; until?: number; states: STState[] }> = ({ x, y, cell = 96, at, until, states }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const gapX = 190; // "x columns to the left"
  const gapY = 70;
  const cellPos: [number, number] = [x + cell + gapX, y + cell + gapY];
  const upPos: [number, number] = [x + cell + gapX, y];
  // the take box glides between the row above and this row
  let sameT = states[0]?.takeRow === "same" ? 1 : 0;
  for (const s of states.slice(1)) sameT = mix(sameT, s.takeRow === "same" ? 1 : 0, prog(f, s.at, 16, EASE_IN_OUT));
  const takePos: [number, number] = [x, mix(y, y + cell + gapY, sameT)];
  let secondT = states[0]?.second ? 1 : 0;
  for (const s of states.slice(1)) secondT = mix(secondT, s.second ? 1 : 0, prog(f, s.at, 14, EASE_IN_OUT));
  const box = (pos: [number, number], color: string, glyph: string, isCell = false, k = "") => (
    <div key={k} style={{ position: "absolute", left: pos[0], top: pos[1], width: cell, height: cell }}>
      <div style={{ position: "absolute", inset: 0, background: isCell ? mixCss(C.panelSolid, color, 0.2) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${color}`, clipPath: cut(12), boxSizing: "border-box", boxShadow: isCell ? `0 0 ${14 + 6 * pulse(f, 50)}px ${alpha(color, 0.35)}` : undefined }} />
      {glyph ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 22, color: C.dim }}>{glyph}</div> : null}
    </div>
  );
  const arrow = (from: [number, number], to: [number, number], color: string, w: number, k: string) => {
    const x1 = from[0] + cell / 2;
    const y1 = from[1] + cell / 2;
    const x2 = to[0] + cell / 2;
    const y2 = to[1] + cell / 2;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    // trim to the box edges (boxes are squares)
    const tr = (cell / 2) / Math.max(Math.abs(ux), Math.abs(uy)) + 6;
    const sx = x1 + ux * tr;
    const sy = y1 + uy * tr;
    const ex = x2 - ux * (tr + 4);
    const ey = y2 - uy * (tr + 4);
    const ang = Math.atan2(uy, ux);
    const hs = 14;
    const per = 40;
    const sw = (((f - at) % per) + per) % per / per;
    return (
      <g key={k} opacity={w}>
        <line x1={sx} y1={sy} x2={ex - ux * 8} y2={ey - uy * 8} stroke={color} strokeWidth={6} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 8px ${alpha(color, 0.7)})` }} />
        <path d={`M ${ex} ${ey} L ${ex - hs * Math.cos(ang - 0.5)} ${ey - hs * Math.sin(ang - 0.5)} L ${ex - hs * Math.cos(ang + 0.5)} ${ey - hs * Math.sin(ang + 0.5)} Z`} fill={color} />
        <circle cx={mix(sx, ex, sw)} cy={mix(sy, ey, sw)} r={5} fill={color} opacity={Math.sin(Math.PI * sw) * 0.9} />
      </g>
    );
  };
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {secondT > 0.01 ? (
        <>
          {/* the second capacity: a ghost layer behind every box */}
          {[upPos, takePos, cellPos].map((p, k) => (
            <div key={`g${k}`} style={{ position: "absolute", left: p[0] + 22, top: p[1] - 22, width: cell, height: cell, border: `3px dashed ${alpha(C.cyan, 0.7)}`, clipPath: cut(12), boxSizing: "border-box", opacity: secondT }} />
          ))}
        </>
      ) : null}
      {box(upPos, alpha(C.text, 0.4), "c", false, "up")}
      {box(takePos, alpha(C.text, 0.4), "c − x", false, "take")}
      {box(cellPos, C.red, "", true, "cell")}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {arrow(upPos, cellPos, C.amber, 1, "a-up")}
        {arrow(takePos, cellPos, C.mint, 1, "a-take")}
      </svg>
      {/* labels: skip above-right of the up box, take left of the take box */}
      <div style={{ position: "absolute", left: upPos[0] + cell + 16, top: upPos[1] + cell / 2 - 16 }}>
        <Morph dur={10} dy={8} states={states.map((s) => ({ at: s.at, text: <div style={{ ...MONO, fontSize: 24, color: C.amber, whiteSpace: "nowrap" }}>{s.skipLabel ?? "↑ SKIP x"}</div> }))} />
      </div>
      <div style={{ position: "absolute", left: takePos[0] - 16 - 300, top: takePos[1] + cell / 2 - 16, width: 300 }}>
        <Morph dur={10} dy={8} states={states.map((s) => ({ at: s.at, text: <div style={{ width: 300, ...MONO, fontSize: 24, color: C.mint, whiteSpace: "nowrap", textAlign: "right" }}>{s.takeLabel ?? "TAKE x"}</div> }))} />
      </div>
      {/* the combine in the cell */}
      <div style={{ position: "absolute", left: cellPos[0], top: cellPos[1] + cell / 2 - 22, width: cell }}>
        <Morph dur={10} dy={8} center states={states.map((s) => ({ at: s.at, text: <div style={{ width: cell, textAlign: "center", ...MONO, fontSize: s.op.length > 3 ? 28 : 36, color: s.opColor ?? C.text, lineHeight: "44px" }}>{s.op}</div> }))} />
      </div>
      {/* the note under the diagram */}
      <div style={{ position: "absolute", left: x, top: y + 2 * cell + gapY + 30 }}>
        <Morph dur={10} dy={10} states={states.map((s) => ({ at: s.at, text: s.note ? <div style={{ whiteSpace: "nowrap" }}>{s.note}</div> : <div style={{ height: 30 }} /> }))} />
      </div>
    </div>
  );
};

/* ======================================================================= *
 * BRACKET — a bracket over (or under) a span of tiles, with a label        *
 * ======================================================================= */
export const Bracket: React.FC<{ x1: number; x2: number; y: number; at: number; until?: number; color: string; label?: React.ReactNode; below?: boolean; glideTo?: { at: number; x1: number; x2: number; dur?: number }[] }> = ({ x1, x2, y, at, until, color, label, below, glideTo = [] }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  let a = x1;
  let b = x2;
  for (const gk of glideTo) {
    const u = prog(f, gk.at, gk.dur ?? 14, EASE_IN_OUT);
    a = mix(a, gk.x1, u);
    b = mix(b, gk.x2, u);
  }
  const t = prog(f, at, 12, EASE_IN_OUT);
  const mid = (a + b) / 2;
  const half = ((b - a) / 2) * t;
  const dy = below ? 14 : -14;
  const d = `M ${mid - half} ${y} L ${mid - half} ${y + dy} L ${mid + half} ${y + dy} L ${mid + half} ${y}`;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={d} stroke={color} strokeWidth={4} fill="none" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 6px ${alpha(color, 0.6)})` }} />
      </svg>
      {label ? (
        <div style={{ position: "absolute", left: mid, top: below ? y + dy + 10 : y + dy - 40, translate: "-50% 0px", ...HEAD, fontSize: 22, letterSpacing: 3, color, whiteSpace: "nowrap", opacity: prog(f, at + 6, 10, SOFT) }}>{label}</div>
      ) : null}
    </div>
  );
};
