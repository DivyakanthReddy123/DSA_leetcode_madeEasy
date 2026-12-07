import React from "react";
import { C, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Wordmark } from "../../components/Frame";
import { Big, FULL, HEAD, Label, LoopRing, MatchGrid, MONO, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Column, Mono, Readout, Sheen } from "./parts";
import { cellCX, cellCY, DPTable, key, TableGeo, ValEv } from "./table";
// every number, table, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 06 · STRESS TEST — a one-row draft that reads an overwritten cell        *
 * ======================================================================= */
const MG: TableGeo = { x: 1110, y: 630, cell: 68, gap: 8 }; // the 2-D table for "a" x "aa"
const RG: TableGeo = { x: 1540, y: 706, cell: 68, gap: 8 }; // the one-row array, level with the row being filled

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  const DRL = ST.draftLines;
  const FXL = ST.fixedLines;
  const STL = ST.stressLines;
  const FI = ST.first as { test: number; n: number; t1: string; t2: string; draft: number; brute: number };
  /* a */
  const draftAt = T.s.a + 2;
  const memAt = T.word("a", "Here's a first draft that saves memory");
  const rowAt = T.word("a", "one row, not the whole table.");
  const dropsAt = T.word("a", "It drops the row index everywhere");
  const diagAt = T.word("a", "so the diagonal becomes D P of j minus one.");
  const passesAt = T.word("a", "It passes all three LeetCode examples.");
  /* b */
  const testAt = T.s.b;
  const tinyAt = T.word("b", "tiny random strings");
  const sizesAt = T.word("b", "one letter, then two, up to six.");
  const hundredAt = T.word("b", "A hundred per size, smallest first.");
  /* c */
  const cAt = T.s.c;
  const t1At = T.word("c", "text one is a");
  const t2At = T.word("c", "and text two is a, a.");
  const draftSaysAt = T.word("c", "The draft says two.");
  const bruteSaysAt = T.word("c", "Brute force says one.");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const dAt = T.s.d;
  const mergedAt = T.word("d", "Dropping the row index merged two different cells.");
  const readsAt = T.word("d", "By the time the draft reads D P of j minus one");
  const holdsAt = T.word("d", "it holds this row's left cell, not the diagonal.");
  const saveAt = T.word("d", "Save the old value in prev before you overwrite it");
  const allAt = T.word("d", "and all six hundred tests pass.");
  /* e */
  const eAt = T.s.e;
  const examplesAt = T.word("e", "The examples passed only because");
  const end = T.e.e + 30;
  const traceOut = eAt - 4;
  // the replays on "a" x "aa": the draft writes 1, then reads it back as the diagonal (2); the fix keeps prev = 0 (1)
  const j1 = readsAt + 8;
  const j2 = readsAt + 52;
  const fixJ2 = saveAt + 44;
  const mVals: Record<string, ValEv[]> = {
    [key(0, 0)]: [{ at: t2At + 10, v: 0, color: C.dim }],
    [key(0, 1)]: [{ at: t2At + 12, v: 0, color: C.dim }],
    [key(0, 2)]: [{ at: t2At + 14, v: 0, color: C.dim }],
    [key(1, 0)]: [{ at: t2At + 16, v: 0, color: C.dim }],
    [key(1, 1)]: [{ at: j1 + 4, v: 1, color: C.mint }],
    [key(1, 2)]: [
      { at: j2 + 6, v: FI.draft, color: C.red },
      { at: fixJ2, v: FI.brute, color: C.mint },
    ],
  };
  const rVals: Record<string, ValEv[]> = {
    [key(0, 0)]: [{ at: t2At + 18, v: 0, color: C.dim }],
    [key(0, 1)]: [
      { at: t2At + 20, v: 0, color: C.text },
      { at: j1 + 4, v: 1, color: C.mint },
    ],
    [key(0, 2)]: [
      { at: t2At + 22, v: 0, color: C.text },
      { at: j2 + 6, v: FI.draft, color: C.red },
      { at: fixJ2, v: FI.brute, color: C.mint },
    ],
  };
  const termRows: TRow[] = [
    { at: cAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 1–{FI.test - 1} <span style={{ color: C.mint }}>✓</span></span> },
    { at: t1At, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>test {FI.test} · text1 = "{FI.t1}" · text2 = "{FI.t2}"</span> },
    { at: draftSaysAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>draft {FI.draft} <span style={{ color: C.red, opacity: prog(f, bruteSaysAt, 8, SOFT) }}>≠ brute force {FI.brute} ✗</span></span> },
    { at: allAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>fixed: all {ST.total} tests pass ✓</span> },
  ];
  const per = ST.perSize as { n: number; bad: number }[];
  const EXM = ST.ex1Matches as { ch: string; cell: number[]; left: number; diag: number }[];
  // the merge: column 1 of the table (the diagonal (0, 1) AND the left cell (1, 1)) lives in one slot, dp[1]
  const merge = (() => {
    const o = vis(f, mergedAt + 4, saveAt, 10, 10);
    if (o <= 0) return null;
    const fx0 = MG.x + (MG.cell + MG.gap) - 7;
    const fy0 = MG.y - 7;
    const fw = MG.cell + 14;
    const fh = 2 * MG.cell + MG.gap + 14;
    const t = prog(f, mergedAt + 14, 18, EASE_IN_OUT);
    const sx = cellCX(MG, 1);
    const sy = fy0 + fh + 4;
    const tx = cellCX(RG, 1);
    const ty = RG.y + RG.cell + 8;
    const mx = (sx + tx) / 2;
    const my = Math.max(sy, ty) + 64;
    const per_ = 46;
    const s_ = ((f - mergedAt - 14) % per_) / per_;
    const q = (u: number) => [(1 - u) * (1 - u) * sx + 2 * (1 - u) * u * mx + u * u * tx, (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * my + u * u * ty];
    const [hx, hy] = q(0.999);
    const ang = Math.atan2(ty - my, tx - mx);
    const [dx, dy] = q(s_);
    return (
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: o, pointerEvents: "none" }}>
        <rect x={fx0} y={fy0} width={fw} height={fh} rx={10} fill="none" stroke={C.red} strokeWidth={3} strokeDasharray="10 7" opacity={prog(f, mergedAt + 4, 10, SOFT)} />
        <path d={`M ${sx} ${sy} Q ${mx} ${my} ${tx} ${ty}`} pathLength={1} stroke={C.red} strokeWidth={4} fill="none" strokeDasharray="1 1" strokeDashoffset={1 - t} style={{ filter: `drop-shadow(0 0 6px ${alpha(C.red, 0.7)})` }} />
        {t > 0.9 ? <path d={`M ${hx} ${hy} L ${hx - 13 * Math.cos(ang - 0.5)} ${hy - 13 * Math.sin(ang - 0.5)} L ${hx - 13 * Math.cos(ang + 0.5)} ${hy - 13 * Math.sin(ang + 0.5)} Z`} fill={C.red} /> : null}
        {t > 0.95 ? <circle cx={dx} cy={dy} r={6} fill={C.red} opacity={Math.sin(Math.PI * s_)} /> : null}
      </svg>
    );
  })();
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
        disappearAt={saveAt}
        accent={C.amber}
        keys={[
          { at: draftAt, reveal: 9 },
          { at: rowAt, hl: [DRL.row], color: C.amber, tag: "ONE ROW" },
          { at: dropsAt, hl: [DRL.bug, DRL.miss[1]], color: C.amber, tag: "dp[i][j] → dp[j]" },
          { at: diagAt, hl: [DRL.bug], color: C.amber, tag: "THE DIAGONAL?" },
          { at: passesAt, hl: [DRL.row, DRL.answer], color: C.mint, tag: "3 EXAMPLES ✓" },
          { at: testAt, hl: [] },
          { at: wrongAt, hl: [DRL.bug], color: C.amber, tag: "WHAT WENT WRONG?" },
          { at: dAt, hl: [DRL.bug], color: C.red, tag: "dp[j − 1]: ALREADY OVERWRITTEN ✗" },
        ]}
      />
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.fixed.w}
        fontSize={N.widths.fixed.fs}
        title="fixed.py"
        code={ST.fixed}
        appearAt={saveAt + 2}
        accent={C.mint}
        keys={[
          { at: saveAt + 2, reveal: 12 },
          { at: saveAt + 8, hl: [FXL.prev0], color: C.mint, tag: "prev: THE OLD dp[j − 1]" },
          { at: saveAt + 28, hl: [FXL.old], color: C.mint, tag: "SAVE IT BEFORE IT GOES" },
          { at: fixJ2 - 4, hl: [FXL.diag], color: C.mint, tag: "THE REAL DIAGONAL" },
          { at: allAt, hl: [FXL.prev0, FXL.old, FXL.diag, FXL.prevOld], color: C.mint, tag: `${ST.total} / ${ST.total} ✓` },
        ]}
      />
      <Tag at={dropsAt} until={testAt - 4} x={1030} y={292}>
        <Label size={22} color={C.amber}>
          DROP THE ROW INDEX
        </Label>
      </Tag>
      <Readout
        x={1030}
        y={340}
        w={780}
        until={testAt - 4}
        states={[
          { at: dropsAt + 4, text: <Mono size={28} color={C.cyan}>dp[i][j] = dp[i - 1][j - 1] + 1</Mono> },
          { at: dropsAt + 44, text: <Mono size={28} color={C.amber}>dp[j] = dp[j - 1] + 1</Mono> },
        ]}
      />
      <Readout x={1030} y={404} w={780} until={testAt - 4} states={[{ at: diagAt, text: <Mono size={24} color={C.amber}>↖ dp[i − 1][j − 1]  →  dp[j − 1]</Mono> }]} />
      <Column x={1030} y={500} w={780} at={passesAt} until={testAt - 4}>
        <Label size={22}>THE LEETCODE EXAMPLES</Label>
        {[
          ['"abcde", "ace"', "3"],
          ['"abc", "abc"', "3"],
          ['"abc", "def"', "0"],
        ].map(([inp, out], i) => (
          <Mono key={i} size={26} color={C.text} style={{ marginTop: i ? 12 : 18 }}>
            {inp} → {out} <span style={{ color: C.mint, opacity: prog(f, passesAt + 10 + i * 8, 10, SOFT) }}>✓</span>
          </Mono>
        ))}
        <div style={{ marginTop: 26, opacity: prog(f, passesAt + 36, 10, SOFT) }}>
          <Chip text="ALL THREE PASS ✓" color={C.mint} size={26} />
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
          { at: testAt, reveal: 14 },
          { at: tinyAt, hl: Array.from({ length: STL.gen[1] }, (_, i) => i + 1), color: C.amber, tag: "RANDOM a / b STRINGS" },
          { at: sizesAt, hl: [STL.sizes], color: C.mint, tag: "1 TO 6 LETTERS, SMALL FIRST" },
          { at: hundredAt, hl: [STL.hundred, STL.hundred + 1, STL.hundred + 2, STL.oracle], color: C.mint, tag: "100 PER SIZE · THE ORACLE" },
        ]}
      />

      {/* ---------------- c, d: the failing test, the replay, the fix ---------------- */}
      <Terminal x={1000} y={262} w={800} h={230} title="RUN · stress(longest_common_subsequence)" at={cAt} until={eAt - 4} rows={termRows} lineH={36} />
      {f >= cAt + 20 && f < t2At + 60
        ? (() => {
            // a red scan keeps passing over the failing test's row until its input is spoken
            const per_ = 36;
            const sw = ((f - (cAt + 20)) % per_) / per_;
            const o = prog(f, cAt + 20, 8, SOFT) * (1 - prog(f, t2At + 46, 12, EASE_IN_OUT));
            return (
              <div style={{ position: "absolute", left: 1022, top: 354, width: 756, height: 36, overflow: "hidden", opacity: o }}>
                <div style={{ position: "absolute", top: 0, left: -180 + 936 * sw, width: 180, height: 36, background: `linear-gradient(90deg, transparent, ${alpha(C.red, 0.5)}, transparent)` }} />
              </div>
            );
          })()
        : null}
      <Tag at={t2At + 6} until={traceOut} x={1000} y={520}>
        <Label size={22}>THE TABLE · AND THE DRAFT&apos;S ONE ROW</Label>
      </Tag>
      <DPTable
        g={MG}
        rowLabels={['""', FI.t1]}
        colLabels={['""', ...FI.t2.split("")]}
        at={t2At + 8}
        until={traceOut}
        vals={mVals}
        headSize={30}
        fx={[
          { at: mergedAt, until: saveAt, cells: [[1, 2]], color: C.red, width: 4 },
          { at: mergedAt + 6, until: saveAt, cells: [[0, 1]], color: C.amber, width: 4, fill: 0.2 },
          { at: mergedAt + 16, until: saveAt, cells: [[1, 1]], color: C.red, width: 4, fill: 0.2 },
          { at: fixJ2, cells: [[1, 2]], color: C.mint, width: 4, fill: 0.2 },
        ]}
      />
      <DPTable
        g={RG}
        rowLabels={["dp"]}
        colLabels={["0", "1", "2"]}
        at={t2At + 14}
        until={traceOut}
        vals={rVals}
        headSize={30}
        fx={[
          { at: mergedAt + 30, until: saveAt, cells: [[0, 1]], color: C.amber, width: 4, fill: 0.2 },
          { at: j2 + 6, until: fixJ2, cells: [[0, 2]], color: C.red, width: 4, fill: 0.2 },
          { at: fixJ2, cells: [[0, 2]], color: C.mint, width: 4, fill: 0.2 },
        ]}
        arrows={[
          { from: [0, 0], to: [0, 1], at: j1 - 6, until: j1 + 30, color: C.mint, width: 5 },
          { from: [0, 1], to: [0, 2], at: j2 - 4, until: saveAt, color: C.red, width: 5, travel: true },
        ]}
        cursor={[
          { at: j1 - 8, cell: [0, 1] },
          { at: j2 - 8, cell: [0, 2] },
        ]}
        cursorUntil={saveAt}
        cursorColor={C.amber}
      />
      {merge}
      {/* while the replay is explained, a sheen keeps crossing the table and the row */}
      <Sheen x={1010} y={540} w={790} h={390} at={mergedAt} until={saveAt + 60} period={70} band={210} peak={0.14} />
      <Tag at={mergedAt + 20} until={saveAt} x={(cellCX(MG, 1) + cellCX(RG, 1)) / 2} y={RG.y + RG.cell + 70} center>
        <Label size={20} color={C.red}>
          ↖ (0, 1) AND ← (1, 1): BOTH dp[1]
        </Label>
      </Tag>
      <Readout
        x={1000}
        y={904}
        w={800}
        until={traceOut}
        dur={8}
        dy={8}
        states={[
          { at: wrongAt, text: <Label size={22} color={C.amber}>WHERE DID THE 2 COME FROM?</Label> },
          { at: j1, text: <Label size={22} color={C.mint}>j = 1: dp[1] = 0 + 1 = 1 · THE OLD 0 IS GONE</Label> },
          { at: j2, text: <Label size={22} color={C.red}>j = 2: READS dp[1] = 1, THIS ROW&apos;S LEFT CELL → 2 ✗</Label> },
          { at: saveAt + 10, text: <Label size={22} color={C.amber}>prev KEEPS THE OLD 0 BEFORE IT&apos;S OVERWRITTEN</Label> },
          { at: fixJ2, text: <Label size={22} color={C.mint}>j = 2: dp[2] = prev + 1 = 1 ✓</Label> },
        ]}
      />
      <Tag at={saveAt + 10} until={traceOut} x={RG.x + RG.cell + RG.gap} y={RG.y - 118}>
        <div style={{ ...MONO, fontSize: 24, color: C.amber, padding: "6px 10px 4px", border: `2px solid ${C.amber}`, clipPath: cut(6), background: alpha(C.amber, 0.12), display: "inline-block" }}>prev = 0</div>
      </Tag>

      {/* ---------------- e: one letter against two ---------------- */}
      <Column x={120} y={760} w={880} at={eAt + 2}>
        <Chip text={`FIRST FAILURE · TEST ${FI.test} OF ${ST.total} · 1 LETTER VS 2`} color={C.red} solid size={26} />
      </Column>
      <Column x={1020} y={290} w={780} at={eAt + 4}>
        <Label size={22}>DRAFT MISMATCHES PER 100 TESTS</Label>
      </Column>
      {per.map((p, k) => {
        const t = prog(f, eAt + 8 + k * 4, 16, EASE_IN_OUT);
        if (t <= 0) return null;
        return (
          <div key={p.n} style={{ position: "absolute", left: 1020, top: 340 + k * 60, width: 780, height: 52, opacity: Math.min(1, t * 1.5) }}>
            <div style={{ position: "absolute", left: 0, top: 10, ...MONO, fontSize: 24, color: C.muted }}>{p.n === 1 ? "1 letter" : `${p.n} letters`}</div>
            <div style={{ position: "absolute", left: 170, top: 8, height: 32, width: Math.max(4, 11 * p.bad * t), background: p.bad ? `linear-gradient(90deg, ${alpha(C.red, 0.4)}, ${C.red})` : alpha(C.text, 0.2), clipPath: cut(5) }} />
            <div style={{ position: "absolute", left: 184 + 11 * p.bad, top: 10, ...MONO, fontSize: 24, color: C.text, opacity: prog(f, eAt + 18 + k * 4, 8, SOFT) }}>{p.bad}</div>
          </div>
        );
      })}
      {(() => {
        // a slow sheen keeps passing over the bars so the closing beat never freezes
        const o = prog(f, eAt + 40, 12, SOFT) * (1 - prog(f, end, 10, EASE_IN_OUT));
        if (o <= 0) return null;
        const s = ((f - eAt - 40) % 90) / 90;
        return (
          <div style={{ position: "absolute", left: 1190, top: 340, width: 600, height: 360, overflow: "hidden", opacity: o * 0.8, pointerEvents: "none" }}>
            <div style={{ position: "absolute", top: 0, left: -200 + 900 * EASE_IN_OUT(s), width: 160, height: 360, background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.16)}, transparent)`, transform: "skewX(-20deg)" }} />
          </div>
        );
      })()}
      <Column x={1020} y={740} w={780} at={examplesAt}>
        <Label size={22} color={C.mint}>
          THE EXAMPLES: AT EVERY MATCH, LEFT = DIAGONAL
        </Label>
        <div style={{ marginTop: 14, display: "flex", gap: 26 }}>
          {EXM.map((m, k) => (
            <div key={k} style={{ opacity: prog(f, examplesAt + 20 + k * 10, 10, SOFT) }}>
              <Mono size={24} color={C.text}>
                {m.ch}: {m.left} = {m.diag} <span style={{ color: C.mint }}>✓</span>
              </Mono>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 10, opacity: prog(f, examplesAt + 50, 10, SOFT) }}>
          <Label size={20}>"abcde" × "ace" · THE BUG NEVER FIRED</Label>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · YOUR TURN — pattern card, matches, next episode                     *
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
  const r1 = T.word("b", "One cell per pair of prefixes.");
  const r2 = T.word("b", "Compare the last letters");
  const r3 = T.word("b", "a mismatch drops one letter.");
  const r4 = T.word("b", "Fill row by row, and read the corner.");
  const r4b = T.word("b", "and read the corner.");
  const r5 = T.word("b", "And stress test, smallest first.");
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="ALL 7 STEPS ✓" until={nextAt} />
      <PatternCardView card={script.patternCard} at={T.s.a} until={matchAt} ruleAts={[r1, r2, r3, r4, r5]} />
      <TemplateHighlight
        until={matchAt}
        fs={N.outro.tplFs}
        keys={[
          { at: r1, from: 1, to: 1 },
          { at: r2, from: 4, to: 5 },
          { at: r3, from: 6, to: 7 },
          { at: r4, from: 2, to: 3 },
          { at: r4b, from: 8, to: 8 },
        ]}
        out={r5}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={318}
        lit={{ 1143: T.word("c", "Longest Common Subsequence"), 1092: T.word("c", "Shortest Common Supersequence") }}
        tags={{ 1143: { text: "IN THIS VIDEO", color: C.mint }, 1092: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E17" title="Knapsack & Interval DP" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E17 · KNAPSACK &amp; INTERVAL DP</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

void Readout;
