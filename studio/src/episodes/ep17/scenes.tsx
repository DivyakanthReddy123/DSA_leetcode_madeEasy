import React from "react";
import { C, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle } from "../../components/Cards";
import { Chip } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, HEAD, Label, LOOP, LoopRing, MONO, SOFT, Tag, Tiles, vis } from "./kit";
import { Card, Code, Column, fmtK, LogBars, Mono, Readout, sci, Sheen } from "./parts";
import { Cell, CellArrow, CellFx, CellPulse, cellCY, DPTable, key, MTile, MoveTiles, rowHeadCX, ValEv } from "./table";
import { COLS, FILL, HALF, NUMS, OK, okColor, okText, okVals, readsOf, ROWS, TG } from "./geo";
import { Template, Stress } from "./scenes_mid";
import { Balloons, Interval, Outro } from "./scenes_end";
// every number, table, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 01 · THE PROBLEM — the servers hook, LC 416, the solver's loop, steps 1–2 *
 * ======================================================================= */
const U = 56; // px per unit of work (the hook's job bars)
const QY = 330; // the job queue
const LANE_X = 420;
const LANE_Y = [560, 700];
const BAR_H = 64;

/** a grid of numbers × sums; a bright band sweeps it row by row, again and again (one step for each cell) */
const RectGrid: React.FC<{ x: number; y: number; rows: number; cols: number; cell: number; gap?: number; at: number; until?: number; period?: number; color?: string }> = ({ x, y, rows, cols, cell, gap = 3, at, until, period = 80, color = C.mint }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const W = cols * cell + (cols - 1) * gap;
  const H = rows * cell + (rows - 1) * gap;
  const pass = Math.max(0, f - at - 8) / period;
  const head = (pass % 1) * (rows * cols + 2 * cols);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x - 10, top: y - 10, width: W + 20, height: H + 20, border: `2px solid ${alpha(C.text, 0.16)}`, clipPath: cut(14), boxSizing: "border-box" }} />
      {Array.from({ length: rows * cols }, (_, k) => {
        const r = Math.floor(k / cols);
        const c = k % cols;
        const d = head - k;
        const lit = f > at + 8 && d >= 0 ? Math.max(0, 1 - d / (cols * 1.4)) * prog(f, at + 8, 10, SOFT) : 0;
        const t = prog(f, at + (r + c) * 0.4, 8, SOFT);
        return <div key={k} style={{ position: "absolute", left: x + c * (cell + gap), top: y + r * (cell + gap), width: cell, height: cell, background: mixCss(C.panel2, color, 0.85 * lit), opacity: t, borderRadius: 2 }} />;
      })}
    </div>
  );
};

/** the take / skip tree of a short list: one level per number, 2^n leaves (each shows its subset's sum) */
const TakeSkipTree: React.FC<{ nums: number[]; leaves: number[]; x: number; y: number; w: number; levelH: number; at: number; until?: number; levelGap: number; leavesAt: number; scanAt: number }> = ({ nums, leaves, x, y, w, levelH, at, until, levelGap, leavesAt, scanAt }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const n = nums.length;
  const nodeXY = (d: number, k: number) => [x + ((k + 0.5) * w) / 2 ** d, y + d * levelH] as const;
  const edges: React.ReactNode[] = [];
  for (let d = 0; d < n; d++) {
    const t = prog(f, at + d * levelGap, 12, EASE_IN_OUT);
    for (let k = 0; k < 2 ** d; k++) {
      const [px, py] = nodeXY(d, k);
      for (const b of [0, 1]) {
        const [cx, cy] = nodeXY(d + 1, 2 * k + b);
        const take = b === 0;
        edges.push(<line key={`${d}-${k}-${b}`} x1={px} y1={py} x2={mix(px, cx, t)} y2={mix(py, cy, t)} stroke={take ? C.mint : alpha(C.text, 0.35)} strokeWidth={take ? 3.5 : 2.5} strokeDasharray={take ? undefined : "7 7"} opacity={t} />);
      }
    }
  }
  // a scan box walks the leaves one by one (neighbour to neighbour, never jumping back mid-way), summing each subset
  const per = 12;
  const sc = Math.max(0, f - scanAt) / per;
  const lap = 2 ** n + 3; // pause a little at the right end before the next lap
  const posK = sc % lap;
  const leafIdx = Math.min(2 ** n - 1, Math.floor(posK));
  const fr = Math.min(1, Math.max(0, posK - Math.floor(posK)));
  const leafX = (k: number) => nodeXY(n, k)[0];
  const scanX = posK >= 2 ** n - 1 ? leafX(2 ** n - 1) : mix(leafX(leafIdx), leafX(Math.min(2 ** n - 1, leafIdx + 1)), EASE_IN_OUT(Math.max(0, (fr - 0.35) / 0.65)));
  const scanO = prog(f, scanAt, 8, SOFT) * (posK >= 2 ** n + 1 ? 1 - prog(posK, 2 ** n + 1, 1.2, EASE_IN_OUT) : 1) * (posK < 0.5 && sc >= lap ? prog(posK, 0, 0.5, EASE_IN_OUT) : 1);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {edges}
      </svg>
      {Array.from({ length: n + 1 }, (_, d) =>
        Array.from({ length: 2 ** d }, (_, k) => {
          const [nx, ny] = nodeXY(d, k);
          const t = prog(f, at + d * levelGap + (d ? 8 : 0), 10, SOFT);
          if (t <= 0) return null;
          if (d < n) return <div key={`${d}-${k}`} style={{ position: "absolute", left: nx - 9, top: ny - 9, width: 18, height: 18, borderRadius: 9, background: d === 0 ? C.red : C.panel2, border: `3px solid ${d === 0 ? C.red : alpha(C.text, 0.5)}`, boxSizing: "border-box", opacity: t }} />;
          const lt = prog(f, leavesAt + k * 3, 10, SOFT);
          return (
            <div key={`${d}-${k}`} style={{ position: "absolute", left: nx, top: ny - 4, translate: "-50% 0px", opacity: lt, padding: "6px 10px 4px", background: alpha(C.bgDeep, 0.9), border: `2px solid ${alpha(C.text, 0.25)}`, clipPath: cut(6), ...MONO, fontSize: 22, color: leaves[k] === 0 ? C.dim : C.text }}>
              {leaves[k]}
            </div>
          );
        }),
      )}
      {nums.map((v, d) => (
        <div key={`lv${d}`} style={{ position: "absolute", left: x - 74, top: y + d * levelH + levelH / 2 - 14, opacity: prog(f, at + d * levelGap, 10, SOFT), ...MONO, fontSize: 22, color: C.amber }}>
          {v}?
        </div>
      ))}
      {scanO > 0 ? <div style={{ position: "absolute", left: scanX - 34, top: y + n * levelH - 12, width: 68, height: 48, border: `3px solid ${C.amber}`, clipPath: cut(8), boxSizing: "border-box", opacity: scanO, boxShadow: `0 0 ${10 + 8 * pulse(f, 24)}px ${alpha(C.amber, 0.5)}` }} /> : null}
    </div>
  );
};

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p416 = PROBLEMS[416];
  /* b · the servers hook */
  const hookAt = T.s.b;
  const finishAt = T.word("b", "To finish together");
  const halfAt = T.word("b", "each needs exactly half the work.");
  const chooseAt = T.word("b", "Choosing items to fill a capacity exactly");
  const knapAt = T.word("b", "that's a knapsack.");
  const bOut = T.s.c - 4;
  const JOBS = O.jobs as number[];
  const laneA = O.laneA as number[];
  const laneB = O.laneB as number[];
  // the queue: bars side by side; then each slides into its lane (A: 6, 2, 4 · B: 5, 3, 4)
  const qx: number[] = [];
  JOBS.reduce((x, len, k) => ((qx[k] = x), x + len * U + 14), 1920 / 2 - (JOBS.reduce((a, b) => a + b, 0) * U + 14 * (JOBS.length - 1)) / 2);
  const laneOf = (k: number) => (laneA.includes(k) ? 0 : 1);
  const laneXs = (k: number) => {
    const list = laneOf(k) === 0 ? laneA : laneB;
    const pos = list.indexOf(k);
    return LANE_X + list.slice(0, pos).reduce((a, q) => a + JOBS[q] * U, 0);
  };
  const hookTiles: MTile[] = JOBS.map((len, k) => ({
    v: len,
    at: hookAt + 6 + k * 4,
    until: bOut,
    w: len * U - 4,
    h: BAR_H,
    keys: [
      { at: 0, x: qx[k], y: QY },
      { at: finishAt + 2 + k * 6, x: laneXs(k) + 2, y: LANE_Y[laneOf(k)], dur: 18 },
    ],
  }));
  const finishX = LANE_X + O.half * U;
  /* c · LC 416 */
  const lcAt = T.s.c;
  const canAt = T.word("c", "Can positive numbers be split into two groups with equal sums?");
  const thenAt = T.word("c", "Then each group is half the total");
  const doesAt = T.word("c", "does some subset hit exactly half?");
  const cOut = T.s.d - 4;
  const EX = O.ex1 as { nums: number[]; total: number; half: number; group: number[]; rest: number[] };
  /* e · constraints */
  const conAt = T.s.e + 6;
  const upAt = T.word("e", "Up to two hundred numbers, each at most a hundred");
  const halfMaxAt = T.word("e", "so half the total is at most ten thousand.");
  const timesAt = T.word("e", "Two hundred times ten thousand is two million steps.");
  const fitsAt = T.word("e", "That fits.");
  const conOut = T.s.f - 2;
  /* f · brute force */
  const twoAt = T.s.f;
  const tryAt = T.word("f", "Try all two to the n subsets");
  const sumAt = T.word("f", "and sum each one.");
  const t25At = T.word("f", "Twenty-five numbers take over a minute.");
  const t35At = T.word("f", "Thirty-five, more than a day.");
  const t200At = T.word("f", "With two hundred, the number of subsets has sixty-one digits.");
  const oracleAt = T.word("f", "On tiny lists, it's a perfect oracle.");
  const fEnd = T.e.f + 20;
  const BRL = O.bruteLines;
  const BR = O.br as Record<string, { subs: number; steps: number; sec: number }>;
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: two servers, one batch of jobs ---------------- */}
      <Tag at={hookAt + 2} until={bOut} x={960} y={256} center>
        <Label size={26} color={C.text}>
          TWO SERVERS · ONE BATCH OF JOBS
        </Label>
      </Tag>
      {LANE_Y.map((ly, k) => {
        const o = vis(f, hookAt + 10 + k * 6, bOut, 12, 10);
        if (o <= 0) return null;
        return (
          <div key={k} style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: 170, top: ly + 18, ...HEAD, fontSize: 26, color: C.muted }}>SERVER {k ? "B" : "A"}</div>
            <div style={{ position: "absolute", left: LANE_X - 6, top: ly - 8, width: 15 * U + 12, height: BAR_H + 16, border: `2px dashed ${alpha(C.text, 0.18)}`, clipPath: cut(10), boxSizing: "border-box" }} />
          </div>
        );
      })}
      <MoveTiles tiles={hookTiles} size={BAR_H} fx={[{ at: halfAt + 30, until: bOut, idx: laneA, color: C.mint }, { at: halfAt + 36, until: bOut, idx: laneB, color: C.mint }]} />
      {(() => {
        // the finish line: both servers end exactly here (half the total work)
        const t = prog(f, halfAt, 14, EASE_IN_OUT);
        const o = vis(f, halfAt, bOut, 10, 10);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: finishX - 2, top: LANE_Y[0] - 30, width: 4, height: (LANE_Y[1] - LANE_Y[0] + BAR_H + 60) * t, background: `repeating-linear-gradient(180deg, ${C.mint} 0 12px, transparent 12px 20px)`, boxShadow: `0 0 12px ${alpha(C.mint, 0.6)}` }} />
            <div style={{ position: "absolute", left: finishX, top: LANE_Y[1] + BAR_H + 40, translate: "-50% 0px", ...HEAD, fontSize: 24, color: C.mint, opacity: prog(f, halfAt + 8, 10, SOFT) }}>
              FINISH · HALF = {O.total} / 2 = {O.half}
            </div>
          </div>
        );
      })()}
      <Readout x={LANE_X + 15 * U + 40} y={LANE_Y[0] + 14} w={420} until={bOut} states={[{ at: halfAt + 34, text: <Mono size={28} color={C.mint}>{laneA.map((k) => JOBS[k]).join(" + ")} = {O.half} ✓</Mono> }]} />
      <Readout x={LANE_X + 15 * U + 40} y={LANE_Y[1] + 14} w={420} until={bOut} states={[{ at: halfAt + 40, text: <Mono size={28} color={C.mint}>{laneB.map((k) => JOBS[k]).join(" + ")} = {O.half} ✓</Mono> }]} />
      {(() => {
        // the capacity bracket over server A: the knapsack to fill exactly
        const o = vis(f, chooseAt, bOut, 10, 10);
        if (o <= 0) return null;
        const t = prog(f, chooseAt, 14, EASE_IN_OUT);
        const y0 = LANE_Y[0] - 24;
        return (
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: o, pointerEvents: "none" }}>
            <path d={`M ${LANE_X} ${y0 + 14} L ${LANE_X} ${y0} L ${mix(LANE_X, finishX, t)} ${y0} ${t > 0.98 ? `L ${finishX} ${y0 + 14}` : ""}`} stroke={C.amber} strokeWidth={4} fill="none" style={{ filter: `drop-shadow(0 0 6px ${alpha(C.amber, 0.6)})` }} />
          </svg>
        );
      })()}
      <Tag at={chooseAt + 6} until={bOut} x={LANE_X} y={LANE_Y[0] - 70}>
        <Label size={22} color={C.amber}>
          CAPACITY {O.half}: FILL IT EXACTLY
        </Label>
      </Tag>
      <Tag at={knapAt} until={bOut} x={960} y={360} center>
        <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
          <Big size={64} color={C.text}>
            KNAPSACK
          </Big>
          <Label size={26} color={C.muted}>
            ITEMS → A CAPACITY
          </Label>
        </div>
      </Tag>

      {/* ---------------- c: LC 416 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={150} y={272}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p416.id} · ${p416.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p416.difficulty.toUpperCase()} · ≈${p416.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={150} y={480} w={880} at={canAt} until={cOut}>
        <Code size={26} color={C.cyan}>
          can_partition(nums)
        </Code>
        <div style={{ marginTop: 18 }}>
          <Label size={26} color={C.text}>
            → TWO GROUPS WITH EQUAL SUMS?
          </Label>
        </div>
        <div style={{ marginTop: 40, opacity: prog(f, thenAt, 10, SOFT) }}>
          <Big size={52} color={C.mint}>
            EACH GROUP = HALF THE TOTAL
          </Big>
        </div>
        <div style={{ marginTop: 14, opacity: prog(f, doesAt, 10, SOFT) }}>
          <Label size={28} color={C.amber}>
            THE REAL QUESTION: A SUBSET THAT SUMS TO HALF
          </Label>
        </div>
      </Column>
      <Card x={1060} y={280} w={740} h={560} at={canAt - 6} until={cOut} title="EXAMPLE 1">
        <div style={{ position: "absolute", left: 26, top: 62 }}>
          <Mono size={24} color={C.cyan}>
            nums = [{EX.nums.join(", ")}]
          </Mono>
        </div>
      </Card>
      <Tiles
        g={{ x: 1150, y: 420, w: 120, h: 110, gap: 18 }}
        values={EX.nums}
        at={canAt + 2}
        until={cOut}
        hl={[
          { at: thenAt + 10, cells: EX.group, color: C.mint },
          { at: thenAt + 16, cells: EX.rest, color: C.cyan },
        ]}
      />
      <Readout x={1100} y={580} w={680} until={cOut} states={[{ at: thenAt, text: <Mono size={28}>{`TOTAL ${EX.total} → HALF ${EX.half}`}</Mono> }]} />
      <Readout x={1100} y={640} w={680} until={cOut} states={[{ at: thenAt + 16, text: <Mono size={28}><span style={{ color: C.mint }}>{`{${EX.group.map((k) => EX.nums[k]).join(", ")}}`}</span> = <span style={{ color: C.cyan }}>{`{${EX.rest.map((k) => EX.nums[k]).join(", ")}}`}</span> = {EX.half}</Mono> }]} />
      <Readout x={1100} y={720} w={680} until={cOut} states={[{ at: doesAt + 6, text: <Label size={28} color={C.mint}>→ TRUE ✓</Label> }]} />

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

      {/* the big ring holds while the narration names it: a feathered sheen keeps crossing it */}
      <Sheen x={500} y={300} w={920} h={680} at={T.s.d + 20} until={T.s.e - 14} period={84} band={260} peak={0.12} feather />

      {/* ---------------- e: step 1, constraints ---------------- */}
      <Column x={150} y={280} w={840} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 230, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 26, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          <div style={{ position: "absolute", left: 36, top: 88, opacity: prog(f, upAt, 10, SOFT), translate: `${(1 - prog(f, upAt, 10, SOFT)) * 14}px 0px` }}>
            <Mono size={32}>1 ≤ nums.length ≤ {O.nmax}</Mono>
          </div>
          <div style={{ position: "absolute", left: 36, top: 152, opacity: prog(f, upAt + 20, 10, SOFT), translate: `${(1 - prog(f, upAt + 20, 10, SOFT)) * 14}px 0px` }}>
            <Mono size={32}>1 ≤ nums[i] ≤ {O.vmax}</Mono>
          </div>
        </div>
      </Column>
      <Readout x={150} y={560} w={860} until={conOut} states={[{ at: halfMaxAt, text: <Mono size={30}>{`SUM ≤ ${fmtK(O.sumMax)} → HALF ≤ ${fmtK(O.halfMax)}`}</Mono> }]} />
      <Column x={150} y={630} w={860} at={timesAt} until={conOut}>
        <Chip text={`${O.nmax} × ${fmtK(O.halfMax)} = 2·10⁶ STEPS ≈ ${O.cellSec} s`} color={C.mint} solid size={26} />
      </Column>
      <Column x={150} y={720} w={860} at={fitsAt} until={conOut}>
        <Label size={30} color={C.mint}>
          ✓ THAT FITS
        </Label>
      </Column>
      <Tag at={timesAt - 10} until={conOut} x={1180} y={286}>
        <Label size={22} color={C.mint}>
          {O.nmax} NUMBERS × {fmtK(O.halfMax)} SUMS
        </Label>
      </Tag>
      <RectGrid x={1190} y={340} rows={10} cols={25} cell={20} gap={4} at={timesAt - 8} until={conOut} period={84} />
      <Tag at={timesAt + 10} until={conOut} x={1180} y={600}>
        <Label size={20}>ONE SQUARE ≈ 20 NUMBERS × 400 SUMS</Label>
      </Tag>

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.brute.w}
        fontSize={N.widths.brute.fs}
        title="brute.py"
        code={O.brute}
        appearAt={twoAt + 2}
        disappearAt={fEnd}
        keys={[
          { at: twoAt + 2, reveal: 7 },
          { at: tryAt, hl: [BRL.mask], color: C.amber, tag: "EVERY SUBSET: 2ⁿ MASKS" },
          { at: sumAt, hl: [BRL.sum], color: C.amber, tag: "n STEPS EACH" },
          { at: t25At, hl: [BRL.mask, BRL.sum], color: C.red, tag: "2ⁿ × n" },
          { at: oracleAt, hl: [BRL.half, BRL.found], color: C.mint, tag: "THE ORACLE ✓" },
        ]}
      />
      <Tag at={tryAt} until={fEnd} x={1090} y={268}>
        <Label size={22} color={C.amber}>
          TAKE OR SKIP EACH NUMBER OF [{(O.tree as number[]).join(", ")}]
        </Label>
      </Tag>
      <TakeSkipTree nums={O.tree as number[]} leaves={O.leaves as number[]} x={1150} y={334} w={640} levelH={86} at={tryAt + 4} until={fEnd} levelGap={12} leavesAt={tryAt + 40} scanAt={sumAt + 4} />
      <Readout
        x={1090}
        y={650}
        w={720}
        until={fEnd}
        states={[
          { at: tryAt + 44, text: <Mono size={24} color={C.text}>{`2³ = 8 SUBSETS · 2ⁿ IN GENERAL`}</Mono> },
          { at: sumAt + 8, text: <Mono size={24} color={C.amber}>EACH ONE SUMMED: n STEPS</Mono> },
        ]}
      />
      <LogBars
        x={1090}
        y={700}
        w={600}
        lo={0}
        hi={14}
        rowH={122}
        until={fEnd}
        bars={[
          { at: t25At, label: "25 NUMBERS", v: BR["25"].steps, color: C.amber, note: `2²⁵ × 25 ≈ ${sci(BR["25"].steps)} STEPS ≈ ${Math.round(BR["25"].sec)} s` },
          { at: t35At, label: "35 NUMBERS", v: BR["35"].steps, color: C.red, note: `2³⁵ × 35 ≈ ${sci(BR["35"].steps)} STEPS ≈ ${O.h35} h ✗` },
        ]}
      />
      <Column x={120} y={600} w={900} at={t200At} until={fEnd}>
        <Mono size={30} color={C.red}>
          2²⁰⁰ ≈ {sci(2 ** 200)} SUBSETS
        </Mono>
        <div style={{ marginTop: 8 }}>
          <Label size={22} color={C.red}>
            A {O.dig200}-DIGIT NUMBER ✗
          </Label>
        </div>
      </Column>
      <Column x={120} y={740} w={880} at={oracleAt} until={fEnd}>
        <Chip text="✓ A PERFECT ORACLE FOR TINY LISTS" color={C.mint} solid size={26} />
        <div style={{ marginTop: 14 }}>
          <Label size={22} color={C.muted}>
            STEP 7 WILL TEST AGAINST IT
          </Label>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — 3, 3, 2, 2, 2 (cp1), the table                         *
 * ======================================================================= */
const SU = 90; // px per unit (the five jobs)
const SQY = 300;
const SLX = 420;
const SLY = [500, 640];
const SBH = 80;

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  /* a */
  const jobsAt = T.word("a", "Five jobs: three, three, two, two, two.");
  const canAt = T.word("a", "Can they be split into two equal halves?");
  /* b */
  const bAt = T.s.b;
  const sixAt = T.word("b", "Three plus three is six, and so is two plus two plus two.");
  const greedyAt = T.word("b", "Biggest first onto the lighter side ends at seven and five.");
  const sevenAt = T.word("b", "ends at seven and five.");
  const threeTwoAt = T.word("b", "Three plus two on each side leaves a two out.");
  const evenAt = T.word("b", "And twelve is even.");
  const bOut = T.s.c - 6;
  /* c */
  const cAt = T.s.c;
  const shrinkAt = T.word("c", "so shrink the question");
  const firstAt = T.word("c", "can some of the first i numbers add up to c?");
  const rowAt = T.word("c", "One row per number, one column per sum up to half, which is six.");
  const sixColAt = T.word("c", "which is six.");
  const noneAt = T.word("c", "With no numbers, only zero is reachable.");
  const flyAt = cAt + 6;
  const flyDur = 30;
  const G = S.greedy as { k: number; x: number; side: string; a: number; b: number }[];
  // positions: the queue, the right split (3 + 3 | 2 + 2 + 2), the greedy replay, the 3 + 2 | 3 + 2 split
  const qx: number[] = [];
  NUMS.reduce((x, len, k) => ((qx[k] = x), x + len * SU + 16), 200);
  const laneSlots = (assign: number[][]) => {
    const pos: Record<number, { x: number; y: number }> = {};
    assign.forEach((list, lane) => {
      let x = SLX;
      for (const k of list) {
        pos[k] = { x: x + 2, y: SLY[lane] };
        x += NUMS[k] * SU;
      }
    });
    return pos;
  };
  const right = laneSlots([[0, 1], [2, 3, 4]]);
  const gA: number[] = [];
  const gB: number[] = [];
  G.forEach((s) => (s.side === "A" ? gA : gB).push(s.k));
  const greedyPos = laneSlots([gA, gB]);
  const cPos = laneSlots([[0, 2], [1, 3]]);
  const backAt = greedyAt - 2;
  const gStep = 12;
  const gAt = (q: number) => greedyAt + 18 + q * gStep;
  const tiles: MTile[] = NUMS.map((len, k) => {
    const gq = G.findIndex((s) => s.k === k);
    return {
      v: len,
      at: jobsAt + k * 5,
      // the headers underneath fade in from headersAt, staggered 3 frames per row: all are opaque by flyAt + flyDur + 13
      until: flyAt + flyDur + 14,
      w: len * SU - 4,
      h: SBH,
      keys: [
        { at: 0, x: qx[k], y: SQY },
        { at: sixAt + 2 + k * 5, x: right[k].x, y: right[k].y, dur: 16 },
        { at: backAt + k * 2, x: qx[k], y: SQY, dur: 12 },
        { at: gAt(gq), x: greedyPos[k].x, y: greedyPos[k].y, dur: 12 },
        ...(k === 4 ? [{ at: threeTwoAt, x: SLX + 2, y: SLY[1] + SBH + 70, dur: 16 }] : [{ at: threeTwoAt + k * 3, x: cPos[k].x, y: cPos[k].y, dur: 14 }]),
        // c: shrink into the table's row headers (a 62 px box at the row's header)
        { at: flyAt + k * 2, x: rowHeadCX(TG) - 31, y: cellCY(TG, k + 1) - 31, dur: flyDur - 8, w: 62, h: 62 },
      ],
    };
  });
  const finishX = SLX + HALF * SU;
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: T.s.a, step: 3 }]} />
      {/* ---------------- a / b: the five jobs, two lanes ---------------- */}
      {SLY.map((ly, k) => {
        const o = vis(f, jobsAt + 10 + k * 6, flyAt, 12, 10);
        if (o <= 0) return null;
        return (
          <div key={k} style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: 200, top: ly + 22, ...HEAD, fontSize: 26, color: C.muted }}>SERVER {k ? "B" : "A"}</div>
            <div style={{ position: "absolute", left: SLX - 6, top: ly - 8, width: 8 * SU + 12, height: SBH + 16, border: `2px dashed ${alpha(C.text, 0.18)}`, clipPath: cut(10), boxSizing: "border-box" }} />
          </div>
        );
      })}
      {(() => {
        const o = vis(f, jobsAt + 20, flyAt, 12, 10);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: finishX - 2, top: SLY[0] - 26, width: 4, height: SLY[1] - SLY[0] + SBH + 52, background: `repeating-linear-gradient(180deg, ${C.mint} 0 12px, transparent 12px 20px)`, opacity: 0.85 }} />
            <div style={{ position: "absolute", left: finishX, top: SLY[1] + SBH + 34, translate: "-50% 0px", ...HEAD, fontSize: 22, color: C.mint }}>HALF = {HALF}</div>
          </div>
        );
      })()}
      {/* the greedy overshoots the finish line on A and stops short on B */}
      {(() => {
        const o = vis(f, gAt(4) + 14, threeTwoAt - 2, 10, 10);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: finishX, top: SLY[0] - 4, width: (S.ga - HALF) * SU, height: SBH + 8, background: alpha(C.red, 0.18), border: `3px solid ${C.red}`, boxSizing: "border-box", clipPath: cut(8) }} />
            <div style={{ position: "absolute", left: SLX + S.gb * SU, top: SLY[1] - 4, width: (HALF - S.gb) * SU, height: SBH + 8, border: `3px dashed ${C.red}`, boxSizing: "border-box", clipPath: cut(8) }} />
          </div>
        );
      })()}
      <Column x={1500} y={300} w={300} at={canAt} until={bAt - 2}>
        <Big size={170} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={canAt + 6} until={bAt - 2} x={1430} y={530}>
        <Label size={26} color={C.amber}>
          TWO EQUAL HALVES?
        </Label>
      </Tag>
      {/* the question holds on the jobs and the two lanes: a soft sheen keeps crossing them */}
      <Sheen x={140} y={240} w={1260} h={580} at={jobsAt + 24} until={bAt + 10} period={84} band={240} peak={0.12} feather />
      {/* ---------------- b: yes, and the three wrong answers ---------------- */}
      <Column x={1300} y={300} w={500} at={bAt} until={bOut}>
        <Chip text="B · YES ✓" color={C.mint} solid size={30} />
      </Column>
      <Readout x={1300} y={384} w={500} until={bOut} states={[{ at: sixAt + 24, text: <Mono size={26} color={C.mint}>3 + 3 = 6 = 2 + 2 + 2 ✓</Mono> }]} />
      <Readout x={1300} y={440} w={500} until={bOut} states={[{ at: sevenAt + 4, text: <Mono size={26} color={C.amber}>{`A ✗ GREEDY: ${S.ga} | ${S.gb}`}</Mono> }]} />
      <Readout x={1300} y={496} w={500} until={bOut} states={[{ at: threeTwoAt + 24, text: <Mono size={26} color={C.red}>C ✗ 3 + 2 | 3 + 2, A 2 LEFT OUT</Mono> }]} />
      <Readout x={1300} y={552} w={500} until={bOut} states={[{ at: evenAt, text: <Mono size={26} color={C.text}>{`D ✗ THE TOTAL, ${S.total}, IS EVEN`}</Mono> }]} />
      <Tag at={threeTwoAt + 22} until={flyAt} x={SLX + 2 * SU + 30} y={SLY[1] + SBH + 92}>
        <Label size={22} color={C.red}>
          LEFT OUT ✗
        </Label>
      </Tag>
      <Tag at={greedyAt + 6} until={threeTwoAt} x={SLX} y={SLY[0] - 66}>
        <Label size={22} color={C.amber}>
          THE GREEDY REPLAY
        </Label>
      </Tag>
      <Readout x={SLX + 8 * SU + 26} y={SLY[0] + 22} w={130} until={flyAt} states={[{ at: sixAt + 26, text: <Mono size={28} color={C.mint}>= 6</Mono> }, { at: gAt(4) + 14, text: <Mono size={28} color={C.red}>{`= ${S.ga} ✗`}</Mono> }, { at: threeTwoAt + 18, text: <Mono size={28} color={C.cyan}>= 5</Mono> }]} />
      <Readout x={SLX + 8 * SU + 26} y={SLY[1] + 22} w={130} until={flyAt} states={[{ at: sixAt + 30, text: <Mono size={28} color={C.mint}>= 6</Mono> }, { at: gAt(4) + 14, text: <Mono size={28} color={C.red}>{`= ${S.gb} ✗`}</Mono> }, { at: threeTwoAt + 18, text: <Mono size={28} color={C.cyan}>= 5</Mono> }]} />

      {/* ---------------- c: the table ---------------- */}
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={flyAt}
        cellsAt={flyAt + 14}
        headersAt={flyAt + flyDur - 14}
        indexAt={rowAt + 10}
        rowIndexName="i"
        colIndexName="c"
        colIndex={false}
        vals={Object.fromEntries(OK[0].map((v, c) => [key(0, c), [{ at: noneAt + 10 + c * 4, v: okText(v), color: okColor(v) }] as ValEv[]]))}
        baseCell={(i) => i === 0}
        headerFx={[
          { at: firstAt, until: rowAt, rows: [1, 2, 3], color: C.amber },
          { at: firstAt + 14, until: rowAt, cols: [S.probe[1]], color: C.amber },
          { at: rowAt, until: sixColAt + 20, rows: [1, 2, 3, 4, 5], color: C.cyan, fill: 0.12 },
          { at: sixColAt, until: noneAt, cols: [0, 1, 2, 3, 4, 5, 6], color: C.cyan, fill: 0.12 },
          { at: noneAt, until: noneAt + 60, rows: [0], color: C.mint },
        ]}
        fx={[
          { at: firstAt + 6, until: rowAt, cells: [[S.probe[0], S.probe[1]]], color: C.red, fill: 0.2, width: 4 },
          { at: noneAt + 6, until: noneAt + 70, cells: OK[0].map((_, c) => [0, c] as Cell), color: C.mint, fill: 0.08 },
        ]}
        stagger={1}
      />
      {/* the row headers are the tiles themselves: they land in place, then the table's own headers take over */}
      <MoveTiles
        tiles={tiles}
        size={SBH}
        outDur={1}
        fx={[
          { at: sixAt + 26, until: backAt, idx: [0, 1, 2, 3, 4], color: C.mint },
          ...G.map((s, q) => ({ at: gAt(q) + 6, until: threeTwoAt, idx: [s.k], color: C.amber })),
          { at: threeTwoAt + 16, until: flyAt, idx: [0, 1, 2, 3], color: C.cyan },
        ]}
        strike={[{ at: threeTwoAt + 20, until: flyAt, idx: [4] }]}
      />
      <Tag at={shrinkAt} until={T.e.c + 20} x={120} y={290}>
        <Label size={24} color={C.red}>
          SHRINK THE QUESTION
        </Label>
      </Tag>
      <Column x={120} y={350} w={900} at={firstAt} until={T.e.c + 20}>
        <Code size={28} color={C.cyan}>
          ok[i][c]
        </Code>
        <div style={{ marginTop: 14 }}>
          <Label size={26} color={C.text}>
            = CAN SOME OF THE FIRST i NUMBERS MAKE c?
          </Label>
        </div>
      </Column>
      <Readout x={120} y={500} w={900} until={rowAt - 4} states={[{ at: firstAt + 14, text: <Mono size={28} color={C.amber}>{`e.g. i = ${S.probe[0]}: 3, 3, 2 · c = ${S.probe[1]} → 3 + 2 ✓`}</Mono> }]} />
      <Tag at={rowAt} until={T.e.c + 20} x={120} y={576}>
        <Big size={44} color={C.text}>
          ONE ROW PER NUMBER
        </Big>
      </Tag>
      <Tag at={sixColAt - 16} until={T.e.c + 20} x={120} y={632}>
        <Big size={44} color={C.text}>
          ONE COLUMN PER SUM, 0 TO {HALF}
        </Big>
      </Tag>
      <Tag at={sixColAt + 6} until={T.e.c + 20} x={120} y={700}>
        <Mono size={26}>{`(n + 1) × (half + 1) = 6 × 7 CELLS`}</Mono>
      </Tag>
      <Tag at={noneAt + 4} until={T.e.c + 20} x={120} y={770}>
        <Label size={24} color={C.mint}>
          ROW 0 = NO NUMBERS: ONLY 0 IS REACHABLE
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · SKIP OR TAKE — the lens, the fill, the proof                        *
 * ======================================================================= */
/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const R = N.reduce;
  const L = R.lens as { cell: number[]; x: number; up: number[]; upv: boolean; take: number[]; takev: boolean; v: boolean };
  /* a: the lens */
  const newestAt = T.word("a", "Look at the newest number, x.");
  const skipAt = T.word("a", "Skip it, and the numbers before it must make c");
  const aboveAt = T.word("a", "the cell straight above.");
  const takeAt = T.word("a", "Take it, and they must make c minus x");
  const leftAt = T.word("a", "the cell above, x columns to the left.");
  const eitherAt = T.word("a", "If either is reachable, so is this cell.");
  const aOut = T.s.b - 2;
  /* b: the fill */
  const bAt = T.s.b;
  const readsAt = T.word("b", "Each cell reads two cells in the row above, both already done.");
  const bottomAt = T.word("b", "The bottom row reaches six, so the answer is yes.");
  const fill0 = bAt + 16;
  const STEP = (bottomAt - 8 - fill0) / (FILL.length - 1);
  const cellAt = (k: number) => Math.round(fill0 + k * STEP);
  /* c: the proof */
  const cAt = T.s.c;
  const anyAt = T.word("c", "Any subset of the first i numbers either uses the newest one, or it doesn't.");
  const doesntAt = T.word("c", "or it doesn't.");
  const exactAt = T.word("c", "Those are exactly the two cells, so nothing is missed.");
  const missedAt = T.word("c", "so nothing is missed.");
  const end = T.dur;
  // the fill: values, read pulses (straight up and up x to the left), the arrows of the cells that turn true
  const vals: Record<string, ValEv[]> = okVals(0, 1);
  const pulses: CellPulse[] = [];
  const arrows: CellArrow[] = [];
  FILL.forEach((q, k) => {
    const t = cellAt(k);
    // the lens cell (3, 5) already shows its ✓ from beat a; the fill leaves it in place
    vals[key(q.i, q.c)] = q.i === L.cell[0] && q.c === L.cell[1] ? [{ at: eitherAt + 16, v: okText(q.v), color: okColor(q.v) }] : [{ at: t + 2, v: okText(q.v), color: okColor(q.v) }];
    const reads = readsOf(q);
    pulses.push({ at: t - 4, cells: [reads[0]], color: C.amber, dur: 8 });
    if (reads[1]) pulses.push({ at: t - 4, cells: [reads[1]], color: C.mint, dur: 8 });
    // a cell that turns true only thanks to the take shows its long arrow briefly
    if (q.win === "take") arrows.push({ from: reads[1], to: [q.i, q.c], at: t - 2, until: t + 22, color: C.mint, width: 4, bend: -18 });
  });
  // a soft wave of pulses over each finished cell as it lands (keeps the fill moving without a jumping cursor)
  const landed: CellPulse[] = FILL.map((q, k) => ({ at: cellAt(k), cells: [[q.i, q.c] as Cell], color: q.v ? C.mint : C.line, dur: 6 }));
  const rowTicker = (N.reduce.newByRow as number[][]).map((news, r) => ({
    at: cellAt(r * (HALF + 1)),
    text: (
      <Mono size={28} color={news.length ? C.mint : C.muted}>
        {`ROW ${r + 1} · x = ${NUMS[r]} → ${news.length ? `NEW SUMS: ${news.join(", ")}` : "NOTHING NEW"}`}
      </Mono>
    ),
  }));
  const lensFx: CellFx[] = [
    { at: newestAt, until: aOut, cells: [[L.cell[0], L.cell[1]]], color: C.red, width: 4 },
    { at: aboveAt, until: aOut, cells: [[L.up[0], L.up[1]]], color: C.amber, width: 4 },
    { at: leftAt, until: aOut, cells: [[L.take[0], L.take[1]]], color: C.mint, width: 4 },
  ];
  const lensArrows: CellArrow[] = [
    { from: [L.up[0], L.up[1]], to: [L.cell[0], L.cell[1]], at: aboveAt + 4, until: aOut, color: C.amber, width: 6, travel: true, trim: 12 },
    { from: [L.take[0], L.take[1]], to: [L.cell[0], L.cell[1]], at: leftAt + 6, until: aOut, color: C.mint, width: 6, travel: true, bend: -22 },
  ];
  const proofFx: CellFx[] = [
    { at: anyAt, until: end, cells: [[L.cell[0], L.cell[1]]], color: C.red, width: 4 },
    { at: anyAt + 20, until: end, cells: [[L.take[0], L.take[1]]], color: C.mint, width: 4 },
    { at: doesntAt, until: end, cells: [[L.up[0], L.up[1]]], color: C.amber, width: 4 },
  ];
  const proofArrows: CellArrow[] = [
    { from: [L.take[0], L.take[1]], to: [L.cell[0], L.cell[1]], at: anyAt + 24, until: end, color: C.mint, width: 6, travel: true, bend: -22 },
    { from: [L.up[0], L.up[1]], to: [L.cell[0], L.cell[1]], at: doesntAt + 4, until: end, color: C.amber, width: 6, travel: true, trim: 12 },
  ];
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: T.s.a, step: 4 },
          { at: T.s.c, step: 5 },
        ]}
      />
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={2}
        headersAt={0}
        indexAt={0}
        rowIndexName="i"
        colIndexName="c"
        colIndex={false}
        stagger={0}
        vals={vals}
        baseCell={(i) => i === 0}
        pulses={[...pulses, ...landed]}
        arrows={[...lensArrows, ...arrows, ...proofArrows]}
        fx={[...lensFx, { at: bottomAt, until: cAt, cells: [[5, HALF]], color: C.mint, fill: 0.25, width: 6 }, ...proofFx]}
        headerFx={[
          { at: newestAt, until: aOut, rows: [L.cell[0]], color: C.red },
          { at: skipAt, until: aOut, rows: [1, 2], color: C.amber, fill: 0.12 },
          { at: bottomAt, until: cAt, rows: [5], cols: [HALF], color: C.mint },
        ]}
      />
      {/* while the lens is explained, a sheen keeps crossing the table it refers to */}
      <Sheen x={TG.x - 110} y={TG.y - 90} w={7 * (TG.cell + TG.gap) + 120} h={6 * (TG.cell + TG.gap) + 100} at={newestAt} until={eitherAt + 30} period={74} band={210} peak={0.12} />

      {/* ---------------- a: one cell, by hand ---------------- */}
      <Tag at={T.s.a + 4} until={aOut} x={120} y={268}>
        <Label size={24} color={C.red}>
          ONE CELL, BY HAND · (3, 5)
        </Label>
      </Tag>
      <Tiles g={{ x: 150, y: 330, w: 84, h: 84, gap: 14 }} values={NUMS.slice(0, 3)} at={newestAt - 6} until={aOut} hl={[{ at: newestAt + 2, cells: [2], color: C.red }, { at: skipAt, cells: [0, 1], color: C.amber }]} />
      <Readout x={480} y={344} w={560} until={aOut} states={[{ at: newestAt + 8, text: <Mono size={28} color={C.red}>{`x = ${L.x} · TARGET c = ${L.cell[1]}`}</Mono> }]} />
      <Readout x={150} y={470} w={880} until={aOut} states={[{ at: skipAt, text: <Mono size={28} color={C.amber}>{`SKIP x: CAN 3, 3 MAKE ${L.cell[1]}?`}</Mono> }]} />
      <Readout x={150} y={522} w={880} until={aOut} states={[{ at: aboveAt + 4, text: <Mono size={28} color={C.amber}>{`  NO (ONLY 0, 3, 6) → ↑ (${L.up.join(", ")})`}</Mono> }]} />
      <Readout x={150} y={604} w={880} until={aOut} states={[{ at: takeAt, text: <Mono size={28} color={C.mint}>{`TAKE x: CAN 3, 3 MAKE ${L.cell[1]} − ${L.x} = ${L.cell[1] - L.x}?`}</Mono> }]} />
      <Readout x={150} y={656} w={880} until={aOut} states={[{ at: leftAt + 6, text: <Mono size={28} color={C.mint}>{`  YES (3) → ↖ (${L.take.join(", ")}) ${L.takev ? "✓" : ""}`}</Mono> }]} />
      <Column x={150} y={748} w={900} at={eitherAt} until={aOut}>
        <Code size={28} color={C.text}>
          ok[i][c] = ok[i − 1][c] or ok[i − 1][c − x]
        </Code>
      </Column>
      <Readout x={150} y={830} w={880} until={aOut} states={[{ at: eitherAt + 16, text: <Label size={24} color={C.mint}>{`NO OR YES = YES · (3, 5) IS REACHABLE ✓`}</Label> }]} />

      {/* ---------------- b: fill the table ---------------- */}
      <Card x={120} y={286} w={900} h={200} at={bAt} until={cAt - 4} title="THE RULE · EVERY CELL">
        <div style={{ position: "absolute", left: 30, top: 68 }}>
          {(() => {
            // each rule line flashes when its read decides a cell
            let sFlash = 0;
            let tFlash = 0;
            FILL.forEach((q, k) => {
              const t = cellAt(k);
              const w8 = prog(f, t - 3, 5, EASE_IN_OUT) * (1 - prog(f, t + 4, 6, EASE_IN_OUT));
              if (q.up) sFlash = Math.max(sFlash, w8);
              if (q.take) tFlash = Math.max(tFlash, w8);
            });
            return (
              <>
                <div style={{ ...HEAD, fontSize: 32, letterSpacing: 3, color: C.amber, textShadow: sFlash > 0 ? `0 0 ${16 * sFlash}px ${alpha(C.amber, 0.8)}` : undefined }}>SKIP x → ↑ STRAIGHT UP</div>
                <div style={{ marginTop: 16, ...HEAD, fontSize: 32, letterSpacing: 3, color: C.mint, textShadow: tFlash > 0 ? `0 0 ${16 * tFlash}px ${alpha(C.mint, 0.8)}` : undefined }}>TAKE x → ↖ UP, x COLUMNS LEFT</div>
              </>
            );
          })()}
        </div>
      </Card>
      <Readout x={120} y={530} w={900} until={cAt - 4} dur={8} dy={10} states={rowTicker} />
      <Tag at={readsAt} until={cAt - 4} x={120} y={604}>
        <Label size={22}>EACH CELL READS THE ROW ABOVE · ALREADY FILLED</Label>
      </Tag>
      <Tag at={bottomAt + 6} until={cAt - 4} x={120} y={690}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Mono size={54} color={C.mint}>
            ok[5][6] = ✓
          </Mono>
          <Chip text="YES" color={C.mint} size={28} />
        </div>
      </Tag>

      {/* ---------------- c: prove it ---------------- */}
      <Tag at={cAt + 4} until={end} x={120} y={286}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text="CLAIM" color={C.red} solid size={22} />
          <Label size={24} color={C.text}>
            SKIP OR TAKE COVERS EVERY SUBSET
          </Label>
        </div>
      </Tag>
      <Column x={120} y={370} w={900} at={anyAt} until={end}>
        <div style={{ display: "inline-block", padding: "14px 22px 12px", border: `2px solid ${alpha(C.text, 0.35)}`, clipPath: cut(12), background: C.panel }}>
          <Label size={26} color={C.text}>
            EVERY SUBSET OF 3, 3, 2 THAT MAKES 5
          </Label>
        </div>
      </Column>
      {(() => {
        // the set splits into two boxes: the ones that use the 2, and the ones that don't
        const o = vis(f, anyAt + 16, end, 12, 10);
        if (o <= 0) return null;
        const t = prog(f, anyAt + 16, 16, EASE_IN_OUT);
        return (
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: o, pointerEvents: "none" }}>
            <path d={`M 330 440 L ${mix(330, 290, t)} ${mix(440, 500, t)}`} stroke={C.mint} strokeWidth={4} />
            <path d={`M 560 440 L ${mix(560, 720, t)} ${mix(440, 500, t)}`} stroke={C.amber} strokeWidth={4} opacity={prog(f, doesntAt, 10, SOFT)} />
          </svg>
        );
      })()}
      <Column x={150} y={510} w={420} at={anyAt + 20} until={end}>
        <Label size={24} color={C.mint}>
          USES THE 2
        </Label>
        <div style={{ marginTop: 10 }}>
          <Mono size={26} color={C.text}>
            {"{3, 2} · {3, 2}"}
          </Mono>
        </div>
        <div style={{ marginTop: 10 }}>
          <Mono size={24} color={C.mint}>
            REST MAKES 3 → ↖ (2, 3)
          </Mono>
        </div>
      </Column>
      <Column x={620} y={510} w={420} at={doesntAt} until={end}>
        <Label size={24} color={C.amber}>
          DOESN&apos;T USE IT
        </Label>
        <div style={{ marginTop: 10 }}>
          <Mono size={26} color={C.dim}>
            NONE
          </Mono>
        </div>
        <div style={{ marginTop: 10 }}>
          <Mono size={24} color={C.amber}>
            3, 3 MAKE 5? → ↑ (2, 5)
          </Mono>
        </div>
      </Column>
      <Column x={120} y={720} w={900} at={exactAt} until={end}>
        <Label size={26} color={C.text}>
          TWO CASES = THE TWO CELLS IT READS
        </Label>
      </Column>
      <Column x={120} y={780} w={900} at={missedAt} until={end}>
        <Chip text="✓ NO SUBSET LEFT OUT" color={C.mint} solid size={28} />
      </Column>
      <Sheen x={TG.x - 110} y={TG.y - 90} w={7 * (TG.cell + TG.gap) + 120} h={6 * (TG.cell + TG.gap) + 100} at={anyAt} until={end} period={74} band={210} peak={0.12} />
    </>
  );
};
/* @end */

export const EP17_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  template: Template,
  stress: Stress,
  balloons: Balloons,
  interval: Interval,
  outro: Outro,
};

