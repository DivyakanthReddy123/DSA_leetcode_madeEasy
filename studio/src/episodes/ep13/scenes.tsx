import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { BadgeSpec, DagView, EdgeDim, EdgeFx, EdgePulse, EdgeSpec, ek, NodeFx, NodeNote, NodeRing, NodeSpec, OrderRow, PosKey, PosMap, Strip, StripState } from "./dag";
// every number, plan, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const SUPS: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => SUPS[c])
    .join("");
/** 1.4e7 -> "1.4·10⁷" */
const sci = (x: number, digits = 1) => {
  const e = Math.floor(Math.log10(x));
  return `${(x / 10 ** e).toFixed(digits)}·10${sup(e)}`;
};
const fmtK = (n: number) => n.toLocaleString("en-US");

/** a readout line that cross-fades between states */
const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; until?: number; dur?: number; dy?: number }> = ({ x, y, w, states, until, dur = 10, dy = 14 }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <Morph dur={dur} dy={dy} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w }}>{s.text}</div> }))]} />
    </div>
  );
};
const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 32, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
/** a block that eases in and out */
const Column: React.FC<{ x: number; y: number; w: number; at: number; until?: number; children: React.ReactNode }> = ({ x, y, w, at, until, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>{children}</div>;
};
const Code: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.cyan, size = 28, style }) => (
  <div style={{ ...MONO, fontSize: size, color, padding: "10px 16px 8px", background: alpha("#081017", 0.94), border: `2px solid ${alpha(color, 0.7)}`, clipPath: cut(10), display: "inline-block", ...style }}>{children}</div>
);
/** a light panel with a title */
const Card: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; title?: React.ReactNode; color?: string; children?: React.ReactNode }> = ({ x, y, w, h, at, until, title, color = C.line, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${color}`, clipPath: cut(20), boxSizing: "border-box" }} />
      {title ? <div style={{ position: "absolute", left: 26, top: 20, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      {children}
    </div>
  );
};
/** a counter that cross-fades between values (never a hard swap) */
const Count: React.FC<{ x: number; y: number; w: number; label: string; states: { at: number; v: React.ReactNode }[]; color?: string; until?: number; at: number; size?: number }> = ({ x, y, w, label, states, color = C.text, until, at, size = 56 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <div style={{ ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>{label}</div>
      <Morph dur={8} dy={10} style={{ height: size + 4, marginTop: 4 }} states={states.map((s) => ({ at: s.at, text: <Big size={size} color={color}>{s.v}</Big> }))} />
    </div>
  );
};
/** horizontal bars on a log scale (steps) */
const LogBars: React.FC<{ x: number; y: number; w: number; lo: number; hi: number; bars: { at: number; label: string; v: number; color: string; note: string }[]; until?: number }> = ({ x, y, w, lo, hi, bars, until }) => {
  const f = useCurrentFrame();
  return (
    <>
      {bars.map((b, k) => {
        const o = vis(f, b.at - 4, until, 10, 10);
        if (o <= 0) return null;
        const t = prog(f, b.at, 20, EASE_IN_OUT);
        const frac = (Math.log10(b.v) - lo) / (hi - lo);
        return (
          <div key={k} style={{ position: "absolute", left: x, top: y + k * 118, width: w, opacity: o }}>
            <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: b.color }}>{b.label}</div>
            <div style={{ position: "absolute", left: 0, top: 36, width: Math.max(6, w * frac * t), height: 30, background: `linear-gradient(90deg, ${alpha(b.color, 0.35)}, ${alpha(b.color, 0.9)})`, boxShadow: `0 0 16px ${alpha(b.color, 0.35)}`, clipPath: cut(6) }} />
            <div style={{ position: "absolute", left: 0, top: 76, ...MONO, fontSize: 24, color: C.text, opacity: prog(f, b.at + 10, 10, SOFT) }}>{b.note}</div>
          </div>
        );
      })}
    </>
  );
};
const ProblemTag: React.FC<{ id: number; x: number; y: number; at: number; until?: number }> = ({ id, x, y, at, until }) => {
  const p = PROBLEMS[id];
  return (
    <Tag at={at} until={until} x={x} y={y}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Chip text={`#${p.id} · ${p.title.toUpperCase()}`} color={C.red} size={24} />
        <Label size={20}>{`${p.difficulty.toUpperCase()} · ≈${p.rating}`}</Label>
      </div>
    </Tag>
  );
};
/** a big mono line, e.g. "2 == 6 → False" */
const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 28, color = C.text, style }) => <div style={{ ...MONO, fontSize: size, color, ...style }}>{children}</div>;

/* ======================================================================= *
 * plans, traces and layouts shared by the scenes                          *
 * ======================================================================= */
type KStep = { k: string; c?: number; x?: number; to?: number; push?: boolean; queue: number[]; indeg?: number[] };
type DStep = { k: string; c: number; x?: number; path?: number[]; finished?: number[] };
const R = 46;
const ID6 = ["0", "1", "2", "3", "4", "5"];
/** the six-course plan, drawn in layers: 3 and 0 have no prerequisites */
const PL: PosMap = { "3": [300, 400], "0": [300, 680], "1": [580, 400], "5": [580, 680], "4": [860, 540], "2": [1140, 400] };
/** the same plan on the right half (next to a code listing) */
const PLR: PosMap = { "3": [1190, 400], "0": [1190, 660], "1": [1385, 400], "5": [1385, 660], "4": [1580, 530], "2": [1760, 400] };
const ARROWS = N.small.arrows as number[][]; // [pre, course]
const CYC_BEND = -380;
const lineLayout = (order: (number | string)[], x0: number, dx: number, y: number): PosMap => Object.fromEntries(order.map((c, i) => [String(c), [x0 + i * dx, y] as [number, number]]));
const arcBend = (L: PosMap, a: string, b: string, k = 0.3) => -k * Math.abs(L[b][0] - L[a][0]);
const GREY = "#8C99A5";
const BLACK = "#05080B";

/** frames for a Kahn trace: the init at t0, then the steps spread over [t1, t2] (a pop weighs 1.6, a cross-off 1) */
const spread = (steps: { k: string }[], t0: number, t1: number, t2: number) => {
  const ws = steps.map((s) => (s.k === "pop" ? 1.6 : 1));
  const total = ws.slice(1, -1).reduce((a, b) => a + b, 0) || 1;
  const out = [t0];
  let acc = 0;
  for (let i = 1; i < steps.length; i++) {
    out.push(Math.round(t1 + ((t2 - t1) * acc) / total));
    acc += ws[i];
  }
  return out;
};
/** everything one Kahn trace drives: node colours, crossed-off arrows, travelling dots, count badges, the queue, the order */
const kahnAnim = (steps: KStep[], times: number[], o: { n: number; badgeAt: number; queueAt: number; until?: number; counts?: number[]; keyOf?: (c: number, x: number) => string }) => {
  const nodeFx: NodeFx[] = [];
  const dims: EdgeDim[] = [];
  const pulses: EdgePulse[] = [];
  const bst: Record<string, { at: number; v: number | null }[]> = {};
  const init = steps[0];
  const counts = o.counts ?? init.indeg ?? [];
  for (let c = 0; c < o.n; c++) bst[String(c)] = [{ at: o.badgeAt, v: counts[c] ?? null }];
  const queued: Record<number, number> = {};
  init.queue.forEach((c) => (queued[c] = o.queueAt));
  const strip: StripState[] = [{ at: o.queueAt, ids: init.queue.map(String) }];
  const order: { at: number; v: string }[] = [];
  const popped = new Set<number>();
  steps.forEach((s, i) => {
    const t = times[i];
    if (s.k === "pop" && s.c !== undefined) {
      const c = s.c;
      popped.add(c);
      if (queued[c] !== undefined) nodeFx.push({ at: queued[c], until: t, color: C.amber, ids: [String(c)], fill: 0.45 });
      nodeFx.push({ at: t, until: t + 14, color: C.red, ids: [String(c)], fill: 0.55 });
      nodeFx.push({ at: t + 12, until: o.until, color: C.mint, ids: [String(c)], fill: 0.5 });
      bst[String(c)].push({ at: t + 6, v: null });
      strip.push({ at: t, ids: s.queue.map(String) });
      order.push({ at: t + 4, v: String(c) });
    } else if (s.k === "dec" && s.c !== undefined && s.x !== undefined) {
      const key = o.keyOf ? o.keyOf(s.c, s.x) : ek(s.c, s.x);
      pulses.push({ key, at: t - 10, dur: 10, color: C.mint });
      dims.push({ at: t, until: o.until, keys: [key] });
      bst[String(s.x)].push({ at: t, v: s.to ?? 0 });
      if (s.push) {
        queued[s.x] = t;
        strip.push({ at: t + 2, ids: s.queue.map(String) });
      }
    }
  });
  Object.entries(queued).forEach(([c, t]) => {
    if (!popped.has(Number(c))) nodeFx.push({ at: t, until: o.until, color: C.amber, ids: [c], fill: 0.45 });
  });
  if (o.until !== undefined) for (let c = 0; c < o.n; c++) bst[String(c)].push({ at: o.until, v: null });
  const badges: BadgeSpec[] = Object.entries(bst).map(([id, states]) => ({ id, states }));
  return { nodeFx, dims, pulses, badges, strip, order };
};
/** dots that keep travelling along some arrows (prerequisite → course) from `from` until `until`: one lap per `period` frames */
const flow = (keys: string[], from: number, until: number, color: string = C.mint, period = 40, dur = 16, stagger = 7): EdgePulse[] => {
  const out: EdgePulse[] = [];
  keys.forEach((key, j) => {
    for (let t = from + j * stagger; t + dur <= until; t += period) out.push({ key, at: t, dur, color });
  });
  return out;
};
const planNodes = (at: number | number[], until?: number): NodeSpec[] => ID6.map((id, i) => ({ id, at: Array.isArray(at) ? at[i] : at, until }));
const planEdges = (at: number | number[], extra?: Partial<EdgeSpec>): EdgeSpec[] => ARROWS.map(([a, b], i) => ({ a: String(a), b: String(b), at: Array.isArray(at) ? at[i] : at, ...extra }));

/* ======================================================================= *
 * 01 · THE PROBLEM — the hook, LC 207, the solver's loop, steps 1 and 2    *
 * ======================================================================= */
const HOOK: PosMap = { P: [400, 540], D: [960, 540], A: [1520, 540] };
const MINI_POS: PosMap = { "0": [1330, 380], "1": [1190, 525], "2": [1470, 525], "3": [1330, 670] };
/** the recursion warning: a chain of courses drawn as a snake of dots (one dot ≈ 45 courses) */
const ChainSnake: React.FC<{ x: number; y: number; cols: number; rows: number; dx: number; dy: number; at: number; until?: number; lit: number; crashed: number }> = ({ x, y, cols, rows, dx, dy, at, until, lit, crashed }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const n = cols * rows;
  const pts = Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = r % 2 === 0 ? i % cols : cols - 1 - (i % cols);
    return [x + c * dx, y + r * dy] as [number, number];
  });
  // each dot eases in by the fractional part of the lit count, so nothing switches on in one frame
  const litF = lit * n;
  const col = mixCss(C.amber, C.red, crashed);
  const dotT = (i: number) => Math.max(0, Math.min(1, litF - i));
  const head = Math.max(0, Math.ceil(litF) - 1);
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {pts.slice(1).map((p, i) => (
          <line key={`l${i}`} x1={pts[i][0]} y1={pts[i][1]} x2={p[0]} y2={p[1]} stroke={mixCss(alpha(C.text, 0.18), alpha(col, 0.8), dotT(i + 1))} strokeWidth={3} />
        ))}
        {pts.map((p, i) => (
          <circle key={`c${i}`} cx={p[0]} cy={p[1]} r={8 + 3 * (litF > 0 && i === head ? dotT(i) : 0)} fill={mixCss(C.panel2, col, dotT(i))} stroke={mixCss(alpha(C.text, 0.3), col, dotT(i))} strokeWidth={2} style={litF > 0 && i === head ? { filter: `drop-shadow(0 0 10px ${alpha(col, 0.9 * dotT(i))})` } : undefined} />
        ))}
      </svg>
    </div>
  );
};

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p207 = PROBLEMS[207];
  /* b · the hook */
  const progAt = T.word("b", "Programming before data structures.");
  const dsAt = T.word("b", "data structures");
  const ds2At = T.word("b", "Data structures before algorithms.");
  const algAt = T.word("b", "algorithms");
  const everyAt = T.word("b", "Every plan with prerequisites");
  const orderAt = T.word("b", "is there an order that works?");
  const notAt = T.word("b", "Sometimes, there isn't.");
  const bOut = T.s.c - 4;
  /* c · LC 207 */
  const lcAt = T.s.c;
  const pairAt = T.word("c", "Each prerequisite is a pair");
  const firstAt = T.word("c", "a course you must take first");
  const retAt = T.word("c", "Return true if you can finish every course.");
  const cOut = T.s.d - 4;
  /* e · constraints */
  const conAt = T.s.e + 6;
  const upAt = T.word("e", "Up to two thousand courses");
  const fiveAt = T.word("e", "five thousand prerequisites");
  const tryAt = T.word("e", "Trying every order is hopeless");
  const factAt = T.word("e", "two thousand factorial");
  const passAt = T.word("e", "But one pass over the courses");
  const sevenAt = T.word("e", "just seven thousand steps");
  const recAt = T.word("e", "a recursive search can go two thousand calls deep");
  const stopsAt = T.word("e", "Python stops at about a thousand.");
  const conOut = T.s.f - 2;
  // the search runs down the chain; at Python's limit (halfway) it dies
  const runDur = Math.max(30, stopsAt - recAt - 6);
  const depthNow = Math.min(O.limit, Math.round(O.depth * 0.5 * prog(f, recAt + 6, runDur, (q) => q)));
  const crashed = prog(f, stopsAt, 8, SOFT);
  /* f · brute force */
  const twoAt = T.s.f;
  const roundAt = T.word("f", "Each round, recount");
  const takeAt = T.word("f", "and take one course that's ready");
  const stuckAt = T.word("f", "If nothing is ready while courses remain");
  const obvAt = T.word("f", "Obviously right.");
  const rereadAt = T.word("f", "But every round rereads");
  const roundsAt = T.word("f", "Two thousand rounds");
  const millAt = T.word("f", "fourteen million checks");
  const oracleAt = T.word("f", "Keep it as your oracle.");
  const MINI = O.mini;
  const span = (obvAt - 10 - roundAt) / MINI.rounds.length;
  const rT = MINI.rounds.map((_, k) => Math.round(roundAt + k * span));
  const miniArrows = MINI.pairs.map(([course, pre]) => [String(pre), String(course)]);
  const miniFx: NodeFx[] = [];
  const miniRings: NodeRing[] = [];
  const miniEdgeFx: EdgeFx[] = [];
  const miniBadges: BadgeSpec[] = ["0", "1", "2", "3"].map((id) => ({ id, states: [] as { at: number; v: number | null }[] }));
  const takeT = MINI.rounds.map((_, k) => Math.round(rT[k] + span * 0.66));
  MINI.rounds.forEach((rd, k) => {
    miniArrows.forEach(([a, b], i) => miniEdgeFx.push({ at: rT[k] + 2 + i * 3, until: rT[k] + 14 + i * 3, keys: [ek(a, b)], color: C.amber, width: 6 }));
    rd.missing.forEach((m, c) => miniBadges[c].states.push({ at: rT[k] + 14, v: m === null ? null : m }));
    rd.ready.forEach((c) => miniRings.push({ id: String(c), at: rT[k] + 18, until: takeT[k], color: C.amber }));
    if (rd.take !== null) miniFx.push({ at: takeT[k], color: C.mint, ids: [String(rd.take)], fill: 0.5 });
  });
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: the hook ---------------- */}
      <Column x={0} y={232} w={1920} at={everyAt} until={bOut}>
        <div style={{ textAlign: "center" }}>
          <Label size={26} color={C.muted}>
            EVERY PLAN WITH PREREQUISITES
          </Label>
        </div>
      </Column>
      <Column x={0} y={290} w={1920} at={orderAt} until={bOut}>
        <div style={{ textAlign: "center" }}>
          <Big size={92} color={C.text}>
            IS THERE AN ORDER THAT WORKS?
          </Big>
        </div>
      </Column>
      <DagView
        at={progAt}
        until={bOut}
        pos={HOOK}
        nodes={[
          { id: "P", label: "PROGRAMMING", at: progAt, pill: { w: 330, h: 80 }, size: 32 },
          { id: "D", label: "DATA STRUCTURES", at: dsAt, pill: { w: 390, h: 80 }, size: 32 },
          { id: "A", label: "ALGORITHMS", at: algAt, pill: { w: 320, h: 80 }, size: 32 },
        ]}
        edges={[
          { a: "P", b: "D", at: dsAt + 6, width: 5 },
          { a: "D", b: "A", at: algAt + 6, width: 5 },
          { a: "A", b: "P", at: notAt + 4, bend: -330, color: C.red, width: 6, draw: 18 },
        ]}
        nodeFx={[
          { at: orderAt + 10, until: notAt + 6, color: C.mint, ids: ["P"], fill: 0.4 },
          { at: orderAt + 24, until: notAt + 6, color: C.mint, ids: ["D"], fill: 0.4 },
          { at: orderAt + 38, until: notAt + 6, color: C.mint, ids: ["A"], fill: 0.4 },
          { at: notAt + 18, color: C.red, ids: ["P", "D", "A"], fill: 0.35 },
        ]}
        edgeFx={[
          { at: orderAt + 16, until: notAt + 6, keys: ["P>D"], color: C.mint },
          { at: orderAt + 30, until: notAt + 6, keys: ["D>A"], color: C.mint },
          { at: notAt + 18, keys: ["P>D", "D>A"], color: C.red },
        ]}
        pulses={[
          { key: "P>D", at: orderAt + 12, dur: 12, color: C.mint },
          { key: "D>A", at: orderAt + 26, dur: 12, color: C.mint },
        ]}
        notes={["P", "D", "A"].map((id, k) => ({ id, at: orderAt + 10 + k * 14, until: notAt + 6, dy: 58, text: <Big size={52} color={C.mint}>{k + 1}</Big> }))}
      />
      <Tag at={ds2At + 4} until={orderAt} x={960} y={640} center>
        <Label size={24} color={C.muted}>
          EACH ARROW: TAKE THIS FIRST
        </Label>
      </Tag>
      <Stamp text="NO ORDER" at={notAt + 22} until={bOut - 8} x={790} y={760} size={70} rotate={-5} color={C.red} />

      {/* ---------------- c: LC 207 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={170} y={262}>
        <div style={{ width: 820 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p207.id} · ${p207.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p207.difficulty.toUpperCase()} · ≈${p207.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <Column x={170} y={470} w={560} at={pairAt} until={cOut}>
        <Label size={22}>A PREREQUISITE · [COURSE, FIRST]</Label>
        <div style={{ marginTop: 16, display: "flex", alignItems: "flex-start", ...MONO, fontSize: 86, lineHeight: 1, color: C.text }}>
          <span>[</span>
          <span style={{ position: "relative", color: C.amber }}>
            1
            <span style={{ position: "absolute", left: "50%", top: 100, translate: "-50% 0px", ...HEAD, fontSize: 22, letterSpacing: 3, color: C.amber, opacity: prog(f, pairAt + 14, 10, SOFT) }}>COURSE</span>
          </span>
          <span>,&nbsp;</span>
          <span style={{ position: "relative", color: C.mint }}>
            0
            <span style={{ position: "absolute", left: "50%", top: 100, translate: "-50% 0px", ...HEAD, fontSize: 22, letterSpacing: 3, color: C.mint, opacity: prog(f, firstAt, 10, SOFT) }}>TAKE FIRST</span>
          </span>
          <span>]</span>
        </div>
      </Column>
      <DagView at={firstAt + 6} until={cOut} pos={{ "0": [620, 590], "1": [860, 590] }} r={42} nodes={[{ id: "0", at: firstAt + 6 }, { id: "1", at: firstAt + 10 }]} edges={[{ a: "0", b: "1", at: firstAt + 16, width: 5 }]} nodeFx={[{ at: firstAt + 6, color: C.mint, ids: ["0"], fill: 0.4 }, { at: firstAt + 10, color: C.amber, ids: ["1"], fill: 0.3 }]} />
      <Tag at={firstAt + 22} until={cOut} x={740} y={650} center>
        <Label size={22}>TAKE 0, THEN 1</Label>
      </Tag>
      <Column x={170} y={730} w={900} at={retAt} until={cOut}>
        <Code size={28} color={C.text}>
          can_finish(numCourses, prerequisites)
        </Code>
        <div style={{ marginTop: 14 }}>
          <Big size={50} color={C.mint}>
            → TRUE IF EVERY COURSE CAN BE TAKEN
          </Big>
        </div>
      </Column>
      <Card x={1110} y={290} w={690} h={250} at={firstAt + 20} until={cOut} title="EXAMPLE 1">
        <div style={{ position: "absolute", left: 26, top: 62 }}>
          <Mono size={28} color={C.cyan}>
            prerequisites = [[1, 0]]
          </Mono>
        </div>
        <div style={{ position: "absolute", left: 470, top: 150, opacity: prog(f, firstAt + 40, 10, SOFT) }}>
          <Big size={58} color={C.mint}>
            TRUE ✓
          </Big>
        </div>
      </Card>
      <DagView at={firstAt + 26} until={cOut} pos={{ "0": [1200, 470], "1": [1400, 470] }} r={36} nodes={[{ id: "0", at: firstAt + 26 }, { id: "1", at: firstAt + 26 }]} edges={[{ a: "0", b: "1", at: firstAt + 30, width: 5 }]} />
      <Card x={1110} y={580} w={690} h={290} at={retAt + 4} until={cOut} title="EXAMPLE 2">
        <div style={{ position: "absolute", left: 26, top: 62 }}>
          <Mono size={28} color={C.cyan}>
            prerequisites = [[1, 0], [0, 1]]
          </Mono>
        </div>
        <div style={{ position: "absolute", left: 470, top: 170, opacity: prog(f, retAt + 30, 10, SOFT) }}>
          <Big size={58} color={C.red}>
            FALSE ✗
          </Big>
        </div>
      </Card>
      <DagView
        at={retAt + 10}
        until={cOut}
        pos={{ "0": [1200, 780], "1": [1400, 780] }}
        r={36}
        nodes={[
          { id: "0", at: retAt + 10 },
          { id: "1", at: retAt + 10 },
        ]}
        edges={[
          { a: "0", b: "1", at: retAt + 14, bend: -38, width: 5 },
          { a: "1", b: "0", at: retAt + 20, bend: -38, width: 5 },
        ]}
        nodeFx={[{ at: retAt + 30, color: C.red, ids: ["0", "1"], fill: 0.3 }]}
        edgeFx={[{ at: retAt + 30, keys: ["0>1", "1>0"], color: C.red }]}
      />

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
      <Column x={170} y={280} w={820} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 300, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 26, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          {[
            { at: upAt, t: "1 ≤ numCourses ≤ 2000", c: C.text },
            { at: fiveAt, t: "0 ≤ prerequisites.length ≤ 5000", c: C.text },
            { at: fiveAt + 16, t: "prerequisites[i] = [aᵢ, bᵢ], 0 ≤ aᵢ, bᵢ < numCourses", c: C.muted },
            { at: fiveAt + 28, t: "all the pairs are unique", c: C.muted },
          ].map((l, k) => (
            <div key={k} style={{ position: "absolute", left: 36, top: 80 + k * 52, ...MONO, fontSize: k < 2 ? 30 : 25, color: l.c, opacity: prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 20}px 0px` }}>
              {l.t}
            </div>
          ))}
        </div>
      </Column>
      <Column x={170} y={622} w={820} at={tryAt} until={conOut}>
        <Label size={22} color={C.red}>
          TRY EVERY ORDER?
        </Label>
        <div style={{ marginTop: 10, display: "flex", alignItems: "baseline", gap: 20, opacity: prog(f, factAt, 10, SOFT) }}>
          <Big size={68} color={C.red}>
            2,000! ORDERS
          </Big>
          <Mono size={28} color={C.red}>
            ≈ {O.factLead[0]}.{O.factLead[1]}·10{sup(O.factDigits - 1)} ✗
          </Mono>
        </div>
      </Column>
      <Column x={170} y={790} w={820} at={passAt} until={conOut}>
        <Label size={22} color={C.mint}>
          ONE PASS OVER COURSES + PREREQUISITES
        </Label>
        <div style={{ marginTop: 10, opacity: prog(f, sevenAt, 10, SOFT) }}>
          <Chip text={`${fmtK(O.nmax)} + ${fmtK(O.emax)} = ${fmtK(O.steps)} STEPS ✓`} color={C.mint} solid size={32} />
        </div>
      </Column>
      <Column x={1130} y={262} w={680} at={recAt - 4} until={conOut}>
        <Label size={22} color={C.amber}>
          A RECURSIVE SEARCH DOWN A CHAIN
        </Label>
        <div style={{ marginTop: 6, ...MONO, fontSize: 22, color: C.muted }}>course 0 → 1 → 2 → … → 1999 · one call each</div>
      </Column>
      <ChainSnake x={1150} y={378} cols={12} rows={4} dx={56} dy={62} at={recAt} until={conOut} lit={depthNow / O.depth} crashed={crashed} />
      {f >= recAt && f < conOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, recAt, conOut, 10, 10) }}>
          <div style={{ position: "absolute", left: 1150, top: 640, ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>CALL DEPTH · {fmtK(O.depth)} NEEDED</div>
          <div style={{ position: "absolute", left: 1150, top: 672, width: 616, height: 28, border: `2px dashed ${alpha(C.text, 0.3)}`, boxSizing: "border-box", clipPath: cut(6) }} />
          <div style={{ position: "absolute", left: 1150, top: 672, width: (616 * depthNow) / O.depth, height: 28, background: `linear-gradient(90deg, ${alpha(C.amber, 0.5)}, ${crashed > 0 ? C.red : C.amber})`, clipPath: cut(6), boxShadow: `0 0 14px ${alpha(crashed > 0 ? C.red : C.amber, 0.35)}` }} />
          <div style={{ position: "absolute", left: 1150 + (616 * O.limit) / O.depth - 2, top: 660, width: 4, height: 52, background: C.text, opacity: prog(f, stopsAt - 4, 10, SOFT) }} />
          <div style={{ position: "absolute", left: 1150, top: 720, ...MONO, fontSize: 32, color: crashed > 0 ? C.red : C.amber }}>{fmtK(depthNow)}</div>
          <div style={{ position: "absolute", left: 1150 + (616 * O.limit) / O.depth, top: 724, translate: "-50% 0px", ...HEAD, fontSize: 22, letterSpacing: 3, color: C.text, opacity: prog(f, stopsAt, 10, SOFT) }}>
            PYTHON&apos;S LIMIT ≈ {fmtK(O.limit)}
          </div>
          <div style={{ position: "absolute", left: 1150, top: 780, ...MONO, fontSize: 30, color: C.red, opacity: prog(f, stopsAt + 8, 10, SOFT) }}>RecursionError ✗</div>
        </div>
      ) : null}
      <Tag at={stopsAt + 28} until={conOut} x={1150} y={850}>
        <Chip text="KAHN'S ALGORITHM USES A QUEUE: NO RECURSION" color={C.mint} solid size={24} />
      </Tag>

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.brute.w}
        fontSize={N.widths.brute.fs}
        title="brute.py"
        code={O.bruteCode}
        appearAt={twoAt + 4}
        keys={[
          { at: twoAt + 4, reveal: 13 },
          { at: roundAt, hl: [4, 5, 6, 7], color: C.amber, tag: "RECOUNT FROM SCRATCH" },
          { at: takeAt, hl: [8, 9, 12], color: C.mint, tag: "TAKE ONE READY COURSE" },
          { at: stuckAt, hl: [10, 11], color: C.red, tag: "NOTHING READY: STUCK" },
          { at: obvAt, hl: [] },
          { at: rereadAt, hl: [3, 4, 5, 6, 7, 8, 9], color: C.red, tag: "EVERY ROUND REREADS IT ALL" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Column x={1080} y={262} w={720} at={roundAt - 6} until={rereadAt}>
        <Label size={22}>LC 210&apos;S EXAMPLE PLAN · EACH ROUND, RECOUNT</Label>
      </Column>
      <DagView
        at={roundAt - 4}
        until={rereadAt}
        pos={MINI_POS}
        r={38}
        nodes={["0", "1", "2", "3"].map((id) => ({ id, at: roundAt - 4 }))}
        edges={miniArrows.map(([a, b]) => ({ a, b, at: roundAt - 2, width: 4 }))}
        edgeFx={miniEdgeFx}
        nodeFx={miniFx}
        rings={miniRings}
        badges={miniBadges}
        badgeR={18}
      />
      <Count x={1600} y={340} w={200} label="ROUND" at={roundAt} until={rereadAt} states={[{ at: roundAt, v: "1" }, ...rT.slice(1).map((t, k) => ({ at: t, v: String(k + 2) }))]} size={60} />
      <Count x={1600} y={460} w={200} label="CHECKS" at={roundAt} until={rereadAt} color={C.amber} states={[{ at: roundAt, v: "0" }, ...rT.map((t, k) => ({ at: t + 14, v: String((k + 1) * (MINI.n + MINI.pairs.length)) }))]} size={60} />
      <Tag at={roundAt + 20} until={rereadAt} x={1600} y={580}>
        <div style={{ ...HEAD, fontSize: 19, letterSpacing: 2, color: C.muted, lineHeight: 1.35 }}>
          4 ARROWS + 4 COURSES
          <br />
          EVERY ROUND
        </div>
      </Tag>
      <OrderRow x={1180} y={770} n={4} at={roundAt} until={rereadAt} title="TAKEN" items={MINI.rounds.map((rd, k) => ({ at: takeT[k] + 2, v: String(rd.take) }))} slotW={70} slotH={62} fontSize={38} />
      <Tag at={obvAt} until={rereadAt} x={1180} y={880}>
        <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={26} />
      </Tag>
      <Card x={1080} y={330} w={720} h={300} at={rereadAt + 8} title="THE REAL PLAN · EVERY ROUND">
        <div style={{ position: "absolute", left: 26, top: 66, ...MONO, fontSize: 30, color: C.text }}>
          {fmtK(O.nmax)} courses + {fmtK(O.emax)} pairs
        </div>
        <div style={{ position: "absolute", left: 26, top: 112, ...MONO, fontSize: 30, color: C.amber }}>= {fmtK(O.steps)} checks a round</div>
        <div style={{ position: "absolute", left: 26, top: 170, ...MONO, fontSize: 30, color: C.text, opacity: prog(f, roundsAt, 10, SOFT) }}>× {fmtK(O.nmax)} rounds</div>
        <div style={{ position: "absolute", left: 26, top: 222, ...MONO, fontSize: 32, color: C.red, opacity: prog(f, millAt, 10, SOFT) }}>
          = {sci(O.bruteChecks)} checks ≈ {O.bruteSec} s
        </div>
      </Card>
      {f >= rereadAt && f < T.e.f + 40 ? (
        <div style={{ ...FULL, opacity: vis(f, rereadAt + 4, undefined, 12, 10) }}>
          <div style={{ position: "absolute", left: 1080, top: 668, ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted }}>EACH ROUND REREADS ALL {fmtK(O.steps)} ITEMS</div>
          <div style={{ position: "absolute", left: 1080, top: 700, width: 720, height: 34, background: alpha(C.text, 0.06), border: `2px solid ${alpha(C.text, 0.18)}`, boxSizing: "border-box", clipPath: cut(6), overflow: "hidden" }}>
            {(() => {
              const per = 22;
              const s = ((f - rereadAt) % per) / per;
              return <div style={{ position: "absolute", top: 0, left: -160 + 880 * s, width: 160, height: 34, background: `linear-gradient(90deg, transparent, ${alpha(C.amber, 0.85)}, transparent)` }} />;
            })()}
          </div>
          <div style={{ position: "absolute", left: 1080, top: 752, ...HEAD, fontSize: 20, letterSpacing: 4, color: C.muted, opacity: prog(f, roundsAt, 10, SOFT) }}>ROUNDS</div>
          <div style={{ position: "absolute", left: 1080, top: 784, width: 720, height: 22, background: alpha(C.text, 0.06), clipPath: cut(5), opacity: prog(f, roundsAt, 10, SOFT) }}>
            <div style={{ width: 720 * prog(f, roundsAt, Math.max(20, millAt - roundsAt + 10), (q) => q * q), height: 22, background: `linear-gradient(90deg, ${alpha(C.red, 0.4)}, ${C.red})`, clipPath: cut(5) }} />
          </div>
          <div style={{ position: "absolute", left: 1800, top: 812, translate: "-100% 0px", ...MONO, fontSize: 24, color: C.red, opacity: prog(f, millAt, 10, SOFT) }}>{fmtK(O.nmax)} rounds</div>
        </div>
      ) : null}
      <Tag at={oracleAt + 4} x={1080} y={880}>
        <Chip text="ORACLE · EVERY FASTER VERSION MUST MATCH IT" color={C.amber} solid size={26} />
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — six courses: an order by hand; one arrow more: stuck  *
 * ======================================================================= */
const WRONG_ROW = { x: 1350, w: 54, h: 52, gap: 9 };

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  /* a */
  const sixAt = T.word("a", "Here are six courses.");
  const arrowAt = T.word("a", "Each arrow points from a prerequisite");
  const whichAt = T.word("a", "In which order can you take all six?");
  /* b */
  const bAt = T.s.b;
  const fwdAt = T.word("b", "Every arrow points forward.");
  const wrongAt = T.word("b", "Each wrong order breaks one arrow");
  const wAts = [T.word("b", "course one before three"), T.word("b", "four before one"), T.word("b", "or two before four")];
  /* c */
  const cAt = T.s.c;
  const countAt = T.word("c", "For each course, count its prerequisites");
  const indegAt = T.word("c", "its in-degree");
  const zeroAt = T.word("c", "Courses at zero are ready");
  const queueAt = T.word("c", "so they wait in a queue");
  const takeAt = T.word("c", "Take one, and cross off its arrows.");
  const dropAt = T.word("c", "When a count drops to zero");
  /* d */
  const dAt = T.s.d;
  const validAt = T.word("d", "Not B, but just as valid");
  const fiveAt = T.word("d", "this plan has five valid orders");
  const spoken = [T.word("d", "Zero"), T.word("d", "three"), T.word("d", "one"), T.word("d", "five"), T.word("d", "four"), T.word("d", "two")];
  /* e */
  const eAt = T.s.e;
  const needAt = T.word("e", "course zero needs course four");
  const againAt = T.word("e", "Run it again.");
  const nothingAt = T.word("e", "After two courses, nothing is ready.");
  const leftAt = T.word("e", "Four courses are left");
  const LB = lineLayout(S.cp1[1], 250, 176, 560);
  const k1 = kahnAnim(S.trace as unknown as KStep[], spread(S.trace, countAt, takeAt, dAt - 4), { n: 6, badgeAt: indegAt, queueAt, until: eAt });
  const k2 = kahnAnim(S.cycTrace as unknown as KStep[], spread(S.cycTrace, needAt + 16, againAt + 10, nothingAt - 8), { n: 6, badgeAt: needAt + 16, queueAt: againAt, until: undefined });
  const edges: EdgeSpec[] = [
    ...ARROWS.map(([a, b], i) => ({
      a: String(a),
      b: String(b),
      at: arrowAt + 4 + i * 6,
      bends: [
        { at: -1e6, v: 0 },
        { at: bAt + 2, v: arcBend(LB, String(a), String(b)) },
        { at: cAt - 6, v: 0 },
      ],
    })),
    { a: "4", b: "0", at: needAt + 4, bend: CYC_BEND, color: C.red, width: 5, draw: 18 },
  ];
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: T.s.a, step: 3 }]} />
      <Column x={170} y={252} w={900} at={sixAt} until={bAt}>
        <Label size={22}>SIX COURSES · AN ARROW = TAKE THIS FIRST</Label>
      </Column>
      <DagView
        pos={[
          { at: -1e6, pos: PL },
          { at: bAt + 2, pos: LB },
          { at: cAt - 6, pos: PL },
        ]}
        r={R}
        nodes={planNodes(ID6.map((_, i) => sixAt + 2 + i * 4))}
        edges={edges}
        nodeFx={[{ at: fwdAt, until: cAt - 6, color: C.mint, ids: ID6, fill: 0.3 }, ...k1.nodeFx, ...k2.nodeFx, { at: leftAt, color: C.amber, ids: S.left.map(String), fill: 0.5 }]}
        edgeFx={[{ at: fwdAt + 4, until: cAt - 6, keys: ARROWS.map(([a, b]) => ek(a, b)), color: C.mint }]}
        dims={[...k1.dims, ...k2.dims]}
        pulses={[
          ...flow(ARROWS.map(([a, b]) => ek(a, b)), arrowAt + 52, T.s.b + 10, C.amber, 46, 18, 6),
          ...flow(ARROWS.map(([a, b]) => ek(a, b)), fwdAt + 8, cAt - 10, C.mint, 44, 18, 6),
          ...flow(ARROWS.map(([a, b]) => ek(a, b)), countAt - 2, takeAt - 10, C.amber, 50, 18, 7),
          ...k1.pulses,
          ...k2.pulses,
        ]}
        badges={[...k1.badges, ...k2.badges]}
        rings={[
          { id: "0", at: zeroAt, until: queueAt + 8, color: C.mint },
          { id: "3", at: zeroAt, until: queueAt + 8, color: C.mint },
          ...S.left.map((c) => ({ id: String(c), at: leftAt + 4, color: C.amber })),
        ]}
      />
      <Column x={1260} y={300} w={540} at={whichAt} until={bAt}>
        <Big size={96} color={C.amber} style={{ scale: String(1 + 0.04 * pulse(f, 28)) }}>
          ? ORDER
        </Big>
        <div style={{ marginTop: 18 }}>
          <Body size={30} color={C.muted}>
            all six courses, every arrow respected
          </Body>
        </div>
      </Column>

      {/* ---------------- b: B lined up; each wrong order breaks one arrow ---------------- */}
      <Column x={250} y={262} w={900} at={bAt + 4} until={cAt - 6}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Chip text="B · 3, 0, 1, 5, 4, 2" color={C.mint} solid size={28} />
          <span style={{ opacity: prog(f, fwdAt, 10, SOFT) }}>
            <Label size={24} color={C.mint}>
              EVERY ARROW POINTS FORWARD ✓
            </Label>
          </span>
        </div>
      </Column>
      <Column x={1250} y={262} w={560} at={wrongAt} until={cAt - 6}>
        <Label size={22} color={C.red}>
          EACH WRONG ORDER BREAKS ONE ARROW
        </Label>
      </Column>
      {[0, 2, 3].map((oi, k) => {
        const ord = S.cp1[oi];
        const br = S.cp1Broken[oi][0];
        const y = 340 + k * 196;
        const at = wrongAt + 4 + k * 6;
        const t = vis(f, at, cAt - 6, 12, 10);
        if (t <= 0) return null;
        const hit = prog(f, wAts[k], 10, SOFT);
        const xi = (c: number) => WRONG_ROW.x + ord.indexOf(c) * (WRONG_ROW.w + WRONG_ROW.gap) + WRONG_ROW.w / 2;
        const xa = xi(br[0]);
        const xb = xi(br[1]);
        const yb = y + WRONG_ROW.h + 6;
        return (
          <div key={oi} style={{ ...FULL, opacity: t }}>
            <div style={{ position: "absolute", left: WRONG_ROW.x - 66, top: y + 6, width: 42, height: 42, border: `2px solid ${C.red}`, color: C.red, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: 32, paddingTop: 3, boxSizing: "border-box" }}>{"ABCD"[oi]}</div>
            {ord.map((c, i) => {
              const bad = c === br[0] || c === br[1];
              return (
                <div key={i} style={{ position: "absolute", left: WRONG_ROW.x + i * (WRONG_ROW.w + WRONG_ROW.gap), top: y, width: WRONG_ROW.w, height: WRONG_ROW.h, border: `2px solid ${bad ? alpha(C.red, 0.4 + 0.6 * hit) : alpha(C.text, 0.3)}`, background: bad ? alpha(C.red, 0.12 * hit) : C.panel2, clipPath: cut(7), boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: 34, paddingTop: 4, color: C.text }}>
                  {c}
                </div>
              );
            })}
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              <path d={`M ${xa} ${yb} Q ${(xa + xb) / 2} ${yb + 56} ${xb} ${yb}`} pathLength={1} stroke={C.red} strokeWidth={4} fill="none" strokeDasharray="1 1" strokeDashoffset={1 - prog(f, wAts[k], 14, EASE_IN_OUT)} />
              {hit > 0.8 ? <path d={`M ${xb} ${yb - 2} l ${xa < xb ? -15 : 15} 10 l ${xa < xb ? 3 : -3} -15 Z`} fill={C.red} opacity={prog(f, wAts[k] + 10, 5, SOFT)} /> : null}
            </svg>
            <div style={{ position: "absolute", left: WRONG_ROW.x, top: yb + 52, ...HEAD, fontSize: 22, letterSpacing: 3, color: C.red, opacity: prog(f, wAts[k] + 8, 10, SOFT) }}>
              {`${br[1]} BEFORE ${br[0]} · BREAKS ${br[0]} → ${br[1]} ✗`}
            </div>
          </div>
        );
      })}

      {/* ---------------- c, d: Kahn's by hand ---------------- */}
      <Strip x={1270} y={400} at={queueAt - 4} until={eAt} title="QUEUE · READY TO TAKE" states={k1.strip} label={(id) => id} slots={4} />
      <OrderRow x={1270} y={580} n={6} at={queueAt} until={eAt} title="ORDER" items={k1.order} flash={spoken.map((at, i) => ({ at, i, color: C.text }))} />
      <Column x={1270} y={700} w={540} at={indegAt + 4} until={dAt}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 38, height: 38, borderRadius: 19, border: `3px solid ${C.amber}`, background: C.bgDeep, color: C.amber, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 22, boxSizing: "border-box" }}>2</div>
          <Label size={22}>IN-DEGREE = PREREQUISITES LEFT</Label>
        </div>
        <div style={{ marginTop: 16, opacity: prog(f, dropAt, 10, SOFT), display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 38, height: 38, borderRadius: 19, background: C.mint, color: C.bg, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 22 }}>0</div>
          <Label size={22} color={C.mint}>
            ZERO → JOINS THE QUEUE
          </Label>
        </div>
      </Column>
      <Column x={1270} y={700} w={540} at={validAt} until={eAt}>
        <Mono size={28} color={C.text}>
          KAHN · {S.order.join(", ")} <span style={{ color: C.mint }}>✓</span>
        </Mono>
        <div style={{ marginTop: 12 }}>
          <Mono size={28} color={C.muted}>
            B&nbsp;&nbsp;&nbsp; · {S.cp1[1].join(", ")} <span style={{ color: C.mint }}>✓</span>
          </Mono>
        </div>
        <div style={{ marginTop: 26, opacity: prog(f, fiveAt, 10, SOFT) }}>
          <Chip text={`${S.nOrders} VALID ORDERS`} color={C.mint} solid size={30} />
        </div>
      </Column>

      {/* ---------------- e: one more arrow ---------------- */}
      <Tag at={needAt + 8} until={againAt + 30} x={420} y={830} center>
        <Chip text="NEW: COURSE 0 NEEDS COURSE 4" color={C.red} size={24} />
      </Tag>
      <Strip x={1270} y={400} at={againAt - 2} title="QUEUE · READY TO TAKE" states={k2.strip} label={(id) => id} slots={4} emptyText="EMPTY · NOTHING READY" />
      <OrderRow x={1270} y={580} n={6} at={againAt} title="ORDER" items={k2.order} />
      <Column x={1270} y={700} w={540} at={nothingAt} >
        <Big size={60} color={C.amber}>
          STUCK AFTER {S.cycOrder.length} OF {S.n}
        </Big>
        <div style={{ marginTop: 14, opacity: prog(f, leftAt, 10, SOFT) }}>
          <Label size={24} color={C.amber}>
            {S.left.length} LEFT · {[0, 5, 4, 2].join(", ")} · EACH STILL WAITING
          </Label>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · KAHN'S ALGORITHM — the graph, a topological sort, kahn.py          *
 * ======================================================================= */
const MINI_CYC: PosMap = { c0: [1350, 700], c5: [1570, 700], c4: [1460, 540] };

/* @scene kahn */
export const Kahn: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const K = N.kahn;
  const S = N.small;
  /* a */
  const nodeAt = T.word("a", "Each course is a node");
  const edgeAt = T.word("a", "each prerequisite is a directed edge");
  const existsAt = T.word("a", "An order exists exactly when");
  const cycAt = T.word("a", "no directed cycle");
  const topoAt = T.word("a", "Finding one is called a topological sort.");
  const aOut = T.s.b - 4;
  /* b */
  const codeAt = T.s.b;
  const countAt = T.word("b", "Count the in-degrees");
  const queueAt = T.word("b", "and queue every course at zero");
  const popAt = T.word("b", "Pop a course, and add it to the order.");
  const crossAt = T.word("b", "Cross off its arrows");
  const pushAt = T.word("b", "and push each course whose count hits zero");
  const endAt = T.word("b", "At the end, check that every course made it into the order.");
  /* c */
  const cycleAt = T.s.c;
  const twoAt = T.word("c", "Two isn't six");
  const falseAt = T.word("c", "so the answer is false");
  const LK = lineLayout(S.order, 250, 176, 600);
  const steps = S.trace as unknown as KStep[];
  const rest = spread(steps.slice(2), pushAt - 4, pushAt - 4, endAt - 8).slice(1);
  const times = [countAt, popAt, crossAt + 6, ...rest];
  const k1 = kahnAnim(steps, times, { n: 6, badgeAt: countAt + 4, queueAt: queueAt + 2, until: cycleAt });
  const L = K.lines;
  return (
    <>
      <LoopRing visited={[1, 2, 3]} keys={[{ at: T.s.a, step: 4 }]} />
      <DagView
        pos={[
          { at: -1e6, pos: PL },
          { at: topoAt, pos: LK },
          { at: codeAt, pos: PLR, dur: 24 },
        ]}
        r={R}
        nodes={planNodes(ID6.map((_, i) => T.s.a + 2 + i * 3))}
        edges={[
          ...ARROWS.map(([a, b], i) => ({
            a: String(a),
            b: String(b),
            at: T.s.a + 12 + i * 3,
            bends: [
              { at: -1e6, v: 0 },
              { at: topoAt, v: arcBend(LK, String(a), String(b)) },
              { at: codeAt, v: 0 },
            ],
          })),
          { a: "4", b: "0", at: cycleAt + 6, bend: -300, color: C.red, width: 5, draw: 16 },
        ]}
        nodeFx={[
          { at: topoAt + 10, until: codeAt, color: C.mint, ids: ID6, fill: 0.3 },
          ...k1.nodeFx,
          { at: cycleAt + 10, color: C.mint, ids: S.cycOrder.map(String), fill: 0.5 },
          { at: cycleAt + 16, color: C.amber, ids: S.left.map(String), fill: 0.5 },
        ]}
        edgeFx={[
          { at: edgeAt, until: existsAt, keys: [ek(3, 1)], color: C.red, width: 6 },
          { at: topoAt + 14, until: codeAt, keys: ARROWS.map(([a, b]) => ek(a, b)), color: C.mint },
        ]}
        dims={k1.dims}
        pulses={k1.pulses}
        badges={[...k1.badges, ...S.left.map((c) => ({ id: String(c), states: [{ at: cycleAt + 16, v: 1 }] }))]}
        rings={[{ id: "1", at: nodeAt, until: edgeAt + 6, color: C.amber }]}
        notes={[{ id: "1", at: nodeAt + 4, until: edgeAt + 6, dy: R + 16, text: <Label size={22} color={C.amber}>NODE = A COURSE</Label> }]}
      />
      <Tag at={edgeAt + 6} until={existsAt} x={440} y={318} center>
        <Label size={22} color={C.red}>
          EDGE 3 → 1 = THE PAIR [1, 3]
        </Label>
      </Tag>
      <Column x={1260} y={292} w={560} at={existsAt} until={topoAt}>
        <Big size={70} color={C.text}>
          AN ORDER EXISTS
        </Big>
        <div style={{ marginTop: 8, opacity: prog(f, cycAt, 10, SOFT) }}>
          <Big size={70} color={C.mint}>
            ⇔ NO DIRECTED CYCLE
          </Big>
        </div>
      </Column>
      <DagView
        at={cycAt + 4}
        until={topoAt}
        pos={MINI_CYC}
        r={32}
        nodes={[
          { id: "c0", label: "0", at: cycAt + 4 },
          { id: "c5", label: "5", at: cycAt + 6 },
          { id: "c4", label: "4", at: cycAt + 8 },
        ]}
        edges={[
          { a: "c0", b: "c5", at: cycAt + 10, color: C.red },
          { a: "c5", b: "c4", at: cycAt + 14, color: C.red },
          { a: "c4", b: "c0", at: cycAt + 18, color: C.red },
        ]}
        nodeFx={[{ at: cycAt + 20, color: C.red, ids: ["c0", "c5", "c4"], fill: 0.3 }]}
      />
      <Tag at={cycAt + 22} until={topoAt} x={1260} y={780}>
        <Label size={22} color={C.red}>
          A CYCLE: NO COURSE CAN GO FIRST ✗
        </Label>
      </Tag>
      <Column x={250} y={262} w={900} at={topoAt + 6} until={codeAt}>
        <Big size={64} color={C.mint}>
          TOPOLOGICAL SORT
        </Big>
        <div style={{ marginTop: 6 }}>
          <Label size={22}>AN ORDER WHERE EVERY ARROW POINTS FORWARD</Label>
        </div>
      </Column>

      {/* ---------------- b: kahn.py, mirrored on the plan ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.kahn.w}
        fontSize={N.widths.kahn.fs}
        title="kahn.py"
        code={K.code}
        appearAt={codeAt}
        keys={[
          { at: codeAt, reveal: 18 },
          { at: countAt, hl: [L.build[0], L.build[0] + 1, L.build[0] + 2, L.build[0] + 3, L.build[1]], color: C.amber, tag: "COUNT THE IN-DEGREES" },
          { at: queueAt, hl: [L.queue], color: C.amber, tag: "QUEUE EVERY ZERO" },
          { at: popAt, hl: [L.pop[0], L.pop[0] + 1, L.pop[1]], color: C.red, tag: "POP · ADD TO THE ORDER" },
          { at: crossAt, hl: [L.cross[0], L.cross[0] + 1], color: C.mint, tag: "CROSS OFF ITS ARROWS" },
          { at: pushAt, hl: [L.cross[0] + 2, L.cross[1]], color: C.mint, tag: "PUSH AT ZERO" },
          { at: endAt, hl: [L.ret], color: C.mint, tag: "6 == 6 → TRUE" },
          { at: cycleAt, hl: [L.ret], color: C.red, tag: "2 == 6 → FALSE" },
        ]}
      />
      <Strip x={1150} y={770} at={queueAt - 2} until={cycleAt} title="QUEUE" states={k1.strip} label={(id) => id} slots={3} chipW={66} chipH={52} fontSize={28} />
      <OrderRow x={1450} y={770} n={6} at={popAt - 4} until={cycleAt} title="ORDER" items={k1.order} slotW={52} slotH={64} gap={6} fontSize={30} />
      <Card x={1130} y={800} w={680} h={150} at={cycleAt + 14} title="WITH THE CYCLE">
        <div style={{ position: "absolute", left: 26, top: 62, ...MONO, fontSize: 28, color: C.text }}>order = {JSON.stringify(S.cycOrder).replace(",", ", ")}</div>
        <div style={{ position: "absolute", left: 26, top: 104, ...MONO, fontSize: 28, color: C.red, opacity: prog(f, twoAt, 10, SOFT) }}>
          len(order) == n → {S.cycOrder.length} == {S.n} → <span style={{ opacity: prog(f, falseAt, 10, SOFT) }}>False ✗</span>
        </div>
      </Card>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT — valid; stuck ⇒ a cycle (cp2); O(V + E)                  *
 * ======================================================================= */
const ORDER_CYC: PosMap = { o0: [1330, 640], o5: [1500, 640], o4: [1670, 640] };

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  const S = N.small;
  /* a */
  const firstAt = T.word("a", "First, the order is valid.");
  const enterAt = T.word("a", "A course enters the queue only when its count hits zero");
  const allAt = T.word("a", "after all of its prerequisites");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const guarAt = T.word("b", "What does that guarantee?");
  /* c */
  const cAt = T.s.c;
  const waitsAt = T.word("c", "Each leftover still waits on another leftover");
  const walkAt = T.word("c", "so you can walk backwards forever");
  const soonAt = T.word("c", "Sooner or later, you come back to a course you've seen");
  const noOrdAt = T.word("c", "No order can satisfy a cycle");
  const backAt = T.word("c", "one of its arrows would point backwards");
  const notEvAt = T.word("c", "But not every leftover is on it.");
  const twoAt = T.word("c", "Course two just waits behind it.");
  const cOut = T.s.d - 4;
  /* d */
  const dAt = T.s.d;
  const pushedAt = T.word("d", "Each course is pushed and popped once");
  const crossedAt = T.word("d", "and each arrow is crossed off once");
  const sevenAt = T.word("d", "That's seven thousand steps");
  const brAt = T.word("d", "against the brute force's fourteen million");
  // a: course 4's count ticks 2 -> 1 -> 0 as courses 1 and 5 are taken
  const t1 = enterAt + 10;
  const t5 = enterAt + 40;
  // c: the walk backwards 2 <- 4 <- 5 <- 0 <- 4
  const W = P.walk;
  const walkT = [waitsAt + 4, walkAt, walkAt + 22, walkAt + 44, soonAt];
  const back = W.slice(1).map((c, i) => ek(c, W[i])); // the arrow c -> previous
  // d: a fast replay of the plan's run
  const steps = S.trace as unknown as KStep[];
  const kd = kahnAnim(steps, spread(steps, pushedAt, pushedAt + 6, crossedAt + 40), { n: 6, badgeAt: pushedAt, queueAt: pushedAt + 2 });
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4]} keys={[{ at: T.s.a, step: 5 }]} />
      <DagView
        pos={PL}
        r={R}
        nodes={planNodes(ID6.map((_, i) => T.s.a + 2 + i * 3))}
        edges={[...planEdges(ARROWS.map((_, i) => T.s.a + 10 + i * 3)), { a: "4", b: "0", at: bAt + 4, until: dAt, bend: CYC_BEND, color: C.red, width: 5, draw: 16 }]}
        nodeFx={[
          // a
          { at: enterAt - 10, until: aOut, color: C.mint, ids: ["3", "0"], fill: 0.45 },
          { at: t1, until: aOut, color: C.mint, ids: ["1"], fill: 0.45 },
          { at: t5, until: aOut, color: C.mint, ids: ["5"], fill: 0.45 },
          { at: allAt, until: aOut, color: C.amber, ids: ["4"], fill: 0.45 },
          // b, c: the stuck plan
          { at: bAt + 6, until: dAt, color: C.mint, ids: S.cycOrder.map(String), fill: 0.45 },
          { at: bAt + 10, until: dAt, color: C.amber, ids: S.left.map(String), fill: 0.45 },
          { at: soonAt + 14, until: dAt, color: C.red, ids: P.cycle.map(String), fill: 0.45 },
          // d
          ...kd.nodeFx.map((x) => ({ ...x, until: x.until ?? T.e.d + 40 })),
        ]}
        edgeFx={[
          { at: t1 - 8, until: aOut, keys: [ek(1, 4)], color: C.mint },
          { at: t5 - 8, until: aOut, keys: [ek(5, 4)], color: C.mint },
          ...back.map((k, i) => ({ at: walkT[i + 1] - 4, until: soonAt + 14, keys: [k], color: C.amber, width: 6 })),
          { at: soonAt + 14, until: dAt, keys: [ek(0, 5), ek(5, 4), ek(4, 0)], color: C.red, width: 6 },
        ]}
        dims={[{ at: bAt + 6, until: dAt, keys: [ek(3, 1), ek(3, 5), ek(1, 4), ek(1, 2)], amount: 0.7 }, ...kd.dims]}
        pulses={[{ key: ek(1, 4), at: t1 - 10, dur: 10, color: C.mint }, { key: ek(5, 4), at: t5 - 10, dur: 10, color: C.mint }, ...flow([ek(0, 5), ek(5, 4), ek(4, 0)], soonAt + 16, cOut, C.red, 54, 18, 18), ...kd.pulses]}
        badges={[
          { id: "4", states: [{ at: enterAt, v: 2 }, { at: t1, v: 1 }, { at: t5, v: 0 }, { at: aOut, v: null }] },
          ...S.left.map((c) => ({ id: String(c), states: [{ at: bAt + 10, v: 1 }, { at: dAt, v: null }] as { at: number; v: number | null }[] })),
          ...kd.badges,
        ]}
        rings={[{ id: "4", at: allAt, until: aOut, color: C.amber }, { id: "2", at: notEvAt, until: cOut, color: C.amber }]}
        cursor={W.map((c, i) => ({ at: walkT[i], id: String(c) }))}
        cursorUntil={soonAt + 30}
        cursorColor={C.amber}
        notes={[
          { id: "4", at: allAt + 6, until: aOut, dx: R + 18, dy: -6, center: false, text: <Label size={22} color={C.amber}>JOINS THE QUEUE NOW</Label> },
          { id: "4", at: soonAt + 2, until: soonAt + 60, dy: R + 14, text: <Label size={24} color={C.red}>SEEN BEFORE!</Label> },
          { id: "2", at: notEvAt + 4, until: cOut, dy: -(R + 52), text: <Label size={22} color={C.amber}>NOT ON IT</Label> },
        ]}
      />
      {/* a: claim 1 */}
      <Card x={1250} y={290} w={560} h={330} at={firstAt} until={aOut} title="CLAIM 1 · THE ORDER IS VALID" color={alpha(C.mint, 0.5)}>
        <div style={{ position: "absolute", left: 26, right: 26, top: 66 }}>
          <Body size={30}>A course joins the queue only when its count hits zero:</Body>
          <div style={{ marginTop: 12, opacity: prog(f, allAt, 10, SOFT) }}>
            <Body size={30} color={C.mint}>
              after all of its prerequisites.
            </Body>
          </div>
          <div style={{ marginTop: 18, opacity: prog(f, allAt + 24, 10, SOFT) }}>
            <Label size={22} color={C.mint}>
              SO EVERY ARROW POINTS FORWARD ✓
            </Label>
          </div>
        </div>
      </Card>
      <Count x={1250} y={660} w={540} label="COURSE 4 · PREREQUISITES LEFT" at={enterAt} until={aOut} color={C.amber} states={[{ at: enterAt, v: "2" }, { at: t1, v: "1 · COURSE 1 TAKEN" }, { at: t5, v: "0 · COURSE 5 TAKEN" }]} size={52} />
      {/* b, c: claim 2 */}
      <Card x={1250} y={290} w={560} h={250} at={bAt} until={dAt - 4} title="CLAIM 2 · STUCK ⇒ ?" color={alpha(C.amber, 0.5)}>
        <div style={{ position: "absolute", left: 26, right: 26, top: 66 }}>
          <Body size={30}>The queue runs dry with 4 courses left.</Body>
          <div style={{ marginTop: 12, opacity: prog(f, cAt, 10, SOFT) }}>
            <Body size={30} color={C.red}>
              They contain a cycle.
            </Body>
          </div>
          <div style={{ marginTop: 12, opacity: prog(f, guarAt, 10, SOFT) * (1 - prog(f, cAt, 8, EASE_IN_OUT)) }}>
            <Big size={60} color={C.amber}>
              ?
            </Big>
          </div>
        </div>
      </Card>
      <Tag at={waitsAt + 6} until={noOrdAt - 4} x={1250} y={580}>
        <div style={{ width: 560 }}>
          <Label size={22} color={C.amber}>
            WALK BACKWARDS · EACH LEFTOVER WAITS ON ONE
          </Label>
          <div style={{ marginTop: 12, ...MONO, fontSize: 34, color: C.text }}>
            {W.map((c, i) => (
              <span key={i} style={{ opacity: prog(f, walkT[i], 8, SOFT), color: i === W.length - 1 ? C.red : C.text }}>
                {i ? " ← " : ""}
                {c}
              </span>
            ))}
          </div>
          <div style={{ marginTop: 12, opacity: prog(f, soonAt + 14, 10, SOFT) }}>
            <Label size={24} color={C.red}>
              SEEN BEFORE → THE CYCLE 0 → 5 → 4 → 0
            </Label>
          </div>
        </div>
      </Tag>
      <Tag at={noOrdAt} until={cOut} x={1250} y={570}>
        <Label size={22} color={C.red}>
          TRY AN ORDER FOR THE CYCLE
        </Label>
      </Tag>
      <DagView
        at={noOrdAt + 2}
        until={cOut}
        pos={ORDER_CYC}
        r={34}
        nodes={[
          { id: "o0", label: "0", at: noOrdAt + 2 },
          { id: "o5", label: "5", at: noOrdAt + 5 },
          { id: "o4", label: "4", at: noOrdAt + 8 },
        ]}
        edges={[
          { a: "o0", b: "o5", at: noOrdAt + 10, bend: -40, color: C.mint },
          { a: "o5", b: "o4", at: noOrdAt + 14, bend: -40, color: C.mint },
          { a: "o4", b: "o0", at: backAt, bend: -70, color: C.red, width: 5 },
        ]}
      />
      <Tag at={backAt + 12} until={cOut} x={1250} y={760}>
        <Label size={22} color={C.red}>
          ONE ARROW ALWAYS POINTS BACKWARDS ✗
        </Label>
      </Tag>
      <Tag at={twoAt} until={cOut} x={1250} y={830}>
        <div style={{ ...HEAD, fontSize: 22, letterSpacing: 4, color: C.amber, lineHeight: 1.45 }}>
          COURSE 2 IS NOT ON THE CYCLE:
          <br />
          IT JUST WAITS BEHIND IT
        </div>
      </Tag>
      {/* d: claim 3 */}
      <Card x={1250} y={290} w={560} h={210} at={dAt} title="CLAIM 3 · O(V + E)" color={alpha(C.mint, 0.5)}>
        <div style={{ position: "absolute", left: 26, top: 66, ...MONO, fontSize: 28, color: C.text, opacity: prog(f, pushedAt, 10, SOFT) }}>pushes ≤ {fmtK(N.open.nmax)}</div>
        <div style={{ position: "absolute", left: 26, top: 108, ...MONO, fontSize: 28, color: C.text, opacity: prog(f, crossedAt, 10, SOFT) }}>cross-offs ≤ {fmtK(N.open.emax)}</div>
        <div style={{ position: "absolute", left: 26, top: 152, ...MONO, fontSize: 30, color: C.mint, opacity: prog(f, sevenAt, 10, SOFT) }}>= {fmtK(P.kahnSteps)} steps ✓</div>
      </Card>
      <LogBars
        x={1250}
        y={560}
        w={540}
        lo={3}
        hi={7.4}
        bars={[
          { at: sevenAt + 6, label: "KAHN'S ALGORITHM", v: P.kahnSteps, color: C.mint, note: `${fmtK(P.kahnSteps)} steps` },
          { at: brAt, label: "BRUTE FORCE", v: P.bruteChecks, color: C.red, note: `${sci(P.bruteChecks)} checks · ${fmtK(P.ratio)}× more` },
        ]}
      />
      <Tag at={crossedAt + 44} x={300} y={830}>
        <Label size={22} color={C.mint}>
          THIS PLAN: 6 PUSHES + 7 CROSS-OFFS
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · THREE COLOURS — the template, LC 210, DFS with three colours       *
 * ======================================================================= */
const CYC3: PosMap = { g0: [1360, 650], g5: [1560, 650], g4: [1460, 520] };

/* @scene colors */
export const Colors: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const CO = N.colors;
  const K = N.kahn;
  /* a */
  const drillAt = T.word("a", "Kahn's is the one to drill");
  const dequeAt = T.word("a", "a deque");
  const countsAt = T.word("a", "the counts");
  const loopAt = T.word("a", "one loop");
  const norecAt = T.word("a", "no recursion");
  const twoAt = T.word("a", "Course Schedule Two wants the order itself");
  const emptyAt = T.word("a", "or an empty list if it's short");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const colAt = T.word("b", "with three colours");
  const whiteAt = T.word("b", "White: not visited yet.");
  const greyAt = T.word("b", "Grey: on the current path.");
  const blackAt = T.word("b", "Black: finished.");
  const intoAt = T.word("b", "An arrow into a grey course closes a cycle.");
  const finAt = T.word("b", "And the finish order, reversed, is a valid order.");
  const E = CO.events as unknown as DStep[];
  const eT = E.map((_, i) => Math.round(whiteAt + 6 + (i * (intoAt - 14 - (whiteAt + 6))) / (E.length - 1)));
  const fx: NodeFx[] = [];
  const enterT: Record<number, number> = {};
  const skipFx: EdgeFx[] = [];
  const cur: { at: number; id: string }[] = [];
  const fin: { at: number; v: string }[] = [];
  E.forEach((e, i) => {
    if (e.k === "enter") {
      enterT[e.c] = eT[i];
      cur.push({ at: eT[i], id: String(e.c) });
    } else if (e.k === "finish") {
      fx.push({ at: enterT[e.c], until: eT[i], color: C.text, ids: [String(e.c)], bg: GREY, ink: C.bg });
      fx.push({ at: eT[i], color: C.mint, ids: [String(e.c)], bg: BLACK, ink: C.text });
      fin.push({ at: eT[i] + 2, v: String(e.c) });
      // the cursor goes back to the parent (the previous course on the path), if any
      const parent = E.slice(0, i).reverse().find((x) => x.k === "enter" && x.path && x.path.length >= 1 && x.path[x.path.length - 1] === e.c)?.path;
      if (parent && parent.length >= 2) cur.push({ at: eT[i] + 4, id: String(parent[parent.length - 2]) });
    } else if (e.k === "skip" && e.x !== undefined) {
      skipFx.push({ at: eT[i], until: eT[i] + 14, keys: [ek(e.c, e.x)], color: C.mint, width: 6 });
    }
  });
  const pathStates = E.map((e, i) => ({
    at: eT[i],
    text: (
      <span style={{ ...MONO, fontSize: 30, color: C.text }}>
        {e.k === "enter" && e.path ? `path: ${e.path.join(" → ")}` : e.k === "skip" ? `${e.c} → ${e.x}: black, skip` : `finish ${e.c}`}
      </span>
    ),
  }));
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- a: the template; LC 210 ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.kahn.w}
        fontSize={N.widths.kahn.fs}
        title="kahn.py"
        code={K.code}
        appearAt={T.s.a + 4}
        disappearAt={aOut}
        accent={C.mint}
        keys={[
          { at: T.s.a + 4, reveal: 18 },
          { at: dequeAt, hl: [K.lines.queue], color: C.mint, tag: "A DEQUE" },
          { at: countsAt, hl: [K.lines.build[0] + 1, K.lines.build[1]], color: C.amber, tag: "THE COUNTS" },
          { at: loopAt, hl: [K.lines.pop[0], K.lines.pop[0] + 1, K.lines.pop[1], K.lines.cross[0], K.lines.cross[0] + 1, K.lines.cross[0] + 2, K.lines.cross[1]], color: C.mint, tag: "ONE LOOP" },
          { at: norecAt, hl: [], tag: "NO RECURSION" },
          { at: twoAt, hl: [3, K.lines.ret], color: C.mint, tag: "LC 210 · RETURN THE ORDER" },
          { at: emptyAt, hl: [K.lines.ret], color: C.amber, tag: "SHORT → []" },
        ]}
        edits={[
          { line: 3, text: "def find_order(n, prerequisites):", at: twoAt + 4 },
          { line: K.lines.ret, text: CO.ret210, at: twoAt + 12 },
        ]}
      />
      <Column x={1100} y={280} w={700} at={drillAt} until={aOut}>
        <Label size={24} color={C.mint}>
          THE ONE TO DRILL
        </Label>
        <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 14 }}>
          {[
            { at: dequeAt, t: "A DEQUE" },
            { at: countsAt, t: "THE COUNTS" },
            { at: loopAt, t: "ONE LOOP" },
            { at: norecAt, t: "NO RECURSION ✓" },
          ].map((c, k) => (
            <span key={k} style={{ opacity: prog(f, c.at, 10, SOFT), translate: `0px ${(1 - prog(f, c.at, 10, SOFT)) * 10}px` }}>
              <Chip text={c.t} color={k === 3 ? C.mint : C.text} solid={k === 3} size={26} />
            </span>
          ))}
        </div>
      </Column>
      <ProblemTag id={210} x={1100} y={520} at={twoAt} until={aOut} />
      <Column x={1100} y={600} w={710} at={twoAt + 16} until={aOut}>
        <Mono size={22} color={C.muted}>
          find_order(4, [[1, 0], [2, 0], [3, 1], [3, 2]])
        </Mono>
        <Mono size={30} color={C.mint} style={{ marginTop: 6 }}>
          → [0, 1, 2, 3]
        </Mono>
        <div style={{ opacity: prog(f, emptyAt, 10, SOFT), marginTop: 24 }}>
          <Mono size={22} color={C.muted}>
            find_order(2, [[1, 0], [0, 1]])
          </Mono>
          <Mono size={30} color={C.amber} style={{ marginTop: 6 }}>
            → []
          </Mono>
        </div>
      </Column>

      {/* ---------------- b: depth-first search with three colours ---------------- */}
      <DagView at={bAt} pos={PL} r={R} nodes={planNodes(ID6.map((_, i) => bAt + 2 + i * 3))} edges={planEdges(ARROWS.map((_, i) => bAt + 8 + i * 3))} nodeFx={fx} edgeFx={skipFx} cursor={cur} cursorUntil={intoAt - 6} />
      <Column x={1270} y={270} w={540} at={colAt} >
        {[
          { at: whiteAt, bg: C.panel2, bd: alpha(C.text, 0.35), ink: C.text, t: "WHITE · NOT VISITED YET" },
          { at: greyAt, bg: GREY, bd: GREY, ink: C.bg, t: "GREY · ON THE CURRENT PATH" },
          { at: blackAt, bg: BLACK, bd: C.mint, ink: C.text, t: "BLACK · FINISHED" },
        ].map((c, k) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: k ? 14 : 0, opacity: prog(f, c.at, 10, SOFT) }}>
            <div style={{ width: 40, height: 40, borderRadius: 20, background: c.bg, border: `3px solid ${c.bd}`, boxSizing: "border-box" }} />
            <Label size={24} color={C.text}>
              {c.t}
            </Label>
          </div>
        ))}
      </Column>
      <Readout x={300} y={850} w={900} until={intoAt - 4} dur={6} dy={0} states={pathStates} />
      <DagView
        at={intoAt}
        pos={CYC3}
        r={32}
        nodes={[
          { id: "g0", label: "0", at: intoAt },
          { id: "g5", label: "5", at: intoAt + 3 },
          { id: "g4", label: "4", at: intoAt + 6 },
        ]}
        edges={[
          { a: "g0", b: "g5", at: intoAt + 6 },
          { a: "g5", b: "g4", at: intoAt + 10 },
          { a: "g4", b: "g0", at: intoAt + 16, color: C.red, width: 5 },
        ]}
        nodeFx={[{ at: intoAt + 2, color: C.text, ids: ["g0", "g5", "g4"], bg: GREY, ink: C.bg }, { at: intoAt + 24, color: C.red, ids: ["g0"], bg: GREY, ink: C.bg }]}
      />
      <Tag at={intoAt + 4} x={1270} y={455}>
        <Label size={22} color={C.muted}>
          THE CYCLE PLAN · PATH 0 → 5 → 4
        </Label>
      </Tag>
      <Tag at={intoAt + 22} x={1270} y={712}>
        <Label size={24} color={C.red}>
          4 → 0: AN ARROW INTO GREY = A CYCLE
        </Label>
      </Tag>
      <OrderRow x={1270} y={790} n={6} at={whiteAt + 4} title="FINISHED" items={fin} slotH={64} />
      <OrderRow x={1270} y={900} n={6} at={finAt} slotH={64} title="REVERSED = A VALID ORDER ✓" items={CO.reversed.map((c, i) => ({ at: finAt + 8 + i * 4, v: String(c) }))} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 06 · ONE ORDER, MANY PROBLEMS — 802, 1462, 2050 (cp3), 2115             *
 * ======================================================================= */
const G802: PosMap = { "0": [300, 450], "1": [560, 450], "3": [430, 670], "2": [820, 450], "5": [1080, 560], "4": [820, 670], "6": [1080, 780] };
const P3: PosMap = { "1": [320, 420], "2": [320, 690], "3": [640, 420], "4": [640, 690], "5": [960, 555] };
const GANTT = { x: 1170, y: 360, mw: 44, rowH: 66, barH: 42 };
const REC: PosMap = { yeast: [330, 420], flour: [330, 560], meat: [330, 740], bread: [760, 470], sandwich: [1170, 610], burger: [1580, 700] };

/* @scene family */
export const Family: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const FA = N.family;
  const S = N.small;
  /* a · 802 */
  const safeAt = T.word("a", "Eventual safe states asks");
  const neverAt = T.word("a", "which nodes can never reach a cycle");
  const revAt = T.word("a", "Reverse every arrow");
  const deadAt = T.word("a", "and run Kahn's from the dead ends");
  const exactAt = T.word("a", "Exactly the safe nodes get removed.");
  const aOut = T.s.b - 4;
  /* b · 1462 */
  const bAt = T.s.b;
  const indirectAt = T.word("b", "even indirectly");
  const walkAt = T.word("b", "Walk the order");
  const handAt = T.word("b", "and hand each course's set of prerequisites");
  const bOut = T.s.c - 4;
  /* c, d · 2050 */
  const cAt = T.s.c;
  const monthsAt = T.word("c", "each course takes some months");
  const onceAt = T.word("c", "and any number can run at once");
  const startsAt = T.word("c", "A course starts when its last prerequisite ends.");
  const howAt = T.word("c", "So how many months does this plan take?");
  const dAt = T.s.d;
  const latestAt = T.word("d", "Each course waits for its latest prerequisite.");
  const threeAt = T.word("d", "Course three waits for course one");
  const fourAt = T.word("d", "so it starts at month four");
  const eightAt = T.word("d", "and ends at month eight");
  const fiveAt = T.word("d", "Course five ends two months later.");
  const earlyAt = T.word("d", "Waiting for the earliest instead gives six.");
  const sumAt = T.word("d", "Adding up every course gives thirteen.");
  const dOut = T.s.e - 4;
  /* e · 2115 */
  const eAt = T.s.e;
  const supAt = T.word("e", "the supplies start in the queue");
  // 802: the arrows, then the same arrows reversed
  const g = FA.g802;
  const orig: [string, string][] = [];
  g.forEach((outs, u) => outs.forEach((v) => orig.push([String(u), String(v)])));
  const bendOf = (a: string, b: string) => (a === "0" && b === "2" ? -150 : a === "2" && b === "0" ? 150 : 0);
  const steps802 = FA.steps802 as unknown as KStep[];
  const k802 = kahnAnim(steps802, spread(steps802, deadAt, deadAt + 8, exactAt - 6), { n: 7, badgeAt: revAt + 30, queueAt: deadAt, counts: g.map((o) => o.length), keyOf: (c, x) => ek(c, x), until: aOut });
  // 1462: hand each set on, in the order
  const O1462 = FA.order1462;
  const setT = O1462.map((_, i) => Math.round(handAt + 4 + (i * (T.e.b - 24 - (handAt + 4))) / (O1462.length - 1)));
  const sets = Object.fromEntries(FA.sets1462.map(([c, s]) => [String(c), s as number[]]));
  const setNotes: NodeNote[] = O1462.map((c, i) => ({
    id: String(c),
    at: setT[i],
    until: bOut,
    dy: R + 10,
    text: <span style={{ ...MONO, fontSize: 22, color: C.mint, background: alpha(C.bg, 0.85), padding: "2px 8px" }}>{`{${(sets[String(c)] ?? []).join(", ")}}`}</span>,
  }));
  const setPulses: EdgePulse[] = [];
  O1462.forEach((c, i) => ARROWS.filter(([a]) => a === c).forEach(([a, b]) => setPulses.push({ key: ek(a, b), at: setT[i] + 2, dur: 14, color: C.mint })));
  // 2050: the plan and its timeline
  const p3 = FA.p3;
  const startOf = (c: number) => p3.fin[c - 1] - p3.time[c - 1];
  const barAt: Record<number, number> = { 1: latestAt + 4, 2: latestAt + 12, 4: threeAt - 4, 3: fourAt, 5: fiveAt };
  const gx = (m: number) => GANTT.x + m * GANTT.mw;
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- a: 802 ---------------- */}
      <ProblemTag id={802} x={170} y={262} at={safeAt} until={aOut} />
      <DagView
        at={safeAt}
        until={aOut}
        pos={G802}
        r={42}
        nodes={Object.keys(G802).map((id, i) => ({ id, at: safeAt + 4 + i * 3 }))}
        edges={[
          ...orig.map(([a, b], i) => ({ a, b, at: safeAt + 12 + i * 3, until: revAt + 4, bend: bendOf(a, b) })),
          ...orig.map(([a, b], i) => ({ a: b, b: a, at: revAt + 6 + i * 3, bend: bendOf(b, a) })),
        ]}
        nodeFx={[
          { at: neverAt, color: C.red, ids: ["0", "1", "3"], fill: 0.35 },
          { at: neverAt + 10, until: deadAt, color: C.mint, ids: ["5", "6"], fill: 0.3 },
          ...k802.nodeFx,
        ]}
        edgeFx={[{ at: neverAt, until: revAt + 4, keys: [ek(0, 1), ek(1, 3), ek(3, 0)], color: C.red }]}
        dims={k802.dims}
        pulses={k802.pulses}
        badges={k802.badges}
        notes={[{ id: "6", at: neverAt + 10, until: deadAt, dy: R + 4, text: <Label size={20} color={C.mint}>DEAD ENDS</Label> }]}
      />
      <Tag at={neverAt + 4} until={revAt} x={430} y={760} center>
        <Label size={22} color={C.red}>
          THE CYCLE 0 → 1 → 3 → 0
        </Label>
      </Tag>
      <Column x={1260} y={300} w={550} at={revAt} until={aOut}>
        <Label size={22} color={C.amber}>
          REVERSED · COUNT = ARROWS OUT
        </Label>
      </Column>
      <Strip x={1270} y={430} at={deadAt - 2} until={aOut} title="QUEUE · THE DEAD ENDS FIRST" states={k802.strip} label={(id) => id} slots={4} chipW={70} chipH={52} fontSize={30} />
      <OrderRow x={1270} y={610} n={4} at={deadAt + 4} until={aOut} title="REMOVED = SAFE" items={k802.order} slotW={70} slotH={62} fontSize={36} />
      <Column x={1270} y={720} w={540} at={exactAt} until={aOut}>
        <Chip text={`SAFE = [${[...FA.removed802].sort((a, b) => a - b).join(", ")}]`} color={C.mint} solid size={30} />
        <div style={{ marginTop: 14 }}>
          <Label size={22} color={C.red}>
            0, 1, 3 NEVER REACH ZERO: THE CYCLE
          </Label>
        </div>
      </Column>

      {/* ---------------- b: 1462 ---------------- */}
      <ProblemTag id={1462} x={170} y={262} at={bAt} until={bOut} />
      <DagView
        at={bAt}
        until={bOut}
        pos={PL}
        r={R}
        nodes={planNodes(ID6.map((_, i) => bAt + 2 + i * 3))}
        edges={planEdges(ARROWS.map((_, i) => bAt + 8 + i * 3))}
        nodeFx={[...O1462.map((c, i) => ({ at: setT[i], color: C.mint, ids: [String(c)], fill: 0.4 })), { at: T.e.b - 20, color: C.amber, ids: ["3", "2"], fill: 0.5 }]}
        edgeFx={[{ at: T.e.b - 20, keys: [ek(3, 1), ek(1, 2)], color: C.amber, width: 6 }]}
        pulses={[...flow([ek(3, 1), ek(1, 2)], bAt + 30, walkAt, C.amber, 40, 16, 16), ...setPulses]}
        notes={setNotes}
      />
      <OrderRow x={1270} y={420} n={6} at={walkAt} until={bOut} title="THE ORDER" items={O1462.map((c, i) => ({ at: walkAt + 4 + i * 3, v: String(c) }))} flash={O1462.map((_, i) => ({ at: setT[i], i, color: C.mint }))} />
      <Column x={1270} y={540} w={540} at={handAt} until={bOut}>
        <Label size={22} color={C.mint}>
          EACH COURSE HANDS ON ITS SET + ITSELF
        </Label>
      </Column>
      <Card x={1250} y={620} w={560} h={190} at={T.e.b - 30} until={bOut} title="QUERY · IS 3 A PREREQUISITE OF 2?" color={alpha(C.mint, 0.5)}>
        <div style={{ position: "absolute", left: 26, top: 70, ...MONO, fontSize: 28, color: C.text }}>
          3 ∈ {`{${(sets["2"] ?? []).join(", ")}}`}
        </div>
        <div style={{ position: "absolute", left: 26, top: 116, opacity: prog(f, T.e.b - 16, 10, SOFT) }}>
          <Big size={44} color={C.mint}>
            YES ✓ (3 → 1 → 2)
          </Big>
        </div>
      </Card>
      <Tag at={indirectAt} until={handAt} x={1270} y={330}>
        <Label size={22} color={C.muted}>
          DIRECTLY, OR THROUGH OTHER COURSES
        </Label>
      </Tag>

      {/* ---------------- c, d: 2050 ---------------- */}
      <ProblemTag id={2050} x={170} y={262} at={cAt} until={dOut} />
      <DagView
        at={cAt}
        until={dOut}
        pos={P3}
        r={R}
        nodes={["1", "2", "3", "4", "5"].map((id, i) => ({ id, at: cAt + 4 + i * 3 }))}
        edges={p3.rel.map(([a, b], i) => ({ a: String(a), b: String(b), at: cAt + 14 + i * 3 }))}
        nodeFx={[...[1, 2, 4, 3, 5].map((c) => ({ at: barAt[c], color: C.mint, ids: [String(c)], fill: 0.4 }))]}
        edgeFx={[{ at: threeAt, until: fiveAt, keys: [ek(1, 3)], color: C.mint, width: 6 }, { at: fiveAt + 10, until: dOut, keys: [ek(1, 3), ek(3, 5)], color: C.mint, width: 6 }]}
        pulses={flow([ek(1, 3), ek(3, 5)], fiveAt + 12, dOut, C.mint, 44, 18, 18)}
        dims={[{ at: threeAt, until: fiveAt, keys: [ek(2, 3)], amount: 0.6 }]}
        notes={["1", "2", "3", "4", "5"].map((id, i) => ({ id, at: monthsAt + i * 4, dy: R + 10, text: <Label size={22} color={C.amber}>{`${p3.time[i]} MO`}</Label> }))}
      />
      <Tag at={onceAt} until={dOut} x={170} y={830}>
        <Label size={22} color={C.muted}>
          ANY NUMBER AT ONCE · A COURSE STARTS WHEN ITS LAST PREREQUISITE ENDS
        </Label>
      </Tag>
      {f >= startsAt - 2 && f < dOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, startsAt - 2, dOut, 12, 10) }}>
          <div style={{ position: "absolute", left: GANTT.x, top: GANTT.y - 48, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>TIMELINE · MONTHS</div>
          {[1, 2, 3, 4, 5].map((c, k) => (
            <div key={c} style={{ position: "absolute", left: GANTT.x - 44, top: GANTT.y + k * GANTT.rowH + 6, ...MONO, fontSize: 26, color: C.muted }}>
              {c}
            </div>
          ))}
          <div style={{ position: "absolute", left: GANTT.x, top: GANTT.y + 5 * GANTT.rowH + 4, width: 13 * GANTT.mw, height: 2, background: alpha(C.text, 0.35) }} />
          {Array.from({ length: 14 }, (_, m) => (
            <div key={m} style={{ position: "absolute", left: gx(m), top: GANTT.y + 5 * GANTT.rowH + 12, translate: "-50% 0px", ...MONO, fontSize: 18, color: m === p3.ans ? C.mint : C.dim }}>
              {m}
            </div>
          ))}
          {[1, 2, 3, 4, 5].map((c, k) => {
            const t = prog(f, barAt[c], 16, EASE_IN_OUT);
            if (t <= 0) return null;
            const s = startOf(c);
            const w = p3.time[c - 1] * GANTT.mw * t;
            return (
              <div key={c} style={{ position: "absolute", left: gx(s), top: GANTT.y + k * GANTT.rowH, width: w, height: GANTT.barH, background: `linear-gradient(90deg, ${alpha(C.mint, 0.35)}, ${alpha(C.mint, 0.8)})`, border: `2px solid ${C.mint}`, boxSizing: "border-box", clipPath: cut(6) }}>
                <span style={{ position: "absolute", right: -40, top: 8, ...MONO, fontSize: 22, color: C.text, opacity: prog(f, barAt[c] + 14, 8, SOFT) }}>{p3.fin[c - 1]}</span>
              </div>
            );
          })}
          <div style={{ position: "absolute", left: gx(p3.ans) - 2, top: GANTT.y - 10, width: 4, height: 5 * GANTT.rowH + 14, background: C.mint, opacity: prog(f, fiveAt + 14, 10, SOFT), boxShadow: `0 0 12px ${alpha(C.mint, 0.6)}` }} />
          {(() => {
            const lap = 120;
            const m = f < fiveAt + 16 ? p3.ans * prog(f, latestAt, Math.max(30, fiveAt + 16 - latestAt), (q) => q) : (p3.ans * ((f - fiveAt - 16) % lap)) / lap;
            const o = prog(f, latestAt, 10, SOFT) * (1 - prog(f, dOut - 10, 10, EASE_IN_OUT));
            return <div style={{ position: "absolute", left: gx(m) - 1, top: GANTT.y - 16, width: 2, height: 5 * GANTT.rowH + 20, background: alpha(C.text, 0.7), opacity: o }} />;
          })()}
        </div>
      ) : null}
      <Column x={GANTT.x} y={760} w={640} at={howAt} until={dOut}>
        <Morph
          dy={12}
          style={{ height: 80 }}
          states={[
            { at: -1e6, text: <Big size={76} color={C.amber} style={{ scale: String(1 + 0.04 * pulse(f, 28)) }}>? MONTHS</Big> },
            { at: dAt + 2, text: <Big size={76} color={C.mint}>{`${p3.ans} MONTHS ✓`}</Big> },
          ]}
        />
      </Column>
      <Column x={GANTT.x} y={860} w={640} at={earlyAt} until={dOut}>
        <div style={{ display: "flex", gap: 14 }}>
          <Chip text={`EARLIEST → ${p3.earliest} ✗`} color={C.red} size={24} />
          <span style={{ opacity: prog(f, sumAt, 10, SOFT) }}>
            <Chip text={`ADD THEM ALL → ${p3.sum} ✗`} color={C.red} size={24} />
          </span>
        </div>
      </Column>
      <Tag at={threeAt + 6} until={fiveAt} x={480} y={340} center>
        <Label size={22} color={C.mint}>
          3 WAITS FOR THE LATER ONE: COURSE 1
        </Label>
      </Tag>

      {/* ---------------- e: 2115 ---------------- */}
      <ProblemTag id={2115} x={170} y={262} at={eAt} />
      <DagView
        at={eAt}
        pos={REC}
        nodes={[
          { id: "yeast", label: "YEAST", at: eAt + 2, pill: { w: 190, h: 64 } },
          { id: "flour", label: "FLOUR", at: eAt + 4, pill: { w: 190, h: 64 } },
          { id: "meat", label: "MEAT", at: eAt + 6, pill: { w: 190, h: 64 } },
          { id: "bread", label: "BREAD", at: eAt + 8, pill: { w: 200, h: 64 } },
          { id: "sandwich", label: "SANDWICH", at: eAt + 10, pill: { w: 250, h: 64 } },
          { id: "burger", label: "BURGER", at: eAt + 12, pill: { w: 210, h: 64 } },
        ]}
        edges={[
          { a: "yeast", b: "bread", at: eAt + 12 },
          { a: "flour", b: "bread", at: eAt + 14 },
          { a: "bread", b: "sandwich", at: eAt + 16 },
          { a: "meat", b: "sandwich", at: eAt + 18 },
          { a: "sandwich", b: "burger", at: eAt + 20 },
          { a: "meat", b: "burger", at: eAt + 22, bend: 40 },
          { a: "bread", b: "burger", at: eAt + 24, bend: -170 },
        ]}
        nodeFx={[
          { at: supAt, color: C.amber, ids: FA.sup, fill: 0.45 },
          ...FA.made.map((r, i) => ({ at: supAt + 10 + i * 10, color: C.mint, ids: [r], fill: 0.45 })),
        ]}
      />
      <Tag at={supAt + 4} x={330} y={830} center>
        <Label size={22} color={C.amber}>
          SUPPLIES START IN THE QUEUE
        </Label>
      </Tag>
      <Tag at={supAt + 38} x={1170} y={830} center>
        <Label size={22} color={C.mint}>
          {FA.made.map((r) => r.toUpperCase()).join(" → ")} ✓
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · STRESS TEST — a DFS draft with one visited set                     *
 * ======================================================================= */
const TWO: PosMap = { "1": [1180, 430], "0": [1580, 430] };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  /* a */
  const draftAt = T.word("a", "Here's a first draft of Course Schedule");
  const visitedAt = T.word("a", "It keeps one set of visited courses");
  const callsAt = T.word("a", "and calls it a cycle when it meets a course again");
  const passesAt = T.word("a", "It passes both LeetCode examples.");
  /* b */
  const testAt = T.word("b", "Test it against the brute force");
  const sizesAt = T.word("b", "one course, then two, up to six");
  const hundredAt = T.word("b", "A hundred tests per size, smallest first.");
  /* c */
  const cAt = T.s.c;
  const firstPlanAt = T.word("c", "the very first plan with two courses");
  const needsAt = T.word("c", "Course zero needs course one.");
  const draftSaysAt = T.word("c", "The draft says that's impossible.");
  const bruteSaysAt = T.word("c", "The brute force says it's fine.");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const dAt = T.s.d;
  const walksAt = T.word("d", "Then the search from course one walks into course zero.");
  const visitedYesAt = T.word("d", "Visited, yes, but finished");
  const needsArrowAt = T.word("d", "A cycle needs an arrow back into the current path.");
  const fixAt = T.word("d", "The fix is the third colour");
  const greyAt = T.word("d", "grey while a course is on the path");
  const blackAt = T.word("d", "black once it's done");
  const rerunAt = T.word("d", "Run it again: all six hundred tests pass.");
  /* e */
  const eAt = T.s.e;
  const exAt = T.word("e", "Example one passed only because");
  const FI = ST.first;
  const DLn = ST.draftLines;
  const FLn = ST.fixedLines;
  const s1 = dAt + 6;
  const termRows: TRow[] = [
    { at: hundredAt + 10, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>tests 1-100 · 1 course <span style={{ color: C.mint }}>✓</span></span> },
    { at: firstPlanAt, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>test {FI.test} · can_finish({FI.n}, {JSON.stringify(FI.pre).replace(/,/g, ", ")})</span> },
    { at: draftSaysAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>draft {FI.draft ? "True" : "False"} <span style={{ color: C.red, opacity: prog(f, bruteSaysAt, 8, SOFT) }}>≠ brute force {FI.brute ? "True" : "False"} ✗</span></span> },
    { at: rerunAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>fixed: all {ST.total} tests pass ✓</span> },
  ];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6]} keys={[{ at: T.s.a, step: 7 }]} />
      {/* ---------------- a: the draft ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.draft.w}
        fontSize={N.widths.draft.fs}
        title="draft.py"
        code={ST.draft}
        appearAt={draftAt}
        disappearAt={fixAt}
        accent={C.amber}
        keys={[
          { at: draftAt, reveal: 16 },
          { at: visitedAt, hl: [DLn.visited], color: C.amber, tag: "ONE VISITED SET" },
          { at: callsAt, hl: [DLn.seen[0], DLn.seen[1]], color: C.amber, tag: "SEEN IT → A CYCLE?" },
          { at: passesAt, hl: [DLn.loop[0], DLn.loop[0] + 1, DLn.loop[1]], color: C.mint, tag: "BOTH EXAMPLES ✓" },
          { at: testAt, hl: [] },
          { at: visitedYesAt, hl: [DLn.seen[0], DLn.seen[1]], color: C.red, tag: "VISITED ≠ ON THE PATH" },
        ]}
      />
      <Column x={1010} y={300} w={800} at={passesAt} until={testAt}>
        <Label size={22}>THE LEETCODE EXAMPLES</Label>
        <Mono size={26} color={C.text} style={{ marginTop: 16 }}>
          can_finish(2, [[1, 0]]) → True <span style={{ color: C.mint }}>✓</span>
        </Mono>
        <Mono size={26} color={C.text} style={{ marginTop: 12 }}>
          can_finish(2, [[1, 0], [0, 1]]) → False <span style={{ color: C.mint }}>✓</span>
        </Mono>
      </Column>

      {/* ---------------- b, c: the harness and the terminal ---------------- */}
      <CodeBlock
        x={1000}
        y={262}
        w={N.widths.harness.w}
        fontSize={N.widths.harness.fs}
        title="stress.py"
        code={ST.harness}
        appearAt={testAt}
        disappearAt={firstPlanAt - 4}
        keys={[
          { at: testAt, reveal: 10 },
          { at: testAt + 24, hl: [8], color: C.amber, tag: "BRUTE = STEP TWO'S RECOUNT" },
          { at: sizesAt, hl: [3, 6, 7], color: C.mint, tag: "n COURSES, SMALL FIRST" },
          { at: hundredAt, hl: [4], color: C.mint, tag: "100 PER SIZE" },
        ]}
      />
      <Terminal x={1000} y={700} w={800} h={230} title="RUN · stress(can_finish)" at={hundredAt + 4} until={eAt - 4} rows={termRows} lineH={38} />

      {/* ---------------- c, d: the two-course plan and its trace ---------------- */}
      <Column x={1150} y={292} w={600} at={needsAt - 2} until={eAt - 4}>
        <Label size={22}>TEST {FI.test} · COURSE 0 NEEDS COURSE 1</Label>
      </Column>
      <DagView
        at={needsAt}
        until={eAt - 4}
        pos={TWO}
        r={R}
        nodes={[
          { id: "1", at: needsAt },
          { id: "0", at: needsAt + 4 },
        ]}
        edges={[{ a: "1", b: "0", at: needsAt + 8, width: 5 }]}
        nodeFx={[
          // search 1 from course 0: visited, then finished (draft) / grey then black (fix)
          { at: s1, until: s1 + 24, color: C.amber, ids: ["0"], fill: 0.5 },
          { at: s1 + 24, until: walksAt + 20, color: C.mint, ids: ["0"], fill: 0.45 },
          { at: walksAt, until: fixAt, color: C.amber, ids: ["1"], fill: 0.5 },
          { at: walksAt + 20, until: visitedYesAt, color: C.red, ids: ["0"], fill: 0.5 },
          { at: visitedYesAt, until: fixAt, color: C.mint, ids: ["0"], fill: 0.45 },
          { at: fixAt + 8, color: C.mint, ids: ["0"], bg: BLACK, ink: C.text },
          { at: greyAt, until: blackAt, color: C.text, ids: ["1"], bg: GREY, ink: C.bg },
          { at: blackAt, color: C.mint, ids: ["1"], bg: BLACK, ink: C.text },
        ]}
        pulses={[{ key: ek(1, 0), at: walksAt + 8, dur: 12, color: C.amber }]}
        rings={[{ id: "1", at: needsArrowAt, until: fixAt, color: C.amber }]}
        notes={[
          { id: "0", at: s1 + 26, until: walksAt + 18, dy: R + 14, text: <Label size={22} color={C.mint}>SEARCH 1 · DONE</Label> },
          { id: "0", at: walksAt + 22, until: visitedYesAt, dy: R + 14, text: <Label size={22} color={C.red}>IN visited → CYCLE?</Label> },
          { id: "0", at: visitedYesAt + 4, until: fixAt + 6, dy: R + 14, text: <Label size={22} color={C.mint}>FINISHED · NOT ON THE PATH</Label> },
          { id: "1", at: needsArrowAt + 4, until: fixAt, dy: R + 14, text: <Label size={22} color={C.amber}>PATH: JUST 1</Label> },
          { id: "0", at: fixAt + 10, dy: R + 14, text: <Label size={22} color={C.mint}>BLACK · SAFE TO MEET</Label> },
          { id: "1", at: greyAt + 4, dy: R + 14, text: <Label size={22} color={C.muted}>GREY → BLACK</Label> },
        ]}
      />
      <Readout
        x={1150}
        y={560}
        w={640}
        until={eAt - 4}
        states={[
          { at: draftSaysAt, text: <Big size={54} color={C.red}>DRAFT: FALSE ✗</Big> },
          { at: s1, text: <Label size={26} color={C.amber}>SEARCH 1 STARTS AT COURSE 0 (NO ARROWS OUT)</Label> },
          { at: walksAt, text: <Label size={26} color={C.amber}>SEARCH 2 FROM COURSE 1 → INTO COURSE 0</Label> },
          { at: needsArrowAt, text: <Label size={26} color={C.text}>A CYCLE = AN ARROW BACK INTO THE PATH</Label> },
          { at: fixAt + 4, text: <Label size={26} color={C.mint}>3 COLOURS: 0 IS BLACK, SO NO CYCLE ✓</Label> },
        ]}
      />
      <Readout x={1150} y={630} w={640} until={dAt} states={[{ at: bruteSaysAt, text: <Big size={54} color={C.mint}>BRUTE FORCE: TRUE ✓</Big> }]} />
      <Column x={1650} y={360} w={120} at={wrongAt} until={dAt}>
        <Big size={110} color={C.amber} style={{ scale: String(1 + 0.06 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.fixed.w}
        fontSize={N.widths.fixed.fs}
        title="fixed.py"
        code={ST.fixed}
        appearAt={fixAt + 4}
        accent={C.mint}
        keys={[
          { at: fixAt + 4, reveal: 19 },
          { at: fixAt + 10, hl: [FLn.color], color: C.mint, tag: "THREE COLOURS" },
          { at: greyAt, hl: [FLn.grey[0], FLn.grey[1], FLn.mark], color: C.amber, tag: "GREY: ON THE PATH" },
          { at: blackAt, hl: [FLn.black], color: C.mint, tag: "BLACK: DONE" },
          { at: rerunAt, hl: Array.from({ length: 19 }, (_, i) => i + 1), color: C.mint, tag: `${ST.total} / ${ST.total} ✓` },
        ]}
      />

      {/* ---------------- e: two courses were enough ---------------- */}
      <Column x={1010} y={280} w={800} at={eAt + 2}>
        <Chip text={`FIRST FAILURE · TEST ${FI.test} OF ${ST.total} · ${FI.n} COURSES`} color={C.red} solid size={26} />
      </Column>
      <Card x={1010} y={370} w={380} h={420} at={exAt - 4} title="EXAMPLE 1 · [[1, 0]]" color={alpha(C.mint, 0.5)}>
        <div style={{ position: "absolute", left: 26, right: 20, top: 280 }}>
          <Body size={24} color={C.mint}>
            Search 1 starts at 0, the prerequisite: it reaches 1 inside the same search ✓
          </Body>
        </div>
      </Card>
      <DagView at={exAt} pos={{ "0": [1110, 520], "1": [1290, 520] }} r={36} nodes={[{ id: "0", at: exAt }, { id: "1", at: exAt + 2 }]} edges={[{ a: "0", b: "1", at: exAt + 6 }]} nodeFx={[{ at: exAt + 14, color: C.mint, ids: ["0", "1"], fill: 0.4 }]} rings={[{ id: "0", at: exAt + 8, color: C.mint }]} />
      <Card x={1420} y={370} w={380} h={420} at={exAt + 6} title={`TEST ${FI.test} · [[0, 1]]`} color={alpha(C.red, 0.5)}>
        <div style={{ position: "absolute", left: 26, right: 20, top: 280 }}>
          <Body size={24} color={C.red}>
            Search 1 starts at 0, the course: it ends before 1 walks in ✗
          </Body>
        </div>
      </Card>
      <DagView at={exAt + 8} pos={{ "1": [1520, 520], "0": [1700, 520] }} r={36} nodes={[{ id: "1", at: exAt + 8 }, { id: "0", at: exAt + 10 }]} edges={[{ a: "1", b: "0", at: exAt + 14 }]} nodeFx={[{ at: exAt + 22, color: C.red, ids: ["0"], fill: 0.4 }]} rings={[{ id: "0", at: exAt + 16, color: C.red }]} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 08 · YOUR TURN — pattern card, matches, next episode                     *
 * ======================================================================= */
/** a soft bar over the pattern card's template lines (PatternCardView: card at 150, 250; template text from x 898, y 412; 24 px lines, 1.55 line height) */
const TemplateHighlight: React.FC<{ keys: { at: number; from: number; to: number }[]; out: number; until: number }> = ({ keys, out, until }) => {
  const f = useCurrentFrame();
  if (!keys.length || f < keys[0].at) return null;
  const LH = 24 * 1.55;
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
        ruleAts={[T.word("b", "Constraints first."), T.word("b", "Count the in-degrees"), T.word("b", "Cross off its arrows"), T.word("b", "If the order comes up short"), T.word("b", "And stress test")]}
      />
      <TemplateHighlight
        until={matchAt}
        keys={[
          { at: T.word("b", "Count the in-degrees"), from: 1, to: 2 },
          { at: T.word("b", "Cross off its arrows"), from: 7, to: 10 },
          { at: T.word("b", "If the order comes up short"), from: 11, to: 12 },
        ]}
        out={T.word("b", "And stress test")}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={3}
        y={330}
        lit={{ 207: T.word("c", "Course Schedule"), 2050: T.word("c", "Parallel Courses Three") }}
        tags={{ 207: { text: "IN THIS VIDEO", color: C.mint }, 2050: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E14" title="Who's Connected?" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E14 · WHO&apos;S CONNECTED?</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP13_SCENES = {
  open: Open,
  small: Small,
  kahn: Kahn,
  prove: Prove,
  colors: Colors,
  family: Family,
  stress: Stress,
  outro: Outro,
};
