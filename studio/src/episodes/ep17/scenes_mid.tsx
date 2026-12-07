import React from "react";
import { C, cut } from "../../theme";
import { alpha, EASE_IN_OUT, prog } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { Chip } from "../../components/Frame";
import { Big, HEAD, Label, LoopRing, MONO, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Column, Mono, Readout, Sheen } from "./parts";
import { Cell, CellPulse, DPTable, key, SkipTake, STState, TableGeo, ValEv } from "./table";
import { COLS, DIMC, FILL, HALF, MINT, okVals, ROWS, TG } from "./geo";
// every number, table, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 04 · TEMPLATE & VARIANTS — partition.py; count, reuse, two limits         *
 * ======================================================================= */
const BANK = N.outro.bank as Record<string, { title: string; difficulty: string; rating: number }>;
const NoteLine: React.FC<{ id: number; text: string; color: string }> = ({ id, text, color }) => (
  <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
    <span style={{ ...HEAD, fontSize: 26, letterSpacing: 3, color }}>{`#${id} ${BANK[String(id)]?.title.toUpperCase() ?? ""}`}</span>
    <span style={{ ...MONO, fontSize: 24, color: C.text }}>{text}</span>
  </div>
);

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  const TL = TP.lines;
  /* a: partition.py */
  const codeAt = T.s.a + 2;
  const oddAt = T.word("a", "If the total is odd, stop.");
  const buildAt = T.word("a", "Otherwise build the table");
  const rowAt = T.word("a", "one row per number and one column per sum.");
  const copiesAt = T.word("a", "Each cell copies the cell above");
  const takesAt = T.word("a", "or takes x.");
  const cornerAt = T.word("a", "Return the bottom-right cell.");
  /* b: the cousins */
  const bAt = T.s.b;
  const countAt = T.word("b", "Count the subsets, and or becomes plus");
  const plusAt = T.word("b", "or becomes plus");
  const reuseAt = T.word("b", "Let the take read this row, not the row above");
  const coinAt = T.word("b", "and numbers can be reused: Coin Change.");
  const twoAt = T.word("b", "Two limits, like Ones and Zeroes, add a second capacity.");
  const end = T.dur;
  const CNT = TP.count as number[][];
  const MC = TP.mc as (number | null)[][];
  const G474 = TP.g474 as number[][];
  // the 0/1 table (a) turns into the count table (b): or becomes plus
  const vals: Record<string, ValEv[]> = okVals(0);
  CNT.forEach((row, i) =>
    row.forEach((v, c) => {
      vals[key(i, c)].push({ at: plusAt + 6 + (i + c) * 2, v, color: v === 0 ? DIMC : MINT });
    }),
  );
  // row by row: a wave of pulses runs through the cells in fill order (no cursor jumping back at each row's end)
  const sweep: CellPulse[] = FILL.map((q, k) => ({ at: rowAt + 4 + k * 5, cells: [[q.i, q.c] as Cell], color: C.mint, dur: 8 }));
  const countSweep: CellPulse[] = FILL.map((q, k) => ({ at: plusAt + 50 + k * 3, cells: [[q.i, q.c] as Cell], color: C.mint, dur: 6 }));
  const tableOut = reuseAt + 2;
  // Coin Change (1, 3, 4 → 6): the take reads THIS row; 6 = 3 + 3
  const mcVals: Record<string, ValEv[]> = {};
  MC.forEach((row, i) => row.forEach((v, c) => (mcVals[key(i, c)] = [{ at: reuseAt + 14 + (i + c) * 2, v: v === null ? "∞" : v, color: v === null ? DIMC : i === 2 && c === 6 ? MINT : undefined }])));
  const G474G: TableGeo = { x: TG.x + 2 * (TG.cell + TG.gap), y: TG.y, cell: TG.cell, gap: TG.gap };
  const gVals: Record<string, ValEv[]> = {};
  G474.forEach((row, z) => row.forEach((v, o) => (gVals[key(z, o)] = [{ at: twoAt + 16 + (z + o) * 2, v, color: z === 5 && o === 3 ? MINT : undefined }])));
  const states: STState[] = [
    { at: bAt, op: "or", takeRow: "above", note: <NoteLine id={416} text="CAN SOME SUBSET MAKE c?" color={C.red} /> },
    { at: countAt, op: "+", opColor: C.mint, takeRow: "above", note: <NoteLine id={494} text="HOW MANY SUBSETS? (6: 2 WAYS)" color={C.mint} /> },
    { at: reuseAt, op: "min", opColor: C.amber, takeRow: "same", takeLabel: "TAKE x AGAIN", note: <NoteLine id={322} text={`1, 3, 4 → 6 = 3 + 3: ${TP.minCoins} COINS`} color={C.amber} /> },
    { at: twoAt, op: "max", opColor: C.cyan, takeRow: "above", second: true, skipLabel: "↑ SKIP s", takeLabel: "TAKE s", note: <NoteLine id={474} text={`ZEROS × ONES → ${TP.a474} STRINGS`} color={C.cyan} /> },
  ];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- the table (right): 0/1 → count; then Coin Change; then Ones and Zeroes ---------------- */}
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={2}
        until={tableOut}
        headersAt={0}
        indexAt={0}
        rowIndexName="i"
        colIndexName="c"
        colIndex={false}
        stagger={0}
        vals={vals}
        baseCell={(i) => i === 0}
        pulses={[...sweep, ...countSweep]}
        fx={[
          { at: cornerAt, until: countAt, cells: [[5, HALF]], color: C.mint, fill: 0.22, width: 6 },
          { at: plusAt + 40, cells: [[5, HALF]], color: C.mint, fill: 0.22, width: 6 },
        ]}
      />
      <Readout x={TG.x - 60} y={TG.y + 6 * (TG.cell + TG.gap) + 18} w={680} until={end} states={[
        { at: cornerAt + 4, text: <Label size={22} color={C.mint}>ok[5][6] = ✓ · THE ANSWER</Label> },
        { at: plusAt + 44, text: <Label size={22} color={C.mint}>{`COUNT[5][6] = ${TP.ways6}: 3 + 3 AND 2 + 2 + 2`}</Label> },
        { at: reuseAt + 30, text: <Label size={22} color={C.amber}>{`FEWEST COINS FOR 6: ${TP.minCoins} (3 + 3, ONE 3 TWICE)`}</Label> },
        { at: twoAt + 30, text: <Label size={22} color={C.cyan}>{`dp[zeros][ones] · dp[5][3] = ${TP.a474}`}</Label> },
      ]} />
      <DPTable
        g={TG}
        rowLabels={["{}", ...(TP.coins as number[]).map(String)]}
        colLabels={COLS}
        at={reuseAt + 6}
        until={twoAt}
        headersAt={reuseAt + 6}
        indexAt={reuseAt + 6}
        rowIndexName="i"
        colIndexName="a"
        colIndex={false}
        stagger={1}
        vals={mcVals}
        baseCell={(i) => i === 0}
        fx={[{ at: coinAt, cells: [[2, 6]], color: C.mint, fill: 0.22, width: 5 }, { at: coinAt + 8, until: twoAt, cells: [[2, 3]], color: C.amber, width: 4 }]}
        arrows={[{ from: [2, 3], to: [2, 6], at: coinAt + 10, until: twoAt, color: C.amber, width: 5, travel: true, bend: 26 }]}
      />
      <DPTable
        g={G474G}
        rowLabels={["0", "1", "2", "3", "4", "5"]}
        colLabels={["0", "1", "2", "3"]}
        at={twoAt + 6}
        headersAt={twoAt + 6}
        indexAt={twoAt + 6}
        rowIndexName="z"
        colIndexName="o"
        colIndex={false}
        rowIndex={false}
        stagger={1}
        vals={gVals}
        fx={[{ at: twoAt + 40, cells: [[5, 3]], color: C.cyan, fill: 0.22, width: 5 }]}
      />
      <Tag at={twoAt + 10} until={end} x={G474G.x - 130} y={G474G.y - 120}>
        <Label size={20} color={C.cyan}>
          ROWS: ZEROS ≤ 5 · COLUMNS: ONES ≤ 3
        </Label>
      </Tag>
      {/* the table under discussion never sits frozen: a soft sheen keeps crossing it */}
      <Sheen x={TG.x - 110} y={TG.y - 90} w={7 * (TG.cell + TG.gap) + 120} h={6 * (TG.cell + TG.gap) + 100} at={cornerAt} until={end} period={78} band={210} peak={0.11} />

      {/* ---------------- a: partition.py ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.template.w}
        fontSize={N.widths.template.fs}
        title="partition.py"
        code={TP.code}
        appearAt={codeAt}
        disappearAt={bAt}
        keys={[
          { at: codeAt, reveal: 14 },
          { at: oddAt, hl: TL.odd, color: C.amber, tag: "ODD TOTAL: NO HALVES" },
          { at: buildAt, hl: [TL.sizes, TL.table, TL.base], color: C.amber, tag: "ROW 0: ONLY 0" },
          { at: rowAt, hl: [...TL.rows, TL.cols], color: C.amber, tag: "ROW BY ROW" },
          { at: copiesAt, hl: [TL.skip], color: C.amber, tag: "SKIP: ↑" },
          { at: takesAt, hl: TL.take, color: C.mint, tag: "TAKE: ↖ c − x" },
          { at: cornerAt, hl: [TL.answer], color: C.mint, tag: "THE CORNER" },
        ]}
      />

      {/* ---------------- b: one change each ---------------- */}
      <Tag at={bAt + 4} until={end} x={120} y={270}>
        <Label size={24} color={C.red}>
          ONE CHANGE PER COUSIN
        </Label>
      </Tag>
      <SkipTake x={330} y={380} cell={96} at={bAt + 4} until={end} states={states} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · STRESS TEST — a one-row draft that loops the sums upward             *
 * ======================================================================= */
const MG: TableGeo = { x: 1180, y: 650, cell: 66, gap: 8 }; // the 2-D table for [1, 3]
const RG: TableGeo = { x: 1520, y: 724, cell: 66, gap: 8 }; // the one-row array, level with row 1

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  const DRL = ST.draftLines;
  const FXL = ST.fixedLines;
  const STL = ST.stressLines;
  const FI = ST.first as { test: number; n: number; nums: number[]; draft: boolean; brute: boolean };
  /* a */
  const draftAt = T.s.a + 2;
  const rowAt = T.word("a", "one row instead of the table");
  const upAt = T.word("a", "looping the sums upward");
  const passesAt = T.word("a", "It passes both LeetCode examples.");
  /* b */
  const testAt = T.s.b;
  const tinyAt = T.word("b", "tiny random lists");
  const sizesAt = T.word("b", "one number, then two, up to eight.");
  const hundredAt = T.word("b", "A hundred per size, smallest first.");
  /* c */
  const cAt = T.s.c;
  const numsAt = T.word("c", "just one and three.");
  const draftSaysAt = T.word("c", "The draft says true.");
  const bruteSaysAt = T.word("c", "Brute force says false.");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const dAt = T.s.d;
  const halfAt = T.word("d", "Half is two.");
  const marksAt = T.word("d", "Looping upward, the draft marks one");
  const againAt = T.word("d", "then reads that mark again to make two");
  const twiceAt = T.word("d", "the one was used twice.");
  const downAt = T.word("d", "Loop the sums downward");
  const seesAt = T.word("d", "every read sees the row above.");
  const allAt = T.word("d", "All eight hundred tests pass.");
  /* e */
  const eAt = T.s.e;
  const unboundedAt = T.word("e", "unbounded, like Coin Change.");
  const orderAt = T.word("e", "And loop order matters too");
  const combosAt = T.word("e", "numbers outside counts combinations");
  const ordersAt = T.word("e", "amounts outside counts orders.");
  const c377At = T.word("e", "That's Combination Sum Four.");
  const end = T.dur;
  const traceOut = eAt - 4;
  // the replays on [1, 3] (half = 2): upward, c = 1 sets ok[1], c = 2 reads it again; downward, c = 2 reads the old ok[1]
  const up1 = marksAt + 6;
  const up2 = againAt + 4;
  const dn2 = downAt + 30;
  const dn1 = downAt + 56;
  const OK13 = ST.ok13 as boolean[][];
  const mVals: Record<string, ValEv[]> = {};
  OK13.forEach((row, i) => row.forEach((v, c) => (mVals[key(i, c)] = [{ at: numsAt + 10 + (i + c) * 3, v: v ? "✓" : "·", color: v ? MINT : DIMC }])));
  const rVals: Record<string, ValEv[]> = {
    [key(0, 0)]: [{ at: numsAt + 16, v: "✓", color: MINT }],
    [key(0, 1)]: [
      { at: numsAt + 18, v: "·", color: DIMC },
      { at: up1 + 4, v: "✓", color: MINT },
      { at: downAt, v: "·", color: DIMC },
      { at: dn1 + 4, v: "✓", color: MINT },
    ],
    [key(0, 2)]: [
      { at: numsAt + 20, v: "·", color: DIMC },
      { at: up2 + 6, v: "✓", color: C.red },
      { at: downAt, v: "·", color: DIMC },
    ],
  };
  const termRows: TRow[] = [
    { at: cAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 1–{FI.test - 1} <span style={{ color: C.mint }}>✓</span></span> },
    { at: numsAt - 4, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>test {FI.test} · nums = [{FI.nums.join(", ")}]</span> },
    { at: draftSaysAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>draft {FI.draft ? "True" : "False"} <span style={{ color: C.red, opacity: prog(f, bruteSaysAt, 8, SOFT) }}>≠ brute force {FI.brute ? "True" : "False"} ✗</span></span> },
    { at: allAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>fixed: all {ST.total} tests pass ✓</span> },
  ];
  const COMBOS = ST.combos as number[][];
  const ORDERS = ST.orders as number[][];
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
        disappearAt={downAt}
        accent={C.amber}
        keys={[
          { at: draftAt, reveal: 11 },
          { at: rowAt, hl: [DRL.row], color: C.amber, tag: "ONE ROW" },
          { at: upAt, hl: [DRL.up], color: C.amber, tag: "SUMS UPWARD" },
          { at: passesAt, hl: [DRL.answer], color: C.mint, tag: "2 EXAMPLES ✓" },
          { at: testAt, hl: [] },
          { at: wrongAt, hl: [DRL.up], color: C.amber, tag: "WHAT WENT WRONG?" },
          { at: dAt, hl: [DRL.up, ...DRL.set], color: C.red, tag: "ok[c − x]: ALREADY THIS ROW ✗" },
        ]}
      />
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.fixed.w}
        fontSize={N.widths.fixed.fs}
        title="fixed.py"
        code={ST.fixed}
        appearAt={downAt + 2}
        disappearAt={traceOut}
        accent={C.mint}
        keys={[
          { at: downAt + 2, reveal: 11 },
          { at: downAt + 8, hl: [FXL.down], color: C.mint, tag: "SUMS DOWNWARD" },
          { at: seesAt, hl: [FXL.down, ...FXL.set], color: C.mint, tag: "ok[c − x]: STILL THE ROW ABOVE" },
          { at: allAt, hl: [FXL.down], color: C.mint, tag: `${ST.total} / ${ST.total} ✓` },
        ]}
      />
      <Tag at={rowAt} until={testAt - 4} x={1030} y={292}>
        <Label size={22} color={C.amber}>
          THE DRAFT SAVES MEMORY
        </Label>
      </Tag>
      <Readout
        x={1030}
        y={340}
        w={780}
        until={testAt - 4}
        states={[
          { at: rowAt + 4, text: <Mono size={28} color={C.cyan}>ok[i][c] → ok[c]</Mono> },
          { at: upAt, text: <Mono size={28} color={C.amber}>c = x, x + 1, …, half ↑</Mono> },
        ]}
      />
      <Column x={1030} y={470} w={780} at={passesAt} until={testAt - 4}>
        <Label size={22}>THE LEETCODE EXAMPLES</Label>
        {[
          ["[1, 5, 11, 5]", "True"],
          ["[1, 2, 3, 5]", "False"],
        ].map(([inp, out], i) => (
          <Mono key={i} size={26} color={C.text} style={{ marginTop: i ? 12 : 18 }}>
            {inp} → {out} <span style={{ color: C.mint, opacity: prog(f, passesAt + 10 + i * 8, 10, SOFT) }}>✓</span>
          </Mono>
        ))}
        <div style={{ marginTop: 26, opacity: prog(f, passesAt + 30, 10, SOFT) }}>
          <Chip text="BOTH PASS ✓" color={C.mint} size={26} />
        </div>
      </Column>

      {/* ---------------- b: the harness ---------------- */}
      <CodeBlock
        x={990}
        y={262}
        w={N.widths.stress.w}
        fontSize={N.widths.stress.fs}
        title="stress.py"
        code={ST.stressCode}
        appearAt={testAt}
        disappearAt={cAt - 4}
        keys={[
          { at: testAt, reveal: 12 },
          { at: tinyAt, hl: STL.gen, color: C.amber, tag: "RANDOM LISTS, 1 TO 9" },
          { at: sizesAt, hl: [STL.sizes], color: C.mint, tag: "1 TO 8 NUMBERS, SMALL FIRST" },
          { at: hundredAt, hl: [STL.hundred, STL.hundred + 1, STL.hundred + 2, STL.oracle], color: C.mint, tag: "100 PER SIZE · THE ORACLE" },
        ]}
      />

      {/* ---------------- c, d: the failing test, the replay, the fix ---------------- */}
      <Terminal x={1000} y={262} w={800} h={230} title="RUN · stress(can_partition)" at={cAt} until={traceOut} rows={termRows} lineH={36} />
      {f >= cAt + 20 && f < numsAt + 60
        ? (() => {
            // a red scan keeps passing over the failing test's row until its input is spoken
            const per_ = 36;
            const sw = ((f - (cAt + 20)) % per_) / per_;
            const o = prog(f, cAt + 20, 8, SOFT) * (1 - prog(f, numsAt + 46, 12, EASE_IN_OUT));
            return (
              <div style={{ position: "absolute", left: 1022, top: 354, width: 756, height: 36, overflow: "hidden", opacity: o }}>
                <div style={{ position: "absolute", top: 0, left: -180 + 936 * sw, width: 180, height: 36, background: `linear-gradient(90deg, transparent, ${alpha(C.red, 0.5)}, transparent)` }} />
              </div>
            );
          })()
        : null}
      <Tag at={numsAt + 6} until={traceOut} x={1000} y={520}>
        <Label size={22}>THE TABLE · AND THE DRAFT&apos;S ONE ROW</Label>
      </Tag>
      <DPTable
        g={MG}
        rowLabels={["{}", "1", "3"]}
        colLabels={["0", "1", "2"]}
        at={numsAt + 8}
        until={traceOut}
        vals={mVals}
        headSize={30}
        colIndex={false}
        rowIndexName="i"
        colIndexName="c"
        baseCell={(i) => i === 0}
        fx={[
          { at: twiceAt, until: downAt, cells: [[1, 2]], color: C.red, width: 4 },
          { at: twiceAt + 8, until: traceOut, cells: [[0, 1]], color: C.amber, width: 4, fill: 0.2 },
          { at: twiceAt + 16, until: downAt, cells: [[1, 1]], color: C.red, width: 4, fill: 0.2 },
          { at: seesAt, until: traceOut, cells: [[1, 2]], color: C.mint, width: 4 },
        ]}
        arrows={[
          { from: [0, 1], to: [1, 2], at: twiceAt + 10, until: traceOut, color: C.amber, width: 4, travel: true },
          { from: [1, 1], to: [1, 2], at: twiceAt + 18, until: downAt, color: C.red, width: 4, dashed: true, trim: 8 },
        ]}
      />
      <DPTable
        g={RG}
        rowLabels={["ok"]}
        colLabels={["0", "1", "2"]}
        at={numsAt + 14}
        until={traceOut}
        vals={rVals}
        headSize={30}
        colIndex={false}
        fx={[
          { at: up2 + 6, until: downAt, cells: [[0, 2]], color: C.red, width: 4, fill: 0.2 },
          { at: dn2 + 4, until: traceOut, cells: [[0, 2]], color: C.mint, width: 4, fill: 0.15 },
        ]}
        arrows={[
          { from: [0, 0], to: [0, 1], at: up1 - 4, until: up1 + 26, color: C.mint, width: 5, trim: 8 },
          { from: [0, 1], to: [0, 2], at: up2 - 4, until: downAt, color: C.red, width: 5, travel: true, trim: 8 },
          { from: [0, 1], to: [0, 2], at: dn2 - 6, until: dn2 + 22, color: C.dim, width: 5, dashed: true, trim: 8 },
          { from: [0, 0], to: [0, 1], at: dn1 - 4, until: dn1 + 26, color: C.mint, width: 5, trim: 8 },
        ]}
        cursor={[
          { at: up1 - 6, cell: [0, 1] },
          { at: up2 - 6, cell: [0, 2] },
          { at: dn2 - 8, cell: [0, 2] },
          { at: dn1 - 6, cell: [0, 1] },
        ]}
        cursorUntil={dn1 + 30}
        cursorColor={C.amber}
      />
      {/* while the replay is explained, a sheen keeps crossing the table and the row */}
      <Sheen x={1010} y={540} w={790} h={380} at={halfAt} until={traceOut} period={72} band={210} peak={0.13} />
      <Readout
        x={1000}
        y={880}
        w={800}
        until={traceOut}
        dur={8}
        dy={8}
        states={[
          { at: wrongAt, text: <Label size={22} color={C.amber}>WHERE DID THE TRUE COME FROM?</Label> },
          { at: halfAt, text: <Label size={22} color={C.text}>HALF = (1 + 3) // 2 = 2</Label> },
          { at: up1, text: <Label size={22} color={C.mint}>x = 1, c = 1: ok[0] ✓ → ok[1] = ✓</Label> },
          { at: up2, text: <Label size={22} color={C.red}>c = 2 READS ok[1]: THIS ROW&apos;S MARK → ✓ ✗</Label> },
          { at: twiceAt + 4, text: <Label size={22} color={C.red}>1 + 1 = 2: THE ONE 1, USED TWICE</Label> },
          { at: dn2, text: <Label size={22} color={C.mint}>DOWNWARD: c = 2 FIRST, ok[1] IS STILL · → ·</Label> },
          { at: dn1, text: <Label size={22} color={C.mint}>THEN c = 1: ok[0] ✓ → ok[1] = ✓ · ANSWER FALSE ✓</Label> },
        ]}
      />

      {/* ---------------- e: up = unbounded; which loop sits outside ---------------- */}
      <Column x={120} y={300} w={880} at={eAt + 2} until={end}>
        <Chip text="DOWNWARD → 0/1: EACH NUMBER ONCE" color={C.mint} size={26} />
        <div style={{ marginTop: 18, opacity: prog(f, unboundedAt, 10, SOFT) }}>
          <Chip text="UPWARD → UNBOUNDED: REUSE (COIN CHANGE)" color={C.amber} size={26} />
        </div>
      </Column>
      <Column x={1000} y={300} w={800} at={eAt + 10} until={end}>
        <Chip text={`FIRST FAILURE · TEST ${FI.test} OF ${ST.total} · [${FI.nums.join(", ")}]`} color={C.red} size={24} />
        <div style={{ marginTop: 14 }}>
          <Label size={22} color={C.muted}>
            {`THE EXAMPLES NEVER FIRED THE BUG`}
          </Label>
        </div>
      </Column>
      <Tag at={orderAt} until={end} x={120} y={470}>
        <Label size={24} color={C.red}>
          WHICH LOOP SITS OUTSIDE? · NUMBERS [1, 2], AMOUNT 3
        </Label>
      </Tag>
      {[
        { at: combosAt, x: 120, title: "NUMBERS OUTSIDE", code: "for x in nums:\n    for a in range(x, t + 1):", color: C.mint, list: COMBOS.map((c) => c.join(" + ")), result: `${COMBOS.length} COMBINATIONS`, id: 518 },
        { at: ordersAt, x: 1000, title: "AMOUNTS OUTSIDE", code: "for a in range(1, t + 1):\n    for x in nums:", color: C.amber, list: ORDERS.map((c) => c.join(" + ")), result: `${ORDERS.length} ORDERS`, id: 377 },
      ].map((b) => {
        const o = vis(f, b.at, end, 12, 10);
        if (o <= 0) return null;
        return (
          <div key={b.title} style={{ position: "absolute", left: b.x, top: 530, width: 800, height: 380, opacity: o, translate: `0px ${(1 - prog(f, b.at, 12, SOFT)) * 14}px` }}>
            <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${b.color}`, clipPath: cut(20), boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: 26, top: 20, ...HEAD, fontSize: 24, letterSpacing: 4, color: b.color }}>{b.title}</div>
            <div style={{ position: "absolute", left: 26, top: 66, ...MONO, fontSize: 24, color: C.cyan, whiteSpace: "pre" }}>{b.code}</div>
            <div style={{ position: "absolute", left: 26, top: 160, display: "flex", gap: 18 }}>
              {b.list.map((s, k) => (
                <div key={k} style={{ ...MONO, fontSize: 28, color: C.text, padding: "8px 12px 6px", border: `2px solid ${alpha(b.color, 0.6)}`, clipPath: cut(8), opacity: prog(f, b.at + 10 + k * 8, 10, SOFT) }}>
                  {s}
                </div>
              ))}
            </div>
            <div style={{ position: "absolute", left: 26, top: 240, opacity: prog(f, b.at + 30, 10, SOFT) }}>
              <Big size={52} color={b.color}>
                {b.result}
              </Big>
            </div>
            <div style={{ position: "absolute", left: 26, top: 312, opacity: prog(f, b.id === 377 ? c377At : b.at + 36, 10, SOFT), ...HEAD, fontSize: 22, letterSpacing: 3, color: C.muted }}>
              {`#${b.id} ${BANK[String(b.id)]?.title.toUpperCase() ?? ""}`}
            </div>
          </div>
        );
      })}
      <Sheen x={120} y={530} w={1680} h={380} at={c377At} until={end} period={90} band={240} peak={0.08} />
    </>
  );
};
/* @end */

