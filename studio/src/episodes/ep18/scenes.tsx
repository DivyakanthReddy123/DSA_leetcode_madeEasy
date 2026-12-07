import React from "react";
import { C, cut, FONT } from "../../theme";
import { alpha, EASE_IN_OUT, mix, prog, pulse, rand } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle } from "../../components/Cards";
import { Chip } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, glide, HEAD, Label, LOOP, LoopRing, MONO, Morph, SOFT, Tag, vis } from "./kit";
import { Card, Code, Column, LogBars, Mono, Readout, Sheen } from "./parts";
import { Axis, Bar, CAP, Column2, fmtIv, LaneLabel, NL, nx, Probe, RangeMark, sweepV } from "./line";
import { Template, Stress } from "./scenes_mid";
import { Sweep, Peak, Outro } from "./scenes_end";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 01 · THE PROBLEM — five meetings, LC 56, the solver's loop, steps 1–2    *
 * ======================================================================= */
const HG: NL = { x0: 360, unit: 120, lo: 8, hi: 18, y: 660 }; // the hook's day, 8:00 to 18:00
const HLANE = (k: number) => 318 + k * 62;
const EG: NL = { x0: 1110, unit: 35, lo: 0, hi: 18, y: 668 }; // LC 56 example 1, inside its card
const DG: NL = { x0: 1110, unit: 76, lo: 0, hi: 8, y: 546 }; // the brute-force demo: [1, 3] [5, 7] [2, 6]

/** live count of the meetings a sweep line crosses (meetings are half-open: a room is free again at the end hour) */
const roomsAt = (meet: number[][], x: number) => meet.filter(([s, e]) => s <= x && x < e).length;

/** a field of short bars that glides into start order (the sort that fits the budget) */
const SortField: React.FC<{ x: number; y: number; w: number; h: number; at: number; sortAt: number; until?: number }> = ({ x, y, w, h, at, sortAt, until }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const n = 14;
  const bars = Array.from({ length: n }, (_, k) => {
    const s = Math.floor(rand(k * 7 + 3) * 70);
    const len = 8 + Math.floor(rand(k * 11 + 5) * 26);
    return { s, e: Math.min(100, s + len), k };
  });
  const sorted = [...bars].sort((a, b) => a.s - b.s || a.e - b.e);
  const rowH = (h - 40) / n;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x, top: y, width: w, height: h, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(18), boxSizing: "border-box" }} />
      <div style={{ position: "absolute", left: x + 24, top: y + 14, ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>SORT BY START</div>
      {bars.map((b, i) => {
        const pos = sorted.indexOf(b);
        const t = prog(f, sortAt + pos * 3, 22, EASE_IN_OUT);
        const row = mix(i, pos, t);
        const bx = x + 30 + (b.s / 100) * (w - 60);
        const bw = ((b.e - b.s) / 100) * (w - 60);
        const tin = prog(f, at + i * 2, 10, SOFT);
        return <div key={i} style={{ position: "absolute", left: bx, top: y + 50 + row * rowH, width: bw, height: rowH * 0.62, borderRadius: 6, background: alpha(C.cyan, 0.4 + 0.15 * t), border: `2px solid ${alpha(C.cyan, 0.8)}`, boxSizing: "border-box", opacity: tin }} />;
      })}
    </div>
  );
};

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const H = N.hook;
  const p56 = PROBLEMS[56];
  /* b · five meetings */
  const hookAt = T.s.b;
  const twoAt = T.word("b", "Two questions.");
  const busyAt = T.word("b", "Which stretches of the day are busy?");
  const mergeAt = T.word("b", "Merge the bars that overlap.");
  const roomsQ = T.word("b", "And how many rooms do they need?");
  const sweepAt = T.word("b", "Sweep a line across, and count.");
  const bOut = T.s.c - 4;
  const MEET = H.meet as number[][];
  const BUSY = H.busy as number[][];
  const s0 = roomsQ + 6;
  const s1 = Math.min(bOut - 40, s0 + 100);
  const crossAt = (v: number) => s0 + ((v - HG.lo) / (HG.hi - HG.lo)) * (s1 - s0);
  const blockOf = (k: number) => BUSY.findIndex(([bs, be]) => MEET[k][0] >= bs && MEET[k][1] <= be);
  /* c · LC 56 */
  const lcAt = T.s.c;
  const mergeEvery = T.word("c", "Merge every pair that overlaps");
  const touchAt = T.word("c", "Touching counts");
  const cOut = T.s.d - 4;
  const EX1 = O.ex[0] as { in: number[][]; out: number[][] };
  /* e · constraints */
  const conAt = T.s.e + 6;
  const upAt = T.word("e", "Up to ten thousand intervals.");
  const sortAt = T.word("e", "Sorting them takes about a hundred and thirty thousand steps.");
  const fitsAt = T.word("e", "That fits.");
  const conOut = T.s.f - 2;
  /* f · brute force */
  const bruteAt = T.s.f;
  const mergeAny = T.word("f", "Merge any two that overlap");
  const repeatAt = T.word("f", "and repeat");
  const newOvAt = T.word("f", "because a merge can create a new overlap.");
  const passAt = T.word("f", "One pass over ten thousand intervals checks fifty million pairs");
  const hoursAt = T.word("f", "and the worst case takes hours.");
  const oracleAt = T.word("f", "On tiny lists, it's a perfect oracle.");
  const fEnd = T.e.f + 20;
  const BRL = O.bruteLines;
  const NEWOV = O.newov as number[][];
  const pass1 = mergeAny + 10;
  const pass2 = newOvAt + 30;
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: five meetings on one day ---------------- */}
      <Tag at={hookAt + 2} until={bOut} x={960} y={232} center>
        <Label size={26} color={C.text}>
          FIVE MEETINGS · ONE DAY
        </Label>
      </Tag>
      <Axis g={HG} at={hookAt + 4} until={bOut} size={20} fmt={(v) => `${v}:00`} />
      {MEET.map((m, k) => (
        <Bar
          key={k}
          g={HG}
          s={m[0]}
          e={m[1]}
          y={HLANE(k)}
          h={42}
          at={hookAt + 10 + k * 5}
          until={bOut}
          color={C.cyan}
          label={`${m[0]}–${m[1]}`}
          labelSize={22}
          keys={[{ at: mergeAt + 4 + blockOf(k) * 8, color: C.mint }]}
        />
      ))}
      <Readout x={150} y={HLANE(0) - 16} w={180} until={bOut} states={[{ at: twoAt, text: <Label size={22} color={C.muted}>MEETINGS</Label> }]} />
      <Sheen x={330} y={280} w={1260} h={420} at={hookAt + 30} until={bOut} period={96} band={260} peak={0.09} feather />
      {/* question 1: busy stretches = the merged blocks */}
      <Tag at={busyAt} until={bOut} x={150} y={742}>
        <Label size={24} color={C.mint}>
          BUSY?
        </Label>
      </Tag>
      {BUSY.map((b, k) => (
        <Bar key={k} g={HG} s={b[0]} e={b[0]} y={760} h={46} at={mergeAt + k * 8} until={bOut} color={C.mint} label={`${b[0]}–${b[1]}`} labelSize={24} labelAt={mergeAt + k * 8 + 14} keys={[{ at: mergeAt + k * 8, e: b[1], dur: 22 }]} />
      ))}
      {/* question 2: rooms = the most meetings at once, read by a sweep line */}
      <Tag at={roomsQ} until={bOut} x={150} y={840}>
        <Label size={24} color={C.amber}>
          ROOMS?
        </Label>
      </Tag>
      {(() => {
        const o = vis(f, s0 - 4, bOut, 10, 10);
        if (o <= 0) return null;
        const v = sweepV(f, s0, s1, HG.lo, HG.hi);
        const x = nx(HG, v);
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: x - 2, top: HLANE(0) - 40, width: 4, height: HG.y - HLANE(0) + 52, background: C.amber, boxShadow: `0 0 ${12 + 6 * pulse(f, 30)}px ${alpha(C.amber, 0.8)}` }} />
            {MEET.map((m, k) => {
              const on = Math.min(1, Math.max(0, (v - m[0]) / 0.35)) * Math.min(1, Math.max(0, (m[1] - v) / 0.35));
              return on > 0 ? <div key={k} style={{ position: "absolute", left: x - 9, top: HLANE(k) - 9, width: 18, height: 18, borderRadius: 9, background: C.amber, opacity: on, boxShadow: `0 0 12px ${alpha(C.amber, 0.9)}` }} /> : null;
            })}
          </div>
        );
      })()}
      <Readout
        x={360}
        y={828}
        w={300}
        until={bOut}
        dur={6}
        dy={6}
        states={[HG.lo, ...Array.from(new Set(MEET.flat())).sort((a, b) => a - b)].map((v) => ({ at: v === HG.lo ? s0 - 4 : crossAt(v), text: <span style={{ ...HEAD, fontSize: 26, letterSpacing: 4, color: C.amber }}>{`IN USE: ${roomsAt(MEET, v)}`}</span> }))}
      />
      <Tag at={crossAt(15) + 8} until={bOut} x={nx(HG, 15.5)} y={840} center>
        <Chip text={`PEAK ${H.rooms} → ${H.rooms} ROOMS`} color={C.amber} size={24} />
      </Tag>
      <Tag at={sweepAt} until={bOut} x={1580} y={760}>
        <Label size={22} color={C.mint}>
          MERGE
        </Label>
      </Tag>
      <Tag at={sweepAt + 8} until={bOut} x={1580} y={842}>
        <Label size={22} color={C.amber}>
          SWEEP
        </Label>
      </Tag>

      {/* ---------------- c: LC 56 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={150} y={272}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE FIRST QUESTION
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p56.id} · ${p56.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p56.difficulty.toUpperCase()} · ≈${p56.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={150} y={480} w={860} at={mergeEvery} until={cOut}>
        <Code size={26} color={C.cyan}>
          merge(intervals)
        </Code>
        <div style={{ marginTop: 18 }}>
          <Label size={26} color={C.text}>
            → MERGE EVERY OVERLAPPING PAIR
          </Label>
        </div>
        <div style={{ marginTop: 8 }}>
          <Label size={26} color={C.text}>
            → RETURN THE BLOCKS
          </Label>
        </div>
      </Column>
      <Column x={150} y={690} w={860} at={touchAt} until={cOut}>
        <Chip text="TOUCHING COUNTS: [1, 4] + [4, 5] → [1, 5]" color={C.amber} size={26} />
        <div style={{ marginTop: 14 }}>
          <Label size={22}>EXAMPLE 2 · THEY SHARE THE POINT 4</Label>
        </div>
      </Column>
      <Card x={1060} y={280} w={740} h={600} at={lcAt + 8} until={cOut} title="EXAMPLE 1" />
      <Axis g={EG} at={lcAt + 14} until={cOut} step={2} size={20} pad={20} />
      {EX1.in.map((iv, k) => (
        <Bar key={k} g={EG} s={iv[0]} e={iv[1]} y={378 + k * 58} h={38} at={lcAt + 18 + k * 5} until={cOut} color={C.cyan} label={fmtIv(iv)} labelSize={20} labelPos={iv[1] - iv[0] <= 2 ? "right" : "in"} keys={[{ at: mergeEvery + 20 + (k < 2 ? 0 : 8), color: C.mint }]} />
      ))}
      <Tag at={mergeEvery + 14} until={cOut} x={1090} y={736}>
        <Label size={20} color={C.mint}>
          →
        </Label>
      </Tag>
      {EX1.out.map((iv, k) => (
        <Bar key={k} g={EG} s={iv[0]} e={iv[0]} y={790} h={40} at={mergeEvery + 18 + k * 8} until={cOut} color={C.mint} label={fmtIv(iv)} labelSize={20} labelPos={iv[1] - iv[0] <= 2 ? "right" : "in"} labelAt={mergeEvery + 30 + k * 8} keys={[{ at: mergeEvery + 18 + k * 8, e: iv[1], dur: 18 }]} />
      ))}
      <Column2 g={EG} s={2} e={3} y1={378 - 24} y2={378 + 58 + 24} at={mergeEvery + 6} until={cOut} color={C.amber} />
      <Sheen x={1060} y={280} w={740} h={600} at={touchAt + 16} until={cOut} period={84} band={240} peak={0.09} feather />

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
            { step: 7, at: T.word("d", "to stress test.") },
          ],
        }}
      />
      <Sheen x={500} y={300} w={920} h={680} at={T.s.d + 20} until={T.s.e - 14} period={84} band={260} peak={0.12} feather />

      {/* ---------------- e: step 1, constraints ---------------- */}
      <Column x={150} y={280} w={840} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 230, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 26, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          <div style={{ position: "absolute", left: 36, top: 88, opacity: prog(f, upAt, 10, SOFT), translate: `${(1 - prog(f, upAt, 10, SOFT)) * 14}px 0px` }}>
            <Mono size={32}>1 ≤ intervals.length ≤ 10⁴</Mono>
          </div>
          <div style={{ position: "absolute", left: 36, top: 152, opacity: prog(f, upAt + 16, 10, SOFT), translate: `${(1 - prog(f, upAt + 16, 10, SOFT)) * 14}px 0px` }}>
            <Mono size={32}>0 ≤ start ≤ end ≤ 10⁴</Mono>
          </div>
        </div>
      </Column>
      <Readout x={150} y={560} w={860} until={conOut} states={[{ at: sortAt, text: <Mono size={30}>{`SORT: n · log₂ n = ${O.sortSteps.toLocaleString("en-US")} STEPS`}</Mono> }]} />
      <Column x={150} y={630} w={860} at={sortAt + 24} until={conOut}>
        <Chip text={`≈ 1.3·10⁵ STEPS ≈ ${O.sortSec} s`} color={C.mint} solid size={26} />
      </Column>
      <Column x={150} y={720} w={860} at={fitsAt} until={conOut}>
        <Label size={30} color={C.mint}>
          ✓ THAT FITS
        </Label>
      </Column>
      <SortField x={1060} y={290} w={740} h={600} at={upAt + 4} sortAt={sortAt + 6} until={conOut} />
      <Sheen x={1060} y={290} w={740} h={600} at={fitsAt} until={conOut} period={70} band={200} peak={0.1} />

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.brute.w}
        fontSize={N.widths.brute.fs}
        title="brute.py"
        code={O.brute}
        appearAt={bruteAt + 2}
        disappearAt={fEnd}
        keys={[
          { at: bruteAt + 2, reveal: 15 },
          { at: mergeAny, hl: [BRL.pairs, BRL.test, ...BRL.merge], color: C.amber, tag: "ANY TWO THAT OVERLAP" },
          { at: repeatAt, hl: [BRL.loop, BRL.again], color: C.amber, tag: "START OVER" },
          { at: passAt, hl: [BRL.pairs], color: C.red, tag: "C(n, 2) PAIRS PER PASS" },
          { at: oracleAt, hl: [BRL.ret], color: C.mint, tag: "✓ ORACLE" },
        ]}
      />
      <Tag at={newOvAt} until={fEnd} x={1060} y={262}>
        <Label size={22} color={C.amber}>
          A MERGE CAN CREATE A NEW OVERLAP
        </Label>
      </Tag>
      <Axis g={DG} at={bruteAt + 10} until={fEnd} size={20} pad={24} />
      {(() => {
        // [1, 3] absorbs [2, 6] in pass 1, then the new [1, 6] absorbs [5, 7] in pass 2
        const ys = [338, 398, 458];
        return (
          <>
            <Bar
              g={DG}
              s={NEWOV[0][0]}
              e={NEWOV[0][1]}
              y={ys[0]}
              h={40}
              at={bruteAt + 14}
              until={fEnd}
              color={C.cyan}
              label={<Morph center dur={8} dy={6} states={[{ at: -1e6, text: fmtIv(NEWOV[0]) }, { at: pass1 + 16, text: fmtIv([1, 6]) }, { at: pass2 + 16, text: fmtIv([1, 7]) }]} />}
              labelSize={20}
              keys={[{ at: pass1 + 14, e: 6, color: C.amber }, { at: pass2 + 14, e: 7, color: C.mint }]}
            />
            <Bar g={DG} s={NEWOV[1][0]} e={NEWOV[1][1]} y={ys[1]} h={40} at={bruteAt + 18} until={pass2 + 20} color={C.cyan} label={fmtIv(NEWOV[1])} labelSize={20} keys={[{ at: pass2, color: C.red }, { at: pass2 + 6, y: ys[0] }]} />
            <Bar g={DG} s={NEWOV[2][0]} e={NEWOV[2][1]} y={ys[2]} h={40} at={bruteAt + 22} until={pass1 + 22} color={C.cyan} label={fmtIv(NEWOV[2])} labelSize={20} keys={[{ at: pass1, color: C.amber }, { at: pass1 + 6, y: ys[0] }]} />
            <Column2 g={DG} s={5} e={6} y1={ys[0] - 26} y2={ys[1] + 26} at={newOvAt + 2} until={pass2 + 8} color={C.red} label="NEW OVERLAP" labelY={ys[1] + 32} />
            <Readout
              x={1080}
              y={598}
              w={720}
              until={fEnd}
              states={[
                { at: pass1, text: <Mono size={26} color={C.amber}>PASS 1: [1, 3] + [2, 6] → [1, 6]</Mono> },
                { at: pass2, text: <Mono size={26} color={C.mint}>PASS 2: [1, 6] + [5, 7] → [1, 7]</Mono> },
              ]}
            />
          </>
        );
      })()}
      <LogBars
        x={1060}
        y={668}
        w={700}
        lo={4}
        hi={12}
        until={fEnd}
        bars={[
          { at: passAt, label: "ONE PASS · C(10⁴, 2) PAIRS", v: O.pairs, color: C.amber, note: `≈ 5·10⁷ PAIRS ≈ ${O.passSec} s` },
          { at: hoursAt, label: "A WORST CASE · PASS AFTER PASS", v: O.worst, color: C.red, note: `≈ 1.25·10¹¹ CHECKS ≈ ${O.worstH} h ✗` },
        ]}
      />
      <Column x={1060} y={906} w={720} at={oracleAt} until={fEnd}>
        <Chip text="✓ ORACLE FOR TINY LISTS" color={C.mint} solid size={28} />
      </Column>
      <Sheen x={1050} y={650} w={760} h={250} at={oracleAt + 10} until={fEnd} period={80} band={220} peak={0.08} feather />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — six intervals by hand (cp1)                           *
 * ======================================================================= */
export const SG: NL = { x0: 280, unit: 90, lo: 0, hi: 15, y: 712 };
export const SLANE = (k: number) => 318 + k * 62;
export const BLOCK_Y = 800;

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const S = N.small;
  const SIX = S.six as number[][];
  const BL = S.blocks as number[][];
  const aAt = T.s.a;
  const sixAt = T.word("a", "Six intervals, in no particular order.");
  const howAt = T.word("a", "How many blocks do they merge into?");
  const bAt = T.s.b;
  const ovAt = T.word("b", "One to three and two to five overlap.");
  const touchAt = T.word("b", "Five to six and six to eight only touch");
  const oneAt = T.word("b", "so one block runs from one to eight.");
  const nineAt = T.word("b", "Nine to eleven starts after eight");
  const aloneAt = T.word("b", "and thirteen to fourteen stands alone.");
  const orderAt = T.word("b", "In the given order, no neighbours overlap");
  const hidesAt = T.word("b", "the order hides them.");
  const end = T.dur;
  const lane = (iv: number[]) => SIX.findIndex((x) => x[0] === iv[0] && x[1] === iv[1]);
  const inBlock = (k: number) => BL.findIndex(([bs, be]) => SIX[k][0] >= bs && SIX[k][1] <= be);
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: aAt, step: 3 }]} />
      <Axis g={SG} at={aAt + 4} until={end} />
      {SIX.map((iv, k) => (
        <React.Fragment key={k}>
          <LaneLabel x={SG.x0 - 50} y={SLANE(k)} at={sixAt + k * 5} until={end} size={20}>
            {`#${k + 1}`}
          </LaneLabel>
          <Bar
            g={SG}
            s={iv[0]}
            e={iv[1]}
            y={SLANE(k)}
            at={sixAt + 4 + k * 5}
            until={end}
            color={C.cyan}
            label={fmtIv(iv)}
            labelSize={22}
            keys={[{ at: (inBlock(k) === 0 ? oneAt : inBlock(k) === 1 ? nineAt : aloneAt) + 6, color: C.mint }]}
            glow={[
              ...(lane([1, 3]) === k || lane([2, 5]) === k ? [{ at: ovAt + 8, until: touchAt, color: C.amber }] : []),
              ...(lane([2, 5]) === k || lane([5, 6]) === k || lane([6, 8]) === k ? [{ at: touchAt + 6, until: oneAt + 4, color: C.cyan }] : []),
            ]}
          />
        </React.Fragment>
      ))}
      <Tag at={howAt} until={bAt + 4} x={960} y={226} center>
        <Big size={54} color={C.amber}>
          ? HOW MANY BLOCKS
        </Big>
      </Tag>
      <Sheen x={240} y={260} w={1440} h={420} at={howAt + 20} until={bAt} period={90} band={260} peak={0.08} feather />
      {/* b · the answer, by hand */}
      <Tag at={bAt + 2} until={end} x={1290} y={232}>
        <Chip text={`C ✓ · ${BL.length} BLOCKS`} color={C.mint} solid size={26} />
      </Tag>
      <Column2 g={SG} s={2} e={3} y1={SLANE(Math.min(lane([1, 3]), lane([2, 5]))) - 26} y2={SLANE(Math.max(lane([1, 3]), lane([2, 5]))) + 26} at={ovAt + 8} until={end} color={C.amber} label="OVERLAP" labelY={SLANE(0) - 62} />
      <Column2 g={SG} s={5} e={5} y1={SLANE(Math.min(lane([2, 5]), lane([5, 6]))) - 26} y2={SLANE(Math.max(lane([2, 5]), lane([5, 6]))) + 26} at={touchAt + 6} until={end} color={C.cyan} label="TOUCH" labelY={SLANE(0) - 62} />
      <Column2 g={SG} s={6} e={6} y1={SLANE(Math.min(lane([5, 6]), lane([6, 8]))) - 26} y2={SLANE(Math.max(lane([5, 6]), lane([6, 8]))) + 26} at={touchAt + 22} until={end} color={C.cyan} />
      <LaneLabel x={SG.x0 - 50} y={BLOCK_Y} at={oneAt} until={end} size={20} color={C.mint}>
        BLOCKS
      </LaneLabel>
      {BL.map((b, k) => {
        const at = k === 0 ? oneAt + 4 : k === 1 ? nineAt + 4 : aloneAt + 4;
        return <Bar key={k} g={SG} s={b[0]} e={b[0]} y={BLOCK_Y} h={48} at={at} until={end} color={C.mint} label={fmtIv(b)} labelSize={24} keys={[{ at, e: b[1], dur: 24 }]} glow={[{ at: at + 24, until: at + 70 }]} />;
      })}
      <RangeMark g={SG} s={8} e={9} y={BLOCK_Y + 44} at={nineAt + 16} until={end} color={C.red} label="8 | 9: A GAP" size={20} />
      {/* the given order: no two neighbours overlap */}
      <Tag at={orderAt} until={end} x={1700} y={SLANE(0) - 62}>
        <Label size={20} color={C.red}>
          NEIGHBOURS
        </Label>
      </Tag>
      {SIX.slice(0, -1).map((_, k) => (
        <Tag key={k} at={orderAt + 8 + k * 6} until={end} x={1736} y={(SLANE(k) + SLANE(k + 1)) / 2 - 22}>
          <span style={{ ...MONO, fontSize: 26, color: C.red }}>✗</span>
        </Tag>
      ))}
      <Tag at={hidesAt} until={end} x={1290} y={286}>
        <Label size={22} color={C.amber}>
          SORTED, THE OVERLAPS LINE UP
        </Label>
      </Tag>
      <Sheen x={240} y={280} w={1440} h={400} at={bAt + 8} until={aloneAt + 40} period={64} band={240} peak={0.13} feather />
      <Sheen x={240} y={760} w={1440} h={90} at={aloneAt + 30} until={end} period={70} band={240} peak={0.12} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · SORT BY START — one open block (step 4) · nothing reaches back (5)  *
 * ======================================================================= */
/** an amber frame around the current bar; it glides from bar to bar */
const Cursor: React.FC<{ g: NL; keys: { at: number; s: number; e: number; y: number }[]; until: number; h?: number }> = ({ g, keys, until, h = 58 }) => {
  const f = useCurrentFrame();
  if (!keys.length) return null;
  const o = vis(f, keys[0].at, until, 10, 10);
  if (o <= 0) return null;
  const s = glide(f, [{ at: -1e9, v: keys[0].s }, ...keys.map((k) => ({ at: k.at, v: k.s }))], 14);
  const e = glide(f, [{ at: -1e9, v: keys[0].e }, ...keys.map((k) => ({ at: k.at, v: k.e }))], 14);
  const y = glide(f, [{ at: -1e9, v: keys[0].y }, ...keys.map((k) => ({ at: k.at, v: k.y }))], 14);
  const x1 = nx(g, s) - CAP - 10;
  const x2 = nx(g, e) + CAP + 10;
  return <div style={{ position: "absolute", left: x1, top: y - h / 2, width: x2 - x1, height: h, border: `3px solid ${C.amber}`, borderRadius: h / 2, boxSizing: "border-box", opacity: o, boxShadow: `0 0 ${10 + 8 * pulse(f, 30)}px ${alpha(C.amber, 0.6)}` }} />;
};

/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const R = N.reduce;
  const SIX = S.six as number[][];
  const BL = S.blocks as number[][];
  const ORDER = R.order as number[];
  const TR = R.trace as { k: number; iv: number[]; act: string; endBefore: number | null; endAfter: number; block: number }[];
  const aAt = T.s.a;
  const sortAt = T.word("a", "Sort by start");
  const walkAt = T.word("a", "then walk left to right with one open block.");
  const ifAt = T.word("a", "If the next interval starts at or before the block's end");
  const stretchAt = T.word("a", "and the end stretches to the farther end.");
  const afterAt = T.word("a", "If it starts after, the block is done");
  const newAt = T.word("a", "open a new one.");
  const bAt = T.s.b;
  const canAt = T.word("b", "Can a finished block ever grow again?");
  const laterAt = T.word("b", "Every later interval starts at or after the one that closed it");
  const pastAt = T.word("b", "so past the block's end.");
  const nothingAt = T.word("b", "Nothing reaches back");
  const oneAt = T.word("b", "one pass finds every block.");
  const end = T.dur;
  const posOf = (k: number) => ORDER.indexOf(k);
  // the walk: one step per sorted bar
  const stepAt = [walkAt + 6, ifAt + 4, ifAt + 52, stretchAt + 6, afterAt + 2, newAt + 4];
  const curKeys = TR.map((t, i) => ({ at: stepAt[i], s: t.iv[0], e: t.iv[1], y: SLANE(posOf(t.k)) }));
  // block ends after each step (the open block grows; a new block starts at a 'new' step)
  const blockKeys = BL.map((_, b) => TR.map((t, i) => ({ t, i })).filter(({ t }) => t.block === b));
  const readouts = TR.map((t, i) => ({
    at: stepAt[i],
    text:
      t.act === "join" ? (
        <Mono size={26} color={C.mint}>{`s = ${t.iv[0]} ≤ END ${t.endBefore} → JOIN · END = max(${t.endBefore}, ${t.iv[1]}) = ${t.endAfter}`}</Mono>
      ) : t.endBefore === null ? (
        <Mono size={26} color={C.cyan}>{`FIRST: OPEN A BLOCK ${fmtIv(t.iv)}`}</Mono>
      ) : (
        <Mono size={26} color={C.red}>{`s = ${t.iv[0]} > END ${t.endBefore} → BLOCK DONE · OPEN ${fmtIv(t.iv)}`}</Mono>
      ),
  }));
  const closer = TR[4];
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: aAt, step: 4 },
          { at: bAt, step: 5 },
        ]}
      />
      <Axis g={SG} at={aAt + 2} until={end} />
      {SIX.map((iv, k) => (
        <Bar
          key={k}
          g={SG}
          s={iv[0]}
          e={iv[1]}
          y={SLANE(k)}
          at={aAt + 4 + k * 3}
          until={end}
          color={C.cyan}
          label={fmtIv(iv)}
          labelSize={22}
          keys={[
            { at: sortAt + 4 + posOf(k) * 4, y: SLANE(posOf(k)), dur: 22 },
            { at: stepAt[posOf(k)] + 6, color: TR[posOf(k)].act === "join" ? C.mint : TR[posOf(k)].endBefore === null ? C.mint : C.amber },
            ...(posOf(k) >= 4 ? [{ at: laterAt, color: C.amber }] : []),
          ]}
          glow={posOf(k) === 4 ? [{ at: laterAt - 4, until: end, color: C.red }] : []}
        />
      ))}
      <Tag at={sortAt} until={walkAt + 30} x={1290} y={232}>
        <Chip text="SORTED BY START" color={C.cyan} size={26} />
      </Tag>
      <Cursor g={SG} keys={curKeys} until={bAt - 6} />
      <LaneLabel x={SG.x0 - 50} y={BLOCK_Y} at={walkAt} until={end} size={20} color={C.mint}>
        BLOCKS
      </LaneLabel>
      {BL.map((b, bi) => {
        const ks = blockKeys[bi];
        const first = ks[0];
        const at = stepAt[first.i];
        const lockAt = bi === 0 ? stepAt[4] : bi === 1 ? stepAt[5] : bAt + 20;
        return (
          <Bar
            key={bi}
            g={SG}
            s={b[0]}
            e={first.t.iv[0]}
            y={BLOCK_Y}
            h={48}
            at={at}
            until={end}
            color={C.mint}
            dash
            label={<Morph center dur={8} dy={6} states={ks.map(({ t, i }) => ({ at: i === first.i ? -1e6 : stepAt[i] + 4, text: fmtIv([b[0], t.endAfter]) }))} />}
            labelSize={24}
            labelAt={at + 10}
            keys={ks.map(({ t, i }) => ({ at: stepAt[i] + 4, e: t.endAfter, dur: 18 }))}
            glow={[{ at: lockAt, until: lockAt + 50 }, ...(bi === 0 ? [{ at: laterAt, until: end, color: C.mint }] : [])]}
          />
        );
      })}
      {/* the end marker of the open block: an amber line that follows the block's end */}
      {(() => {
        const keys = TR.map((t, i) => ({ at: stepAt[i] + 4, v: t.endAfter }));
        return <Probe g={SG} keys={keys} y1={SLANE(0) - 34} y2={BLOCK_Y + 26} at={walkAt + 8} until={bAt - 6} color={alpha(C.amber, 0.65)} width={3} label={(v) => `END ${Math.round(v)}`} dur={18} />;
      })()}
      <Readout x={SG.x0 - 40} y={880} w={1500} until={bAt - 6} dur={8} dy={8} states={readouts} />

      {/* b · nothing reaches back */}
      <Probe g={SG} keys={[{ at: bAt, v: BL[0][1] }]} y1={SLANE(0) - 34} y2={BLOCK_Y + 26} at={canAt} until={end} color={C.mint} width={3} label={() => `BLOCK END ${BL[0][1]}`} />
      <Probe g={SG} keys={[{ at: laterAt, v: closer.iv[0] }]} y1={SLANE(4) - 34} y2={SLANE(5) + 34} at={laterAt} until={end} color={C.amber} width={3} />
      <Tag at={canAt + 6} until={laterAt - 4} x={1290} y={232}>
        <Chip text="CAN [1, 8] GROW AGAIN?" color={C.amber} size={26} />
      </Tag>
      <Readout
        x={SG.x0 - 40}
        y={880}
        w={1500}
        dur={8}
        dy={8}
        until={end}
        states={[
          { at: laterAt, text: <Mono size={26} color={C.amber}>{`${fmtIv(closer.iv)} CLOSED IT: ${closer.iv[0]} > ${BL[0][1]} · EVERY LATER START ≥ ${closer.iv[0]}`}</Mono> },
          { at: pastAt, text: <Mono size={26} color={C.amber}>{`EVERY LATER START ≥ ${closer.iv[0]} > ${BL[0][1]} = THE BLOCK'S END`}</Mono> },
          { at: oneAt, text: <Mono size={26} color={C.mint}>✓ ONE PASS FINDS EVERY BLOCK</Mono> },
        ]}
      />
      <RangeMark g={SG} s={BL[0][1]} e={closer.iv[0]} y={BLOCK_Y + 44} at={pastAt} until={end} color={C.red} label="NO WAY BACK" size={20} />
      <Tag at={nothingAt} until={end} x={1290} y={232}>
        <Chip text={`${fmtIv(BL[0])} IS FINAL ✓`} color={C.mint} solid size={26} />
      </Tag>
      {/* the later starts each push an arrow rightwards: none of them can reach back past 8 */}
      {[4, 5].map((pos) => {
        const iv = TR[pos].iv;
        const o = vis(f, laterAt + 6 + (pos - 4) * 8, end, 10, 10);
        if (o <= 0) return null;
        const x = nx(SG, iv[0]) - CAP - 8;
        const y = SLANE(pos);
        const wob = 6 * Math.sin((f - laterAt) / 9);
        return (
          <svg key={pos} width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: o, pointerEvents: "none" }}>
            <path d={`M ${x - 70 + wob} ${y} L ${x - 14} ${y}`} stroke={C.red} strokeWidth={4} strokeDasharray="8 8" />
            <path d={`M ${x - 76 + wob} ${y} l 14 -10 l 0 20 Z`} fill={C.red} />
            <text x={x - 104 + wob} y={y + 9} fill={C.red} fontFamily={FONT.mono} fontWeight={700} fontSize={26} textAnchor="middle">
              ✗
            </text>
          </svg>
        );
      })}
      <Sheen x={240} y={760} w={1440} h={90} at={oneAt} until={end} period={70} band={240} peak={0.12} />
    </>
  );
};
/* @end */

export const EP18_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  template: Template,
  stress: Stress,
  sweep: Sweep,
  peak: Peak,
  outro: Outro,
};
