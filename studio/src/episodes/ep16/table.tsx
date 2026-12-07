import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, glide, HEAD, MONO, Morph, SOFT, vis } from "./kit";

/* ======================================================================= *
 * TWO STRINGS, ONE TABLE — ep16's own pieces: the DP table (one cell per  *
 * pair of prefixes), letter tiles with the links between two words, and   *
 * the neighbour diagram (diagonal, up, left -> the cell) for the variants. *
 * ======================================================================= */

export type Cell = [number, number];
export type TableGeo = { x: number; y: number; cell: number; gap: number };
export const cellX = (g: TableGeo, j: number) => g.x + j * (g.cell + g.gap);
export const cellY = (g: TableGeo, i: number) => g.y + i * (g.cell + g.gap);
export const cellCX = (g: TableGeo, j: number) => cellX(g, j) + g.cell / 2;
export const cellCY = (g: TableGeo, i: number) => cellY(g, i) + g.cell / 2;
/** header boxes: row letters left of column 0, column letters above row 0 */
export const HEAD_BOX = 62;
export const rowHeadCX = (g: TableGeo) => g.x - 14 - HEAD_BOX / 2;
export const colHeadCY = (g: TableGeo) => g.y - 14 - HEAD_BOX / 2;

export type ValEv = { at: number; v: string | number | null; color?: string };
export type CellFx = { at: number; until?: number; cells: Cell[]; color: string; fill?: number; width?: number };
export type CellPulse = { at: number; cells: Cell[]; color: string; dur?: number };
export type CellArrow = { from: Cell; to: Cell; at: number; until?: number; color: string; width?: number; dashed?: boolean; travel?: boolean; trim?: number };
export type HeaderFx = { at: number; until?: number; rows?: number[]; cols?: number[]; color: string; fill?: number };
export type Fly = { at: number; dur: number; rows: { cx: number; cy: number; size: number }[]; cols: { cx: number; cy: number; size: number }[] };
export const key = (i: number, j: number) => `${i},${j}`;

/** weight 0..1 of a timed effect (eases in over `din`, out over `dout`) */
const wOf = (f: number, at: number, until: number | undefined, din = 10, dout = 10) => prog(f, at, din, SOFT) * (until !== undefined ? 1 - prog(f, until, dout, EASE_IN_OUT) : 1);

export const DPTable: React.FC<{
  g: TableGeo;
  /** labels for every row / column, index 0 included ('""' for the empty prefix) */
  rowLabels: string[];
  colLabels: string[];
  at: number;
  until?: number;
  /** when each header appears (default: with the grid); index 0 headers can come later (emptyAt) */
  headersAt?: number;
  emptyAt?: number;
  indexAt?: number;
  fly?: Fly;
  vals?: Record<string, ValEv[]>;
  fx?: CellFx[];
  pulses?: CellPulse[];
  arrows?: CellArrow[];
  headerFx?: HeaderFx[];
  cursor?: { at: number; cell: Cell }[];
  cursorUntil?: number;
  cursorColor?: string;
  /** frames the cursor takes to glide from cell to cell */
  cursorGlide?: number;
  dim?: { at: number; until?: number; amount: number }[];
  valueSize?: number;
  headSize?: number;
  /** grid cells appear one diagonal at a time from `cellsAt` (default `at`; frames per diagonal) */
  stagger?: number;
  cellsAt?: number;
  hideIndex0Values?: boolean;
}> = ({ g, rowLabels, colLabels, at, until, headersAt, emptyAt, indexAt, fly, vals = {}, fx = [], pulses = [], arrows = [], headerFx = [], cursor = [], cursorUntil, cursorColor = C.amber, cursorGlide = 10, dim = [], valueSize, headSize = 36, stagger = 2, cellsAt }) => {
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
  // the cursor glides between cells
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
    const appear = idx === 0 && emptyAt !== undefined ? emptyAt : fly && idx > 0 ? fly.at : hAt + (idx === 0 ? 0 : 3 * idx);
    const t = prog(f, appear, 12, SOFT);
    if (t <= 0) return null;
    let cx = kind === "r" ? rowHeadCX(g) : cellCX(g, idx);
    let cy = kind === "r" ? cellCY(g, idx) : colHeadCY(g);
    let size = HEAD_BOX;
    let fs = headSize;
    let flyT = 1;
    if (fly && idx > 0) {
      const from = kind === "r" ? fly.rows[idx - 1] : fly.cols[idx - 1];
      if (from) {
        flyT = prog(f, fly.at, fly.dur, EASE_IN_OUT);
        cx = mix(from.cx, cx, flyT);
        cy = mix(from.cy, cy, flyT);
        size = mix(from.size, HEAD_BOX, flyT);
        fs = mix(from.size * 0.58, headSize, flyT);
      }
    }
    const hov = headerOverlays(kind, idx);
    const lead = hov.length ? hov.reduce((m, q) => (q.w > m.w ? q : m)) : null;
    const empty = label === '""';
    const op = fly && idx > 0 ? 1 : t;
    return (
      <div
        key={`${kind}${idx}`}
        style={{
          position: "absolute",
          left: cx - size / 2,
          top: cy - size / 2,
          width: size,
          height: size,
          opacity: op,
          translate: fly && idx > 0 ? undefined : kind === "r" ? `${(1 - t) * -14}px 0px` : `0px ${(1 - t) * -14}px`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
            border: `3px solid ${alpha(C.text, 0.4)}`,
            clipPath: cut(Math.round(size * 0.14)),
            boxSizing: "border-box",
          }}
        />
        {hov.map((q, k) => (
          <div
            key={k}
            style={{
              position: "absolute",
              inset: 0,
              opacity: q.w,
              background: alpha(q.color, Math.min(0.6, q.fill * 1.5)),
              border: `3px solid ${q.color}`,
              clipPath: cut(Math.round(size * 0.14)),
              boxSizing: "border-box",
              boxShadow: `0 0 ${q.glow}px ${alpha(q.color, 0.4)}`,
            }}
          />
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
          {empty ? '""' : label.toUpperCase()}
        </div>
      </div>
    );
  };
  return (
    <div style={{ ...FULL, opacity: o * (1 - dimT), pointerEvents: "none" }}>
      {/* index labels */}
      {indexAt !== undefined
        ? (() => {
            const t = prog(f, indexAt, 12, SOFT);
            if (t <= 0) return null;
            return (
              <>
                <div style={{ position: "absolute", left: rowHeadCX(g) - 12, top: colHeadCY(g) - 66, ...MONO, fontSize: 20, color: C.amber, opacity: t }}>i \ j</div>
                {rowLabels.map((_, i) => (
                  <div key={`ri${i}`} style={{ position: "absolute", left: rowHeadCX(g) - HEAD_BOX / 2 - 36, top: cellCY(g, i) - 13, width: 24, textAlign: "right", ...MONO, fontWeight: 500, fontSize: 21, color: C.amber, opacity: t * 0.85 }}>
                    {i}
                  </div>
                ))}
                {colLabels.map((_, j) => (
                  <div key={`ci${j}`} style={{ position: "absolute", left: cellCX(g, j) - 20, width: 40, textAlign: "center", top: colHeadCY(g) - HEAD_BOX / 2 - 34, ...MONO, fontWeight: 500, fontSize: 21, color: C.amber, opacity: t * 0.85 }}>
                    {j}
                  </div>
                ))}
              </>
            );
          })()
        : null}
      {/* cells */}
      {Array.from({ length: R }, (_, i) =>
        Array.from({ length: Cn }, (_, j) => {
          const t = prog(f, (cellsAt ?? at) + (i + j) * stagger, 10, SOFT);
          if (t <= 0) return null;
          const ovs = overlaysOf(i, j);
          const evs = vals[key(i, j)] ?? [];
          const bg0 = i === 0 || j === 0 ? alpha(C.bgDeep, 0.7) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`;
          const clip = cut(Math.round(g.cell * 0.13));
          return (
            <div key={key(i, j)} style={{ position: "absolute", left: cellX(g, j), top: cellY(g, i), width: g.cell, height: g.cell, opacity: t, scale: String(0.92 + 0.08 * t) }}>
              <div style={{ position: "absolute", inset: 0, background: bg0, border: `3px solid ${C.line}`, clipPath: clip, boxSizing: "border-box" }} />
              {ovs.map((q, k) => (
                <div
                  key={k}
                  style={{
                    position: "absolute",
                    inset: 0,
                    opacity: q.w,
                    background: alpha(q.color, Math.min(0.6, q.fill * 1.6)),
                    border: `${q.width}px solid ${q.color}`,
                    clipPath: clip,
                    boxSizing: "border-box",
                    boxShadow: `0 0 ${q.glow}px ${alpha(q.color, 0.4)}`,
                  }}
                />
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
      {/* headers */}
      {rowLabels.map((l, i) => headerBox("r", i, l))}
      {colLabels.map((l, j) => headerBox("c", j, l))}
      {/* arrows between cells */}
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
          const hx = mix(sx, ex, t);
          const hy = mix(sy, ey, t);
          const hs = 11;
          const ang = Math.atan2(uy, ux);
          const wdt = a.width ?? 5;
          return (
            <g key={k} opacity={ao}>
              <line x1={sx} y1={sy} x2={hx - ux * hs * 0.6} y2={hy - uy * hs * 0.6} stroke={a.color} strokeWidth={wdt} strokeLinecap="round" strokeDasharray={a.dashed ? "8 8" : undefined} style={{ filter: `drop-shadow(0 0 6px ${alpha(a.color, 0.7)})` }} />
              {t > 0.25 ? (
                <path d={`M ${hx} ${hy} L ${hx - hs * Math.cos(ang - 0.5)} ${hy - hs * Math.sin(ang - 0.5)} L ${hx - hs * Math.cos(ang + 0.5)} ${hy - hs * Math.sin(ang + 0.5)} Z`} fill={a.color} opacity={prog(f, a.at + 2, 6, SOFT)} />
              ) : null}
              {a.travel && f > a.at + 12
                ? (() => {
                    const per = 34;
                    const s = ((f - a.at - 12) % per) / per;
                    return <circle cx={mix(sx, ex, s)} cy={mix(sy, ey, s)} r={5} fill={a.color} opacity={Math.sin(Math.PI * s) * 0.9} />;
                  })()
                : null}
            </g>
          );
        })}
      </svg>
      {/* cursor */}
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
 * LETTER TILES — one word as a row of tiles                                *
 * ======================================================================= */
export type WordGeo = { x: number; y: number; size: number; gap: number };
export const tileLeft = (w: WordGeo, k: number) => w.x + k * (w.size + w.gap);
export const tileMid = (w: WordGeo, k: number) => tileLeft(w, k) + w.size / 2;
export const wordW = (w: WordGeo, n: number) => n * w.size + (n - 1) * w.gap;

export const WordTiles: React.FC<{
  word: string;
  w: WordGeo;
  at: number | number[];
  until?: number;
  fx?: { at: number; until?: number; idx: number[]; color: string; fill?: number }[];
  dim?: { at: number; until?: number; idx: number[]; amount?: number }[];
  strike?: { at: number; until?: number; idx: number[]; color?: string }[];
  /** tile displacement: eases to (dx, dy) at `at` over `dur` */
  moves?: { at: number; dur?: number; idx: number; dx: number; dy: number }[];
  /** per-tile fade (a tile that leaves) */
  gone?: { at: number; idx: number[]; dur?: number }[];
  marks?: { at: number; until?: number; idx: number; text: React.ReactNode; color: string; below?: boolean }[];
  /** frames the exit takes (1 = a hand-off to something identical drawn in the same place) */
  outDur?: number;
}> = ({ word, w, at, until, fx = [], dim = [], strike = [], moves = [], gone = [], marks = [], outDur = 10 }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, outDur, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  const fs = Math.round(w.size * 0.58);
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      {word.split("").map((ch, k) => {
        const a = Array.isArray(at) ? at[k] ?? at[at.length - 1] : at + k * 3;
        const t = prog(f, a, 12, SOFT);
        if (t <= 0) return null;
        const tov: { color: string; w: number; fill: number }[] = [];
        for (const e of fx) {
          if (!e.idx.includes(k) || f < e.at) continue;
          const tt = wOf(f, e.at, e.until, 10, 10);
          if (tt > 0) tov.push({ color: e.color, w: tt, fill: e.fill ?? 0.18 });
        }
        const lead = tov.length ? tov.reduce((m, q) => (q.w > m.w ? q : m)) : null;
        let dimT = 0;
        for (const d of dim) if (d.idx.includes(k)) dimT = Math.max(dimT, (d.amount ?? 0.65) * wOf(f, d.at, d.until, 12, 10));
        let goneT = 0;
        for (const gq of gone) if (gq.idx.includes(k)) goneT = Math.max(goneT, prog(f, gq.at, gq.dur ?? 12, EASE_IN_OUT));
        let dx = 0;
        let dy = 0;
        for (const m of moves) {
          if (m.idx !== k) continue;
          const mt = prog(f, m.at, m.dur ?? 14, EASE_IN_OUT);
          dx = mix(dx, m.dx, mt);
          dy = mix(dy, m.dy, mt);
        }
        const st = strike.find((s) => s.idx.includes(k) && f >= s.at);
        const sT = st ? prog(f, st.at, 10, EASE_IN_OUT) * (st.until !== undefined ? 1 - prog(f, st.until, 10, EASE_IN_OUT) : 1) : 0;
        return (
          <div key={k} style={{ position: "absolute", left: tileLeft(w, k) + dx, top: w.y + dy, width: w.size, height: w.size, opacity: t * (1 - dimT) * (1 - goneT), translate: `0px ${(1 - t) * 16}px` }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${alpha(C.text, 0.4)}`, clipPath: cut(Math.round(w.size * 0.14)), boxSizing: "border-box" }} />
            {tov.map((q, qi) => (
              <div
                key={qi}
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: q.w,
                  background: alpha(q.color, Math.min(0.6, q.fill * 1.6)),
                  border: `3px solid ${q.color}`,
                  clipPath: cut(Math.round(w.size * 0.14)),
                  boxSizing: "border-box",
                  boxShadow: `0 0 20px ${alpha(q.color, 0.4)}`,
                }}
              />
            ))}
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: fs, paddingTop: Math.round(fs * 0.1), lineHeight: 1, color: lead ? mixCss(C.text, lead.color, 0.35 * lead.w) : C.text }}>
              {ch.toUpperCase()}
            </div>
            {sT > 0 ? <div style={{ position: "absolute", left: 8, top: w.size / 2 - 3, height: 6, width: (w.size - 16) * sT, background: st?.color ?? C.red, boxShadow: `0 0 10px ${alpha(st?.color ?? C.red, 0.7)}`, rotate: "-24deg" }} /> : null}
          </div>
        );
      })}
      {marks.map((m, k) => {
        const mo = wOf(f, m.at, m.until, 10, 10);
        if (mo <= 0) return null;
        return (
          <div key={`m${k}`} style={{ position: "absolute", left: tileMid(w, m.idx), top: m.below ? w.y + w.size + 10 : w.y - 40, translate: "-50% 0px", opacity: mo, ...HEAD, fontSize: 20, letterSpacing: 2, color: m.color }}>
            {m.text}
          </div>
        );
      })}
    </div>
  );
};

/** links between a top word and a bottom word: bottom edge of top tile a -> top edge of bottom tile b */
export type LinkSpec = { a: number; b: number; at: number; until?: number; color: string; dashed?: boolean; slide?: { at: number; dur?: number; b: number }; travel?: boolean; cross?: number; width?: number };
export const Links: React.FC<{ top: WordGeo; bot: WordGeo; links: LinkSpec[] }> = ({ top, bot, links }) => {
  const f = useCurrentFrame();
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
      {links.map((l, k) => {
        const lo = wOf(f, l.at, l.until, 6, 10);
        if (lo <= 0) return null;
        const x1 = tileMid(top, l.a);
        const y1 = top.y + top.size + 6;
        let bx = tileMid(bot, l.b);
        if (l.slide) bx = mix(bx, tileMid(bot, l.slide.b), prog(f, l.slide.at, l.slide.dur ?? 18, EASE_IN_OUT));
        const y2 = bot.y - 6;
        const t = prog(f, l.at, 12, EASE_IN_OUT);
        const ex = mix(x1, bx, t);
        const ey = mix(y1, y2, t);
        const wdt = l.width ?? 5;
        const crossT = l.cross !== undefined ? prog(f, l.cross, 10, SOFT) : 0;
        return (
          <g key={k} opacity={lo}>
            <line x1={x1} y1={y1} x2={ex} y2={ey} stroke={l.color} strokeWidth={wdt} strokeLinecap="round" strokeDasharray={l.dashed ? "10 9" : undefined} style={{ filter: `drop-shadow(0 0 7px ${alpha(l.color, 0.7)})` }} />
            <circle cx={x1} cy={y1} r={5} fill={l.color} />
            <circle cx={bx} cy={y2} r={5} fill={l.color} opacity={prog(f, l.at + 9, 5, EASE_IN_OUT)} />
            {l.travel && f > l.at + 14
              ? (() => {
                  const per = 46;
                  const s = ((f - l.at - 14 + k * 9) % per) / per;
                  return <circle cx={mix(x1, bx, s)} cy={mix(y1, y2, s)} r={6} fill={l.color} opacity={Math.sin(Math.PI * s) * 0.95} />;
                })()
              : null}
            {crossT > 0 ? (
              <g opacity={crossT} transform={`translate(${(x1 + bx) / 2} ${(y1 + y2) / 2}) scale(${0.7 + 0.3 * crossT})`}>
                <circle r={22} fill={C.bgDeep} stroke={C.red} strokeWidth={3} />
                <path d="M -9 -9 L 9 9 M 9 -9 L -9 9" stroke={C.red} strokeWidth={4} strokeLinecap="round" />
              </g>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
};

/* ======================================================================= *
 * NEIGHBOUR DIAGRAM — diagonal, up, left feed the cell; each state names   *
 * what the arrows mean for one problem (LCS, Edit Distance, …)             *
 * ======================================================================= */
type Dir = "diag" | "up" | "left";
export type QuadState = { at: number; cell: string; arrows: Partial<Record<Dir, { color: string; label?: React.ReactNode }>>; cellColor?: string; note?: React.ReactNode; noteColor?: string };
export const Quad: React.FC<{ x: number; y: number; cell: number; gap?: number; at: number; until?: number; states: QuadState[]; names?: boolean }> = ({ x, y, cell, gap = 54, at, until, states, names = true }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const pos: Record<Dir | "cell", [number, number]> = { diag: [x, y], up: [x + cell + gap, y], left: [x, y + cell + gap], cell: [x + cell + gap, y + cell + gap] };
  let si = 0;
  states.forEach((s, k) => {
    if (s.at <= f) si = k;
  });
  // the cell's colour glides from state to state
  let cellCol = states[0]?.cellColor ?? C.red;
  for (const s_ of states.slice(1)) cellCol = mixCss(cellCol, s_.cellColor ?? C.red, prog(f, s_.at, 10, EASE_IN_OUT));
  const box = (d: Dir | "cell", glyph: string) => {
    const [bx, by] = pos[d];
    const isCell = d === "cell";
    const cc = isCell ? cellCol : alpha(C.text, 0.4);
    return (
      <div key={d} style={{ position: "absolute", left: bx, top: by, width: cell, height: cell }}>
        <div style={{ position: "absolute", inset: 0, background: isCell ? mixCss(C.panel2, alpha(cc, 0.25), 0.8) : `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${cc}`, clipPath: cut(12), boxSizing: "border-box", boxShadow: isCell ? `0 0 ${14 + 6 * pulse(f, 50)}px ${alpha(cc, 0.35)}` : undefined }} />
        {!isCell && names ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: Math.round(cell * 0.5), paddingTop: 4, color: C.dim }}>{glyph}</div> : null}
      </div>
    );
  };
  // every state draws its own arrows; consecutive states cross-fade (a colour never switches in one frame)
  const arrowSvg = (d: Dir) => {
    const [ax, ay] = pos[d];
    const [cx, cy] = pos.cell;
    const x1 = ax + cell / 2;
    const y1 = ay + cell / 2;
    const x2 = cx + cell / 2;
    const y2 = cy + cell / 2;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    const trim = cell * 0.58;
    const sx = x1 + ux * trim;
    const sy = y1 + uy * trim;
    const ex = x2 - ux * (trim + 4);
    const ey = y2 - uy * (trim + 4);
    const ang = Math.atan2(uy, ux);
    const hs = 14;
    const per = 40;
    const sw = ((f - at) % per) / per;
    return states.map((st, k) => {
      const a = st.arrows[d];
      if (!a) return null;
      const nxt = states[k + 1];
      const w = prog(f, st.at, 10, SOFT) * (nxt ? 1 - prog(f, nxt.at, 10, EASE_IN_OUT) : 1);
      if (w <= 0) return null;
      const col = a.color;
      return (
        <g key={`${d}${k}`} opacity={w}>
          <line x1={sx} y1={sy} x2={ex - ux * 8} y2={ey - uy * 8} stroke={col} strokeWidth={6} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 8px ${alpha(col, 0.7)})` }} />
          <path d={`M ${ex} ${ey} L ${ex - hs * Math.cos(ang - 0.5)} ${ey - hs * Math.sin(ang - 0.5)} L ${ex - hs * Math.cos(ang + 0.5)} ${ey - hs * Math.sin(ang + 0.5)} Z`} fill={col} />
          <circle cx={mix(sx, ex, sw)} cy={mix(sy, ey, sw)} r={5} fill={col} opacity={Math.sin(Math.PI * sw) * 0.9} />
        </g>
      );
    });
  };
  const labelPos: Record<Dir, [number, number, string]> = {
    diag: [x - 16, y + cell / 2, "-100% -50%"],
    up: [x + 2 * cell + gap + 16, y + cell / 2, "0% -50%"],
    left: [x + cell / 2, y + 2 * cell + gap + 14, "-50% 0%"],
  };
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {box("diag", "↖")}
      {box("up", "↑")}
      {box("left", "←")}
      {box("cell", "")}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {(["diag", "up", "left"] as Dir[]).map((d) => arrowSvg(d))}
      </svg>
      {(["diag", "up", "left"] as Dir[]).map((d) => {
        const [lx, ly, tr] = labelPos[d];
        return (
          <div key={`l${d}`} style={{ position: "absolute", left: lx, top: ly, translate: tr }}>
            <Morph
              dur={10}
              dy={8}
              states={states.map((s) => ({
                at: s.at,
                text: s.arrows[d]?.label ? <div style={{ ...MONO, fontSize: 24, color: s.arrows[d]?.color ?? C.text, whiteSpace: "nowrap", textShadow: `0 0 8px ${C.bg}` }}>{s.arrows[d]?.label}</div> : <div style={{ height: 30 }} />,
              }))}
            />
          </div>
        );
      })}
      <div style={{ position: "absolute", left: pos.cell[0], top: pos.cell[1] + cell / 2 - 16, width: cell }}>
        <Morph
          dur={10}
          dy={8}
          center
          states={states.map((s) => {
            // the cell's text always fits inside the box
            const fs = Math.min(26, Math.floor((cell - 14) / (0.6 * Math.max(1, s.cell.length))));
            return { at: s.at, text: <div style={{ width: cell, height: 32, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: fs, color: s.cellColor ?? C.text }}>{s.cell}</div> };
          })}
        />
      </div>
      <div style={{ position: "absolute", left: pos.cell[0] + cell + 16, top: pos.cell[1] + cell / 2, translate: "0% -50%" }}>
        <Morph dur={10} dy={8} states={states.map((s) => ({ at: s.at, text: s.note ? <div style={{ ...MONO, fontSize: 24, color: s.noteColor ?? C.text, whiteSpace: "nowrap", textShadow: `0 0 8px ${C.bg}` }}>{s.note}</div> : <div style={{ height: 30 }} /> }))} />
      </div>
    </div>
  );
};
