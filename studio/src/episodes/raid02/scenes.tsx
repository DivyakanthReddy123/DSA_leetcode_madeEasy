import React from "react";
import { C, FONT, cut } from "../../theme";
import { useCurrentFrame as useFrame } from "../../lib/time";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { Big, FULL, GCell, glide, Grid, GridGeo, HEAD, Label, LOOP, LoopRing, MONO, Morph, reading, SOFT, Strike, Tag, Terminal, TRow, vis, Wheel, wheelValues } from "./odometer";
// every number and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const fmt = (n: number) => n.toLocaleString("en-US");

/* ----------------------------------------------------------------------- *
 * shared bits                                                              *
 * ----------------------------------------------------------------------- */
/** a row of odometer wheels showing a continuous reading R */
const Odo: React.FC<{ x: number; y: number; n: number; R: number; w?: number; h?: number; gap?: number; color?: string; glow?: number; opacity?: number }> = ({ x, y, n, R, w = 120, h = 170, gap = 14, color = C.text, glow = 0, opacity = 1 }) => {
  const vals = wheelValues(R, n);
  return (
    <div style={{ position: "absolute", left: x, top: y, display: "flex", gap, opacity }}>
      {vals.map((v, i) => (
        <Wheel key={i} v={v} w={w} h={h} color={color} glow={glow} />
      ))}
    </div>
  );
};

/** a fixed digit on a wheel-shaped tile; `at` slides the digit in, `ring` outlines the tile */
const Tile: React.FC<{ x: number; y: number; d: string; at: number; w?: number; h?: number; color?: string; ring?: { color: string; t: number }; dim?: number; fontSize?: number; v?: number }> = ({
  x,
  y,
  d,
  at,
  w = 130,
  h = 160,
  color = C.text,
  ring,
  dim = 0,
  fontSize,
  v,
}) => {
  const f = useFrame();
  const t = prog(f, at, 12, SOFT);
  if (t <= 0) return null;
  const rt = ring?.t ?? 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: t * (1 - 0.6 * dim), translate: `0px ${(1 - t) * 16}px` }}>
      {v === undefined ? (
        <Wheel v={0} face={d} faceColor={color} w={w} h={h} fontSize={fontSize ?? Math.round(h * 0.66)} glow={rt} color={ring?.color ?? C.text} />
      ) : (
        <Wheel v={v} w={w} h={h} fontSize={fontSize ?? Math.round(h * 0.66)} glow={rt} color={color} />
      )}
      {rt > 0 ? <div style={{ position: "absolute", inset: -4, border: `3px solid ${alpha(ring!.color, rt)}`, clipPath: cut(12), boxShadow: `0 0 ${20 * rt}px ${alpha(ring!.color, 0.4 * rt)}` }} /> : null}
    </div>
  );
};

/** sine in-out: the gentlest ease for a rolling wheel (peak speed only 1.57 x the average, so digits stay readable) */
const SINE = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
/** a wheel value rolling from `from` to `to` (continuous; +10 = one extra turn) starting at `at` */
const rollV = (f: number, at: number, from: number, to: number, dur = 18) => mix(from, to, prog(f, at, dur, SINE));
/** a wheel that spins from `at` at about `rate` digits / frame and settles on digit d at `land` (one eased move:
 *  speeds up, cruises, slows down; never faster than ~2 x rate, so the digits stay readable at 60 fps) */
const spinLand = (f: number, from: number, at: number, land: number, d: number, rate = 0.1) => {
  if (f <= at) return from;
  const ideal = from + rate * (land - at);
  const up = (((d - ideal) % 10) + 10) % 10;
  let target = up <= 5 ? ideal + up : ideal + up - 10;
  if (target < from + 1) target += 10;
  return mix(from, target, prog(f, at, land - at, SINE));
};
/** a row of small wheels for a fixed-width number, each wheel's value given */
const WheelRow: React.FC<{ vals: number[]; w?: number; h?: number; gap?: number; color?: string; glow?: number; fontSize?: number }> = ({ vals, w = 56, h = 80, gap = 8, color = C.text, glow = 0, fontSize }) => (
  <div style={{ display: "flex", gap }}>
    {vals.map((v, i) => (
      <Wheel key={i} v={v} w={w} h={h} color={color} glow={glow} fontSize={fontSize} />
    ))}
  </div>
);

/** turn a lock wheel the short way round (either direction) to the nearest value showing digit d */
const rollTo = (cur: number, d: number) => {
  const up = (((d - cur) % 10) + 10) % 10;
  return up <= 5 ? cur + up : cur + up - 10;
};

const Check: React.FC<{ ok: boolean; size?: number }> = ({ ok, size = 34 }) => <span style={{ fontFamily: FONT.display, fontSize: size, color: ok ? C.mint : C.red, lineHeight: 1 }}>{ok ? "✓" : "✗"}</span>;

/** a small boxed code chip, e.g. 03 */
const CodeChip: React.FC<{ text: string; color?: string; size?: number; glow?: number }> = ({ text, color = C.text, size = 40, glow = 0 }) => (
  <div style={{ padding: "8px 16px 6px", ...MONO, fontSize: size, color, background: alpha(color, 0.08 + 0.1 * glow), border: `2px solid ${alpha(color, 0.5 + 0.5 * glow)}`, clipPath: cut(10), boxShadow: glow > 0 ? `0 0 ${20 * glow}px ${alpha(color, 0.35 * glow)}` : undefined }}>{text}</div>
);

const RUNGS = [
  { n: 1, name: "COUNT, DON'T LIST", note: "a tally per digit sum, one dial at a time" },
  { n: 2, name: "ONLY THE REMAINDER", note: "keep the digit sum mod D: D counters" },
  { n: 3, name: "HUGE COUNTS, TINY NUMBERS", note: "pad with zeros; reduce mod 1,000,000,007" },
  { n: 4, name: "THE TIGHT FLAG", note: "one tight prefix walks K; the rest is free" },
];

/* ======================================================================= *
 * 01 · COLD OPEN — THE WALL                                                *
 * ======================================================================= */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;

  /* --- the odometer (b, c) --- */
  const rollAt = T.word("b", "An odometer rolls");
  const ruleAt = T.word("b", "A reading is lucky");
  const dAt = T.word("c", "With D five");
  const r23 = T.word("c", "twenty-three is lucky");
  const plusAt = T.word("c", "two plus three");
  const r24 = T.word("c", "Twenty-four is not");
  const countAt = T.word("c", "Count the lucky readings");
  const odoOut = T.s.d - 6;
  const steps: { at: number; v: number }[] = [{ at: -1e6, v: 0 }];
  const span = Math.max(180, T.e.b - 24 - (rollAt + 8));
  for (let n = 1; n <= 21; n++) steps.push({ at: rollAt + 8 + ((n - 1) * span) / 20, v: n });
  steps.push({ at: r23 - 18, v: 22 }, { at: r23 - 5, v: 23 }, { at: r24 - 5, v: 24 });
  const R = reading(f, steps, 10);
  const tN = (n: number) => steps.find((s) => s.v === n)!.at;
  const odoO = vis(f, T.s.b + 2, odoOut, 14, 10);
  const g23 = vis(f, r23 + 2, r24 - 6, 8, 8);
  const g24 = vis(f, r24 + 2, countAt, 8, 10);
  const odoColor = g24 > 0 ? mixCss(C.text, C.red, g24) : mixCss(C.text, C.mint, g23);
  const lucky = N.open.rollLucky;

  /* --- the loop (d) --- */
  const loopKeys = [
    { at: T.s.e, step: 1 },
    { at: T.s.f, step: 2 },
    { at: T.s.i, step: 3 },
  ];

  /* --- constraints (e) --- */
  const conAt = T.s.e + 8;
  const kAt = T.word("e", "K can have ten thousand digits");
  const walkAt = T.word("e", "So walk its digits");
  const neverAt = T.word("e", "never its numbers");
  const conO = vis(f, conAt, T.s.f, 12, 10);

  /* --- brute force (f) + the wall (g) --- */
  const bruteAt = T.s.f + 6;
  const shortAt = T.word("f", "It's short and correct");
  const givesAt = T.word("f", "gives four");
  const oracleAt = T.word("f", "Keep it as your oracle");
  const runO = vis(f, shortAt, T.s.g, 12, 10);
  // the scan: x = 1 .. 25 between "It's short and correct" and "gives four"
  const scanAt = shortAt + 22;
  const scanEnd = Math.max(scanAt + 60, givesAt - 4);
  const xAt = (n: number) => scanAt + ((n - 1) * (scanEnd - scanAt)) / 24;
  const xKeys = [{ at: -1e6, v: 0 }, ...Array.from({ length: 25 }, (_, k) => ({ at: xAt(k + 1), v: k + 1 }))];
  const xR = reading(f, xKeys, 6);
  const lastHit = N.open.brute.which.filter((n) => f >= xAt(n)).pop();
  const hitGlow = lastHit !== undefined ? prog(f, xAt(lastHit), 6, SOFT) * (1 - prog(f, xAt(lastHit) + 10, 8, EASE_IN_OUT)) : 0;
  const wallAt = T.s.g;
  const bbAt = T.word("g", "a billion billion takes");
  const yrsAt = T.word("g", "thirty-two years");
  const tenkAt = T.word("g", "For ten thousand digits");
  const uniAt = T.word("g", "the universe isn't nearly old enough");
  const wallO = vis(f, wallAt, T.s.h, 12, 10);

  /* --- boss card + ladder (h) --- */
  const bossAt = T.s.h;
  const bossO = vis(f, bossAt, T.s.i, 14, 12);
  const rungsAt = T.word("h", "Climb four small rungs");
  const rateAt = T.word("h", "we estimate about eighteen hundred");

  /* --- the gut check (i) --- */
  const buildAt = T.word("i", "Build a number digit by digit");
  const d3At = T.word("i", "with D three");
  const fourAt = T.word("i", "four");
  const sevenAt = T.word("i", "seven");
  const qAt = T.word("i", "What's the least you must remember?");

  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- the odometer ---------------- */}
      {odoO > 0 ? (
        <div style={{ ...FULL, opacity: odoO }}>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 252, textAlign: "center", opacity: prog(f, rollAt, 12, SOFT) }}>
            <Label color={C.text} size={30}>
              EVERY NUMBER FROM <span style={{ color: C.cyan }}>1</span> UP TO <span style={{ color: C.cyan }}>K</span>
            </Label>
          </div>
          <div style={{ position: "absolute", left: 584, top: 318, width: 752, height: 236, background: `linear-gradient(160deg, ${C.panel2}, ${C.bgDeep})`, border: `2px solid ${mixCss(C.line, odoColor, Math.max(g23, g24))}`, clipPath: cut(24), boxShadow: `0 20px 60px ${alpha("#000", 0.45)}` }} />
          <Odo x={612} y={344} n={5} R={R} w={128} h={184} gap={14} color={odoColor} glow={Math.max(g23, g24)} />
          <Tag at={ruleAt} x={960} y={588} center>
            <Label color={C.text} size={36}>
              LUCKY = DIGITS ADD UP TO A <span style={{ color: C.amber }}>MULTIPLE OF D</span>
            </Label>
          </Tag>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 650, display: "flex", justifyContent: "center" }}>
            <Morph
              states={[
                { at: -1e6, text: <span /> },
                {
                  at: dAt,
                  text: (
                    <div style={{ width: 1100, textAlign: "center" }}>
                      <Chip text="D = 5" color={C.amber} size={30} />
                    </div>
                  ),
                },
                {
                  at: plusAt,
                  text: (
                    <div style={{ ...MONO, fontSize: 44, color: C.mint, width: 1100, textAlign: "center" }}>
                      2 + 3 = 5 <span style={{ ...HEAD, fontSize: 30 }}>· LUCKY ✓</span>
                    </div>
                  ),
                },
                {
                  at: r24,
                  text: (
                    <div style={{ ...MONO, fontSize: 44, color: C.red, width: 1100, textAlign: "center" }}>
                      2 + 4 = 6 <span style={{ ...HEAD, fontSize: 30 }}>· NOT A MULTIPLE OF 5 ✗</span>
                    </div>
                  ),
                },
              ]}
              style={{ width: 1100 }}
            />
          </div>
          {/* the readings so far */}
          {Array.from({ length: 24 }, (_, k) => k + 1).map((n) => {
            const at = tN(n) + 6;
            const t = prog(f, at, 10, SOFT);
            if (t <= 0) return null;
            const li = lucky.indexOf(n);
            const lt = li >= 0 ? prog(f, countAt + li * 6, 10, SOFT) : 0;
            return (
              <div
                key={n}
                style={{
                  position: "absolute",
                  left: 196 + (n - 1) * 64,
                  top: 772,
                  width: 56,
                  height: 56,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  ...MONO,
                  fontSize: 24,
                  color: mixCss(C.muted, C.bg, lt),
                  background: lt > 0 ? alpha(C.mint, 0.9 * lt) : alpha(C.text, 0.05),
                  border: `2px solid ${mixCss(C.line, C.mint, lt)}`,
                  clipPath: cut(8),
                  opacity: t,
                  translate: `0px ${(1 - t) * -14}px`,
                  boxShadow: lt > 0 ? `0 0 ${18 * lt}px ${alpha(C.mint, 0.5)}` : undefined,
                }}
              >
                {n}
              </div>
            );
          })}
          <Tag at={countAt + 26} x={960} y={858} center>
            <Label color={C.amber} size={30}>
              4 LUCKY SO FAR · HOW MANY UP TO K?
            </Label>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- the solver's loop: big, then docked in the corner ---------------- */}
      <LoopRing
        keys={loopKeys}
        big={{
          at: T.s.d + 2,
          dock: T.s.e - 14,
          nodeAts: LOOP.map((_, i) => T.s.d + 16 + i * 8),
          glowAt: [
            { step: 1, at: T.word("d", "from constraints") },
            { step: 7, at: T.word("d", "to stress test") },
          ],
        }}
      />

      {/* ---------------- step 1: constraints ---------------- */}
      {conO > 0 ? (
        <div style={{ ...FULL, opacity: conO }}>
          <div style={{ position: "absolute", left: 170, top: 286, width: 790, height: 400, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22), translate: `0px ${(1 - prog(f, conAt, 14, SOFT)) * 20}px` }}>
            <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
            <div style={{ position: "absolute", left: 36, top: 84, opacity: prog(f, kAt, 12, SOFT), translate: `${(1 - prog(f, kAt, 12, SOFT)) * 20}px 0px` }}>
              <div style={{ ...MONO, fontSize: 52, color: C.text }}>
                1 ≤ K &lt; 10<sup style={{ fontSize: 30 }}>10000</sup>
              </div>
              <div style={{ ...HEAD, fontSize: 26, color: C.amber, marginTop: 4 }}>K HAS UP TO 10,000 DIGITS</div>
            </div>
            <div style={{ position: "absolute", left: 36, top: 216, opacity: prog(f, kAt + 12, 12, SOFT), ...MONO, fontSize: 52, color: C.text }}>1 ≤ D ≤ 100</div>
            <div style={{ position: "absolute", left: 36, top: 300, opacity: prog(f, kAt + 22, 12, SOFT), ...MONO, fontSize: 32, color: C.muted }}>print the count % 1,000,000,007</div>
          </div>
          <Tag at={walkAt} x={1040} y={300}>
            <Label color={C.mint} size={30}>
              WALK ITS DIGITS
            </Label>
            <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 6 }}>
              <Big size={96} color={C.mint}>
                10,000 DIGITS
              </Big>
              <Check ok size={70} />
            </div>
          </Tag>
          <Tag at={neverAt} x={1040} y={480}>
            <Label color={C.red} size={30}>
              NEVER ITS NUMBERS
            </Label>
            <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 6 }}>
              <Big size={80} color={C.red}>
                <Strike at={neverAt + 14}>
                  ≈ 10<sup style={{ fontSize: 46 }}>10000</sup> NUMBERS
                </Strike>
              </Big>
              <Check ok={false} size={70} />
            </div>
          </Tag>
          {/* a real K from the tests: 10,000 digits */}
          <div style={{ position: "absolute", left: 170, top: 738, width: 1640, opacity: prog(f, kAt + 6, 14, SOFT) }}>
            <Label size={22}>ONE K FROM THE BOSS TESTS · {fmt(N.open.bigKLen)} DIGITS</Label>
            <div style={{ position: "relative", marginTop: 10, height: 64, overflow: "hidden", background: alpha("#081017", 0.85), border: `2px solid ${C.line}`, clipPath: cut(12) }}>
              <div style={{ position: "absolute", left: 24 - (f - kAt) * 2.2, top: 12, ...MONO, fontSize: 34, color: C.text, letterSpacing: 2 }}>
                K = {N.open.bigK}
                {N.open.bigK}
              </div>
              <div style={{ position: "absolute", right: 0, top: 0, width: 220, height: 64, background: `linear-gradient(90deg, transparent, ${alpha("#081017", 0.98)})` }} />
            </div>
          </div>
        </div>
      ) : null}

      {/* ---------------- step 2: brute force (the oracle) ---------------- */}
      <CodeBlock
        x={170}
        y={290}
        w={850}
        fontSize={28}
        title="brute.py  ·  the oracle"
        code={N.open.brute.code}
        appearAt={bruteAt}
        disappearAt={T.s.h}
        keys={[
          { at: bruteAt, reveal: 6 },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6], color: C.amber, tag: "THE ORACLE" },
          { at: wallAt, hl: [3], color: C.red, tag: "ONE CHECK PER NUMBER" },
        ]}
      />
      <Tag at={oracleAt + 6} until={wallAt} x={170} y={700}>
        <Chip text="ORACLE · YOU'LL TEST AGAINST IT IN STEP 7" color={C.amber} size={26} />
      </Tag>
      {runO > 0 ? (
        <div style={{ ...FULL, opacity: runO }}>
          <div style={{ position: "absolute", left: 1110, top: 300, ...MONO, fontSize: 40, color: C.muted, opacity: prog(f, shortAt + 10, 12, SOFT) }}>
            &gt;&gt;&gt; brute(<span style={{ color: C.text }}>25</span>, <span style={{ color: C.text }}>5</span>)
          </div>
          {/* the loop at work: x runs 1 .. 25, every lucky x lands in the tally */}
          <div style={{ position: "absolute", left: 1110, top: 380, display: "flex", alignItems: "center", gap: 18, opacity: prog(f, scanAt - 6, 10, SOFT) }}>
            <span style={{ ...MONO, fontSize: 38, color: C.muted }}>x =</span>
            <WheelRow vals={wheelValues(xR, 2)} w={84} h={118} gap={10} fontSize={84} color={hitGlow > 0 ? mixCss(C.text, C.mint, hitGlow) : C.text} glow={hitGlow} />
            <div style={{ marginLeft: 26 }}>
              <Label size={22}>LUCKY SO FAR</Label>
              <div style={{ marginTop: 6 }}>
                <Wheel v={glide(f, [{ at: -1e6, v: 0 }, ...N.open.brute.which.map((n, k) => ({ at: xAt(n), v: k + 1 }))], 12, (t) => 0.5 - 0.5 * Math.cos(Math.PI * t))} w={84} h={118} fontSize={84} color={C.mint} glow={hitGlow} />
              </div>
            </div>
          </div>
          <div style={{ position: "absolute", left: 1110, top: 540, display: "flex", gap: 14 }}>
            {N.open.brute.which.map((n) => {
              const t = prog(f, xAt(n) + 4, 10, SOFT);
              return (
                <div key={n} style={{ opacity: t, translate: `0px ${(1 - t) * 12}px` }}>
                  <CodeChip text={String(n)} color={C.mint} size={34} />
                </div>
              );
            })}
            <span style={{ alignSelf: "center", ...MONO, fontSize: 36, color: C.mint, marginLeft: 12, opacity: prog(f, givesAt, 10, SOFT) }}>→ returns {N.open.brute.result}</span>
          </div>
          <div style={{ position: "absolute", left: 1110, top: 630, ...HEAD, fontSize: 26, color: C.mint, opacity: prog(f, givesAt + 30, 12, SOFT) }}>CORRECT · EVERY TIME · ON SMALL K</div>
        </div>
      ) : null}

      {/* ---------------- the wall ---------------- */}
      {wallO > 0 ? (
        <div style={{ ...FULL, opacity: wallO }}>
          <div style={{ position: "absolute", left: 1110, top: 290, opacity: prog(f, wallAt + 4, 12, SOFT) }}>
            <Label>A BILLION CHECKS A SECOND</Label>
          </div>
          <Tag at={bbAt} x={1110} y={340}>
            <div style={{ ...MONO, fontSize: 36, color: C.text }}>
              K = 10<sup style={{ fontSize: 22 }}>18</sup>
            </div>
          </Tag>
          <Tag at={yrsAt} x={1110} y={392}>
            <Big size={100} color={C.amber}>
              ≈ {N.open.wall.yearsBillionBillion} YEARS
            </Big>
          </Tag>
          <Tag at={tenkAt} x={1110} y={530}>
            <div style={{ ...MONO, fontSize: 36, color: C.text }}>K WITH 10,000 DIGITS</div>
          </Tag>
          <Tag at={tenkAt + 14} x={1110} y={582}>
            <Big size={100} color={C.red}>
              ≈ {N.open.wall.bigMantissa} × 10<sup style={{ fontSize: 56 }}>{N.open.wall.bigExp}</sup> YEARS
            </Big>
          </Tag>
          <Tag at={uniAt} x={1110} y={720}>
            <Label size={30} color={C.muted}>
              THE UNIVERSE SO FAR: ≈ 1.4 × 10<sup style={{ fontSize: 18 }}>10</sup> YEARS
            </Label>
          </Tag>
          <Stamp text="THE WALL" at={uniAt + 24} x={1330} y={800} size={104} rotate={-6} />
        </div>
      ) : null}

      {/* ---------------- the boss + the ladder ---------------- */}
      {bossO > 0 ? (
        <div style={{ ...FULL, opacity: bossO }}>
          <div
            style={{
              position: "absolute",
              left: 170,
              top: 300,
              width: 820,
              padding: "34px 40px",
              boxSizing: "border-box",
              background: `linear-gradient(150deg, ${alpha(C.red, 0.16)}, ${C.panelSolid} 60%)`,
              border: `3px solid ${C.red}`,
              clipPath: cut(26),
              translate: `0px ${(1 - prog(f, bossAt, 16, SOFT)) * 30}px`,
            }}
          >
            <div style={{ ...HEAD, fontSize: 28, color: C.red }}>BOSS · ATCODER EDPC S</div>
            <div style={{ fontFamily: FONT.display, fontSize: 110, lineHeight: 1, color: C.text, marginTop: 10, whiteSpace: "nowrap" }}>DIGIT SUM</div>
            {/* the rating, rolled up on odometer wheels: an estimate, not an official number */}
            <div style={{ position: "absolute", right: 40, top: 30, textAlign: "right", opacity: prog(f, rateAt - 4, 10, SOFT) }}>
              <Label size={20} color={C.red}>
                EST. RATING
              </Label>
              <div style={{ marginTop: 8 }}>
                <WheelRow vals={[1, 8, 0, 0].map((d, i) => rollV(f, rateAt + i * 4, d - 3, d, 30))} w={52} h={76} gap={6} fontSize={56} color={C.text} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 14, marginTop: 22 }}>
              <Chip text="≈1800 EST." color={C.red} solid size={26} />
              <Chip text="K: UP TO 10,000 DIGITS" color={C.text} size={26} />
              <Chip text="D ≤ 100" color={C.text} size={26} />
            </div>
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, color: C.muted, marginTop: 26, opacity: prog(f, bossAt + 10, 12, SOFT) }}>No official rating: 1800 is our estimate.</div>
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, color: C.text, marginTop: 8, opacity: prog(f, T.word("h", "Don't fight it head on"), 12, SOFT) }}>Don't fight it head on.</div>
          </div>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, rungsAt - 10, 14, SOFT) }}>
            <line x1={1180} x2={1180} y1={280} y2={880} stroke={alpha(C.text, 0.3)} strokeWidth={6} />
            <line x1={1720} x2={1720} y1={280} y2={880} stroke={alpha(C.text, 0.3)} strokeWidth={6} />
          </svg>
          {RUNGS.map((r, i) => {
            const t = prog(f, rungsAt + i * 7, 12, SOFT);
            return (
              <div
                key={r.n}
                style={{
                  position: "absolute",
                  left: 1150,
                  top: 760 - i * 140,
                  width: 600,
                  height: 80,
                  display: "flex",
                  alignItems: "center",
                  gap: 22,
                  padding: "0 26px",
                  boxSizing: "border-box",
                  background: mixCss(C.panel, alpha(C.mint, 0.12), t),
                  border: `3px solid ${mixCss(C.line, C.mint, t)}`,
                  clipPath: cut(12),
                  opacity: 0.35 + 0.65 * t,
                  translate: `${(1 - t) * 30}px 0px`,
                }}
              >
                <span style={{ fontFamily: FONT.display, fontSize: 50, color: C.mint, lineHeight: 1 }}>R{r.n}</span>
                <span style={{ ...HEAD, fontSize: 28, color: C.text }}>{r.name}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* ---------------- step 3: small cases (the gut check) ---------------- */}
      <Tag at={T.s.i + 4} x={960} y={262} center>
        <Label color={C.text} size={32}>
          BUILD A NUMBER DIGIT BY DIGIT
        </Label>
      </Tag>
      <Tag at={d3At} x={960} y={318} center>
        <Chip text="D = 3" color={C.amber} size={30} />
      </Tag>
      {f >= buildAt ? (
        <div style={{ ...FULL, opacity: prog(f, buildAt, 12, SOFT) }}>
          {[0, 1, 2].map((k) => {
            const x = 715 + k * 170;
            const land = k === 0 ? fourAt - 14 : sevenAt - 14;
            return (
              <div key={k} style={{ position: "absolute", left: x, top: 392 }}>
                {k < 2 ? <Wheel v={spinLand(f, 0, buildAt, land, k === 0 ? 4 : 7, 0.06)} w={150} h={210} fontSize={140} /> : <Wheel v={0} face="?" w={150} h={210} fontSize={140} />}
              </div>
            );
          })}
        </div>
      ) : null}
      <Tag at={qAt} x={960} y={656} center>
        <Label color={C.amber} size={40}>
          WHAT'S THE LEAST YOU MUST REMEMBER ABOUT 4 7 ?
        </Label>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 02 · RUNG 1 — COUNT, DON'T LIST                                          *
 * ======================================================================= */
const R1G: GridGeo = { x: 170, y: 350, cw: 150, ch: 104, gx: 14, gy: 52, labelW: 200, headH: 48 };

export const R1: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  /* a: the lock */
  const lockAt = T.word("a", "A lock with n dials");
  const howAt = T.word("a", "How many codes");
  const sumAt = T.word("a", "add up to exactly S");
  /* b: two dials, sum three */
  const codeAts = [T.word("b", "zero three"), T.word("b", "one two"), T.word("b", "two one"), T.word("b", "three zero")];
  const fourAt = T.word("b", "Four.");
  const fiftyAt = T.word("b", "But fifty dials");
  /* c: reduce */
  const e04At = T.word("c", "episode four's DP");
  const lockOut = e04At - 4; // the 10^50 wall stays up while "reduce it to something you know" is said
  const tableAt = T.word("c", "Add one dial at a time");
  const waysAt = T.word("c", "ways[s]");
  /* d: fill */
  const row0 = T.s.d;
  const row1 = T.word("d", "One dial");
  const two = T.word("d", "Two dials");
  const lastAt = T.word("d", "if the last dial shows d");
  const firstAt = T.word("d", "the first shows three minus d");
  /* e: add up */
  const termAts = [T.s.e, T.word("e", "plus one"), T.word("e", "plus one", 1), T.word("e", "plus one", 2)];
  const sum4 = T.word("e", "four");
  const listedAt = T.word("e", "counted, never listed");
  const passesAt = T.word("e", "And fifty dials is just fifty passes");

  // wheel values: a slow spin in (a), settle on a whole digit at (b), then roll forward to each code
  const spin = [0.09, 0.135, 0.06]; // digits per scene frame (about 2-4 digits a second)
  const bAt = T.s.b;
  const vAt = (i: number) => {
    const v0 = (Math.min(f, bAt) - T.s.a) * spin[i];
    if (f < bAt) return v0;
    let cur = Math.ceil(v0);
    const keys = [
      { at: -1e9, v: v0 },
      { at: bAt, v: cur },
    ];
    ["03", "12", "21", "30"].forEach((c, k) => {
      cur = rollTo(cur, Number(c[i] ?? 0));
      keys.push({ at: codeAts[k] - 8, v: cur });
    });
    return glide(f, keys, 14);
  };
  const third = 1 - prog(f, bAt, 12, EASE_IN_OUT);
  const lockO = vis(f, T.s.a + 6, lockOut, 14, 10);
  const R1R = N.r1.rows;
  const cells: GCell[][] = [
    R1R[0].map((v, c) => ({ v, at: row0 + 6 + c * 3, color: c === 0 ? C.mint : C.dim })),
    R1R[1].map((v, c) => ({ v, at: row1 + 6 + c * 4, color: C.text })),
    R1R[2].map((v, c) => (c === 3 ? { v: f < sum4 ? "?" : v, at: two + 4, color: f < sum4 ? C.amber : C.mint } : { v, at: listedAt - 4 + c * 4, color: C.muted })),
  ];
  return (
    <>
      <Tag at={T.s.a + 16} until={T.s.c} x={1810} y={252} right>
        <Label size={22}>PRACTICE · LEETCODE 1155</Label>
      </Tag>
      {/* ---------------- the lock ---------------- */}
      {lockO > 0 ? (
        <div style={{ ...FULL, opacity: lockO }}>
          <div style={{ position: "absolute", left: 170, top: 330, width: mix(436, 302, prog(f, bAt, 14, EASE_IN_OUT)), height: 222, background: `linear-gradient(160deg, ${C.panel2}, ${C.bgDeep})`, border: `2px solid ${C.line}`, clipPath: cut(22) }} />
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ position: "absolute", left: 194 + i * 134, top: 356, opacity: i === 2 ? third : 1 }}>
              <Wheel v={vAt(i)} w={120} h={170} />
            </div>
          ))}
          <Tag at={lockAt} until={bAt} x={680} y={344}>
            <Label color={C.text} size={36}>
              n DIALS · EACH SHOWS 0–9
            </Label>
          </Tag>
          <Tag at={howAt} until={bAt} x={680} y={404}>
            <Label size={32}>10ⁿ CODES IN ALL</Label>
          </Tag>
          <Tag at={sumAt} until={bAt} x={680} y={466}>
            <Label color={C.amber} size={40}>
              HOW MANY HAVE DIGIT SUM = S ?
            </Label>
          </Tag>
          {/* b: two dials, sum three */}
          <Tag at={bAt + 4} x={170} y={262}>
            <div style={{ display: "flex", gap: 14 }}>
              <Chip text="2 DIALS" color={C.text} size={26} />
              <Chip text="DIGIT SUM = 3" color={C.amber} size={26} />
            </div>
          </Tag>
          {N.r1.codes.map((c, k) => {
            const t = prog(f, codeAts[k] + 4, 10, SOFT);
            if (t <= 0) return null;
            return (
              <div key={c} style={{ position: "absolute", left: 560 + k * 150, top: 396, opacity: t, translate: `0px ${(1 - t) * 16}px` }}>
                <CodeChip text={c} color={C.mint} size={44} />
              </div>
            );
          })}
          <Tag at={fourAt} x={1170} y={372}>
            <Big size={110} color={C.mint}>
              = {N.r1.answer} CODES
            </Big>
          </Tag>
          <Tag at={fiftyAt} x={170} y={620}>
            <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
              <Big size={104} color={C.red}>
                {N.r1.dials50} DIALS → 10<sup style={{ fontSize: 58 }}>50</sup> CODES
              </Big>
              <Check ok={false} size={80} />
            </div>
            <Label color={C.red} size={30} style={{ marginTop: 10 }}>
              LISTING THEM IS HOPELESS
            </Label>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- step 4: reduce — a tally per digit sum ---------------- */}
      <Tag at={e04At + 6} until={T.s.e} x={170} y={252}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Label color={C.cyan} size={24}>
            EPISODE 4 · THE DP RECIPE
          </Label>
          {["STATE", "TRANSITION", "BASE", "ORDER", "ANSWER"].map((s) => (
            <Chip key={s} text={s} color={C.cyan} size={20} />
          ))}
        </div>
      </Tag>
      <Tag at={waysAt} x={370} y={306}>
        <div style={{ ...MONO, fontSize: 28, color: C.text }}>
          <span style={{ color: C.amber }}>ways[s]</span> = codes so far with digit sum s
        </div>
      </Tag>
      <Grid g={R1G} at={tableAt} cols={["s = 0", "s = 1", "s = 2", "s = 3"]} rows={["0 DIALS", "1 DIAL", "2 DIALS"]} rowAt={[tableAt, tableAt + 4, tableAt + 8]} cells={cells} hl={[
        { r: 0, c: 0, at: row0 + 6, until: row1, color: C.mint },
        { r: 2, c: 3, at: two + 2, color: C.red },
        ...[0, 1, 2, 3].map((k) => ({ r: 1, c: 3 - k, at: lastAt + k * 6, until: listedAt, color: C.amber, badge: `d=${k}` })),
        { r: 2, c: 3, at: sum4, color: C.mint },
      ]} />
      {/* right panel: what each row means */}
      <div style={{ position: "absolute", left: 1080, top: 384 }}>
        <Morph
          states={[
            { at: -1e6, text: <span /> },
            {
              at: row0 + 4,
              text: (
                <div>
                  <Label color={C.mint}>BASE · 0 DIALS</Label>
                  <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.text, marginTop: 8 }}>one empty code, digit sum 0</div>
                </div>
              ),
            },
            {
              at: row1 + 4,
              text: (
                <div>
                  <Label color={C.text}>1 DIAL</Label>
                  <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.text, marginTop: 8 }}>0, 1, 2, 3: one code per sum</div>
                </div>
              ),
            },
            {
              at: two + 4,
              text: (
                <div>
                  <Label color={C.amber}>TRANSITION · THE LAST DIAL</Label>
                  <div style={{ ...MONO, fontSize: 32, color: C.text, marginTop: 10 }}>
                    last dial d → first dial 3 − d
                  </div>
                </div>
              ),
            },
          ]}
        />
      </div>
      {/* new[3] = ways[3] + ways[2] + ways[1] + ways[0] */}
      <div style={{ position: "absolute", left: 1080, top: 520, opacity: prog(f, lastAt, 12, SOFT) * (1 - prog(f, passesAt - 6, 10, EASE_IN_OUT)) }}>
        <div style={{ ...MONO, fontSize: 30, color: C.muted }}>codes with sum 3 on 2 dials =</div>
        <div style={{ display: "flex", gap: 14, marginTop: 14, alignItems: "baseline" }}>
          {[0, 1, 2, 3].map((k) => {
            const t = prog(f, lastAt + k * 6 + 4, 10, SOFT);
            const lit = prog(f, termAts[k], 8, SOFT);
            return (
              <React.Fragment key={k}>
                {k > 0 ? <span style={{ ...MONO, fontSize: 34, color: C.muted, opacity: t }}>+</span> : null}
                <span style={{ opacity: t, textAlign: "center" }}>
                  <span style={{ display: "block", fontFamily: FONT.display, fontSize: 64, lineHeight: 1, color: mixCss(C.text, C.amber, lit) }}>1</span>
                  <span style={{ display: "block", ...MONO, fontSize: 20, color: C.amber }}>d={k}</span>
                </span>
              </React.Fragment>
            );
          })}
          <span style={{ ...MONO, fontSize: 34, color: C.muted, opacity: prog(f, sum4, 10, SOFT) }}>=</span>
          <span style={{ fontFamily: FONT.display, fontSize: 84, lineHeight: 1, color: C.mint, opacity: prog(f, sum4, 10, SOFT) }}>4</span>
        </div>
        <div style={{ ...HEAD, fontSize: 24, color: C.amber, marginTop: 10, opacity: prog(f, firstAt, 12, SOFT) }}>FIRST DIAL SHOWS 3 − d</div>
      </div>
      <Tag at={listedAt} x={170} y={846}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Label size={24} style={{ marginRight: 6 }}>
            THE 4 CODES
          </Label>
          {N.r1.codes.map((c) => (
            <CodeChip key={c} text={c} color={C.mint} size={30} />
          ))}
        </div>
      </Tag>
      <Tag at={passesAt} x={1080} y={500}>
        <Label>50 DIALS</Label>
        <Big size={92} color={C.mint} style={{ marginTop: 6 }}>
          50 PASSES ✓
        </Big>
        <div style={{ ...MONO, fontSize: 26, color: C.muted, marginTop: 6 }}>each: (S + 1) sums × 10 digits</div>
        <Big size={70} color={C.red} style={{ marginTop: 24 }}>
          <Strike at={passesAt + 16}>
            10<sup style={{ fontSize: 40 }}>50</sup> CODES TO LIST
          </Strike>
        </Big>
      </Tag>
      <LoopRing visited={[1, 2]} keys={[{ at: 0, step: 3 }, { at: T.s.c, step: 4 }]} />
    </>
  );
};

/* ======================================================================= *
 * 03 · RUNG 2 — ONLY THE REMAINDER                                         *
 * ======================================================================= */
const R2G: GridGeo = { x: 170, y: 330, cw: 170, ch: 100, gx: 16, gy: 52, labelW: 200, headH: 48 };
const R2G4: GridGeo = { x: 170, y: 330, cw: 150, ch: 100, gx: 14, gy: 52, labelW: 200, headH: 48 };

export const R2: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  /* a + b: the sums would need 90,001 columns */
  const divAt = T.word("a", "Now count the codes");
  const zoomAt = T.s.b + 6;
  const zoom = prog(f, zoomAt, 80, EASE_IN_OUT);
  const stripO = vis(f, T.s.a + 10, T.s.c, 12, 10);
  /* c: small cases — twins */
  const twAt = T.s.c;
  const aAt = T.word("c", "Four, seven sums to eleven");
  const bAt = T.word("c", "and two sums to two");
  const modAt = T.word("c", "Mod three, both leave two");
  const appAt = T.word("c", "Append a one");
  const multAt = T.word("c", "twelve and three");
  /* d: prove it */
  const tailAt = T.word("d", "Any tail adds the same to both sums");
  const eqAt = T.word("d", "so their remainders stay equal");
  const sameAt = T.word("d", "Same remainder, same future");
  const twinsO = vis(f, twAt + 2, T.s.e, 12, 10);
  /* e + f: the remainder table */
  const tabAt = T.s.e;
  const ruleAt = T.word("e", "A digit d moves r");
  const groupsAt = T.word("e", "r plus d, mod D");
  const one = T.word("f", "one dial gives four, three, three");
  const twoAt = T.word("f", "Two dials");
  const t34 = T.word("f", "thirty-four");
  const t33a = T.word("f", "thirty-three");
  const t33b = T.word("f", "thirty-three", 1);
  const bruteAt = T.word("f", "The brute force agrees");
  const tab3Out = T.s.g - 10;
  /* g + h: D = 4 */
  const tab4At = T.s.g - 4;
  const h25 = T.s.h;
  const prodAts = [T.word("h", "Three times three"), T.word("h", "plus three times two"), T.word("h", "plus two times two"), T.word("h", "plus two times three")];
  const restAt = Math.max(prodAts[3] + 30, T.e.h - 24);
  const R2R = N.r2.rows;
  const C4 = N.r2.cp;
  const groupCol = [C.cyan, C.amber, C.violet];
  const cells3: GCell[][] = [
    R2R[0].map((v, c) => ({ v, at: tabAt + 14 + c * 3, color: c === 0 ? C.mint : C.dim })),
    R2R[1].map((v, c) => ({ v, at: one + 4 + c * 8, color: C.text })),
    R2R[2].map((v, c) => ({ v, at: c === 0 ? t34 : c === 1 ? t33a : t33b, color: c === 0 ? C.mint : C.text })),
  ];
  const cells4: GCell[][] = [
    C4.rows[0].map((v, c) => ({ v, at: tab4At + 8 + c * 2, color: c === 0 ? C.mint : C.dim })),
    C4.rows[1].map((v, c) => ({ v, at: tab4At + 12 + c * 3, color: C.text })),
    C4.rows[2].map((v, c) => (c === 0 ? { v: f < h25 ? "?" : v, at: tab4At + 16, color: f < h25 ? C.amber : C.mint } : { v, at: restAt + c * 4, color: C.muted })),
  ];
  const WIDE = 4; // first column width in the zoom strip
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4]} keys={[{ at: 0, step: 4 }, { at: T.s.c, step: 3 }, { at: T.s.d, step: 5 }]} />
      <Tag at={T.s.a + 16} until={T.s.c} x={1810} y={252} right>
        <Label size={22}>PRACTICE · LEETCODE 1262</Label>
      </Tag>
      <Tag at={divAt} until={T.s.c} x={170} y={262}>
        <Label color={C.text} size={40}>
          COUNT CODES WITH <span style={{ color: C.amber }}>DIGIT SUM % D == 0</span>
        </Label>
      </Tag>
      {/* ---------------- one column per sum: 90,001 of them ---------------- */}
      {stripO > 0 ? (
        <div style={{ ...FULL, opacity: stripO }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            {(() => {
              const cw = mix(150, 2.2, zoom);
              const gap = mix(14, 1.4, zoom);
              const n = Math.min(560, Math.ceil(1640 / (cw + gap)) + 1);
              const melt = prog(zoom, 0.45, 0.3, EASE_IN_OUT); // 0..1 as the columns get thin
              const band = (
                <rect key="band" x={170} y={390} width={1640} height={130} fill={`url(#r2band)`} opacity={melt} />
              );
              const cols = Array.from({ length: n }).map((_, i) => {
                const x = 170 + i * (cw + gap);
                if (x > 1810) return null;
                const fade = x > 1500 ? 1 - (x - 1500) / 310 : 1;
                return <rect key={i} x={x} y={390} width={cw} height={130} fill={alpha(i < WIDE ? C.amber : C.text, i < WIDE ? 0.22 : mix(0.12, 0.3, zoom))} stroke={alpha(i < WIDE ? C.amber : C.text, 0.5)} strokeWidth={1.5 * (1 - melt)} opacity={fade * (1 - melt)} />;
              });
              return [cols, band];
            })()}
            <defs>
              <linearGradient id="r2band" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor={alpha(C.amber, 0.3)} />
                <stop offset="3%" stopColor={alpha(C.text, 0.2)} />
                <stop offset="80%" stopColor={alpha(C.text, 0.16)} />
                <stop offset="100%" stopColor={alpha(C.text, 0)} />
              </linearGradient>
            </defs>
          </svg>
          {["s = 0", "s = 1", "s = 2", "s = 3"].map((s, i) => (
            <div key={s} style={{ position: "absolute", left: 170 + i * 164, width: 150, top: 432, textAlign: "center", ...MONO, fontSize: 26, color: C.text, opacity: (1 - prog(f, zoomAt, 18, SOFT)) * prog(f, T.s.a + 14 + i * 3, 10, SOFT) }}>
              {s}
            </div>
          ))}
          <div style={{ position: "absolute", left: 170, top: 336, opacity: prog(f, T.s.a + 12, 12, SOFT) }}>
            <Label>RUNG 1'S TALLY · ONE COLUMN PER DIGIT SUM</Label>
          </div>
          <Tag at={zoomAt + 30} x={170} y={560}>
            <div style={{ ...MONO, fontSize: 32, color: C.muted }}>10,000 digits × up to 9 each → sums 0 … 90,000</div>
          </Tag>
          <Tag at={zoomAt + 44} x={170} y={620}>
            <Big size={110} color={C.red}>
              {fmt(N.r2.columns)} COLUMNS
            </Big>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- small cases: twins ---------------- */}
      {twinsO > 0 ? (
        <div style={{ ...FULL, opacity: twinsO }}>
          {/* prefix A: 4 7 */}
          <Tile x={300} y={330} d="4" at={aAt - 4} w={110} h={150} />
          <Tile x={424} y={330} d="7" at={aAt} w={110} h={150} />
          {/* prefix B: 2 */}
          <Tile x={424} y={560} d="2" at={bAt} w={110} h={150} />
          {/* the appended 1, then any tail */}
          {[330, 560].map((y, k) => {
            const t = prog(f, appAt + k * 4, 12, SOFT);
            const tl = prog(f, tailAt, 14, EASE_IN_OUT);
            if (t <= 0) return null;
            return (
              <div key={y} style={{ position: "absolute", left: 548, top: y, opacity: t, translate: `${(1 - t) * 30}px 0px` }}>
                <div style={{ opacity: 1 - tl }}>
                  <Wheel v={0} face="1" faceColor={C.cyan} w={110} h={150} fontSize={100} />
                </div>
                {tl > 0 ? (
                  <div style={{ position: "absolute", left: 0, top: 0, width: 190, height: 150, opacity: tl, border: `3px dashed ${C.cyan}`, display: "flex", alignItems: "center", justifyContent: "center", ...HEAD, fontSize: 30, color: C.cyan, background: alpha(C.cyan, 0.08) }}>
                    ANY TAIL
                  </div>
                ) : null}
              </div>
            );
          })}
          {/* sums */}
          {[
            { y: 352, at: aAt + 6, a: "4 + 7 = 11", b: "4 + 7 + 1 = 12", c: "11 + tail" },
            { y: 582, at: bAt + 6, a: "2 = 2", b: "2 + 1 = 3", c: "2 + tail" },
          ].map((r) => (
            <div key={r.y} style={{ position: "absolute", left: 790, top: r.y }}>
              <Morph
                states={[
                  { at: -1e6, text: <span /> },
                  { at: r.at, text: <div style={{ ...MONO, fontSize: 44, color: C.text }}>{r.a}</div> },
                  {
                    at: multAt,
                    text: (
                      <div style={{ ...MONO, fontSize: 44, color: C.mint }}>
                        {r.b} <Check ok size={44} />
                      </div>
                    ),
                  },
                  { at: tailAt + 6, text: <div style={{ ...MONO, fontSize: 44, color: C.cyan }}>{r.c}</div> },
                ]}
              />
            </div>
          ))}
          {/* remainders */}
          {[
            { y: 340, txt: "11 % 3 = 2" },
            { y: 570, txt: "2 % 3 = 2" },
          ].map((r, k) => (
            <Tag key={r.y} at={modAt + k * 6} until={appAt} x={1300} y={r.y}>
              <div style={{ padding: "12px 20px 8px", ...MONO, fontSize: 40, color: C.amber, border: `3px solid ${C.amber}`, background: alpha(C.amber, 0.1), clipPath: cut(12) }}>{r.txt}</div>
            </Tag>
          ))}
          <Tag at={multAt + 10} until={tailAt} x={1300} y={466}>
            <Label color={C.mint} size={30}>
              BOTH MULTIPLES OF 3
            </Label>
          </Tag>
          <Tag at={eqAt} x={790} y={466}>
            <div style={{ ...MONO, fontSize: 34, color: C.text }}>
              (11 + tail) % 3 <span style={{ color: C.amber }}>==</span> (2 + tail) % 3
            </div>
          </Tag>
          <Tag at={sameAt} x={170} y={772}>
            <Big size={88} color={C.text}>
              SAME REMAINDER <span style={{ color: C.amber }}>→</span> SAME FUTURE
            </Big>
          </Tag>
          <Tag at={sameAt + 30} x={170} y={872}>
            <Chip text="SO KEEP D COUNTERS, NOT 90,001" color={C.mint} size={26} />
          </Tag>
          <Tag at={twAt + 4} until={T.s.d} x={170} y={262}>
            <Label color={C.text} size={30}>
              TWO PREFIXES · D = 3
            </Label>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- the remainder table (D = 3) ---------------- */}
      <Tag at={tabAt + 4} until={tab3Out} x={370} y={286}>
        <div style={{ ...MONO, fontSize: 26, color: C.text }}>
          <span style={{ color: C.amber }}>ways[r]</span> = codes with digit sum % 3 == r
        </div>
      </Tag>
      <Grid g={R2G} at={tabAt + 6} until={tab3Out} cols={["r = 0", "r = 1", "r = 2"]} rows={["0 DIALS", "1 DIAL", "2 DIALS"]} rowAt={[tabAt + 6, one - 6, twoAt - 6]} cells={cells3} hl={[
        { r: 2, c: 0, at: twoAt, color: C.red },
        ...N.r2.contrib.map((k) => ({ r: 1, c: k.r, at: twoAt + 8 + k.r * 8, until: bruteAt, color: groupCol[(3 - k.r) % 3], badge: `×${k.digits.length}` })),
        { r: 2, c: 0, at: t34, color: C.mint },
      ]} />
      {/* rule + digit groups */}
      <Tag at={ruleAt} until={tab3Out} x={1010} y={330}>
        <div style={{ ...MONO, fontSize: 34, color: C.text }}>new[(r + d) % D] += ways[r]</div>
      </Tag>
      <div style={{ position: "absolute", left: 1010, top: 420, opacity: prog(f, groupsAt, 12, SOFT) * (1 - prog(f, twoAt, 10, EASE_IN_OUT)) }}>
        <Label size={24}>D = 3 · DIGITS BY WHAT THEY ADD, MOD 3</Label>
        {[0, 1, 2].map((g) => (
          <div key={g} style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16, opacity: prog(f, groupsAt + 6 + g * 6, 10, SOFT) }}>
            <span style={{ ...MONO, fontSize: 30, color: groupCol[g], width: 70 }}>+{g}</span>
            {(N.r2.groups as Record<string, number[]>)[String(g)].map((d) => (
              <span key={d} style={{ width: 52, height: 52, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 30, color: groupCol[g], border: `2px solid ${alpha(groupCol[g], 0.7)}`, background: alpha(groupCol[g], 0.1), clipPath: cut(6) }}>
                {d}
              </span>
            ))}
          </div>
        ))}
      </div>
      {/* the breakdown into r = 0 */}
      <div style={{ position: "absolute", left: 1010, top: 420, opacity: prog(f, twoAt + 4, 12, SOFT) * (1 - prog(f, tab3Out, 10, EASE_IN_OUT)) }}>
        <Label size={24}>2 DIALS · INTO r = 0</Label>
        {N.r2.contrib.map((c, k) => (
          <div key={k} style={{ display: "flex", alignItems: "baseline", gap: 16, marginTop: 14, opacity: prog(f, twoAt + 8 + k * 8, 10, SOFT) }}>
            <span style={{ ...MONO, fontSize: 28, color: C.muted, width: 70 }}>r {c.r}</span>
            <span style={{ ...MONO, fontSize: 28, color: groupCol[(3 - c.r) % 3], width: 190 }}>d {c.digits.join(" ")}</span>
            <span style={{ ...MONO, fontSize: 30, color: C.text }}>
              {c.count} × {c.digits.length} = {c.term}
            </span>
          </div>
        ))}
        <div style={{ ...MONO, fontSize: 34, color: C.mint, marginTop: 16, opacity: prog(f, t34, 10, SOFT) }}>
          {N.r2.contrib.map((c) => c.term).join(" + ")} = {R2R[2][0]}
        </div>
      </div>
      <Tag at={bruteAt} until={tab3Out} x={1010} y={790}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 20px", border: `2px solid ${C.mint}`, background: alpha(C.mint, 0.08), clipPath: cut(12) }}>
          <span style={{ ...HEAD, fontSize: 24, color: C.mint }}>ORACLE</span>
          <span style={{ ...MONO, fontSize: 28, color: C.text }}>multiples of 3 in 00…99 = {N.r2.multiples}</span>
          <Check ok size={36} />
        </div>
      </Tag>

      {/* ---------------- your turn: D = 4 ---------------- */}
      <Tag at={tab4At} x={370} y={286}>
        <div style={{ ...MONO, fontSize: 26, color: C.text }}>
          <span style={{ color: C.amber }}>ways[r]</span> = codes with digit sum % 4 == r
        </div>
      </Tag>
      <Grid g={R2G4} at={tab4At} cols={["r = 0", "r = 1", "r = 2", "r = 3"]} rows={["0 DIALS", "1 DIAL", "2 DIALS"]} cells={cells4} hl={[
        { r: 2, c: 0, at: tab4At + 16, color: C.amber },
        ...C4.contrib.map((k) => ({ r: 1, c: k.r, at: prodAts[k.r], until: restAt, color: C.amber, badge: `×${k.digits.length}` })),
        { r: 2, c: 0, at: h25, color: C.mint },
      ]} />
      <Tag at={tab4At + 6} x={1080} y={330}>
        <div style={{ ...MONO, fontSize: 34, color: C.text }}>new[(r + d) % 4] += ways[r]</div>
      </Tag>
      <div style={{ position: "absolute", left: 1080, top: 420, opacity: prog(f, h25, 12, SOFT) }}>
        <Label size={24}>2 DIALS · INTO r = 0</Label>
        {C4.contrib.map((c, k) => (
          <div key={k} style={{ display: "flex", alignItems: "baseline", gap: 16, marginTop: 14, opacity: prog(f, prodAts[k], 10, SOFT) }}>
            <span style={{ ...MONO, fontSize: 28, color: C.muted, width: 70 }}>r {c.r}</span>
            <span style={{ ...MONO, fontSize: 28, color: C.amber, width: 190 }}>d {c.digits.join(" ")}</span>
            <span style={{ ...MONO, fontSize: 30, color: C.text }}>
              {c.count} × {c.digits.length} = {c.term}
            </span>
          </div>
        ))}
        <div style={{ ...MONO, fontSize: 34, color: C.mint, marginTop: 16, opacity: prog(f, prodAts[3] + 16, 10, SOFT) }}>
          {C4.contrib.map((c) => c.term).join(" + ")} = {C4.rows[2][0]}
        </div>
      </div>
    </>
  );
};

/* ======================================================================= *
 * 04 · RUNG 3 — HUGE COUNTS, TINY NUMBERS                                  *
 * ======================================================================= */
const R3G: GridGeo = { x: 170, y: 300, cw: 128, ch: 90, gx: 12, gy: 26, labelW: 190, headH: 44 };

export const R3: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  /* a: pad with zeros */
  const n42 = T.s.a + 10;
  const padAt = T.word("a", "Pad numbers with zeros");
  const zAts = [T.word("a", "zero"), T.word("a", "zero", 1), T.word("a", "zero", 2)];
  const fourTwo = T.word("a", "four, two");
  /* b: codes = numbers, minus zero */
  const sumAt = T.s.b;
  const codesAt = T.word("b", "so the n-dial codes are just the numbers");
  const allZero = T.word("b", "One is all zeros");
  const dropAt = T.word("b", "drop it");
  const odoO = vis(f, padAt - 4, T.s.c, 12, 10);
  const roll = prog(f, allZero - 4, 26, EASE_IN_OUT);
  const zeroGlow = vis(f, allZero + 12, T.s.c, 8, 10);
  /* c: two dials, D five */
  const tabAt = T.s.c;
  const twentyAt = T.word("c", "twenty codes");
  const minusAt = T.word("c", "minus the zero code");
  const ninAt = T.word("c", "Nineteen.");
  const tabOut = T.s.d - 4;
  /* d: keep the remainder */
  const wallAt = T.s.d + 4;
  const keepAt = T.word("d", "Keep only its remainder");
  const afterAt = T.word("d", "after every dial");
  const collapse = prog(f, keepAt, 22, EASE_IN_OUT);
  /* e + f */
  const safeAt = T.s.e;
  const trapAt = T.s.f;
  const zmAt = T.word("f", "zero minus one is minus one");
  const reduceAt = T.word("f", "if the count reduces to zero");
  const subAt = T.word("f", "Subtract first, then take the modulo");
  const R3R = N.r3.rows;
  const cells: GCell[][] = R3R.map((row, i) => row.map((v, c) => ({ v, at: tabAt + 4 + i * 8 + c * 2, color: i === 2 && c === 0 ? C.amber : i === 0 && c === 0 ? C.mint : i === 0 ? C.dim : C.text })));
  // wheels: the 4 and the 2 roll up as 42 arrives, each zero rolls into place on its word; then 4 and 2 go back to 0
  const odoVals = [
    rollV(f, zAts[0] - 4, 8, 10, 20),
    rollV(f, zAts[1] - 4, 8, 10, 20),
    rollV(f, zAts[2] - 4, 8, 10, 20),
    rollV(f, padAt, 1, 4, 26) - 4 * roll,
    rollV(f, padAt + 4, 0, 2, 26) - 2 * roll,
  ];
  const wheelAt = [zAts[0], zAts[1], zAts[2], padAt, padAt + 4];
  const wall = N.r3.bigWall;
  const perLine = 104;
  const lines = Math.ceil(wall.length / perLine);
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: 0, step: 4 }]} />
      {/* ---------------- 42 -> 00042 ---------------- */}
      <div style={{ position: "absolute", left: 0, width: 1920, top: 330, textAlign: "center", opacity: prog(f, n42, 12, SOFT) * (1 - prog(f, padAt, 12, EASE_IN_OUT)) }}>
        <Big size={180}>42</Big>
      </div>
      {odoO > 0 ? (
        <div style={{ ...FULL, opacity: odoO }}>
          <div style={{ position: "absolute", left: 583, top: 306, width: 754, height: 236, background: `linear-gradient(160deg, ${C.panel2}, ${C.bgDeep})`, border: `2px solid ${mixCss(C.line, C.red, zeroGlow)}`, clipPath: cut(24) }} />
          {odoVals.map((v, i) => {
            const t = prog(f, wheelAt[i], 12, SOFT);
            if (t <= 0) return null;
            const hi = i >= 3 ? prog(f, fourTwo, 8, SOFT) * (1 - prog(f, fourTwo + 24, 12, EASE_IN_OUT)) : 0;
            return (
              <div key={i} style={{ position: "absolute", left: 612 + i * 142, top: 332, opacity: t }}>
                <Wheel v={v} w={128} h={184} color={mixCss(i < 3 ? C.muted : C.text, C.red, zeroGlow)} glow={Math.max(hi, zeroGlow)} />
              </div>
            );
          })}
          <Tag at={padAt + 10} until={sumAt} x={960} y={262} center>
            <Label color={C.text} size={30}>
              LIKE AN ODOMETER · SAME NUMBER, SAME DIGIT SUM
            </Label>
          </Tag>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 580, display: "flex", justifyContent: "center" }}>
            <Morph
              style={{ width: 1400 }}
              states={[
                { at: -1e6, text: <span /> },
                {
                  at: sumAt,
                  text: (
                    <div style={{ ...MONO, fontSize: 46, color: C.text, width: 1400, textAlign: "center" }}>
                      <span style={{ color: C.dim }}>0 + 0 + 0 +</span> 4 + 2 = 6
                    </div>
                  ),
                },
                {
                  at: allZero + 14,
                  text: (
                    <div style={{ ...MONO, fontSize: 44, color: C.red, width: 1400, textAlign: "center" }}>
                      00000 = THE NUMBER 0 · <span style={{ ...HEAD, fontSize: 32 }}>NOT IN 1 … K</span>
                    </div>
                  ),
                },
              ]}
            />
          </div>
          <Tag at={codesAt} x={960} y={668} center>
            <div style={{ ...MONO, fontSize: 36, color: C.text }}>
              n-dial codes <span style={{ color: C.amber }}>=</span> the numbers 0 … 10ⁿ − 1
            </div>
          </Tag>
          <Tag at={dropAt} x={1380} y={380}>
            <div style={{ padding: "14px 24px 8px", fontFamily: FONT.display, fontSize: 96, lineHeight: 1, color: C.bg, background: C.red, clipPath: cut(14), boxShadow: `0 0 30px ${alpha(C.red, 0.5)}` }}>− 1</div>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- two dials, D = 5 ---------------- */}
      <Tag at={tabAt + 2} until={tabOut} x={170} y={256}>
        <Label color={C.text} size={28}>
          2 DIALS · D = 5 · <span style={{ color: C.amber }}>ways[r]</span>
        </Label>
      </Tag>
      <Grid g={R3G} at={tabAt + 2} until={tabOut} cols={["r = 0", "r = 1", "r = 2", "r = 3", "r = 4"]} rows={["0 DIALS", "1 DIAL", "2 DIALS"]} cells={cells} hl={[{ r: 2, c: 0, at: twentyAt, color: C.amber }]} fontSize={46} />
      <div style={{ position: "absolute", left: 1150, top: 340, opacity: prog(f, twentyAt, 12, SOFT) * (1 - prog(f, tabOut, 10, EASE_IN_OUT)) }}>
        <Label>CODES 00 … 99 WITH 5 | DIGIT SUM</Label>
        <div style={{ display: "flex", alignItems: "baseline", gap: 22, marginTop: 10 }}>
          <Big size={130} color={C.amber}>
            {R3R[2][0]}
          </Big>
          <span style={{ opacity: prog(f, minusAt, 10, SOFT) }}>
            <Big size={130} color={C.red}>
              − 1
            </Big>
          </span>
          <span style={{ opacity: prog(f, ninAt, 10, SOFT) }}>
            <Big size={130} color={C.mint}>
              = {N.r3.answer}
            </Big>
          </span>
        </div>
        <div style={{ ...HEAD, fontSize: 26, color: C.mint, marginTop: 8, opacity: prog(f, ninAt + 8, 10, SOFT) }}>POSITIVE NUMBERS 1 … 99</div>
      </div>

      {/* ---------------- the count has ~10,000 digits: keep its remainder ---------------- */}
      {f >= wallAt && f < T.e.f + 40 ? (
        <div style={{ ...FULL }}>
          <div style={{ position: "absolute", left: 170, top: 256, opacity: prog(f, wallAt, 12, SOFT) * (1 - prog(f, keepAt + 10, 12, EASE_IN_OUT)) }}>
            <Label color={C.text} size={28}>
              THE EXACT COUNT · 10,000 DIALS, D = 7 · <span style={{ color: C.red }}>{fmt(N.r3.bigDigits)} DIGITS</span>
            </Label>
          </div>
          <div style={{ position: "absolute", left: 170, top: 306, width: 1600, height: 470, overflow: "hidden", opacity: 1 - collapse, scale: `1 ${1 - 0.85 * collapse}`, transformOrigin: "50% 40%" }}>
            {Array.from({ length: lines }).map((_, li) => {
              const t = prog(f, wallAt + 4 + li * 2.2, 8, SOFT);
              if (t <= 0) return null;
              return (
                <div key={li} style={{ ...MONO, fontWeight: 500, fontSize: 25, lineHeight: "32px", letterSpacing: 0.4, color: alpha(C.text, 0.62), opacity: t, whiteSpace: "nowrap" }}>
                  {wall.slice(li * perLine, (li + 1) * perLine)}
                  {li === lines - 1 ? <span style={{ color: C.amber }}> … {fmt(N.r3.bigDigits - wall.length)} more digits</span> : null}
                </div>
              );
            })}
          </div>
          <div style={{ position: "absolute", left: 170, top: 330, opacity: prog(f, keepAt + 6, 12, SOFT) * (1 - prog(f, trapAt, 10, EASE_IN_OUT)) }}>
            <div style={{ ...MONO, fontSize: 40, color: C.amber }}>% 1,000,000,007</div>
            <Big size={130} color={C.mint} style={{ marginTop: 8 }}>
              = {fmt(N.r3.bigMod)}
            </Big>
            <Label size={24} style={{ marginTop: 6 }}>
              EVERY COUNT STAYS BELOW 1,000,000,007
            </Label>
          </div>
          <Tag at={afterAt} x={1010} y={360}>
            <div style={{ padding: "16px 22px", background: alpha("#081017", 0.92), borderLeft: `4px solid ${C.mint}`, clipPath: cut(12) }}>
              <div style={{ ...HEAD, fontSize: 20, color: C.mint, letterSpacing: 4 }}>REDUCE AS YOU GO</div>
              <div style={{ ...MONO, fontSize: 32, color: C.text, marginTop: 8 }}>ways = [x % MOD for x in new]</div>
            </div>
          </Tag>
          {/* e: why it is safe */}
          <Tag at={safeAt + 4} until={trapAt} x={170} y={640}>
            <div style={{ ...MONO, fontSize: 40, color: C.text }}>
              (a + b) % p <span style={{ color: C.amber }}>==</span> ((a % p) + (b % p)) % p
            </div>
          </Tag>
          <Tag at={safeAt + 30} until={trapAt} x={170} y={712}>
            <div style={{ ...MONO, fontSize: 30, color: C.muted }}>
              ({N.r3.idA} + {N.r3.idB}) % {N.r3.idP} = {N.r3.idSum} = ({N.r3.idAp} + {N.r3.idBp}) % {N.r3.idP}
            </div>
          </Tag>
          {/* f: the trap, on ten wheels — a count that is a multiple of MOD reduces to 0; subtract first, then % MOD */}
          {f >= trapAt ? (
            <div style={{ position: "absolute", left: 170, top: 318, opacity: prog(f, trapAt + 4, 12, SOFT) }}>
              <Morph
                dy={8}
                style={{ height: 34 }}
                states={[
                  { at: -1e6, text: <Label color={C.text} size={26}>A TRUE COUNT THAT IS A MULTIPLE OF MOD: {fmt(N.r3.MOD)}</Label> },
                  {
                    at: reduceAt,
                    text: (
                      <Label color={C.amber} size={26}>
                        AFTER % MOD: ways[0] = 0
                      </Label>
                    ),
                  },
                  {
                    at: subAt,
                    text: (
                      <Label color={C.mint} size={26}>
                        (ways[0] - 1) % MOD = {fmt(N.r3.minus1)}
                      </Label>
                    ),
                  },
                ]}
              />
              <div style={{ marginTop: 14 }}>
                <WheelRow
                  vals={String(N.r3.MOD)
                    .split("")
                    .map((ch, i) => {
                      const r1 = prog(f, reduceAt + (i === 0 ? 0 : 6), 30, EASE_IN_OUT);
                      const r2 = prog(f, subAt + (i === 0 ? 0 : 6), 30, EASE_IN_OUT);
                      const d0 = Number(ch);
                      const d2 = Number(String(N.r3.minus1)[i]);
                      // only the wheels that change turn, each the short way round: 1…7 -> 0…0 -> 1…6
                      const step = (from: number, to: number) => {
                        const up = (((to - from) % 10) + 10) % 10;
                        return up <= 5 ? up : up - 10;
                      };
                      return d0 + step(d0, 0) * r1 + step(0, d2) * r2;
                    })}
                  w={58}
                  h={84}
                  gap={8}
                  fontSize={60}
                  color={f >= subAt ? mixCss(C.amber, C.mint, prog(f, subAt + 16, 10, SOFT)) : mixCss(C.text, C.amber, prog(f, reduceAt + 16, 10, SOFT))}
                />
              </div>
            </div>
          ) : null}
          <Tag at={trapAt + 4} x={170} y={610}>
            <Label color={C.text} size={28}>
              IF THE COUNT HAS REDUCED TO <span style={{ color: C.amber }}>ways[0] == 0</span>
            </Label>
          </Tag>
          <Tag at={zmAt} x={170} y={668}>
            <div style={{ display: "flex", alignItems: "center", gap: 24, ...MONO, fontSize: 40, color: C.red }}>
              <Strike at={zmAt + 24}>ways[0] - 1</Strike>
              <span>→ -1</span>
              <Check ok={false} size={48} />
            </div>
          </Tag>
          <Tag at={subAt} x={170} y={752}>
            <div style={{ display: "flex", alignItems: "center", gap: 24, ...MONO, fontSize: 40, color: C.mint }}>
              <span>(ways[0] - 1) % MOD</span>
              <span>→ {fmt(N.r3.minus1)}</span>
              <Check ok size={48} />
            </div>
          </Tag>
          <Tag at={subAt + 24} x={170} y={836}>
            <Label size={24}>THE TRUE ANSWER IS A MULTIPLE OF MOD, MINUS 1 · C++ / JAVA: ADD MOD FIRST</Label>
          </Tag>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 05 · RUNG 4 — THE TIGHT FLAG                                             *
 * ======================================================================= */
type WalkStep = { free: number[]; tight: number; k?: number; grow?: number[]; drops?: number[]; dropCount?: number[]; tightFrom?: number; tightSum?: number };
const KX = [300, 450, 600];
const R4G: GridGeo = { x: 170, y: 520, cw: 120, ch: 70, gx: 12, gy: 12, labelW: 180, headH: 44 };

export const R4: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const W = N.r4.steps as unknown as WalkStep[];
  const Kd = N.r4.K.split("");
  /* a */
  const kAt = T.word("a", "Take K equal to two, five, four");
  const dAt = T.word("a", "and D equal to three");
  /* b: one example */
  const exAt = T.s.b + 4;
  const copyAt = T.word("b", "copies K's digits for a while");
  const dropAt = T.word("b", "drops below with a smaller digit");
  const freeAt = T.word("b", "every digit after is free");
  const exOut = T.s.c;
  /* c: two tracks */
  const tightAt = T.word("c", "Tight: the one prefix");
  const freeTAt = T.word("c", "Free: everything already below K");
  /* d, e, f: the walk */
  const dg = [T.s.d, T.s.e, T.s.f];
  const dropsAt = [T.word("d", "with a zero or a one"), T.word("e", "tight drops with zero through four"), T.s.f + 20];
  const growAt = [1e9, T.word("e", "free takes any digit"), T.s.f + 10];
  const rowAt = [dropsAt[0] + 10, T.word("e", "Nine, eight, eight"), T.word("f", "eighty-five")];
  const copyAts = [T.word("d", "then copies the two"), rowAt[1] + 12, rowAt[2] + 12];
  /* g: count */
  const cFree = T.word("g", "Count free zero");
  const cK = T.word("g", "plus K itself if tight ends at zero");
  const cZero = T.word("g", "minus the zero code");
  const c84 = T.word("g", "Eighty-four");
  const cOr = T.word("g", "the oracle agrees");
  const walkOut = T.s.h;
  /* h: exactly once */
  const whyAt = T.s.h;
  const leaveAt = T.word("h", "Every number leaves the tight track");
  const firstAt = T.word("h", "the first place it's smaller");
  const neverAt = T.word("h", "Or never, if it's K");
  /* i: the state */
  const stateAt = T.s.i;
  const posAt = T.word("i", "position");
  const remAt = T.word("i", "remainder");
  const flagAt = T.word("i", "the tight flag");
  const partOut = T.s.j - 4;
  /* j, k: 249 */
  const qAt = T.s.j - 2;
  const kCnt = T.s.k;
  const k4 = T.word("k", "It drops to free at its four");
  const k9 = T.word("k", "so the nine is free");

  // the tight token walks along K's digits
  const tokX = glide(f, [{ at: -1e6, v: 110 }, { at: tightAt, v: 232 }, { at: dg[0], v: KX[0] + 65 }, { at: dg[1], v: KX[1] + 65 }, { at: dg[2], v: KX[2] + 65 }, { at: cFree, v: KX[2] + 65 + 150 }], 16);
  const tightVal = f >= copyAts[2] ? W[3].tight : f >= copyAts[1] ? W[2].tight : f >= copyAts[0] ? W[1].tight : 0;
  const walkO = vis(f, T.s.c, walkOut, 12, 10);
  const cells: GCell[][] = [
    [...W[0].free.map((v, c) => ({ v, at: freeTAt + 8 + c * 4, color: C.muted })), { v: W[0].tight, at: tightAt + 8, color: C.red }],
    ...[1, 2, 3].map((s) => [...W[s].free.map((v, c) => ({ v, at: rowAt[s - 1] + c * 3, color: C.mint })), { v: W[s].tight, at: copyAts[s - 1], color: C.red }]),
  ];
  const partRows = [
    { x: "137", at: 1, info: "DIGIT 1 · 000–199", n: N.r4.parts["1"] },
    { x: "239", at: 2, info: "DIGIT 2 · 200–249", n: N.r4.parts["2"] },
    { x: "251", at: 3, info: "DIGIT 3 · 250–253", n: N.r4.parts["3"] },
    { x: "254", at: 0, info: "NEVER · IT IS K", n: N.r4.parts["0"] },
  ];
  const partO = vis(f, whyAt + 4, partOut, 12, 10);
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: 0, step: 4 }, { at: T.s.d, step: 3 }, { at: T.s.h, step: 5 }]} />
      {/* ---------------- K = 2 5 4 ---------------- */}
      <Tag at={kAt - 6} x={170} y={300}>
        <Big size={96}>K =</Big>
      </Tag>
      {Kd.map((d, i) => {
        const cur = prog(f, dg[i], 8, SOFT) * (1 - prog(f, i < 2 ? dg[i + 1] : cFree, 10, EASE_IN_OUT));
        return <Tile key={i} x={KX[i]} y={270} d={d} at={kAt + i * 5} ring={{ color: C.red, t: cur }} v={rollV(f, kAt + i * 5, Number(d) - 3, Number(d), 30)} />;
      })}
      <Tag at={dAt} x={790} y={318}>
        <Chip text="D = 3" color={C.amber} size={30} />
      </Tag>
      {Kd.map((_, i) => (
        <div key={i} style={{ position: "absolute", left: KX[i], width: 130, top: 238, textAlign: "center", ...HEAD, fontSize: 20, color: C.muted, opacity: prog(f, kAt + 10 + i * 4, 10, SOFT) }}>
          DIGIT {i + 1}
        </div>
      ))}

      {/* ---------------- b: any number up to K ---------------- */}
      {vis(f, exAt, exOut, 12, 10) > 0 ? (
        <div style={{ ...FULL, opacity: vis(f, exAt, exOut, 12, 10) }}>
          <div style={{ position: "absolute", left: 170, top: 506, ...HEAD, fontSize: 26, color: C.muted }}>x =</div>
          {["2", "3", "9"].map((d, i) => {
            const at = i === 0 ? copyAt : i === 1 ? dropAt : freeAt;
            const col = i === 0 ? C.red : i === 1 ? C.amber : C.mint;
            const lit = prog(f, at, 10, SOFT);
            const v =
              i === 0
                ? rollV(f, copyAt - 4, -1, 2, 26)
                : i === 1
                  ? rollV(f, copyAt - 1, 2, 5, 26) - 2 * prog(f, dropAt, 22, EASE_IN_OUT)
                  : spinLand(f, rollV(f, copyAt + 2, 1, 4, 26), freeAt, freeAt + 58, 9, 0.1);
            return <Tile key={i} x={KX[i]} y={470} d={d} at={copyAt - 4 + i * 3} h={120} fontSize={84} color={mixCss(C.text, col, lit)} ring={{ color: col, t: lit }} v={v} />;
          })}
          <Tag at={copyAt + 4} x={810} y={470}>
            <Label color={C.red} size={28}>
              2 = 2 · COPIES K
            </Label>
          </Tag>
          <Tag at={dropAt + 4} x={810} y={516}>
            <Label color={C.amber} size={28}>
              3 &lt; 5 · DROPS BELOW K
            </Label>
          </Tag>
          <Tag at={freeAt + 4} x={810} y={562}>
            <Label color={C.mint} size={28}>
              FREE: ANY DIGIT IS FINE
            </Label>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- c–g: the walk with two tracks ---------------- */}
      {walkO > 0 ? (
        <div style={{ ...FULL, opacity: walkO }}>
          {/* the tight rail + token */}
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, tightAt, 12, SOFT) }}>
            <line x1={190} x2={KX[2] + 130 + 140} y1={470} y2={470} stroke={alpha(C.red, 0.45)} strokeWidth={4} strokeDasharray="10 8" />
          </svg>
          <div style={{ position: "absolute", left: tokX, top: 446, translate: "-50% 0px", opacity: prog(f, tightAt, 12, SOFT), padding: "6px 14px 4px", ...MONO, fontSize: 26, color: C.bg, background: C.red, clipPath: cut(8), boxShadow: `0 0 20px ${alpha(C.red, 0.55)}` }}>
            TIGHT r={tightVal}
          </div>
          <Grid
            g={R4G}
            at={T.s.c + 6}
            cols={["free r0", "free r1", "free r2", "tight r"]}
            colColor={(c) => (c === 3 ? C.red : C.mint)}
            colAt={[freeTAt, freeTAt + 5, freeTAt + 10, tightAt + 4]}
            rows={["START", "AFTER 2", "AFTER 5", "AFTER 4"]}
            rowAt={[tightAt + 4, dg[0], dg[1], dg[2]]}
            cells={cells}
            fontSize={44}
            hl={[
              ...[0, 1, 2].map((s) => ({ r: s + 1, c: 0, at: rowAt[s], until: rowAt[s] + 24, color: C.mint })),
              { r: 3, c: 0, at: cFree, color: C.mint },
              { r: 3, c: 3, at: cK, color: C.red },
            ]}
          />
          {/* right panel: what happens at each digit */}
          <div style={{ position: "absolute", left: 990, top: 470 }}>
            <Morph
              dur={12}
              states={[
                { at: -1e6, text: <span /> },
                {
                  at: T.s.c + 4,
                  text: (
                    <div style={{ width: 820 }}>
                      <Label color={C.text} size={30} style={{ marginBottom: 18 }}>
                        TWO TRACKS
                      </Label>
                      <div style={{ opacity: prog(f, tightAt, 12, SOFT), translate: `${(1 - prog(f, tightAt, 16, SOFT)) * 60}px 0px` }}>
                        <Label color={C.red} size={30}>
                          TIGHT · THE ONE PREFIX EQUAL TO K'S
                        </Label>
                      </div>
                      <div style={{ opacity: prog(f, freeTAt, 12, SOFT), marginTop: 18, translate: `${(1 - prog(f, freeTAt, 16, SOFT)) * 60}px 0px` }}>
                        <Label color={C.mint} size={30}>
                          FREE · ALREADY BELOW K, PER REMAINDER
                        </Label>
                      </div>
                    </div>
                  ),
                },
                ...[0, 1, 2].map((s) => {
                  const st = W[s + 1];
                  return {
                    at: dg[s] + 2,
                    text: (
                      <div style={{ width: 820 }}>
                        <Label color={C.red} size={30}>
                          DIGIT {st.k}
                        </Label>
                        {s > 0 ? (
                          <div style={{ ...MONO, fontSize: 30, color: C.mint, marginTop: 16, opacity: prog(f, growAt[s], 10, SOFT) }}>
                            free [{W[s].free.join(", ")}] takes any digit → [{st.grow!.join(", ")}]
                          </div>
                        ) : null}
                        <div style={{ ...MONO, fontSize: 30, color: C.amber, marginTop: 16, opacity: prog(f, dropsAt[s], 10, SOFT) }}>
                          tight (r {st.tightFrom}) drops with d = {st.k! <= 2 ? Array.from({ length: st.k! }, (_, d) => d).join(", ") : `0…${st.k! - 1}`}
                        </div>
                        <div style={{ ...MONO, fontSize: 30, color: C.amber, marginTop: 8, opacity: prog(f, dropsAt[s] + 8, 10, SOFT) }}>
                          → remainders {st.drops!.join(" ")} → +[{st.dropCount!.join(", ")}]
                        </div>
                        <div style={{ ...MONO, fontSize: 34, color: C.mint, marginTop: 16, opacity: prog(f, rowAt[s], 10, SOFT) }}>free = [{st.free.join(", ")}]</div>
                        <div style={{ ...MONO, fontSize: 30, color: C.red, marginTop: 12, opacity: prog(f, copyAts[s], 10, SOFT) }}>
                          tight copies {st.k} → ({st.tightFrom} + {st.k}) % 3 = {st.tight}
                        </div>
                      </div>
                    ),
                  };
                }),
                {
                  at: cFree,
                  text: (
                    <div style={{ width: 820 }}>
                      <Label color={C.text} size={30}>
                        COUNT
                      </Label>
                      <div style={{ ...MONO, fontSize: 32, color: C.mint, marginTop: 16 }}>free[0] = {W[3].free[0]}</div>
                      <div style={{ ...MONO, fontSize: 32, color: C.red, marginTop: 10, opacity: prog(f, cK, 10, SOFT) }}>
                        + K itself? tight = {W[3].tight} ≠ 0 → + 0
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 14, ...MONO, fontSize: 32, color: C.amber, marginTop: 10, opacity: prog(f, cZero, 10, SOFT) }}>
                        <span>− the zero code</span>
                        <WheelRow vals={[0, 1, 2].map((k) => spinLand(f, 3 + 2 * k, cZero - 4, cZero + 36 + k * 6, 0, 0.2))} w={46} h={66} gap={5} fontSize={48} color={C.amber} />
                        <span>→ − 1</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 30, marginTop: 12 }}>
                        <span style={{ opacity: prog(f, c84 - 4, 10, SOFT), display: "flex", alignItems: "center", gap: 14 }}>
                          <Big size={110} color={C.mint}>
                            =
                          </Big>
                          <WheelRow vals={String(N.r4.count).split("").map((ch, k) => rollV(f, c84 - 4 + k * 4, Number(ch) - 3, Number(ch), 28))} w={74} h={104} gap={8} fontSize={82} color={C.mint} />
                        </span>
                        <span style={{ opacity: prog(f, cOr, 10, SOFT), display: "flex", alignItems: "center", gap: 12, padding: "10px 18px", border: `2px solid ${C.mint}`, background: alpha(C.mint, 0.08), clipPath: cut(12) }}>
                          <span style={{ ...HEAD, fontSize: 22, color: C.mint }}>ORACLE</span>
                          <span style={{ ...MONO, fontSize: 28, color: C.text }}>brute(254, 3) = {N.r4.floorDiv}</span>
                          <Check ok size={34} />
                        </span>
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        </div>
      ) : null}

      {/* ---------------- h: every number, exactly once ---------------- */}
      {partO > 0 ? (
        <div style={{ ...FULL, opacity: partO }}>
          {partRows.map((p, r) => {
            const rAt = r < 3 ? leaveAt + r * 10 : neverAt;
            const t = prog(f, rAt, 12, SOFT);
            if (t <= 0) return null;
            const y = 466 + r * 104;
            const lit = prog(f, r < 3 ? firstAt + r * 6 : neverAt + 4, 10, SOFT);
            return (
              <div key={p.x} style={{ ...FULL, opacity: t, translate: `0px ${(1 - t) * 14}px` }}>
                {p.x.split("").map((d, i) => {
                  const pos = p.at === 0 ? 99 : p.at - 1;
                  const role = i < pos ? "tight" : i === pos ? "drop" : "free";
                  const col = role === "tight" ? C.red : role === "drop" ? C.amber : C.mint;
                  return <Tile key={i} x={KX[i]} y={y} d={d} at={-1e6} h={90} fontSize={66} color={mixCss(C.text, col, lit)} ring={{ color: col, t: lit * (role === "drop" ? 1 : 0.55) }} />;
                })}
                <div style={{ position: "absolute", left: 800, top: y + 26, display: "flex", alignItems: "baseline", gap: 18 }}>
                  <span style={{ ...HEAD, fontSize: 28, color: p.at === 0 ? C.red : C.amber }}>{p.info}</span>
                  <span style={{ ...MONO, fontSize: 28, color: C.text }}>{p.n} {p.n === 1 ? "number" : "numbers"}</span>
                </div>
              </div>
            );
          })}
          <Tag at={whyAt + 4} x={800} y={262}>
            <Label color={C.text} size={30}>
              WHERE DOES x LEAVE THE TIGHT TRACK?
            </Label>
          </Tag>
          <Tag at={neverAt + 24} x={170} y={884}>
            <div style={{ ...MONO, fontSize: 30, color: C.text }}>
              {N.r4.parts["1"]} + {N.r4.parts["2"]} + {N.r4.parts["3"]} + {N.r4.parts["0"]} = {N.r4.parts["1"] + N.r4.parts["2"] + N.r4.parts["3"] + N.r4.parts["0"]} <span style={{ color: C.mint }}>= every number 0 … 254, once</span>
            </div>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- i: the whole state ---------------- */}
      <Tag at={stateAt} until={partOut} x={1290} y={560}>
        <div style={{ padding: "18px 24px", background: alpha("#081017", 0.92), border: `2px solid ${C.cyan}`, clipPath: cut(14) }}>
          <Label size={20} color={C.cyan} style={{ marginBottom: 8 }}>
            THE WHOLE STATE
          </Label>
          <div style={{ ...MONO, fontSize: 36, color: C.text }}>dp[pos][rem][tight]</div>
          <div style={{ display: "flex", gap: 18, marginTop: 10 }}>
            <span style={{ ...HEAD, fontSize: 22, color: C.cyan, opacity: prog(f, posAt, 10, SOFT) }}>POSITION</span>
            <span style={{ ...HEAD, fontSize: 22, color: C.amber, opacity: prog(f, remAt, 10, SOFT) }}>REMAINDER</span>
            <span style={{ ...HEAD, fontSize: 22, color: C.red, opacity: prog(f, flagAt, 10, SOFT) }}>STILL TIGHT?</span>
          </div>
        </div>
      </Tag>

      {/* ---------------- j, k: your turn — 249 ---------------- */}
      {f >= qAt ? (
        <div style={{ ...FULL, opacity: prog(f, qAt, 12, SOFT) }}>
          <div style={{ position: "absolute", left: 170, top: 536, ...HEAD, fontSize: 26, color: C.muted }}>x =</div>
          {["2", "4", "9"].map((d, i) => {
            const at = i === 0 ? kCnt : i === 1 ? k4 : k9;
            const col = i === 0 ? C.red : i === 1 ? C.amber : C.mint;
            const lit = prog(f, at, 10, SOFT);
            const base = rollV(f, qAt + i * 3, Number(d) - 3, Number(d), 26);
            const v = i === 2 ? spinLand(f, base, k9, k9 + 70, 9, 0.12) : base;
            return <Tile key={i} x={KX[i]} y={500} d={d} at={qAt + i * 3} h={120} fontSize={84} color={mixCss(C.text, col, lit)} ring={{ color: col, t: lit }} v={v} />;
          })}
          <Tag at={qAt + 8} until={kCnt} x={810} y={530}>
            <Label color={C.amber} size={32}>
              COUNTED? WHERE DOES IT DROP?
            </Label>
          </Tag>
          <Tag at={kCnt + 2} x={810} y={500}>
            <Label color={C.red} size={28}>
              2 = 2 · COPIES K
            </Label>
          </Tag>
          <Tag at={k4 + 4} x={810} y={546}>
            <Label color={C.amber} size={28}>
              4 &lt; 5 · DROPS TO FREE
            </Label>
          </Tag>
          <Tag at={k9 + 4} x={810} y={592}>
            <Label color={C.mint} size={28}>
              9 · FREE, EVEN THOUGH 9 &gt; 4
            </Label>
          </Tag>
          <Tag at={k9 + 20} x={170} y={700}>
            <div style={{ ...MONO, fontSize: 36, color: C.mint }}>
              2 + 4 + 9 = 15 · 15 % 3 == 0 · COUNTED <Check ok size={40} />
            </div>
          </Tag>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 06 · THE BOSS — the template, then the stress test                       *
 * ======================================================================= */
export const Boss: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const CX = 1010;
  const CY = 236;
  const FS = 22;
  const lineY = (l: number) => CY + 66 + (l - 0.5) * FS * 1.55;
  const rungY = (n: number) => 760 - (n - 1) * 120; // R1 bottom … R4 top
  const sixAt = T.word("a", "Step six: the template");
  const everyAt = T.word("a", "Every line comes from a rung");
  const parts = [
    { rung: 3, at: T.s.b, from: 2, to: 2, col: C.mint },
    { rung: 2, at: T.word("b", "One count per remainder"), from: 4, to: 4, col: C.mint },
    { rung: 4, at: T.s.c, from: 5, to: 7, col: C.red },
    { rung: 1, at: T.word("c", "Free prefixes take every digit"), from: 9, to: 11, col: C.mint },
    { rung: 4, at: T.s.d, from: 12, to: 13, col: C.amber },
    { rung: 3, at: T.word("d", "the counts are reduced"), from: 14, to: 14, col: C.mint },
    { rung: 4, at: T.word("d", "K itself is added"), from: 15, to: 16, col: C.red },
    { rung: 3, at: T.word("d", "and the zero code goes"), from: 17, to: 17, col: C.mint },
  ];
  const firstLit = (n: number) => Math.min(...parts.filter((p) => p.rung === n).map((p) => p.at));
  const rungCol = (n: number) => (n === 4 ? C.red : C.mint);
  const ladderO = vis(f, T.s.a + 6, T.s.e, 14, 12);
  /* e: complexity */
  const eAt = T.s.e;
  const hundredAt = T.word("e", "times a hundred remainders");
  const tenAt = T.word("e", "times ten");
  const tenMAt = T.word("e", "ten million steps");
  const halfAt = T.word("e", "about half a second");
  const cxO = vis(f, eAt + 2, T.s.f, 12, 10);
  /* f, g, h: the stress test */
  const sevenAt = T.s.f;
  const randAt = T.word("f", "Random small K and D");
  const vsAt = T.word("f", "the brute force against the template");
  const fiveAt = T.word("f", "five hundred times");
  const draftAt = T.s.g + 2;
  const failAt = T.word("g", "fails at test eight");
  const shrinkAt = T.word("g", "Shrink it");
  const sayZero = T.word("g", "The draft says zero");
  const sayOne = T.word("g", "Brute force says one");
  const missAt = T.word("g", "What did it miss?");
  const kItself = T.s.h;
  const backAt = T.word("h", "With that line back");
  const fixAt = T.word("h", "so only the tight track can count it"); // the missing line is typed back in here
  const allAt = T.word("h", "all five hundred match");
  const doneAt = T.s.i;
  const stressO = vis(f, sevenAt + 4, doneAt + 4, 12, 12);
  const S = N.stress;
  const rows = S.draftRows;
  const nRows = rows.length;
  const rowAts = rows.map((_, k) => (k < nRows - 1 ? draftAt + 14 + k * 8 : Math.max(draftAt + 14 + k * 8 + 6, failAt + 4)));
  const counterT = prog(f, backAt + 14, Math.max(20, allAt - backAt - 14), EASE_IN_OUT);
  const tRows: TRow[] = [
    ...rows.map((r, k) => {
      const ok = r.fast === r.slow;
      return {
        at: rowAts[k],
        node: (
          <div style={{ display: "flex", alignItems: "center", gap: 0, ...MONO, fontSize: 24, color: ok ? C.text : C.red, width: "100%" }}>
            <span style={{ width: 64, color: C.muted }}>#{r.t}</span>
            <span style={{ width: 170 }}>K={r.K}</span>
            <span style={{ width: 110 }}>D={r.D}</span>
            <span style={{ width: 300 }}>
              {r.fast} {ok ? "=" : "≠"} {r.slow}
            </span>
            <Check ok={ok} size={30} />
          </div>
        ),
      };
    }),
    {
      at: shrinkAt,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.amber, width: "100%" }}>
          <span style={{ width: 234 }}>SHRINK →</span>
          <span style={{ width: 170 }}>K={S.shrunk.K}</span>
          <span style={{ width: 110 }}>D={S.shrunk.D}</span>
        </div>
      ),
    },
    {
      at: sayZero,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.red, width: "100%" }}>
          <span style={{ width: 234, color: C.muted }}>draft vs brute</span>
          <span style={{ width: 170 }}>draft {S.shrunk.fast}</span>
          <span style={{ width: 200, opacity: prog(f, sayOne, 10, SOFT) }}>≠ brute {S.shrunk.slow}</span>
          <span style={{ opacity: prog(f, sayOne + 6, 10, SOFT) }}>
            <Check ok={false} size={30} />
          </span>
        </div>
      ),
    },
    {
      at: backAt + 12,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.mint, width: "100%" }}>
          <span style={{ width: 234, color: C.muted }}>RERUN · FIXED</span>
          <span style={{ width: 330 }}>
            tests {Math.max(1, Math.round(counterT * S.fixedTotal))} / {S.fixedTotal}
          </span>
          <Check ok size={30} />
        </div>
      ),
    },
    {
      at: allAt,
      node: (
        <div style={{ display: "flex", alignItems: "center", gap: 14, ...MONO, fontSize: 26, color: C.mint }}>
          <span>all {S.fixedTotal} match</span>
          <Check ok size={32} />
        </div>
      ),
    },
  ];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: 0, step: 5 }, { at: sixAt, step: 6 }, { at: sevenAt, step: 7 }]} />
      <CodeBlock
        x={CX}
        y={CY}
        w={800}
        fontSize={FS}
        title="digit_sum.py"
        code={N.boss.code}
        appearAt={T.s.a + 6}
        keys={[
          { at: T.s.a + 6, reveal: 0 },
          { at: sixAt, reveal: 3 },
          { at: T.s.b, hl: [2], color: C.mint, tag: "R3 · MOD 1,000,000,007" },
          { at: parts[1].at, reveal: 4, hl: [4], color: C.mint, tag: "R2 · ONE COUNT PER REMAINDER" },
          { at: parts[2].at, reveal: 8, hl: [5, 6, 7], color: C.red, tag: "R4 · THE TIGHT PREFIX" },
          { at: parts[3].at, reveal: 11, hl: [9, 10, 11], color: C.mint, tag: "R1 · EVERY DIGIT" },
          { at: parts[4].at, reveal: 13, hl: [12, 13], color: C.amber, tag: "R4 · TIGHT DROPS" },
          { at: parts[5].at, reveal: 14, hl: [14], color: C.mint, tag: "R3 · REDUCE" },
          { at: parts[6].at, reveal: 16, hl: [15, 16], color: C.red, tag: "R4 · K ITSELF" },
          { at: parts[7].at, reveal: 19, hl: [17], color: C.mint, tag: "R3 · DROP 00…0" },
          { at: eAt - 10, hl: [] },
          { at: eAt, hl: [6, 7, 8, 9, 10], color: C.amber, tag: "len(K) × D × 10" },
          { at: sevenAt, hl: [] },
          { at: draftAt, hl: [16], color: C.amber, tag: "DRAFT · ONE LINE SKIPPED" },
          { at: kItself, hl: [16], color: C.red, tag: "R4 · K ITSELF" },
          { at: fixAt + 16, hl: [16], color: C.mint, tag: "FIXED" },
          { at: doneAt, hl: [] },
        ]}
        edits={[
          { line: 16, text: S.draftLine, at: draftAt },
          { line: 16, text: S.fixLine, at: fixAt },
        ]}
      />

      {/* ---------------- the ladder: every line from a rung ---------------- */}
      {ladderO > 0 ? (
        <div style={{ ...FULL, opacity: ladderO }}>
          <div style={{ position: "absolute", left: 170, top: 262, opacity: prog(f, everyAt, 12, SOFT) }}>
            <Label color={C.text} size={30}>
              THE TEMPLATE · BUILT FROM THE RUNGS
            </Label>
          </div>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={190} x2={190} y1={384} y2={870} stroke={alpha(C.text, 0.25)} strokeWidth={6} />
            <line x1={790} x2={790} y1={384} y2={870} stroke={alpha(C.text, 0.25)} strokeWidth={6} />
            {parts.map((p, k) => {
              const t = prog(f, p.at - 4, 16, EASE_IN_OUT);
              if (t <= 0) return null;
              const later = parts.find((q, j) => j > k && f >= q.at - 4);
              const dimT = later ? prog(f, later.at - 4, 12, SOFT) : 0;
              const y0 = rungY(p.rung) + 46;
              const y1 = (lineY(p.from) + lineY(p.to)) / 2;
              const x0 = 806;
              const x1 = CX - 6;
              const len = Math.hypot(x1 - x0, y1 - y0) + 80;
              return (
                <g key={k} opacity={1 - 0.7 * dimT}>
                  <path d={`M ${x0} ${y0} C ${x0 + 70} ${y0}, ${x1 - 70} ${y1}, ${x1} ${y1}`} stroke={p.col} strokeWidth={3} fill="none" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - t)} />
                  <circle cx={x1} cy={y1} r={6 * t} fill={p.col} />
                </g>
              );
            })}
          </svg>
          {RUNGS.map((r) => {
            const t = prog(f, firstLit(r.n) - 4, 14, SOFT);
            const col = rungCol(r.n);
            return (
              <div
                key={r.n}
                style={{
                  position: "absolute",
                  left: 170,
                  top: rungY(r.n),
                  width: 636,
                  height: 92,
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                  padding: "0 22px",
                  boxSizing: "border-box",
                  background: mixCss(C.panel, alpha(col, 0.12), t),
                  border: `3px solid ${mixCss(C.line, col, t)}`,
                  clipPath: cut(14),
                  boxShadow: t > 0 ? `0 0 ${30 * t}px ${alpha(col, 0.3)}` : undefined,
                  opacity: prog(f, T.s.a + 10 + r.n * 4, 12, SOFT),
                }}
              >
                <span style={{ fontFamily: FONT.display, fontSize: 54, lineHeight: 1, color: mixCss(C.dim, col, t) }}>R{r.n}</span>
                <div>
                  <div style={{ ...HEAD, fontSize: 27, color: mixCss(C.muted, C.text, t) }}>{r.name}</div>
                  <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 23, color: C.muted, marginTop: 2 }}>{r.note}</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* ---------------- e: how much work ---------------- */}
      {cxO > 0 ? (
        <div style={{ ...FULL, opacity: cxO }}>
          <div style={{ position: "absolute", left: 170, top: 300 }}>
            <Label>WORK = DIGITS × REMAINDERS × DIGIT CHOICES</Label>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 14 }}>
              <span style={{ opacity: prog(f, eAt + 4, 10, SOFT) }}>
                <Big size={96}>10,000</Big>
              </span>
              <span style={{ opacity: prog(f, hundredAt, 10, SOFT) }}>
                <Big size={96} color={C.amber}>
                  × 100
                </Big>
              </span>
              <span style={{ opacity: prog(f, tenAt, 10, SOFT) }}>
                <Big size={96} color={C.cyan}>
                  × 10
                </Big>
              </span>
            </div>
            <div style={{ display: "flex", gap: 54, marginTop: 4 }}>
              {[
                { t: "DIGITS OF K", at: eAt + 4, c: C.text },
                { t: "REMAINDERS", at: hundredAt, c: C.amber },
                { t: "DIGITS d", at: tenAt, c: C.cyan },
              ].map((l) => (
                <span key={l.t} style={{ ...HEAD, fontSize: 22, color: l.c, opacity: prog(f, l.at + 4, 10, SOFT) }}>
                  {l.t}
                </span>
              ))}
            </div>
            <div style={{ marginTop: 34, opacity: prog(f, tenMAt, 12, SOFT), translate: `0px ${(1 - prog(f, tenMAt, 14, SOFT)) * 14}px` }}>
              <Big size={124} color={C.mint}>
                = 10<sup style={{ fontSize: 70 }}>7</sup> STEPS
              </Big>
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 24, opacity: prog(f, halfAt, 12, SOFT) }}>
              <Chip text={`MEASURED · ${N.boss.worstSeconds.toFixed(2)} S`} color={C.mint} solid size={26} />
              <Chip text="10,000 DIGITS · D = 100 · CPYTHON" color={C.text} size={26} />
            </div>
          </div>
        </div>
      ) : null}

      {/* ---------------- step 7: the stress test ---------------- */}
      {stressO > 0 ? (
        <div style={{ ...FULL, opacity: stressO * (1 - 0.75 * prog(f, doneAt, 14, EASE_IN_OUT)) }}>
          <CodeBlock
            x={170}
            y={248}
            w={800}
            fontSize={22}
            title="stress.py  ·  step 7"
            code={S.code}
            appearAt={sevenAt + 4}
            keys={[
              { at: sevenAt + 4, reveal: 10 },
              { at: randAt, hl: [3, 4], color: C.cyan, tag: "RANDOM SMALL K, D" },
              { at: vsAt, hl: [5], color: C.amber, tag: "TEMPLATE VS ORACLE" },
              { at: fiveAt, hl: [2], color: C.mint, tag: "500 TESTS" },
              { at: draftAt, hl: [6, 7, 8], color: C.red, tag: "STOP AT THE FIRST MISMATCH" },
              { at: kItself, hl: [] },
            ]}
          />
          <Terminal
            x={170}
            y={698}
            w={800}
            h={236}
            title="OUTPUT"
            accent={C.cyan}
            at={draftAt + 4}
            rows={tRows}
            lineH={40}
            status={
              <Morph
                dur={12}
                dy={8}
                style={{ width: 320, height: 34 }}
                states={[
                  { at: -1e6, text: <div style={{ width: 320, height: 34 }} /> },
                  { at: draftAt + 8, text: <div style={{ width: 320, textAlign: "right" }}><Chip text="DRAFT" color={C.amber} size={20} /></div> },
                  { at: failAt + 4, text: <div style={{ width: 320, textAlign: "right" }}><Chip text={`FAILS AT TEST ${S.first}`} color={C.red} solid size={20} /></div> },
                  { at: missAt, text: <div style={{ width: 320, textAlign: "right" }}><Chip text="WHAT DID IT MISS?" color={C.amber} solid size={20} /></div> },
                  { at: backAt + 12, text: <div style={{ width: 320, textAlign: "right" }}><Chip text="FIXED · RERUN" color={C.mint} size={20} /></div> },
                  { at: allAt, text: <div style={{ width: 320, textAlign: "right" }}><Chip text={`${S.fixedTotal} / ${S.fixedTotal}`} color={C.mint} solid size={20} /></div> },
                ]}
              />
            }
          />
        </div>
      ) : null}

      {/* ---------------- done ---------------- */}
      <Tag at={doneAt + 4} x={170} y={300}>
        <div style={{ display: "flex", gap: 24 }}>
          {[
            { k: "TIME", v: "O(len(K)·D·10)", c: C.amber },
            { k: "MEMORY", v: "O(D)", c: C.cyan },
          ].map((b) => (
            <div key={b.k} style={{ padding: "18px 26px", background: alpha(C.bgDeep, 0.9), border: `3px solid ${b.c}`, clipPath: cut(16) }}>
              <div style={{ ...HEAD, fontSize: 24, color: C.muted }}>{b.k}</div>
              <div style={{ ...MONO, fontSize: 46, lineHeight: 1.2, color: b.c, marginTop: 6 }}>{b.v}</div>
            </div>
          ))}
        </div>
      </Tag>
      <Stamp text="BOSS DOWN" at={T.word("i", "One boss down")} x={230} y={600} size={110} rotate={-6} color={C.mint} />
    </>
  );
};

/* ======================================================================= *
 * 07 · YOUR TURN                                                           *
 * ======================================================================= */
const TESTS = ["K = 1, D = 1", "K below D: answer 0, not 1", "K itself counts", "the -1 trap: count hits MOD", "4,301 nines: int(K) refuses", "max length: 10,000 digits, D = 23"];

export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const turnAt = T.s.c;
  const judgeAt = T.word("c", "a judge that runs your Python");
  const blowAt = T.word("d", "land the final blow");
  const endAt = T.s.e;
  const cardO = prog(f, turnAt, 16, SOFT) * (1 - prog(f, endAt, 12, EASE_IN_OUT));
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="ALL 7 STEPS ✓" until={endAt} />
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={turnAt}
        ruleAts={[T.word("b", "Walk the digits"), T.word("b", "Keep only what the future needs"), T.word("b", "One tight prefix"), T.word("b", "And stress test")]}
      />
      {cardO > 0 ? (
        <div style={{ ...FULL, opacity: cardO, translate: `0px ${(1 - prog(f, turnAt, 16, SOFT)) * 30}px` }}>
          <div style={{ position: "absolute", left: 170, top: 270 }}>
            <div style={{ ...HEAD, fontSize: 30, color: C.red }}>YOUR TURN</div>
            <div style={{ fontFamily: FONT.display, fontSize: 116, lineHeight: 1, color: C.text, marginTop: 8 }}>THE ODOMETER RAID</div>
            <div style={{ ...HEAD, fontSize: 26, color: C.muted, marginTop: 10 }}>OPTIMAL// · RAIDS · THE ODOMETER</div>
            <div style={{ display: "flex", gap: 12, marginTop: 40 }}>
              {["R1", "R2", "R3", "R4", "BOSS"].map((r, i) => {
                const t = prog(f, turnAt + 20 + i * 5, 12, SOFT);
                const boss = r === "BOSS";
                return (
                  <div key={r} style={{ padding: "14px 18px 10px", fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: boss ? C.red : C.mint, border: `3px solid ${boss ? C.red : C.mint}`, background: alpha(boss ? C.red : C.mint, 0.1), clipPath: cut(10), opacity: t, translate: `0px ${(1 - t) * 14}px` }}>
                    {r}
                  </div>
                );
              })}
            </div>
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.text, marginTop: 36, width: 760, lineHeight: 1.35, opacity: prog(f, T.word("d", "Write the boss from memory"), 12, SOFT) }}>
              Write the boss <b>from memory</b>. Getting it back out is what makes it stick.
            </div>
          </div>
          <div
            style={{
              position: "absolute",
              left: 1040,
              top: 270,
              width: 770,
              padding: "26px 30px",
              boxSizing: "border-box",
              background: C.panelSolid,
              border: `2px solid ${C.line}`,
              clipPath: cut(20),
              opacity: prog(f, judgeAt, 14, SOFT),
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ ...HEAD, fontSize: 24, color: C.cyan }}>IN-BROWSER JUDGE · YOUR PYTHON</div>
              <Chip text="RUN ▸" color={C.red} solid size={22} />
            </div>
            <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              {TESTS.map((t, i) => {
                const last = i === TESTS.length - 1;
                const at = last ? blowAt : judgeAt + 16 + i * 8;
                const o = prog(f, at, 12, SOFT);
                return (
                  <div
                    key={t}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      padding: "10px 14px",
                      background: last ? alpha(C.amber, 0.12 + 0.06 * pulse(f, 30)) : alpha(C.text, 0.04),
                      border: `2px solid ${last ? C.amber : "transparent"}`,
                      opacity: o,
                      translate: `${(1 - o) * 20}px 0px`,
                    }}
                  >
                    <span style={{ fontFamily: FONT.mono, fontSize: 22, color: last ? C.amber : C.mint, width: 24 }}>{last ? "▸" : "✓"}</span>
                    <span style={{ fontFamily: FONT.mono, fontSize: 22, color: last ? C.amber : C.text, whiteSpace: "nowrap" }}>{t}</span>
                    {last ? <span style={{ ...HEAD, fontSize: 18, letterSpacing: 2, color: C.amber, marginLeft: "auto" }}>FINAL BLOW</span> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
      {f >= endAt ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: prog(f, endAt, 16, SOFT) }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>BOSS RAID 02 · THE ODOMETER</div>
        </div>
      ) : null}
    </>
  );
};

export const RAID02_SCENES = {
  open: Open,
  r1: R1,
  r2: R2,
  r3: R3,
  r4: R4,
  boss: Boss,
  outro: Outro,
};
