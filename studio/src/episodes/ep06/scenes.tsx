import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, BarGeo, Bars, Big, Check, FULL, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, PairGrid, PGGeo, Pointers, PKey, SOFT, Tag, Terminal, TileGeo, Tiles, tileCX, tileX, tilesW, TRow, vis, WindowBox } from "./kit";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const fmt = (n: number) => n.toLocaleString("en-US");
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** 10000000 -> "10⁷" */
const pow10 = (n: number) => "10" + String(Math.round(Math.log10(n))).split("").map((d) => SUP[d]).join("");

type SqStep = { L: number; R: number; sum: number; verdict: string; removed: number[][]; alive: number };
type CRow = { L: number; R: number; hL: number; hR: number; width: number; water: number; area: number; best: number; move: string };
type TrRow = { r: number; c: string; leftBefore: number; seen: number | null; left: number; last: Record<string, number>; len: number; best: number };
type BaabRow = { r: number; c: string; leftBefore: number; left: number; len: number; window: string };
type Variant = { id: number; s: string; k?: number; p?: string; t?: string; from: number; to: number; answer: number | boolean | string };

/** a big centred readout line that cross-fades between states */
const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; center?: boolean; dur?: number }> = ({ x, y, w, states, center, dur = 10 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w }}>
    <Morph dur={dur} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w, textAlign: center ? "center" : "left" }}>{s.text}</div> }))]} />
  </div>
);
const sumText = (a: number, b: number, s: number, cmp: string, target: number, color: string = C.text) => (
  <span style={{ ...MONO, fontSize: 58, color }}>
    {a} + {b} = {s} {cmp === "=" ? "✓" : <><span style={{ color: C.muted }}>{cmp}</span> {target}</>}
  </span>
);
const Verdict: React.FC<{ text: string; color?: string; size?: number }> = ({ text, color = C.amber, size = 30 }) => <span style={{ ...HEAD, fontSize: size, color }}>{text}</span>;

/* ======================================================================= *
 * 01 · THE PROBLEM — LC 167, the loop, step 1 (constraints), step 2       *
 * ======================================================================= */
const OPEN_TILES: TileGeo = { x: 460, y: 384, w: 150, h: 150, gap: 20 };
const SCAN_TILES: TileGeo = { x: 1110, y: 420, w: 76, h: 76, gap: 12 };

export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const A = N.open.A;
  const TGT = N.open.target;
  const p167 = PROBLEMS[167];
  /* b · the problem */
  const sortedAt = T.word("b", "A sorted list of numbers");
  const targetAt = T.word("b", "and a target");
  const findAt = T.word("b", "Find the two numbers");
  const lcAt = T.word("b", "It's LeetCode one sixty-seven");
  const probOut = T.s.c - 4;
  const probO = vis(f, sortedAt, probOut, 12, 12);
  /* d · constraints */
  const conAt = T.s.d + 8;
  const holdAt = T.word("d", "The list can hold thirty thousand numbers");
  const pairAt = T.word("d", "Checking every pair");
  const rateAt = T.word("d", "At ten million simple steps");
  const budAt = T.word("d", "So the budget is linear");
  const conO = vis(f, conAt, T.s.e - 2, 12, 10);
  /* e · brute force */
  const bruteAt = T.s.e + 6;
  const loopsAt = T.word("e", "Two loops try every pair");
  const slowAt = T.word("e", "It's slow");
  const rightAt = T.word("e", "obviously right");
  const oracleAt = T.word("e", "Keep it as your oracle");
  const pairs: [number, number][] = [];
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) pairs.push([i, j]);
  const nScan = N.open.brute.checks;
  const scanAt = loopsAt + 16;
  const scanStep = 7;
  const scanEnd = scanAt + (nScan - 1) * scanStep;
  const runO = vis(f, loopsAt + 2, undefined, 12, 10);
  const [ri, rj] = [N.open.brute.result[0] - 1, N.open.brute.result[1] - 1];
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- the problem ---------------- */}
      {probO > 0 ? (
        <div style={{ ...FULL, opacity: probO }}>
          <Tag at={sortedAt} x={OPEN_TILES.x} y={300}>
            <Chip text="SORTED · SMALL TO BIG" color={C.text} size={26} />
          </Tag>
          <Tag at={targetAt} x={OPEN_TILES.x + tilesW(OPEN_TILES, A.length)} y={300} right>
            <Chip text={`TARGET = ${TGT}`} color={C.amber} size={26} />
          </Tag>
          <Tag at={lcAt - 16} x={OPEN_TILES.x - 18} y={OPEN_TILES.y + OPEN_TILES.h + 12} right>
            <Label size={20} color={C.dim}>
              POSITION
            </Label>
          </Tag>
          <Tag at={findAt} x={960} y={612} center>
            <div style={{ display: "flex", alignItems: "baseline", gap: 26, fontFamily: FONT.display, fontSize: 124, lineHeight: 1, color: C.text }}>
              <span style={{ color: C.amber, textShadow: `0 0 ${18 + 16 * pulse(f, 34)}px ${alpha(C.amber, 0.55)}` }}>?</span>
              <span style={{ color: C.muted }}>+</span>
              <span style={{ color: C.amber, textShadow: `0 0 ${18 + 16 * pulse(f, 34)}px ${alpha(C.amber, 0.55)}` }}>?</span>
              <span style={{ color: C.muted }}>=</span>
              <span>{TGT}</span>
            </div>
          </Tag>
          <Tag at={lcAt} x={960} y={790} center>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
              <Chip text={`LEETCODE ${p167.id} · ${p167.title.toUpperCase()}`} color={C.red} size={28} />
              <Label size={22}>{`${p167.difficulty.toUpperCase()} · ≈${p167.rating} EST. RATING`}</Label>
            </div>
          </Tag>
        </div>
      ) : null}
      <Tiles g={OPEN_TILES} values={A} at={sortedAt + 6} until={probOut} idx={A.map((_, i) => i + 1)} idxAt={lcAt - 16} />

      {/* ---------------- the solver's loop: big, then docked in the corner ---------------- */}
      <LoopRing
        keys={[
          { at: T.s.d, step: 1 },
          { at: T.s.e, step: 2 },
        ]}
        big={{
          at: T.s.c + 2,
          dock: T.s.d - 14,
          nodeAts: LOOP.map((_, i) => T.s.c + 16 + i * 8),
          glowAt: [
            { step: 1, at: T.word("c", "from constraints") },
            { step: 7, at: T.word("c", "to stress test") },
          ],
        }}
      />

      {/* ---------------- step 1: constraints ---------------- */}
      {conO > 0 ? (
        <div style={{ ...FULL, opacity: conO }}>
          <div style={{ position: "absolute", left: 170, top: 290, width: 760, height: 330, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22), translate: `0px ${(1 - prog(f, conAt, 14, SOFT)) * 20}px` }}>
            <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
            <div style={{ position: "absolute", left: 36, top: 88, opacity: prog(f, holdAt, 12, SOFT), translate: `${(1 - prog(f, holdAt, 12, SOFT)) * 20}px 0px` }}>
              <div style={{ ...MONO, fontSize: 58, color: C.text }}>
                2 ≤ n ≤ {N.open.nMax / 10 ** 4}·10⁴
              </div>
              <div style={{ ...HEAD, fontSize: 26, color: C.amber, marginTop: 8 }}>UP TO {fmt(N.open.nMax)} NUMBERS</div>
            </div>
            <div style={{ position: "absolute", left: 36, top: 236, opacity: prog(f, holdAt + 16, 12, SOFT), fontFamily: FONT.body, fontWeight: 500, fontSize: 30, color: C.muted }}>sorted · exactly one answer</div>
          </div>
          <Tag at={pairAt} x={1010} y={296}>
            <Label>EVERY PAIR · n(n − 1) / 2</Label>
          </Tag>
          <Tag at={pairAt + 12} x={1010} y={338}>
            <Big size={92} color={C.amber}>
              ≈ {N.open.pairsShort} CHECKS
            </Big>
          </Tag>
          <Tag at={pairAt + 34} x={1010} y={440}>
            <div style={{ ...MONO, fontWeight: 500, fontSize: 24, color: C.muted }}>
              {fmt(N.open.nMax)} × {fmt(N.open.nMax - 1)} / 2 = {fmt(N.open.pairs)}
            </div>
          </Tag>
          <Tag at={rateAt} x={1010} y={490}>
            <Label>AT ≈ {pow10(N.open.rate)} SIMPLE STEPS A SECOND (PYTHON)</Label>
          </Tag>
          <Tag at={rateAt + 16} x={1010} y={528}>
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              {/* the time bar below fills over ~3 s: 4.5 x 10^8 checks at 10^7 per second */}
              <Big size={92} color={C.red}>
                ≈ {N.open.seconds} SECONDS
              </Big>
              <span style={{ opacity: prog(f, rateAt + 112, 10, SOFT) }}>
                <Check ok={false} size={70} />
              </span>
            </div>
            <div style={{ position: "relative", marginTop: 12, width: 640, height: 12, background: alpha(C.text, 0.08), clipPath: cut(4) }}>
              <div style={{ position: "absolute", left: 0, top: 0, height: 12, width: 640 * prog(f, rateAt + 16, 100, EASE_IN_OUT), background: `linear-gradient(90deg, ${alpha(C.red, 0.5)}, ${C.red})`, boxShadow: `0 0 12px ${alpha(C.red, 0.5)}` }} />
            </div>
          </Tag>
          <Tag at={budAt} x={1010} y={690}>
            <Label color={C.mint}>THE BUDGET</Label>
            <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
              <Chip text="O(n)" color={C.mint} solid size={34} />
              <Chip text="O(n log n)" color={C.mint} size={34} />
            </div>
          </Tag>
          <div style={{ position: "absolute", left: 170, top: 646, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
            {[
              { t: `n² · ≈ ${N.open.seconds} S`, ok: false, at: budAt + 14 },
              { t: `n log n · ≈ ${N.open.nlognMs} MS`, ok: true, at: budAt + 22 },
              { t: `n · ≈ ${N.open.linearMs} MS`, ok: true, at: budAt + 30 },
            ].map((c) => {
              const t = prog(f, c.at, 12, SOFT);
              return (
                <div key={c.t} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 18px 10px", border: `2px solid ${c.ok ? C.mint : C.red}`, background: alpha(c.ok ? C.mint : C.red, 0.1), clipPath: cut(10), opacity: t, translate: `0px ${(1 - t) * 14}px` }}>
                  <span style={{ ...MONO, fontSize: 28, color: c.ok ? C.mint : C.red }}>{c.t}</span>
                  <Check ok={c.ok} size={34} />
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* ---------------- step 2: brute force, the oracle ---------------- */}
      <CodeBlock
        x={170}
        y={290}
        w={860}
        fontSize={28}
        title="brute.py  ·  the oracle"
        code={N.open.brute.code}
        appearAt={bruteAt}
        keys={[
          { at: bruteAt, reveal: 5 },
          { at: loopsAt, hl: [2, 3], color: C.amber, tag: "EVERY PAIR" },
          { at: scanEnd + 8, hl: [4, 5], color: C.mint, tag: "FOUND" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Tag at={slowAt} x={170} y={640}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text={`O(n²) · ${N.open.pairsShort} PAIRS AT n = ${fmt(N.open.nMax)}`} color={C.red} size={24} />
          <span style={{ opacity: prog(f, rightAt, 12, SOFT) }}>
            <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={24} />
          </span>
        </div>
      </Tag>
      <Tag at={oracleAt + 4} x={170} y={712}>
        <Chip text="ORACLE · STEP 7 WILL TEST AGAINST IT" color={C.amber} solid size={26} />
      </Tag>
      {runO > 0 ? (
        <div style={{ ...FULL, opacity: runO }}>
          <div style={{ position: "absolute", left: 1110, top: 300, ...MONO, fontSize: 30, color: C.muted }}>
            &gt;&gt;&gt; two_sum([<span style={{ color: C.text }}>{A.join(", ")}</span>], <span style={{ color: C.amber }}>{TGT}</span>)
          </div>
          <Label size={22} style={{ position: "absolute", left: 1110, top: 370 }}>
            THE LOOPS AT WORK
          </Label>
        </div>
      ) : null}
      <Tiles g={SCAN_TILES} values={A} at={loopsAt + 6} fontSize={40} hl={[{ at: scanEnd + 8, cells: [ri, rj], color: C.mint }]} />
      <Pointers
        g={SCAN_TILES}
        y={SCAN_TILES.y + SCAN_TILES.h + 12}
        L={pairs.slice(0, nScan).map((p, k) => ({ at: scanAt + k * scanStep, i: p[0] }))}
        R={pairs.slice(0, nScan).map((p, k) => ({ at: scanAt + k * scanStep, i: p[1] }))}
        atL={scanAt - 6}
        atR={scanAt - 6}
        labels={["i", "j"]}
        colorR={C.amber}
        dur={6}
        scale={0.8}
      />
      <Readout
        x={1110}
        y={622}
        w={700}
        dur={6}
        states={pairs.slice(0, nScan).map((p, k) => {
          const s = A[p[0]] + A[p[1]];
          const hit = s === TGT;
          return {
            at: scanAt + k * scanStep,
            text: (
              <span style={{ ...MONO, fontSize: 40, color: hit ? C.mint : C.text }}>
                {A[p[0]]} + {A[p[1]]} = {s} {hit ? "✓" : <span style={{ color: C.dim }}>≠ {TGT}</span>}
              </span>
            ),
          };
        })}
      />
      {f >= scanAt ? (
        <div style={{ position: "absolute", left: 1110, top: 690, display: "flex", alignItems: "baseline", gap: 14, opacity: prog(f, scanAt, 10, SOFT) }}>
          <Label size={22}>PAIRS CHECKED</Label>
          <Morph
            dur={4}
            dy={6}
            style={{ width: 64, height: 56 }}
            states={pairs.slice(0, nScan).map((_, k) => ({ at: k === 0 ? -1e6 : scanAt + k * scanStep, text: <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.amber }}>{k + 1}</span> }))}
          />
          <Label size={22}>OF {N.squeeze.pairs}</Label>
        </div>
      ) : null}
      <Tag at={scanEnd + 10} x={1110} y={770}>
        <span style={{ ...MONO, fontSize: 44, color: C.mint }}>
          → [{N.open.brute.result.join(", ")}] <span style={{ ...HEAD, fontSize: 24, color: C.muted }}>POSITIONS OF {N.open.brute.values.join(" AND ")}</span>
        </span>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 02 · SQUEEZE — step 3 (small cases: the pair grid), step 4 (reduce)     *
 * ======================================================================= */
const TG2: TileGeo = { x: 170, y: 318, w: 104, h: 104, gap: 16 };
const PG2: PGGeo = { x: 1010, y: 296, cw: 132, ch: 96, gx: 10, gy: 10, labelW: 70, headH: 50 };

export const Squeeze: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const A = N.squeeze.A;
  const TGT = N.squeeze.target;
  const st = N.squeeze.steps as SqStep[];
  const cells = (k: number) => st[k].removed.map((p) => [p[0], p[1]] as [number, number]);
  /* a */
  const threeAt = T.word("a", "Step three");
  const tileAts = [T.word("a", "One"), T.word("a", "three", 1), T.word("a", "four"), T.word("a", "six"), T.word("a", "eight"), T.word("a", "eleven")];
  const tgtAt = T.word("a", "with target ten");
  /* b */
  const gridAt = T.s.b + 2;
  const fifteenAt = T.word("b", "That's fifteen pairs");
  const bruteAt = T.word("b", "The brute force checks them all");
  const scanStep = 3;
  /* c */
  const ptrAt = T.s.c;
  const lAt = T.word("c", "L on one");
  const rAt = T.word("c", "R on eleven");
  const c1 = T.word("c", "One plus eleven is twelve");
  const big1 = T.word("c", "Too big");
  const qAt = T.word("c", "Which pairs can you rule out?");
  /* d */
  const everyAt = T.s.d;
  const smallestAt = T.word("d", "Its smallest partner is one");
  const evenAt = T.word("d", "and even that's too big");
  const colAt = T.word("d", "So eleven's whole column goes");
  const rStep = T.word("d", "and R steps left");
  /* e */
  const c2 = T.s.e;
  const small2 = T.word("e", "Too small");
  const partnerAt = T.word("e", "Eight is the biggest partner");
  const rowAt = T.word("e", "So one's whole row goes");
  const lStep = T.word("e", "and L steps right");
  /* f */
  const c3 = T.s.f;
  const big3 = T.word("f", "too big");
  const go3 = T.word("f", "Eight goes");
  const c4 = T.word("f", "Three plus six");
  const small4 = T.word("f", "too small");
  const go4 = T.word("f", "Three goes");
  const c5 = T.word("f", "Four plus six");
  const foundAt = T.word("f", "Found it");
  /* g */
  const fiveAt = T.s.g;
  const eachAt = T.word("g", "Each check deletes");
  const neverAt = T.word("g", "So it never takes more than");
  /* h */
  const fourAt = T.word("h", "Step four");
  const thinkAt = T.word("h", "The grid was only for thinking");
  const codeAt = T.word("h", "The code keeps two indices");
  const smallH = T.word("h", "If the sum is too small");
  const bigH = T.word("h", "If it's too big");
  const checkAts = [c1, c2, c3, c4, c5];
  const sumAt = (k: number) => checkAts[k];
  const S = (k: number, color?: string) => sumText(A[st[k].L], A[st[k].R], st[k].sum, st[k].verdict === "big" ? ">" : st[k].verdict === "small" ? "<" : "=", TGT, color);
  // the counter: brute-force sweep, then the squeeze's own checks
  const seq = [0, 1, 2, 3].map((k) => cells(k).length).concat([1]);
  return (
    <>
      <LoopRing
        visited={[1]}
        keys={[
          { at: 0, step: 2 },
          { at: threeAt, step: 3 },
          { at: fourAt, step: 4 },
        ]}
      />
      <Tag at={tgtAt} x={170} y={252}>
        <Chip text={`SORTED · TARGET = ${TGT}`} color={C.amber} size={26} />
      </Tag>
      <Tiles
        g={TG2}
        values={A}
        at={tileAts}
        dim={[
          { at: colAt + 8, cells: [st[0].R], amount: 0.62 },
          { at: rowAt + 8, cells: [st[1].L], amount: 0.62 },
          { at: go3 + 8, cells: [st[2].R], amount: 0.62 },
          { at: go4 + 8, cells: [st[3].L], amount: 0.62 },
        ]}
        hl={[{ at: c5 + 6, cells: [st[4].L, st[4].R], color: C.mint }]}
      />
      <Pointers
        g={TG2}
        y={TG2.y + TG2.h + 18}
        L={[
          { at: lAt, i: st[0].L },
          { at: lStep, i: st[2].L },
          { at: go4 + 4, i: st[4].L },
        ]}
        R={[
          { at: rAt, i: st[0].R },
          { at: rStep, i: st[1].R },
          { at: go3 + 4, i: st[3].R },
        ]}
        atL={lAt}
        atR={rAt}
        glowL={[lStep, go4 + 4]}
        glowR={[rStep, go3 + 4]}
      />

      {/* ---------------- the readout: the current check and what it deletes ---------------- */}
      <Readout
        x={170}
        y={552}
        w={760}
        states={[
          { at: c1, text: S(0) },
          { at: c2, text: S(1) },
          { at: c3, text: S(2) },
          { at: c4, text: S(3) },
          { at: c5, text: S(4, C.mint) },
        ]}
      />
      <Readout
        x={170}
        y={636}
        w={760}
        states={[
          { at: big1, text: <Verdict text="TOO BIG" /> },
          { at: qAt, text: <Verdict text="WHICH PAIRS CAN YOU RULE OUT?" /> },
          { at: everyAt + 2, text: <Verdict text={`EVERY PAIR THAT USES ${A[st[0].R]}`} /> },
          { at: smallestAt, text: <Verdict text={`11'S SMALLEST PARTNER IS ${A[0]}, AND THAT'S TOO BIG`} color={C.text} size={28} /> },
          { at: colAt, text: <Verdict text={`DROP ${A[st[0].R]}'S WHOLE COLUMN · R STEPS LEFT`} color={C.red} size={28} /> },
          { at: small2, text: <Verdict text="TOO SMALL" /> },
          { at: partnerAt, text: <Verdict text={`${A[st[1].R]} IS ${A[st[1].L]}'S BIGGEST PARTNER LEFT`} color={C.text} size={28} /> },
          { at: rowAt, text: <Verdict text={`DROP ${A[st[1].L]}'S WHOLE ROW · L STEPS RIGHT`} color={C.red} size={28} /> },
          { at: big3, text: <Verdict text="TOO BIG" /> },
          { at: go3, text: <Verdict text={`DROP ${A[st[2].R]} · R STEPS LEFT`} color={C.red} size={28} /> },
          { at: small4, text: <Verdict text="TOO SMALL" /> },
          { at: go4, text: <Verdict text={`DROP ${A[st[3].L]} · L STEPS RIGHT`} color={C.red} size={28} /> },
          { at: c5 + 8, text: <Verdict text="= TARGET · FOUND IT ✓" color={C.mint} /> },
        ]}
      />
      {/* 5 + 4 + 3 + 2 + 1 = 15: each check deleted one row or column of what was left */}
      <Tag at={eachAt + 6} x={170} y={704}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, ...MONO, fontSize: 36 }}>
          {seq.map((v, k) => (
            <span key={k} style={{ color: k < 4 ? C.red : C.mint, opacity: prog(f, eachAt + 10 + k * 9, 8, SOFT) }}>
              {v}
              {k < seq.length - 1 ? <span style={{ color: C.dim }}> +</span> : null}
            </span>
          ))}
          <span style={{ color: C.text, opacity: prog(f, eachAt + 10 + 5 * 9, 8, SOFT) }}>= {N.squeeze.pairs} PAIRS</span>
        </div>
      </Tag>

      {/* ---------------- the counter: brute force sweep, then the squeeze's own checks ---------------- */}
      <div style={{ ...FULL, opacity: vis(f, fifteenAt, ptrAt, 12, 10) }}>
        <Morph
          dur={3}
          dy={6}
          style={{ position: "absolute", left: 170, top: 772, width: 130, height: 112 }}
          states={[{ at: -1e6, text: <Big size={112} color={C.amber}>{N.squeeze.pairs}</Big> }, ...Array.from({ length: N.squeeze.pairs }, (_, k) => ({ at: bruteAt + k * scanStep, text: <Big size={112} color={C.amber}>{k + 1}</Big> }))]}
        />
        <Morph
          dur={8}
          style={{ position: "absolute", left: 310, top: 838, width: 620, height: 34 }}
          states={[
            { at: -1e6, text: <Label color={C.amber}>PAIRS</Label> },
            { at: bruteAt, text: <Label color={C.amber}>{`OF ${N.squeeze.pairs} · BRUTE FORCE CHECKS THEM ALL`}</Label> },
          ]}
        />
      </div>
      <div style={{ ...FULL, opacity: vis(f, ptrAt, fiveAt, 12, 10) }}>
        <Morph
          dur={6}
          dy={10}
          style={{ position: "absolute", left: 170, top: 772, width: 130, height: 112 }}
          states={[{ at: -1e6, text: <Big size={112} color={C.red}>0</Big> }, ...checkAts.map((a, k) => ({ at: a, text: <Big size={112} color={C.red}>{k + 1}</Big> }))]}
        />
        <Label color={C.red} style={{ position: "absolute", left: 246, top: 838 }}>
          SQUEEZE CHECKS
        </Label>
      </div>
      <div style={{ ...FULL, opacity: vis(f, fiveAt, undefined, 12, 10) }}>
        <div style={{ position: "absolute", left: 170, top: 772, display: "flex", alignItems: "baseline", gap: 18 }}>
          <Big size={112} color={C.mint}>
            {N.squeeze.checks}
          </Big>
          <Big size={64} color={C.dim}>
            / {N.squeeze.pairs}
          </Big>
          <Label color={C.mint}>CHECKS</Label>
        </div>
      </div>
      <Tag at={neverAt} x={560} y={800}>
        <Chip text="AT MOST n − 1 CHECKS" color={C.mint} solid size={28} />
      </Tag>

      {/* ---------------- the pair grid ---------------- */}
      <Tag at={gridAt} until={thinkAt + 16} x={PG2.x + PG2.labelW} y={252}>
        <Label size={24}>EVERY PAIR · ROW + COLUMN</Label>
      </Tag>
      <PairGrid
        g={PG2}
        a={A}
        target={TGT}
        at={gridAt}
        until={thinkAt + 16}
        scan={{ at: bruteAt, step: scanStep, until: ptrAt }}
        reveal={Object.fromEntries(st.map((s, k) => [`${s.L},${s.R}`, sumAt(k) + 4]))}
        focus={st.map((s, k) => ({ i: s.L, j: s.R, at: sumAt(k), until: k < 4 ? [colAt, rowAt, go3, go4][k] : undefined }))}
        attn={[
          { cells: cells(0), at: everyAt, until: colAt + 6 },
          { cells: cells(1), at: partnerAt, until: rowAt + 6 },
          ...[0, 1, 2, 3].map((k) => ({ cells: cells(k), at: eachAt + 10 + k * 9, until: eachAt + 24 + k * 9, color: C.red })),
        ]}
        strikes={[
          { cells: cells(0), at: colAt, dir: "col" },
          { cells: cells(1), at: rowAt, dir: "row" },
          { cells: cells(2), at: go3, dir: "col" },
          { cells: cells(3), at: go4, dir: "row" },
        ]}
        found={{ i: st[4].L, j: st[4].R, at: c5 + 6 }}
        rowHi={[
          { i: st[0].L, at: lAt, until: rowAt },
          { i: st[2].L, at: lStep, until: go4 },
          { i: st[4].L, at: go4 + 4 },
        ]}
        colHi={[
          { j: st[0].R, at: rAt, until: colAt },
          { j: st[1].R, at: rStep, until: go3 },
          { j: st[4].R, at: go3 + 4 },
        ]}
      />
      <Stamp text="FOUND IT" at={foundAt} until={T.s.g + 20} x={1096} y={706} size={78} rotate={-6} color={C.mint} />

      {/* ---------------- step 4: reduce to code ---------------- */}
      <CodeBlock
        x={1010}
        y={296}
        w={790}
        fontSize={26}
        title="squeeze.py"
        code={N.squeeze.code}
        appearAt={codeAt - 8}
        keys={[
          { at: codeAt - 8, reveal: 10 },
          { at: codeAt + 10, hl: [2, 3], color: C.red, tag: "TWO INDICES" },
          { at: smallH, hl: [7, 8], color: C.amber, tag: "TOO SMALL · LEFT STEPS RIGHT" },
          { at: bigH, hl: [9, 10], color: C.amber, tag: "TOO BIG · RIGHT STEPS LEFT" },
        ]}
      />
    </>
  );
};

/* ======================================================================= *
 * 03 · PROVE IT · BREAK IT — the discard argument, a counterexample, and  *
 * Container With Most Water                                                *
 * ======================================================================= */
const TG3: TileGeo = { x: 525, y: 340, w: 130, h: 130, gap: 18 };
const TGU: TileGeo = { x: 711, y: 340, w: 150, h: 150, gap: 24 };
const BG: BarGeo = { x: 190, base: 800, bw: 64, gap: 38, unit: 54 };

/** a dashed box around tiles a..b with a label under it */
const Zone: React.FC<{ g: TileGeo; a: number; b: number; at: number; until?: number; label: string; color?: string }> = ({ g, a, b, at, until, label, color = C.red }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const x0 = tileX(g, a) - 12;
  const x1 = tileX(g, b) + g.w + 12;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x0, top: g.y - 12, width: x1 - x0, height: g.h + 24, border: `3px dashed ${color}`, background: alpha(color, 0.06 + 0.04 * pulse(f, 40)), boxSizing: "border-box" }} />
      <div style={{ position: "absolute", left: (x0 + x1) / 2, top: g.y + g.h + 26, translate: "-50% 0px", ...HEAD, fontSize: 22, letterSpacing: 4, color }}>{label}</div>
    </div>
  );
};

export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const A = N.squeeze.A;
  const TGT = N.squeeze.target;
  const PB = N.prove.proofBig;
  const PS = N.prove.proofSmall;
  const U = N.prove.unsorted;
  const H = N.prove.H;
  const CT = N.prove.container as CRow[];
  const DM = N.prove.demo;
  /* part 1 · the discard argument */
  const fiveAt = T.word("a", "Step five");
  const whyAt = T.word("a", "Why can you throw away a whole column?");
  const bigAt = T.s.b;
  const needAt = T.word("b", "Then the right number needs a partner");
  const ruledAt = T.word("b", "But everything left of L");
  const noAnsAt = T.word("b", "So the right number is in no answer");
  const goAt = T.word("b", "It can go");
  const mirAt = T.s.c;
  const lgoAt = T.word("c", "Then the left number can go");
  const p1Out = T.s.d;
  /* part 2 · break it */
  const unsAt = T.word("d", "Unsorted this time");
  const uAts = [T.word("d", "one"), T.word("d", "three"), T.word("d", "two")];
  const tgt4At = T.word("d", "with target four");
  const e1 = T.s.e;
  const e2 = T.word("e", "Too small, so L moves");
  const e3 = T.word("e", "Three plus two is five");
  const e4 = T.word("e", "Too big, so R moves");
  const e5 = T.word("e", "The pointers meet");
  const e6 = T.word("e", "And they missed one plus three");
  const sortAt = T.word("f", "Sorting is what makes the discard safe");
  const p2Out = T.s.g;
  /* part 3 · container with most water */
  const lc11At = T.word("g", "LeetCode eleven");
  const wallsAt = T.word("g", "Two walls hold water");
  const shortAt = T.word("g", "up to the shorter one");
  const distAt = T.word("g", "times the distance between them");
  const bothAt = T.s.h;
  const heightsAt = T.word("h", "Heights one and seven");
  const areaAt = T.word("h", "That's an area of eight");
  const whichAt = T.word("h", "Which pointer should move?");
  const leftAt = T.s.i;
  const keepItAt = T.word("i", "Every container that keeps it");
  const noneAt = T.word("i", "None of them can beat eight");
  const dropAt = T.word("i", "So drop it");
  const keepAt = T.s.j;
  const bestAt = T.word("j", "The best is forty-nine");
  const agreeAt = T.word("j", "and the brute force agrees");
  const jStep = (k: number) => keepAt + 6 + (k - 2) * 10; // container rows 2..7
  const keepLeft = N.prove.keepLeft;
  const ghostAt = (j: number) => keepItAt + 4 + (keepLeft.length - j) * 10; // j = 7 .. 1 (narrowing)
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: 0, step: 4 },
          { at: fiveAt, step: 5 },
        ]}
      />

      {/* ================= part 1: why the discard is safe ================= */}
      <Tag at={T.s.a + 8} until={needAt} x={960} y={258} center>
        <Label size={24}>CHECK 3 OF THE SQUEEZE · TARGET {TGT}</Label>
      </Tag>
      <Tiles
        g={TG3}
        values={A}
        at={T.s.a + 4}
        until={p1Out}
        dim={[
          { at: T.s.a + 20, cells: [0], amount: 0.6 },
          { at: T.s.a + 20, cells: [5], amount: 0.6 },
        ]}
        hl={[
          { at: bigAt, until: goAt + 6, cells: [PB.L, PB.R], color: C.red },
          { at: mirAt, until: lgoAt + 6, cells: [PS.L, PS.R], color: C.red },
        ]}
        strike={[
          { at: noAnsAt + 4, cells: [PB.R] },
          { at: lgoAt + 2, cells: [PS.L] },
        ]}
      />
      <Pointers
        g={TG3}
        y={TG3.y + TG3.h + 18}
        L={[
          { at: T.s.a + 16, i: PB.L },
          { at: lgoAt + 10, i: PS.L + 1 },
        ]}
        R={[
          { at: T.s.a + 16, i: PB.R },
          { at: goAt + 4, i: PS.R },
        ]}
        atL={T.s.a + 16}
        atR={T.s.a + 16}
        until={p1Out}
      />
      <Zone g={TG3} a={0} b={PB.L - 1} at={ruledAt} until={mirAt} label="RULED OUT" />
      <Zone g={TG3} a={PS.R + 1} b={A.length - 1} at={mirAt + 24} until={p1Out} label="RULED OUT" />
      <Arc a={[tileCX(TG3, PB.R), TG3.y - 8]} b={[tileCX(TG3, 0), TG3.y - 8]} at={needAt + 6} until={mirAt} color={C.amber} lift={70} travel={{ from: needAt + 24, until: noAnsAt + 4 }} />
      <Arc a={[tileCX(TG3, PS.L), TG3.y - 8]} b={[(tileCX(TG3, PS.R + 1) + tileCX(TG3, A.length - 1)) / 2, TG3.y - 8]} at={mirAt + 20} until={p1Out} color={C.amber} lift={70} travel={{ from: mirAt + 38, until: lgoAt }} />
      {f < p1Out + 12 ? (
        <div style={{ ...FULL, opacity: 1 - prog(f, p1Out, 10, EASE_IN_OUT) }}>
          <Readout
            x={260}
            y={600}
            w={1400}
            center
            states={[
              { at: whyAt, text: <Verdict text={`WHY CAN ${A[PB.R]}'S WHOLE COLUMN GO?`} size={40} /> },
              { at: bigAt, text: sumText(A[PB.L], A[PB.R], PB.sum, ">", TGT) },
              { at: mirAt, text: sumText(A[PS.L], A[PS.R], PS.sum, "<", TGT) },
            ]}
          />
          <Readout
            x={260}
            y={690}
            w={1400}
            center
            states={[
              { at: bigAt + 10, text: <Verdict text="TOO BIG" /> },
              { at: needAt, text: <Verdict text={`${A[PB.R]} NEEDS ${TGT} − ${A[PB.R]} = ${PB.need} · SMALLER THAN ${A[PB.L]}, SO LEFT OF L`} color={C.text} size={30} /> },
              { at: noAnsAt, text: <Verdict text={`NO PARTNER LEFT · ${A[PB.R]} IS IN NO ANSWER`} color={C.red} size={30} /> },
              { at: goAt, text: <Verdict text={`DROP ${A[PB.R]} · R STEPS LEFT ✓`} color={C.mint} size={30} /> },
              { at: mirAt + 10, text: <Verdict text="TOO SMALL · THE MIRROR IMAGE" /> },
              { at: mirAt + 34, text: <Verdict text={`${A[PS.L]} NEEDS ${PS.need} · BIGGER THAN ${A[PS.R]}, SO RIGHT OF R`} color={C.text} size={30} /> },
              { at: lgoAt, text: <Verdict text={`DROP ${A[PS.L]} · L STEPS RIGHT ✓`} color={C.mint} size={30} /> },
            ]}
          />
        </div>
      ) : null}

      {/* ================= part 2: break it ================= */}
      <Tag at={unsAt} until={p2Out} x={TGU.x - 40} y={TGU.y + 18} right>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-end" }}>
          <Chip text="UNSORTED" color={C.amber} solid size={26} />
          <span style={{ opacity: prog(f, tgt4At, 12, SOFT) }}>
            <Chip text={`TARGET = ${U.target}`} color={C.amber} size={26} />
          </span>
        </div>
      </Tag>
      <Tiles g={TGU} values={U.U} at={uAts} until={p2Out} hl={[{ at: e6, cells: [0, 1], color: C.red }]} />
      <Pointers
        g={TGU}
        y={TGU.y + TGU.h + 18}
        L={[
          { at: e1 - 6, i: U.steps[0].L },
          { at: e2 + 12, i: U.steps[1].L },
        ]}
        R={[
          { at: e1 - 6, i: U.steps[0].R },
          { at: e4 + 12, i: U.meet },
        ]}
        atL={e1 - 6}
        atR={e1 - 6}
        until={p2Out}
      />
      <Arc a={[tileCX(TGU, 0), TGU.y - 10]} b={[tileCX(TGU, 1), TGU.y - 10]} at={e6 + 4} until={p2Out} color={C.red} lift={64} label={`${U.missed[0]} + ${U.missed[1]} = ${U.target} · MISSED`} labelDy={-14} labelSize={28} />
      {f >= e1 - 2 && f < p2Out + 12 ? (
        <div style={{ ...FULL, opacity: 1 - prog(f, p2Out, 10, EASE_IN_OUT) }}>
          <Readout
            x={260}
            y={612}
            w={1400}
            center
            states={[
              { at: e1, text: sumText(U.U[0], U.U[2], U.steps[0].sum, "<", U.target) },
              { at: e3, text: sumText(U.U[1], U.U[2], U.steps[1].sum, ">", U.target) },
              { at: e5, text: <Verdict text="THE POINTERS MEET · THE LOOP ENDS" color={C.text} size={40} /> },
            ]}
          />
          <Readout
            x={260}
            y={700}
            w={1400}
            center
            states={[
              { at: e2, text: <Verdict text="TOO SMALL · L MOVES" /> },
              { at: e4, text: <Verdict text="TOO BIG · R MOVES" /> },
              { at: e6, text: <Verdict text={`${U.missed[0]} + ${U.missed[1]} = ${U.target} WAS NEVER CHECKED`} color={C.red} size={32} /> },
            ]}
          />
        </div>
      ) : null}
      <Stamp text="SORTED = SAFE DISCARD" at={sortAt + 8} until={p2Out - 6} x={610} y={790} size={76} rotate={-4} color={C.amber} />

      {/* ================= part 3: container with most water ================= */}
      <Tag at={lc11At} x={170} y={258}>
        <Label size={26} color={C.text}>
          LC 11 · CONTAINER WITH MOST WATER
        </Label>
      </Tag>
      <Bars
        g={BG}
        h={H}
        at={lc11At + 4}
        keys={[
          { at: wallsAt, L: DM.L, R: DM.R },
          { at: bothAt, L: CT[0].L, R: CT[0].R },
          { at: dropAt + 6, L: CT[1].L, R: CT[1].R },
          ...CT.slice(2).map((c, k) => ({ at: jStep(k + 2), L: c.L, R: c.R })),
        ]}
        waterAt={wallsAt + 6}
        ptrAt={bothAt}
        dropped={[{ i: CT[0].L, at: dropAt }]}
        glowL={[leftAt]}
        ghosts={keepLeft.map((area, k) => ({ L: 0, R: k + 1, at: ghostAt(k + 1), until: ghostAt(k + 1) + 20, label: String(area) }))}
        span={{ at: distAt, until: bothAt, L: DM.L, R: DM.R, label: `R − L = ${DM.width}` }}
        best={{ L: N.prove.bestPair[0], R: N.prove.bestPair[1], at: bestAt }}
      />
      <Tag at={shortAt} x={1180} y={300}>
        <div style={{ ...MONO, fontSize: 30, color: C.text }}>
          AREA = <span style={{ color: C.cyan }}>min(h[L], h[R])</span> × <span style={{ color: C.amber }}>(R − L)</span>
        </div>
      </Tag>
      <Readout
        x={1180}
        y={372}
        w={630}
        states={[
          { at: distAt, text: <span style={{ ...MONO, fontSize: 40, color: C.muted }}>min({DM.hL}, {DM.hR}) × {DM.width} = {DM.area}</span> },
          { at: areaAt, text: <span style={{ ...MONO, fontSize: 40, color: C.text }}>min({CT[0].hL}, {CT[0].hR}) × {CT[0].width} = {CT[0].area}</span> },
          { at: dropAt + 6, text: <span style={{ ...MONO, fontSize: 40, color: C.text }}>min({CT[1].hL}, {CT[1].hR}) × {CT[1].width} = {CT[1].area}</span> },
          ...CT.slice(2).map((c, k) => ({ at: jStep(k + 2), text: <span style={{ ...MONO, fontSize: 40, color: C.text }}>min({c.hL}, {c.hR}) × {c.width} = {c.area}</span> })),
        ]}
      />
      <div style={{ position: "absolute", left: 1180, top: 456, opacity: prog(f, areaAt, 12, SOFT) }}>
        <Label size={22}>BEST SO FAR</Label>
        <Morph
          dy={12}
          style={{ marginTop: 6, height: 120 }}
          states={[
            { at: -1e6, text: <Big size={120} color={C.mint}>{CT[0].best}</Big> },
            { at: dropAt + 8, text: <Big size={120} color={C.mint} style={{ textShadow: `0 0 ${20 + 14 * pulse(f, 40)}px ${alpha(C.mint, 0.45)}` }}>{CT[1].best}</Big> },
          ]}
        />
      </div>
      <Readout
        x={1180}
        y={630}
        w={630}
        states={[
          { at: whichAt, text: <Verdict text="WHICH POINTER MOVES?" size={34} /> },
          { at: keepItAt, text: <Verdict text="KEEP HEIGHT 1 → NARROWER, NO TALLER" color={C.text} size={28} /> },
          { at: noneAt, text: <Verdict text={`EVERY ONE ≤ ${Math.max(...keepLeft)} < ${CT[0].area}`} color={C.amber} size={30} /> },
          { at: dropAt, text: <Verdict text="DROP THE SHORTER WALL ✓" color={C.mint} size={30} /> },
          { at: keepAt, text: <Verdict text="KEEP MOVING THE SHORTER WALL" color={C.text} size={28} /> },
        ]}
      />
      {/* the containers that keep the height-1 wall: every area, as it flashes */}
      <Tag at={keepItAt + 4} until={dropAt + 4} x={1180} y={712}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
          <Label size={22}>AREAS</Label>
          {[...keepLeft].reverse().map((a, k) => (
            <span key={k} style={{ ...MONO, fontSize: 34, color: C.amber, opacity: prog(f, ghostAt(keepLeft.length - k), 8, SOFT) }}>
              {a}
            </span>
          ))}
        </div>
      </Tag>
      <Tag at={agreeAt} x={1180} y={712}>
        <Chip text={`BRUTE FORCE · ${N.prove.brute} ✓`} color={C.mint} solid size={30} />
      </Tag>
      <Tag at={heightsAt} until={leftAt} x={1180} y={712}>
        <Label size={24} color={C.muted}>
          HEIGHTS {CT[0].hL} AND {CT[0].hR} · {CT[0].width} APART
        </Label>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 04 · SLIDE — LC 3, a window whose validity is monotone                   *
 * ======================================================================= */
const TS: TileGeo = { x: 170, y: 340, w: 112, h: 112, gap: 14 };

export const Slide: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const SS = N.slide.S.split("");
  const TR = N.slide.trace as unknown as TrRow[];
  const V = N.slide.variants as unknown as Variant[];
  /* a, b */
  const lc3At = T.word("a", "LeetCode three");
  const withoutAt = T.word("a", "without repeating characters");
  const bruteAt = T.s.b;
  const fiftyAt = T.word("b", "At fifty thousand characters");
  const billionAt = T.word("b", "over a billion");
  /* c */
  const keyAt = T.s.c;
  const shrinkAt = T.word("c", "Shrink a window with no repeats");
  const noneAt = T.word("c", "and it still has none");
  const soAt = T.word("c", "So as the right end moves");
  const onlyAt = T.word("c", "only moves right");
  /* d, e, f */
  const watchAt = T.s.d;
  const mapAt = T.word("d", "Keep a map");
  const eachAt = T.word("d", "For each character");
  const rAt = T.s.e;
  const bAt = T.word("e", "B,");
  const cAt = T.word("e", "C:");
  const growAt = T.word("e", "and the window grows to three");
  const r3At = T.s.f;
  const lzAt = T.word("f", "L is at zero");
  const lastAt = T.word("f", "And A's last spot was zero");
  const jumpQ = T.word("f", "Where does L jump?");
  /* g, h */
  const oneAt = T.s.g;
  const pastAt = T.word("g", "Just past A's last spot");
  const formAt = T.word("g", "L becomes the larger of L");
  const sameAt = T.s.h;
  const neverAt = T.word("h", "The window never beats three");
  const ansAt = T.word("h", "So the answer is three");
  /* i, j */
  const fourAt = T.word("i", "Step four");
  const manyAt = T.word("i", "Many problems are this same window");
  const traceOut = manyAt - 4; // the finished trace holds through "Step four: reduce." and hands over to the variant cards
  const vAts = [T.s.j, T.word("j", "Permutation in string"), T.word("j", "Minimum window substring")];
  const vtAts = [T.word("j", "the window minus its most common letter"), T.word("j", "a fixed window"), T.word("j", "shrink while it's still valid")];
  // when R lands on each index, and when L takes its new value
  const stepAt = [rAt + 4, bAt, cAt, r3At + 2, ...[4, 5, 6, 7].map((r) => sameAt + 4 + (r - 4) * 18)];
  const leftAt = (r: number) => (r === 3 ? oneAt + 2 : r < 3 ? stepAt[r] : stepAt[r] + 5);
  const Lkeys: PKey[] = TR.filter((t, r) => r === 0 || t.left !== TR[r - 1].left).map((t) => ({ at: leftAt(t.r), i: t.left }));
  const Rkeys: PKey[] = TR.map((t) => ({ at: stepAt[t.r], i: t.r }));
  const winKeys = [
    ...TR.slice(0, 4).map((t) => ({ at: stepAt[t.r], l: TR[Math.max(0, t.r - 1)].left, r: t.r })),
    ...TR.slice(3).map((t) => ({ at: leftAt(t.r), l: t.left, r: t.r })),
  ].sort((a, b) => a.at - b.at);
  const redT = (fr: number) => prog(fr, r3At + 8, 8, SOFT) * (1 - prog(fr, oneAt + 4, 10, EASE_IN_OUT));
  // the last-seen map: value of each letter's entry over time (updated after L moves)
  const mapAtR = (r: number) => (r === 3 ? oneAt + 16 : r < 3 ? stepAt[r] + 6 : stepAt[r] + 9);
  const letters = Array.from(new Set(SS));
  // best length and the current window, as crossfading states (no one-frame swaps)
  const bestStates = TR.filter((t, r) => r === 0 || t.best !== TR[r - 1].best).map((t) => ({ at: stepAt[t.r] + 4, v: t.best }));
  const winStates = TR.map((t) => ({ at: leftAt(t.r), w: N.slide.S.slice(t.left, t.r + 1), len: t.len }));
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4]}
        keys={[
          { at: 0, step: 5 },
          { at: bruteAt, step: 2 },
          { at: keyAt, step: 5 },
          { at: watchAt, step: 3 },
          { at: fourAt, step: 4 },
        ]}
      />
      {/* ---------------- a: the problem ---------------- */}
      <Tag at={T.s.a + 6} until={lc3At - 4} x={170} y={258}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Label size={26} color={C.text}>
            BOTH POINTERS MOVE RIGHT
          </Label>
          {["L", "R"].map((p, k) => (
            <span key={p} style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: C.red, translate: `${(1 - prog(f, T.s.a + 14 + k * 6, 20, SOFT)) * -60}px 0px`, opacity: prog(f, T.s.a + 14 + k * 6, 12, SOFT) }}>
              {p} →
            </span>
          ))}
        </div>
      </Tag>
      <Tag at={lc3At} until={watchAt} x={170} y={258}>
        <Label size={26} color={C.text}>
          LC 3 · LONGEST SUBSTRING WITHOUT REPEATING CHARACTERS
        </Label>
      </Tag>
      <Tiles
        g={TS}
        values={SS}
        at={lc3At + 6}
        mono
        fontSize={60}
        idx
        until={traceOut}
        hl={[...SS.map((_, k) => ({ at: watchAt + 4 + k * 10, until: watchAt + 14 + k * 10, cells: [k], color: C.amber })), { at: r3At + 2, until: oneAt + 6, cells: [3], color: C.red }]}
      />
      <WindowBox g={TS} keys={[{ at: 0, l: 0, r: N.slide.best - 1 }]} at={withoutAt + 14} until={bruteAt} />
      <Tag at={withoutAt + 22} until={bruteAt} x={TS.x + tilesW(TS, SS.length) + 30} y={TS.y + 26}>
        <div style={{ ...MONO, fontSize: 40, color: C.mint }}>
          → {N.slide.best} <span style={{ ...HEAD, fontSize: 24, color: C.muted }}>"{SS.slice(0, N.slide.best).join("")}"</span>
        </div>
      </Tag>

      {/* ---------------- b: brute force ---------------- */}
      <CodeBlock
        x={170}
        y={530}
        w={840}
        fontSize={24}
        title="brute.py  ·  every substring"
        code={N.slide.bruteCode}
        appearAt={bruteAt + 4}
        disappearAt={keyAt}
        keys={[
          { at: bruteAt + 4, reveal: 7 },
          { at: bruteAt + 30, hl: [3, 4], color: C.amber, tag: "EVERY SUBSTRING" },
        ]}
      />
      <Tag at={fiftyAt} until={keyAt} x={1080} y={540}>
        <Label>AT n = {fmt(N.slide.sMax)} CHARACTERS · n(n + 1) / 2</Label>
      </Tag>
      <Tag at={fiftyAt + 12} until={keyAt} x={1080} y={584}>
        <Big size={88} color={C.amber}>
          {fmt(N.slide.substrings)}
        </Big>
        <Label color={C.amber} style={{ marginTop: 6 }}>
          SUBSTRINGS TO CHECK
        </Label>
      </Tag>
      <Tag at={billionAt} until={keyAt} x={1080} y={746}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text="OVER A BILLION · TOO SLOW" color={C.red} solid size={28} />
          <Check ok={false} size={50} />
        </div>
      </Tag>

      {/* ---------------- c: the key fact ---------------- */}
      <WindowBox
        g={TS}
        keys={[
          { at: shrinkAt, l: 0, r: N.slide.best - 1 },
          { at: noneAt, l: 1, r: N.slide.best - 1 },
          { at: noneAt + 22, l: 2, r: N.slide.best - 1 },
        ]}
        at={shrinkAt}
        until={watchAt}
      />
      <Tag at={shrinkAt + 8} until={watchAt} x={TS.x + tilesW(TS, SS.length) + 30} y={TS.y + 10}>
        <Label color={C.mint} size={28}>
          NO REPEATS ✓
        </Label>
        <div style={{ opacity: prog(f, noneAt + 4, 10, SOFT), marginTop: 8 }}>
          <Label color={C.mint} size={24}>
            SHRINK IT · STILL NONE ✓
          </Label>
        </div>
      </Tag>
      {f >= soAt - 2 && f < watchAt + 12 ? (
        <div style={{ ...FULL, opacity: prog(f, soAt, 12, SOFT) * (1 - prog(f, watchAt, 10, EASE_IN_OUT)) }}>
          <Label size={22} style={{ position: "absolute", left: 170, top: 530 }}>
            BEST LEFT END, FOR EACH RIGHT END
          </Label>
          {N.slide.bestLeft.map((l, r) => (
            <div key={r} style={{ position: "absolute", left: tileCX(TS, r), top: 572, translate: "-50% 0px", ...MONO, fontSize: 48, color: C.text, opacity: prog(f, soAt + 6 + r * 6, 10, SOFT) }}>
              {l}
            </div>
          ))}
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, onlyAt - 6, 12, SOFT) }}>
            <line x1={tileCX(TS, 0) - 20} y1={656} x2={tileCX(TS, SS.length - 1) + 20} y2={656} stroke={C.mint} strokeWidth={5} />
            <path d={`M ${tileCX(TS, SS.length - 1) + 34} 656 L ${tileCX(TS, SS.length - 1) + 14} 644 L ${tileCX(TS, SS.length - 1) + 14} 668 Z`} fill={C.mint} />
          </svg>
          <Label color={C.mint} size={28} style={{ position: "absolute", left: 170, top: 680, opacity: prog(f, onlyAt, 12, SOFT) }}>
            NEVER GOES DOWN · L ONLY MOVES RIGHT
          </Label>
        </div>
      ) : null}

      {/* ---------------- d..h: the walk with the last-seen map ---------------- */}
      <WindowBox g={TS} keys={winKeys} at={rAt + 4} until={traceOut} color={(fr) => mixCss(C.mint, C.red, redT(fr))} />
      <Pointers g={TS} y={TS.y + TS.h + 46} L={Lkeys} R={Rkeys} atL={rAt} atR={rAt} until={traceOut} glowL={[lzAt]} />
      <Arc a={[tileCX(TS, 3), TS.y - 10]} b={[tileCX(TS, 0), TS.y - 10]} at={lastAt + 4} until={oneAt + 30} color={C.amber} lift={70} label={`LAST a = ${N.slide.cp.seen}`} labelDy={-12} labelSize={26} />
      <Tag at={jumpQ} until={oneAt} x={tileCX(TS, 0)} y={TS.y + TS.h + 130} center>
        <Big size={64} color={C.amber}>
          L = ?
        </Big>
      </Tag>
      {/* the map */}
      {f >= mapAt - 2 && f < traceOut + 12 ? (
        <div style={{ ...FULL, opacity: prog(f, mapAt, 12, SOFT) * (1 - prog(f, traceOut, 10, EASE_IN_OUT)) }}>
          <div style={{ position: "absolute", left: 1290, top: 300, width: 520, height: 320, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(18) }}>
            <div style={{ position: "absolute", left: 30, top: 24, ...HEAD, fontSize: 24, color: C.cyan }}>LAST SEEN</div>
            <div style={{ position: "absolute", left: 30, top: 58, ...MONO, fontWeight: 500, fontSize: 22, color: C.muted, opacity: prog(f, eachAt, 12, SOFT) }}>
              last[c] = where c was last seen
            </div>
            {letters.map((ch, k) => {
              const ups = TR.filter((t) => t.c === ch).map((t) => ({ at: mapAtR(t.r), v: t.r }));
              const readAt = TR.filter((t) => t.c === ch && t.seen !== null).map((t) => (t.r === 3 ? lastAt : stepAt[t.r]));
              const rd = readAt.reduce((m, a) => Math.max(m, f < a ? 0 : prog(f, a, 8, SOFT) * (1 - prog(f, a + (a === lastAt ? oneAt + 10 - lastAt : 16), 10, EASE_IN_OUT))), 0);
              return (
                <div key={ch} style={{ position: "absolute", left: 30, top: 108 + k * 66, width: 460, height: 56, display: "flex", alignItems: "center", gap: 24, background: alpha(C.amber, 0.14 * rd), border: `2px solid ${mixCss(alpha(C.line, 0.0), C.amber, rd)}`, boxSizing: "border-box", padding: "0 18px" }}>
                  <span style={{ ...MONO, fontSize: 40, color: C.text, width: 60 }}>{ch}</span>
                  <span style={{ ...MONO, fontSize: 32, color: C.dim }}>→</span>
                  <Morph
                    dur={8}
                    dy={10}
                    style={{ height: 44 }}
                    states={[{ at: -1e6, text: <span style={{ ...MONO, fontSize: 40, color: C.dim }}>—</span> }, ...ups.map((u) => ({ at: u.at, text: <span style={{ ...MONO, fontSize: 40, color: C.cyan }}>{u.v}</span> }))]}
                  />
                </div>
              );
            })}
          </div>
          {/* best so far */}
          <div style={{ position: "absolute", left: 1290, top: 650, display: "flex", gap: 56, opacity: prog(f, rAt + 8, 12, SOFT) }}>
            <div>
              <Label size={22}>BEST</Label>
              <Morph
                dur={8}
                dy={12}
                style={{ marginTop: 6, width: 110, height: 110 }}
                states={bestStates.map((b, k) => ({ at: k === 0 ? -1e6 : b.at, text: <Big size={110} color={C.mint} style={{ textShadow: `0 0 ${(18 + 14 * pulse(f, 36)) * prog(f, neverAt, 12, SOFT)}px ${alpha(C.mint, 0.5)}` }}>{b.v}</Big> }))}
              />
            </div>
            <div>
              <Label size={22}>WINDOW NOW</Label>
              <Morph
                dur={8}
                dy={10}
                style={{ marginTop: 22, width: 300, height: 90 }}
                states={winStates.map((w, k) => ({
                  at: k === 0 ? -1e6 : w.at,
                  text: (
                    <div>
                      <div style={{ ...MONO, fontSize: 40, color: C.text }}>"{w.w}"</div>
                      <div style={{ ...MONO, fontWeight: 500, fontSize: 24, color: C.muted, marginTop: 10 }}>length {w.len}</div>
                    </div>
                  ),
                }))}
              />
            </div>
          </div>
        </div>
      ) : null}
      {/* the rule, with each step's numbers */}
      <Tag at={formAt} until={traceOut} x={170} y={640}>
        <div style={{ ...MONO, fontSize: 38, color: C.text }}>
          left = <span style={{ color: C.mint }}>max</span>(left, last[c] + 1)
        </div>
      </Tag>
      <div style={{ ...FULL, opacity: 1 - prog(f, traceOut, 10, EASE_IN_OUT) }}>
      <Readout
        x={170}
        y={706}
        w={1000}
        states={TR.slice(3).map((t) => ({
          at: t.r === 3 ? formAt + 20 : leftAt(t.r),
          text: (
            <span style={{ ...MONO, fontSize: 32, color: C.muted }}>
              {t.c}: max({t.leftBefore}, {t.seen} + 1) = <span style={{ color: C.mint }}>{t.left}</span>
            </span>
          ),
        }))}
      />
      </div>
      <Tag at={ansAt} until={traceOut} x={170} y={786}>
        <Chip text={`ANSWER · ${N.slide.best}`} color={C.mint} solid size={32} />
      </Tag>

      {/* ---------------- i, j: the same window, a different test ---------------- */}
      {V.map((v, k) => {
        const p = PROBLEMS[v.id];
        const x = 170 + k * 556;
        const t = prog(f, manyAt + 6 + k * 8, 14, SOFT);
        if (t <= 0) return null;
        const lit = prog(f, vAts[k], 10, SOFT);
        const tl = prog(f, vtAts[k], 12, SOFT);
        const chars = v.s.split("");
        const cw = Math.min(40, Math.floor((480 - 4 * (chars.length - 1)) / chars.length));
        const diffColor = p.difficulty === "Hard" ? C.red : p.difficulty === "Medium" ? C.amber : C.mint;
        const tests = [
          { label: "VALID WHILE", text: "window length − most common count ≤ k" },
          { label: "FIXED WINDOW OF len(p)", text: "compare letter counts" },
          { label: "SHRINK WHILE VALID", text: "grow until valid, then shrink: the minimum" },
        ];
        const example = [`k = ${v.k}`, `p = "${v.p}"`, `t = "${v.t}"`][k];
        const ans = typeof v.answer === "string" ? `"${v.answer}"` : String(v.answer).replace("true", "True").replace("false", "False");
        return (
          <div key={v.id} style={{ position: "absolute", left: x, top: 300, width: 530, height: 540, opacity: t, translate: `0px ${(1 - t) * 30}px` }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `2px solid ${mixCss(C.line, C.red, lit)}`, boxShadow: lit > 0 ? `0 0 ${30 * lit}px ${alpha(C.red, 0.3 * lit)}` : undefined, clipPath: cut(20) }} />
            {(() => {
              const cyc = f - manyAt - 40 - k * 50;
              const sh = cyc > 0 ? (cyc % 150) / 70 : -1;
              return sh >= 0 && sh <= 1 ? (
                <div style={{ position: "absolute", inset: 0, clipPath: cut(20), overflow: "hidden" }}>
                  <div style={{ position: "absolute", top: -60, left: -300 + 1000 * EASE_IN_OUT(sh), width: 160, height: 680, background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.06)}, transparent)`, transform: "skewX(-20deg)" }} />
                </div>
              ) : null;
            })()}
            <div style={{ position: "absolute", left: 28, top: 24, display: "flex", alignItems: "baseline", gap: 16 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 60, lineHeight: 1, color: C.text }}>#{v.id}</span>
              <span style={{ ...HEAD, fontSize: 22, color: diffColor }}>{p.difficulty.toUpperCase()}</span>
            </div>
            <div style={{ position: "absolute", left: 28, right: 24, top: 96, fontFamily: FONT.head, fontWeight: 700, fontSize: 34, lineHeight: 1.1, color: C.text }}>{p.title}</div>
            <div style={{ position: "absolute", left: 28, right: 24, top: 200, height: 2, background: C.line }} />
            <div style={{ position: "absolute", left: 28, top: 222, ...HEAD, fontSize: 22, color: mixCss(C.muted, C.red, lit) }}>{tests[k].label}</div>
            <div style={{ position: "absolute", left: 28, right: 24, top: 258, fontFamily: FONT.body, fontWeight: 600, fontSize: 30, lineHeight: 1.25, color: C.text, opacity: tl, translate: `${(1 - tl) * 16}px 0px` }}>{tests[k].text}</div>
            {/* the LeetCode example, with the window it finds */}
            <div style={{ position: "absolute", left: 24, top: 384 }}>
              <div style={{ display: "flex", gap: 4 }}>
                {chars.map((ch, q) => {
                  // the window the example finds fills in (eased) when the card's test is spoken
                  const wT = q >= v.from && q <= v.to ? prog(f, vtAts[k] + 12 + (q - v.from) * 3, 10, SOFT) : 0;
                  return (
                    <div key={q} style={{ width: cw, height: cw + 8, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: Math.round(cw * 0.62), color: mixCss(C.text, C.bg, wT), background: mixCss(alpha(C.text, 0.06), alpha(C.mint, 0.85), wT), border: `2px solid ${mixCss(C.line, C.mint, wT)}`, boxSizing: "border-box" }}>
                      {ch}
                    </div>
                  );
                })}
              </div>
              <div style={{ marginTop: 16, ...MONO, fontWeight: 500, fontSize: 24, color: C.muted }}>
                {example} <span style={{ opacity: prog(f, vtAts[k] + 14, 10, SOFT) }}>→ <span style={{ color: C.mint }}>{ans}</span></span>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
};

/** a rubber stamp in the mono font (the display font has no lowercase: O(n) would read O(N)) */
const MonoStamp: React.FC<{ text: string; at: number; x: number; y: number; color?: string; size?: number; rotate?: number }> = ({ text, at, x, y, color = C.mint, size = 100, rotate = -6 }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 10, SOFT);
  return (
    <div style={{ position: "absolute", left: x, top: y, ...MONO, fontSize: size, lineHeight: 1, padding: "14px 30px 12px", color, border: `5px solid ${color}`, rotate: `${rotate}deg`, scale: String(1.9 - 0.9 * t), opacity: Math.min(1, t * 1.6), background: alpha(C.bg, 0.82), boxShadow: `0 0 ${30 * (1 - t) + 14}px ${alpha(color, 0.45)}` }}>
      {text}
    </div>
  );
};

/* ======================================================================= *
 * 05 · TWO TEMPLATES — step 6                                              *
 * ======================================================================= */
export const Templates: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const sixAt = T.word("a", "Step six");
  const twoAt = T.word("a", "There are two");
  const sqAt = T.s.b;
  const closeAt = T.word("b", "Start at both ends");
  const slAt = T.s.c;
  const growAt = T.word("c", "Grow on the right");
  const shrinkAt = T.word("c", "Shrink on the left");
  const neverAt = T.s.d;
  const eachAt = T.word("d", "Each moves at most n times");
  const onAt = T.word("d", "That's O(n)");
  const dimSq = prog(f, slAt, 12, SOFT) * (1 - prog(f, neverAt, 12, EASE_IN_OUT));
  const dimSl = prog(f, sqAt, 12, SOFT) * (1 - prog(f, slAt, 12, EASE_IN_OUT));
  const st = N.squeeze.steps as SqStep[];
  const TR = N.slide.trace as unknown as TrRow[];
  const TM = N.template;
  const trSq: TileGeo = { x: 196, y: 838, w: 46, h: 46, gap: 8 };
  const trSl: TileGeo = { x: 1026, y: 838, w: 46, h: 46, gap: 8 };
  // replay the real traces on the mini tracks
  const sqKeys = st.map((s, k) => ({ at: closeAt + 8 + k * 12, L: s.L, R: s.R }));
  const slKeys = TR.map((t, k) => ({ at: growAt + k * 9, L: t.left, R: t.r }));
  const head = (x: number, text: string, sub: string, at: number) => (
    <Tag at={at} x={x} y={246}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
        <span style={{ fontFamily: FONT.display, fontSize: 48, lineHeight: 1, color: C.text }}>{text}</span>
        <Morph
          dy={8}
          style={{ width: 420, height: 30 }}
          states={[
            { at: -1e6, text: <Label size={22}>{sub}</Label> },
            { at: neverAt + 6, text: <Label size={22} color={C.amber}>NEVER STEPS BACK</Label> },
          ]}
        />
      </div>
    </Tag>
  );
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 4 },
          { at: sixAt, step: 6 },
        ]}
      />
      {head(170, "SQUEEZE", "FROM BOTH ENDS", sixAt + 4)}
      {head(1000, "SLIDE", "BOTH MOVE RIGHT", twoAt)}
      <div style={{ ...FULL, opacity: 1 - 0.55 * dimSq }}>
        <CodeBlock
          x={170}
          y={300}
          w={790}
          fontSize={24}
          title="squeeze.py  ·  pairs in sorted data"
          code={N.squeeze.code}
          appearAt={sixAt + 6}
          keys={[
            { at: sixAt + 6, reveal: 10 },
            { at: sqAt + 6, hl: [2, 3], color: C.red, tag: "BOTH ENDS" },
            { at: closeAt, hl: [7, 8, 9, 10], color: C.red, tag: "CLOSE IN" },
            { at: neverAt, hl: [] },
          ]}
        />
      </div>
      <div style={{ ...FULL, opacity: 1 - 0.55 * dimSl }}>
        <CodeBlock
          x={1000}
          y={300}
          w={810}
          fontSize={24}
          title="slide.py  ·  a window"
          code={N.slide.code}
          appearAt={twoAt}
          keys={[
            { at: twoAt, reveal: 9 },
            { at: growAt, hl: [4], color: C.mint, tag: "GROW ON THE RIGHT" },
            { at: shrinkAt, hl: [5, 6], color: C.mint, tag: "SHRINK ON THE LEFT" },
            { at: neverAt, hl: [] },
          ]}
        />
      </div>
      {/* when to use which */}
      <div style={{ position: "absolute", left: 170, top: 786, width: 1640, height: 50 }}>
        <Morph
          states={[
            { at: -1e6, text: <div /> },
            { at: sqAt + 4, text: <Chip text="PAIRS · SORTED DATA · OPPOSITE ENDS" color={C.red} size={24} /> },
          ]}
          style={{ position: "absolute", left: 0, top: 0, width: 790 }}
        />
        <div style={{ position: "absolute", left: 830, top: 0, width: 810 }}>
          <Morph
            states={[
              { at: -1e6, text: <div /> },
              { at: slAt + 4, text: <Chip text="CONTIGUOUS RANGE · MONOTONE VALIDITY" color={C.mint} size={24} /> },
            ]}
            style={{ width: 810 }}
          />
        </div>
      </div>
      {/* mini tracks: the real traces, replayed */}
      <Tiles g={trSq} values={N.squeeze.A} at={sqAt + 10} fontSize={24} />
      <Pointers g={trSq} y={trSq.y + trSq.h + 4} L={sqKeys.map((k) => ({ at: k.at, i: k.L }))} R={sqKeys.map((k) => ({ at: k.at, i: k.R }))} atL={sqAt + 14} atR={sqAt + 14} scale={0.55} dur={10} />
      <Tiles g={trSl} values={N.slide.S.split("")} at={slAt + 10} mono fontSize={24} />
      <WindowBox g={trSl} keys={slKeys.map((k) => ({ at: k.at, l: k.L, r: k.R }))} at={growAt} pad={4} dur={8} />
      <Pointers g={trSl} y={trSl.y + trSl.h + 4} L={slKeys.map((k) => ({ at: k.at, i: k.L }))} R={slKeys.map((k) => ({ at: k.at, i: k.R }))} atL={slAt + 14} atR={slAt + 14} scale={0.55} dur={8} />
      {/* d: never steps back */}
      <Tag at={eachAt} x={trSq.x + tilesW(trSq, N.squeeze.A.length) + 28} y={trSq.y + 6}>
        <div style={{ ...MONO, fontSize: 24, color: C.text }}>
          TRAVEL {TM.squeeze.L + TM.squeeze.R} <span style={{ color: C.mint }}>≤ n − 1 = {TM.squeeze.n - 1}</span>
        </div>
      </Tag>
      <Tag at={eachAt + 10} x={trSl.x + tilesW(trSl, TR.length) + 28} y={trSl.y + 6}>
        <div style={{ ...MONO, fontSize: 24, color: C.text }}>
          TRAVEL {TM.slide.L + TM.slide.R} <span style={{ color: C.mint }}>≤ 2n = {2 * TM.slide.n}</span>
        </div>
      </Tag>
      {[
        { x: trSq.x + tilesW(trSq, N.squeeze.A.length) + 28, at: eachAt, v: TM.squeeze.L + TM.squeeze.R, max: TM.squeeze.n - 1 },
        { x: trSl.x + tilesW(trSl, TR.length) + 28, at: eachAt + 10, v: TM.slide.L + TM.slide.R, max: 2 * TM.slide.n },
      ].map((b) => {
        const bt = prog(f, b.at + 8, 60, EASE_IN_OUT);
        return (
          <div key={b.x} style={{ position: "absolute", left: b.x, top: trSq.y + 50, width: 250, height: 10, background: alpha(C.text, 0.08), clipPath: cut(3), opacity: prog(f, b.at, 10, SOFT) }}>
            <div style={{ position: "absolute", left: 0, top: 0, height: 10, width: (250 * b.v * bt) / b.max, background: C.mint, boxShadow: `0 0 10px ${alpha(C.mint, 0.5)}` }} />
          </div>
        );
      })}
      <MonoStamp text="O(n)" at={onAt} x={812} y={452} size={110} rotate={-6} color={C.mint} />
    </>
  );
};

/* ======================================================================= *
 * 06 · STRESS TEST — step 7: brute force vs a draft                         *
 * ======================================================================= */
const TB: TileGeo = { x: 1080, y: 340, w: 130, h: 130, gap: 22 };

export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const SN = N.stress;
  const FI = SN.first;
  const TD = SN.traceDraft as BaabRow[];
  const TF = SN.traceFixed as BaabRow[];
  /* a, b */
  const sevenAt = T.word("a", "Step seven");
  const draftAt = T.word("a", "Here's a first draft");
  const diffAt = T.word("a", "One line is different");
  const testAt = T.s.b;
  const tinyAt = T.word("b", "tiny random strings");
  const sizesAt = T.word("b", "Sizes one to eight");
  const hundredAt = T.word("b", "A hundred tests each");
  /* c, d */
  const passAt = T.s.c;
  const failAt = T.word("c", "The first failure is test three hundred fourteen");
  const baabAt = T.word("c", "B, A, A, B");
  const smallAt = T.word("c", "Small sizes run first");
  const d3 = T.s.d;
  const b2 = T.word("d", "The brute force says two");
  const wrongAt = T.word("d", "What went wrong?");
  /* e, f, g */
  const jumpAt = T.s.e;
  const secondAt = T.word("e", "At the second A");
  const lastBAt = T.word("e", "At the last B");
  const bothAt = T.word("e", "Now the window holds both A's again");
  const fixAt = T.s.f;
  const neverAt = T.word("f", "It never moves back");
  const runAt = T.word("f", "Run it again");
  const allAt = T.word("f", "all eight hundred tests pass");
  const presetAt = T.s.g;
  const labAt = T.word("g", "the Stress Test Lab");
  const goAt = T.word("g", "Go catch it yourself");
  // trace timing: R lands on each index, the draft's left follows; the fix puts left back at neverAt
  const rAts = [jumpAt + 8, jumpAt + 30, secondAt + 4, lastBAt + 4];
  const Lkeys: PKey[] = [...TD.map((t, k) => ({ at: rAts[k] + (k >= 2 ? 6 : 0), i: t.left })), { at: neverAt + 4, i: TF[3].left }];
  const Rkeys: PKey[] = TD.map((t, k) => ({ at: rAts[k], i: t.r }));
  const winKeys = [...TD.map((t, k) => ({ at: rAts[k] + (k >= 2 ? 6 : 0), l: t.left, r: t.r })), { at: neverAt + 4, l: TF[3].left, r: TF[3].r }];
  const badT = (fr: number) => prog(fr, rAts[3] + 8, 8, SOFT) * (1 - prog(fr, neverAt + 4, 10, EASE_IN_OUT));
  const passRows = SN.perSize.slice(0, FI.n - 1);
  const rerun = prog(f, runAt + 10, Math.max(20, allAt - runAt - 10), EASE_IN_OUT);
  const rows: TRow[] = [
    { at: sizesAt + 8, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(draft)</span> },
    ...passRows.map((p, k) => ({
      at: passAt + 4 + k * 10,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.text, width: "100%" }}>
          <span style={{ width: 130, color: C.muted }}>size {p.n}</span>
          <span style={{ width: 320 }}>
            tests {(p.n - 1) * 100 + 1}–{p.n * 100}
          </span>
          <span style={{ width: 120, color: C.mint }}>{p.pass} ✓</span>
        </div>
      ),
    })),
    {
      at: failAt,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.red, width: "100%" }}>
          <span style={{ width: 130, color: C.muted }}>size {FI.n}</span>
          <span style={{ width: 140 }}>test {FI.test}</span>
          <span style={{ width: 106, opacity: prog(f, baabAt, 10, SOFT) }}>'{FI.s}'</span>
          <span style={{ width: 118, opacity: prog(f, d3, 10, SOFT) }}>draft {FI.draft}</span>
          <span style={{ width: 146, opacity: prog(f, b2, 10, SOFT) }}>≠ brute {FI.brute}</span>
          <span style={{ opacity: prog(f, b2 + 6, 10, SOFT) }}>✗</span>
        </div>
      ),
    },
    { at: runAt, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(draft)  # fixed</span> },
    {
      at: runAt + 10,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.mint, width: "100%" }}>
          <span style={{ width: 130, color: C.muted }}>rerun</span>
          <span style={{ width: 360 }}>
            tests {Math.max(1, Math.round(rerun * SN.total))} / {SN.total}
          </span>
          <span style={{ opacity: prog(f, allAt, 10, SOFT) }}>all pass ✓</span>
        </div>
      ),
    },
  ];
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
        w={760}
        fontSize={24}
        title="draft.py  ·  first try"
        code={SN.draft}
        appearAt={draftAt - 4}
        keys={[
          { at: draftAt - 4, reveal: 9 },
          { at: diffAt, hl: [6], color: C.amber, tag: "ONE LINE IS DIFFERENT" },
          { at: testAt, hl: [] },
          { at: jumpAt, hl: [6], color: C.red, tag: "LEFT CAN MOVE BACK" },
          { at: fixAt + 24, hl: [6], color: C.mint, tag: "FIXED · NEVER BACK" },
          { at: presetAt + 10, hl: [] },
        ]}
        edits={[{ line: 6, text: SN.fixLine, at: fixAt + 8 }]}
      />
      <CodeBlock
        x={960}
        y={250}
        w={850}
        fontSize={22}
        title="stress.py  ·  step 7"
        code={SN.harness}
        appearAt={testAt}
        disappearAt={jumpAt - 4}
        keys={[
          { at: testAt, reveal: 12 },
          { at: tinyAt, hl: [2, 3], color: C.cyan, tag: "TINY RANDOM STRINGS" },
          { at: sizesAt, hl: [6], color: C.cyan, tag: "SIZES 1 → 8" },
          { at: hundredAt, hl: [7], color: C.cyan, tag: "100 EACH" },
          { at: passAt, hl: [10, 11], color: C.amber, tag: "STOP AT THE FIRST MISMATCH" },
          { at: smallAt, hl: [6], color: C.mint, tag: "SMALL SIZES FIRST" },
        ]}
      />
      <Terminal
        x={170}
        y={706}
        w={760}
        h={226}
        title="OUTPUT"
        at={sizesAt + 2}
        rows={rows}
        lineH={38}
        status={
          <Morph
            dur={12}
            dy={8}
            style={{ width: 380, height: 34 }}
            states={[
              { at: -1e6, text: <div style={{ width: 380, height: 34 }} /> },
              { at: sizesAt + 8, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="DRAFT" color={C.amber} size={20} /></div> },
              { at: failAt + 4, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`FAILS AT TEST ${FI.test}`} color={C.red} solid size={20} /></div> },
              { at: smallAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`SMALLEST FAILING SIZE · ${FI.n}`} color={C.amber} solid size={20} /></div> },
              { at: wrongAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="WHAT WENT WRONG?" color={C.amber} solid size={20} /></div> },
              { at: runAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="FIXED · RERUN" color={C.mint} size={20} /></div> },
              { at: allAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`${SN.total} / ${SN.total}`} color={C.mint} solid size={20} /></div> },
            ]}
          />
        }
      />

      {/* ---------------- e, f: trace 'baab' ---------------- */}
      <Tag at={jumpAt + 2} until={presetAt} x={TB.x} y={262}>
        <Label size={24} color={C.text}>
          TRACE · draft('{FI.s}')
        </Label>
      </Tag>
      <Tiles g={TB} values={FI.s.split("")} at={jumpAt + 2} until={presetAt} mono fontSize={64} idx />
      <WindowBox g={TB} keys={winKeys} at={rAts[0]} until={presetAt} color={(fr) => mixCss(C.mint, C.red, badT(fr))} />
      <Pointers g={TB} y={TB.y + TB.h + 46} L={Lkeys} R={Rkeys} atL={rAts[0]} atR={rAts[0]} until={presetAt} glowL={[rAts[3] + 6]} />
      <Arc a={[tileCX(TB, TD[2].left), TB.y + TB.h + 136]} b={[tileCX(TB, TD[3].left), TB.y + TB.h + 136]} at={rAts[3] + 10} until={neverAt + 2} color={C.red} lift={-26} head label="LEFT JUMPS BACK" labelDy={42} />
      {f >= rAts[0] && f < presetAt + 12 ? (
        <div style={{ ...FULL, opacity: prog(f, rAts[0], 10, SOFT) * (1 - prog(f, presetAt, 10, EASE_IN_OUT)) }}>
          <div style={{ position: "absolute", left: TB.x, top: 678, display: "flex", alignItems: "baseline", gap: 14 }}>
            <Label size={24}>LEFT</Label>
            {TD.map((t, k) => {
              const at = rAts[k] + (k >= 2 ? 6 : 0);
              const back = k > 0 && t.left < TD[k - 1].left;
              const fixedT = back ? prog(f, neverAt + 4, 10, SOFT) : 0;
              return (
                <span key={k} style={{ ...MONO, fontSize: 44, color: back ? mixCss(C.red, C.mint, fixedT) : C.text, opacity: prog(f, at, 8, SOFT) }}>
                  {k > 0 ? <span style={{ color: C.dim, fontSize: 30 }}>→ </span> : null}
                  {back ? (
                    <span style={{ position: "relative", display: "inline-block" }}>
                      <span style={{ opacity: 1 - fixedT }}>{t.left}</span>
                      <span style={{ position: "absolute", left: 0, top: 0, opacity: fixedT }}>{TF[k].left}</span>
                    </span>
                  ) : (
                    t.left
                  )}
                </span>
              );
            })}
          </div>
          <div style={{ position: "absolute", left: TB.x, top: 752 }}>
            <Morph
              states={[
                { at: -1e6, text: <div /> },
                { at: bothAt, text: <Verdict text={`WINDOW '${TD[3].window}' HOLDS BOTH A'S · LENGTH ${TD[3].len} ✗`} color={C.red} size={28} /> },
                { at: neverAt + 4, text: <Verdict text={`LEFT STAYS AT ${TF[3].left} · WINDOW '${TF[3].window}' · LENGTH ${TF[3].len} ✓`} color={C.mint} size={28} /> },
              ]}
            />
          </div>
        </div>
      ) : null}

      {/* ---------------- g: the Range preset ---------------- */}
      <Tag at={presetAt + 6} x={960} y={290}>
        <div style={{ width: 850, padding: "28px 34px", boxSizing: "border-box", background: C.panelSolid, border: `2px solid ${C.line}`, borderTop: `4px solid ${C.cyan}`, clipPath: cut(20) }}>
          <Label size={22} color={C.cyan}>
            THE RANGE · STRESS TEST LAB
          </Label>
          <div style={{ fontFamily: FONT.display, fontSize: 72, lineHeight: 1, color: C.text, marginTop: 12 }}>STRESS TEST LAB</div>
          <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
            {["GENERATOR", "BRUTE FORCE · THE ORACLE", "FAST · YOUR SOLUTION"].map((r, k) => (
              <span key={r} style={{ opacity: prog(f, presetAt + 14 + k * 6, 10, SOFT) }}>
                <Chip text={r} color={k === 0 ? C.cyan : k === 1 ? C.mint : C.red} size={20} />
              </span>
            ))}
          </div>
          <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", border: `2px solid ${C.amber}`, background: alpha(C.amber, 0.1 + 0.06 * pulse(f, 30)), opacity: prog(f, labAt, 12, SOFT) }}>
            <span style={{ ...MONO, fontSize: 26, color: C.amber }}>▸</span>
            <span style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 30, color: C.text }}>{SN.sitePreset}</span>
            <span style={{ ...HEAD, fontSize: 18, letterSpacing: 3, color: C.amber, marginLeft: "auto" }}>THIS BUG</span>
          </div>
          <div style={{ marginTop: 22, opacity: prog(f, goAt, 12, SOFT) }}>
            <Chip text="GO CATCH IT ▸" color={C.red} solid size={26} />
          </div>
        </div>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 07 · YOUR TURN — pattern card, matches, next episode                     *
 * ======================================================================= */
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
        ruleAts={[T.word("b", "Constraints first"), T.word("b", "Squeeze sorted pairs"), T.word("b", "Slide when validity"), T.word("b", "And stress test")]}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        lit={{ 125: T.word("c", "Valid Palindrome"), 76: T.word("c", "Minimum Window Substring") }}
        tags={{ 167: { text: "IN THIS VIDEO", color: C.mint }, 11: { text: "IN THIS VIDEO", color: C.mint }, 3: { text: "IN THIS VIDEO", color: C.mint }, 76: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E07" title="Binary Search the Answer" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E07 · BINARY SEARCH THE ANSWER</div>
        </div>
      ) : null}
    </>
  );
};

export const EP06_SCENES = {
  open: Open,
  squeeze: Squeeze,
  prove: Prove,
  slide: Slide,
  template: Templates,
  stress: Stress,
  outro: Outro,
};
