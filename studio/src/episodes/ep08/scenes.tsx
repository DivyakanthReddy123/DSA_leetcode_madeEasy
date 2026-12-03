import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock, CodeLines } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, Big, Check, FULL, glide, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TileGeo, tileCX, tileX, Tiles, TRow, vis } from "./kit";
import { AnswerRow, BarGeo, barCX, barTop, barX, barsW, BarRole, Body, ScanTriangle, SItem, SOp, StackCol, TempBars, wnd } from "./parts";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** 100000 -> "10⁵" */
const pow10 = (n: number) => "10" + String(Math.round(Math.log10(n))).split("").map((d) => SUP[d]).join("");
const fmt = (n: number) => n.toLocaleString("en-US");

const T8 = N.open.T as number[];
const ANS = N.open.answer as number[];
type TRowT = { i: number; x: number; pops: { j: number; d: number }[]; stack: number[] };
const ROWS = N.small.rows as TRowT[];
/** a stack cell's width: wider = warmer, so a monotonic stack reads as a pyramid */
const wOf = (t: number, base = 150, k = 14) => base + (t - 62) * k;
const deg = (t: number, size = 34) => (
  <>
    {t}
    <span style={{ fontSize: size * 0.62, color: C.muted }}>°</span>
  </>
);
const dayItem = (i: number, base = 150, k = 14, size = 34): SItem => ({ id: `d${i}`, w: wOf(T8[i], base, k), main: deg(T8[i], size), sub: `DAY ${i}` });

/** a readout line that cross-fades between states */
const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; center?: boolean; dur?: number; until?: number }> = ({ x, y, w, states, center, dur = 10, until }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <Morph dur={dur} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w, textAlign: center ? "center" : "left" }}>{s.text}</div> }))]} />
    </div>
  );
};
const Verdict: React.FC<{ text: string; color?: string; size?: number }> = ({ text, color = C.amber, size = 28 }) => <span style={{ ...HEAD, fontSize: size, color }}>{text}</span>;
/** a small caret (pointing up) under / (pointing down) over a column */
const Caret: React.FC<{ keys: { at: number; v: number }[]; y: number; at: number; until?: number; color?: string; down?: boolean; label?: string; size?: number }> = ({ keys, y, at, until, color = C.red, down, label, size = 22 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const x = glide(f, keys, 8);
  return (
    <div style={{ position: "absolute", left: x, top: y, translate: "-50% 0px", opacity: o, display: "flex", flexDirection: down ? "column-reverse" : "column", alignItems: "center", gap: 4 }}>
      <svg width={26} height={16} style={{ overflow: "visible" }}>
        <path d={down ? "M 0 0 L 26 0 L 13 16 Z" : "M 13 0 L 26 16 L 0 16 Z"} fill={color} style={{ filter: `drop-shadow(0 0 6px ${alpha(color, 0.7)})` }} />
      </svg>
      {label ? <span style={{ ...MONO, fontSize: size, lineHeight: 1, color }}>{label}</span> : null}
    </div>
  );
};

/* ======================================================================= *
 * 01 · THE PROBLEM — the bracket warm-up, LC 739, step 1, step 2           *
 * ======================================================================= */
const BRK: TileGeo = { x: 230, y: 430, w: 120, h: 120, gap: 22 };
const OB: BarGeo = { x: 200, base: 780, bw: 80, gap: 22, unit: 20, t0: 62 };
const RB: BarGeo = { x: 1150, base: 620, bw: 60, gap: 22, unit: 11, t0: 62 };

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p20 = PROBLEMS[20];
  const p739 = PROBLEMS[739];
  /* b · warm-up: brackets */
  const brAt = T.word("b", "brackets");
  const closerAt = T.word("b", "Each closer must match");
  const recentAt = T.word("b", "the most recent opener");
  const stillAt = T.word("b", "that's still open");
  const pushAt = T.word("b", "Push the openers");
  const popsAt = T.word("b", "Each closer pops the top");
  const latestAt = T.word("b", "When only the latest open item matters");
  const useAt = T.word("b", "use a stack");
  const wuOut = T.s.c - 4;
  const BE = O.bracketEvents as { k: number; ch: string; op: string; match?: number; stack: string[] }[];
  const evAt = [closerAt + 10, recentAt + 6, popsAt + 6, popsAt + 40, latestAt + 18, latestAt + 52];
  const bops: SOp[] = BE.map((e, k) => (e.op === "push" ? { at: evAt[k], op: "push", item: { id: `b${k}`, w: 180, main: <span style={{ fontSize: 58 }}>{e.ch}</span> } } : { at: evAt[k], op: "pop", color: C.mint }));
  const tileHl = [
    ...BE.map((_, k) => ({ at: evAt[k], until: evAt[k] + 22, cells: [k], color: C.red })),
    ...BE.filter((e) => e.op === "pop").map((e) => ({ at: evAt[e.k] + 8, cells: [e.k, e.match as number], color: C.mint })),
  ];
  /* c · the problem */
  const youAt = T.word("c", "You get a temperature for each day");
  const howAt = T.word("c", "how many days until a warmer one");
  const noneAt = T.word("c", "If none comes");
  const lcAt = T.word("c", "It's LeetCode seven thirty-nine");
  const probOut = T.s.d - 4;
  /* e · constraints */
  const conAt = T.s.e + 8;
  const upToAt = T.word("e", "Up to a hundred thousand days");
  const ifNoAt = T.word("e", "If no warmer day comes");
  const sqAt = T.word("e", "n squared over two");
  const fiveAt = T.word("e", "five billion steps");
  const atTenAt = T.word("e", "At ten million steps a second");
  const secAt = T.word("e", "that's about five hundred seconds");
  const budAt = T.word("e", "The budget is O(n)");
  const passAt = T.word("e", "one pass");
  const conO = vis(f, conAt, T.s.f - 2, 12, 10);
  /* f · brute force */
  const bruteAt = T.s.f + 6;
  const fromAt = T.word("f", "From each day");
  const firstAt = T.word("f", "to the first warmer day");
  const twoAt = T.word("f", "Two loops");
  const slowAt = T.word("f", "slow, but");
  const rightAt = T.word("f", "obviously right");
  const oracleAt = T.word("f", "Keep it as your oracle");
  const SC = O.scans as { i: number; js: number[]; hit: number | null }[];
  const sched: { i: number; at: number; steps: { j: number; at: number }[]; fillAt: number; v: number; hit: number | null }[] = [];
  {
    let t = fromAt + 4;
    for (const s of SC) {
      const steps = s.js.map((j, k) => ({ j, at: t + 6 + k * 6 }));
      const end = t + 6 + s.js.length * 6;
      sched.push({ i: s.i, at: t, steps, fillAt: end, v: s.hit === null ? 0 : s.hit - s.i, hit: s.hit });
      t = end + 4;
    }
  }
  const runEnd = sched[sched.length - 1].fillAt;
  const runRoles: BarRole[] = [
    ...sched.map((s) => ({ i: s.i, at: s.at, until: s.fillAt + 2, color: C.red })),
    ...sched.flatMap((s) => s.steps.map((st, k) => ({ i: st.j, at: st.at, until: k + 1 < s.steps.length ? s.steps[k + 1].at : st.at + (st.j === s.hit ? 14 : 6), color: st.j === s.hit ? C.mint : C.amber }))),
  ];
  const jKeys = sched.flatMap((s) => s.steps.map((st) => ({ at: st.at, v: barCX(RB, st.j) })));
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- warm-up: brackets ---------------- */}
      <Tag at={brAt - 8} until={wuOut} x={BRK.x} y={286}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <Label color={C.red} size={26}>
            WARM-UP
          </Label>
          <Label size={24}>{`LC ${p20.id} · ${p20.title.toUpperCase()} · ${p20.difficulty.toUpperCase()} · ≈${p20.rating}`}</Label>
        </div>
      </Tag>
      <Tiles g={BRK} values={BE.map((e) => e.ch)} at={brAt + 2} until={wuOut} mono fontSize={64} hl={tileHl} />
      {BE.filter((e) => e.op === "pop").map((e) => (
        <Arc key={e.k} a={[tileCX(BRK, e.k), BRK.y - 12]} b={[tileCX(BRK, e.match as number), BRK.y - 12]} at={evAt[e.k] + 4} until={wuOut} color={C.mint} lift={36 + 22 * (e.k - (e.match as number))} />
      ))}
      {BE.map((e, k) => (
        <Tag key={k} at={evAt[k] + 2} until={wuOut} x={tileCX(BRK, k)} y={BRK.y + BRK.h + 58} center>
          <span style={{ ...MONO, fontSize: 24, color: e.op === "push" ? C.amber : C.mint }}>{e.op === "push" ? "push" : "pop ✓"}</span>
        </Tag>
      ))}
      <Caret keys={evAt.map((a, k) => ({ at: a, v: tileCX(BRK, k) }))} y={BRK.y + BRK.h + 14} at={evAt[0] - 4} until={wuOut} />
      <Tag at={closerAt} until={wuOut} x={1440} y={470} center>
        <Morph
          dy={8}
          style={{ width: 640, height: 34 }}
          states={[
            { at: -1e6, text: <div style={{ width: 640, textAlign: "center" }}><Label size={24}>THE STACK</Label></div> },
            { at: pushAt, text: <div style={{ width: 640, textAlign: "center" }}><Label size={24} color={C.amber}>PUSH EVERY OPENER</Label></div> },
            { at: popsAt, text: <div style={{ width: 640, textAlign: "center" }}><Label size={24} color={C.mint}>A CLOSER POPS THE TOP</Label></div> },
            { at: latestAt, text: <div style={{ width: 640, textAlign: "center" }}><Label size={24} color={C.text}>ONLY THE LATEST OPEN ONE MATTERS</Label></div> },
          ]}
        />
      </Tag>
      <StackCol x={1440} baseY={800} cellH={92} gap={12} ops={bops} at={closerAt} until={wuOut} floorW={300} hl={[{ id: "b1", at: stillAt, until: evAt[2], color: C.red }]} top={{ at: recentAt + 10, until: wuOut, label: "LATEST OPEN" }} />
      <Tag at={useAt} until={wuOut} x={1440} y={842} center>
        <Chip text="EMPTY STACK · VALID ✓" color={C.mint} solid size={26} />
      </Tag>

      {/* ---------------- the problem: LC 739 ---------------- */}
      <TempBars g={OB} temps={T8} at={youAt} until={probOut} roles={[{ i: 2, at: howAt, until: noneAt, color: C.amber }, { i: 6, at: howAt + 16, color: C.mint }]} pulseOn={[{ i: 6, at: noneAt, until: probOut, color: C.amber }]} />
      <Arc a={[barCX(OB, 2), barTop(OB, T8[2]) - 56]} b={[barCX(OB, 6), barTop(OB, T8[6]) - 56]} at={howAt + 8} until={probOut} color={C.amber} lift={70} label="4 DAYS" labelSize={24} />
      <AnswerRow g={OB} y={850} h={58} n={8} at={youAt + 20} until={probOut} fills={[{ i: 2, at: howAt + 24, v: ANS[2] }, { i: 6, at: noneAt + 12, v: ANS[6] }]} fontSize={30} />
      <Tag at={youAt} until={probOut} x={1060} y={290}>
        <Label size={22}>TEMPERATURES · ONE PER DAY</Label>
        <div style={{ ...MONO, fontSize: 34, color: C.text, marginTop: 10 }}>[{T8.join(", ")}]</div>
      </Tag>
      <Tag at={howAt - 6} until={probOut} x={1060} y={408}>
        <Body size={38}>
          For each day: how many days
          <br />
          until a <span style={{ color: C.amber }}>warmer</span> one?
        </Body>
      </Tag>
      <Tag at={noneAt} until={probOut} x={1060} y={540}>
        <Label color={C.amber} size={28}>
          NONE COMES → 0
        </Label>
      </Tag>
      <Tag at={lcAt} until={probOut} x={1060} y={640}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 14 }}>
          <Chip text={`LEETCODE ${p739.id} · ${p739.title.toUpperCase()}`} color={C.red} size={28} />
          <Label size={22}>{`${p739.difficulty.toUpperCase()} · ≈${p739.rating} EST. RATING`}</Label>
        </div>
      </Tag>

      {/* ---------------- the solver's loop: big, then docked in the corner ---------------- */}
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

      {/* ---------------- step 1: constraints ---------------- */}
      {conO > 0 ? (
        <div style={{ ...FULL, opacity: conO }}>
          <div style={{ position: "absolute", left: 170, top: 290, width: 760, height: 270, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22), translate: `0px ${(1 - prog(f, conAt, 14, SOFT)) * 20}px` }}>
            <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
            {[`1 ≤ temperatures.length ≤ ${pow10(O.nMax)}`, `${O.tMin} ≤ temperatures[i] ≤ ${O.tMax}`].map((t, k) => (
              <div key={t} style={{ position: "absolute", left: 36, top: 86 + k * 62, ...MONO, fontSize: 36, color: C.text, opacity: prog(f, upToAt + k * 22, 12, SOFT), translate: `${(1 - prog(f, upToAt + k * 22, 12, SOFT)) * 20}px 0px` }}>
                {t}
              </div>
            ))}
            <div style={{ position: "absolute", left: 36, top: 216, opacity: prog(f, upToAt + 56, 12, SOFT) }}>
              <Label color={C.amber} size={24}>
                UP TO {fmt(O.nMax)} DAYS
              </Label>
            </div>
          </div>
          <Tag at={ifNoAt} x={190} y={598}>
            <Label size={22}>NO WARMER DAY · EVERY SCAN RUNS TO THE END</Label>
          </Tag>
          <Tag at={ifNoAt + 20} x={510} y={686}>
            <span style={{ ...MONO, fontSize: 30, color: C.text }}>
              {O.tri} DAYS → {O.triScans} SCANS
            </span>
          </Tag>
          <Tag at={sqAt} x={510} y={740}>
            <span style={{ ...MONO, fontSize: 30, color: C.amber }}>n DAYS → n(n − 1)/2</span>
          </Tag>
          <Tag at={sqAt + 24} x={510} y={794}>
            <Label size={22}>≈ n² / 2 · A TRIANGLE OF SCANS</Label>
          </Tag>
          <Tag at={ifNoAt} x={1040} y={296}>
            <Label>IF NO WARMER DAY COMES · n = {pow10(O.nMax)}</Label>
          </Tag>
          <Tag at={fiveAt} x={1040} y={338}>
            <Big size={84} color={C.amber}>
              n²/2 ≈ 5·10⁹ STEPS
            </Big>
          </Tag>
          <Tag at={atTenAt} x={1040} y={446}>
            <Label>AT ≈ {pow10(O.rate)} SIMPLE STEPS A SECOND (PYTHON)</Label>
          </Tag>
          <Tag at={secAt} x={1040} y={486}>
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <Big size={84} color={C.red}>
                ≈ {O.seconds} SECONDS
              </Big>
              <span style={{ opacity: prog(f, secAt + 60, 10, SOFT) }}>
                <Check ok={false} size={64} />
              </span>
            </div>
            <div style={{ position: "relative", marginTop: 10, width: 640, height: 20, background: alpha(C.text, 0.08), clipPath: cut(5) }}>
              <div style={{ position: "absolute", left: 0, top: 0, height: 20, width: 640 * prog(f, secAt + 4, 70, EASE_IN_OUT), background: `linear-gradient(90deg, ${alpha(C.red, 0.5)}, ${C.red})`, boxShadow: `0 0 12px ${alpha(C.red, 0.5)}` }} />
            </div>
          </Tag>
          <Tag at={budAt} x={1040} y={660}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <Label color={C.mint}>THE BUDGET</Label>
              <Chip text="O(n)" color={C.mint} solid size={34} />
              <Label size={22}>ONE PASS OVER THE DAYS</Label>
            </div>
          </Tag>
          <Tag at={passAt + 6} x={1040} y={730}>
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <Big size={72} color={C.mint}>
                {pow10(O.nMax)} STEPS ≈ {O.passMs} MS
              </Big>
              <Check ok size={56} />
            </div>
          </Tag>
        </div>
      ) : null}
      <ScanTriangle x={190} y={644} n={O.tri} cell={20} gap={4} at={ifNoAt + 6} dur={150} until={T.s.f - 2} />

      {/* ---------------- step 2: brute force, the oracle ---------------- */}
      <CodeBlock
        x={170}
        y={290}
        w={900}
        fontSize={26}
        title="brute.py  ·  the oracle"
        code={O.bruteCode}
        appearAt={bruteAt}
        keys={[
          { at: bruteAt, reveal: 8 },
          { at: fromAt, hl: [3, 4], color: C.amber, tag: "SCAN AHEAD" },
          { at: firstAt, hl: [5, 6, 7], color: C.mint, tag: "FIRST WARMER DAY" },
          { at: twoAt, hl: [3, 4], color: C.red, tag: "TWO LOOPS · n²/2" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7, 8], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Tag at={slowAt} x={170} y={728}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text="SLOW · UP TO 5·10⁹ STEPS" color={C.red} size={24} />
          <span style={{ opacity: prog(f, rightAt, 12, SOFT) }}>
            <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={24} />
          </span>
        </div>
      </Tag>
      <Tag at={oracleAt + 4} x={170} y={800}>
        <Chip text="ORACLE · STEP 7 WILL TEST AGAINST IT" color={C.amber} solid size={26} />
      </Tag>
      <Tag at={fromAt - 6} x={RB.x} y={296}>
        <span style={{ ...MONO, fontSize: 24, color: C.muted }}>
          &gt;&gt;&gt; brute([<span style={{ color: C.text }}>{T8.join(", ")}</span>])
        </span>
      </Tag>
      <TempBars g={RB} temps={T8} at={fromAt - 4} labelSize={22} dayText={(i) => String(i)} roles={runRoles} />
      <Caret keys={sched.map((s) => ({ at: s.at, v: barCX(RB, s.i) }))} y={RB.base + 40} at={fromAt} until={runEnd + 10} label="i" size={22} />
      <Caret keys={jKeys} y={barTop(RB, 76) - 70} at={sched[0].steps[0].at} until={runEnd} color={C.amber} down label="j" size={22} />
      <AnswerRow g={RB} y={700} h={52} n={8} at={fromAt} fills={sched.map((s) => ({ i: s.i, at: s.fillAt, v: s.v }))} fontSize={28} allAt={runEnd + 8} />
      <Tag at={runEnd + 8} x={RB.x} y={772}>
        <span style={{ ...MONO, fontSize: 30, color: C.mint }}>→ [{ANS.join(", ")}]</span>
      </Tag>
      <Tag at={runEnd + 26} x={RB.x} y={820}>
        <Label size={22}>
          {O.compares} COMPARISONS HERE · n²/2 AT WORST
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — step 3: walk the days, keep the ones still waiting    *
 * ======================================================================= */
const SB: BarGeo = { x: 170, base: 690, bw: 96, gap: 26, unit: 22, t0: 62 };
const WX = 1520;
const WBASE = 880;
const WCH = 78;
const WGAP = 10;
const wSlotY = (s: number) => WBASE - (s + 1) * (WCH + WGAP) + WGAP;

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  /* a */
  const threeAt = T.word("a", "Step three");
  const sameAt = T.word("a", "Same eight days");
  const walkAt = T.word("a", "Walk forward");
  const listAt = T.word("a", "keep a list");
  /* b */
  const d0 = T.s.b;
  const d1 = T.word("b", "Day one is warmer");
  const ans0 = T.word("b", "so it answers day zero");
  const oneDay = T.word("b", "one day");
  const d2 = T.word("b", "Day two answers day one");
  const ans1 = T.word("b", "the same way");
  /* c */
  const d3 = T.s.c;
  const w3 = T.word("c", "It waits.");
  const d4 = T.word("c", "Day four is colder still");
  const w4 = T.word("c", "It waits too");
  const l75 = T.word("c", "seventy-five");
  const l71 = T.word("c", "seventy-one", 1);
  const l69 = T.word("c", "sixty-nine", 1);
  const downAt = T.word("c", "It only goes down");
  /* d (then cp1) */
  const d5 = T.s.d;
  const whichAt = T.word("d", "Which of the waiting days");
  /* e */
  const e0 = T.s.e;
  const oneD = T.word("e", "one day");
  const twoD = T.word("e", "and two days");
  const keepsAt = T.word("e", "Seventy-five is warmer");
  const joinAt = T.word("e", "Then day five joins the list");
  /* f */
  const d6 = T.s.f;
  const a65 = T.word("f", "answers day five");
  const a62 = T.word("f", "and day two");
  const four = T.word("f", "and four");
  const d7 = T.word("f", "Days six and seven");
  const zeroAt = T.word("f", "so they keep zero");
  const matchAt = T.word("f", "Every answer matches the brute force");
  const todayAt = [d0, d1, d2, d3, d4, d5, d6, d7];
  const pushT = [d0 + 16, oneDay + 16, ans1 + 26, w3, w4, joinAt + 6, four + 14, d7 + 20];
  const popTimes: Record<number, number[]> = { 1: [ans0], 2: [ans1], 5: [oneD, twoD], 6: [a65, a62] };
  const popAtOf: Record<number, number> = {};
  const ops: SOp[] = [];
  const fills: { i: number; at: number; v: number }[] = [];
  const arcs: { from: number; to: number; at: number; until: number; d: number }[] = [];
  const arcUntil: Record<number, number> = { 1: d2, 2: d3, 5: d6, 6: zeroAt };
  ROWS.forEach((r) => {
    r.pops.forEach((p, k) => {
      const at = popTimes[r.i][k];
      ops.push({ at, op: "pop", color: C.mint });
      popAtOf[p.j] = at;
      fills.push({ i: p.j, at, v: p.d });
      arcs.push({ from: r.i, to: p.j, at, until: arcUntil[r.i], d: p.d });
    });
    ops.push({ at: pushT[r.i], op: "push", item: dayItem(r.i), color: C.amber });
  });
  ops.sort((a, b) => a.at - b.at);
  ROWS[ROWS.length - 1].stack.forEach((j, k) => fills.push({ i: j, at: zeroAt + k * 6, v: 0 }));
  const roles: BarRole[] = [];
  T8.forEach((_, i) => {
    roles.push({ i, at: todayAt[i], until: pushT[i], color: C.red });
    roles.push({ i, at: pushT[i], until: popAtOf[i], color: C.amber });
    if (popAtOf[i] !== undefined) roles.push({ i, at: popAtOf[i], color: C.mint });
  });
  const dims = T8.map((_, i) => ({ i, at: -1e6, until: todayAt[i], amount: 0.6 }));
  const waiting4 = ROWS[4].stack; // [2, 3, 4] before day 5
  const verdicts = [
    { at: d0 + 4, text: <Verdict text="NOTHING IS WAITING → IT WAITS" color={C.amber} /> },
    { at: ans0, text: <Verdict text="WARMER → ANSWERS DAY 0" color={C.mint} /> },
    { at: ans1, text: <Verdict text="WARMER → ANSWERS DAY 1" color={C.mint} /> },
    { at: d3 + 30, text: <Verdict text="COLDER → IT WAITS" color={C.amber} /> },
    { at: d4 + 30, text: <Verdict text="COLDER STILL → IT WAITS" color={C.amber} /> },
    { at: whichAt, text: <Verdict text="WHICH DAYS DOES IT ANSWER?" color={C.amber} /> },
    { at: oneD, text: <Verdict text="BEATS 69° AND 71° · NOT 75°" color={C.mint} /> },
    { at: a65, text: <Verdict text="BEATS 72° AND 75°" color={C.mint} /> },
    { at: d7 + 6, text: <Verdict text="COLDER → IT WAITS" color={C.amber} /> },
    { at: zeroAt, text: <Verdict text="6 AND 7: NONE WARMER → 0" color={C.text} /> },
  ];
  const tops = waiting4.flatMap((j) => [[barX(SB, j) + 6, barTop(SB, T8[j]) - 4], [barX(SB, j) + SB.bw - 6, barTop(SB, T8[j]) - 4]] as const);
  const downT = prog(f, downAt, 18, EASE_IN_OUT);
  return (
    <>
      <LoopRing
        visited={[1]}
        keys={[
          { at: 0, step: 2 },
          { at: threeAt, step: 3 },
        ]}
      />
      <TempBars g={SB} temps={T8} at={sameAt} roles={roles} dim={dims} pulseOn={[...waiting4.map((j) => ({ i: j, at: whichAt, until: e0 + 4, color: C.amber })), { i: 2, at: keepsAt, until: joinAt, color: C.amber }]} />
      {arcs.map((a, k) => (
        <Arc key={k} a={[barCX(SB, a.from), barTop(SB, T8[a.from]) - 56]} b={[barCX(SB, a.to), barTop(SB, T8[a.to]) - 56]} at={a.at} until={a.until} color={C.mint} lift={a.from - a.to === 1 ? 26 : 40 + 20 * (a.from - a.to)} label={String(a.d)} labelSize={30} />
      ))}
      {/* "it only goes down": a dashed line through the waiting days' tops */}
      {f >= downAt && f < d5 + 12 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: 1 - prog(f, d5, 10, EASE_IN_OUT) }}>
          <polyline points={tops.map((p) => p.join(",")).join(" ")} fill="none" stroke={C.amber} strokeWidth={5} strokeDasharray="14 8" strokeLinejoin="round" opacity={downT} style={{ filter: `drop-shadow(0 0 8px ${alpha(C.amber, 0.7)})` }} />
        </svg>
      ) : null}
      <Tag at={downAt + 6} until={d5} x={barCX(SB, 3)} y={262} center>
        <Chip text="75° → 71° → 69° · ONLY GOES DOWN" color={C.amber} size={24} />
      </Tag>
      <Tag at={d5 + 6} until={e0 + 6} x={barCX(SB, 5)} y={barTop(SB, T8[5]) - 110} center>
        <span style={{ ...MONO, fontSize: 56, color: C.amber, textShadow: `0 0 ${14 + 10 * pulse(f, 30)}px ${alpha(C.amber, 0.6)}` }}>?</span>
      </Tag>
      <AnswerRow g={SB} y={760} h={64} n={8} at={sameAt + 20} fills={fills} allAt={matchAt} />
      <Tag at={sameAt + 30} x={SB.x} y={838}>
        <Label size={20}>DAYS TO WAIT FOR A WARMER DAY</Label>
      </Tag>
      <Tag at={matchAt + 4} x={SB.x + barsW(SB, 8)} y={836} right>
        <Chip text="= THE BRUTE FORCE ✓" color={C.mint} solid size={22} />
      </Tag>

      {/* ---------------- TODAY ---------------- */}
      <Tag at={walkAt} x={1250} y={272}>
        <Label size={22}>TODAY</Label>
      </Tag>
      {f >= d0 - 2 ? (
        <div style={{ position: "absolute", left: 1250, top: 306, opacity: prog(f, d0, 10, SOFT) }}>
          <Morph
            dy={10}
            style={{ width: 540, height: 60 }}
            states={T8.map((t, i) => ({
              at: i === 0 ? -1e6 : todayAt[i],
              text: (
                <span style={{ ...MONO, fontSize: 52, lineHeight: 1, color: C.red }}>
                  day {i} · {deg(t, 52)}
                </span>
              ),
            }))}
          />
        </div>
      ) : null}
      <Readout x={1250} y={384} w={560} states={verdicts} />

      {/* ---------------- WAITING ---------------- */}
      <Tag at={listAt} x={WX} y={556} center>
        <div style={{ textAlign: "center" }}>
          <Label size={24} color={C.amber}>
            WAITING
          </Label>
          <div style={{ marginTop: 4 }}>
            <Label size={18}>STILL NO WARMER DAY</Label>
          </div>
        </div>
      </Tag>
      <StackCol
        x={WX}
        baseY={WBASE}
        cellH={WCH}
        gap={WGAP}
        ops={ops}
        at={listAt}
        floorW={380}
        hl={[
          { id: "d2", at: l75, until: l75 + 26, color: C.red },
          { id: "d3", at: l71, until: l71 + 26, color: C.red },
          { id: "d4", at: l69, until: l69 + 26, color: C.red },
          ...waiting4.map((j) => ({ id: `d${j}`, at: whichAt, until: e0, color: C.red })),
          { id: "d2", at: keepsAt, until: joinAt, color: C.red },
        ]}
      />
      <Tag at={zeroAt + 10} x={WX} y={WBASE + 30} center>
        <Label size={20} color={C.amber}>
          LEFT ON THE STACK → 0
        </Label>
      </Tag>
      {waiting4.map((j, k) => (
        <Tag key={j} at={whichAt + k * 5} until={e0 + 4} x={WX - wOf(T8[j]) / 2 - 22} y={wSlotY(k) + WCH / 2 - 26} right>
          <span style={{ ...MONO, fontSize: 40, color: C.amber }}>?</span>
        </Tag>
      ))}
      <Tag at={keepsAt + 8} until={joinAt} x={WX + wOf(T8[2]) / 2 + 18} y={wSlotY(0) + WCH / 2 - 16}>
        <Label size={20} color={C.amber}>
          KEEPS WAITING
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · THE MONOTONIC STACK — step 4: only the top matters; the filmstrip   *
 * ======================================================================= */
const RX = 520;
const RBASE = 780;
const RCH = 84;
const RGAP = 12;
const rSlotY = (s: number) => RBASE - (s + 1) * (RCH + RGAP) + RGAP;
const FS = { x0: 190, colW: 178, gap: 22, base: 610, ch: 48, cg: 6 };
const fsCX = (k: number) => FS.x0 + k * (FS.colW + FS.gap) + FS.colW / 2;

/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const R = N.reduce;
  /* a */
  const fourAt = T.word("a", "Step four");
  const brkAt = T.word("a", "the brackets");
  const newAt = T.word("a", "A new day only ever looks");
  const topAt = T.word("a", "the top of a stack");
  /* b */
  const whileAt = T.s.b;
  const popItAt = T.word("b", "pop it");
  const minusAt = T.word("b", "today minus that day");
  const stopAt = T.word("b", "Stop at a warmer top");
  const pushAt = T.word("b", "Then push today");
  /* c */
  const neverAt = T.word("c", "From bottom to top");
  const underAt = T.word("c", "so everything under it is at least as warm");
  const monoAt = T.word("c", "It's a monotonic stack");
  /* d */
  const runAt = T.s.d;
  const eightAt = T.word("d", "Eight pushes");
  const sixAt = T.word("d", "six pops");
  const ansAt = T.word("d", "and the answers come out");
  const p1Out = T.s.d - 2;
  const pop69 = popItAt + 8;
  const pop71 = minusAt + 4;
  const push72 = pushAt + 6;
  const ops: SOp[] = [
    { at: 2, op: "push", item: dayItem(2) },
    { at: 6, op: "push", item: dayItem(3) },
    { at: 10, op: "push", item: dayItem(4) },
    { at: pop69, op: "pop", color: C.mint },
    { at: pop71, op: "pop", color: C.mint },
    { at: push72, op: "push", item: dayItem(5), color: C.red },
  ];
  // today's token hovers right above the current top, then drops in
  const tokY = glide(f, [{ at: -1e6, v: rSlotY(3) }, { at: pop69 + 12, v: rSlotY(2) }, { at: pop71 + 12, v: rSlotY(1) }], 12);
  const tokO = vis(f, whileAt + 4, push72, 12, 6);
  const lineOn = (at: number, until?: number) => vis(f, at, until, 10, 10);
  const colOn = (k: number) => runAt + 6 + k * 13;
  const SN = R.stacks as number[][];
  const per = R.perDay as number[];
  const pushes = Math.round(glide(f, [{ at: -1e6, v: 0 }, ...SN.map((_, k) => ({ at: colOn(k), v: k + 1 }))], 1));
  const popsSoFar = Math.round(glide(f, [{ at: -1e6, v: 0 }, ...SN.map((_, k) => ({ at: colOn(k), v: per.slice(0, k + 1).reduce((a, b) => a + b, 0) }))], 1));
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: 0, step: 3 },
          { at: fourAt, step: 4 },
        ]}
      />
      {/* ---------------- a..c: the waiting days are a stack ---------------- */}
      <Tag at={4} until={p1Out} x={RX} y={300} center>
        <Morph
          dy={8}
          style={{ width: 560, height: 34 }}
          states={[
            { at: -1e6, text: <div style={{ width: 560, textAlign: "center" }}><Label size={24} color={C.amber}>THE WAITING DAYS (DAY 4)</Label></div> },
            { at: topAt, text: <div style={{ width: 560, textAlign: "center" }}><Label size={24} color={C.text}>THE WAITING DAYS = A STACK</Label></div> },
            { at: monoAt, text: <div style={{ width: 560, textAlign: "center" }}><Label size={24} color={C.mint}>A MONOTONIC STACK</Label></div> },
          ]}
        />
      </Tag>
      <StackCol x={RX} baseY={RBASE} cellH={RCH} gap={RGAP} ops={ops} at={0} until={p1Out} floorW={400} exitDx={240} exitDy={0} top={{ at: topAt, until: p1Out, label: "TOP · MOST RECENT" }} hl={[{ id: "d4", at: newAt + 20, until: pop69, color: C.red }, { id: "d2", at: stopAt, until: monoAt + 40, color: C.red }, { id: "d5", at: push72 + 18, color: C.amber }]} />
      {/* never warmer, bottom to top */}
      {f >= neverAt - 2 && f < p1Out + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, neverAt, p1Out, 12, 10) }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={RX - 210} y1={RBASE - 4} x2={RX - 210} y2={mix(RBASE - 4, rSlotY(1) + 4, prog(f, neverAt, 18, EASE_IN_OUT))} stroke={C.mint} strokeWidth={5} />
            {prog(f, neverAt, 18, EASE_IN_OUT) > 0.95 ? <path d={`M ${RX - 222} ${rSlotY(1) + 18} L ${RX - 210} ${rSlotY(1)} L ${RX - 198} ${rSlotY(1) + 18} Z`} fill={C.mint} /> : null}
          </svg>
          <div style={{ position: "absolute", left: RX - 232, top: (RBASE + rSlotY(1)) / 2, translate: "-100% -50%", textAlign: "right" }}>
            <Label size={22} color={C.mint}>
              NEVER
            </Label>
            <Label size={22} color={C.mint}>
              WARMER
            </Label>
          </div>
        </div>
      ) : null}
      {f >= neverAt && f < neverAt + 52 ? (
        (() => {
          const t = prog(f, neverAt + 2, 46, EASE_IN_OUT);
          const y = mix(RBASE - 20, rSlotY(1) - 6, t);
          return <div style={{ position: "absolute", left: RX - 220, top: y - 34, width: 440, height: 68, background: `linear-gradient(180deg, transparent, ${alpha(C.mint, 0.26)}, transparent)`, opacity: Math.sin(Math.PI * t) }} />;
        })()
      ) : null}
      {/* the brackets: the same shape */}
      <Tag at={brkAt} until={whileAt - 4} x={1160} y={rSlotY(2) - 4} center>
        <Label size={24}>THE BRACKETS</Label>
      </Tag>
      <StackCol
        x={1160}
        baseY={RBASE}
        cellH={RCH}
        gap={RGAP}
        floorW={240}
        at={brkAt}
        until={whileAt - 4}
        ops={[
          { at: brkAt + 2, op: "push", item: { id: "o1", w: 170, main: <span style={{ fontSize: 52 }}>(</span> } },
          { at: brkAt + 8, op: "push", item: { id: "o2", w: 170, main: <span style={{ fontSize: 52 }}>[</span> } },
        ]}
        top={{ at: topAt, until: whileAt - 4, label: "LATEST OPENER" }}
      />
      {/* today's token */}
      {tokO > 0 ? (
        <div style={{ position: "absolute", left: RX - wOf(T8[5]) / 2, top: tokY - 20, width: wOf(T8[5]), height: RCH, opacity: tokO, translate: `0px ${(1 - prog(f, whileAt + 4, 12, SOFT)) * -30}px` }}>
          <div style={{ position: "absolute", inset: 0, border: `3px dashed ${C.red}`, background: alpha(C.red, 0.12), clipPath: cut(10), boxSizing: "border-box", boxShadow: `0 0 ${16 + 8 * pulse(f, 30)}px ${alpha(C.red, 0.4)}` }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 14 }}>
            <span style={{ ...MONO, fontSize: 34, color: C.text }}>{deg(T8[5])}</span>
            <span style={{ ...HEAD, fontWeight: 700, fontSize: 20, letterSpacing: 2, color: C.red }}>TODAY · DAY 5</span>
          </div>
        </div>
      ) : null}
      {/* the rule */}
      {f >= whileAt && f < p1Out + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, whileAt, p1Out, 12, 10) }}>
          <div style={{ position: "absolute", left: 1120, top: 290, width: 690, height: 300, background: C.panelSolid, border: `2px solid ${C.line}`, borderTop: `4px solid ${C.red}`, clipPath: cut(18), boxSizing: "border-box", padding: "22px 30px" }}>
            <Label size={22} color={C.red}>
              THE RULE · FOR EACH DAY i
            </Label>
            {[
              { at: whileAt + 4, lit: popItAt, color: C.mint, head: "WHILE THE TOP IS COLDER:", code: "pop j · answer[j] = i − j" },
              { at: stopAt, lit: stopAt, color: C.amber, head: "STOP AT A WARMER TOP, OR EMPTY", code: "" },
              { at: pushAt, lit: pushAt, color: C.cyan, head: "PUSH TODAY", code: "" },
            ].map((l, k) => {
              const t = prog(f, l.at, 12, SOFT);
              const lt = lineOn(l.lit, k === 0 ? stopAt : k === 1 ? (pushAt > stopAt ? pushAt : undefined) : monoAt);
              const lt2 = k === 1 ? lineOn(underAt, p1Out) : 0;
              const glow = Math.max(lt, lt2);
              return (
                <div key={k} style={{ marginTop: k === 0 ? 18 : 16, opacity: t, translate: `${(1 - t) * 16}px 0px` }}>
                  <div style={{ ...HEAD, fontSize: 30, color: mixCss(C.text, l.color, glow), textShadow: glow > 0 ? `0 0 ${14 * glow}px ${alpha(l.color, 0.5)}` : undefined }}>{l.head}</div>
                  {l.code ? <div style={{ ...MONO, fontSize: 28, color: mixCss(C.muted, C.mint, lt), marginTop: 6 }}>{l.code}</div> : null}
                </div>
              );
            })}
          </div>
          <Readout
            x={1120}
            y={612}
            w={690}
            until={underAt - 6}
            states={[
              { at: pop69 - 4, text: <span style={{ ...MONO, fontSize: 30, color: C.mint }}>69° &lt; 72° · pop day 4: 5 − 4 = 1</span> },
              { at: pop71 - 4, text: <span style={{ ...MONO, fontSize: 30, color: C.mint }}>71° &lt; 72° · pop day 3: 5 − 3 = 2</span> },
              { at: stopAt, text: <span style={{ ...MONO, fontSize: 30, color: C.amber }}>75° ≥ 72° · stop</span> },
              { at: pushAt, text: <span style={{ ...MONO, fontSize: 30, color: C.cyan }}>push day 5 · 72°</span> },
            ]}
          />
          <Tag at={underAt} x={1120} y={680}>
            <Chip text="THE TOP IS THE COLDEST WAITING DAY" color={C.amber} size={24} />
          </Tag>
        </div>
      ) : null}
      <Stamp text="MONOTONIC STACK" at={monoAt} until={p1Out - 6} x={1180} y={770} size={64} rotate={-5} color={C.mint} />

      {/* ---------------- d: all eight days, the stack after each ---------------- */}
      {SN.map((st, k) => {
        const a = colOn(k);
        const t = prog(f, a, 12, SOFT);
        if (t <= 0) return null;
        return (
          <div key={k} style={{ ...FULL, opacity: t, translate: `0px ${(1 - t) * 18}px` }}>
            <div style={{ position: "absolute", left: fsCX(k), top: 292, translate: "-50% 0px", textAlign: "center" }}>
              <Label size={20}>DAY {k}</Label>
              <div style={{ ...MONO, fontSize: 30, color: C.red, marginTop: 4 }}>{deg(T8[k], 30)}</div>
            </div>
            {st.map((j, q) => {
              const w = 70 + (T8[j] - 62) * 6;
              const isNew = j === k;
              const c = isNew ? mixCss(C.red, C.amber, prog(f, a + 30, 12, SOFT)) : C.amber;
              return (
                <div key={j} style={{ position: "absolute", left: fsCX(k) - w / 2, top: FS.base - (q + 1) * (FS.ch + FS.cg) + FS.cg, width: w, height: FS.ch, border: `2px solid ${c}`, background: alpha(c, 0.14), clipPath: cut(6), boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 24, color: C.text }}>
                  {T8[j]}
                </div>
              );
            })}
            <div style={{ position: "absolute", left: fsCX(k) - FS.colW / 2 + 10, top: FS.base + 6, width: FS.colW - 20, height: 3, background: alpha(C.text, 0.25) }} />
            <div style={{ position: "absolute", left: fsCX(k), top: FS.base + 18, translate: "-50% 0px", display: "flex", gap: 10, ...MONO, fontSize: 24 }}>
              <span style={{ color: C.cyan }}>+1</span>
              {per[k] ? <span style={{ color: C.mint }}>−{per[k]}</span> : null}
            </div>
          </div>
        );
      })}
      <Tag at={eightAt} x={960} y={690} center>
        <div style={{ display: "flex", alignItems: "baseline", gap: 30 }}>
          <Label size={24} color={C.cyan}>
            PUSHES
          </Label>
          <Big size={72} color={C.cyan}>
            {pushes}
          </Big>
          <span style={{ opacity: prog(f, sixAt, 10, SOFT), display: "flex", alignItems: "baseline", gap: 30 }}>
            <Label size={24} color={C.mint}>
              POPS
            </Label>
            <Big size={72} color={C.mint}>
              {popsSoFar}
            </Big>
          </span>
        </div>
      </Tag>
      {ANS.map((v, k) => (
        <Tag key={k} at={ansAt + k * 9} x={fsCX(k)} y={800} center>
          <div style={{ width: 120, height: 58, border: `2px solid ${C.mint}`, background: alpha(C.mint, 0.12), clipPath: cut(8), display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 34, color: C.mint }}>{v}</div>
        </Tag>
      ))}
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT — 2n operations; why the stack never gets warmer          *
 * ======================================================================= */
const PC = { x0: 1180, w: 56, gap: 22, base: 640, unit: 80 };
const PX = 470;
const PX2 = 1380;
const PBASE = 800;
const pSlotY = (s: number) => PBASE - (s + 1) * (RCH + RGAP) + RGAP;

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  const per = N.reduce.perDay as number[];
  /* a */
  const fiveAt = T.word("a", "Step five");
  const severalAt = T.word("a", "One day can pop several others");
  const loopAt = T.word("a", "There's a while loop");
  const whyAt = T.word("a", "So why is the whole pass");
  const aOut = T.s.b;
  /* b */
  const pushedAt = T.word("b", "Each day is pushed once");
  const poppedAt = T.word("b", "and popped at most once");
  const twoNAt = T.word("b", "That's at most two n operations");
  const hereAt = T.word("b", "Here, eight pushes");
  const sixteenAt = T.word("b", "and two n is sixteen");
  const bOut = T.s.c;
  /* c */
  const qAt = T.s.c;
  const pictureAt = T.word("c", "Picture a colder day under a warmer one");
  const arrivedAt = T.word("c", "But when the warmer day arrived");
  const poppedAllAt = T.word("c", "it popped every colder day");
  const goneAt = T.word("c", "So that colder day was already answered");
  const poppedBy = P.poppedBy as Record<string, number>;
  const never = P.never as number[];
  const loopCode = (N.template.code as string).split("\n").slice(3, 8).map((l) => l.slice(4)).join("\n");
  const ledX = (k: number) => 170 + k * 200;
  const pop72 = poppedAllAt + 4;
  const pop75 = poppedAllAt + 26;
  const push76 = poppedAllAt + 48;
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: 0, step: 4 },
          { at: fiveAt, step: 5 },
        ]}
      />
      {/* ---------------- a: a loop inside a loop ---------------- */}
      <CodeBlock
        x={170}
        y={300}
        w={900}
        fontSize={28}
        title="the pass  ·  for + while"
        code={loopCode}
        appearAt={6}
        disappearAt={aOut}
        keys={[
          { at: 6, reveal: 5 },
          { at: severalAt, hl: [2, 3, 4], color: C.mint, tag: "ONE DAY, SEVERAL POPS" },
          { at: loopAt, hl: [1, 2], color: C.amber, tag: "A LOOP IN A LOOP" },
        ]}
      />
      <Tag at={whyAt} until={aOut} x={170} y={652}>
        <Big size={64} color={C.amber}>
          n DAYS × UP TO n POPS = n² ?
        </Big>
      </Tag>
      {f < aOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, severalAt - 4, aOut, 12, 10) }}>
          <div style={{ position: "absolute", left: PC.x0, top: 330 }}>
            <Label size={22}>POPS PER DAY</Label>
          </div>
          <div style={{ position: "absolute", left: PC.x0 - 10, top: PC.base, width: 8 * PC.w + 7 * PC.gap + 20, height: 3, background: alpha(C.text, 0.25) }} />
          {per.map((v, k) => {
            const t = prog(f, severalAt + k * 3, 12, SOFT);
            const hot = v >= 2;
            const col = hot ? mixCss(C.muted, C.red, prog(f, severalAt + 30, 10, SOFT)) : C.muted;
            return (
              <React.Fragment key={k}>
                <div style={{ position: "absolute", left: PC.x0 + k * (PC.w + PC.gap), top: PC.base - v * PC.unit * t, width: PC.w, height: v * PC.unit * t, background: `linear-gradient(180deg, ${alpha(col, 0.6)}, ${alpha(col, 0.2)})`, border: v ? `2px solid ${col}` : undefined, boxSizing: "border-box" }} />
                <div style={{ position: "absolute", left: PC.x0 + k * (PC.w + PC.gap) + PC.w / 2, top: PC.base - v * PC.unit - 40, translate: "-50% 0px", ...MONO, fontSize: 28, color: col, opacity: t }}>{v}</div>
                <div style={{ position: "absolute", left: PC.x0 + k * (PC.w + PC.gap) + PC.w / 2, top: PC.base + 10, translate: "-50% 0px", ...HEAD, fontWeight: 700, fontSize: 18, letterSpacing: 2, color: C.dim, opacity: t }}>DAY {k}</div>
              </React.Fragment>
            );
          })}
        </div>
      ) : null}

      {/* ---------------- b: count stack operations ---------------- */}
      {f >= T.s.b + 2 && f < bOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, T.s.b + 4, bOut, 12, 10) }}>
          <div style={{ position: "absolute", left: 170, top: 282 }}>
            <Label size={22}>EVERY DAY · ITS STACK OPERATIONS</Label>
          </div>
          {T8.map((t, k) => {
            const pT = prog(f, pushedAt + 6 + k * 4, 10, SOFT);
            const popped = poppedBy[String(k)] !== undefined;
            const qT = prog(f, poppedAt + 6 + k * 4, 10, SOFT);
            return (
              <div key={k} style={{ position: "absolute", left: ledX(k), top: 326, width: 180, height: 250, background: C.panelSolid, border: `2px solid ${C.line}`, clipPath: cut(12), boxSizing: "border-box" }}>
                <div style={{ position: "absolute", left: 0, width: 180, top: 14, textAlign: "center" }}>
                  <Label size={20}>DAY {k}</Label>
                  <div style={{ ...MONO, fontSize: 30, color: C.text, marginTop: 4 }}>{deg(t, 30)}</div>
                </div>
                <div style={{ position: "absolute", left: 14, right: 14, top: 104, height: 54, border: `2px solid ${mixCss(C.line, C.cyan, pT)}`, background: alpha(C.cyan, 0.12 * pT), clipPath: cut(6), display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: 0.35 + 0.65 * pT }}>
                  <span style={{ ...HEAD, fontSize: 20, letterSpacing: 3, color: mixCss(C.dim, C.cyan, pT) }}>PUSH</span>
                  <span style={{ ...MONO, fontSize: 24, color: C.cyan, opacity: pT }}>✓</span>
                </div>
                <div style={{ position: "absolute", left: 14, right: 14, top: 170, height: 54, border: `2px ${popped ? "solid" : "dashed"} ${popped ? mixCss(C.line, C.mint, qT) : C.line}`, background: popped ? alpha(C.mint, 0.12 * qT) : undefined, clipPath: popped ? cut(6) : undefined, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: 0.35 + 0.65 * qT }}>
                  <span style={{ ...HEAD, fontSize: 20, letterSpacing: 3, color: popped ? mixCss(C.dim, C.mint, qT) : C.dim }}>{popped ? "POP" : "NEVER"}</span>
                  {popped ? <span style={{ ...MONO, fontSize: 24, color: C.mint, opacity: qT }}>✓</span> : null}
                </div>
              </div>
            );
          })}
          <Tag at={twoNAt} x={960} y={606} center>
            <Chip text="EACH DAY: ONE PUSH, AT MOST ONE POP → AT MOST 2n" color={C.cyan} solid size={26} />
          </Tag>
          <Tag at={hereAt} x={960} y={676} center>
            <div style={{ display: "flex", alignItems: "baseline", gap: 26 }}>
              <Big size={76} color={C.cyan}>
                8 PUSHES
              </Big>
              <Big size={76} color={C.text}>
                +
              </Big>
              <Big size={76} color={C.mint}>
                {P.total - 8} POPS = {P.total}
              </Big>
              <span style={{ opacity: prog(f, sixteenAt, 10, SOFT) }}>
                <Big size={76} color={C.mint}>
                  ≤ 2n = {P.bound}
                </Big>
              </span>
            </div>
          </Tag>
          <Tag at={sixteenAt + 20} x={960} y={790} center>
            <Label size={22}>
              n = {pow10(N.open.nMax)} DAYS: AT MOST 2·{pow10(P.bigOps / 2)} STACK OPERATIONS · SCANNING AHEAD: ≈ 5·10⁹
            </Label>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- c: why it never gets warmer ---------------- */}
      <Tag at={qAt + 4} x={960} y={276} center>
        <Label size={26} color={C.text}>
          WHY DOES THE STACK NEVER GET WARMER?
        </Label>
      </Tag>
      <Tag at={pictureAt} x={PX} y={352} center>
        <Label size={22} color={C.red}>
          A COLDER DAY UNDER A WARMER ONE?
        </Label>
      </Tag>
      {/* a colder day (75) under a warmer one (76): impossible. The 75 was answered when the 76 arrived. */}
      {f >= pictureAt ? (
        <div style={{ ...FULL, opacity: prog(f, pictureAt, 10, SOFT) }}>
          <div style={{ position: "absolute", left: PX - 210, top: PBASE + 6, width: 420, height: 4, background: alpha(C.text, 0.28), clipPath: cut(2) }} />
          {(() => {
            const w75 = wOf(75);
            const w76 = wOf(76);
            const in75 = prog(f, pictureAt + 4, 12, SOFT);
            const in76 = prog(f, pictureAt + 18, 12, SOFT);
            const gone = prog(f, goneAt + 6, 16, EASE_IN_OUT);
            const flash = prog(f, goneAt, 8, SOFT);
            const drop = prog(f, goneAt + 18, 14, EASE_IN_OUT);
            const c75 = mixCss(C.amber, C.mint, flash);
            const c76 = mixCss(C.red, C.amber, drop);
            const cell = (w: number, y: number, c: string, o: number, dx: number, label: React.ReactNode, sub: string) => (
              <div style={{ position: "absolute", left: PX - w / 2, top: y, width: w, height: RCH, opacity: o, translate: `${dx}px 0px` }}>
                <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${alpha(c, 0.2)}, ${alpha(c, 0.06)}), linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `3px solid ${c}`, clipPath: cut(10), boxSizing: "border-box" }} />
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 14, paddingTop: 2 }}>
                  <span style={{ ...MONO, fontSize: 34, lineHeight: 1, color: C.text }}>{label}</span>
                  <span style={{ ...HEAD, fontWeight: 700, fontSize: 20, letterSpacing: 2, color: mixCss(C.muted, c, 0.4) }}>{sub}</span>
                </div>
              </div>
            );
            const y0 = PBASE - RCH;
            const y1 = PBASE - 2 * RCH - RGAP;
            return (
              <>
                {cell(w75, y0, c75, in75 * (1 - gone), -140 * gone, deg(75), "DAY 2")}
                {cell(w76, mix(y1, y0, drop), c76, in76, 0, deg(76), "DAY 6")}
              </>
            );
          })()}
        </div>
      ) : null}
      <Stamp text="IMPOSSIBLE" at={pictureAt + 34} until={goneAt + 8} x={PX - 150} y={500} size={56} rotate={-8} color={C.red} />
      <Tag at={goneAt + 26} x={PX} y={PBASE + 34} center>
        <Chip text="ALREADY ANSWERED · 4 DAYS · GONE" color={C.mint} solid size={24} />
      </Tag>
      <Tag at={arrivedAt} x={PX2} y={352} center>
        <Label size={22} color={C.mint}>
          WHAT REALLY HAPPENED · DAY 6
        </Label>
      </Tag>
      <StackCol
        x={PX2}
        baseY={PBASE}
        cellH={RCH}
        gap={RGAP}
        floorW={420}
        at={arrivedAt}
        ops={[
          { at: arrivedAt + 2, op: "push", item: dayItem(2) },
          { at: arrivedAt + 6, op: "push", item: dayItem(5) },
          { at: pop72, op: "pop", color: C.mint },
          { at: pop75, op: "pop", color: C.mint },
          { at: push76, op: "push", item: dayItem(6), color: C.red },
        ]}
        hl={[{ id: "d6", at: push76 + 16, color: C.amber }]}
        exitDx={250}
        exitDy={0}
      />
      {f >= arrivedAt + 8 && f < push76 + 6 ? (
        <div style={{ position: "absolute", left: PX2 - wOf(76) / 2, top: glide(f, [{ at: -1e6, v: pSlotY(2) }, { at: pop72 + 12, v: pSlotY(1) }, { at: pop75 + 12, v: pSlotY(0) }], 12) - 22, opacity: vis(f, arrivedAt + 8, push76, 10, 6) }}>
          <div style={{ width: wOf(76), height: RCH, border: `3px dashed ${C.red}`, background: alpha(C.red, 0.12), clipPath: cut(10), boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", gap: 12, boxShadow: `0 0 ${16 + 8 * pulse(f, 30)}px ${alpha(C.red, 0.4)}` }}>
            <span style={{ ...MONO, fontSize: 34, color: C.text }}>{deg(76)}</span>
            <span style={{ ...HEAD, fontWeight: 700, fontSize: 20, letterSpacing: 2, color: C.red }}>TODAY · DAY 6</span>
          </div>
        </div>
      ) : null}
      <Readout
        x={PX2 - 300}
        y={850}
        w={600}
        center
        states={[
          { at: pop72, text: <span style={{ ...MONO, fontSize: 28, color: C.mint }}>pop 72° (day 5): 1 day</span> },
          { at: pop75, text: <span style={{ ...MONO, fontSize: 28, color: C.mint }}>pop 75° (day 2): 4 days</span> },
          { at: push76, text: <span style={{ ...MONO, fontSize: 28, color: C.amber }}>push 76°: nothing colder under it</span> },
        ]}
      />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · SAME STACK, NEW QUESTION — the variants                              *
 * ======================================================================= */
const VAR = [496, 84, 239, 853, 155, 150];
const VCARD = { x: 170, y: 268, w: 520, h: 96, gap: 12 };
const SX = 760;

type DOp = { at: number; op: "push" | "front" | "back"; id?: number; label?: React.ReactNode };
/** a horizontal deque (front at the left): pushes enter at the back, pops leave at either end */
const DequeRow: React.FC<{ x: number; y: number; cw: number; ch: number; gap: number; ops: DOp[]; at: number; until?: number; frontGlowAt?: number; color?: string }> = ({ x, y, cw, ch, gap, ops, at, until, frontGlowAt, color = C.amber }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  type L = { id: number; label: React.ReactNode; pushAt: number; exitAt?: number; side?: "front" | "back"; keys: { at: number; v: number }[] };
  const all: L[] = [];
  const dq: L[] = [];
  const frontKeys: { at: number; v: number }[] = [{ at: -1e6, v: -1 }];
  for (const op of ops) {
    if (op.op === "push") {
      const l: L = { id: op.id ?? all.length, label: op.label, pushAt: op.at, keys: [] };
      dq.push(l);
      all.push(l);
    } else if (op.op === "front") {
      const l = dq.shift();
      if (l) {
        l.exitAt = op.at;
        l.side = "front";
      }
    } else {
      const l = dq.pop();
      if (l) {
        l.exitAt = op.at;
        l.side = "back";
      }
    }
    dq.forEach((l, k) => l.keys.push({ at: op.at, v: k }));
    frontKeys.push({ at: op.at, v: dq.length ? dq[0].id : -1 });
  }
  const frontNow = frontKeys.filter((k) => k.at <= f).pop()?.v ?? -1;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {all.map((l) => {
        if (f < l.pushAt) return null;
        const enter = prog(f, l.pushAt, 10, SOFT);
        const ex = l.exitAt !== undefined ? prog(f, l.exitAt, 14, EASE_IN_OUT) : 0;
        if (ex >= 1) return null;
        const slot = glide(f, l.keys, 10);
        const isFront = frontGlowAt !== undefined && f >= frontGlowAt && l.id === frontNow && l.exitAt === undefined;
        const fg = isFront ? prog(f, frontGlowAt as number, 10, SOFT) : 0;
        const c = mixCss(mixCss(color, l.side === "front" ? C.red : C.mint, l.exitAt !== undefined ? prog(f, l.exitAt, 5, SOFT) : 0), C.mint, fg);
        const dx = l.side === "front" ? -90 * ex : 0;
        const dy = l.side === "back" ? -46 * ex : 0;
        return (
          <div key={`${l.id}-${l.pushAt}`} style={{ position: "absolute", left: x + slot * (cw + gap), top: y, width: cw, height: ch, opacity: enter * (1 - ex), translate: `${(1 - enter) * 40 + dx}px ${dy}px` }}>
            <div style={{ position: "absolute", inset: 0, border: `3px solid ${c}`, background: `linear-gradient(180deg, ${alpha(c, 0.24)}, ${alpha(c, 0.08)})`, boxShadow: fg > 0 ? `0 0 ${22 * fg}px ${alpha(C.mint, 0.5)}` : undefined, clipPath: cut(10), boxSizing: "border-box" }} />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{l.label}</div>
          </div>
        );
      })}
    </div>
  );
};

/* @scene variants */
export const Variants: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const V = N.variants;
  const fourAt = T.word("a", "Step four");
  const familyAt = T.word("a", "The same stack solves");
  /* lit windows of the six cards */
  const s496 = T.s.b;
  const s84 = T.word("b", "Largest rectangle in a histogram");
  const s239 = T.s.c;
  const s853 = T.s.e;
  const s155 = T.word("e", "Min stack");
  const s150 = T.word("e", "And reverse Polish notation");
  const litAt = [s496, s84, s239, s853, s155, s150];
  const end = T.e.e + 20;
  const stageO = (k: number) => vis(f, litAt[k] + 2, k + 1 < litAt.length ? litAt[k + 1] - 2 : undefined, 12, 10);
  /* 496 */
  const NG: TileGeo = { x: 790, y: 380, w: 110, h: 100, gap: 18 };
  const nge = V.nge as { x: number; popped: number[]; stack: number[] }[];
  const ngeAt = nge.map((_, k) => s496 + 12 + k * 26);
  const lookAt = T.word("b", "from each number to its answer");
  const ngOps: SOp[] = [];
  nge.forEach((e, k) => {
    e.popped.forEach((_, q) => ngOps.push({ at: ngeAt[k] + q * 6, op: "pop", color: C.mint }));
    ngOps.push({ at: ngeAt[k] + e.popped.length * 6 + 4, op: "push", item: { id: `n${e.x}`, w: 130, main: e.x } });
  });
  const mapEntries = nge.flatMap((e, k) => e.popped.map((v) => ({ k: v, v: e.x, at: ngeAt[k] + 2 })));
  /* 84 */
  const HB: BarGeo = { x: 820, base: 790, bw: 96, gap: 26, unit: 54, t0: 0 };
  const H84 = V.h84 as number[];
  const incAt = T.word("b", "keep the bars increasing");
  const popBarAt = T.word("b", "A popped bar stretches");
  const nbrAt = T.word("b", "between its new neighbours");
  const tenAt = T.word("b", "Here, five times two");
  const ev84 = (V.ev84 as { i: number; j: number; h: number; left: number; w: number; area: number }[]).filter((e) => e.i === 4);
  const hbTop = (h: number) => HB.base - h * HB.unit;
  /* 239 */
  const WG: TileGeo = { x: 790, y: 372, w: 104, h: 96, gap: 16 };
  const W239 = V.w239 as number[];
  const K = V.k239 as number;
  const kAt = T.word("c", "every window of k");
  const dequeAt = T.word("c", "It uses a deque");
  const holdAt = T.word("c", "What does the deque hold?");
  const dIdx = T.s.d;
  const dFront = T.word("d", "When the front leaves the window");
  const dBack = T.word("d", "A new number pops smaller ones");
  const dMax = T.word("d", "So the front is always the maximum");
  const ev239 = V.ev239 as { i: number; back: number[]; front: number[]; dq: number[]; max: number | null }[];
  // when each step i happens (after the checkpoint): 0..3 quickly, 4 split over two sentences, 5..7 quickly
  const stepAt: number[] = [];
  {
    let t = dIdx + 4;
    for (const e of ev239.slice(0, 4)) {
      stepAt.push(t);
      t += e.back.length * 10 + 14;
    }
    stepAt.push(dFront);
    t = dMax + 2;
    for (const e of ev239.slice(5)) {
      stepAt.push(t);
      t += e.back.length * 10 + 8;
    }
  }
  const dOps: DOp[] = [];
  ev239.forEach((e) => {
    const t0 = stepAt[e.i];
    e.front.forEach((id) => dOps.push({ at: e.i === 4 ? dFront + 18 : t0, op: "front", id }));
    e.back.forEach((id, q) => dOps.push({ at: (e.i === 4 ? dBack + 8 : t0) + q * 10, op: "back", id }));
    const pushT = (e.i === 4 ? dBack + 8 : t0) + e.back.length * 10 + 2;
    dOps.push({
      at: pushT,
      op: "push",
      id: e.i,
      label: (
        <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ ...MONO, fontSize: 34, color: C.text }}>{W239[e.i]}</span>
          <span style={{ ...HEAD, fontSize: 18, letterSpacing: 2, color: C.muted }}>i {e.i}</span>
        </span>
      ),
    });
  });
  dOps.sort((a, b) => a.at - b.at);
  const maxAt = (i: number) => {
    const e = ev239[i];
    return (i === 4 ? dBack + 8 : stepAt[i]) + e.back.length * 10 + 8;
  };
  const winL = glide(f, [{ at: -1e6, v: 0 }, { at: kAt + 30, v: 1 }, { at: kAt + 50, v: 2 }, { at: kAt + 70, v: 0 }, ...ev239.map((e) => ({ at: stepAt[e.i], v: Math.max(0, e.i - K + 1) }))], 10);
  /* 853 */
  const ev853 = V.ev853 as { p: number; s: number; t: number; joined: boolean; stack: number[] }[];
  const roadX = (p: number) => 800 + p * 75;
  const timesAt = T.word("e", "and stack their arrival times");
  const catchAt = T.word("e", "A car that would catch");
  const carAt = ev853.map((_, k) => catchAt + k * 18);
  // the drive: time 0 -> target over the first clause; a car can't pass the one ahead, so it slows into its fleet
  const TG = V.target853 as number;
  const simA = s853 + 16;
  const simB = catchAt - 6;
  const tau = TG * Math.min(1, Math.max(0, (f - simA) / Math.max(1, simB - simA)));
  const posAt = (tt: number) => {
    const out: number[] = [];
    ev853.forEach((e, k) => out.push(Math.min(e.p + e.s * tt, k ? out[k - 1] : TG, TG)));
    return out;
  };
  const posNow = posAt(tau);
  const arriveTau = ev853.map((e, k) => {
    // first time this car reaches the target (blocked by the fleet ahead)
    let lo = 0;
    let hi = TG;
    for (let q = 0; q < 40; q++) {
      const mid = (lo + hi) / 2;
      if (posAt(mid)[k] >= TG - 1e-9) hi = mid;
      else lo = mid;
    }
    return hi;
  });
  /* 155 */
  const st155 = V.states155 as number[][][];
  /* 150 */
  const TOK = V.tokens150 as string[];
  const RG: TileGeo = { x: 790, y: 380, w: 110, h: 100, gap: 18 };
  const rpnAt = TOK.map((_, k) => s150 + 16 + k * 22);
  const rOps: DOp[] = [];
  TOK.forEach((tk, k) => {
    if ("+-*/".includes(tk)) {
      rOps.push({ at: rpnAt[k], op: "back" });
      rOps.push({ at: rpnAt[k] + 4, op: "back" });
      const v = (V.states150 as number[][])[k];
      rOps.push({ at: rpnAt[k] + 10, op: "push", id: 100 + k, label: <span style={{ ...MONO, fontSize: 36, color: C.text }}>{v[v.length - 1]}</span> });
    } else rOps.push({ at: rpnAt[k], op: "push", id: 100 + k, label: <span style={{ ...MONO, fontSize: 36, color: C.text }}>{tk}</span> });
  });
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 5 },
          { at: fourAt, step: 4 },
        ]}
      />
      {/* ---------------- the six cards ---------------- */}
      {VAR.map((id, k) => {
        const p = PROBLEMS[id];
        const y = VCARD.y + k * (VCARD.h + VCARD.gap);
        const t = prog(f, familyAt + 4 + k * 6, 14, SOFT);
        if (t <= 0) return null;
        const on = prog(f, litAt[k], 10, SOFT);
        const lit = on * (k + 1 < litAt.length ? 1 - prog(f, litAt[k + 1], 12, EASE_IN_OUT) : 1 - prog(f, end, 12, EASE_IN_OUT));
        const done = k + 1 < litAt.length ? prog(f, litAt[k + 1], 12, SOFT) : prog(f, end, 12, SOFT);
        const diffColor = p.difficulty === "Hard" ? C.red : p.difficulty === "Medium" ? C.amber : C.mint;
        return (
          <div key={id} style={{ position: "absolute", left: VCARD.x, top: y, width: VCARD.w, height: VCARD.h, opacity: t * (0.55 + 0.45 * Math.max(lit, done, 1 - on)), translate: `${12 * lit}px ${(1 - t) * 20}px` }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(90deg, ${mixCss(C.panel2, alpha(C.red, 0.16), lit)}, ${C.panelSolid})`, border: `2px solid ${mixCss(mixCss(C.line, C.mint, done * 0.6), C.red, lit)}`, boxShadow: lit > 0 ? `0 0 ${24 * lit}px ${alpha(C.red, 0.28 * lit)}` : undefined, clipPath: cut(14) }} />
            <div style={{ position: "absolute", left: 22, top: 12, display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: C.text }}>#{id}</span>
              <span style={{ ...HEAD, fontSize: 18, letterSpacing: 3, color: diffColor }}>{p.difficulty.toUpperCase()}</span>
            </div>
            <div style={{ position: "absolute", left: 22, top: 58, ...HEAD, fontSize: 20, letterSpacing: 3, color: mixCss(C.muted, C.text, lit) }}>{p.title.toUpperCase()}</div>
            <div style={{ position: "absolute", right: 22, top: 30, opacity: done }}>
              <Check ok size={36} />
            </div>
          </div>
        );
      })}
      {/* intro stage: one stack, six problems */}
      {f < s496 + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, familyAt + 20, s496, 12, 10) }}>
          <div style={{ position: "absolute", left: 1280, top: 420, translate: "-50% 0px", textAlign: "center" }}>
            <Label size={26} color={C.text}>
              ONE STACK · SIX PROBLEMS
            </Label>
          </div>
          {[76, 73, 70, 67].map((t, q) => {
            const w = wOf(t, 160, 22);
            const a = familyAt + 26 + q * 6;
            return <div key={q} style={{ position: "absolute", left: 1280 - w / 2, top: 820 - (q + 1) * 86, width: w, height: 74, border: `3px solid ${C.amber}`, background: alpha(C.amber, 0.12), clipPath: cut(10), boxSizing: "border-box", opacity: prog(f, a, 10, SOFT), translate: `0px ${(1 - prog(f, a, 10, SOFT)) * -30}px` }} />;
          })}
        </div>
      ) : null}

      {/* ---------------- #496 next greater element ---------------- */}
      {stageO(0) > 0 ? (
        <div style={{ ...FULL, opacity: stageO(0) }}>
          <div style={{ position: "absolute", left: SX, top: 272 }}>
            <Label size={28} color={C.red}>
              SAME PASS + A MAP
            </Label>
            <div style={{ ...MONO, fontSize: 26, color: C.muted, marginTop: 8 }}>
              nums1 = [{(V.n1 as number[]).join(", ")}] · nums2 = [{(V.n2 as number[]).join(", ")}]
            </div>
          </div>
          <Tiles g={NG} values={V.n2 as number[]} at={s496 + 2} mono fontSize={44} hl={nge.map((_, k) => ({ at: ngeAt[k], until: k + 1 < nge.length ? ngeAt[k + 1] : ngeAt[k] + 24, cells: [k], color: C.red }))} />
          <div style={{ position: "absolute", left: 1560, top: 452, translate: "-50% 0px" }}>
            <Label size={20}>STACK</Label>
          </div>
          <div style={{ position: "absolute", left: 790, top: 528, width: 520, height: 150, border: `2px solid ${C.line}`, background: alpha("#081017", 0.7), clipPath: cut(14), boxSizing: "border-box", padding: "16px 22px" }}>
            <Label size={20}>MAP · NUMBER → NEXT GREATER</Label>
            <div style={{ display: "flex", gap: 40, marginTop: 14 }}>
              {mapEntries.map((m) => (
                <span key={m.k} style={{ ...MONO, fontSize: 40, color: C.mint, opacity: prog(f, m.at, 10, SOFT) }}>
                  {m.k} → {m.v}
                </span>
              ))}
            </div>
          </div>
          <div style={{ position: "absolute", left: 790, top: 720, ...MONO, fontSize: 36, color: C.text, opacity: prog(f, lookAt, 10, SOFT) }}>
            [{(V.n1 as number[]).join(", ")}] →{" "}
            <span style={{ color: C.muted }}>[</span>
            {(V.ngeAns as number[]).map((v, k) => (
              <span key={k} style={{ color: v < 0 ? C.amber : C.mint, opacity: prog(f, lookAt + 12 + k * 10, 8, SOFT) }}>
                {k ? ", " : ""}
                {v}
              </span>
            ))}
            <span style={{ color: C.muted }}>]</span>
          </div>
          <div style={{ position: "absolute", left: 790, top: 782, opacity: prog(f, lookAt + 46, 10, SOFT) }}>
            <Label size={20}>NOT IN THE MAP (4, 2: NO GREATER) → −1</Label>
          </div>
        </div>
      ) : null}
      <StackCol x={1560} baseY={650} cellH={64} gap={10} floorW={200} ops={ngOps} at={s496 + 2} until={s84 - 2} fontSize={36} />

      {/* ---------------- #84 largest rectangle ---------------- */}
      {stageO(1) > 0 ? (
        <div style={{ ...FULL, opacity: stageO(1) }}>
          <div style={{ position: "absolute", left: SX, top: 272 }}>
            <Label size={28} color={C.red}>
              INCREASING STACK
            </Label>
            <div style={{ ...MONO, fontSize: 26, color: C.muted, marginTop: 8 }}>heights = [{H84.join(", ")}]</div>
          </div>
          <TempBars
            g={HB}
            temps={H84}
            at={s84 + 4}
            degree={false}
            dayText={(i) => `i ${i}`}
            roles={[
              ...[1, 2, 3].map((i) => ({ i, at: incAt, until: i === 1 ? undefined : i === 3 ? popBarAt + 8 : nbrAt, color: C.amber })),
              { i: 4, at: popBarAt, color: C.red },
              { i: 3, at: popBarAt + 8, color: C.mint },
              { i: 2, at: nbrAt, color: C.mint },
              { i: 1, at: nbrAt, color: C.cyan },
            ]}
          />
          {/* the rising line through the stack's bars */}
          {f >= incAt ? (
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: vis(f, incAt, popBarAt + 8, 12, 10) }}>
              <polyline points={[1, 2, 3].map((i) => `${barCX(HB, i)},${hbTop(H84[i]) - 4}`).join(" ")} fill="none" stroke={C.amber} strokeWidth={5} strokeDasharray="12 9" style={{ filter: `drop-shadow(0 0 8px ${alpha(C.amber, 0.7)})` }} />
            </svg>
          ) : null}
          <Tag at={incAt + 6} until={popBarAt} x={1440} y={404}>
            <div>
              <Label size={20}>STACK, BOTTOM → TOP</Label>
              <div style={{ ...MONO, fontSize: 34, color: C.amber, marginTop: 6 }}>1 · 5 · 6 ↑</div>
            </div>
          </Tag>
          {/* pop 6: width 1; pop 5: between its new neighbours */}
          {ev84.map((e, q) => {
            const a = q === 0 ? popBarAt + 10 : nbrAt + 6;
            const o = vis(f, a, q === 0 ? nbrAt : undefined, 12, 10);
            if (o <= 0) return null;
            const x0 = barX(HB, e.left + 1) - 6;
            const x1 = barX(HB, e.i - 1) + HB.bw + 6;
            const y0 = hbTop(e.h);
            const col = q === 0 ? C.amber : C.mint;
            return (
              <div key={q} style={{ ...FULL, opacity: o }}>
                <div style={{ position: "absolute", left: x0, top: y0, width: (x1 - x0) * prog(f, a, 14, EASE_IN_OUT), height: HB.base - y0, border: `3px dashed ${col}`, background: alpha(col, 0.14), boxSizing: "border-box" }} />
                {q === 0 ? (
                  <div style={{ position: "absolute", left: (x0 + x1) / 2, top: y0 - 96, translate: "-50% 0px", ...MONO, fontSize: 30, color: col, textShadow: `0 0 8px ${C.bg}` }}>
                    {e.h} × {e.w} = {e.area}
                  </div>
                ) : null}
              </div>
            );
          })}
          <Tag at={nbrAt + 10} x={barCX(HB, 1)} y={HB.base + 44} center>
            <Label size={20} color={C.cyan}>
              NEW TOP
            </Label>
          </Tag>
          <Tag at={nbrAt + 14} x={barCX(HB, 4)} y={HB.base + 44} center>
            <Label size={20} color={C.red}>
              POPPED IT
            </Label>
          </Tag>
          <Tag at={tenAt} x={1440} y={404}>
            <div>
              <Big size={96} color={C.mint}>
                5 × 2 = {V.best84}
              </Big>
              <div style={{ marginTop: 10 }}>
                <Chip text="THE LARGEST RECTANGLE ✓" color={C.mint} solid size={22} />
              </div>
            </div>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- #239 sliding window maximum ---------------- */}
      {stageO(2) > 0 ? (
        <div style={{ ...FULL, opacity: stageO(2) }}>
          <div style={{ position: "absolute", left: SX, top: 272 }}>
            <Label size={28} color={C.red}>
              SLIDING WINDOW MAXIMUM · k = {K}
            </Label>
            <div style={{ ...MONO, fontSize: 26, color: C.muted, marginTop: 8 }}>nums = [{W239.join(", ")}]</div>
          </div>
          <Tiles g={WG} values={W239} at={s239 + 6} mono fontSize={36} idx idxAt={s239 + 20} />
          {f >= kAt ? (
            <div style={{ position: "absolute", left: tileX(WG, 0) + winL * (WG.w + WG.gap) - 8, top: WG.y - 8, width: K * WG.w + (K - 1) * WG.gap + 16, height: WG.h + 16, border: `4px solid ${C.cyan}`, boxShadow: `0 0 16px ${alpha(C.cyan, 0.4)}`, clipPath: cut(12), boxSizing: "border-box", opacity: prog(f, kAt, 10, SOFT) }} />
          ) : null}
          <div style={{ position: "absolute", left: SX, top: 540, opacity: prog(f, kAt, 10, SOFT) }}>
            <Label size={20}>MAX</Label>
          </div>
          {W239.map((_, i) => {
            if (i < K - 1) return null;
            const qT = prog(f, kAt + (i - K + 1) * 20, 8, SOFT);
            const v = ev239[i].max as number;
            const mT = prog(f, maxAt(i), 10, SOFT);
            return (
              <div key={i} style={{ position: "absolute", left: tileX(WG, i), top: 530, width: WG.w, height: 58, border: `2px solid ${mixCss(C.line, C.mint, mT)}`, background: alpha(C.mint, 0.12 * mT), clipPath: cut(8), boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 32, color: mT > 0 ? C.mint : C.dim, opacity: Math.max(qT, mT) }}>
                {mT > 0.5 ? v : "?"}
              </div>
            );
          })}
          <div style={{ position: "absolute", left: SX, top: 630, opacity: prog(f, dequeAt, 10, SOFT), display: "flex", alignItems: "baseline", gap: 20 }}>
            <Label size={22} color={C.text}>
              DEQUE
            </Label>
            <Label size={20}>← FRONT · BACK →</Label>
          </div>
          <div style={{ position: "absolute", left: 790, top: 676, width: 940, height: 104, border: `2px solid ${C.line}`, borderLeft: `4px solid ${C.red}`, borderRight: `4px solid ${C.cyan}`, background: alpha("#081017", 0.7), clipPath: cut(14), boxSizing: "border-box", opacity: prog(f, dequeAt, 12, SOFT) }} />
          {[0, 1, 2].map((q) => (
            <div key={q} style={{ position: "absolute", left: 810 + q * 134, top: 686, width: 122, height: 84, border: `3px dashed ${C.amber}`, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 40, color: C.amber, opacity: vis(f, holdAt + q * 4, dIdx, 10, 8) * (0.6 + 0.4 * pulse(f + q * 8, 30)) }}>
              ?
            </div>
          ))}
          <Tag at={dIdx + 10} until={dFront} x={790} y={800}>
            <Label size={22} color={C.amber}>
              INDICES, VALUES GOING DOWN · 3 › −1 › −3
            </Label>
          </Tag>
          <Tag at={dFront + 20} until={dBack} x={790} y={800}>
            <Label size={22} color={C.red}>
              INDEX 1 (THE 3) LEFT THE WINDOW → DROPPED FROM THE FRONT
            </Label>
          </Tag>
          <Tag at={dBack + 8} until={dMax} x={790} y={800}>
            <Label size={22} color={C.mint}>
              5 POPS −3 AND −1 OFF THE BACK
            </Label>
          </Tag>
          <Tag at={dMax + 4} x={790} y={800}>
            <Label size={22} color={C.mint}>
              THE FRONT IS ALWAYS THE MAXIMUM → [{(V.max239 as number[]).join(", ")}]
            </Label>
          </Tag>
        </div>
      ) : null}
      <DequeRow x={810} y={686} cw={122} ch={84} gap={12} ops={dOps} at={dIdx} until={s853 - 2} frontGlowAt={dMax} />

      {/* ---------------- #853 car fleet ---------------- */}
      {stageO(3) > 0 ? (
        <div style={{ ...FULL, opacity: stageO(3) }}>
          <div style={{ position: "absolute", left: SX, top: 272 }}>
            <Label size={28} color={C.red}>
              CAR FLEET · STACK THE ARRIVAL TIMES
            </Label>
            <div style={{ ...MONO, fontSize: 22, color: C.muted, marginTop: 8 }}>
              target {V.target853} · position [{(V.pos853 as number[]).join(", ")}] · speed [{(V.spd853 as number[]).join(", ")}]
            </div>
          </div>
          <div style={{ position: "absolute", left: roadX(0) - 20, top: 500, width: roadX(V.target853 as number) - roadX(0) + 40, height: 4, background: alpha(C.text, 0.3) }} />
          {[0, 3, 5, 8, 10, 12].map((m) => (
            <div key={m} style={{ position: "absolute", left: roadX(m), top: 514, translate: "-50% 0px", ...MONO, fontWeight: 500, fontSize: 20, color: C.dim }}>
              {m}
            </div>
          ))}
          <div style={{ position: "absolute", left: roadX(V.target853 as number) - 2, top: 420, width: 4, height: 84, background: C.mint }} />
          <div style={{ position: "absolute", left: roadX(V.target853 as number) + 10, top: 416, ...HEAD, fontSize: 18, letterSpacing: 3, color: C.mint }}>TARGET</div>
          {ev853.map((e, k) => {
            const a = s853 + 6 + k * 4;
            const t = prog(f, a, 10, SOFT);
            const tt = prog(f, timesAt + k * 8, 10, SOFT);
            const cT = prog(f, carAt[k], 10, SOFT);
            const col = e.joined ? C.cyan : C.amber;
            // the moving car: behind the car ahead when they share a spot (a fleet)
            const behind = ev853.slice(0, k).filter((_, q) => Math.abs(posNow[q] - posNow[k]) < 1e-6).length;
            const gone = prog(f, simA + (arriveTau[k] / TG) * (simB - simA), 10, EASE_IN_OUT);
            const drive = f >= simA ? 1 - gone : 0;
            return (
              <React.Fragment key={k}>
                {/* where it started (its arrival time sits under it) */}
                <div style={{ position: "absolute", left: roadX(e.p) - 26, top: 466, width: 52, height: 30, border: `2px dashed ${mixCss(C.dim, col, cT)}`, background: alpha(mixCss(C.dim, col, cT), 0.08 + 0.17 * cT), clipPath: cut(6), boxSizing: "border-box", opacity: t * 0.9 * prog(f, simA, 12, SOFT) }} />
                {/* the car itself, driving */}
                <div style={{ position: "absolute", left: roadX(f >= simA ? posNow[k] : e.p) - 26 - behind * 16, top: 466, width: 52, height: 30, border: `3px solid ${C.text}`, background: alpha(C.text, 0.22), clipPath: cut(6), boxSizing: "border-box", opacity: t * (f >= simA ? drive : 1), boxShadow: `0 0 10px ${alpha(C.text, 0.2)}` }} />
                <div style={{ position: "absolute", left: roadX(e.p), top: 430, translate: "-50% 0px", ...MONO, fontSize: 20, color: C.muted, opacity: t }}>×{e.s}</div>
                <div style={{ position: "absolute", left: roadX(e.p), top: 548, translate: "-50% 0px", ...MONO, fontSize: 24, color: mixCss(C.text, col, cT), opacity: tt }}>t={e.t}</div>
                {e.joined ? (
                  <div style={{ position: "absolute", left: roadX(e.p), top: 582, translate: "-50% 0px", ...HEAD, fontSize: 18, letterSpacing: 2, color: C.cyan, opacity: cT }}>JOINS</div>
                ) : null}
              </React.Fragment>
            );
          })}
          <div style={{ position: "absolute", left: 790, top: 640, opacity: prog(f, catchAt, 10, SOFT) }}>
            <Label size={20}>STACK · ONE ARRIVAL TIME PER FLEET (BOTTOM → TOP)</Label>
          </div>
          <Tag at={carAt[carAt.length - 1] + 20} x={1310} y={706}>
            <Chip text={`${V.fleets853} FLEETS ✓`} color={C.mint} solid size={28} />
          </Tag>
        </div>
      ) : null}
      <DequeRow
        x={790}
        y={690}
        cw={130}
        ch={76}
        gap={12}
        at={catchAt}
        until={s155 - 2}
        ops={ev853.filter((e) => !e.joined).map((e) => ({ at: carAt[ev853.indexOf(e)], op: "push" as const, id: 50 + ev853.indexOf(e), label: <span style={{ ...MONO, fontSize: 34, color: C.text }}>{e.t}</span> }))}
      />

      {/* ---------------- #155 min stack ---------------- */}
      {stageO(4) > 0 ? (
        <div style={{ ...FULL, opacity: stageO(4) }}>
          <div style={{ position: "absolute", left: SX, top: 272 }}>
            <Label size={28} color={C.red}>
              MIN STACK · PUSH (VALUE, MIN SO FAR)
            </Label>
            <div style={{ ...MONO, fontSize: 26, color: C.muted, marginTop: 8 }}>push(−2) · push(0) · push(−3) · getMin()</div>
          </div>
          {st155[2].map((pr, q) => (
            <Tag key={q} at={s155 + 12 + q * 18} x={1210} y={800 - (q + 1) * 84 + 10 + 18}>
              <span style={{ ...MONO, fontSize: 26, color: C.muted }}>
                push({pr[0]}) · <span style={{ color: q === 2 ? C.mint : C.text }}>min so far {pr[1]}</span>
              </span>
            </Tag>
          ))}
          <Tag at={s155 + 70} x={870} y={430}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
              <span style={{ ...MONO, fontSize: 40, color: C.mint }}>getMin() → {(V.out155 as (number | null)[])[3]}</span>
              <Label size={20}>THE TOP PAIR · O(1)</Label>
            </div>
          </Tag>
        </div>
      ) : null}
      <StackCol
        x={1020}
        baseY={800}
        cellH={74}
        gap={10}
        floorW={340}
        at={s155 + 2}
        until={s150 - 2}
        fontSize={34}
        ops={st155[2].map((pr, q) => ({ at: s155 + 10 + q * 18, op: "push" as const, item: { id: `m${q}`, w: 300, main: `(${pr[0]}, ${pr[1]})` } }))}
        hl={[{ id: "m2", at: s155 + 66, color: C.mint }]}
      />

      {/* ---------------- #150 reverse Polish notation ---------------- */}
      {stageO(5) > 0 ? (
        <div style={{ ...FULL, opacity: stageO(5) }}>
          <div style={{ position: "absolute", left: SX, top: 272 }}>
            <Label size={28} color={C.red}>
              REVERSE POLISH NOTATION · AN OPERAND STACK
            </Label>
            <div style={{ ...MONO, fontSize: 26, color: C.muted, marginTop: 8 }}>a number: push it · an operator: pop two, push the result</div>
          </div>
          <Tiles g={RG} values={TOK} at={s150 + 4} mono fontSize={44} hl={TOK.map((_, k) => ({ at: rpnAt[k], until: k + 1 < TOK.length ? rpnAt[k + 1] : rpnAt[k] + 30, cells: [k], color: C.red }))} />
          <div style={{ position: "absolute", left: 790, top: 530 }}>
            <Label size={20}>STACK · BOTTOM → TOP</Label>
          </div>
          <Tag at={rpnAt[TOK.length - 1] + 22} x={1460} y={560}>
            <Big size={96} color={C.mint}>
              = {V.ans150}
            </Big>
          </Tag>
        </div>
      ) : null}
      <DequeRow x={790} y={570} cw={110} ch={84} gap={14} ops={rOps} at={s150 + 8} until={end} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 06 · THE TEMPLATE — step 6                                                *
 * ======================================================================= */
const TB: BarGeo = { x: 1170, base: 0, bw: 64, gap: 12, unit: 0, t0: 62 };
const TX = 1470;
const TBASE = 860;

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  const L = TP.lines as Record<string, number[]>;
  const sixAt = T.word("a", "Step six");
  const zerosAt = T.word("a", "Start with all zeros");
  const eachAt = T.s.b;
  const whileAt = T.word("b", "while the top is colder");
  const popAt = T.word("b", "pop that day");
  const pushAt = T.word("b", "Then push today");
  const leftAt = T.word("b", "Days left on the stack");
  const invAt = T.s.c;
  const bottomAt = T.word("c", "from bottom to top");
  // the run: one day every 24 frames, from the start of beat b
  const dayAt = T8.map((_, i) => eachAt + 8 + i * 24);
  const ops: SOp[] = [];
  const fills: { i: number; at: number; v: number }[] = [];
  ROWS.forEach((r) => {
    r.pops.forEach((p, q) => {
      ops.push({ at: dayAt[r.i] + 4 + q * 6, op: "pop", color: C.mint });
      fills.push({ i: p.j, at: dayAt[r.i] + 4 + q * 6, v: p.d });
    });
    ops.push({ at: dayAt[r.i] + 4 + r.pops.length * 6 + 2, op: "push", item: dayItem(r.i, 110, 10, 26) });
  });
  ops.sort((a, b) => a.at - b.at);
  const left = ROWS[ROWS.length - 1].stack;
  const charX = (k: number) => 1150 + (5 + 4 * k) * 24 * 0.6 + 14.4;
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 4 },
          { at: sixAt, step: 6 },
        ]}
      />
      <CodeBlock
        x={170}
        y={276}
        w={900}
        fontSize={26}
        title="daily_temperatures.py  ·  the template"
        code={TP.code}
        appearAt={sixAt}
        keys={[
          { at: sixAt, reveal: 9 },
          { at: zerosAt, hl: L.init, color: C.cyan, tag: "ALL ZEROS · AN EMPTY STACK" },
          { at: whileAt, hl: L.while, color: C.amber, tag: "WHILE THE TOP IS COLDER" },
          { at: popAt, hl: L.pop, color: C.mint, tag: "POP · ANSWER i − j" },
          { at: pushAt, hl: L.push, color: C.cyan, tag: "PUSH TODAY" },
          { at: leftAt, hl: [...L.init.slice(0, 1), ...L.ret], color: C.mint, tag: "THE REST KEEP 0" },
          { at: invAt, hl: L.init.slice(1), color: C.cyan, tag: "THE DAYS STILL WAITING" },
        ]}
      />
      <Tag at={invAt + 4} x={170} y={770}>
        <Chip text="INVARIANT · THE STACK = THE DAYS STILL WAITING" color={C.cyan} solid size={26} />
      </Tag>
      <Tag at={bottomAt} x={170} y={834}>
        <Label size={24} color={C.text}>
          BOTTOM → TOP: THEY NEVER GET WARMER
        </Label>
      </Tag>
      {/* the run, on the right */}
      <Tag at={zerosAt} x={1150} y={286}>
        <span style={{ ...MONO, fontSize: 24, color: C.muted }}>
          a = [<span style={{ color: C.text }}>{T8.join(", ")}</span>]
        </span>
      </Tag>
      <Caret keys={dayAt.map((a, i) => ({ at: a, v: charX(i) }))} y={322} at={dayAt[0] - 2} until={leftAt} size={20} label="i" />
      <AnswerRow g={TB} y={380} h={54} n={8} at={zerosAt + 6} fills={[...T8.map((_, i) => ({ i, at: zerosAt + 10 + i * 2, v: 0, color: C.dim })), ...fills, ...left.map((j) => ({ i: j, at: leftAt + 4, v: 0, color: C.mint }))]} fontSize={28} />
      <Tag at={zerosAt + 10} x={TB.x} y={446}>
        <Label size={20}>ANSWER</Label>
      </Tag>
      <Tag at={zerosAt + 14} x={TX} y={604} center>
        <Label size={20}>STACK · DAYS STILL WAITING</Label>
      </Tag>
      <StackCol x={TX} baseY={TBASE} cellH={60} gap={8} floorW={340} ops={ops} at={zerosAt + 14} fontSize={26} subSize={18} hl={[...left.map((j) => ({ id: `d${j}`, at: leftAt, until: invAt, color: C.mint })), ...left.map((j) => ({ id: `d${j}`, at: bottomAt, color: C.amber }))]} />
      <Tag at={bottomAt + 10} x={TX + 180} y={TBASE - 100}>
        <Label size={22} color={C.amber}>
          76° ≥ 73° ✓
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · STRESS TEST — step 7: brute force vs a draft with if                 *
 * ======================================================================= */
const XB: BarGeo = { x: 1110, base: 560, bw: 110, gap: 40, unit: 70, t0: 0 };
const XS = 1690;
const XSB = 560;

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const SN = N.stress;
  const FI = SN.first as { test: number; n: number; a: number[]; draft: number[]; brute: number[] };
  const LNo = SN.fixLineNo as number;
  const TA = SN.TA as number[];
  /* a, b */
  const sevenAt = T.word("a", "Step seven");
  const draftAt = T.word("a", "Here's a first draft");
  const diffAt = T.word("a", "One word is different");
  const testAt = T.s.b;
  const tinyAt = T.word("b", "on tiny random cases");
  const sizesAt = T.word("b", "One to eight days");
  const hundredAt = T.word("b", "A hundred tests per size");
  /* c */
  const failAt = T.s.c;
  const d0At = T.word("c", "The draft says day zero");
  const b2At = T.word("c", "The brute force says two");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const traceAt = T.s.d;
  const tieAt = T.word("d", "One degree isn't warmer");
  const bothAt = T.word("d", "so days zero and one both wait");
  const pops1At = T.word("d", "Day two pops day one");
  const onceAt = T.word("d", "But an if pops only once");
  const neverAt = T.word("d", "so day zero never gets its answer");
  /* e */
  const fixAt = T.s.e;
  const keepAt = T.word("e", "Keep popping while the top is colder");
  const oneDayAt = T.word("e", "one day");
  const andTwoAt = T.word("e", "and two");
  const runAt = T.word("e", "Run it again");
  const allAt = T.word("e", "all eight hundred tests pass");
  /* f */
  const drillsAt = T.s.f;
  const typeAt = T.word("f", "Type it from memory");
  const traceOut = drillsAt;
  const xItem = (i: number): SItem => ({ id: `x${i}`, w: 150 + TA[i] * 14, main: deg(TA[i], 32), sub: `DAY ${i}` });
  // the draft's run (if), then the fixed replay (while) from the same state
  const draftOps: SOp[] = [
    { at: traceAt + 12, op: "push", item: xItem(0) },
    { at: bothAt, op: "push", item: xItem(1) },
    { at: pops1At + 6, op: "pop", color: C.mint },
    { at: onceAt + 26, op: "push", item: xItem(2), color: C.red },
  ];
  const fixOps: SOp[] = [
    { at: keepAt, op: "push", item: xItem(0) },
    { at: keepAt, op: "push", item: xItem(1) },
    { at: oneDayAt, op: "pop", color: C.mint },
    { at: andTwoAt, op: "pop", color: C.mint },
    { at: andTwoAt + 18, op: "push", item: xItem(2), color: C.red },
  ];
  const rows: TRow[] = [
    { at: hundredAt + 12, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(draft)</span> },
    {
      at: failAt + 2,
      node: (
        <span style={{ ...MONO, fontSize: 24, color: C.mint }}>
          tests 1–{Math.max(1, Math.round(prog(f, failAt + 2, 40, EASE_IN_OUT) * (FI.test - 1)))} ✓
        </span>
      ),
    },
    {
      at: failAt + 46,
      node: (
        <span style={{ ...MONO, fontSize: 24, color: C.red }}>
          test {FI.test} · size {FI.n} · a = [{FI.a.join(", ")}]
        </span>
      ),
    },
    {
      at: d0At,
      node: (
        <div style={{ display: "flex", alignItems: "center", gap: 18, ...MONO, fontSize: 24 }}>
          <span style={{ color: C.red }}>draft [{FI.draft.join(", ")}]</span>
          <span style={{ color: C.text, opacity: prog(f, b2At, 10, SOFT) }}>≠ brute [{FI.brute.join(", ")}]</span>
          <span style={{ color: C.red, opacity: prog(f, b2At + 8, 10, SOFT) }}>✗</span>
        </div>
      ),
    },
    { at: runAt, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(draft)   # fixed: while</span> },
    {
      at: runAt + 10,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.mint, width: "100%" }}>
          <span style={{ width: 340 }}>
            tests {Math.max(1, Math.round(prog(f, runAt + 10, Math.max(20, allAt - runAt - 10), EASE_IN_OUT) * SN.total))} / {SN.total}
          </span>
          <span style={{ opacity: prog(f, allAt, 10, SOFT) }}>all pass ✓</span>
        </div>
      ),
    },
  ];
  const logRow = (k: number, at: number, until: number | undefined, node: React.ReactNode) => (
    <Tag key={`${k}-${at}`} at={at} until={until} x={1066} y={716 + k * 50}>
      {node}
    </Tag>
  );
  const traceO = vis(f, traceAt, traceOut, 12, 10);
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 6 },
          { at: sevenAt, step: 7 },
        ]}
      />
      <CodeBlock
        x={170}
        y={250}
        w={840}
        fontSize={24}
        title="draft.py  ·  first try"
        code={SN.draft}
        appearAt={draftAt - 4}
        keys={[
          { at: draftAt - 4, reveal: 9 },
          { at: diffAt, hl: [LNo], color: C.amber, tag: "ONE WORD IS DIFFERENT" },
          { at: testAt, hl: [] },
          { at: traceAt, hl: [LNo], color: C.red, tag: "if: AT MOST ONE POP" },
          { at: fixAt + 20, hl: [LNo], color: C.mint, tag: "FIXED · while" },
          { at: drillsAt, hl: [] },
        ]}
        edits={[{ line: LNo, text: SN.fixLine, at: fixAt + 8 }]}
      />
      <CodeBlock
        x={1050}
        y={250}
        w={760}
        fontSize={24}
        title="stress.py  ·  step 7"
        code={SN.harness}
        appearAt={testAt}
        disappearAt={traceAt - 4}
        keys={[
          { at: testAt, reveal: 11 },
          { at: tinyAt, hl: [7, 8], color: C.cyan, tag: "TINY RANDOM CASES" },
          { at: sizesAt, hl: [4, 7], color: C.cyan, tag: "1–8 DAYS · 1–4 DEGREES" },
          { at: hundredAt, hl: [4, 5], color: C.mint, tag: "100 PER SIZE · SMALL FIRST" },
          { at: failAt, hl: [9, 10], color: C.amber, tag: "STOP AT THE FIRST MISMATCH" },
        ]}
      />
      {f >= failAt + 40 && f < traceAt + 12 ? (
        <div style={{ position: "absolute", left: 170, top: 704, width: 840, height: 230, opacity: vis(f, failAt + 46, traceAt, 12, 10), boxShadow: `0 0 ${18 + 14 * pulse(f, 40)}px ${alpha(C.red, 0.32)}`, border: `2px solid ${alpha(C.red, 0.55)}`, boxSizing: "border-box" }} />
      ) : null}
      <Terminal
        x={170}
        y={704}
        w={840}
        h={230}
        title="OUTPUT"
        at={hundredAt + 4}
        rows={rows}
        lineH={38}
        status={
          <Morph
            dur={12}
            dy={8}
            style={{ width: 380, height: 34 }}
            states={[
              { at: -1e6, text: <div style={{ width: 380, height: 34 }} /> },
              { at: hundredAt + 12, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="DRAFT" color={C.amber} size={20} /></div> },
              { at: failAt + 46, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`FAILS AT TEST ${FI.test} · SIZE ${FI.n}`} color={C.red} solid size={20} /></div> },
              { at: wrongAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="WHAT WENT WRONG?" color={C.amber} solid size={20} /></div> },
              { at: runAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="FIXED · RERUN" color={C.mint} size={20} /></div> },
              { at: allAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`${SN.total} / ${SN.total}`} color={C.mint} solid size={20} /></div> },
            ]}
          />
        }
      />

      {/* ---------------- d, e: the trace ---------------- */}
      <Tag at={traceAt + 2} until={traceOut} x={1066} y={262}>
        <Morph
          dy={8}
          style={{ width: 740, height: 34 }}
          states={[
            { at: -1e6, text: <Label size={24} color={C.text}>TRACE · draft([{TA.join(", ")}]) · if</Label> },
            { at: keepAt, text: <Label size={24} color={C.mint}>REPLAY · while</Label> },
          ]}
        />
      </Tag>
      {traceO > 0 ? (
        <div style={{ ...FULL, opacity: traceO }}>
          <TempBars
            g={XB}
            temps={TA}
            at={traceAt + 4}
            labelSize={32}
            roles={[
              { i: 0, at: traceAt + 8, until: traceAt + 14, color: C.red },
              { i: 0, at: traceAt + 14, until: neverAt, color: C.amber },
              { i: 0, at: neverAt, until: fixAt + 2, color: C.red },
              { i: 1, at: tieAt, until: bothAt, color: C.red },
              { i: 1, at: bothAt, until: pops1At + 6, color: C.amber },
              { i: 1, at: pops1At + 6, color: C.mint },
              { i: 2, at: pops1At, color: C.red },
              { i: 0, at: keepAt, until: andTwoAt, color: C.amber },
              { i: 0, at: andTwoAt, color: C.mint },
            ]}
          />
        </div>
      ) : null}
      <Arc a={[barX(XB, 2) - 8, barTop(XB, 3) + 34]} b={[barCX(XB, 1), barTop(XB, 1) - 56]} at={pops1At + 6} until={fixAt} color={C.mint} lift={30} label="1" labelSize={28} />
      <Arc a={[barX(XB, 2) - 8, barTop(XB, 3) + 34]} b={[barCX(XB, 1), barTop(XB, 1) - 56]} at={oneDayAt} until={traceOut} color={C.mint} lift={30} label="1" labelSize={28} />
      <Arc a={[barX(XB, 2) - 8, barTop(XB, 3) + 34]} b={[barCX(XB, 0), barTop(XB, 1) - 56]} at={andTwoAt} until={traceOut} color={C.mint} lift={70} label="2" labelSize={28} />
      <AnswerRow
        g={XB}
        y={612}
        h={58}
        n={3}
        at={traceAt + 6}
        until={traceOut}
        fills={[
          { i: 1, at: pops1At + 6, v: SN.draftAnswer[1] },
          { i: 0, at: neverAt + 6, v: SN.draftAnswer[0], color: C.red },
          { i: 2, at: neverAt + 12, v: SN.draftAnswer[2] },
          { i: 0, at: fixAt + 4, v: "?", color: C.dim },
          { i: 1, at: oneDayAt, v: SN.fixedAnswer[1] },
          { i: 0, at: andTwoAt, v: SN.fixedAnswer[0] },
          { i: 2, at: andTwoAt + 24, v: SN.fixedAnswer[2] },
        ]}
      />
      <StackCol x={XS} baseY={XSB} cellH={66} gap={8} floorW={240} ops={draftOps} at={traceAt + 6} until={fixAt + 2} fontSize={32} hl={[{ id: "x0", at: neverAt, color: C.red }]} />
      <StackCol x={XS} baseY={XSB} cellH={66} gap={8} floorW={240} ops={fixOps} at={keepAt} until={traceOut} fontSize={32} />
      <Tag at={traceAt + 10} until={traceOut} x={XS} y={XSB + 26} center>
        <Label size={20}>STACK</Label>
      </Tag>
      {logRow(0, tieAt + 10, fixAt, <span style={{ ...MONO, fontSize: 26, color: C.text }}>day 1: 1° isn't warmer than 1° → both wait</span>)}
      {logRow(1, pops1At + 6, fixAt, <span style={{ ...MONO, fontSize: 26, color: C.mint }}>day 2: pops day 1 → answer 1</span>)}
      {logRow(2, onceAt + 6, fixAt, <span style={{ ...MONO, fontSize: 26, color: C.red }}>if: only one pop, then push day 2</span>)}
      {logRow(3, neverAt + 6, fixAt, <span style={{ ...MONO, fontSize: 26, color: C.red }}>day 0 is never answered → 0 ✗</span>)}
      {logRow(0, keepAt + 6, traceOut, <span style={{ ...MONO, fontSize: 26, color: C.text }}>while: keep popping while the top is colder</span>)}
      {logRow(1, oneDayAt + 4, traceOut, <span style={{ ...MONO, fontSize: 26, color: C.mint }}>pop day 1 → 1</span>)}
      {logRow(2, andTwoAt + 4, traceOut, <span style={{ ...MONO, fontSize: 26, color: C.mint }}>pop day 0 → 2</span>)}
      {logRow(3, andTwoAt + 28, traceOut, <span style={{ ...MONO, fontSize: 26, color: C.mint }}>returns [{SN.fixedAnswer.join(", ")}] ✓</span>)}

      {/* ---------------- f: drill it ---------------- */}
      <Tag at={drillsAt + 6} x={1050} y={290}>
        <div style={{ width: 760, padding: "28px 34px", boxSizing: "border-box", background: C.panelSolid, border: `2px solid ${C.line}`, borderTop: `4px solid ${C.violet}`, clipPath: cut(20) }}>
          <Label size={22} color={C.violet}>
            DRILLS · TEMPLATE SPRINT
          </Label>
          <div style={{ fontFamily: FONT.display, fontSize: 72, lineHeight: 1, color: C.text, marginTop: 12 }}>TEMPLATE SPRINT</div>
          <div style={{ marginTop: 24, display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", border: `2px solid ${C.mint}`, background: alpha(C.mint, 0.08), opacity: prog(f, drillsAt + 18, 12, SOFT) }}>
            <span style={{ ...MONO, fontSize: 26, color: C.mint }}>▸</span>
            <span style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 30, color: C.text }}>{SN.sprint as string}</span>
          </div>
          <div style={{ marginTop: 22, opacity: prog(f, typeAt, 12, SOFT) }}>
            <Chip text="FROM MEMORY · HIDDEN TESTS ▸" color={C.violet} solid size={24} />
          </div>
        </div>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 08 · YOUR TURN — pattern card, matches, next episode                     *
 * ======================================================================= */
/* @scene outro */
export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const matchAt = T.s.c;
  const nextAt = T.s.d;
  const endAt = T.e.d + 8;
  const end = prog(f, endAt, 16, SOFT);
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="ALL 7 STEPS ✓" until={nextAt} />
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={matchAt}
        ruleAts={[T.word("b", "Constraints first"), T.word("b", "Keep only what's still waiting"), T.word("b", "Pop while the top is beaten"), T.word("b", "Each item is pushed once"), T.word("b", "And stress test")]}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        lit={{ 20: T.word("c", "Valid Parentheses"), 84: T.word("c", "Largest Rectangle in Histogram") }}
        tags={{ 739: { text: "IN THIS VIDEO", color: C.mint }, 84: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E09" title="Trees Think Recursively" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E09 · TREES THINK RECURSIVELY</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP08_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  prove: Prove,
  variants: Variants,
  template: Template,
  stress: Stress,
  outro: Outro,
};
