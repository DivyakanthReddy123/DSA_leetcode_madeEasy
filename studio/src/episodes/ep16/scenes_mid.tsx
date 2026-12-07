import React from "react";
import { C } from "../../theme";
import { alpha, EASE_IN_OUT, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { Chip } from "../../components/Frame";
import { Big, HEAD, Label, LoopRing, MONO, SOFT, Tag } from "./kit";
import { Column, LogBars, Mono, ProblemTag, Readout, Sheen, sup } from "./parts";
import { Cell, CellArrow, CellFx, CellPulse, DPTable, HeaderFx, key, Links, LinkSpec, Quad, QuadState, ValEv, WordGeo, WordTiles } from "./table";
import { A, B, COLS, DP, FILL, fullVals, ROWS, TG } from "./geo";
// every number, table, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 04 · PROVE IT — mismatch: one last letter is unused; match: some         *
 * longest answer pairs them (cp2); the cost                                 *
 * ======================================================================= */
const PT: WordGeo = { x: 200, y: 404, size: 92, gap: 16 };
const PB: WordGeo = { x: 200, y: 640, size: 92, gap: 16 };
const XT: WordGeo = { x: 1250, y: 420, size: 104, gap: 18 };
const XB: WordGeo = { x: 1250, y: 680, size: 104, gap: 18 };

/** one line of the proof: a mark and a sentence, easing in */
const ProofLine: React.FC<{ at: number; mark: string; color: string; children: React.ReactNode }> = ({ at, mark, color, children }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 10, SOFT);
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 16, opacity: t, translate: `${(1 - t) * 14}px 0px`, whiteSpace: "nowrap" }}>
      <span style={{ ...MONO, fontSize: 30, color, width: 30 }}>{mark}</span>
      <span style={{ ...HEAD, fontSize: 28, letterSpacing: 3, color: C.text }}>{children}</span>
    </div>
  );
};

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  /* a: mismatch */
  const differAt = T.word("a", "When the last letters differ");
  const takeAt = T.word("a", "Take a longest common subsequence.");
  const usedAt = T.word("a", "If it used both last letters");
  const pairedAt = T.word("a", "they'd have to be paired with each other");
  const diffAt = T.word("a", "but they're different.");
  const unusedAt = T.word("a", "So at least one is unused");
  const dropAt = T.word("a", "and dropping it loses nothing.");
  const aOut = T.s.b - 4;
  const PAL = P.palign as number[][];
  /* b: match */
  const matchAt = T.s.b;
  const safeAt = T.word("b", "adding one to the diagonal is safe");
  const whyAt = T.word("b", "Why?");
  /* c: the exchange */
  const cAt = T.s.c;
  const anyAt = T.word("c", "Take any longest answer.");
  const neitherAt = T.word("c", "If it uses neither letter");
  const earlierAt = T.word("c", "If it pairs one of them with an earlier copy");
  const repairAt = T.word("c", "re-pair it with the last one");
  const sameAt = T.word("c", "same length, still in order.");
  const notEveryAt = T.word("c", "Not every longest answer pairs them");
  const oneAt = T.word("c", "but one always does.");
  const cOut = T.s.d - 4;
  /* d: the cost */
  const dAt = T.s.d;
  const eachAt = T.word("d", "Each cell costs one comparison.");
  const wholeAt = T.word("d", "So the whole table takes n times m steps");
  const millionAt = T.word("d", "a million when both strings have a thousand letters");
  const tenthAt = T.word("d", "about a tenth of a second.");
  const end = T.dur;
  const sweep: CellPulse[] = FILL.map((c, k) => ({ at: dAt + 14 + k * 3, cells: [[c.i, c.j] as Cell], color: C.mint, dur: 6 }));
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4]} keys={[{ at: T.s.a, step: 5 }]} />
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={2}
        until={T.cp.cp2 + 150}
        headersAt={0}
        emptyAt={0}
        indexAt={0}
        stagger={0}
        vals={fullVals(0)}
        fx={[
          { at: differAt, until: aOut, cells: [[3, 3]], color: C.red, width: 4 },
          { at: dropAt, until: aOut, cells: [[3, 2]], color: C.mint, width: 5, fill: 0.2 },
          { at: matchAt, cells: [[5, 5]], color: C.red, width: 5 },
          { at: matchAt + 10, cells: [[4, 4]], color: C.mint, width: 5, fill: 0.2 },
        ]}
        headerFx={[
          { at: differAt, until: aOut, rows: [1, 2, 3], cols: [1, 2, 3], color: C.amber },
          { at: matchAt, rows: [5], cols: [5], color: C.mint },
        ]}
        arrows={[
          { from: [3, 2], to: [3, 3], at: dropAt + 6, until: aOut, color: C.mint, width: 6, travel: true },
          { from: [4, 4], to: [5, 5], at: safeAt, color: C.mint, width: 6, travel: true },
        ]}
      />

      <Sheen x={TG.x - 110} y={TG.y - 100} w={6 * (TG.cell + TG.gap) + 120} h={6 * (TG.cell + TG.gap) + 110} at={takeAt} until={aOut} period={70} band={210} peak={0.13} />
      {/* ---------------- a: when the last letters differ ---------------- */}
      <Tag at={differAt} until={aOut} x={120} y={286}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text="CLAIM" color={C.red} solid size={22} />
          <Label size={24} color={C.text}>
            LAST LETTERS DIFFER → max(↑, ←) LOSES NOTHING
          </Label>
        </div>
      </Tag>
      <WordTiles
        word={P.pa}
        w={PT}
        at={takeAt - 10}
        until={aOut}
        fx={[
          { at: takeAt + 4, idx: PAL.map((p) => p[0]), color: C.mint },
          { at: usedAt, idx: [P.pa.length - 1], color: C.amber },
        ]}
      />
      <WordTiles
        word={P.pb}
        w={PB}
        at={takeAt - 6}
        until={aOut}
        fx={[
          { at: takeAt + 4, idx: PAL.map((p) => p[1]), color: C.mint },
          { at: usedAt, until: unusedAt, idx: [P.pb.length - 1], color: C.amber },
        ]}
        dim={[{ at: unusedAt, idx: [P.pb.length - 1], amount: 0.55 }]}
        gone={[{ at: dropAt + 8, idx: [P.pb.length - 1], dur: 14 }]}
        marks={[{ at: unusedAt + 4, until: dropAt + 8, idx: P.pb.length - 1, text: "UNUSED", color: C.amber, below: true }]}
      />
      <Links
        top={PT}
        bot={PB}
        links={[
          ...PAL.map(([p, q], k) => ({ a: p, b: q, at: takeAt + 4 + k * 8, until: aOut, color: C.mint, travel: true }) as LinkSpec),
          { a: P.pa.length - 1, b: P.pb.length - 1, at: pairedAt, until: unusedAt, color: C.red, dashed: true, cross: diffAt + 2 },
        ]}
      />
      <Readout x={600} y={420} w={480} until={aOut} states={[{ at: takeAt + 14, text: <Mono size={26} color={C.mint}>A LONGEST ANSWER: b e</Mono> }]} />
      <Readout x={600} y={476} w={480} until={aOut} states={[{ at: pairedAt, text: <Label size={22} color={C.amber}>BOTH USED → PAIRED TOGETHER</Label> }]} />
      <Readout x={600} y={530} w={480} until={aOut} states={[{ at: diffAt + 4, text: <Mono size={26} color={C.red}>e ≠ a ✗ IMPOSSIBLE</Mono> }]} />
      <Readout x={600} y={640} w={480} until={aOut} states={[{ at: unusedAt + 6, text: <Mono size={26} color={C.amber}>a IS UNUSED</Mono> }]} />
      <Readout x={600} y={700} w={460} until={aOut} states={[{ at: dropAt + 10, text: <Mono size={26} color={C.mint}>b r e · b e: STILL 2 ✓</Mono> }]} />
      <Readout x={600} y={752} w={460} until={aOut} states={[{ at: dropAt + 20, text: <Label size={22} color={C.mint}>= THE LEFT CELL (←)</Label> }]} />
      <Tag at={pairedAt + 10} until={unusedAt} x={200} y={830}>
        <Label size={20} color={C.muted}>
          LINKS NEVER CROSS: A LAST LETTER CAN ONLY BE IN THE LAST LINK
        </Label>
      </Tag>

      {/* ---------------- b: when they match ---------------- */}
      <Tag at={matchAt + 4} until={T.cp.cp2 + 150} x={120} y={300}>
        <Label size={26} color={C.mint}>
          BOTH WORDS END IN d
        </Label>
      </Tag>
      <Column x={120} y={360} w={900} at={matchAt + 12} until={T.cp.cp2 + 150}>
        <Mono size={32}>{`dp[5][5] = 1 + dp[4][4] = 1 + ${DP[4][4]} = ${DP[5][5]}`}</Mono>
      </Column>
      <Column x={600} y={470} w={300} at={whyAt} until={T.cp.cp2 + 150}>
        <Big size={160} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={safeAt} until={T.cp.cp2 + 150} x={120} y={540}>
        <Label size={26} color={C.amber}>
          WHY IS ↖ + 1 SAFE?
        </Label>
      </Tag>

      {/* ---------------- c: the exchange ---------------- */}
      <Tag at={cAt} until={cOut} x={120} y={286}>
        <Chip text="A ✓ · SOME LONGEST ANSWER PAIRS THEM" color={C.mint} solid size={26} />
      </Tag>
      <Column x={120} y={390} w={960} at={neitherAt} until={cOut}>
        <ProofLine at={neitherAt} mark="✗" color={C.red}>
          USES NEITHER? ADD THE PAIR → LONGER: IMPOSSIBLE
        </ProofLine>
        <div style={{ height: 30 }} />
        <ProofLine at={earlierAt} mark="↻" color={C.amber}>
          PAIRED WITH AN EARLIER COPY? RE-PAIR IT
        </ProofLine>
        <div style={{ height: 30 }} />
        <ProofLine at={sameAt} mark="✓" color={C.mint}>
          SAME LENGTH · STILL IN ORDER
        </ProofLine>
        <div style={{ height: 30 }} />
        <ProofLine at={notEveryAt} mark="✗" color={C.red}>
          NOT EVERY LONGEST ANSWER PAIRS THEM
        </ProofLine>
        <div style={{ height: 18 }} />
        <ProofLine at={oneAt} mark="✓" color={C.mint}>
          BUT ONE ALWAYS DOES → ↖ + 1 IS SAFE
        </ProofLine>
      </Column>
      <Tag at={anyAt - 6} until={cOut} x={1150} y={448}>
        <span style={{ ...MONO, fontSize: 26, color: C.cyan }}>{P.ca}</span>
      </Tag>
      <Tag at={anyAt - 2} until={cOut} x={1130} y={708}>
        <span style={{ ...MONO, fontSize: 26, color: C.cyan }}>{P.cb}</span>
      </Tag>
      <WordTiles word={P.ca} w={XT} at={anyAt - 6} until={cOut} fx={[{ at: anyAt + 16, idx: [P.ca.length - 1], color: C.amber }]} />
      <WordTiles word={P.cb} w={XB} at={anyAt - 2} until={cOut} fx={[{ at: anyAt + 16, idx: [P.cb.length - 1], color: C.amber }]} marks={[{ at: earlierAt + 4, until: repairAt, idx: 1, text: "AN EARLIER d", color: C.amber, below: true }]} />
      <Links
        top={XT}
        bot={XB}
        links={[
          { a: 0, b: 0, at: anyAt + 2, until: cOut, color: C.mint, travel: true },
          { a: 1, b: 1, at: anyAt + 10, until: repairAt + 18, color: C.amber, slide: { at: repairAt, dur: 18, b: 2 } },
          { a: 1, b: 2, at: repairAt + 16, until: cOut, color: C.mint, travel: true },
          { a: 1, b: 1, at: notEveryAt + 4, until: cOut, color: alpha(C.amber, 0.75), dashed: true, width: 3 },
        ]}
      />
      <Tag at={anyAt + 18} until={cOut} x={1250} y={330}>
        <Label size={22} color={C.mint}>
          A LONGEST ANSWER: a d (2)
        </Label>
      </Tag>
      <Tag at={sameAt} until={cOut} x={1250} y={830}>
        <Label size={22} color={C.mint}>
          STILL a d · STILL 2 · STILL IN ORDER ✓
        </Label>
      </Tag>
      <Tag at={notEveryAt + 8} until={cOut} x={1636} y={588}>
        <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3 }}>
          <div style={{ color: C.amber }}>- - EVERY ✗</div>
          <div style={{ color: C.mint, marginTop: 8 }}>—— SOME ✓</div>
        </div>
      </Tag>

      {/* ---------------- d: the cost ---------------- */}
      <DPTable g={TG} rowLabels={ROWS} colLabels={COLS} at={dAt} headersAt={dAt} emptyAt={dAt} indexAt={dAt} stagger={1} vals={fullVals(dAt + 4)} pulses={sweep} />
      <Tag at={eachAt} until={end} x={150} y={300}>
        <Label size={26} color={C.mint}>
          ONE CELL = ONE COMPARISON
        </Label>
      </Tag>
      <LogBars
        x={150}
        y={400}
        w={760}
        lo={0}
        hi={12}
        rowH={140}
        until={end}
        bars={[
          { at: wholeAt, label: "THE TABLE · n × m", v: P.cells, color: C.mint, note: `10${sup(6)} STEPS ≈ ${P.sec} s ✓` },
          { at: millionAt + 20, label: "BRUTE FORCE · 2ⁿ × m", v: 1e13, color: C.red, note: `2¹⁰⁰⁰ × 1,000 ≈ 10${sup(P.steps1000exp)} STEPS ✗`, over: true },
        ]}
      />
      <Tag at={tenthAt} until={end} x={150} y={720}>
        <Big size={54} color={C.mint}>
          ≈ A TENTH OF A SECOND
        </Big>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · TEMPLATE & VARIANTS — lcs.py, Edit Distance (cp3), counting (115),  *
 * yes/no (97), contiguous runs (718)                                        *
 * ======================================================================= */
const BW: WordGeo = { x: 160, y: 660, size: 80, gap: 12 }; // bread -> bead -> beard
const BANT: WordGeo = { x: 1290, y: 420, size: 84, gap: 14 }; // ban
const BANB: WordGeo = { x: 1150, y: 640, size: 84, gap: 14 }; // banana
const IS1: WordGeo = { x: 1290, y: 330, size: 84, gap: 14 };
const IS3: WordGeo = { x: 1290, y: 520, size: 84, gap: 14 };
const IS2: WordGeo = { x: 1290, y: 710, size: 84, gap: 14 };

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  const TL = TP.lines;
  /* a: lcs.py */
  const codeAt = T.s.a + 2;
  const zerosAt = T.word("a", "Make the table one row and one column bigger, all zeros.");
  const rowAt = T.word("a", "Fill it row by row");
  const matchAt = T.word("a", "a match takes the diagonal plus one");
  const missAt = T.word("a", "a mismatch takes the better of up and left.");
  const cornerAt = T.word("a", "Return the bottom-right corner.");
  /* b: edit distance */
  const bAt = T.s.b;
  const movesAt = T.word("b", "Inserting, deleting or replacing a letter costs one each");
  const freeAt = T.word("b", "and a match is free.");
  const baseAt = T.word("b", "The first row and column count up");
  const emptyAt = T.word("b", "an empty prefix needs one insert or delete per letter.");
  const howAt = T.word("b", "How many edits turn bread into beard?");
  /* c: the answer, then counting */
  const cAt = T.s.c;
  const deleteAt = T.word("c", "Delete the r");
  const insertAt = T.word("c", "then insert it after the a.");
  const moveAt = T.word("c", "Moving a letter isn't one edit");
  const distinctAt = T.word("c", "Distinct Subsequences counts instead.");
  const useAt = T.word("c", "When the letters match, use this letter or skip it");
  const sumAt = T.word("c", "so add the diagonal and the cell above.");
  /* d: yes/no, contiguous */
  const dAt = T.s.d;
  const nextAt = T.word("d", "the third string's next letter comes from the first string");
  const aboveAt = T.word("d", "from the cell above");
  const leftAt = T.word("d", "or from the second, from the left.");
  const contigAt = T.word("d", "And when the shared part must be contiguous");
  const resetAt = T.word("d", "a mismatch resets the cell to zero");
  const biggestAt = T.word("d", "and the answer is the biggest cell anywhere.");
  const end = T.dur;
  const ED = TP.ed as number[][];
  const RUNS = TP.runs as number[][];
  const PITCH = BW.size + BW.gap;
  // the table's values over the scene: LCS -> blank -> edit distance (base, then the fill) -> hidden -> runs
  const vals: Record<string, ValEv[]> = {};
  const edFill0 = cAt + 4;
  const ED_STEP = 5;
  for (let i = 0; i <= 5; i++)
    for (let j = 0; j <= 5; j++) {
      const evs: ValEv[] = [{ at: 0, v: DP[i][j], color: i === 0 || j === 0 ? C.dim : undefined }];
      const base = i === 0 || j === 0;
      evs.push({ at: bAt + 6 + (i + j) * 2, v: null });
      if (base) evs.push({ at: baseAt + (i + j) * 4, v: ED[i][j], color: C.amber });
      else {
        if (i === 5 && j === 5) evs.push({ at: howAt + 4, v: "?", color: C.amber });
        const k = (i - 1) * 5 + (j - 1);
        evs.push({ at: edFill0 + k * ED_STEP, v: ED[i][j], color: A[i - 1] === B[j - 1] ? C.mint : C.text });
      }
      evs.push({ at: contigAt + 6 + (i + j) * 3, v: RUNS[i][j], color: RUNS[i][j] === 0 ? C.dim : C.mint });
      vals[key(i, j)] = evs;
    }
  const edLast = edFill0 + 24 * ED_STEP;
  // row by row: a wave of pulses runs through the cells in fill order (no cursor jumping back at each row's end)
  const sweepPulses: CellPulse[] = FILL.map((c, k) => ({ at: rowAt + 4 + k * 7, cells: [[c.i, c.j] as Cell], color: C.mint, dur: 8 }));
  const edPulses: CellPulse[] = FILL.map((c, k) => ({ at: edFill0 + k * ED_STEP - 2, cells: [[c.i, c.j] as Cell], color: C.amber, dur: 4 }));
  const runZeros: Cell[] = FILL.filter((c) => RUNS[c.i][c.j] === 0).map((c) => [c.i, c.j] as Cell);
  const tableHidden = { at: distinctAt, until: contigAt };
  // the neighbour diagram, one state per problem
  const quadStates: QuadState[] = [
    { at: bAt, cell: "LCS", arrows: { diag: { color: C.mint, label: "+ 1 · MATCH" }, up: { color: C.amber, label: "max" }, left: { color: C.amber, label: "max" } } },
    { at: movesAt, cell: "1+min", cellColor: C.amber, arrows: { diag: { color: C.amber, label: "REPLACE + 1" }, up: { color: C.amber, label: "DELETE + 1" }, left: { color: C.amber, label: "INSERT + 1" } } },
    { at: freeAt, cell: "1+min", cellColor: C.amber, note: "MATCH: ↖ + 0", noteColor: C.mint, arrows: { diag: { color: C.amber, label: "REPLACE + 1" }, up: { color: C.amber, label: "DELETE + 1" }, left: { color: C.amber, label: "INSERT + 1" } } },
    { at: distinctAt, cell: "SUM", cellColor: C.mint, note: "MISMATCH: ↑ ONLY", noteColor: C.amber, arrows: { diag: { color: C.mint, label: "+ USE IT" }, up: { color: C.amber, label: "+ SKIP IT" } } },
    { at: dAt, cell: "T/F", cellColor: C.cyan, arrows: { up: { color: C.mint, label: "IF s1's LETTER FITS" }, left: { color: C.cyan, label: "IF s2's LETTER FITS" } } },
    { at: contigAt, cell: "RUN", cellColor: C.mint, note: "0 ON A MISMATCH", noteColor: C.red, arrows: { diag: { color: C.mint, label: "+ 1 · MATCH" } } },
  ];
  const IN = TP.inter as { s1: string; s2: string; s3: string; steps: { from: string; k: number; cell: number[] }[] };
  const inAt = [nextAt + 10, aboveAt + 4, leftAt - 2, leftAt + 16];
  const s1Links: LinkSpec[] = [];
  const s2Links: LinkSpec[] = [];
  IN.steps.forEach((s, k) => {
    if (s.from === "s1") s1Links.push({ a: s.k, b: k, at: inAt[k], until: contigAt, color: C.mint, travel: true });
    else s2Links.push({ a: k, b: s.k, at: inAt[k], until: contigAt, color: C.cyan, travel: true });
  });
  const WAYS = TP.ways as number[][];
  const wayAt = (w: number) => useAt + 6 + w * 40;
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- the table (right) ---------------- */}
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={2}
        until={tableHidden.at}
        headersAt={0}
        emptyAt={0}
        indexAt={0}
        stagger={0}
        vals={vals}
        pulses={[...sweepPulses, ...edPulses]}
        fx={[
          { at: cornerAt, until: bAt + 4, cells: [[5, 5]], color: C.mint, fill: 0.22, width: 6 },
          { at: howAt, until: edLast + 2, cells: [[5, 5]], color: C.amber, width: 5 },
          { at: edLast + 2, cells: [[5, 5]], color: C.mint, fill: 0.22, width: 6 },
        ]}
        headerFx={[{ at: baseAt, until: cAt, rows: [0], cols: [0], color: C.amber }]}
      />
      {/* the edit table waits for its answer: a sheen keeps crossing it until the question */}
      <Sheen x={TG.x - 110} y={TG.y - 100} w={6 * (TG.cell + TG.gap) + 120} h={6 * (TG.cell + TG.gap) + 110} at={baseAt} until={T.cp.cp3} period={70} band={210} peak={0.13} />
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={contigAt}
        headersAt={contigAt}
        emptyAt={contigAt}
        indexAt={contigAt}
        stagger={1}
        vals={Object.fromEntries(Object.entries(vals).map(([k_, evs]) => [k_, evs.filter((e) => e.at >= contigAt)]))}
        fx={[
          { at: resetAt, until: resetAt + 40, cells: runZeros, color: C.red, fill: 0.1 },
          { at: biggestAt, cells: [[TP.rcell[0], TP.rcell[1]]], color: C.mint, fill: 0.25, width: 6 },
          { at: biggestAt + 20, cells: [[5, 5]], color: C.amber, width: 4 },
        ]}
        headerFx={[{ at: biggestAt, rows: [3, 4], cols: [2, 3], color: C.mint }]}
      />
      <Readout
        x={1196}
        y={912}
        w={600}
        until={end}
        states={[
          { at: bAt + 10, text: <Label size={22} color={C.amber}>EDIT DISTANCE · bread → beard</Label> },
          { at: edLast + 4, text: <Label size={22} color={C.mint}>{`bread → beard = ${TP.edv} EDITS ✓ (B)`}</Label> },
          { at: distinctAt, text: <div /> },
          { at: biggestAt + 6, text: <Label size={22} color={C.mint}>{`LARGEST CELL: e a = ${TP.rmax} · NOT THE CORNER`}</Label> },
        ]}
      />

      {/* ---------------- a: lcs.py ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.template.w}
        fontSize={N.widths.template.fs}
        title="lcs.py"
        code={TP.code}
        appearAt={codeAt}
        disappearAt={bAt + 2}
        keys={[
          { at: codeAt, reveal: 10 },
          { at: zerosAt, hl: [TL.sizes, TL.table], color: C.amber, tag: "(n + 1) × (m + 1) ZEROS" },
          { at: rowAt, hl: [TL.rows, TL.cols], color: C.amber, tag: "ROW BY ROW" },
          { at: matchAt, hl: TL.match, color: C.mint, tag: "MATCH: ↖ + 1" },
          { at: missAt, hl: TL.miss, color: C.amber, tag: "MISMATCH: max(↑, ←)" },
          { at: cornerAt, hl: [TL.answer], color: C.mint, tag: "THE CORNER" },
        ]}
      />
      <Quad
        x={420}
        y={712}
        cell={60}
        gap={40}
        at={matchAt}
        until={bAt + 2}
        states={[
          { at: matchAt, cell: "", arrows: { diag: { color: C.mint, label: "+ 1 · MATCH" } } },
          { at: missAt, cell: "", arrows: { diag: { color: C.mint, label: "+ 1 · MATCH" }, up: { color: C.amber, label: "max · MISMATCH" }, left: { color: C.amber, label: "max" } } },
        ]}
      />

      {/* ---------------- b, c, d: one table, one change ---------------- */}
      <ProblemTag id={72} x={120} y={270} at={bAt + 4} until={distinctAt} />
      <ProblemTag id={115} x={120} y={270} at={distinctAt + 2} until={dAt} />
      <ProblemTag id={97} x={120} y={270} at={dAt + 2} until={contigAt} />
      <ProblemTag id={718} x={120} y={270} at={contigAt + 2} until={end} />
      <Quad x={420} y={370} cell={84} gap={54} at={bAt + 4} until={end} states={quadStates} />
      <Readout
        x={120}
        y={680}
        w={900}
        until={deleteAt - 4}
        states={[
          { at: movesAt + 10, text: <Mono size={28} color={C.amber}>MISMATCH: 1 + min(↖, ↑, ←)</Mono> },
        ]}
      />
      <Readout x={120} y={736} w={900} until={deleteAt - 4} states={[{ at: freeAt, text: <Mono size={28} color={C.mint}>MATCH: ↖ · FREE</Mono> }]} />
      <Readout x={120} y={792} w={900} until={deleteAt - 4} states={[{ at: baseAt, text: <Mono size={28}>ROW 0 · COLUMN 0: 0 1 2 3 4 5</Mono> }]} />
      <Tag at={emptyAt} until={deleteAt - 4} x={120} y={848}>
        <Label size={22}>AN EMPTY PREFIX: ONE INSERT OR DELETE PER LETTER</Label>
      </Tag>
      <Column x={970} y={430} w={200} at={howAt + 2} until={deleteAt - 4}>
        <div style={{ position: "relative", height: 150 }}>
          <div style={{ position: "absolute", left: 0, top: 0, opacity: 1 - prog(f, cAt, 8, EASE_IN_OUT) }}>
            <Big size={150} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
              ?
            </Big>
          </div>
          <div style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, cAt, 10, SOFT), translate: `0px ${(1 - prog(f, cAt, 10, SOFT)) * 14}px` }}>
            <Big size={150} color={C.mint}>
              {TP.edv}
            </Big>
          </div>
        </div>
        <div style={{ opacity: prog(f, cAt + 6, 10, SOFT) }}>
          <Label size={26} color={C.mint}>
            B ✓
          </Label>
        </div>
      </Column>
      {/* c: delete the r, insert it after the a */}
      <WordTiles
        word={A}
        w={BW}
        at={deleteAt - 6}
        until={distinctAt}
        fx={[{ at: deleteAt, idx: [1], color: C.red }]}
        moves={[
          { at: deleteAt + 4, idx: 1, dx: 0, dy: -70 },
          { at: deleteAt + 18, idx: 2, dx: -PITCH, dy: 0 },
          { at: deleteAt + 18, idx: 3, dx: -PITCH, dy: 0 },
          { at: deleteAt + 18, idx: 4, dx: -PITCH, dy: 0 },
          { at: insertAt, idx: 4, dx: 0, dy: 0 },
        ]}
        gone={[{ at: deleteAt + 6, idx: [1], dur: 12 }]}
      />
      <WordTiles word="r" w={{ ...BW, x: BW.x + 3 * PITCH }} at={insertAt + 10} until={distinctAt} fx={[{ at: insertAt + 10, idx: [0], color: C.mint }]} />
      <Readout x={620} y={676} w={420} until={distinctAt} states={[{ at: deleteAt + 20, text: <Mono size={28} color={C.red}>− r → bead</Mono> }, { at: insertAt + 18, text: <Mono size={28} color={C.mint}>+ r → beard ✓</Mono> }]} />
      <Readout
        x={120}
        y={800}
        w={900}
        until={distinctAt}
        states={[{ at: moveAt, text: <Mono size={26} color={C.text}>{`A MOVE = DELETE + INSERT = 2 · ${TP.ham} REPLACES = ${TP.ham}`}</Mono> }]}
      />
      {/* c: ban in banana */}
      <Readout
        x={120}
        y={680}
        w={900}
        until={dAt}
        states={[{ at: useAt, text: <Mono size={28} color={C.mint}>MATCH: ↖ + ↑ (USE IT, OR SKIP IT)</Mono> }]}
      />
      <Readout x={120} y={736} w={900} until={dAt} states={[{ at: useAt + 16, text: <Mono size={28} color={C.amber}>MISMATCH: ↑ (SKIP IT)</Mono> }]} />
      <Readout x={120} y={792} w={900} until={dAt} states={[{ at: sumAt, text: <Mono size={28}>COLUMN 0 = 1: THE EMPTY t, ONCE</Mono> }]} />
      <Tag at={distinctAt + 6} until={dAt} x={1150} y={330}>
        <Label size={22} color={C.mint}>
          HOW MANY WAYS IS "{TP.ct}" INSIDE "{TP.cs}"?
        </Label>
      </Tag>
      <WordTiles word={TP.ct} w={BANT} at={distinctAt + 8} until={dAt} fx={[{ at: wayAt(0), idx: [0, 1, 2], color: C.mint }]} />
      <WordTiles
        word={TP.cs}
        w={BANB}
        at={distinctAt + 12}
        until={dAt}
        fx={WAYS.map((w, k) => ({ at: wayAt(k), until: k < WAYS.length - 1 ? wayAt(k + 1) : undefined, idx: w, color: C.mint }))}
      />
      <Links top={BANT} bot={BANB} links={WAYS.flatMap((w, k) => w.map((p, q) => ({ a: q, b: p, at: wayAt(k) + q * 3, until: k < WAYS.length - 1 ? wayAt(k + 1) : dAt, color: C.mint }) as LinkSpec))} />
      <Readout
        x={1150}
        y={790}
        w={640}
        until={dAt}
        states={WAYS.map((w, k) => ({ at: wayAt(k), text: <Mono size={26} color={C.mint}>{k < WAYS.length - 1 ? `WAY ${k + 1}: positions ${w.join(", ")}` : `WAY 3: positions ${w.join(", ")} → ${WAYS.length} WAYS ✓`}</Mono> }))}
      />
      {/* d: interleaving */}
      <Tag at={dAt + 6} until={contigAt} x={1150} y={262}>
        <Label size={22} color={C.cyan}>
          DOES s3 INTERLEAVE s1 AND s2?
        </Label>
      </Tag>
      {[
        ["s1", IS1, C.mint],
        ["s3", IS3, C.text],
        ["s2", IS2, C.cyan],
      ].map(([name, w, col]) => (
        <Tag key={name as string} at={dAt + 8} until={contigAt} x={(w as WordGeo).x - 76} y={(w as WordGeo).y + 26}>
          <span style={{ ...MONO, fontSize: 24, color: col as string }}>{name as string}</span>
        </Tag>
      ))}
      <WordTiles word={IN.s1} w={IS1} at={dAt + 8} until={contigAt} fx={[{ at: dAt + 8, idx: [0, 1], color: C.mint, fill: 0.1 }]} />
      <WordTiles word={IN.s2} w={IS2} at={dAt + 12} until={contigAt} fx={[{ at: dAt + 12, idx: [0, 1], color: C.cyan, fill: 0.1 }]} />
      <WordTiles word={IN.s3} w={IS3} at={inAt} until={contigAt} fx={IN.steps.map((s, k) => ({ at: inAt[k], idx: [k], color: s.from === "s1" ? C.mint : C.cyan }))} marks={IN.steps.map((s, k) => ({ at: inAt[k] + 6, until: contigAt, idx: k, text: s.from === "s1" ? "↑ s1" : "← s2", color: s.from === "s1" ? C.mint : C.cyan, below: true }))} />
      <Links top={IS1} bot={IS3} links={s1Links} />
      <Links top={IS3} bot={IS2} links={s2Links} />
      <Tag at={leftAt + 34} until={contigAt} x={1700} y={540}>
        <Big size={48} color={C.mint}>
          TRUE ✓
        </Big>
      </Tag>
      <Readout x={120} y={680} w={900} until={contigAt} states={[{ at: nextAt, text: <Mono size={26} color={C.text}>s3's NEXT LETTER: s1's (↑) OR s2's (←)</Mono> }]} />
      <Readout x={120} y={736} w={900} until={contigAt} states={[{ at: leftAt, text: <Mono size={26} color={C.muted}>dp[i][j]: CAN s3[:i + j] BE BUILT?</Mono> }]} />
      {/* d: contiguous runs */}
      <Readout x={120} y={680} w={900} until={end} states={[{ at: resetAt, text: <Mono size={28} color={C.text}>MATCH: ↖ + 1 · MISMATCH: 0</Mono> }]} />
      <Readout x={120} y={736} w={900} until={end} states={[{ at: biggestAt, text: <Mono size={28} color={C.mint}>ANSWER: THE LARGEST CELL</Mono> }]} />
      <Tag at={biggestAt + 24} until={end} x={120} y={800}>
        <Label size={22} color={C.amber}>
          STEP 3&apos;S OPTION 2 WAS THIS: THE LONGEST RUN, e a
        </Label>
      </Tag>
    </>
  );
};
/* @end */

void EASE_IN_OUT;
