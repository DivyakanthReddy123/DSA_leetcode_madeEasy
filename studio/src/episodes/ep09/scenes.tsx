import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Arc, Big, Check, FULL, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { allAt, BinTree, byLevel, nodeXY, QItem, QueueRow, TGeo, TSpec, TTag, TToken } from "./tree";
// every number, tree, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** 10000 -> "10⁴" */
const pow10 = (n: number) => "10" + String(Math.round(Math.log10(n))).split("").map((d) => SUP[d]).join("");
const fmt = (n: number) => n.toLocaleString("en-US");
const spec = (s: unknown) => s as TSpec;
const EX = spec(N.open.ex);
const SEVEN = spec(N.small.seven);
const GOOD = spec(N.prove.good);
const BST = spec(N.prove.bst);
const FAIL = spec(N.stress.fail);
const V7 = (id: string) => SEVEN.nodes.find((n) => n.id === id)?.v ?? 0;
const H7 = N.small.H as Record<string, number>;
const BEND7 = N.small.bend as Record<string, number>;
const INF = "∞";
const rng = (r: (number | null)[]) => `(${r[0] === null ? "−" + INF : r[0]}, ${r[1] === null ? INF : r[1]})`;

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
const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 34, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
/** a line on a side panel: slides in at `at`, lights up between `lit` and `dim` */
const PanelLine: React.FC<{ at: number; lit?: number; litUntil?: number; color: string; head: string; sub?: React.ReactNode; size?: number }> = ({ at, lit, litUntil, color, head, sub, size = 28 }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 12, SOFT);
  if (t <= 0) return null;
  const lt = lit !== undefined ? vis(f, lit, litUntil, 10, 12) : 0;
  return (
    <div style={{ opacity: t, translate: `${(1 - t) * 18}px 0px`, marginBottom: 18 }}>
      <div style={{ ...HEAD, fontSize: size, letterSpacing: 3, color: mixCss(C.text, color, 0.35 + 0.65 * lt), textShadow: lt > 0 ? `0 0 ${14 * lt}px ${alpha(color, 0.45)}` : undefined, whiteSpace: "normal" }}>{head}</div>
      {sub ? <div style={{ ...MONO, fontWeight: 500, fontSize: 24, color: C.muted, marginTop: 6 }}>{sub}</div> : null}
    </div>
  );
};
/** the empty space at the right of a tree: a titled column */
const Column: React.FC<{ x: number; y: number; w: number; at: number; until?: number; children: React.ReactNode }> = ({ x, y, w, at, until, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>{children}</div>;
};

/* ======================================================================= *
 * 01 · THE PROBLEM — subtrees are smaller trees; LC 543; steps 1 and 2    *
 * ======================================================================= */
/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p543 = PROBLEMS[543];
  /* b · every child is the root of a smaller tree */
  const treeAt = T.s.b + 2;
  const smallerAt = T.word("b", "is the root of a smaller tree");
  const askAt = T.word("b", "So ask each subtree a question");
  const trustAt = T.word("b", "and trust its answer");
  /* c · the problem */
  const probAt = T.s.c;
  const longAt = T.word("c", "That's the longest path");
  const edgesAt = T.word("c", "counted in edges");
  const lcAt = T.word("c", "It's LeetCode five forty-three");
  const fourAt = T.word("c", "Here, it runs from four");
  const twoOneAt = T.word("c", "up through two and one");
  const downAt = T.word("c", "and down to three");
  const threeAt = T.word("c", "three edges");
  const treeOut = T.s.d - 4;
  const slide = prog(f, probAt, 20, EASE_IN_OUT);
  const G1: TGeo = { cx: mix(960, 690, slide), top: 380, spread: 270, levelH: 170, r: 50 };
  const PATH = O.path as string[];
  /* e · constraints */
  const conAt = T.s.e + 8;
  const upToAt = T.word("e", "Up to ten thousand nodes");
  const chainAt = T.word("e", "If every node has only a left child");
  const deepAt = T.word("e", "ten thousand deep");
  const stopsAt = T.word("e", "But plain Python stops");
  const raiseAt = T.word("e", "So raise the limit");
  const iterAt = T.word("e", "or go iterative");
  const budAt = T.word("e", "The budget is O(n)");
  const onceAt = T.word("e", "visit each node once");
  const conOut = T.s.f - 2;
  const conO = vis(f, conAt, conOut, 12, 10);
  const CH = { x0: 1330, y0: 322, dx: -40, dy: 60, r: 21 };
  const GAUGE = { x: 1560, y0: 322, y1: 862 };
  const fill = prog(f, chainAt + 8, Math.max(20, deepAt + 20 - chainAt), EASE_IN_OUT);
  const limitY = mix(GAUGE.y0 + (GAUGE.y1 - GAUGE.y0) * (O.limit / O.nMax), GAUGE.y1 + 18, prog(f, raiseAt + 14, 24, EASE_IN_OUT));
  /* f · brute force */
  const bruteAt = T.s.f + 4;
  const bendsAt = T.word("f", "The longest path bends at some node");
  const tryAt = T.word("f", "So try every node as the bend");
  const scratchAt = T.word("f", "measure both heights from scratch");
  const chainSaidAt = T.word("f", "On a chain");
  const slowAt = T.word("f", "Slow, but");
  const rightAt = T.word("f", "obviously right");
  const oracleAt = T.word("f", "Keep it as your oracle");
  const G2: TGeo = { cx: 1460, top: 344, spread: 200, levelH: 146, r: 42 };
  type BRow = { id: string; l: number; r: number; here: number; left: string[]; right: string[] };
  const ROWS = O.bruteRows as BRow[];
  const durs = [64, 52, 18, 18, 18];
  const rowAt: number[] = [];
  {
    let t = tryAt;
    ROWS.forEach((_, k) => {
      rowAt.push(t);
      t += durs[k] ?? 18;
    });
  }
  const runEnd = rowAt[rowAt.length - 1] + (durs[durs.length - 1] ?? 18);
  const roles2: { id: string; at: number; until?: number; color: string }[] = [];
  const visitTags: TTag[] = [];
  {
    const count: Record<string, number> = {};
    const lastTag: Record<string, TTag> = {};
    ROWS.forEach((row, k) => {
      const a = rowAt[k];
      const until = k + 1 < ROWS.length ? rowAt[k + 1] : runEnd + 6;
      roles2.push({ id: row.id, at: a, until, color: C.red });
      [...row.left, ...row.right].forEach((id, q) => {
        roles2.push({ id, at: a + 6 + q * 3, until, color: C.amber });
        count[id] = (count[id] ?? 0) + 1;
        if (lastTag[id]) lastTag[id].until = a + 6 + q * 3;
        const tg: TTag = { id, at: a + 6 + q * 3, text: `×${count[id]}`, color: count[id] > 1 ? C.amber : C.muted, side: "below", size: 22 };
        visitTags.push(tg);
        lastTag[id] = tg;
      });
    });
  }
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b, c: a tree of smaller trees; the diameter ---------------- */}
      <BinTree
        spec={EX}
        geo={G1}
        appear={byLevel(EX, treeAt, 8)}
        until={treeOut}
        hulls={[
          { root: "rL", at: smallerAt + 4, until: probAt, color: C.cyan, label: "A SMALLER TREE" },
          { root: "rR", at: smallerAt + 12, until: probAt, color: C.cyan, label: "A SMALLER TREE" },
        ]}
        tokens={[
          { from: "r", to: "rL", at: askAt + 4, text: "?", color: C.amber },
          { from: "r", to: "rR", at: askAt + 8, text: "?", color: C.amber },
          { from: "rL", to: "r", at: trustAt + 2, text: "✓", color: C.cyan },
          { from: "rR", to: "r", at: trustAt + 6, text: "✓", color: C.cyan },
        ]}
        tags={[
          { id: "rL", at: askAt + 18, until: trustAt + 2, text: "?", color: C.amber },
          { id: "rR", at: askAt + 22, until: trustAt + 6, text: "?", color: C.amber },
          { id: "r", at: trustAt + 18, until: probAt, text: "TRUST", color: C.cyan, solid: true },
          { id: "rL", at: probAt + 66, until: longAt + 2, text: "2 EDGES", color: C.amber, side: "left" },
        ]}
        roles={[
          { id: "rL", at: askAt + 18, until: probAt, color: C.cyan },
          { id: "rR", at: askAt + 22, until: probAt, color: C.cyan },
          ...PATH.map((id, k) => ({ id, at: [fourAt + 8, twoOneAt, twoOneAt + 14, downAt + 10][k], color: C.mint })),
        ]}
        paths={[
          { ids: ["rLL", "rL", "rLR"], at: probAt + 50, until: longAt - 4, dur: 18, color: C.amber, width: 6 },
          { ids: ["rL", "r", "rR"], at: longAt + 4, until: fourAt - 6, dur: 18, color: C.amber, width: 6 },
          { ids: [PATH[0], PATH[1]], at: fourAt + 14, dur: 14, color: C.mint, width: 8 },
          { ids: [PATH[1], PATH[2]], at: twoOneAt + 10, dur: 14, color: C.mint, width: 8 },
          { ids: [PATH[2], PATH[3]], at: downAt + 6, dur: 14, color: C.mint, width: 8 },
        ]}
        dots={[
          { keys: [{ at: probAt + 48, id: "rLL" }, { at: probAt + 50, id: "rL" }, { at: probAt + 64, id: "rLR" }], until: probAt + 84, color: C.amber, size: 9 },
          { keys: [{ at: longAt + 2, id: "rL" }, { at: longAt + 4, id: "r" }, { at: longAt + 18, id: "rR" }], until: longAt + 38, color: C.amber, size: 9 },
          { keys: [{ at: fourAt + 12, id: PATH[0] }, { at: fourAt + 14, id: PATH[1] }, { at: twoOneAt + 10, id: PATH[2] }, { at: downAt + 6, id: PATH[3] }], until: downAt + 30, color: C.mint },
        ]}
        edgeMarks={[
          { from: "rL", to: "r", at: edgesAt + 4, until: fourAt - 6, text: "1", color: C.amber, size: 22 },
          { from: "r", to: "rR", at: edgesAt + 12, until: fourAt - 6, text: "2", color: C.amber, size: 22 },
          { from: PATH[1], to: PATH[0], at: fourAt + 22, text: "1", color: C.mint, size: 26 },
          { from: PATH[2], to: PATH[1], at: twoOneAt + 18, text: "2", color: C.mint, size: 26 },
          { from: PATH[2], to: PATH[3], at: downAt + 14, text: "3", color: C.mint, size: 26 },
        ]}
      />
      <Tag at={threeAt} until={treeOut} x={nodeXY(G1, "rL").x} y={808} center>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <Big size={72} color={C.mint}>
            DIAMETER = {O.exDiameter}
          </Big>
          <Label size={24} color={C.mint}>
            EDGES
          </Label>
        </div>
      </Tag>
      <Tag at={probAt + 8} until={treeOut} x={1150} y={300}>
        <div style={{ width: 660 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <Body size={46} style={{ marginTop: 10 }}>
            The diameter of a binary tree
          </Body>
          <div style={{ opacity: prog(f, longAt, 12, SOFT), marginTop: 18 }}>
            <Body size={34} color={C.muted}>
              the longest path between
              <br />
              any two nodes
            </Body>
          </div>
          <div style={{ opacity: prog(f, edgesAt, 12, SOFT), marginTop: 18 }}>
            <Chip text="COUNTED IN EDGES" color={C.amber} size={26} />
          </div>
          <div style={{ opacity: prog(f, lcAt, 12, SOFT), marginTop: 40, display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
            <Chip text={`LEETCODE ${p543.id} · ${p543.title.toUpperCase()}`} color={C.red} size={24} />
            <Label size={22}>{`${p543.difficulty.toUpperCase()} · ≈${p543.rating} EST. RATING`}</Label>
          </div>
        </div>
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
      {conO > 0 ? (
        <div style={{ ...FULL, opacity: conO }}>
          <div style={{ position: "absolute", left: 170, top: 292, width: 780, height: 270, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22), translate: `0px ${(1 - prog(f, conAt, 14, SOFT)) * 20}px` }}>
            <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
            {[`1 ≤ number of nodes ≤ ${pow10(O.nMax)}`, `${O.valMin} ≤ Node.val ≤ ${O.valMax}`].map((t, k) => (
              <div key={t} style={{ position: "absolute", left: 36, top: 86 + k * 62, ...MONO, fontSize: 36, color: C.text, opacity: prog(f, upToAt + k * 22, 12, SOFT), translate: `${(1 - prog(f, upToAt + k * 22, 12, SOFT)) * 20}px 0px` }}>
                {t.replace("-", "−")}
              </div>
            ))}
            <div style={{ position: "absolute", left: 36, top: 216, opacity: prog(f, upToAt + 50, 12, SOFT) }}>
              <Label color={C.amber} size={24}>
                UP TO {fmt(O.nMax)} NODES
              </Label>
            </div>
          </div>
          {/* the chain: every node has only a left child */}
          <Tag at={chainAt} x={CH.x0 - 36} y={CH.y0 - 14} right>
            <Label size={22}>EVERY NODE: ONLY A LEFT CHILD</Label>
          </Tag>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            {Array.from({ length: O.chainShow - 1 }, (_, k) => {
              const t = prog(f, chainAt + 10 + (k + 1) * 9, 10, SOFT);
              const ax = CH.x0 + k * CH.dx;
              const ay = CH.y0 + k * CH.dy;
              const len = Math.hypot(CH.dx, CH.dy) - 2 * CH.r;
              const ux = CH.dx / Math.hypot(CH.dx, CH.dy);
              const uy = CH.dy / Math.hypot(CH.dx, CH.dy);
              return t > 0 ? <line key={k} x1={ax + ux * CH.r} y1={ay + uy * CH.r} x2={ax + ux * (CH.r + len * t)} y2={ay + uy * (CH.r + len * t)} stroke={alpha(C.text, 0.42)} strokeWidth={3} /> : null;
            })}
          </svg>
          {Array.from({ length: O.chainShow }, (_, k) => {
            const t = prog(f, chainAt + 6 + k * 9, 10, SOFT);
            if (t <= 0) return null;
            const c = alpha(C.text, 0.7);
            return (
              <div key={k} style={{ position: "absolute", left: CH.x0 + k * CH.dx - CH.r, top: CH.y0 + k * CH.dy - CH.r, width: 2 * CH.r, height: 2 * CH.r, borderRadius: "50%", border: `3px solid ${c}`, background: C.panelSolid, opacity: t, scale: String(0.6 + 0.4 * t), display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 18, color: C.text, boxSizing: "border-box" }}>
                {k + 1}
              </div>
            );
          })}
          {(() => {
            // the current call: one level deeper every 9 frames, then on past the last drawn node
            const k = Math.max(0, Math.min(O.chainShow - 0.4, (f - (chainAt + 6)) / 9));
            const o = prog(f, chainAt + 6, 8, SOFT) * (1 - prog(f, deepAt + 24, 12, EASE_IN_OUT));
            if (o <= 0) return null;
            return <div style={{ position: "absolute", left: CH.x0 + k * CH.dx - 8, top: CH.y0 + k * CH.dy - 8, width: 16, height: 16, borderRadius: "50%", background: C.amber, opacity: o, zIndex: 0, boxShadow: `0 0 ${14 + 6 * pulse(f, 20)}px ${alpha(C.amber, 0.9)}` }} />;
          })()}
          <Tag at={chainAt + 6 + O.chainShow * 9} x={CH.x0 + (O.chainShow - 1) * CH.dx - 6} y={CH.y0 + (O.chainShow - 1) * CH.dy + 30}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ ...MONO, fontSize: 30, color: C.amber, lineHeight: 1 }}>⋮</span>
              <Label size={24} color={C.amber}>
                {pow10(O.nMax)} DEEP
              </Label>
            </div>
          </Tag>
          {/* the depth gauge */}
          <Tag at={chainAt} x={GAUGE.x} y={GAUGE.y0 - 40} center>
            <Label size={20}>CALL DEPTH</Label>
          </Tag>
          {f >= chainAt ? (
            <div style={{ position: "absolute", left: GAUGE.x - 14, top: GAUGE.y0, width: 28, height: GAUGE.y1 - GAUGE.y0, background: alpha(C.text, 0.06), border: `2px solid ${C.line}`, clipPath: cut(6), opacity: prog(f, chainAt, 10, SOFT) }}>
              {(() => {
                const h = (GAUGE.y1 - GAUGE.y0) * fill;
                const hot = prog(f, stopsAt, 10, SOFT) * (1 - prog(f, raiseAt + 14, 16, EASE_IN_OUT));
                const col = mixCss(C.amber, C.red, hot);
                return <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: h, background: `linear-gradient(180deg, ${alpha(mixCss(col, C.mint, prog(f, raiseAt + 20, 16, SOFT)), 0.9)}, ${alpha(mixCss(col, C.mint, prog(f, raiseAt + 20, 16, SOFT)), 0.4)})` }} />;
              })()}
            </div>
          ) : null}
          {f >= stopsAt - 2 ? (
            <div style={{ position: "absolute", left: GAUGE.x - 30, top: limitY - 2, width: 60, height: 4, background: C.red, boxShadow: `0 0 ${10 + 6 * pulse(f, 30)}px ${alpha(C.red, 0.8)}`, opacity: prog(f, stopsAt, 10, SOFT) }} />
          ) : null}
          <Tag at={stopsAt + 4} until={raiseAt + 12} x={GAUGE.x + 40} y={limitY - 26}>
            <div style={{ ...HEAD, fontSize: 20, letterSpacing: 2, color: C.red, lineHeight: 1.2 }}>
              ≈ {fmt(O.limit)}
              <br />
              PYTHON STOPS
            </div>
          </Tag>
          <Tag at={raiseAt + 26} x={GAUGE.x + 40} y={GAUGE.y1 - 4}>
            <div style={{ ...HEAD, fontSize: 20, letterSpacing: 2, color: C.mint, lineHeight: 1.2 }}>
              LIMIT
              <br />
              10⁵ ✓
            </div>
          </Tag>
          <Tag at={chainAt + 40} x={GAUGE.x + 40} y={GAUGE.y1 - 70}>
            <Label size={20} color={C.amber}>
              {pow10(O.nMax)}
            </Label>
          </Tag>
          <Stamp text="RecursionError" at={stopsAt + 34} until={raiseAt + 8} x={1000} y={500} size={54} rotate={-7} color={C.red} />
          {/* the fixes */}
          <Tag at={raiseAt} x={170} y={604}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ ...MONO, fontSize: 30, color: C.cyan, padding: "10px 16px 8px", background: alpha("#081017", 0.94), border: `2px solid ${alpha(C.cyan, 0.7)}`, clipPath: cut(10) }}>sys.setrecursionlimit(10**5)</div>
              <span style={{ opacity: prog(f, raiseAt + 30, 10, SOFT) }}>
                <Check ok size={44} />
              </span>
            </div>
          </Tag>
          <Tag at={iterAt} x={170} y={684}>
            <Chip text="OR GO ITERATIVE · AN EXPLICIT STACK" color={C.cyan} size={24} />
          </Tag>
          <Tag at={budAt} x={170} y={760}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <Label color={C.mint}>THE BUDGET</Label>
              <Chip text="O(n)" color={C.mint} solid size={34} />
            </div>
          </Tag>
          <Tag at={onceAt + 4} x={170} y={832}>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <Big size={64} color={C.mint}>
                {pow10(O.nMax)} STEPS ≈ {O.passMs} MS
              </Big>
              <Check ok size={52} />
            </div>
          </Tag>
        </div>
      ) : null}

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={170}
        y={276}
        w={900}
        fontSize={24}
        title="brute.py  ·  the oracle"
        code={O.bruteCode}
        appearAt={bruteAt}
        keys={[
          { at: bruteAt, reveal: 12 },
          { at: bendsAt, hl: [10], color: C.amber, tag: "BENDS HERE: LEFT + RIGHT" },
          { at: tryAt, hl: [7, 11, 12], color: C.red, tag: "TRY EVERY NODE AS THE BEND" },
          { at: scratchAt, hl: [1, 2, 3, 4, 5], color: C.amber, tag: "HEIGHT FROM SCRATCH, EVERY TIME" },
          { at: chainSaidAt, hl: [10], color: C.red, tag: "RE-MEASURED AT EVERY NODE" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Tag at={slowAt} x={170} y={836}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text="SLOW · ≈ 5·10⁷ STEPS ON A CHAIN" color={C.red} size={24} />
          <span style={{ opacity: prog(f, rightAt, 12, SOFT) }}>
            <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={24} />
          </span>
        </div>
      </Tag>
      <Tag at={bendsAt - 10} x={1150} y={250}>
        <span style={{ ...MONO, fontSize: 24, color: C.muted }}>
          &gt;&gt;&gt; brute(<span style={{ color: C.text }}>[{(EX.list as (number | null)[]).join(", ")}]</span>)
        </span>
      </Tag>
      <BinTree spec={EX} geo={G2} appear={byLevel(EX, bendsAt - 6, 6)} roles={roles2} tags={visitTags} />
      <Readout
        x={1150}
        y={752}
        w={660}
        states={[
          ...ROWS.map((row, k) => ({
            at: rowAt[k],
            text: (
              <span style={{ ...MONO, fontSize: 30, color: C.text }}>
                bend at <span style={{ color: C.red }}>{EX.nodes.find((n) => n.id === row.id)?.v}</span>: {row.l} + {row.r} = <span style={{ color: C.amber }}>{row.here}</span>
              </span>
            ),
          })),
          { at: chainSaidAt, text: <span style={{ ...MONO, fontSize: 28, color: C.red }}>a chain of {pow10(O.nMax)}: n(n − 1)/2 ≈ 5·10⁷ steps</span> },
        ]}
      />
      <Readout
        x={1150}
        y={806}
        w={660}
        states={[
          { at: rowAt[0] + 30, text: <span style={{ ...MONO, fontSize: 28, color: C.mint }}>best = {O.exDiameter}</span> },
          { at: chainSaidAt + 10, text: <span style={{ ...MONO, fontSize: 26, color: C.muted }}>≈ {O.seconds} s at {pow10(O.rate)} simple steps a second</span> },
        ]}
      />
      <Tag at={oracleAt + 4} x={1150} y={866}>
        <Chip text="ORACLE · THE FAST VERSION MUST MATCH IT" color={C.amber} solid size={24} />
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — step 3: where it bends, what each subtree reports    *
 * ======================================================================= */
const GS: TGeo = { cx: 1000, top: 330, spread: 320, levelH: 150, r: 44 };
const PX = 1250;

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const PATH = S.path as string[];
  /* a */
  const threeAt = T.word("a", "Step three");
  const sevenAt = T.word("a", "Here are seven nodes");
  const whereAt = T.word("a", "Before any code");
  /* b */
  const twoAt = T.word("b", "At node two");
  const fiveAt = T.word("b", "from five");
  const upAt = T.word("b", "up through three to two");
  const downAt = T.word("b", "and down through four");
  const sixAt = T.word("b", "to six");
  const edgesAt = T.word("b", "Four edges");
  const rootAt = T.word("b", "and the root isn't on the path");
  const anyAt = T.word("b", "So any node can be the bend");
  /* c */
  const leftAt = T.word("c", "goes down its left side");
  const rightAt = T.word("c", "and down its right");
  const reportsAt = T.word("c", "So each subtree reports one number");
  const heightAt = T.word("c", "its height");
  /* d */
  const emptyAt = T.word("d", "An empty child reports zero");
  const leafAt = T.word("d", "A leaf reports one");
  const parentAt = T.word("d", "Each parent reports one");
  const w2a = T.word("d", "two, two");
  const w2b = T.word("d", "two, three");
  const w3 = T.word("d", "three, and four");
  const w4 = T.word("d", "four at the root");
  /* e */
  const addAt = T.word("e", "Now add the two reports");
  const nodeTwoAt = T.word("e", "Node two gets two plus two");
  const fourSaid = T.word("e", "four");
  const bigAt = T.word("e", "That's the biggest");
  const bruteAt = T.word("e", "matches the brute force");
  const pathOut = T.s.c;
  const leaves = ["rLLL", "rLRL", "rLRR"];
  const builds: { id: string; at: number; from: string[] }[] = [
    { id: "rLL", at: w2a, from: ["rLLL", "e:rLLR"] },
    { id: "rLR", at: w2b, from: ["rLRL", "rLRR"] },
    { id: "rL", at: w3, from: ["rLL", "rLR"] },
    { id: "r", at: w4, from: ["rL", "e:rR"] },
  ];
  const repOf = (id: string) => (id.startsWith("e:") ? 0 : H7[id]);
  const tokens: TToken[] = builds.flatMap((b) => b.from.map((src, q) => ({ from: src, to: b.id, at: b.at - 18 + q * 3, text: String(repOf(src)), color: C.mint, size: 20 })));
  const hTags: TTag[] = [
    ...leaves.map((id, k) => ({ id, at: leafAt + 6 + k * 5, text: "1", color: C.mint, size: 22 })),
    ...builds.map((b) => ({ id: b.id, at: b.at, text: String(H7[b.id]), color: C.mint, size: 22 })),
  ];
  const POST = SEVEN.post;
  const bendTags: TTag[] = POST.map((id, k) => ({ id, at: addAt + 8 + k * 6, text: String(BEND7[id]), color: id === "rL" ? C.amber : alpha(C.amber, 0.85), side: "below" as const, size: 22, solid: id === "rL" }));
  return (
    <>
      <LoopRing
        visited={[1]}
        keys={[
          { at: 0, step: 2 },
          { at: threeAt, step: 3 },
        ]}
      />
      <BinTree
        spec={SEVEN}
        geo={GS}
        appear={byLevel(SEVEN, sevenAt + 2, 7)}
        rings={[
          ...SEVEN.nodes.map((n, k) => ({ id: n.id, at: whereAt + 10 + k * 4, until: T.s.b, color: C.amber })),
          ...SEVEN.nodes.map((n, k) => ({ id: n.id, at: anyAt + 6 + k * 4, until: anyAt + 46 + k * 4, color: C.amber })),
        ]}
        roles={[
          { id: "rL", at: twoAt, until: pathOut, color: C.red },
          ...PATH.map((id, k) => ({ id, at: [fiveAt + 4, upAt, upAt + 16, downAt + 8, sixAt + 4][k], until: pathOut, color: id === "rL" ? C.red : C.mint })),
          { id: "rL", at: leftAt - 4, until: T.s.d, color: C.red },
          { id: "rLL", at: leftAt + 8, until: T.s.d, color: C.cyan },
          { id: "rLLL", at: leftAt + 14, until: T.s.d, color: C.cyan },
          { id: "rLR", at: rightAt + 4, until: T.s.d, color: C.cyan },
          { id: "rLRL", at: rightAt + 10, until: T.s.d, color: C.cyan },
          { id: "rL", at: nodeTwoAt, until: T.e.e + 20, color: C.amber },
        ]}
        dim={[{ id: "r", at: rootAt + 8, until: anyAt + 8, amount: 0.6 }]}
        tags={[
          { id: "r", at: rootAt + 12, until: anyAt + 8, text: "NOT ON THE PATH", color: C.muted, side: "right" },
          ...hTags,
          ...bendTags,
        ]}
        paths={[
          { ids: [PATH[0], PATH[1]], at: fiveAt + 8, until: pathOut, dur: 14, color: C.mint, width: 8 },
          { ids: [PATH[1], PATH[2]], at: upAt + 10, until: pathOut, dur: 14, color: C.mint, width: 8 },
          { ids: [PATH[2], PATH[3]], at: downAt + 4, until: pathOut, dur: 14, color: C.mint, width: 8 },
          { ids: [PATH[3], PATH[4]], at: sixAt, until: pathOut, dur: 14, color: C.mint, width: 8 },
          { ids: ["rL", "rLL", "rLLL"], at: leftAt + 6, until: T.s.d, dur: 20, color: C.cyan, width: 7 },
          { ids: ["rL", "rLR", "rLRL"], at: rightAt + 2, until: T.s.d, dur: 20, color: C.cyan, width: 7 },
        ]}
        edgeMarks={[
          { from: PATH[1], to: PATH[0], at: fiveAt + 18, until: pathOut, text: "1", color: C.mint },
          { from: PATH[2], to: PATH[1], at: upAt + 20, until: pathOut, text: "2", color: C.mint },
          { from: PATH[2], to: PATH[3], at: downAt + 14, until: pathOut, text: "3", color: C.mint },
          { from: PATH[3], to: PATH[4], at: sixAt + 10, until: pathOut, text: "4", color: C.mint },
        ]}
        hulls={[
          { root: "rLL", at: reportsAt + 6, until: T.s.d, color: C.cyan, label: "REPORTS ONE NUMBER" },
          { root: "rLR", at: reportsAt + 12, until: T.s.d, color: C.cyan, label: "REPORTS ONE NUMBER" },
        ]}
        empties={{ at: emptyAt + 4, until: T.s.e, text: () => "0", color: C.mint, glow: [{ at: emptyAt + 10, until: emptyAt + 40 }] }}
        tokens={tokens}
        dots={[{ keys: [{ at: fiveAt + 6, id: PATH[0] }, { at: fiveAt + 8, id: PATH[1] }, { at: upAt + 10, id: PATH[2] }, { at: downAt + 4, id: PATH[3] }, { at: sixAt, id: PATH[4] }], until: edgesAt + 16, color: C.mint }]}
      />

      {/* ---------------- the side panel ---------------- */}
      <Column x={PX} y={300} w={560} at={sevenAt} until={T.s.b - 2}>
        <Label size={24}>SEVEN NODES</Label>
        <div style={{ marginTop: 18, opacity: prog(f, whereAt, 12, SOFT) }}>
          <Body size={44} color={C.amber}>
            Where does the
            <br />
            longest path bend?
          </Body>
        </div>
      </Column>
      <Column x={PX} y={300} w={560} at={twoAt} until={pathOut}>
        <Label size={24} color={C.mint}>
          THE LONGEST PATH
        </Label>
        <div style={{ ...MONO, fontSize: 40, color: C.text, marginTop: 14, opacity: prog(f, fiveAt, 12, SOFT) }}>
          {PATH.map((id) => V7(id)).join(" → ")}
        </div>
        <div style={{ ...MONO, fontSize: 24, color: C.muted, marginTop: 8, opacity: prog(f, sixAt + 12, 12, SOFT) }}>(or … → 4 → {V7(S.alt as string)}: just as long)</div>
        <div style={{ marginTop: 26, display: "flex", alignItems: "baseline", gap: 16, opacity: prog(f, edgesAt, 12, SOFT) }}>
          <Big size={96} color={C.mint}>
            {PATH.length - 1}
          </Big>
          <Label size={28} color={C.mint}>
            EDGES · BENDS AT NODE 2
          </Label>
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, rootAt + 8, 12, SOFT) }}>
          <Label size={24} color={C.muted}>
            THE ROOT ISN'T ON IT
          </Label>
        </div>
        <div style={{ marginTop: 26, opacity: prog(f, anyAt, 12, SOFT) }}>
          <Chip text="ANY NODE CAN BE THE BEND → CHECK ALL" color={C.amber} solid size={24} />
        </div>
      </Column>
      <Column x={PX} y={300} w={560} at={T.s.c + 2} until={T.s.d}>
        <Label size={24}>A PATH THROUGH NODE 2</Label>
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ opacity: prog(f, leftAt, 12, SOFT), ...MONO, fontSize: 32, color: C.cyan }}>↙ down its left side</div>
          <div style={{ opacity: prog(f, rightAt, 12, SOFT), ...MONO, fontSize: 32, color: C.cyan }}>↘ down its right side</div>
        </div>
        <div style={{ marginTop: 40, opacity: prog(f, reportsAt, 12, SOFT) }}>
          <Label size={24}>SO EACH SUBTREE REPORTS</Label>
        </div>
        <div style={{ marginTop: 10, opacity: prog(f, heightAt, 12, SOFT) }}>
          <Big size={96} color={C.mint}>
            ITS HEIGHT
          </Big>
          <Body size={30} color={C.muted} style={{ marginTop: 10 }}>
            the nodes on its
            <br />
            longest path down
          </Body>
        </div>
      </Column>
      <Column x={PX} y={300} w={560} at={T.s.d + 2} until={T.s.e}>
        <Label size={24}>WHAT EACH SUBTREE REPORTS</Label>
        <div style={{ marginTop: 22 }}>
          <PanelLine at={emptyAt} lit={emptyAt} litUntil={leafAt} color={C.mint} head="EMPTY CHILD → 0" />
          <PanelLine at={leafAt} lit={leafAt} litUntil={parentAt} color={C.mint} head="LEAF → 1" />
          <PanelLine at={parentAt} lit={parentAt} color={C.mint} head="PARENT → 1 + TALLER CHILD" sub="1 + max(left, right)" />
        </div>
        <div style={{ marginTop: 22 }}>
          {builds.map((b) => {
            const t = prog(f, b.at, 10, SOFT);
            const [l, r] = b.from.map(repOf);
            return (
              <div key={b.id} style={{ ...MONO, fontSize: 26, lineHeight: 1.6, color: C.text, opacity: t, translate: `${(1 - t) * 14}px 0px` }}>
                <span style={{ color: C.muted }}>{b.id === "r" ? "root" : `node ${V7(b.id)}`}:</span> 1 + max({l}, {r}) = <span style={{ color: C.mint }}>{H7[b.id]}</span>
              </div>
            );
          })}
        </div>
      </Column>
      <Column x={PX} y={290} w={560} at={T.s.e + 2}>
        <Label size={24} color={C.amber}>
          AT EVERY NODE: LEFT + RIGHT
        </Label>
        <div style={{ marginTop: 16 }}>
          {POST.map((id, k) => {
            const t = prog(f, addAt + 8 + k * 6, 10, SOFT);
            const n = SEVEN.nodes.find((q) => q.id === id)!;
            const l = n.l ? H7[n.l] : 0;
            const r = n.r ? H7[n.r] : 0;
            const best = id === "rL";
            const lt = best ? prog(f, fourSaid, 10, SOFT) : 0;
            return (
              <div key={id} style={{ display: "flex", alignItems: "center", gap: 18, height: 50, opacity: t, translate: `${(1 - t) * 16}px 0px` }}>
                <span style={{ ...HEAD, fontSize: 22, letterSpacing: 2, color: C.muted, width: 110 }}>NODE {n.v}</span>
                <span style={{ ...MONO, fontSize: 30, color: mixCss(C.text, C.amber, lt) }}>
                  {l} + {r} = <span style={{ color: best ? C.amber : C.text }}>{l + r}</span>
                </span>
                {best ? (
                  <span style={{ opacity: lt }}>
                    <Chip text="BEST" color={C.amber} solid size={20} />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 20, display: "flex", alignItems: "center", gap: 16, opacity: prog(f, bigAt, 12, SOFT) }}>
          <Big size={64} color={C.mint}>
            BEST {Math.max(...Object.values(BEND7))}
          </Big>
          <span style={{ opacity: prog(f, bruteAt, 12, SOFT) }}>
            <Chip text="= THE BRUTE FORCE ✓" color={C.mint} solid size={22} />
          </span>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · ONE PASS — step 4: each call returns its height, records l + r     *
 * ======================================================================= */
const GR: TGeo = { cx: 1660, top: 322, spread: 250, levelH: 124, r: 38 };
/** leaves take their counters below; inner nodes on the side away from the parent edge (below, they would sit on the child edges) */
const sideOf = (id: string) => (SEVEN.nodes.find((n) => n.id === id)?.l || SEVEN.nodes.find((n) => n.id === id)?.r ? ("auto" as const) : ("below" as const));

/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const R = N.reduce;
  const L = R.lines as Record<string, number[]>;
  /* a */
  const fourAt = T.word("a", "Step four");
  const bruteAt = T.word("a", "The brute force measures");
  const insteadAt = T.word("a", "Instead");
  const upAt = T.word("a", "from the bottom up");
  const returnsAt = T.word("a", "each call returns its height");
  /* b */
  const contractAt = T.word("b", "That's season one's contract");
  const baseAt = T.word("b", "Base: an empty tree");
  const trustAt = T.word("b", "Trust: the calls");
  const buildAt = T.word("b", "Build: one plus");
  /* c */
  const diamAt = T.word("c", "But we want the diameter");
  const recordsAt = T.word("c", "So each call also records");
  const blankAt = T.word("c", "What goes in the blank?");
  /* d */
  const lrAt = T.word("d", "Left plus right");
  const sidesAt = T.word("d", "the edges down both sides");
  const recAt = T.word("d", "Record it");
  const retAt = T.word("d", "then return the height");
  const onceAt = T.word("d", "Each node is visited once");
  /* e */
  const runAt = T.word("e", "Run it on our seven nodes");
  const callsAt = T.word("e", "Calls return from the bottom up");
  const oneAt = T.word("e", "one, two");
  const twoAt = T.word("e", "two, four");
  const fourSaid = T.word("e", "four");
  const chainAt = T.word("e", "On the chain");
  const swapAt = T.s.c;
  const V = R.visits7 as Record<string, number>;
  const POST = SEVEN.post;
  // brute visits (a), then one pass (a): each node once, in post-order
  const bruteTags: TTag[] = Object.keys(V).map((id, k) => ({ id, at: bruteAt + 14 + k * 7, until: insteadAt + 4, text: `×${V[id]}`, color: V[id] > 1 ? C.amber : C.muted, side: sideOf(id), size: 20 }));
  const onceTags: TTag[] = POST.map((id, k) => ({ id, at: upAt + 4 + k * 7, until: T.s.b + 10, text: "×1", color: C.mint, side: sideOf(id), size: 20 }));
  // the run in e: returns in post-order, synced so the best changes on "one", "two", "four"
  type Row = { id: string; l: number; r: number; bend: number; best: number; ret: number };
  const ROWS = R.rows as Row[];
  const retAtOf: Record<string, number> = {};
  {
    const t3 = oneAt;
    const t4 = Math.max(twoAt, t3 + 24);
    const t2 = Math.max(fourSaid, t4 + 10);
    const sched: Record<string, number> = { rLLL: t3 - 24, rLL: t3, rLRL: t3 + (t4 - t3) / 3, rLRR: t3 + (2 * (t4 - t3)) / 3, rLR: t4, rL: t2, r: t2 + 26 };
    POST.forEach((id) => (retAtOf[id] = Math.round(sched[id])));
  }
  const runTags: TTag[] = [
    ...ROWS.map((row) => ({ id: row.id, at: retAtOf[row.id], text: String(row.ret), color: C.mint, size: 20 })),
    ...ROWS.map((row) => ({ id: row.id, at: retAtOf[row.id] + 4, text: String(row.bend), color: row.id === "rL" ? C.amber : alpha(C.amber, 0.85), side: "below" as const, size: 20, solid: row.id === "rL" })),
  ];
  const runTokens: TToken[] = ROWS.filter((row) => row.id !== "r").map((row) => {
    const parent = SEVEN.nodes.find((n) => n.id === row.id)!.p as string;
    return { from: row.id, to: parent, at: retAtOf[row.id] + 4, dur: 12, text: String(row.ret), color: C.mint, size: 18 };
  });
  const bestKeys = [{ at: runAt, v: 0 }, ...ROWS.map((row) => ({ at: retAtOf[row.id] + 4, v: row.best }))];
  const bestNow = bestKeys.filter((k) => f >= k.at).pop()?.v ?? 0;
  const lastChange = bestKeys.filter((k, i) => f >= k.at && (i === 0 || k.v !== bestKeys[i - 1].v)).pop()?.at ?? runAt;
  const bump = Math.sin(Math.PI * prog(f, lastChange, 12, SOFT));
  return (
    <>
      <LoopRing
        visited={[1, 2]}
        keys={[
          { at: 0, step: 3 },
          { at: fourAt, step: 4 },
        ]}
      />
      {/* ---------------- a, b: height(), the contract ---------------- */}
      <CodeBlock
        x={170}
        y={300}
        w={760}
        fontSize={30}
        title="height.py  ·  one pass"
        code={R.heightCode}
        appearAt={insteadAt - 6}
        disappearAt={swapAt}
        keys={[
          { at: insteadAt - 6, reveal: 6 },
          { at: returnsAt, hl: [6], color: C.mint, tag: "RETURNS ITS HEIGHT" },
          { at: baseAt, hl: [2, 3], color: C.mint, tag: "BASE" },
          { at: trustAt, hl: [4, 5], color: C.cyan, tag: "TRUST" },
          { at: buildAt, hl: [6], color: C.red, tag: "BUILD" },
        ]}
      />
      <Tag at={bruteAt} until={insteadAt + 4} x={170} y={300}>
        <div style={{ width: 760 }}>
          <Label size={24} color={C.amber}>
            THE BRUTE FORCE, ON THE SEVEN NODES
          </Label>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 14 }}>
            <Big size={110} color={C.amber}>
              {R.brute7}
            </Big>
            <Label size={26}>HEIGHT VISITS · SOME NODES 3 TIMES</Label>
          </div>
        </div>
      </Tag>
      <Tag at={contractAt} until={swapAt} x={170} y={706}>
        <Label size={22}>SEASON 01 · EPISODE 01 · THE RECURSION CONTRACT</Label>
      </Tag>
      <Tag at={contractAt + 6} until={swapAt} x={170} y={752}>
        <div style={{ display: "flex", gap: 16 }}>
          {[
            { t: "BASE", c: C.mint, at: baseAt },
            { t: "TRUST", c: C.cyan, at: trustAt },
            { t: "BUILD", c: C.red, at: buildAt },
          ].map((x) => {
            const lt = prog(f, x.at, 10, SOFT);
            return (
              <span key={x.t} style={{ opacity: 0.35 + 0.65 * lt }}>
                <Chip text={x.t} color={x.c} fill={lt} size={30} />
              </span>
            );
          })}
        </div>
      </Tag>
      <Tag at={insteadAt + 10} until={T.s.b + 10} x={950} y={760} right>
        <div style={{ textAlign: "right" }}>
          <Label size={22} color={C.mint}>
            ONE PASS
          </Label>
          <Big size={80} color={C.mint}>
            7 VISITS
          </Big>
        </div>
      </Tag>
      {/* ---------------- c-e: the diameter, one pass ---------------- */}
      <CodeBlock
        x={170}
        y={262}
        w={820}
        fontSize={26}
        title="diameter.py  ·  one pass"
        code={R.blankCode}
        appearAt={swapAt + 6}
        keys={[
          { at: swapAt + 6, reveal: 12 },
          { at: diamAt, hl: [3, 10], color: C.mint, tag: "STILL RETURNS THE HEIGHT" },
          { at: recordsAt, hl: [9], color: C.amber, tag: "RECORD THE BEND" },
          { at: lrAt + 8, hl: [9], color: C.mint, tag: "LEFT + RIGHT" },
          { at: recAt, hl: [9], color: C.amber, tag: "RECORD" },
          { at: retAt, hl: [10], color: C.mint, tag: "RETURN" },
          { at: runAt, hl: [] },
        ]}
        edits={[{ line: 9, text: R.recordLine, at: lrAt + 2 }]}
        marks={[
          { line: 9, text: "______", color: C.amber, from: recordsAt + 6, to: lrAt + 2 },
          { line: 9, text: "left + right", color: C.mint, from: lrAt + 14, to: runAt },
        ]}
      />
      <Tag at={onceAt} x={170} y={866}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Chip text="EACH NODE ONCE" color={C.mint} size={26} />
          <Chip text="O(n)" color={C.mint} solid size={30} />
        </div>
      </Tag>
      {/* the tree, on the right */}
      <BinTree
        spec={SEVEN}
        geo={GR}
        appear={byLevel(SEVEN, 8, 5)}
        roles={[
          ...POST.map((id, k) => ({ id, at: upAt + 4 + k * 7, until: T.s.b + 10, color: C.mint })),
          { id: "rL", at: trustAt - 4, until: swapAt, color: C.red },
          { id: "rL", at: lrAt, until: runAt, color: C.amber },
          ...ROWS.map((row) => ({ id: row.id, at: retAtOf[row.id], color: row.id === "rL" ? C.amber : C.mint })),
        ]}
        tags={[
          ...bruteTags,
          ...onceTags,
          { id: "rLL", at: trustAt + 14, until: swapAt, text: "2", color: C.cyan },
          { id: "rLR", at: trustAt + 18, until: swapAt, text: "2", color: C.cyan },
          { id: "rL", at: buildAt + 22, until: swapAt, text: "1 + 2 = 3", color: C.mint, side: "left" },
          { id: "rL", at: sidesAt, until: runAt, text: "2 + 2 = 4", color: C.amber, side: "left" },
          ...runTags,
        ]}
        tokens={[
          { from: "rLL", to: "rL", at: buildAt + 4, text: "2", color: C.mint, size: 18 },
          { from: "rLR", to: "rL", at: buildAt + 8, text: "2", color: C.mint, size: 18 },
          ...runTokens,
        ]}
        hulls={[
          { root: "rLL", at: trustAt + 6, until: swapAt, color: C.cyan, label: "TRUST", pad: 14 },
          { root: "rLR", at: trustAt + 10, until: swapAt, color: C.cyan, label: "TRUST", pad: 14 },
        ]}
        paths={[
          { ids: ["rL", "rLL", "rLLL"], at: lrAt + 4, until: runAt, dur: 18, color: C.cyan, width: 6 },
          { ids: ["rL", "rLR", "rLRL"], at: lrAt + 12, until: runAt, dur: 18, color: C.cyan, width: 6 },
        ]}
        empties={{ at: baseAt + 4, until: trustAt + 2, text: () => "0", color: C.mint }}
        rings={POST.map((id, k) => ({ id, at: recordsAt + 10 + k * 22, until: recordsAt + 34 + k * 22, color: C.amber }))}
        cursor={[...POST.map((id) => ({ at: retAtOf[id] - 8, id }))]}
        cursorUntil={retAtOf.r + 20}
      />
      <Tag at={runAt} x={1200} y={796}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Label size={24} color={C.amber}>
            BEST
          </Label>
          <Big size={72} color={C.amber} style={{ scale: String(1 + 0.12 * bump), textShadow: `0 0 ${20 * bump}px ${alpha(C.amber, 0.6)}` }}>
            {bestNow}
          </Big>
          <div style={{ marginLeft: 10, ...HEAD, fontSize: 18, letterSpacing: 2, lineHeight: 1.5 }}>
            <div style={{ color: C.mint }}>MINT = RETURNED (THE HEIGHT)</div>
            <div style={{ color: C.amber }}>AMBER = RECORDED (LEFT + RIGHT)</div>
          </div>
        </div>
      </Tag>
      {/* 10^4 vs 5*10^7 */}
      {f >= chainAt - 2 ? (
        <div style={{ ...FULL, opacity: prog(f, chainAt, 12, SOFT) }}>
          {[
            { y: 886, label: "ONE PASS", v: N.open.nMax, txt: `${pow10(N.open.nMax)} STEPS`, c: C.mint },
            { y: 926, label: "BRUTE", v: N.open.worst, txt: "≈ 5·10⁷ STEPS", c: C.red },
          ].map((b, k) => {
            const w = Math.max(6, 300 * (b.v / N.open.worst) * prog(f, chainAt + 6 + k * 8, 30, EASE_IN_OUT));
            return (
              <React.Fragment key={b.label}>
                <div style={{ position: "absolute", left: 1200, top: b.y, ...HEAD, fontSize: 18, letterSpacing: 2, color: b.c, width: 110 }}>{b.label}</div>
                <div style={{ position: "absolute", left: 1316, top: b.y + 2, width: w, height: 20, background: `linear-gradient(90deg, ${alpha(b.c, 0.5)}, ${b.c})`, boxShadow: `0 0 10px ${alpha(b.c, 0.5)}` }} />
                <div style={{ position: "absolute", left: 1316 + w + 12, top: b.y, ...MONO, fontSize: 20, color: b.c, opacity: prog(f, chainAt + 20 + k * 8, 10, SOFT) }}>{b.txt}</div>
              </React.Fragment>
            );
          })}
        </div>
      ) : null}
      <Tag at={callsAt} until={chainAt} x={1200} y={888}>
        <Label size={20}>THE REPORTS COME BACK IN POST-ORDER: 5 3 6 7 4 2 1</Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT — induction; pass information down (1448, BST ranges)     *
 * ======================================================================= */
const GP: TGeo = { cx: 690, top: 360, spread: 280, levelH: 180, r: 48 };
const PX2 = 1290;

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  /* a */
  const fiveAt = T.word("a", "Step five");
  const whyAt = T.word("a", "Why trust the reports?");
  const indAt = T.word("a", "Induction.");
  const emptyAt = T.word("a", "An empty tree reports zero");
  /* b */
  const supposeAt = T.word("b", "Now suppose both children");
  const thenAt = T.word("b", "Then one plus the taller one");
  const everyAt = T.word("b", "So every report is right");
  const leavesAt = T.word("b", "from the leaves to the root");
  const bendAt = T.word("b", "And every node records its bend");
  const missedAt = T.word("b", "the best can't be missed");
  /* c */
  const flowAt = T.word("c", "Not every question flows up");
  const lcAt = T.word("c", "LeetCode fourteen forty-eight");
  const goodIfAt = T.word("c", "a node is good if");
  const whatAt = T.word("c", "What should each call get");
  const pathAt = T.word("c", "on its path from the root");
  /* d */
  const largestAt = T.word("d", "The largest value on the path so far");
  const passAt = T.word("d", "Pass it down, and compare");
  const beatsAt = T.word("d", "Two beats its parent");
  const notRootAt = T.word("d", "but not the root");
  const isntAt = T.word("d", "so it isn't good");
  const threeGoodAt = T.word("d", "Three nodes are good here");
  /* e */
  const bstAt = T.word("e", "A binary search tree works the same way");
  const rangeAt = T.word("e", "pass down the range");
  const leftAt = T.word("e", "Going left");
  const upperAt = T.word("e", "becomes the upper bound");
  const rightAt = T.word("e", "Going right");
  const fourAt = T.word("e", "So four must sit between three and five");
  const part1Out = T.s.c;
  const part2Out = T.s.e;
  // part 1: ✓ climbs level by level
  const climb = [0, 1, 2, 3].map((k) => everyAt + 8 + k * 22);
  const ticks: TTag[] = SEVEN.nodes.map((n) => ({ id: n.id, at: climb[3 - n.d], until: part1Out, text: `${H7[n.id]} ✓`, color: C.mint, size: 20 }));
  const bends: TTag[] = SEVEN.post.map((id, k) => ({ id, at: bendAt + 8 + k * 6, until: part1Out, text: String(BEND7[id]), color: C.amber, side: "below" as const, size: 20, solid: id === "rL" }));
  // part 2: the good nodes. Pass the largest value so far down, in pre-order
  type GRow = { id: string; hi: number | null; good: boolean };
  const GR_ = P.goodRows as GRow[];
  const gPre = GOOD.pre;
  const passT: Record<string, number> = {};
  gPre.forEach((id, k) => (passT[id] = passAt + 4 + k * 12));
  const gTokens: TToken[] = GR_.filter((r) => r.id !== "r").map((r) => ({ from: GOOD.nodes.find((n) => n.id === r.id)!.p as string, to: r.id, at: passT[r.id] - 12, dur: 12, text: String(r.hi), color: C.amber, size: 20 }));
  const verdict = (r: GRow) => (r.good ? "✓" : "✗");
  const gTags: TTag[] = [
    ...GOOD.nodes.filter((n) => n.id !== "r").map((n, k) => ({ id: n.id, at: whatAt + 10 + k * 4, until: passT[n.id] - 4, text: "?", color: C.amber })),
    ...GR_.map((r) => ({ id: r.id, at: passT[r.id], until: part2Out, text: `max ${r.hi === null ? "−" + INF : r.hi} ${verdict(r)}`, color: r.good ? C.mint : C.red, size: 20 })),
  ];
  const gRoles = [
    ...GR_.map((r) => ({ id: r.id, at: passT[r.id] + 2, until: part2Out, color: r.good ? C.mint : C.red })),
    { id: "rLL", at: beatsAt, until: isntAt + 30, color: C.red },
  ];
  // part 3: BST ranges
  const RG = P.ranges as Record<string, (number | null)[]>;
  const rangeT: Record<string, number> = { r: rangeAt + 10, rL: upperAt - 6, rLL: upperAt + 24, rLR: rightAt + 4, rR: rightAt + 18, rRR: rightAt + 32 };
  const bTags: TTag[] = BST.nodes.map((n) => ({ id: n.id, at: rangeT[n.id], text: rng(RG[n.id]), color: n.id === "rLR" ? C.amber : C.cyan, size: 20 }));
  const bTokens: TToken[] = BST.nodes.filter((n) => n.p).map((n) => ({ from: n.p as string, to: n.id, at: rangeT[n.id] - 14, dur: 14, text: rng(RG[n.id]), color: C.cyan, size: 18 }));
  const two = nodeXY(GP, "rLL");
  const rootP = nodeXY(GP, "r");
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: 0, step: 4 },
          { at: fiveAt, step: 5 },
        ]}
      />
      {/* ---------------- a, b: induction on the seven nodes ---------------- */}
      <BinTree
        spec={SEVEN}
        geo={GS}
        appear={byLevel(SEVEN, 6, 5)}
        until={part1Out}
        empties={{ at: emptyAt, until: supposeAt + 4, text: () => "0", color: C.mint, glow: [{ at: emptyAt + 8 }] }}
        hulls={[
          { root: "rLL", at: supposeAt + 4, until: everyAt, color: C.cyan, label: "ASSUME RIGHT" },
          { root: "rLR", at: supposeAt + 10, until: everyAt, color: C.cyan, label: "ASSUME RIGHT" },
        ]}
        roles={[
          { id: "rL", at: supposeAt, until: everyAt, color: C.red },
          ...SEVEN.nodes.map((n) => ({ id: n.id, at: climb[3 - n.d], until: part1Out, color: C.mint })),
          { id: "rL", at: missedAt, until: part1Out, color: C.amber },
        ]}
        tags={[
          { id: "rLL", at: supposeAt + 16, until: everyAt, text: "2", color: C.cyan },
          { id: "rLR", at: supposeAt + 20, until: everyAt, text: "2", color: C.cyan },
          { id: "rL", at: thenAt + 30, until: everyAt, text: "1 + 2 = 3 ✓", color: C.mint, side: "left" },
          ...ticks,
          ...bends,
        ]}
        tokens={[
          { from: "rLL", to: "rL", at: thenAt + 8, text: "2", color: C.cyan, size: 18 },
          { from: "rLR", to: "rL", at: thenAt + 12, text: "2", color: C.cyan, size: 18 },
        ]}
      />
      <Column x={PX} y={300} w={560} at={whyAt} until={part1Out}>
        <Label size={26} color={C.amber}>
          WHY TRUST THE REPORTS?
        </Label>
        <div style={{ marginTop: 12, opacity: prog(f, indAt, 12, SOFT) }}>
          <Big size={78} color={C.text}>
            INDUCTION
          </Big>
        </div>
        <div style={{ marginTop: 26 }}>
          <PanelLine at={emptyAt} lit={emptyAt} litUntil={supposeAt} color={C.mint} head="BASE · EMPTY TREE → 0 ✓" />
          <PanelLine at={supposeAt} lit={supposeAt} litUntil={thenAt} color={C.cyan} head="IF BOTH CHILDREN ARE RIGHT …" />
          <PanelLine at={thenAt} lit={thenAt} litUntil={everyAt} color={C.mint} head="… 1 + THE TALLER ONE IS RIGHT" />
          <PanelLine at={leavesAt} lit={leavesAt} litUntil={bendAt} color={C.mint} head="LEAVES → PARENTS → ROOT ✓" />
          <PanelLine at={bendAt} lit={missedAt} color={C.amber} head="EVERY NODE RECORDS ITS BEND" sub="so the best (4, node 2) is found" />
        </div>
      </Column>

      {/* ---------------- c, d: count good nodes (LC 1448) ---------------- */}
      <BinTree
        spec={GOOD}
        geo={GP}
        appear={byLevel(GOOD, flowAt + 18, 7)}
        until={part2Out}
        tokens={gTokens}
        tags={gTags}
        roles={gRoles}
        rings={[{ id: "rLL", at: beatsAt, until: isntAt + 30, color: C.red }]}
        edgeMarks={[{ from: "rL", to: "rLL", at: beatsAt + 8, until: isntAt + 30, text: "2 ≥ 1 ✓", color: C.mint, size: 22 }]}
        dots={[
          { keys: [{ at: pathAt, id: "r" }, { at: pathAt + 2, id: "rL" }, { at: pathAt + 20, id: "rLL" }], until: pathAt + 44, color: C.amber },
          { keys: [{ at: pathAt + 40, id: "r" }, { at: pathAt + 42, id: "rR" }, { at: pathAt + 60, id: "rRR" }], until: pathAt + 84, color: C.amber },
        ]}
      />
      <Arc a={[two.x - 30, two.y - 54]} b={[rootP.x - 54, rootP.y - 18]} at={notRootAt} until={isntAt + 30} color={C.red} lift={120} label="2 < 3 ✗" labelSize={26} />
      <Column x={PX2} y={300} w={520} at={flowAt} until={part2Out}>
        <Label size={24}>SOME QUESTIONS FLOW DOWN</Label>
        <div style={{ marginTop: 18, opacity: prog(f, lcAt, 12, SOFT) }}>
          <Chip text={`LEETCODE ${PROBLEMS[1448].id} · COUNT GOOD NODES`} color={C.red} size={22} />
        </div>
        <div style={{ marginTop: 22, opacity: prog(f, goodIfAt, 12, SOFT) }}>
          <Body size={34}>
            A node is <span style={{ color: C.mint }}>good</span> if nothing above it, on its path from the root, is bigger.
          </Body>
        </div>
        <div style={{ marginTop: 26, opacity: prog(f, largestAt, 12, SOFT) }}>
          <Label size={24} color={C.amber}>
            PASS DOWN: THE LARGEST VALUE SO FAR
          </Label>
          <div style={{ ...MONO, fontSize: 24, color: C.muted, marginTop: 8 }}>good if node.val ≥ that max</div>
        </div>
        <div style={{ marginTop: 26, display: "flex", alignItems: "baseline", gap: 16, opacity: prog(f, threeGoodAt, 12, SOFT) }}>
          <Big size={84} color={C.mint}>
            {P.goodCount} GOOD
          </Big>
          <Label size={22} color={C.mint}>
            NODES
          </Label>
        </div>
      </Column>

      {/* ---------------- e: a BST's range ---------------- */}
      <BinTree
        spec={BST}
        geo={GP}
        appear={byLevel(BST, bstAt + 6, 7)}
        tags={bTags}
        tokens={bTokens}
        roles={[
          { id: "rLR", at: fourAt, color: C.amber },
          ...BST.nodes.map((n) => ({ id: n.id, at: rangeT[n.id] + 2, until: fourAt, color: C.cyan })),
        ]}
        rings={[{ id: "rLR", at: fourAt, color: C.amber }]}
      />
      <Column x={PX2} y={300} w={520} at={bstAt}>
        <Label size={24} color={C.cyan}>
          A BINARY SEARCH TREE
        </Label>
        <div style={{ ...MONO, fontSize: 28, color: C.text, marginTop: 12 }}>left &lt; node &lt; right, everywhere</div>
        <div style={{ marginTop: 26, opacity: prog(f, rangeAt, 12, SOFT) }}>
          <Label size={24} color={C.cyan}>
            PASS DOWN THE RANGE (lo, hi)
          </Label>
        </div>
        <div style={{ marginTop: 20 }}>
          <PanelLine at={leftAt} lit={leftAt} litUntil={rightAt} color={C.cyan} head="GOING LEFT: hi = node.val" />
          <PanelLine at={rightAt} lit={rightAt} litUntil={fourAt} color={C.cyan} head="GOING RIGHT: lo = node.val" />
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, fourAt + 6, 12, SOFT) }}>
          <Big size={84} color={C.amber}>
            3 &lt; 4 &lt; 5
          </Big>
          <Label size={22} color={C.muted}>
            ABOVE ITS PARENT, BELOW ITS GRANDPARENT
          </Label>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · THE TEMPLATES — step 6: the report; BFS level order                *
 * ======================================================================= */
const GT: TGeo = { cx: 1660, top: 302, spread: 240, levelH: 110, r: 32 };

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  const RL = TP.reportLines as Record<string, number[]>;
  const BL = TP.bfsLines as Record<string, number[]>;
  /* a */
  const sixAt = T.word("a", "Step six");
  const twoAt = T.word("a", "There are two");
  /* b */
  const firstAt = T.word("b", "The first is the report");
  const emptyAt = T.word("b", "Handle the empty tree");
  const trustAt = T.word("b", "trust both children");
  const recordAt = T.word("b", "record what bends here");
  const returnAt = T.word("b", "and return the report");
  const vAts = [T.word("b", "Height"), T.word("b", "balance"), T.word("b", "diameter"), T.word("b", "max path sum")];
  const sameAt = T.word("b", "same shape");
  /* c */
  const secondAt = T.word("c", "The second goes level by level");
  const queueAt = T.word("c", "with a queue");
  const roundAt = T.word("c", "At the start of each round");
  const oneLevelAt = T.word("c", "exactly one level");
  const popAt = T.word("c", "Pop that many nodes");
  const pushAt = T.word("c", "and push their children");
  /* d */
  const fourLvAt = T.word("d", "Our seven nodes come out");
  const lv = [T.word("d", "One."), T.word("d", "Two."), T.word("d", "Three, four."), T.word("d", "Five, six, seven.")];
  const sideAt = T.word("d", "The right side view");
  const lastAt = T.word("d", "is the last node of each level");
  const listAt = T.word("d", "one, two, four, seven");
  const bOut = T.s.c;
  const LEVELS = TP.levels as number[][];
  const ROUNDS = TP.rounds as { start: string[]; pushed: string[] }[];
  // queue events: round 0 in c; rounds 1..3 on "Two.", "Three, four.", "Five, six, seven."
  const roundAts = [popAt, lv[1], lv[2], lv[3]];
  const items: QItem[] = [];
  const inAt: Record<string, number> = { r: roundAt + 8 };
  ROUNDS.forEach((rd, k) => {
    rd.start.forEach((id, q) => {
      const outAt = roundAts[k] + q * 6;
      items.push({ id, text: V7(id), in: inAt[id] ?? outAt - 20, out: outAt });
    });
    rd.pushed.forEach((id, q) => (inAt[id] = (k === 0 ? pushAt + 4 : roundAts[k] + 8) + q * 6));
  });
  // nodes light as they are popped
  const popRoles = items.map((it) => ({ id: it.id, at: it.out as number, color: C.mint }));
  const SIDE = TP.side as number[];
  const lastIds = ROUNDS.map((rd) => rd.start[rd.start.length - 1]);
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4]}
        keys={[
          { at: 0, step: 5 },
          { at: sixAt, step: 6 },
        ]}
      />
      {/* ---------------- a: two templates ---------------- */}
      {[
        { x: 300, n: "1", t: "THE REPORT", s: "post-order · one pass · return + record", c: C.mint },
        { x: 1000, n: "2", t: "LEVEL BY LEVEL", s: "BFS · a queue · one level per round", c: C.cyan },
      ].map((card, k) => (
        <Tag key={card.n} at={k === 0 ? sixAt + 8 : twoAt} until={firstAt - 2} x={card.x} y={420}>
          <div style={{ width: 620, height: 230, boxSizing: "border-box", padding: "30px 36px", background: C.panelSolid, border: `2px solid ${C.line}`, borderTop: `4px solid ${card.c}`, clipPath: cut(20) }}>
            <Label size={24} color={card.c}>
              TEMPLATE {card.n}
            </Label>
            <Big size={78} style={{ marginTop: 10 }}>
              {card.t}
            </Big>
            <div style={{ ...MONO, fontSize: 24, color: C.muted, marginTop: 14 }}>{card.s}</div>
          </div>
        </Tag>
      ))}
      {/* ---------------- b: the report ---------------- */}
      <CodeBlock
        x={170}
        y={262}
        w={880}
        fontSize={24}
        title="report.py  ·  template 1 of 2"
        code={TP.report}
        appearAt={firstAt}
        disappearAt={bOut}
        keys={[
          { at: firstAt, reveal: 12 },
          { at: firstAt + 20, hl: RL.def, color: C.mint, tag: "WHAT DOES IT TELL ITS PARENT?" },
          { at: emptyAt, hl: RL.base, color: C.mint, tag: "THE EMPTY TREE" },
          { at: trustAt, hl: RL.trust, color: C.cyan, tag: "TRUST BOTH CHILDREN" },
          { at: recordAt, hl: RL.record, color: C.amber, tag: "RECORD WHAT BENDS HERE" },
          { at: returnAt, hl: RL.ret, color: C.red, tag: "RETURN THE REPORT" },
        ]}
      />
      {[
        { id: 104, t: "HEIGHT", s: "return 1 + max(left, right)", c: C.mint },
        { id: 110, t: "BALANCED", s: "return −1 once |left − right| > 1", c: C.cyan },
        { id: 543, t: "DIAMETER", s: "record left + right, return the height", c: C.amber },
        { id: 124, t: "MAX PATH SUM", s: "return node + the better gain (≥ 0)", c: C.red },
      ].map((v, k) => (
        <Tag key={v.id} at={vAts[k]} until={bOut} x={1100} y={276 + k * 128} dx={30}>
          <div style={{ width: 710, height: 112, boxSizing: "border-box", padding: "16px 24px", background: C.panelSolid, border: `2px solid ${C.line}`, borderLeft: `5px solid ${v.c}`, clipPath: cut(14) }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
              <span style={{ ...HEAD, fontSize: 22, letterSpacing: 2, color: C.muted }}>LC {v.id}</span>
              <span style={{ ...HEAD, fontSize: 30, letterSpacing: 3, color: v.c }}>{v.t}</span>
            </div>
            <div style={{ ...MONO, fontSize: 24, color: C.text, marginTop: 8 }}>{v.s}</div>
          </div>
        </Tag>
      ))}
      <Tag at={sameAt} until={bOut} x={1100} y={800}>
        <Chip text="SAME SHAPE · ONE POST-ORDER PASS" color={C.mint} solid size={26} />
      </Tag>
      {/* ---------------- c, d: level by level ---------------- */}
      <CodeBlock
        x={170}
        y={258}
        w={800}
        fontSize={22}
        title="level_order.py  ·  template 2 of 2"
        code={TP.bfs}
        appearAt={secondAt}
        keys={[
          { at: secondAt, reveal: 17 },
          { at: queueAt, hl: BL.init, color: C.cyan, tag: "A QUEUE" },
          { at: roundAt, hl: BL.round, color: C.amber, tag: "ONE LEVEL PER ROUND" },
          { at: popAt, hl: BL.pop, color: C.red, tag: "POP THAT MANY" },
          { at: pushAt, hl: BL.push, color: C.cyan, tag: "PUSH THEIR CHILDREN" },
          { at: fourLvAt, hl: BL.level, color: C.mint, tag: "ONE LIST PER LEVEL" },
          { at: sideAt, hl: [] },
        ]}
      />
      {/* level bands */}
      {[0, 1, 2, 3].map((d) => {
        const y = GT.top + d * GT.levelH;
        const o = vis(f, secondAt + 10 + d * 5, undefined, 12, 10);
        if (o <= 0) return null;
        const lit = Math.max(vis(f, roundAts[d] - 6, (roundAts[d + 1] ?? lv[3] + 40) - 6, 8, 10), d === 0 ? vis(f, lv[0], lv[1] - 6, 8, 10) : 0);
        return (
          <React.Fragment key={d}>
            <div style={{ position: "absolute", left: 1090, top: y - 44, width: 720, height: 88, background: alpha(mixCss(C.text, C.mint, lit), 0.035 + 0.06 * lit), border: `1px solid ${alpha(mixCss(C.text, C.mint, lit), 0.08 + 0.25 * lit)}`, borderRadius: 14, opacity: o }} />
            <div style={{ position: "absolute", left: 1106, top: y, translate: "0px -50%", ...HEAD, fontSize: 18, letterSpacing: 2, color: mixCss(C.dim, C.mint, lit), opacity: o }}>LEVEL {d}</div>
          </React.Fragment>
        );
      })}
      <BinTree spec={SEVEN} geo={GT} appear={byLevel(SEVEN, secondAt + 10, 5)} roles={[...popRoles, ...lastIds.map((id) => ({ id, at: lastAt + 6, color: C.amber }))]} rings={lastIds.map((id, k) => ({ id, at: listAt + k * 8, color: C.amber }))} />
      {/* the view from the right */}
      {lastIds.map((id, k) => {
        const p = nodeXY(GT, id);
        const t = prog(f, lastAt + 8 + k * 6, 14, EASE_IN_OUT);
        if (t <= 0) return null;
        const x0 = 1800;
        const x1 = p.x + GT.r + 10;
        return (
          <svg key={id} width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, lastAt + 8 + k * 6, 8, SOFT) }}>
            <line x1={x0} y1={p.y} x2={mix(x0, x1, t)} y2={p.y} stroke={C.amber} strokeWidth={3} strokeDasharray="8 7" />
            <path d={`M ${mix(x0, x1, t)} ${p.y} l 14 -9 l 0 18 Z`} fill={C.amber} />
          </svg>
        );
      })}
      <QueueRow x={1170} y={714} cw={58} ch={58} gap={14} items={items} at={queueAt} label="QUEUE · AT THE START OF EACH ROUND" />
      <Tag at={lv[0]} x={1100} y={812}>
        <span style={{ ...MONO, fontSize: 30, color: C.muted }}>
          levels = [
          {LEVELS.map((lvl, k) => (f < lv[k] ? null : (
            <span key={k} style={{ opacity: prog(f, lv[k], 8, SOFT), color: C.text }}>
              {k ? ", " : ""}[
              {lvl.map((v, q) => (
                <span key={q} style={{ color: q === lvl.length - 1 ? mixCss(C.text, C.amber, prog(f, lastAt + 8 + k * 6, 10, SOFT)) : C.text }}>
                  {q ? ", " : ""}
                  {v}
                </span>
              ))}
              ]
            </span>
          )))}
          ]
        </span>
      </Tag>
      <Tag at={sideAt} x={1100} y={872}>
        <span style={{ ...MONO, fontSize: 30, color: C.amber }}>
          right side view (LC 199) → [
          {SIDE.map((v, k) => (f < listAt + k * 8 ? null : (
            <span key={k} style={{ opacity: prog(f, listAt + k * 8, 8, SOFT) }}>
              {k ? ", " : ""}
              {v}
            </span>
          )))}
          ]
        </span>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 06 · STRESS TEST — step 7: a BST check that compares parents only       *
 * ======================================================================= */
const GF: TGeo = { cx: 1480, top: 360, spread: 200, levelH: 170, r: 48 };
const GX: TGeo = { cx: 1450, top: 560, spread: 120, levelH: 110, r: 36 };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const SN = N.stress;
  const FI = SN.first as { test: number; n: number; tree: (number | null)[] };
  const PER = SN.perSize as { n: number; pass: number }[];
  /* a */
  const sevenAt = T.word("a", "Step seven");
  const lcAt = T.word("a", "LeetCode ninety-eight");
  const draftAt = T.word("a", "Here's a first draft");
  const checksAt = T.word("a", "It checks every parent");
  /* b */
  const testAt = T.word("b", "Test it against the brute force");
  const tinyAt = T.word("b", "Tiny random trees");
  const sizesAt = T.word("b", "one to seven nodes");
  const hundredAt = T.word("b", "A hundred per size");
  /* c */
  const failAt = T.word("c", "The first mismatch is test two hundred five");
  const rootAt = T.word("c", "Root two");
  const leftAt = T.word("c", "its left child one");
  const rrAt = T.word("c", "and one's right child, three");
  const saysAt = T.word("c", "The draft says it's valid");
  const noAt = T.word("c", "The brute force says no");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const pairAt = T.word("d", "Every pair checks out");
  const belowAt = T.word("d", "one is below two");
  const aboveAt = T.word("d", "and three is above one");
  const sitsAt = T.word("d", "But three sits in two's left subtree");
  const mustAt = T.word("d", "so it must be below two");
  const neverAt = T.word("d", "The draft never compares them");
  /* e */
  const fixAt = T.word("e", "The fix: pass the range down");
  const goingAt = T.word("e", "Going left from two");
  const upperAt = T.word("e", "the upper bound is two");
  const outAt = T.word("e", "so three is out");
  const againAt = T.word("e", "Run it again");
  const allAt_ = T.word("e", "all seven hundred tests pass");
  /* f */
  const enoughAt = T.word("f", "Three nodes were enough");
  const bugsAt = T.word("f", "Tree bugs hide in tiny trees");
  const smallestAt = T.word("f", "test the smallest ones first");
  const harnessOut = rootAt - 4;
  const treeOut = T.s.f;
  const EDITS = SN.edits as { line: number; text: string }[];
  const FR = SN.ranges as Record<string, (number | null)[]>;
  const ex = spec({ nodes: [{ id: "r", v: 2, l: "rL", r: "rR", d: 0, p: null }, { id: "rL", v: 1, l: null, r: null, d: 1, p: "r" }, { id: "rR", v: 3, l: null, r: null, d: 1, p: "r" }], pre: [], post: [], bfs: [], empty: [], list: [2, 1, 3] });
  const rows: TRow[] = [
    { at: hundredAt + 10, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(valid)</span> },
    {
      at: failAt + 2,
      node: (
        <span style={{ ...MONO, fontSize: 24, color: C.mint }}>
          tests 1–{Math.max(1, Math.round(prog(f, failAt + 2, 44, EASE_IN_OUT) * (FI.test - 1)))} ✓
        </span>
      ),
    },
    {
      at: failAt + 50,
      node: (
        <span style={{ ...MONO, fontSize: 24, color: C.red }}>
          test {FI.test} · {FI.n} nodes · [{FI.tree.map((v) => (v === null ? "null" : v)).join(", ")}]
        </span>
      ),
    },
    {
      at: saysAt,
      node: (
        <div style={{ display: "flex", alignItems: "center", gap: 18, ...MONO, fontSize: 24 }}>
          <span style={{ color: C.red }}>draft → True</span>
          <span style={{ color: C.text, opacity: prog(f, noAt, 10, SOFT) }}>≠ brute → False</span>
          <span style={{ color: C.red, opacity: prog(f, noAt + 8, 10, SOFT) }}>✗</span>
        </div>
      ),
    },
    { at: againAt, node: <span style={{ ...MONO, fontSize: 24, color: C.muted }}>&gt;&gt;&gt; stress(valid)   # fixed: pass the range</span> },
    {
      at: againAt + 10,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 24, color: C.mint, width: "100%" }}>
          <span style={{ width: 340 }}>
            tests {Math.max(1, Math.round(prog(f, againAt + 10, Math.max(20, allAt_ - againAt - 10), EASE_IN_OUT) * SN.total))} / {SN.total}
          </span>
          <span style={{ opacity: prog(f, allAt_, 10, SOFT) }}>all pass ✓</span>
        </div>
      ),
    },
  ];
  const fp = { r: nodeXY(GF, "r"), rL: nodeXY(GF, "rL"), rLR: nodeXY(GF, "rLR") };
  const maxFail = Math.max(...PER.map((p) => 100 - p.pass));
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 6 },
          { at: sevenAt, step: 7 },
        ]}
      />
      {/* ---------------- a: LC 98, the draft ---------------- */}
      <Tag at={lcAt} until={testAt} x={1080} y={276}>
        <div style={{ width: 720 }}>
          <Chip text={`LEETCODE ${PROBLEMS[98].id} · ${PROBLEMS[98].title.toUpperCase()}`} color={C.red} size={24} />
          <div style={{ marginTop: 24 }}>
            <Body size={34}>Is it a valid binary search tree?</Body>
          </div>
          <div style={{ ...MONO, fontSize: 24, color: C.muted, marginTop: 14 }}>every value in the left subtree &lt; node</div>
          <div style={{ ...MONO, fontSize: 24, color: C.muted, marginTop: 6 }}>every value in the right subtree &gt; node</div>
        </div>
      </Tag>
      <BinTree spec={ex} geo={GX} appear={allAt(ex, lcAt + 20)} until={testAt} roles={[{ id: "r", at: lcAt + 36, color: C.mint }, { id: "rL", at: lcAt + 36, color: C.mint }, { id: "rR", at: lcAt + 36, color: C.mint }]} />
      <Tag at={lcAt + 40} until={testAt} x={1450} y={732} center>
        <Chip text="[2, 1, 3] · VALID ✓" color={C.mint} size={24} />
      </Tag>
      <CodeBlock
        x={170}
        y={250}
        w={880}
        fontSize={24}
        title="draft.py  ·  first try"
        code={SN.draft}
        appearAt={draftAt - 4}
        keys={[
          { at: draftAt - 4, reveal: 8 },
          { at: checksAt, hl: [4, 5, 6, 7], color: C.amber, tag: "A PARENT VS ITS TWO CHILDREN" },
          { at: testAt, hl: [] },
          { at: pairAt, hl: [4, 5, 6, 7], color: C.mint, tag: "EVERY CHECK PASSES" },
          { at: sitsAt, hl: [8], color: C.red, tag: "NO LIMITS FROM ABOVE" },
          { at: fixAt + 4, hl: [1, 4], color: C.mint, tag: "PASS THE RANGE DOWN" },
          { at: enoughAt, hl: [] },
        ]}
        edits={EDITS.map((e, k) => ({ line: e.line, text: e.text, at: fixAt + 8 + k * 7 }))}
      />
      {/* ---------------- b, c: the harness, the terminal ---------------- */}
      <CodeBlock
        x={1080}
        y={250}
        w={740}
        fontSize={24}
        title="stress.py  ·  step 7"
        code={SN.harness}
        appearAt={testAt}
        disappearAt={harnessOut}
        keys={[
          { at: testAt, reveal: 9 },
          { at: testAt + 30, hl: [7], color: C.red, tag: "BRUTE: THE DEFINITION" },
          { at: tinyAt, hl: [3, 6], color: C.cyan, tag: "1–7 NODES · VALUES 1..n" },
          { at: hundredAt, hl: [3, 4], color: C.mint, tag: "100 PER SIZE · SMALL FIRST" },
          { at: failAt, hl: [7, 8], color: C.amber, tag: "STOP AT THE FIRST MISMATCH" },
        ]}
      />
      <Tag at={sizesAt} until={harnessOut} x={1080} y={700}>
        <div style={{ ...MONO, fontSize: 22, color: C.muted, lineHeight: 1.5 }}>
          random_tree(rng, n): a random shape,
          <br />
          the values 1..n shuffled · seed {SN.seed}
        </div>
      </Tag>
      {f >= failAt + 44 && f < pairAt + 12 ? (
        <div style={{ position: "absolute", left: 170, top: 680, width: 880, height: 250, opacity: vis(f, failAt + 50, pairAt, 12, 10), boxShadow: `0 0 ${18 + 14 * pulse(f, 40)}px ${alpha(C.red, 0.32)}`, border: `2px solid ${alpha(C.red, 0.55)}`, boxSizing: "border-box" }} />
      ) : null}
      <Terminal
        x={170}
        y={680}
        w={880}
        h={250}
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
              { at: hundredAt + 10, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="DRAFT" color={C.amber} size={20} /></div> },
              { at: failAt + 50, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`FAILS AT TEST ${FI.test} · ${FI.n} NODES`} color={C.red} solid size={20} /></div> },
              { at: wrongAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="WHAT WENT WRONG?" color={C.amber} solid size={20} /></div> },
              { at: againAt, text: <div style={{ width: 380, textAlign: "right" }}><Chip text="FIXED · RERUN" color={C.mint} size={20} /></div> },
              { at: allAt_, text: <div style={{ width: 380, textAlign: "right" }}><Chip text={`${SN.total} / ${SN.total}`} color={C.mint} solid size={20} /></div> },
            ]}
          />
        }
      />
      {/* ---------------- c-e: the failing tree ---------------- */}
      <BinTree
        spec={FAIL}
        geo={GF}
        appear={{ r: rootAt + 2, rL: leftAt + 2, rLR: rrAt + 6 }}
        until={treeOut}
        roles={[
          { id: "r", at: pairAt, until: fixAt, color: C.mint },
          { id: "rL", at: belowAt, until: fixAt, color: C.mint },
          { id: "rLR", at: aboveAt, until: sitsAt, color: C.mint },
          { id: "rLR", at: sitsAt + 10, until: fixAt, color: C.red },
          { id: "r", at: mustAt, until: fixAt, color: C.amber },
          { id: "rLR", at: outAt, color: C.red },
        ]}
        edgeMarks={[
          { from: "r", to: "rL", at: belowAt, until: fixAt, text: "1 < 2 ✓", color: C.mint },
          { from: "rL", to: "rLR", at: aboveAt, until: fixAt, text: "3 > 1 ✓", color: C.mint },
        ]}
        hulls={[{ root: "rL", at: sitsAt, until: fixAt, color: C.red, label: "2's LEFT SUBTREE · ALL MUST BE < 2", pad: 22 }]}
        cursor={[
          { at: saysAt - 34, id: "r" },
          { at: saysAt - 18, id: "rL" },
          { at: saysAt - 2, id: "rLR" },
        ]}
        cursorUntil={saysAt + 24}
        rings={["r", "rL", "rLR"].map((id, k) => ({ id, at: noAt + k * 8, until: wrongAt + 24, color: C.amber }))}
        tags={[
          { id: "r", at: goingAt, text: rng(FR.r), color: C.cyan, size: 22 },
          { id: "rL", at: upperAt, text: rng(FR.rL), color: C.cyan, size: 22 },
          { id: "rLR", at: outAt - 8, text: rng(FR.rLR), color: C.red, size: 22 },
        ]}
        tokens={[
          { from: "r", to: "rL", at: upperAt - 14, dur: 14, text: rng(FR.rL), color: C.cyan, size: 18 },
          { from: "rL", to: "rLR", at: outAt - 22, dur: 14, text: rng(FR.rLR), color: C.cyan, size: 18 },
        ]}
      />
      <Arc a={[fp.rLR.x + 48, fp.rLR.y - 6]} b={[fp.r.x + 40, fp.r.y + 30]} at={mustAt} until={fixAt} color={C.red} lift={0} />
      <Tag at={mustAt + 10} until={fixAt} x={fp.r.x + 70} y={500}>
        <span style={{ ...MONO, fontSize: 30, color: C.red }}>3 &lt; 2 ?</span>
      </Tag>
      <Stamp text="NEVER COMPARED" at={neverAt} until={fixAt} x={1480} y={590} size={42} rotate={-6} color={C.red} />
      <Tag at={outAt + 10} until={treeOut} x={1150} y={800}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ ...MONO, fontSize: 32, color: C.red }}>3 not in (1, 2) → False</span>
          <Chip text="= BRUTE ✓" color={C.mint} solid size={22} />
        </div>
      </Tag>
      {/* ---------------- f: mismatches per size ---------------- */}
      <Column x={1100} y={276} w={700} at={enoughAt}>
        <Label size={24}>THE DRAFT · MISMATCHES PER 100 TREES</Label>
        <div style={{ position: "relative", height: 380, marginTop: 20 }}>
          <div style={{ position: "absolute", left: 0, top: 330, width: 690, height: 3, background: alpha(C.text, 0.25) }} />
          {PER.map((p, k) => {
            const miss = 100 - p.pass;
            const h = (miss / maxFail) * 270 * prog(f, enoughAt + 8 + k * 5, 16, EASE_IN_OUT);
            const first = p.n === FI.n;
            const col = first ? C.red : miss ? alpha(C.red, 0.55) : C.dim;
            return (
              <React.Fragment key={p.n}>
                <div style={{ position: "absolute", left: 16 + k * 96, top: 330 - h, width: 64, height: Math.max(h, 2), background: `linear-gradient(180deg, ${alpha(col, 0.9)}, ${alpha(col, 0.35)})`, border: miss ? `2px solid ${col}` : undefined, boxSizing: "border-box", boxShadow: first ? `0 0 ${16 + 8 * pulse(f, 40)}px ${alpha(C.red, 0.45)}` : undefined }} />
                <div style={{ position: "absolute", left: 16 + k * 96 + 32, top: 330 - h - 40, translate: "-50% 0px", ...MONO, fontSize: 26, color: miss ? C.red : C.dim, opacity: prog(f, enoughAt + 14 + k * 5, 10, SOFT) }}>{miss}</div>
                <div style={{ position: "absolute", left: 16 + k * 96 + 32, top: 344, translate: "-50% 0px", ...HEAD, fontSize: 20, letterSpacing: 2, color: first ? C.red : C.muted, whiteSpace: "nowrap" }}>{p.n} NODE{p.n > 1 ? "S" : ""}</div>
              </React.Fragment>
            );
          })}
          <div style={{ position: "absolute", left: 16 + 2 * 96 + 80, top: 40, opacity: prog(f, enoughAt + 30, 12, SOFT) }}>
            <Label size={20} color={C.red}>
              ← THE FIRST FAILURE: 3 NODES
            </Label>
          </div>
        </div>
      </Column>
      <Tag at={bugsAt} x={1100} y={740}>
        <Big size={66} color={C.amber}>
          TREE BUGS HIDE IN TINY TREES
        </Big>
      </Tag>
      <Tag at={smallestAt} x={1100} y={818}>
        <Label size={24} color={C.text}>
          1 NODE, 2, 3 … SMALLEST FIRST, EVERY TIME
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · YOUR TURN — pattern card, matches, next episode                     *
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
        ruleAts={[T.word("b", "Constraints first"), T.word("b", "Decide what each subtree reports back"), T.word("b", "Trust the children"), T.word("b", "Pass down what depends"), T.word("b", "And stress test")]}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={5}
        lit={{ 102: T.word("c", "Binary Tree Level Order Traversal"), 297: T.word("c", "Serialize and Deserialize Binary Tree") }}
        tags={{ 543: { text: "IN THIS VIDEO", color: C.mint }, 297: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E10" title="Tries" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E10 · TRIES</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP09_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  prove: Prove,
  template: Template,
  stress: Stress,
  outro: Outro,
};
