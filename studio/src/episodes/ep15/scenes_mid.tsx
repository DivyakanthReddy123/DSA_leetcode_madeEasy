import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { Chip, Stamp } from "../../components/Frame";
import { Big, FULL, HEAD, Label, LoopRing, MONO, Morph, SOFT, Tag, vis } from "./kit";
import { DagView, EdgeSpec, ek, PosKey, PosMap } from "./graph";
import { Card, CheckLine, Code, Column, flow, HeightGrid, LogBars, MaxScan, Mono, ProblemTag, Readout, sci, TimePill, WLabel, fmtK } from "./road";
// every number, graph, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

type Times = number[][];

/** a static (time, node) chip, the same look as the heap column's */
const PairChip: React.FC<{ t: number; node: number; color?: string; struck?: number }> = ({ t, node, color = C.amber, struck = 0 }) => (
  <div style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 14, height: 56, padding: "0 18px", background: alpha(color, 0.16), border: `3px solid ${color}`, clipPath: cut(10), boxSizing: "border-box" }}>
    <span style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: C.text, paddingTop: 4 }}>{t}</span>
    <span style={{ ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted }}>NODE {node}</span>
    {struck > 0 ? <div style={{ position: "absolute", left: 8, top: 25, height: 5, width: `calc(${struck * 100}% - 16px)`, background: C.red, rotate: "-6deg" }} /> : null}
  </div>
);

/* ======================================================================= *
 * 03 · DIJKSTRA — BFS with two changes (step 4)                            *
 * ======================================================================= */
/* @scene dijkstra */
export const Dijkstra: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const D = N.dijkstra;
  const BL = D.bfsLines;
  const DL = D.dijLines;
  const twoAt = T.word("a", "That's BFS with two changes.");
  const queueAt = T.word("a", "The queue becomes a heap");
  const plusAt = T.word("a", "And plus one becomes plus the edge's time.");
  const oneAt = T.word("a", "When every time is one");
  const nameAt = T.word("a", "This is");
  const bAt = T.s.b;
  const staleAt = T.word("b", "If its time is bigger than the best we know");
  const fasterAt = T.word("b", "Otherwise, a faster way in");
  const end = T.e.b + 24;
  return (
    <>
      <LoopRing visited={[1, 2, 3]} keys={[{ at: T.s.a, step: 4 }]} />
      <Tag at={twoAt} until={bAt} x={120} y={252}>
        <Label size={22} color={C.amber}>
          EPISODE 12 · BFS
        </Label>
      </Tag>
      <CodeBlock
        x={120}
        y={300}
        w={N.widths.bfs.w}
        fontSize={N.widths.bfs.fs}
        title="bfs.py"
        code={D.bfs}
        appearAt={twoAt}
        disappearAt={bAt}
        accent={C.amber}
        keys={[
          { at: twoAt, reveal: 10 },
          { at: queueAt, hl: [BL.queue, BL.pop], color: C.amber, tag: "A QUEUE · FIRST FOUND, FIRST OUT" },
          { at: plusAt, hl: [BL.first, BL.plus1], color: C.amber, tag: "+ 1 · FIRST VISIT = FINAL" },
          { at: oneAt, hl: [BL.queue, BL.pop, BL.first, BL.plus1], color: C.mint, tag: "EVERY w = 1: THE SAME" },
        ]}
      />
      <CodeBlock
        x={950}
        y={300}
        w={N.widths.dij.w}
        fontSize={N.widths.dij.fs}
        title="dijkstra.py"
        code={D.dij}
        appearAt={twoAt + 8}
        disappearAt={end}
        keys={[
          { at: twoAt + 8, reveal: 13 },
          { at: queueAt, hl: [DL.heap, DL.pop, DL.stale[0], DL.stale[1]], color: C.mint, tag: "A HEAP · CHEAPEST OUT FIRST" },
          { at: plusAt, hl: [DL.faster, DL.lower, DL.push], color: C.mint, tag: "+ w · A FASTER WAY IN" },
          { at: oneAt, hl: [DL.heap, DL.pop, DL.faster, DL.lower], color: C.mint, tag: "EVERY w = 1: BFS ORDER" },
          { at: nameAt, hl: [], tag: "DIJKSTRA" },
          { at: bAt, hl: [DL.pop], color: C.red, tag: "POP THE SMALLEST" },
          { at: staleAt, hl: [DL.stale[0], DL.stale[1]], color: C.amber, tag: "STALE: SKIP IT" },
          { at: fasterAt, hl: [DL.faster, DL.lower, DL.push], color: C.mint, tag: "LOWER IT · PUSH A NEW PAIR" },
        ]}
      />
      <Tag at={queueAt + 6} until={bAt} x={120} y={760}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text="1" color={C.mint} solid size={22} />
          <Label size={24} color={C.text}>
            QUEUE → HEAP: THE CHEAPEST COMES OUT FIRST
          </Label>
        </div>
      </Tag>
      <Tag at={plusAt + 6} until={bAt} x={120} y={812}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text="2" color={C.mint} solid size={22} />
          <Label size={24} color={C.text}>
            + 1 → + w: A LATER ROUTE CAN BE FASTER
          </Label>
        </div>
      </Tag>
      <Tag at={oneAt + 6} until={bAt} x={950} y={862}>
        <Label size={22} color={C.amber}>
          EVERY w = 1 → THE HEAP POPS IN BFS ORDER
        </Label>
      </Tag>
      <Tag at={nameAt} until={end} x={950} y={252}>
        <Label size={24} color={C.mint}>
          DIJKSTRA&apos;S ALGORITHM · E. W. DIJKSTRA, 1959
        </Label>
      </Tag>
      {/* b: the two cases from the run, next to the code */}
      <Column x={120} y={300} w={780} at={bAt + 4} until={end}>
        <Label size={22}>FROM THE RUN ON THE FIVE NODES</Label>
      </Column>
      <Card x={120} y={350} w={780} h={220} at={staleAt} until={end} title="A STALE PAIR" color={alpha(C.amber, 0.6)}>
        <div style={{ position: "absolute", left: 26, top: 64 }}>
          <PairChip t={9} node={4} color={C.dim} struck={prog(f, staleAt + 30, 10, EASE_IN_OUT)} />
        </div>
        <div style={{ position: "absolute", left: 250, top: 74, opacity: prog(f, staleAt + 14, 10, SOFT) }}>
          <Mono size={26} color={C.text}>
            best[4] is already 6
          </Mono>
        </div>
        <div style={{ position: "absolute", left: 26, top: 150, opacity: prog(f, staleAt + 30, 10, SOFT) }}>
          <Label size={26} color={C.amber}>
            9 &gt; 6 → STALE · SKIP IT
          </Label>
        </div>
      </Card>
      <Card x={120} y={596} w={780} h={250} at={fasterAt} until={end} title="A FASTER WAY IN" color={alpha(C.mint, 0.6)}>
        <div style={{ position: "absolute", left: 26, top: 64 }}>
          <PairChip t={5} node={3} color={C.mint} />
        </div>
        <div style={{ position: "absolute", left: 250, top: 74, opacity: prog(f, fasterAt + 14, 10, SOFT) }}>
          <Mono size={26} color={C.text}>
            3 → 4: 5 + 1 = 6 &lt; 9
          </Mono>
        </div>
        <div style={{ position: "absolute", left: 26, top: 152, display: "flex", alignItems: "center", gap: 18, opacity: prog(f, fasterAt + 34, 10, SOFT) }}>
          <Label size={24} color={C.mint}>
            best[4] = 6 · PUSH
          </Label>
          <PairChip t={6} node={4} color={C.amber} />
        </div>
      </Card>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT — off the heap = final (cp2), the negative edge, the cost  *
 * ======================================================================= */
const PROOFP: PosMap = { s: [290, 600], f1: [450, 470], f2: [460, 730], u: [760, 430], x: [780, 760], y: [930, 600] };
const NEGP: PosMap = { "1": [300, 640], "2": [640, 420], "3": [640, 840] };

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  const claimAt = T.word("a", "When a node comes off the heap, its time is final.");
  const sayAt = T.word("a", "Say node u comes off at time d.");
  const anyAt = T.word("a", "Any other route to u");
  const costsAt = T.word("a", "That node already costs at least d");
  const addsAt = T.word("a", "and the rest of the route only adds");
  const nothingAt = T.word("a", "So nothing beats d.");
  const oneFactAt = T.s.b;
  const whichAt = T.word("b", "Which one?");
  const cAt = T.s.c;
  const makeAt = T.word("c", "Make one edge minus two");
  const node2At = T.word("c", "Node two comes off at two.");
  const thenAt = T.word("c", "Then node three's edge reaches it at one");
  const wasntAt = T.word("c", "the time we called final wasn't");
  const bfAt = T.word("c", "With negative edges, use Bellman-Ford.");
  const dAt = T.s.d;
  const eachAt = T.word("d", "Each edge is checked once");
  const logAt = T.word("d", "Each push and pop costs about log V.");
  const runAt = T.word("d", "So the run is about V plus E, times log V.");
  const gridAt = T.word("d", "On a hundred-by-hundred grid");
  const end = T.e.d + 30;
  const proofOut = cAt - 4;
  // the proof picture: a finished region, u just off the heap, another route leaving through x
  const proofEdges: EdgeSpec[] = [
    { a: "s", b: "f1", at: claimAt + 10, width: 4, color: alpha(C.mint, 0.8) },
    { a: "s", b: "f2", at: claimAt + 14, width: 4, color: alpha(C.mint, 0.8) },
    { a: "f1", b: "u", at: sayAt + 4, width: 5, color: C.red, label: <WLabel w="d" color={C.red} size={24} />, labelAt: sayAt + 12 },
    { a: "f2", b: "x", at: anyAt + 10, width: 5, dashed: true, color: C.amber },
    { a: "x", b: "y", at: anyAt + 30, width: 5, dashed: true, color: C.amber },
    { a: "y", b: "u", at: anyAt + 46, width: 5, dashed: true, color: C.amber, label: <WLabel w="+ ≥ 0" color={C.amber} size={22} />, labelAt: addsAt },
  ];
  const negEdges: EdgeSpec[] = (P.neg as Times).map(([u, v, w]) => ({
    a: String(u),
    b: String(v),
    at: makeAt + 6 + (w < 0 ? 18 : 0),
    width: w < 0 ? 6 : 5,
    color: w < 0 ? C.red : undefined,
    bend: w < 0 ? 0 : 0,
    label: <WLabel w={w < 0 ? `−${-w}` : w} color={w < 0 ? C.red : C.text} />,
  }));
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4]} keys={[{ at: T.s.a, step: 5 }]} />
      {/* ---------------- a, b: the proof picture ---------------- */}
      {(() => {
        const o = vis(f, claimAt + 2, proofOut, 14, 10);
        if (o <= 0) return null;
        const breathe = 1 + 0.012 * Math.sin((f / 90) * Math.PI * 2);
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              <ellipse cx={400} cy={600} rx={250 * breathe} ry={230 * breathe} fill={alpha(C.mint, 0.07)} stroke={alpha(C.mint, 0.55)} strokeWidth={3} strokeDasharray="12 10" />
            </svg>
            <div style={{ position: "absolute", left: 400, top: 338, translate: "-50% 0px", ...HEAD, fontSize: 22, letterSpacing: 4, color: C.mint, whiteSpace: "nowrap" }}>FINISHED · OFF THE HEAP</div>
          </div>
        );
      })()}
      <DagView
        at={claimAt + 6}
        until={proofOut}
        pos={PROOFP}
        r={34}
        fontSize={30}
        nodes={[
          { id: "s", label: <span style={{ ...MONO, textTransform: "none" }}>s</span>, at: claimAt + 6 },
          { id: "f1", label: "", at: claimAt + 10 },
          { id: "f2", label: "", at: claimAt + 14 },
          { id: "u", label: <span style={{ ...MONO, textTransform: "none" }}>u</span>, at: sayAt },
          { id: "x", label: <span style={{ ...MONO, textTransform: "none" }}>x</span>, at: anyAt + 6 },
          { id: "y", label: "", at: anyAt + 26 },
        ]}
        edges={proofEdges}
        nodeFx={[
          { at: claimAt + 6, until: proofOut, ids: ["s", "f1", "f2"], color: C.mint, fill: 0.35 },
          { at: sayAt, until: proofOut, ids: ["u"], color: C.red, fill: 0.45 },
          { at: anyAt + 6, until: proofOut, ids: ["x", "y"], color: C.amber, fill: 0.3 },
          { at: nothingAt, until: proofOut, ids: ["u"], color: C.mint, fill: 0.45 },
        ]}
        pulses={flow([ek("f2", "x"), ek("x", "y"), ek("y", "u")], addsAt + 10, proofOut, C.amber, 54, 18, 12)}
        rings={[
          { id: "u", at: sayAt, until: proofOut, color: C.red },
          { id: "x", at: costsAt, until: proofOut, color: C.amber },
        ]}
        notes={[
          { id: "u", at: sayAt + 6, until: proofOut, dy: -84, text: <TimePill states={[{ at: sayAt + 6, v: "d · JUST OFF", color: C.red }, { at: nothingAt, v: "d · FINAL ✓", color: C.mint }]} size={22} /> },
          { id: "x", at: anyAt + 16, until: proofOut, dy: 52, text: <TimePill states={[{ at: anyAt + 16, v: "STILL IN THE HEAP", color: C.amber }, { at: costsAt, v: "≥ d", color: C.amber }]} size={22} /> },
        ]}
      />
      <Column x={1120} y={290} w={690} at={claimAt} until={proofOut}>
        <Label size={22} color={C.red}>
          CLAIM
        </Label>
        <div style={{ marginTop: 10 }}>
          <Big size={62} color={C.text}>
            OFF THE HEAP ⇒ FINAL
          </Big>
        </div>
      </Column>
      <Readout x={1120} y={430} w={690} until={proofOut} states={[{ at: sayAt + 4, text: <Mono size={28} color={C.text}>u comes off at time d</Mono> }]} />
      <Readout x={1120} y={486} w={690} until={proofOut} states={[{ at: anyAt + 10, text: <Label size={24} color={C.amber}>ANY OTHER ROUTE LEAVES THROUGH x</Label> }]} />
      <Column x={1120} y={560} w={690} at={costsAt} until={proofOut}>
        <Mono size={28} color={C.text}>
          time(x) ≥ d <span style={{ color: C.muted, fontSize: 22 }}># u came off first</span>
        </Mono>
        <div style={{ marginTop: 14, opacity: prog(f, addsAt, 10, SOFT) }}>
          <Mono size={28} color={C.text}>
            route ≥ time(x) + (≥ 0)
          </Mono>
        </div>
        <div style={{ marginTop: 22, opacity: prog(f, nothingAt, 10, SOFT) }}>
          <Big size={52} color={C.mint}>
            NOTHING BEATS <span style={{ ...MONO, fontSize: 46, textTransform: "none" }}>d</span> ✓
          </Big>
        </div>
      </Column>
      <Column x={1500} y={760} w={300} at={whichAt} until={proofOut}>
        <Big size={120} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={oneFactAt + 6} until={proofOut} x={1120} y={800}>
        <Label size={24} color={C.amber}>
          ONE FACT CARRIES IT
        </Label>
      </Tag>

      {/* ---------------- c: one negative edge breaks it ---------------- */}
      <Column x={1080} y={290} w={720} at={cAt} until={dAt - 4}>
        <Chip text="D · NO NEGATIVE EDGES ✓" color={C.mint} solid size={28} />
      </Column>
      <DagView
        at={makeAt}
        until={dAt - 4}
        pos={NEGP}
        r={40}
        nodes={["1", "2", "3"].map((id, i) => ({ id, at: makeAt + i * 3 }))}
        edges={negEdges}
        nodeFx={[
          { at: makeAt + 8, until: dAt - 4, ids: ["1"], color: C.mint, fill: 0.4 },
          { at: node2At, until: dAt - 4, ids: ["2"], color: C.mint, fill: 0.4 },
          { at: thenAt, until: dAt - 4, ids: ["3"], color: C.mint, fill: 0.4 },
          { at: wasntAt, until: dAt - 4, ids: ["2"], color: C.red, fill: 0.45 },
        ]}
        edgeFx={[{ at: thenAt + 10, until: dAt - 4, keys: [ek(3, 2)], color: C.red, width: 7 }]}
        pulses={[
          { key: ek(1, 2), at: makeAt + 34, dur: 16, color: C.amber, r: 11 },
          { key: ek(1, 3), at: makeAt + 40, dur: 16, color: C.amber, r: 11 },
          { key: ek(3, 2), at: thenAt + 4, dur: 18, color: C.red, r: 11 },
          ...flow([ek(3, 2)], thenAt + 40, dAt - 4, C.red, 46, 18, 0, 10),
        ]}
        cursor={[
          { at: makeAt + 26, id: "1" },
          { at: node2At, id: "2" },
          { at: thenAt, id: "3" },
        ]}
        cursorUntil={wasntAt + 40}
        cursorColor={C.red}
        bursts={[
          { id: "1", at: makeAt + 26, color: C.mint },
          { id: "2", at: node2At, color: C.mint },
          { id: "3", at: thenAt, color: C.mint },
          { id: "2", at: wasntAt, color: C.red, size: 2.4, dur: 30 },
        ]}
        rings={[
          { id: "2", at: node2At, until: wasntAt, color: C.mint },
          { id: "2", at: wasntAt, until: dAt - 4, color: C.red },
        ]}
        notes={[
          { id: "1", at: makeAt + 8, until: dAt - 4, dy: 52, text: <TimePill states={[{ at: makeAt + 8, v: "0 ✓" }]} size={22} /> },
          { id: "2", at: node2At, until: dAt - 4, dy: -86, text: <TimePill states={[{ at: node2At, v: "OFF AT 2 · FINAL?", color: C.mint }, { at: wasntAt, v: "REALLY 1 ✗", color: C.red }]} size={22} /> },
          { id: "3", at: thenAt, until: dAt - 4, dy: 52, text: <TimePill states={[{ at: thenAt, v: "OFF AT 3" }]} size={22} /> },
        ]}
      />
      <Readout x={1080} y={380} w={720} until={dAt - 4} states={[{ at: thenAt + 20, text: <Mono size={28} color={C.red}>3 + (−2) = 1 &lt; 2</Mono> }]} />
      <Stamp text="NOT FINAL" at={wasntAt + 4} until={dAt - 8} x={1210} y={500} size={64} rotate={-6} color={C.red} />
      <Column x={1080} y={640} w={720} at={wasntAt + 30} until={dAt - 4}>
        <Label size={20} color={C.muted}>
          THE LAZY LOOP WOULD PUSH NODE 2 AGAIN,
        </Label>
        <Label size={20} color={C.muted} style={{ marginTop: 6 }}>
          BUT &quot;FINAL WHEN POPPED&quot; IS GONE
        </Label>
      </Column>
      <Column x={1080} y={720} w={720} at={bfAt} until={dAt - 4}>
        <Chip text="NEGATIVE EDGES → BELLMAN-FORD (STEP 2)" color={C.amber} size={26} />
      </Column>

      {/* ---------------- d: the cost ---------------- */}
      <Column x={170} y={300} w={900} at={eachAt} until={end}>
        <CheckLine at={eachAt}>EACH EDGE: CHECKED ONCE · AT MOST ONE PUSH</CheckLine>
        <div style={{ marginTop: 22 }}>
          <CheckLine at={logAt}>EACH PUSH OR POP: ABOUT log V</CheckLine>
        </div>
        <div style={{ marginTop: 34, opacity: prog(f, runAt, 10, SOFT), scale: String(0.94 + 0.06 * prog(f, runAt, 12, SOFT)), transformOrigin: "left center" }}>
          <Mono size={76} color={C.mint} style={{ textShadow: `0 0 ${12 + 14 * pulse(f, 54)}px ${alpha(C.mint, 0.25 + 0.2 * pulse(f, 54))}` }}>
            O((V + E) log V)
          </Mono>
        </div>
      </Column>
      <Tag at={dAt + 2} until={eachAt} x={170} y={300}>
        <Label size={26} color={C.text}>
          NOW THE COST
        </Label>
      </Tag>
      <Column x={1080} y={300} w={720} at={gridAt} until={end}>
        <Label size={24} color={C.text}>
          A 100 × 100 GRID · {fmtK(N.open.gridV)} CELLS · {fmtK(N.open.gridE)} MOVES
        </Label>
      </Column>
      <LogBars
        x={1080}
        y={370}
        w={700}
        lo={4}
        hi={9}
        until={end}
        bars={[
          { at: gridAt + 10, label: "DIJKSTRA · (V + E) log V", v: P.dijGrid, color: C.mint, note: `≈ ${sci(P.dijGrid)} · UNDER A MILLION` },
          { at: gridAt + 26, label: "BELLMAN-FORD · (V − 1) × E", v: P.gridBF, color: C.red, note: `≈ ${sci(P.gridBF)}` },
        ]}
      />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · TEMPLATE & VARIANTS — the template, minimax (1631, cp3, 778), a     *
 * stop limit (787)                                                          *
 * ======================================================================= */
const FLA: PosMap = { "0": [420, 580], "1": [700, 410], "2": [700, 750], "3": [980, 580] };
const FLB: PosMap = { "0": [1150, 480], "1": [1400, 345], "2": [1400, 615], "3": [1650, 480] };

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  const TL = TP.lines;
  const popAt = T.word("a", "Pop the smallest");
  const skipAt = T.word("a", "skip stale pairs");
  const pushAt = T.word("a", "push every improvement");
  const retAt = T.word("a", "Network Delay Time returns the largest time");
  const drillAt = T.word("a", "It's in the Drills");
  const bAt = T.s.b;
  const worstAt = T.word("b", "A route is as hard as its worst step");
  const maxAt = T.word("b", "So plus becomes max.");
  const stillAt = T.word("b", "The loop still works");
  const whatAt = T.word("b", "What's the least effort across this grid?");
  const cAt = T.s.c;
  const rdAt = T.word("c", "Moving only right and down");
  const totAt = T.word("c", "The route with the least total climbing");
  const swimAt = T.word("c", "Swim in Rising Water works the same way.");
  const dAt = T.s.d;
  const uselessAt = T.word("d", "A cheaper arrival with too many stops is useless");
  const notFinalAt = T.word("d", "so a price isn't final when popped");
  const sweepsAt = T.word("d", "Use step two's sweeps");
  const copyAt = T.word("d", "each from a copy of the last round");
  const roundAt = T.word("d", "Round i uses at most i flights.");
  const end = T.e.d + 30;
  const gridOut = dAt - 4;
  const rounds = TP.rounds as (number | null)[][];
  // the walker on the answer's route: its worst step so far, step by step (first lap)
  const WSTEP = 12;
  const WPAUSE = 8;
  const walkAt = cAt + 50;
  const effCells = TP.effRoute as [number, number][];
  const effSteps = effCells.slice(1).map(([r, c], i) => Math.abs((TP.grid as number[][])[r][c] - (TP.grid as number[][])[effCells[i][0]][effCells[i][1]]));
  const worstStates = [{ at: walkAt, v: "0" }, ...effSteps.map((_, i) => ({ at: walkAt + i * (WSTEP + WPAUSE) + WSTEP, v: String(Math.max(...effSteps.slice(0, i + 1))) }))];
  const roundT = [sweepsAt + 50, sweepsAt + 90, copyAt + 30];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- a: the template ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.template.w}
        fontSize={N.widths.template.fs}
        title="network_delay_time.py"
        code={TP.code}
        appearAt={T.s.a + 4}
        disappearAt={dAt}
        keys={[
          { at: T.s.a + 4, reveal: 18 },
          { at: popAt, hl: [TL.pop], color: C.red, tag: "POP THE SMALLEST" },
          { at: skipAt, hl: TL.stale, color: C.amber, tag: "SKIP STALE PAIRS" },
          { at: pushAt, hl: [TL.faster, ...TL.push], color: C.mint, tag: "PUSH EVERY IMPROVEMENT" },
          { at: retAt, hl: TL.answer, color: C.mint, tag: "THE LARGEST · OR −1" },
          { at: drillAt, hl: [], tag: "TEMPLATE SPRINT" },
          { at: maxAt, hl: [TL.faster, TL.push[0]], color: C.amber, tag: "+ → max" },
          { at: cAt, hl: [], tag: "MINIMAX" },
        ]}
        edits={[
          { line: TL.faster, text: "            if max(d, w) < dist[v]:     # its worst step", at: maxAt + 6 },
          { line: TL.push[0], text: "                dist[v] = max(d, w)", at: maxAt + 12 },
        ]}
      />
      {[
        { at: popAt, n: "1", text: "POP THE SMALLEST", color: C.red },
        { at: skipAt, n: "2", text: "SKIP STALE PAIRS", color: C.amber },
        { at: pushAt, n: "3", text: "PUSH EVERY IMPROVEMENT", color: C.mint },
      ].map((s, i) => (
        <Tag key={i} at={s.at} until={bAt} x={1040} y={300 + i * 78}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Chip text={s.n} color={s.color} solid size={26} />
            <Label size={30} color={C.text}>
              {s.text}
            </Label>
          </div>
        </Tag>
      ))}
      <Column x={1040} y={560} w={760} at={retAt} until={bAt}>
        <Code size={26} color={C.mint}>
          max(dist[1:]) · −1 IF ANY ∞
        </Code>
      </Column>
      <MaxScan x={1040} y={690} vals={N.small.dist as number[]} at={retAt + 20} until={bAt} label="THE FIVE NODES" />
      <MaxScan x={1040} y={810} vals={[0, 2, null]} at={retAt + 80} until={bAt} label="A NODE NEVER REACHED" />
      <Column x={1040} y={900} w={760} at={drillAt} until={bAt}>
        <Chip text="DRILLS → TEMPLATE SPRINT · TYPE IT FROM MEMORY" color={C.cyan} size={24} />
      </Column>

      {/* ---------------- b, c: Path With Minimum Effort ---------------- */}
      <ProblemTag id={1631} x={1000} y={262} at={bAt} until={gridOut} />
      <Tag at={worstAt} until={gridOut} x={1040} y={318}>
        <Label size={22} color={C.amber}>
          A ROUTE COSTS ITS WORST STEP
        </Label>
      </Tag>
      <HeightGrid
        x={1060}
        y={372}
        cell={116}
        grid={TP.grid as number[][]}
        at={worstAt + 4}
        until={gridOut}
        cellFx={[{ at: cAt, until: gridOut, cells: [[0, 0], [2, 2]], color: C.mint }]}
        routes={[
          { at: cAt + 6, until: gridOut, cells: TP.effRoute as [number, number][], color: C.mint, labels: true, dur: 40, walk: { from: walkAt, step: WSTEP, pause: WPAUSE } },
          { at: rdAt + 4, until: totAt, cells: TP.rdRoute as [number, number][], color: C.amber, dashed: true, labels: true, offset: 16, dur: 26, width: 6, walk: { from: rdAt + 30, step: WSTEP, pause: WPAUSE } },
          { at: totAt + 4, until: swimAt, cells: TP.totRoute as [number, number][], color: C.red, dashed: true, labels: true, offset: -16, dur: 26, width: 6, walk: { from: totAt + 30, step: WSTEP, pause: WPAUSE } },
        ]}
      />
      <Tag at={maxAt} until={cAt} x={1450} y={430}>
        <div>
          <Code size={26} color={C.amber}>
            d + w → max(d, w)
          </Code>
          <div style={{ marginTop: 10 }}>
            <Label size={20}>w = THE HEIGHT CHANGE</Label>
          </div>
        </div>
      </Tag>
      <Tag at={stillAt} until={cAt} x={1450} y={560}>
        <div style={{ width: 340, whiteSpace: "normal" }}>
          <Label size={22} color={C.mint} style={{ whiteSpace: "normal", lineHeight: 1.3 }}>
            A ROUTE NEVER GETS CHEAPER AS IT GROWS ✓
          </Label>
        </div>
      </Tag>
      {(() => {
        // a route's cost as it grows, step by step: it can stay level or rise, never drop (generic heights: no hint of the answer)
        const o = vis(f, stillAt + 6, whatAt - 4, 12, 10);
        if (o <= 0) return null;
        const H = [1, 2, 2, 3, 3, 4];
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: 1450, top: 640, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted }}>THE COST, STEP BY STEP</div>
            {H.map((h, i) => {
              const t = prog(f, stillAt + 14 + i * 22, 12, SOFT);
              if (t <= 0) return null;
              const w8 = prog(f, stillAt + 14 + H.length * 22, 24, EASE_IN_OUT);
              const lit = 1 - w8 * (0.5 - 0.5 * Math.sin((f / 40) * Math.PI * 2 - i * 0.8));
              return <div key={i} style={{ position: "absolute", left: 1450 + i * 52, top: 760 - h * 22 * t, width: 40, height: h * 22 * t, background: alpha(C.mint, 0.35 + 0.4 * lit), boxShadow: `0 0 ${10 * lit}px ${alpha(C.mint, 0.5)}`, clipPath: cut(4) }} />;
            })}
          </div>
        );
      })()}
      <Column x={1520} y={680} w={260} at={whatAt} until={cAt - 2}>
        <Big size={110} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={cAt + 2} until={gridOut} x={1450} y={400}>
        <Chip text={`A · ${TP.eff} ✓`} color={C.mint} solid size={30} />
      </Tag>
      <Tag at={cAt + 30} until={gridOut} x={1450} y={470}>
        <Label size={22} color={C.mint}>
          IT STEPS UP ONCE
        </Label>
      </Tag>
      <Column x={1450} y={530} w={340} at={walkAt} until={gridOut}>
        <Label size={20}>WORST STEP SO FAR</Label>
        <Morph dur={8} dy={10} style={{ height: 68, marginTop: 4 }} states={worstStates.map((s) => ({ at: s.at, text: <Big size={64} color={C.mint}>{s.v}</Big> }))} />
      </Column>
      <Readout x={1060} y={760} w={760} until={gridOut} states={[{ at: rdAt + 10, text: <Label size={24} color={C.amber}>{`RIGHT / DOWN ONLY: ${TP.effRD}`}</Label> }]} />
      <Readout x={1060} y={804} w={760} until={gridOut} states={[{ at: totAt + 10, text: <Label size={24} color={C.red}>{`LEAST TOTAL CLIMBING (${TP.tot}): WORST STEP ${TP.effTot}`}</Label> }]} />
      <Column x={1060} y={856} w={760} at={swimAt} until={gridOut}>
        <Chip text="#778 SWIM IN RISING WATER · max OVER THE CELLS' HEIGHTS" color={C.red} size={22} />
      </Column>

      {/* ---------------- d: Cheapest Flights Within K Stops ---------------- */}
      <ProblemTag id={787} x={1000} y={262} at={dAt + 2} until={end} />
      <DagView
        at={dAt + 4}
        until={end}
        pos={[
          { at: -1e6, pos: FLA },
          { at: sweepsAt, pos: FLB, dur: 26 } as PosKey,
        ]}
        r={40}
        fontSize={40}
        nodes={["0", "1", "2", "3"].map((id, i) => ({ id, at: dAt + 4 + i * 3 }))}
        edges={(TP.flights as Times).map(([u, v, w], i) => ({ a: String(u), b: String(v), at: dAt + 10 + i * 4, width: 5, bend: u === 2 && v === 0 ? 70 : 0, label: <WLabel w={w} size={24} /> }))}
        nodeFx={[
          { at: dAt + 10, until: end, ids: ["0"], color: C.red, fill: 0.35 },
          { at: dAt + 10, until: end, ids: ["3"], color: C.mint, fill: 0.2 },
        ]}
        edgeFx={[
          { at: uselessAt, until: sweepsAt, keys: [ek(0, 1), ek(1, 2), ek(2, 3)], color: C.amber, width: 7 },
          { at: notFinalAt, until: end, keys: [ek(0, 1), ek(1, 3)], color: C.mint, width: 7 },
        ]}
        pulses={[...flow([ek(0, 1), ek(1, 2), ek(2, 3)], uselessAt + 6, sweepsAt, C.amber, 50, 16, 10), ...flow([ek(0, 1), ek(1, 3)], notFinalAt + 30, end, C.mint, 50, 16, 10)]}
        notes={[
          { id: "0", at: dAt + 14, until: end, dy: 52, text: <Label size={20} color={C.red}>SRC</Label> },
          { id: "3", at: dAt + 14, until: end, dy: 52, text: <Label size={20} color={C.mint}>DST</Label> },
        ]}
      />
      <Readout x={1150} y={330} w={660} until={sweepsAt} states={[{ at: dAt + 30, text: <Label size={26} color={C.text}>k = 1 · AT MOST ONE STOP</Label> }]} />
      <Readout x={1150} y={400} w={660} until={sweepsAt} states={[{ at: uselessAt + 10, text: <Mono size={26} color={C.amber}>0 → 1 → 2 → 3 = 400 · 2 STOPS ✗</Mono> }]} />
      <Readout x={1150} y={456} w={660} until={sweepsAt} states={[{ at: notFinalAt + 20, text: <Mono size={26} color={C.mint}>0 → 1 → 3 = 700 · 1 STOP ✓</Mono> }]} />
      <Readout x={1150} y={530} w={660} until={sweepsAt} states={[{ at: notFinalAt + 40, text: <Label size={22} color={C.muted}>CHEAPER ISN&apos;T ALLOWED: POPPED ≠ FINAL</Label> }]} />
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.flights.w}
        fontSize={N.widths.flights.fs}
        title="cheapest_flights.py"
        code={TP.flightsCode}
        appearAt={sweepsAt}
        disappearAt={end}
        keys={[
          { at: sweepsAt, reveal: 10 },
          { at: sweepsAt + 40, hl: [TP.flightsLines.rounds], color: C.mint, tag: "k + 1 ROUNDS" },
          { at: copyAt, hl: [TP.flightsLines.copy, TP.flightsLines.relax[0], TP.flightsLines.relax[1]], color: C.amber, tag: "READ THE LAST ROUND'S COPY" },
          { at: roundAt, hl: [TP.flightsLines.rounds, TP.flightsLines.copy], color: C.mint, tag: "ROUND i: ≤ i FLIGHTS" },
        ]}
      />
      <Column x={1060} y={690} w={760} at={sweepsAt + 30} until={end}>
        <Label size={20}>PRICES · CITY 0 · 1 · 2 · 3</Label>
      </Column>
      {rounds.map((row, i) => (
        <Tag key={i} at={roundT[i]} until={end} x={1060} y={726 + i * 52}>
          <Mono size={26} color={i === rounds.length - 1 ? C.mint : C.text}>
            {`ROUND ${i}:  ${row.map((v) => (v === null ? "∞" : String(v)).padStart(3, " ")).join("  ")}`}
            {i === rounds.length - 1 ? <span style={{ color: C.mint }}>{"  ✓"}</span> : null}
          </Mono>
        </Tag>
      ))}
      <Column x={120} y={700} w={880} at={roundAt} until={end}>
        <Label size={22} color={C.red}>
          IN PLACE, 2 → 3 WOULD READ THIS ROUND&apos;S 200 → 400 ✗
        </Label>
      </Column>
    </>
  );
};
/* @end */
