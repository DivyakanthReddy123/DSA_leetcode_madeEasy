import React from "react";
import { C, cut, FONT } from "../../theme";
import { alpha, EASE_IN_OUT, mix, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { PatternCardView } from "../../components/Cards";
import { Chip, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, HEAD, Label, LoopRing, MatchGrid, MONO, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Card, Code, Column, Mono, Readout, Sheen } from "./parts";
import { BitGeo, BitRow, bx, CarryChip, ColumnBand, RowLabel } from "./bits";
// every number, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 06 · STRESS TEST — LC 371 (lap 3): 2 + 3 by hand, the 32-bit bound, the  *
 * textbook loop, the trap (cp4), the 32-bit mask                            *
 * ======================================================================= */
const R1 = (row: number): BitGeo => ({ x: 400, y: [318, 428, 566, 676][row], cell: 104, gap: 14 });
const R2 = (row: number): BitGeo => ({ x: 1380, y: [318, 428, 566, 676][row], cell: 104, gap: 14 });
const G32: BitGeo = { x: 192, y: 640, cell: 42, gap: 6 };
const GINF: BitGeo = { x: 150, y: 724, cell: 42, gap: 6 };
const NINF = 34; // cells shown for Python's −1: bits 33 .. 0
const RATE32 = 3.2; // frames per round in the 32-bit march

/**
 * A long row of bits seen through a window of n cells, bit 0 on the right. r(f) is the carry's position in bits
 * (continuous): the bits below it are 0 and the bits from it up are 1, as in Python's −1 + 1 after r rounds. With
 * `follow`, once the carry is that many cells in, the window scrolls with it, so there are always more 1 bits ahead
 * and the 32-bit boundary slides away behind it. With `mask`, the bits from `mask` up are masked off (dim 0s), the
 * window stays put and the carry fades out where it leaves the mask.
 */
const CarryRow: React.FC<{ g: BitGeo; n: number; at: number; until?: number; r: (f: number) => number; follow?: number; mask?: number; color?: string; chipAt: number; chipColor?: string; boundaryAt: number }> = ({
  g,
  n,
  at,
  until,
  r,
  follow,
  mask,
  color = C.cyan,
  chipAt,
  chipColor = C.amber,
  boundaryAt,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const rr = r(f);
  const base = follow !== undefined ? Math.max(0, rr - follow) : 0;
  const step = g.cell + g.gap;
  const colOf = (j: number) => n - 1 - (j - base);
  const cells: React.ReactNode[] = [];
  for (let j = Math.floor(base); j <= Math.floor(base) + n; j++) {
    const col = colOf(j);
    const edge = Math.max(0, Math.min(1, n - col)) * Math.max(0, Math.min(1, (col + 1) / 2.5));
    if (edge <= 0) continue;
    const t = prog(f, at + Math.max(0, n - 1 - col) * 0.5, 12, SOFT);
    const masked = mask !== undefined && j >= mask;
    const one = masked ? 0 : 1 - Math.max(0, Math.min(1, rr - j));
    cells.push(
      <div key={j} style={{ position: "absolute", left: g.x + col * step, top: g.y, width: g.cell, height: g.cell, opacity: t * edge * (masked ? 0.35 : 1) }}>
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `2px solid ${C.line}`, clipPath: cut(6), boxSizing: "border-box" }} />
        <div style={{ position: "absolute", inset: 0, background: alpha(color, 0.24 * one), border: `3px solid ${alpha(color, 0.9 * one)}`, clipPath: cut(6), boxSizing: "border-box" }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 22, color: C.dim, opacity: 1 - one }}>0</div>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 22, color: C.text, opacity: one }}>1</div>
      </div>,
    );
  }
  // the carry, just under the row; where the mask ends it fades out (it falls off the end)
  const cc = colOf(rr);
  const chipO = vis(f, chipAt, until, 8, 10) * (mask !== undefined ? 1 - Math.max(0, Math.min(1, (rr - mask + 0.6) / 0.8)) : 1);
  // the 32-bit boundary, between bit 31 and bit 32: it scrolls with the bits and leaves the window on the right
  const cb = colOf(31.5);
  const bo = vis(f, boundaryAt, until, 12, 10) * Math.max(0, Math.min(1, n - 0.5 - cb));
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {cells}
      {bo > 0 ? (
        <>
          <div style={{ position: "absolute", left: g.x + cb * step + g.cell / 2 - 12, top: g.y - 30, width: 24, height: g.cell + 60, opacity: bo, background: `linear-gradient(90deg, transparent, ${alpha(C.amber, 0.4 + 0.15 * pulse(f, 50))}, transparent)` }} />
          <div style={{ position: "absolute", left: g.x + cb * step + g.cell / 2, top: g.y - 64, translate: "-50% 0px", opacity: bo, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.amber, whiteSpace: "nowrap" }}>32 BITS END HERE</div>
        </>
      ) : null}
      {chipO > 0 ? (
        <>
          <div style={{ position: "absolute", left: g.x + cc * step + g.cell / 2 - 18, top: g.y + g.cell + 14, width: 36, height: 36, borderRadius: 18, opacity: chipO, background: alpha(chipColor, 0.22), border: `3px solid ${chipColor}`, boxSizing: "border-box", boxShadow: `0 0 ${14 + 8 * pulse(f, 30)}px ${alpha(chipColor, 0.75)}`, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 20, color: chipColor }}>
            1
          </div>
          <div style={{ position: "absolute", left: g.x + cc * step + g.cell / 2, top: g.y + g.cell + 56, translate: "-50% 0px", opacity: chipO, ...MONO, fontWeight: 500, fontSize: 20, color: chipColor, whiteSpace: "pre" }}>{`bit ${String(Math.min(Math.floor(rr), 9999)).padEnd(4, " ")}`}</div>
        </>
      ) : null}
    </div>
  );
};

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.stress;
  const DL = S.draftLines;
  const SL = S.stressLines;
  const FL = S.fixedLines;
  const FI = S.first as { test: number; a: number; b: number };
  const p371 = PROBLEMS[371];
  /* a */
  const aAt = T.s.a;
  const addAt = T.word("a", "Add two integers without plus or minus");
  const bothAt = T.word("a", "both between minus a thousand and a thousand.");
  const oracleAt = T.word("a", "The oracle is Python's own plus.");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const xorAt = T.word("b", "XOR adds each column but drops the carries: one.");
  const carriesAt = T.word("b", "The carries sit where both numbers have a 1 bit");
  const movedAt = T.word("b", "moved one place left: four.");
  const againAt = T.word("b", "Add those the same way");
  const fiveAt = T.word("b", "one XOR four is five");
  const nothingAt = T.word("b", "with nothing left to carry.");
  const bOut = T.s.c - 4;
  /* c */
  const cAt = T.s.c;
  const bitsAt = T.word("c", "In thirty-two bits");
  const offAt = T.word("c", "and fall off the end within thirty-two rounds.");
  const codeAt = T.word("c", "Here's the textbook loop");
  const exAt = T.word("c", "it passes both LeetCode examples.");
  /* d, e, f */
  const dAt = T.s.d;
  const smallAt = T.word("d", "on small pairs from minus eight to eight");
  const firstAt = T.word("d", "smallest first.");
  const eAt = T.s.e;
  const failAt = T.word("e", "minus one plus one.");
  const stillAt = T.word("e", "After a hundred rounds, it's still carrying.");
  const fAt = T.s.f;
  const foreverAt = T.word("f", "Minus one has 1 bits forever");
  const maskAt = T.word("f", "Keep thirty-two bits with a mask");
  const signAt = T.word("f", "turn a set top bit back into a negative number.");
  const passAt = T.word("f", "Now all eight hundred tests pass.");
  const end = T.dur;
  const R23 = S.rounds23 as { a: number; b: number; aBits: string; bBits: string; xor: number; carry: number }[];
  const b3 = (v: number) => v.toString(2).padStart(3, "0");
  // the 32-bit march: thirty-two 1 bits + 1; the carry walks left one place per round and falls off the end
  const m0 = bitsAt + 40;
  const march = (t: number) => Math.max(0, Math.min(33.5, (t - m0) / RATE32));
  const states32 = [{ at: bitsAt + 4, bits: "1".repeat(32) }, ...Array.from({ length: 32 }, (_, r) => ({ at: m0 + (r + 1) * RATE32 - 1, bits: "1".repeat(31 - r) + "0".repeat(r + 1) }))];
  // the trap: Python's −1 has 1 bits forever; the carry runs past bit 31 and never stops
  const i0 = failAt + 24;
  const rInf = (t: number) => Math.max(0, (t - i0) / 2.6);
  // the fix: the same −1 + 1 kept to 32 bits: the carry falls off at the boundary and the answer is 0
  const k0 = maskAt + 20;
  const rMask = (t: number) => Math.max(0, Math.min(33.5, (t - k0) / 2.4));
  const term: TRow[] = [
    { at: eAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 1–{FI.test - 1} <span style={{ color: C.mint }}>✓</span></span> },
    { at: failAt - 2, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>{`test ${FI.test} · get_sum(${FI.a}, ${FI.b})`}</span> },
    { at: stillAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>None: still carrying <span style={{ color: C.red }}>≠ 0 ✗</span></span> },
    { at: passAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>{`fixed: all ${S.total} tests pass ✓`}</span> },
  ];
  const rounds = (t: number, from: number, rate: number, cap: number) => Math.max(0, Math.min(cap, Math.floor((t - from) / rate)));
  return (
    <>
      <LoopRing
        title="SOLVER'S LOOP · LAP 3"
        visited={[]}
        keys={[
          { at: addAt, step: 1 },
          { at: oracleAt, step: 2 },
          { at: bAt, step: 3 },
          { at: cAt, step: 4 },
          { at: bitsAt, step: 5 },
          { at: codeAt, step: 6 },
          { at: dAt, step: 7 },
        ]}
      />
      {/* ---------------- a: LC 371 ---------------- */}
      <Tag at={aAt + 2} until={aOut} x={150} y={272}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE LAST LAP · THE SEASON&apos;S LAST TRAP
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p371.id} · ${p371.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p371.difficulty.toUpperCase()} · ≈${p371.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={150} y={480} w={860} at={addAt} until={aOut}>
        <Code size={26} color={C.cyan}>
          get_sum(a, b)
        </Code>
        <div style={{ marginTop: 18 }}>
          <Label size={26} color={C.text}>
            → a + b, WITHOUT + OR −
          </Label>
        </div>
        <div style={{ marginTop: 8, opacity: prog(f, bothAt, 10, SOFT) }}>
          <Label size={26} color={C.text}>
            → −1000 ≤ a, b ≤ 1000
          </Label>
        </div>
      </Column>
      <Column x={150} y={720} w={860} at={oracleAt} until={aOut}>
        <Chip text="ORACLE: PYTHON'S OWN a + b" color={C.mint} solid size={26} />
      </Column>
      <Card x={1060} y={280} w={740} h={600} at={aAt + 8} until={aOut} title="LEETCODE'S EXAMPLES" />
      {(S.ex as { a: number; b: number; out: number }[]).map((e, k) => (
        <Tag key={k} at={aAt + 16 + k * 8} until={aOut} x={1120} y={380 + k * 90}>
          <Mono size={44} color={C.text}>{`${e.a} + ${e.b} = ${e.out}`}</Mono>
        </Tag>
      ))}
      {(() => {
        const o = vis(f, addAt + 10, aOut, 12, 10);
        if (o <= 0) return null;
        const t = prog(f, addAt + 24, 16, EASE_IN_OUT);
        return (
          <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: 1430, top: 610 + 5 * Math.sin((f - addAt) / 24), translate: "-50% -50%", fontFamily: FONT.display, fontSize: 190, lineHeight: 1, color: alpha(C.text, 0.85) }}>+</div>
            <div style={{ position: "absolute", left: 1430 - 120, top: 610 - 5, width: 240, height: 10, background: C.red, rotate: "-28deg", scale: `${Math.max(0.001, t)} 1`, transformOrigin: "center", boxShadow: `0 0 ${12 + 6 * pulse(f, 40)}px ${alpha(C.red, 0.8)}` }} />
            <div style={{ position: "absolute", left: 1430, top: 760, translate: "-50% 0px", ...HEAD, fontSize: 24, letterSpacing: 4, color: C.red }}>NO + · NO −</div>
          </div>
        );
      })()}
      <Sheen x={1060} y={280} w={740} h={600} at={addAt + 30} until={aOut} period={76} band={240} peak={0.1} feather />

      {/* ---------------- b: two plus three by hand ---------------- */}
      <Tag at={bAt + 2} until={bOut} x={R1(0).x + 177} y={262} center>
        <Label size={24} color={C.text}>
          ROUND 1
        </Label>
      </Tag>
      <RowLabel x={R1(0).x - 24} y={R1(0).y + 52} at={bAt + 4} until={bOut} mono size={34} color={C.text}>
        a = 2
      </RowLabel>
      <RowLabel x={R1(1).x - 24} y={R1(1).y + 52} at={bAt + 8} until={bOut} mono size={34} color={C.text}>
        b = 3
      </RowLabel>
      <BitRow g={R1(0)} states={[{ at: bAt + 4, bits: R23[0].aBits }]} until={bOut} fontSize={48} hl={[{ at: carriesAt + 4, until: movedAt + 30, cells: [1], color: C.amber }]} />
      <BitRow g={R1(1)} states={[{ at: bAt + 8, bits: R23[0].bBits }]} until={bOut} fontSize={48} hl={[{ at: carriesAt + 4, until: movedAt + 30, cells: [1], color: C.amber }]} />
      <ColumnBand g={R1(0)} keys={Array.from({ length: 10 }, (_, k) => ({ at: xorAt + 8 + k * 18, col: [2, 1, 0, 1][k % 4] }))} y1={R1(0).y - 16} y2={R1(2).y + 120} at={xorAt + 6} until={carriesAt + 4} dur={16} pad={10} strength={0.12} />
      <div style={{ position: "absolute", left: R1(0).x - 10, top: R1(2).y - 24, width: 374, height: 3, background: alpha(C.text, 0.35), opacity: vis(f, xorAt, bOut, 10, 10) }} />
      <RowLabel x={R1(2).x - 24} y={R1(2).y + 52} at={xorAt + 4} until={bOut} mono size={30} color={C.mint}>
        a ^ b
      </RowLabel>
      <BitRow g={R1(2)} color={C.mint} states={[{ at: xorAt + 4, bits: "   " }, { at: xorAt + 20, bits: b3(R23[0].xor) }]} until={bOut} stagger={2} fontSize={48} />
      <Tag at={xorAt + 30} until={bOut} x={R1(2).x + 372} y={R1(2).y + 30}>
        <Mono size={30} color={C.mint}>
          = 1: NO CARRIES
        </Mono>
      </Tag>
      <RowLabel x={R1(3).x - 24} y={R1(3).y + 52} at={carriesAt + 4} until={bOut} mono size={30} color={C.amber}>
        carries
      </RowLabel>
      <BitRow g={R1(3)} color={C.amber} states={[{ at: carriesAt + 4, bits: "   " }, { at: carriesAt + 24, bits: "010" }, { at: movedAt + 16, bits: b3(R23[0].carry) }]} until={bOut} stagger={2} fontSize={48} />
      <CarryChip g={R1(3)} kAt={(t) => mix(1, 0, prog(t, movedAt, 18, EASE_IN_OUT))} y={R1(3).y - 16} at={movedAt - 4} until={movedAt + 30} label="1" />
      <Tag at={movedAt + 20} until={bOut} x={R1(3).x + 372} y={R1(3).y + 30}>
        <Mono size={30} color={C.amber}>
          = 4: ONE PLACE LEFT
        </Mono>
      </Tag>
      {/* round 2 */}
      <Tag at={againAt} until={bOut} x={R2(0).x + 177} y={262} center>
        <Label size={24} color={C.text}>
          ROUND 2
        </Label>
      </Tag>
      <RowLabel x={R2(0).x - 24} y={R2(0).y + 52} at={againAt + 4} until={bOut} mono size={34} color={C.text}>
        a = 1
      </RowLabel>
      <RowLabel x={R2(1).x - 24} y={R2(1).y + 52} at={againAt + 10} until={bOut} mono size={34} color={C.amber}>
        b = 4
      </RowLabel>
      <RowLabel x={R2(2).x - 24} y={R2(2).y + 52} at={fiveAt} until={bOut} mono size={30} color={C.mint}>
        a ^ b
      </RowLabel>
      <RowLabel x={R2(3).x - 24} y={R2(3).y + 52} at={nothingAt - 4} until={bOut} mono size={30} color={C.amber}>
        carries
      </RowLabel>
      <BitRow g={R2(0)} states={[{ at: againAt + 4, bits: R23[1].aBits }]} until={bOut} fontSize={48} />
      <BitRow g={R2(1)} color={C.amber} states={[{ at: againAt + 10, bits: R23[1].bBits }]} until={bOut} fontSize={48} />
      <div style={{ position: "absolute", left: R2(0).x - 10, top: R2(2).y - 24, width: 374, height: 3, background: alpha(C.text, 0.35), opacity: vis(f, fiveAt, bOut, 10, 10) }} />
      <BitRow g={R2(2)} color={C.mint} states={[{ at: fiveAt, bits: "   " }, { at: fiveAt + 16, bits: b3(R23[1].xor) }]} until={bOut} stagger={2} fontSize={48} />
      <BitRow g={R2(3)} color={C.amber} states={[{ at: nothingAt - 4, bits: "   " }, { at: nothingAt + 8, bits: b3(R23[1].carry) }]} until={bOut} stagger={2} fontSize={48} ghostZero />
      <Tag at={fiveAt + 24} until={bOut} x={R2(2).x + 372} y={R2(2).y + 30}>
        <Mono size={30} color={C.mint}>
          = 5
        </Mono>
      </Tag>
      <Tag at={nothingAt + 14} until={bOut} x={R2(3).x - 30} y={R2(3).y + 128}>
        <Chip text="NO CARRY LEFT: 2 + 3 = 5 ✓" color={C.mint} solid size={26} />
      </Tag>
      <Sheen x={380} y={300} w={1420} h={500} at={carriesAt} until={bOut} period={90} band={260} peak={0.08} feather />

      {/* ---------------- c: repeat; in 32 bits the carry falls off within 32 rounds; the draft ---------------- */}
      <Tag at={cAt + 2} until={codeAt - 4} x={960} y={262} center>
        <Chip text="a, b = a ^ b, (a & b) << 1 · UNTIL NO CARRY IS LEFT" color={C.cyan} size={28} />
      </Tag>
      <Tag at={bitsAt} until={dAt - 4} x={G32.x} y={G32.y - 82}>
        <Label size={22} color={C.text}>
          IN 32 BITS, THE WORST CASE: THIRTY-TWO 1 BITS + 1
        </Label>
      </Tag>
      <BitRow g={G32} states={states32} until={dAt - 4} stagger={0.6} fontSize={22} tdur={6} breathe={false} />
      <CarryChip g={G32} kAt={(t) => 31 - march(t)} y={G32.y + 72} at={m0 - 8} until={m0 + 33.4 * RATE32} label="1" size={36} />
      <Tag at={bitsAt + 6} until={dAt - 4} x={bx(G32, 0)} y={G32.y + 56}>
        <Label size={20}>BIT 31</Label>
      </Tag>
      <Tag at={bitsAt + 6} until={dAt - 4} x={bx(G32, 31) + 42} y={G32.y + 56} right>
        <Label size={20}>BIT 0</Label>
      </Tag>
      <Readout
        x={G32.x}
        y={G32.y + 120}
        w={1500}
        until={dAt - 4}
        dur={6}
        dy={6}
        states={[{ at: m0 - 6, text: <Mono size={28} color={C.amber}>THE CARRY MOVES ONE PLACE LEFT EVERY ROUND</Mono> }, { at: m0 + 32 * RATE32 + 4, text: <Mono size={28} color={C.mint}>32 ROUNDS: THE CARRY FALLS OFF THE END, AND THE LOOP STOPS ✓</Mono> }]}
      />
      {(() => {
        const o = vis(f, m0 - 6, codeAt - 4, 8, 10);
        if (o <= 0) return null;
        return (
          <div style={{ position: "absolute", left: 1500, top: G32.y - 84, opacity: o, ...MONO, fontSize: 28, color: C.amber, textAlign: "right", width: 222, whiteSpace: "pre" }}>
            {`ROUND ${String(rounds(f, m0, RATE32, 32)).padStart(2, " ")}`}
          </div>
        );
      })()}
      <Sheen x={180} y={G32.y - 30} w={1560} h={110} at={offAt + 20} until={dAt} period={70} band={240} peak={0.1} />
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.draft.w}
        fontSize={N.widths.draft.fs}
        title="draft.py"
        code={S.draft}
        appearAt={codeAt}
        disappearAt={maskAt - 2}
        accent={C.amber}
        keys={[
          { at: codeAt, reveal: 6 },
          { at: codeAt + 30, hl: [DL.step], color: C.amber, tag: "SUM WITHOUT CARRIES, THE CARRIES" },
          { at: codeAt + 70, hl: [DL.loop, DL.none], color: C.red, tag: "CAP 100: FOR TESTING" },
          { at: exAt, hl: [DL.test, DL.ret], color: C.mint, tag: "2 EXAMPLES ✓" },
          { at: dAt, hl: [] },
          { at: stillAt, hl: [DL.step], color: C.red, tag: "STILL CARRYING?" },
        ]}
      />
      {(S.ex as { a: number; b: number; out: number }[]).map((e, k) => (
        <Tag key={k} at={exAt + 6 + k * 10} until={dAt - 4} x={1000} y={320 + k * 70}>
          <Mono size={32} color={C.text}>
            {`get_sum(${e.a}, ${e.b}) → ${e.out} `}
            <span style={{ color: C.mint }}>✓</span>
          </Mono>
        </Tag>
      ))}
      <Sheen x={110} y={250} w={900} h={300} at={exAt + 20} until={dAt} period={90} band={240} peak={0.06} feather />

      {/* ---------------- d: the harness ---------------- */}
      <CodeBlock
        x={960}
        y={262}
        w={N.widths.stress.w}
        fontSize={N.widths.stress.fs}
        title="stress.py"
        code={S.stressCode}
        appearAt={dAt + 2}
        disappearAt={eAt - 2}
        keys={[
          { at: dAt + 2, reveal: 10 },
          { at: smallAt, hl: [SL.sizes, ...SL.gen], color: C.amber, tag: "|a|, |b| ≤ 1 … 8" },
          { at: firstAt, hl: [SL.sizes, SL.oracle], color: C.mint, tag: "SMALL FIRST · PLAIN +" },
        ]}
      />
      <Sheen x={110} y={250} w={820} h={290} at={firstAt} until={eAt} period={80} band={220} peak={0.06} feather />

      {/* ---------------- e, f: the failing test, Python's endless 1 bits, the fix ---------------- */}
      <Terminal x={960} y={262} w={840} h={230} title="RUN · stress(get_sum)" at={eAt} until={end} rows={term} lineH={40} />
      <Tag at={failAt + 4} until={maskAt - 2} x={GINF.x} y={GINF.y - 118}>
        <Label size={22} color={C.text}>
          PYTHON&apos;S −1 + 1: THE 1 BITS NEVER END
        </Label>
      </Tag>
      <CarryRow g={GINF} n={NINF} at={failAt + 6} until={maskAt - 2} r={rInf} follow={NINF - 9} chipAt={i0 - 6} boundaryAt={failAt + 30} />
      {(() => {
        // the row runs off the left edge: a fade suggests the 1 bits that go on forever
        const o = vis(f, failAt + 6, maskAt - 2, 12, 10);
        if (o <= 0) return null;
        const glow = prog(f, foreverAt, 12, SOFT);
        return (
          <>
            <div style={{ position: "absolute", left: 110, top: GINF.y - 6, width: 140, height: 54, opacity: o, background: `linear-gradient(90deg, ${C.bg}, ${alpha(C.bg, 0)})` }} />
            <div style={{ position: "absolute", left: 114, top: GINF.y + 2, opacity: o, ...MONO, fontSize: 30, color: C.cyan, textShadow: glow > 0 ? `0 0 ${16 * glow}px ${alpha(C.cyan, 0.9)}` : undefined }}>…</div>
          </>
        );
      })()}
      {(() => {
        const o = vis(f, i0 - 6, maskAt - 2, 8, 10);
        if (o <= 0) return null;
        const r = Math.floor(rInf(f));
        return (
          <div style={{ position: "absolute", left: 1290, top: GINF.y + 120, width: 500, textAlign: "right", opacity: o, ...MONO, fontSize: 28, color: r >= 100 ? C.red : C.amber, whiteSpace: "pre" }}>
            {r >= 100 ? "ROUND 100: STILL CARRYING ✗" : `ROUND ${String(r).padStart(3, " ")}`}
          </div>
        );
      })()}
      <Tag at={stillAt + 30} until={fAt + 4} x={GINF.x} y={GINF.y + 120}>
        <Big size={48} color={C.amber}>
          ? WHY NO END
        </Big>
      </Tag>
      <Sheen x={110} y={GINF.y - 40} w={1700} h={130} at={stillAt + 10} until={fAt + 20} period={80} band={260} peak={0.09} feather />
      {/* f · the answer */}
      <Tag at={fAt + 2} until={end} x={960} y={540}>
        <Chip text="C ✓ · PYTHON'S INTEGERS NEVER OVERFLOW" color={C.mint} solid size={26} />
      </Tag>
      <Readout
        x={960}
        y={604}
        w={840}
        until={end}
        dur={8}
        dy={8}
        states={[
          { at: foreverAt, text: <Label size={22} color={C.cyan}>−1 HAS 1 BITS FOREVER: THE CARRY NEVER FALLS OFF</Label> },
          { at: maskAt + 2, text: <Label size={22} color={C.mint}>& MASK KEEPS 32 BITS: THE CARRY FALLS OFF AT BIT 32</Label> },
          { at: signAt, text: <Label size={22} color={C.amber}>BIT 31 SET → NEGATIVE: ~(a ^ MASK), SINCE ~x = −x − 1</Label> },
        ]}
      />
      <Tag at={maskAt + 4} until={end} x={GINF.x} y={GINF.y - 118}>
        <Label size={22} color={C.mint}>
          −1 + 1, KEPT TO 32 BITS
        </Label>
      </Tag>
      <CarryRow g={GINF} n={NINF} at={maskAt + 4} until={end} r={rMask} mask={32} color={C.mint} chipAt={k0 - 6} chipColor={C.mint} boundaryAt={maskAt + 8} />
      <Readout x={1290} y={GINF.y + 120} w={500} until={end} dur={6} dy={6} states={[{ at: k0 + 32 * 2.4 + 6, text: <div style={{ textAlign: "right", width: 500, ...MONO, fontSize: 28, color: C.mint }}>32 ROUNDS → 0 ✓</div> }]} />
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.fixed.w}
        fontSize={N.widths.fixed.fs}
        title="fixed.py"
        code={S.fixed}
        appearAt={maskAt}
        accent={C.mint}
        keys={[
          { at: maskAt, reveal: 8 },
          { at: maskAt + 16, hl: [FL.mask, FL.keep, FL.step], color: C.mint, tag: "KEEP 32 BITS" },
          { at: signAt, hl: [FL.sign], color: C.amber, tag: "BIT 31 SET: A NEGATIVE NUMBER" },
          { at: passAt, hl: [FL.keep, FL.sign, FL.step], color: C.mint, tag: `${S.total} / ${S.total} ✓` },
        ]}
      />
      <Sheen x={960} y={262} w={840} h={230} at={passAt + 4} until={end} period={70} band={200} peak={0.1} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · SEASON FINALE — pattern card, matches, Season 02, the Mock Room     *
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

const SW = 222;
const SH = 128;
const sgx = (k: number) => 960 - (7 * SW + 6 * 16) / 2 + (k % 7) * (SW + 16);
const sgy = (k: number) => 330 + Math.floor(k / 7) * (SH + 18);

/* @scene outro */
export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const matchAt = T.s.c;
  const seasonAt = T.s.d;
  const endAt = T.e.d + 8;
  const fin = prog(f, endAt, 16, SOFT);
  const r1 = T.word("b", "XOR cancels equal pairs.");
  const r2 = T.word("b", "The lowest 1 bit is x and minus x");
  const r3 = T.word("b", "and n and n minus one clears it.");
  const r4 = T.word("b", "A shift right drops the last bit.");
  const r5 = T.word("b", "And in Python, keep thirty-two bits");
  const SEASON = N.outro.season as { code: string; title: string }[];
  const cue = [
    T.word("d", "two pointers"),
    T.word("d", "binary search"),
    T.word("d", "stacks"),
    T.word("d", "trees"),
    T.word("d", "tries"),
    T.word("d", "heaps"),
    T.word("d", "four kinds of graph"),
    T.word("d", "four kinds of graph") + 5,
    T.word("d", "four kinds of graph") + 10,
    T.word("d", "four kinds of graph") + 15,
    T.word("d", "DP on strings and knapsacks"),
    T.word("d", "DP on strings and knapsacks") + 10,
    T.word("d", "intervals"),
    T.word("d", "and bits."),
  ];
  const mockAt = T.word("d", "Now take it all to the Mock Room");
  const unseenAt = T.word("d", "one unseen problem");
  const minutesAt = T.word("d", "forty-five minutes");
  const loudAt = T.word("d", "thinking out loud.");
  const tplH = N.outro.tplH as { from: number; to: number }[];
  const ruleAts = [r1, r2, r3, r4, r5];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="3 LAPS · 7 STEPS ✓" until={seasonAt} />
      <PatternCardView card={script.patternCard} at={T.s.a} until={matchAt} ruleAts={ruleAts} />
      <TemplateHighlight until={matchAt} fs={N.outro.tplFs} keys={tplH.map((h, k) => ({ at: ruleAts[k], from: h.from, to: h.to }))} out={matchAt - 6} />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={seasonAt}
        perRow={4}
        y={318}
        lit={{ 191: T.word("c", "Number of 1 Bits"), 421: T.word("c", "Maximum XOR of Two Numbers") }}
        tags={{ ...Object.fromEntries([136, 268, 260, 191, 338, 371].map((id) => [id, { text: "IN THIS VIDEO", color: C.mint }])), 421: { text: "STRETCH", color: C.red } }}
      />
      <Sheen x={140} y={300} w={1640} h={640} at={matchAt + 40} until={seasonAt} period={110} band={300} peak={0.06} feather />
      {/* ---------------- d: Season 02 complete, then the Mock Room ---------------- */}
      <Tag at={seasonAt + 2} until={endAt} x={960} y={226} center>
        <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
          <Big size={64} color={C.text}>
            SEASON 02
          </Big>
          <Label size={28} color={C.mint}>
            PATTERNS, TREES &amp; GRAPHS · COMPLETE
          </Label>
        </div>
      </Tag>
      {SEASON.map((e, k) => {
        const o = vis(f, seasonAt + 6 + k * 3, endAt, 12, 10);
        if (o <= 0) return null;
        const lit = prog(f, cue[k], 10, SOFT);
        const last = k === SEASON.length - 1;
        const col = last ? C.red : C.mint;
        return (
          <div key={e.code} style={{ position: "absolute", left: sgx(k), top: sgy(k), width: SW, height: SH, opacity: o, translate: `0px ${(1 - prog(f, seasonAt + 6 + k * 3, 12, SOFT)) * 16}px` }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`, border: `2px solid ${alpha(col, 0.25 + 0.75 * lit)}`, clipPath: cut(14), boxSizing: "border-box", boxShadow: lit > 0 ? `0 0 ${(14 + 10 * pulse(f + k * 11, 80)) * lit}px ${alpha(col, 0.3 * lit)}` : undefined }} />
            <div style={{ position: "absolute", left: 16, top: 12, fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: lit > 0.5 ? col : C.muted }}>{e.code}</div>
            <div style={{ position: "absolute", left: 16, right: 12, top: 60, fontFamily: FONT.head, fontWeight: 700, fontSize: 21, lineHeight: 1.08, color: C.text, opacity: 0.55 + 0.45 * lit }}>{e.title}</div>
            {lit > 0 ? <div style={{ position: "absolute", right: 14, top: 14, fontFamily: FONT.display, fontSize: 30, lineHeight: 1, color: col, opacity: lit }}>✓</div> : null}
          </div>
        );
      })}
      <Sheen x={140} y={320} w={1640} h={290} at={seasonAt + 20} until={endAt} period={64} band={300} peak={0.13} feather />
      {(() => {
        const o = vis(f, mockAt, endAt, 12, 10);
        if (o <= 0) return null;
        // the 45-minute interview clock ticks down while the narration names it; each second cross-fades (8 frames)
        const el = Math.max(0, f - minutesAt);
        const tick = Math.floor(el / 30);
        const fade = Math.min(1, (el - tick * 30) / 8);
        const clock = (k: number) => {
          const secs = Math.max(0, 45 * 60 - k);
          return `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
        };
        return (
          <div style={{ position: "absolute", left: 300, top: 652, width: 1320, height: 236, opacity: o, translate: `0px ${(1 - prog(f, mockAt, 12, SOFT)) * 16}px` }}>
            <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${alpha(C.red, 0.7)}`, clipPath: cut(22), boxSizing: "border-box", boxShadow: `0 0 ${24 + 10 * pulse(f, 80)}px ${alpha(C.red, 0.18)}` }} />
            <div style={{ position: "absolute", left: 36, top: 26, ...HEAD, fontSize: 24, letterSpacing: 5, color: C.red }}>NEXT · THE MOCK ROOM</div>
            <div style={{ position: "absolute", left: 36, top: 68, fontFamily: FONT.display, fontSize: 58, lineHeight: 1, color: C.text }}>RANKED → MOCK INTERVIEW</div>
            <div style={{ position: "absolute", left: 36, top: 150, display: "flex", gap: 14 }}>
              <div style={{ opacity: prog(f, unseenAt, 10, SOFT) }}>
                <Chip text="ONE UNSEEN PROBLEM · PATTERN HIDDEN" color={C.cyan} size={22} />
              </div>
              <div style={{ opacity: prog(f, loudAt, 10, SOFT) }}>
                <Chip text="THINK OUT LOUD" color={C.amber} size={22} />
              </div>
            </div>
            <div style={{ position: "absolute", right: 40, top: 54, textAlign: "right", opacity: prog(f, minutesAt, 10, SOFT) }}>
              <div style={{ position: "relative", ...MONO, fontSize: 84, lineHeight: 1, color: C.text }}>
                <div style={{ opacity: tick === 0 ? 1 : fade }}>{clock(tick)}</div>
                {tick > 0 ? <div style={{ position: "absolute", right: 0, top: 0, opacity: 1 - fade }}>{clock(tick - 1)}</div> : null}
              </div>
              <div style={{ ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted, marginTop: 10 }}>45-MINUTE CLOCK</div>
            </div>
          </div>
        );
      })()}
      {fin > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: fin, background: alpha(C.bg, 0.92 * fin) }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>SEASON 02 · COMPLETE</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */
