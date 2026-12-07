import React from "react";
import { C, cut, FONT } from "../../theme";
import { alpha, EASE_IN_OUT, mix, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, glide, HEAD, Label, LoopRing, MatchGrid, MONO, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Column, Mono, Readout, Sheen } from "./parts";
import { Axis, Bar, Column2, EventChip, fmtIv, LaneLabel, NL, nx, Probe, StepChart, sweepV } from "./line";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

type Ev = { x: number; d: 1 | -1; k: number; count: number };

/* ======================================================================= *
 * 06 · THE SWEEP LINE — LC 2406: inclusive ends, the deepest point, +1 / −1 *
 * events, the tie at 6 (cp4)                                                *
 * ======================================================================= */
const WG: NL = { x0: 300, unit: 110, lo: 0, hi: 12, y: 650 };
const WLANE = (k: number) => 330 + k * 58;
const EV_Y = 700;
const CH_BASE = 902;
const CH_UNIT = 30;
const IG2: NL = { x0: 640, unit: 76, lo: 0, hi: 9, y: 720 }; // [1, 5] and [5, 8]

/** the stacked row of an event among the events at the same x (in sorted order) */
const evRow = (evs: Ev[], k: number) => evs.slice(0, k).filter((e) => e.x === evs[k].x).length;

/* @scene sweep */
export const Sweep: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const W = N.sweep;
  const EX1 = (W.ex[0] as { in: number[][] }).in;
  const EVS = W.events as Ev[];
  const INCL = W.incl as number[][];
  const p2406 = PROBLEMS[2406];
  /* a */
  const aAt = T.s.a;
  const lcAt = T.word("a", "LeetCode twenty-four oh six");
  const ruleAt = T.word("a", "put the intervals into groups, so no two in a group share a number.");
  const inclAt = T.word("a", "The ends are inclusive");
  const shareAt = T.word("a", "one to five and five to eight share the five.");
  const fewAt = T.word("a", "What's the fewest groups?");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const upAt = T.word("b", "Up to a hundred thousand intervals.");
  const bruteAt = T.word("b", "Brute force tries every way to split them into groups");
  const exAt = T.word("b", "In LeetCode's first example");
  const coverAt = T.word("b", "three intervals cover the point five");
  const needAt = T.word("b", "so they need three groups.");
  const alwaysAt = T.word("b", "Is the answer always the most intervals over one point?");
  /* c */
  const cAt = T.s.c;
  const everyAt = T.word("c", "Counting every point is a hundred billion steps");
  const changesAt = T.word("c", "but the count only changes at the ends.");
  const eventsAt = T.word("c", "So each interval becomes two events");
  const plusAt = T.word("c", "plus one at its start");
  const minusAt = T.word("c", "and minus one just after its end.");
  const sortAt = T.word("c", "Sort them, sweep left to right with a running count");
  const peakAt = T.word("c", "and keep the peak.");
  /* d, e */
  const dAt = T.s.d;
  const spotAt = T.word("d", "Two events can share a spot.");
  const sitsAt = T.word("d", "so its minus one sits at six");
  const whichAt = T.word("d", "Which should the sweep count first?");
  const eAt = T.word("e", "B: the minus one.");
  const freeAt = T.word("e", "so its group is free for six to eight.");
  const plusFirstAt = T.word("e", "Count the plus first");
  const end = T.dur;
  // the probe of beat b walks across the example, then rests on 5
  const probeKeys = [
    { at: coverAt - 8, v: 5 },
    { at: alwaysAt + 4, v: 1 },
    { at: alwaysAt + 50, v: 11 },
    { at: alwaysAt + 100, v: 5 },
  ];
  // beat c: events drop from the bars, then a sweep line runs across at constant speed
  const s0 = sortAt + 14;
  const s1 = Math.min(peakAt + 40, s0 + 170);
  const hit = (x: number) => s0 + ((x - WG.lo) / (WG.hi - WG.lo)) * (s1 - s0);
  const vNow = f < s0 ? WG.lo : sweepV(f, s0, s1, WG.lo, WG.hi);
  const steps = EVS.map((ev) => ({ x: ev.x, count: ev.count }));
  const tieK = EVS.findIndex((ev) => ev.x === 6);
  const evOut = end;
  return (
    <>
      <LoopRing
        title="SOLVER'S LOOP · LAP 2"
        visited={[]}
        keys={[
          { at: bAt, step: 1 },
          { at: bruteAt, step: 2 },
          { at: exAt, step: 3 },
          { at: cAt, step: 4 },
        ]}
      />
      {/* ---------------- a: the problem; inclusive ends ---------------- */}
      <Tag at={aAt + 2} until={aOut} x={150} y={262}>
        <Label color={C.red} size={24}>
          THE SECOND QUESTION
        </Label>
      </Tag>
      <Tag at={lcAt} until={aOut} x={150} y={306}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text={`LEETCODE ${p2406.id} · ${p2406.title.toUpperCase()}`} color={C.red} size={26} />
          <Label size={20}>{`${p2406.difficulty.toUpperCase()} · ≈${p2406.rating}`}</Label>
        </div>
      </Tag>
      <Tag at={ruleAt} until={aOut} x={150} y={392}>
        <Label size={28} color={C.text}>
          NO TWO INTERVALS IN ONE GROUP MAY SHARE A NUMBER
        </Label>
      </Tag>
      <Axis g={IG2} at={inclAt} until={aOut} size={20} />
      {INCL.map((iv, k) => (
        <Bar key={k} g={IG2} s={iv[0]} e={iv[1]} y={530 + k * 70} at={inclAt + 4 + k * 6} until={aOut} color={k ? C.violet : C.cyan} label={fmtIv(iv)} labelSize={22} />
      ))}
      <Column2 g={IG2} s={5} e={5} y1={500} y2={630} at={shareAt + 4} until={aOut} color={C.red} label="BOTH HOLD 5" labelY={466} />
      <Tag at={shareAt + 20} until={aOut} x={nx(IG2, 9) + 60} y={548}>
        <Chip text="INCLUSIVE → 2 GROUPS" color={C.red} size={24} />
      </Tag>
      <Tag at={fewAt} until={aOut} x={960} y={800} center>
        <Big size={54} color={C.amber}>
          ? THE FEWEST GROUPS
        </Big>
      </Tag>
      <Sheen x={600} y={480} w={900} h={190} at={fewAt} until={aOut} period={70} band={220} peak={0.1} feather />

      {/* ---------------- b: steps 1-3 ---------------- */}
      <Tag at={upAt} until={exAt} x={150} y={250}>
        <Chip text="n ≤ 10⁵ · ENDS ≤ 10⁶" color={C.cyan} size={26} />
      </Tag>
      <Tag at={bruteAt} until={exAt} x={560} y={250}>
        <Chip text={`BRUTE: EVERY GROUPING · 12 INTERVALS → ${W.bell12.toLocaleString("en-US")} WAYS ✗`} color={C.red} size={26} />
      </Tag>
      <Tag at={bruteAt + 30} until={exAt} x={560} y={306}>
        <Label size={22}>AN ORACLE FOR TINY LISTS, NOTHING MORE</Label>
      </Tag>
      <Sheen x={120} y={236} w={1680} h={700} at={upAt} until={exAt + 20} period={110} band={300} peak={0.07} feather />
      <Axis g={WG} at={exAt} until={evOut} />
      {EX1.map((iv, k) => (
        <React.Fragment key={k}>
          <LaneLabel x={WG.x0 - 46} y={WLANE(k)} at={exAt + 4 + k * 4} until={evOut} size={20}>
            {`#${k + 1}`}
          </LaneLabel>
          <Bar
            g={WG}
            s={iv[0]}
            e={iv[1]}
            y={WLANE(k)}
            h={40}
            at={exAt + 6 + k * 4}
            until={evOut}
            color={C.cyan}
            label={fmtIv(iv)}
            labelSize={20}
            keys={[
              ...(iv[0] <= 5 && 5 <= iv[1] ? [{ at: coverAt + 4, color: C.amber }, { at: changesAt, color: C.cyan }] : []),
              ...(k === 2 ? [{ at: freeAt, color: C.dim }] : []),
              ...(k === 1 ? [{ at: freeAt + 8, color: C.mint }] : []),
            ]}
          />
        </React.Fragment>
      ))}
      <Probe
        g={WG}
        keys={probeKeys}
        y1={WLANE(0) - 40}
        y2={WLANE(4) + 30}
        at={coverAt - 8}
        until={changesAt}
        dur={40}
      />
      <Tag at={coverAt + 2} until={alwaysAt + 2} x={nx(WG, 5)} y={WLANE(0) - 92} center>
        <Label size={24} color={C.amber}>
          COVER 3
        </Label>
      </Tag>
      <Tag at={needAt} until={changesAt} x={150} y={250}>
        <Chip text="3 SHARE THE POINT 5 → ≥ 3 GROUPS" color={C.amber} solid size={26} />
      </Tag>
      <Tag at={alwaysAt} until={changesAt} x={1000} y={250}>
        <Label size={24} color={C.amber}>
          ? ALWAYS THE MOST OVER ONE POINT
        </Label>
      </Tag>

      {/* ---------------- c: events, one sort, one sweep ---------------- */}
      <Tag at={everyAt} until={eventsAt} x={150} y={250}>
        <Chip text="EVERY POINT: 10⁵ × 10⁶ = 10¹¹ STEPS ✗" color={C.red} size={26} />
      </Tag>
      <Tag at={changesAt} until={eventsAt} x={960} y={250}>
        <Label size={24} color={C.cyan}>
          THE COUNT ONLY CHANGES AT THE ENDS
        </Label>
      </Tag>
      {EVS.map((ev, k) => {
        const emit = (ev.d > 0 ? plusAt : minusAt) + ev.k * 5;
        return <EventChip key={k} g={WG} v={ev.x} y={EV_Y + evRow(EVS, k) * 38} d={ev.d} at={emit} until={evOut} hitAt={hit(ev.x) + evRow(EVS, k) * 4} dim={ev.x === 6 ? 0 : 0.7 * prog(f, spotAt, 12, SOFT)} />;
      })}
      <Tag at={plusAt} until={sortAt} x={150} y={250}>
        <Chip text="+1 AT l" color={C.mint} size={26} />
      </Tag>
      <Tag at={minusAt} until={sortAt} x={330} y={250}>
        <Chip text="−1 AT r + 1: r ITSELF IS STILL COVERED" color={C.red} size={26} />
      </Tag>
      {EVS.map((ev, k) => (
        <Tag key={k} at={sortAt + k * 3} until={dAt - 4} x={150 + k * 120} y={252}>
          <span style={{ ...MONO, fontSize: 20, color: ev.d > 0 ? C.mint : C.red, padding: "4px 6px 2px", border: `2px solid ${alpha(ev.d > 0 ? C.mint : C.red, 0.6)}`, clipPath: cut(5), display: "inline-block", opacity: 0.6 + 0.4 * prog(f, hit(ev.x), 8, SOFT) }}>{`(${ev.x}, ${ev.d > 0 ? "+1" : "−1"})`}</span>
        </Tag>
      ))}
      {(() => {
        const o = vis(f, s0 - 4, dAt - 2, 10, 10);
        if (o <= 0) return null;
        const x = nx(WG, vNow);
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: x - 2, top: WLANE(0) - 36, width: 4, height: CH_BASE - WLANE(0) + 40, background: C.amber, boxShadow: `0 0 ${12 + 6 * pulse(f, 30)}px ${alpha(C.amber, 0.8)}` }} />
          </div>
        );
      })()}
      <StepChart g={WG} steps={steps} base={CH_BASE} unitH={CH_UNIT} vNow={f < s0 ? WG.lo : vNow} at={s0 - 4} until={evOut} peak={W.peak} peakAt={peakAt + 6} />
      <Readout
        x={1660}
        y={800}
        w={200}
        until={dAt - 4}
        dur={6}
        dy={6}
        states={[{ at: s0 - 4, v: 0 }, ...EVS.map((ev, k) => ({ at: hit(ev.x) + evRow(EVS, k) * 4, v: ev.count }))].map((s) => ({ at: s.at, text: <Mono size={26} color={C.cyan}>{`COUNT ${s.v}`}</Mono> }))}
      />
      <Tag at={peakAt + 6} until={dAt - 4} x={1660} y={846}>
        <Chip text={`PEAK ${W.peak}`} color={C.amber} solid size={24} />
      </Tag>
      {/* ---------------- d: the tie at 6 ---------------- */}
      <Probe g={WG} keys={[{ at: spotAt, v: 6 }]} y1={WLANE(0) - 36} y2={EV_Y + 80} at={spotAt} until={end} color={C.amber} width={3} label={() => "x = 6"} />
      <Column2 g={WG} s={6} e={6} y1={EV_Y - 6} y2={EV_Y + 76} at={sitsAt} until={end} color={C.amber} />
      <Tag at={sitsAt + 4} until={end} x={nx(WG, 6) + 40} y={EV_Y - 2}>
        <Label size={20} color={C.red}>
          −1: [1, 5] HELD 5
        </Label>
      </Tag>
      <Tag at={sitsAt + 16} until={end} x={nx(WG, 6) + 40} y={EV_Y + 36}>
        <Label size={20} color={C.mint}>
          +1: [6, 8] STARTS
        </Label>
      </Tag>
      <Tag at={whichAt} until={eAt} x={150} y={250}>
        <Big size={48} color={C.amber}>
          ? WHICH FIRST AT x = 6
        </Big>
      </Tag>
      <Sheen x={nx(WG, 4)} y={EV_Y - 20} w={nx(WG, 9) - nx(WG, 4)} h={130} at={whichAt} until={eAt} period={60} band={160} peak={0.12} feather />
      <Sheen x={280} y={290} w={1400} h={640} at={spotAt + 6} until={eAt} period={100} band={280} peak={0.07} feather />
      {/* ---------------- e: the −1 first ---------------- */}
      <Tag at={eAt} until={end} x={150} y={250}>
        <Chip text="B ✓ · THE −1 FIRST: ITS GROUP IS FREE AGAIN" color={C.mint} size={26} />
      </Tag>
      <Column x={1000} y={924} w={410} at={eAt + 10} until={end}>
        <Mono size={22} color={C.mint}>{`−1 FIRST: 3 → 2 → 3 ✓`}</Mono>
      </Column>
      <Column x={1330} y={924} w={380} at={plusFirstAt} until={end}>
        <Mono size={22} color={C.red}>{`+1 FIRST: 3 → ${W.cp4.A} ✗`}</Mono>
      </Column>
      {(() => {
        // the wrong order: a red spike to 4 at x = 6 (a ghost over the chart)
        const o = vis(f, plusFirstAt + 6, end, 10, 10);
        if (o <= 0 || tieK < 0) return null;
        const x = nx(WG, 6);
        const t = prog(f, plusFirstAt + 6, 14, EASE_IN_OUT);
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: x - 2, top: CH_BASE - mix(3, 4, t) * CH_UNIT, width: 4, height: t * CH_UNIT, background: C.red, boxShadow: `0 0 10px ${alpha(C.red, 0.8)}` }} />
            <div style={{ position: "absolute", left: x - 64, top: CH_BASE - 4 * CH_UNIT - 6, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.red, opacity: t }}>4 ✗</div>
          </div>
        );
      })()}
      <Sheen x={280} y={290} w={1400} h={640} at={freeAt} until={end} period={100} band={280} peak={0.07} feather />
      <Tag at={eAt + 30} until={end} x={1000} y={254}>
        <Label size={22} color={C.muted}>
          TUPLES SORT (6, −1) BEFORE (6, 1)
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · WHY THE PEAK — both directions (step 5), the template (6), the      *
 * stress test (7), the cousins                                              *
 * ======================================================================= */
const PG: NL = { x0: 330, unit: 108, lo: 0, hi: 12, y: 720 };
const GLANE = (g: number) => 410 + g * 86;

/** a small panel for one cousin problem */
const Cousin: React.FC<{ id: number; x: number; at: number; until: number; tag?: string; caption: string; children: React.ReactNode }> = ({ id, x, at, until, tag, caption, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const p = PROBLEMS[id];
  return (
    <div style={{ position: "absolute", left: x, top: 280, width: 540, height: 600, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 16}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${tag ? C.red : C.line}`, clipPath: cut(20), boxSizing: "border-box" }} />
      <div style={{ position: "absolute", left: 26, top: 22, fontFamily: FONT.display, fontSize: 50, lineHeight: 1, color: C.text }}>#{id}</div>
      {tag ? <div style={{ position: "absolute", right: 22, top: 28, ...HEAD, fontSize: 18, letterSpacing: 3, color: C.bg, background: C.red, padding: "6px 10px 4px", clipPath: cut(6) }}>{tag}</div> : null}
      <div style={{ position: "absolute", left: 26, top: 84, width: 490, fontFamily: FONT.head, fontWeight: 700, fontSize: 30, lineHeight: 1.1, color: C.text }}>{p.title}</div>
      <div style={{ position: "absolute", left: 26, top: 158, ...HEAD, fontSize: 20, letterSpacing: 3, color: p.difficulty === "Hard" ? C.red : C.amber }}>{`${p.difficulty.toUpperCase()} · ≈${p.rating}`}</div>
      {children}
      <div style={{ position: "absolute", left: 26, top: 536, width: 490, fontFamily: FONT.body, fontWeight: 600, fontSize: 24, lineHeight: 1.2, color: C.muted }}>{caption}</div>
    </div>
  );
};

/* @scene peak */
export const Peak: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const W = N.sweep;
  const P = N.peak;
  const EX1 = (W.ex[0] as { in: number[][] }).in;
  const GR = P.greedy as { k: number; iv: number[]; g: number }[];
  const GL = W.lines;
  /* a */
  const aAt = T.s.a;
  const shareAt = T.word("a", "At the peak, that many intervals share one point");
  const fewerAt = T.word("a", "so no fewer groups will do.");
  const reuseAt = T.word("a", "And sweeping left to right, reuse any group that has come free.");
  const busyAt = T.word("a", "A new group opens only when every group is busy");
  const neverAt = T.word("a", "so never more than the peak.");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const twoAt = T.word("b", "two events each");
  const oneSortAt = T.word("b", "one sort");
  const oneSweepAt = T.word("b", "one sweep");
  const sevenAt = T.word("b", "Step seven");
  const matchesAt = T.word("b", "every answer matches.");
  const bOut = T.s.c - 4;
  /* c */
  const cAt = T.s.c;
  const carAt = T.word("c", "Car Pooling checks the running count against a capacity.");
  const flowAt = T.word("c", "Flowers in Full Bloom reads the count at each arrival");
  const queryAt = T.word("c", "And the stretch, Minimum Interval to Include Each Query");
  const heapAt = T.word("c", "sweeps the sorted queries with a heap.");
  const end = T.dur;
  // beat a, part 2: the greedy sweep, one start at a time
  const g0 = reuseAt + 6;
  const g1 = Math.min(aOut - 30, g0 + 280);
  const gx = (v: number) => g0 + ((v - PG.lo) / (11 - PG.lo)) * (g1 - g0);
  const placeAt = (st: { iv: number[] }, i: number) => gx(st.iv[0]) + (i > 0 && GR[i - 1].iv[0] === st.iv[0] ? 10 : 0);
  const peakSet = EX1.filter(([l, r]) => l <= 5 && 5 <= r);
  const opened = (i: number) => GR.slice(0, i).every((p) => p.g !== GR[i].g);
  const TERM: TRow[] = [
    { at: sevenAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>{`${P.stressN.toLocaleString("en-US")} tiny lists · 1 to 7 intervals`}</span> },
    { at: sevenAt + 20, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>min_groups == every grouping?</span> },
    { at: matchesAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>{`${P.stressN.toLocaleString("en-US")} / ${P.stressN.toLocaleString("en-US")} ✓`}</span> },
  ];
  // the cousins' mini pictures
  const LOAD = P.load as number[];
  const cg: NL = { x0: 70, unit: 56, lo: 0, hi: 7, y: 470 };
  const loadV = sweepV(f, carAt + 20, carAt + 110, 0, 7);
  const starts = [...(P.flowers as number[][])].map((x) => x[0]).sort((a, b) => a - b);
  const ends = [...(P.flowers as number[][])].map((x) => x[1]).sort((a, b) => a - b);
  const t7 = 7;
  const QS = P.qs as number[];
  const MINIV = P.miniv as number[];
  const q0 = queryAt + 30;
  const until_ = () => end;
  return (
    <>
      <LoopRing
        title="SOLVER'S LOOP · LAP 2"
        visited={[1, 2, 3, 4]}
        keys={[
          { at: aAt, step: 5 },
          { at: bAt, step: 6 },
          { at: sevenAt, step: 7 },
        ]}
        until={cAt}
      />
      {/* ---------------- a: at least the peak, at most the peak ---------------- */}
      <Axis g={PG} at={aAt + 2} until={aOut} size={20} />
      {[0, 1, 2].map((g) => (
        <LaneLabel key={g} x={PG.x0 - 50} y={GLANE(g)} at={aAt + 6 + g * 4} until={aOut} size={26} color={C.text}>
          {`G${g + 1}`}
        </LaneLabel>
      ))}
      {peakSet.map((iv, k) => {
        const g = GR.find((st) => st.iv[0] === iv[0] && st.iv[1] === iv[1])?.g ?? k;
        return <Bar key={k} g={PG} s={iv[0]} e={iv[1]} y={GLANE(g)} h={44} at={shareAt + 4 + k * 8} until={reuseAt + 2} color={C.amber} label={fmtIv(iv)} labelSize={22} />;
      })}
      <Probe g={PG} keys={[{ at: shareAt, v: 5 }]} y1={GLANE(0) - 44} y2={GLANE(2) + 36} at={shareAt} until={reuseAt + 4} color={C.amber} width={3} label={() => "ALL 3 HOLD 5"} />
      <Tag at={fewerAt} until={aOut} x={150} y={250}>
        <Chip text="≥ THE PEAK: THEY SHARE A POINT, SO 3 DIFFERENT GROUPS" color={C.amber} size={24} />
      </Tag>
      {(() => {
        const o = vis(f, g0 - 4, aOut, 10, 10);
        if (o <= 0) return null;
        const x = nx(PG, sweepV(f, g0, g1, PG.lo, 11));
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: x - 2, top: GLANE(0) - 46, width: 4, height: PG.y - GLANE(0) + 52, background: C.cyan, boxShadow: `0 0 ${12 + 6 * pulse(f, 30)}px ${alpha(C.cyan, 0.8)}` }} />
          </div>
        );
      })()}
      {GR.map((st, i) => {
        const at = placeAt(st, i);
        const isNew = opened(i);
        return (
          <React.Fragment key={i}>
            <Bar g={PG} s={st.iv[0]} e={st.iv[1]} y={GLANE(st.g)} h={44} at={at} until={aOut} color={isNew ? C.cyan : C.mint} label={fmtIv(st.iv)} labelSize={22} dy={-30} glow={[{ at, until: at + 40 }]} />
            <Tag at={at} until={at + 56} x={PG.x0 + 12 * PG.unit + 40} y={GLANE(st.g) - 16}>
              <Label size={20} color={isNew ? C.amber : C.mint}>
                {isNew ? `NEW G${st.g + 1}` : `REUSE G${st.g + 1}`}
              </Label>
            </Tag>
          </React.Fragment>
        );
      })}
      {(() => {
        // when [2, 3] arrives at 2, both open groups are busy: a third group opens
        const st = GR.find((s) => s.iv[0] === 2);
        if (!st) return null;
        const at = placeAt(st, GR.indexOf(st));
        const o = vis(f, at - 2, at + 60, 8, 12);
        if (o <= 0) return null;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            {[0, 1].map((g) => (
              <div key={g} style={{ position: "absolute", left: nx(PG, 2) - 50, top: GLANE(g) - 30, width: 100, height: 60, border: `3px solid ${C.amber}`, borderRadius: 30, boxSizing: "border-box" }} />
            ))}
            <div style={{ position: "absolute", left: nx(PG, 2) - 50, top: GLANE(2) + 34, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.amber }}>ALL BUSY → NEW</div>
          </div>
        );
      })()}
      <Tag at={busyAt} until={aOut} x={150} y={300}>
        <Label size={22} color={C.cyan}>
          A NEW GROUP OPENS ONLY WHEN EVERY GROUP IS BUSY
        </Label>
      </Tag>
      <Readout
        x={150}
        y={820}
        w={1500}
        until={aOut}
        states={[
          { at: neverAt, text: <Mono size={26} color={C.mint}>{`≤ THE PEAK: ${(P.groups as number[][][]).map((grp, g) => `G${g + 1} ${grp.map(fmtIv).join(" ")}`).join(" · ")} ✓`}</Mono> },
        ]}
      />

      {/* ---------------- b: groups.py, and the stress test ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.groups.w}
        fontSize={N.widths.groups.fs}
        title="groups.py"
        code={W.code}
        appearAt={bAt + 2}
        disappearAt={bOut}
        keys={[
          { at: bAt + 2, reveal: 11 },
          { at: twoAt, hl: [GL.loop, GL.plus, GL.minus], color: C.mint, tag: "+1 AT l · −1 AT r + 1" },
          { at: oneSortAt, hl: [GL.sort], color: C.amber, tag: "TIES: (x, −1) FIRST" },
          { at: oneSweepAt, hl: [...GL.sweep, GL.peak], color: C.cyan, tag: "RUNNING COUNT · PEAK" },
          { at: sevenAt, hl: [GL.ret], color: C.mint, tag: "O(n log n)" },
        ]}
      />
      <Terminal x={1100} y={300} w={700} h={230} title="RUN · stress(min_groups)" at={sevenAt} until={bOut} rows={TERM} lineH={40} />
      <Column x={1100} y={580} w={700} at={matchesAt + 6} until={bOut}>
        <Chip text="EVERY ANSWER MATCHES ✓" color={C.mint} solid size={28} />
      </Column>
      <Sheen x={1100} y={300} w={700} h={230} at={matchesAt} until={bOut} period={70} band={200} peak={0.1} />

      {/* ---------------- c: the cousins ---------------- */}
      <Tag at={cAt + 2} until={end} x={150} y={236}>
        <Label size={24} color={C.text}>
          THREE COUSINS · ONE SWEEP
        </Label>
      </Tag>
      <Cousin id={1094} x={120} at={carAt} until={end} caption="+p at each pick-up, −p at each drop-off: the running load must stay ≤ the capacity.">
        <svg width={540} height={360} style={{ position: "absolute", left: 0, top: 170 }}>
          {(() => {
            const base = 300;
            const uh = 34;
            let d = `M ${cg.x0} ${base}`;
            LOAD.forEach((v, x) => {
              d += ` L ${nx(cg, x)} ${base - v * uh} L ${nx(cg, x + 1)} ${base - v * uh}`;
            });
            const over = LOAD.map((v, x) => ({ v, x })).filter((p) => p.v > 4);
            return (
              <>
                <line x1={cg.x0} y1={base} x2={nx(cg, 8)} y2={base} stroke={alpha(C.text, 0.25)} strokeWidth={2} />
                <line x1={cg.x0} y1={base - 4 * uh} x2={nx(cg, 8)} y2={base - 4 * uh} stroke={C.red} strokeWidth={2} strokeDasharray="8 8" />
                <text x={nx(cg, 8) - 4} y={base - 4 * uh - 10} fill={C.red} fontFamily={FONT.head} fontWeight={800} fontSize={20} textAnchor="end" letterSpacing={2}>
                  CAPACITY 4
                </text>
                {over.map((p) => (
                  <rect key={p.x} x={nx(cg, p.x)} y={base - p.v * uh} width={cg.unit} height={(p.v - 4) * uh} fill={alpha(C.red, 0.35)} opacity={prog(f, carAt + 60, 12, SOFT)} />
                ))}
                <path d={d} fill="none" stroke={C.cyan} strokeWidth={4} />
                <defs>
                  <linearGradient id="ep18scan" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" stopColor={C.amber} stopOpacity={0} />
                    <stop offset="0.5" stopColor={C.amber} stopOpacity={0.32} />
                    <stop offset="1" stopColor={C.amber} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <rect x={nx(cg, loadV) - 22} y={base - 6 * uh} width={44} height={6 * uh + 6} fill="url(#ep18scan)" opacity={vis(f, carAt + 18, carAt + 116, 8, 10)} />
                <text x={cg.x0} y={base + 34} fill={C.muted} fontFamily={FONT.mono} fontWeight={700} fontSize={20}>
                  trips [[2, 1, 5], [3, 3, 7]]
                </text>
              </>
            );
          })()}
        </svg>
        <div style={{ position: "absolute", left: 26, top: 214, ...MONO, fontSize: 22, color: C.red, opacity: prog(f, carAt + 70, 10, SOFT) }}>LOAD 5 &gt; 4 → FALSE</div>
      </Cousin>
      <Cousin id={2251} x={690} at={flowAt} until={end} caption="Started by t, minus ended before t: two binary searches on the sorted starts and ends.">
        {[
          { name: "STARTS", vals: starts, y: 230, hit: (v: number) => v <= t7, color: C.mint },
          { name: "ENDS", vals: ends, y: 330, hit: (v: number) => v < t7, color: C.red },
        ].map((row, r) => (
          <div key={r} style={{ position: "absolute", left: 26, top: row.y, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 92, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted }}>{row.name}</div>
            {row.vals.map((v, k) => {
              const lit = row.hit(v) ? prog(f, flowAt + 30 + r * 24 + k * 6, 10, SOFT) : 0;
              return (
                <div key={k} style={{ width: 64, height: 58, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 26, color: C.text, border: `2px solid ${alpha(row.color, 0.3 + 0.7 * lit)}`, background: alpha(row.color, 0.18 * lit), clipPath: cut(6) }}>
                  {v}
                </div>
              );
            })}
          </div>
        ))}
        <div style={{ position: "absolute", left: 26, top: 430, ...MONO, fontSize: 22, color: C.amber, opacity: prog(f, flowAt + 70, 10, SOFT) }}>{`t = ${t7}: ${starts.filter((v) => v <= t7).length} STARTED − ${ends.filter((v) => v < t7).length} ENDED = ${P.bloom[2]}`}</div>
      </Cousin>
      <Cousin id={1851} x={1260} at={queryAt} until={end} tag="STRETCH" caption="Sorted queries; a heap of (size, end); pop the tops that ended before the query.">
        <div style={{ position: "absolute", left: 26, top: 222, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted }}>QUERIES, SORTED</div>
        {QS.map((q, k) => {
          const shown = prog(f, q0 + k * 20 + 8, 10, SOFT);
          return (
            <div key={k} style={{ position: "absolute", left: 26 + k * 120, top: 258, width: 100 }}>
              <div style={{ height: 60, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 28, color: C.text, border: `2px solid ${C.line}`, clipPath: cut(6) }}>{q}</div>
              <div style={{ marginTop: 10, textAlign: "center", ...MONO, fontSize: 24, color: C.mint, opacity: shown }}>{MINIV[k]}</div>
            </div>
          );
        })}
        {(() => {
          // the current query: a frame that glides from tile to tile
          const o = vis(f, q0 - 4, until_(), 8, 10);
          if (o <= 0) return null;
          const x = glide(f, [{ at: -1e9, v: 0 }, ...QS.map((_, k) => ({ at: q0 + k * 20, v: k }))], 10);
          return <div style={{ position: "absolute", left: 26 + x * 120 - 4, top: 254, width: 108, height: 68, border: `3px solid ${C.amber}`, clipPath: cut(8), boxSizing: "border-box", opacity: o, boxShadow: `0 0 12px ${alpha(C.amber, 0.5)}` }} />;
        })()}
        <div style={{ position: "absolute", left: 26, top: 404, ...MONO, fontSize: 22, color: C.cyan, opacity: prog(f, heapAt, 10, SOFT) }}>{`intervals ${fmtIv((P.qiv as number[][])[0])} … ${fmtIv((P.qiv as number[][])[3])}`}</div>
        <div style={{ position: "absolute", left: 26, top: 446, ...MONO, fontSize: 22, color: C.amber, opacity: prog(f, heapAt + 6, 10, SOFT) }}>heap top = (size, end)</div>
      </Cousin>
      {(() => {
        // a soft sheen keeps crossing the three cards while the narration names them
        return <Sheen x={120} y={280} w={1680} h={600} at={queryAt + 20} until={end} period={110} band={260} peak={0.06} feather />;
      })()}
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
  const fin = prog(f, endAt, 16, SOFT);
  const r1 = T.word("b", "Sort by start to merge");
  const r2 = T.word("b", "and grow each block to the farther end.");
  const r3 = T.word("b", "Sort by end to keep the most.");
  const r4 = T.word("b", "To sweep, add one at each start, take one away just after each end");
  const r5 = T.word("b", "and read the answer off the running count.");
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="BOTH LAPS · 7 STEPS ✓" until={nextAt} />
      <PatternCardView card={script.patternCard} at={T.s.a} until={matchAt} ruleAts={[r1, r2, r3, r4, r5]} />
      <TemplateHighlight
        until={matchAt}
        fs={N.outro.tplFs}
        keys={[
          { at: r1, from: 1, to: 7 },
          { at: r2, from: 5, to: 5 },
          { at: r3, from: 1, to: 1 },
          { at: r4, from: 8, to: 9 },
          { at: r5, from: 10, to: 13 },
        ]}
        out={matchAt - 6}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={318}
        lit={{ 1094: T.word("c", "Car Pooling"), 1851: T.word("c", "Minimum Interval to Include Each Query") }}
        tags={{ 56: { text: "IN THIS VIDEO", color: C.mint }, 2406: { text: "IN THIS VIDEO", color: C.mint }, 1851: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E19" title="Bits" at={nextAt} until={endAt} />
      {fin > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: fin }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E19 · BITS</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */
