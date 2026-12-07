import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle } from "../../components/Cards";
import { Chip, Stamp } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, HEAD, Label, LOOP, LoopRing, MONO, SOFT, Tag, vis } from "./kit";
import { Card, Code, Column, fmtK, LogBars, Mono, PairGrid, Readout, sci, Sheen, sup } from "./parts";
import { Cell, CellArrow, CellFx, CellPulse, DPTable, HeaderFx, key, Links, LinkSpec, tileMid, ValEv, WordGeo, WordTiles } from "./table";
import { A, B, COLS, DP, FILL, MATCH_CELLS, readsOf, ROWS, TG, winnersOf, zeroVals } from "./geo";
import { Prove, Template } from "./scenes_mid";
import { Outro, Stress } from "./scenes_end";
// every number, table, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * 01 · THE PROBLEM — the diff hook, LC 1143, the solver's loop, steps 1–2  *
 * ======================================================================= */
const DIFF_LH = 52;
const V1X = 130;
const V2X = 1090;
const DIFF_Y = 350;
const diffLineY = (k: number) => DIFF_Y + 70 + k * DIFF_LH;

/** one version of the file: its lines, with kept / deleted / inserted marks */
const DiffPanel: React.FC<{ x: number; title: string; lines: string[]; at: number; until: number; kept: number[]; keepAt: number; changed: number[]; changeAt: number; mark: "−" | "+" }> = ({ x, title, lines, at, until, kept, keepAt, changed, changeAt, mark }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const h = 70 + lines.length * DIFF_LH + 20;
  const col = mark === "−" ? C.red : C.mint;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x, top: DIFF_Y, width: 700, height: h, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(20), boxSizing: "border-box" }} />
      <div style={{ position: "absolute", left: x + 26, top: DIFF_Y + 20, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div>
      {lines.map((l, k) => {
        const t = prog(f, at + 6 + k * 4, 10, SOFT);
        const kt = kept.includes(k) ? prog(f, keepAt + kept.indexOf(k) * 4, 10, SOFT) : 0;
        const ct = changed.includes(k) ? prog(f, changeAt + changed.indexOf(k) * 5, 10, SOFT) : 0;
        const y = diffLineY(k);
        return (
          <div key={k} style={{ position: "absolute", left: x + 12, top: y, width: 676, height: 44, opacity: t, translate: `${(1 - t) * 14}px 0px` }}>
            <div style={{ position: "absolute", inset: 0, background: kt > 0 ? alpha(C.mint, 0.09 * kt) : ct > 0 ? alpha(col, 0.16 * ct) : "transparent", clipPath: cut(6) }} />
            <div style={{ position: "absolute", left: 0, top: 4, width: 5, height: 36, background: C.mint, opacity: kt }} />
            <div style={{ position: "absolute", left: 14, top: 6, width: 26, textAlign: "center", ...MONO, fontSize: 26, color: col, opacity: ct }}>{mark}</div>
            <div style={{ position: "absolute", left: 48, top: 8, ...MONO, fontWeight: 500, fontSize: 24, whiteSpace: "pre", color: ct > 0 ? (mark === "−" ? alpha(C.text, 1 - 0.35 * ct) : C.text) : C.text }}>{l}</div>
          </div>
        );
      })}
    </div>
  );
};

/** the keep / skip tree of a short string: one level per letter, 2^n leaves */
const KeepSkipTree: React.FC<{ s: string; leaves: string[]; x: number; y: number; w: number; levelH: number; at: number; until?: number; levelGap: number; leavesAt: number; scan?: { at: number; order: number[]; step: number; stopAt: number; stop: number } }> = ({ s, leaves, x, y, w, levelH, at, until, levelGap, leavesAt, scan }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const n = s.length;
  const nodeXY = (d: number, k: number) => [x + ((k + 0.5) * w) / 2 ** d, y + d * levelH] as const;
  const edges: React.ReactNode[] = [];
  for (let d = 0; d < n; d++) {
    const t = prog(f, at + d * levelGap, 12, EASE_IN_OUT);
    for (let k = 0; k < 2 ** d; k++) {
      const [px, py] = nodeXY(d, k);
      for (const b of [0, 1]) {
        const [cx, cy] = nodeXY(d + 1, 2 * k + b);
        const keep = b === 0;
        edges.push(<line key={`${d}-${k}-${b}`} x1={px} y1={py} x2={mix(px, cx, t)} y2={mix(py, cy, t)} stroke={keep ? C.mint : alpha(C.text, 0.35)} strokeWidth={keep ? 3.5 : 2.5} strokeDasharray={keep ? undefined : "7 7"} opacity={t} />);
      }
    }
  }
  // the scan: a box glides from leaf to leaf (longest first), then settles on the first hit
  const leafX = (k: number) => nodeXY(n, k)[0];
  const scanX = (ff: number) => {
    if (!scan) return 0;
    const st = Math.max(0, (ff - scan.at) / scan.step);
    const k0 = Math.floor(st);
    const fr = st - k0;
    const p0 = scan.order[k0 % scan.order.length];
    const p1 = scan.order[(k0 + 1) % scan.order.length];
    return mix(leafX(p0), leafX(p1), EASE_IN_OUT(Math.min(1, Math.max(0, (fr - 0.15) / 0.85))));
  };
  const scanO = scan ? prog(f, scan.at, 6, SOFT) : 0;
  const scanNow = scan ? leafX(scan.stop) : 0;
  void scanX;
  const hitT = scan ? prog(f, scan.stopAt + 8, 10, SOFT) : 0;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {edges}
      </svg>
      {Array.from({ length: n + 1 }, (_, d) =>
        Array.from({ length: 2 ** d }, (_, k) => {
          const [nx, ny] = nodeXY(d, k);
          const t = prog(f, at + d * levelGap + (d ? 8 : 0), 10, SOFT);
          if (t <= 0) return null;
          const leaf = d === n;
          if (!leaf)
            return <div key={`${d}-${k}`} style={{ position: "absolute", left: nx - 9, top: ny - 9, width: 18, height: 18, borderRadius: 9, background: d === 0 ? C.red : C.panel2, border: `3px solid ${d === 0 ? C.red : alpha(C.text, 0.5)}`, boxSizing: "border-box", opacity: t }} />;
          const lt = prog(f, leavesAt + k * 3, 10, SOFT);
          const hit = scan && k === scan.stop ? hitT : 0;
          const label = leaves[k] === "" ? '""' : leaves[k];
          return (
            <div key={`${d}-${k}`} style={{ position: "absolute", left: nx, top: ny - 4, translate: "-50% 0px", opacity: lt, padding: "6px 8px 4px", background: hit > 0 ? alpha(C.amber, 0.2 * hit) : alpha(C.bgDeep, 0.9), border: `2px solid ${hit > 0 ? alpha(C.amber, hit) : alpha(C.text, 0.25)}`, clipPath: cut(6), ...MONO, fontSize: 22, color: leaves[k] === "" ? C.dim : C.text }}>
              {label}
            </div>
          );
        }),
      )}
      {s.split("").map((ch, d) => (
        <div key={`lv${d}`} style={{ position: "absolute", left: x - 70, top: y + d * levelH + levelH / 2 - 14, opacity: prog(f, at + d * levelGap, 10, SOFT), ...MONO, fontSize: 22, color: C.amber }}>
          {ch}?
        </div>
      ))}
      {scanO > 0 ? <div style={{ position: "absolute", left: scanNow - 36, top: y + n * levelH - 10, width: 72, height: 46, border: `3px solid ${C.amber}`, clipPath: cut(8), boxSizing: "border-box", opacity: scanO, scale: String(1 + 0.08 * pulse(f - (scan?.at ?? 0), 24) * (1 - hitT)), boxShadow: `0 0 ${10 + 10 * pulse(f, 24)}px ${alpha(C.amber, 0.55)}` }} /> : null}
    </div>
  );
};

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p1143 = PROBLEMS[1143];
  /* b · the diff hook */
  const diffAt = T.s.b;
  const linkAt = T.word("b", "lines them up");
  const lcsAt = T.word("b", "longest common subsequence");
  const keepAt = T.word("b", "the lines both versions keep");
  const orderAt = T.word("b", "in the same order");
  const delAt = T.word("b", "Every other line was deleted");
  const insAt = T.word("b", "or inserted");
  const bOut = T.s.c - 4;
  const KEPT = O.kept as number[][];
  /* c · LC 1143 */
  const lcAt = T.s.c;
  const givenAt = T.word("c", "Given two strings");
  const lenAt = T.word("c", "return the length");
  const keepsAt = T.word("c", "A subsequence keeps the order");
  const skipAt = T.word("c", "but may skip letters");
  const cOut = T.s.d - 4;
  const EX = O.ex1 as { a: string; b: string; pos: number[]; skipped: number[] };
  const EXT: WordGeo = { x: 1202, y: 420, size: 80, gap: 14 };
  const EXB: WordGeo = { x: 1296, y: 620, size: 80, gap: 14 };
  /* e · constraints */
  const conAt = T.s.e + 6;
  const upAt = T.word("e", "Each string has up to a thousand lowercase letters.");
  const millionAt = T.word("e", "That's about a million pairs of positions");
  const stepAt = T.word("e", "one step for each pair would fit easily");
  const expAt = T.word("e", "Anything exponential won't.");
  const conOut = T.s.f - 2;
  /* f · brute force */
  const twoAt = T.s.f;
  const keptAt = T.word("f", "Each letter of the shorter string is kept or skipped");
  const twoNAt = T.word("f", "so n letters make two to the n subsequences");
  const checkAt = T.word("f", "Check each one against the other string");
  const firstAt = T.word("f", "longest first");
  const twentyAt = T.word("f", "With twenty letters each");
  const thirtyAt = T.word("f", "With thirty, almost an hour.");
  const oracleAt = T.word("f", "it's a perfect oracle");
  const fEnd = T.e.f + 20;
  const BRL = O.bruteLines;
  const BR = O.br as Record<string, { subs: number; steps: number; sec: number }>;
  const leaves = O.leaves as string[];
  const byLen = leaves.map((l, k) => [l.length, k] as const).sort((p, q) => q[0] - p[0] || p[1] - q[1]).map((p) => p[1]);
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: the diff hook ---------------- */}
      <Tag at={diffAt + 2} until={bOut} x={960} y={252} center>
        <Label size={26} color={C.text}>
          DIFF · <span style={{ ...MONO, fontSize: 24, textTransform: "none" }}>mean.py</span>
        </Label>
      </Tag>
      <DiffPanel x={V1X} title="VERSION 1" lines={O.v1 as string[]} at={diffAt + 2} until={bOut} kept={KEPT.map((k) => k[0])} keepAt={keepAt} changed={O.deleted as number[]} changeAt={delAt} mark="−" />
      <DiffPanel x={V2X} title="VERSION 2" lines={O.v2 as string[]} at={diffAt + 10} until={bOut} kept={KEPT.map((k) => k[1])} keepAt={keepAt} changed={O.inserted as number[]} changeAt={insAt} mark="+" />
      {(() => {
        const lo = vis(f, linkAt, bOut, 8, 10);
        if (lo <= 0) return null;
        return (
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: lo, pointerEvents: "none" }}>
            {KEPT.map(([p, q], k) => {
              const t = prog(f, linkAt + k * 9, 12, EASE_IN_OUT);
              if (t <= 0) return null;
              const x1 = V1X + 690;
              const y1 = diffLineY(p) + 22;
              const x2 = V2X + 10;
              const y2 = diffLineY(q) + 22;
              const per = 50;
              const s = ((f - linkAt - k * 9) % per) / per;
              return (
                <g key={k}>
                  <line x1={x1} y1={y1} x2={mix(x1, x2, t)} y2={mix(y1, y2, t)} stroke={C.mint} strokeWidth={4} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${alpha(C.mint, 0.7)})` }} />
                  <circle cx={x1} cy={y1} r={5} fill={C.mint} />
                  {t > 0.95 ? <circle cx={x2} cy={y2} r={5} fill={C.mint} /> : null}
                  {f > linkAt + k * 9 + 14 ? <circle cx={mix(x1, x2, s)} cy={mix(y1, y2, s)} r={6} fill={C.mint} opacity={Math.sin(Math.PI * s)} /> : null}
                </g>
              );
            })}
          </svg>
        );
      })()}
      {/* the tool reads both versions line by line: a scanner band keeps passing down both panels */}
      <Sheen x={V1X} y={DIFF_Y} w={V2X + 700 - V1X} h={70 + 7 * DIFF_LH + 20} vertical at={linkAt + 30} until={bOut} period={64} band={110} peak={0.15} color={C.mint} />
      <Tag at={orderAt} until={bOut} x={960} y={300} center>
        <Label size={20} color={C.mint}>
          IN ORDER · NO LINKS CROSS
        </Label>
      </Tag>
      <Readout
        x={560}
        y={838}
        w={800}
        until={bOut}
        states={[
          { at: lcsAt + 6, text: <div style={{ textAlign: "center" }}><Chip text={`LONGEST COMMON SUBSEQUENCE · ${O.shared} LINES`} color={C.mint} size={26} /></div> },
          {
            at: insAt + 12,
            text: (
              <div style={{ textAlign: "center", ...HEAD, fontSize: 28, letterSpacing: 4 }}>
                <span style={{ color: C.mint }}>{O.shared} KEPT</span> <span style={{ color: C.muted }}>·</span> <span style={{ color: C.red }}>− {(O.deleted as number[]).length} DELETED</span> <span style={{ color: C.muted }}>·</span> <span style={{ color: C.mint }}>+ {(O.inserted as number[]).length} INSERTED</span>
              </div>
            ),
          },
        ]}
      />

      {/* ---------------- c: LC 1143 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={150} y={272}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p1143.id} · ${p1143.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p1143.difficulty.toUpperCase()} · ≈${p1143.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={150} y={480} w={880} at={givenAt} until={cOut}>
        <Code size={26} color={C.cyan}>
          longest_common_subsequence(text1, text2)
        </Code>
        <div style={{ marginTop: 18, opacity: prog(f, lenAt, 10, SOFT) }}>
          <Label size={26} color={C.text}>
            → THE LENGTH OF THE LONGEST SUBSEQUENCE THEY SHARE
          </Label>
        </div>
        <div style={{ marginTop: 40, opacity: prog(f, keepsAt, 10, SOFT) }}>
          <Big size={52} color={C.mint}>
            A SUBSEQUENCE KEEPS THE ORDER
          </Big>
        </div>
        <div style={{ marginTop: 14, opacity: prog(f, skipAt, 10, SOFT) }}>
          <Label size={26} color={C.amber}>
            BUT MAY SKIP LETTERS
          </Label>
        </div>
      </Column>
      <Card x={1060} y={280} w={740} h={580} at={givenAt - 6} until={cOut} title="EXAMPLE 1">
        <div style={{ position: "absolute", left: 26, top: 62 }}>
          <Mono size={22} color={C.cyan}>
            text1 = "{EX.a}" · text2 = "{EX.b}"
          </Mono>
        </div>
      </Card>
      <WordTiles
        word={EX.a}
        w={EXT}
        at={givenAt + 2}
        until={cOut}
        fx={[{ at: lenAt + 2, idx: EX.pos, color: C.mint }]}
        dim={[{ at: skipAt, idx: EX.skipped, amount: 0.6 }]}
        marks={EX.skipped.map((k) => ({ at: skipAt + 4, idx: k, text: "SKIP", color: C.amber }))}
      />
      <WordTiles word={EX.b} w={EXB} at={givenAt + 10} until={cOut} fx={[{ at: lenAt + 2, idx: [0, 1, 2], color: C.mint }]} />
      <Links top={EXT} bot={EXB} links={EX.pos.map((p, k) => ({ a: p, b: k, at: lenAt + k * 8, until: cOut, color: C.mint, travel: true }))} />
      <Tag at={lenAt + 30} until={cOut} x={1090} y={770}>
        <Label size={24} color={C.mint}>
          a c e · LENGTH 3 ✓
        </Label>
      </Tag>
      <Tag at={keepsAt + 6} until={cOut} x={1440} y={770}>
        <span style={{ ...MONO, fontSize: 24, color: C.red }}>"aec" ✗ OUT OF ORDER</span>
      </Tag>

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
      <Column x={150} y={280} w={840} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 230, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 26, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          <div style={{ position: "absolute", left: 36, top: 88, opacity: prog(f, upAt, 10, SOFT), translate: `${(1 - prog(f, upAt, 10, SOFT)) * 14}px 0px` }}>
            <Mono size={32}>1 ≤ text1.length, text2.length ≤ 1000</Mono>
          </div>
          <div style={{ position: "absolute", left: 36, top: 152, opacity: prog(f, upAt + 14, 10, SOFT), translate: `${(1 - prog(f, upAt + 14, 10, SOFT)) * 14}px 0px` }}>
            <Mono size={28} color={C.muted}>
              lowercase English letters only
            </Mono>
          </div>
        </div>
      </Column>
      <Readout x={150} y={560} w={860} until={conOut} states={[{ at: millionAt, text: <Mono size={30}>{`n × m = ${fmtK(O.nmax)} × ${fmtK(O.nmax)} = 10${sup(6)} PAIRS`}</Mono> }]} />
      <Column x={150} y={630} w={860} at={stepAt} until={conOut}>
        <Chip text={`ONE STEP PER PAIR ≈ 10⁶ STEPS ≈ ${O.cellSec} s ✓`} color={C.mint} solid size={26} />
      </Column>
      <Column x={150} y={720} w={860} at={expAt} until={conOut}>
        <Mono size={30} color={C.red} style={{ textShadow: `0 0 ${10 + 8 * pulse(f, 30)}px ${alpha(C.red, 0.55)}` }}>
          ANYTHING EXPONENTIAL (2ⁿ) ✗
        </Mono>
      </Column>
      <Tag at={millionAt} until={conOut} x={1200} y={286}>
        <Label size={22} color={C.mint}>
          {fmtK(O.nmax)} × {fmtK(O.nmax)} PAIRS OF POSITIONS
        </Label>
      </Tag>
      <PairGrid x={1210} y={336} n={20} cell={20} gap={3} at={millionAt + 2} until={conOut} period={66} />
      <Tag at={millionAt + 16} until={conOut} x={1200} y={812}>
        <Label size={20}>ONE SQUARE = 50 × 50 PAIRS</Label>
      </Tag>

      {/* ---------------- f: step 2, brute force ---------------- */}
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
          { at: twoAt + 2, reveal: 11 },
          { at: keptAt, hl: [BRL.subsets], color: C.amber, tag: "KEEP OR SKIP EACH LETTER" },
          { at: checkAt, hl: [BRL.pointers[0], BRL.pointers[0] + 1, BRL.pointers[0] + 2, BRL.pointers[1]], color: C.amber, tag: "TWO POINTERS" },
          { at: firstAt, hl: [BRL.longest], color: C.amber, tag: "LONGEST FIRST" },
          { at: twentyAt, hl: [BRL.subsets], color: C.red, tag: "2ⁿ SUBSETS" },
          { at: oracleAt, hl: [BRL.found[0], BRL.found[1]], color: C.mint, tag: "THE ORACLE ✓" },
        ]}
      />
      <Tag at={keptAt} until={fEnd} x={1090} y={268}>
        <Label size={22} color={C.amber}>
          KEEP OR SKIP EACH LETTER OF "{EX.b}"
        </Label>
      </Tag>
      <KeepSkipTree
        s={EX.b}
        leaves={leaves}
        x={1110}
        y={330}
        w={680}
        levelH={88}
        at={keptAt + 4}
        until={fEnd}
        levelGap={12}
        leavesAt={keptAt + 40}
        scan={{ at: checkAt, order: byLen, step: 7, stopAt: firstAt + 8, stop: 0 }}
      />
      <Readout
        x={1090}
        y={666}
        w={720}
        until={fEnd}
        states={[
          { at: twoNAt, text: <Mono size={24} color={C.text}>{`2${sup(EX.b.length)} = ${2 ** EX.b.length} SUBSEQUENCES · 2ⁿ IN GENERAL`}</Mono> },
          { at: firstAt + 10, text: <Mono size={24} color={C.mint}>"ace" IS IN "abcde" → 3 ✓ (LONGEST FIRST)</Mono> },
        ]}
      />
      <LogBars
        x={1090}
        y={712}
        w={600}
        lo={0}
        hi={11}
        rowH={110}
        until={fEnd}
        bars={[
          { at: twentyAt, label: "20 LETTERS EACH", v: BR["20"].steps, color: C.amber, note: `2²⁰ × 20 ≈ ${sci(BR["20"].steps)} STEPS ≈ ${Math.round(BR["20"].sec)} s` },
          { at: thirtyAt, label: "30 LETTERS EACH", v: BR["30"].steps, color: C.red, note: `2³⁰ × 30 ≈ ${sci(BR["30"].steps)} STEPS ≈ ${O.min30} min ✗` },
        ]}
      />
      <Column x={120} y={740} w={880} at={oracleAt} until={fEnd}>
        <Chip text="✓ A PERFECT ORACLE FOR TINY STRINGS" color={C.mint} solid size={26} />
        <div style={{ marginTop: 14 }}>
          <Label size={22} color={C.muted}>
            STEP 7 WILL TEST AGAINST IT
          </Label>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — bread and beard (cp1), the prefix table               *
 * ======================================================================= */
const WB: WordGeo = { x: 300, y: 400, size: 100, gap: 14 }; // bread
const WD: WordGeo = { x: 300, y: 640, size: 100, gap: 14 }; // beard

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  /* a */
  const wordsAt = T.word("a", "Two words with the same five letters");
  const namesAt = T.word("a", "bread and beard");
  const howAt = T.word("a", "How long is their longest common subsequence?");
  /* b */
  const bAt = T.s.b;
  const beadAt = T.word("b", "Bead appears in both words, in order.");
  const fiveAt = T.word("b", "Five ignores the order.");
  const twoAt = T.word("b", "Two is only the longest run of touching letters.");
  const greedyAt = T.word("b", "And matching greedily from the left");
  const grabAt = T.word("b", "grabs the r");
  const skipsAt = T.word("b", "which skips the e and the a");
  const threeAt = T.word("b", "just three");
  const bOut = T.s.c - 6;
  /* c */
  const cAt = T.s.c;
  const flyAt = cAt + 10;
  const shrinkAt = T.word("c", "so shrink the question");
  const iAt = T.word("c", "Take the first i letters of bread");
  const jAt = T.word("c", "the first j letters of beard");
  const dpAt = T.word("c", "and call their answer D P of i, j");
  const perPairAt = T.word("c", "one cell per pair of prefixes");
  const emptyAt = T.word("c", "With the empty prefix");
  const sixAt = T.word("c", "that's six rows and six columns");
  const nothingAt = T.word("c", "An empty prefix shares nothing");
  const zerosAt = T.word("c", "so the first row and column are all zeros");
  const beadA = S.beadA as number[];
  const beadB = S.beadB as number[];
  const greedy = S.greedy as number[][];
  // the probe: (3, 2) first, then neighbouring pairs of prefixes, one cell at a time, out to the whole words
  const PROBES: Cell[] = [
    [3, 2],
    [2, 3],
    [2, 4],
    [3, 4],
    [4, 4],
    [5, 5],
  ];
  const probeAt = (k: number) => (k === 0 ? iAt : perPairAt + (k - 1) * 18);
  const probeEnd = emptyAt - 4;
  const headerFx: HeaderFx[] = PROBES.map(([i, j], k) => ({
    at: k === 0 ? iAt : probeAt(k),
    until: k + 1 < PROBES.length ? probeAt(k + 1) : probeEnd,
    rows: Array.from({ length: i }, (_, q) => q + 1),
    cols: k === 0 ? [] : Array.from({ length: j }, (_, q) => q + 1),
    color: C.amber,
  }));
  headerFx.push({ at: jAt, until: probeAt(1), cols: [1, 2], color: C.amber });
  const zVals: Record<string, ValEv[]> = {};
  for (let i = 0; i <= 5; i++) zVals[key(i, 0)] = [{ at: zerosAt + i * 4, v: 0, color: C.dim }];
  for (let j = 1; j <= 5; j++) zVals[key(0, j)] = [{ at: zerosAt + j * 4, v: 0, color: C.dim }];
  const pre = (w: string, n: number) => (n === 0 ? '""' : w.slice(0, n).split("").join(" "));
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: T.s.a, step: 3 }]} />
      {/* ---------------- a: bread and beard ---------------- */}
      <Tag at={wordsAt} until={flyAt} x={170} y={432}>
        <span style={{ ...MONO, fontSize: 24, color: C.cyan }}>text1</span>
      </Tag>
      <Tag at={wordsAt + 8} until={flyAt} x={170} y={672}>
        <span style={{ ...MONO, fontSize: 24, color: C.cyan }}>text2</span>
      </Tag>
      <WordTiles
        word={A}
        w={WB}
        at={wordsAt}
        until={flyAt}
        outDur={1}
        fx={[
          { at: beadAt, until: greedyAt - 4, idx: beadA, color: C.mint },
          { at: twoAt, until: greedyAt - 4, idx: [2, 3], color: C.amber },
          { at: greedyAt + 4, until: bOut, idx: greedy.map((p) => p[0]), color: C.amber },
        ]}
        strike={[{ at: skipsAt, until: bOut, idx: S.greedySkip as number[] }]}
      />
      <WordTiles
        word={B}
        w={WD}
        at={wordsAt + 8}
        until={flyAt}
        outDur={1}
        fx={[
          { at: beadAt, until: greedyAt - 4, idx: beadB, color: C.mint },
          { at: twoAt, until: greedyAt - 4, idx: [1, 2], color: C.amber },
          { at: greedyAt + 4, until: bOut, idx: greedy.map((p) => p[1]), color: C.amber },
        ]}
      />
      <Links
        top={WB}
        bot={WD}
        links={[
          // "the same five letters": every letter has a twin (the links cross)
          ...A.split("").map((ch, k) => ({ a: k, b: B.indexOf(ch), at: namesAt + 10 + k * 4, until: howAt, color: alpha(C.amber, 0.7), dashed: true, width: 3 }) as LinkSpec),
          // bead, in order
          ...beadA.map((p, k) => ({ a: p, b: beadB[k], at: beadAt + k * 6, until: greedyAt - 4, color: C.mint, travel: true }) as LinkSpec),
          // five would need the r too: it crosses
          { a: 1, b: 3, at: fiveAt + 4, until: twoAt, color: C.red, dashed: true, cross: fiveAt + 14 },
          // greedy from the left: b, r, d
          ...greedy.map(([p, q], k) => ({ a: p, b: q, at: k === 0 ? greedyAt + 6 : k === 1 ? grabAt : skipsAt + 26, until: bOut, color: C.amber, travel: true }) as LinkSpec),
        ]}
      />
      <Tag at={namesAt + 14} until={howAt} x={1010} y={520}>
        <Label size={22} color={C.amber}>
          THE SAME FIVE LETTERS · THE LINKS CROSS
        </Label>
      </Tag>
      <Column x={1150} y={360} w={300} at={howAt} until={T.s.b - 2}>
        <Big size={170} color={C.amber} style={{ scale: String(1 + 0.05 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Tag at={howAt + 6} until={T.s.b - 2} x={1040} y={600}>
        <Label size={26} color={C.amber}>
          HOW LONG IS THEIR LONGEST COMMON SUBSEQUENCE?
        </Label>
      </Tag>
      {/* ---------------- b: four, and the three wrong answers ---------------- */}
      <Column x={1000} y={300} w={800} at={bAt} until={bOut}>
        <Chip text={`C · ${S.lcs} ✓`} color={C.mint} solid size={30} />
      </Column>
      <Readout x={1000} y={384} w={800} until={bOut} states={[{ at: beadAt + 10, text: <Mono size={26} color={C.mint}>{`b e a d · IN ORDER IN BOTH → ${S.lcs} ✓`}</Mono> }]} />
      <Readout x={1000} y={440} w={800} until={bOut} states={[{ at: fiveAt + 8, text: <Mono size={26} color={C.red}>{`${S.shared} ✗ · THE r WOULD CROSS THE e AND a`}</Mono> }]} />
      <Readout x={1000} y={496} w={800} until={bOut} states={[{ at: twoAt + 6, text: <Mono size={26} color={C.amber}>{`${S.run} ✗ · e a: A RUN OF TOUCHING LETTERS`}</Mono> }]} />
      <Readout x={1000} y={552} w={800} until={bOut} states={[{ at: threeAt, text: <Mono size={26} color={C.amber}>{`${greedy.length} ✗ · GREEDY FROM THE LEFT: b r d`}</Mono> }]} />
      <Tag at={skipsAt + 4} until={bOut} x={tileMid(WB, 2) - 50} y={WB.y - 46}>
        <Label size={20} color={C.red}>
          NOTHING LEFT TO MATCH
        </Label>
      </Tag>

      {/* ---------------- c: the prefix table ---------------- */}
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={flyAt - 12}
        cellsAt={shrinkAt + 2}
        headersAt={flyAt}
        emptyAt={emptyAt}
        indexAt={emptyAt + 10}
        fly={{
          at: flyAt,
          dur: 32,
          rows: A.split("").map((_, k) => ({ cx: tileMid(WB, k), cy: WB.y + WB.size / 2, size: WB.size })),
          cols: B.split("").map((_, k) => ({ cx: tileMid(WD, k), cy: WD.y + WD.size / 2, size: WD.size })),
        }}
        vals={zVals}
        headerFx={[...headerFx, { at: nothingAt, until: zerosAt + 40, rows: [0], cols: [0], color: C.mint }]}
        fx={[
          { at: dpAt, until: perPairAt, cells: [[3, 2]], color: C.red, fill: 0.2, width: 4 },
          { at: nothingAt, until: zerosAt + 50, cells: [...[0, 1, 2, 3, 4, 5].map((i) => [i, 0] as Cell), ...[1, 2, 3, 4, 5].map((j) => [0, j] as Cell)], color: C.mint, fill: 0.1 },
        ]}
        cursor={PROBES.slice(1).map((c, k) => ({ at: probeAt(k + 1), cell: c }))}
        cursorUntil={probeEnd}
        cursorColor={C.red}
        cursorGlide={14}
      />
      <Tag at={shrinkAt} until={T.e.c + 20} x={120} y={290}>
        <Label size={24} color={C.red}>
          SHRINK THE QUESTION: TAKE PREFIXES
        </Label>
      </Tag>
      <Readout
        x={120}
        y={350}
        w={880}
        until={T.e.c + 20}
        dur={6}
        dy={8}
        states={PROBES.map(([i], k) => ({ at: probeAt(k), text: <Mono size={30}>{`text1[:${i}] = ${pre(A, i)}`}</Mono> }))}
      />
      <Readout
        x={120}
        y={404}
        w={880}
        until={T.e.c + 20}
        dur={6}
        dy={8}
        states={PROBES.map(([, j], k) => ({ at: k === 0 ? jAt : probeAt(k), text: <Mono size={30}>{`text2[:${j}] = ${pre(B, j)}`}</Mono> }))}
      />
      <Column x={120} y={490} w={900} at={dpAt} until={T.e.c + 20}>
        <Code size={28} color={C.cyan}>
          dp[i][j] = LCS(text1[:i], text2[:j])
        </Code>
      </Column>
      <Tag at={perPairAt} until={T.e.c + 20} x={120} y={596}>
        <Big size={46} color={C.text}>
          ONE CELL PER PAIR OF PREFIXES
        </Big>
      </Tag>
      <Tag at={sixAt} until={T.e.c + 20} x={120} y={676}>
        <Mono size={28}>(n + 1) × (m + 1) = 6 × 6 CELLS</Mono>
      </Tag>
      <Tag at={emptyAt + 6} until={T.e.c + 20} x={120} y={736}>
        <Label size={22}>"" = THE EMPTY PREFIX (i = 0 OR j = 0)</Label>
      </Tag>
      <Tag at={nothingAt + 4} until={T.e.c + 20} x={120} y={800}>
        <Label size={24} color={C.mint}>
          SHARES NOTHING → ROW 0 AND COLUMN 0 ARE 0
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · THE LAST LETTERS — the rule on two cells, the fill, the walk back   *
 * ======================================================================= */
const L1T: WordGeo = { x: 150, y: 330, size: 76, gap: 12 };
const L1B: WordGeo = { x: 150, y: 456, size: 76, gap: 12 };
const L2T: WordGeo = { x: 150, y: 612, size: 76, gap: 12 };
const L2B: WordGeo = { x: 150, y: 738, size: 76, gap: 12 };
const FILL_STEP = 11;

/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const R = N.reduce;
  const LM = R.lens.match;
  const LX = R.lens.miss;
  /* a: the rule on two cells */
  const cmpAt = T.word("a", "Compare the last letters of the two prefixes.");
  const bothAt = T.word("a", "Here, both end in e");
  const pairAt = T.word("a", "pair them up");
  const addAt = T.word("a", "and add one to the answer without them");
  const diagAt = T.word("a", "That's the cell diagonally up and to the left.");
  const differAt = T.word("a", "Here, the last letters differ");
  const goAt = T.word("a", "so one of them must go");
  const dropAt = T.word("a", "Drop either one");
  const betterAt = T.word("a", "and keep the better");
  const aboveAt = T.word("a", "that's the cell above, or the cell to the left.");
  const aOut = T.s.b - 2;
  /* b: the fill */
  const fillAt = T.s.b + 24;
  const doneAt = T.word("b", "Every cell reads only cells that are already done");
  const cornerAt = T.word("b", "The bottom-right corner holds the answer");
  const cellAt = (k: number) => fillAt + k * FILL_STEP;
  /* c: the walk back */
  const walkAt = T.word("c", "walk back from the corner");
  const matchedAt = T.word("c", "Every diagonal step is a matched letter.");
  const beadAt = T.word("c", "and you get bead");
  const PATH = R.path as { from: number[]; to: number[]; k: string }[];
  const stepAt = (k: number) => walkAt + 6 + k * 16;
  const end = T.dur;
  // the fill: values, read pulses, the winning arrows, the cursor
  const vals: Record<string, ValEv[]> = zeroVals(0);
  const pulses: CellPulse[] = [];
  const arrows: CellArrow[] = [];
  const fx: CellFx[] = [];
  const cursor: { at: number; cell: Cell }[] = [];
  const ticker: { at: number; text: React.ReactNode }[] = [];
  FILL.forEach((c, k) => {
    const t = cellAt(k);
    vals[key(c.i, c.j)] = [{ at: t + 2, v: c.v, color: c.k === "match" ? C.mint : C.text }];
    pulses.push({ at: t - 4, cells: readsOf(c), color: c.k === "match" ? C.mint : C.amber, dur: 8 });
    for (const w of winnersOf(c)) arrows.push({ from: w, to: [c.i, c.j], at: t - 2, until: t + 26, color: c.k === "match" ? C.mint : C.amber, width: 4 });
    cursor.push({ at: t - 3, cell: [c.i, c.j] });
    if (c.k === "match") fx.push({ at: t + 2, until: walkAt, cells: [[c.i, c.j]], color: C.mint, fill: 0.12 });
    const up = DP[c.i - 1][c.j];
    const left = DP[c.i][c.j - 1];
    const diag = DP[c.i - 1][c.j - 1];
    if (c.k === "match")
      ticker.push({
      at: t - 2,
      text:
        c.k === "match" ? (
          <Mono size={28} color={C.mint}>{`(${c.i}, ${c.j})  ${A[c.i - 1]} = ${B[c.j - 1]}  →  ↖ ${diag} + 1 = ${c.v}`}</Mono>
        ) : (
          <Mono size={28} color={C.amber}>{`(${c.i}, ${c.j})  ${A[c.i - 1]} ≠ ${B[c.j - 1]}  →  max(↑ ${up}, ← ${left}) = ${c.v}`}</Mono>
        ),
    });
  });
  const lastFill = cellAt(FILL.length - 1);
  // a: the two lens cells outline in the (still empty) table
  const aFx: CellFx[] = [
    { at: bothAt, until: differAt, cells: [[LM.cell[0], LM.cell[1]]], color: C.red, width: 4 },
    { at: diagAt, until: differAt, cells: [[LM.diag[0], LM.diag[1]]], color: C.mint, width: 4 },
    { at: differAt, until: aOut, cells: [[LX.cell[0], LX.cell[1]]], color: C.red, width: 4 },
    { at: aboveAt, until: aOut, cells: [[LX.up[0], LX.up[1]], [LX.left[0], LX.left[1]]], color: C.amber, width: 4 },
  ];
  const aArrows: CellArrow[] = [
    { from: [LM.diag[0], LM.diag[1]], to: [LM.cell[0], LM.cell[1]], at: diagAt + 4, until: differAt, color: C.mint, width: 6, travel: true },
    { from: [LX.up[0], LX.up[1]], to: [LX.cell[0], LX.cell[1]], at: aboveAt + 4, until: aOut, color: C.amber, width: 6, travel: true },
    { from: [LX.left[0], LX.left[1]], to: [LX.cell[0], LX.cell[1]], at: aboveAt + 14, until: aOut, color: C.amber, width: 6, travel: true },
  ];
  const aHeads: HeaderFx[] = [
    { at: bothAt, until: differAt, rows: [1, 2, 3], cols: [1, 2], color: C.amber },
    { at: differAt, until: aOut, rows: [1, 2, 3], cols: [1, 2, 3], color: C.amber },
  ];
  // c: the walk back (arrows point to the cell we step back to)
  const walkArrows: CellArrow[] = PATH.map((p, k) => ({ from: [p.from[0], p.from[1]], to: [p.to[0], p.to[1]], at: stepAt(k), color: p.k === "diag" ? C.mint : C.amber, width: 6, travel: true }));
  const diagCells = PATH.filter((p) => p.k === "diag").map((p) => [p.from[0], p.from[1]] as Cell);
  const collected: string[] = [];
  const collect = PATH.map((p, k) => ({ p, k }))
    .filter(({ p }) => p.k === "diag")
    .map(({ p, k }) => {
      collected.push(A[p.from[0] - 1]);
      return { at: stepAt(k) + 6, text: <Mono size={30} color={C.mint}>{`COLLECTED: ${collected.join(", ")}`}</Mono> };
    });
  return (
    <>
      <LoopRing visited={[1, 2, 3]} keys={[{ at: T.s.a, step: 4 }]} />
      <DPTable
        g={TG}
        rowLabels={ROWS}
        colLabels={COLS}
        at={2}
        headersAt={0}
        emptyAt={0}
        indexAt={0}
        stagger={0}
        vals={vals}
        pulses={pulses}
        arrows={[...aArrows, ...arrows, { from: [4, 4], to: [5, 5], at: lastFill + 20, until: walkAt - 4, color: C.mint, width: 5, travel: true }, ...walkArrows]}
        fx={[
          ...aFx,
          ...fx,
          { at: cornerAt, cells: [[5, 5]], color: C.mint, fill: 0.22, width: 6 },
          { at: matchedAt, cells: diagCells, color: C.mint, fill: 0.28, width: 6 },
        ]}
        headerFx={[...aHeads, { at: matchedAt, rows: diagCells.map((c) => c[0]), cols: diagCells.map((c) => c[1]), color: C.mint }]}
        cursor={[...cursor, { at: walkAt, cell: [5, 5] }, ...PATH.map((p, k) => ({ at: stepAt(k) + 4, cell: [p.to[0], p.to[1]] as Cell }))]}
        cursorUntil={end}
        cursorColor={C.red}
      />

      {/* while the first lens is explained, a sheen keeps crossing the table it refers to */}
      <Sheen x={TG.x - 110} y={TG.y - 100} w={6 * (TG.cell + TG.gap) + 120} h={6 * (TG.cell + TG.gap) + 110} at={bothAt} until={differAt + 10} period={70} band={210} peak={0.13} />
      {/* ---------------- a: the two lens cells ---------------- */}
      <Tag at={cmpAt} until={aOut} x={120} y={268}>
        <Label size={24} color={C.red}>
          TWO CELLS, BY HAND
        </Label>
      </Tag>
      <WordTiles word={LM.a} w={L1T} at={bothAt - 8} until={aOut} fx={[{ at: bothAt + 2, idx: [LM.a.length - 1], color: C.mint }]} dim={[{ at: addAt, idx: [LM.a.length - 1], amount: 0.55 }]} />
      <WordTiles word={LM.b} w={L1B} at={bothAt - 4} until={aOut} fx={[{ at: bothAt + 2, idx: [LM.b.length - 1], color: C.mint }]} dim={[{ at: addAt, idx: [LM.b.length - 1], amount: 0.55 }]} />
      <Links top={L1T} bot={L1B} links={[{ a: LM.a.length - 1, b: LM.b.length - 1, at: pairAt, until: aOut, color: C.mint, travel: true }]} />
      <Readout x={480} y={344} w={600} until={aOut} states={[{ at: bothAt + 8, text: <Mono size={26} color={C.mint}>e = e ✓ · PAIR THEM</Mono> }]} />
      <Readout x={480} y={400} w={600} until={aOut} states={[{ at: addAt + 4, text: <Mono size={26}>{`1 + LCS(b r, b) = 1 + ${LM.inner} = ${LM.val}`}</Mono> }]} />
      <Readout x={480} y={456} w={600} until={aOut} states={[{ at: diagAt, text: <Label size={24} color={C.mint}>↖ THE DIAGONAL CELL</Label> }]} />
      <WordTiles
        word={LX.a}
        w={L2T}
        at={differAt - 8}
        until={aOut}
        fx={[{ at: differAt + 2, idx: [LX.a.length - 1], color: C.red }]}
        dim={[{ at: dropAt, until: dropAt + 26, idx: [LX.a.length - 1], amount: 0.7 }]}
      />
      <WordTiles
        word={LX.b}
        w={L2B}
        at={differAt - 4}
        until={aOut}
        fx={[{ at: differAt + 2, idx: [LX.b.length - 1], color: C.red }]}
        dim={[{ at: dropAt + 26, until: betterAt + 4, idx: [LX.b.length - 1], amount: 0.7 }]}
      />
      <Readout x={480} y={626} w={600} until={aOut} states={[{ at: differAt + 8, text: <Mono size={26} color={C.red}>{`e ≠ a · ONE OF THEM MUST GO`}</Mono> }]} />
      <Readout x={480} y={682} w={600} until={aOut} states={[{ at: dropAt, text: <Mono size={26} color={C.amber}>{`DROP e: b r · b e a = ${LX.upv}  ↑`}</Mono> }]} />
      <Readout x={480} y={738} w={600} until={aOut} states={[{ at: dropAt + 26, text: <Mono size={26} color={C.amber}>{`DROP a: b r e · b e = ${LX.leftv}  ←`}</Mono> }]} />
      <Readout x={480} y={794} w={600} until={aOut} states={[{ at: betterAt, text: <Mono size={28} color={C.mint}>{`max(${LX.upv}, ${LX.leftv}) = ${LX.val} ✓`}</Mono> }]} />
      <Tag at={goAt} until={dropAt} x={480} y={682}>
        <Label size={22} color={C.muted}>
          THEY CAN&apos;T BOTH BE PAIRED…
        </Label>
      </Tag>

      {/* ---------------- b: fill the table ---------------- */}
      <Card x={120} y={286} w={900} h={210} at={T.s.b} until={walkAt - 6} title="THE RULE · EVERY CELL">
        <div style={{ position: "absolute", left: 30, top: 70 }}>
          {(() => {
            // each rule line flashes when a cell of its kind is computed
            let mFlash = 0;
            let xFlash = 0;
            FILL.forEach((c, k) => {
              const t = cellAt(k);
              const w8 = prog(f, t - 3, 6, EASE_IN_OUT) * (1 - prog(f, t + 6, 8, EASE_IN_OUT));
              if (c.k === "match") mFlash = Math.max(mFlash, w8);
              else xFlash = Math.max(xFlash, w8);
            });
            return (
              <>
                <div style={{ ...HEAD, fontSize: 32, letterSpacing: 3, color: C.mint, textShadow: mFlash > 0 ? `0 0 ${16 * mFlash}px ${alpha(C.mint, 0.8)}` : undefined }}>LAST LETTERS MATCH → ↖ + 1</div>
                <div style={{ marginTop: 18, ...HEAD, fontSize: 32, letterSpacing: 3, color: C.amber, textShadow: xFlash > 0 ? `0 0 ${16 * xFlash}px ${alpha(C.amber, 0.8)}` : undefined }}>THEY DIFFER → max(↑, ←)</div>
              </>
            );
          })()}
        </div>
      </Card>
      <Readout x={120} y={540} w={900} until={walkAt - 6} dur={8} dy={10} states={ticker} />
      <Tag at={doneAt} until={walkAt - 6} x={120} y={620}>
        <Label size={22}>EACH CELL READS ↖ ↑ ← · ALL ALREADY FILLED</Label>
      </Tag>
      <Tag at={Math.max(cornerAt, lastFill + 8)} until={walkAt - 6} x={120} y={700}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Big size={64} color={C.mint}>
            dp[5][5] = {DP[5][5]} ✓
          </Big>
          <Chip text="= C" color={C.mint} size={26} />
        </div>
      </Tag>

      {/* ---------------- c: walk back from the corner ---------------- */}
      <Tag at={walkAt} until={end} x={120} y={290}>
        <Label size={24} color={C.red}>
          READ THE ANSWER OFF THE TABLE
        </Label>
      </Tag>
      <Tag at={walkAt + 8} until={end} x={120} y={344}>
        <Label size={22}>
          <span style={{ color: C.mint }}>↖ = A MATCHED LETTER</span> · <span style={{ color: C.amber }}>↑ ← = A DROPPED LETTER</span>
        </Label>
      </Tag>
      <Readout x={120} y={420} w={900} until={end} states={collect} />
      <WordTiles word={R.letters.slice().reverse().join("")} w={{ x: 150, y: 560, size: 112, gap: 16 }} at={beadAt} until={end} fx={[{ at: beadAt + 6, idx: [0, 1, 2, 3], color: C.mint }]} />
      <Tag at={beadAt + 12} until={end} x={150} y={712}>
        <Label size={24} color={C.mint}>
          READ BACKWARDS: BEAD ✓
        </Label>
      </Tag>
    </>
  );
};
/* @end */

export const EP16_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  prove: Prove,
  template: Template,
  stress: Stress,
  outro: Outro,
};

// helpers kept for the other scene files
void MATCH_CELLS;
void FONT;
