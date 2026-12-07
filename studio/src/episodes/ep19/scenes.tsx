import React from "react";
import { C, cut, FONT } from "../../theme";
import { alpha, countUp, fmtInt, prog, rand } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle } from "../../components/Cards";
import { Chip } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, Big, FULL, HEAD, Label, LOOP, LoopRing, MONO, SOFT, Tag, vis } from "./kit";
import { Card, Code, Column, Mono, PairGrid, Readout, Sheen } from "./parts";
import { BitGeo, BitRow, Bracket, bcx, centred, ColumnBand, NumTile, RowLabel } from "./bits";
import { Template, Count } from "./scenes_mid";
import { Stress, Outro } from "./scenes_end";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/** a small titled panel with an outline */
const Panel: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; title: string; color?: string; accent?: string }> = ({ x, y, w, h, at, until, title, color = C.line, accent = C.muted }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${color}`, clipPath: cut(18), boxSizing: "border-box" }} />
      <div style={{ position: "absolute", left: 24, top: 18, ...HEAD, fontSize: 22, letterSpacing: 4, color: accent }}>{title}</div>
    </div>
  );
};

/** a field of small tiles (the list) with a soft band that keeps sweeping across it: one pass */
const ListField: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; period?: number }> = ({ x, y, w, h, at, until, period = 84 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const cols = 12;
  const rows = 5;
  const cell = 46;
  const gap = (w - 60 - cols * cell) / (cols - 1);
  const s = Math.max(0, f - at - 10) / period;
  const head = (s % 1) * (cols + 4) - 2;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x, top: y, width: w, height: h, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(18), boxSizing: "border-box" }} />
      <div style={{ position: "absolute", left: x + 24, top: y + 16, ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>THE LIST · ONE PASS</div>
      {Array.from({ length: rows * cols }, (_, k) => {
        const r = Math.floor(k / cols);
        const c = k % cols;
        const t = prog(f, at + (r + c) * 0.8, 10, SOFT);
        const lit = Math.max(0, 1 - Math.abs(head - c) / 1.6) * prog(f, at + 10, 12, SOFT);
        const v = Math.floor(rand(k * 13 + 7) * 61) - 30;
        return (
          <div key={k} style={{ position: "absolute", left: x + 30 + c * (cell + gap), top: y + 60 + r * (cell + 14), width: cell, height: cell, opacity: t, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `2px solid ${alpha(C.cyan, 0.25 + 0.6 * lit)}`, boxShadow: lit > 0.05 ? `0 0 ${14 * lit}px ${alpha(C.cyan, 0.35 * lit)}` : undefined, clipPath: cut(6), boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontWeight: 500, fontSize: 17, color: alpha(C.text, 0.55 + 0.4 * lit) }}>
            {v}
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * 01 · THE PROBLEM — thirteen as bits, three moves, LC 136, steps 1–2       *
 * ======================================================================= */
const G13: BitGeo = centred(960, 300, 4, 140, 16);
const PANEL_Y = 528;
const PANEL_W = 520;
const PANEL_X = [150, 700, 1250];
const PG = (k: number, row: number): BitGeo => ({ x: PANEL_X[k] + 150, y: PANEL_Y + [76, 154, 250][row], cell: 62, gap: 8 });

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const HK = N.hook;
  const O = N.open;
  const p136 = PROBLEMS[136];
  /* b · thirteen, three moves */
  const rowAt = T.word("b", "Every number is a row of bits.");
  const readAt = T.word("b", "one one zero one");
  const eightAt = T.word("b", "eight, plus four, plus one.");
  const fourAt = T.word("b", "plus four");
  const oneAt = T.word("b", "plus one.");
  const movesAt = T.word("b", "Three moves do most of the work");
  const xorAt = T.word("b", "XOR cancels equal pairs");
  const andAt = T.word("b", "n and n minus one clears the lowest 1 bit");
  const shiftAt = T.word("b", "and a shift slides the row.");
  const bOut = T.s.c - 4;
  const plAt = [eightAt, fourAt, -1, oneAt];
  /* c · LC 136 */
  const cAt = T.s.c;
  const everyAt = T.word("c", "Every element appears twice, except one.");
  const findAt = T.word("c", "Find that one, in linear time");
  const spaceAt = T.word("c", "with constant extra space.");
  const cOut = T.s.d - 4;
  const EX = O.ex[1] as { in: number[]; out: number };
  const tw = 110;
  const tg = 22;
  const tx0 = 1060 + (740 - (5 * tw + 4 * tg)) / 2;
  const txOf = (k: number) => tx0 + k * (tw + tg);
  /* e · constraints */
  const conAt = T.s.e + 6;
  const upAt = T.word("e", "Up to thirty thousand numbers");
  const rangeAt = T.word("e", "from minus thirty thousand to thirty thousand.");
  const easyAt = T.word("e", "Linear time is easy");
  const catchAt = T.word("e", "constant space is the catch.");
  const conOut = T.s.f - 2;
  /* f · brute force */
  const dictAt = T.word("f", "A dictionary of counts takes one pass");
  const keysAt = T.word("f", "but up to fifteen thousand keys.");
  const pairsAt = T.word("f", "Checking every number against every other needs no memory");
  const nineAt = T.word("f", "but nine hundred million checks");
  const minuteAt = T.word("f", "about a minute and a half.");
  const neitherAt = T.word("f", "Neither fits");
  const fEnd = T.e.f + 20;
  const CL = O.countLines;
  const PL = O.pairsLines;
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: thirteen is a row of bits ---------------- */}
      <Tag at={rowAt + 2} until={bOut} x={960} y={232} center>
        <Label size={26} color={C.text}>
          EVERY NUMBER IS A ROW OF BITS
        </Label>
      </Tag>
      <RowLabel x={G13.x - 36} y={G13.y + 70} at={rowAt + 4} until={bOut} color={C.text} size={110}>
        <span style={{ fontFamily: FONT.display, letterSpacing: 2 }}>13 =</span>
      </RowLabel>
      <BitRow
        g={G13}
        states={[{ at: rowAt + 8, bits: HK.bits }]}
        until={bOut}
        stagger={5}
        places={HK.places}
        placesAt={readAt}
        fontSize={78}
        hl={[
          ...[0, 1, 2, 3].map((k) => ({ at: readAt + k * 9, until: readAt + k * 9 + 16, cells: [k], color: C.amber, fill: 0.1 })),
          ...[0, 1, 3].map((k) => ({ at: plAt[k] + 2, until: movesAt + 8, cells: [k], color: C.mint, fill: 0.12 })),
        ]}
      />
      <Readout
        x={G13.x + 4 * 156 + 30}
        y={G13.y + 46}
        w={420}
        until={bOut}
        dur={8}
        dy={8}
        states={[
          { at: eightAt + 4, text: <Mono size={40} color={C.mint}>= 8</Mono> },
          { at: fourAt + 4, text: <Mono size={40} color={C.mint}>= 8 + 4</Mono> },
          { at: oneAt + 4, text: <Mono size={40} color={C.mint}>= 8 + 4 + 1</Mono> },
        ]}
      />
      {/* three moves, three panels */}
      {[
        { k: 0, at: xorAt, title: "XOR · ^", cap: "x ^ x = 0: PAIRS CANCEL" },
        { k: 1, at: andAt, title: "AND · n & (n − 1)", cap: "THE LOWEST 1 BIT IS GONE" },
        { k: 2, at: shiftAt, title: "SHIFT · >> 1", cap: "THE ROW SLIDES; 1 FALLS OFF" },
      ].map((p) => (
        <React.Fragment key={p.k}>
          <Panel x={PANEL_X[p.k]} y={PANEL_Y} w={PANEL_W} h={378} at={Math.min(p.at, movesAt + 6 + p.k * 6)} until={bOut} title={p.title} color={alpha(C.text, 0.18)} accent={C.text} />
          <Tag at={p.at + 40} until={bOut} x={PANEL_X[p.k] + PANEL_W / 2} y={PANEL_Y + 334} center>
            <Label size={20} color={C.mint}>
              {p.cap}
            </Label>
          </Tag>
          <div style={{ position: "absolute", left: PANEL_X[p.k] + 140, top: PANEL_Y + 236, width: 292, height: 3, background: alpha(C.text, 0.3), opacity: vis(f, p.at + 6, bOut, 10, 10) }} />
        </React.Fragment>
      ))}
      {/* XOR: 13 ^ 13 = 0000, column by column */}
      <RowLabel x={PG(0, 0).x - 18} y={PG(0, 0).y + 31} at={xorAt + 2} until={bOut} mono size={26} color={C.text}>
        13
      </RowLabel>
      <RowLabel x={PG(0, 1).x - 18} y={PG(0, 1).y + 31} at={xorAt + 6} until={bOut} mono size={26} color={C.text}>
        ^ 13
      </RowLabel>
      <BitRow g={PG(0, 0)} states={[{ at: xorAt + 2, bits: HK.bits }]} until={bOut} stagger={2} fontSize={30} dim={[{ at: xorAt + 34, cells: [0, 1, 3], amount: 0.55 }]} hl={[0, 1, 2, 3].map((k) => ({ at: xorAt + 16 + k * 5, until: xorAt + 30 + k * 5, cells: [k], color: C.amber, fill: 0.1 }))} />
      <BitRow g={PG(0, 1)} states={[{ at: xorAt + 6, bits: HK.bits }]} until={bOut} stagger={2} fontSize={30} dim={[{ at: xorAt + 34, cells: [0, 1, 3], amount: 0.55 }]} hl={[0, 1, 2, 3].map((k) => ({ at: xorAt + 16 + k * 5, until: xorAt + 30 + k * 5, cells: [k], color: C.amber, fill: 0.1 }))} />
      <BitRow g={PG(0, 2)} color={C.mint} states={[{ at: xorAt + 12, bits: "    " }, ...[0, 1, 2, 3].map((k) => ({ at: xorAt + 20 + k * 5, bits: HK.xor.slice(0, k + 1).padEnd(4, " ") }))]} until={bOut} stagger={1} fontSize={30} />
      {/* AND: 13 & 12 = 1100, the lowest 1 bit cleared */}
      <RowLabel x={PG(1, 0).x - 18} y={PG(1, 0).y + 31} at={andAt + 2} until={bOut} mono size={24} color={C.text}>
        n = 13
      </RowLabel>
      <RowLabel x={PG(1, 1).x - 18} y={PG(1, 1).y + 31} at={andAt + 6} until={bOut} mono size={24} color={C.text}>
        n − 1
      </RowLabel>
      <BitRow g={PG(1, 0)} states={[{ at: andAt + 2, bits: HK.bits }]} until={bOut} stagger={2} fontSize={30} hl={[{ at: andAt + 18, cells: [3], color: C.red, fill: 0.12 }]} />
      <BitRow g={PG(1, 1)} states={[{ at: andAt + 6, bits: HK.nm1 }]} until={bOut} stagger={2} fontSize={30} hl={[{ at: andAt + 18, cells: [3], color: C.red, fill: 0.12 }]} />
      <BitRow g={PG(1, 2)} color={C.mint} states={[{ at: andAt + 12, bits: "    " }, { at: andAt + 26, bits: HK.and }]} until={bOut} stagger={3} fontSize={30} hl={[{ at: andAt + 30, cells: [3], color: C.red, fill: 0.08 }]} />
      {/* SHIFT: 13 >> 1 = 0110, the row slides right, the last bit falls off */}
      <RowLabel x={PG(2, 0).x - 18} y={PG(2, 0).y + 31} at={shiftAt + 2} until={bOut} mono size={26} color={C.text}>
        13
      </RowLabel>
      <RowLabel x={PG(2, 2).x - 18} y={PG(2, 2).y + 31} at={shiftAt + 8} until={bOut} mono size={26} color={C.text}>
        &gt;&gt; 1
      </RowLabel>
      <BitRow g={PG(2, 0)} states={[{ at: shiftAt + 2, bits: HK.bits }]} until={bOut} stagger={2} fontSize={30} />
      <Arc a={[bcx(PG(2, 0), 1.5), PG(2, 0).y + 70]} b={[bcx(PG(2, 0), 2.5), PG(2, 2).y - 10]} at={shiftAt + 8} until={bOut} color={alpha(C.amber, 0.8)} lift={-10} width={3} />
      <BitRow g={PG(2, 2)} color={C.mint} states={[{ at: shiftAt + 8, bits: HK.bits }]} shift={[{ at: shiftAt + 22, v: 1 }]} shiftDur={26} clip={[0, 3]} until={bOut} stagger={2} fontSize={30} />
      <BitRow g={PG(2, 2)} color={C.mint} states={[{ at: shiftAt + 34, bits: " " }, { at: shiftAt + 40, bits: "0" }]} until={bOut} fontSize={30} />
      <Tag at={shiftAt + 52} until={bOut} x={PG(2, 2).x + 288} y={PG(2, 2).y + 14}>
        <Mono size={26} color={C.mint}>{`= ${HK.shrV}`}</Mono>
      </Tag>
      <Tag at={andAt + 34} until={bOut} x={PG(1, 2).x + 288} y={PG(1, 2).y + 14}>
        <Mono size={26} color={C.mint}>{`= ${HK.andV}`}</Mono>
      </Tag>
      <Tag at={xorAt + 44} until={bOut} x={PG(0, 2).x + 288} y={PG(0, 2).y + 14}>
        <Mono size={26} color={C.mint}>= 0</Mono>
      </Tag>
      <Sheen x={140} y={PANEL_Y} w={1640} h={378} at={movesAt + 30} until={bOut} period={84} band={280} peak={0.1} feather />
      <ColumnBand g={G13} keys={Array.from({ length: 12 }, (_, k) => ({ at: rowAt + 20 + k * 22, col: [0, 1, 2, 3, 2, 1][k % 6] }))} y1={G13.y - 16} y2={G13.y + 156} at={rowAt + 18} until={eightAt} dur={20} pad={10} strength={0.14} />
      <Sheen x={G13.x - 300} y={260} w={1000} h={230} at={rowAt + 30} until={movesAt + 20} period={90} band={240} peak={0.11} feather />

      {/* ---------------- c: LC 136 ---------------- */}
      <Tag at={cAt + 2} until={cOut} x={150} y={272}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE FIRST PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p136.id} · ${p136.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p136.difficulty.toUpperCase()} · ≈${p136.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={150} y={480} w={860} at={everyAt} until={cOut}>
        <Code size={26} color={C.cyan}>
          single_number(nums)
        </Code>
        <div style={{ marginTop: 18 }}>
          <Label size={26} color={C.text}>
            → EVERY NUMBER APPEARS TWICE, EXCEPT ONE
          </Label>
        </div>
        <div style={{ marginTop: 8 }}>
          <Label size={26} color={C.text}>
            → RETURN THAT ONE
          </Label>
        </div>
      </Column>
      <Column x={150} y={720} w={860} at={findAt} until={cOut}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text="O(n) TIME" color={C.cyan} size={26} />
          <div style={{ opacity: prog(f, spaceAt, 10, SOFT) }}>
            <Chip text="O(1) EXTRA SPACE" color={C.amber} solid size={26} />
          </div>
        </div>
      </Column>
      <Card x={1060} y={280} w={740} h={600} at={cAt + 8} until={cOut} title="EXAMPLE 2" />
      {EX.in.map((v, k) => {
        const inPair = EX.in.filter((u) => u === v).length === 2;
        return (
          <NumTile
            key={k}
            x={txOf(k)}
            y={430}
            w={tw}
            h={tw}
            v={v}
            at={cAt + 14 + k * 4}
            until={cOut}
            float={3}
            hl={inPair ? [{ at: everyAt + 10, color: C.cyan, fill: 0.08 }] : [{ at: everyAt + 30, color: C.amber, fill: 0.16 }]}
            dim={inPair ? [{ at: everyAt + 40, amount: 0.45 }] : []}
          />
        );
      })}
      {[
        [1, 3],
        [2, 4],
      ].map(([i, j], k) => (
        <Arc key={k} a={[txOf(i) + tw / 2, k === 0 ? 420 : 430 + tw + 10]} b={[txOf(j) + tw / 2, k === 0 ? 420 : 430 + tw + 10]} at={everyAt + 6 + k * 8} until={cOut} color={C.cyan} lift={k === 0 ? 70 : -70} head={false} width={3} label={k === 0 ? "1, 1" : "2, 2"} labelDy={k === 0 ? -6 : 46} labelSize={22} />
      ))}
      <Tag at={everyAt + 40} until={cOut} x={1430} y={650} center>
        <Big size={96} color={C.amber}>
          → {EX.out}
        </Big>
      </Tag>
      <Tag at={everyAt + 50} until={cOut} x={1430} y={790} center>
        <Mono size={24} color={C.muted}>
          {`[${EX.in.join(", ")}]: THE PAIRS MATCH, 4 IS ALONE`}
        </Mono>
      </Tag>
      <Sheen x={1060} y={280} w={740} h={600} at={everyAt + 40} until={cOut} period={84} band={240} peak={0.08} feather />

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
            <Mono size={32}>1 ≤ nums.length ≤ 3·10⁴</Mono>
          </div>
          <div style={{ position: "absolute", left: 36, top: 152, opacity: prog(f, rangeAt, 10, SOFT), translate: `${(1 - prog(f, rangeAt, 10, SOFT)) * 14}px 0px` }}>
            <Mono size={32}>−3·10⁴ ≤ nums[i] ≤ 3·10⁴</Mono>
          </div>
        </div>
      </Column>
      <Column x={150} y={560} w={860} at={easyAt} until={conOut}>
        <Chip text="O(n) TIME · ONE PASS ✓ EASY" color={C.mint} size={28} />
      </Column>
      <Column x={150} y={650} w={860} at={catchAt} until={conOut}>
        <Chip text="O(1) EXTRA SPACE ← THE CATCH" color={C.amber} solid size={28} />
        <div style={{ marginTop: 16 }}>
          <Label size={24}>A FEW VARIABLES, NO TABLE THAT GROWS WITH n</Label>
        </div>
      </Column>
      <ListField x={1060} y={290} w={740} h={420} at={upAt + 4} until={conOut} />
      <Readout x={1060} y={740} w={740} until={conOut} states={[{ at: catchAt + 6, text: <Label size={24} color={C.amber}>FIND THE LONER WITHOUT REMEMBERING THE OTHERS</Label> }]} />

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.count.w}
        fontSize={N.widths.count.fs}
        title="count.py"
        code={O.count}
        appearAt={dictAt}
        disappearAt={fEnd}
        keys={[
          { at: dictAt, reveal: 5 },
          { at: dictAt + 30, hl: [CL.counter], color: C.amber, tag: "ONE PASS" },
          { at: keysAt, hl: [CL.counter], color: C.red, tag: "UP TO 15,000 KEYS ✗" },
          { at: neitherAt, hl: [CL.ret], color: C.mint, tag: "✓ ORACLE" },
        ]}
      />
      <CodeBlock
        x={120}
        y={520}
        w={N.widths.pairs.w}
        fontSize={N.widths.pairs.fs}
        title="pairs.py"
        code={O.pairs}
        appearAt={pairsAt}
        disappearAt={fEnd}
        keys={[
          { at: pairsAt, reveal: 8 },
          { at: pairsAt + 40, hl: [PL.outer, PL.inner], color: C.amber, tag: "NO EXTRA MEMORY" },
          { at: nineAt, hl: [PL.outer, PL.inner, PL.test], color: C.red, tag: "n × n CHECKS ✗" },
          { at: neitherAt, hl: [PL.ret], color: C.mint, tag: "✓ ORACLE" },
        ]}
      />
      {/* the dictionary: a count of keys that climbs to 15,000 */}
      <Panel x={1060} y={262} w={740} h={238} at={dictAt + 6} until={fEnd} title="A DICTIONARY OF COUNTS" />
      {(() => {
        const o = vis(f, dictAt + 12, fEnd, 12, 10);
        if (o <= 0) return null;
        const k = countUp(f, dictAt + 16, Math.max(30, keysAt - dictAt), 0, O.keys);
        const t = k / O.keys;
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: 1090, top: 316, ...MONO, fontSize: 24, color: C.muted }}>{`[4, 1, 2, 1, 2] → {4: 1, 1: 2, 2: 2}`}</div>
            <div style={{ position: "absolute", left: 1090, top: 368, width: 520, height: 26, background: alpha(C.text, 0.08), clipPath: cut(6) }} />
            <div style={{ position: "absolute", left: 1090, top: 368, width: 520 * t, height: 26, background: `linear-gradient(90deg, ${alpha(C.amber, 0.35)}, ${alpha(C.amber, 0.9)})`, clipPath: cut(6) }} />
            <div style={{ position: "absolute", left: 1630, top: 362, ...MONO, fontSize: 28, color: C.amber }}>{fmtInt(k)}</div>
            <div style={{ position: "absolute", left: 1090, top: 420, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.text }}>{`KEYS AT n = ${fmtInt(O.nOdd)} · O(n) TIME ✓`}</div>
          </div>
        );
      })()}
      <Tag at={keysAt + 10} until={fEnd} x={1556} y={416}>
        <Chip text="O(1) SPACE ✗" color={C.red} solid size={24} />
      </Tag>
      {/* every pair: a sweep over the pair grid, a count that climbs to n² */}
      <Panel x={1060} y={520} w={740} h={340} at={pairsAt + 4} until={fEnd} title="EVERY NUMBER AGAINST EVERY OTHER" />
      <PairGrid x={1100} y={580} n={16} cell={13} gap={3} at={pairsAt + 10} until={fEnd} period={90} color={C.amber} />
      {(() => {
        const o = vis(f, nineAt - 4, fEnd, 12, 10);
        if (o <= 0) return null;
        const v = countUp(f, nineAt, 50, 0, O.pairChecks);
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: 1400, top: 600, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.muted }}>n² CHECKS, n = 29,999</div>
            <div style={{ position: "absolute", left: 1400, top: 640, ...MONO, fontSize: 34, color: C.red }}>{fmtInt(v)}</div>
            <div style={{ position: "absolute", left: 1400, top: 700, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.text, opacity: prog(f, minuteAt, 10, SOFT) }}>{`≈ ${O.pairSec} s · NO EXTRA MEMORY ✓`}</div>
          </div>
        );
      })()}
      <Tag at={minuteAt + 6} until={fEnd} x={1400} y={760}>
        <Chip text="TOO SLOW ✗" color={C.red} solid size={24} />
      </Tag>
      <Tag at={neitherAt + 4} until={fEnd} x={1060} y={884}>
        <Chip text="✓ BOTH: ORACLES FOR TINY LISTS" color={C.mint} solid size={26} />
      </Tag>
      <Sheen x={1050} y={250} w={760} h={620} at={keysAt + 20} until={fEnd} period={100} band={260} peak={0.06} feather />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — 4, 1, 2, 1, 2 in binary, column by column (cp1)        *
 * ======================================================================= */
const GS: BitGeo = { x: 716, y: 330, cell: 88, gap: 12 };
const sRow = (r: number): BitGeo => ({ ...GS, y: GS.y + r * 100 });
const RES_Y = 852;

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const FIVE = S.five as number[];
  const ROWS = S.rows as string[];
  const aAt = T.s.a;
  const exAt = T.word("a", "LeetCode's example: four, one, two, one, two.");
  const binAt = T.word("a", "Write each in binary, three bits wide");
  const colsAt = T.word("a", "and read down the columns.");
  const whichAt = T.word("a", "Which rule gives the loner's bit in each column?");
  const bAt = T.s.b;
  const pairAt = T.word("b", "A pair puts its 1 bits in the same columns");
  const rightAt = T.word("b", "the two ones on the right");
  const midAt = T.word("b", "the two twos in the middle.");
  const leftAt = T.word("b", "Only the left column has a single 1 bit");
  const lonerAt = T.word("b", "the loner is one zero zero, four.");
  const end = T.dur;
  // the band reads down the columns, right to left and back, until the answer steers it
  const bandKeys: { at: number; col: number }[] = [];
  for (let t = aAt + 12, k = 0; t < bAt + 10; t += 44, k++) bandKeys.push({ at: t, col: [2, 1, 0, 1][k % 4] });
  bandKeys.push({ at: rightAt, col: 2 }, { at: midAt, col: 1 }, { at: leftAt, col: 0 });
  const keys = bandKeys.filter((k, i) => i === 0 || k.at > bandKeys[i - 1].at);
  const ones = [1, 3]; // the two 1s (rows 2 and 4 of the list)
  const twos = [2, 4]; // the two 2s
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: aAt, step: 3 }]} />
      {/* the five numbers and their rows of bits */}
      {FIVE.map((v, r) => (
        <React.Fragment key={r}>
          <NumTile
            x={560}
            y={sRow(r).y}
            w={88}
            h={88}
            v={v}
            at={exAt + 8 + r * 7}
            until={end}
            float={3}
            hl={[
              ...(ones.includes(r) ? [{ at: pairAt + 6, until: midAt, color: C.amber, fill: 0.1 }] : []),
              ...(twos.includes(r) ? [{ at: midAt, until: leftAt, color: C.amber, fill: 0.1 }] : []),
              ...(r === 0 ? [{ at: leftAt + 6, color: C.mint, fill: 0.14 }] : []),
            ]}
          />
          <div style={{ position: "absolute", left: 666, top: sRow(r).y + 24, ...MONO, fontSize: 34, color: C.muted, opacity: vis(f, binAt + r * 8, end, 10, 10) }}>=</div>
          <BitRow
            g={sRow(r)}
            states={[{ at: aAt + 6 + r * 4, bits: "   " }, { at: binAt + 4 + r * 8, bits: ROWS[r] }]}
            until={end}
            stagger={3}
            fontSize={44}
            hl={[
              ...(ones.includes(r) ? [{ at: rightAt + 4, until: rightAt + 40, cells: [2], color: C.amber }] : []),
              ...(twos.includes(r) ? [{ at: midAt + 4, until: midAt + 40, cells: [1], color: C.amber }] : []),
              ...(r === 0 ? [{ at: leftAt + 4, cells: [0], color: C.mint }] : []),
            ]}
            dim={[...(ones.includes(r) ? [{ at: rightAt + 34, cells: [2], amount: 0.6 }] : []), ...(twos.includes(r) ? [{ at: midAt + 34, cells: [1], amount: 0.6 }] : [])]}
          />
        </React.Fragment>
      ))}
      {["4s", "2s", "1s"].map((h, c) => (
        <Tag key={h} at={colsAt + c * 4} until={end} x={GS.x + c * 100 + 44} y={282} center>
          <Label size={24} color={C.muted}>
            {h}
          </Label>
        </Tag>
      ))}
      <ColumnBand g={GS} keys={keys} y1={300} y2={RES_Y + 92} at={aAt + 10} until={end} dur={22} />
      <Tag at={whichAt} until={bAt + 4} x={960} y={226} center>
        <Big size={54} color={C.amber}>
          ? WHICH RULE PER COLUMN
        </Big>
      </Tag>
      <Sheen x={520} y={300} w={560} h={540} at={aAt + 16} until={bAt + 10} period={64} band={220} peak={0.13} feather />
      {/* b · the answer, column by column */}
      <Tag at={bAt + 2} until={end} x={1180} y={262}>
        <Chip text="D ✓ · AN ODD COUNT" color={C.mint} solid size={26} />
      </Tag>
      <div style={{ position: "absolute", left: GS.x - 10, top: RES_Y - 22, width: 308, height: 3, background: alpha(C.text, 0.35), opacity: vis(f, bAt + 8, end, 10, 10) }} />
      <RowLabel x={GS.x - 26} y={RES_Y + 44} at={bAt + 8} until={end} color={C.mint} size={22}>
        THE LONER
      </RowLabel>
      <BitRow
        g={{ ...GS, y: RES_Y }}
        color={C.mint}
        states={[
          { at: bAt + 8, bits: "   " },
          { at: rightAt + 36, bits: "  0" },
          { at: midAt + 36, bits: " 00" },
          { at: leftAt + 24, bits: S.loner },
        ]}
        until={end}
        stagger={2}
        fontSize={44}
        hl={[{ at: lonerAt, cells: [0, 1, 2], color: C.mint, fill: 0.1 }]}
      />
      <Readout
        x={1180}
        y={360}
        w={620}
        until={end}
        dur={8}
        dy={8}
        states={[{ at: pairAt + 4, text: <Label size={24} color={C.amber}>A PAIR PUTS ITS 1s IN THE SAME COLUMNS</Label> }]}
      />
      {[
        { at: rightAt + 30, y: 440, text: `1s COLUMN: TWO 1s (THE TWO 1s) → EVEN → 0`, c: C.text },
        { at: midAt + 30, y: 500, text: `2s COLUMN: TWO 1s (THE TWO 2s) → EVEN → 0`, c: C.text },
        { at: leftAt + 18, y: 560, text: `4s COLUMN: ONE 1 (THE 4) → ODD → 1`, c: C.mint },
      ].map((r, k) => (
        <Tag key={k} at={r.at} until={end} x={1180} y={r.y}>
          <Mono size={22} color={r.c}>
            {r.text}
          </Mono>
        </Tag>
      ))}
      <Tag at={lonerAt + 4} until={end} x={1180} y={652}>
        <Chip text={`THE LONER: ${S.loner} = 4 ✓`} color={C.mint} solid size={28} />
      </Tag>
      <Tag at={lonerAt + 20} until={end} x={1180} y={736}>
        <Label size={22}>EVERY PAIR CANCELS; ONLY AN ODD COLUMN SURVIVES</Label>
      </Tag>
      <Sheen x={520} y={300} w={560} h={680} at={bAt + 10} until={end} period={84} band={220} peak={0.09} feather />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · XOR CANCELS — the column rule has a name (step 4); any order (5)    *
 * ======================================================================= */
const GA = (row: number): BitGeo => ({ x: 1220, y: [292, 374, 470][row], cell: 72, gap: 10 });
const GB = (row: number): BitGeo => ({ x: 1220, y: [628, 710, 806][row], cell: 72, gap: 10 });
const RT = 108; // tile size in the slide
const RG = 26;
const rtx = (p: number) => 960 - (5 * RT + 4 * RG) / 2 + p * (RT + RG);

/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const R = N.reduce;
  const FIVE = N.small.five as number[];
  const ORDER = R.order as number[];
  const RUNB = R.runBits as string[];
  const RUN = R.run as number[];
  const aAt = T.s.a;
  const nameAt = T.word("a", "That column rule is called XOR");
  const oneOneAt = T.word("a", "one XOR one is zero");
  const oneZeroAt = T.word("a", "one XOR zero is one.");
  const allAt = T.word("a", "It runs every column at once");
  const selfAt = T.word("a", "so a number XOR itself is zero");
  const zeroAt = T.word("a", "and a number XOR zero is itself.");
  const aOut = T.s.b - 4;
  const bAt = T.s.b;
  const slideAt = T.word("b", "so slide each pair together.");
  const pairZeroAt = T.word("b", "Each pair becomes zero");
  const lonerAt = T.word("b", "and zero XOR the loner is the loner.");
  const anyAt = T.word("b", "So in any order, one pass leaves the answer.");
  const end = T.dur;
  const posOf = (k: number) => ORDER.indexOf(k);
  // the slide: tiles that move right lift over the row, tiles that move left dip under it
  const s0 = slideAt + 6;
  const pass0 = anyAt + 8;
  const step = 15;
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: aAt, step: 4 },
          { at: bAt, step: 5 },
        ]}
      />
      {/* ---------------- a: XOR, the truth table, x ^ x and x ^ 0 ---------------- */}
      <Tag at={nameAt} until={aOut} x={150} y={250}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
          <Big size={96} color={C.text}>
            XOR
          </Big>
          <Label size={26} color={C.amber}>
            = AN ODD COUNT, COLUMN BY COLUMN
          </Label>
        </div>
      </Tag>
      <Panel x={150} y={392} w={640} h={420} at={nameAt + 8} until={aOut} title="ONE COLUMN · ^" />
      {(R.truth as number[][]).map(([p, q, r], k) => {
        const o = vis(f, nameAt + 14 + k * 5, aOut, 10, 10);
        const lit = k === 3 ? prog(f, oneOneAt, 10, SOFT) : k === 2 ? prog(f, oneZeroAt, 10, SOFT) : 0;
        const col = k === 3 ? C.amber : C.cyan;
        return (
          <div key={k} style={{ position: "absolute", left: 190, top: 456 + k * 82, width: 560, height: 66, opacity: o }}>
            <div style={{ position: "absolute", inset: 0, border: `3px solid ${alpha(col, lit)}`, background: alpha(col, 0.1 * lit), clipPath: cut(10), boxSizing: "border-box", boxShadow: lit > 0 ? `0 0 ${18 * lit}px ${alpha(col, 0.35 * lit)}` : undefined }} />
            <div style={{ position: "absolute", left: 30, top: 10, ...MONO, fontSize: 40, color: C.text }}>{`${p} ^ ${q} = `}</div>
            <div style={{ position: "absolute", left: 286, top: 10, ...MONO, fontSize: 40, color: r ? C.mint : C.dim }}>{r}</div>
            <div style={{ position: "absolute", left: 350, top: 20, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted, opacity: lit }}>{k === 3 ? "TWO 1s: EVEN → 0" : "ONE 1: ODD → 1"}</div>
          </div>
        );
      })}
      {/* 13 ^ 13 = 0000 */}
      <Tag at={allAt} until={aOut} x={1000} y={250}>
        <Label size={22} color={C.text}>
          EVERY COLUMN AT ONCE
        </Label>
      </Tag>
      <RowLabel x={GA(0).x - 22} y={GA(0).y + 36} at={allAt + 4} until={aOut} mono size={30} color={C.text}>
        13
      </RowLabel>
      <RowLabel x={GA(1).x - 22} y={GA(1).y + 36} at={allAt + 8} until={aOut} mono size={30} color={C.text}>
        ^ 13
      </RowLabel>
      <BitRow g={GA(0)} states={[{ at: allAt + 4, bits: R.xBits }]} until={aOut} stagger={2} fontSize={36} dim={[{ at: selfAt + 16, cells: [0, 1, 3], amount: 0.5 }]} />
      <BitRow g={GA(1)} states={[{ at: allAt + 8, bits: R.xBits }]} until={aOut} stagger={2} fontSize={36} dim={[{ at: selfAt + 16, cells: [0, 1, 3], amount: 0.5 }]} />
      <div style={{ position: "absolute", left: GA(0).x - 10, top: GA(2).y - 14, width: 338, height: 3, background: alpha(C.text, 0.35), opacity: vis(f, allAt + 10, aOut, 10, 10) }} />
      <BitRow g={GA(2)} color={C.mint} states={[{ at: allAt + 10, bits: "    " }, { at: selfAt + 8, bits: "0000" }]} until={aOut} stagger={0} fontSize={36} hl={[{ at: selfAt + 8, until: selfAt + 40, cells: [0, 1, 2, 3], color: C.amber, fill: 0.08 }]} />
      <Tag at={selfAt + 14} until={aOut} x={GA(2).x + 360} y={GA(2).y + 14}>
        <Chip text="x ^ x = 0" color={C.mint} size={26} />
      </Tag>
      {/* 13 ^ 0 = 13 */}
      <RowLabel x={GB(0).x - 22} y={GB(0).y + 36} at={zeroAt} until={aOut} mono size={30} color={C.text}>
        13
      </RowLabel>
      <RowLabel x={GB(1).x - 22} y={GB(1).y + 36} at={zeroAt + 4} until={aOut} mono size={30} color={C.text}>
        ^ 0
      </RowLabel>
      <BitRow g={GB(0)} states={[{ at: zeroAt, bits: R.xBits }]} until={aOut} stagger={2} fontSize={36} />
      <BitRow g={GB(1)} states={[{ at: zeroAt + 4, bits: "0000" }]} until={aOut} stagger={2} fontSize={36} />
      <div style={{ position: "absolute", left: GB(0).x - 10, top: GB(2).y - 14, width: 338, height: 3, background: alpha(C.text, 0.35), opacity: vis(f, zeroAt + 6, aOut, 10, 10) }} />
      <BitRow g={GB(2)} color={C.mint} states={[{ at: zeroAt + 6, bits: "    " }, { at: zeroAt + 18, bits: R.xBits }]} until={aOut} stagger={0} fontSize={36} />
      <Tag at={zeroAt + 24} until={aOut} x={GB(2).x + 360} y={GB(2).y + 14}>
        <Chip text="x ^ 0 = x" color={C.mint} size={26} />
      </Tag>
      <Sheen x={140} y={392} w={660} h={420} at={nameAt + 24} until={aOut} period={80} band={240} peak={0.1} feather />
      <Sheen x={1000} y={280} w={800} h={300} at={allAt + 20} until={zeroAt + 30} period={80} band={220} peak={0.08} feather />
      <Sheen x={1000} y={280} w={800} h={620} at={zeroAt + 30} until={aOut} period={80} band={220} peak={0.08} feather />

      {/* ---------------- b: slide the pairs together; any order ---------------- */}
      <Tag at={bAt + 4} until={end} x={960} y={246} center>
        <Label size={24} color={C.text}>
          XOR IGNORES ORDER AND GROUPING
        </Label>
      </Tag>
      {FIVE.map((v, k) => {
        const p = posOf(k);
        const moving = p !== k;
        const dy = p > k ? -112 : 112;
        return (
          <NumTile
            key={k}
            x={rtx(k)}
            y={306}
            w={RT}
            h={RT}
            v={v}
            at={bAt + 6 + k * 4}
            until={end}
            moves={moving ? [{ at: s0 + k * 2, y: 306 + dy }, { at: s0 + 10 + k * 2, x: rtx(p) }, { at: s0 + 34 + k * 2, y: 306 }] : []}
            moveDur={26}
            float={3}
            hl={v === 4 ? [{ at: lonerAt + 4, color: C.mint, fill: 0.16 }] : [{ at: pairZeroAt, until: lonerAt + 30, color: C.amber, fill: 0.08 }]}
            dim={v === 4 ? [{ at: anyAt, amount: 0.35 }] : [{ at: pairZeroAt + 26, amount: 0.5 }, { at: anyAt, amount: 0.65 }]}
          />
        );
      })}
      <Bracket x1={rtx(0)} x2={rtx(1) + RT} y={448} at={pairZeroAt + 4} until={end} color={C.amber} label="1 ^ 1 = 0" />
      <Bracket x1={rtx(2)} x2={rtx(3) + RT} y={448} at={pairZeroAt + 16} until={end} color={C.amber} label="2 ^ 2 = 0" />
      <Tag at={lonerAt + 8} until={end} x={rtx(4) + RT / 2} y={496} center>
        <Mono size={26} color={C.mint}>
          0 ^ 0 ^ 4 = 4
        </Mono>
      </Tag>
      <Sheen x={560} y={290} w={800} h={240} at={bAt + 14} until={anyAt} period={70} band={200} peak={0.1} feather />
      {/* any order: one pass in the given order, a running XOR */}
      <Tag at={anyAt - 4} until={end} x={960} y={540} center>
        <Label size={24} color={C.cyan}>
          IN THE GIVEN ORDER · ONE PASS
        </Label>
      </Tag>
      {FIVE.map((v, k) => (
        <NumTile
          key={k}
          x={rtx(k)}
          y={584}
          w={RT}
          h={RT}
          v={v}
          at={anyAt + k * 3}
          until={end}
          hl={[{ at: pass0 + k * step, until: pass0 + k * step + step + 4, color: C.amber, fill: 0.14 }]}
        />
      ))}
      <RowLabel x={rtx(1) - 24} y={744 + 44} at={anyAt + 4} until={end} mono size={34} color={C.text}>
        x =
      </RowLabel>
      <BitRow
        g={{ x: rtx(1), y: 744, cell: 88, gap: 14 }}
        color={C.cyan}
        states={[{ at: anyAt + 4, bits: RUNB[0] }, ...FIVE.map((_, k) => ({ at: pass0 + k * step + 6, bits: RUNB[k + 1] }))]}
        until={end}
        fontSize={48}
        hl={[{ at: pass0 + 5 * step + 4, cells: [0, 1, 2], color: C.mint, fill: 0.1 }]}
      />
      <Readout
        x={rtx(1) + 3 * 102 + 24}
        y={762}
        w={420}
        until={end}
        dur={6}
        dy={6}
        states={[{ at: anyAt + 4, v: 0 }, ...FIVE.map((_, k) => ({ at: pass0 + k * step + 6, v: RUN[k + 1] }))].map((s, i) => ({
          at: s.at,
          text: (
            <Mono size={40} color={i === 5 ? C.mint : C.cyan}>
              {`= ${s.v}${i === 5 ? " ✓" : ""}`}
            </Mono>
          ),
        }))}
      />
      <Readout
        x={rtx(0)}
        y={864}
        w={900}
        until={end}
        dur={8}
        dy={8}
        states={[{ at: pass0 + 5 * step + 8, text: <Label size={24} color={C.mint}>{`0 → ${RUN.slice(1).join(" → ")}: THE SAME 4, IN ANY ORDER`}</Label> }]}
      />
      <Sheen x={560} y={560} w={800} h={300} at={anyAt + 20} until={end} period={70} band={200} peak={0.08} feather />
    </>
  );
};
/* @end */

export const EP19_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  template: Template,
  count: Count,
  stress: Stress,
  outro: Outro,
};
