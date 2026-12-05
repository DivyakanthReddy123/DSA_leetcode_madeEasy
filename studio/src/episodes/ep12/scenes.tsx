import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, fmtInt, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Badge, Cell, Corner, cellCX, cellCY, cellName, cellX, cellY, Edges, Fx, GEdge, GNode, GraphView, GridGeo, GridMap, gridH, gridW, key, MegaGrid, Strip, StripState, waveFx } from "./grid";
// every number, map, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const SUPS: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => SUPS[c])
    .join("");
/** 8.1e9 -> "8.1·10⁹" */
const sci = (x: number, digits = 1) => {
  const e = Math.floor(Math.log10(x));
  return `${(x / 10 ** e).toFixed(digits)}·10${sup(e)}`;
};
const cells = (xs: number[][]) => xs.map((x) => [x[0], x[1]] as Cell);
const landOf = (grid: string[], ch = "1") => {
  const out: Cell[] = [];
  grid.forEach((row, r) => row.split("").forEach((v, c) => v === ch && out.push([r, c])));
  return out;
};
/** the islands of a numbered component grid (1, 2, … in reading order of first cells) */
const islandsOf = (comp: number[][]) => {
  const out: Cell[][] = [];
  comp.forEach((row, r) =>
    row.forEach((k, c) => {
      if (k > 0) (out[k - 1] = out[k - 1] ?? []).push([r, c]);
    }),
  );
  return out;
};

/** a readout line that cross-fades between states */
const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; until?: number; dur?: number; dy?: number }> = ({ x, y, w, states, until, dur = 10, dy = 14 }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <Morph dur={dur} dy={dy} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w }}>{s.text}</div> }))]} />
    </div>
  );
};
const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 32, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
/** a block that eases in and out */
const Column: React.FC<{ x: number; y: number; w: number; at: number; until?: number; children: React.ReactNode }> = ({ x, y, w, at, until, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>{children}</div>;
};
const Code: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.cyan, size = 28, style }) => (
  <div style={{ ...MONO, fontSize: size, color, padding: "10px 16px 8px", background: alpha("#081017", 0.94), border: `2px solid ${alpha(color, 0.7)}`, clipPath: cut(10), display: "inline-block", ...style }}>{children}</div>
);
/** a light panel with a title */
const Card: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; title?: React.ReactNode; color?: string; children?: React.ReactNode }> = ({ x, y, w, h, at, until, title, color = C.line, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${color}`, clipPath: cut(20), boxSizing: "border-box" }} />
      {title ? <div style={{ position: "absolute", left: 26, top: 20, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      {children}
    </div>
  );
};
/** a counter that cross-fades between whole values (never a hard swap) */
const Count: React.FC<{ x: number; y: number; w: number; label: string; states: { at: number; v: React.ReactNode }[]; color?: string; until?: number; at: number; size?: number }> = ({ x, y, w, label, states, color = C.text, until, at, size = 56 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <div style={{ ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>{label}</div>
      <Morph dur={8} dy={10} style={{ height: size + 4, marginTop: 4 }} states={states.map((s) => ({ at: s.at, text: <Big size={size} color={color}>{s.v}</Big> }))} />
    </div>
  );
};
/** horizontal bars on a log scale (steps), e.g. flood vs brute force */
const LogBars: React.FC<{ x: number; y: number; w: number; lo: number; hi: number; bars: { at: number; label: string; v: number; color: string; note: string }[]; until?: number }> = ({ x, y, w, lo, hi, bars, until }) => {
  const f = useCurrentFrame();
  return (
    <>
      {bars.map((b, k) => {
        const o = vis(f, b.at - 4, until, 10, 10);
        if (o <= 0) return null;
        const t = prog(f, b.at, 20, EASE_IN_OUT);
        const frac = (Math.log10(b.v) - lo) / (hi - lo);
        return (
          <div key={k} style={{ position: "absolute", left: x, top: y + k * 120, width: w, opacity: o }}>
            <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: b.color }}>{b.label}</div>
            <div style={{ position: "absolute", left: 0, top: 36, width: Math.max(6, w * frac * t), height: 30, background: `linear-gradient(90deg, ${alpha(b.color, 0.35)}, ${alpha(b.color, 0.9)})`, boxShadow: `0 0 16px ${alpha(b.color, 0.35)}`, clipPath: cut(6) }} />
            <div style={{ position: "absolute", left: 0, top: 76, ...MONO, fontSize: 24, color: C.text, opacity: prog(f, b.at + 10, 10, SOFT) }}>{b.note}</div>
          </div>
        );
      })}
    </>
  );
};
const fmtK = (n: number) => n.toLocaleString("en-US");

/* ======================================================================= *
 * 01 · THE PROBLEM — a map, LC 200, the solver's loop, steps 1 and 2      *
 * ======================================================================= */
const TG: GridGeo = { x: 150, y: 232, cell: 60, gap: 6 };
const EXG: GridGeo = { x: 1090, y: 676, cell: 56, gap: 8 };
const CG: GridGeo = { x: 1090, y: 290, cell: 96, gap: 14 };
const BG: GridGeo = { x: 1210, y: 322, cell: 100, gap: 12 };
const EX2_200 = ["11000", "11000", "00100", "00011"];

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p200 = PROBLEMS[200];
  /* b · the map */
  const mapAt = T.s.b;
  const howAt = T.word("b", "How many islands?");
  const eyesAt = T.word("b", "Your eyes see them all at once.");
  const progAt = T.word("b", "A program sees one cell at a time.");
  const bOut = T.s.c - 4;
  const teaserIsl = islandsOf(O.teaserComp);
  const SCAN_EVERY = 4;
  const scanN = Math.max(1, Math.min(16, Math.floor((bOut - progAt - 6) / SCAN_EVERY)));
  const scanCells: Cell[] = Array.from({ length: scanN }, (_, i) => [Math.floor(i / 16), i % 16] as Cell);
  const digitsPer = O.teaser.flatMap((row, r) => row.split("").map((_, c) => (r * 16 + c < scanN ? progAt + 4 + (r * 16 + c) * SCAN_EVERY : (undefined as unknown as number))));
  /* c · LC 200 */
  const lcAt = T.s.c;
  const holdsAt = T.word("c", "The grid holds ones for land");
  const touchAt = T.word("c", "Land cells that touch");
  const udlrAt = T.word("c", "up, down, left or right");
  const sameAt = T.word("c", "belong to the same island");
  const returnAt = T.word("c", "Return the number of islands.");
  const cOut = T.s.d - 4;
  const ex2Isl: Cell[][] = [
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
    [[2, 2]],
    [
      [3, 3],
      [3, 4],
    ],
  ];
  /* e · constraints */
  const conAt = T.s.e + 6;
  const m300At = T.word("e", "The grid is up to three hundred by three hundred");
  const cellsAt = T.word("e", "ninety thousand cells");
  const fewAt = T.word("e", "A few visits per cell take well under a second.");
  const recAt = T.word("e", "a recursive search can go ninety thousand calls deep");
  const stopsAt = T.word("e", "Python stops at about a thousand.");
  const conOut = T.s.f - 2;
  const snakeDur = Math.max(40, stopsAt - recAt - 8);
  const depthNow = Math.round(O.depth * prog(f, recAt, snakeDur, (q) => q));
  /* f · brute force */
  const twoAt = T.s.f;
  const eachAt = T.word("f", "For each land cell");
  const countAt = T.word("f", "Count the cell if it comes first in its island");
  const obvAt = T.word("f", "Obviously right.");
  const bigAt = T.word("f", "But a big island is searched once from each of its cells.");
  const billAt = T.word("f", "That's up to eight billion steps.");
  const oracleAt = T.word("f", "Keep it as your oracle.");
  const S = O.bminiSearch;
  const span = obvAt - 8 - (eachAt + 6);
  const per = span / S.length;
  const sStart = S.map((_, k) => Math.round(eachAt + 6 + k * per));
  const stepOf = (k: number) => Math.max(3, Math.min(6, Math.floor((per - 14) / Math.max(1, S[k].order.length))));
  const verdictAt = S.map((s, k) => sStart[k] + 4 + s.order.length * stepOf(k) + 2);
  const bruteFx: Fx[] = S.flatMap((s, k) => s.order.map((cl, i) => ({ at: sStart[k] + 4 + i * stepOf(k), until: k + 1 < S.length ? sStart[k + 1] : obvAt + 4, color: C.amber, cells: [[cl[0], cl[1]] as Cell], fill: 0.85 })));
  let visits = 0;
  let islands = 0;
  const visitStates = [{ at: eachAt + 2, v: "0" as React.ReactNode }];
  const islandStates = [{ at: eachAt + 2, v: "0" as React.ReactNode }];
  S.forEach((s, k) => {
    visits += s.order.length;
    visitStates.push({ at: verdictAt[k], v: String(visits) });
    if (s.first) {
      islands += 1;
      islandStates.push({ at: verdictAt[k], v: String(islands) });
    }
  });
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: a map; your eyes vs a program ---------------- */}
      <GridMap
        g={TG}
        grid={O.teaser}
        at={mapAt + 2}
        until={bOut}
        stagger={0.5}
        fx={[...teaserIsl.map((isl) => ({ at: eyesAt + 2, until: progAt, color: C.mint, cells: isl, fill: 0.8 }))]}
        digitsPer={digitsPer}
        cursor={scanCells.map((cl, i) => ({ at: progAt + 4 + i * SCAN_EVERY, cell: cl }))}
        cursorUntil={bOut - 6}
      />
      {teaserIsl.map((isl, k) => (
        <Badge key={k} g={TG} cell={isl[0]} at={eyesAt + 6 + k * 2} until={progAt} text={k + 1} size={34} />
      ))}
      <Column x={1270} y={262} w={540} at={howAt} until={bOut}>
        <Big size={88} color={C.text}>
          HOW MANY
          <br />
          ISLANDS?
        </Big>
      </Column>
      <Column x={1270} y={480} w={540} at={eyesAt + 4} until={progAt + 4}>
        <Label size={24} color={C.mint}>
          YOUR EYES · ALL AT ONCE
        </Label>
        <div style={{ marginTop: 14 }}>
          <Chip text={`${O.teaserCount} ISLANDS`} color={C.mint} solid size={40} />
        </div>
      </Column>
      <Column x={1270} y={480} w={540} at={progAt + 6} until={bOut}>
        <Label size={24} color={C.red}>
          A PROGRAM · ONE CELL AT A TIME
        </Label>
        <div style={{ marginTop: 16, ...MONO, fontSize: 30, color: C.muted }}>reading the grid</div>
      </Column>
      <Readout
        x={1270}
        y={610}
        w={540}
        until={bOut}
        dur={3}
        dy={0}
        states={scanCells.map((cl, i) => ({
          at: progAt + 4 + i * SCAN_EVERY,
          text: (
            <span style={{ ...MONO, fontSize: 34, color: C.text }}>
              grid[{cl[0]}][{cl[1]}] = <span style={{ color: O.teaser[cl[0]][cl[1]] === "1" ? C.amber : C.dim }}>&quot;{O.teaser[cl[0]][cl[1]]}&quot;</span>
            </span>
          ),
        }))}
      />

      {/* ---------------- c: LC 200 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={170} y={262}>
        <div style={{ width: 820 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p200.id} · ${p200.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p200.difficulty.toUpperCase()} · ≈${p200.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={170} y={470} w={820} at={holdsAt} until={cOut}>
        <div style={{ ...MONO, fontSize: 27, lineHeight: 1.5, color: C.muted, background: alpha("#081017", 0.9), padding: "18px 24px", clipPath: cut(14), border: `2px solid ${C.line}`, whiteSpace: "pre" }}>
          {EX2_200.map((row, r) => (
            <div key={r}>
              {r === 0 ? "grid = [" : "        "}[
              {row.split("").map((ch, c) => (
                <span key={c}>
                  <span style={{ color: ch === "1" ? C.amber : C.dim }}>&quot;{ch}&quot;</span>
                  {c < 4 ? "," : ""}
                </span>
              ))}
              ]{r < 3 ? "," : "]"}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16, display: "flex", gap: 28, opacity: prog(f, holdsAt + 10, 10, SOFT) }}>
          <Label size={22} color={C.amber}>
            &quot;1&quot; = LAND
          </Label>
          <Label size={22} color={C.dim}>
            &quot;0&quot; = WATER
          </Label>
        </div>
      </Column>
      <Column x={170} y={800} w={820} at={returnAt} until={cOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Code size={30} color={C.text}>
            num_islands(grid)
          </Code>
          <Big size={64} color={C.mint}>
            → 3
          </Big>
        </div>
      </Column>
      {/* the compass: up, down, left, right connect; diagonals don't */}
      <GridMap
        g={CG}
        grid={["111", "111", "111"]}
        at={touchAt}
        until={cOut}
        stagger={1}
        fx={[
          { at: touchAt + 4, color: C.red, cells: [[1, 1]] },
          { at: udlrAt, color: C.mint, cells: [[0, 1], [2, 1], [1, 0], [1, 2]], fill: 0.6 },
        ]}
        dimOthers={[{ at: udlrAt, cells: [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2]], amount: 0.55 }]}
      />
      <Edges g={CG} edges={[[[1, 1], [0, 1]], [[1, 1], [2, 1]], [[1, 1], [1, 0]], [[1, 1], [1, 2]]]} ats={[udlrAt, udlrAt + 3, udlrAt + 6, udlrAt + 9]} until={cOut} color={C.mint} width={6} trim={CG.cell * 0.3} />
      <Edges g={CG} edges={[[[1, 1], [0, 0]], [[1, 1], [0, 2]], [[1, 1], [2, 0]], [[1, 1], [2, 2]]]} ats={[udlrAt + 22, udlrAt + 24, udlrAt + 26, udlrAt + 28]} until={cOut} color={C.red} width={4} dashed trim={CG.cell * 0.3} />
      <Column x={CG.x + gridW(CG, 3) + 40} y={CG.y + 24} w={380} at={udlrAt + 6} until={cOut}>
        <Label size={24} color={C.mint}>
          ↑ ↓ ← → CONNECT ✓
        </Label>
        <div style={{ marginTop: 18, opacity: prog(f, udlrAt + 24, 10, SOFT) }}>
          <Label size={24} color={C.red}>
            DIAGONALS DON&apos;T ✗
          </Label>
        </div>
      </Column>
      <GridMap g={EXG} grid={EX2_200} at={sameAt - 6} until={cOut} stagger={1} fx={ex2Isl.map((isl, k) => ({ at: sameAt + 6 + k * 6, color: C.mint, cells: isl, fill: 0.7 }))} />
      {ex2Isl.map((isl, k) => (
        <Badge key={k} g={EXG} cell={isl[0]} at={sameAt + 8 + k * 6} until={cOut} text={k + 1} size={30} />
      ))}
      <Column x={EXG.x + gridW(EXG, 5) + 40} y={EXG.y + 80} w={360} at={returnAt + 4} until={cOut}>
        <Chip text="3 ISLANDS" color={C.mint} solid size={32} />
      </Column>

      {/* ---------------- d: the solver's loop, big, then docked in the corner ---------------- */}
      <LoopRing
        keys={[
          { at: T.s.e, step: 1 },
          { at: T.s.f, step: 2 },
        ]}
        big={{
          at: T.s.d + 2,
          dock: T.s.e - 14,
          nodeAts: LOOP.map((_, i) => T.s.d + 14 + i * 7),
          glowAt: [
            { step: 1, at: T.word("d", "from constraints") },
            { step: 7, at: T.word("d", "to stress test") },
          ],
        }}
      />

      {/* ---------------- e: step 1, constraints ---------------- */}
      <Column x={170} y={292} w={820} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 252, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          {[
            { at: conAt + 6, t: "m == grid.length, n == grid[i].length", c: C.muted },
            { at: m300At, t: "1 ≤ m, n ≤ 300", c: C.text },
            { at: m300At + 24, t: "grid[i][j] is '0' or '1'", c: C.muted },
          ].map((l, k) => (
            <div key={k} style={{ position: "absolute", left: 36, top: 84 + k * 54, ...MONO, fontSize: 30, color: l.c, opacity: prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 20}px 0px` }}>
              {l.t}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 34, display: "flex", alignItems: "baseline", gap: 18, opacity: prog(f, cellsAt - 2, 10, SOFT), translate: `${(1 - prog(f, cellsAt - 2, 12, SOFT)) * 18}px 0px` }}>
          <Big size={72} color={C.text}>
            {fmtK(O.cells)}
          </Big>
          <Label size={26}>CELLS · 300 × 300</Label>
        </div>
        <div style={{ marginTop: 26, opacity: prog(f, fewAt, 12, SOFT), translate: `${(1 - prog(f, fewAt, 12, SOFT)) * 18}px 0px` }}>
          <Label size={22} color={C.mint}>
            A FEW VISITS PER CELL
          </Label>
          <div style={{ marginTop: 12 }}>
            <Chip text={`≈ ${sci(O.floodSteps)} STEPS < ${(Math.ceil(O.floodSec * 100) / 100).toFixed(2)} s ✓`} color={C.mint} solid size={30} />
          </div>
        </div>
      </Column>
      <Readout
        x={1180}
        y={262}
        w={640}
        until={conOut}
        states={[
          { at: cellsAt, text: <Label size={22}>300 × 300 = {fmtK(O.cells)} CELLS</Label> },
          { at: recAt - 4, text: <Label size={22} color={C.amber}>A RECURSIVE FLOOD · ONE CALL PER CELL</Label> },
        ]}
      />
      <MegaGrid x={1180} y={312} size={440} n={O.mmax} at={cellsAt} until={conOut} sweepAt={fewAt + 4} snakeAt={recAt} snakeDur={snakeDur} limitAt={stopsAt} />
      <Column x={1650} y={330} w={160} at={recAt + 4} until={conOut}>
        <div style={{ ...HEAD, fontSize: 18, letterSpacing: 3, color: C.muted, lineHeight: 1.4 }}>
          DOWN COL 0,
          <br />
          UP COL 1,
          <br />…
        </div>
      </Column>
      {f >= recAt && f < conOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, recAt, conOut, 10, 10) }}>
          <div style={{ position: "absolute", left: 1180, top: 778, ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>CALL DEPTH</div>
          <div style={{ position: "absolute", left: 1180, top: 806, width: 440, height: 26, background: alpha(C.text, 0.08), clipPath: cut(6) }} />
          <div style={{ position: "absolute", left: 1180, top: 806, width: (440 * depthNow) / O.depth, height: 26, background: `linear-gradient(90deg, ${alpha(C.amber, 0.5)}, ${f >= stopsAt ? C.red : C.amber})`, clipPath: cut(6), boxShadow: `0 0 14px ${alpha(f >= stopsAt ? C.red : C.amber, 0.35)}` }} />
          <div style={{ position: "absolute", left: 1640, top: 796, ...MONO, fontSize: 34, color: f >= stopsAt ? C.red : C.amber }}>{fmtK(depthNow)}</div>
          {/* Python's limit: 1,000 of 90,000 is a sliver of the bar */}
          <div style={{ position: "absolute", left: 1180 + (440 * O.limit) / O.depth - 2, top: 794, width: 4, height: 50, background: C.text, opacity: prog(f, stopsAt, 10, SOFT) }} />
          <div style={{ position: "absolute", left: 1180, top: 856, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.text, opacity: prog(f, stopsAt + 2, 10, SOFT) }}>
            ↑ PYTHON&apos;S LIMIT ≈ {fmtK(O.limit)} <span style={{ color: C.red }}>→ RecursionError ✗</span>
          </div>
        </div>
      ) : null}
      <Tag at={stopsAt + 26} until={conOut} x={1180} y={904}>
        <Chip text="USE YOUR OWN STACK" color={C.mint} solid size={26} />
      </Tag>

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={130}
        y={262}
        w={N.widths.brute.w}
        fontSize={N.widths.brute.fs}
        title="brute.py"
        code={O.bruteCode}
        appearAt={twoAt + 4}
        keys={[
          { at: twoAt + 4, reveal: 17 },
          { at: eachAt, hl: [6, 7, 8, 9, 10, 11, 12, 13, 14], color: C.amber, tag: "FROM SCRATCH" },
          { at: countAt, hl: [16, 17], color: C.mint, tag: "FIRST IN ITS ISLAND?" },
          { at: bigAt, hl: [6, 7, 8, 9, 10, 11, 12, 13, 14], color: C.red, tag: "ONCE PER CELL" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Column x={BG.x} y={262} w={600} at={eachAt - 4}>
        <Label size={22}>EVERY LAND CELL SEARCHES ITS ISLAND</Label>
      </Column>
      <GridMap
        g={BG}
        grid={O.bmini}
        at={eachAt - 2}
        stagger={1}
        fx={bruteFx}
        cursor={S.map((s, k) => ({ at: sStart[k], cell: [s.cell[0], s.cell[1]] as Cell }))}
        cursorUntil={obvAt}
      />
      {S.map((s, k) =>
        s.first ? <Badge key={k} g={BG} cell={[s.cell[0], s.cell[1]]} at={verdictAt[k]} text={S.slice(0, k + 1).filter((x) => x.first).length} size={36} /> : null,
      )}
      <Readout
        x={BG.x}
        y={BG.y + gridH(BG, 3) + 18}
        w={600}
        until={obvAt - 2}
        states={S.map((s, k) => ({
          at: verdictAt[k],
          text: s.first ? <Chip text={`${cellName([s.cell[0], s.cell[1]])} COMES FIRST → +1 ✓`} color={C.mint} size={24} /> : <Chip text={`${cellName([s.cell[0], s.cell[1]])} NOT FIRST`} color={C.dim} size={24} />,
        }))}
      />
      <Count x={1680} y={322} w={140} label="SEARCHES" at={eachAt} states={[{ at: eachAt, v: "0" }, ...S.map((_, k) => ({ at: sStart[k], v: String(k + 1) }))]} size={50} />
      <Count x={1680} y={432} w={140} label="VISITS" at={eachAt} states={visitStates} color={C.amber} size={50} />
      <Count x={1680} y={542} w={140} label="ISLANDS" at={eachAt} states={islandStates} color={C.mint} size={50} />
      <Tag at={obvAt} x={BG.x} y={BG.y + gridH(BG, 3) + 18}>
        <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={26} />
      </Tag>
      <Card x={1090} y={730} w={720} h={170} at={bigAt} title="ONE ALL-LAND 300 × 300 ISLAND">
        <div style={{ position: "absolute", left: 26, top: 62, ...MONO, fontSize: 28, color: C.text }}>
          9·10⁴ searches × 9·10⁴ cells
        </div>
        <div style={{ position: "absolute", left: 26, top: 108, ...MONO, fontSize: 30, color: C.red, opacity: prog(f, billAt, 10, SOFT) }}>
          ≈ {sci(O.bruteSteps)} steps ≈ {Math.round(O.bruteSec)} s ✗
        </div>
      </Card>
      <Tag at={oracleAt + 4} x={1090} y={914}>
        <Chip text="ORACLE · THE FLOOD MUST MATCH IT" color={C.amber} solid size={26} />
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — the 4 × 5 map: five islands; the brute force's waste *
 * ======================================================================= */
const MG: GridGeo = { x: 160, y: 300, cell: 120, gap: 12 };
/** where each island's badge sits on the 4 × 5 map: a corner no ✗ marker or dashed line uses */
const M_BADGE: { cell: Cell; corner: Corner }[] = [
  { cell: [0, 0], corner: "tl" },
  { cell: [0, 4], corner: "tr" },
  { cell: [2, 2], corner: "bl" },
  { cell: [3, 0], corner: "tl" },
  { cell: [3, 4], corner: "tr" },
];
/** the corner point shared by cells (r, c) and (r + dr, c + dc) (dr, dc = ±1) */
const cornerXY = (g: GridGeo, r: number, c: number, dr: number, dc: number) => ({
  x: dc > 0 ? cellX(g, c) + g.cell + g.gap / 2 : cellX(g, c) - g.gap / 2,
  y: dr > 0 ? cellY(g, r) + g.cell + g.gap / 2 : cellY(g, r) - g.gap / 2,
});

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const isl = islandsOf(S.comp);
  /* a */
  const mapAt = T.s.a + 6;
  const fourAt = T.word("a", "Here's a four by five map.");
  const connAt = T.word("a", "Land connects up, down, left and right");
  const diagAt = T.word("a", "never diagonally");
  const howAt = T.word("a", "How many islands does it have?");
  /* b */
  const fiveAt = T.s.b;
  const midAt = T.word("b", "The middle cell touches three islands");
  const cornersAt = T.word("b", "only at their corners");
  const ownAt = T.word("b", "So it's an island on its own");
  const singleAt = T.word("b", "like the single cell at the bottom left");
  const bOut = T.s.c - 4;
  /* c */
  const bruteAt = T.s.c;
  const squareAt = T.word("c", "It searches the square island four times");
  const kAt = T.word("c", "An island of k cells costs k squared.");
  const mapSumAt = T.word("c", "On this map, that's thirty-one cell visits");
  const elevenAt = T.word("c", "for eleven land cells");
  const wasteAt = T.word("c", "Every repeat is wasted work.");
  const islAt = isl.map((_, k) => fiveAt + 2 + k * 7);
  const mid: Cell = [S.mid[0], S.mid[1]];
  const corner = cells(S.corner);
  // the square searched four times (c): each search lights its 4 cells in search order
  const SQ = S.squareSearch;
  const sqSpan = Math.max(60, kAt - 6 - (squareAt + 4));
  const sqPer = sqSpan / SQ.length;
  const sqStart = SQ.map((_, k) => Math.round(squareAt + 4 + k * sqPer));
  const sqFx: Fx[] = SQ.flatMap((ord, k) => ord.map((cl, i) => ({ at: sqStart[k] + 3 + i * 4, until: k + 1 < SQ.length ? sqStart[k + 1] : kAt + 2, color: C.amber, cells: [[cl[0], cl[1]] as Cell], fill: 0.85 })));
  const k2 = S.sizes.map((k) => k * k);
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: T.s.a, step: 3 }]} />
      <Column x={MG.x} y={250} w={660} at={fourAt}>
        <Label size={22}>A 4 × 5 MAP · 1 = LAND, 0 = WATER</Label>
      </Column>
      <GridMap
        g={MG}
        grid={S.grid}
        at={mapAt}
        stagger={1.2}
        digitsAt={mapAt + 10}
        digitsUntil={fiveAt}
        fx={[
          ...isl.map((cs, k) => ({ at: islAt[k], until: bruteAt, color: C.mint, cells: cs, fill: 0.55 })),
          { at: midAt, until: cornersAt + 40, color: C.red, cells: [mid] },
          ...sqFx,
          ...isl.map((cs, k) => ({ at: mapSumAt + 4 + k * 5, color: k === 0 ? C.red : C.amber, cells: cs, fill: 0.5 })),
        ]}
      />
      {isl.map((cs, k) => (
        <Badge key={k} g={MG} cell={M_BADGE[k].cell} corner={M_BADGE[k].corner} at={islAt[k] + 2} until={bruteAt} text={k + 1} size={40} />
      ))}
      {/* the middle cell's three corner contacts */}
      {corner.map((cl, k) => {
        const p = cornerXY(MG, mid[0], mid[1], cl[0] - mid[0], cl[1] - mid[1]);
        const t = prog(f, cornersAt + k * 5, 10, SOFT) * (1 - prog(f, bOut, 10, EASE_IN_OUT));
        if (t <= 0) return null;
        return (
          <div key={k} style={{ position: "absolute", left: p.x - 22, top: p.y - 22, width: 44, height: 44, borderRadius: 22, background: C.amber, color: C.bg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: 30, lineHeight: 1, paddingTop: 3, boxSizing: "border-box", opacity: t, scale: String(0.6 + 0.4 * t), boxShadow: `0 0 16px ${alpha(C.amber, 0.7)}` }}>
            ✗
          </div>
        );
      })}
      {/* rings on the two lone cells */}
      {[
        { cell: mid, at: ownAt },
        { cell: isl[3][0], at: singleAt },
      ].map((rg, k) => {
        const t = prog(f, rg.at, 12, SOFT) * (1 - prog(f, bOut, 10, EASE_IN_OUT));
        if (t <= 0) return null;
        const s = MG.cell + 26 + 8 * pulse(f, 30);
        return <div key={k} style={{ position: "absolute", left: cellCX(MG, rg.cell[1]) - s / 2, top: cellCY(MG, rg.cell[0]) - s / 2, width: s, height: s, borderRadius: s / 2, border: `4px solid ${C.mint}`, opacity: t, boxShadow: `0 0 18px ${alpha(C.mint, 0.5)}` }} />;
      })}

      {/* ---------------- a: the rule and the question ---------------- */}
      <Column x={960} y={300} w={840} at={connAt} until={bruteAt}>
        <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
          <Chip text="↑ ↓ ← → CONNECT" color={C.mint} size={28} />
          <span style={{ opacity: prog(f, diagAt, 10, SOFT) }}>
            <Chip text="DIAGONALS DON'T" color={C.red} size={28} />
          </span>
        </div>
      </Column>
      <Column x={960} y={420} w={840} at={howAt} until={bruteAt}>
        <Morph
          dy={12}
          style={{ height: 120 }}
          states={[
            { at: -1e6, text: <Big size={120} color={C.amber} style={{ scale: String(1 + 0.04 * pulse(f, 28)) }}>? ISLANDS</Big> },
            { at: fiveAt + 4, text: <Big size={120} color={C.mint}>5 ISLANDS ✓</Big> },
          ]}
        />
      </Column>
      <Column x={960} y={590} w={840} at={cornersAt + 6} until={bOut}>
        <Body size={32} color={C.text}>
          The middle cell touches three islands,
          <br />
          <span style={{ color: C.amber }}>only at corners: corners don&apos;t connect.</span>
        </Body>
      </Column>
      <Column x={960} y={720} w={840} at={ownAt} until={bOut}>
        <Body size={32} color={C.muted}>
          So it&apos;s an island on its own (#3),
          <br />
          <span style={{ opacity: prog(f, singleAt, 10, SOFT) }}>like the lone cell bottom left (#4).</span>
        </Body>
      </Column>

      {/* ---------------- c: the brute force's waste ---------------- */}
      <Column x={960} y={300} w={840} at={bruteAt + 4}>
        <Label size={24} color={C.red}>
          THE BRUTE FORCE ON THIS MAP
        </Label>
      </Column>
      <Count x={960} y={360} w={300} label="SQUARE · SEARCHES" at={squareAt} until={mapSumAt} states={[{ at: squareAt, v: "0" }, ...sqStart.map((s, k) => ({ at: s, v: String(k + 1) }))]} size={64} />
      <Count x={1260} y={360} w={300} label="SQUARE · VISITS" at={squareAt} until={mapSumAt} color={C.amber} states={[{ at: squareAt, v: "0" }, ...sqStart.map((s, k) => ({ at: s + 3 + 4 * 4, v: String((k + 1) * 4) }))]} size={64} />
      <Column x={960} y={500} w={840} at={kAt} until={mapSumAt}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Chip text="k CELLS" color={C.text} size={30} />
          <Big size={52} color={C.muted}>
            →
          </Big>
          <Chip text="k × k = k² VISITS" color={C.amber} solid size={30} />
        </div>
      </Column>
      {/* per island: k² visits */}
      {isl.map((cs, k) => (
        <Tag key={k} at={mapSumAt + 6 + k * 5} until={undefined} x={cellCX(MG, cs[0][1])} y={cellY(MG, cs[0][0]) + MG.cell - 40} center>
          <span style={{ ...MONO, fontSize: 26, color: C.bg, background: k === 0 ? C.red : C.amber, padding: "3px 10px 2px", clipPath: cut(5) }}>{k2[k]}</span>
        </Tag>
      ))}
      <Column x={960} y={380} w={840} at={mapSumAt + 30}>
        <div style={{ ...MONO, fontSize: 34, color: C.text }}>
          {k2.join(" + ")} = <span style={{ color: C.amber }}>{S.visits} visits</span>
        </div>
        <div style={{ marginTop: 18, ...MONO, fontSize: 34, color: C.muted, opacity: prog(f, elevenAt, 10, SOFT) }}>
          for <span style={{ color: C.mint }}>{S.land} land cells</span>
        </div>
      </Column>
      <Stamp text={`${S.repeats} REPEATS · WASTED`} at={wasteAt} x={960} y={560} size={54} rotate={-4} color={C.red} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · FLOOD FILL — the grid as a graph; islands.py traced on the map     *
 * ======================================================================= */
const FG: GridGeo = { x: 1200, y: 320, cell: 104, gap: 10 };
type TStep = { k: string; cell: number[]; stack: number[][]; nb?: number[]; n?: number; seen?: boolean };

/* @scene flood */
export const Flood: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const F = N.flood;
  const isl = islandsOf(S.comp);
  /* a · the graph */
  const graphAt = T.word("a", "Treat the grid as a graph.");
  const nodeAt = T.word("a", "Each land cell is a node");
  const edgeAt = T.word("a", "with an edge to each land neighbour");
  const pieceAt = T.word("a", "An island is a connected piece of this graph.");
  const countPiecesAt = T.word("a", "So we're counting pieces.");
  const aOut = T.s.b - 14;
  /* b · the code */
  const keepAt = T.word("b", "Keep one set of marked cells");
  const scanAt = T.word("b", "Then scan the map in reading order.");
  const newAt = T.word("b", "At a land cell that isn't marked yet, count a new island.");
  const floodAt = T.word("b", "And flood it.");
  /* c · the square's flood */
  const pushAt = T.word("c", "and push it on a stack");
  const popAt = T.word("c", "Then pop a cell.");
  const pushNbAt = T.word("c", "Push each land neighbour");
  const markAt = T.word("c", "and mark it as you push");
  const pop11At = T.word("c", "When the bottom-right cell is popped");
  const leftAt = T.word("c", "its left neighbour is already marked");
  const skipAt = T.word("c", "So it's skipped.");
  const emptyAt = T.word("c", "When the stack is empty");
  const doneAt = T.word("c", "the island is done");
  /* d · the scan moves on */
  const moveAt = T.s.d;
  const fiveAt = T.word("d", "Five floods: five islands.");
  const tr = F.trace as TStep[];
  // a time for every trace step: the square (steps 0-14) on the narration's cues, the rest spread over d
  const t: number[] = new Array(tr.length).fill(0);
  const pop01 = Math.round(mix(markAt + 14, pop11At - 20, 0.35));
  const firstTimes = [scanAt + 4, newAt + 4, pushAt, popAt, pushNbAt + 4, pushNbAt + 16, pop01, pop01 + 12, pop01 + 6, pop11At, pop11At + 4, leftAt, emptyAt, emptyAt + 4, emptyAt + 8];
  firstTimes.forEach((v, i) => (t[i] = v));
  const restN = tr.length - firstTimes.length;
  const dEnd = fiveAt - 6;
  for (let i = 0; i < restN; i++) t[firstTimes.length + i] = Math.round(moveAt + 4 + ((dEnd - moveAt - 4) * i) / Math.max(1, restN - 1));
  // colour roles per cell: amber while in the stack, red while popped, mint once done; a mint dot = marked
  const fx: Fx[] = [];
  const marks: { cell: Cell; at: number }[] = [];
  const pushAtOf: Record<string, number> = {};
  tr.forEach((s, i) => {
    const cl: Cell = [s.cell[0], s.cell[1]];
    if (s.k === "push") {
      pushAtOf[key(cl)] = t[i];
      marks.push({ cell: cl, at: t[i] });
    }
    if (s.k === "pop") {
      const from = pushAtOf[key(cl)] ?? t[i];
      const next = t[i + 1] !== undefined && t[i + 1] > t[i] ? t[i + 1] : t[i] + 10;
      const doneT = Math.min(t[i] + 12, Math.max(t[i] + 4, next));
      fx.push({ at: from, until: t[i], color: C.amber, cells: [cl], fill: 0.7 });
      fx.push({ at: t[i], until: doneT, color: C.red, cells: [cl], fill: 0.8 });
      fx.push({ at: doneT, color: C.mint, cells: [cl], fill: 0.5 });
    }
  });
  const stripStates: StripState[] = [{ at: floodAt, ids: [] }];
  tr.forEach((s, i) => {
    if (s.k === "push" || s.k === "pop") stripStates.push({ at: t[i], ids: s.stack.map((x) => key([x[0], x[1]])) });
  });
  const scans = tr.map((s, i) => ({ s, at: t[i] })).filter((x) => x.s.k === "scan");
  const counts = tr.map((s, i) => ({ s, at: t[i] })).filter((x) => x.s.k === "count");
  const edges = F.edges.map((e) => [[e[0][0], e[0][1]], [e[1][0], e[1][1]]] as [Cell, Cell]);
  const e00 = edges.map((e) => (e[0][0] === 0 && e[0][1] === 0) || (e[1][0] === 0 && e[1][1] === 0));
  return (
    <>
      <LoopRing visited={[1, 2, 3]} keys={[{ at: T.s.a, step: 4 }]} />
      {/* ---------------- the map (a graph in beat a, a map again from b) ---------------- */}
      <GridMap
        g={FG}
        grid={S.grid}
        at={T.s.a + 4}
        stagger={1}
        nodeAt={graphAt + 2}
        nodeUntil={aOut}
        fx={[
          { at: nodeAt, until: pieceAt, color: C.red, cells: [[0, 0]] },
          ...isl.map((cs, k) => ({ at: pieceAt + 4 + k * 5, until: aOut, color: C.mint, cells: cs, fill: 0.7 })),
          ...fx,
        ]}
        cursor={scans.map((x) => ({ at: x.at, cell: [x.s.cell[0], x.s.cell[1]] as Cell }))}
        cursorUntil={fiveAt + 30}
      />
      <Edges g={FG} edges={edges} ats={edges.map((_, i) => graphAt + 12 + i * 4)} until={aOut} color={alpha(C.text, 0.8)} width={6} trim={26} />
      <Edges g={FG} edges={edges.filter((_, i) => e00[i])} ats={[edgeAt, edgeAt + 4]} until={pieceAt} color={C.red} width={8} trim={26} />
      <Edges
        g={FG}
        edges={[
          [[2, 2], [1, 1]],
          [[2, 2], [1, 3]],
          [[2, 2], [3, 3]],
        ]}
        ats={[edgeAt + 26, edgeAt + 30, edgeAt + 34]}
        until={aOut}
        color={C.red}
        width={4}
        dashed
        trim={26}
      />
      {isl.map((cs, k) => (
        <Badge key={k} g={FG} cell={M_BADGE[k].cell} corner={M_BADGE[k].corner} inset={18} at={pieceAt + 6 + k * 5} until={aOut} text={k + 1} size={34} />
      ))}
      <Column x={170} y={292} w={900} at={graphAt} until={aOut}>
        <Label size={24} color={C.red}>
          A GRID IS A GRAPH
        </Label>
        {[
          { at: nodeAt, text: "a land cell = a node" },
          { at: edgeAt, text: "a land neighbour (↑ ↓ ← →) = an edge" },
          { at: pieceAt, text: "an island = a connected piece" },
        ].map((l, k) => (
          <div key={k} style={{ marginTop: 22, display: "flex", alignItems: "baseline", gap: 16, opacity: 0.25 + 0.75 * prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 14}px 0px` }}>
            <span style={{ fontFamily: FONT.display, fontSize: 36, color: mixCss(C.dim, C.red, prog(f, l.at, 12, SOFT)), lineHeight: 1 }}>{k + 1}</span>
            <Body size={34}>{l.text}</Body>
          </div>
        ))}
      </Column>
      <Column x={170} y={590} w={900} at={edgeAt + 6} until={aOut}>
        <Label size={22}>(0, 0)&apos;S NEIGHBOURS · AN ADJACENCY LIST</Label>
        <div style={{ marginTop: 12 }}>
          <Code size={32} color={C.text}>
            (0, 0) → {F.adj00.map((x) => cellName([x[0], x[1]])).join(", ")}
          </Code>
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, edgeAt + 30, 10, SOFT) }}>
          <Label size={22} color={C.red}>
            DASHED: CORNER CONTACTS · NO EDGE
          </Label>
        </div>
      </Column>
      <Column x={170} y={820} w={900} at={countPiecesAt} until={aOut}>
        <Chip text="COUNTING ISLANDS = COUNTING PIECES" color={C.mint} solid size={30} />
      </Column>

      {/* ---------------- b, c: islands.py ---------------- */}
      <CodeBlock
        x={130}
        y={262}
        w={N.widths.islands.w}
        fontSize={N.widths.islands.fs}
        title="islands.py"
        code={F.code}
        appearAt={T.s.b}
        keys={[
          { at: T.s.b, reveal: 4 },
          { at: keepAt, hl: [4], color: C.mint, tag: "ONE SET OF MARKS" },
          { at: scanAt, reveal: 7, hl: [5, 6, 7], color: C.red, tag: "SCAN" },
          { at: newAt, reveal: 8, hl: [8], color: C.mint, tag: "A NEW ISLAND" },
          { at: floodAt, reveal: 17, hl: [9, 10, 11, 12, 13, 14, 15, 16], color: C.amber, tag: "FLOOD IT" },
          { at: pushAt, hl: [9, 10], color: C.amber, tag: "MARK + PUSH" },
          { at: popAt, hl: [12], color: C.red, tag: "POP" },
          { at: pushNbAt, hl: [13, 14, 15, 16], color: C.mint, tag: "MARK WHEN PUSHED" },
          { at: leftAt, hl: [14], color: C.amber, tag: "MARKED → SKIP" },
          { at: emptyAt, hl: [11], color: C.mint, tag: "STACK EMPTY" },
          { at: moveAt, hl: [5, 6, 7], color: C.red, tag: "SCAN ON" },
          { at: fiveAt, hl: [17], color: C.mint, tag: "5" },
        ]}
      />
      <Count x={1050} y={330} w={140} label="ISLANDS" at={T.s.b} states={[{ at: T.s.b, v: "0" }, ...counts.map((x) => ({ at: x.at, v: String(x.s.n) }))]} color={C.mint} size={44} />
      {marks.map((m, k) => (
        <Badge key={k} g={FG} cell={m.cell} at={m.at} text="" size={18} corner="tr" inset={16} />
      ))}
      {counts.map((x, k) => (
        <Badge key={`c${k}`} g={FG} cell={M_BADGE[(x.s.n ?? 1) - 1].cell} corner={M_BADGE[(x.s.n ?? 1) - 1].corner} at={x.at + 2} text={x.s.n} size={34} />
      ))}
      <Strip
        x={FG.x}
        y={846}
        at={floodAt}
        title="THE STACK"
        states={stripStates}
        slots={4}
        chipW={120}
        label={(id) => `(${id.replace(",", ", ")})`}
        colorOf={() => C.amber}
      />
      <div style={{ position: "absolute", left: FG.x + 360, top: 806, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted, opacity: vis(f, floodAt, undefined, 10, 10) }}>
        <span style={{ display: "inline-block", width: 14, height: 14, borderRadius: 7, background: C.mint, marginRight: 10, translate: "0px 1px" }} />= MARKED
      </div>
      {/* the skip: (1, 1) looks left at (1, 0), already marked */}
      {f >= leftAt - 2 && f < emptyAt + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, leftAt, emptyAt, 10, 10) }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={cellCX(FG, 1) - 24} y1={cellCY(FG, 1)} x2={cellCX(FG, 0) + 30} y2={cellCY(FG, 1)} stroke={C.amber} strokeWidth={6} strokeLinecap="round" />
            <path d={`M ${cellCX(FG, 0) + 22} ${cellCY(FG, 1)} l 18 -12 l 0 24 Z`} fill={C.amber} />
          </svg>
        </div>
      ) : null}
      <Tag at={leftAt + 4} until={emptyAt} x={cellX(FG, 0)} y={cellY(FG, 1) + FG.cell + 14}>
        <Chip text="ALREADY MARKED" color={C.amber} size={22} />
      </Tag>
      <Stamp text="SKIP" at={skipAt} until={emptyAt - 2} x={cellX(FG, 0) + 6} y={cellY(FG, 2) + 30} size={48} rotate={-6} color={C.amber} />
      <Tag at={doneAt} until={moveAt + 10} x={FG.x} y={250}>
        <Chip text="ISLAND 1 FLOODED ✓" color={C.mint} size={24} />
      </Tag>
      <Tag at={fiveAt} x={FG.x} y={250}>
        <Chip text="5 FLOODS = 5 ISLANDS ✓" color={C.mint} solid size={26} />
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT — counted once; marks never come off: O(m·n)              *
 * ======================================================================= */
const CBG: GridGeo = { x: 1200, y: 330, cell: 62, gap: 8 };
const ARROWS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const P = N.prove;
  const O = N.open;
  const isl = islandsOf(S.comp);
  /* a */
  const claim1At = T.word("a", "First, each island is counted exactly once.");
  const stepsAt = T.word("a", "A flood steps only between land neighbours");
  const reachesAt = T.word("a", "and reaches every cell of its island");
  const meetsAt = T.word("a", "So the scan meets each island unmarked just once");
  const firstAt = T.word("a", "at its first cell");
  const aOut = T.s.b - 4;
  /* b */
  const claim2At = T.word("b", "Second: the cost.");
  const everyAt = T.word("b", "The scan starts a new flood, for every island.");
  const whyAt = T.word("b", "So why is the whole run still linear");
  /* c */
  const marksAt = T.s.c;
  const pushedAt = T.word("c", "A cell is pushed only when it gets its mark");
  const twiceAt = T.word("c", "so no cell is pushed twice, in any flood");
  const fourAt = T.word("c", "Each pop checks four neighbours.");
  const ninetyAt = T.word("c", "Ninety thousand cells make at most three hundred sixty thousand checks.");
  const bruteAt = T.word("c", "The brute force took eight billion.");
  // the island B flood (a): from its first cell, outward
  const B = isl[1];
  const waterNext: Cell[] = [];
  B.forEach(([r, c]) =>
    ARROWS.forEach(([dr, dc]) => {
      const a = r + dr;
      const b = c + dc;
      if (a >= 0 && a < S.grid.length && b >= 0 && b < S.grid[0].length && S.grid[a][b] === "0" && !waterNext.some((w) => w[0] === a && w[1] === b)) waterNext.push([a, b]);
    }),
  );
  const cbLand = landOf(P.cb8);
  const cbAt = (k: number) => everyAt + 4 + k * 3;
  const landM = landOf(S.grid);
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4]} keys={[{ at: T.s.a, step: 5 }]} />
      {/* ---------------- a: claim 1 ---------------- */}
      <Card x={170} y={292} w={900} h={420} at={claim1At} until={aOut} title="CLAIM 1" color={alpha(C.mint, 0.6)}>
        <div style={{ position: "absolute", left: 26, top: 60, width: 840 }}>
          <Big size={58} color={C.text}>
            EACH ISLAND IS COUNTED ONCE
          </Big>
          {[
            { at: stepsAt, t: "A flood only steps between land neighbours:", s: "it never crosses water." },
            { at: reachesAt, t: "It reaches every cell of its island:", s: "the whole island ends up marked." },
            { at: meetsAt, t: "So the scan meets each island unmarked once:", s: "at its first cell." },
          ].map((l, k) => (
            <div key={k} style={{ marginTop: 20, opacity: 0.2 + 0.8 * prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 14}px 0px` }}>
              <Body size={30}>{l.t}</Body>
              <Body size={30} color={k === 2 ? C.mint : C.muted}>
                {l.s}
              </Body>
            </div>
          ))}
        </div>
      </Card>
      <GridMap
        g={FG}
        grid={S.grid}
        at={T.s.a + 4}
        until={aOut}
        stagger={1}
        fx={[
          ...isl.filter((_, k) => k !== 1).map((cs): Fx => ({ at: T.s.a + 8, color: C.mint, cells: cs, fill: 0.45 })),
          ...waveFx(B, B.map((_, i) => stepsAt + 4 + i * 8), C.mint, undefined, 0.6),
          { at: stepsAt + 10, until: reachesAt, color: C.red, cells: waterNext, fill: 0.5 },
          ...isl.map((cs) => ({ at: firstAt, until: aOut, color: C.mint, cells: [cs[0]], fill: 1 })),
        ]}
        cursor={landM.map((cl, i) => ({ at: meetsAt + 2 + i * 4, cell: cl }))}
        cursorUntil={aOut}
      />
      {isl.map((cs, k) => (
        <Badge key={k} g={FG} cell={M_BADGE[k].cell} corner={M_BADGE[k].corner} at={meetsAt + 2 + landM.findIndex((x) => x[0] === cs[0][0] && x[1] === cs[0][1]) * 4} until={aOut} text={k + 1} size={34} />
      ))}
      <Tag at={stepsAt + 14} until={reachesAt + 10} x={FG.x + 280} y={FG.y + gridH(FG, 4) + 24}>
        <Chip text="WATER STOPS THE FLOOD" color={C.red} size={22} />
      </Tag>

      {/* ---------------- b: claim 2 — a flood for every island ---------------- */}
      <Card x={170} y={292} w={900} h={300} at={claim2At} until={T.s.c - 4} title="CLAIM 2" color={alpha(C.red, 0.6)}>
        <div style={{ position: "absolute", left: 26, top: 60, width: 840 }}>
          <Big size={58} color={C.text}>
            THE WHOLE RUN IS <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 50, color: C.red }}>O(m·n)</span>
          </Big>
          <div style={{ marginTop: 18, opacity: prog(f, everyAt, 10, SOFT) }}>
            <Body size={30} color={C.muted}>
              …even with a new flood for every island.
            </Body>
          </div>
          <div style={{ marginTop: 14, opacity: prog(f, whyAt, 10, SOFT) }}>
            <Big size={60} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
              WHY?
            </Big>
          </div>
        </div>
      </Card>
      <Column x={CBG.x} y={280} w={600} at={everyAt - 4} until={T.s.c - 4}>
        <Label size={22}>A CHECKERBOARD · {P.cb8Count} ISLANDS · {P.cb8Count} FLOODS</Label>
      </Column>
      <GridMap g={CBG} grid={P.cb8} at={everyAt - 6} until={T.s.c - 4} stagger={0.6} fx={cbLand.flatMap((cl, k) => [{ at: cbAt(k), until: cbAt(k) + 8, color: C.red, cells: [cl] }, { at: cbAt(k) + 8, color: C.mint, cells: [cl], fill: 0.6 }])} />
      <Count x={CBG.x} y={CBG.y + gridH(CBG, 6) + 30} w={300} label="FLOODS STARTED" at={everyAt} until={T.s.c - 4} states={[{ at: everyAt, v: "0" }, ...cbLand.map((_, k) => ({ at: cbAt(k), v: String(k + 1) }))]} color={C.red} size={50} />
      <Column x={CBG.x + 320} y={CBG.y + gridH(CBG, 6) + 30} w={300} at={everyAt + 30} until={T.s.c - 4}>
        <div style={{ ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted, lineHeight: 1.4 }}>
          300 × 300 CHECKERBOARD:
          <br />
          <span style={{ color: C.text, fontSize: 26 }}>{fmtK(P.checker)} ISLANDS</span>
        </div>
      </Column>

      {/* ---------------- c: marks never come off ---------------- */}
      <Column x={170} y={292} w={900} at={marksAt}>
        <Big size={76} color={C.mint}>
          MARKS NEVER COME OFF
        </Big>
        {[
          { at: pushedAt, t: <>push a cell <span style={{ color: C.mint }}>⇔</span> mark it</> },
          { at: twiceAt, t: <>→ every cell is pushed <span style={{ color: C.mint }}>at most once</span>, across all floods</> },
          { at: fourAt, t: <>each pop checks <span style={{ color: C.amber }}>4 neighbours</span></> },
        ].map((l, k) => (
          <div key={k} style={{ marginTop: 18, opacity: prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 14}px 0px` }}>
            <Body size={32}>{l.t}</Body>
          </div>
        ))}
      </Column>
      <LogBars
        x={170}
        y={640}
        w={760}
        lo={4}
        hi={10.2}
        bars={[
          { at: ninetyAt, label: "THE FLOOD · 9·10⁴ CELLS × 4 CHECKS", v: P.checkMax, color: C.mint, note: `≤ ${sci(P.checkMax)} checks ✓` },
          { at: bruteAt, label: "THE BRUTE FORCE", v: O.bruteSteps, color: C.red, note: `≈ ${sci(O.bruteSteps)} steps ✗` },
        ]}
      />
      <Tag at={bruteAt + 20} x={960} y={790}>
        <Chip text={`${fmtK(Math.round(P.ratio))}× FEWER`} color={C.mint} solid size={28} />
      </Tag>
      <GridMap
        g={FG}
        grid={S.grid}
        at={marksAt + 2}
        stagger={1}
        fx={[{ at: marksAt + 6, color: C.mint, cells: landM, fill: 0.45 }, { at: fourAt, color: C.red, cells: [[1, 1]] }]}
        labels={landM.map((cl, i) => ({ at: pushedAt + 6 + i * 3, cell: cl, text: "1", color: C.mint, size: 50 }))}
      />
      <Tag at={pushedAt + 4} x={FG.x} y={276}>
        <Label size={22} color={C.mint}>
          PUSHES PER CELL · THE WHOLE RUN
        </Label>
      </Tag>
      {f >= fourAt ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, fourAt, 10, SOFT) }}>
          {ARROWS.map(([dr, dc], k) => {
            const cx = cellCX(FG, 1);
            const cy = cellCY(FG, 1);
            const t = prog(f, fourAt + k * 4, 10, EASE_IN_OUT);
            const L = (FG.gap + 16) * t;
            const x2 = cx + dc * (FG.cell / 2 + 2 + L);
            const y2 = cy + dr * (FG.cell / 2 + 2 + L);
            const x1 = cx + dc * (FG.cell / 2 - 18);
            const y1 = cy + dr * (FG.cell / 2 - 18);
            return (
              <g key={k}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.amber} strokeWidth={6} strokeLinecap="round" />
                <circle cx={x2} cy={y2} r={6 * t} fill={C.amber} />
              </g>
            );
          })}
        </svg>
      ) : null}
      <Tag at={fourAt + 16} x={FG.x + 300} y={FG.y + gridH(FG, 4) + 24}>
        <Chip text="4 CHECKS PER POP" color={C.amber} size={22} />
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · RINGS & MANY SOURCES — a queue floods in rings; LC 994             *
 * ======================================================================= */
const RG: GridGeo = { x: 1110, y: 290, cell: 88, gap: 10 };
const OG: GridGeo = { x: 1180, y: 330, cell: 120, gap: 14 };
const XG: GridGeo = { x: 1246, y: 330, cell: 120, gap: 14 };
const SA: GridGeo = { x: 170, y: 716, cell: 64, gap: 10 };
const SB: GridGeo = { x: 170, y: 828, cell: 64, gap: 10 };
/** an orange (fresh: amber; rotten: red, darker) — `rotAt` = when it turns, `dashed` = rotten but not spreading */
const Orange: React.FC<{ size: number; f: number; rotAt: number | null; ghost?: number }> = ({ size, f, rotAt, ghost = 0 }) => {
  const rt = rotAt === null ? 0 : prog(f, rotAt, 10, SOFT);
  const d = size * 0.62;
  const col = mixCss(C.amber, C.red, rt);
  const src = rotAt !== null && rotAt < -1e5 ? pulse(f, 40) : 0;
  return (
    <div style={{ position: "absolute", left: (size - d) / 2, top: (size - d) / 2, width: d, height: d, borderRadius: d / 2, background: `radial-gradient(circle at 35% 30%, ${mixCss(col, "#FFFFFF", 0.25 * (1 - rt))}, ${col} 55%, ${mixCss(col, "#000000", 0.35)})`, boxShadow: `0 0 ${10 + 10 * rt + 14 * src}px ${alpha(col, 0.45 + 0.25 * src)}`, scale: String(1 + 0.05 * src * (1 - ghost)), opacity: 1 - 0.65 * ghost, border: ghost > 0 ? `3px dashed ${alpha(C.text, 0.6 * ghost)}` : undefined, boxSizing: "border-box" }}>
      {rt > 0 ? (
        <>
          <div style={{ position: "absolute", left: d * 0.22, top: d * 0.5, width: d * 0.16, height: d * 0.16, borderRadius: d, background: alpha("#000000", 0.35 * rt) }} />
          <div style={{ position: "absolute", left: d * 0.58, top: d * 0.3, width: d * 0.12, height: d * 0.12, borderRadius: d, background: alpha("#000000", 0.3 * rt) }} />
        </>
      ) : null}
      <div style={{ position: "absolute", left: d * 0.45, top: -d * 0.08, width: d * 0.1, height: d * 0.2, background: mixCss("#6FA76A", "#5B4A3A", rt), borderRadius: 3, rotate: "18deg" }} />
    </div>
  );
};

/* @scene layers */
export const Layers: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const L = N.layers;
  const p994 = PROBLEMS[994];
  /* a · BFS rings */
  const swapAt = T.word("a", "Swap the stack for a queue");
  const bfsAt = T.word("a", "and you get breadth-first search");
  const ringsAt = T.word("a", "It marks the same cells, but in rings");
  const oneAt = T.word("a", "one step from the start");
  const twoAt = T.word("a", "then two");
  const threeAt = T.word("a", "then three");
  const distAt = T.word("a", "So a cell's ring is its shortest distance.");
  const aOut = T.s.b - 4;
  const ringAt = (k: number) => (k === 0 ? ringsAt + 2 : k === 1 ? oneAt : k === 2 ? twoAt : k === 3 ? threeAt : threeAt + (k - 3) * 9);
  const ringCells = (k: number) => {
    const out: Cell[] = [];
    L.dist.forEach((row, r) => row.forEach((d, c) => d === k && out.push([r, c])));
    return out;
  };
  const rings = Array.from({ length: L.maxDist + 1 }, (_, k) => ringCells(k));
  const ringFx: Fx[] = rings.flatMap((cs, k) => [
    { at: ringAt(k), until: ringAt(k + 1) + 2, color: C.amber, cells: cs, fill: 0.8 },
    { at: ringAt(k + 1) + 2, color: C.mint, cells: cs, fill: 0.45 },
  ]);
  const qStates: StripState[] = rings.map((cs, k) => ({ at: ringAt(k), ids: cs.map(key) }));
  qStates.push({ at: ringAt(L.maxDist + 1) + 2, ids: [] });
  const farPath = cells(L.farPath);
  /* b · LC 994 */
  const lcAt = T.s.b;
  const everyAt = T.word("b", "Every minute, each rotten orange rots");
  const returnAt = T.word("b", "Return the minutes until none is fresh");
  const hereAt = T.word("b", "Here, two oranges start rotten.");
  const howAt = T.word("b", "How many minutes does it take?");
  const neverAt = T.word("b", "or minus one if that never happens");
  // the rule on two small strips: A rots one orange a minute (3 minutes); B has a walled-off orange (-1)
  const RA = L.ruleA[0];
  const RAM = L.ruleAMin[0];
  const RB = L.ruleB[0];
  const RBM = L.ruleBMin[0];
  const minA = (m: number) => everyAt + 40 + (m - 1) * 30;
  const minB = (m: number) => returnAt + 30 + (m - 1) * 30;
  const lastB = RB.length - 1;
  /* c · two sources */
  const twoMinAt = T.s.c;
  const bothAt = T.word("c", "Both rotten oranges spread at the same time.");
  const putAt = T.word("c", "So put every rotten orange in the queue before the first minute.");
  const roundAt = T.word("c", "Then each round of the queue is one minute.");
  const aloneAt = T.word("c", "Spreading from one corner alone would take four.");
  const cOut = T.s.d - 4;
  /* d · -1 */
  const dryAt = T.s.d;
  const leftAt = T.word("d", "If one is left, it can never rot.");
  const minusAt = T.word("d", "Return minus one.");
  const G3 = L.cp3;
  const M3 = L.cp3Min;
  const minuteAt = (m: number) => (m === 0 ? -1e6 : bothAt + 4 + (m - 1) * 22);
  const srcIds = (g: number[][]) => {
    const out: string[] = [];
    g.forEach((row, r) => row.forEach((v, c) => v === 2 && out.push(key([r, c]))));
    return out;
  };
  const ringIds = (mins: number[][], m: number) => {
    const out: string[] = [];
    mins.forEach((row, r) => row.forEach((v, c) => v === m && out.push(key([r, c]))));
    return out;
  };
  const q3: StripState[] = [
    { at: putAt + 4, ids: srcIds(G3) },
    { at: roundAt + 4, ids: ringIds(M3, 1) },
    { at: roundAt + 26, ids: ringIds(M3, 2) },
    { at: roundAt + 48, ids: [] },
  ];
  const aloneT = prog(f, aloneAt, 12, SOFT);
  const E2 = L.ex2;
  const E2M = L.ex2Min;
  const e2At = (m: number) => (m <= 0 ? -1e6 : dryAt + 6 + (m - 1) * 10);
  const cut0 = L.cutOff[0];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- a: swap the stack for a queue: rings ---------------- */}
      <CodeBlock
        x={130}
        y={262}
        w={N.widths.rings.w}
        fontSize={N.widths.rings.fs}
        title="bfs.py"
        code={L.ringsCode}
        appearAt={T.s.a + 4}
        disappearAt={aOut}
        keys={[
          { at: T.s.a + 4, reveal: 12 },
          { at: swapAt, hl: [5, 7], color: C.amber, tag: "A QUEUE: OLDEST FIRST" },
          { at: ringsAt, hl: [8, 9, 10, 11], color: C.mint, tag: "MARK WHEN PUSHED" },
          { at: distAt, hl: [10], color: C.mint, tag: "RING = DISTANCE" },
        ]}
      />
      <Column x={130} y={770} w={880} at={bfsAt} until={aOut}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Chip text="STACK → DFS · DIVES DEEP" color={C.muted} size={24} />
          <Chip text="QUEUE → BFS · RINGS" color={C.amber} solid size={24} />
        </div>
      </Column>
      <GridMap
        g={RG}
        grid={L.open}
        at={T.s.a + 6}
        until={aOut}
        stagger={0.8}
        fx={[{ at: ringsAt - 6, until: ringsAt + 2, color: C.red, cells: [[L.start[0], L.start[1]]] }, ...ringFx, ...waveFx(farPath, farPath.map((_, i) => distAt + 4 + i * 3), C.amber, aOut, 0.9), { at: distAt + 4 + farPath.length * 3, until: aOut, color: C.red, cells: [[L.far[0], L.far[1]]] }]}
        labels={rings.flatMap((cs, k) => cs.map((cl) => ({ at: ringAt(k) + 2, cell: cl, text: String(k), color: k === 0 ? C.red : C.text, size: 42 })))}
      />
      <Strip x={RG.x} y={RG.y + gridH(RG, 5) + 60} at={ringsAt} until={aOut} title="THE QUEUE · ONE RING AT A TIME" states={qStates} slots={6} chipW={96} chipH={52} gap={10} fontSize={20} kind="queue" label={(id) => `${id.replace(",", ",")}`} colorOf={() => C.amber} />
      <Tag at={distAt + 20} until={aOut} x={RG.x + gridW(RG, 7)} y={RG.y - 46} right>
        <Chip text={`${L.maxDist} STEPS · THE SHORTEST WAY`} color={C.mint} size={24} />
      </Tag>

      {/* ---------------- b: LC 994 ---------------- */}
      <Tag at={lcAt + 2} until={T.s.c - 4} x={170} y={262}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p994.id} · ${p994.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p994.difficulty.toUpperCase()} · ≈${p994.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={170} y={470} w={860} at={everyAt} until={T.s.c - 4}>
        <Body size={32}>Every minute, each rotten orange rots</Body>
        <Body size={32}>its fresh neighbours (↑ ↓ ← →).</Body>
        <div style={{ marginTop: 26, opacity: prog(f, returnAt, 10, SOFT) }}>
          <Body size={32} color={C.muted}>
            Return the minutes until none is fresh,
          </Body>
          <Body size={32} color={C.muted}>
            or <span style={{ color: C.amber }}>−1</span> if that never happens.
          </Body>
        </div>
      </Column>
      <GridMap
        g={OG}
        grid={G3.map((row) => row.map((v) => (v ? "1" : "0")).join(""))}
        at={lcAt + 8}
        until={cOut}
        stagger={1}
        fx={[{ at: hereAt, until: twoMinAt, color: C.red, cells: srcIds(G3).map((s) => s.split(",").map(Number) as Cell) }]}
        glyph={(r, c, fr) => (G3[r][c] ? <Orange size={OG.cell} f={fr} rotAt={G3[r][c] === 2 ? -1e6 : M3[r][c] > 0 ? minuteAt(M3[r][c]) : null} ghost={G3[r][c] === 2 && !(r === 0 && c === 0) ? aloneT : 0} /> : null)}
        labels={[
          ...M3.flatMap((row, r) => row.map((m, c) => (m > 0 ? { at: minuteAt(m) + 4, until: aloneAt, cell: [r, c] as Cell, text: String(m), color: C.text, size: 44 } : null))).filter((x): x is { at: number; until: number; cell: Cell; text: string; color: string; size: number } => x !== null),
          ...L.alone.flatMap((row, r) => row.map((m, c) => (m > 0 && G3[r][c] === 1 ? { at: aloneAt + 4 + m * 3, until: cOut, cell: [r, c] as Cell, text: String(m), color: m === L.single ? C.red : C.amber, size: 44 } : null))).filter((x): x is { at: number; until: number; cell: Cell; text: string; color: string; size: number } => x !== null),
        ]}
      />
      {f >= everyAt && f < hereAt + 6 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: vis(f, everyAt + 6, hereAt, 10, 8), pointerEvents: "none" }}>
          {[
            [0, 1],
            [1, 0],
          ].map(([r, c], k) => {
            const t = prog(f, everyAt + 8 + k * 6, 12, EASE_IN_OUT);
            const x1 = cellCX(OG, 0) + (c - 0) * 30;
            const y1 = cellCY(OG, 0) + (r - 0) * 30;
            const x2 = mix(x1, cellCX(OG, c) - (c - 0) * 34, t);
            const y2 = mix(y1, cellCY(OG, r) - (r - 0) * 34, t);
            const x2f = cellCX(OG, c) - (c - 0) * 34;
            const y2f = cellCY(OG, r) - (r - 0) * 34;
            const per = 36;
            const s = f > everyAt + 24 ? ((f - everyAt - 24 + k * 18) % per) / per : -1;
            return (
              <g key={k}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.red} strokeWidth={6} strokeLinecap="round" />
                {s >= 0 ? <circle cx={mix(x1, x2f, s)} cy={mix(y1, y2f, s)} r={9} fill={C.red} opacity={Math.sin(Math.PI * s)} style={{ filter: `drop-shadow(0 0 8px ${alpha(C.red, 0.9)})` }} /> : null}
              </g>
            );
          })}
        </svg>
      ) : null}
      {/* the rule, on two small strips (not the question's grid) */}
      <GridMap
        g={SA}
        grid={[RA.map((v) => (v ? "1" : "0")).join("")]}
        at={everyAt + 20}
        until={hereAt}
        stagger={2}
        glyph={(r, c, fr) => (RA[c] ? <Orange size={SA.cell} f={fr} rotAt={RA[c] === 2 ? -1e6 : RAM[c] > 0 ? minA(RAM[c]) : null} /> : null)}
        labels={RAM.map((m, c) => (m > 0 ? { at: minA(m) + 4, until: hereAt, cell: [0, c] as Cell, text: String(m), color: C.text, size: 30 } : null)).filter((x): x is { at: number; until: number; cell: Cell; text: string; color: string; size: number } => x !== null)}
      />
      <Readout
        x={SA.x + gridW(SA, 4) + 30}
        y={SA.y + 18}
        w={520}
        until={hereAt}
        states={[
          { at: everyAt + 20, text: <Label size={22}>MINUTE 0</Label> },
          { at: minA(1), text: <Label size={22} color={C.red}>MINUTE 1</Label> },
          { at: minA(2), text: <Label size={22} color={C.red}>MINUTE 2</Label> },
          { at: minA(3), text: <Label size={22} color={C.mint}>MINUTE 3 · NONE FRESH → 3</Label> },
        ]}
      />
      <GridMap
        g={SB}
        grid={[RB.map((v) => (v ? "1" : "0")).join("")]}
        at={returnAt}
        until={hereAt}
        stagger={2}
        glyph={(r, c, fr) => (RB[c] ? <Orange size={SB.cell} f={fr} rotAt={RB[c] === 2 ? -1e6 : RBM[c] > 0 ? minB(RBM[c]) : null} /> : null)}
        labels={RBM.map((m, c) => (m > 0 ? { at: minB(m) + 4, until: hereAt, cell: [0, c] as Cell, text: String(m), color: C.text, size: 30 } : null)).filter((x): x is { at: number; until: number; cell: Cell; text: string; color: string; size: number } => x !== null)}
      />
      {(() => {
        const t = vis(f, neverAt, hereAt, 10, 10);
        if (t <= 0) return null;
        const s = SB.cell + 16 + 8 * pulse(f, 26);
        return <div style={{ position: "absolute", left: cellCX(SB, lastB) - s / 2, top: cellCY(SB, 0) - s / 2, width: s, height: s, borderRadius: s / 2, border: `4px solid ${C.amber}`, opacity: t, boxShadow: `0 0 16px ${alpha(C.amber, 0.5)}` }} />;
      })()}
      <Readout
        x={SB.x + gridW(SB, 4) + 30}
        y={SB.y + 18}
        w={520}
        until={hereAt}
        states={[
          { at: returnAt, text: <Label size={22}>MINUTE 0</Label> },
          { at: minB(1), text: <Label size={22} color={C.red}>MINUTE 1</Label> },
          { at: minB(1) + 30, text: <Label size={22} color={C.amber}>NOTHING LEFT TO SPREAD</Label> },
          { at: neverAt, text: <Label size={22} color={C.amber}>ONE NEVER ROTS → −1</Label> },
        ]}
      />
      <Column x={OG.x} y={OG.y + gridH(OG, 3) + 40} w={600} at={howAt} until={T.s.c + 4}>
        <Big size={96} color={C.amber} style={{ scale: String(1 + 0.04 * pulse(f, 28)) }}>
          ? MINUTES
        </Big>
      </Column>

      {/* ---------------- c: both sources in the queue ---------------- */}
      <CodeBlock
        x={130}
        y={262}
        w={N.widths.oranges.w}
        fontSize={N.widths.oranges.fs}
        title="oranges.py"
        code={L.orangesCode}
        appearAt={twoMinAt + 4}
        keys={[
          { at: twoMinAt + 4, reveal: 18 },
          { at: putAt, hl: [6], color: C.amber, tag: "EVERY SOURCE FIRST" },
          { at: roundAt, hl: [10, 11], color: C.mint, tag: "ONE ROUND = ONE MINUTE" },
          { at: aloneAt, hl: [6], color: C.red, tag: "ONLY ONE SOURCE?" },
          { at: dryAt, hl: [9], color: C.amber, tag: "THE QUEUE RUNS DRY" },
          { at: minusAt, hl: [18], color: C.red, tag: "FRESH LEFT → −1" },
        ]}
      />
      <Tag at={twoMinAt + 2} until={aloneAt} x={OG.x} y={OG.y + gridH(OG, 3) + 40}>
        <Chip text={`${L.multi} MINUTES ✓ · BOTH SPREAD AT ONCE`} color={C.mint} solid size={28} />
      </Tag>
      <Strip x={OG.x} y={OG.y + gridH(OG, 3) + 150} at={putAt} until={aloneAt} title="THE QUEUE" states={q3} slots={6} chipW={86} chipH={50} gap={8} fontSize={20} kind="queue" label={(id) => id} colorOf={(id) => (srcIds(G3).includes(id) ? C.red : C.amber)} />
      <Readout
        x={OG.x + 300}
        y={OG.y + gridH(OG, 3) + 104}
        w={300}
        until={aloneAt}
        states={[
          { at: putAt + 4, text: <Label size={22} color={C.red}>MINUTE 0 · BOTH SOURCES</Label> },
          { at: roundAt + 4, text: <Label size={22} color={C.amber}>ROUND 1 = MINUTE 1</Label> },
          { at: roundAt + 26, text: <Label size={22} color={C.amber}>ROUND 2 = MINUTE 2</Label> },
          { at: roundAt + 48, text: <Label size={22} color={C.mint}>EMPTY · 2 MINUTES</Label> },
        ]}
      />
      <Tag at={aloneAt + 10} until={cOut} x={OG.x} y={OG.y + gridH(OG, 3) + 40}>
        <Chip text={`ONE CORNER ALONE → ${L.single} MINUTES ✗`} color={C.red} size={28} />
      </Tag>

      {/* ---------------- d: the queue runs dry with a fresh orange left ---------------- */}
      <Column x={XG.x} y={276} w={600} at={dryAt}>
        <Label size={22}>LEETCODE&apos;S EXAMPLE 2</Label>
      </Column>
      <GridMap
        g={XG}
        grid={E2.map((row) => row.map((v) => (v ? "1" : "0")).join(""))}
        at={dryAt + 6}
        stagger={1}
        fx={[{ at: leftAt, color: C.amber, cells: [[cut0[0], cut0[1]]], fill: 0.6 }]}
        glyph={(r, c, fr) => (E2[r][c] ? <Orange size={XG.cell} f={fr} rotAt={E2[r][c] === 2 ? -1e6 : E2M[r][c] > 0 ? e2At(E2M[r][c]) : null} /> : null)}
        labels={E2M.flatMap((row, r) => row.map((m, c) => (m > 0 ? { at: e2At(m) + 4, cell: [r, c] as Cell, text: String(m), color: C.text, size: 44 } : null))).filter((x): x is { at: number; cell: Cell; text: string; color: string; size: number } => x !== null)}
      />
      {(() => {
        const t = prog(f, leftAt, 12, SOFT);
        if (t <= 0) return null;
        const s = XG.cell + 24 + 8 * pulse(f, 26);
        return <div style={{ position: "absolute", left: cellCX(XG, cut0[1]) - s / 2, top: cellCY(XG, cut0[0]) - s / 2, width: s, height: s, borderRadius: s / 2, border: `4px solid ${C.amber}`, opacity: t, boxShadow: `0 0 18px ${alpha(C.amber, 0.5)}` }} />;
      })()}
      <Tag at={leftAt + 6} x={XG.x} y={XG.y + gridH(XG, 3) + 40}>
        <Chip text="STILL FRESH · WALLED OFF" color={C.amber} size={26} />
      </Tag>
      <Tag at={minusAt} x={XG.x} y={XG.y + gridH(XG, 3) + 110}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Big size={80} color={C.red}>
            → −1
          </Big>
        </div>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 06 · ONE FLOOD, MANY MAPS — 547, 133, 130, 417, 127                      *
 * ======================================================================= */
const TBG: GridGeo = { x: 300, y: 430, cell: 96, gap: 10 };
const BDG: GridGeo = { x: 210, y: 360, cell: 96, gap: 10 };
const HG: GridGeo = { x: 1230, y: 372, cell: 74, gap: 8 };
const ProblemTag: React.FC<{ id: number; x: number; y: number; at: number; until?: number }> = ({ id, x, y, at, until }) => {
  const p = PROBLEMS[id];
  return (
    <Tag at={at} until={until} x={x} y={y}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Chip text={`#${p.id} · ${p.title.toUpperCase()}`} color={C.red} size={24} />
        <Label size={20}>{`${p.difficulty.toUpperCase()} · ≈${p.rating}`}</Label>
      </div>
    </Tag>
  );
};

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  /* a · 547 */
  const familyAt = T.s.a;
  const provAt = T.word("a", "Number of provinces swaps the grid for a friendship table.");
  const personAt = T.word("a", "Each person is a node");
  const countAt = T.word("a", "so count the floods, just like islands.");
  const aOut = T.s.b - 4;
  /* b · 133 */
  const cloneAt = T.s.b;
  const adjAt = T.word("b", "an adjacency list");
  const floodAt = T.word("b", "Flood it with a dictionary from each old node to its copy.");
  const doublesAt = T.word("b", "The dictionary doubles as the marks.");
  const bOut = T.s.c - 4;
  /* c · 130 + 417 */
  const surAt = T.word("c", "In surrounded regions, flood inward from every O on the edge");
  const capAt = T.word("c", "whatever stays unmarked gets captured.");
  const pacAt = T.word("c", "Pacific Atlantic floods uphill from each ocean");
  const bothAt = T.word("c", "and keeps the cells both floods reach.");
  const cOut = T.s.d - 4;
  /* d · 127 */
  const wordAt = T.s.d;
  const edgeAt = T.word("d", "Words that are one letter apart share an edge.");
  const chainAt = T.word("d", "So the shortest chain ends in the layer");
  const endAt = T.word("d", "where the end word shows up.");
  // 547: people as nodes
  const P547 = TP.p547;
  const pNodes: GNode[] = [
    { id: "p1", x: 1250, y: 430, label: "1", at: personAt },
    { id: "p2", x: 1560, y: 430, label: "2", at: personAt + 5 },
    { id: "p3", x: 1405, y: 690, label: "3", at: personAt + 10 },
  ];
  const pEdges: GEdge[] = [];
  P547.forEach((row, i) => row.forEach((v, j) => j > i && v && pEdges.push({ a: `p${i + 1}`, b: `p${j + 1}`, at: personAt + 18, color: alpha(C.text, 0.7), width: 6 })));
  // 133: copies in creation order; clone edges when their node is popped
  const sq133 = [
    { x: 1180, y: 380 },
    { x: 1400, y: 380 },
    { x: 1400, y: 600 },
    { x: 1180, y: 600 },
  ];
  const off133 = 380;
  const madeAt: Record<number, number> = {};
  const popAt133: Record<number, number> = {};
  TP.order133.forEach((v, k) => (popAt133[v] = floodAt + 12 + k * 16));
  madeAt[TP.made133[0]] = floodAt + 2;
  TP.order133.forEach((v) =>
    TP.adj133[v - 1].forEach((nb) => {
      if (madeAt[nb] === undefined) madeAt[nb] = popAt133[v] + 4;
    }),
  );
  const cloneEdges: GEdge[] = [];
  const seenE = new Set<string>();
  TP.order133.forEach((v) =>
    TP.adj133[v - 1].forEach((nb) => {
      const k = [Math.min(v, nb), Math.max(v, nb)].join("-");
      if (seenE.has(k)) return;
      seenE.add(k);
      cloneEdges.push({ a: `c${v}`, b: `c${nb}`, at: Math.max(popAt133[v], madeAt[nb]) + 6, color: C.mint, width: 5, until: bOut });
    }),
  );
  const origEdges: GEdge[] = [];
  const seenO = new Set<string>();
  TP.adj133.forEach((nbs, i) =>
    nbs.forEach((nb) => {
      const k = [Math.min(i + 1, nb), Math.max(i + 1, nb)].join("-");
      if (seenO.has(k)) return;
      seenO.add(k);
      origEdges.push({ a: `o${i + 1}`, b: `o${nb}`, at: cloneAt + 14 + origEdges.length * 4, until: bOut, width: 5 });
    }),
  );
  // 130: the board
  const B130 = TP.b130;
  const capCells = cells(TP.captured);
  const safeCells = cells(TP.safe130);
  // 417: heights and the two floods
  const H = TP.h417;
  const pac = cells(TP.pac);
  const atl = cells(TP.atl);
  const both = cells(TP.both);
  // 127: the word layers
  const layerX = (k: number) => 260 + k * 350;
  const wordPos: Record<string, { x: number; y: number; layer: number }> = {};
  TP.layers127.forEach((ws, k) => ws.forEach((w, j) => (wordPos[w] = { x: layerX(k), y: ws.length === 1 ? 600 : j === 0 ? 470 : 730, layer: k })));
  const wNodes: GNode[] = Object.entries(wordPos).map(([w, p]) => ({ id: w, x: p.x, y: p.y, label: w, at: wordAt + 10 + p.layer * 12, pill: true, w: 150, h: 64, size: 30 }));
  const chain = ["hit", "hot", "dot", "dog", "cog"];
  const onChain = (a: string, b: string) => chain.some((w, i) => i + 1 < chain.length && ((w === a && chain[i + 1] === b) || (w === b && chain[i + 1] === a)));
  const wEdges: GEdge[] = TP.edges127.map(([a, b], i) => ({ a, b, at: edgeAt + i * 4, color: alpha(C.text, 0.55), width: 4 }));
  const chainEdges: GEdge[] = TP.edges127.filter(([a, b]) => onChain(a, b)).map(([a, b], i) => ({ a, b, at: chainAt + 4 + i * 6, color: C.mint, width: 7 }));
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- a: 547 · a friendship table is a graph ---------------- */}
      <Column x={170} y={262} w={900} at={familyAt} until={aOut}>
        <Label size={24} color={C.mint}>
          THE SAME FLOOD · THE WHOLE FAMILY
        </Label>
      </Column>
      <ProblemTag id={547} x={170} y={318} at={provAt - 4} until={aOut} />
      <GridMap g={TBG} grid={P547.map((row) => row.join(""))} at={provAt} until={aOut} stagger={1.5} digitsAt={provAt + 6} fx={[{ at: personAt + 18, until: countAt, color: C.amber, cells: [[0, 1], [1, 0]], fill: 0.8 }]} />
      {[0, 1, 2].map((i) => (
        <React.Fragment key={i}>
          <Tag at={provAt + 8} until={aOut} x={cellCX(TBG, i)} y={TBG.y - 44} center>
            <span style={{ ...MONO, fontSize: 24, color: C.muted }}>{i + 1}</span>
          </Tag>
          <Tag at={provAt + 8} until={aOut} x={TBG.x - 40} y={cellCY(TBG, i) - 16} center>
            <span style={{ ...MONO, fontSize: 24, color: C.muted }}>{i + 1}</span>
          </Tag>
        </React.Fragment>
      ))}
      <Column x={TBG.x - 60} y={TBG.y + gridH(TBG, 3) + 30} w={620} at={provAt + 14} until={aOut}>
        <Body size={28} color={C.muted}>
          is_connected[i][j] = 1: i and j are friends
        </Body>
      </Column>
      {f < aOut + 12 ? (
        <div style={{ ...FULL, opacity: 1 - prog(f, aOut, 10, EASE_IN_OUT) }}>
          <GraphView
            nodes={pNodes}
            edges={pEdges}
            r={44}
            fx={[
              { at: countAt, ids: ["p1", "p2"], color: C.mint },
              { at: countAt + 14, ids: ["p3"], color: C.mint },
            ]}
          />
        </div>
      ) : null}
      <Tag at={countAt + 2} until={aOut} x={1405 - 160} y={500} center>
        <Chip text="FLOOD 1" color={C.mint} size={22} />
      </Tag>
      <Tag at={countAt + 16} until={aOut} x={1405 + 120} y={680}>
        <Chip text="FLOOD 2" color={C.mint} size={22} />
      </Tag>
      <Tag at={countAt + 26} until={aOut} x={1405} y={790} center>
        <Chip text="2 PROVINCES ✓" color={C.mint} solid size={30} />
      </Tag>

      {/* ---------------- b: 133 · clone with old → new ---------------- */}
      <ProblemTag id={133} x={170} y={262} at={cloneAt + 2} until={bOut} />
      <Column x={170} y={350} w={860} at={adjAt} until={bOut}>
        <Label size={22}>EACH NODE&apos;S NEIGHBOURS · AN ADJACENCY LIST</Label>
        <div style={{ marginTop: 14, ...MONO, fontSize: 32, lineHeight: 1.45, color: C.text }}>
          {TP.adj133.map((nbs, i) => (
            <div key={i}>
              {i + 1}: [{nbs.join(", ")}]
            </div>
          ))}
        </div>
      </Column>
      <Column x={170} y={640} w={860} at={floodAt} until={bOut}>
        <Label size={22}>THE DICTIONARY · OLD → COPY</Label>
        <div style={{ marginTop: 12, ...MONO, fontSize: 32, color: C.mint, padding: "12px 18px", background: alpha("#081017", 0.9), border: `2px solid ${mixCss(C.line, C.mint, prog(f, doublesAt, 10, SOFT))}`, clipPath: cut(10), display: "inline-block", boxShadow: `0 0 ${18 * prog(f, doublesAt, 10, SOFT)}px ${alpha(C.mint, 0.35)}` }}>
          copy = {"{"}
          {TP.made133.map((v, k) => (
            <span key={v} style={{ opacity: prog(f, madeAt[v], 8, SOFT) }}>
              {k ? ", " : " "}
              {v}: {v}′
            </span>
          ))}{" "}
          {"}"}
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, doublesAt + 4, 10, SOFT) }}>
          <Chip text="IN THE DICTIONARY = MARKED · COPIED ONCE" color={C.mint} solid size={24} />
        </div>
      </Column>
      {f >= cloneAt && f < bOut + 12 ? (
        <div style={{ ...FULL, opacity: 1 - prog(f, bOut, 10, EASE_IN_OUT) }}>
          <GraphView
            r={36}
            nodes={[
              ...sq133.map((p, i) => ({ id: `o${i + 1}`, x: p.x, y: p.y, label: String(i + 1), at: cloneAt + 6 + i * 3 })),
              ...sq133.map((p, i) => ({ id: `c${i + 1}`, x: p.x + off133, y: p.y, label: `${i + 1}′`, at: madeAt[i + 1] ?? floodAt })),
            ]}
            edges={[...origEdges, ...cloneEdges]}
            fx={[...TP.order133.map((v) => ({ at: popAt133[v], until: popAt133[v] + 14, ids: [`o${v}`], color: C.red })), ...TP.made133.map((v) => ({ at: madeAt[v], ids: [`c${v}`], color: C.mint }))]}
          />
        </div>
      ) : null}
      <Tag at={cloneAt + 10} until={bOut} x={sq133[0].x - 36} y={sq133[2].y + 60}>
        <Label size={20}>ORIGINAL</Label>
      </Tag>
      <Tag at={floodAt} until={bOut} x={sq133[0].x + off133 - 36} y={sq133[2].y + 60}>
        <Label size={20} color={C.mint}>
          THE CLONE
        </Label>
      </Tag>

      {/* ---------------- c: flood from the border · 130, 417 ---------------- */}
      <ProblemTag id={130} x={170} y={262} at={surAt - 6} until={cOut} />
      <GridMap
        g={BDG}
        grid={B130.map((row) => row.map((v) => (v === "O" ? "1" : "0")).join(""))}
        at={surAt - 4}
        until={cOut}
        stagger={1}
        water
        fx={[
          { at: surAt + 6, color: C.mint, cells: safeCells, fill: 0.8 },
          { at: capAt, until: capAt + 26, color: C.red, cells: capCells, fill: 0.9 },
        ]}
        glyph={(r, c, fr) => {
          const v = B130[r][c];
          const isCap = capCells.some((x) => x[0] === r && x[1] === c);
          const toX = isCap ? prog(fr, capAt + 18, 10, EASE_IN_OUT) : 0;
          const showO = v === "O" ? 1 - toX : 0;
          const showX = v === "X" ? 1 : toX;
          return (
            <>
              {showX > 0 ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 44, color: isCap ? C.red : alpha(C.muted, 0.7), opacity: showX }}>X</div> : null}
              {showO > 0 ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 48, color: C.text, opacity: showO }}>O</div> : null}
            </>
          );
        }}
      />
      {/* the border ring */}
      {(() => {
        const t = vis(f, surAt, cOut, 12, 10);
        if (t <= 0) return null;
        return <div style={{ position: "absolute", left: BDG.x - 14, top: BDG.y - 14, width: gridW(BDG, 4) + 28, height: gridH(BDG, 4) + 28, border: `3px dashed ${alpha(C.mint, 0.8)}`, opacity: t, boxSizing: "border-box" }} />;
      })()}
      <Tag at={surAt + 10} until={cOut} x={BDG.x} y={BDG.y + gridH(BDG, 4) + 34}>
        <Chip text="BORDER O → SAFE" color={C.mint} size={22} />
      </Tag>
      <Tag at={capAt + 4} until={cOut} x={BDG.x} y={BDG.y + gridH(BDG, 4) + 90}>
        <Chip text={`UNMARKED O × ${capCells.length} → CAPTURED`} color={C.red} size={22} />
      </Tag>
      <ProblemTag id={417} x={1100} y={262} at={pacAt - 4} until={cOut} />
      <GridMap
        g={HG}
        grid={H.map((row) => row.map(() => "1").join(""))}
        at={pacAt - 2}
        until={cOut}
        stagger={0.8}
        fx={[
          { at: pacAt + 8, color: C.cyan, cells: pac, fill: 0.55 },
          { at: pacAt + 30, color: C.amber, cells: atl, fill: 0.55 },
          { at: bothAt, color: C.mint, cells: both, fill: 1 },
        ]}
        labels={H.flatMap((row, r) => row.map((h, c) => ({ at: pacAt + 2, cell: [r, c] as Cell, text: String(h), color: C.text, size: 36, mono: true })))}
      />
      {(() => {
        const t1 = vis(f, pacAt + 4, cOut, 12, 10);
        const t2 = vis(f, pacAt + 26, cOut, 12, 10);
        if (t1 <= 0) return null;
        const W5 = gridW(HG, 5);
        return (
          <>
            <div style={{ position: "absolute", left: HG.x - 16, top: HG.y - 16, width: W5 + 16, height: 8, background: C.cyan, opacity: t1, boxShadow: `0 0 12px ${alpha(C.cyan, 0.6)}` }} />
            <div style={{ position: "absolute", left: HG.x - 16, top: HG.y - 16, width: 8, height: W5 + 16, background: C.cyan, opacity: t1, boxShadow: `0 0 12px ${alpha(C.cyan, 0.6)}` }} />
            <div style={{ position: "absolute", left: HG.x, top: HG.y + W5 + 8, width: W5 + 16, height: 8, background: C.amber, opacity: t2, boxShadow: `0 0 12px ${alpha(C.amber, 0.6)}` }} />
            <div style={{ position: "absolute", left: HG.x + W5 + 8, top: HG.y, width: 8, height: W5 + 16, background: C.amber, opacity: t2, boxShadow: `0 0 12px ${alpha(C.amber, 0.6)}` }} />
            <div style={{ position: "absolute", left: HG.x - 16, top: HG.y - 54, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.cyan, opacity: t1 }}>PACIFIC ↓ UPHILL</div>
            <div style={{ position: "absolute", left: HG.x + W5 + 32, top: HG.y + W5 - 30, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.amber, opacity: t2, writingMode: "vertical-rl", rotate: "180deg" }}>ATLANTIC</div>
          </>
        );
      })()}
      <Tag at={bothAt + 8} until={cOut} x={HG.x} y={HG.y + gridH(HG, 5) + 40}>
        <Chip text={`${both.length} CELLS REACH BOTH ✓`} color={C.mint} solid size={26} />
      </Tag>

      {/* ---------------- d: 127 · a breadth-first search on words ---------------- */}
      <ProblemTag id={127} x={170} y={262} at={wordAt + 2} />
      {TP.layers127.map((_, k) => (
        <Tag key={k} at={wordAt + 8 + k * 12} x={layerX(k)} y={350} center>
          <Label size={22} color={k === 4 ? C.mint : C.muted}>
            LAYER {k + 1}
          </Label>
        </Tag>
      ))}
      {f >= wordAt ? <GraphView nodes={wNodes} edges={[...wEdges, ...chainEdges]} fx={[{ at: chainAt + 4, ids: chain, color: C.mint }, { at: endAt, ids: ["cog"], color: C.mint }]} /> : null}
      <Tag at={endAt + 6} x={960} y={850} center>
        <Chip text="cog IN LAYER 5 → 5 WORDS: hit → hot → dot → dog → cog" color={C.mint} solid size={26} />
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · STRESS TEST — LC 695: a draft that marks a cell when it pops it    *
 * ======================================================================= */
const XMG: GridGeo = { x: 1180, y: 330, cell: 40, gap: 4 };
const BKG: GridGeo = { x: 1100, y: 300, cell: 100, gap: 12 };
type AStep = { k: string; cell: number[]; stack: number[][]; area: number };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  /* a */
  const draftAt = T.word("a", "Here's a first draft for max area of island");
  const floodsAt = T.word("a", "It floods each island with a stack");
  const marksAt = T.word("a", "marks each cell as it pops it");
  const addsAt = T.word("a", "and adds one to the area.");
  const aOut = T.s.b - 4;
  /* b */
  const testAt = T.word("b", "Test it against the brute force on tiny random grids");
  const sizesAt = T.word("b", "one by one, then two by two, up to four by four");
  const hundredAt = T.word("b", "A hundred tests per size, smallest first.");
  /* c */
  const blockAt = T.word("c", "a two by two block of land");
  const draftSaysAt = T.word("c", "The draft says five.");
  const bruteSaysAt = T.word("c", "The brute force says four.");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const watchAt = T.s.d;
  const tlAt = T.word("d", "The top-left cell pushes both of its neighbours.");
  const brAt = T.word("d", "Then the bottom-right cell pushes the bottom-left one again");
  const againAt = T.word("d", "pushes the bottom-left one again");
  const notAt = T.word("d", "it isn't marked yet");
  const twiceAt = T.word("d", "So it's popped twice");
  const countedAt = T.word("d", "and counted twice.");
  const fixAt = T.word("d", "The fix: mark a cell when you push it.");
  const rerunAt = T.word("d", "Run it again: all four hundred tests pass.");
  /* e */
  const enoughAt = T.s.e;
  const drillsAt = T.word("e", "The grid templates are in the Drills");
  const memoryAt = T.word("e", "Type them from memory");
  const FI = ST.first;
  const PER = ST.perSize;
  const maxBad = Math.max(...PER.map((p) => p.bad));
  // the draft's trace on the block, on the narration's cues
  const D = ST.dtrace as AStep[];
  const pop01 = Math.round(mix(tlAt + 30, brAt - 20, 0.5));
  const dT = [watchAt + 8, tlAt, tlAt + 10, tlAt + 20, pop01, pop01 + 12, brAt, againAt + 4, twiceAt, countedAt];
  // the fixed trace replays fast right after the fix
  const F2 = ST.ftrace as AStep[];
  const fT = F2.map((_, i) => fixAt + 30 + i * 6);
  const traceFx = (steps: AStep[], times: number[], from: number, until?: number): Fx[] => {
    const out: Fx[] = [];
    steps.forEach((s, i) => {
      const cl: Cell = [s.cell[0], s.cell[1]];
      const nxt = times[i + 1] ?? times[i] + 12;
      if (s.k === "push" || s.k === "dup") out.push({ at: Math.max(from, times[i]), until: Math.min(until ?? 1e9, nxt + 200), color: s.k === "dup" ? C.red : C.amber, cells: [cl], fill: 0.75 });
      if (s.k === "pop") {
        out.push({ at: times[i], until: Math.min(until ?? 1e9, times[i] + 10), color: C.red, cells: [cl], fill: 0.9 });
        out.push({ at: times[i] + 10, until, color: C.mint, cells: [cl], fill: 0.5 });
      }
    });
    return out;
  };
  const dStates: StripState[] = D.map((s, i) => ({ at: dT[i], ids: s.stack.map((x, j) => `${key([x[0], x[1]])}#${s.stack.slice(0, j).filter((y) => y[0] === x[0] && y[1] === x[1]).length}`) }));
  const fStates: StripState[] = F2.map((s, i) => ({ at: fT[i], ids: s.stack.map((x) => `f${key([x[0], x[1]])}`) }));
  const areaStates = [{ at: watchAt + 6, v: "0" as React.ReactNode }, ...D.filter((s) => s.k === "pop").map((s) => ({ at: dT[D.indexOf(s)], v: String(s.area) as React.ReactNode }))];
  const fAreaStates = [{ at: fixAt + 26, v: "0" as React.ReactNode }, ...F2.filter((s) => s.k === "pop").map((s) => ({ at: fT[F2.indexOf(s)], v: String(s.area) as React.ReactNode }))];
  const termRows: TRow[] = [
    { at: hundredAt + 10, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 1-100 · 1 × 1 grids <span style={{ color: C.mint }}>✓</span></span> },
    { at: T.s.c + 2, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 101-{FI.test - 1} · 2 × 2 grids <span style={{ color: C.mint }}>✓</span></span> },
    { at: blockAt, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>test {FI.test} · {JSON.stringify(FI.grid).replace(/,/g, ", ")}</span> },
    { at: draftSaysAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>draft {FI.draft} <span style={{ color: C.red, opacity: prog(f, bruteSaysAt, 8, SOFT) }}>≠ brute force {FI.brute} ✗</span></span> },
    { at: rerunAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>fixed: all {ST.total} tests pass ✓</span> },
  ];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6]} keys={[{ at: T.s.a, step: 7 }]} />
      {/* ---------------- a: the draft ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.draft.w}
        fontSize={N.widths.draft.fs}
        title="draft.py"
        code={ST.draft}
        appearAt={draftAt}
        disappearAt={fixAt}
        accent={C.amber}
        keys={[
          { at: draftAt, reveal: 17 },
          { at: floodsAt, hl: [9, 10], color: C.amber, tag: "FLOOD WITH A STACK" },
          { at: marksAt, hl: [11], color: C.amber, tag: "MARK WHEN POPPED" },
          { at: addsAt, hl: [12], color: C.mint, tag: "AREA + 1" },
          { at: testAt, hl: [] },
          { at: notAt, hl: [11], color: C.red, tag: "MARKED ONLY AT ITS POP" },
          { at: againAt, hl: [14, 15], color: C.red, tag: "PUSHED AGAIN" },
        ]}
      />
      <ProblemTag id={695} x={XMG.x} y={262} at={draftAt + 4} until={aOut} />
      <GridMap g={XMG} grid={ST.ex1.map((row) => row.join(""))} at={draftAt + 6} until={aOut} stagger={0.3} fx={[{ at: addsAt + 4, color: C.mint, cells: cells(ST.ex1Big), fill: 0.9 }]} />
      <Tag at={addsAt + 10} until={aOut} x={XMG.x} y={XMG.y + gridH(XMG, 8) + 30}>
        <Chip text="THE LARGEST ISLAND · AREA 6" color={C.mint} solid size={26} />
      </Tag>

      {/* ---------------- b, c: the harness and the terminal ---------------- */}
      <CodeBlock
        x={990}
        y={262}
        w={N.widths.harness.w}
        fontSize={N.widths.harness.fs}
        title="stress.py"
        code={ST.harness}
        appearAt={testAt}
        disappearAt={blockAt - 4}
        keys={[
          { at: testAt, reveal: 10 },
          { at: testAt + 24, hl: [8], color: C.amber, tag: "BRUTE = STEP TWO'S SEARCH" },
          { at: sizesAt, hl: [3, 6, 7], color: C.mint, tag: "n × n, SMALL FIRST" },
          { at: hundredAt, hl: [4], color: C.mint, tag: "100 PER SIZE" },
        ]}
      />
      <Terminal x={990} y={690} w={790} h={250} title="RUN · stress(max_area)" at={hundredAt + 4} until={enoughAt - 4} rows={termRows} lineH={38} />

      {/* ---------------- c, d: the block and its trace ---------------- */}
      <Column x={BKG.x} y={256} w={500} at={blockAt + 2} until={enoughAt - 4}>
        <Label size={22}>THE 2 × 2 BLOCK · TEST {FI.test}</Label>
      </Column>
      <GridMap
        g={BKG}
        grid={["11", "11"]}
        at={blockAt}
        until={enoughAt - 4}
        stagger={2}
        fx={[...traceFx(D, dT, watchAt, fixAt + 20), ...traceFx(F2, fT, fixAt + 26)]}
        labels={([[0, 0], [0, 1], [1, 0], [1, 1]] as Cell[]).map((cl, k) => ({ at: bruteSaysAt + 4 + k * 7, until: watchAt, cell: cl, text: String(k + 1), color: C.mint, size: 46 }))}
      />
      {(() => {
        const t = vis(f, draftSaysAt, watchAt, 10, 10);
        if (t <= 0) return null;
        const pad = 14 + 6 * pulse(f, 36);
        return <div style={{ position: "absolute", left: BKG.x - pad, top: BKG.y - pad, width: gridW(BKG, 2) + 2 * pad, height: gridH(BKG, 2) + 2 * pad, border: `3px solid ${alpha(C.red, 0.85)}`, clipPath: cut(14), boxSizing: "border-box", opacity: t, boxShadow: `0 0 ${18 + 10 * pulse(f, 36)}px ${alpha(C.red, 0.45)}` }} />;
      })()}
      <Column x={BKG.x + gridW(BKG, 2) + 300} y={BKG.y + 40} w={120} at={wrongAt} until={watchAt}>
        <Big size={110} color={C.amber} style={{ scale: String(1 + 0.06 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Readout
        x={BKG.x + gridW(BKG, 2) + 50}
        y={BKG.y + 6}
        w={400}
        until={enoughAt - 4}
        states={[
          { at: draftSaysAt, text: <Big size={60} color={C.red}>DRAFT {FI.draft} ✗</Big> },
          { at: watchAt + 4, text: <span /> },
          { at: fixAt + 26, text: <span /> },
        ]}
      />
      <Readout x={BKG.x + gridW(BKG, 2) + 50} y={BKG.y + 86} w={400} until={watchAt} states={[{ at: bruteSaysAt, text: <Big size={60} color={C.mint}>BRUTE {FI.brute} ✓</Big> }]} />
      <Count x={BKG.x + gridW(BKG, 2) + 50} y={BKG.y + 4} w={300} label="DRAFT · AREA" at={watchAt + 6} until={fixAt + 20} states={areaStates} color={C.red} size={72} />
      <Count x={BKG.x + gridW(BKG, 2) + 50} y={BKG.y + 4} w={300} label="FIXED · AREA" at={fixAt + 26} until={enoughAt - 4} states={fAreaStates} color={C.mint} size={72} />
      <Strip x={BKG.x} y={BKG.y + gridH(BKG, 2) + 74} at={watchAt + 4} until={fixAt + 20} title="THE STACK" states={dStates} slots={3} chipW={120} chipH={50} fontSize={22} label={(id) => `(${id.split("#")[0].replace(",", ", ")})`} colorOf={(id) => (id.endsWith("#1") ? C.red : C.amber)} />
      <Strip x={BKG.x} y={BKG.y + gridH(BKG, 2) + 74} at={fixAt + 26} until={enoughAt - 4} title="THE STACK · FIXED" states={fStates} slots={3} chipW={120} chipH={50} fontSize={22} label={(id) => `(${id.slice(1).replace(",", ", ")})`} colorOf={() => C.amber} />
      <Tag at={againAt + 6} until={fixAt} x={1540} y={BKG.y + gridH(BKG, 2) + 88}>
        <Chip text="(1, 0) PUSHED AGAIN" color={C.red} size={22} />
      </Tag>
      <Tag at={countedAt + 6} until={fixAt} x={BKG.x + gridW(BKG, 2) + 50} y={BKG.y + 120}>
        <Chip text="COUNTED TWICE ✗" color={C.red} solid size={24} />
      </Tag>
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.fixed.w}
        fontSize={N.widths.fixed.fs}
        title="fixed.py"
        code={ST.fixed}
        appearAt={fixAt + 4}
        accent={C.mint}
        keys={[
          { at: fixAt + 4, reveal: 18 },
          { at: fixAt + 10, hl: [9, 15], color: C.mint, tag: "MARK WHEN PUSHED" },
          { at: rerunAt, hl: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], color: C.mint, tag: `${ST.total} / ${ST.total} ✓` },
        ]}
      />

      {/* ---------------- e: four cells were enough; the Drills ---------------- */}
      <Column x={1000} y={262} w={800} at={enoughAt + 2}>
        <Label size={22}>THE DRAFT · MISMATCHES PER 100 TESTS</Label>
        <div style={{ position: "relative", height: 330, marginTop: 20 }}>
          <div style={{ position: "absolute", left: 0, top: 270, width: 560, height: 3, background: alpha(C.text, 0.25) }} />
          <div style={{ position: "absolute", left: 0, width: 560, top: 322, textAlign: "center", ...HEAD, fontSize: 18, letterSpacing: 4, color: C.dim }}>GRID SIZE</div>
          {PER.map((p, k) => {
            const h = (p.bad / maxBad) * 210 * prog(f, enoughAt + 8 + k * 5, 16, EASE_IN_OUT);
            const first = p.n === FI.n;
            const col = first ? C.red : p.bad ? alpha(C.red, 0.55) : C.dim;
            return (
              <React.Fragment key={p.n}>
                <div style={{ position: "absolute", left: 20 + k * 140, top: 270 - h, width: 84, height: Math.max(h, 2), background: `linear-gradient(180deg, ${alpha(col, 0.9)}, ${alpha(col, 0.35)})`, border: p.bad ? `2px solid ${col}` : undefined, boxSizing: "border-box", boxShadow: first ? `0 0 ${16 + 8 * pulse(f, 40)}px ${alpha(C.red, 0.45)}` : undefined }} />
                <div style={{ position: "absolute", left: 20 + k * 140 + 42, top: 270 - h - 38, translate: "-50% 0px", ...MONO, fontSize: 24, color: p.bad ? C.red : C.dim, opacity: prog(f, enoughAt + 14 + k * 5, 10, SOFT) }}>{p.bad}</div>
                <div style={{ position: "absolute", left: 20 + k * 140 + 42, top: 282, translate: "-50% 0px", fontFamily: FONT.display, fontSize: 32, lineHeight: 1, color: first ? C.red : C.muted, whiteSpace: "nowrap" }}>
                  {p.n} × {p.n}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </Column>
      <Tag at={enoughAt + 30} x={1000} y={662}>
        <Label size={22} color={C.red}>
          FIRST FAILURE: THE FIRST 2 × 2 BLOCK (4 CELLS)
        </Label>
      </Tag>
      <Column x={1000} y={712} w={800} at={drillsAt}>
        <div style={{ position: "relative", height: 220, background: C.panel, border: `2px solid ${alpha(C.violet, 0.6)}`, clipPath: cut(20), boxSizing: "border-box" }}>
          <div style={{ position: "absolute", left: 30, top: 24, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.violet }}>DRILLS → TEMPLATE SPRINT</div>
          <div style={{ position: "absolute", left: 30, top: 64, fontFamily: FONT.head, fontWeight: 700, fontSize: 34, color: C.text }}>BFS · shortest path on a grid</div>
          <div style={{ position: "absolute", left: 30, top: 108, fontFamily: FONT.head, fontWeight: 700, fontSize: 34, color: C.text }}>DFS · iterative with visited</div>
          <div style={{ position: "absolute", left: 30, top: 162, opacity: prog(f, memoryAt, 10, SOFT) }}>
            <Chip text="FROM MEMORY · AGAINST A TIMER" color={C.violet} size={22} />
          </div>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 08 · YOUR TURN — pattern card, matches, next episode                     *
 * ======================================================================= */
/* @scene outro */
export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const matchAt = T.s.c;
  const nextAt = T.s.d;
  const endAt = T.e.d + 8;
  const end = prog(f, endAt, 16, SOFT);
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="ALL 7 STEPS ✓" until={nextAt} />
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={matchAt}
        ruleAts={[T.word("b", "Constraints first."), T.word("b", "A grid is a graph."), T.word("b", "Mark a cell when you push it."), T.word("b", "For layers"), T.word("b", "And stress test")]}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={330}
        lit={{ 200: T.word("c", "Number of Islands"), 127: T.word("c", "Word Ladder") }}
        tags={{ 200: { text: "IN THIS VIDEO", color: C.mint }, 127: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E13" title="Order of Operations" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E13 · ORDER OF OPERATIONS</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP12_SCENES = {
  open: Open,
  small: Small,
  flood: Flood,
  prove: Prove,
  layers: Layers,
  template: Template,
  stress: Stress,
  outro: Outro,
};
