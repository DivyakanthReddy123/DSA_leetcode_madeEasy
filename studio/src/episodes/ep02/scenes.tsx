import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, SYNTAX, cut } from "../../theme";
import { alpha, countUp, EASE_IN, EASE_IN_OUT, fmtInt, frameSeed, mix, mixColor, prog, pulse, rand } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { ArrayRow } from "../../components/ArrayRow";
import { Counter, EpisodeTitle, KeyLine, MatchCards, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { fibTree, layoutTree, TreeLayout } from "../../components/Tree";
import {
  bbox,
  EDGE_IDLE,
  FibTreeView,
  FIBV,
  Layer,
  memoSpec,
  NODE_GHOST,
  NODE_IDLE,
  NodeBadge,
  NodeState,
  nOf,
  Pow,
  Txt,
  V,
  ValuePill,
  VISITED,
  XY,
} from "./parts";

/* ======================================================================= *
 * 01 · COLD OPEN                                                           *
 * ======================================================================= */
const FIB_NAIVE = `def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)`;

/** Shockwave + sparks when the call counter lands. */
const Burst: React.FC<{ at: number; cx: number; cy: number }> = ({ at, cx, cy }) => {
  const f = useCurrentFrame();
  if (f < at || f > at + 36) return null;
  const t = prog(f, at, 34);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
      <ellipse cx={cx} cy={cy} rx={160 + 900 * t} ry={90 + 380 * t} fill="none" stroke={C.red} strokeWidth={8 * (1 - t) + 1} opacity={0.85 * (1 - t)} />
      <ellipse cx={cx} cy={cy} rx={120 + 600 * t} ry={70 + 250 * t} fill="none" stroke={C.text} strokeWidth={2} opacity={0.4 * (1 - t)} />
      {Array.from({ length: 32 }).map((_, i) => {
        const ang = (i / 32) * Math.PI * 2 + rand(i + 3) * 0.2;
        const r1 = 200 + 700 * t * (0.55 + 0.6 * rand(i + 40));
        const r2 = r1 + 70 * (1 - t) + 12;
        return (
          <line
            key={i}
            x1={cx + Math.cos(ang) * r1}
            y1={cy + Math.sin(ang) * r1 * 0.45}
            x2={cx + Math.cos(ang) * r2}
            y2={cy + Math.sin(ang) * r2 * 0.45}
            stroke={i % 3 === 0 ? C.amber : C.red}
            strokeWidth={4}
            strokeLinecap="round"
            opacity={1 - t}
          />
        );
      })}
    </svg>
  );
};

export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const codeAt = T.s.b;
  const linesAt = T.word("b", "three lines");
  const seqAt = T.word("b", "Fibonacci number");
  const innocentAt = T.word("b", "completely innocent");
  const callAt = T.s.c + 2;
  const guessAt = T.word("c", "guess");
  const qAt = T.word("c", "How many function calls");
  const boomAt = T.s.d;
  const landAt = boomAt + 38;
  const threeAt = T.word("d", "For a three-line");
  const whereAt = T.word("d", "where they come from");
  const qOut = f < boomAt ? 1 : 1 - prog(f, boomAt, 5);
  const shake = f >= boomAt && f < landAt + 10 ? (rand(frameSeed(f) * 7 + 1) - 0.5) * 12 * (1 - prog(f, landAt, 10)) : 0;
  return (
    <>
      <Burst at={landAt} cx={960} cy={765} />
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />
      <CodeBlock
        x={460}
        y={170}
        w={1000}
        fontSize={40}
        title="fib.py"
        code={FIB_NAIVE}
        appearAt={codeAt}
        accent={C.dim}
        keys={[
          { at: codeAt, reveal: 1 },
          { at: codeAt + 8, reveal: 4 },
          { at: linesAt, hl: [2, 3, 4], color: C.muted, tag: "3 LINES" },
          { at: innocentAt, hl: [2, 3, 4], color: C.muted, tag: "LOOKS INNOCENT" },
          { at: T.s.c, hl: [] },
          { at: threeAt, hl: [2, 3, 4], color: C.red, tag: "3 LINES" },
          { at: whereAt, hl: [4], color: C.red, tag: "2 CALLS · EVERY CALL" },
        ]}
        marks={[{ line: 4, text: "fib(n - 1) + fib(n - 2)", color: C.red, from: whereAt + 8 }]}
      />
      <ArrayRow
        x={542}
        y={598}
        values={[0, 1, 1, 2, 3, 5, 8, 13, 21]}
        cellW={84}
        cellH={84}
        gap={10}
        fontSize={46}
        label="fib(n)"
        fillAt={Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i, seqAt + 6 + i * 4]))}
        appearAt={seqAt - 4}
        disappearAt={T.s.c - 8}
      />
      {f >= callAt ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, translate: `${shake}px 0px` }}>
          <Txt x={960} y={588} w={900} align="center" at={callAt} font={FONT.mono} weight={500} size={58}>
            <span style={{ color: C.dim }}>{">>> "}</span>
            <span style={{ color: SYNTAX.fn }}>fib</span>
            <span style={{ color: SYNTAX.punct }}>(</span>
            <span style={{ color: SYNTAX.number }}>30</span>
            <span style={{ color: SYNTAX.punct }}>)</span>
          </Txt>
          {f >= guessAt && qOut > 0 ? (
            <div
              style={{
                position: "absolute",
                left: 0,
                width: 1920,
                top: 668,
                textAlign: "center",
                fontFamily: FONT.display,
                fontSize: 190,
                lineHeight: 1,
                color: C.amber,
                opacity: prog(f, guessAt, 10) * qOut,
                textShadow: `0 0 ${24 + 26 * pulse(f, 30)}px ${alpha(C.amber, 0.55)}`,
              }}
            >
              ??
            </div>
          ) : null}
          <Counter x={0} y={668} w={1920} at={boomAt} dur={38} from={0} to={2692537} fontSize={190} color={C.red} glitch />
          <Txt x={960} y={872} w={900} align="center" at={qAt} size={32} color={C.muted} ls={10}>
            FUNCTION CALLS
          </Txt>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 02 · TWO CALLS MAKE A TREE                                               *
 * ======================================================================= */
const L4 = layoutTree(fibTree(4), { x: 760, y: 330, w: 800, h: 450 });
const L5 = layoutTree(fibTree(5), { x: 210, y: 300, w: 1500, h: 540 });

export const TreeScene: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;

  // ---- part 1: one call each = a line; two calls each = a tree -----------------------
  const c0 = T.s.a + 12;
  const capA = T.word("a", "called itself once");
  const lineAt = T.word("a", "straight line");
  const swapAt = T.word("b", "fib calls itself twice");
  const morphAt = T.word("b", "twice");
  const treeAt = T.word("b", "It makes a tree");
  const p1Out = T.s.c - 4;
  const m = prog(f, morphAt, 22, EASE_IN_OUT);
  const CHX = 1110;
  const SPINE4 = ["r", "rL", "rLL", "rLLL"];
  const pos4: Record<string, XY> = {};
  L4.nodes.forEach((n) => (pos4[n.id] = SPINE4.includes(n.id) ? { x: mix(CHX, n.x, m), y: n.y } : { x: n.x, y: n.y }));
  const NEW4 = ["rR", "rLR", "rLLR", "rRL", "rRR"];
  const appear4: Record<string, number> = {
    r: c0,
    rL: c0 + 9,
    rLL: c0 + 18,
    rLLL: c0 + 27,
    rR: morphAt + 16,
    rLR: morphAt + 22,
    rLLR: morphAt + 28,
    rRL: morphAt + 36,
    rRR: morphAt + 40,
  };
  const labels4 = f < swapAt + 3 ? { r: "f(4)", rL: "f(3)", rLL: "f(2)", rLLL: "f(1)" } : undefined;
  const states4: Record<string, NodeState[]> = {};
  const edges4: Record<string, NodeState[]> = {};
  NEW4.forEach((id) => {
    states4[id] = [
      { at: appear4[id], color: C.red, tint: 0.16 },
      { at: treeAt + 30, color: NODE_IDLE, tint: 0 },
    ];
    edges4[id] = [
      { at: appear4[id], color: C.red, tint: 0.6 },
      { at: treeAt + 30, color: EDGE_IDLE, tint: 0 },
    ];
  });

  // ---- part 2: grow fib(5) level by level -------------------------------------------
  const lv = [
    T.word("c", "for fib of five"),
    T.word("c", "needs fib of four"),
    T.word("c", "Fib of four needs"),
    T.word("c", "And so on"),
    T.word("c", "down to the base cases"),
  ];
  const appear5: Record<string, number> = {};
  L5.levels.forEach((ids, d) => ids.forEach((id, i) => (appear5[id] = lv[d] + i * 3)));
  const baseAt = T.word("c", "zero and one");

  // DFS cursor (pre-order)
  const d0 = T.s.d + 8;
  const dLeft = T.word("d", "left side");
  const dTouch = T.word("d", "touches the right");
  const pre = L5.pre;
  const cur: { at: number; id: string }[] = [];
  for (let i = 0; i < 5; i++) cur.push({ at: Math.round(mix(d0, dLeft, i / 4)), id: pre[i] });
  for (let i = 5; i < 10; i++) cur.push({ at: Math.round(mix(dLeft + 9, dTouch - 9, (i - 5) / 4)), id: pre[i] });
  for (let i = 10; i < 15; i++) cur.push({ at: dTouch + (i - 10) * 8, id: pre[i] });
  const visitAt: Record<string, number> = {};
  cur.forEach((c) => (visitAt[c.id] = c.at));

  // returns (post-order)
  const e0 = T.s.e + 8;
  const eFive = T.word("e", "five");
  const retAt: Record<string, number> = {};
  L5.post.forEach((id, i) => (retAt[id] = Math.round(mix(e0, eFive, i / 14))));

  const states5: Record<string, NodeState[]> = {};
  const values5: Record<string, ValuePill> = {};
  L5.nodes.forEach((n) => {
    const list: NodeState[] = [];
    if (n.isLeaf) {
      list.push({ at: baseAt, color: C.mint, tint: 0.16 });
      list.push({ at: T.s.d, color: NODE_IDLE, tint: 0 });
    }
    list.push({ at: visitAt[n.id], color: VISITED, tint: 0.07 });
    list.push({ at: retAt[n.id], color: C.mint, tint: 0.12 });
    states5[n.id] = list;
    values5[n.id] = { at: retAt[n.id], text: String(FIBV[nOf(n.label)]) };
  });
  const pings5 = [
    { at: T.word("e", "One"), id: "rLLLL" },
    { at: T.word("e", "one,"), id: "rLLL" },
    { at: T.word("e", "two, three"), id: "rLL" },
    { at: T.word("e", "three"), id: "rL" },
    { at: eFive, id: "r" },
  ];
  const nCalls = cur.filter((c) => c.at <= f).length;
  const root = L5.byId.r;

  return (
    <>
      {/* part 1 */}
      <FibTreeView
        layout={L4}
        pos={pos4}
        labels={labels4}
        appear={appear4}
        states={states4}
        edgeStates={edges4}
        pings={SPINE4.map((id) => ({ at: swapAt, id, color: C.red }))}
        opacity={1 - prog(f, p1Out, 12)}
      />
      <Layer at={capA} until={swapAt}>
        <div style={{ position: "absolute", left: 170, top: 372 }}>
          <Chip text="EPISODE 01" color={C.muted} />
        </div>
        <Txt x={170} y={426} at={capA} size={60} weight={800}>
          ONE CALL EACH
        </Txt>
        <Txt x={170} y={500} at={lineAt} size={42} color={C.muted}>
          = A STRAIGHT LINE
        </Txt>
      </Layer>
      <Layer at={swapAt} until={p1Out}>
        <div style={{ position: "absolute", left: 170, top: 372 }}>
          <Chip text="FIB" color={C.red} />
        </div>
        <Txt x={170} y={426} at={swapAt} size={60} weight={800}>
          TWO CALLS EACH
        </Txt>
        <Txt x={170} y={500} at={treeAt} size={42} color={C.red}>
          = A TREE
        </Txt>
      </Layer>

      {/* part 2 — establishing: the whole fib(5) tree drawn ghosted on "Let's grow the tree"; each level turns solid on its cue */}
      {f >= T.s.c && f < lv[4] + 40 ? (
        <FibTreeView layout={L5} appear={Object.fromEntries(L5.nodes.map((n) => [n.id, T.s.c + n.depth * 3]))} base={{ color: NODE_GHOST, dim: true }} />
      ) : null}
      <FibTreeView
        layout={L5}
        appear={appear5}
        states={states5}
        values={values5}
        cursor={cur}
        cursorUntil={T.s.e}
        pings={pings5}
      />
      <Layer at={baseAt} until={T.s.d}>
        <div style={{ position: "absolute", left: 1440, top: 900 }}>
          <Chip text="BASE CASES · n < 2" color={C.mint} size={26} />
        </div>
      </Layer>
      <Layer at={d0} fade={10}>
        <div style={{ position: "absolute", left: 1500, top: 872, width: 300, textAlign: "right", whiteSpace: "nowrap" }}>
          <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 26, letterSpacing: 5, color: C.muted, marginRight: 18 }}>CALLS</span>
          <span style={{ fontFamily: FONT.display, fontSize: 80, lineHeight: 1, color: f < T.s.e ? C.red : C.text }}>{nCalls}</span>
        </div>
      </Layer>
      <Layer at={eFive + 6}>
        <div style={{ position: "absolute", left: root.x + 92, top: root.y - 24 }}>
          <Chip text="fib(5) = 5" color={C.mint} size={30} />
        </div>
      </Layer>
    </>
  );
};

/* ======================================================================= *
 * 03 · COUNTING THE DAMAGE                                                 *
 * ======================================================================= */
const LC = layoutTree(fibTree(5), { x: 300, y: 330, w: 800, h: 480 });
const ACT = [1, 2, 4, 6, 2];
const BV = [177, 21891, 2692537, 331160281];

export const Count: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;

  // ---- a: level counts --------------------------------------------------------------
  const appearC: Record<string, number> = {};
  LC.levels.forEach((ids, d) => ids.forEach((id) => (appearC[id] = 2 + d * 3)));
  const row0 = T.word("a", "count the nodes") + 6;
  const rowAt = (d: number) => row0 + d * 12;
  const capAt = T.word("a", "up to twice");
  const tableOut = T.s.b + 2;
  const pingsC: { at: number; id: string; color?: string }[] = [];
  LC.levels.forEach((ids, d) => ids.forEach((id) => pingsC.push({ at: rowAt(d), id, color: C.text })));

  // ---- b/c: rule of thumb --------------------------------------------------------------
  const ruleAt = T.word("b", "rule of thumb");
  const bAt = T.word("b", "branches b ways");
  const dAt = T.word("b", "d levels deep");
  const fAt = T.word("b", "roughly b to the d");
  const twoAt = T.word("c", "two ways");
  const nAt = T.word("c", "n levels deep");
  const twoNAt = T.word("c", "two to the n");
  const expAt = T.word("c", "Exponential");
  const part1Out = T.s.d - 6;
  const edgesC: Record<string, NodeState[]> = {
    rL: [{ at: bAt, color: C.red, tint: 1 }],
    rR: [{ at: bAt, color: C.red, tint: 1 }],
  };
  const rootC = LC.byId.r;
  const LVY = LC.levels.map((ids) => LC.byId[ids[0]].y);
  const sw = prog(f, twoNAt, 12);

  // ---- d/e: the bars --------------------------------------------------------------------
  const barAt = [T.word("d", "Fib of ten"), T.word("d", "Fib of twenty"), T.word("d", "Fib of thirty"), T.word("d", "Fib of forty")];
  const z1 = prog(f, barAt[1] + 14, 24, EASE_IN_OUT);
  const z2 = prog(f, barAt[2] + 14, 24, EASE_IN_OUT);
  let lr = Math.log(177 / 720);
  lr = mix(lr, Math.log(21891 / 1180), z1);
  lr = mix(lr, Math.log(2692537 / 1180), z2);
  const perPx = Math.exp(lr);
  const X0 = 400;
  const ROWY = [300, 445, 590, 735];
  const BH = 76;
  const blow = prog(f, barAt[3], 34, EASE_IN);
  const passedAt = barAt[3] + 26;
  const barsOut = T.cpEnd.cp2 - 12;
  const shakeB = f >= passedAt && f < passedAt + 18 ? (rand(frameSeed(f) * 3 + 7) - 0.5) * 14 * (1 - prog(f, passedAt, 18)) : 0;
  const tenAt = T.word("e", "goes up by ten");
  const hundredAt = T.word("e", "more than a hundred");
  const explAt = T.word("e", "explosion");

  // ---- g: 3^10 ------------------------------------------------------------------------
  const gAt = T.s.g;
  const g59 = T.word("g", "fifty-nine thousand") - 12;
  const gCap = T.word("g", "Branching factor");

  return (
    <>
      {/* tree + level table + rule of thumb */}
      <Layer at={0} until={part1Out} fade={8}>
        <FibTreeView layout={LC} appear={appearC} edgeStates={edgesC} pings={pingsC} nodeW={96} nodeH={44} fontSize={21} />
        {/* level table */}
        <Layer at={row0 - 6} until={tableOut}>
          <Txt x={1185} y={262} at={row0 - 6} size={26} color={C.muted} ls={6}>
            CALLS PER LEVEL
          </Txt>
          <Txt x={1625} y={262} at={capAt} size={26} color={C.muted} ls={6}>
            MAX
          </Txt>
          {LVY.map((y, d) => {
            const at = rowAt(d);
            if (f < at) return null;
            const cap = 2 ** d;
            return (
              <div key={d}>
                {Array.from({ length: cap }).map((_, k) => {
                  const filled = k < ACT[d];
                  const a = filled ? at + k : capAt + d * 5 + (k - ACT[d]);
                  const t = prog(f, a, 8);
                  return (
                    <div
                      key={k}
                      style={{
                        position: "absolute",
                        left: 1185 + k * 22,
                        top: y - 8,
                        width: 16,
                        height: 16,
                        opacity: t,
                        scale: String(0.4 + 0.6 * t),
                        background: filled ? C.text : "transparent",
                        border: filled ? "none" : `2px solid ${C.dim}`,
                        boxSizing: "border-box",
                        rotate: "45deg",
                      }}
                    />
                  );
                })}
                <div
                  style={{
                    position: "absolute",
                    left: 1540,
                    width: 60,
                    top: y - 30,
                    textAlign: "right",
                    fontFamily: FONT.display,
                    fontSize: 60,
                    lineHeight: 1,
                    color: C.text,
                    opacity: prog(f, at, 10),
                  }}
                >
                  {ACT[d]}
                </div>
                {f >= capAt + d * 5 ? (
                  <div
                    style={{
                      position: "absolute",
                      left: 1625,
                      top: y - 22,
                      fontFamily: FONT.display,
                      fontSize: 46,
                      lineHeight: 1,
                      color: C.dim,
                      opacity: prog(f, capAt + d * 5, 10),
                      whiteSpace: "nowrap",
                    }}
                  >
                    {`/ ${cap}`}
                  </div>
                ) : null}
                {d > 0 && f >= capAt + d * 5 ? (
                  <div
                    style={{
                      position: "absolute",
                      left: 1738,
                      top: (LVY[d - 1] + y) / 2 - 16,
                      fontFamily: FONT.head,
                      fontWeight: 800,
                      fontSize: 28,
                      color: C.amber,
                      opacity: prog(f, capAt + d * 5, 10),
                      whiteSpace: "nowrap",
                    }}
                  >
                    ×2
                  </div>
                ) : null}
              </div>
            );
          })}
          <Txt x={1185} y={872} at={rowAt(4) + 14} size={30} color={C.muted} ls={5}>
            TOTAL <span style={{ fontFamily: FONT.display, fontSize: 60, color: C.text, letterSpacing: 2, marginLeft: 12 }}>15 CALLS</span>
          </Txt>
        </Layer>

        {/* b = 2 marker + depth ruler on the tree */}
        <Txt x={rootC.x + 64} y={rootC.y - 56} at={bAt} size={48} font={FONT.body} weight={600} color={C.red}>
          <V>b</V> = 2
        </Txt>
        {f >= dAt ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: prog(f, dAt, 12) }}>
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              <line x1={215} y1={LVY[0]} x2={215} y2={LVY[0] + (LVY[4] - LVY[0]) * prog(f, dAt, 18)} stroke={C.amber} strokeWidth={4} />
              {LVY.map((y, d) => (
                <line key={d} x1={203} y1={y} x2={227} y2={y} stroke={C.amber} strokeWidth={4} opacity={prog(f, dAt + d * 3, 8)} />
              ))}
            </svg>
            <div style={{ position: "absolute", left: 96, top: (LVY[1] + LVY[2]) / 2 - 28, fontFamily: FONT.body, fontWeight: 600, fontSize: 46, lineHeight: 1, color: C.amber, whiteSpace: "nowrap" }}>
              <V>d</V> = 4
            </div>
          </div>
        ) : null}

        {/* formula panel */}
        <Txt x={1180} y={270} at={ruleAt} size={28} color={C.muted} ls={7}>
          RULE OF THUMB
        </Txt>
        {f >= fAt ? (
          <div style={{ position: "absolute", left: 1180, top: 318, fontFamily: FONT.display, fontSize: 132, lineHeight: 1, color: C.text, whiteSpace: "nowrap" }}>
            <span style={{ opacity: prog(f, fAt, 12) }}>CALLS ≈ </span>
            <span style={{ position: "relative", display: "inline-block" }}>
              <span style={{ opacity: prog(f, fAt + 6, 12) * (1 - sw) }}>
                <Pow b={<V color={C.red}>b</V>} e={<V color={C.amber}>d</V>} scale={0.6} />
              </span>
              <span style={{ position: "absolute", left: 0, top: 0, opacity: sw }}>
                <Pow b={<span style={{ color: C.red }}>2</span>} e={<V color={C.amber}>n</V>} scale={0.62} />
              </span>
            </span>
          </div>
        ) : null}
        {[
          { at: bAt, sym: "b", col: C.red, val: <>= 2</>, valAt: twoAt, text: "WAYS EACH CALL BRANCHES", y: 490 },
          { at: dAt, sym: "d", col: C.amber, val: <>≈ <V>n</V></>, valAt: nAt, text: "LEVELS DEEP", y: 560 },
        ].map((r) =>
          f >= r.at ? (
            <div key={r.sym} style={{ position: "absolute", left: 1186, top: r.y, display: "flex", alignItems: "baseline", gap: 16, opacity: prog(f, r.at, 12), whiteSpace: "nowrap" }}>
              <span style={{ fontFamily: FONT.body, fontSize: 58, lineHeight: 1, color: r.col, width: 40 }}>
                <V>{r.sym}</V>
              </span>
              <span style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 46, lineHeight: 1, color: r.col, width: 100, opacity: prog(f, r.valAt, 10) }}>{r.val}</span>
              <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: C.muted }}>{r.text}</span>
            </div>
          ) : null,
        )}
        <Txt x={1186} y={640} at={fAt + 40} until={twoAt} size={30} color={C.muted} ls={2}>
          fib(5): <Pow b="2" e="4" /> = 16 ≈ 15 CALLS
        </Txt>
        {f >= expAt ? (
          <div
            style={{
              position: "absolute",
              left: 1180,
              top: 680,
              width: 560,
              padding: "24px 30px",
              boxSizing: "border-box",
              background: alpha(C.red, 0.1),
              border: `3px solid ${C.red}`,
              clipPath: cut(20),
              opacity: prog(f, expAt, 12),
              scale: String(1.15 - 0.15 * prog(f, expAt, 12)),
            }}
          >
            <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 8, color: C.muted }}>EXPONENTIAL</div>
            <div style={{ fontFamily: FONT.display, fontSize: 120, lineHeight: 1, color: C.red, marginTop: 10 }}>
              O(<Pow b="2" e={<V>n</V>} scale={0.62} />)
            </div>
          </div>
        ) : null}
      </Layer>

      {/* the bars */}
      <Layer at={barAt[0] - 10} until={barsOut}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, translate: `${shakeB}px 0px` }}>
          <Txt x={X0} y={250} at={barAt[0] - 10} size={24} color={C.muted} ls={6}>
            CALLS MADE BY THE NAIVE fib(n)
          </Txt>
          {BV.map((v, i) => {
            if (f < barAt[i]) return null;
            const y = ROWY[i];
            const g = prog(f, barAt[i], 16);
            const wPx = i < 3 ? Math.max(4, (v * g) / perPx) : Math.max(4, (2300 - X0) * blow);
            const shown = i < 3 ? Math.round(v * g) : Math.round(mix(2692537, v, blow));
            const labelX = Math.min(X0 + wPx + 22, 1330);
            const off = i === 3 && X0 + wPx > 1920;
            return (
              <div key={i} style={{ opacity: prog(f, barAt[i], 8) }}>
                <div style={{ position: "absolute", left: 150, top: y + 12, fontFamily: FONT.mono, fontSize: 40, color: C.text, whiteSpace: "nowrap" }}>
                  fib({10 * (i + 1)})
                </div>
                <div
                  style={{
                    position: "absolute",
                    left: X0,
                    top: y,
                    width: wPx,
                    height: BH,
                    background: i === 3 ? `linear-gradient(90deg, ${C.redDeep}, ${C.red})` : alpha(C.red, 0.75),
                    boxShadow: i === 3 ? `0 0 40px ${alpha(C.red, 0.5)}` : undefined,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: i === 3 ? X0 + 24 : labelX,
                    top: y + 8,
                    padding: "6px 14px 2px",
                    background: alpha(C.bg, 0.86),
                    clipPath: cut(8),
                    fontFamily: FONT.display,
                    fontSize: 58,
                    lineHeight: 1,
                    letterSpacing: 2,
                    color: i === 3 ? C.text : C.text,
                    whiteSpace: "nowrap",
                  }}
                >
                  {fmtInt(shown)}
                </div>
                {off ? (
                  <div
                    style={{
                      position: "absolute",
                      left: 1560,
                      top: y + 14,
                      fontFamily: FONT.head,
                      fontWeight: 800,
                      fontSize: 30,
                      letterSpacing: 4,
                      color: C.bg,
                      opacity: 0.55 + 0.45 * pulse(f, 14),
                      whiteSpace: "nowrap",
                    }}
                  >
                    OFF THE CHART ▶
                  </div>
                ) : null}
              </div>
            );
          })}
          {[0, 1, 2].map((i) => {
            const at10 = tenAt + i * 6;
            const at100 = hundredAt + i * 8;
            if (f < at10) return null;
            const y = ROWY[i] + BH + (ROWY[i + 1] - ROWY[i] - BH) / 2 - 20;
            return (
              <div key={i} style={{ position: "absolute", left: 150, top: y, display: "flex", alignItems: "center", gap: 14, whiteSpace: "nowrap" }}>
                <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 26, letterSpacing: 2, color: C.muted, opacity: prog(f, at10, 10) }}>▼ n + 10</span>
                {f >= at100 ? (
                  <span
                    style={{
                      fontFamily: FONT.display,
                      fontSize: 44,
                      lineHeight: 1,
                      color: C.bg,
                      background: C.amber,
                      padding: "4px 12px 0",
                      clipPath: cut(7),
                      opacity: prog(f, at100, 8),
                      scale: String(1.3 - 0.3 * prog(f, at100, 10)),
                    }}
                  >
                    ×123
                  </span>
                ) : null}
              </div>
            );
          })}
          <Stamp text="THAT'S THE EXPLOSION" at={explAt - 4} x={980} y={318} size={66} />
        </div>
      </Layer>

      {/* g: 3^10 */}
      <Layer at={gAt}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 360,
            width: 1920,
            display: "flex",
            justifyContent: "center",
            alignItems: "baseline",
            gap: 40,
            fontFamily: FONT.display,
            fontSize: 210,
            lineHeight: 1,
            color: C.text,
            whiteSpace: "nowrap",
          }}
        >
          <span>
            <Pow b={<span style={{ color: C.red }}>3</span>} e={<span style={{ color: C.amber }}>10</span>} />
          </span>
          <span style={{ color: C.dim, opacity: prog(f, g59, 10) }}>=</span>
          <span style={{ display: "inline-block", width: 560, textAlign: "left", opacity: prog(f, g59, 8) }}>{fmtInt(countUp(f, g59, 26, 0, 59049))}</span>
        </div>
        <div style={{ position: "absolute", left: 0, top: 640, width: 1920, display: "flex", justifyContent: "center", gap: 26 }}>
          <div style={{ opacity: prog(f, gAt + 10, 10) }}>
            <Chip text="b = 3 CALLS EACH" color={C.red} size={30} />
          </div>
          <div style={{ opacity: prog(f, gAt + 18, 10) }}>
            <Chip text="d = 10 LEVELS" color={C.amber} size={30} />
          </div>
        </div>
        <Txt x={960} y={740} w={1400} align="center" at={gCap} size={40} color={C.muted} ls={10}>
          BRANCHING FACTOR <span style={{ color: C.text }}>^</span> DEPTH
        </Txt>
      </Layer>
    </>
  );
};

/* ======================================================================= *
 * 04 · SPOT THE REPEATS                                                    *
 * ======================================================================= */
const LR = layoutTree(fibTree(5), { x: 210, y: 300, w: 1500, h: 500 });
const DUPS: { ids: string[]; badge: string }[] = [
  { ids: ["rLL", "rR"], badge: "×2" },
  { ids: ["rLLL", "rLR", "rRL"], badge: "×3" },
  { ids: ["rLLLL", "rLLR", "rLRL", "rRLL", "rRR"], badge: "×5" },
  { ids: ["rLLLR", "rLRR", "rRLR"], badge: "×3" },
];

export const Repeats: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const appear: Record<string, number> = {};
  LR.levels.forEach((ids, d) => ids.forEach((id, i) => (appear[id] = T.s.a + 2 + d * 5 + i * 2)));
  const groupAt = [T.s.b + 6, T.word("b", "Fib of two"), T.word("b", "Fib of one"), T.word("b", "again and again")];
  const states: Record<string, NodeState[]> = {};
  const badges: Record<string, NodeBadge> = {};
  const pings: { at: number; id: string; color?: string }[] = [];
  DUPS.forEach((g, gi) =>
    g.ids.forEach((id, k) => {
      const at = groupAt[gi] + k * 3;
      states[id] = [{ at, color: C.amber, tint: gi === 3 ? 0.1 : 0.18 }];
      badges[id] = { at: at + 4, text: g.badge, color: C.amber };
      pings.push({ at, id, color: C.amber });
    }),
  );
  const sameAt = T.word("b", "exact same problem");
  const nameAt = T.word("c", "Overlapping subproblems");
  const fixAt = T.word("c", "there's a fix");
  const boxA = bbox(LR, ["rLL", "rLLL", "rLLR", "rLLLL", "rLLLR"], 130, 56, 30);
  const boxB = bbox(LR, ["rR", "rRL", "rRR", "rRLL", "rRLR"], 130, 56, 30);
  const tName = prog(f, nameAt, 12);
  return (
    <>
      <FibTreeView layout={LR} appear={appear} states={states} badges={badges} pings={pings} />
      <Layer at={sameAt} until={nameAt - 6}>
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          {[boxA, boxB].map((b, i) => (
            <rect
              key={i}
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill={alpha(C.amber, 0.04)}
              stroke={C.amber}
              strokeWidth={3}
              strokeDasharray="14 10"
              strokeDashoffset={-f * 0.8}
              opacity={prog(f, sameAt + i * 10, 12)}
            />
          ))}
        </svg>
        <Txt x={boxA.x} y={boxA.y + boxA.h + 10} at={sameAt} size={26} color={C.amber} ls={4}>
          fib(3) · SOLVED HERE…
        </Txt>
        <Txt x={boxB.x} y={boxB.y + boxB.h + 10} at={sameAt + 10} size={26} color={C.amber} ls={4}>
          …AND SOLVED AGAIN
        </Txt>
      </Layer>
      {f >= nameAt ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: 872,
            textAlign: "center",
            fontFamily: FONT.display,
            fontSize: 84,
            lineHeight: 1,
            letterSpacing: 4,
            color: C.text,
            opacity: Math.min(1, tName * 1.5),
            scale: String(1.6 - 0.6 * tName),
            textShadow: `0 0 34px ${alpha(C.amber, 0.45)}`,
            whiteSpace: "nowrap",
          }}
        >
          OVERLAPPING <span style={{ color: C.amber }}>SUBPROBLEMS</span>
        </div>
      ) : null}
      <Layer at={fixAt}>
        <div style={{ position: "absolute", left: 1490, top: 890 }}>
          <Chip text="THERE'S A FIX →" color={C.mint} size={28} />
        </div>
      </Layer>
    </>
  );
};

/* ======================================================================= *
 * 05 · WRITE IT DOWN (memoization)                                         *
 * ======================================================================= */
const MEMO_CODE = `memo = {}

def fib(n):
    if n in memo:
        return memo[n]
    if n < 2:
        return n
    memo[n] = fib(n - 1) + fib(n - 2)
    return memo[n]`;
const CACHE_CODE = `from functools import cache

@cache
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)`;
const LM = layoutTree(fibTree(5), { x: 230, y: 300, w: 1010, h: 520 });
const MEMO_X = 1400;
const MEMO_Y = 262;
const MEMO_ROW = 54;

/** The memo dictionary as a notebook panel. */
const MemoPanel: React.FC<{
  at: number;
  until?: number;
  entries: { k: number; v: number; at: number }[];
  hits: { k: number; at: number }[];
}> = ({ at, until, entries, hits }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const out = until !== undefined ? prog(f, until, 12) : 0;
  if (out >= 1) return null;
  const shown = entries.filter((e) => f >= e.at);
  const nAnim = entries.reduce((acc, e) => acc + prog(f, e.at, 10), 0);
  const top = MEMO_Y + 76;
  return (
    <div
      style={{
        position: "absolute",
        left: MEMO_X,
        top: MEMO_Y,
        width: 390,
        height: 486,
        opacity: t * (1 - out),
        translate: `${(1 - t) * 30}px 0px`,
        background: C.panel,
        clipPath: cut(18),
        borderTop: `3px solid ${C.amber}`,
      }}
    >
      <div style={{ position: "absolute", left: 28, top: 22, fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 6, color: C.amber, whiteSpace: "nowrap" }}>
        MEMO <span style={{ color: C.muted, fontWeight: 600 }}>· THE NOTEBOOK</span>
      </div>
      <div style={{ position: "absolute", left: 28, top: top - MEMO_Y, fontFamily: FONT.mono, fontSize: 34, color: C.text, whiteSpace: "pre" }}>
        <span style={{ color: SYNTAX.ident }}>memo</span>
        <span style={{ color: SYNTAX.punct }}> = {"{"}</span>
      </div>
      {shown.map((e, i) => {
        const te = prog(f, e.at, 10);
        const hit = hits.find((h) => h.k === e.k && f >= h.at && f < h.at + 44);
        const hT = hit ? Math.min(prog(f, hit.at, 6), 1 - prog(f, hit.at + 34, 10)) : 0;
        return (
          <div
            key={e.k}
            style={{
              position: "absolute",
              left: 14,
              top: top - MEMO_Y + (i + 1) * MEMO_ROW - 6,
              width: 362,
              height: MEMO_ROW - 4,
              background: hT > 0 ? alpha(C.amber, 0.22 * hT) : alpha(C.mint, 0.14 * (1 - prog(f, e.at + 10, 20))),
              borderLeft: `4px solid ${hT > 0 ? C.amber : alpha(C.mint, 1 - prog(f, e.at + 10, 20))}`,
              opacity: te,
              translate: `${(1 - te) * 20}px 0px`,
            }}
          >
            <div style={{ position: "absolute", left: 50, top: 4, fontFamily: FONT.mono, fontSize: 34, whiteSpace: "pre" }}>
              <span style={{ color: SYNTAX.number }}>{e.k}</span>
              <span style={{ color: SYNTAX.punct }}>: </span>
              <span style={{ color: C.mint, fontWeight: 700 }}>{e.v}</span>
              <span style={{ color: SYNTAX.punct }}>,</span>
            </div>
            <div style={{ position: "absolute", right: 14, top: 13, fontFamily: FONT.head, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: C.dim, whiteSpace: "nowrap" }}>
              fib({e.k}) = {e.v}
            </div>
            {hT > 0 ? (
              <div style={{ position: "absolute", right: 14, top: 9, padding: "4px 10px 2px", background: C.amber, color: C.bg, fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 3, opacity: hT, clipPath: cut(5) }}>
                LOOKUP
              </div>
            ) : null}
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 28, top: top - MEMO_Y + (1 + nAnim) * MEMO_ROW, fontFamily: FONT.mono, fontSize: 34, color: SYNTAX.punct }}>{"}"}</div>
      <div style={{ position: "absolute", left: 28, bottom: 22, fontFamily: FONT.head, fontWeight: 700, fontSize: 22, letterSpacing: 4, color: C.dim, whiteSpace: "nowrap" }}>
        KEY n → VALUE fib(n)
      </div>
    </div>
  );
};

export const Memo: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;

  // ---- a/b: the idea + the code ----------------------------------------------------------
  const panelAt = T.word("a", "Write the answer down") - 6;
  const codeAt = T.s.b;
  const kMemo = T.word("b", "dictionary called memo");
  const kBefore = T.word("b", "Before computing");
  const kCheck = T.word("b", "check whether");
  const kIs = T.word("b", "If it is");
  const kNot = T.word("b", "If not");
  const kStore = T.word("b", "store it");
  const kRet = T.word("b", "then return it");

  // ---- c/d: the memoized trace ----------------------------------------------------------
  const cDown = T.word("c", "Going down the left side");
  const tTwo = T.word("c", "fib of two");
  const tThree = T.word("c", "then three");
  const tFour = T.word("c", "then four");
  const tStore = T.word("c", "storing each answer");
  const askR = T.word("d", "the right side asks");
  const hitR = T.word("d", "already seen");
  const lookR = T.word("d", "instant lookup");
  const subT = T.word("d", "The entire subtree");
  const callAt: Record<string, number> = {
    r: cDown - 18,
    rL: cDown - 6,
    rLL: cDown + 6,
    rLLL: cDown + 18,
    rLLLL: cDown + 30,
    rLLLR: cDown + 46,
    rLLR: tThree - 14,
    rLR: tFour - 8,
    rR: askR,
  };
  const retAt: Record<string, number> = {
    rLLLL: cDown + 38,
    rLLLR: cDown + 54,
    rLLL: tTwo,
    rLLR: tThree - 6,
    rLL: tThree + 2,
    rLR: tFour,
    rL: tStore - 6,
    rR: hitR,
    r: lookR + 14,
  };
  const HITS = ["rLR", "rR"];
  const NEVER = ["rRL", "rRR", "rRLL", "rRLR", "rLRL", "rLRR"];
  const states: Record<string, NodeState[]> = {};
  const values: Record<string, ValuePill> = {};
  const badges: Record<string, NodeBadge> = {};
  Object.keys(callAt).forEach((id) => {
    const hit = HITS.includes(id);
    states[id] = [
      { at: callAt[id], color: C.red, tint: 0.16 },
      { at: retAt[id], color: hit ? C.amber : C.mint, tint: hit ? 0.22 : 0.12 },
    ];
    values[id] = { at: retAt[id] + (hit ? 6 : 0), text: String(FIBV[nOf(LM.byId[id].label)]), color: hit ? C.amber : C.mint };
    if (hit) badges[id] = { at: retAt[id], text: "HIT", color: C.amber };
  });
  const pruned: Record<string, number> = {};
  const hidden: Record<string, number> = {};
  NEVER.forEach((id, i) => {
    pruned[id] = subT + i * 4;
    hidden[id] = subT + 30 + i * 4;
  });
  const cursor = [
    { at: callAt.r, id: "r" },
    { at: callAt.rL, id: "rL" },
    { at: callAt.rLL, id: "rLL" },
    { at: callAt.rLLL, id: "rLLL" },
    { at: callAt.rLLLL, id: "rLLLL" },
    { at: retAt.rLLLL, id: "rLLL" },
    { at: callAt.rLLLR, id: "rLLLR" },
    { at: retAt.rLLLR, id: "rLLL" },
    { at: retAt.rLLL, id: "rLL" },
    { at: callAt.rLLR, id: "rLLR" },
    { at: retAt.rLLR, id: "rLL" },
    { at: retAt.rLL, id: "rL" },
    { at: callAt.rLR, id: "rLR" },
    { at: retAt.rLR + 8, id: "rL" },
    { at: retAt.rL, id: "r" },
    { at: callAt.rR, id: "rR" },
    { at: retAt.rR + 14, id: "r" },
  ];
  const entries = [
    { k: 2, v: 1, at: retAt.rLLL + 4 },
    { k: 3, v: 2, at: retAt.rLL + 4 },
    { k: 4, v: 3, at: retAt.rL + 4 },
    { k: 5, v: 5, at: retAt.r + 4 },
  ];
  const hits = [
    { k: 2, at: retAt.rLR - 2 },
    { k: 3, at: retAt.rR - 2 },
  ];

  // ---- e: collapse into a single path -------------------------------------------------------
  const ladderAt = T.s.e + 4;
  const lm = prog(f, ladderAt, 28, EASE_IN_OUT);
  const SPINE = ["r", "rL", "rLL", "rLLL", "rLLLL"];
  const SIDE = ["rR", "rLR", "rLLR", "rLLLR"];
  const posM: Record<string, XY> = {};
  LM.nodes.forEach((n) => {
    const tx = SPINE.includes(n.id) ? 520 : SIDE.includes(n.id) ? 770 : n.x;
    posM[n.id] = { x: mix(n.x, tx, lm), y: n.y };
  });
  const twoNAt = T.word("e", "two n calls");
  const insteadAt = T.word("e", "instead of two to the n");

  // ---- f/g: fib(30) with memo -------------------------------------------------------------------
  const treeOut = T.s.f - 4;
  const fAt = T.s.f + 4;
  const sixty = T.s.g;
  const onceAt = T.word("g", "computed once");
  const lookAt = T.word("g", "instant lookup");
  const twoPt = T.word("g", "Two point seven million");
  const fiftyNine = T.word("g", "fifty-nine");
  const morphDur = Math.max(30, fiftyNine - twoPt);
  const mT = prog(f, twoPt, morphDur, EASE_IN_OUT);
  const readOut = T.s.h - 8;

  // ---- h: @cache --------------------------------------------------------------------------
  const hIn = T.s.h + 6;
  const needAt = T.word("h", "need the dictionary");
  const putAt = T.word("h", "Put at cache");
  const ftAt = T.word("h", "from func tools");
  const topAt = T.word("h", "on top of the function");
  const remAt = T.word("h", "remembers every answer");

  let big: React.ReactNode = null;
  if (f >= fAt && f < readOut + 12) {
    // readout segments: ?? → ≈ 60 → 2,692,537 counting down to 59; each change flips (old lifts out, new rises in)
    const segs = [
      { at: fAt, text: "??", col: C.amber },
      { at: sixty, text: "≈ 60", col: C.mint },
      { at: twoPt, text: fmtInt(mix(2692537, 59, mT)), col: mixColor(C.red, C.mint, prog(f, twoPt + morphDur * 0.6, morphDur * 0.4)) },
    ];
    let si = 0;
    segs.forEach((s, i) => (f >= s.at ? (si = i) : null));
    const tSwap = si > 0 ? prog(f, segs[si].at, 9) : 1;
    const settling = f >= twoPt && f < twoPt + morphDur;
    const jit = settling ? (rand(frameSeed(f) + 11) - 0.5) * 10 : 0;
    const baseO = prog(f, fAt, 12) * (1 - prog(f, readOut, 12));
    const face = (text: string, col: string, o: number, dy: number, glitchy: boolean) => (
      <div
        key={text === segs[si].text ? "now" : "was"}
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: 380,
          textAlign: "center",
          fontFamily: FONT.display,
          fontSize: 220,
          lineHeight: 1,
          letterSpacing: 3,
          color: col,
          translate: `${glitchy ? jit : 0}px ${dy}px`,
          textShadow: glitchy ? `${-jit}px 0 ${alpha(C.cyan, 0.6)}, ${jit}px 0 ${alpha(C.red, 0.6)}` : `0 0 ${30 + 20 * pulse(f, 30)}px ${alpha(col, 0.4)}`,
          opacity: baseO * o,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    );
    big = (
      <>
        {tSwap < 1 ? face(segs[si - 1].text, segs[si - 1].col, 1 - tSwap, -50 * tSwap, false) : null}
        {face(segs[si].text, segs[si].col, tSwap, 50 * (1 - tSwap), settling)}
      </>
    );
  }

  return (
    <>
      {/* a: the idea */}
      <KeyLine at={T.s.a + 8} until={codeAt - 4} x={200} w={1080} y={430} size={58} align="left">
        The fix: <span style={{ color: C.amber }}>write the answer down</span>
        <br />
        the first time you compute it.
      </KeyLine>
      <MemoPanel at={panelAt} until={treeOut} entries={entries} hits={hits} />

      {/* b: the code */}
      <CodeBlock
        x={190}
        y={262}
        w={840}
        fontSize={30}
        title="fib_memo.py"
        code={MEMO_CODE}
        appearAt={codeAt}
        disappearAt={T.s.c - 8}
        keys={[
          { at: codeAt, reveal: 1 },
          { at: kMemo, hl: [1], color: C.amber, tag: "THE NOTEBOOK" },
          { at: kBefore, reveal: 3 },
          { at: kCheck, reveal: 4, hl: [4], color: C.amber, tag: "SEEN IT?" },
          { at: kIs, reveal: 5, hl: [4, 5], color: C.amber, tag: "YES → INSTANT" },
          { at: kNot, reveal: 8, hl: [6, 7, 8], color: C.red, tag: "NO → COMPUTE" },
          { at: kStore, hl: [8], color: C.mint, tag: "STORE IT" },
          { at: kRet, reveal: 9, hl: [9], color: C.mint, tag: "RETURN IT" },
        ]}
        marks={[{ line: 8, text: "memo[n] =", color: C.mint, from: kStore, to: T.s.c - 10 }]}
      />

      {/* c–e: the tree */}
      <Layer at={T.s.c - 4} until={treeOut} fade={10}>
        <FibTreeView
          layout={LM}
          pos={posM}
          appear={Object.fromEntries(LM.nodes.map((n) => [n.id, T.s.c - 2 + n.depth * 3]))}
          base={{ color: NODE_GHOST, dim: true }}
          states={states}
          values={values}
          badges={badges}
          pruned={pruned}
          hidden={hidden}
          cursor={cursor}
          cursorUntil={retAt.r + 4}
          pings={[
            { at: retAt.rLLL + 2, id: "rLLL" },
            { at: retAt.rLL + 2, id: "rLL" },
            { at: retAt.rL + 2, id: "rL" },
            { at: retAt.rLR, id: "rLR", color: C.amber },
            { at: retAt.rR, id: "rR", color: C.amber },
            { at: lookR, id: "rLR", color: C.amber },
            { at: lookR + 4, id: "rR", color: C.amber },
            { at: retAt.r + 2, id: "r" },
          ]}
          nodeW={120}
          nodeH={52}
          fontSize={24}
        />
        {/* lookup connector: memo row 3 → the fib(3) call */}
        {f >= hitR - 2 && f < lookR + 40 ? (
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: Math.min(prog(f, hitR - 2, 8), 1 - prog(f, lookR + 28, 12)) }}>
            <line
              x1={MEMO_X - 6}
              y1={MEMO_Y + 76 + 2 * MEMO_ROW + 18}
              x2={posM.rR.x + 66}
              y2={posM.rR.y}
              stroke={C.amber}
              strokeWidth={4}
              strokeDasharray="12 8"
              strokeDashoffset={f * 2}
            />
            <circle cx={posM.rR.x + 66} cy={posM.rR.y} r={7} fill={C.amber} />
          </svg>
        ) : null}
        <Txt x={300} y={250} at={callAt.r} until={ladderAt - 10} size={24} color={C.muted} ls={5}>
          SAME fib(5) · WITH THE MEMO
        </Txt>
        {/* e: the single path */}
        <Layer at={twoNAt - 8}>
          <Txt x={930} y={392} at={twoNAt - 8} size={26} color={C.muted} ls={6}>
            fib(5) WITH MEMO
          </Txt>
          <Txt x={930} y={432} at={twoNAt - 4} size={128} font={FONT.display} weight={400} color={C.mint} ls={3}>
            9 CALLS
          </Txt>
          <Txt x={930} y={572} at={twoNAt + 6} size={42} color={C.text} ls={2}>
            ≈ 2n <span style={{ color: C.muted }}>(2·5 − 1)</span>
          </Txt>
          <Txt x={930} y={640} at={insteadAt} size={36} color={C.muted} ls={2}>
            INSTEAD OF{" "}
            <span style={{ position: "relative", color: C.red, fontSize: 44 }}>
              <Pow b="2" e={<V>n</V>} scale={0.62} />
              <span style={{ position: "absolute", left: -6, right: -6, top: "52%", height: 4, background: C.red, scale: `${prog(f, insteadAt + 8, 10)} 1`, transformOrigin: "left" }} />
            </span>
            <span style={{ marginLeft: 16 }}>· WAS 15</span>
          </Txt>
        </Layer>
      </Layer>

      {/* f/g: fib(30) with memo */}
      <Layer at={fAt} until={readOut}>
        <Txt x={960} y={318} w={1400} align="center" at={fAt} size={32} color={C.muted} ls={8}>
          <span style={{ fontFamily: FONT.mono, letterSpacing: 0, color: C.text }}>fib(30)</span> · CALLS WITH THE MEMO
        </Txt>
        <Txt x={960} y={640} w={1400} align="center" at={fAt + 24} until={onceAt - 6} size={30} color={C.muted} ls={5}>
          WITHOUT IT: <span style={{ color: C.red }}>2,692,537</span>
        </Txt>
        <div style={{ position: "absolute", left: 0, top: 640, width: 1920, display: "flex", justifyContent: "center", gap: 24 }}>
          <div style={{ opacity: prog(f, onceAt, 10) }}>{f >= onceAt ? <Chip text="EACH fib(k) COMPUTED ONCE" color={C.mint} size={30} /> : null}</div>
          <div style={{ opacity: prog(f, lookAt, 10) }}>{f >= lookAt ? <Chip text="+ ONE INSTANT LOOKUP EACH" color={C.amber} size={30} /> : null}</div>
        </div>
        <Txt x={960} y={730} w={1400} align="center" at={lookAt + 26} size={44} color={C.text} ls={3}>
          2n − 1 = 2·30 − 1 = <span style={{ color: C.mint }}>59</span>
        </Txt>
      </Layer>
      {big}

      {/* h: @cache — the dictionary and the new file are on stage from the beat start; the strike stays on "need the dictionary" */}
      <Layer at={hIn} until={T.e.h + 200}>
        <div style={{ position: "absolute", left: 180, top: 312, opacity: prog(f, hIn, 10) }}>
          <div style={{ position: "relative", display: "inline-block", fontFamily: FONT.mono, fontSize: 40, color: C.muted, whiteSpace: "nowrap" }}>
            memo = {"{}"}
            <div style={{ position: "absolute", left: -8, top: "50%", height: 5, width: `${prog(f, needAt + 8, 10) * 112}%`, background: C.red }} />
          </div>
          <div style={{ marginTop: 14, fontFamily: FONT.head, fontWeight: 800, fontSize: 26, letterSpacing: 5, color: C.red, opacity: prog(f, needAt + 14, 10) }}>NOT NEEDED</div>
        </div>
      </Layer>
      {f >= hIn ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: mix(0.5, 1, prog(f, needAt + 10, 12)) }}>
          <CodeBlock
            x={560}
            y={290}
            w={900}
            fontSize={34}
            title="fib_cache.py"
            code={CACHE_CODE}
            appearAt={hIn + 6}
            accent={C.amber}
            keys={[
              { at: needAt + 10, reveal: 7 },
              { at: putAt, hl: [3], color: C.amber, tag: "@cache" },
              { at: ftAt, hl: [1], color: C.amber, tag: "FROM functools" },
              { at: topAt, hl: [3, 4], color: C.amber, tag: "ON TOP OF def" },
              { at: remAt, hl: [3], color: C.mint, tag: "REMEMBERS EVERY ANSWER" },
            ]}
          />
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 06 · HELLO, DP                                                           *
 * ======================================================================= */
const L6 = layoutTree(memoSpec(6), { x: 0, y: 0, w: 100, h: 100 });
const DP_VALS = [0, 1, 1, 2, 3, 5, 8];

export const Dp: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const titleAt = T.word("a", "Dynamic programming") - 4;
  const eqDP = T.word("b", "D P is just this");
  const eqRec = T.word("b", "Recursion");
  const eqMem = T.word("b", "plus memory");
  const eqWhen = T.word("b", "used when");
  const tdAt = T.word("c", "Top down");
  const builtAt = T.word("c", "what we just built");
  const buAt = T.word("c", "bottom up");
  const fillAt0 = T.word("c", "fill a table");
  const sumAt = T.word("d", "each cell is the sum");
  const backAt = T.word("d", "look back two cells");
  const throwAt = T.word("d", "throw the table away");
  const keepAt = T.word("d", "keep just two variables");
  const constAt = T.word("d", "Constant space");

  // ---- top-down ladder (fib(6) with a cache) --------------------------------------------
  const posL: Record<string, XY> = {};
  L6.nodes.forEach((n) => (posL[n.id] = { x: n.id.endsWith("R") ? 600 : 360, y: 410 + n.depth * 92 }));
  const appearL: Record<string, number> = {};
  L6.nodes.forEach((n) => (appearL[n.id] = tdAt + 6 + n.depth * 5));
  const hitIds = ["rR", "rLR", "rLLR"];
  const statesL: Record<string, NodeState[]> = {};
  const valuesL: Record<string, ValuePill> = {};
  const r0 = Math.max(tdAt + 40, builtAt - 40);
  L6.post.forEach((id, i) => {
    const at = r0 + i * 5;
    const hit = hitIds.includes(id);
    statesL[id] = [{ at, color: hit ? C.amber : C.mint, tint: hit ? 0.2 : 0.1 }];
    valuesL[id] = { at, text: String(FIBV[nOf(L6.byId[id].label)]), color: hit ? C.amber : C.mint };
  });

  // ---- bottom-up table -------------------------------------------------------------------------
  const fills: number[] = [fillAt0, fillAt0 + 6, fillAt0 + 24, fillAt0 + 38, fillAt0 + 52, fillAt0 + 66, fillAt0 + 80];
  const fillMap: Record<number, number> = {};
  fills.forEach((a, i) => (fillMap[i] = a));
  const mv = prog(f, T.s.d, 22, EASE_IN_OUT);
  const tx = mix(965, 574, mv);
  const ty = mix(560, 400, mv);
  const arcs: { at: number; until?: number; from: number; to: number; color?: string }[] = [];
  for (let i = 2; i <= 6; i++) {
    arcs.push({ at: fills[i] - 8, until: i < 6 ? fills[i + 1] - 8 : T.s.d - 4, from: i - 1, to: i, color: C.amber });
    arcs.push({ at: fills[i] - 8, until: i < 6 ? fills[i + 1] - 8 : T.s.d - 4, from: i - 2, to: i, color: C.amber });
  }
  arcs.push({ at: sumAt, until: backAt - 4, from: 5, to: 6, color: C.amber });
  arcs.push({ at: sumAt, until: backAt - 4, from: 4, to: 6, color: C.amber });
  const hl: { at: number; until?: number; cells: number[]; color: string; pulse?: boolean }[] = [];
  for (let i = 0; i <= 6; i++) hl.push({ at: fills[i], until: i < 6 ? fills[i + 1] : T.s.d - 4, cells: [i], color: C.mint, pulse: true });
  hl.push({ at: sumAt, until: backAt - 4, cells: [6], color: C.mint, pulse: true });
  hl.push({ at: sumAt, until: backAt - 4, cells: [4, 5], color: C.amber });
  // sliding window of two
  const STEP = 8;
  const winI = Math.min(5, Math.max(0, Math.floor((f - backAt) / STEP)));
  const winT = prog(f, backAt + winI * STEP, 6);
  const winX = (k: number) => tx + k * 112;
  const winLeft = mix(winX(Math.max(0, winI - 1)), winX(winI), winI === 0 ? 1 : winT);
  // the two variables lifting off
  const lift = prog(f, keepAt, 22, EASE_IN_OUT);
  const abX = (k: number) => mix(winX(5 + k), 960 - 190 + k * 220, lift);
  const abY = mix(ty, 420, lift);
  const abS = mix(100, 160, lift);

  return (
    <>
      {/* a: title */}
      {f >= titleAt ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - prog(f, T.s.b + 6, 12) }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: 1920,
              top: 410,
              textAlign: "center",
              fontFamily: FONT.display,
              fontSize: 180,
              lineHeight: 1,
              letterSpacing: 6,
              color: C.text,
              opacity: Math.min(1, prog(f, titleAt, 10) * 1.6),
              scale: String(1.5 - 0.5 * prog(f, titleAt, 12)),
              whiteSpace: "nowrap",
              textShadow: `0 0 50px ${alpha(C.red, 0.35)}`,
            }}
          >
            DYNAMIC <span style={{ color: C.red }}>PROGRAMMING</span>
          </div>
          <div style={{ position: "absolute", left: 960 - 560, top: 610, width: 1120 * prog(f, titleAt + 8, 14), height: 6, background: C.red }} />
        </div>
      ) : null}
      <Txt x={960} y={330} w={1200} align="center" at={T.s.a + 6} until={T.s.b + 6} size={32} color={C.muted} ls={8}>
        WHAT YOU JUST DID HAS A NAME
      </Txt>

      {/* b: equation */}
      <Layer at={eqDP} until={T.s.c - 6}>
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: 400,
            display: "flex",
            justifyContent: "center",
            alignItems: "baseline",
            gap: 34,
            fontFamily: FONT.display,
            fontSize: 140,
            lineHeight: 1,
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ color: C.red }}>DP</span>
          <span style={{ color: C.dim }}>=</span>
          <span style={{ color: C.cyan, opacity: prog(f, eqRec, 10), translate: `0px ${(1 - prog(f, eqRec, 10)) * 30}px` }}>RECURSION</span>
          <span style={{ color: C.dim, opacity: prog(f, eqMem, 10) }}>+</span>
          <span style={{ color: C.amber, opacity: prog(f, eqMem + 4, 10), translate: `0px ${(1 - prog(f, eqMem + 4, 10)) * 30}px` }}>MEMORY</span>
        </div>
        <div style={{ position: "absolute", left: 0, width: 1920, top: 600, display: "flex", justifyContent: "center", opacity: prog(f, eqWhen, 10) }}>
          {f >= eqWhen ? <Chip text="WHEN SUBPROBLEMS OVERLAP" color={C.amber} size={34} /> : null}
        </div>
      </Layer>

      {/* c: top-down panel */}
      <Layer at={tdAt - 4} until={T.s.d}>
        <div style={{ position: "absolute", left: 140, top: 250, width: 720, height: 700, background: alpha(C.panelSolid, 0.55), clipPath: cut(22), borderTop: `3px solid ${C.cyan}` }} />
        <Txt x={176} y={272} at={tdAt - 4} size={64} font={FONT.display} weight={400} color={C.cyan} ls={2}>
          TOP-DOWN
        </Txt>
        <Txt x={178} y={344} at={tdAt + 4} size={26} color={C.muted} ls={3}>
          RECURSION + CACHE{f >= builtAt ? <span style={{ color: C.cyan, opacity: prog(f, builtAt, 10) }}> · WHAT WE JUST BUILT</span> : null}
        </Txt>
        <FibTreeView layout={L6} pos={posL} appear={appearL} states={statesL} values={valuesL} nodeW={116} nodeH={46} fontSize={22} />
      </Layer>

      {/* c: bottom-up panel */}
      <Layer at={buAt - 4} until={T.s.d}>
        <div style={{ position: "absolute", left: 900, top: 250, width: 880, height: 700, background: alpha(C.panelSolid, 0.55), clipPath: cut(22), borderTop: `3px solid ${C.mint}` }} />
        <Txt x={936} y={272} at={buAt - 4} size={64} font={FONT.display} weight={400} color={C.mint} ls={2}>
          BOTTOM-UP
        </Txt>
        <Txt x={938} y={344} at={buAt + 4} size={26} color={C.muted} ls={3}>
          NO RECURSION · FILL A TABLE
        </Txt>
        <Txt x={965} y={740} at={fillAt0 + 10} size={26} color={C.muted} ls={4}>
          SMALLEST → BIGGEST
        </Txt>
      </Layer>
      <ArrayRow
        x={tx}
        y={ty}
        values={DP_VALS}
        cellW={100}
        cellH={100}
        gap={12}
        fontSize={54}
        fillAt={fillMap}
        appearAt={buAt + 2}
        disappearAt={throwAt}
        hl={[
          ...hl,
          { at: backAt, until: throwAt, cells: [], color: C.amber },
        ]}
        arcs={arcs}
      />
      <Txt x={tx} y={ty - 150} at={buAt + 6} until={sumAt - 4} size={30} color={C.muted} font={FONT.mono} weight={500}>
        dp[i]
      </Txt>

      {/* d: the recurrence */}
      <Layer at={sumAt} until={throwAt}>
        <Txt x={960} y={640} w={1400} align="center" at={sumAt} size={44} font={FONT.mono} weight={500} color={C.text}>
          dp[i] = dp[i - 1] + dp[i - 2]
        </Txt>
        <Txt x={960} y={712} w={1400} align="center" at={sumAt + 12} until={backAt - 4} size={40} color={C.muted} ls={3}>
          8 = 5 + 3
        </Txt>
      </Layer>
      {/* sliding window a, b */}
      {f >= backAt && f < throwAt + 14 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: prog(f, backAt, 8) * (1 - prog(f, throwAt, 12)) }}>
          <div
            style={{
              position: "absolute",
              left: winLeft - 10,
              top: ty - 10,
              width: 224 + 8,
              height: 120,
              border: `4px solid ${C.amber}`,
              boxShadow: `0 0 24px ${alpha(C.amber, 0.45)}`,
              boxSizing: "border-box",
            }}
          />
          {["a", "b"].map((l, k) => (
            <div
              key={l}
              style={{
                position: "absolute",
                left: winLeft + k * 112,
                width: 100,
                top: ty + 136,
                textAlign: "center",
                fontFamily: FONT.mono,
                fontWeight: 700,
                fontSize: 40,
                color: C.amber,
              }}
            >
              {l}
            </div>
          ))}
        </div>
      ) : null}
      {/* the two variables */}
      {f >= throwAt - 2 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }}>
          {[5, 8].map((v, k) => (
            <div key={k}>
              <div
                style={{
                  position: "absolute",
                  left: abX(k) + (100 - abS) / 2,
                  top: abY + (100 - abS) / 2,
                  width: abS,
                  height: abS,
                  background: alpha(C.amber, 0.14),
                  border: `4px solid ${C.amber}`,
                  clipPath: cut(14),
                  boxSizing: "border-box",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  paddingTop: 8,
                  fontFamily: FONT.display,
                  fontSize: mix(54, 96, lift),
                  color: C.text,
                }}
              >
                {v}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: abX(k) - 50,
                  width: 200,
                  top: abY + (100 - abS) / 2 - 64,
                  textAlign: "center",
                  fontFamily: FONT.mono,
                  fontWeight: 700,
                  fontSize: 46,
                  color: C.amber,
                  opacity: lift,
                }}
              >
                {k === 0 ? "a" : "b"}
              </div>
            </div>
          ))}
          <Txt x={960} y={650} w={1400} align="center" at={keepAt + 18} size={48} font={FONT.mono} weight={500} color={C.text}>
            a, b = b, a + b
          </Txt>
          <Txt x={960} y={722} w={1400} align="center" at={keepAt + 26} size={26} color={C.muted} ls={5}>
            SLIDE ONE STEP · NO TABLE NEEDED
          </Txt>
          {f >= constAt ? (
            <div style={{ position: "absolute", left: 0, width: 1920, top: 800, display: "flex", justifyContent: "center", opacity: prog(f, constAt, 10), scale: String(1.2 - 0.2 * prog(f, constAt, 12)) }}>
              <Chip text="O(1) SPACE · CONSTANT" color={C.mint} size={40} solid />
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 07 · CLIMBING STAIRS (LC 70)                                             *
 * ======================================================================= */
const SX0 = 150;
const FLOOR = 900;
const SW = 150;
const SH = 100;
const BASE_Y = 962;
const treadY = (k: number) => FLOOR - k * SH;
const treadCx = (k: number) => SX0 + k * SW + SW / 2;
const WAYS = [1, 2, 3, 5, 8];

/** quadratic bezier helpers */
const qb = (p0: XY, c: XY, p1: XY, t: number): XY => ({
  x: (1 - t) * (1 - t) * p0.x + 2 * t * (1 - t) * c.x + t * t * p1.x,
  y: (1 - t) * (1 - t) * p0.y + 2 * t * (1 - t) * c.y + t * t * p1.y,
});
const hopPath = (k: number, j: number) => {
  const p0 = { x: treadCx(k), y: treadY(k) - 6 };
  const p1 = { x: j === 5 ? treadCx(5) + 32 : treadCx(j), y: treadY(j) - 6 };
  const c = { x: (p0.x + p1.x) / 2, y: Math.min(p0.y, p1.y) - 90 - 30 * (j - k) };
  return { p0, c, p1 };
};
/** last-move arrows into stair n (= stair 5), nested so they never cross */
const INTO: Record<number, { p0: XY; c: XY; p1: XY }> = {
  1: { p0: { x: treadCx(4) + 10, y: treadY(4) - 8 }, c: { x: 880, y: 330 }, p1: { x: 935, y: treadY(5) - 8 } },
  2: { p0: { x: treadCx(3) + 10, y: treadY(3) - 8 }, c: { x: 770, y: 250 }, p1: { x: 930, y: treadY(5) - 10 } },
  3: { p0: { x: treadCx(2) + 10, y: treadY(2) - 8 }, c: { x: 660, y: 165 }, p1: { x: 925, y: treadY(5) - 12 } },
};

const Arc: React.FC<{
  p: { p0: XY; c: XY; p1: XY };
  at: number;
  until?: number;
  color: string;
  width?: number;
  dashed?: boolean;
  label?: string;
  labelColor?: string;
  /** explicit label position (text baseline, left-anchored); default = above the peak */
  lp?: XY;
}> = ({
  p,
  at,
  until,
  color,
  width = 5,
  dashed = false,
  label,
  labelColor,
  lp,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 16);
  const out = until !== undefined ? prog(f, until, 10) : 0;
  if (out >= 1) return null;
  const d = `M ${p.p0.x} ${p.p0.y} Q ${p.c.x} ${p.c.y} ${p.p1.x} ${p.p1.y}`;
  const len = Math.hypot(p.c.x - p.p0.x, p.c.y - p.p0.y) + Math.hypot(p.p1.x - p.c.x, p.p1.y - p.c.y);
  const end = qb(p.p0, p.c, p.p1, 1);
  const pre = qb(p.p0, p.c, p.p1, 0.94);
  const ang = (Math.atan2(end.y - pre.y, end.x - pre.x) * 180) / Math.PI;
  const peak = qb(p.p0, p.c, p.p1, 0.5);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: 1 - out }}>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dashed ? "10 10" : `${len} ${len}`} strokeDashoffset={dashed ? 0 : len * (1 - t)} opacity={dashed ? t : 1} strokeLinecap="round" />
      <g transform={`translate(${end.x} ${end.y}) rotate(${ang})`} opacity={t > 0.85 ? 1 : 0}>
        <path d="M 4 0 L -16 -10 L -16 10 Z" fill={color} />
      </g>
      {label ? (
        <text
          x={lp ? lp.x : peak.x}
          y={lp ? lp.y : peak.y - 16}
          textAnchor={lp ? "start" : "middle"}
          fill={labelColor ?? color}
          fontFamily={FONT.display}
          fontSize={lp ? 40 : 44}
          opacity={t}
        >
          {label}
        </text>
      ) : null}
    </svg>
  );
};

export const Stairs: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const hdrAt = T.word("a", "LeetCode seventy") - 6;
  const climbAt = T.word("b", "climbing n stairs");
  const hops = [
    { k: 0, j: 1, at: T.word("b", "one step") - 8 },
    { k: 1, j: 3, at: T.word("b", "or two") },
    { k: 3, j: 4, at: T.word("b", "How many different ways") + 12 },
    { k: 4, j: 5, at: T.word("b", "How many different ways") + 30 },
  ];
  const HOPD = 14;
  const qAt = T.word("b", "How many different ways") + 48;
  const trickAt = T.s.c + 6;
  const lastAt = T.word("c", "Think about the last move");
  const nAt = T.word("d", "stand on stair n");
  const oneAt = T.word("d", "single step");
  const twoAt = T.word("d", "double step");
  const noOther = T.word("d", "no other way");
  const recAt = T.word("e", "ways to reach n are");
  const t1At = T.word("e", "n minus one");
  const t2At = T.word("e", "plus the ways");
  const fibAt = T.word("e", "Fibonacci recurrence");
  const sameAt = [T.word("e", "Same tree"), T.word("e", "same explosion"), T.word("e", "same fix")];
  const tableAt = fibAt + 14;
  const gAt = T.s.g;
  const threeAt = T.word("g", "one, two, or three");
  const t3At = T.word("g", "three subproblems");
  const lmAt = T.word("g", "Think about the last move");
  const writesAt = T.word("g", "writes itself");

  // climber position
  let feet: XY = { x: treadCx(0), y: treadY(0) };
  for (const h of hops) {
    if (f >= h.at) {
      const t = prog(f, h.at, HOPD, EASE_IN_OUT);
      const p = hopPath(h.k, h.j);
      const q = qb(p.p0, p.c, p.p1, t);
      feet = { x: q.x, y: q.y + 6 };
    }
  }
  const climberIn = prog(f, climbAt, 12);
  const wayFill = (k: number) => tableAt + (k - 1) * 12; // k = 1..5
  const tableOut = gAt - 4;
  const stepLabel = (k: number) => {
    if (f >= threeAt && k === 2) return "n−3";
    if (f >= nAt) {
      if (k === 5) return "n";
      if (k === 4) return "n−1";
      if (k === 3) return "n−2";
    }
    return String(k);
  };
  const stepColor = (k: number) => {
    if (f >= nAt && k === 5) return C.red;
    if (f >= oneAt && k === 4) return C.cyan;
    if (f >= twoAt && k === 3) return C.cyan;
    if (f >= threeAt && k === 2) return C.cyan;
    return C.muted;
  };

  return (
    <>
      <div style={{ position: "absolute", left: 130, top: 236, opacity: prog(f, hdrAt, 12) }}>
        <Chip text="LC 70 · CLIMBING STAIRS" color={C.red} size={26} />
      </div>
      {/* the staircase */}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={SX0 - 20} y1={BASE_Y} x2={SX0 + 6 * SW + 20} y2={BASE_Y} stroke={C.line} strokeWidth={3} opacity={prog(f, T.s.a + 6, 12)} />
        <line x1={SX0} y1={FLOOR} x2={SX0 + SW} y2={FLOOR} stroke={alpha(C.text, 0.6)} strokeWidth={4} opacity={prog(f, T.s.a + 8, 12)} />
        {[1, 2, 3, 4, 5].map((k) => {
          const t = prog(f, T.s.a + 10 + k * 7, 12);
          const x = SX0 + k * SW;
          const y = treadY(k);
          const hot = (f >= lastAt && f < nAt && k === 5) || (f >= nAt && k === 5);
          return (
            <g key={k} opacity={t} transform={`translate(0 ${(1 - t) * 40})`}>
              <rect x={x} y={y} width={SW} height={BASE_Y - y} fill={hot ? alpha(C.red, 0.1 + 0.05 * pulse(f, 30)) : C.panelSolid} />
              <line x1={x} y1={y} x2={x + SW} y2={y} stroke={hot ? C.red : alpha(C.text, 0.65)} strokeWidth={hot ? 6 : 4} />
              <line x1={x} y1={y} x2={x} y2={BASE_Y} stroke={C.line} strokeWidth={2} />
            </g>
          );
        })}
      </svg>
      {/* step labels + ways values */}
      {[1, 2, 3, 4, 5].map((k) => {
        const t = prog(f, T.s.a + 16 + k * 7, 12);
        const wT = f >= wayFill(k) ? prog(f, wayFill(k), 10) * (1 - prog(f, tableOut, 10)) : 0;
        return (
          <div key={k} style={{ position: "absolute", left: SX0 + k * SW, width: SW, top: treadY(k) + 14, textAlign: "center", opacity: t }}>
            <div
              style={{
                fontFamily: stepLabel(k).includes("n") ? FONT.body : FONT.display,
                fontWeight: stepLabel(k).includes("n") ? 600 : 400,
                fontStyle: stepLabel(k).includes("n") ? "italic" : "normal",
                fontSize: stepLabel(k).includes("n") ? 40 : 44,
                height: 44,
                lineHeight: "44px",
                color: stepColor(k),
                whiteSpace: "nowrap",
              }}
            >
              {stepLabel(k)}
            </div>
            <div style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, marginTop: 8, color: C.mint, opacity: wT, scale: String(0.6 + 0.4 * wT) }}>{WAYS[k - 1]}</div>
          </div>
        );
      })}
      <Txt x={SX0 + SW / 2} y={FLOOR + 14} w={SW} align="center" at={T.s.a + 12} size={22} color={C.dim} ls={4}>
        START
      </Txt>
      {/* b: the hops */}
      {hops.map((h, i) => {
        const p = hopPath(h.k, h.j);
        const last = i === hops.length - 1;
        const isLast = f >= lastAt && last;
        return (
          <Arc
            key={i}
            p={p}
            at={h.at}
            until={nAt}
            color={isLast ? C.red : f >= lastAt ? alpha(C.text, 0.25) : alpha(C.text, 0.5)}
            width={isLast ? 6 : 3}
            dashed={!isLast}
            label={`+${h.j - h.k}`}
            labelColor={isLast ? C.red : f >= lastAt ? alpha(C.text, 0.3) : C.muted}
          />
        );
      })}
      <Layer at={lastAt} until={nAt}>
        <div style={{ position: "absolute", left: 720, top: 246 }}>
          <Chip text="LAST MOVE" color={C.red} size={30} solid />
        </div>
      </Layer>
      {/* climber */}
      {f >= climbAt ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: climberIn }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <circle cx={feet.x} cy={feet.y - 60} r={15} fill={C.red} />
            <rect x={feet.x - 14} y={feet.y - 42} width={28} height={30} rx={8} fill={C.red} />
            <line x1={feet.x - 7} y1={feet.y - 14} x2={feet.x - 9} y2={feet.y} stroke={C.red} strokeWidth={6} strokeLinecap="round" />
            <line x1={feet.x + 7} y1={feet.y - 14} x2={feet.x + 9} y2={feet.y} stroke={C.red} strokeWidth={6} strokeLinecap="round" />
          </svg>
        </div>
      ) : null}
      <Layer at={qAt} until={trickAt}>
        <Txt x={1160} y={420} at={qAt} size={34} color={C.muted} ls={5}>
          HOW MANY WAYS TO THE TOP?
        </Txt>
        <Txt x={1160} y={488} at={qAt + 6} size={86} font={FONT.mono} weight={500} color={C.amber}>
          ways(5) = ?
        </Txt>
        <Txt x={1160} y={610} at={qAt + 12} size={30} color={C.muted} ls={2}>
          ONE PATH: 1 + 2 + 1 + 1
        </Txt>
      </Layer>

      {/* c: the trick */}
      <Txt x={1160} y={262} at={trickAt} size={30} color={C.muted} ls={7}>
        THE TRICK
      </Txt>
      <Txt x={1160} y={306} at={lastAt} size={50} font={FONT.body} weight={600} color={C.text}>
        Think about the <span style={{ color: C.red }}>last move</span>.
      </Txt>

      {/* d: the two ways in */}
      <Arc p={INTO[1]} at={oneAt} color={C.cyan} label="+1" lp={{ x: 862, y: 478 }} />
      <Arc p={INTO[2]} at={twoAt} color={C.cyan} label="+2" lp={{ x: 707, y: 584 }} />
      <Arc p={INTO[3]} at={threeAt + 8} color={C.cyan} label="+3" lp={{ x: 557, y: 684 }} />
      <Txt x={1160} y={392} at={noOther} until={recAt - 4} size={30} color={C.cyan} ls={4}>
        ONLY TWO WAYS ONTO STAIR n
      </Txt>

      {/* e/g: the recurrence */}
      <div style={{ position: "absolute", left: 1160, top: 400, fontFamily: FONT.mono, fontSize: 40, lineHeight: 1, color: C.text, whiteSpace: "nowrap" }}>
        {[
          { at: recAt, text: <>ways(<span style={{ color: C.red }}>n</span>) =</>, tag: "" },
          { at: t1At, text: <>{"  "}ways(<span style={{ color: C.cyan }}>n−1</span>)</>, tag: "LAST MOVE +1" },
          { at: t2At, text: <>+ ways(<span style={{ color: C.cyan }}>n−2</span>)</>, tag: "LAST MOVE +2" },
          { at: t3At, text: <>+ ways(<span style={{ color: C.cyan }}>n−3</span>)</>, tag: "LAST MOVE +3" },
        ].map((r, i) =>
          f >= r.at ? (
            <div key={i} style={{ position: "absolute", left: 0, top: i * 58, display: "flex", alignItems: "center", gap: 22, opacity: prog(f, r.at, 10), translate: `${(1 - prog(f, r.at, 10)) * 20}px 0px` }}>
              <span style={{ whiteSpace: "pre", width: i === 0 ? undefined : 300 }}>{r.text}</span>
              {r.tag ? <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 24, letterSpacing: 3, color: C.cyan }}>{r.tag}</span> : null}
            </div>
          ) : null,
        )}
      </div>
      <Layer at={fibAt} until={gAt - 4}>
        <div style={{ position: "absolute", left: 1460, top: 392 }}>
          <Chip text="= FIBONACCI" color={C.amber} size={28} />
        </div>
      </Layer>
      <ArrayRow
        x={1200}
        y={720}
        values={WAYS}
        cellW={96}
        cellH={96}
        gap={12}
        fontSize={52}
        indexLabels={["n=1", "n=2", "n=3", "n=4", "n=5"]}
        fillAt={{ 0: wayFill(1), 1: wayFill(2), 2: wayFill(3), 3: wayFill(4), 4: wayFill(5) }}
        appearAt={tableAt - 8}
        disappearAt={tableOut}
        arcs={[2, 3, 4].flatMap((i) => [
          { at: wayFill(i + 1) - 6, until: i < 4 ? wayFill(i + 2) - 6 : sameAt[0], from: i - 1, to: i, color: C.cyan },
          { at: wayFill(i + 1) - 6, until: i < 4 ? wayFill(i + 2) - 6 : sameAt[0], from: i - 2, to: i, color: C.cyan },
        ])}
        hl={[0, 1, 2, 3, 4].map((i) => ({ at: wayFill(i + 1), until: i < 4 ? wayFill(i + 2) : sameAt[0], cells: [i], color: C.mint }))}
      />
      <Layer at={sameAt[0]} until={gAt - 4}>
        <div style={{ position: "absolute", left: 1160, top: 880, display: "flex", gap: 14 }}>
          {["SAME TREE", "SAME EXPLOSION", "SAME FIX"].map((s, i) => (
            <div key={s} style={{ opacity: prog(f, sameAt[i], 10), translate: `0px ${(1 - prog(f, sameAt[i], 10)) * 14}px` }}>
              <Chip text={s} color={i === 2 ? C.mint : C.amber} size={24} />
            </div>
          ))}
        </div>
      </Layer>
      <Layer at={lmAt}>
        <div style={{ position: "absolute", left: 1160, top: 720 }}>
          <Chip text="LAST MOVE → RECURRENCE" color={C.red} size={32} fill={prog(f, writesAt, 8)} />
        </div>
      </Layer>
    </>
  );
};

/* ======================================================================= *
 * 08 · PATTERN CARD + MATCHES + TEASER                                     *
 * ======================================================================= */
/** matches the background near the frame centre, used to mask the teaser rings behind the title */
const BAND = mixColor(C.bgLift, C.bg, 0.4);

export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const sig = [
    { text: "COUNT", at: T.word("b", "a count") },
    { text: "MIN", at: T.word("b", "a minimum") },
    { text: "MAX", at: T.word("b", "a maximum") },
    { text: "f(n) ← f(SMALLER n)", at: T.word("b", "depends on") },
  ];
  const end = prog(f, T.e.d + 8, 16);
  return (
    <>
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={T.s.c}
        ruleAts={[T.word("a", "repeats itself"), T.word("a", "cache it"), T.word("b", "depends on"), T.word("b", "smaller n")]}
      />
      <Layer at={T.word("b", "Signals") - 4} until={T.s.c}>
        <div style={{ position: "absolute", left: 200, top: 836, display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 26, letterSpacing: 6, color: C.muted, marginRight: 8 }}>SIGNALS</span>
          {sig.map((s) =>
            f >= s.at ? (
              <div key={s.text} style={{ opacity: prog(f, s.at, 8), scale: String(1.25 - 0.25 * prog(f, s.at, 10)) }}>
                <Chip text={s.text} color={C.amber} size={30} />
              </div>
            ) : null,
          )}
        </div>
      </Layer>
      <MatchCards
        ids={script.matches}
        at={T.s.c}
        until={T.s.d}
        tags={{ 1137: "BONUS", 91: "STRETCH" }}
        lit={{
          509: T.word("c", "Fibonacci Number"),
          70: T.word("c", "Climbing Stairs"),
          746: T.word("c", "Min Cost"),
          1137: T.word("c", "N-th Tribonacci"),
          91: T.word("c", "Decode Ways"),
        }}
      />
      <KeyLine at={T.word("c", "the last move")} until={T.s.d} y={760} size={42}>
        Decode Ways: the last move is <span style={{ color: C.red }}>one digit</span> or <span style={{ color: C.red }}>two</span>.
      </KeyLine>
      <Teaser code="S01 · E03" title="" at={T.s.d} until={T.e.d + 8} />
      <Layer at={T.s.d} until={T.e.d + 8} fade={14}>
        <div
          style={{
            position: "absolute",
            left: 250,
            width: 1420,
            top: 494,
            height: 136,
            background: `linear-gradient(90deg, transparent, ${BAND} 10%, ${BAND} 90%, transparent)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: 508,
            textAlign: "center",
            fontFamily: FONT.display,
            fontSize: 108,
            lineHeight: 1,
            letterSpacing: 4,
            color: C.text,
            whiteSpace: "nowrap",
            opacity: prog(f, T.s.d + 4, 14),
            translate: `0px ${(1 - prog(f, T.s.d + 4, 14)) * 16}px`,
          }}
        >
          CHOOSE <span style={{ color: C.dim }}>·</span> EXPLORE <span style={{ color: C.dim }}>·</span> UNCHOOSE
        </div>
      </Layer>
      <Txt x={960} y={662} w={1200} align="center" at={T.word("d", "Backtracking")} until={T.e.d + 8} size={40} color={C.red} ls={14}>
        BACKTRACKING
      </Txt>
      {end > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1920,
            height: 1080,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
            opacity: end,
          }}
        >
          <Wordmark size={150} />
          <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT: BACKTRACKING</div>
        </div>
      ) : null}
    </>
  );
};

export const EP02_SCENES = {
  open: Open,
  tree: TreeScene,
  count: Count,
  repeats: Repeats,
  memo: Memo,
  dp: Dp,
  stairs: Stairs,
  outro: Outro,
};
