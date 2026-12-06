import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle } from "../../components/Cards";
import { Chip, Stamp } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, HEAD, Label, LOOP, LoopRing, MONO, Morph, SOFT, Tag } from "./kit";
import { BadgeSpec, DagView, EdgeDim, EdgeFx, EdgePulse, EdgeSpec, ek, NodeFx, NodeNote, NodeRing, PosMap } from "./graph";
import { Card, CheckLine, Code, Column, Count, DistTable, flow, GridSweep, HeapCol, HeapItem, HeapState, Mono, Readout, RouteBurst, sci, sup, TimePill, WLabel, fmtK } from "./road";
import { Dijkstra, Prove, Template } from "./scenes_mid";
import { Outro, Stress } from "./scenes_end";
// every number, graph, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

type Times = number[][];
type Sweep = { rows: { u: number; v: number; w: number; before: number | null; after: number | null; ok: boolean }[]; dist: (number | null)[] };
type Ev = { k: string; t?: number; node?: number; u?: number; v?: number; w?: number; cand?: number; old?: number | null; ok?: boolean; best?: number; heap: number[][]; dist: (number | null)[] };
type HookLink = { u: number; v: number; w: number; leave: number; land: number; first: boolean };

/** directed, weighted edges with their time riding on them */
const wEdges = (times: Times, at: number | ((i: number) => number), extra?: (i: number) => Partial<EdgeSpec>): EdgeSpec[] =>
  times.map(([u, v, w], i) => ({
    a: String(u),
    b: String(v),
    at: typeof at === "number" ? at : at(i),
    width: 5,
    label: <WLabel w={w} />,
    ...(extra ? extra(i) : {}),
  }));
const ids = (n: number, from = 1) => Array.from({ length: n }, (_, i) => String(i + from));

/* ======================================================================= *
 * 01 · THE PROBLEM — the hook, LC 743, the solver's loop, steps 1 and 2    *
 * ======================================================================= */
const HOOKP: PosMap = { "1": [400, 600], "2": [750, 430], "3": [750, 770], "4": [1120, 430], "5": [1120, 770], "6": [1470, 600] };
const EX1P: PosMap = { "2": [1220, 570], "1": [1440, 450], "3": [1440, 690], "4": [1660, 690] };
const BFDP: PosMap = { "1": [1120, 470], "2": [1350, 345], "3": [1350, 600], "4": [1610, 600] };
const UNIT = 20; // frames per time unit while the signal races through the hook network

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p743 = PROBLEMS[743];
  /* b · the hook */
  const stepsAt = T.s.b;
  const ownAt = T.word("b", "every link takes its own time");
  const sendAt = T.word("b", "Send a signal from node one");
  const t0 = T.word("b", "it races down every link at once");
  const bOut = T.s.c - 4;
  const HL = O.hookLinks as HookLink[];
  const HD = O.hookDist as number[];
  const HS = O.hookSteps as number[];
  const arrive = (v: number) => t0 + HD[v - 1] * UNIT;
  const lastT = Math.max(...HD);
  const hookPulses: EdgePulse[] = HL.map((l) => ({ key: ek(l.u, l.v), at: t0 + l.leave * UNIT, dur: l.w * UNIT, color: l.first ? C.mint : C.amber, r: 10 }));
  // E12's view first: BFS step rings 0, 1, 2, 3
  const stepAt = (s: number) => stepsAt + 14 + s * 12;
  const hookBadges: BadgeSpec[] = ids(6).map((id, i) => ({ id, states: [{ at: stepAt(HS[i]), v: HS[i] }, { at: ownAt - 6, v: null }] }));
  const hookFx: NodeFx[] = [
    { at: sendAt + 4, until: t0 + 10, ids: ["1"], color: C.red, fill: 0.45 },
    ...ids(6).map((id, i) => ({ at: arrive(i + 1), until: bOut, ids: [id], color: C.mint, fill: 0.4 })),
  ];
  const hookEdgeFx: EdgeFx[] = HL.flatMap((l) =>
    l.first
      ? [{ at: t0 + l.land * UNIT, until: bOut, keys: [ek(l.u, l.v)], color: C.mint, width: 6 }]
      : [{ at: t0 + l.land * UNIT, until: t0 + l.land * UNIT + 22, keys: [ek(l.u, l.v)], color: C.amber, width: 6 }],
  );
  const hookDims: EdgeDim[] = HL.filter((l) => !l.first).map((l) => ({ at: t0 + l.land * UNIT + 18, until: bOut, keys: [ek(l.u, l.v)], amount: 0.6 }));
  const hookNotes: NodeNote[] = ids(6).map((id, i) => ({ id, at: arrive(i + 1) + 2, until: bOut, dy: -78, text: <TimePill states={[{ at: arrive(i + 1), v: `t = ${HD[i]}` }]} /> }));
  const lateNotes: NodeNote[] = HL.filter((l) => !l.first).map((l) => ({ id: String(l.v), at: t0 + l.land * UNIT, until: t0 + l.land * UNIT + 30, dy: 50, text: <Label size={18} color={C.amber}>{`${l.land} · TOO LATE`}</Label> }));
  /* c · LC 743 */
  const lcAt = T.s.c;
  const eachAt = T.word("c", "Each directed edge has a travel time");
  const kAt = T.word("c", "the signal starts at node k");
  const retAt = T.word("c", "Return when the last node gets it");
  const neverAt = T.word("c", "or minus one if some node never does");
  const cOut = T.s.d - 4;
  const EX = O.ex1 as { times: Times; n: number; k: number; dist: number[] };
  const exT0 = kAt + 30;
  const EXU = 18;
  /* e · constraints */
  const conAt = T.s.e + 6;
  const upAt = T.word("e", "Up to a hundred nodes");
  const sixAt = T.word("e", "six thousand edges");
  const zeroAt = T.word("e", "and times from zero to a hundred");
  const negAt = T.word("e", "No time is negative");
  const tryAt = T.word("e", "Trying every route is hopeless");
  const atomsAt = T.word("e", "more routes than atoms in the universe");
  const conOut = T.s.f - 2;
  const RB = O.routesBy as { m: number; edges: number; exact: number | null; mant: number; exp: number }[];
  /* f · brute force */
  const twoAt = T.s.f;
  const startAt = T.word("f", "Start node k at zero");
  const sweepAt = T.word("f", "Sweep every edge");
  const afterAt = T.word("f", "After i sweeps");
  const enoughAt = T.word("f", "so n minus one sweeps are enough");
  const bfAt = T.word("f", "That's Bellman-Ford");
  const passAt = T.word("f", "It passes");
  const gridAt = T.word("f", "But a hundred-by-hundred grid");
  const fEnd = T.e.f + 24;
  const BD = O.bfDemo as { times: Times; n: number; k: number; sweeps: Sweep[] };
  const CHK = 22; // frames per edge check
  const sw0 = sweepAt + 24;
  const checkAt = (s: number, i: number) => sw0 + (s * BD.times.length + i) * CHK;
  const sweepDone = (s: number) => checkAt(s, BD.times.length - 1) + CHK;
  // the time under each demo node: start values, then every improvement as it happens
  const bfPill = (node: number) => {
    const states: { at: number; v: string; color?: string }[] = [{ at: startAt, v: node === BD.k ? "0" : "∞", color: node === BD.k ? C.mint : C.muted }];
    BD.sweeps.forEach((s, si) =>
      s.rows.forEach((r, ri) => {
        if (r.ok && r.v === node) states.push({ at: checkAt(si, ri) + 12, v: String(r.after), color: C.amber });
      }),
    );
    return states;
  };
  const bfPulses: EdgePulse[] = [];
  const bfFx: EdgeFx[] = [];
  BD.sweeps.forEach((s, si) =>
    s.rows.forEach((r, ri) => {
      const a = checkAt(si, ri);
      bfPulses.push({ key: ek(r.u, r.v), at: a, dur: 12, color: r.ok ? C.mint : alpha(C.text, 0.5), r: r.ok ? 10 : 7 });
      if (r.ok) bfFx.push({ at: a + 10, until: a + 26, keys: [ek(r.u, r.v)], color: C.mint, width: 7 });
    }),
  );
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: the hook ---------------- */}
      <Tag at={stepsAt + 6} until={ownAt - 4} x={960} y={300} center>
        <Label size={26} color={C.amber}>
          EPISODE 12 · BFS COUNTS STEPS: 0 · 1 · 2 · 3
        </Label>
      </Tag>
      <Tag at={ownAt + 4} until={sendAt} x={960} y={300} center>
        <Label size={26} color={C.text}>
          A REAL NETWORK · EVERY LINK TAKES ITS OWN TIME
        </Label>
      </Tag>
      <Tag at={t0 + 4} until={bOut} x={960} y={300} center>
        <Label size={26} color={C.mint}>
          EACH NODE HEARS IT FIRST ALONG ITS FASTEST ROUTE
        </Label>
      </Tag>
      <Count
        x={170}
        y={262}
        w={260}
        label="TIME"
        at={sendAt}
        until={bOut}
        size={72}
        color={C.mint}
        states={Array.from({ length: lastT + 1 }, (_, u) => ({ at: u === 0 ? sendAt : t0 + u * UNIT, v: String(u) }))}
      />
      <DagView
        at={stepsAt}
        until={bOut}
        pos={HOOKP}
        r={40}
        nodes={ids(6).map((id, i) => ({ id, at: stepsAt + i * 3 }))}
        edges={wEdges(O.hook as Times, (i) => stepsAt + 8 + i * 3, () => ({ labelAt: ownAt + 2 }))}
        badges={hookBadges}
        nodeFx={hookFx}
        edgeFx={hookEdgeFx}
        dims={hookDims}
        pulses={hookPulses}
        notes={[...hookNotes, ...lateNotes]}
        rings={[
          { id: "1", at: sendAt + 4, until: t0 + 12, color: C.red },
          { id: "6", at: arrive(6), until: bOut, color: C.mint },
        ]}
      />
      <Tag at={arrive(6) + 8} until={bOut} x={1470} y={736} center>
        <Label size={22} color={C.mint}>
          THE LAST NODE · t = {lastT}
        </Label>
      </Tag>

      {/* ---------------- c: LC 743 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={170} y={262}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p743.id} · ${p743.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p743.difficulty.toUpperCase()} · ≈${p743.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={170} y={470} w={880} at={eachAt} until={cOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Code size={28} color={C.text}>
            times[i] = [u, v, w]
          </Code>
          <Label size={24} color={C.muted}>
            u → v TAKES w
          </Label>
        </div>
        <div style={{ marginTop: 22, opacity: prog(f, kAt, 10, SOFT) }}>
          <Label size={26} color={C.text}>
            THE SIGNAL STARTS AT NODE <span style={{ ...MONO, color: C.red, textTransform: "none" }}>k</span>
          </Label>
        </div>
        <div style={{ marginTop: 30, opacity: prog(f, retAt, 10, SOFT) }}>
          <Big size={50} color={C.mint}>
            RETURN: WHEN THE LAST NODE HEARS IT
          </Big>
        </div>
        <div style={{ marginTop: 16, opacity: prog(f, neverAt, 10, SOFT) }}>
          <Label size={26} color={C.red}>
            A NODE IT NEVER REACHES → −1
          </Label>
        </div>
      </Column>
      <Card x={1110} y={280} w={690} h={560} at={eachAt - 6} until={cOut} title="EXAMPLE 1">
        <div style={{ position: "absolute", left: 26, top: 62 }}>
          <Mono size={22} color={C.cyan}>
            times = [[2,1,1],[2,3,1],[3,4,1]] · k = 2
          </Mono>
        </div>
        <div style={{ position: "absolute", left: 26, top: 498, opacity: prog(f, exT0 + 2 * EXU + 12, 10, SOFT) }}>
          <Label size={24} color={C.mint}>
            THE LAST NODE: 4, AT t = 2 → RETURN 2
          </Label>
        </div>
      </Card>
      <DagView
        at={eachAt + 2}
        until={cOut}
        pos={EX1P}
        r={34}
        fontSize={36}
        nodes={ids(4).map((id) => ({ id, at: eachAt + 2 }))}
        edges={wEdges(EX.times, (i) => eachAt + 8 + i * 4, () => ({ width: 4 }))}
        nodeFx={[
          { at: kAt, until: cOut, ids: ["2"], color: C.red, fill: 0.4 },
          ...ids(4)
            .filter((id) => id !== "2")
            .map((id) => ({ at: exT0 + EX.dist[Number(id) - 1] * EXU, until: cOut, ids: [id], color: C.mint, fill: 0.35 })),
        ]}
        pulses={EX.times.map(([u, v, w]) => ({ key: ek(u, v), at: exT0 + EX.dist[u - 1] * EXU, dur: w * EXU, color: C.mint }))}
        notes={[
          { id: "2", at: kAt + 2, until: cOut, dy: 50, text: <span style={{ ...MONO, fontSize: 26, color: C.red }}>k</span> },
          ...ids(4)
            .filter((id) => id !== "2")
            .map((id) => ({ id, at: exT0 + EX.dist[Number(id) - 1] * EXU, until: cOut, dy: 48, text: <TimePill states={[{ at: exT0 + EX.dist[Number(id) - 1] * EXU, v: `t = ${EX.dist[Number(id) - 1]}` }]} size={22} /> })),
        ]}
        rings={[{ id: "4", at: exT0 + 2 * EXU, until: cOut, color: C.mint }]}
      />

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
      <Column x={170} y={280} w={820} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 330, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 26, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          {[
            { at: upAt, text: "1 ≤ k ≤ n ≤ 100" },
            { at: sixAt, text: "1 ≤ times.length ≤ 6000" },
            { at: zeroAt, text: "0 ≤ wᵢ ≤ 100" },
          ].map((row, i) => (
            <div key={i} style={{ position: "absolute", left: 36, top: 88 + i * 66, opacity: prog(f, row.at, 10, SOFT), translate: `${(1 - prog(f, row.at, 10, SOFT)) * 14}px 0px` }}>
              <Mono size={36} color={C.text}>
                {i === 2 ? (
                  <>
                    <span
                      style={{
                        color: prog(f, negAt, 10, SOFT) > 0 ? C.mint : C.text,
                        textShadow: prog(f, negAt, 10, SOFT) > 0 ? `0 0 ${14 + 8 * pulse(f, 40)}px ${alpha(C.mint, 0.8 * prog(f, negAt, 10, SOFT))}` : undefined,
                      }}
                    >
                      0 ≤
                    </span>{" "}
                    wᵢ ≤ 100
                  </>
                ) : (
                  row.text
                )}
              </Mono>
            </div>
          ))}
          <div style={{ position: "absolute", left: 450, top: 228, opacity: prog(f, negAt, 10, SOFT), scale: String(0.9 + 0.1 * prog(f, negAt, 10, SOFT)) }}>
            <Chip text="NO NEGATIVE TIMES" color={C.mint} solid size={26} />
          </div>
        </div>
      </Column>
      <Tag at={tryAt} until={conOut} x={1440} y={280} center>
        <Label size={26} color={C.amber}>
          TRY EVERY ROUTE?
        </Label>
      </Tag>
      <RouteBurst cx={1440} cy={500} r={160} m={9} at={tryAt + 4} until={conOut} />
      <Readout
        x={1090}
        y={740}
        w={720}
        until={conOut}
        states={[
          { at: tryAt + 12, text: <Mono size={26} color={C.amber}>{`${RB[0].m} NODES: ${fmtK(RB[0].exact ?? 0)} ROUTES`}</Mono> },
          { at: tryAt + 60, text: <Mono size={26} color={C.amber}>{`${RB[1].m} NODES: ${RB[1].mant}·10${sup(RB[1].exp)} ROUTES`}</Mono> },
          { at: atomsAt - 20, text: <Mono size={26} color={C.red}>{`${RB[2].m} NODES · ${fmtK(RB[2].edges)} EDGES: ${RB[2].mant}·10${sup(RB[2].exp)}`}</Mono> },
        ]}
      />
      <Column x={1090} y={800} w={720} at={atomsAt} until={conOut}>
        <Label size={24} color={C.muted}>
          ATOMS IN THE UNIVERSE ≈ 10⁸⁰
        </Label>
      </Column>
      <Stamp text="HOPELESS" at={atomsAt + 26} until={conOut - 4} x={1450} y={868} size={56} rotate={-5} color={C.red} />

      {/* ---------------- f: step 2, brute force (Bellman-Ford) ---------------- */}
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
          { at: twoAt + 2, reveal: 9 },
          { at: startAt, hl: [2, 3], color: C.mint, tag: "k = 0 · EVERY OTHER = ∞" },
          { at: sweepAt, hl: [5, 6, 7], color: C.amber, tag: "SWEEP EVERY EDGE" },
          { at: afterAt, hl: [4], color: C.amber, tag: "n − 1 SWEEPS" },
          { at: bfAt, hl: [4, 5, 6, 7], color: C.mint, tag: "BELLMAN-FORD" },
          { at: passAt, hl: [8, 9], color: C.mint, tag: "THE ORACLE ✓" },
        ]}
      />
      <DagView
        at={startAt - 6}
        until={gridAt - 4}
        pos={BFDP}
        r={36}
        fontSize={38}
        nodes={ids(4).map((id, i) => ({ id, at: startAt - 6 + i * 3 }))}
        edges={wEdges(BD.times, (i) => startAt + i * 4, () => ({ width: 4 }))}
        nodeFx={[{ at: startAt, until: fEnd, ids: ["1"], color: C.mint, fill: 0.35 }]}
        edgeFx={bfFx}
        pulses={[...bfPulses, ...flow([ek(1, 2), ek(2, 3), ek(3, 4)], sweepDone(2) + 6, fEnd, C.mint, 48, 16, 8)]}
        notes={ids(4).map((id) => ({ id, at: startAt, until: fEnd, dy: id === "2" ? -84 : 50, text: <TimePill states={bfPill(Number(id))} size={24} /> }))}
      />
      <Tag at={sweepAt} until={gridAt - 4} x={1060} y={705}>
        <Label size={20}>EDGES, IN THIS ORDER</Label>
      </Tag>
      {BD.times.map(([u, v, w], i) => {
        // one chip per edge; a cursor runs along the row, a successful check flashes mint
        const t = prog(f, sweepAt + i * 4, 10, SOFT);
        if (t <= 0 || f > gridAt + 8) return null;
        const out = prog(f, gridAt - 4, 10, EASE_IN_OUT);
        let flash = 0;
        let miss = 0;
        BD.sweeps.forEach((s, si) => {
          const a = checkAt(si, i);
          const w8 = prog(f, a + 4, 5, SOFT) * (1 - prog(f, a + CHK - 2, 6, EASE_IN_OUT));
          if (s.rows[i].ok) flash = Math.max(flash, w8);
          else miss = Math.max(miss, w8);
        });
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 1060 + i * 186,
              top: 742,
              width: 170,
              height: 58,
              opacity: t * (1 - out),
              background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
              border: `3px solid ${mixCss(mixCss(C.line, alpha(C.text, 0.5), miss), C.mint, flash)}`,
              boxShadow: flash > 0 ? `0 0 ${18 * flash}px ${alpha(C.mint, 0.5 * flash)}` : undefined,
              clipPath: cut(8),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              ...MONO,
              fontSize: 24,
              color: C.text,
            }}
          >
            {u}→{v} · {w}
          </div>
        );
      })}
      {f >= sw0 && f < sweepDone(2) + 8
        ? (() => {
            // the cursor: a frame that slides from chip to chip, one check every CHK frames
            const k = Math.min(BD.sweeps.length * BD.times.length - 1, Math.max(0, Math.floor((f - sw0) / CHK)));
            const i = k % BD.times.length;
            const prevI = k === 0 ? 0 : (k - 1) % BD.times.length;
            // a new sweep starts: the cursor glides back to the first edge (a little slower), never jumps
            const frac = Math.min(1, Math.max(0, (f - sw0 - k * CHK) / (prevI > i ? 10 : 5)));
            const x = 1060 + (prevI + (i - prevI) * EASE_IN_OUT(frac)) * 186;
            const o = prog(f, sw0, 6, SOFT) * (1 - prog(f, sweepDone(2), 8, EASE_IN_OUT));
            return <div style={{ position: "absolute", left: x - 6, top: 736, width: 182, height: 70, border: `3px solid ${C.amber}`, clipPath: cut(10), boxSizing: "border-box", opacity: o, boxShadow: `0 0 16px ${alpha(C.amber, 0.5)}` }} />;
          })()
        : null}
      <Readout
        x={1060}
        y={824}
        w={740}
        until={gridAt - 4}
        states={BD.sweeps.map((_, s) => ({
          at: checkAt(s, 0) - 2,
          text: (
            <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
              <Big size={40} color={C.amber}>{`SWEEP ${s + 1} / ${BD.n - 1}`}</Big>
              <span style={{ opacity: prog(f, sweepDone(s), 10, SOFT) }}>
                <Label size={20} color={C.mint}>{`≤ ${s + 1} EDGE${s ? "S" : ""}: RIGHT ✓`}</Label>
              </span>
            </div>
          ),
        }))}
      />
      <Column x={120} y={688} w={880} at={bfAt} until={fEnd}>
        <Mono size={26} color={C.text}>
          {`99 SWEEPS × ${fmtK(6000)} EDGES = ${fmtK(O.bfSteps)} STEPS ≈ ${O.bfSec} s`}
        </Mono>
        <div style={{ marginTop: 16, opacity: prog(f, passAt, 10, SOFT) }}>
          <Chip text="PASSES ✓ · KEEP IT AS YOUR ORACLE" color={C.mint} solid size={24} />
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, gridAt, 10, SOFT) }}>
          <Mono size={26} color={C.red}>
            {`100 × 100 GRID: ${fmtK(O.gridV - 1)} × ${fmtK(O.gridE)} ≈ ${sci(O.gridBF)} ≈ ${O.gridBFSec} s ✗`}
          </Mono>
        </div>
      </Column>
      {/* a 100 x 100 grid of moves: one bright band = one sweep over all 39,600 moves, 9,999 times */}
      <Tag at={gridAt} until={fEnd} x={1150} y={290}>
        <Label size={22} color={C.red}>
          100 × 100 GRID · EVERY SWEEP READS ALL {fmtK(O.gridE)} MOVES
        </Label>
      </Tag>
      <GridSweep x={1180} y={350} n={22} cell={19} gap={3} at={gridAt + 2} until={fEnd} period={40} />
      <Count
        x={1700}
        y={350}
        w={110}
        label="SWEEP"
        at={gridAt + 8}
        until={fEnd}
        size={48}
        color={C.red}
        states={[
          { at: gridAt + 8, v: "1" },
          { at: gridAt + 48, v: "2" },
          { at: gridAt + 88, v: "3" },
          { at: gridAt + 112, v: "…" },
        ]}
      />
      <Tag at={gridAt + 112} until={fEnd} x={1700} y={460}>
        <Label size={22} color={C.red}>
          OF {fmtK(O.gridV - 1)}
        </Label>
      </Tag>
      <Tag at={enoughAt} until={bfAt} x={170} y={700}>
        <Label size={22} color={C.amber}>
          A BEST ROUTE NEVER NEEDS MORE THAN n − 1 EDGES
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — five nodes (cp1), the BFS trap, Dijkstra by hand      *
 * ======================================================================= */
const P5: PosMap = { "1": [240, 560], "2": [470, 370], "3": [790, 370], "4": [600, 760], "5": [920, 760] };
const TRAPP: PosMap = { "1": [1180, 800], "2": [1380, 690], "3": [1580, 800] };
const heapId = (t: number, node: number) => `${t}-${node}`;

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const G = S.times as Times;
  /* a */
  const fiveAt = T.word("a", "Five nodes");
  const srcAt = T.word("a", "the signal starts at node one");
  const howAt = T.word("a", "How long until all five have it?");
  /* b */
  const bAt = T.s.b;
  const lastAt = T.word("b", "Node five is last");
  const directAt = T.word("b", "The direct road to node four");
  const RU = 11; // frames per time unit in the race
  const raceAt = directAt + 6;
  const longIn = raceAt + 6 * RU; // 1 -> 2 -> 3 -> 4 = 2 + 3 + 1
  const directIn = raceAt + 9 * RU; // 1 -> 4 = 9
  const bfsAt = T.word("b", "Episode twelve's BFS");
  const thirteenAt = T.word("b", "so it says thirteen");
  const trapAt = T.word("b", "Three nodes are enough to fool it.");
  const bOut = T.s.c - 4;
  /* c, d: the run, every event cued by the narration (the events themselves come from compute_numbers' trace) */
  const fixAt = T.s.c;
  const heapAt = T.word("c", "using a heap");
  const cues = [
    T.word("c", "Pop node one"),
    T.word("c", "node two gets two"),
    T.word("c", "node four gets nine"),
    T.word("c", "Pop node two"),
    T.word("c", "node three gets five"),
    T.word("c", "Node four would get ten"),
    T.word("d", "Pop node three"),
    T.word("d", "node four drops to six"),
    T.word("d", "The six comes off first"),
    T.word("d", "node five gets ten"),
    T.word("d", "Then the old nine comes off"),
    T.word("d", "Pop node five"),
  ];
  const pushedAgainAt = T.word("d", "and it's pushed again");
  const twiceAt = T.word("d", "Now it's in the heap twice.");
  const staleAt = T.word("d", "stale, so skip it");
  const answerAt = T.word("d", "the answer is ten");
  const notFasterAt = T.word("c", "not faster");
  const end = T.e.d + 30;
  const EV = (S.trace as unknown as Ev[]).slice(1);
  // heap states: the start pair at heapAt, then the heap after each event (a push shows when its relaxation is spoken)
  const items: Record<string, HeapItem> = { [heapId(0, 1)]: { t: 0, node: 1 } };
  const heapStates: HeapState[] = [{ at: heapAt, ids: [heapId(0, 1)] }];
  const tableStates: { at: number; vals: (number | null)[] }[] = [{ at: fixAt + 8, vals: (S.trace as unknown as Ev[])[0].dist }];
  const finals: { at: number; i: number }[] = [];
  const pulses5: EdgePulse[] = [];
  const fx5: EdgeFx[] = [];
  const cursor: { at: number; id: string }[] = [];
  const readout: { at: number; text: React.ReactNode }[] = [];
  EV.forEach((e, i) => {
    const at = cues[i];
    e.heap.forEach(([t, node]) => (items[heapId(t, node)] = { t, node }));
    // node 4's second push shows when it's spoken; the stale pair leaves the heap on "skip it"
    const heapAtEv = e.k === "relax" && e.ok && e.u === 3 ? pushedAgainAt : e.k === "stale" ? staleAt + 8 : at;
    // one readout line per event, straight from the trace
    if (e.k === "pop") readout.push({ at, text: <Mono size={24} color={C.text}>{`POP (${e.t}, NODE ${e.node})`}</Mono> });
    if (e.k === "relax")
      readout.push({
        at,
        text: <Mono size={24} color={e.ok ? C.amber : C.red}>{`${e.u} → ${e.v}: ${(e.cand as number) - (e.w as number)} + ${e.w} = ${e.cand} ${e.ok ? "<" : "≥"} ${e.old === null ? "∞" : e.old}${e.ok ? "" : " · SKIP"}`}</Mono>,
      });
    if (e.k === "stale") readout.push({ at, text: <Mono size={24} color={C.red}>{`POP (${e.t}, NODE ${e.node}): ${e.t} > ${e.best} → STALE · SKIP`}</Mono> });
    heapStates.push({ at: heapAtEv, ids: e.heap.map(([t, node]) => heapId(t, node)) });
    tableStates.push({ at, vals: e.dist });
    if (e.k === "pop") {
      finals.push({ at: at + 6, i: (e.node as number) - 1 });
      cursor.push({ at, id: String(e.node) });
    }
    if (e.k === "relax") {
      pulses5.push({ key: ek(e.u as number, e.v as number), at: at - 10, dur: 14, color: e.ok ? C.amber : C.red, r: 10 });
      if (e.ok) fx5.push({ at: at - 2, until: at + 26, keys: [ek(e.u as number, e.v as number)], color: C.amber, width: 7 });
      else fx5.push({ at: at - 2, until: at + 60, keys: [ek(e.u as number, e.v as number)], color: C.red, width: 6 });
    }
  });
  const popOf = (node: number) => EV.findIndex((e) => e.k === "pop" && e.node === node);
  const staleIdx = EV.findIndex((e) => e.k === "stale");
  const staleId = heapId(EV[staleIdx].t as number, EV[staleIdx].node as number);
  const twinIds = Object.keys(items).filter((id) => items[id].node === 4);
  const routeKeys = [ek(1, 2), ek(2, 3), ek(3, 4), ek(4, 5)];
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: T.s.a, step: 3 }]} />
      {/* ---------------- the five-node network (whole scene) ---------------- */}
      <DagView
        at={fiveAt - 4}
        until={end}
        pos={P5}
        r={40}
        nodes={ids(5).map((id, i) => ({ id, at: fiveAt - 4 + i * 4 }))}
        edges={wEdges(G, (i) => fiveAt + 18 + i * 9)}
        nodeFx={[
          { at: fiveAt + 6, until: fixAt, ids: ["1"], color: C.red, fill: 0.35 },
          { at: lastAt, until: bOut, ids: ["5"], color: C.mint, fill: 0.45 },
          ...ids(5).map((id) => ({ at: cues[popOf(Number(id))] + 6, until: end, ids: [id], color: C.mint, fill: 0.4 })),
          { at: bfsAt + 20, until: bOut, ids: ["4", "5"], color: C.red, fill: 0.3 },
        ]}
        edgeFx={[
          { at: lastAt, until: bOut, keys: routeKeys, color: C.mint, width: 7 },
          { at: directAt, until: bOut, keys: [ek(1, 4)], color: C.amber, width: 7 },
          ...fx5,
          { at: answerAt, until: end, keys: routeKeys, color: C.mint, width: 6 },
        ]}
        dims={[{ at: bfsAt, until: bOut, keys: routeKeys.filter((k) => k !== ek(1, 2)), amount: 0.55 }]}
        pulses={[
          ...flow(routeKeys, lastAt + 6, directAt, C.mint, 50, 18, 9),
          // the race: both leave node 1 together; the three-link route lands at 6, the direct link at 9
          { key: ek(1, 2), at: raceAt, dur: 2 * RU, color: C.mint, r: 14 },
          { key: ek(2, 3), at: raceAt + 2 * RU, dur: 3 * RU, color: C.mint, r: 14 },
          { key: ek(3, 4), at: raceAt + 5 * RU, dur: 1 * RU, color: C.mint, r: 14 },
          { key: ek(1, 4), at: raceAt, dur: 9 * RU, color: C.amber, r: 14 },
          ...flow([ek(1, 4), ek(4, 5)], bfsAt + 8, trapAt - 6, C.red, 44, 16, 10),
          ...pulses5,
          ...flow(routeKeys, answerAt + 6, end, C.mint, 50, 18, 9),
        ]}
        bursts={[
          ...ids(5).map((id, i) => ({ id, at: fiveAt - 2 + i * 4, color: C.muted, size: 1.1, dur: 22 })),
          ...Array.from({ length: 12 }, (_, k) => ({ id: "1", at: srcAt + 4 + k * 34, color: C.red, size: 2.2, dur: 30 })).filter((b) => b.at + 30 < T.s.b),
          { id: "4", at: longIn, color: C.mint, size: 2.2, dur: 28 },
          { id: "4", at: directIn, color: C.amber, size: 2.2, dur: 28 },
          ...cues.map((at, i) => ({ id: String(EV[i].node ?? EV[i].v), at, color: EV[i].k === "pop" ? C.mint : EV[i].k === "stale" ? C.red : C.amber, size: EV[i].k === "pop" ? 1.6 : 1.0, dur: 24 })).filter((_, i) => EV[i].k !== "relax" || EV[i].ok),
        ]}
        rings={[
          { id: "1", at: fiveAt + 6, until: howAt + 30, color: C.red } as NodeRing,
          { id: "5", at: lastAt, until: directAt, color: C.mint },
        ]}
        notes={[
          { id: "1", at: fiveAt + 8, until: howAt + 40, dy: 50, text: <Label size={20} color={C.red}>START</Label> },
          // BFS's first arrivals (red where they're wrong)
          ...(S.bfsOrder as number[]).slice(1).map((v, i) => ({
            id: String(v),
            at: bfsAt + 16 + i * 14,
            until: bOut,
            dy: v === 2 || v === 3 ? -92 : 52,
            text: <TimePill states={[{ at: bfsAt + 16 + i * 14, v: `BFS ${(S.bfs as number[])[v - 1]}`, color: (S.bfs as number[])[v - 1] !== (S.dist as number[])[v - 1] ? C.red : C.muted }]} size={22} />,
          })),
          // final times, mint, the moment a node comes off the heap
          ...ids(5).map((id) => ({ id, at: cues[popOf(Number(id))] + 6, until: end, dy: id === "2" || id === "3" ? -92 : 52, text: <TimePill states={[{ at: cues[popOf(Number(id))] + 6, v: `${(S.dist as number[])[Number(id) - 1]} ✓` }]} size={22} /> })),
        ]}
        cursor={cursor}
        cursorUntil={end}
        cursorColor={C.red}
      />
      <Column x={1100} y={420} w={300} at={howAt} until={T.s.b - 2}>
        <Big size={150} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={howAt + 6} until={T.s.b - 2} x={1100} y={640}>
        <Label size={26} color={C.amber}>
          HOW LONG UNTIL ALL FIVE HAVE IT?
        </Label>
      </Tag>

      {/* ---------------- b: the answer, the long way round, BFS's mistake, the smallest trap ---------------- */}
      <Column x={1080} y={290} w={720} at={bAt} until={bOut}>
        <Chip text={`B · ${S.answer} ✓`} color={C.mint} solid size={30} />
      </Column>
      <Readout x={1080} y={372} w={720} until={bOut} states={[{ at: lastAt + 4, text: <Mono size={28} color={C.mint}>1 → 2 → 3 → 4 → 5 = 2 + 3 + 1 + 4 = {S.answer}</Mono> }]} />
      <Readout x={1080} y={428} w={720} until={bOut} states={[{ at: directAt + 6, text: <Mono size={28} color={C.amber}>TO NODE 4: 1 LINK = 9 · 3 LINKS = 6</Mono> }]} />
      <Tag at={longIn} until={bfsAt - 4} x={748} y={662}>
        <Big size={60} color={C.mint}>
          6 ✓
        </Big>
      </Tag>
      <Tag at={directIn} until={bfsAt - 4} x={392} y={772}>
        <Big size={60} color={C.amber}>
          9 ✗
        </Big>
      </Tag>
      <Readout x={1080} y={484} w={720} until={bOut} states={[{ at: thirteenAt - 6, text: <Label size={26} color={C.red}>{`E12'S BFS: THE FIRST ROUTE WINS → ${S.bfsAnswer} ✗`}</Label> }]} />
      <Card x={1080} y={560} w={720} h={340} at={trapAt} until={bOut} title="THE SMALLEST TRAP · FOUND BY A SEARCH">
        <div style={{ position: "absolute", left: 470, top: 76, opacity: prog(f, trapAt + 30, 10, SOFT) }}>
          <Label size={24} color={C.red}>
            BFS: {S.trapBfs} ✗
          </Label>
          <div style={{ marginTop: 10 }}>
            <Label size={24} color={C.mint}>
              TRUE: {S.trapTrue} ✓
            </Label>
          </div>
        </div>
      </Card>
      <DagView
        at={trapAt + 6}
        until={bOut}
        pos={TRAPP}
        r={32}
        fontSize={34}
        nodes={ids(3).map((id) => ({ id, at: trapAt + 6 }))}
        edges={wEdges(S.trap as Times, (i) => trapAt + 10 + i * 5, () => ({ width: 4 }))}
        edgeFx={[
          { at: trapAt + 30, until: bOut, keys: [ek(1, 3)], color: C.red, width: 6 },
          { at: trapAt + 30, until: bOut, keys: [ek(1, 2), ek(2, 3)], color: C.mint, width: 6 },
        ]}
      />

      {/* ---------------- c, d: Dijkstra by hand ---------------- */}
      <Tag at={fixAt + 4} until={heapAt + 20} x={1060} y={250}>
        <Label size={24} color={C.mint}>
          ALWAYS EXPAND THE SMALLEST TIME SO FAR
        </Label>
      </Tag>
      <DistTable x={1060} y={320} at={fixAt + 8} until={end} states={tableStates} final={finals} hot={[{ at: notFasterAt - 30, until: notFasterAt + 40, i: 3, color: C.red }]} />
      <HeapCol
        x={1060}
        y={520}
        at={heapAt - 4}
        until={end}
        title={
          <span>
            HEAP · <span style={{ textTransform: "none", ...MONO, fontSize: 22 }}>(time, node)</span>
          </span>
        }
        states={heapStates}
        items={items}
        roles={[...twinIds.map((id) => ({ at: twiceAt, until: cues[8], id, color: C.red }))]}
        stale={[{ at: cues[staleIdx] + 6, id: staleId }]}
      />
      <Tag at={twiceAt + 6} until={cues[8]} x={1430} y={600}>
        <Label size={22} color={C.red}>
          NODE 4 · TWICE
        </Label>
      </Tag>
      <Readout x={1060} y={810} w={740} until={end} dur={8} states={[...readout, { at: answerAt, text: <Label size={28} color={C.mint}>{`HEAP EMPTY · ANSWER = max = ${S.answer} ✓`}</Label> }]} />
      <Tag at={notFasterAt - 4} until={notFasterAt + 70} x={415} y={560} center>
        <WLabel w="10 ≥ 9 ✗" color={C.red} size={22} />
      </Tag>
    </>
  );
};
/* @end */

export const EP15_SCENES = {
  open: Open,
  small: Small,
  dijkstra: Dijkstra,
  prove: Prove,
  template: Template,
  stress: Stress,
  outro: Outro,
};
