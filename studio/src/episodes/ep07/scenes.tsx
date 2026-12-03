import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock, CodeLines } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, Big, Check, FULL, glide, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TileGeo, tileCX, tileX, tilesW, TRow, vis } from "./kit";
import { FTStrip, HourTrack, LoHi, Marker, PileGeo, Piles, SpeedCell, SpeedRow } from "./parts";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const fmt = (n: number) => n.toLocaleString("en-US");
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** 10000000 -> "10⁷" */
const pow10 = (n: number) => "10" + String(Math.round(Math.log10(n))).split("").map((d) => SUP[d]).join("");

type SRow = { lo: number; hi: number; mid: number; ok: boolean; lo2: number; hi2: number; hours?: number };

/** a readout line that cross-fades between states */
const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; center?: boolean; dur?: number }> = ({ x, y, w, states, center, dur = 10 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w }}>
    <Morph dur={dur} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w, textAlign: center ? "center" : "left" }}>{s.text}</div> }))]} />
  </div>
);
const Verdict: React.FC<{ text: string; color?: string; size?: number }> = ({ text, color = C.amber, size = 30 }) => <span style={{ ...HEAD, fontSize: size, color }}>{text}</span>;
const spread = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => (n === 1 ? a : Math.round(a + ((b - a) * i) / (n - 1))));

/* ======================================================================= *
 * 01 · THE PROBLEM — LC 875, the loop, step 1 (constraints), step 2       *
 * ======================================================================= */
const OPG: PileGeo = { x: 250, base: 740, colW: 104, gap: 56, bh: 26, bgap: 5 };

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p875 = PROBLEMS[875];
  /* b · the problem */
  const kokoAt = T.word("b", "Koko has piles of bananas");
  const hAt = T.word("b", "and h hours");
  const eachAt = T.word("b", "Each hour, she picks one pile");
  const upAt = T.word("b", "eats up to k bananas");
  const findAt = T.word("b", "Find the smallest k");
  const lcAt = T.word("b", "It's LeetCode eight seventy-five");
  const probOut = T.s.c - 4;
  const probO = vis(f, kokoAt, probOut, 12, 12);
  /* d · constraints */
  const conAt = T.s.d + 8;
  const upToAt = T.word("d", "Up to ten thousand piles");
  const everyAt = T.word("d", "Trying every speed");
  const thatsAt = T.word("d", "That's ten to the thirteenth steps");
  const halvAt = T.word("d", "Halving takes about thirty checks");
  const budAt = T.word("d", "The budget is n log M");
  const conO = vis(f, conAt, T.s.e - 2, 12, 10);
  /* e · brute force */
  const bruteAt = T.s.e + 6;
  const tryAt = T.word("e", "Try speed one");
  const slowAt = T.word("e", "It's slow");
  const rightAt = T.word("e", "obviously right");
  const theseAt = T.word("e", "On these five piles");
  const thirtyAt = T.word("e", "it takes thirty tries");
  const oracleAt = T.word("e", "Keep it as your oracle");
  const BR = O.bruteRows as { k: number; hours: number; ok: boolean }[];
  const kAts = [T.word("e", "one, then"), T.word("e", "two, then"), T.word("e", "three, until"), ...spread(T.word("e", "until one finishes in time") + 18, thirtyAt + 8, BR.length - 3)];
  const runO = vis(f, tryAt - 6, undefined, 12, 10);
  const doneAt = kAts[kAts.length - 1];
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- the problem ---------------- */}
      <Piles g={OPG} piles={O.piles} at={O.piles.map((_, i) => kokoAt + 4 + i * 6)} until={probOut} bracket={{ pile: 3, n: 5, at: upAt, until: findAt + 30, label: "≤ k" }} />
      <HourTrack x={OPG.x} y={812} h={O.h} slotW={58} slotH={44} gap={9} at={hAt + 4} until={probOut} states={[]} />
      {probO > 0 ? (
        <div style={{ ...FULL, opacity: probO }}>
          <Tag at={hAt + 10} x={OPG.x + O.h * 67 + 8} y={818}>
            <Label color={C.amber} size={26}>
              h = {O.h} HOURS
            </Label>
          </Tag>
          <Tag at={kokoAt} x={1010} y={318}>
            <Label size={22}>PILES OF BANANAS</Label>
            <div style={{ ...MONO, fontSize: 44, color: C.text, marginTop: 8 }}>piles = [{O.piles.join(", ")}]</div>
          </Tag>
          <Tag at={hAt} x={1010} y={432}>
            <Label size={22}>HOURS</Label>
            <div style={{ ...MONO, fontSize: 44, color: C.amber, marginTop: 8 }}>h = {O.h}</div>
          </Tag>
          <Tag at={eachAt} x={1010} y={546}>
            <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 34, color: C.text }}>
              Each hour: one pile, at most <span style={{ ...MONO, color: C.amber }}>k</span> bananas.
            </div>
          </Tag>
          <Tag at={findAt} x={1010} y={616}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
              <Label color={C.text} size={34}>
                THE SMALLEST
              </Label>
              <span style={{ ...MONO, fontSize: 92, lineHeight: 1, color: C.amber, textShadow: `0 0 ${18 + 16 * pulse(f, 34)}px ${alpha(C.amber, 0.55)}` }}>k = ?</span>
            </div>
          </Tag>
          <Tag at={lcAt} x={1010} y={770}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 14 }}>
              <Chip text={`LEETCODE ${p875.id} · ${p875.title.toUpperCase()}`} color={C.red} size={28} />
              <Label size={22}>{`${p875.difficulty.toUpperCase()} · ≈${p875.rating} EST. RATING`}</Label>
            </div>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- the solver's loop: big, then docked in the corner ---------------- */}
      <LoopRing
        keys={[
          { at: T.s.d, step: 1 },
          { at: T.s.e, step: 2 },
        ]}
        big={{
          at: T.s.c + 2,
          dock: T.s.d - 14,
          nodeAts: LOOP.map((_, i) => T.s.c + 14 + i * 7),
          glowAt: [
            { step: 1, at: T.word("c", "from constraints") },
            { step: 7, at: T.word("c", "to stress test") },
          ],
        }}
      />

      {/* ---------------- step 1: constraints ---------------- */}
      {conO > 0 ? (
        <div style={{ ...FULL, opacity: conO }}>
          <div style={{ position: "absolute", left: 170, top: 290, width: 760, height: 360, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22), translate: `0px ${(1 - prog(f, conAt, 14, SOFT)) * 20}px` }}>
            <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
            {[`1 ≤ piles.length ≤ ${pow10(O.nMax)}`, `1 ≤ piles[i] ≤ ${pow10(O.pMax)}`, `piles.length ≤ h ≤ ${pow10(O.pMax)}`].map((t, k) => (
              <div key={t} style={{ position: "absolute", left: 36, top: 84 + k * 64, ...MONO, fontSize: 40, color: C.text, opacity: prog(f, upToAt + k * 24, 12, SOFT), translate: `${(1 - prog(f, upToAt + k * 24, 12, SOFT)) * 20}px 0px` }}>
                {t}
              </div>
            ))}
            <div style={{ position: "absolute", left: 36, top: 290, opacity: prog(f, upToAt + 70, 12, SOFT) }}>
              <Label color={C.amber} size={24}>
                UP TO {fmt(O.nMax)} PILES · {fmt(O.pMax)} BANANAS EACH
              </Label>
            </div>
          </div>
          <Tag at={everyAt} x={1010} y={296}>
            <Label>TRY EVERY SPEED · k = 1 … {pow10(O.pMax)}</Label>
          </Tag>
          <Tag at={everyAt + 14} x={1010} y={338}>
            <Big size={84} color={C.amber}>
              {pow10(O.pMax)} × {pow10(O.nMax)} = {pow10(O.every)} STEPS
            </Big>
          </Tag>
          <Tag at={thatsAt} x={1010} y={446}>
            <Label>AT ≈ {pow10(O.rate)} SIMPLE STEPS A SECOND (PYTHON)</Label>
          </Tag>
          <Tag at={thatsAt + 14} x={1010} y={486}>
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <Big size={84} color={C.red}>
                ≈ {O.days} DAYS
              </Big>
              <span style={{ opacity: prog(f, thatsAt + 140, 10, SOFT) }}>
                <Check ok={false} size={64} />
              </span>
            </div>
            <div style={{ position: "relative", marginTop: 10, width: 640, height: 20, background: alpha(C.text, 0.08), clipPath: cut(5) }}>
              <div style={{ position: "absolute", left: 0, top: 0, height: 20, width: 640 * prog(f, thatsAt + 14, 130, EASE_IN_OUT), background: `linear-gradient(90deg, ${alpha(C.red, 0.5)}, ${C.red})`, boxShadow: `0 0 12px ${alpha(C.red, 0.5)}` }} />
            </div>
          </Tag>
          <Tag at={halvAt} x={1010} y={630}>
            <Label>HALVING · ≈ {O.checks} CHECKS × {pow10(O.nMax)} PILES</Label>
          </Tag>
          <Tag at={halvAt + 14} x={1010} y={670}>
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <Big size={72} color={C.mint}>
                3·10⁵ STEPS ≈ {O.halvingMs} MS
              </Big>
              <Check ok size={56} />
            </div>
          </Tag>
          <Tag at={budAt} x={1010} y={790}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <Label color={C.mint}>THE BUDGET</Label>
              <Chip text="O(n log M)" color={C.mint} solid size={34} />
              <Label size={22}>M = THE BIGGEST PILE</Label>
            </div>
          </Tag>
          {/* 30 halvings cover a billion speeds */}
          <Tag at={halvAt + 6} x={170} y={690}>
            <Label size={22}>{O.checks} HALVINGS · 2³⁰ = {fmt(O.pow30)} ≥ {pow10(O.pMax)}</Label>
          </Tag>
          {Array.from({ length: O.checks }, (_, k) => {
            const t = prog(f, halvAt + 16 + k * 3, 8, SOFT);
            return <div key={k} style={{ position: "absolute", left: 170 + k * 25, top: 732, width: 21, height: 34, background: alpha(C.mint, 0.12 + 0.5 * t), border: `2px solid ${mixCss(C.line, C.mint, t)}`, clipPath: cut(4), boxSizing: "border-box", opacity: prog(f, halvAt + 8, 10, SOFT) }} />;
          })}
        </div>
      ) : null}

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
          { at: bruteAt, reveal: 7 },
          { at: tryAt, hl: [3, 4, 5, 6], color: C.amber, tag: "k = 1, 2, 3 …" },
          { at: doneAt + 6, hl: [7], color: C.mint, tag: "FITS" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Tag at={slowAt} x={170} y={700}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text={`SLOW · UP TO ${pow10(O.pMax)} TRIES`} color={C.red} size={24} />
          <span style={{ opacity: prog(f, rightAt, 12, SOFT) }}>
            <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={24} />
          </span>
        </div>
      </Tag>
      <Tag at={oracleAt + 4} x={170} y={772}>
        <Chip text="ORACLE · STEP 7 WILL TEST AGAINST IT" color={C.amber} solid size={26} />
      </Tag>
      {runO > 0 ? (
        <div style={{ ...FULL, opacity: runO }}>
          <div style={{ position: "absolute", left: 1120, top: 300, ...MONO, fontSize: 28, color: C.muted }}>
            &gt;&gt;&gt; brute([<span style={{ color: C.text }}>{O.bruteP.join(", ")}</span>], <span style={{ color: C.amber }}>{O.bruteH}</span>)
          </div>
          <Label size={22} style={{ position: "absolute", left: 1120, top: 360 }}>
            SPEED
          </Label>
          <Morph
            dur={4}
            dy={6}
            style={{ position: "absolute", left: 1120, top: 394, width: 400, height: 96 }}
            states={BR.map((r, k) => ({ at: k === 0 ? -1e6 : kAts[k], text: <span style={{ ...MONO, fontSize: 88, lineHeight: 1, color: r.ok ? C.mint : C.text }}>k = {r.k}</span> }))}
          />
          <Morph
            dur={4}
            dy={6}
            style={{ position: "absolute", left: 1120, top: 512, width: 660, height: 50 }}
            states={BR.map((r, k) => ({
              at: k === 0 ? -1e6 : kAts[k],
              text: (
                <span style={{ ...MONO, fontSize: 40, color: r.ok ? C.mint : C.red }}>
                  {r.hours} h {r.ok ? "≤" : ">"} {O.bruteH} {r.ok ? "✓ FITS" : "✗"}
                </span>
              ),
            }))}
          />
        </div>
      ) : null}
      <FTStrip x={1120} y={600} cw={19} ch={30} gap={4} values={BR.map((r) => r.ok)} at={kAts} text={() => ""} />
      {f >= tryAt ? (
        <div style={{ position: "absolute", left: 1120, top: 652, display: "flex", alignItems: "baseline", gap: 14, opacity: prog(f, tryAt, 10, SOFT) }}>
          <Label size={22}>TRIES</Label>
          <Morph dur={4} dy={6} style={{ width: 70, height: 56 }} states={BR.map((_, k) => ({ at: k === 0 ? -1e6 : kAts[k], text: <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.amber }}>{k + 1}</span> }))} />
          <span style={{ opacity: prog(f, theseAt, 12, SOFT) }}>
            <Label size={22}>ON THESE {O.bruteP.length} PILES</Label>
          </span>
        </div>
      ) : null}
      <Tag at={doneAt + 8} x={1120} y={736}>
        <span style={{ ...MONO, fontSize: 44, color: C.mint }}>
          → {BR[BR.length - 1].k} <span style={{ ...HEAD, fontSize: 24, color: C.muted }}>AFTER {BR.length} TRIES</span>
        </span>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — step 3: piles [3, 6, 7, 11], 8 hours, every speed     *
 * ======================================================================= */
const SPG: PileGeo = { x: 190, base: 610, colW: 92, gap: 40, bh: 21, bgap: 6 };
const SRG: TileGeo = { x: 208, y: 740, w: 124, h: 110, gap: 14 };

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const LN = S.line as (SpeedCell & { per: number[] })[];
  const at = (k: number) => LN[k - 1];
  /* a */
  const threeAt = T.word("a", "Step three");
  const pileAts = [T.word("a", "three", 1), T.word("a", "six"), T.word("a", "seven"), T.word("a", "eleven")];
  const eightAt = T.word("a", "Eight hours");
  /* b */
  const k1At = T.s.b;
  const eachAt = T.word("b", "each banana takes an hour");
  const t27At = T.word("b", "That's twenty-seven hours");
  const slowAt = T.word("b", "Way too slow");
  /* c */
  const k6At = T.s.c;
  const c6 = [T.word("c", "Three takes one hour"), T.word("c", "Six takes one"), T.word("c", "Seven takes two"), T.word("c", "and eleven takes two")];
  const fitsAt = T.word("c", "Six hours: it fits");
  const askAt = T.word("c", "What does that tell you");
  /* d */
  const allAt = T.s.d;
  const fasterAt = T.word("d", "Eat faster");
  const aboveAt = T.word("d", "So every speed above six fits");
  /* e, f */
  const fillAt = T.s.e;
  const askQ = T.word("e", "ask one yes or no question");
  const noAts = [T.word("e", "No,"), T.word("e", "no,"), T.word("e", "no.")];
  const yesAt = T.word("e", "Then yes, from four on");
  const neverAt = T.word("e", "And it never flips back");
  const firstAt = T.s.f;
  const fourAt = T.word("f", "speed four");
  const reveal: Record<number, number> = {
    1: slowAt,
    6: fitsAt + 6,
    ...Object.fromEntries([7, 8, 9, 10, 11].map((k) => [k, allAt + 4 + (k - 7) * 7])),
    ...Object.fromEntries([2, 3, 4, 5].map((k) => [k, fillAt + 10 + (k - 2) * 10])),
  };
  const sumText = (k: number) => (
    <span style={{ ...MONO, fontSize: 40, color: at(k).ok ? C.mint : C.red }}>
      {at(k).per.join(" + ")} = {at(k).hours} h
    </span>
  );
  /** the sum at speed k with only the first n piles counted so far */
  const partial = (k: number, n: number) => (
    <span style={{ ...MONO, fontSize: 40, color: C.muted }}>
      {at(k).per.map((v, i) => (i < n ? <span key={i} style={{ color: C.text }}>{v}</span> : <span key={i}>?</span>)).reduce<React.ReactNode[]>((acc, el, i) => (i ? [...acc, " + ", el] : [el]), [])} = ? h
    </span>
  );
  const panelO = 1 - 0.75 * prog(f, fillAt, 12, EASE_IN_OUT) * (1 - prog(f, fourAt, 12, SOFT));
  return (
    <>
      <LoopRing
        visited={[1]}
        keys={[
          { at: 0, step: 2 },
          { at: threeAt, step: 3 },
        ]}
      />
      <Piles
        g={SPG}
        piles={S.P}
        at={pileAts}
        states={[
          { at: k1At + 8, k: 1, hoursAt: S.P.map(() => eachAt) },
          { at: k6At + 8, k: 6, hoursAt: c6 },
          { at: fasterAt, k: 7 },
          { at: fillAt, k: 0 },
          { at: fourAt, k: 4 },
        ]}
        hourGlow={c6.map((a, i) => ({ pile: i, at: a }))}
      />
      {/* ---------------- the speed panel ---------------- */}
      <div style={{ ...FULL, opacity: panelO }}>
        <Tag at={k1At} x={770} y={262}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <Label size={24}>SPEED</Label>
            <Morph
              dy={10}
              style={{ width: 300, height: 70 }}
              states={[
                { at: -1e6, text: <span style={{ ...MONO, fontSize: 64, lineHeight: 1, color: C.text }}>k = 1</span> },
                { at: k6At, text: <span style={{ ...MONO, fontSize: 64, lineHeight: 1, color: C.text }}>k = 6</span> },
                { at: fasterAt, text: <span style={{ ...MONO, fontSize: 64, lineHeight: 1, color: C.text }}>k = 7</span> },
                { at: fourAt, text: <span style={{ ...MONO, fontSize: 64, lineHeight: 1, color: C.mint }}>k = 4</span> },
              ]}
            />
          </div>
        </Tag>
        <HourTrack
          x={770}
          y={390}
          h={S.h}
          slotW={62}
          slotH={50}
          gap={8}
          at={eightAt}
          states={[
            { at: t27At, used: at(1).hours },
            { at: k6At + 4, used: 0 },
            { at: fitsAt, used: at(6).hours },
            { at: fasterAt + 20, used: at(7).hours },
            { at: fourAt + 6, used: at(4).hours },
          ]}
        />
        <Tag at={eightAt + 6} x={770} y={352}>
          <Label size={22} color={C.amber}>
            h = {S.h} HOURS
          </Label>
        </Tag>
        <Readout
          x={770}
          y={462}
          w={960}
          states={[
            { at: t27At, text: sumText(1) },
            ...[0, 1, 2, 3, 4].map((n) => ({ at: n === 0 ? k6At + 4 : c6[n - 1], text: partial(6, n) })),
            { at: fitsAt, text: sumText(6) },
            { at: fasterAt + 20, text: sumText(7) },
            { at: fourAt + 6, text: sumText(4) },
          ]}
        />
        <Readout
          x={770}
          y={528}
          w={960}
          states={[
            { at: slowAt, text: <Verdict text={`${at(1).hours} > ${S.h} · WAY TOO SLOW ✗`} color={C.red} /> },
            { at: k6At + 4, text: <Verdict text="EACH PILE: p / 6, ROUNDED UP" color={C.muted} size={28} /> },
            { at: fitsAt + 8, text: <Verdict text={`${at(6).hours} ≤ ${S.h} · IT FITS ✓`} color={C.mint} /> },
            { at: askAt, text: <Verdict text="AND SPEEDS 7, 8, 9 …?" color={C.amber} /> },
            { at: fasterAt + 20, text: <Verdict text="FASTER · NO PILE TAKES LONGER" color={C.text} size={28} /> },
            { at: fourAt + 10, text: <Verdict text={`EXACTLY ${S.h} HOURS · IT FITS ✓`} color={C.mint} /> },
          ]}
        />
      </div>

      {/* ---------------- every speed ---------------- */}
      <Tag at={k1At + 4} x={SRG.x} y={700}>
        <Label size={22}>EVERY SPEED · k = 1 … {S.line.length}</Label>
      </Tag>
      <Tag at={askQ} x={SRG.x + tilesW(SRG, LN.length)} y={694} right>
        <div style={{ ...MONO, fontSize: 28, color: C.amber }}>
          ok(k): <span style={{ color: C.text }}>done in {S.h} hours?</span>
        </div>
      </Tag>
      <SpeedRow
        g={SRG}
        cells={LN}
        at={k1At + 6}
        reveal={reveal}
        ask={[{ ks: [7, 8, 9], at: askAt + 6, until: allAt + 30 }]}
        first={{ k: S.answer, at: firstAt }}
        botSize={26}
        topSize={42}
      />
      <FTStrip x={SRG.x} y={862} cw={SRG.w} ch={42} gap={SRG.gap} values={LN.map((c) => c.ok)} at={[...noAts, ...spread(yesAt, yesAt + 28, 8)]} fontSize={22} glow={[{ i: S.answer - 1, at: firstAt }]} />
      {/* the flip: one boundary, never crossed back */}
      {f >= neverAt - 2 ? (
        <div style={{ position: "absolute", left: tileX(SRG, S.answer - 1) - SRG.gap / 2 - 2, top: 728, width: 4, height: 186, background: C.amber, boxShadow: `0 0 14px ${alpha(C.amber, 0.7)}`, opacity: prog(f, neverAt, 10, SOFT), scale: `1 ${prog(f, neverAt, 14, SOFT)}` }} />
      ) : null}
      <Tag at={firstAt + 4} x={tileCX(SRG, S.answer - 1)} y={692} center>
        <Chip text={`FIRST YES · k = ${S.answer}`} color={C.mint} solid size={22} />
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · HALVE IT — step 4 (reduce): find the first yes, 30 speeds, 4 checks *
 * ======================================================================= */
const RG: TileGeo = { x: 153, y: 430, w: 48, h: 64, gap: 6 };

/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const R = N.reduce;
  const RW = R.rows as SRow[];
  const cells = N.open.bruteRows as SpeedCell[];
  /* a · the abstract line */
  const fourAt = T.word("a", "Step four");
  const neverAt = T.word("a", "You never need the whole table");
  const lineAt = T.word("a", "The speeds from one");
  const everyAt = T.word("a", "every no comes before every yes");
  const jobAt = T.word("a", "So the job is to find the first yes");
  const aOut = T.s.b;
  /* b..e */
  const pilesAt = T.s.b + 4;
  const tilesAt = T.word("b", "so that's thirty speeds");
  const mAts = [T.word("c", "Check the middle"), T.s.d, T.word("d", "Twenty-seven"), T.word("d", "Twenty-nine")];
  const hAts = [T.word("c", "Eight hours"), mAts[1] + 14, mAts[2] + 12, mAts[3] + 12];
  const xAts = [T.word("c", "Too slow"), mAts[1] + 22, mAts[2] + 18, mAts[3] + 18];
  const slowerAt = T.word("c", "every slower speed fails too");
  const halfAt = T.word("c", "So the whole left half goes");
  const dAts = [halfAt, xAts[1] + 10, xAts[2] + 8, xAts[3] + 8];
  const throwsAt = T.word("d", "Each check throws away the left part");
  const meetAt = T.s.e;
  const ansAt = T.word("e", "That's the answer");
  const itselfAt = T.word("e", "And thirty itself needs no check");
  const thatAt = T.word("e", "At that speed");
  const reveal: Record<number, number> = {};
  RW.forEach((r, k) => {
    reveal[r.mid] = xAts[k];
    // every speed from lo up to mid fails too: it lights red right after mid's verdict
    for (let s = r.lo; s < r.mid; s++) reveal[s] = k === 0 ? slowerAt + (r.mid - 1 - s) * 2 : xAts[k] + 4 + (r.mid - 1 - s) * 2;
  });
  const lineO = vis(f, T.s.a + 4, aOut, 12, 10);
  const bx = 200 + 0.38 * 1520; // where the (unknown) flip sits on the abstract line
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: 0, step: 3 },
          { at: fourAt, step: 4 },
        ]}
      />
      {/* ---------------- a: the line never has to exist ---------------- */}
      {lineO > 0 ? (
        <div style={{ ...FULL, opacity: lineO }}>
          {N.small.line.map((c, i) => (
            <div key={i} style={{ position: "absolute", left: 360 + i * 110, width: 100, top: 300, textAlign: "center", ...MONO, fontWeight: 500, fontSize: 24, color: C.muted, opacity: prog(f, T.s.a + 6 + i * 2, 10, SOFT) }}>
              {c.k}
            </div>
          ))}
          <Tag at={neverAt + 8} x={960} y={436} center>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
              <span style={{ ...MONO, fontSize: 30, color: C.text }}>ok(k) = hours(piles, k) ≤ h</span>
              <Label size={22} color={C.amber}>
                COMPUTED ONLY WHERE YOU LOOK
              </Label>
            </div>
          </Tag>
          {/* the abstract sorted line: 1 … max(piles) */}
          {(() => {
            const g = prog(f, lineAt, 30, EASE_IN_OUT);
            const sp = prog(f, everyAt, 16, SOFT);
            const w = 1520 * g;
            return (
              <>
                <div style={{ position: "absolute", left: 200, top: 560, width: w, height: 64, border: `3px solid ${C.line}`, background: alpha(C.text, 0.04), clipPath: cut(10), boxSizing: "border-box", overflow: "hidden" }}>
                  <div style={{ position: "absolute", left: 0, top: 0, width: (bx - 200) * sp, height: 64, background: alpha(C.red, 0.22) }} />
                  <div style={{ position: "absolute", left: bx - 200, top: 0, width: (1720 - bx) * sp, height: 64, background: alpha(C.mint, 0.2) }} />
                  <div style={{ position: "absolute", left: 0, width: bx - 200, top: 0, height: 64, display: "flex", alignItems: "center", justifyContent: "center", ...HEAD, fontSize: 30, color: C.red, opacity: sp }}>NO · NO · NO · NO</div>
                  <div style={{ position: "absolute", left: bx - 200, width: 1720 - bx, top: 0, height: 64, display: "flex", alignItems: "center", justifyContent: "center", ...HEAD, fontSize: 30, color: C.mint, opacity: sp }}>YES · YES · YES · YES · YES · YES</div>
                </div>
                <div style={{ position: "absolute", left: 200, top: 640, ...MONO, fontSize: 26, color: C.muted, opacity: g }}>1</div>
                <div style={{ position: "absolute", left: 1720, top: 640, translate: "-100% 0px", ...MONO, fontSize: 26, color: C.muted, opacity: prog(f, lineAt + 24, 10, SOFT) }}>
                  max(piles)
                </div>
                <div style={{ position: "absolute", left: 960, top: 644, translate: "-50% 0px", opacity: prog(f, lineAt + 4, 12, SOFT) }}>
                  <Label size={22}>EVERY SPEED, SORTED · NOTHING IS BUILT</Label>
                </div>
              </>
            );
          })()}
          <Marker keys={[{ at: 0, x: bx }]} y={556} at={jobAt} label="first yes?" color={C.amber} down size={30} />
          {f >= jobAt ? <div style={{ position: "absolute", left: bx - 2, top: 552, width: 4, height: 80, background: C.amber, boxShadow: `0 0 ${12 + 8 * pulse(f, 30)}px ${alpha(C.amber, 0.8)}`, opacity: prog(f, jobAt, 10, SOFT) }} /> : null}
        </div>
      ) : null}
      <FTStrip x={360} y={340} cw={100} ch={60} gap={10} values={N.small.line.map((c) => c.ok)} at={T.s.a + 6} stagger={2} until={aOut} fontSize={26} unknownAt={neverAt + 2} />

      {/* ---------------- b..e: halving 30 speeds ---------------- */}
      <Tag at={pilesAt} x={RG.x} y={262}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <Label size={22}>THE BRUTE FORCE'S PILES</Label>
          <span style={{ ...MONO, fontSize: 34, color: C.text }}>
            [{R.P.join(", ")}] · <span style={{ color: C.amber }}>h = {R.h}</span>
          </span>
        </div>
      </Tag>
      <Tag at={tilesAt} x={RG.x} y={322}>
        <Label size={22}>SPEEDS 1 … {cells.length} · ok(k): DONE IN {R.h} HOURS?</Label>
      </Tag>
      <SpeedRow
        g={RG}
        cells={cells}
        at={cells.map((_, i) => tilesAt + i)}
        reveal={reveal}
        bare
        tint={0.34}
        topSize={26}
        focus={RW.map((r, k) => ({ k: r.mid, at: mAts[k] + 4, until: dAts[k] }))}
        dim={RW.map((r, k) => ({ ks: Array.from({ length: r.mid - r.lo + 1 }, (_, j) => r.lo + j), at: dAts[k], amount: 0.7 }))}
        first={{ k: R.answer, at: meetAt + 4 }}
      />
      {/* hours under each checked tile */}
      {RW.map((r, k) => (
        <Tag key={k} at={hAts[k]} x={tileCX(RG, r.mid - 1)} y={RG.y + RG.h + 8} center>
          <span style={{ ...MONO, fontSize: 24, color: C.red }}>{r.hours}h</span>
        </Tag>
      ))}
      <Marker keys={RW.map((r, k) => ({ at: mAts[k], x: tileCX(RG, r.mid - 1) }))} y={RG.y - 8} at={mAts[0] - 4} until={meetAt} label="mid" color={C.red} down />
      <LoHi
        g={RG}
        y={RG.y + RG.h + 44}
        lo={[{ at: tilesAt + 30, i: 0 }, ...RW.map((r, k) => ({ at: dAts[k] + 6, i: r.lo2 - 1 }))]}
        hi={[{ at: tilesAt + 30, i: cells.length - 1 }]}
        at={tilesAt + 30}
        glowLo={[meetAt]}
        glowHi={[meetAt]}
        dur={18}
      />
      {/* the check log */}
      {RW.map((r, k) => {
        const t = prog(f, hAts[k], 10, SOFT);
        const lit = prog(f, throwsAt, 10, SOFT) * (1 - prog(f, throwsAt + 50, 12, EASE_IN_OUT));
        return t > 0 ? (
          <div key={k} style={{ position: "absolute", left: 170, top: 648 + k * 52, display: "flex", alignItems: "baseline", gap: 18, ...MONO, fontSize: 30, color: C.text, opacity: t, translate: `${(1 - t) * 16}px 0px` }}>
            <span style={{ color: C.dim, width: 30 }}>{k + 1}</span>
            <span>mid {r.mid}</span>
            <span style={{ color: C.red, opacity: prog(f, xAts[k], 10, SOFT) }}>
              {r.hours} h &gt; {R.h} ✗
            </span>
            <span style={{ color: mixCss(C.cyan, C.text, lit * 0.0), opacity: prog(f, dAts[k], 10, SOFT), textShadow: lit > 0 ? `0 0 ${12 * lit}px ${alpha(C.cyan, 0.8)}` : undefined }}>→ lo = {r.lo2}</span>
          </div>
        ) : null;
      })}
      {/* checks vs tries */}
      {f >= mAts[0] ? (
        <div style={{ position: "absolute", left: 1000, top: 640, display: "flex", alignItems: "flex-end", gap: 56, opacity: prog(f, mAts[0], 12, SOFT) }}>
          <div>
            <Label size={22}>CHECKS</Label>
            <Morph dur={6} dy={10} style={{ marginTop: 6, width: 120, height: 120 }} states={[{ at: -1e6, text: <Big size={120} color={C.red}>1</Big> }, ...mAts.slice(1).map((a, k) => ({ at: a, text: <Big size={120} color={C.red}>{k + 2}</Big> })), { at: ansAt, text: <Big size={120} color={C.mint}>{R.checks}</Big> }]} />
          </div>
          <div style={{ opacity: prog(f, ansAt, 12, SOFT), paddingBottom: 8 }}>
            <Label size={22}>BRUTE FORCE</Label>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 6 }}>
              <Big size={84} color={C.dim}>
                {cells.length}
              </Big>
              <Label size={22}>TRIES</Label>
            </div>
          </div>
        </div>
      ) : null}
      <Tag at={meetAt + 6} x={tileX(RG, cells.length - 1) + RG.w} y={340} right>
        <Morph
          dy={10}
          style={{ width: 520, height: 40 }}
          states={[
            { at: -1e6, text: <div style={{ width: 520, textAlign: "right" }}><Chip text={`lo = hi = ${R.answer}`} color={C.mint} solid size={24} /></div> },
            { at: itselfAt, text: <div style={{ width: 520, textAlign: "right" }}><Chip text={`${R.answer} WAS NEVER CHECKED`} color={C.amber} size={24} /></div> },
          ]}
        />
      </Tag>
      <Tag at={thatAt} x={1000} y={846}>
        <div style={{ ...MONO, fontSize: 30, color: C.mint }}>
          k = {R.answer}: {R.P.map(() => "1").join(" + ")} = {R.hoursAtMax} h ≤ {R.h} ✓
        </div>
        <div style={{ marginTop: 10, opacity: prog(f, thatAt + 40, 12, SOFT) }}>
          <Label size={22}>h ≥ NUMBER OF PILES · max(piles) ALWAYS FITS</Label>
        </div>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT · BREAK IT — the staircase, a line that flips back, LC 1011 *
 * ======================================================================= */
/** a bar chart: bars rise, a staircase outline, an h line that colours them */
const Chart: React.FC<{
  x: number;
  base: number;
  bw: number;
  gap: number;
  unit: number;
  values: number[];
  at: number;
  stairAt?: number;
  thr?: { v: number; at: number; label: string };
  colorAt?: number;
  title: React.ReactNode;
  titleAt: number;
}> = ({ x, base, bw, gap, unit, values, at, stairAt, thr, colorAt, title, titleAt }) => {
  const f = useCurrentFrame();
  const n = values.length;
  const w = n * bw + (n - 1) * gap;
  const bx = (i: number) => x + i * (bw + gap);
  const st = stairAt !== undefined ? prog(f, stairAt, 30, EASE_IN_OUT) : 0;
  const path = values.map((v, i) => `${i === 0 ? "M" : "L"} ${bx(i)} ${base - v * unit} L ${bx(i) + bw} ${base - v * unit}`).join(" ");
  return (
    <div style={{ ...FULL, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x, top: 300, opacity: prog(f, titleAt, 12, SOFT) }}>{title}</div>
      <div style={{ position: "absolute", left: x - 10, top: base, width: w + 20, height: 3, background: alpha(C.text, 0.25), opacity: prog(f, at, 10, SOFT) }} />
      {values.map((v, i) => {
        const t = prog(f, at + i * 3, 14, SOFT);
        const ok = thr ? v <= thr.v : true;
        const ct = colorAt !== undefined ? prog(f, colorAt + i * 3, 10, SOFT) : 0;
        const col = mixCss(alpha(C.text, 0.5), ok ? C.mint : C.red, ct);
        const hh = v * unit * t;
        return (
          <React.Fragment key={i}>
            <div style={{ position: "absolute", left: bx(i), top: base - hh, width: bw, height: hh, background: `linear-gradient(180deg, ${mixCss(alpha(C.text, 0.45), alpha(ok ? C.mint : C.red, 0.75), ct)}, ${mixCss(alpha(C.text, 0.12), alpha(ok ? C.mint : C.red, 0.25), ct)})`, border: `2px solid ${col}`, boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: bx(i) + bw / 2, top: base - v * unit - 32, translate: "-50% 0px", ...MONO, fontSize: 24, color: mixCss(C.text, ok ? C.mint : C.red, ct), opacity: prog(f, at + i * 3 + 8, 10, SOFT) }}>{v}</div>
            <div style={{ position: "absolute", left: bx(i) + bw / 2, top: base + 10, translate: "-50% 0px", ...MONO, fontWeight: 500, fontSize: 20, color: C.dim, opacity: t }}>{i + 1}</div>
          </React.Fragment>
        );
      })}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {st > 0 ? <path d={path} pathLength={1} stroke={C.amber} strokeWidth={5} fill="none" strokeDasharray="1 1" strokeDashoffset={1 - st} style={{ filter: `drop-shadow(0 0 8px ${alpha(C.amber, 0.7)})` }} /> : null}
        {thr && f >= thr.at ? <line x1={x - 14} x2={mix(x - 14, x + w + 14, prog(f, thr.at, 16, EASE_IN_OUT))} y1={base - thr.v * unit} y2={base - thr.v * unit} stroke={C.amber} strokeWidth={3} strokeDasharray="10 8" /> : null}
      </svg>
      {thr ? (
        <div style={{ position: "absolute", left: x + w + 20, top: base - thr.v * unit - 16, ...MONO, fontSize: 26, color: C.amber, opacity: prog(f, thr.at + 10, 10, SOFT) }}>{thr.label}</div>
      ) : null}
      <div style={{ position: "absolute", left: x + w / 2, top: base + 40, translate: "-50% 0px", ...HEAD, fontSize: 20, letterSpacing: 4, color: C.dim, opacity: prog(f, at, 10, SOFT) }}>SPEED k</div>
    </div>
  );
};

/** packages in order: equal-width boxes, height by weight */
const Packages: React.FC<{ x: number; base: number; w: number; gap: number; weights: number[]; at: number; until?: number; glow?: { i: number[]; at: number; until?: number; color: string }[] }> = ({ x, base, w, gap, weights, at, until, glow = [] }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {weights.map((wt, i) => {
        const t = prog(f, at + i * 3, 12, SOFT);
        const gl = glow.filter((g) => g.i.includes(i));
        const gT = gl.reduce((m, g) => Math.max(m, vis(f, g.at, g.until, 10, 10)), 0);
        const gc = gl.length ? gl[gl.length - 1].color : C.amber;
        const hh = 18 + 6 * wt;
        return (
          <React.Fragment key={i}>
            <div style={{ position: "absolute", left: x + i * (w + gap), top: base - hh, width: w, height: hh, background: mixCss(alpha(C.cyan, 0.16), alpha(gc, 0.3), gT), border: `3px solid ${mixCss(alpha(C.cyan, 0.7), gc, gT)}`, boxShadow: gT > 0 ? `0 0 ${18 * gT}px ${alpha(gc, 0.5 * gT)}` : undefined, boxSizing: "border-box", opacity: t, translate: `0px ${(1 - t) * 14}px` }} />
            <div style={{ position: "absolute", left: x + i * (w + gap) + w / 2, top: base + 8, translate: "-50% 0px", ...MONO, fontSize: 24, color: mixCss(C.text, gc, gT), opacity: t }}>{wt}</div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const BG6: TileGeo = { x: 450, y: 400, w: 150, h: 110, gap: 24 };

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  const BAD = P.bad as boolean[];
  const BR = P.badRows as SRow[];
  /* part 1 */
  const fiveAt = T.word("a", "Step five");
  const whyAt = T.word("a", "Why can one check");
  const pileAt = T.s.b;
  const raiseAt = T.word("b", "Raise k, and that never grows");
  const totalAt = T.word("b", "So the total never grows either");
  const onceAt = T.word("b", "Once a speed works");
  const flipAt = T.word("b", "The line flips once");
  const p1Out = T.s.c;
  /* part 2 */
  const breakAt = T.s.c;
  const cellAts = [T.word("c", "no,", 0), T.word("c", "yes,", 0), T.word("c", "no,", 1), T.word("c", "no,", 2), T.word("c", "yes,", 1), T.word("c", "yes.")];
  const mAts = [T.word("c", "Binary search checks three"), T.word("c", "then five"), T.word("c", "then four")];
  const retAt = T.word("c", "It returns five");
  const firstAt = T.word("c", "But the first yes is two");
  const stampAt = T.s.d;
  const p2Out = T.s.e;
  /* part 3 */
  const lcAt = T.word("e", "LeetCode ten eleven");
  const shipAt = T.word("e", "Ship packages in order");
  const capAt = T.word("e", "Find the smallest ship capacity");
  const whichAt = T.word("e", "Which yes or no question");
  const QS = script.checkpoints.cp2.options;
  const oneAt = T.s.f;
  const biggerAt = T.word("f", "A bigger ship never needs more days");
  const primeAt = T.word("f", "Prime");
  const evenAt = T.word("f", "even,");
  const squareAt = T.word("f", "and square");
  const CS = P.cs as number[];
  const SX = 660;
  const scw = 56;
  const sgap = 6;
  const rows = [
    { key: "ships", label: `A · SHIPS IN ${P.D} DAYS?`, at: oneAt + 4 },
    { key: "prime", label: "B · c IS PRIME?", at: primeAt },
    { key: "even", label: "C · DAY COUNT IS EVEN?", at: evenAt },
    { key: "square", label: "D · c IS A SQUARE?", at: squareAt },
  ] as const;
  const strips = P.strips as Record<string, boolean[]>;
  const flips = (a: boolean[]) => a.reduce((m, v, i) => m + (i && v !== a[i - 1] ? 1 : 0), 0);
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: 0, step: 4 },
          { at: fiveAt, step: 5 },
        ]}
      />
      {/* ================= part 1: why the line flips once ================= */}
      {f < p1Out + 12 ? (
        <div style={{ ...FULL, opacity: 1 - prog(f, p1Out, 10, EASE_IN_OUT) }}>
          <Chart
            x={190}
            base={730}
            bw={40}
            gap={12}
            unit={24}
            values={P.stair}
            at={pileAt + 6}
            stairAt={raiseAt}
            titleAt={pileAt}
            title={
              <div>
                <Label size={22}>ONE PILE OF {P.stairP}</Label>
                <div style={{ ...MONO, fontSize: 34, color: C.text, marginTop: 6 }}>
                  hours = ⌈{P.stairP} / k⌉
                </div>
              </div>
            }
          />
          <Chart
            x={1000}
            base={730}
            bw={52}
            gap={14}
            unit={11}
            values={P.totals}
            at={whyAt}
            stairAt={totalAt}
            thr={{ v: N.small.h, at: onceAt, label: `h = ${N.small.h}` }}
            colorAt={onceAt + 10}
            titleAt={whyAt}
            title={
              <div>
                <Label size={22}>ALL FOUR PILES [{N.small.P.join(", ")}]</Label>
                <div style={{ ...MONO, fontSize: 34, color: C.text, marginTop: 6 }}>total hours</div>
              </div>
            }
          />
          <Tag at={raiseAt + 20} x={190} y={392}>
            <Chip text="k GROWS → NEVER GOES UP" color={C.amber} size={22} />
          </Tag>
          <Tag at={totalAt + 20} x={1260} y={392}>
            <Chip text="THE TOTAL NEVER GOES UP" color={C.amber} size={22} />
          </Tag>
          <FTStrip x={1000} y={800} cw={52} ch={40} gap={14} values={P.totals.map((v: number) => v <= N.small.h)} at={flipAt} stagger={3} fontSize={20} />
          <Tag at={flipAt + 30} x={1000 + 11 * 66 - 14} y={856} right>
            <Chip text="FLIPS ONCE ✓" color={C.mint} solid size={22} />
          </Tag>
        </div>
      ) : null}

      {/* ================= part 2: break it ================= */}
      <Tag at={breakAt + 4} until={p2Out} x={BG6.x} y={262}>
        <Label size={24} color={C.text}>
          A LINE THAT FLIPS BACK
        </Label>
      </Tag>
      {f >= cellAts[0] - 2 && f < p2Out + 12 ? (
        <div style={{ ...FULL, opacity: 1 - prog(f, p2Out, 10, EASE_IN_OUT) }}>
          {BAD.map((_, i) => (
            <div key={i} style={{ position: "absolute", left: tileCX(BG6, i), top: 352, translate: "-50% 0px", ...MONO, fontSize: 30, color: C.muted, opacity: prog(f, cellAts[i], 10, SOFT) }}>
              {i + 1}
            </div>
          ))}
        </div>
      ) : null}
      <FTStrip x={BG6.x} y={BG6.y} cw={BG6.w} ch={BG6.h} gap={BG6.gap} values={BAD} at={cellAts} until={p2Out} fontSize={44} glow={[...BR.map((r, k) => ({ i: r.mid - 1, at: mAts[k], until: k + 1 < mAts.length ? mAts[k + 1] : retAt, color: C.red })), { i: P.badAnswer - 1, at: retAt, until: firstAt + 6, color: C.amber }, { i: P.badFirst - 1, at: firstAt, color: C.mint }]} />
      <Marker keys={BR.map((r, k) => ({ at: mAts[k], x: tileCX(BG6, r.mid - 1) }))} y={BG6.y - 54} at={mAts[0] - 4} until={retAt} label="mid" color={C.red} down />
      <LoHi
        g={BG6}
        y={BG6.y + BG6.h + 16}
        lo={[{ at: mAts[0] - 6, i: 0 }, ...BR.filter((r) => !r.ok).map((r) => ({ at: mAts[BR.indexOf(r)] + 16, i: r.lo2 - 1 }))]}
        hi={[{ at: mAts[0] - 6, i: BAD.length - 1 }, ...BR.filter((r) => r.ok).map((r) => ({ at: mAts[BR.indexOf(r)] + 16, i: r.hi2 - 1 }))]}
        at={mAts[0] - 6}
        until={p2Out}
      />
      <Arc a={[tileCX(BG6, P.badAnswer - 1), BG6.y + BG6.h + 84]} b={[tileCX(BG6, P.badFirst - 1), BG6.y + BG6.h + 84]} at={firstAt + 6} until={p2Out} color={C.red} lift={-40} label="MISSED" labelDy={52} labelSize={26} />
      {f >= mAts[0] - 2 && f < p2Out + 12 ? (
        <div style={{ ...FULL, opacity: 1 - prog(f, p2Out, 10, EASE_IN_OUT) }}>
          <Readout
            x={260}
            y={720}
            w={1400}
            center
            states={[
              ...BR.map((r, k) => ({ at: mAts[k] + 4, text: <span style={{ ...MONO, fontSize: 38, color: r.ok ? C.mint : C.red }}>mid {r.mid}: {r.ok ? "YES" : "NO"} → {r.ok ? `hi = ${r.hi2}` : `lo = ${r.lo2}`}</span> })),
              { at: retAt, text: <span style={{ ...MONO, fontSize: 38, color: C.amber }}>lo = hi = {P.badAnswer} → returns {P.badAnswer}</span> },
              { at: firstAt + 4, text: <Verdict text={`BUT THE FIRST YES IS ${P.badFirst} ✗`} color={C.red} size={40} /> },
            ]}
          />
        </div>
      ) : null}
      <Stamp text="NOT MONOTONE = NOT SAFE" at={stampAt + 6} until={p2Out - 6} x={560} y={814} size={72} rotate={-4} color={C.amber} />

      {/* ================= part 3: LC 1011, which question? ================= */}
      <Tag at={lcAt} x={170} y={262}>
        <Label size={26} color={C.text}>
          LC 1011 · {PROBLEMS[1011].title.toUpperCase()}
        </Label>
      </Tag>
      <Packages x={170} base={420} w={64} gap={10} weights={P.W} at={shipAt} glow={[{ i: P.W.map((_: number, i: number) => i), at: biggerAt, until: biggerAt + 40, color: C.mint }]} />
      <Tag at={shipAt + 20} x={950} y={318}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Chip text="IN ORDER · ONE SHIP A DAY" color={C.cyan} size={24} />
          <span style={{ opacity: prog(f, shipAt + 34, 12, SOFT) }}>
            <Chip text={`WITHIN D = ${P.D} DAYS`} color={C.amber} size={24} />
          </span>
        </div>
      </Tag>
      <Tag at={capAt} until={oneAt + 10} x={1400} y={316}>
        <div>
          <Label size={22}>SMALLEST CAPACITY</Label>
          <span style={{ ...MONO, fontSize: 80, lineHeight: 1.1, color: C.amber, textShadow: `0 0 ${18 + 16 * pulse(f, 34)}px ${alpha(C.amber, 0.55)}` }}>c = ?</span>
        </div>
      </Tag>
      {/* the four candidate questions, previewed while the narration asks (the card follows) */}
      {rows.map((r, k) => (
        <Tag key={r.key} at={whichAt + 6 + k * 8} until={oneAt} x={170} y={530 + k * 70}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ ...HEAD, fontSize: 26, color: C.amber, width: 40, height: 40, border: `2px solid ${C.amber}`, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", paddingTop: 2 }}>{r.label[0]}</span>
            <span style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 32, color: C.text }}>{QS[k]}</span>
            <span style={{ ...MONO, fontSize: 30, color: C.amber, opacity: 0.5 + 0.5 * pulse(f + k * 9, 40) }}>?</span>
          </div>
        </Tag>
      ))}
      {/* the four questions, over c = 10 … 20 */}
      {f >= oneAt ? (
        <div style={{ ...FULL, opacity: prog(f, oneAt, 12, SOFT) }}>
          <div style={{ position: "absolute", left: 170, top: 494 }}>
            <Label size={20}>CAPACITY c</Label>
          </div>
          {CS.map((c, i) => (
            <div key={c} style={{ position: "absolute", left: SX + i * (scw + sgap), width: scw, top: 492, textAlign: "center", ...MONO, fontWeight: 500, fontSize: 22, color: C.muted }}>
              {c}
            </div>
          ))}
          <div style={{ position: "absolute", left: 170, top: 528, opacity: prog(f, biggerAt, 12, SOFT) }}>
            <Label size={20} color={C.text}>
              DAYS NEEDED
            </Label>
          </div>
          {(P.days as number[]).map((d, i) => (
            <div key={i} style={{ position: "absolute", left: SX + i * (scw + sgap), width: scw, top: 526, textAlign: "center", ...MONO, fontSize: 24, color: d <= P.D ? C.mint : C.text, opacity: prog(f, biggerAt + i * 3, 10, SOFT) }}>
              {d}
            </div>
          ))}
          {rows.map((r, k) => (
            <React.Fragment key={r.key}>
              <div style={{ position: "absolute", left: 170, top: 572 + k * 66, height: 52, display: "flex", alignItems: "center", opacity: prog(f, r.at, 10, SOFT) }}>
                <Label size={24} color={k === 0 ? C.text : C.muted}>
                  {r.label}
                </Label>
              </div>
              <div style={{ position: "absolute", left: SX + CS.length * (scw + sgap) + 18, top: 572 + k * 66, height: 52, display: "flex", alignItems: "center", opacity: prog(f, r.at + 30, 10, SOFT) }}>
                <Chip text={flips(strips[r.key]) === 1 ? "FLIPS ONCE ✓" : `FLIPS ${flips(strips[r.key])} TIMES ✗`} color={flips(strips[r.key]) === 1 ? C.mint : C.red} solid={flips(strips[r.key]) === 1} size={22} />
              </div>
            </React.Fragment>
          ))}
        </div>
      ) : null}
      {rows.map((r, k) => (
        <FTStrip key={r.key} x={SX} y={572 + k * 66} cw={scw} ch={52} gap={sgap} values={strips[r.key]} at={r.at} stagger={2} mono fontSize={26} text={(v) => (v ? "✓" : "✗")} glow={k === 0 ? [{ i: strips.ships.indexOf(true), at: oneAt + 34 }] : []} />
      ))}
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · SAME SEARCH, NEW QUESTION — step 4 again: the variants             *
 * ======================================================================= */
/* @scene variants */
export const Variants: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const V = N.variants;
  const fourAt = T.word("a", "Step four");
  const manyAt = T.word("a", "Many problems are this same search");
  const minAt = T.word("b", "That flips once, right at the minimum");
  const lits = [T.s.b, T.word("b", "Split array largest sum"), T.word("b", "A rotated sorted array"), T.word("b", "A sorted matrix"), T.word("b", "And a time-based key-value store")];
  const flat = (V.mat as number[][]).flat();
  const rowsDef: { ids: number[]; name: string; q: React.ReactNode; vals: (string | number)[]; flags: boolean[]; note: React.ReactNode; firstLabel: number }[] = [
    {
      ids: [1011],
      name: "SHIP WITHIN D DAYS",
      q: (
        <>
          Is capacity <M>c</M> enough for <M>D</M> days?
        </>
      ),
      vals: V.cs1011,
      flags: V.s1011,
      note: <>first ✓: capacity {V.cs1011[V.s1011.indexOf(true)]}</>,
      firstLabel: V.s1011.indexOf(true),
    },
    {
      ids: [410],
      name: "SPLIT ARRAY LARGEST SUM",
      q: (
        <>
          Can every part stay <M>≤ X</M>?
        </>
      ),
      vals: V.x410,
      flags: V.s410,
      note: (
        <>
          [{V.nums410.join(", ")}], k = {V.k410} → X = {V.a410}
        </>
      ),
      firstLabel: V.s410.indexOf(true),
    },
    {
      ids: [153, 33],
      name: "ROTATED SORTED ARRAY",
      q: (
        <>
          Is <M>a[i] ≤</M> the last number?
        </>
      ),
      vals: V.rot,
      flags: V.s153,
      note: <>first ✓ is the minimum, {V.min153}</>,
      firstLabel: V.s153.indexOf(true),
    },
    {
      ids: [74],
      name: "SEARCH A 2D MATRIX",
      q: (
        <>
          One sorted list: <M>a[i] ≥ target</M>?
        </>
      ),
      vals: flat,
      flags: V.s74,
      note: <>target 3 → index 1 = row 0, col 1</>,
      firstLabel: V.s74.indexOf(true),
    },
    {
      ids: [981],
      name: "TIME BASED KEY-VALUE STORE",
      q: (
        <>
          Is the timestamp <M>&gt; t</M>?
        </>
      ),
      vals: V.times,
      flags: V.s981,
      note: (
        <>
          get(t = {V.q981}): take the one before → "{V.a981}"
        </>
      ),
      firstLabel: V.s981.indexOf(true),
    },
  ];
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 5 },
          { at: fourAt, step: 4 },
        ]}
      />
      {rowsDef.map((r, k) => {
        const y = 286 + k * 120;
        const t = prog(f, manyAt + 6 + k * 6, 14, SOFT);
        if (t <= 0) return null;
        const on = prog(f, lits[k], 10, SOFT);
        const lit = on * (k + 1 < lits.length ? 1 - prog(f, lits[k + 1], 12, EASE_IN_OUT) : 1);
        const inB = prog(f, lits[0] - 8, 12, SOFT);
        const rowO = t * mix(1, mix(0.42, 0.78, on) + 0.22 * lit, inB);
        const done = f >= lits[k];
        const sh = lit > 0.5 ? ((f - lits[k] - 10) % 96) / 70 : -1;
        const p = PROBLEMS[r.ids[0]];
        const diffColor = p.difficulty === "Hard" ? C.red : p.difficulty === "Medium" ? C.amber : C.mint;
        const cw = 42;
        return (
          <div key={k} style={{ position: "absolute", left: 170, top: y, width: 1640, height: 106, opacity: rowO, translate: `${16 * lit}px ${(1 - t) * 24}px` }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(90deg, ${mixCss(C.panel2, alpha(C.red, 0.16), lit)}, ${C.panelSolid})`, border: `2px solid ${mixCss(C.line, C.red, lit)}`, boxShadow: lit > 0 ? `0 0 ${26 * lit}px ${alpha(C.red, 0.28 * lit)}` : undefined, clipPath: cut(16) }} />
            {sh >= 0 && sh <= 1 ? (
              <div style={{ position: "absolute", inset: 0, clipPath: cut(16), overflow: "hidden" }}>
                <div style={{ position: "absolute", top: -40, left: -300 + 2240 * EASE_IN_OUT(sh), width: 220, height: 200, background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.08)}, transparent)`, transform: "skewX(-20deg)" }} />
              </div>
            ) : null}
            <div style={{ position: "absolute", left: 24, top: 14, display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: C.text }}>{r.ids.map((i) => `#${i}`).join(" · ")}</span>
              <span style={{ ...HEAD, fontSize: 18, letterSpacing: 3, color: diffColor }}>{r.ids.map((i) => PROBLEMS[i].difficulty.toUpperCase()).filter((d, j, a) => a.indexOf(d) === j).join(" · ")}</span>
            </div>
            <div style={{ position: "absolute", left: 24, top: 62, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.muted }}>{r.name}</div>
            <div style={{ position: "absolute", left: 430, top: 0, height: 106, width: 560, display: "flex", alignItems: "center", fontFamily: FONT.body, fontWeight: 600, fontSize: 32, lineHeight: 1.15, color: mixCss(C.muted, C.text, lit) }}>{r.q}</div>
            <div style={{ position: "absolute", left: 1010, top: 74, ...MONO, fontWeight: 500, fontSize: 20, color: C.muted, opacity: done ? prog(f, lits[k] + 30, 10, SOFT) : 0 }}>{r.note}</div>
            {r.vals.map((v, i) => {
              const ct = done ? prog(f, lits[k] + 8 + i * 2, 8, SOFT) : 0;
              const col = r.flags[i] ? C.mint : C.red;
              const isFirst = i === r.firstLabel;
              const ft = isFirst ? prog(f, (k === 2 ? minAt : lits[k] + 30) + 0, 10, SOFT) : 0;
              return (
                <div key={i} style={{ position: "absolute", left: 1010 + i * (cw + 4), top: 16, width: cw, height: 50, border: `2px solid ${mixCss(mixCss(C.line, col, ct), C.mint, ft)}`, background: mixCss(alpha(C.text, 0.03), alpha(col, 0.16), ct), boxShadow: ft > 0 ? `0 0 ${18 * ft}px ${alpha(C.mint, 0.6 * ft)}` : undefined, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 20, color: mixCss(C.muted, col, ct) }}>
                  {v}
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
};
/* @end */
const M: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ ...MONO, color: C.amber, margin: "0 0.32em" }}>{children}</span>;

/* ======================================================================= *
 * 06 · THE TEMPLATE — step 6: bounds first (cp3), then the code           *
 * ======================================================================= */
const NL = { x0: 200, x1: 1700, y: 640, v0: 1, v1: 55 };
const nx = (v: number) => NL.x0 + ((v - NL.v0) / (NL.v1 - NL.v0)) * (NL.x1 - NL.x0);
const RN = { x0: 1150, x1: 1770, v0: 10, v1: 55 };
const rx = (v: number) => RN.x0 + ((v - RN.v0) / (RN.v1 - RN.v0)) * (RN.x1 - RN.x0);

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  const L = TP.lines;
  const SR = TP.shipRows as SRow[];
  /* a..c */
  const sixAt = T.word("a", "Step six");
  const boundsAt = T.word("a", "It starts with the bounds");
  const backAt = T.s.b;
  const qAt = T.word("b", "Before you search");
  const tenAt = T.s.c;
  const heavyAt = T.word("c", "The ship has to carry the heaviest package");
  const oneDayAt = T.word("c", "And fifty-five carries everything");
  const p1Out = T.s.d;
  /* d, e */
  const codeAt = T.s.d;
  const whileAt = T.word("d", "While low is below high");
  const worksAt = T.word("d", "If mid works");
  const keepAt = T.word("d", "it might be the answer");
  const notAt = T.word("d", "If not");
  const plusAt = T.word("d", "low becomes mid plus one");
  const retAt = T.word("d", "Then return low");
  const invAt = T.s.e;
  const shrinkAt = T.word("e", "Every step shrinks the range");
  const landsAt = T.word("e", "it lands on fifteen");
  const runAts = SR.map((_, k) => invAt + 24 + k * 44);
  const p1O = vis(f, sixAt, p1Out, 12, 10);
  /* the abstract keep / drop diagrams (d) */
  const diag = (y: number, at: number, shrinkAt2: number, keep: boolean) => {
    const o = vis(f, at, invAt, 12, 10);
    if (o <= 0) return null;
    const n = 7;
    const cw = 70;
    const gp = 8;
    const x0 = 1160;
    const mid = 3;
    const [a, b] = keep ? [0, mid] : [mid + 1, n - 1];
    const l = glide(f, [{ at: -1e6, v: 0 }, { at: shrinkAt2, v: a }], 14);
    const r = glide(f, [{ at: -1e6, v: n - 1 }, { at: shrinkAt2, v: b }], 14);
    const col = keep ? C.mint : C.red;
    const mt = prog(f, at + 10, 10, SOFT);
    return (
      <div style={{ ...FULL, opacity: o }}>
        <div style={{ position: "absolute", left: x0, top: y - 44 }}>
          <span style={{ ...MONO, fontSize: 26, color: col }}>{keep ? "ok(mid) → hi = mid" : "not ok → lo = mid + 1"}</span>
        </div>
        <div style={{ position: "absolute", left: x0 + l * (cw + gp) - 8, top: y - 8, width: (r - l) * (cw + gp) + cw + 16, height: 76, border: `3px solid ${C.cyan}`, background: alpha(C.cyan, 0.08), clipPath: cut(10), boxSizing: "border-box" }} />
        {Array.from({ length: n }, (_, i) => {
          const isMid = i === mid;
          const outT = keep ? (i > mid ? prog(f, shrinkAt2, 12, SOFT) : 0) : i <= mid ? prog(f, shrinkAt2, 12, SOFT) : 0;
          return (
            <div key={i} style={{ position: "absolute", left: x0 + i * (cw + gp), top: y, width: cw, height: 60, border: `3px solid ${isMid ? mixCss(C.line, col, mt) : C.line}`, background: isMid ? mixCss(C.panel, alpha(col, 0.25), mt) : C.panel, boxShadow: isMid && mt > 0 ? `0 0 ${18 * mt}px ${alpha(col, 0.45)}` : undefined, opacity: 1 - 0.65 * outT, clipPath: cut(8), boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 24, color: isMid ? col : C.dim }}>
              {isMid ? (keep ? "✓" : "✗") : "·"}
            </div>
          );
        })}
        <div style={{ position: "absolute", left: x0 + mid * (cw + gp) + cw / 2, top: y + 70, translate: "-50% 0px", ...MONO, fontSize: 22, color: col }}>mid</div>
        <div style={{ position: "absolute", left: x0, top: y + 104, opacity: prog(f, shrinkAt2 + 8, 10, SOFT) }}>
          <Label size={22} color={col}>
            {keep ? "MID STAYS IN: IT MIGHT BE THE ANSWER" : "MID IS OUT: IT FAILED"}
          </Label>
        </div>
      </div>
    );
  };
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 4 },
          { at: sixAt, step: 6 },
        ]}
      />
      {/* ---------------- a..c: the bounds ---------------- */}
      <Tag at={sixAt + 6} until={p1Out} x={170} y={262}>
        <Label size={26} color={C.text}>
          LC 1011 · WEIGHTS 1 … {TP.W.length} · D = {TP.D} DAYS
        </Label>
      </Tag>
      <Packages x={170} base={440} w={64} gap={10} weights={TP.W} at={sixAt + 8} until={p1Out} glow={[{ i: [TP.W.length - 1], at: heavyAt, until: oneDayAt, color: C.red }, { i: TP.W.map((_: number, i: number) => i), at: oneDayAt, color: C.mint }]} />
      {p1O > 0 ? (
        <div style={{ ...FULL, opacity: p1O }}>
          <div style={{ position: "absolute", left: 170, top: 512, opacity: prog(f, boundsAt, 12, SOFT) }}>
            <Label size={22}>CAPACITY c</Label>
          </div>
          {/* axis */}
          <div style={{ position: "absolute", left: NL.x0 - 10, top: NL.y, width: (NL.x1 - NL.x0 + 20) * prog(f, boundsAt, 24, EASE_IN_OUT), height: 3, background: alpha(C.text, 0.35) }} />
          {[1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((v, i) => (
            <React.Fragment key={v}>
              <div style={{ position: "absolute", left: nx(v) - 1, top: NL.y - 8, width: 3, height: 19, background: alpha(C.text, 0.35), opacity: prog(f, boundsAt + 6 + i * 2, 8, SOFT) }} />
              <div style={{ position: "absolute", left: nx(v), top: NL.y + 18, translate: "-50% 0px", ...MONO, fontWeight: 500, fontSize: 22, color: C.muted, opacity: prog(f, boundsAt + 6 + i * 2, 8, SOFT) }}>{v}</div>
            </React.Fragment>
          ))}
          {/* the question */}
          <Tag at={qAt} until={tenAt} x={nx(1)} y={NL.y - 96}>
            <span style={{ ...MONO, fontSize: 40, color: C.amber }}>lo = ?</span>
          </Tag>
          <Tag at={qAt + 20} until={tenAt} x={nx(55)} y={NL.y - 96} right>
            <span style={{ ...MONO, fontSize: 40, color: C.amber }}>hi = ?</span>
          </Tag>
          {/* while the question hangs: a probe sweeps the capacities, looking for where the range starts and ends */}
          {f >= qAt && f < tenAt + 12
            ? (() => {
                const o = vis(f, qAt + 10, tenAt, 12, 10);
                const u = 0.5 - 0.5 * Math.cos(((f - qAt - 10) / 100) * Math.PI * 2);
                return <div style={{ position: "absolute", left: mix(nx(1), nx(55), u) - 9, top: NL.y - 8, width: 18, height: 18, borderRadius: 9, background: C.amber, boxShadow: `0 0 16px ${alpha(C.amber, 0.8)}`, opacity: o }} />;
              })()
            : null}
          {/* the answer: [10, 55] */}
          {f >= tenAt ? (
            <>
              <div style={{ position: "absolute", left: nx(TP.lo), top: NL.y - 34, width: (nx(TP.hi) - nx(TP.lo)) * prog(f, tenAt + 4, 20, EASE_IN_OUT), height: 22, background: alpha(C.mint, 0.35), border: `3px solid ${C.mint}`, boxShadow: `0 0 18px ${alpha(C.mint, 0.4)}`, clipPath: cut(6), boxSizing: "border-box" }} />
              <div style={{ position: "absolute", left: nx(1), top: NL.y - 34, width: (nx(TP.lo - 1) - nx(1) + 14) * prog(f, heavyAt, 16, EASE_IN_OUT), height: 22, background: `repeating-linear-gradient(135deg, ${alpha(C.red, 0.5)} 0 6px, transparent 6px 12px)`, border: `2px solid ${C.red}`, boxSizing: "border-box", opacity: prog(f, heavyAt, 8, SOFT) }} />
            </>
          ) : null}
          <Tag at={heavyAt + 12} x={nx(1)} y={NL.y - 94}>
            <Label size={24} color={C.red}>
              1 – {TP.lo - 1} · CAN'T CARRY THE {TP.lo}
            </Label>
          </Tag>
          <Tag at={oneDayAt + 6} x={nx(TP.hi)} y={NL.y - 94} right>
            <Label size={24} color={C.mint}>
              {TP.hi} = 1 + 2 + … + {TP.W.length} · ONE DAY
            </Label>
          </Tag>
          <Marker keys={[{ at: 0, x: nx(TP.lo) }]} y={NL.y + 56} at={tenAt + 6} label={`lo = ${TP.lo}`} color={C.cyan} size={30} />
          <Marker keys={[{ at: 0, x: nx(TP.hi) }]} y={NL.y + 56} at={tenAt + 14} label={`hi = ${TP.hi}`} color={C.cyan} size={30} />
          <Tag at={oneDayAt + 30} x={960} y={800} center>
            <Chip text="lo, hi = THE SMALLEST AND LARGEST POSSIBLE ANSWER" color={C.cyan} size={26} />
          </Tag>
        </div>
      ) : null}

      {/* ---------------- d: the template ---------------- */}
      <CodeBlock
        x={170}
        y={276}
        w={900}
        fontSize={26}
        title="min_speed.py  ·  first yes"
        code={TP.code}
        appearAt={codeAt}
        keys={[
          { at: codeAt, reveal: 11 },
          { at: codeAt + 14, hl: L.bounds, color: C.cyan, tag: "SMALLEST · LARGEST POSSIBLE" },
          { at: whileAt, hl: [...L.loop, ...L.mid], color: C.amber, tag: "CHECK THE MIDDLE" },
          { at: worksAt, hl: L.keep, color: C.mint, tag: "WORKS · KEEP MID" },
          { at: notAt, hl: L.drop, color: C.red, tag: "FAILS · DROP MID" },
          { at: retAt, hl: L.ret, color: C.mint, tag: "lo == hi: THE ANSWER" },
          { at: invAt, hl: [] },
        ]}
      />
      {diag(372, worksAt, keepAt, true)}
      {diag(612, notAt, plusAt, false)}
      <Tag at={invAt + 4} x={170} y={836}>
        <Chip text="INVARIANT · THE ANSWER IS ALWAYS IN [lo, hi]" color={C.cyan} solid size={26} />
      </Tag>
      <Tag at={shrinkAt} x={170} y={892}>
        <Label size={22} color={C.text}>
          EVERY STEP SHRINKS [lo, hi] → THE LOOP ENDS
        </Label>
      </Tag>

      {/* ---------------- e: the same template on LC 1011 ---------------- */}
      <Tag at={invAt + 10} x={1150} y={282}>
        <Label size={22} color={C.cyan}>
          SAME TEMPLATE · LC 1011 · TWO LINES CHANGE
        </Label>
        <div style={{ ...MONO, fontSize: 22, color: C.text, marginTop: 12, lineHeight: 1.6 }}>
          {TP.shipBounds}
          <br />
          {TP.shipOk}
        </div>
      </Tag>
      {f >= runAts[0] - 4 ? (
        <div style={{ ...FULL, opacity: prog(f, runAts[0] - 4, 12, SOFT) }}>
          <div style={{ position: "absolute", left: RN.x0 - 8, top: 470, width: RN.x1 - RN.x0 + 16, height: 3, background: alpha(C.text, 0.35) }} />
          {[10, 15, 20, 30, 40, 55].map((v) => (
            <div key={v} style={{ position: "absolute", left: rx(v), top: 486, translate: "-50% 0px", ...MONO, fontWeight: 500, fontSize: 20, color: C.muted }}>
              {v}
            </div>
          ))}
          {(() => {
            const keys = [{ at: -1e6, lo: TP.lo, hi: TP.hi }, ...SR.map((r, k) => ({ at: runAts[k] + 14, lo: r.lo2, hi: r.hi2 }))];
            const l = glide(f, keys.map((k) => ({ at: k.at, v: rx(k.lo) })), 12);
            const h = glide(f, keys.map((k) => ({ at: k.at, v: rx(k.hi) })), 12);
            const doneT = prog(f, runAts[SR.length - 1] + 14, 12, SOFT);
            const col = mixCss(C.cyan, C.mint, doneT);
            return (
              <>
                <div style={{ position: "absolute", left: l - 6, top: 446, width: h - l + 12, height: 22, background: alpha(col, 0.3), border: `3px solid ${col}`, boxSizing: "border-box", clipPath: cut(6) }} />
                {/* each check's mid: a tick that fades in, then out when the range has moved on */}
                {SR.map((r, k) => {
                  const o = vis(f, runAts[k], runAts[k] + 30, 6, 10);
                  return o > 0 ? <div key={k} style={{ position: "absolute", left: rx(r.mid) - 2, top: 432, width: 4, height: 48, background: r.ok ? C.mint : C.red, boxShadow: `0 0 10px ${alpha(r.ok ? C.mint : C.red, 0.8)}`, opacity: o }} /> : null;
                })}
              </>
            );
          })()}
          {SR.map((r, k) => {
            const t = prog(f, runAts[k], 10, SOFT);
            return t > 0 ? (
              <div key={k} style={{ position: "absolute", left: 1150, top: 532 + k * 44, ...MONO, fontSize: 26, color: r.ok ? C.mint : C.red, opacity: t, translate: `${(1 - t) * 14}px 0px` }}>
                <span style={{ color: C.muted }}>
                  [{r.lo}, {r.hi}]
                </span>{" "}
                mid {r.mid} {r.ok ? "✓" : "✗"} → {r.ok ? `hi = ${r.hi2}` : `lo = ${r.lo2}`}
              </div>
            ) : null;
          })}
          <Tag at={landsAt} x={1150} y={760}>
            <span style={{ ...MONO, fontSize: 40, color: C.mint }}>
              → {TP.shipAnswer} <span style={{ ...HEAD, fontSize: 24, color: C.muted }}>IN {SR.length} CHECKS</span>
            </span>
          </Tag>
        </div>
      ) : null}
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · STRESS TEST — step 7: brute force vs a draft with hi = mid - 1      *
 * ======================================================================= */
const TT: TileGeo = { x: 1066, y: 360, w: 90, h: 100, gap: 14 };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const SN = N.stress;
  const FI = SN.first;
  const DR = SN.draftRows as SRow[];
  const FR = SN.fixedRows as SRow[];
  const TL = SN.tline as SpeedCell[];
  const LNo = SN.fixLineNo;
  /* a, b */
  const sevenAt = T.word("a", "Step seven");
  const draftAt = T.word("a", "Here's a first draft");
  const diffAt = T.word("a", "One line is different");
  const testAt = T.s.b;
  const tinyAt = T.word("b", "on tiny random cases");
  const sizesAt = T.word("b", "One to six piles");
  const hundredAt = T.word("b", "A hundred tests per size");
  /* c */
  const failAt = T.s.c;
  const d1At = T.word("c", "The draft says one");
  const b2At = T.word("c", "The brute force says two");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const traceAt = T.s.d;
  const m4At = T.word("d", "Mid four works");
  const m2At = T.word("d", "Mid two works");
  const ansAt = T.word("d", "But two was the answer");
  const retAt = T.word("d", "It returns one");
  /* e */
  const fixAt = T.s.e;
  const keepAt = T.word("e", "Keep mid");
  const runAt = T.word("e", "Run it again");
  const allAt = T.word("e", "all six hundred tests pass");
  /* f, g */
  const carefulAt = T.s.f;
  const otherAt = T.word("f", "the one that loops while low is at most high");
  const mixAt = T.word("f", "Never mix the two");
  const drillsAt = T.s.g;
  const typeAt = T.word("g", "Type them from memory");
  const traceOut = carefulAt;
  // the draft's trace, then the fixed one replayed
  const dAts = [m4At, m2At];
  const fAts = [keepAt + 4, keepAt + 30, keepAt + 56];
  const fEnd = fAts[2] + 26;
  const loKeys = [{ at: traceAt + 10, i: 0 }, { at: fixAt + 2, i: 0 }, ...FR.map((r, k) => ({ at: fAts[k] + 12, i: r.lo2 - 1 }))];
  const hiKeys = [{ at: traceAt + 10, i: TL.length - 1 }, ...DR.map((r, k) => ({ at: dAts[k] + 14, i: r.hi2 - 1 })), { at: fixAt + 2, i: TL.length - 1 }, ...FR.map((r, k) => ({ at: fAts[k] + 12, i: r.hi2 - 1 }))];
  const midKeys = [...DR.map((r, k) => ({ at: dAts[k], x: tileCX(TT, r.mid - 1) })), ...FR.map((r, k) => ({ at: fAts[k], x: tileCX(TT, r.mid - 1) }))];
  const midO = vis(f, dAts[0] - 4, retAt, 10, 10) + vis(f, fAts[0] - 4, fEnd, 10, 10);
  const rows: TRow[] = [
    { at: hundredAt + 10, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(draft)</span> },
    {
      at: failAt + 2,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.text, width: "100%" }}>
          <span style={{ width: 120, color: C.muted }}>size {FI.n}</span>
          <span style={{ width: 220 }}>tests 1–{FI.test - 1}</span>
          <span style={{ color: C.mint }}>{FI.test - 1} ✓</span>
        </div>
      ),
    },
    {
      at: failAt + 26,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.red, width: "100%" }}>
          <span style={{ width: 120, color: C.muted }}>test {FI.test}</span>
          <span style={{ width: 230, opacity: prog(f, failAt + 40, 10, SOFT) }}>
            [{FI.piles.join(", ")}], h = {FI.h}
          </span>
          <span style={{ width: 120, opacity: prog(f, d1At, 10, SOFT) }}>draft {FI.draft}</span>
          <span style={{ width: 150, opacity: prog(f, b2At, 10, SOFT) }}>≠ brute {FI.brute}</span>
          <span style={{ opacity: prog(f, b2At + 8, 10, SOFT) }}>✗</span>
        </div>
      ),
    },
    { at: runAt, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(min_speed)  # fixed</span> },
    {
      at: runAt + 10,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.mint, width: "100%" }}>
          <span style={{ width: 380 }}>
            tests {Math.max(1, Math.round(prog(f, runAt + 10, Math.max(20, allAt - runAt - 10), EASE_IN_OUT) * SN.total))} / {SN.total}
          </span>
          <span style={{ opacity: prog(f, allAt, 10, SOFT) }}>all pass ✓</span>
        </div>
      ),
    },
  ];
  const logRow = (k: number, at: number, until: number | undefined, node: React.ReactNode) => (
    <Tag key={`${k}-${at}`} at={at} until={until} x={1066} y={584 + k * 46}>
      {node}
    </Tag>
  );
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
        w={850}
        fontSize={24}
        title="draft.py  ·  first try"
        code={SN.draft}
        appearAt={draftAt - 4}
        keys={[
          { at: draftAt - 4, reveal: 11 },
          { at: diffAt, hl: [LNo], color: C.amber, tag: "ONE LINE IS DIFFERENT" },
          { at: testAt, hl: [] },
          { at: traceAt, hl: [LNo], color: C.red, tag: "THROWS MID AWAY" },
          { at: fixAt + 20, hl: [LNo], color: C.mint, tag: "FIXED · KEEP MID" },
          { at: carefulAt, hl: [5, LNo], color: C.cyan, tag: "lo < hi GOES WITH hi = mid" },
          { at: drillsAt, hl: [] },
        ]}
        edits={[{ line: LNo, text: SN.fixLine, at: fixAt + 8 }]}
      />
      <CodeBlock
        x={1050}
        y={250}
        w={760}
        fontSize={22}
        title="stress.py  ·  step 7"
        code={SN.harness}
        appearAt={testAt}
        disappearAt={traceAt - 4}
        keys={[
          { at: testAt, reveal: 13 },
          { at: tinyAt, hl: [2, 3, 4], color: C.cyan, tag: "TINY RANDOM CASES" },
          { at: sizesAt, hl: [3, 7], color: C.cyan, tag: "1–6 PILES · 1–9 EACH" },
          { at: hundredAt, hl: [7, 8], color: C.mint, tag: "100 PER SIZE · SMALL FIRST" },
          { at: failAt, hl: [11, 12], color: C.amber, tag: "STOP AT THE FIRST MISMATCH" },
        ]}
      />
      <Terminal
        x={170}
        y={772}
        w={850}
        h={168}
        title="OUTPUT"
        at={hundredAt + 4}
        rows={rows}
        lineH={36}
        status={
          <Morph
            dur={12}
            dy={8}
            style={{ width: 380, height: 34 }}
            states={[
              { at: -1e6, text: <div style={{ width: 380, height: 34 }} /> },
              { at: hundredAt + 10, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="DRAFT" color={C.amber} size={20} /></div> },
              { at: failAt + 26, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`FAILS AT TEST ${FI.test} · SIZE ${FI.n}`} color={C.red} solid size={20} /></div> },
              { at: wrongAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="WHAT WENT WRONG?" color={C.amber} solid size={20} /></div> },
              { at: runAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="FIXED · RERUN" color={C.mint} size={20} /></div> },
              { at: allAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`${SN.total} / ${SN.total}`} color={C.mint} solid size={20} /></div> },
            ]}
          />
        }
      />

      {/* ---------------- d, e: the trace ---------------- */}
      <Tag at={traceAt + 2} until={traceOut} x={TT.x} y={252}>
        <Morph
          dy={8}
          style={{ width: 740, height: 34 }}
          states={[
            { at: -1e6, text: <Label size={24} color={C.text}>TRACE · draft([{FI.piles.join(", ")}], h = {FI.h})</Label> },
            { at: keepAt, text: <Label size={24} color={C.mint}>REPLAY · hi = mid</Label> },
          ]}
        />
      </Tag>
      <SpeedRow
        g={TT}
        cells={TL}
        at={TL.map((_, i) => traceAt + 4 + i * 3)}
        until={traceOut}
        reveal={Object.fromEntries(TL.map((c, i) => [c.k, traceAt + 10 + i * 3]))}
        botSize={24}
        topSize={40}
        dim={[
          { ks: [4, 5, 6, 7], at: dAts[0] + 14, until: fixAt + 2, amount: 0.65 },
          { ks: [3], at: dAts[1] + 14, until: fixAt + 2, amount: 0.65 },
          { ks: [5, 6, 7], at: fAts[0] + 12, amount: 0.65 },
          { ks: [3, 4], at: fAts[1] + 12, amount: 0.65 },
          { ks: [1], at: fAts[2] + 12, amount: 0.65 },
        ]}
        focus={[
          { k: 2, at: ansAt, until: fixAt + 2 },
          { k: 1, at: retAt, until: fixAt + 2 },
        ]}
        first={{ k: SN.fixedAnswer, at: fEnd }}
      />
      {/* the answer, cut off: a red strike across tile 2 while the draft runs */}
      {f >= ansAt && f < fixAt + 14 ? (
        <div style={{ position: "absolute", left: tileX(TT, 1) + 8, top: TT.y + TT.h / 2 - 3, width: (TT.w - 16) * prog(f, ansAt + 4, 12, EASE_IN_OUT), height: 6, background: C.red, boxShadow: `0 0 10px ${alpha(C.red, 0.7)}`, rotate: "-18deg", opacity: 1 - prog(f, fixAt + 2, 10, EASE_IN_OUT) }} />
      ) : null}
      {midO > 0 ? (
        <div style={{ ...FULL, opacity: Math.min(1, midO) }}>
          <Marker keys={midKeys} y={TT.y - 8} at={-1e6} label="mid" color={C.red} down />
        </div>
      ) : null}
      <LoHi g={TT} y={TT.y + TT.h + 16} lo={loKeys} hi={hiKeys} at={traceAt + 10} until={traceOut} />
      {/* the trace log: the draft, then the fix */}
      {logRow(0, dAts[0] + 4, fixAt, <span style={{ ...MONO, fontSize: 28, color: C.text }}>mid {DR[0].mid} works <span style={{ color: C.red }}>→ hi = mid - 1 = {DR[0].hi2}</span></span>)}
      {logRow(1, dAts[1] + 4, fixAt, <span style={{ ...MONO, fontSize: 28, color: C.text }}>mid {DR[1].mid} works <span style={{ color: C.red }}>→ hi = mid - 1 = {DR[1].hi2}</span></span>)}
      {logRow(2, ansAt + 4, fixAt, <Verdict text={`${SN.fixedAnswer} WAS THE ANSWER · THROWN AWAY`} color={C.red} size={28} />)}
      {logRow(3, retAt + 4, fixAt, <span style={{ ...MONO, fontSize: 28, color: C.red }}>returns {SN.draftAnswer}: {TL[0].hours} h &gt; {FI.h} ✗</span>)}
      {FR.map((r, k) => logRow(k, fAts[k] + 4, traceOut, <span style={{ ...MONO, fontSize: 28, color: C.text }}>mid {r.mid} {r.ok ? "works" : "fails"} <span style={{ color: r.ok ? C.mint : C.cyan }}>→ {r.ok ? `hi = mid = ${r.hi2}` : `lo = mid + 1 = ${r.lo2}`}</span></span>))}
      {logRow(3, fEnd, traceOut, <span style={{ ...MONO, fontSize: 28, color: C.mint }}>returns {SN.fixedAnswer}: {TL[1].hours} h ≤ {FI.h} ✓</span>)}

      {/* ---------------- f: two templates, never mixed ---------------- */}
      {[
        { y: 290, title: "THIS EPISODE · lo < hi", code: SN.cards.a, color: C.mint, at: carefulAt + 6 },
        { y: 556, title: "THE OTHER ONE · lo <= hi", code: SN.cards.b, color: C.cyan, at: otherAt },
      ].map((c) => (
        <Tag key={c.title} at={c.at} until={drillsAt} x={1050} y={c.y}>
          <div style={{ width: 760, padding: "18px 26px 16px", boxSizing: "border-box", background: C.panelSolid, border: `2px solid ${C.line}`, borderLeft: `5px solid ${c.color}`, clipPath: cut(16) }}>
            <Label size={22} color={c.color}>
              {c.title}
            </Label>
            <div style={{ marginTop: 10 }}>
              <CodeLines code={c.code} fontSize={24} />
            </div>
          </div>
        </Tag>
      ))}
      <Stamp text="NEVER MIX" at={mixAt} until={drillsAt - 4} x={1330} y={838} size={72} rotate={-6} color={C.red} />

      {/* ---------------- g: drill it ---------------- */}
      <Tag at={drillsAt + 6} x={1050} y={290}>
        <div style={{ width: 760, padding: "28px 34px", boxSizing: "border-box", background: C.panelSolid, border: `2px solid ${C.line}`, borderTop: `4px solid ${C.violet}`, clipPath: cut(20) }}>
          <Label size={22} color={C.violet}>
            DRILLS · TEMPLATE SPRINT
          </Label>
          <div style={{ fontFamily: FONT.display, fontSize: 72, lineHeight: 1, color: C.text, marginTop: 12 }}>TEMPLATE SPRINT</div>
          {(SN.sprint as string[]).map((name, k) => (
            <div key={name} style={{ marginTop: k ? 12 : 24, display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", border: `2px solid ${k === 0 ? C.mint : C.cyan}`, background: alpha(k === 0 ? C.mint : C.cyan, 0.08), opacity: prog(f, drillsAt + 18 + k * 10, 12, SOFT) }}>
              <span style={{ ...MONO, fontSize: 26, color: k === 0 ? C.mint : C.cyan }}>▸</span>
              <span style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 30, color: C.text }}>{name}</span>
              <span style={{ ...HEAD, fontSize: 18, letterSpacing: 3, color: k === 0 ? C.mint : C.cyan, marginLeft: "auto" }}>{k === 0 ? "lo < hi" : "lo <= hi"}</span>
            </div>
          ))}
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
        ruleAts={[T.word("b", "Constraints first"), T.word("b", "Find a yes or no question"), T.word("b", "Bound it by"), T.word("b", "If mid works"), T.word("b", "And stress test")]}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        lit={{ 704: T.word("c", "Binary Search"), 410: T.word("c", "Split Array Largest Sum") }}
        tags={{ 875: { text: "IN THIS VIDEO", color: C.mint }, 410: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E08" title="Stacks & Monotonic Stacks" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E08 · STACKS &amp; MONOTONIC STACKS</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP07_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  prove: Prove,
  variants: Variants,
  template: Template,
  stress: Stress,
  outro: Outro,
};

