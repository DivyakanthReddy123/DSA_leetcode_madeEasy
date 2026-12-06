import React from "react";
import { C, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Wordmark } from "../../components/Frame";
import { Big, FULL, HEAD, Label, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TRow } from "./kit";
import { DagView, ek, PosMap } from "./graph";
import { Column, flow, Mono, Readout, TimePill, WLabel } from "./road";
// every number, graph, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

type Times = number[][];

/* ======================================================================= *
 * 06 · STRESS TEST — a draft that finalises a node when it is pushed       *
 * ======================================================================= */
const TRI: PosMap = { "1": [1120, 700], "3": [1385, 585], "2": [1650, 700] };
/** stress.e: step three's trap (a*) next to test 137 (b*): the same shape */
const MINI: PosMap = { a1: [1070, 840], a2: [1190, 760], a3: [1310, 840], b1: [1480, 840], b3: [1600, 760], b2: [1720, 840] };
const EXMINI: PosMap = { "2": [1100, 800], "1": [1260, 750], "3": [1260, 870], "4": [1420, 870] };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  const DRL = ST.draftLines;
  const STL = ST.stressLines;
  const FI = ST.first as { test: number; n: number; k: number; times: Times; draft: number; brute: number };
  /* a */
  const draftAt = T.s.a + 2;
  const habitAt = T.word("a", "a node gets its time when it's first pushed");
  const heapAt = T.word("a", "It uses a heap");
  const passesAt = T.word("a", "passes all three LeetCode examples");
  /* b */
  const testAt = T.s.b;
  const tinyAt = T.word("b", "tiny random networks");
  const sizesAt = T.word("b", "two nodes, then three, up to six");
  const hundredAt = T.word("b", "A hundred per size, smallest first.");
  /* c */
  const cAt = T.s.c;
  const edgesAt = T.word("c", "One to three costs three");
  const draftSaysAt = T.word("c", "The draft says seven.");
  const bruteAt = T.word("c", "Bellman-Ford says four.");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const dAt = T.s.d;
  const tooLateAt = T.word("d", "The cheaper route through node three came too late.");
  const finalAt = T.word("d", "A time is final when it's popped, not when it's pushed.");
  const lowerAt = T.word("d", "Lower it whenever you find a faster way");
  const allAt = T.word("d", "and all five hundred tests pass");
  /* e */
  const eAt = T.s.e;
  const examplesAt = T.word("e", "The examples passed only because");
  const end = T.e.e + 30;
  // each edge draws (and flashes) as it's read out
  const triT = [T.word("c", "One to three costs three"), T.word("c", "three to two costs one"), T.word("c", "and one to two costs seven")];
  const trapAt = T.word("e", "step three's trap, again");
  const fixT = lowerAt + 6;
  const termRows: TRow[] = [
    { at: cAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 1–136 <span style={{ color: C.mint }}>✓</span></span> },
    { at: cAt + 18, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>test {FI.test} · {FI.n} nodes · k = {FI.k}</span> },
    { at: edgesAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>{JSON.stringify(FI.times).replace(/,/g, ", ")}</span> },
    { at: draftSaysAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>draft {FI.draft} <span style={{ color: C.red, opacity: prog(f, bruteAt, 8, SOFT) }}>≠ Bellman-Ford {FI.brute} ✗</span></span> },
    { at: allAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>fixed: all {ST.total} tests pass ✓</span> },
  ];
  const per = ST.perSize as { n: number; bad: number }[];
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
        keys={[
          { at: draftAt, reveal: 14 },
          { at: habitAt, hl: [DRL.first, DRL.set, DRL.push], color: C.amber, tag: "FIRST PUSH = FINAL (E12)" },
          { at: heapAt, hl: [DRL.pop], color: C.amber, tag: "A HEAP" },
          { at: passesAt, hl: [DRL.dict, DRL.pop, DRL.first, DRL.answer], color: C.mint, tag: "3 EXAMPLES ✓" },
          { at: testAt, hl: [] },
          { at: dAt, hl: [DRL.first], color: C.red, tag: "PUSHED ONCE, NEVER CHANGED ✗" },
          { at: finalAt, hl: [DRL.first], color: C.mint, tag: "FINAL WHEN POPPED" },
          { at: allAt, hl: [DRL.first, DRL.set, DRL.push], color: C.mint, tag: `${ST.total} / ${ST.total} ✓` },
        ]}
        edits={[{ line: DRL.first, text: ST.fixLine, at: fixT }]}
      />
      <Column x={1020} y={300} w={780} at={heapAt} until={testAt}>
        <Label size={22}>THE LEETCODE EXAMPLES</Label>
        {[
          ["[[2,1,1],[2,3,1],[3,4,1]], 4, 2", "2"],
          ["[[1,2,1]], 2, 1", "1"],
          ["[[1,2,1]], 2, 2", "−1"],
        ].map(([inp, out], i) => (
          <Mono key={i} size={26} color={C.text} style={{ marginTop: i ? 12 : 18 }}>
            {inp} → {out} <span style={{ color: C.mint, opacity: prog(f, passesAt + i * 8, 10, SOFT) }}>✓</span>
          </Mono>
        ))}
        <div style={{ marginTop: 26, opacity: prog(f, passesAt + 24, 10, SOFT) }}>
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
          { at: testAt, reveal: 16 },
          { at: tinyAt, hl: Array.from({ length: STL.gen[1] }, (_, i) => i + 1), color: C.amber, tag: "A RANDOM NETWORK · TIMES 0–9" },
          { at: sizesAt, hl: [STL.sizes], color: C.mint, tag: "2 TO 6 NODES, SMALL FIRST" },
          { at: hundredAt, hl: [STL.hundred, STL.hundred + 1, STL.hundred + 2, STL.oracle], color: C.mint, tag: "100 PER SIZE · THE ORACLE" },
        ]}
      />
      <Terminal x={1000} y={262} w={800} h={230} title="RUN · stress(network_delay_time)" at={cAt} until={eAt - 4} rows={termRows} lineH={34} />
      {f >= cAt + 20 && f < edgesAt + 60
        ? (() => {
            // a red scan keeps passing over the failing test's row until the input is spoken
            const per_ = 36;
            const sw = ((f - (cAt + 20)) % per_) / per_;
            const o = prog(f, cAt + 20, 8, SOFT) * (1 - prog(f, edgesAt + 46, 12, EASE_IN_OUT));
            return (
              <div style={{ position: "absolute", left: 1022, top: 352, width: 756, height: 34, overflow: "hidden", opacity: o }}>
                <div style={{ position: "absolute", top: 0, left: -180 + 936 * sw, width: 180, height: 34, background: `linear-gradient(90deg, transparent, ${alpha(C.red, 0.5)}, transparent)` }} />
              </div>
            );
          })()
        : null}

      {/* ---------------- c, d: the triangle, the draft's trace, the fix ---------------- */}
      <Column x={1000} y={520} w={360} at={edgesAt - 2} until={eAt - 4}>
        <Label size={22}>TEST {FI.test} · THE INPUT</Label>
      </Column>
      <DagView
        at={edgesAt}
        until={eAt - 4}
        pos={TRI}
        r={40}
        nodes={["1", "3", "2"].map((id, i) => ({ id, at: edgesAt + i * 3 }))}
        edges={FI.times.map(([u, v, w], i) => ({ a: String(u), b: String(v), at: triT[i], width: 5, bend: u === 1 && v === 2 ? 100 : 0, label: <WLabel w={w} />, labelAt: triT[i] + 6 }))}
        nodeFx={[
          { at: edgesAt + 4, until: eAt - 4, ids: ["1"], color: C.mint, fill: 0.35 },
          { at: dAt + 30, until: fixT + 20, ids: ["2"], color: C.red, fill: 0.35 },
          { at: tooLateAt, until: eAt - 4, ids: ["3"], color: C.mint, fill: 0.35 },
          { at: fixT + 20, until: eAt - 4, ids: ["2"], color: C.mint, fill: 0.4 },
        ]}
        bursts={[
          { id: "1", at: edgesAt + 2, color: C.muted, size: 1.2, dur: 22 },
          { id: "3", at: edgesAt + 6, color: C.muted, size: 1.2, dur: 22 },
          { id: "2", at: edgesAt + 10, color: C.muted, size: 1.2, dur: 22 },
          { id: "2", at: draftSaysAt, color: C.red, size: 2.2, dur: 28 },
          { id: "2", at: bruteAt, color: C.mint, size: 2.2, dur: 28 },
          { id: "1", at: dAt + 2, color: C.mint, size: 1.6, dur: 24 },
          { id: "3", at: tooLateAt, color: C.mint, size: 1.6, dur: 24 },
          { id: "2", at: fixT + 20, color: C.mint, size: 2.2, dur: 28 },
        ]}
        edgeFx={[
          ...FI.times.map(([u, v], i) => ({ at: triT[i] + 4, until: triT[i] + 30, keys: [ek(u, v)], color: C.text, width: 11 })),
          { at: draftSaysAt, until: dAt, keys: [ek(1, 2)], color: C.red, width: 7 },
          { at: bruteAt, until: dAt, keys: [ek(1, 3), ek(3, 2)], color: C.mint, width: 7 },
          { at: dAt + 10, until: fixT + 20, keys: [ek(1, 2)], color: C.red, width: 6 },
          { at: tooLateAt + 10, until: fixT + 20, keys: [ek(3, 2)], color: C.amber, width: 6 },
          { at: fixT + 20, until: eAt - 4, keys: [ek(1, 3), ek(3, 2)], color: C.mint, width: 6 },
        ]}
        pulses={[
          { key: ek(1, 3), at: dAt + 6, dur: 14, color: C.amber, r: 10 },
          { key: ek(1, 2), at: dAt + 14, dur: 18, color: C.red, r: 10 },
          { key: ek(3, 2), at: tooLateAt + 4, dur: 14, color: C.amber, r: 10 },
          ...flow([ek(1, 3), ek(3, 2)], fixT + 30, eAt - 4, C.mint, 44, 16, 8),
        ]}
        cursor={[
          { at: dAt + 2, id: "1" },
          { at: tooLateAt, id: "3" },
          { at: finalAt + 20, id: "2" },
        ]}
        cursorUntil={fixT + 10}
        cursorColor={C.amber}
        notes={[
          { id: "3", at: dAt + 20, until: eAt - 4, dx: 56, dy: -16, center: false, text: <TimePill states={[{ at: dAt + 20, v: "3", color: C.mint }]} size={22} /> },
          { id: "2", at: dAt + 30, until: eAt - 4, dy: 52, text: <TimePill states={[{ at: dAt + 30, v: "LOCKED AT 7", color: C.red }, { at: fixT + 20, v: "4 ✓", color: C.mint }]} size={22} /> },
          { id: "2", at: tooLateAt + 20, until: fixT + 10, dx: -150, dy: 96, text: <Label size={20} color={C.amber}>3 + 1 = 4 &lt; 7 · IGNORED ✗</Label> },
        ]}
      />
      <Readout
        x={1000}
        y={880}
        w={420}
        until={dAt}
        dur={8}
        dy={8}
        states={[
          { at: draftSaysAt, text: <Big size={46} color={C.red}>DRAFT: {FI.draft} ✗</Big> },
          { at: bruteAt, text: <Big size={46} color={C.mint}>BELLMAN-FORD: {FI.brute} ✓</Big> },
        ]}
      />
      <Column x={1650} y={760} w={160} at={wrongAt} until={dAt}>
        <Big size={110} color={C.amber} style={{ scale: String(1 + 0.06 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Readout
        x={1000}
        y={880}
        w={800}
        until={eAt - 4}
        dur={8}
        dy={8}
        states={[
          { at: finalAt, text: <Label size={24} color={C.mint}>FINAL WHEN POPPED · NOT WHEN PUSHED</Label> },
          { at: allAt, text: <Label size={24} color={C.mint}>{`FIXED: ${ST.total} / ${ST.total} TESTS PASS ✓`}</Label> },
        ]}
      />

      {/* ---------------- e: three nodes were enough ---------------- */}
      <Column x={120} y={832} w={880} at={eAt + 2}>
        <Chip text={`FIRST FAILURE · TEST ${FI.test} OF ${ST.total} · ${FI.n} NODES`} color={C.red} solid size={26} />
        <div style={{ marginTop: 16, opacity: prog(f, examplesAt, 10, SOFT) }}>
          <Label size={22} color={C.mint}>
            THE EXAMPLES: EVERY FIRST ROUTE WAS ALREADY THE FASTEST
          </Label>
        </div>
      </Column>
      <Column x={1020} y={300} w={780} at={eAt + 4}>
        <Label size={22}>DRAFT MISMATCHES PER 100 TESTS</Label>
      </Column>
      {per.map((p, k) => {
        const t = prog(f, eAt + 8 + k * 4, 16, EASE_IN_OUT);
        if (t <= 0) return null;
        return (
          <div key={p.n} style={{ position: "absolute", left: 1020, top: 350 + k * 64, width: 780, height: 54, opacity: Math.min(1, t * 1.5) }}>
            <div style={{ position: "absolute", left: 0, top: 10, ...MONO, fontSize: 24, color: C.muted }}>{p.n} nodes</div>
            <div style={{ position: "absolute", left: 150, top: 8, height: 34, width: Math.max(4, 90 * p.bad * t), background: p.bad ? `linear-gradient(90deg, ${alpha(C.red, 0.4)}, ${C.red})` : alpha(C.text, 0.2), clipPath: cut(5) }} />
            <div style={{ position: "absolute", left: 164 + 90 * p.bad, top: 10, ...MONO, fontSize: 24, color: C.text, opacity: prog(f, eAt + 18 + k * 4, 8, SOFT) }}>{p.bad}</div>
          </div>
        );
      })}
      <Tag at={trapAt} until={examplesAt} x={1040} y={700}>
        <Label size={20} color={C.muted}>
          STEP 3&apos;S TRAP
        </Label>
      </Tag>
      <Tag at={trapAt + 8} until={examplesAt} x={1450} y={700}>
        <Label size={20} color={C.muted}>
          TEST {FI.test}
        </Label>
      </Tag>
      <DagView
        at={trapAt}
        until={examplesAt}
        pos={MINI}
        r={26}
        fontSize={26}
        nodes={["a1", "a2", "a3", "b1", "b3", "b2"].map((id, i) => ({ id, label: id.slice(1), at: trapAt + (i < 3 ? 0 : 8) + (i % 3) * 3 }))}
        edges={[
          ...(N.small.trap as Times).map(([u, v, w]) => ({ a: `a${u}`, b: `a${v}`, at: trapAt + 8, width: 4, bend: u === 1 && v === 3 ? 60 : 0, color: u === 1 && v === 3 ? C.red : C.mint, label: <WLabel w={w} size={20} /> })),
          ...FI.times.map(([u, v, w]) => ({ a: `b${u}`, b: `b${v}`, at: trapAt + 16, width: 4, bend: u === 1 && v === 2 ? 60 : 0, color: u === 1 && v === 2 ? C.red : C.mint, label: <WLabel w={w} size={20} /> })),
        ]}
        bursts={["a1", "a2", "a3", "b1", "b3", "b2"].map((id, i) => ({ id, at: trapAt + (i < 3 ? 0 : 8) + (i % 3) * 3, color: C.mint, size: 1.4, dur: 22 }))}
        pulses={[...flow([ek("a1", "a2"), ek("a2", "a3"), ek("b1", "b3"), ek("b3", "b2")], trapAt + 30, examplesAt, C.mint, 40, 16, 6, 10)]}
      />
      <Tag at={examplesAt + 2} until={end} x={1040} y={700}>
        <Label size={20} color={C.muted}>
          EXAMPLE 1
        </Label>
      </Tag>
      <DagView
        at={examplesAt + 2}
        until={end}
        pos={EXMINI}
        r={26}
        fontSize={26}
        nodes={["2", "1", "3", "4"].map((id, i) => ({ id, at: examplesAt + 2 + i * 3 }))}
        edges={[[2, 1, 1], [2, 3, 1], [3, 4, 1]].map(([u, v, w], i) => ({ a: String(u), b: String(v), at: examplesAt + 10 + i * 4, width: 4, label: <WLabel w={w} size={20} /> }))}
        nodeFx={["1", "3", "4"].map((id, i) => ({ at: examplesAt + 30 + i * 22, until: end, ids: [id], color: C.mint, fill: 0.45 }))}
        bursts={["1", "3", "4"].map((id, i) => ({ id, at: examplesAt + 30 + i * 22, color: C.mint, size: 1.6, dur: 24 }))}
        notes={["1", "3", "4"].map((id, i) => ({ id, at: examplesAt + 30 + i * 22, until: end, dy: 36, text: <Label size={18} color={C.mint}>1ST ✓</Label> }))}
      />
      {(() => {
        // a slow sheen keeps passing over the bars so the closing beat never freezes
        const o = prog(f, eAt + 40, 12, SOFT) * (1 - prog(f, end, 10, EASE_IN_OUT));
        if (o <= 0) return null;
        const s = ((f - eAt - 40) % 90) / 90;
        return (
          <div style={{ position: "absolute", left: 1170, top: 350, width: 620, height: 310, overflow: "hidden", opacity: o * 0.8, pointerEvents: "none" }}>
            <div style={{ position: "absolute", top: 0, left: -200 + 940 * EASE_IN_OUT(s), width: 160, height: 310, background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.16)}, transparent)`, transform: "skewX(-20deg)" }} />
          </div>
        );
      })()}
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
  const r1 = T.word("b", "Constraints first");
  const r2 = T.word("b", "Keep a heap of time and node pairs.");
  const r3 = T.word("b", "Pop the smallest, and skip stale pairs.");
  const r4 = T.word("b", "A time is final when popped, never when pushed.");
  const r5 = T.word("b", "And stress test, smallest first.");
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="ALL 7 STEPS ✓" until={nextAt} />
      <PatternCardView card={script.patternCard} at={T.s.a} until={matchAt} ruleAts={[r1, r2, r3, r4, r5]} />
      <TemplateHighlight
        until={matchAt}
        fs={N.outro.tplFs}
        keys={[
          { at: r2, from: 3, to: 4 },
          { at: r3, from: 5, to: 7 },
          { at: r4, from: 9, to: 11 },
        ]}
        out={r5}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={318}
        lit={{ 743: T.word("c", "Network Delay Time"), 2290: T.word("c", "Minimum Obstacle Removal") }}
        tags={{ 743: { text: "IN THIS VIDEO", color: C.mint }, 2290: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E16" title="Two Strings, One Table" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E16 · TWO STRINGS, ONE TABLE</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

// keep Morph imported for future readouts (used by the kit's components)
void Morph;
