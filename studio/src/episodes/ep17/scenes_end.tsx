import React from "react";
import { C, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, Big, FULL, HEAD, Label, LoopRing, MatchGrid, MONO, SOFT, Tag, Tiles, vis } from "./kit";
import { Code, Column, fmtK, LogBars, Mono, Readout, sci, Sheen } from "./parts";
import { CellArrow, CellFx, CellPulse, DPTable, key, ValEv, Bracket } from "./table";
import { BalloonRow, OrderGrid, slotX } from "./balloon";
import { DPB, ICELLS, IG, intervalBase, intervalOn, IROWS, MINT, P } from "./geo";
// every number, table, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 06 · BURST BALLOONS — the rules, every order, the obvious split fails,   *
 * the last balloon (cp3)                                                    *
 * ======================================================================= */
const BX0 = 535; // the big row: walls in slots 0 and 5
const BP = 170;
const BR_ = 62;
const BY = 640;

/** a coin readout that pops above a burst */
const Coins: React.FC<{ x: number; y: number; at: number; until?: number; text: string; color?: string }> = ({ x, y, at, until, text, color = C.amber }) => (
  <Tag at={at} until={until} x={x} y={y} center>
    <span style={{ ...MONO, fontSize: 26, color, padding: "6px 12px 4px", border: `2px solid ${alpha(color, 0.7)}`, background: alpha("#081017", 0.9), clipPath: cut(8), display: "inline-block" }}>{text}</span>
  </Tag>
);

/* @scene balloons */
export const Balloons: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const B = N.balloons;
  const p312 = PROBLEMS[312];
  const BN = B.nums as number[];
  /* a */
  const lcAt = T.word("a", "LeetCode three twelve: Burst Balloons.");
  const paysAt = T.word("a", "Bursting a balloon pays its number times both neighbours");
  const gapAt = T.word("a", "then the gap closes.");
  const allAt = T.word("a", "Burst them all, for the most coins.");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const everyAt = T.word("b", "Try every order.");
  const bestAt = T.word("b", "and the best pays one hundred sixty-seven.");
  const tenAt = T.word("b", "But ten balloons take seconds");
  const thirteenAt = T.word("b", "and thirteen take over two hours.");
  const bOut = T.s.c - 4;
  /* c */
  const cAt = T.s.c;
  const obviousAt = T.word("c", "The obvious split: burst one balloon first, then solve each side alone.");
  const aloneAt = T.word("c", "then solve each side alone.");
  const gives23At = T.word("c", "that gives twenty-three");
  const best35At = T.word("c", "but the best is thirty-five.");
  const touchAt = T.word("c", "Once the one bursts, three and five touch");
  const indepAt = T.word("c", "the sides aren't independent.");
  const cOut = T.s.d - 4;
  /* d */
  const dAt = T.s.d;
  const flipAt = T.word("d", "Flip it: choose the balloon that bursts last.");
  const eightAt = T.word("d", "Say the eight goes last");
  const whatAt = T.word("d", "What does that last burst pay?");
  /* e */
  const eAt = T.s.e;
  const wallsAt = T.word("e", "By then its only neighbours are the walls, one and one.");
  const putAt = T.word("e", "Until then, the eight stays put");
  const leftAt = T.word("e", "the balloons on its left only ever touch the left wall and the eight.");
  const end = T.dur;
  const cost = B.cost as Record<string, { orders: number; steps: number; sec: number }>;
  const best = B.best as { total: number; order: number[]; each: number[] };
  const SP = B.split as { nums: number[]; says: number; best: number; bestOrder: number[]; bestEach: number[] };
  // the best order on the small replay row (b): burst 1, 5, 3, 8 (indices into [3, 1, 5, 8])
  const bestIdx = best.order.map((v) => BN.indexOf(v));
  const repAt = (q: number) => bestAt + 14 + q * 16;
  const RX0 = 190;
  const RP = 124;
  const RR = 44;
  const RY = 420;
  // c: the two rows of 3, 1, 5
  const SX0 = 230;
  const SPITCH = 150;
  const SR = 52;
  const SY1 = 450;
  const SY2 = 800;
  const CY2 = SY2 - SR - 58; // the coin chips above the bottom row
  const split1 = obviousAt + 16;
  const t2a = best35At - 30;
  return (
    <>
      <LoopRing
        title="SOLVER'S LOOP · LAP 2"
        visited={[1]}
        keys={[
          { at: T.s.b, step: 2 },
          { at: T.s.c, step: 3 },
          { at: T.s.d, step: 4 },
        ]}
      />
      {/* ---------------- a: LC 312 and the rule ---------------- */}
      <Tag at={T.s.a + 2} until={aOut} x={150} y={272}>
        <div style={{ width: 1000 }}>
          <Label color={C.red} size={24}>
            PROBLEM 2 · SAME LOOP
          </Label>
          <div style={{ marginTop: 14, opacity: prog(f, lcAt, 10, SOFT) }}>
            <Chip text={`LEETCODE ${p312.id} · ${p312.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12, opacity: prog(f, lcAt + 8, 10, SOFT) }}>
            <Label size={22}>{`${p312.difficulty.toUpperCase()} · ≈${p312.rating} EST. RATING · 1 ≤ n ≤ 300`}</Label>
          </div>
        </div>
      </Tag>
      <BalloonRow x0={BX0} y={BY} pitch={BP} r={BR_} values={BN} at={lcAt + 4} until={aOut} bursts={[{ idx: 1, at: gapAt }]} fx={[{ at: paysAt + 4, until: gapAt, idx: [1], color: C.red }, { at: paysAt + 14, until: gapAt, idx: [0, 2], color: C.amber }]} />
      <Arc a={[slotX(BX0, BP, 2) - 20, BY - BR_ - 6]} b={[slotX(BX0, BP, 1) + 10, BY - BR_ - 6]} at={paysAt + 14} until={gapAt} color={C.amber} lift={50} />
      <Arc a={[slotX(BX0, BP, 2) + 20, BY - BR_ - 6]} b={[slotX(BX0, BP, 3) - 10, BY - BR_ - 6]} at={paysAt + 18} until={gapAt} color={C.amber} lift={50} />
      <Coins x={slotX(BX0, BP, 2)} y={BY - BR_ - 130} at={paysAt + 22} until={aOut} text={`${BN[0]} × ${BN[1]} × ${BN[2]} = ${B.first.coins} COINS`} />
      <Tag at={gapAt + 20} until={aOut} x={960} y={BY + BR_ + 90} center>
        <Label size={22} color={C.muted}>
          THE GAP CLOSES: 3 AND 5 ARE NEIGHBOURS NOW
        </Label>
      </Tag>
      <Tag at={allAt} until={aOut} x={960} y={BY + BR_ + 150} center>
        <Label size={28} color={C.text}>
          BURST THEM ALL · MAXIMIZE THE TOTAL
        </Label>
      </Tag>

      {/* ---------------- b: every order ---------------- */}
      <Tag at={everyAt} until={bOut} x={1090} y={262}>
        <Label size={22} color={C.amber}>
          ALL {B.orders.length} ORDERS OF 3 1 5 8 · BEST FIRST
        </Label>
      </Tag>
      <OrderGrid x={1090} y={306} orders={B.orders as { total: number; order: number[] }[]} at={everyAt + 4} until={bOut} bestAt={bestAt} cols={4} step={3} />
      <BalloonRow x0={RX0} y={RY} pitch={RP} r={RR} values={BN} at={bAt + 6} until={bOut} bursts={bestIdx.map((k, q) => ({ idx: k, at: repAt(q) }))} />
      {bestIdx.map((k, q) => (
        <Coins key={q} x={300 + q * 150} y={RY + RR + 70} at={repAt(q) + 2} until={bOut} text={`+${best.each[q]}`} color={q === 3 ? C.mint : C.amber} />
      ))}
      <Readout x={150} y={RY + RR + 130} w={860} until={bOut} states={[{ at: repAt(3) + 12, text: <Mono size={28} color={C.mint}>{`${best.each.join(" + ")} = ${best.total} ✓`}</Mono> }]} />
      <Tag at={bestAt} until={bOut} x={150} y={300}>
        <Label size={22} color={C.mint}>
          THE BEST ORDER: {best.order.join(", ")}
        </Label>
      </Tag>
      <LogBars
        x={150}
        y={664}
        w={640}
        lo={0}
        hi={12}
        rowH={122}
        until={bOut}
        bars={[
          { at: tenAt, label: "10 BALLOONS · 10! ORDERS", v: cost["10"].steps, color: C.amber, note: `${fmtK(cost["10"].orders)} × 10 BURSTS ≈ ${cost["10"].sec.toFixed(1)} s` },
          { at: thirteenAt, label: "13 BALLOONS · 13! ORDERS", v: cost["13"].steps, color: C.red, note: `≈ ${sci(cost["13"].steps)} BURSTS ≈ ${B.h13s} h ✗` },
        ]}
      />

      {/* ---------------- c: the obvious split breaks ---------------- */}
      <Tag at={obviousAt} until={cOut} x={150} y={300}>
        <Label size={24} color={C.red}>
          THE OBVIOUS SPLIT · BURST FIRST, SOLVE EACH SIDE ALONE
        </Label>
      </Tag>
      <BalloonRow x0={SX0} y={SY1} pitch={SPITCH} r={SR} values={SP.nums} at={obviousAt + 2} until={aloneAt + 2} bursts={[{ idx: 1, at: split1 }]} fx={[{ at: obviousAt + 6, until: split1, idx: [1], color: C.red }]} />
      <Coins x={slotX(SX0, SPITCH, 2)} y={SY1 - SR - 64} at={split1 + 2} until={cOut} text="3 × 1 × 5 = 15" />
      {/* the two sides, each as its own row between walls of 1 */}
      <BalloonRow x0={SX0 - 40} y={SY1} pitch={SPITCH * 0.82} r={SR} values={[SP.nums[0]]} at={aloneAt} until={cOut} fx={[{ at: aloneAt + 10, until: cOut, idx: [0], color: C.amber }]} />
      <BalloonRow x0={SX0 + 2.4 * SPITCH} y={SY1} pitch={SPITCH * 0.82} r={SR} values={[SP.nums[2]]} at={aloneAt + 4} until={cOut} fx={[{ at: aloneAt + 14, until: cOut, idx: [0], color: C.amber }]} />
      <Coins x={SX0 - 40 + SPITCH * 0.82} y={SY1 + SR + 76} at={aloneAt + 16} until={cOut} text="1 × 3 × 1 = 3" />
      <Coins x={SX0 + 2.4 * SPITCH + SPITCH * 0.82} y={SY1 + SR + 76} at={aloneAt + 20} until={cOut} text="1 × 5 × 1 = 5" />
      <Readout x={1060} y={SY1 - 30} w={740} until={cOut} states={[{ at: gives23At, text: <Mono size={30} color={C.red}>{`15 + 3 + 5 = ${SP.says} ✗`}</Mono> }]} />
      <Tag at={best35At - 40} until={cOut} x={150} y={SY2 - 162}>
        <Label size={24} color={C.mint}>
          THE BEST ORDER · {SP.bestOrder.join(", ")}
        </Label>
      </Tag>
      <BalloonRow
        x0={SX0}
        y={SY2}
        pitch={SPITCH}
        r={SR}
        values={SP.nums}
        at={best35At - 38}
        until={cOut}
        bursts={[{ idx: 1, at: t2a }, { idx: 0, at: indepAt + 4 }, { idx: 2, at: indepAt + 30 }]}
        fx={[{ at: touchAt, until: indepAt + 4, idx: [0, 2], color: C.red }]}
      />
      <Coins x={slotX(SX0, SPITCH, 2) + 80} y={CY2} at={t2a + 2} until={touchAt - 2} text="3 × 1 × 5 = 15" />
      <Coins x={slotX(SX0, SPITCH, 2) + 80} y={CY2} at={indepAt + 6} until={indepAt + 30} text="1 × 3 × 5 = 15" />
      <Coins x={slotX(SX0, SPITCH, 2) + 80} y={CY2} at={indepAt + 34} until={cOut} text="1 × 5 × 1 = 5" />
      {(() => {
        // once the 1 is gone, 3 and 5 touch: a red link between them
        const o = vis(f, touchAt + 2, indepAt + 2, 8, 8);
        if (o <= 0) return null;
        const x1 = slotX(SX0, SPITCH, 1) + SR;
        const x2 = slotX(SX0, SPITCH, 2) - SR;
        return (
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: o, pointerEvents: "none" }}>
            <line x1={x1} y1={SY2} x2={mix(x1, x2, prog(f, touchAt + 2, 10, EASE_IN_OUT))} y2={SY2} stroke={C.red} strokeWidth={6} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 8px ${alpha(C.red, 0.8)})` }} />
          </svg>
        );
      })()}
      <Readout x={1060} y={SY2 - 60} w={740} until={cOut} states={[{ at: best35At, text: <Mono size={30} color={C.mint}>{`${SP.bestEach.join(" + ")} = ${SP.best} ✓`}</Mono> }]} />
      <Readout x={1060} y={SY2} w={740} until={cOut} states={[{ at: touchAt + 10, text: <Label size={24} color={C.red}>THE 3 NOW TOUCHES THE 5: 1 × 3 × 5 = 15, NOT 3</Label> }]} />
      <Tag at={indepAt} until={cOut} x={1060} y={SY2 + 70}>
        <Chip text="✗ THE SIDES AREN'T INDEPENDENT" color={C.red} solid size={26} />
      </Tag>

      {/* ---------------- d / e: the last balloon ---------------- */}
      <Tag at={flipAt} until={end} x={150} y={300}>
        <Label size={26} color={C.mint}>
          FLIP IT: CHOOSE THE BALLOON THAT BURSTS LAST
        </Label>
      </Tag>
      <BalloonRow
        x0={BX0}
        y={BY}
        pitch={BP}
        r={BR_}
        values={BN}
        at={dAt + 4}
        until={end}
        fx={[{ at: eightAt, until: putAt + 6, idx: [3], color: C.amber }]}
        ghost={[{ at: wallsAt, until: putAt, idx: [0, 1, 2] }]}
        wallify={[{ at: putAt + 6, idx: 3 }]}
        wallFx={[
          { at: wallsAt + 6, until: putAt, side: "L", color: C.mint },
          { at: wallsAt + 10, until: putAt, side: "R", color: C.mint },
          { at: leftAt, side: "L", color: C.mint },
        ]}
        marks={[{ at: eightAt + 6, idx: 3, text: "LAST", color: C.amber, above: true }]}
      />
      {/* the explanation holds on the row: a soft sheen keeps crossing it */}
      <Sheen x={BX0 - 90} y={BY - BR_ - 70} w={5 * BP + 180} h={2 * BR_ + 150} at={dAt + 10} until={eAt + 4} period={80} band={220} peak={0.1} />
      <Column x={1500} y={330} w={300} at={whatAt} until={eAt - 2}>
        <Big size={150} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={whatAt + 8} until={eAt - 2} x={1440} y={500}>
        <Label size={24} color={C.amber}>
          WHAT DOES IT PAY?
        </Label>
      </Tag>
      <Tag at={eAt} until={end} x={1500} y={330}>
        <Chip text="A ✓ · 8" color={C.mint} solid size={30} />
      </Tag>
      <Arc a={[slotX(BX0, BP, 4) - BR_, BY + 10]} b={[slotX(BX0, BP, 0) + 50, BY + 10]} at={wallsAt + 6} until={putAt} color={C.mint} lift={-120} />
      <Arc a={[slotX(BX0, BP, 4) + BR_, BY + 10]} b={[slotX(BX0, BP, 5) - 40, BY + 10]} at={wallsAt + 10} until={putAt} color={C.mint} lift={-60} />
      <Coins x={slotX(BX0, BP, 4)} y={BY + BR_ + 120} at={wallsAt + 18} until={end} text="1 × 8 × 1 = 8" color={C.mint} />
      <Bracket x1={slotX(BX0, BP, 0) - 40} x2={slotX(BX0, BP, 4) + 40} y={BY - BR_ - 70} at={leftAt} until={end} color={C.mint} label="THE LEFT SIDE ONLY EVER TOUCHES 1 AND 8" />
      <Readout x={150} y={850} w={1000} until={end} states={[{ at: putAt + 10, text: <Label size={24} color={C.mint}>UNTIL IT BURSTS, THE 8 IS A WALL</Label> }]} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · SHORTEST FIRST — dp[i][j], the proof, the fill order (cp4), burst.py *
 * ======================================================================= */
const PT = { x: 150, y: 352, w: 104, h: 96, gap: 14 }; // the padded row p
const ptCX = (k: number) => PT.x + k * (PT.w + PT.gap) + PT.w / 2;

/* @scene interval */
export const Interval: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const IV = N.interval;
  const BL = IV.lines;
  /* a */
  const padAt = T.word("a", "Pad the row with a one at each end.");
  const letAt = T.word("a", "Let D P of i, j be the most coins from the balloons between i and j.");
  const tryAt = T.word("a", "Try each balloon k as the last");
  const partsAt = T.word("a", "D P of i, k, plus its last burst, plus D P of k, j.");
  const burstAt = T.word("a", "plus its last burst");
  const rightAt = T.word("a", "plus D P of k, j.");
  const aOut = T.s.b - 2;
  /* b */
  const bAt = T.s.b;
  const waitsAt = T.word("b", "While k waits, it's a wall");
  const leftSideAt = T.word("b", "the left side only touches i and k");
  const rightSideAt = T.word("b", "the right side only k and j.");
  const neitherAt = T.word("b", "Neither changes the other, so their best scores add.");
  const bOut = T.s.c - 2;
  /* c */
  const cAt = T.s.c;
  const readsAt = T.word("c", "Each cell reads shorter intervals inside it.");
  const orderAt = T.word("c", "In what order can you fill the table?");
  /* d */
  const dAt = T.s.d;
  const gap1At = T.word("d", "every gap of one balloon first");
  const gap2At = T.word("d", "then two");
  const gap3At = T.word("d", "then three.");
  const rowsAt = T.word("d", "Row by row from the top would read D P of k, j too early.");
  const wholeAt = T.word("d", "The whole row holds one hundred sixty-seven.");
  /* e */
  const eAt = T.s.e;
  const lenAt = T.word("e", "the length");
  const startAt = T.word("e", "the start");
  const lastAt = T.word("e", "and the last balloon.");
  const t300At = T.word("e", "Three hundred balloons take about four and a half million steps.");
  const end = T.dur;
  const LASTS = N.balloons.lasts as Record<string, number>;
  // a: k walks 1..4 under the whole row (0, 5)
  const kAt = (k: number) => tryAt + 6 + (k - 1) * 18;
  // d: the diagonal sweep, one length at a time
  const lenStart: Record<number, number> = { 2: gap1At + 4, 3: gap2At + 2, 4: gap3At + 2, 5: gap3At + 34 };
  const cellAt = (c: { len: number; i: number }) => lenStart[c.len] + c.i * 9;
  const vals: Record<string, ValEv[]> = {};
  for (let i = 0; i + 1 < P.length; i++) vals[key(i, i + 1)] = [{ at: 0, v: 0, color: "#5D7184" }];
  const pulses: CellPulse[] = [];
  ICELLS.forEach((c) => {
    const t = cellAt(c);
    vals[key(c.i, c.j)] = [{ at: t + 4, v: c.v, color: c.i === 0 && c.j === 5 ? MINT : undefined }];
    // the cell's best split: its two halves pulse as it fills
    pulses.push({ at: t - 2, cells: [[c.i, c.k], [c.k, c.j]], color: C.mint, dur: 8 });
    pulses.push({ at: t + 2, cells: [[c.i, c.j]], color: C.mint, dur: 6 });
  });
  const aFx: CellFx[] = [{ at: letAt + 10, until: aOut, cells: [[0, 5]], color: C.red, width: 4 }];
  for (let k = 1; k <= 4; k++) aFx.push({ at: kAt(k), until: k < 4 ? kAt(k + 1) : aOut, cells: [[0, k], [k, 5]], color: C.mint, width: 4, fill: 0.14 });
  const cFx: CellFx[] = [{ at: readsAt, until: dAt, cells: [[0, 3]], color: C.red, width: 4 }];
  const cPulses: CellPulse[] = [];
  for (let q = 0; q < 6; q++) {
    cPulses.push({ at: readsAt + 10 + q * 36, cells: [[0, 1], [1, 3]], color: C.mint, dur: 12 });
    cPulses.push({ at: readsAt + 28 + q * 36, cells: [[0, 2], [2, 3]], color: C.amber, dur: 12 });
  }
  const cArrows: CellArrow[] = [
    { from: [0, 1], to: [0, 3], at: readsAt + 8, until: dAt, color: C.mint, width: 4, bend: 20 },
    { from: [1, 3], to: [0, 3], at: readsAt + 8, until: dAt, color: C.mint, width: 4 },
    { from: [0, 2], to: [0, 3], at: readsAt + 26, until: dAt, color: C.amber, width: 4 },
    { from: [2, 3], to: [0, 3], at: readsAt + 26, until: dAt, color: C.amber, width: 4, bend: -20 },
  ];
  const rowWrong: CellArrow[] = [{ from: [1, 3], to: [0, 3], at: rowsAt + 6, until: wholeAt, color: C.red, width: 5, dashed: true }];
  const tableAt = letAt + 6;
  return (
    <>
      <LoopRing
        title="SOLVER'S LOOP · LAP 2"
        visited={[1, 2, 3]}
        keys={[
          { at: T.s.a, step: 4 },
          { at: T.s.b, step: 5 },
          { at: T.s.c, step: 6 },
        ]}
      />
      {/* ---------------- the table (right), from the definition on ---------------- */}
      <DPTable
        g={IG}
        rowLabels={IROWS}
        colLabels={IROWS}
        at={tableAt}
        headersAt={tableAt}
        indexAt={tableAt + 6}
        rowIndexName="i"
        colIndexName="j"
        cellOn={intervalOn}
        baseCell={intervalBase}
        stagger={1}
        vals={vals}
        fx={[...aFx, ...cFx, { at: rowsAt + 6, until: wholeAt, cells: [[1, 3]], color: C.red, width: 4 }, { at: wholeAt, cells: [[0, 5]], color: C.mint, fill: 0.25, width: 6 }]}
        pulses={[...pulses, ...cPulses]}
        arrows={[...cArrows, ...rowWrong]}
        headerFx={[{ at: padAt, until: letAt + 10, rows: [0, 5], cols: [0, 5], color: C.amber, fill: 0.12 }]}
      />
      <Sheen x={IG.x - 110} y={IG.y - 96} w={6 * (IG.cell + IG.gap) + 120} h={6 * (IG.cell + IG.gap) + 106} at={waitsAt} until={bOut + 8} period={74} band={210} peak={0.11} />

      {/* ---------------- a: the padded row and dp[i][j] ---------------- */}
      <Tiles g={PT} values={P} at={padAt} until={bOut} idx={true} idxAt={padAt + 10} hl={[{ at: padAt + 6, until: letAt, cells: [0, 5], color: C.amber }]} />
      <Tag at={padAt + 8} until={tryAt - 2} x={150} y={300}>
        <Label size={22} color={C.amber}>
          p = [1] + nums + [1] · A WALL OF 1 AT EACH END
        </Label>
      </Tag>
      <Bracket x1={ptCX(1) - PT.w / 2} x2={ptCX(4) + PT.w / 2} y={PT.y + PT.h + 52} below at={letAt + 6} until={aOut} color={C.red} label="dp[0][5] · STRICTLY BETWEEN 0 AND 5" />
      <Column x={150} y={600} w={900} at={letAt + 12} until={aOut}>
        <Code size={26} color={C.cyan}>
          dp[i][j] = MOST COINS BETWEEN i AND j
        </Code>
      </Column>
      {(() => {
        // k walks along the row: the balloon that bursts last, and its two sides
        const o = vis(f, tryAt, aOut, 10, 10);
        if (o <= 0) return null;
        const kx = (() => {
          let x = ptCX(1);
          for (let k = 2; k <= 4; k++) x = mix(x, ptCX(k), prog(f, kAt(k), 12, EASE_IN_OUT));
          return x;
        })();
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: kx - PT.w / 2 - 6, top: PT.y - 6, width: PT.w + 12, height: PT.h + 12, border: `4px solid ${C.amber}`, clipPath: cut(14), boxSizing: "border-box", boxShadow: `0 0 ${14 + 6 * pulse(f, 30)}px ${alpha(C.amber, 0.55)}` }} />
            <div style={{ position: "absolute", left: kx, top: PT.y - 44, translate: "-50% 0px", ...HEAD, fontSize: 24, color: C.amber }}>k</div>
          </div>
        );
      })()}
      <Readout
        x={150}
        y={690}
        w={900}
        until={aOut}
        dur={8}
        dy={8}
        states={[1, 2, 3, 4].map((k) => ({
          at: kAt(k),
          text: <Mono size={26} color={k === 4 ? C.mint : C.text}>{`k = ${k}: ${DPB[0][k]} + ${P[0]}·${P[k]}·${P[5]} + ${DPB[k][5]} = ${LASTS[String(k)]}${k === 4 ? " ✓ MAX" : ""}`}</Mono>,
        }))}
      />
      <Column x={150} y={770} w={900} at={partsAt} until={aOut}>
        <div style={{ ...MONO, fontSize: 28, color: C.text, whiteSpace: "nowrap" }}>
          max over k: <span style={{ color: C.mint, opacity: 0.4 + 0.6 * prog(f, partsAt, 10, SOFT) }}>dp[i][k]</span> + <span style={{ color: C.amber, opacity: 0.4 + 0.6 * prog(f, burstAt, 10, SOFT) }}>p[i]·p[k]·p[j]</span> + <span style={{ color: C.mint, opacity: 0.4 + 0.6 * prog(f, rightAt, 10, SOFT) }}>dp[k][j]</span>
        </div>
      </Column>

      {/* ---------------- b: prove it (k = 3, the 5, splits 3 1 | 8) ---------------- */}
      <Tag at={bAt + 4} until={bOut} x={150} y={250}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text="CLAIM" color={C.red} solid size={22} />
          <Label size={24} color={C.text}>
            k LAST → THE TWO SIDES NEVER MEET
          </Label>
        </div>
      </Tag>
      {(() => {
        // k = 3 is a wall while it waits: its tile turns into a wall (mint), the sides get brackets
        const o = vis(f, waitsAt, bOut, 10, 10);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: ptCX(3) - PT.w / 2 - 6, top: PT.y - 6, width: PT.w + 12, height: PT.h + 12, border: `4px solid ${C.mint}`, clipPath: cut(14), boxSizing: "border-box", boxShadow: `0 0 18px ${alpha(C.mint, 0.5)}`, background: `repeating-linear-gradient(135deg, ${alpha(C.mint, 0.1)} 0 6px, transparent 6px 14px)` }} />
            <div style={{ position: "absolute", left: ptCX(3), top: PT.y - 44, translate: "-50% 0px", ...HEAD, fontSize: 24, color: C.mint }}>k WAITS = A WALL</div>
          </div>
        );
      })()}
      <Bracket x1={ptCX(0) - 20} x2={ptCX(3) + 20} y={PT.y + PT.h + 52} below at={leftSideAt} until={bOut} color={C.mint} label="LEFT: TOUCHES ONLY i AND k" />
      <Bracket x1={ptCX(3) - 20} x2={ptCX(5) + 20} y={PT.y + PT.h + 130} below at={rightSideAt} until={bOut} color={C.cyan} label="RIGHT: ONLY k AND j" />
      <Readout x={150} y={680} w={900} until={bOut} states={[{ at: neitherAt, text: <Label size={26} color={C.text}>NEITHER SIDE CHANGES THE OTHER</Label> }]} />
      <Readout x={150} y={740} w={900} until={bOut} states={[{ at: neitherAt + 20, text: <Mono size={28} color={C.mint}>{`dp[0][3] + 1·5·1 + dp[3][5] = ${DPB[0][3]} + 5 + ${DPB[3][5]} = ${LASTS["3"]}`}</Mono> }]} />
      <Readout x={150} y={800} w={900} until={bOut} states={[{ at: neitherAt + 34, text: <Label size={24} color={C.mint}>✓ LEFT + k'S BURST + RIGHT</Label> }]} />

      {/* ---------------- c: which order? ---------------- */}
      <Tag at={cAt + 2} until={dAt} x={150} y={300}>
        <Label size={24} color={C.red}>
          dp[0][3] READS ITS LEFT AND BELOW
        </Label>
      </Tag>
      <Column x={150} y={370} w={900} at={readsAt + 6} until={dAt}>
        <Mono size={28} color={C.mint}>k = 1: dp[0][1] + dp[1][3]</Mono>
        <div style={{ height: 14 }} />
        <Mono size={28} color={C.amber}>k = 2: dp[0][2] + dp[2][3]</Mono>
        <div style={{ marginTop: 26 }}>
          <Label size={24}>ALWAYS SHORTER INTERVALS</Label>
        </div>
      </Column>
      <Column x={150} y={640} w={300} at={orderAt} until={dAt - 2}>
        <Big size={150} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={orderAt + 6} until={dAt - 2} x={300} y={700}>
        <Label size={26} color={C.amber}>
          WHICH FILL ORDER IS SAFE?
        </Label>
      </Tag>

      {/* ---------------- d: by length ---------------- */}
      <Tag at={dAt} until={eAt - 2} x={150} y={300}>
        <Chip text="C ✓ · BY LENGTH, SHORTEST FIRST" color={C.mint} solid size={28} />
      </Tag>
      {[2, 3, 4, 5].map((len, q) => {
        // one line per length, each lands as its diagonal fills (a growing list, never a swap)
        const vs = ICELLS.filter((c) => c.len === len).map((c) => c.v);
        const t = prog(f, lenStart[len], 10, SOFT);
        const o = t * (1 - prog(f, eAt - 2, 10, EASE_IN_OUT));
        if (o <= 0) return null;
        return (
          <div key={len} style={{ position: "absolute", left: 150, top: 390 + q * 50, opacity: o, translate: `${(1 - t) * 14}px 0px` }}>
            <Mono size={28} color={len === 5 ? C.mint : C.text}>{`GAP OF ${len - 1}: ${vs.join(", ")}${len === 5 ? " · THE WHOLE ROW" : ""}`}</Mono>
          </div>
        );
      })}
      <Column x={150} y={620} w={900} at={rowsAt} until={eAt - 2}>
        <Label size={24} color={C.red}>
          ROW BY ROW ✗ · dp[0][3] READS dp[1][3] TOO EARLY
        </Label>
        <div style={{ marginTop: 12, opacity: prog(f, rowsAt + 20, 10, SOFT) }}>
          <Mono size={28} color={C.red}>
            {`ROW ORDER ON 3, 1, 5, 8 → ${IV.cp4.A.v} ✗`}
          </Mono>
        </div>
      </Column>
      <Tag at={wholeAt} until={eAt - 2} x={150} y={760}>
        <Mono size={60} color={C.mint}>
          dp[0][5] = {DPB[0][5]} ✓
        </Mono>
      </Tag>

      {/* ---------------- e: burst.py ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.burst.w}
        fontSize={N.widths.burst.fs}
        title="burst.py"
        code={IV.code}
        appearAt={eAt + 2}
        keys={[
          { at: eAt + 2, reveal: 11 },
          { at: lenAt, hl: [BL.length], color: C.amber, tag: "THE LENGTH: SHORTEST FIRST" },
          { at: startAt, hl: BL.start, color: C.amber, tag: "THE START" },
          { at: lastAt, hl: BL.last, color: C.mint, tag: "k BURSTS LAST" },
          { at: t300At, hl: [BL.length, ...BL.start, ...BL.last], color: C.mint, tag: "n³ / 6 STEPS" },
        ]}
      />
      <Column x={120} y={720} w={940} at={t300At + 4} until={end}>
        <Chip text={`C(302, 3) = ${fmtK(IV.triples)} ≈ 4.5·10⁶ STEPS ≈ ${IV.tripleSec} s ✓`} color={C.mint} solid size={26} />
        <div style={{ marginTop: 14 }}>
          <Label size={22} color={C.muted}>{`VS 300! ORDERS · A ${N.balloons.dig300}-DIGIT NUMBER`}</Label>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 08 · YOUR TURN — pattern card, matches, next episode                     *
 * ======================================================================= */
/** a soft bar over the pattern card's template lines (PatternCardView: card at 150, 250; template text from x 898, y 412) */
const TemplateHighlight: React.FC<{ keys: { at: number; from: number; to: number }[]; out: number; until: number; fs: number }> = ({ keys, out, until, fs }) => {
  const f = useCurrentFrame();
  if (!keys.length || f < keys[0].at) return null;
  const LH = fs * 1.55;
  const top0 = 412;
  let cur = keys[0];
  let prev = keys[0];
  for (const k of keys) {
    if (k.at <= f) {
      prev = cur;
      cur = k;
    }
  }
  const t = prog(f, cur.at, 12, EASE_IN_OUT);
  const y = mix(top0 + (prev.from - 1) * LH, top0 + (cur.from - 1) * LH, t);
  const h = mix((prev.to - prev.from + 1) * LH, (cur.to - cur.from + 1) * LH, t);
  const o = prog(f, keys[0].at, 10, SOFT) * (1 - prog(f, out, 12, EASE_IN_OUT)) * (1 - prog(f, until, 12, EASE_IN_OUT));
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: 886, top: y - 2, width: 838, height: h + 4, background: alpha(C.red, 0.1 + 0.04 * pulse(f, 60)), borderLeft: `4px solid ${C.red}`, boxSizing: "border-box", opacity: o, boxShadow: `0 0 22px ${alpha(C.red, 0.18)}` }} />;
};

/* @scene outro */
export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const matchAt = T.s.c;
  const nextAt = T.s.d;
  const endAt = T.e.d + 8;
  const end = prog(f, endAt, 16, SOFT);
  const r1 = T.word("b", "Knapsack: items by capacity, skip or take each one.");
  const r2 = T.word("b", "In one row, zero-one loops down, unbounded loops up.");
  const r3 = T.word("b", "Interval: one cell per range");
  const r4 = T.word("b", "split on the element that goes last");
  const r5 = T.word("b", "shorter ranges first.");
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="ALL 7 STEPS ✓" until={nextAt} />
      <PatternCardView card={script.patternCard} at={T.s.a} until={matchAt} ruleAts={[r1, r2, r3, r4, r5]} />
      <TemplateHighlight
        until={matchAt}
        fs={N.outro.tplFs}
        keys={[
          { at: r1, from: 3, to: 5 },
          { at: r2, from: 4, to: 4 },
          { at: r3, from: 7, to: 9 },
          { at: r4, from: 10, to: 11 },
          { at: r5, from: 7, to: 7 },
        ]}
        out={matchAt - 6}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={318}
        lit={{ 377: T.word("c", "Combination Sum Four"), 879: T.word("c", "Profitable Schemes") }}
        tags={{ 416: { text: "IN THIS VIDEO", color: C.mint }, 312: { text: "IN THIS VIDEO", color: C.mint }, 879: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E18" title="Intervals & Sweep" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E18 · INTERVALS &amp; SWEEP</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

