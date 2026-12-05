import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, Big, Check, FULL, glide, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { cellC, HeapView, HKey, HStep, keysFrom, Pill, RowGeo, slotXY, TreeGeo } from "./heap";
// every number, heap, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const SUPS: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => SUPS[c])
    .join("");
/** 2.085e9 -> "2.1·10⁹" */
const sci = (x: number, digits = 1) => {
  const e = Math.floor(Math.log10(x));
  return `${(x / 10 ** e).toFixed(digits)}·10${sup(e)}`;
};
const steps = (s: unknown) => s as HStep[];

/** a readout line that cross-fades between states */
const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; until?: number; dur?: number }> = ({ x, y, w, states, until, dur = 10 }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <Morph dur={dur} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w }}>{s.text}</div> }))]} />
    </div>
  );
};
const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 34, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
/** a block that eases in and out */
const Column: React.FC<{ x: number; y: number; w: number; at: number; until?: number; children: React.ReactNode }> = ({ x, y, w, at, until, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>{children}</div>;
};
const Code: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.cyan, size = 30, style }) => (
  <div style={{ ...MONO, fontSize: size, color, padding: "10px 16px 8px", background: alpha("#081017", 0.94), border: `2px solid ${alpha(color, 0.7)}`, clipPath: cut(10), display: "inline-block", ...style }}>{children}</div>
);
/** a number tile (positioned by its centre) */
const NumTile: React.FC<{ x: number; y: number; w?: number; h?: number; v: React.ReactNode; color?: string; on?: number; o?: number; size?: number; dashed?: boolean; style?: React.CSSProperties }> = ({
  x,
  y,
  w = 96,
  h = 80,
  v,
  color = C.cyan,
  on = 0,
  o = 1,
  size,
  dashed,
  style,
}) => (
  <div style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, opacity: o, ...style }}>
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
        border: `3px ${dashed ? "dashed" : "solid"} ${mixCss(C.line, color, on)}`,
        boxShadow: on > 0 ? `0 0 ${22 * on}px ${alpha(color, 0.35 * on)}` : undefined,
        clipPath: cut(10),
        boxSizing: "border-box",
      }}
    />
    {on > 0 ? <div style={{ position: "absolute", inset: 3, background: alpha(color, 0.16 * on), clipPath: cut(9) }} /> : null}
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 5, fontFamily: FONT.display, fontSize: size ?? Math.round(h * 0.62), lineHeight: 1, color: mixCss(C.text, color, on * 0.3) }}>{v}</div>
  </div>
);
/** a light panel with a title */
const Card: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; title?: React.ReactNode; color?: string; children?: React.ReactNode }> = ({ x, y, w, h, at, until, title, color = C.line, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${color}`, clipPath: cut(20), boxSizing: "border-box" }} />
      {title ? <div style={{ position: "absolute", left: 28, top: 22, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      {children}
    </div>
  );
};
/** a numbered line that lights up when spoken (dim before, bright after) */
const RuleLine: React.FC<{ at: number; n: string; children: React.ReactNode; color?: string; litUntil?: number }> = ({ at, n, children, color = C.red, litUntil }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 12, SOFT);
  const lit = t * (litUntil !== undefined ? 1 - 0.6 * prog(f, litUntil, 12, EASE_IN_OUT) : 1);
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 16, opacity: 0.35 + 0.65 * t, translate: `${(1 - t) * 14}px 0px` }}>
      <span style={{ fontFamily: FONT.display, fontSize: 34, color: mixCss(C.dim, color, lit), lineHeight: 1 }}>{n}</span>
      <span style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 30, lineHeight: 1.25, color: mixCss(C.muted, C.text, lit) }}>{children}</span>
    </div>
  );
};

/** dots that travel between tree slots (a parent compared with its child) */
const EdgeDots: React.FC<{ geo: TreeGeo; dots: { from: number; to: number; at: number; color: string; dur?: number }[] }> = ({ geo, dots }) => {
  const f = useCurrentFrame();
  return (
    <>
      {dots.map((d, k) => {
        const dur = d.dur ?? 16;
        if (f < d.at || f > d.at + dur + 2) return null;
        const t = prog(f, d.at, dur, EASE_IN_OUT);
        const a = slotXY(geo, d.from);
        const b = slotXY(geo, d.to);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const ux = (b.x - a.x) / len;
        const uy = (b.y - a.y) / len;
        // rim to rim, so the dot never covers a value
        const x = mix(a.x + ux * geo.r, b.x - ux * geo.r, t);
        const y = mix(a.y + uy * geo.r, b.y - uy * geo.r, t);
        const o = Math.min(prog(f, d.at, 4, SOFT), 1 - prog(f, d.at + dur - 3, 5, EASE_IN_OUT));
        return <div key={k} style={{ position: "absolute", left: x - 9, top: y - 9, width: 18, height: 18, borderRadius: "50%", background: d.color, opacity: o, boxShadow: `0 0 14px ${alpha(d.color, 0.9)}` }} />;
      })}
    </>
  );
};

/* ======================================================================= *
 * 01 · THE PROBLEM — sorting once vs a stream; LC 703; steps 1 and 2       *
 * ======================================================================= */
const STREAM = [3, 5, 10, 9, 4, 7, 1, 6, 8, 2, 9, 5];
const LOG_LO = -2;
const LOG_HI = 3;
/** a bar on a log-seconds axis: 10^-2 s .. 10^3 s */
const logW = (sec: number, W: number) => (Math.max(LOG_LO, Math.min(LOG_HI, Math.log10(sec))) - LOG_LO) / (LOG_HI - LOG_LO) * W;

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p703 = PROBLEMS[703];
  /* b · sort once, then a stream */
  const listAt = T.s.b;
  const sortAt = T.word("b", "Sorting finds the third largest");
  const easyAt = T.word("b", "Easy.");
  const butAt = T.word("b", "But what if the numbers never stop coming?");
  const neverAt = T.word("b", "never stop coming");
  const bOut = T.s.c - 4;
  /* c · the problem */
  const lcAt = T.s.c;
  const youAt = T.word("c", "You get k, and some starting numbers");
  const arriveAt = T.word("c", "Then numbers arrive, one at a time");
  const afterAt = T.word("c", "After each one, return the kth largest so far");
  const cOut = T.s.d - 4;
  /* e · constraints */
  const conAt = T.s.e + 6;
  const startAt = T.word("e", "Up to ten thousand starting numbers");
  const addsAt = T.word("e", "then up to ten thousand adds");
  const resortAt = T.word("e", "Re-sort after every add?");
  const billionAt = T.word("e", "That's about two billion steps.");
  const minutesAt = T.word("e", "Over three minutes");
  const passAt = T.word("e", "Even one pass over all the numbers");
  const slowAt = T.word("e", "is too slow");
  const budgetAt = T.word("e", "The budget: about log n per add.");
  const conOut = T.s.f - 2;
  /* f · brute force */
  const twoAt = T.s.f;
  const appendAt = T.word("f", "Append each new number");
  const sortEvAt = T.word("f", "sort everything");
  const countAt = T.word("f", "and count k from the top");
  const tooSlowAt = T.word("f", "Too slow");
  const rightAt = T.word("f", "but obviously right");
  const oracleAt = T.word("f", "Keep it as your oracle");
  // the cold-open list: 4 5 8 2 -> sorted 8 5 4 2
  const LIST = O.nums;
  const RANKED = O.ranked0;
  const LG = { x: 230, y: 470, w: 124, h: 124, gap: 22 };
  const sortT = prog(f, sortAt + 2, 18, EASE_IN_OUT);
  const thirdOn = prog(f, sortAt + 26, 10, SOFT);
  // the stream: one number every 16 frames, sliding left into the "?" box
  const SPAWN = butAt + 2;
  const BOX_X = 1120;
  const brute = [...LIST, O.adds[0]];
  const bruteSorted = [...brute].sort((a, b) => b - a);
  const W_BAR = 560;
  const limitX = logW(1, W_BAR);
  const bars = [
    { at: billionAt, label: "RE-SORT EVERY ADD", steps: O.resort, sec: O.resortSec, ok: false, secAt: minutesAt },
    { at: passAt, label: "ONE PASS PER ADD", steps: O.onepass, sec: O.onepassSec, ok: false, secAt: slowAt },
    { at: budgetAt, label: "≈ log n PER ADD", steps: O.budgetSteps, sec: O.budgetSteps / 1e7, ok: true, secAt: budgetAt + 10 },
  ];
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: sort once ... but a stream ---------------- */}
      {f >= listAt && f < bOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, listAt, bOut, 12, 10) }}>
          <div style={{ position: "absolute", left: LG.x, top: 360, ...HEAD, fontSize: 24, letterSpacing: 4, color: C.muted, opacity: prog(f, listAt, 10, SOFT) }}>
            A LIST <span style={{ color: C.dim }}>·</span> <span style={{ color: mixCss(C.muted, C.mint, sortT) }}>{sortT > 0.5 ? "SORTED, LARGEST FIRST" : ""}</span>
          </div>
          {LIST.map((v, i) => {
            const j = RANKED.indexOf(v);
            const x = mix(LG.x + i * (LG.w + LG.gap), LG.x + j * (LG.w + LG.gap), sortT) + LG.w / 2;
            const t = prog(f, listAt + 4 + i * 4, 12, SOFT);
            const isThird = j === O.k - 1;
            const lift = Math.sin(Math.PI * sortT) * (i % 2 ? -26 : 26);
            return <NumTile key={i} x={x} y={LG.y + LG.h / 2 + lift} w={LG.w} h={LG.h} v={v} color={C.mint} on={isThird ? thirdOn : 0} o={t} />;
          })}
          {RANKED.map((_, j) => (
            <div key={j} style={{ position: "absolute", left: LG.x + j * (LG.w + LG.gap), width: LG.w, top: LG.y + LG.h + 14, textAlign: "center", ...MONO, fontSize: 24, color: j === O.k - 1 ? C.mint : C.dim, opacity: prog(f, sortAt + 20 + j * 3, 10, SOFT) }}>
              #{j + 1}
            </div>
          ))}
          <Tag at={sortAt + 32} until={bOut} x={LG.x} y={LG.y + LG.h + 66}>
            <Chip text={`3RD LARGEST = ${RANKED[O.k - 1]}`} color={C.mint} size={26} />
          </Tag>
          <Tag at={easyAt} until={bOut} x={LG.x} y={LG.y + LG.h + 132}>
            <Label size={24} color={C.text}>
              SORT ONCE <span style={{ color: C.mint }}>· DONE ✓</span>
            </Label>
          </Tag>
          {/* the stream */}
          {f >= SPAWN ? (
            <>
              <div style={{ position: "absolute", left: BOX_X + 150, top: 452, ...HEAD, fontSize: 24, letterSpacing: 6, color: C.amber, opacity: prog(f, neverAt, 12, SOFT) }}>THE STREAM →  NEVER STOPS</div>
              <div style={{ position: "absolute", left: BOX_X, top: 586, width: 1810 - BOX_X, height: 4, background: `linear-gradient(90deg, ${alpha(C.amber, 0.5)}, ${alpha(C.amber, 0.05)})`, opacity: prog(f, SPAWN, 10, SOFT) }} />
              {STREAM.map((v, k) => {
                const s0 = SPAWN + k * 22;
                if (f < s0) return null;
                const x = 1850 - (f - s0) * 6;
                const o = prog(f, s0, 8, SOFT) * Math.min(1, Math.max(0, (x - BOX_X - 60) / 70));
                if (o <= 0) return null;
                return <NumTile key={k} x={x} y={532} w={86} h={86} v={v} color={C.amber} on={0.4} o={o} />;
              })}
              <div style={{ position: "absolute", left: BOX_X - 200, top: 470, width: 200, height: 140, border: `3px dashed ${alpha(C.amber, 0.8)}`, clipPath: cut(16), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: prog(f, SPAWN + 6, 12, SOFT), boxSizing: "border-box" }}>
                <div style={{ fontFamily: FONT.display, fontSize: 64, color: C.amber, lineHeight: 1, scale: String(1 + 0.08 * pulse(f, 24)) }}>?</div>
                <div style={{ ...HEAD, fontSize: 18, letterSpacing: 3, color: C.muted }}>3RD LARGEST NOW</div>
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {/* ---------------- c: LC 703 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={170} y={280}>
        <div style={{ width: 880 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p703.id} · ${p703.title.toUpperCase()}`} color={C.red} size={26} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p703.difficulty.toUpperCase()} · ≈${p703.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={170} y={470} w={860} at={youAt} until={cOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Code size={30}>KthLargest(k, nums)</Code>
          <Body size={30} color={C.muted}>
            k, and the starting numbers
          </Body>
        </div>
      </Column>
      <Column x={170} y={570} w={860} at={arriveAt} until={cOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Code size={30}>add(val)</Code>
          <Body size={30} color={C.muted}>
            one number arrives
          </Body>
        </div>
      </Column>
      <Column x={170} y={670} w={860} at={afterAt} until={cOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Big size={64} color={C.amber}>
            →
          </Big>
          <Body size={34} color={C.amber}>
            the kth largest so far
          </Body>
        </div>
      </Column>
      <Column x={1120} y={300} w={680} at={youAt + 6} until={cOut}>
        <Label size={22}>LEETCODE'S EXAMPLE · k = {O.k}</Label>
      </Column>
      {O.nums.map((v, i) => (
        <Tag key={`n${i}`} at={youAt + 12 + i * 4} until={cOut} x={1120 + i * 92} y={350}>
          <div style={{ position: "relative", width: 80, height: 72 }}>
            <NumTile x={40} y={36} w={80} h={72} v={v} color={C.cyan} on={0.6} />
          </div>
        </Tag>
      ))}
      <Tag at={youAt + 30} until={cOut} x={1500} y={372}>
        <Label size={20}>START</Label>
      </Tag>
      {O.adds.map((v, k) => (
        <Tag key={`a${k}`} at={arriveAt + 6 + k * 7} until={cOut} x={1120} y={460 + k * 82}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Code size={28} color={C.text} style={{ width: 210 }}>
              add({v})
            </Code>
            <span style={{ fontFamily: FONT.display, fontSize: 48, color: C.muted, lineHeight: 1 }}>→</span>
            <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.amber, opacity: 0.5 + 0.5 * prog(f, afterAt, 10, SOFT), scale: String(1 + 0.1 * pulse(f, 30) * prog(f, afterAt, 10, SOFT)) }}>?</span>
          </div>
        </Tag>
      ))}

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
      <Column x={170} y={292} w={820} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 262, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          {[
            { at: startAt, t: `0 ≤ nums.length ≤ 10${sup(4)}` },
            { at: addsAt, t: `≤ 10${sup(4)} calls to add` },
            { at: addsAt + 26, t: `−10${sup(4)} ≤ nums[i], val ≤ 10${sup(4)}` },
          ].map((l, k) => (
            <div key={k} style={{ position: "absolute", left: 36, top: 84 + k * 56, ...MONO, fontSize: 32, color: k === 2 ? C.muted : C.text, opacity: prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 20}px 0px` }}>
              {l.t}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 34, opacity: prog(f, startAt, 12, SOFT) }}>
          <Body size={30} color={C.muted}>
            n = the numbers so far: up to{" "}
            <span style={{ ...MONO, color: C.text }}>{fmtK(Math.round(O.nmax * prog(f, startAt + 4, 26, EASE_IN_OUT) + O.calls * prog(f, addsAt + 4, 26, EASE_IN_OUT)))}</span>
          </Body>
        </div>
        <div style={{ marginTop: 40, opacity: prog(f, budgetAt, 12, SOFT), translate: `${(1 - prog(f, budgetAt, 12, SOFT)) * 18}px 0px` }}>
          <Label size={24} color={C.mint}>
            THE BUDGET
          </Label>
          <div style={{ marginTop: 12 }}>
            <Chip text="≈ O(log n) PER ADD" color={C.mint} solid size={40} />
          </div>
        </div>
      </Column>
      {/* the adds keep coming: a conveyor into add(), all through the constraints */}
      {f >= addsAt && f < conOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, addsAt, conOut, 12, 10) }}>
          <div style={{ position: "absolute", left: 170, top: 806, ...HEAD, fontSize: 20, letterSpacing: 4, color: C.amber }}>UP TO 10⁴ ADDS, ONE AT A TIME</div>
          <div style={{ position: "absolute", left: 290, top: 900, width: 700, height: 3, background: `linear-gradient(90deg, ${alpha(C.amber, 0.5)}, ${alpha(C.amber, 0.04)})` }} />
          {Array.from({ length: 40 }, (_, k) => {
            const s0 = addsAt + 4 + k * 18;
            if (f < s0) return null;
            const x = 990 - (f - s0) * 5;
            const o = prog(f, s0, 8, SOFT) * Math.min(1, Math.max(0, (x - 300) / 60));
            if (o <= 0) return null;
            return <NumTile key={k} x={x} y={866} w={56} h={56} v={STREAM[k % STREAM.length]} color={C.amber} on={0.35} o={o} size={30} />;
          })}
          <div style={{ position: "absolute", left: 170, top: 842, width: 110, height: 52, ...MONO, fontSize: 24, color: C.amber, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${alpha(C.amber, 0.7)}`, clipPath: cut(8), boxSizing: "border-box" }}>add()</div>
        </div>
      ) : null}
      <Column x={1080} y={292} w={730} at={resortAt} until={conOut}>
        <Label size={22}>TIME AT 10⁷ STEPS A SECOND · LOG SCALE</Label>
      </Column>
      {f >= resortAt && f < conOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, resortAt, conOut, 12, 10) }}>
          {/* the 1-second line: only through the bars, never through a label */}
          <div style={{ position: "absolute", left: 1080 + limitX, top: 340, translate: "-50% 0px", ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted, opacity: prog(f, billionAt - 4, 12, SOFT) }}>≈ 1 s LIMIT</div>
          {bars.map((b, k) => (
            <div key={`lim${k}`} style={{ position: "absolute", left: 1080 + limitX - 1, top: 372 + k * 138 + 28, width: 3, height: 46, background: alpha(C.text, 0.5), opacity: prog(f, b.at - 4, 12, SOFT) }} />
          ))}
          {bars.map((b, k) => {
            const t = prog(f, b.at, 20, EASE_IN_OUT);
            const w = logW(b.sec, W_BAR) * t;
            const col = b.ok ? C.mint : C.red;
            const y = 372 + k * 138;
            return (
              <div key={k} style={{ position: "absolute", left: 1080, top: y, opacity: prog(f, b.at - 4, 10, SOFT) }}>
                <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: col }}>{b.label}</div>
                <div style={{ position: "absolute", left: 0, top: 36, width: Math.max(4, w), height: 30, background: `linear-gradient(90deg, ${alpha(col, 0.35)}, ${alpha(col, 0.9)})`, boxShadow: `0 0 16px ${alpha(col, 0.35)}`, clipPath: cut(6) }} />
                <div style={{ position: "absolute", left: 0, top: 76, whiteSpace: "nowrap", ...MONO, fontSize: 24, color: C.text }}>
                  {b.ok ? sci(b.steps, 0) : sci(b.steps)} steps
                  <span style={{ color: col, opacity: prog(f, b.secAt, 10, SOFT) }}>
                    {"  ·  "}
                    {b.sec >= 1 ? `≈ ${Math.round(b.sec)} s` : `≈ ${b.sec.toFixed(2)} s`} {b.ok ? "✓" : "✗"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.brute.w}
        fontSize={N.widths.brute.fs}
        title="brute.py"
        code={O.bruteCode}
        appearAt={twoAt + 4}
        keys={[
          { at: twoAt + 4, reveal: 8 },
          { at: appendAt, hl: [6], color: C.amber, tag: "APPEND" },
          { at: sortEvAt, hl: [7], color: C.red, tag: "SORT EVERYTHING" },
          { at: countAt, hl: [8], color: C.amber, tag: "k FROM THE TOP" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7, 8], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Tag at={appendAt - 4} x={1060} y={268}>
        <span style={{ ...MONO, fontSize: 28, color: C.muted }}>
          &gt;&gt;&gt; add(<span style={{ color: C.amber }}>{O.adds[0]}</span>) <span style={{ color: C.dim }}># k = {O.k}</span>
        </span>
      </Tag>
      {brute.map((v, i) => {
        const at = i < LIST.length ? appendAt - 2 + i * 2 : appendAt + 12;
        const t = prog(f, at, 10, SOFT);
        if (t <= 0) return null;
        const isNew = i === LIST.length;
        return <NumTile key={`b${i}`} x={1100 + i * 92} y={352} w={80} h={72} v={v} color={isNew ? C.amber : C.cyan} on={isNew ? 0.8 : 0.35} o={t} style={{ translate: `0px ${(1 - t) * -16}px` }} />;
      })}
      <Tag at={sortEvAt} x={1060} y={420}>
        <Label size={22}>SORTED, LARGEST FIRST</Label>
      </Tag>
      {bruteSorted.map((v, j) => {
        const t = prog(f, sortEvAt + 4 + j * 3, 10, SOFT);
        if (t <= 0) return null;
        const hit = j === O.k - 1;
        const on = hit ? prog(f, countAt + 8, 10, SOFT) : 0;
        return (
          <React.Fragment key={`s${j}`}>
            <NumTile x={1100 + j * 92} y={500} w={80} h={72} v={v} color={C.mint} on={on} o={t} />
            <div style={{ position: "absolute", left: 1060 + j * 92, width: 80, top: 546, textAlign: "center", ...MONO, fontSize: 22, color: hit ? mixCss(C.dim, C.mint, on) : C.dim, opacity: prog(f, countAt + j * 4, 8, SOFT) }}>#{j + 1}</div>
          </React.Fragment>
        );
      })}
      <Tag at={countAt + 16} x={1060} y={600}>
        <span style={{ ...MONO, fontSize: 28, color: C.mint }}>→ returns {bruteSorted[O.k - 1]} (the 3rd from the top)</span>
      </Tag>
      <Tag at={tooSlowAt} x={1060} y={690}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text="TOO SLOW ✗  n log n PER ADD" color={C.red} size={24} />
        </div>
      </Tag>
      <Tag at={rightAt} x={1060} y={760}>
        <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={24} />
      </Tag>
      <Tag at={oracleAt + 4} x={1060} y={836}>
        <Chip text="ORACLE · THE HEAP MUST MATCH IT" color={C.amber} solid size={26} />
      </Tag>
    </>
  );
};
/* @end */
const fmtK = (n: number) => n.toLocaleString("en-US");

/* ======================================================================= *
 * 02 · SMALL CASES — k = 3; keep only the top three; the doorkeeper        *
 * ======================================================================= */
type Arrival = { id: string; v: number; at: number; ghost?: boolean; leave?: number };
/** ranks (largest first, earlier arrivals first among equals) of the numbers present at frame f */
const rankAt = (list: Arrival[], f: number) => {
  const here = list.filter((a) => a.at <= f && (a.leave === undefined || a.leave > f));
  const sorted = [...here].sort((a, b) => b.v - a.v || a.at - b.at);
  const r: Record<string, number> = {};
  sorted.forEach((a, i) => (r[a.id] = i));
  return r;
};
const RANK = { x: 1170, top: 300, rowH: 84, w: 300, h: 70 };

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  /* a */
  const kAt = T.word("a", "k is three");
  const numAt = [T.word("a", "four, five, eight, two"), T.word("a", "five, eight, two"), T.word("a", "eight, two"), T.word("a", "two. Then three arrives"), T.word("a", "Then three arrives")];
  const largestAt = T.word("a", "The three largest are eight, five and four");
  const answerAt = T.word("a", "so the answer is four");
  const howAt = T.word("a", "Now, how many of these five numbers");
  /* b */
  const justAt = T.s.b;
  const belowAt = T.word("b", "Two and three already sit below three bigger numbers");
  const leaveAt = T.word("b", "And numbers never leave");
  const againAt = T.word("b", "so they can never be third largest again");
  const allAt = T.word("b", "But you need all three");
  const tenAt = T.word("b", "If ten arrives");
  const fiveAt = T.word("b", "the answer moves up to five");
  /* c */
  const smallestAt = T.s.c;
  const doorAt = T.word("c", "Call it the doorkeeper");
  const beatAt = T.word("c", "A new number must beat it");
  const leavesAt = T.word("c", "Then the doorkeeper leaves");
  const boxAt = T.word("c", "So you need a box that always knows its smallest item");
  const colOut = T.s.c - 2;
  const arrivals: Arrival[] = [...S.sofar.map((v, i) => ({ id: `s${i}`, v, at: numAt[i] })), { id: "ten", v: 10, at: tenAt + 6, ghost: true, leave: T.s.c - 2 }];
  const ranks = (fr: number) => rankAt(arrivals, fr);
  // rows glide between their ranks: sample the rank at each change
  const changeAts = [...arrivals.map((a) => a.at), ...arrivals.filter((a) => a.leave !== undefined).map((a) => a.leave as number)].sort((a, b) => a - b);
  const yOf = (id: string) => {
    let y: number | null = null;
    let from = 0;
    let start = -1e9;
    for (const c of changeAts) {
      if (c > f) break;
      const r = ranks(c)[id];
      if (r === undefined) continue;
      const target = RANK.top + r * RANK.rowH;
      if (y === null) {
        y = target;
        from = target;
        start = c;
        continue;
      }
      from = mix(from, y, prog(c, start, 12, EASE_IN_OUT));
      y = target;
      start = c;
    }
    if (y === null) return null;
    return mix(from, y, prog(f, start, 12, EASE_IN_OUT));
  };
  const topLineY = (fr: number) => RANK.top + 3 * RANK.rowH - 7;
  const keepOn = prog(f, justAt + 4, 12, SOFT);
  const outOn = prog(f, againAt, 12, SOFT);
  // the doorkeeper room (c)
  const ROOM = { x: 700, y: 520, seatW: 150, gap: 26 };
  const seatX = (i: number) => ROOM.x + 120 + i * (ROOM.seatW + ROOM.gap) + ROOM.seatW / 2;
  const roomO = vis(f, smallestAt + 4, undefined, 14, 10);
  const newX = mix(330, ROOM.x - 110, prog(f, beatAt, 20, EASE_IN_OUT));
  const dropT = prog(f, leavesAt, 18, EASE_IN_OUT); // the old doorkeeper drops out of the room ...
  const swapT = prog(f, leavesAt + 12, 22, EASE_IN_OUT); // ... then the newcomer walks in to its seat
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: T.s.a, step: 3 }]} />
      {/* ---------------- a, b: the stream and its ranking ---------------- */}
      <Column x={170} y={292} w={860} at={kAt} until={colOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Chip text={`k = ${3}`} color={C.amber} solid size={30} />
          <Label size={22}>LEETCODE'S EXAMPLE</Label>
        </div>
      </Column>
      <Column x={170} y={392} w={700} at={numAt[0] - 4} until={colOut}>
        <Label size={22}>THE STREAM SO FAR</Label>
      </Column>
      {S.sofar.map((v, i) => (
        <Tag key={i} at={numAt[i]} until={colOut} x={170 + i * 108} y={440}>
          <div style={{ position: "relative", width: 92, height: 92 }}>
            <NumTile x={46} y={46} w={92} h={92} v={v} color={i === 4 ? C.amber : C.cyan} on={i === 4 ? 0.7 : 0.35} o={1 - 0.6 * (S.dropped.includes(v) ? outOn : 0)} />
          </div>
        </Tag>
      ))}
      <Column x={170} y={590} w={760} at={howAt} until={colOut}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <Morph
            dy={12}
            style={{ height: 92 }}
            states={[
              { at: -1e6, text: <Big size={92} color={C.amber}>KEEP ?</Big> },
              { at: justAt + 2, text: <Big size={92} color={C.mint}>KEEP 3</Big> },
            ]}
          />
          <Body size={30} color={C.muted}>
            of these five
          </Body>
        </div>
      </Column>
      {/* the ranking, largest first */}
      <Column x={RANK.x - 70} y={RANK.top - 58} w={600} at={numAt[0] - 4} until={colOut}>
        <Label size={22}>RANKED, LARGEST FIRST</Label>
      </Column>
      {f < colOut + 12
        ? arrivals.map((a) => {
            const y = yOf(a.id);
            if (y === null) return null;
            const t = prog(f, a.at, 12, SOFT) * (a.leave !== undefined ? 1 - prog(f, a.leave - 10, 10, EASE_IN_OUT) : 1) * (1 - prog(f, colOut, 10, EASE_IN_OUT));
            if (t <= 0) return null;
            const r = ranks(f)[a.id] ?? 0;
            const ansOn = a.id === "s0" ? prog(f, answerAt, 10, SOFT) * (1 - prog(f, tenAt + 6, 10, EASE_IN_OUT)) : a.id === "s1" ? prog(f, fiveAt, 10, SOFT) : 0;
            const dropped = S.dropped.includes(a.v) && !a.ghost;
            const keep = !dropped && !a.ghost && r < 3 ? keepOn * (1 - prog(f, tenAt + 6, 10, EASE_IN_OUT)) : 0;
            const col = a.ghost ? C.amber : ansOn > 0 ? C.mint : keep > 0 ? C.mint : C.cyan;
            return (
              <div key={a.id} style={{ position: "absolute", left: RANK.x, top: y, width: RANK.w, height: RANK.h, opacity: t * (dropped ? 1 - 0.55 * outOn : 1), translate: `${(1 - prog(f, a.at, 12, SOFT)) * 30}px 0px` }}>
                <NumTile x={RANK.w / 2} y={RANK.h / 2} w={RANK.w} h={RANK.h} v={a.v} color={col} on={a.ghost ? 0.6 : Math.max(ansOn, keep * 0.55)} dashed={a.ghost} />
                {dropped && outOn > 0 ? <div style={{ position: "absolute", left: 30, top: RANK.h / 2 - 3, height: 6, width: (RANK.w - 60) * outOn, background: C.red, boxShadow: `0 0 10px ${alpha(C.red, 0.7)}`, rotate: "-8deg" }} /> : null}
              </div>
            );
          })
        : null}
      {f < colOut + 12
        ? [0, 1, 2, 3, 4, 5].map((r) => {
            const n = Object.keys(ranks(f)).length;
            if (r >= n) return null;
            return (
              <div key={`r${r}`} style={{ position: "absolute", left: RANK.x - 70, top: RANK.top + r * RANK.rowH + 18, ...MONO, fontSize: 24, color: r === 2 ? C.mint : C.dim, opacity: (1 - prog(f, colOut, 10, EASE_IN_OUT)) * prog(f, numAt[0], 10, SOFT) }}>
                #{r + 1}
              </div>
            );
          })
        : null}
      {/* the TOP 3 line */}
      {f >= largestAt && f < colOut + 12 ? (
        <div style={{ position: "absolute", left: RANK.x - 20, top: topLineY(f), width: RANK.w + 40, height: 0, borderTop: `3px dashed ${C.mint}`, opacity: prog(f, largestAt, 12, SOFT) * (1 - prog(f, colOut, 10, EASE_IN_OUT)) }}>
          <div style={{ position: "absolute", left: RANK.w + 56, top: -16, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.mint, whiteSpace: "nowrap" }}>TOP k = 3</div>
        </div>
      ) : null}
      <Readout
        x={RANK.x + RANK.w + 40}
        y={RANK.top + 2 * RANK.rowH + 14}
        w={330}
        until={colOut}
        states={[
          { at: answerAt, text: <Chip text="← ANSWER 4" color={C.mint} solid size={24} /> },
          { at: tenAt + 6, text: <span /> },
          { at: fiveAt, text: <Chip text="← ANSWER 5" color={C.mint} solid size={24} /> },
        ]}
      />
      <Tag at={tenAt + 8} until={colOut} x={RANK.x + RANK.w + 40} y={RANK.top + 14}>
        <Chip text="IF 10 ARRIVES" color={C.amber} size={22} />
      </Tag>
      {/* b: keep the top three; 2 and 3 are out for good */}
      <Tag at={justAt + 4} until={tenAt} x={RANK.x + RANK.w + 40} y={RANK.top + 78}>
        <Chip text="KEEP THESE 3" color={C.mint} size={24} />
      </Tag>
      <Tag at={belowAt} until={colOut} x={RANK.x + RANK.w + 40} y={RANK.top + 3 * RANK.rowH + 54}>
        <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: C.amber, lineHeight: 1.35 }}>
          3 BIGGER NUMBERS
          <br />
          ABOVE EACH
        </div>
      </Tag>
      <Stamp text="OUT FOR GOOD" at={againAt} until={tenAt - 4} x={RANK.x - 30} y={RANK.top + 3 * RANK.rowH + 170} size={46} rotate={-5} color={C.red} />
      <Column x={170} y={720} w={860} at={leaveAt} until={colOut}>
        <Body size={32} color={C.text}>
          Numbers only arrive. <span style={{ color: C.amber }}>Nothing ever leaves.</span>
        </Body>
      </Column>
      <Column x={170} y={790} w={860} at={allAt} until={colOut}>
        <Body size={32} color={C.muted}>
          But all three matter: a big arrival
          <br />
          moves the answer up to the next one.
        </Body>
      </Column>

      {/* ---------------- c: the doorkeeper ---------------- */}
      {roomO > 0 ? (
        <div style={{ ...FULL, opacity: roomO }}>
          <div style={{ position: "absolute", left: ROOM.x, top: ROOM.y - 110, width: 3 * ROOM.seatW + 2 * ROOM.gap + 200, height: 220, border: `3px solid ${alpha(C.text, 0.25)}`, borderLeft: "none", clipPath: cut(22), boxSizing: "border-box" }} />
          <div style={{ position: "absolute", left: ROOM.x - 3, top: ROOM.y - 110, width: 6, height: 70, background: alpha(C.text, 0.25) }} />
          <div style={{ position: "absolute", left: ROOM.x - 3, top: ROOM.y + 40, width: 6, height: 70, background: alpha(C.text, 0.25) }} />
          <div style={{ position: "absolute", left: ROOM.x + 120, top: ROOM.y - 160, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>THE TOP 3 · SMALLEST NEAREST THE DOOR</div>
          <div style={{ position: "absolute", left: ROOM.x, top: ROOM.y - 112, translate: "-50% -100%", ...HEAD, fontSize: 20, letterSpacing: 3, color: C.dim }}>DOOR</div>
          {/* seats: before [4, 5, 8], after [5 (new), 5, 8] */}
          {[
            { id: "4", v: 4, x0: seatX(0) },
            { id: "5", v: 5, x0: seatX(1) },
            { id: "8", v: 8, x0: seatX(2) },
          ].map((s) => {
            const x = s.x0;
            const y = s.id === "4" ? ROOM.y + dropT * 190 : ROOM.y;
            const o = s.id === "4" ? 1 - prog(f, leavesAt + 22, 12, EASE_IN_OUT) : 1;
            const isDoor = s.id === "4";
            const doorOn = isDoor ? prog(f, doorAt, 10, SOFT) : 0;
            return <NumTile key={s.id} x={x} y={y} w={ROOM.seatW} h={110} v={s.v} color={isDoor ? C.amber : C.mint} on={isDoor ? doorOn : 0.35} o={o} />;
          })}
          {f >= beatAt - 4 ? <NumTile x={mix(newX, seatX(0), swapT)} y={ROOM.y} w={ROOM.seatW} h={110} v={S.next} color={C.amber} on={0.5 + 0.5 * swapT} o={prog(f, beatAt - 4, 10, SOFT)} /> : null}
          <Tag at={doorAt} until={leavesAt} x={seatX(0)} y={ROOM.y - 136} center>
            <Pill text="DOORKEEPER" color={C.amber} solid size={22} />
          </Tag>
          <Tag at={beatAt + 22} until={leavesAt + 6} x={ROOM.x - 110} y={ROOM.y - 140} center>
            <span style={{ ...MONO, fontSize: 30, color: C.mint }}>
              {S.next} &gt; {S.door} ✓
            </span>
          </Tag>
          <Tag at={leavesAt + 30} x={seatX(0)} y={ROOM.y - 136} center>
            <Pill text="NEW DOORKEEPER" color={C.amber} solid size={22} />
          </Tag>
          <Tag at={leavesAt + 8} until={leavesAt + 40} x={seatX(0)} y={ROOM.y + 270} center>
            <Label size={20} color={C.red}>
              {S.door} LEAVES
            </Label>
          </Tag>
          <Tag at={leavesAt + 40} x={ROOM.x + 120} y={ROOM.y + 140}>
            <span style={{ ...MONO, fontSize: 26, color: C.muted }}>
              kept {S.after.join(", ")} · answer = {Math.min(...S.after)}
            </span>
          </Tag>
        </div>
      ) : null}
      <Column x={420} y={810} w={1200} at={boxAt} until={undefined}>
        <div style={{ display: "flex", alignItems: "center", gap: 22, justifyContent: "center" }}>
          <Chip text="NEEDED: A BOX THAT ALWAYS KNOWS ITS SMALLEST" color={C.cyan} size={30} />
          <Big size={64} color={C.cyan} style={{ scale: String(1 + 0.08 * pulse(f, 26)) }}>
            ?
          </Big>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · THE MIN-HEAP — a tree stored in a list; push = sift up; pop = sink  *
 * ======================================================================= */
const TG: TreeGeo = { cx: 640, top: 345, w: 780, levelH: 140, r: 42 };
const RG: RowGeo = { x: 262, y: 770, cw: 98, ch: 76, gap: 12 };

/* @scene heap */
export const Heap: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const H = N.heap;
  const PUSH = steps(H.pushSteps);
  const POP = steps(H.popSteps);
  const VALS = H.vals as Record<string, number>;
  /* a */
  const boxAt = T.word("a", "That box is a min-heap");
  const ruleAt = T.word("a", "every parent is at most its children");
  const topAt = T.word("a", "So the smallest sits on top");
  const listAt = T.word("a", "It lives in a plain list");
  const zeroAt = T.word("a", "The root is at index zero");
  const childAt = T.word("a", "The children of index i");
  const formulaAt = T.word("a", "two i plus one, and two i plus two");
  /* b */
  const pushRuleAt = T.s.b;
  const whileAt = T.word("b", "Then, while it's smaller than its parent, swap them");
  const pushOneAt = T.word("b", "Push one.");
  const twoSwapsAt = T.word("b", "Two swaps");
  const onTopAt = T.word("b", "and it's on top");
  /* c */
  const popAt = T.word("c", "To pop, take the root");
  const lastAt = T.word("c", "Then move the last item to the top");
  const sinkAt = T.word("c", "and let it sink");
  const movesAt = T.word("c", "Here, three moves up to the root");
  const kidsAt = T.word("c", "Its children are four, and two");
  const whichAt = T.word("c", "So, which one does it swap with?");
  /* d */
  const smallerAt = T.word("d", "The smaller child: two");
  const wrongAt = T.word("d", "Swapping with four would put four above two");
  const stopsAt = T.word("d", "Then three stops above eight");
  const pathAt = T.word("d", "Push and pop each walk one path");
  const heightAt = T.word("d", "So they cost the tree's height");
  // keyframes: the heap, push 1 (+2 swaps), pop (take, move, sink once)
  const startIds = PUSH[0].ids.slice(0, 6);
  const tPush = pushOneAt + 2;
  const tSw1 = twoSwapsAt + 2;
  const tSw2 = Math.max(tSw1 + 12, onTopAt - 2);
  const tTake = popAt + 22;
  const tMove = movesAt + 6;
  const tSink = smallerAt + 14;
  const keys: HKey[] = keysFrom(startIds, boxAt, [...PUSH, ...POP], 0, [tPush, tSw1, tSw2, tTake, tMove, tSink]);
  const appear: Record<string, number> = {};
  startIds.forEach((id, i) => (appear[id as string] = boxAt + 4 + Math.floor(Math.log2(i + 1)) * 8));
  // "It lives in a plain list": each value drops from its node into its cell, in index order
  const dropAt = (i: number) => listAt + 4 + i * 6;
  const DROP = 18;
  const rowAppear: Record<string, number> = {};
  startIds.forEach((id, i) => (rowAppear[id as string] = dropAt(i) + DROP - 4));
  const edgesAt: Record<number, number> = {};
  for (let i = 1; i < 7; i++) edgesAt[i] = boxAt + 4 + Math.floor(Math.log2(i + 1)) * 8 - 2;
  const pushed = PUSH[0].id as string;
  const moved = POP[1].id as string;
  const R = 1150;
  // the wrong swap, as a mini tree
  const MINI: TreeGeo = { cx: 1500, top: 600, w: 240, levelH: 80, r: 26 };
  return (
    <>
      <LoopRing visited={[1, 2, 3]} keys={[{ at: T.s.a, step: 4 }]} />
      <HeapView
        keys={keys}
        vals={VALS}
        tree={TG}
        row={RG}
        at={boxAt}
        appear={appear}
        edgesAt={edgesAt}
        rowAt={listAt}
        le={{ at: ruleAt, until: topAt + 40 }}
        roles={[
          { id: startIds[0] as string, at: topAt, until: pushRuleAt, color: C.mint },
          { id: pushed, at: tPush, until: tTake, color: C.amber },
          { id: moved, at: lastAt + 10, until: stopsAt + 30, color: C.amber },
          { id: startIds[0] as string, at: smallerAt, until: pathAt, color: C.mint },
        ]}
        slotRings={[
          // each comparison: the child flashes as the dot from its parent arrives
          ...[1, 2, 3, 4, 5].map((c, k) => ({ slot: c, at: ruleAt + 14 + k * 9, until: ruleAt + 30 + k * 9, color: C.amber })),
          { slot: 0, at: zeroAt, until: childAt, color: C.cyan, row: true },
          { slot: 0, at: zeroAt, until: childAt, color: C.cyan },
          { slot: 1, at: childAt, until: pushRuleAt - 4, color: C.cyan, row: true },
          { slot: 1, at: childAt, until: pushRuleAt - 4, color: C.cyan },
          { slot: 3, at: formulaAt + 4, until: pushRuleAt - 4, color: C.amber, row: true },
          { slot: 3, at: formulaAt + 4, until: pushRuleAt - 4, color: C.amber },
          { slot: 4, at: formulaAt + 14, until: pushRuleAt - 4, color: C.amber, row: true },
          { slot: 4, at: formulaAt + 14, until: pushRuleAt - 4, color: C.amber },
          { slot: 2, at: tPush + 8, until: tSw1, color: C.amber },
          { slot: 0, at: tSw1 + 8, until: tSw2, color: C.amber },
          { slot: 6, at: lastAt, until: tMove, color: C.amber },
          { slot: 6, at: lastAt, until: tMove, color: C.amber, row: true },
          { slot: 1, at: kidsAt, until: smallerAt, color: C.amber },
          { slot: 2, at: kidsAt + 6, until: smallerAt, color: C.amber },
          { slot: 5, at: stopsAt, until: pathAt, color: C.mint },
        ]}
        tags={[
          { slot: 0, at: topAt + 4, until: pushRuleAt, text: "MIN", color: C.mint, side: "right", solid: true },
          { slot: 1, at: kidsAt + 2, until: smallerAt, text: "4 ?", color: C.amber, side: "left" },
          { slot: 2, at: kidsAt + 8, until: smallerAt, text: "2 ?", color: C.amber, side: "right" },
          { id: moved, at: stopsAt + 6, until: pathAt + 30, text: "3 ≤ 8 · STOP", color: C.mint, side: "right" },
        ]}
        exits={{ [pushed]: { x: 1050, y: 250, stay: true, until: kidsAt } }}
        paths={[{ slots: [0, 2, 5], at: pathAt, until: T.e.d + 8, color: C.mint }]}
        dur={8}
        moveBow={-60}
        rowAppear={rowAppear}
      />
      <EdgeDots
        geo={TG}
        dots={[1, 2, 3, 4, 5].map((c, k) => ({ from: Math.floor((c - 1) / 2), to: c, at: ruleAt + 2 + k * 9, color: C.amber }))}
      />
      <EdgeDots geo={TG} dots={[{ from: 2, to: 5, at: stopsAt + 2, color: C.mint, dur: 14 }]} />
      {/* the drop: a copy of each value travels from its node to its cell */}
      {startIds.map((id, i) => {
        const t0 = dropAt(i);
        if (f < t0 || f > t0 + DROP + 2) return null;
        const t = prog(f, t0, DROP, EASE_IN_OUT);
        const a = slotXY(TG, i);
        const b = cellC(RG, i);
        const o = Math.min(prog(f, t0, 4, SOFT), 1 - prog(f, t0 + DROP - 4, 5, EASE_IN_OUT));
        return <NumTile key={`drop${i}`} x={mix(a.x, b.x, t)} y={mix(a.y, b.y, t) + Math.sin(Math.PI * t) * 30} w={RG.cw} h={RG.ch} v={VALS[id as string]} color={C.cyan} on={0.6} o={o} />;
      })}
      {/* the children of index 1 sit at 3 and 4: two arcs under the list */}
      {[3, 4].map((c, k) => {
        const a = cellC(RG, 1);
        const b = cellC(RG, c);
        return <Arc key={k} a={[a.x, RG.y + RG.ch + 6]} b={[b.x, RG.y + RG.ch + 6]} at={formulaAt + 4 + k * 10} until={pushRuleAt - 4} color={C.amber} lift={-34 - k * 14} width={3} />;
      })}
      {/* right panel: what a min-heap is */}
      <Column x={R} y={292} w={650} at={boxAt + 6} until={pushRuleAt - 4}>
        <Label color={C.red} size={24}>
          MIN-HEAP
        </Label>
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 18 }}>
          <RuleLine at={ruleAt} n="1">
            every parent ≤ its children
          </RuleLine>
          <RuleLine at={topAt} n="2">
            so the smallest is the root
          </RuleLine>
          <RuleLine at={listAt} n="3">
            stored in a plain list, root at 0
          </RuleLine>
        </div>
      </Column>
      <Column x={R} y={600} w={650} at={formulaAt - 6} until={pushRuleAt - 4}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Label size={22}>CHILDREN OF i</Label>
            <Code size={30}>2i + 1, 2i + 2</Code>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: prog(f, formulaAt + 14, 12, SOFT) }}>
            <Label size={22} color={C.cyan}>
              i = 1 →
            </Label>
            <span style={{ ...MONO, fontSize: 28, color: C.amber }}>3 and 4 (the 7 and the 5)</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: prog(f, formulaAt + 30, 12, SOFT) }}>
            <Label size={22}>PARENT OF i</Label>
            <Code size={30} color={C.muted}>
              (i − 1) // 2
            </Code>
          </div>
        </div>
      </Column>
      {/* push */}
      <Column x={R} y={292} w={650} at={pushRuleAt} until={popAt - 4}>
        <Label color={C.red} size={24}>
          PUSH · SIFT UP
        </Label>
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 18 }}>
          <RuleLine at={pushRuleAt + 4} n="1">
            add the item at the end
          </RuleLine>
          <RuleLine at={whileAt} n="2">
            while smaller than its parent: swap
          </RuleLine>
        </div>
      </Column>
      <Column x={R} y={560} w={650} at={pushOneAt} until={popAt - 4}>
        <Code size={32} color={C.amber}>
          push(1)
        </Code>
        <div style={{ marginTop: 22, display: "flex", alignItems: "baseline", gap: 18 }}>
          <Label size={22}>SWAPS</Label>
          <Morph
            dy={10}
            style={{ height: 80 }}
            states={[0, 1, 2].map((n) => ({ at: n === 0 ? -1e6 : n === 1 ? tSw1 : tSw2, text: <Big size={80} color={n === 2 ? C.mint : C.text}>{n}</Big> }))}
          />
          <span style={{ opacity: prog(f, tSw2 + 12, 10, SOFT) }}>
            <Label size={22} color={C.mint}>
              = 2 LEVELS
            </Label>
          </span>
        </div>
      </Column>
      {/* pop */}
      <Column x={R} y={292} w={650} at={popAt} until={T.s.d - 4}>
        <Label color={C.red} size={24}>
          POP · SINK
        </Label>
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 18 }}>
          <RuleLine at={popAt + 4} n="1">
            take the root: the smallest
          </RuleLine>
          <RuleLine at={lastAt} n="2">
            move the last item to the top
          </RuleLine>
          <RuleLine at={sinkAt} n="3">
            let it sink
          </RuleLine>
        </div>
      </Column>
      <Tag at={tTake + 12} until={kidsAt} x={1050} y={302} center>
        <Label size={22} color={C.mint}>
          POPPED
        </Label>
      </Tag>
      <Tag at={whichAt} until={T.s.d - 4} x={R} y={640}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <Big size={96} color={C.amber}>
            4 OR 2 ?
          </Big>
        </div>
      </Tag>
      {/* d: the answer, the wrong swap, the height */}
      <Column x={R} y={292} w={650} at={T.s.d} until={pathAt - 4}>
        <Label color={C.red} size={24}>
          SWAP WITH THE SMALLER CHILD
        </Label>
        <div style={{ marginTop: 16 }}>
          <RuleLine at={smallerAt} n="✓" color={C.mint}>
            3 ↔ 2: every parent ≤ its children
          </RuleLine>
        </div>
      </Column>
      <Column x={R + 40} y={470} w={560} at={wrongAt} until={pathAt - 4}>
        <Label size={22} color={C.red}>
          IF 3 SWAPPED WITH 4 INSTEAD:
        </Label>
      </Column>
      <HeapView
        keys={[
          { at: wrongAt, ids: ["w3", "w4", "w2"] },
          { at: wrongAt + 16, ids: ["w4", "w3", "w2"] },
        ]}
        vals={{ w4: 4, w3: 3, w2: 2 }}
        tree={MINI}
        at={wrongAt + 2}
        until={pathAt - 4}
        roles={[
          { id: "w3", at: wrongAt + 2, until: wrongAt + 30, color: C.amber },
          { id: "w4", at: wrongAt + 28, color: C.red },
          { id: "w2", at: wrongAt + 28, color: C.red },
        ]}
        tags={[{ slot: 0, at: wrongAt + 32, text: "4 ABOVE 2 ✗", color: C.red, side: "right", solid: true }]}
        dur={10}
      />
      <Column x={R} y={292} w={650} at={pathAt} until={undefined}>
        <Label color={C.red} size={24}>
          ONE PATH, ROOT TO LEAF
        </Label>
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 18 }}>
          <RuleLine at={pathAt + 4} n="↑" color={C.amber}>
            push climbs one path
          </RuleLine>
          <RuleLine at={pathAt + 24} n="↓" color={C.amber}>
            pop sinks down one path
          </RuleLine>
        </div>
      </Column>
      <Column x={R} y={560} w={650} at={heightAt} until={undefined}>
        <Label size={22}>COST = THE HEIGHT</Label>
        <div style={{ marginTop: 10, display: "flex", alignItems: "baseline", gap: 20 }}>
          <span style={{ ...MONO, fontSize: 76, color: C.mint, lineHeight: 1 }}>O(log n)</span>
          <Label size={22} color={C.muted}>
            7 ITEMS → 2 LEVELS DOWN
          </Label>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · KEEP THE TOP K — kth.py; the example on a 3-item heap               *
 * ======================================================================= */
const TK: TreeGeo = { cx: 1460, top: 470, w: 520, levelH: 118, r: 40 };
const RK: RowGeo = { x: 1246, y: 828, cw: 94, ch: 68, gap: 12 };

/* @scene topk */
export const TopK: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const K = N.topk;
  const ST = steps(K.steps);
  const VALS = K.vals as Record<string, number>;
  const EV = K.events as { x: number; start: number; end: number; popped: number | null; answer: number | null; heap: number[]; init: boolean }[];
  const O = N.open;
  /* a */
  const streamAt = T.s.a;
  const keepAt = T.word("a", "Keep a min-heap of the k largest numbers so far");
  const itsTopAt = T.word("a", "Its top, the smallest of them, is the kth largest");
  const pushAt = T.word("a", "In code: push each number");
  const popAt = T.word("a", "If the heap holds more than k, pop the smallest");
  /* b */
  const runAt = T.s.b;
  const evAt = [
    T.word("b", "Four, five, and eight go in"),
    T.word("b", "Four, five, and eight go in") + 14,
    T.word("b", "Four, five, and eight go in") + 28,
    T.word("b", "Two is pushed, and popped at once"),
    T.word("b", "So is three") - 4,
    T.word("b", "Five beats the doorkeeper, so four leaves"),
    T.word("b", "Ten beats a five"),
    T.word("b", "Nine beats the other five"),
    T.word("b", "Four loses to eight"),
  ];
  const leavesAt = T.word("b", "so four leaves");
  const matchAt = T.word("b", "The answers match the brute force");
  const listAt = T.word("b", "four, five, five, eight, eight");
  // one keyframe per step: steps of an add are spaced `gap` frames apart, starting at its cue
  const ats: number[] = [];
  EV.forEach((e, k) => {
    const n = e.end - e.start;
    const gap = n >= 5 ? 7 : 10;
    for (let j = 0; j < n; j++) {
      let at = evAt[k] + 2 + j * gap;
      // "Five beats the doorkeeper, so four leaves": the pop waits for "so four leaves"
      if (k === 5 && ST[e.start + j].k !== "push") at = leavesAt + (j - 1) * 10;
      ats.push(at);
    }
  });
  const keys: HKey[] = keysFrom([], streamAt, ST, 0, ats);
  const exits: Record<string, { x: number; y: number }> = {};
  ST.forEach((s) => {
    if (s.k === "take" && s.id) exits[s.id] = { x: 1790, y: TK.top };
  });
  const evEnd = EV.map((e, k) => ats[e.end - 1] + 10);
  const pushKeys = EV.map((e, k) => ats[e.start]);
  const takeKeys = EV.map((e) => {
    const j = ST.slice(e.start, e.end).findIndex((s) => s.k === "take");
    return j >= 0 ? ats[e.start + j] : null;
  });
  const doorFrom = evEnd[2];
  const ALL = [...O.nums, ...O.adds];
  const answerCells = EV.filter((e) => !e.init).map((e, i) => ({ v: e.answer as number, at: evEnd[i + O.nums.length] }));
  const ROWX = 150;
  // code highlights follow the run: push line on a push, pop lines on a pop, the return at the end of each add
  const runKeys = EV.flatMap((e, k) => {
    const out: { at: number; hl: number[]; color: string; tag: string }[] = [{ at: pushKeys[k], hl: [10], color: C.cyan, tag: `PUSH ${e.x}` }];
    const tk = takeKeys[k];
    if (tk !== null) out.push({ at: tk, hl: [11, 12], color: C.red, tag: `POP ${e.popped}` });
    if (!e.init) out.push({ at: evEnd[k] - 2, hl: [13], color: C.mint, tag: `RETURN ${e.answer}` });
    return out;
  });
  return (
    <>
      <LoopRing visited={[1, 2, 3]} keys={[{ at: 0, step: 4 }]} />
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.kth.w}
        fontSize={N.widths.kth.fs}
        title="kth.py"
        code={K.code}
        appearAt={streamAt + 4}
        keys={[
          { at: streamAt + 4, reveal: 13 },
          { at: keepAt, hl: [3, 4, 5], color: C.amber, tag: "A MIN-HEAP OF THE k LARGEST" },
          { at: itsTopAt, hl: [13], color: C.mint, tag: "ITS TOP = THE kth LARGEST" },
          { at: pushAt, hl: [10], color: C.cyan, tag: "PUSH EACH NUMBER" },
          { at: popAt, hl: [11, 12], color: C.red, tag: "MORE THAN k? POP THE SMALLEST" },
          { at: runAt, hl: [] },
          ...runKeys,
          { at: matchAt, hl: [] },
        ]}
      />
      {/* the stream, as chips */}
      <Column x={1080} y={262} w={720} at={streamAt + 6}>
        <Label size={20}>STREAM · k = 3 · START {O.nums.join(" ")} · THEN ADD</Label>
      </Column>
      {ALL.map((v, i) => {
        const at = streamAt + 10 + i * 3;
        const k = i;
        const doneT = prog(f, evEnd[k] + 6, 10, EASE_IN_OUT);
        const curT = prog(f, pushKeys[k] - 2, 6, SOFT) * (1 - prog(f, evEnd[k] + 6, 8, EASE_IN_OUT));
        return (
          <Tag key={i} at={at} x={1080 + i * 70 + (i >= O.nums.length ? 24 : 0)} y={300}>
            <div style={{ position: "relative", width: 60, height: 56 }}>
              <NumTile x={30} y={28} w={60} h={56} v={v} color={i < O.nums.length ? C.cyan : C.amber} on={0.25 + 0.75 * curT} o={1 - 0.45 * doneT} />
            </div>
          </Tag>
        );
      })}
      <HeapView
        keys={keys}
        vals={VALS}
        tree={TK}
        row={RK}
        at={keepAt}
        exits={exits}
        moveBow={75}
        roles={ST.filter((s) => s.k === "push").map((s, k) => ({ id: s.id as string, at: pushKeys[k], until: pushKeys[k] + 26, color: C.amber }))}
        tags={[
          { slot: 0, at: Math.max(itsTopAt, doorFrom), until: T.e.b + 8, text: "DOORKEEPER = kth LARGEST", color: C.amber, side: "left", size: 20 },
        ]}
        dur={7}
      />
      {/* before the run: the k = 3 empty slots, the top = the kth largest */}
      {f < pushKeys[0] + 12
        ? [0, 1, 2].map((i) => {
            const p = slotXY(TK, i);
            const o = prog(f, keepAt + 4 + i * 4, 10, SOFT) * (1 - prog(f, pushKeys[0], 10, EASE_IN_OUT));
            return <div key={`g${i}`} style={{ position: "absolute", left: p.x - TK.r, top: p.y - TK.r, width: 2 * TK.r, height: 2 * TK.r, borderRadius: "50%", border: `3px dashed ${alpha(i === 0 ? C.amber : C.text, 0.45)}`, opacity: o, boxSizing: "border-box" }} />;
          })
        : null}
      <Tag at={itsTopAt} until={pushKeys[0]} x={slotXY(TK, 0).x - TK.r - 12} y={TK.top} right>
        <div style={{ translate: "0px -50%" }}>
          <Pill text="TOP = THE kth LARGEST" color={C.amber} size={20} />
        </div>
      </Tag>
      <Tag at={keepAt + 6} x={1246} y={384}>
        <Label size={20} color={C.muted}>
          MIN-HEAP OF THE k LARGEST
        </Label>
      </Tag>
      <Tag at={runAt + 20} x={1790} y={TK.top - 64} center>
        <Label size={20} color={C.red}>
          OUT
        </Label>
      </Tag>
      {/* answers vs the brute force, under the code */}
      <Column x={ROWX} y={820} w={900} at={runAt + 10}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 210 }}>
            <Label size={22}>THE HEAP SAYS</Label>
          </div>
          {answerCells.map((c, i) => {
            const t = prog(f, c.at, 10, SOFT);
            return (
              <div key={i} style={{ position: "relative", width: 70, height: 56 }}>
                <div style={{ position: "absolute", inset: 0, border: `2px dashed ${alpha(C.text, 0.18)}`, clipPath: cut(8), boxSizing: "border-box" }} />
                <div style={{ position: "absolute", inset: 0, opacity: t, translate: `0px ${(1 - t) * -12}px` }}>
                  <NumTile x={35} y={28} w={70} h={56} v={c.v} color={C.mint} on={0.5 + 0.5 * prog(f, matchAt, 10, SOFT)} />
                </div>
              </div>
            );
          })}
        </div>
      </Column>
      <Column x={ROWX} y={890} w={900} at={matchAt}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 210 }}>
            <Label size={22}>BRUTE FORCE</Label>
          </div>
          {O.want.map((v, i) => (
            <div key={i} style={{ position: "relative", width: 70, height: 40, opacity: prog(f, listAt + i * 6, 8, SOFT) }}>
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: 40, color: C.text, lineHeight: 1, paddingTop: 4 }}>{v}</div>
            </div>
          ))}
          <span style={{ opacity: prog(f, listAt + 34, 10, SOFT) }}>
            <Check ok size={44} />
          </span>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · PROVE IT — the invariant; why a dropped number never returns; cost  *
 * ======================================================================= */
/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  const O = N.open;
  /* a */
  const claimAt = T.word("a", "The claim");
  const poppedAt = T.word("a", "A popped number is the smallest of k plus one");
  const stayAt = T.word("a", "So k bigger numbers stay behind");
  const whyAt = T.word("a", "Why can we throw it away, for good?");
  /* b */
  const arriveAt = T.s.b;
  const neverAt = T.word("b", "And those k bigger ones never leave");
  const backAt = T.word("b", "So the dropped number can never get back into the top k");
  const costAt = T.word("b", "Now, the cost");
  const eachAt = T.word("b", "Each add is one push, and at most one pop");
  const itemsAt = T.word("b", "on at most k plus one items");
  const logAt = T.word("b", "That's O of log k");
  /* c */
  const tenKAt = T.s.c;
  const thirteenAt = T.word("c", "that's at most thirteen swaps each way");
  const halfAt = T.word("c", "Twenty thousand numbers make at most about half a million swaps");
  const resortAt = T.word("c", "Re-sorting took two billion steps");
  // the moment add(9) arrives: heap {5, 10, 8} + 9 -> k + 1 = 4 numbers, the 5 is popped
  const FOUR = [10, 9, 8, 5];
  const X0 = 560;
  const tileX = (i: number) => X0 + i * 190;
  const dropT = prog(f, poppedAt + 16, 18, EASE_IN_OUT);
  const visOut = tenKAt - 4;
  // arrivals in (b): ghost numbers fall in from the top and sit above or among the kept ones
  const GHOSTS = [{ v: 12, at: arriveAt + 8 }, { v: 7, at: arriveAt + 22 }, { v: 9, at: arriveAt + 36 }];
  const H = P.height;
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4]} keys={[{ at: T.s.a, step: 5 }]} />
      <Column x={170} y={280} w={1600} at={claimAt} until={visOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Chip text="INVARIANT" color={C.cyan} solid size={26} />
          <Body size={36} color={C.text}>
            after every add, the heap holds <span style={{ color: C.mint }}>the k largest numbers so far</span>
          </Body>
        </div>
      </Column>
      <Column x={X0 - 70} y={400} w={1000} at={poppedAt - 6} until={neverAt - 4}>
        <Label size={22}>ADD(9): THE HEAP 5 · 8 · 10, PLUS 9 → k + 1 = 4 NUMBERS</Label>
      </Column>
      <Tag at={neverAt + 4} until={visOut} x={tileX(1)} y={396} center>
        <Pill text="NONE OF THESE 3 EVER LEAVES" color={C.mint} solid size={22} />
      </Tag>
      {f < visOut + 12
        ? FOUR.map((v, i) => {
            const t = prog(f, poppedAt - 4 + i * 4, 12, SOFT) * (1 - prog(f, visOut, 10, EASE_IN_OUT));
            if (t <= 0) return null;
            const isDrop = i === 3;
            const y = 520 + (isDrop ? dropT * 190 : 0);
            const keepOn = !isDrop ? prog(f, stayAt, 12, SOFT) : 0;
            const lockOn = !isDrop ? prog(f, neverAt + i * 5, 10, SOFT) : 0;
            return <NumTile key={i} x={tileX(i)} y={y} w={150} h={120} v={v} color={isDrop ? C.red : C.mint} on={isDrop ? 0.6 * dropT : Math.max(keepOn * 0.6, lockOn)} o={t} />;
          })
        : null}
      {/* the k + 1 bracket and the drop line */}
      {f >= poppedAt && f < visOut + 12 ? (
        <div style={{ position: "absolute", left: tileX(0) - 95, top: 446, width: tileX(3) - tileX(0) + 190, height: 148, border: `3px dashed ${alpha(C.amber, 0.85)}`, clipPath: cut(16), opacity: prog(f, poppedAt, 10, SOFT) * (1 - prog(f, poppedAt + 16, 12, EASE_IN_OUT)) * (1 - prog(f, visOut, 10, EASE_IN_OUT)), boxSizing: "border-box" }} />
      ) : null}
      {f >= stayAt && f < visOut + 12 ? (
        <div style={{ position: "absolute", left: tileX(0) - 95, top: 446, width: tileX(2) - tileX(0) + 190, height: 148, border: `3px solid ${alpha(C.mint, 0.9)}`, clipPath: cut(16), opacity: prog(f, stayAt, 10, SOFT) * (1 - prog(f, visOut, 10, EASE_IN_OUT)), boxShadow: `0 0 20px ${alpha(C.mint, 0.3)}`, boxSizing: "border-box" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 158, textAlign: "center", ...HEAD, fontSize: 22, letterSpacing: 4, color: C.mint }}>k = 3 BIGGER NUMBERS STAY</div>
        </div>
      ) : null}
      <Tag at={poppedAt + 20} until={visOut} x={tileX(3) + 100} y={700}>
        <Label size={22} color={C.red}>
          POPPED: THE SMALLEST OF k + 1
        </Label>
      </Tag>
      <Tag at={whyAt} until={arriveAt} x={tileX(3) - 40} y={800}>
        <Big size={80} color={C.amber}>
          GONE FOR GOOD ?
        </Big>
      </Tag>
      {/* b: arrivals can only go above it */}
      {GHOSTS.map((g, k) => (
        <Tag key={k} at={g.at} until={visOut} x={250} y={470 + k * 100}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Label size={20} color={C.amber}>
              ARRIVES
            </Label>
            <div style={{ position: "relative", width: 80, height: 70 }}>
              <NumTile x={40} y={35} w={80} h={70} v={g.v} color={C.amber} on={0.5} dashed />
            </div>
          </div>
        </Tag>
      ))}
      <Tag at={backAt} until={visOut} x={tileX(3) - 75} y={790}>
        <Chip text="3 BIGGER, FOREVER → NEVER BACK IN THE TOP 3" color={C.mint} size={22} />
      </Tag>
      {/* the cost, drawn: a push climbs one path, a pop sinks down one path */}
      {f >= costAt && f < visOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, costAt, visOut, 12, 10) }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <polygon points="1560,420 1440,640 1680,640" fill={alpha(C.cyan, 0.06)} stroke={alpha(C.cyan, 0.55)} strokeWidth={3} />
            {[0, 1, 2, 3].map((d) => (
              <line key={d} x1={1560 - d * 40} y1={420 + d * 73.3} x2={1560 + d * 40} y2={420 + d * 73.3} stroke={alpha(C.cyan, 0.2)} strokeWidth={2} />
            ))}
            {(() => {
              // the push: leaf -> root along one path; then the pop: root -> leaf
              const up = prog(f, eachAt + 4, 26, EASE_IN_OUT);
              const down = prog(f, eachAt + 40, 26, EASE_IN_OUT);
              const leaf = { x: 1600, y: 640 };
              const root = { x: 1560, y: 420 };
              const mid = { x: 1585, y: 530 };
              const pt = (t: number) => (t < 0.5 ? { x: mix(leaf.x, mid.x, t * 2), y: mix(leaf.y, mid.y, t * 2) } : { x: mix(mid.x, root.x, t * 2 - 1), y: mix(mid.y, root.y, t * 2 - 1) });
              const going = f < eachAt + 40;
              const p = going ? pt(up) : pt(1 - down);
              const col = going ? C.amber : C.red;
              const o = prog(f, eachAt + 2, 6, SOFT);
              return <circle cx={p.x} cy={p.y} r={11} fill={col} opacity={o} style={{ filter: `drop-shadow(0 0 10px ${alpha(col, 0.9)})` }} />;
            })()}
          </svg>
          <div style={{ position: "absolute", left: 1700, top: 470, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.amber, opacity: prog(f, eachAt + 4, 10, SOFT) }}>PUSH ↑</div>
          <div style={{ position: "absolute", left: 1700, top: 520, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.red, opacity: prog(f, eachAt + 40, 10, SOFT) }}>POP ↓</div>
          <div style={{ position: "absolute", left: 1700, top: 570, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted, opacity: prog(f, itemsAt, 10, SOFT) }}>ONE PATH</div>
        </div>
      ) : null}
      <Column x={170} y={880} w={1640} at={costAt} until={visOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <Label size={24} color={C.red}>
            THE COST
          </Label>
          <span style={{ opacity: prog(f, eachAt, 10, SOFT) }}>
            <Chip text="1 PUSH + ≤ 1 POP PER ADD" color={C.text} size={24} />
          </span>
          <span style={{ opacity: prog(f, itemsAt, 10, SOFT) }}>
            <Chip text="≤ k + 1 ITEMS" color={C.text} size={24} />
          </span>
          <span style={{ opacity: prog(f, logAt, 10, SOFT) }}>
            <Chip text="→ O(log k) PER ADD" color={C.mint} solid size={28} />
          </span>
        </div>
      </Column>
      {/* c: thirteen levels; half a million vs two billion */}
      {f >= tenKAt ? (
        <div style={{ ...FULL, opacity: prog(f, tenKAt, 12, SOFT) }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <polygon points={`${420},${300} ${180},${880} ${660},${880}`} fill={alpha(C.cyan, 0.06)} stroke={alpha(C.cyan, 0.6)} strokeWidth={3} />
            {Array.from({ length: H + 1 }, (_, d) => {
              const y = 300 + (d / H) * 580;
              const half = (d / H) * 240;
              const lit = prog(f, thirteenAt + d * 3, 6, SOFT);
              return <line key={d} x1={420 - half} y1={y} x2={420 + half} y2={y} stroke={alpha(C.cyan, 0.15 + 0.35 * lit)} strokeWidth={2} />;
            })}
            {(() => {
              const t = prog(f, thirteenAt, H * 3 + 6, EASE_IN_OUT);
              const y = 300 + t * 580;
              return <circle cx={420 + Math.sin(t * 9) * 10 * t} cy={y} r={11} fill={C.amber} style={{ filter: `drop-shadow(0 0 10px ${alpha(C.amber, 0.9)})` }} opacity={prog(f, thirteenAt, 6, SOFT)} />;
            })()}
          </svg>
          <div style={{ position: "absolute", left: 700, top: 300, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>k ≈ 10⁴ → AT MOST {fmtK(P.size)} ITEMS</div>
          <div style={{ position: "absolute", left: 700, top: 340, opacity: prog(f, thirteenAt, 12, SOFT) }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
              <Big size={110} color={C.amber}>
                {H} LEVELS
              </Big>
              <Label size={24} color={C.muted}>
                ≤ {H} SWAPS UP, ≤ {H} DOWN
              </Label>
            </div>
          </div>
          {[
            { at: halfAt, label: `${fmtK(P.totalNums)} NUMBERS × ${2 * H} SWAPS`, val: P.swapsMax, text: `≤ ${sci(P.swapsMax)} swaps`, col: C.mint },
            { at: resortAt, label: "RE-SORT EVERY ADD", val: O.resort, text: `≈ ${sci(O.resort)} steps`, col: C.red },
          ].map((b, k) => {
            const t = prog(f, b.at, 20, EASE_IN_OUT);
            const w = ((Math.log10(b.val) - 4) / 6) * 1000 * t;
            return (
              <div key={k} style={{ position: "absolute", left: 700, top: 540 + k * 150, opacity: prog(f, b.at - 4, 10, SOFT) }}>
                <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: b.col }}>{b.label}</div>
                <div style={{ position: "absolute", left: 0, top: 38, width: Math.max(4, w), height: 34, background: `linear-gradient(90deg, ${alpha(b.col, 0.35)}, ${alpha(b.col, 0.9)})`, boxShadow: `0 0 16px ${alpha(b.col, 0.35)}`, clipPath: cut(6) }} />
                <div style={{ position: "absolute", left: 0, top: 82, whiteSpace: "nowrap", ...MONO, fontSize: 26, color: C.text }}>{b.text}</div>
              </div>
            );
          })}
          <div style={{ position: "absolute", left: 700, top: 852, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.dim, opacity: prog(f, resortAt + 10, 10, SOFT) }}>LOG SCALE · ABOUT 4,000× LESS WORK</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 06 · ONE HEAP, MANY PROBLEMS — heapq; 1046 (+621); 973 / 347; 295; 23    *
 * ======================================================================= */
/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const M = N.template;
  /* a */
  const heapqAt = T.word("a", "Python's heap Q module");
  const pushAt = T.word("a", "Heap push adds");
  const popAt = T.word("a", "heap pop takes the smallest");
  const peekAt = T.word("a", "and index zero peeks at it");
  const maxAt = T.word("a", "For a max-heap, push negated numbers");
  const stoneAt = T.word("a", "Last stone weight needs one");
  const smashAt = T.word("a", "smash the two heaviest stones");
  const againAt = T.word("a", "again and again");
  const taskAt = T.word("a", "Task scheduler too");
  /* b */
  const flipAt = T.s.b;
  const closeAt = T.word("b", "K closest points keeps a max-heap of the k nearest");
  const farAt = T.word("b", "and pops the farthest");
  const freqAt = T.word("b", "Top K frequent counts first");
  const biggestAt = T.word("b", "Then it keeps the k biggest counts");
  /* c */
  const medAt = T.s.c;
  const lowAt = T.word("c", "A max-heap holds the lower half");
  const highAt = T.word("c", "and a min-heap holds the upper half");
  const tipsAt = T.word("c", "The median sits at the tops");
  /* d */
  const mergeAt = T.s.d;
  const headsAt = T.word("d", "Keep only the k heads in a heap");
  const pairsAt = T.word("d", "as value and list index pairs");
  const nextAt = T.word("d", "The next smallest is always one of them");
  // ---- 1046: the stones (a bag; each round the two heaviest leave and their difference comes back)
  const rounds = M.rounds as { y: number; x: number; back: number | null; bag: number[] }[];
  const roundAt = (r: number) => smashAt + 6 + r * 26;
  type Stone = { id: string; v: number; in: number; out?: number };
  const stones: Stone[] = M.stones.map((v, i) => ({ id: `s${i}`, v, in: stoneAt + 4 + i * 3 }));
  {
    let bag = stones.map((s) => s);
    rounds.forEach((r, k) => {
      const at = roundAt(k);
      const take = (v: number) => {
        const i = bag.findIndex((s) => s.v === v && s.out === undefined);
        bag[i].out = at;
        bag = bag.filter((_, j) => j !== i);
      };
      take(r.y);
      take(r.x);
      if (r.back !== null) {
        const ns: Stone = { id: `n${k}`, v: r.back, in: at + 14 };
        stones.push(ns);
        bag.push(ns);
      }
    });
  }
  const slotOf = (s: Stone, fr: number) => stones.filter((o) => o.in <= fr && (o.out === undefined || o.out > fr) && stones.indexOf(o) < stones.indexOf(s)).length;
  const stoneChanges = Array.from(new Set(stones.flatMap((o) => (o.out !== undefined ? [o.in, o.out] : [o.in])))).sort((a, b) => a - b);
  const slotKeys = (s: Stone) => stoneChanges.filter((c) => c >= s.in && (s.out === undefined || c < s.out)).map((c) => ({ at: c, v: slotOf(s, c) }));
  const aOut = flipAt - 4;
  const bOut = medAt - 4;
  const cOut = mergeAt - 4;
  const lohi = M.lohi as { add: number; lo: number[]; hi: number[]; median: number }[];
  const addAts = [medAt + 18, lowAt + 6, tipsAt + 4];
  const log23 = M.log23 as { heap: number[][]; out: number[] | null }[];
  const popAts = log23.slice(1).map((_, k) => headsAt + 34 + k * Math.floor((T.e.d - headsAt - 60) / 8));
  const LISTS = M.lists as number[][];
  /** the frame at which node j of list li is popped (null if never) */
  const consumeAt = (li: number, j: number) => {
    const ks = log23.slice(1).map((e, k) => (e.out && e.out[1] === li ? k : -1)).filter((k) => k >= 0);
    return j < ks.length ? popAts[ks[j]] : null;
  };
  const P973 = M.points as number[][];
  const log973 = M.log973 as { d: number; popped: number | null; kept: number[] }[];
  const PL = { cx: 1230, cy: 520, u: 34 };
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- a: heapq + 1046 + 621 ---------------- */}
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.heapq.w}
        fontSize={N.widths.heapq.fs}
        title="heapq · cheat sheet"
        code={M.heapqCode}
        appearAt={heapqAt}
        disappearAt={aOut}
        keys={[
          { at: heapqAt, reveal: 11 },
          { at: heapqAt + 20, hl: [2], color: C.cyan, tag: "A PLAIN LIST" },
          { at: pushAt, hl: [3, 4], color: C.cyan, tag: "PUSH: O(log n)" },
          { at: popAt, hl: [6], color: C.red, tag: "POP THE SMALLEST" },
          { at: peekAt, hl: [5], color: C.mint, tag: "PEEK: O(1)" },
          { at: maxAt, hl: [8, 9, 10, 11], color: C.amber, tag: "MAX-HEAP: STORE −x" },
        ]}
      />
      {/* the cheat sheet, live (until last stone weight takes the stage) */}
      <Column x={1000} y={292} w={800} at={pushAt} until={stoneAt - 6}>
        <Label size={22}>h AFTER push(5), push(2)</Label>
        <div style={{ marginTop: 14, display: "flex", gap: 12 }}>
          {[2, 5].map((v, i) => (
            <div key={i} style={{ position: "relative", width: 96, height: 80 }}>
              <NumTile x={48} y={40} w={96} h={80} v={v} color={C.cyan} on={i === 0 ? 0.3 + 0.7 * prog(f, popAt, 10, SOFT) : 0.2} />
            </div>
          ))}
          <span style={{ alignSelf: "center", marginLeft: 8, ...MONO, fontSize: 24, color: C.dim }}>index 0 = the smallest</span>
        </div>
        <div style={{ marginTop: 22, display: "flex", gap: 26 }}>
          <div style={{ opacity: prog(f, popAt, 10, SOFT) }}>
            <Code size={26} color={C.red}>
              heappop(h) → 2
            </Code>
            <div style={{ marginTop: 8, ...MONO, fontSize: 22, color: C.muted }}>takes it: h = [5]</div>
          </div>
          <div style={{ opacity: prog(f, peekAt, 10, SOFT) }}>
            <Code size={26} color={C.mint}>
              h[0] → 2
            </Code>
            <div style={{ marginTop: 8, ...MONO, fontSize: 22, color: C.muted }}>only looks: O(1)</div>
          </div>
        </div>
      </Column>
      <Column x={1000} y={600} w={800} at={maxAt} until={stoneAt - 6}>
        <Label size={22} color={C.amber}>
          mx AFTER push(−5), push(−2): A MAX-HEAP
        </Label>
        <div style={{ marginTop: 14, display: "flex", gap: 12, alignItems: "center" }}>
          {[-5, -2].map((v, i) => (
            <div key={i} style={{ position: "relative", width: 96, height: 80 }}>
              <NumTile x={48} y={40} w={96} h={80} v={v} color={C.amber} on={i === 0 ? 0.8 : 0.2} size={42} />
            </div>
          ))}
          <span style={{ marginLeft: 8, opacity: prog(f, maxAt + 24, 10, SOFT) }}>
            <Code size={26} color={C.amber}>
              −mx[0] → 5, the biggest
            </Code>
          </span>
        </div>
      </Column>
      <Column x={1000} y={268} w={810} at={stoneAt - 4} until={aOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text={`#1046 · ${PROBLEMS[1046].title.toUpperCase()}`} color={C.amber} size={24} />
          <Label size={20}>MAX-HEAP OF −WEIGHT</Label>
        </div>
      </Column>
      {f >= stoneAt && f < aOut + 12
        ? stones.map((s) => {
            const t = prog(f, s.in, 10, SOFT);
            if (t <= 0) return null;
            const outT = s.out !== undefined ? prog(f, s.out, 16, EASE_IN_OUT) : 0;
            if (outT >= 1) return null;
            const panelO = 1 - prog(f, aOut, 10, EASE_IN_OUT);
            const sx = 1040 + glide(f, slotKeys(s), 12) * 112;
            const hot = s.out !== undefined ? prog(f, s.out - 10, 8, SOFT) : 0;
            const x = mix(sx + 50, 1380, outT);
            const y = mix(420, 560, outT);
            return <NumTile key={s.id} x={x} y={y} w={96} h={96} v={s.v} color={s.id.startsWith("n") ? C.amber : hot > 0 ? C.red : C.cyan} on={Math.max(hot, s.id.startsWith("n") ? 0.6 : 0.3)} o={t * (1 - outT) * panelO} />;
          })
        : null}
      {rounds.map((r, k) => (
        <Tag key={k} at={roundAt(k) + 10} until={k < rounds.length - 1 ? roundAt(k + 1) + 8 : aOut} x={1380} y={630} center>
          <span style={{ ...MONO, fontSize: 30, color: C.text }}>
            {r.y} vs {r.x} → <span style={{ color: r.back ? C.amber : C.dim }}>{r.back ? r.back : "both gone"}</span>
          </span>
        </Tag>
      ))}
      <Tag at={roundAt(rounds.length - 1) + 28} until={aOut} x={1040} y={480}>
        <Chip text={`1 STONE LEFT: ${rounds[rounds.length - 1].bag[0]} ✓`} color={C.mint} size={24} />
      </Tag>
      <Column x={1000} y={720} w={810} at={taskAt} until={aOut}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text={`#621 · ${PROBLEMS[621].title.toUpperCase()}`} color={C.amber} size={22} />
          <Label size={20}>
            {M.tasks.split("").join(" ")} · n = {M.taskN}
          </Label>
        </div>
        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          {(M.taskSlots as (string | null)[]).map((s, i) => (
            <div key={i} style={{ width: 70, height: 60, opacity: prog(f, taskAt + 14 + i * 5, 8, SOFT), display: "flex", alignItems: "center", justifyContent: "center", border: `2px ${s ? "solid" : "dashed"} ${s ? (s === "A" ? C.amber : C.cyan) : alpha(C.text, 0.25)}`, clipPath: cut(8), fontFamily: FONT.display, fontSize: 36, color: s ? C.text : C.dim, paddingTop: 4, boxSizing: "border-box" }}>
              {s ?? "·"}
            </div>
          ))}
          <span style={{ marginLeft: 10, alignSelf: "center", opacity: prog(f, taskAt + 60, 10, SOFT), ...MONO, fontSize: 26, color: C.mint }}>= {M.taskTime}</span>
        </div>
      </Column>
      {/* ---------------- b: 973 and 347 ---------------- */}
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.close.w}
        fontSize={N.widths.close.fs}
        title="LC 973 · k closest"
        code={M.closeCode}
        appearAt={flipAt}
        disappearAt={bOut}
        keys={[
          { at: flipAt, reveal: 6 },
          { at: closeAt, hl: [3], color: C.amber, tag: "PUSH −DISTANCE" },
          { at: farAt, hl: [4, 5], color: C.red, tag: "POP THE FARTHEST" },
          { at: freqAt, hl: [] },
        ]}
      />
      {f >= flipAt && f < bOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, flipAt, bOut, 12, 10) }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={PL.cx - 6 * PL.u} y1={PL.cy} x2={PL.cx + 6 * PL.u} y2={PL.cy} stroke={alpha(C.text, 0.25)} strokeWidth={2} />
            <line x1={PL.cx} y1={PL.cy - 5 * PL.u} x2={PL.cx} y2={PL.cy + 2.5 * PL.u} stroke={alpha(C.text, 0.25)} strokeWidth={2} />
            {P973.map(([x, y], i) => {
              const e = log973[i];
              const kept = log973[log973.length - 1].kept.includes(e.d);
              const st = prog(f, farAt + 10, 10, SOFT);
              const col = mixCss(C.amber, kept ? C.mint : C.red, st);
              const t = prog(f, closeAt + i * 8, 10, SOFT);
              return (
                <g key={i} opacity={t}>
                  <circle cx={PL.cx} cy={PL.cy} r={Math.sqrt(e.d) * PL.u} fill="none" stroke={alpha(col, 0.25)} strokeWidth={2} strokeDasharray="5 6" />
                  <circle cx={PL.cx + x * PL.u} cy={PL.cy - y * PL.u} r={9} fill={col} />
                </g>
              );
            })}
          </svg>
          {P973.map(([x, y], i) => {
            const e = log973[i];
            const kept = log973[log973.length - 1].kept.includes(e.d);
            const st = kept ? 0 : prog(f, farAt + 10, 10, SOFT);
            return (
              <div key={i} style={{ position: "absolute", left: PL.cx + x * PL.u + 14, top: PL.cy - y * PL.u - 34, opacity: prog(f, closeAt + i * 8, 10, SOFT), ...MONO, fontSize: 22, color: mixCss(C.text, C.red, st), whiteSpace: "nowrap" }}>
                ({x},{y}) d²={e.d}
              </div>
            );
          })}
          <div style={{ position: "absolute", left: 1040, top: 268, opacity: prog(f, flipAt + 6, 10, SOFT) }}>
            <Chip text={`#973 · K CLOSEST · k = ${M.pk}`} color={C.amber} size={22} />
          </div>
          <div style={{ position: "absolute", left: 1600, top: 360, opacity: prog(f, closeAt, 10, SOFT) }}>
            <Label size={20}>MAX-HEAP (k = 2)</Label>
            <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
              {log973.map((e, i) => {
                const t = prog(f, closeAt + 4 + i * 8, 10, SOFT);
                const far = e.d === log973[log973.length - 1].popped;
                const gT = far ? prog(f, farAt + 10, 10, SOFT) : 0;
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, opacity: t * (1 - 0.45 * gT) }}>
                    <Pill text={`−${e.d}`} color={mixCss(C.mint, C.red, gT)} size={22} />
                    {far ? <span style={{ opacity: gT, ...MONO, fontSize: 20, color: C.red }}>popped ✗</span> : null}
                  </div>
                );
              })}
            </div>
          </div>
          {/* 347 */}
          <div style={{ position: "absolute", left: 1040, top: 700, opacity: prog(f, freqAt, 10, SOFT) }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <Chip text={`#347 · TOP K FREQUENT · k = ${M.topK}`} color={C.cyan} size={22} />
              <span style={{ ...MONO, fontSize: 24, color: C.muted }}>[{(M.topNums as number[]).join(", ")}]</span>
            </div>
            <div style={{ marginTop: 18, display: "flex", gap: 22, alignItems: "flex-end" }}>
              {(M.counts as number[][]).map(([x, c], i) => {
                const t = prog(f, freqAt + 10 + i * 6, 12, EASE_IN_OUT);
                const dropped = (M.log347 as { popped: number | null }[]).some((e) => e.popped === x);
                const gT = dropped ? prog(f, biggestAt + 10, 10, SOFT) : 0;
                return (
                  <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, opacity: 1 - 0.6 * gT }}>
                    <span style={{ ...MONO, fontSize: 22, color: mixCss(C.text, C.red, gT) }}>×{c}</span>
                    <div style={{ width: 70, height: 26 * c * t, background: mixCss(alpha(C.cyan, 0.7), alpha(C.red, 0.6), gT), clipPath: cut(5) }} />
                    <span style={{ fontFamily: FONT.display, fontSize: 34, color: C.text, lineHeight: 1 }}>{x}</span>
                  </div>
                );
              })}
              <span style={{ marginLeft: 20, alignSelf: "center", opacity: prog(f, biggestAt + 20, 10, SOFT) }}>
                <Chip text={`→ [${(M.res347 as number[]).join(", ")}]`} color={C.mint} solid size={26} />
              </span>
            </div>
          </div>
        </div>
      ) : null}
      {/* ---------------- c: 295, two heaps ---------------- */}
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.median.w}
        fontSize={N.widths.median.fs}
        title="LC 295 · running median"
        code={M.medianCode}
        appearAt={medAt}
        disappearAt={cOut}
        keys={[
          { at: medAt, reveal: 10 },
          { at: lowAt, hl: [2, 3], color: C.amber, tag: "LO: MAX-HEAP (−x)" },
          { at: highAt, hl: [3, 4, 5], color: C.cyan, tag: "HI: MIN-HEAP · SIZES WITHIN 1" },
          { at: tipsAt, hl: [7, 8, 9, 10], color: C.mint, tag: "THE MEDIAN: AT THE TOPS" },
        ]}
      />
      {f >= medAt && f < cOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, medAt, cOut, 12, 10) }}>
          <div style={{ position: "absolute", left: 1060, top: 268 }}>
            <Chip text={`#295 · ${PROBLEMS[295].title.toUpperCase()}`} color={C.red} size={22} />
          </div>
          <div style={{ position: "absolute", left: 1060, top: 340, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.amber }}>LO · MAX-HEAP</div>
          <div style={{ position: "absolute", left: 1460, top: 340, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.cyan }}>HI · MIN-HEAP</div>
          <div style={{ position: "absolute", left: 1420, top: 380, width: 3, height: 330, background: alpha(C.text, 0.2) }} />
          {lohi.map((st, k) => {
            const o = prog(f, addAts[k], 10, SOFT) * (k < lohi.length - 1 ? 1 - prog(f, addAts[k + 1], 8, EASE_IN_OUT) : 1);
            if (o <= 0) return null;
            return (
              <div key={k} style={{ ...FULL, opacity: o }}>
                <div style={{ position: "absolute", left: 1060, top: 760, ...MONO, fontSize: 26, color: C.muted }}>add({st.add})</div>
                {[...st.lo].reverse().map((v, i) => (
                  <NumTile key={`l${i}`} x={1340} y={430 + i * 96} w={110} h={80} v={v} color={C.amber} on={i === 0 ? 0.9 : 0.3} />
                ))}
                {st.hi.map((v, i) => (
                  <NumTile key={`h${i}`} x={1500} y={430 + i * 96} w={110} h={80} v={v} color={C.cyan} on={i === 0 ? 0.9 : 0.3} />
                ))}
                <div style={{ position: "absolute", left: 1060, top: 820 }}>
                  <Chip text={`MEDIAN = ${st.lo.length > st.hi.length ? `${st.lo[st.lo.length - 1]} (LO'S TOP)` : `(${st.lo[st.lo.length - 1]} + ${st.hi[0]}) / 2 = ${st.median}`}`} color={C.mint} solid size={26} />
                </div>
              </div>
            );
          })}
          <div style={{ position: "absolute", left: 1420, top: 382, translate: "-50% -100%", ...HEAD, fontSize: 20, letterSpacing: 3, color: C.mint, opacity: prog(f, tipsAt, 10, SOFT) }}>THE TOPS</div>
        </div>
      ) : null}
      {/* ---------------- d: 23, k-way merge ---------------- */}
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.merge.w}
        fontSize={N.widths.merge.fs}
        title="LC 23 · merge k lists"
        code={M.mergeCode}
        appearAt={mergeAt}
        keys={[
          { at: mergeAt, reveal: 11 },
          { at: headsAt, hl: [1, 2], color: C.amber, tag: "ONE HEAD PER LIST" },
          { at: pairsAt, hl: [5], color: C.cyan, tag: "(VALUE, LIST INDEX)" },
          { at: nextAt, hl: [5, 6, 7, 8, 9, 10], color: C.mint, tag: "POP THE SMALLEST, PUSH ITS NEXT" },
        ]}
      />
      {f >= mergeAt ? (
        <div style={{ ...FULL, opacity: prog(f, mergeAt, 12, SOFT) }}>
          <div style={{ position: "absolute", left: 1060, top: 268 }}>
            <Chip text={`#23 · ${PROBLEMS[23].title.toUpperCase()}`} color={C.red} size={22} />
          </div>
          {LISTS.map((l, li) => (
            <React.Fragment key={li}>
              <div style={{ position: "absolute", left: 1060, top: 352 + li * 82, ...MONO, fontSize: 22, color: C.dim }}>L{li}</div>
              {l.map((v, j) => {
                const usedAt = consumeAt(li, j);
                const usedT = usedAt !== null ? prog(f, usedAt, 10, SOFT) : 0;
                const headFrom = j === 0 ? headsAt : consumeAt(li, j - 1);
                const headT = headFrom !== null ? prog(f, headFrom, 10, SOFT) * (1 - usedT) : 0;
                return (
                  <React.Fragment key={j}>
                    <NumTile x={1150 + j * 110} y={364 + li * 82} w={76} h={60} v={v} color={mixCss(C.cyan, C.amber, headT)} on={0.2 + 0.8 * headT} o={1 - 0.75 * usedT} />
                    {j < l.length - 1 ? <div style={{ position: "absolute", left: 1150 + j * 110 + 40, top: 360 + li * 82, ...MONO, fontSize: 22, color: C.dim }}>→</div> : null}
                  </React.Fragment>
                );
              })}
            </React.Fragment>
          ))}
          <div style={{ position: "absolute", left: 1500, top: 340, opacity: prog(f, headsAt, 10, SOFT) }}>
            <Label size={20}>HEAP · ≤ k = 3 PAIRS</Label>
            <div style={{ position: "relative", marginTop: 10, width: 260, height: 3 * 48 }}>
              {log23.map((st, k) => {
                const a = k === 0 ? -1e6 : popAts[k - 1];
                const b = k < popAts.length ? popAts[k] : undefined;
                const o = (k === 0 ? 1 : prog(f, a, 8, SOFT)) * (b !== undefined ? 1 - prog(f, b, 8, EASE_IN_OUT) : 1);
                if (o <= 0) return null;
                return (
                  <div key={k} style={{ position: "absolute", left: 0, top: 0, display: "flex", flexDirection: "column", gap: 8, opacity: o }}>
                    {[0, 1, 2].map((slot) => {
                      const e = st.heap[slot];
                      return (
                        <div key={slot} style={{ height: 40, opacity: e ? 1 : 0.2 }}>
                          {e ? <Pill text={`(${e[0]}, L${e[1]})`} color={slot === 0 ? C.mint : C.amber} solid={slot === 0} size={22} /> : <Pill text="—" color={C.dim} size={22} />}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ position: "absolute", left: 1060, top: 640, ...HEAD, fontSize: 20, letterSpacing: 3, color: C.muted, opacity: prog(f, headsAt + 20, 10, SOFT) }}>MERGED</div>
          {log23.slice(1).map((e, k) => {
            const t = prog(f, popAts[k], 10, SOFT);
            if (t <= 0 || !e.out) return null;
            return <NumTile key={k} x={1100 + k * 86} y={710} w={74} h={60} v={e.out[0]} color={C.mint} on={0.5} o={t} style={{ translate: `0px ${(1 - t) * -20}px` }} />;
          })}
          <div style={{ position: "absolute", left: 1060, top: 780, opacity: prog(f, nextAt + 20, 10, SOFT) }}>
            <Label size={22} color={C.mint}>
              EACH NODE PUSHED AND POPPED ONCE → O(N log k)
            </Label>
          </div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · STRESS TEST — LC 215: a draft that keeps a max-heap of size k       *
 * ======================================================================= */
/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const SN = N.stress;
  const FI = SN.first as { test: number; n: number; nums: number[]; k: number; draft: number; brute: number };
  const PER = SN.perSize as { n: number; bad: number }[];
  /* a */
  const sevenAt = T.word("a", "Step seven");
  const draftAt = T.word("a", "Here's a first draft");
  const soundsAt = T.word("a", "Kth largest sounds like a max-heap");
  const negAt = T.word("a", "So it pushes negated numbers");
  const popsAt = T.word("a", "and pops whenever there are more than k");
  /* b */
  const testAt = T.s.b;
  const tinyAt = T.word("b", "tiny random arrays");
  const sizesAt = T.word("b", "One number, then two, up to six");
  const hundredAt = T.word("b", "A hundred tests per size");
  /* c */
  const failAt = T.s.c;
  const numsAt = T.word("c", "three and seven, with k equal to one");
  const saysAt = T.word("c", "The draft says three");
  const sortAt = T.word("c", "Sorting says seven");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const popBigAt = T.s.d;
  const keepsAt = T.word("d", "So the draft keeps the k smallest");
  const fixAt = T.word("d", "The fix: drop both minus signs");
  const minAt = T.word("d", "and use a min-heap");
  const againAt = T.word("d", "Run it again");
  const passAt = T.word("d", "all six hundred tests pass");
  /* e */
  const enoughAt = T.s.e;
  const drillsAt = T.word("e", "The size-k heap is in the Drills");
  const memoryAt = T.word("e", "Type it from memory");
  const harnessOut = failAt + 40;
  const traceOut = enoughAt - 2;
  const rows: TRow[] = [
    { at: hundredAt + 8, node: <span style={{ ...MONO, fontSize: 22, color: C.muted }}>&gt;&gt;&gt; stress(kth_largest)</span> },
    {
      at: failAt + 2,
      node: (
        <span style={{ ...MONO, fontSize: 22, color: C.mint }}>
          tests 1–{Math.max(1, Math.round(prog(f, failAt + 2, 30, EASE_IN_OUT) * (FI.test - 1)))} ✓ (one number each)
        </span>
      ),
    },
    { at: failAt + 36, node: <span style={{ ...MONO, fontSize: 22, color: C.red }}>test {FI.test} · {FI.n} numbers</span> },
    { at: numsAt, node: <span style={{ ...MONO, fontSize: 22, color: C.text }}>a = [{FI.nums.join(", ")}], k = {FI.k}</span> },
    {
      at: saysAt,
      node: (
        <div style={{ display: "flex", alignItems: "center", gap: 16, ...MONO, fontSize: 22 }}>
          <span style={{ color: C.red }}>draft → {FI.draft}</span>
          <span style={{ color: C.text, opacity: prog(f, sortAt, 10, SOFT) }}>≠ sorting → {FI.brute}</span>
          <span style={{ color: C.red, opacity: prog(f, sortAt + 8, 10, SOFT) }}>✗</span>
        </div>
      ),
    },
    { at: againAt, node: <span style={{ ...MONO, fontSize: 22, color: C.muted }}>&gt;&gt;&gt; stress(kth_largest)   # fixed</span> },
    {
      at: againAt + 8,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 22, color: C.mint, width: "100%" }}>
          <span style={{ width: 280 }}>tests {Math.max(1, Math.round(prog(f, againAt + 8, Math.max(20, passAt - againAt - 8), EASE_IN_OUT) * SN.total))} / {SN.total}</span>
          <span style={{ opacity: prog(f, passAt, 10, SOFT) }}>all pass ✓</span>
        </div>
      ),
    },
  ];
  const maxBad = Math.max(...PER.map((p) => p.bad));
  const DT = SN.dtrace as { op: string; heap: number[] }[];
  const FT = SN.ftrace as { op: string; heap: number[] }[];
  const dAts = [popBigAt + 10, popBigAt + 30, popBigAt + 56];
  const fAts = [minAt + 10, minAt + 26, minAt + 46];
  const TraceRow: React.FC<{ title: string; color: string; at: number; tr: { op: string; heap: number[] }[]; ats: number[]; y: number; result: React.ReactNode; resultAt: number }> = ({ title, color, at, tr, ats, y, result, resultAt }) => (
    <div style={{ position: "absolute", left: 1000, top: y, opacity: prog(f, at, 10, SOFT) }}>
      <Label size={22} color={color}>
        {title}
      </Label>
      <div style={{ marginTop: 14, display: "flex", gap: 18 }}>
        {tr.map((s, i) => (
          <div key={i} style={{ position: "relative", width: 220, opacity: prog(f, ats[i], 10, SOFT), translate: `${(1 - prog(f, ats[i], 10, SOFT)) * 14}px 0px` }}>
            {s.op.startsWith("pop")
              ? (() => {
                  // the popped value leaves its list: up and out
                  const t = prog(f, ats[i] + 4, 26, EASE_IN_OUT);
                  if (t <= 0 || t >= 1) return null;
                  return (
                    <div style={{ position: "absolute", left: 96, top: 34 - 70 * t, width: 76, height: 60, opacity: prog(f, ats[i] + 4, 6, SOFT) * (1 - t * t) }}>
                      <NumTile x={38} y={30} w={76} h={60} v={Number(s.op.split(" ")[1])} color={C.red} on={0.9} size={34} />
                    </div>
                  );
                })()
              : null}
            <div style={{ ...MONO, fontSize: 22, color: s.op.startsWith("pop") ? C.red : C.muted }}>{s.op}</div>
            <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
              {s.heap.map((v, j) => (
                <div key={j} style={{ position: "relative", width: 76, height: 60 }}>
                  <NumTile x={38} y={30} w={76} h={60} v={v} color={j === 0 ? color : C.cyan} on={j === 0 ? 0.8 : 0.2} size={34} />
                </div>
              ))}
            </div>
            <div style={{ marginTop: 6, ...HEAD, fontSize: 16, letterSpacing: 2, color: C.dim }}>{s.heap.length ? `TOP ${s.heap[0]}` : ""}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 12, opacity: prog(f, resultAt, 10, SOFT), translate: `${(1 - prog(f, resultAt, 16, SOFT)) * 60}px 0px` }}>{result}</div>
    </div>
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
        x={150}
        y={250}
        w={N.widths.draft.w}
        fontSize={N.widths.draft.fs}
        title="draft.py · LC 215"
        code={SN.draft}
        appearAt={draftAt - 4}
        keys={[
          { at: draftAt - 4, reveal: 9 },
          { at: soundsAt, hl: [6], color: C.amber, tag: "MAX-HEAP?" },
          { at: negAt, hl: [6, 9], color: C.amber, tag: "PUSH −x · RETURN −heap[0]" },
          { at: popsAt, hl: [7, 8], color: C.amber, tag: "POP PAST k" },
          { at: testAt, hl: [] },
          { at: popBigAt, hl: [7, 8], color: C.red, tag: "POPS THE BIGGEST" },
          { at: fixAt, hl: [6, 9], color: C.mint, tag: "NO MINUS SIGNS: A MIN-HEAP" },
          { at: enoughAt, hl: [] },
        ]}
        edits={[
          { line: 6, text: SN.fix["6"], at: fixAt + 10 },
          { line: 9, text: SN.fix["9"], at: fixAt + 18 },
        ]}
      />
      <CodeBlock
        x={960}
        y={250}
        w={N.widths.harness.w}
        fontSize={N.widths.harness.fs}
        title="stress.py  ·  step 7"
        code={SN.harness}
        appearAt={testAt}
        disappearAt={harnessOut}
        keys={[
          { at: testAt, reveal: 10 },
          { at: tinyAt, hl: [6, 7], color: C.cyan, tag: "TINY RANDOM ARRAYS" },
          { at: sizesAt, hl: [3], color: C.cyan, tag: "1, 2 … 6 NUMBERS" },
          { at: hundredAt, hl: [3, 4], color: C.mint, tag: "100 PER SIZE · SMALL FIRST" },
          { at: failAt - 10, hl: [] },
          { at: failAt, hl: [8, 9], color: C.amber, tag: "STOP AT THE FIRST MISMATCH" },
        ]}
      />
      <Column x={980} y={292} w={820} at={soundsAt} until={testAt - 2}>
        <Label size={22}>THE DRAFT'S REASONING</Label>
        <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 20 }}>
          <RuleLine at={soundsAt + 2} n="1" color={C.amber}>
            “kth largest” sounds like a max-heap
          </RuleLine>
          <RuleLine at={negAt} n="2" color={C.amber}>
            heapq is a min-heap, so push −x
          </RuleLine>
          <RuleLine at={popsAt} n="3" color={C.amber}>
            more than k in the heap? pop
          </RuleLine>
        </div>
        <div style={{ marginTop: 34, opacity: prog(f, popsAt + 30, 12, SOFT) }}>
          <Chip text="LOOKS FINE. TEST IT." color={C.cyan} size={26} />
        </div>
      </Column>
      <Tag at={tinyAt + 6} until={harnessOut} x={960} y={690}>
        <div style={{ ...MONO, fontSize: 22, color: C.muted, lineHeight: 1.55 }}>
          n numbers from 1 to 9, k from 1 to n
          <br />
          oracle: sorted(a)[-k] · seed {SN.seed}
        </div>
      </Tag>
      {f >= failAt + 30 && f < popBigAt + 20 ? (
        <div style={{ position: "absolute", left: 150, top: 690, width: 760, height: 230, opacity: vis(f, failAt + 36, popBigAt, 12, 10), boxShadow: `0 0 ${18 + 14 * pulse(f, 40)}px ${alpha(C.red, 0.32)}`, border: `2px solid ${alpha(C.red, 0.55)}`, boxSizing: "border-box" }} />
      ) : null}
      <Terminal
        x={150}
        y={690}
        w={760}
        h={230}
        title="OUTPUT"
        at={hundredAt + 2}
        rows={rows}
        lineH={36}
        status={
          <Morph
            dur={12}
            dy={8}
            style={{ width: 340, height: 34 }}
            states={[
              { at: -1e6, text: <div style={{ width: 340, height: 34 }} /> },
              { at: hundredAt + 8, text: <div style={{ width: 340, textAlign: "right" }}><Chip text="DRAFT" color={C.amber} size={20} /></div> },
              { at: failAt + 36, text: <div style={{ width: 340, textAlign: "right" }}><Chip text={`FAILS AT TEST ${FI.test}`} color={C.red} solid size={20} /></div> },
              { at: wrongAt, text: <div style={{ width: 340, textAlign: "right" }}><Chip text="WHAT WENT WRONG?" color={C.amber} solid size={20} /></div> },
              { at: againAt, text: <div style={{ width: 340, textAlign: "right" }}><Chip text="FIXED · RERUN" color={C.mint} size={20} /></div> },
              { at: passAt, text: <div style={{ width: 340, textAlign: "right" }}><Chip text={`${SN.total} / ${SN.total}`} color={C.mint} solid size={20} /></div> },
            ]}
          />
        }
      />
      {/* ---------------- c: the failing test, big ---------------- */}
      <Column x={1000} y={300} w={800} at={failAt + 44} until={popBigAt - 4}>
        <Label size={22} color={C.red}>
          TEST {FI.test} · THE FIRST ARRAY WITH {FI.n} NUMBERS
        </Label>
        <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 18 }}>
          {FI.nums.map((v, i) => (
            <div key={i} style={{ position: "relative", width: 130, height: 110, opacity: prog(f, numsAt + i * 6, 10, SOFT) }}>
              <NumTile x={65} y={55} w={130} h={110} v={v} color={v === FI.brute ? C.mint : C.red} on={prog(f, sortAt, 10, SOFT) * (v === FI.brute ? 0.8 : 0) + prog(f, saysAt, 10, SOFT) * (v === FI.draft ? 0.8 : 0)} />
            </div>
          ))}
          <span style={{ marginLeft: 16, opacity: prog(f, numsAt + 14, 10, SOFT) }}>
            <Code size={34} color={C.text}>
              k = {FI.k}
            </Code>
          </span>
        </div>
        <div style={{ marginTop: 34, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ opacity: prog(f, saysAt, 10, SOFT), display: "flex", alignItems: "baseline", gap: 18 }}>
            <Label size={24} color={C.red}>
              THE DRAFT
            </Label>
            <Big size={72} color={C.red}>
              {FI.draft} ✗
            </Big>
          </div>
          <div style={{ opacity: prog(f, sortAt, 10, SOFT), display: "flex", alignItems: "baseline", gap: 18 }}>
            <Label size={24} color={C.mint}>
              SORTING · THE LARGEST
            </Label>
            <Big size={72} color={C.mint}>
              {FI.brute} ✓
            </Big>
          </div>
        </div>
      </Column>
      {/* ---------------- d: the trace of [3, 7], k = 1 ---------------- */}
      {f >= popBigAt && f < traceOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, popBigAt, traceOut, 12, 10) }}>
          <TraceRow
            title="DRAFT · MAX-HEAP (PUSH −x)"
            color={C.red}
            at={popBigAt + 4}
            tr={DT}
            ats={dAts}
            y={262}
            resultAt={keepsAt}
            result={<Chip text={`THE TOP −7 IS THE BIGGEST: POPPED → KEEPS 3 ✗`} color={C.red} size={22} />}
          />
          <TraceRow
            title="FIX · MIN-HEAP (PUSH x)"
            color={C.mint}
            at={minAt + 4}
            tr={FT}
            ats={fAts}
            y={560}
            resultAt={fAts[2] + 14}
            result={<Chip text="POPS THE SMALLEST → KEEPS 7 ✓" color={C.mint} size={22} />}
          />
        </div>
      ) : null}
      {/* ---------------- e: mismatches per size; the Drills ---------------- */}
      <Column x={1000} y={262} w={800} at={enoughAt + 2}>
        <Label size={22}>THE DRAFT · MISMATCHES PER 100 TESTS</Label>
        <div style={{ position: "relative", height: 330, marginTop: 20 }}>
          <div style={{ position: "absolute", left: 0, top: 270, width: 720, height: 3, background: alpha(C.text, 0.25) }} />
          <div style={{ position: "absolute", left: 0, width: 720, top: 322, textAlign: "center", ...HEAD, fontSize: 18, letterSpacing: 4, color: C.dim }}>NUMBERS IN THE ARRAY</div>
          {PER.map((p, k) => {
            const h = (p.bad / maxBad) * 210 * prog(f, enoughAt + 8 + k * 5, 16, EASE_IN_OUT);
            const first = p.n === FI.n;
            const col = first ? C.red : p.bad ? alpha(C.red, 0.55) : C.dim;
            return (
              <React.Fragment key={p.n}>
                <div style={{ position: "absolute", left: 16 + k * 116, top: 270 - h, width: 72, height: Math.max(h, 2), background: `linear-gradient(180deg, ${alpha(col, 0.9)}, ${alpha(col, 0.35)})`, border: p.bad ? `2px solid ${col}` : undefined, boxSizing: "border-box", boxShadow: first ? `0 0 ${16 + 8 * pulse(f, 40)}px ${alpha(C.red, 0.45)}` : undefined }} />
                <div style={{ position: "absolute", left: 16 + k * 116 + 36, top: 270 - h - 38, translate: "-50% 0px", ...MONO, fontSize: 24, color: p.bad ? C.red : C.dim, opacity: prog(f, enoughAt + 14 + k * 5, 10, SOFT) }}>{p.bad}</div>
                <div style={{ position: "absolute", left: 16 + k * 116 + 36, top: 282, translate: "-50% 0px", fontFamily: FONT.display, fontSize: 34, lineHeight: 1, color: first ? C.red : C.muted, whiteSpace: "nowrap" }}>{p.n}</div>
              </React.Fragment>
            );
          })}
        </div>
      </Column>
      <Tag at={enoughAt + 30} x={1000} y={668}>
        <Label size={22} color={C.red}>
          FIRST FAILURE: THE FIRST TEST WITH 2 NUMBERS
        </Label>
      </Tag>
      <Column x={1000} y={710} w={800} at={drillsAt}>
        <div style={{ position: "relative", height: 200, background: C.panel, border: `2px solid ${alpha(C.violet, 0.6)}`, clipPath: cut(20), boxSizing: "border-box" }}>
          <div style={{ position: "absolute", left: 30, top: 26, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.violet }}>DRILLS → TEMPLATE SPRINT</div>
          <div style={{ position: "absolute", left: 30, top: 70, fontFamily: FONT.head, fontWeight: 700, fontSize: 40, color: C.text }}>Heap · top-k largest</div>
          <div style={{ position: "absolute", left: 30, top: 134, opacity: prog(f, memoryAt, 10, SOFT) }}>
            <Chip text="FROM MEMORY · AGAINST A TIMER" color={C.violet} size={22} />
          </div>
        </div>
      </Column>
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
        ruleAts={[T.word("b", "Constraints first"), T.word("b", "Keep only the top k"), T.word("b", "The top is the doorkeeper"), T.word("b", "Flip to a max-heap"), T.word("b", "And stress test")]}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={330}
        lit={{ 1046: T.word("c", "Last Stone Weight"), 295: T.word("c", "Find Median from Data Stream") }}
        tags={{ 703: { text: "IN THIS VIDEO", color: C.mint }, 295: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E12" title="Flood the Map" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E12 · FLOOD THE MAP</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP11_SCENES = {
  open: Open,
  small: Small,
  heap: Heap,
  topk: TopK,
  prove: Prove,
  template: Template,
  stress: Stress,
  outro: Outro,
};
