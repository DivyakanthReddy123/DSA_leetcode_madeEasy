import React from "react";
import { C, cut, FONT } from "../../theme";
import { alpha, EASE_IN_OUT, prog } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { Chip } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { FULL, glide, HEAD, Label, LoopRing, MONO, Morph, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Column, Mono, Readout, Sheen } from "./parts";
import { Axis, Bar, CAP, Column2, fmtIv, fmtList, LaneLabel, NL, nx, RangeMark } from "./line";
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

/** a pointer triangle that glides along a row (above or below it) */
const Pointer: React.FC<{ g: NL; keys: { at: number; v: number }[]; y: number; at: number; until?: number; name: string; up?: boolean; color?: string; ask?: { at: number; until: number } }> = ({ g, keys, y, at, until, name, up, color = C.red, ask }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const v = glide(f, [{ at: -1e9, v: keys[0].v }, ...keys], 16);
  const x = nx(g, v);
  const q = ask ? prog(f, ask.at, 8, SOFT) * (1 - prog(f, ask.until, 10, EASE_IN_OUT)) : 0;
  const bob = q * 4 * Math.sin((f - (ask?.at ?? 0)) / 6);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={up ? `M ${x} ${y + bob} l -13 22 l 26 0 Z` : `M ${x} ${y + bob} l -13 -22 l 26 0 Z`} fill={color} style={{ filter: `drop-shadow(0 0 8px ${alpha(color, 0.7)})` }} />
      </svg>
      <div style={{ position: "absolute", left: x + 18, top: up ? y + 2 + bob : y - 30 + bob, ...MONO, fontSize: 24, color }}>{name}</div>
      {q > 0 ? <div style={{ position: "absolute", left: x - 40, top: up ? y + 2 + bob : y - 30 + bob, opacity: q, ...MONO, fontSize: 26, color: C.amber }}>?</div> : null}
    </div>
  );
};

/** a travelling glow over a list of bars (a pulse wave instead of a jumping cursor) */
const waveAt = (f: number, t0: number, k: number, n: number, period = 22) => {
  if (f < t0) return 0;
  const phase = (((f - t0) / period) % (n + 3)) - 1.5;
  return Math.max(0, 1 - Math.abs(phase - k) / 1.3);
};

/* ======================================================================= *
 * 04 · TEMPLATE & VARIANTS — merge.py; Insert Interval; Interval List      *
 * Intersections (cp2); sort by start vs sort by end                         *
 * ======================================================================= */
const MG: NL = { x0: 1130, unit: 40, lo: 0, hi: 15, y: 640 }; // the six, small, beside the code
const IG: NL = { x0: 240, unit: 84, lo: 0, hi: 17, y: 660 }; // 57
const XG: NL = { x0: 250, unit: 54, lo: 0, hi: 26, y: 690 }; // 986
const XA = 430;
const XB = 548;
const XR = 820;

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  const TL = ST.lines;
  const SM = N.small;
  const R = N.reduce;
  const V = N.variants;
  const SORTED = R.sorted as number[][];
  const BL = SM.blocks as number[][];
  /* a · merge.py */
  const aAt = T.s.a;
  const sortAt = T.word("a", "Sort.");
  const ifAt = T.word("a", "If an interval starts by the last block's end");
  const stretchAt = T.word("a", "stretch that end to the larger of the two.");
  const otherAt = T.word("a", "Otherwise, append a new block.");
  const costAt = T.word("a", "The sort is the cost: O(n log n).");
  const aOut = T.s.b - 4;
  /* b · 57 */
  const bAt = T.s.b;
  const sortedAt = T.word("b", "Already sorted and disjoint, plus one new interval");
  const insAt = T.word("b", "that's Insert Interval.");
  const copyAt = T.word("b", "Copy the ones that end before it");
  const absorbAt = T.word("b", "absorb the ones that overlap it");
  const restAt = T.word("b", "then copy the rest.");
  const noSortAt = T.word("b", "No sort: O(n).");
  const bOut = T.s.c - 4;
  const INS = V.ins as number[][];
  const NEW = V.new as number[];
  const ZM = V.zones.middle as number[][];
  const INS_OUT = V.insOut as number[][];
  const newY = 420;
  const listY = 520;
  const outY = 780;
  const absorbStep = (k: number) => absorbAt + 6 + k * 16;
  /* c, d · 986 */
  const cAt = T.s.c;
  const overAt = T.word("c", "Two intervals overlap from the later start to the earlier end.");
  const moveAt = T.word("c", "Then one pointer moves on.");
  const whichAt = T.word("c", "Which one?");
  const dAt = T.s.d;
  const endsAt = T.word("d", "One to five ends first");
  const keepAt = T.word("d", "And to keep the most intervals with no overlap");
  const greedyAt = T.word("d", "season one's greedy.");
  const roomAt = T.word("d", "The earliest end leaves the most room.");
  const end = T.dur;
  const xOut = keepAt - 4;
  const A = V.A as number[][];
  const B = V.B as number[][];
  const STEPS = V.steps as { i: number; j: number; lo: number; hi: number; keep: boolean; move: string }[];
  // when each walk step is shown: 1 at the overlap sentence, 2 at "one pointer moves on", 3–7 after the answer
  const stepAt = [overAt + 4, moveAt + 2, dAt + 34, dAt + 34 + 26, endsAt + 40, endsAt + 66, endsAt + 92];
  // pointer keys: a pointer moves 30 frames after its step is shown (step 2's move waits for the answer)
  const moveFrame = (k: number) => (k === 1 ? dAt + 4 : stepAt[k] + (k < 2 ? 34 : 18));
  const iKeys = [{ at: -1e9, v: (A[0][0] + A[0][1]) / 2 }];
  const jKeys = [{ at: -1e9, v: (B[0][0] + B[0][1]) / 2 }];
  STEPS.forEach((st, k) => {
    const ni = st.move === "i" ? st.i + 1 : st.i;
    const nj = st.move === "j" ? st.j + 1 : st.j;
    if (st.move === "i" && ni < A.length) iKeys.push({ at: moveFrame(k), v: (A[ni][0] + A[ni][1]) / 2 });
    if (st.move === "j" && nj < B.length) jKeys.push({ at: moveFrame(k), v: (B[nj][0] + B[nj][1]) / 2 });
  });
  const lastMove = moveFrame(STEPS.length - 1);
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: aAt, step: 6 }]} />
      {/* ---------------- a: merge.py ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.template.w}
        fontSize={N.widths.template.fs}
        title="merge.py"
        code={ST.code}
        appearAt={aAt + 2}
        disappearAt={aOut}
        keys={[
          { at: aAt + 2, reveal: 9 },
          { at: sortAt, hl: [TL.sort], color: C.cyan, tag: "BY START" },
          { at: ifAt, hl: [TL.test], color: C.amber, tag: "STARTS BY THE END?" },
          { at: stretchAt, hl: [TL.grow], color: C.mint, tag: "THE LARGER END" },
          { at: otherAt, hl: TL.new, color: C.cyan, tag: "A NEW BLOCK" },
          { at: costAt, hl: [TL.sort], color: C.red, tag: "O(n log n)" },
        ]}
      />
      <Axis g={MG} at={aAt + 10} until={aOut} step={3} size={20} pad={20} />
      {SORTED.map((iv, k) => {
        const blk = BL.findIndex(([bs, be]) => iv[0] >= bs && iv[1] <= be);
        return <Bar key={k} g={MG} s={iv[0]} e={iv[1]} y={318 + k * 44} h={30} at={aAt + 14 + k * 3} until={aOut} color={C.cyan} keys={[{ at: stretchAt + blk * 8, color: C.mint }]} />;
      })}
      {(() => {
        // a pulse wave runs over the six again and again: the one pass
        const o = vis(f, aAt + 30, aOut, 10, 10);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            {SORTED.map((iv, k) => {
              const w = waveAt(f, aAt + 30, k, 6);
              if (w <= 0.01) return null;
              const x1 = nx(MG, iv[0]) - CAP - 6;
              const x2 = nx(MG, iv[1]) + CAP + 6;
              return <div key={k} style={{ position: "absolute", left: x1, top: 318 + k * 44 - 20, width: x2 - x1, height: 40, borderRadius: 20, border: `3px solid ${alpha(C.amber, w)}`, boxSizing: "border-box", boxShadow: `0 0 ${16 * w}px ${alpha(C.amber, 0.6 * w)}` }} />;
            })}
          </div>
        );
      })()}
      {BL.map((b, k) => (
        <Bar key={k} g={MG} s={b[0]} e={b[1]} y={730} h={34} at={stretchAt + 4 + k * 8} until={aOut} color={C.mint} />
      ))}
      <Tag at={aAt + 14} until={aOut} x={1130} y={262}>
        <Label size={20}>THE SIX, SORTED · ONE PASS</Label>
      </Tag>
      <Tag at={stretchAt + 4} until={aOut} x={1130} y={774}>
        <Label size={20} color={C.mint}>{`→ ${BL.map(fmtIv).join(" ")}`}</Label>
      </Tag>
      <Column x={120} y={700} w={900} at={costAt} until={aOut}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text="SORT · O(n log n)" color={C.red} solid size={26} />
          <Chip text="ONE PASS · O(n)" color={C.mint} size={26} />
        </div>
      </Column>

      {/* ---------------- b: 57 Insert Interval ---------------- */}
      <ProblemHead id={57} at={insAt} until={bOut} />
      <Axis g={IG} at={bAt + 4} until={bOut} size={20} />
      <LaneLabel x={IG.x0 - 44} y={listY} at={sortedAt} until={bOut} size={20}>
        LIST
      </LaneLabel>
      <LaneLabel x={IG.x0 - 44} y={newY} at={sortedAt + 20} until={bOut} size={20} color={C.red}>
        NEW
      </LaneLabel>
      <LaneLabel x={IG.x0 - 44} y={outY} at={copyAt} until={bOut} size={20} color={C.mint}>
        OUT
      </LaneLabel>
      {INS.map((iv, k) => {
        const mi = ZM.findIndex((m) => m[0] === iv[0] && m[1] === iv[1]);
        const before = iv[1] < NEW[0];
        const keys = before
          ? [{ at: copyAt + 8, y: outY, color: C.cyan }]
          : mi >= 0
            ? [{ at: absorbStep(mi), color: C.amber }, { at: absorbStep(mi) + 4, y: newY }]
            : [{ at: restAt + 6, y: outY }];
        return <Bar key={k} g={IG} s={iv[0]} e={iv[1]} y={listY} at={sortedAt + k * 4} until={mi >= 0 ? absorbStep(mi) + 22 : bOut} color={C.cyan} label={fmtIv(iv)} labelSize={22} keys={keys} />;
      })}
      {(() => {
        // the new interval absorbs each overlapping one: the smaller start, the larger end
        const keys: { at: number; s?: number; e?: number; color?: string; y?: number }[] = [];
        let s = NEW[0];
        let e = NEW[1];
        ZM.forEach((m, k) => {
          s = Math.min(s, m[0]);
          e = Math.max(e, m[1]);
          keys.push({ at: absorbStep(k) + 10, s, e });
        });
        keys.push({ at: restAt - 2, y: outY, color: C.mint });
        const states = [{ at: -1e6, text: `NEW ${fmtIv(NEW)}` }, ...keys.filter((k) => k.s !== undefined).map((k) => ({ at: k.at, text: fmtIv([k.s as number, k.e as number]) }))];
        return <Bar g={IG} s={NEW[0]} e={NEW[1]} y={newY} at={sortedAt + 20} until={bOut} color={C.red} label={<Morph center dur={8} dy={6} states={states} />} labelSize={22} keys={keys} />;
      })()}
      <RangeMark g={IG} s={INS[0][0]} e={INS[0][1]} y={listY + 42} at={copyAt} until={absorbAt + 20} color={C.cyan} label="BEFORE: ENDS < 4" size={20} />
      <RangeMark g={IG} s={ZM[0][0]} e={ZM[ZM.length - 1][1]} y={listY + 42} at={absorbAt} until={restAt + 20} color={C.amber} label="OVERLAP: ABSORB" size={20} />
      <RangeMark g={IG} s={INS[INS.length - 1][0]} e={INS[INS.length - 1][1]} y={listY + 42} at={restAt} until={bOut} color={C.cyan} label="AFTER: STARTS > 8" size={20} />
      <Readout
        x={1240}
        y={300}
        w={560}
        until={bOut}
        dur={8}
        dy={8}
        states={[
          { at: absorbStep(0) + 10, text: <Mono size={24} color={C.amber}>{`+ [3, 5] → [min(4, 3), max(8, 5)] = [3, 8]`}</Mono> },
          { at: absorbStep(1) + 10, text: <Mono size={24} color={C.amber}>{`+ [6, 7] → [3, max(8, 7)] = [3, 8]`}</Mono> },
          { at: absorbStep(2) + 10, text: <Mono size={24} color={C.amber}>{`+ [8, 10] → [3, max(8, 10)] = [3, 10]`}</Mono> },
          { at: noSortAt, text: <Mono size={24} color={C.mint}>{`→ ${fmtList(INS_OUT)}`}</Mono> },
        ]}
      />
      <Column x={1240} y={860} w={560} at={noSortAt} until={bOut}>
        <Chip text="NO SORT · ONE PASS · O(n)" color={C.mint} solid size={26} />
      </Column>

      {/* ---------------- c, d: 986 Interval List Intersections (cp2) ---------------- */}
      <ProblemHead id={986} at={cAt + 2} until={xOut} />
      <Axis g={XG} at={cAt + 4} until={xOut} step={2} size={20} />
      <LaneLabel x={XG.x0 - 40} y={XA} at={cAt + 6} until={xOut} size={24} color={C.cyan}>
        A
      </LaneLabel>
      <LaneLabel x={XG.x0 - 40} y={XB} at={cAt + 10} until={xOut} size={24} color={C.violet}>
        B
      </LaneLabel>
      <LaneLabel x={XG.x0 - 40} y={XR} at={overAt} until={xOut} size={20} color={C.mint}>
        A ∩ B
      </LaneLabel>
      {A.map((iv, k) => {
        const firstStep = STEPS.findIndex((st) => st.i === k);
        const doneStep = STEPS.findIndex((st) => st.i === k && st.move === "i");
        return (
          <Bar
            key={k}
            g={XG}
            s={iv[0]}
            e={iv[1]}
            y={XA}
            h={40}
            at={cAt + 8 + k * 4}
            until={xOut}
            color={C.cyan}
            label={fmtIv(iv)}
            labelSize={20}
            labelPos={iv[1] - iv[0] < 2 ? "above" : "in"}
            glow={firstStep >= 0 ? [{ at: stepAt[firstStep], until: doneStep >= 0 ? moveFrame(doneStep) : xOut, color: C.amber }] : []}
          />
        );
      })}
      {B.map((iv, k) => {
        const firstStep = STEPS.findIndex((st) => st.j === k);
        const doneStep = STEPS.findIndex((st) => st.j === k && st.move === "j");
        return (
          <Bar
            key={k}
            g={XG}
            s={iv[0]}
            e={iv[1]}
            y={XB}
            h={40}
            at={cAt + 12 + k * 4}
            until={xOut}
            color={C.violet}
            label={fmtIv(iv)}
            labelSize={20}
            labelPos={iv[1] - iv[0] < 2 ? "below" : "in"}
            glow={firstStep >= 0 ? [{ at: stepAt[firstStep], until: doneStep >= 0 ? moveFrame(doneStep) : xOut, color: C.amber }] : []}
          />
        );
      })}
      <Pointer g={XG} keys={iKeys} y={XA - 54} at={cAt + 16} until={xOut} name="i" ask={{ at: whichAt, until: dAt + 4 }} />
      <Pointer g={XG} keys={jKeys} y={XB + 54} at={cAt + 18} until={xOut} name="j" up ask={{ at: whichAt, until: dAt + 4 }} />
      {STEPS.map((st, k) => {
        if (!st.keep) return null;
        const at = stepAt[k] + 10;
        return (
          <React.Fragment key={k}>
            <Column2 g={XG} s={st.lo} e={st.hi} y1={XA - 24} y2={XB + 24} at={stepAt[k]} until={moveFrame(k)} color={C.amber} />
            <Bar g={XG} s={st.lo} e={st.hi} y={XR} h={40} at={at} until={xOut} color={C.mint} label={fmtIv([st.lo, st.hi])} labelSize={20} labelPos={st.hi - st.lo < 2 ? "below" : "in"} dy={-60} />
          </React.Fragment>
        );
      })}
      <Readout
        x={1240}
        y={296}
        w={560}
        until={xOut}
        dur={8}
        dy={8}
        states={STEPS.map((st, k) => ({
          at: stepAt[k],
          text: (
            <Mono size={22} color={st.keep ? C.amber : C.dim}>
              {`max(${A[st.i][0]}, ${B[st.j][0]}) = ${st.lo} · min(${A[st.i][1]}, ${B[st.j][1]}) = ${st.hi}${st.keep ? ` → ${fmtIv([st.lo, st.hi])}` : " → EMPTY"}`}
            </Mono>
          ),
        }))}
      />
      <Tag at={overAt + 14} until={moveAt} x={250} y={300}>
        <Label size={22} color={C.amber}>
          THE LATER START → THE EARLIER END
        </Label>
      </Tag>
      <Tag at={whichAt} until={dAt + 2} x={250} y={300}>
        <Label size={24} color={C.amber}>
          ? WHICH POINTER MOVES
        </Label>
      </Tag>
      <Tag at={dAt + 2} until={xOut} x={250} y={300}>
        <Chip text="A ✓ · MOVE THE ONE THAT ENDS FIRST" color={C.mint} size={24} />
      </Tag>
      <Tag at={endsAt + 4} until={endsAt + 40} x={nx(XG, 3)} y={XB + 54} center>
        <Label size={20} color={C.red}>
          [1, 5] IS DONE: A&apos;S NEXT STARTS AT 13
        </Label>
      </Tag>
      <Sheen x={230} y={380} w={1460} h={480} at={whichAt + 6} until={dAt + 30} period={80} band={240} peak={0.08} feather />
      <Readout x={1240} y={880} w={560} until={xOut} states={[{ at: lastMove + 4, text: <Label size={22} color={C.mint}>{`${V.res.length} INTERSECTIONS = LEETCODE'S OUTPUT ✓`}</Label> }]} />

      {/* d (end): the sort key decides */}
      {[
        { x: 150, at: keepAt, title: "MERGE", key: "SORT BY START", line: "a finished block stays finished", color: C.cyan, ids: "#56 · #57 · #986" },
        { x: 990, at: keepAt + 20, title: "KEEP THE MOST", key: "SORT BY END", line: "the earliest end leaves the most room", color: C.amber, ids: `#435 · #452 · S01·E05` },
      ].map((b, k) => {
        const o = vis(f, b.at, end, 12, 10);
        if (o <= 0) return null;
        const lit = k === 1 ? prog(f, roomAt, 12, SOFT) : 0;
        return (
          <div key={k} style={{ position: "absolute", left: b.x, top: 330, width: 780, height: 460, opacity: o, translate: `0px ${(1 - prog(f, b.at, 12, SOFT)) * 14}px` }}>
            <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${b.color}`, clipPath: cut(20), boxSizing: "border-box", boxShadow: lit > 0 ? `0 0 ${30 * lit}px ${alpha(C.amber, 0.3 * lit)}` : undefined }} />
            <div style={{ position: "absolute", left: 30, top: 26, ...HEAD, fontSize: 26, letterSpacing: 5, color: b.color }}>{b.title}</div>
            <div style={{ position: "absolute", left: 30, top: 82, fontFamily: FONT.display, fontSize: 72, lineHeight: 1, color: C.text }}>{b.key}</div>
            <div style={{ position: "absolute", left: 30, top: 176, ...MONO, fontSize: 26, color: C.cyan }}>{k === 0 ? "intervals.sort()" : "intervals.sort(key=lambda iv: iv[1])"}</div>
            <div style={{ position: "absolute", left: 30, top: 236, fontFamily: FONT.body, fontWeight: 600, fontSize: 30, color: C.text, width: 720 }}>{b.line}</div>
            <div style={{ position: "absolute", left: 30, top: 380, ...HEAD, fontSize: 24, letterSpacing: 4, color: k === 1 ? (f >= greedyAt ? C.amber : C.muted) : C.muted, opacity: k === 1 ? prog(f, greedyAt, 10, SOFT) : 1 }}>{b.ids}</div>
          </div>
        );
      })}
      <Sheen x={150} y={330} w={1620} h={460} at={roomAt} until={end} period={90} band={260} peak={0.07} feather />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · STRESS TEST — a draft that forgets the max                          *
 * ======================================================================= */
const FG: NL = { x0: 1080, unit: 74, lo: 0, hi: 9, y: 790 };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  const DRL = ST.draftLines;
  const STL = ST.stressLines;
  const FI = ST.first as { test: number; n: number; iv: number[][]; draft: number[][]; brute: number[][] };
  const TR = N.reduce.trace as { endAfter: number; act: string }[];
  const EX = N.open.ex as { in: number[][]; out: number[][] }[];
  /* a */
  const draftAt = T.s.a + 2;
  const setsAt = T.word("a", "on an overlap, it sets the end to the new interval's end.");
  const sixAt = T.word("a", "On our six, the new end was always the bigger one");
  const passesAt = T.word("a", "it passes all three LeetCode examples.");
  /* b */
  const testAt = T.s.b;
  const tinyAt = T.word("b", "tiny random lists");
  const sizesAt = T.word("b", "one interval, then two, up to eight.");
  const hundredAt = T.word("b", "A hundred per size, smallest first.");
  /* c */
  const cAt = T.s.c;
  const justAt = T.word("c", "just two to three, and one to eight.");
  const draftSaysAt = T.word("c", "The draft says one to three.");
  const bruteSaysAt = T.word("c", "Brute force says one to eight.");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const dAt = T.s.d;
  const insideAt = T.word("d", "and two to three sits inside it.");
  const cutAt = T.word("d", "but the draft cut the end back to three.");
  const keepAt = T.word("d", "Keep the larger end");
  const allAt = T.word("d", "and all eight hundred tests pass.");
  const end = T.dur;
  const big = FI.brute[0];
  const small = FI.iv[0];
  const joins = TR.filter((t) => t.act === "join").map((t) => t.endAfter);
  const termRows: TRow[] = [
    { at: cAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 1–{FI.test - 1} <span style={{ color: C.mint }}>✓</span></span> },
    { at: justAt - 4, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>test {FI.test} · {fmtList(FI.iv)}</span> },
    { at: draftSaysAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>draft {fmtList(FI.draft)} <span style={{ color: C.red, opacity: prog(f, bruteSaysAt, 8, SOFT) }}>≠ brute force {fmtList(FI.brute)} ✗</span></span> },
    { at: allAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>fixed: all {ST.total} tests pass ✓</span> },
  ];
  const lane0 = 590;
  const lane1 = 680;
  const blockY = 880;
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
        accent={C.amber}
        edits={[{ line: DRL.set, text: "            " + ST.fixedLine, at: keepAt + 4 }]}
        keys={[
          { at: draftAt, reveal: 9 },
          { at: setsAt, hl: [DRL.set], color: C.amber, tag: "THE NEW END" },
          { at: passesAt, hl: [DRL.ret], color: C.mint, tag: "3 EXAMPLES ✓" },
          { at: testAt, hl: [] },
          { at: wrongAt, hl: [DRL.set], color: C.amber, tag: "WHAT WENT WRONG?" },
          { at: cutAt, hl: [DRL.test, DRL.set], color: C.red, tag: "END = 3: THE BLOCK SHRANK ✗" },
          { at: keepAt + 4, hl: [DRL.set], color: C.mint, tag: "THE LARGER END" },
          { at: allAt, hl: [DRL.set], color: C.mint, tag: `${ST.total} / ${ST.total} ✓` },
        ]}
      />
      <Tag at={sixAt} until={testAt - 4} x={1090} y={290}>
        <Label size={22} color={C.amber}>
          ON OUR SIX, EVERY NEW END WAS BIGGER
        </Label>
      </Tag>
      <Readout x={1090} y={336} w={700} until={testAt - 4} states={[{ at: sixAt + 6, text: <Mono size={28} color={C.mint}>{`END ${[3, ...joins].join(" → ")} ✓`}</Mono> }]} />
      <Column x={1090} y={430} w={700} at={passesAt} until={testAt - 4}>
        <Label size={22}>THE THREE LEETCODE EXAMPLES</Label>
        {EX.map((ex, i) => (
          <div key={i} style={{ marginTop: i ? 14 : 18 }}>
            <Mono size={22} color={C.text}>
              {fmtList(ex.in)}
            </Mono>
            <Mono size={22} color={C.muted} style={{ marginTop: 4 }}>
              → {fmtList(ex.out)} <span style={{ color: C.mint, opacity: prog(f, passesAt + 10 + i * 8, 10, SOFT) }}>✓</span>
            </Mono>
          </div>
        ))}
      </Column>

      {/* ---------------- b: the harness ---------------- */}
      <CodeBlock
        x={1000}
        y={262}
        w={N.widths.stress.w}
        fontSize={N.widths.stress.fs}
        title="stress.py"
        code={ST.stressCode}
        appearAt={testAt}
        disappearAt={cAt - 4}
        keys={[
          { at: testAt, reveal: 13 },
          { at: tinyAt, hl: STL.gen, color: C.amber, tag: "RANDOM INTERVALS IN 0..9" },
          { at: sizesAt, hl: [STL.sizes], color: C.mint, tag: "1 TO 8 INTERVALS, SMALL FIRST" },
          { at: hundredAt, hl: [STL.hundred, STL.oracle], color: C.mint, tag: "100 PER SIZE · THE ORACLE" },
        ]}
      />

      {/* ---------------- c, d: the failing test, the replay, the fix ---------------- */}
      <Terminal x={1000} y={262} w={800} h={230} title="RUN · stress(merge)" at={cAt} until={end} rows={termRows} lineH={36} />
      {f >= cAt + 20 && f < justAt + 60
        ? (() => {
            const per_ = 36;
            const sw = ((f - (cAt + 20)) % per_) / per_;
            const o = prog(f, cAt + 20, 8, SOFT) * (1 - prog(f, justAt + 46, 12, EASE_IN_OUT));
            return (
              <div style={{ position: "absolute", left: 1022, top: 354, width: 756, height: 36, overflow: "hidden", opacity: o }}>
                <div style={{ position: "absolute", top: 0, left: -180 + 936 * sw, width: 180, height: 36, background: `linear-gradient(90deg, transparent, ${alpha(C.red, 0.5)}, transparent)` }} />
              </div>
            );
          })()
        : null}
      <Axis g={FG} at={justAt + 6} until={end} size={20} pad={24} />
      {/* the two intervals in their given order; sorted, [1, 8] comes first */}
      <Bar g={FG} s={small[0]} e={small[1]} y={lane0} h={42} at={justAt + 8} until={end} color={C.cyan} label={fmtIv(small)} labelSize={20} keys={[{ at: dAt + 6, y: lane1 }, { at: insideAt, color: C.amber }]} />
      <Bar g={FG} s={big[0]} e={big[1]} y={lane1} h={42} at={justAt + 12} until={end} color={C.cyan} label={fmtIv(big)} labelSize={20} keys={[{ at: dAt + 6, y: lane0 }]} />
      <Column2 g={FG} s={small[0]} e={small[1]} y1={lane0 - 26} y2={lane1 + 26} at={insideAt + 4} until={end} color={C.amber} label="INSIDE" labelY={lane0 - 60} />
      <LaneLabel x={FG.x0 - 30} y={blockY} at={dAt + 10} until={end} size={20} color={C.mint}>
        BLOCK
      </LaneLabel>
      <Bar
        g={FG}
        s={big[0]}
        e={big[1]}
        y={blockY}
        h={44}
        at={dAt + 12}
        until={end}
        color={C.mint}
        label={<Morph center dur={8} dy={6} states={[{ at: -1e6, text: fmtIv(big) }, { at: cutAt + 6, text: fmtIv([big[0], small[1]]) }, { at: keepAt + 8, text: fmtIv(big) }]} />}
        labelSize={22}
        keys={[
          { at: cutAt + 6, e: small[1], color: C.red, dur: 20 },
          { at: keepAt + 8, e: big[1], color: C.mint, dur: 20 },
        ]}
        glow={[{ at: allAt, until: end }]}
      />
      <Bar g={FG} s={small[1]} e={big[1]} y={blockY} h={44} at={cutAt + 20} until={keepAt + 6} color={C.red} dash ghost label="LOST" labelSize={20} />
      <Readout
        x={1000}
        y={940}
        w={800}
        until={end}
        dur={8}
        dy={8}
        states={[
          { at: wrongAt, text: <Label size={22} color={C.amber}>WHERE DID [1, 3] COME FROM?</Label> },
          { at: insideAt, text: <Label size={22} color={C.amber}>{`[2, 3] JOINS: 2 ≤ 8 · BUT 3 < 8: IT SITS INSIDE`}</Label> },
          { at: cutAt + 6, text: <Label size={22} color={C.red}>END = e = 3: THE BLOCK SHRANK TO [1, 3] ✗</Label> },
          { at: keepAt + 8, text: <Label size={22} color={C.mint}>END = max(8, 3) = 8 → [1, 8] ✓</Label> },
        ]}
      />
      <Sheen x={1000} y={540} w={800} h={380} at={justAt + 20} until={dAt} period={72} band={210} peak={0.1} feather />
      <Sheen x={110} y={250} w={880} h={420} at={justAt + 20} until={dAt} period={110} band={260} peak={0.06} feather />
    </>
  );
};
/* @end */
