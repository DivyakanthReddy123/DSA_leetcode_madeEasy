import React from "react";
import { C, cut } from "../../theme";
import { alpha, prog } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { Chip } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, Big, FULL, Label, LoopRing, MONO, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Column, Mono, Readout, Sheen } from "./parts";
import { BitGeo, BitRow, Bracket, ColumnBand, NumTile, RowLabel } from "./bits";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/** a problem chip with its difficulty and rating, from problems.ts */
const ProblemHead: React.FC<{ id: number; at: number; until?: number; x?: number; y?: number; note?: string }> = ({ id, at, until, x = 150, y = 246, note }) => {
  const p = PROBLEMS[id];
  return (
    <Tag at={at} until={until} x={x} y={y}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Chip text={`#${p.id} · ${p.title.toUpperCase()}`} color={C.red} size={26} />
        <Label size={20}>{note ?? `${p.difficulty.toUpperCase()} · ≈${p.rating} EST.`}</Label>
      </div>
    </Tag>
  );
};

/** a travelling glow over a row of items (a pulse wave instead of a jumping cursor) */
const waveAt = (f: number, t0: number, k: number, n: number, period = 22) => {
  if (f < t0) return 0;
  const phase = (((f - t0) / period) % (n + 3)) - 1.5;
  return Math.max(0, 1 - Math.abs(phase - k) / 1.3);
};

/* ======================================================================= *
 * 04 · TEMPLATE & VARIANTS — single.py (+ step 7); 268; 260 (cp2)           *
 * ======================================================================= */
const MT = 84; // mini tiles beside the code
const mtx = (k: number) => 1120 + k * (MT + 22);
const NT = 120; // 268's tiles
const ntx = (n: number, k: number) => 960 - (n * NT + (n - 1) * 34) / 2 + k * (NT + 34);
const ST = 106; // 260's tiles
const stx = (k: number) => 260 + k * (ST + 24);
const laneX = (j: number) => 380 + j * (ST + 24);
const LANE_A = 520;
const LANE_B = 700;
const XG = (row: number): BitGeo => ({ x: 1530, y: [330, 414, 510, 620][row], cell: 70, gap: 10 });

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const V = N.variants;
  const FIVE = N.small.five as number[];
  const SL = V.lines;
  /* a · single.py, step 7 */
  const aAt = T.s.a;
  const startAt = T.word("a", "Start at zero");
  const xorInAt = T.word("a", "XOR in every number");
  const retAt = T.word("a", "and return it");
  const linAt = T.word("a", "linear time, constant space.");
  const sevenAt = T.word("a", "Step seven");
  const matchAt = T.word("a", "every answer matches.");
  const aOut = T.s.b - 4;
  /* b · 268 */
  const bAt = T.s.b;
  const missAt = T.word("b", "Missing Number: zero to n, with one number missing.");
  const xorRangeAt = T.word("b", "XOR in every number from zero to n as well");
  const twiceAt = T.word("b", "each one that's there shows up twice and cancels");
  const leftAt = T.word("b", "and the missing one is left.");
  const bOut = T.s.c - 4;
  const M268 = V.m268 as number[];
  const RANGE = V.range268 as number[];
  /* c, d · 260 */
  const cAt = T.s.c;
  const xorAllAt = T.word("c", "XOR everything");
  const giveAt = T.word("c", "three and five give six.");
  const differAt = T.word("c", "They differ wherever six has a 1 bit.");
  const whichAt = T.word("c", "Which mask puts them in different groups?");
  const dAt = T.s.d;
  const hasAt = T.word("d", "Three has that bit and five doesn't.");
  const splitAt = T.word("d", "Split the list on it");
  const eachAt = T.word("d", "and XOR each group on its own");
  const leaveAt = T.word("d", "leaving three and five.");
  const end = T.dur;
  const N260 = V.n260 as number[];
  const HAS = V.has as number[];
  const LOW = V.low260 as number;
  const inA = (v: number) => (v & LOW) !== 0;
  const slotOf = (k: number) => N260.slice(0, k).filter((u) => inA(u) === inA(N260[k])).length;
  const term: TRow[] = [
    { at: sevenAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>{`${V.stressN.toLocaleString("en-US")} random lists · values −30000..30000`}</span> },
    { at: sevenAt + 26, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>single_number(nums) == the dictionary?</span> },
    { at: matchAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>{`${V.stressN.toLocaleString("en-US")} / ${V.stressN.toLocaleString("en-US")} ✓`}</span> },
  ];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: aAt, step: 6 }, { at: sevenAt, step: 7 }]} until={bAt} />
      {/* ---------------- a: single.py ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.single.w}
        fontSize={N.widths.single.fs}
        title="single.py"
        code={V.code}
        appearAt={aAt + 2}
        disappearAt={aOut}
        keys={[
          { at: aAt + 2, reveal: 5 },
          { at: startAt, hl: [SL.init], color: C.cyan, tag: "START AT ZERO" },
          { at: xorInAt, hl: [SL.loop, SL.xor], color: C.amber, tag: "PAIRS CANCEL" },
          { at: retAt, hl: [SL.ret], color: C.mint, tag: "THE LONER" },
          { at: linAt, hl: [SL.loop, SL.xor], color: C.red, tag: "O(n) · O(1)" },
          { at: sevenAt, hl: [SL.ret], color: C.mint, tag: "STEP 7 ✓" },
        ]}
      />
      <Column x={120} y={590} w={880} at={linAt} until={aOut}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text="O(n) TIME" color={C.cyan} size={26} />
          <Chip text="O(1) SPACE: ONE VARIABLE" color={C.mint} solid size={26} />
        </div>
      </Column>
      {/* the same pass beside the code */}
      <Tag at={xorInAt} until={sevenAt - 4} x={1120} y={272}>
        <Label size={22}>XOR IN EVERY NUMBER</Label>
      </Tag>
      {FIVE.map((v, k) => (
        <NumTile key={k} x={mtx(k)} y={320} w={MT} h={MT} v={v} at={xorInAt + 2 + k * 3} until={sevenAt - 4} hl={[]} />
      ))}
      {(() => {
        const o = vis(f, xorInAt + 18, sevenAt - 4, 10, 10);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            {FIVE.map((_, k) => {
              const w = waveAt(f, xorInAt + 18, k, 5, 18);
              if (w <= 0.01) return null;
              return <div key={k} style={{ position: "absolute", left: mtx(k) - 6, top: 314, width: MT + 12, height: MT + 12, border: `3px solid ${alpha(C.amber, w)}`, clipPath: cut(12), boxSizing: "border-box", boxShadow: `0 0 ${16 * w}px ${alpha(C.amber, 0.6 * w)}` }} />;
            })}
          </div>
        );
      })()}
      <Tag at={retAt} until={sevenAt - 4} x={1120} y={440}>
        <Mono size={30} color={C.mint}>{`x = ${(N.reduce.run as number[]).slice(1).join(" → ")}`}</Mono>
      </Tag>
      <Terminal x={1060} y={300} w={740} h={230} title="RUN · single vs the dictionary" at={sevenAt} until={aOut} rows={term} lineH={40} />
      <Column x={1060} y={580} w={740} at={matchAt + 8} until={aOut}>
        <Chip text="EVERY ANSWER MATCHES ✓" color={C.mint} solid size={26} />
        <div style={{ marginTop: 22 }}>
          <Mono size={28} color={C.cyan}>
            -3 ^ -3 == 0
          </Mono>
        </div>
        <div style={{ marginTop: 10 }}>
          <Label size={22}>NEGATIVES CANCEL TOO: TWO&apos;S-COMPLEMENT BITS</Label>
        </div>
      </Column>
      <Sheen x={1060} y={300} w={740} h={230} at={sevenAt + 10} until={aOut} period={70} band={200} peak={0.1} />
      <Sheen x={110} y={250} w={900} h={300} at={linAt + 20} until={aOut} period={90} band={240} peak={0.08} feather />

      {/* ---------------- b: 268 Missing Number ---------------- */}
      <ProblemHead id={268} at={missAt} until={bOut} />
      <Tag at={bAt + 4} until={bOut} x={1810} y={252} right>
        <Label size={24} color={C.amber}>
          EACH COUSIN: ONE CHANGE
        </Label>
      </Tag>
      <RowLabel x={ntx(3, 0) - 30} y={380 + NT / 2} at={missAt + 6} until={bOut} size={24} color={C.violet}>
        nums
      </RowLabel>
      {M268.map((v, k) => (
        <NumTile key={k} x={ntx(3, k)} y={380} w={NT} h={NT} v={v} at={missAt + 8 + k * 4} until={bOut} color={alpha(C.violet, 0.7)} dim={[{ at: twiceAt + 40, amount: 0.6 }]} float={3} />
      ))}
      <RowLabel x={ntx(4, 0) - 30} y={620 + NT / 2} at={xorRangeAt} until={bOut} size={24} color={C.cyan}>
        0..n
      </RowLabel>
      {RANGE.map((v, k) => (
        <NumTile
          key={k}
          x={ntx(4, k)}
          y={620}
          w={NT}
          h={NT}
          v={v}
          at={xorRangeAt + 4 + k * 4}
          until={bOut}
          color={alpha(C.cyan, 0.7)}
          float={3}
          dim={M268.includes(v) ? [{ at: twiceAt + 40, amount: 0.6 }] : []}
          hl={M268.includes(v) ? [] : [{ at: leftAt, color: C.mint, fill: 0.18 }]}
        />
      ))}
      {(V.pairs268 as number[][]).map(([v, k], i) => (
        <Arc key={i} a={[ntx(3, k) + NT / 2, 380 + NT + 6]} b={[ntx(4, v) + NT / 2, 620 - 8]} at={twiceAt + 4 + i * 8} until={bOut} color={C.amber} lift={-20} width={3} head={false} />
      ))}
      <Tag at={xorRangeAt + 20} until={bOut} x={1310} y={430}>
        <Mono size={28} color={C.text}>
          x = 3 ^ 0 ^ 1
        </Mono>
      </Tag>
      <Tag at={xorRangeAt + 36} until={bOut} x={1310} y={480}>
        <Mono size={28} color={C.text}>
          {"  ^ 0 ^ 1 ^ 2 ^ 3"}
        </Mono>
      </Tag>
      <Tag at={leftAt + 4} until={bOut} x={1310} y={548}>
        <Chip text={`THE MISSING ONE: ${V.x268} ✓`} color={C.mint} solid size={28} />
      </Tag>
      <Tag at={leftAt + 20} until={bOut} x={1310} y={640}>
        <Label size={22}>PRESENT NUMBERS SHOW UP TWICE</Label>
      </Tag>
      <Sheen x={420} y={360} w={1080} h={420} at={bAt + 16} until={bOut} period={90} band={260} peak={0.09} feather />

      {/* ---------------- c, d: 260 Single Number III (cp2) ---------------- */}
      <ProblemHead id={260} at={cAt + 2} until={end} />
      {N260.map((v, k) => {
        const single = N260.filter((u) => u === v).length === 1;
        const lane = inA(v) ? LANE_A : LANE_B;
        return (
          <NumTile
            key={k}
            x={stx(k)}
            y={330}
            w={ST}
            h={ST}
            v={v}
            at={cAt + 8 + k * 4}
            until={end}
            float={3}
            moves={[{ at: splitAt + 4 + k * 4, y: lane }, { at: splitAt + 16 + k * 4, x: laneX(slotOf(k)) }]}
            moveDur={28}
            hl={[
              ...(single ? [{ at: xorAllAt + 34, until: splitAt, color: C.amber, fill: 0.16 }] : [{ at: xorAllAt + 6, until: xorAllAt + 40, color: C.cyan, fill: 0.08 }]),
              ...(inA(v) ? [{ at: splitAt + 30, color: C.mint, fill: 0.06 }] : [{ at: splitAt + 30, color: C.violet, fill: 0.06 }]),
            ]}
            dim={single ? [] : [{ at: xorAllAt + 30, until: splitAt, amount: 0.45 }]}
          />
        );
      })}
      {[
        [0, 2],
        [1, 4],
      ].map(([i, j], k) => (
        <Arc key={k} a={[stx(i) + ST / 2, 324]} b={[stx(j) + ST / 2, 324]} at={xorAllAt + 4 + k * 8} until={splitAt} color={C.cyan} lift={38 + k * 18} head={false} width={3} />
      ))}
      <Tag at={xorAllAt + 36} until={splitAt} x={stx(0)} y={470}>
        <Label size={22} color={C.amber}>
          THE PAIRS CANCEL: x = 3 ^ 5
        </Label>
      </Tag>
      {/* the bits of 3, 5 and x = 6; the columns where 3 and 5 differ */}
      {[
        { row: 0, label: "3", bits: "011", at: giveAt },
        { row: 1, label: "5", bits: "101", at: giveAt + 8 },
        { row: 2, label: "x = 6", bits: "110", at: giveAt + 22 },
      ].map((r) => (
        <React.Fragment key={r.row}>
          <RowLabel x={XG(r.row).x - 18} y={XG(r.row).y + 35} at={r.at} until={end} mono size={28} color={r.row === 2 ? C.amber : C.text}>
            {r.label}
          </RowLabel>
          <BitRow
            g={XG(r.row)}
            color={r.row === 2 ? C.amber : C.cyan}
            states={[{ at: r.at, bits: r.bits }]}
            until={end}
            stagger={2}
            fontSize={34}
            hl={[{ at: differAt + 4, until: dAt, cells: [0, 1], color: C.amber, fill: 0.06 }, { at: dAt + 8, cells: [1], color: C.mint, fill: 0.1 }]}
          />
        </React.Fragment>
      ))}
      <div style={{ position: "absolute", left: XG(0).x - 8, top: XG(2).y - 12, width: 246, height: 3, background: alpha(C.text, 0.35), opacity: vis(f, giveAt + 18, end, 10, 10) }} />
      <Tag at={differAt + 6} until={dAt} x={XG(0).x + 76} y={XG(3).y - 6} center>
        <Label size={20} color={C.amber}>
          3 AND 5 DIFFER WHERE x HAS A 1
        </Label>
      </Tag>
      <Tag at={whichAt} until={dAt + 2} x={stx(0)} y={560}>
        <Big size={54} color={C.amber}>
          ? WHICH MASK SPLITS THEM
        </Big>
      </Tag>
      <Sheen x={240} y={300} w={1560} h={480} at={xorAllAt + 30} until={dAt + 20} period={90} band={260} peak={0.08} feather />
      {/* d · the answer: x & −x, and the two groups */}
      <Tag at={dAt + 2} until={end} x={1060} y={246}>
        <Chip text={`B ✓ · x & −x = ${LOW} = 010`} color={C.mint} solid size={26} />
      </Tag>
      <RowLabel x={XG(3).x - 18} y={XG(3).y + 35} at={dAt + 6} until={end} mono size={28} color={C.mint}>
        x & −x
      </RowLabel>
      <BitRow g={XG(3)} color={C.mint} states={[{ at: dAt + 6, bits: "010" }]} until={end} stagger={2} fontSize={34} hl={[{ at: dAt + 8, cells: [1], color: C.mint, fill: 0.1 }]} />
      <ColumnBand g={XG(0)} keys={[{ at: dAt + 8, col: 1 }]} y1={XG(0).y - 20} y2={XG(3).y + 90} at={dAt + 8} until={end} color={C.mint} strength={0.12} />
      <Sheen x={XG(0).x - 30} y={XG(0).y - 24} w={300} h={XG(3).y + 96 - XG(0).y} at={dAt + 14} until={end} period={64} band={110} peak={0.14} vertical />
      <Sheen x={240} y={300} w={1000} h={170} at={dAt + 20} until={splitAt + 10} period={64} band={240} peak={0.13} feather />
      {(() => {
        const o = vis(f, dAt + 16, splitAt + 4, 10, 12);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            {N260.map((v, k) => {
              const w = waveAt(f, dAt + 16, k, 6, 16);
              if (w <= 0.01) return null;
              const col = inA(v) ? C.mint : C.violet;
              return <div key={k} style={{ position: "absolute", left: stx(k) - 6, top: 324, width: ST + 12, height: ST + 12, border: `4px solid ${alpha(col, 0.9 * w)}`, background: alpha(col, 0.14 * w), clipPath: cut(12), boxSizing: "border-box", boxShadow: `0 0 ${20 * w}px ${alpha(col, 0.5 * w)}` }} />;
            })}
          </div>
        );
      })()}
      <RowLabel x={XG(0).x - 64} y={XG(0).y + 35} at={hasAt} until={end} size={20} color={C.mint}>
        HAS IT
      </RowLabel>
      <RowLabel x={XG(1).x - 64} y={XG(1).y + 35} at={hasAt + 14} until={end} size={20} color={C.violet}>
        DOESN&apos;T
      </RowLabel>
      <RowLabel x={laneX(0) - 26} y={LANE_A + ST / 2} at={splitAt + 10} until={end} size={22} color={C.mint}>
        v & 2
      </RowLabel>
      <RowLabel x={laneX(0) - 26} y={LANE_B + ST / 2} at={splitAt + 16} until={end} size={22} color={C.violet}>
        NOT
      </RowLabel>
      <Tag at={eachAt + 6} until={end} x={laneX(3) + 10} y={LANE_A + 28}>
        <Mono size={34} color={C.mint}>{`→ ${HAS.join(" ^ ")} = 3`}</Mono>
      </Tag>
      <Tag at={eachAt + 22} until={end} x={laneX(3) + 10} y={LANE_B + 28}>
        <Mono size={34} color={C.violet}>{`→ ${(V.not as number[]).join(" ^ ")} = 5`}</Mono>
      </Tag>
      <Tag at={leaveAt} until={end} x={laneX(0) - 120} y={LANE_B + ST + 40}>
        <Chip text="[3, 5] ✓ · TWO PASSES, O(1) SPACE" color={C.mint} solid size={24} />
      </Tag>
      <Tag at={leaveAt + 16} until={end} x={1810} y={880} right>
        <Label size={22}>IN PYTHON, x &amp; −x WORKS FOR NEGATIVE x TOO</Label>
      </Tag>
      <Sheen x={240} y={500} w={1000} h={340} at={eachAt + 30} until={end} period={90} band={240} peak={0.07} feather />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · COUNTING BITS — 338 (lap 2); 191's n & (n − 1) (cp3); dp over i >> 1 *
 * ======================================================================= */
const ET = 92; // example tiles
const etx = (k: number) => 150 + k * (ET + 20);
const G17: BitGeo = { x: 150, y: 700, cell: 52, gap: 6 };
const R6 = (row: number): BitGeo => ({ x: 330, y: [372, 512, 680][row], cell: 92, gap: 10 });
const LOOPG: BitGeo = { x: 1180, y: 470, cell: 82, gap: 10 };
const TX = (i: number) => 292 + i * 150; // the 0..8 table, one column per number
const DP_Y = 556;

/* @scene count */
export const Count: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const K = N.count;
  const TABLE = K.table as { i: number; bits: string; half: number; last: number; dp: number }[];
  const TRB = K.traceBits as string[];
  /* a */
  const aAt = T.s.a;
  const countAt = T.word("a", "Count the 1 bits of every number from zero to n");
  const hundredAt = T.word("a", "up to a hundred thousand.");
  const bitAt = T.word("a", "Bit by bit");
  const fitsAt = T.word("a", "It fits, but the follow-up wants one linear pass.");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const takeAt = T.word("b", "Take forty-four, one zero one one zero zero.");
  const subAt = T.word("b", "Subtracting one flips its lowest 1 bit and every zero below it.");
  const whatAt = T.word("b", "So what does forty-four and forty-three leave?");
  /* c */
  const cAt = T.s.c;
  const loopAt = T.word("c", "So a loop of n and n minus one runs once per 1 bit");
  const threeAt = T.word("c", "three rounds for forty-four");
  const notAt = T.word("c", "not one for every bit.");
  const cOut = T.s.d - 4;
  /* d */
  const dAt = T.s.d;
  const sixAt = T.word("d", "Six, one one zero, shifted right is three, one one");
  const sameAt = T.word("d", "the same bits without the last.");
  const countIAt = T.word("d", "So the count for i is the count for i shifted right, plus its last bit");
  const doneAt = T.word("d", "and that smaller count is already done.");
  const dOut = T.s.e - 4;
  /* e */
  const eAt = T.s.e;
  const sevenAt = T.word("e", "Step seven");
  const matchesAt = T.word("e", "it matches Python's own count.");
  const builtAt = T.word("e", "Python three point ten even has bit count built in.");
  const end = T.dur;
  const BL = K.lines;
  const rounds = [loopAt + 16, loopAt + 52, loopAt + 88];
  const fill = (i: number) => countIAt + 30 + i * 14;
  const term: TRow[] = [
    { at: sevenAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>{`n = ${K.n.toLocaleString("en-US")}`}</span> },
    { at: sevenAt + 24, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>dp[i] == bin(i).count(&quot;1&quot;) for every i?</span> },
    { at: matchesAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>{`${K.match.toLocaleString("en-US")} / ${K.match.toLocaleString("en-US")} ✓`}</span> },
  ];
  return (
    <>
      <LoopRing
        title="SOLVER'S LOOP · LAP 2"
        visited={[]}
        keys={[
          { at: countAt, step: 1 },
          { at: bitAt, step: 2 },
          { at: takeAt, step: 3 },
          { at: cAt, step: 4 },
          { at: doneAt, step: 5 },
          { at: eAt, step: 6 },
          { at: sevenAt, step: 7 },
        ]}
      />
      {/* ---------------- a: LC 338, the brute force ---------------- */}
      <Tag at={aAt + 2} until={aOut} x={150} y={262}>
        <div>
          <Label color={C.red} size={24}>
            SECOND LAP
          </Label>
          <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 16 }}>
            <Chip text={`LEETCODE 338 · ${PROBLEMS[338].title.toUpperCase()}`} color={C.red} size={28} />
            <Label size={22}>{`${PROBLEMS[338].difficulty.toUpperCase()} · ≈${PROBLEMS[338].rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Tag at={countAt} until={aOut} x={150} y={400}>
        <Label size={22}>n = 5: THE 1 BITS OF 0, 1, 2, 3, 4, 5</Label>
      </Tag>
      {(K.ex5 as number[]).map((c, k) => (
        <React.Fragment key={k}>
          <NumTile x={etx(k)} y={446} w={ET} h={ET} v={k} at={countAt + 6 + k * 4} until={aOut} float={3} />
          <NumTile x={etx(k)} y={560} w={ET} h={70} v={c} at={countAt + 26 + k * 5} until={aOut} color={alpha(C.mint, 0.7)} mono fontSize={32} float={3} />
        </React.Fragment>
      ))}
      <Tag at={hundredAt} until={aOut} x={900} y={470}>
        <Chip text="n ≤ 10⁵" color={C.cyan} size={30} />
      </Tag>
      <Tag at={bitAt} until={aOut} x={150} y={656}>
        <Label size={22}>{`BIT BY BIT: 10⁵ HAS ${K.bitLen} BITS`}</Label>
      </Tag>
      <BitRow g={G17} states={[{ at: bitAt + 2, bits: K.n17 }]} until={aOut} stagger={1} fontSize={26} />
      <ColumnBand g={G17} keys={Array.from({ length: 49 }, (_, k) => ({ at: bitAt + 10 + k * 6, col: k % 32 <= 16 ? k % 32 : 32 - (k % 32) }))} y1={G17.y - 16} y2={G17.y + 68} at={bitAt + 10} until={aOut} dur={6} pad={6} strength={0.3} />
      <Readout x={150} y={790} w={1100} until={aOut} states={[{ at: bitAt + 30, text: <Mono size={26} color={C.text}>{`≤ 17 CHECKS EACH · ${K.bitByBit.toLocaleString("en-US")} IN ALL ≈ 0.16 s ✓ IT FITS`}</Mono> }]} />
      <Tag at={fitsAt + 30} until={aOut} x={150} y={852}>
        <Chip text="FOLLOW-UP: ONE LINEAR PASS · NO BUILT-IN" color={C.amber} solid size={26} />
      </Tag>
      <Sheen x={140} y={430} w={1000} h={220} at={countAt + 50} until={aOut} period={64} band={240} peak={0.12} feather />
      {(() => {
        const o = vis(f, countAt + 40, bitAt + 10, 10, 12);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            {(K.ex5 as number[]).map((_, k) => {
              const w = waveAt(f, countAt + 40, k, 6, 16);
              if (w <= 0.01) return null;
              return <div key={k} style={{ position: "absolute", left: etx(k) - 6, top: 440, width: ET + 12, height: 196, border: `4px solid ${alpha(C.mint, 0.85 * w)}`, background: alpha(C.mint, 0.1 * w), clipPath: cut(12), boxSizing: "border-box", boxShadow: `0 0 ${18 * w}px ${alpha(C.mint, 0.45 * w)}` }} />;
            })}
          </div>
        );
      })()}

      {/* ---------------- b, c: LC 191 on 44 (cp3) ---------------- */}
      <Tag at={bAt + 2} until={cOut} x={150} y={246}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text={`#191 · ${PROBLEMS[191].title.toUpperCase()}`} color={C.red} size={26} />
          <Label size={20}>{`ONE NUMBER FIRST · ${PROBLEMS[191].difficulty.toUpperCase()} · ≈${PROBLEMS[191].rating} EST.`}</Label>
        </div>
      </Tag>
      <RowLabel x={R6(0).x - 24} y={R6(0).y + 46} at={takeAt} until={cOut} mono size={34} color={C.text}>
        44
      </RowLabel>
      <BitRow g={R6(0)} states={[{ at: takeAt + 2, bits: K.b44 }]} until={cOut} stagger={4} fontSize={46} places={[32, 16, 8, 4, 2, 1]} placesAt={takeAt + 20} hl={[{ at: subAt + 30, until: cAt + 40, cells: K.flip as number[], color: C.amber, fill: 0.08 }]} />
      <ColumnBand g={R6(0)} keys={Array.from({ length: 12 }, (_, k) => ({ at: takeAt + 10 + k * 20, col: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1][k % 10] }))} y1={R6(0).y - 14} y2={R6(0).y + 120} at={takeAt + 8} until={subAt + 24} dur={18} pad={8} strength={0.13} />
      <RowLabel x={R6(1).x - 24} y={R6(1).y + 46} at={subAt} until={cOut} mono size={34} color={C.text}>
        43
      </RowLabel>
      <Tag at={subAt + 8} until={cOut} x={R6(1).x + 6 * 102 + 10} y={R6(1).y + 26}>
        <Mono size={28} color={C.muted}>
          = 44 − 1
        </Mono>
      </Tag>
      <BitRow g={R6(1)} states={[{ at: subAt + 4, bits: K.b44 }, { at: subAt + 30, bits: K.b43 }]} until={cOut} stagger={3} fontSize={46} hl={[{ at: subAt + 30, until: cAt + 40, cells: K.flip as number[], color: C.amber, fill: 0.12 }]} />
      <Bracket x1={R6(1).x + 3 * 102} x2={R6(1).x + 6 * 102 - 10} y={R6(1).y + 118} at={subAt + 40} until={cAt + 40} color={C.amber} label="FLIPPED" size={22} />
      <div style={{ position: "absolute", left: R6(0).x - 10, top: R6(2).y - 22, width: 620, height: 3, background: alpha(C.text, 0.35), opacity: vis(f, whatAt, cOut, 10, 10) }} />
      <RowLabel x={R6(2).x - 24} y={R6(2).y + 46} at={whatAt} until={cOut} mono size={30} color={C.mint}>
        44 &amp; 43
      </RowLabel>
      <BitRow g={R6(2)} color={C.mint} states={[{ at: whatAt + 2, bits: "??????" }, { at: cAt + 6, bits: K.and44 }]} until={cOut} stagger={2} fontSize={46} hl={[{ at: cAt + 8, until: loopAt + 10, cells: [3], color: C.red, fill: 0.14 }]} />
      <Tag at={whatAt + 8} until={cAt + 2} x={1000} y={698}>
        <Big size={54} color={C.amber}>
          ? WHAT&apos;S LEFT
        </Big>
      </Tag>
      <Sheen x={300} y={350} w={760} h={480} at={whatAt + 10} until={cAt + 20} period={84} band={220} peak={0.09} feather />
      {/* c · the answer, and the loop: once per 1 bit */}
      <Tag at={cAt + 2} until={cOut} x={1080} y={300}>
        <Chip text={`A ✓ · ${K.and44} = 40: THE LOWEST 1 BIT IS GONE`} color={C.mint} solid size={26} />
      </Tag>
      <Tag at={loopAt} until={cOut} x={LOOPG.x} y={404}>
        <Mono size={28} color={C.text}>
          while n: n &amp;= n - 1
        </Mono>
      </Tag>
      <BitRow
        g={LOOPG}
        color={C.cyan}
        states={[{ at: loopAt + 4, bits: TRB[0] }, ...rounds.map((r, k) => ({ at: r + 10, bits: TRB[k + 1] }))]}
        until={cOut}
        stagger={2}
        fontSize={40}
        hl={rounds.map((r, k) => ({ at: r, until: r + 22, cells: [TRB[k].lastIndexOf("1")], color: C.red, fill: 0.16 }))}
      />
      <Readout
        x={LOOPG.x}
        y={584}
        w={600}
        until={cOut}
        dur={6}
        dy={6}
        states={[{ at: loopAt + 4, k: 0 }, ...rounds.map((r, k) => ({ at: r + 10, k: k + 1 }))].map((s) => ({
          at: s.at,
          text: <Mono size={30} color={s.k === 3 ? C.mint : C.cyan}>{`ROUND ${s.k} · n = ${(K.trace as number[])[s.k]}`}</Mono>,
        }))}
      />
      <Tag at={threeAt + 6} until={cOut} x={LOOPG.x} y={664}>
        <Chip text="3 ROUNDS = 3 ONE BITS ✓" color={C.mint} solid size={26} />
      </Tag>
      <Tag at={notAt} until={cOut} x={LOOPG.x} y={740}>
        <Label size={22}>BIT BY BIT: 6 ROUNDS FOR 44, 31 FOR 2³¹ − 1</Label>
      </Tag>
      <Sheen x={1160} y={400} w={640} h={380} at={threeAt + 20} until={cOut} period={70} band={200} peak={0.08} feather />

      {/* ---------------- d: every number at once: dp over i >> 1 ---------------- */}
      <Tag at={dAt + 2} until={dOut} x={150} y={250}>
        <Label size={24} color={C.text}>
          SHIFT RIGHT: i &gt;&gt; 1 DROPS THE LAST BIT
        </Label>
      </Tag>
      {TABLE.map((r) => (
        <React.Fragment key={r.i}>
          <NumTile x={TX(r.i) - 46} y={318} w={92} h={92} v={r.i} at={dAt + 6 + r.i * 3} until={dOut} hl={r.i === 6 ? [{ at: sixAt, until: doneAt, color: C.amber, fill: 0.14 }] : r.i === 3 ? [{ at: sameAt, until: doneAt, color: C.amber, fill: 0.14 }] : []} />
          <Tag at={dAt + 10 + r.i * 3} until={dOut} x={TX(r.i)} y={428} center>
            <Mono size={28} color={C.muted}>
              {r.bits}
            </Mono>
          </Tag>
          <NumTile
            x={TX(r.i) - 40}
            y={DP_Y}
            w={80}
            h={74}
            v={r.i === 0 ? 0 : <span style={{ opacity: prog(f, fill(r.i), 8, SOFT) }}>{r.dp}</span>}
            at={dAt + 14 + r.i * 3}
            until={dOut}
            color={alpha(C.mint, 0.6)}
            mono
            fontSize={34}
            hl={[{ at: fill(r.i), until: fill(r.i) + 18, color: C.mint, fill: 0.2 }]}
          />
        </React.Fragment>
      ))}
      {(() => {
        const o = vis(f, dAt + 30, countIAt + 20, 10, 12);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            {TABLE.map((r) => {
              const w = waveAt(f, dAt + 30, r.i, 9, 14);
              if (w <= 0.01) return null;
              return <div key={r.i} style={{ position: "absolute", left: TX(r.i) - 56, top: 308, width: 112, height: 150, border: `4px solid ${alpha(C.cyan, 0.85 * w)}`, background: alpha(C.cyan, 0.1 * w), clipPath: cut(12), boxSizing: "border-box", boxShadow: `0 0 ${18 * w}px ${alpha(C.cyan, 0.45 * w)}` }} />;
            })}
          </div>
        );
      })()}
      <RowLabel x={TX(0) - 66} y={318 + 46} at={dAt + 6} until={dOut} size={22}>
        i
      </RowLabel>
      <RowLabel x={TX(0) - 66} y={DP_Y + 37} at={dAt + 14} until={dOut} size={22} color={C.mint}>
        dp
      </RowLabel>
      {TABLE.filter((r) => r.i > 0).map((r) => (
        <Arc key={r.i} a={[TX(r.i), DP_Y + 82]} b={[TX(r.half), DP_Y + 82]} at={fill(r.i) - 6} until={dOut} color={alpha(C.cyan, 0.8)} lift={-(26 + 20 * (r.i - r.half))} width={3} />
      ))}
      {/* 6 = 110 shifted right is 3 = 11 */}
      <Tag at={sixAt} until={dOut} x={1640} y={300}>
        <Label size={22} color={C.amber}>
          6 &gt;&gt; 1
        </Label>
      </Tag>
      <BitRow g={{ x: 1560, y: 344, cell: 66, gap: 8 }} color={C.amber} states={[{ at: sixAt + 2, bits: "110" }]} until={dOut} stagger={2} fontSize={32} />
      <BitRow g={{ x: 1560, y: 454, cell: 66, gap: 8 }} color={C.amber} states={[{ at: sixAt + 18, bits: "110" }]} shift={[{ at: sixAt + 30, v: 1 }]} shiftDur={24} clip={[0, 2]} until={dOut} stagger={2} fontSize={32} />
      <Tag at={sameAt} until={dOut} x={1560} y={540}>
        <Mono size={26} color={C.amber}>
          = 11 = 3
        </Mono>
      </Tag>
      <Tag at={countIAt} until={dOut} x={1040} y={250}>
        <Chip text="dp[i] = dp[i >> 1] + (i & 1)" color={C.mint} solid size={28} />
      </Tag>
      <Readout x={150} y={850} w={1100} until={dOut} states={[{ at: doneAt + 4, text: <Label size={24} color={C.cyan}>i &gt;&gt; 1 IS SMALLER, SO IT IS ALREADY DONE: ONE PASS, O(n)</Label> }]} />
      <Sheen x={200} y={300} w={1400} h={340} at={dAt + 20} until={dOut} period={64} band={280} peak={0.12} feather />

      {/* ---------------- e: bits.py, step 7 ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.bits.w}
        fontSize={N.widths.bits.fs}
        title="bits.py"
        code={K.code}
        appearAt={eAt + 2}
        keys={[
          { at: eAt + 2, reveal: 5 },
          { at: eAt + 24, hl: [BL.rec], color: C.mint, tag: "DROP THE LAST BIT, ADD IT BACK" },
          { at: sevenAt, hl: [BL.loop, BL.rec], color: C.cyan, tag: "O(n), ONE PASS" },
          { at: builtAt, hl: [BL.rec], color: C.amber, tag: "NO BUILT-IN" },
        ]}
      />
      <Terminal x={1120} y={300} w={680} h={230} title="RUN · dp vs bin(i).count" at={sevenAt} until={end} rows={term} lineH={40} />
      <Tag at={builtAt + 4} until={end} x={1120} y={546}>
        <Chip text="n.bit_count() · PYTHON 3.10+" color={C.amber} size={26} />
      </Tag>
      <Tag at={builtAt + 20} until={end} x={1120} y={604}>
        <Label size={22}>THE FOLLOW-UP ASKS YOU TO BUILD IT YOURSELF</Label>
      </Tag>
      <Tag at={eAt + 30} until={end} x={150} y={604}>
        <Label size={22}>ONE PASS: THE COUNTS OF 0 … 31, EACH FROM i &gt;&gt; 1</Label>
      </Tag>
      {(K.dp32 as number[]).map((c, i) => {
        const x = 150 + (i % 16) * 102;
        const y = 652 + Math.floor(i / 16) * 112;
        const t0 = eAt + 40 + i * 4;
        const o = vis(f, t0, end, 10, 10);
        if (o <= 0) return null;
        const w = waveAt(f, eAt + 40 + 32 * 4 + 10, i, 32, 6);
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 88, height: 92, opacity: o }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `2px solid ${alpha(C.mint, 0.35 + 0.5 * w)}`, clipPath: cut(8), boxSizing: "border-box", boxShadow: w > 0.05 ? `0 0 ${14 * w}px ${alpha(C.mint, 0.35 * w)}` : undefined }} />
            <div style={{ position: "absolute", left: 0, width: 88, top: 8, textAlign: "center", ...MONO, fontWeight: 500, fontSize: 20, color: C.muted }}>{i}</div>
            <div style={{ position: "absolute", left: 0, width: 88, top: 38, textAlign: "center", ...MONO, fontSize: 36, color: C.mint, opacity: prog(f, t0 + 6, 8, SOFT) }}>{c}</div>
          </div>
        );
      })}
      <Sheen x={1120} y={300} w={680} h={230} at={matchesAt + 6} until={end} period={70} band={200} peak={0.1} />
      <Sheen x={110} y={250} w={980} h={330} at={builtAt} until={end} period={100} band={240} peak={0.06} feather />
    </>
  );
};
/* @end */
