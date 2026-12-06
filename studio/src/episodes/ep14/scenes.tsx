import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse, rand } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, FULL, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { DagView, EdgeFx, EdgePulse, EdgeSpec, ek, NodeFx, NodeSpec, PosMap } from "./graph";
// every number, graph, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const SUPS: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => SUPS[c])
    .join("");
/** 4e6 -> "4.0·10⁶" */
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
const ProblemTag: React.FC<{ id: number; x: number; y: number; at: number; until?: number; extra?: string }> = ({ id, x, y, at, until, extra }) => {
  const p = PROBLEMS[id];
  return (
    <Tag at={at} until={until} x={x} y={y}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Chip text={`#${p.id} · ${p.title.toUpperCase()}`} color={C.red} size={24} />
        <Label size={20}>{extra ?? `${p.difficulty.toUpperCase()} · ≈${p.rating}`}</Label>
      </div>
    </Tag>
  );
};
/** a big mono line */
const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 28, color = C.text, style }) => <div style={{ ...MONO, fontSize: size, color, ...style }}>{children}</div>;

/** a small round badge (an edge's position in the input, or a group size) */
const Badge: React.FC<{ v: React.ReactNode; color?: string; size?: number; solid?: boolean }> = ({ v, color = C.muted, size = 30, solid }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      background: solid ? color : C.bgDeep,
      border: `2px solid ${color}`,
      color: solid ? C.bg : color,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      ...MONO,
      fontSize: Math.round(size * 0.6),
      lineHeight: 1,
      boxSizing: "border-box",
      boxShadow: `0 0 8px ${alpha(color, 0.35)}`,
    }}
  >
    {v}
  </div>
);

/** dots that keep travelling along some edges from `from` until `until`: one lap per `period` frames */
const flow = (keys: string[], from: number, until: number, color: string = C.mint, period = 40, dur = 16, stagger = 7, r?: number): EdgePulse[] => {
  const out: EdgePulse[] = [];
  keys.forEach((key, j) => {
    for (let t = from + j * stagger; t + dur <= until; t += period) out.push({ key, at: t, dur, color, r });
  });
  return out;
};

/* ======================================================================= *
 * SORT STRIP — bars that sort themselves by insertion: each step slides   *
 * the next bar left into the sorted prefix while the bars it passes shift *
 * right (every bar only ever moves one way), then a sheen keeps passing   *
 * ======================================================================= */
const SortStrip: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; n?: number; round?: number; color?: string }> = ({ x, y, w, h, at, until, n = 24, round = 8, color = C.cyan }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const heights = Array.from({ length: n }, (_, i) => 0.18 + 0.82 * rand(i * 7.13 + 3.7));
  // slots[r][id] = the slot of bar id after r insertion steps (steps that move nothing are skipped)
  const arr = Array.from({ length: n }, (_, i) => i);
  const slots: number[][] = [];
  const record = () => {
    const s = new Array(n);
    arr.forEach((id, k) => (s[id] = k));
    slots.push(s);
  };
  record();
  for (let k = 1; k < n; k++) {
    const id = arr[k];
    let p = k;
    while (p > 0 && heights[arr[p - 1]] > heights[id]) p--;
    if (p !== k) {
      arr.splice(k, 1);
      arr.splice(p, 0, id);
      record();
    }
  }
  const gap = 4;
  const bw = (w - (n - 1) * gap) / n;
  // a step lasts longer the further its bar travels (one extra round per 5 slots): no bar ever jumps a bar-width a frame
  const starts = [at];
  for (let r = 1; r < slots.length; r++) {
    const dist = Math.max(...slots[r].map((sl, id) => Math.abs(sl - slots[r - 1][id])));
    starts.push(starts[r - 1] + round * (1 + Math.floor(dist / 5)));
  }
  let r0 = 0;
  while (r0 + 1 < starts.length && starts[r0 + 1] <= f) r0++;
  const r1 = Math.min(slots.length - 1, r0 + 1);
  const span = r1 > r0 ? starts[r1] - starts[r0] : 1;
  const k = EASE_IN_OUT(Math.min(1, Math.max(0, (f - starts[r0]) / span)));
  const doneAt = starts[starts.length - 1];
  const sheen = f > doneAt ? ((f - doneAt) % 50) / 50 : -1;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {heights.map((hh, id) => {
        const slot = mix(slots[r0][id], slots[r1][id], r0 === r1 ? 0 : k);
        const bx = x + slot * (bw + gap);
        const lit = sheen >= 0 ? Math.max(0, 1 - Math.abs(sheen * (n + 6) - 3 - slot) / 3) : 0;
        // opaque bars: two translucent bars crossing would flash a brighter overlap for a frame
        const moving = slots[r0][id] !== slots[r1][id];
        return <div key={id} style={{ position: "absolute", left: bx, top: y + h * (1 - hh), width: bw, height: h * hh, zIndex: moving ? 2 : 1, background: mixCss(mixCss(C.panelSolid, color, 0.55), color, lit), boxShadow: lit > 0 ? `0 0 ${10 * lit}px ${alpha(color, 0.6 * lit)}` : undefined }} />;
      })}
    </div>
  );
};

/* ======================================================================= *
 * THE PARENT ARRAY — one cell per node; a changed cell flashes amber      *
 * ======================================================================= */
const ParentArray: React.FC<{ x: number; y: number; states: { at: number; vals: number[] }[]; at: number; until?: number; cellW?: number; gap?: number; title?: string; hot?: { at: number; until?: number; i: number; color: string }[] }> = ({
  x,
  y,
  states,
  at,
  until,
  cellW = 96,
  gap = 14,
  title = "parent[node]",
  hot = [],
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const n = states[0].vals.length;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x, top: y - 40, ...MONO, fontWeight: 500, fontSize: 22, color: C.muted }}>{title}</div>
      {Array.from({ length: n }, (_, i) => {
        // the value cross-fades on every change; a changed cell flashes amber, then settles
        const cx = x + i * (cellW + gap);
        let last = states[0];
        let prev: typeof last | null = null;
        for (const s of states) {
          if (s.at <= f) {
            if (s.vals[i] !== last.vals[i]) prev = last;
            last = s;
          }
        }
        const changedAt = (() => {
          let t: number | null = null;
          for (let k = 1; k < states.length; k++) if (states[k].at <= f && states[k].vals[i] !== states[k - 1].vals[i]) t = states[k].at;
          return t;
        })();
        const flash = changedAt !== null ? prog(f, changedAt, 6, SOFT) * (1 - prog(f, changedAt + 18, 16, EASE_IN_OUT)) : 0;
        const hk = hot.filter((h) => h.i === i && f >= h.at).pop();
        const ht = hk ? prog(f, hk.at, 8, SOFT) * (hk.until !== undefined ? 1 - prog(f, hk.until, 10, EASE_IN_OUT) : 1) : 0;
        const hc = hk?.color ?? C.amber;
        const isRoot = last.vals[i] === i + 1;
        const valStates = states
          .filter((s, k) => k === 0 || s.vals[i] !== states[k - 1].vals[i])
          .map((s) => ({ at: s.at, text: <div style={{ width: cellW, textAlign: "center", fontFamily: FONT.display, fontSize: 46, lineHeight: 1, color: s.vals[i] === i + 1 ? C.muted : C.text }}>{s.vals[i]}</div> }));
        void prev;
        return (
          <div key={i} style={{ position: "absolute", left: cx, top: y, width: cellW, height: 74 }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: mixCss(mixCss(C.panel2, alpha(C.amber, 0.25), flash), alpha(hc, 0.2), ht),
                border: `3px solid ${mixCss(mixCss(isRoot ? C.line : alpha(C.text, 0.45), C.amber, flash), hc, ht)}`,
                clipPath: cut(10),
                boxSizing: "border-box",
                boxShadow: flash > 0 ? `0 0 ${18 * flash}px ${alpha(C.amber, 0.45 * flash)}` : undefined,
              }}
            />
            <div style={{ position: "absolute", left: 0, top: 16 }}>
              <Morph dur={8} dy={12} states={valStates} />
            </div>
            <div style={{ position: "absolute", left: 0, width: cellW, top: 84, textAlign: "center", ...MONO, fontWeight: 500, fontSize: 22, color: C.dim }}>{i + 1}</div>
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * shared graphs and layouts                                                *
 * ======================================================================= */
const R = 40;
type TraceStep = { i: number; a: number; b: number; pathA: number[]; pathB: number[]; ra: number; rb: number; k: string; child?: number; root?: number; parent: number[] };
const E6 = N.small.edges as number[][];
const ID6 = ["1", "2", "3", "4", "5", "6"];
/** the six-node example as given: a pentagon 1-2-3-4-5 and node 6 off node 5 */
const G6: PosMap = { "1": [520, 372], "2": [712, 512], "3": [638, 738], "4": [402, 738], "5": [328, 512], "6": [176, 672] };
/** union-find forests for the six-node example (right half): before any edge, then after each union */
const F0: PosMap = { "1": [1040, 430], "2": [1188, 430], "3": [1336, 430], "4": [1484, 430], "5": [1632, 430], "6": [1770, 430] };
const F1: PosMap = { "1": [1100, 392], "2": [1100, 540], "3": [1336, 420], "4": [1484, 420], "5": [1632, 420], "6": [1770, 420] };
const F2: PosMap = { "1": [1100, 392], "2": [1100, 540], "3": [1360, 392], "4": [1360, 540], "5": [1600, 420], "6": [1760, 420] };
const F3: PosMap = { "1": [1230, 366], "2": [1110, 506], "3": [1350, 506], "4": [1350, 646], "5": [1590, 400], "6": [1750, 400] };
const F4: PosMap = { "1": [1270, 366], "2": [1110, 506], "3": [1270, 506], "4": [1270, 646], "5": [1430, 506], "6": [1690, 366] };
const shift = (P: PosMap, dx: number, dy = 0): PosMap => Object.fromEntries(Object.entries(P).map(([k, [x, y]]) => [k, [x + dx, y + dy] as [number, number]]));
const graphEdges = (at: number | number[], extra?: (i: number) => Partial<EdgeSpec>): EdgeSpec[] =>
  E6.map(([a, b], i) => ({ a: String(a), b: String(b), at: Array.isArray(at) ? at[i] : at, head: false, width: 5, ...(extra ? extra(i) : {}) }));
const nodes6 = (at: number | number[], until?: number): NodeSpec[] => ID6.map((id, i) => ({ id, at: Array.isArray(at) ? at[i] : at, until }));
const orderLabel = (i: number, color: string = C.muted, solid?: boolean) => <Badge v={i + 1} color={color} solid={solid} size={36} />;
/** a lowercase variable name inside a node (the display font has capitals only) */
const VarX = <span style={{ fontFamily: FONT.mono, fontWeight: 700, textTransform: "none" }}>x</span>;

/* ======================================================================= *
 * 01 · THE PROBLEM — the hook, LC 684, the solver's loop, steps 1 and 2    *
 * ======================================================================= */
const HOOKP: PosMap = { "0": [300, 560], "1": [520, 450], "2": [740, 580], "3": [960, 460], "4": [1180, 590], "5": [1400, 460], "6": [1620, 570] };
const EX1P: PosMap = { "1": [1230, 492], "2": [1400, 492], "3": [1315, 418] };
const EX2P: PosMap = { "1": [1240, 722], "2": [1420, 722], "3": [1420, 872], "4": [1240, 872], "5": [1140, 797] };
const TREEP: PosMap = { a: [260, 600], b: [420, 500], c: [580, 600], d: [740, 500], e: [900, 600] };
const BRP: PosMap = { "1": [1330, 400], "2": [1600, 400], "3": [1600, 620], "4": [1330, 620], "5": [1150, 510] };
/** the constraints picture (compute_numbers: open.g12): 12 nodes in three rows, 12 edges, one cycle */
const SEARCHP: PosMap = Object.fromEntries(
  Array.from({ length: 12 }, (_, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    return [`s${i}`, [1190 + col * 168 + (row % 2) * 44, 392 + row * 136] as [number, number]];
  }),
);
const G12 = N.open.g12 as { n: number; edges: number[][]; cycle: number[]; cycleEdges: number[]; levels: number[][] };
const SEARCH_E = G12.edges.map(([a, b]) => [`s${a}`, `s${b}`]);
const SEARCH_LEVELS = G12.levels.map((lv) => lv.map((v) => `s${v}`));
const SEARCH_KEYS = SEARCH_E.map(([a, b]) => ek(a, b));
const TREE_KEYS = SEARCH_KEYS.slice(0, -1);
const CYCLE_KEYS = G12.cycleEdges.map((i) => SEARCH_KEYS[i]);

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p684 = PROBLEMS[684];
  /* b · the hook */
  const growAt = T.word("b", "A network grows one cable at a time.");
  const askAt = T.word("b", "are these two already connected?");
  const usuallyAt = T.word("b", "Usually not, and two groups become one.");
  const twoAt = T.word("b", "two groups become one");
  const ifAt = T.word("b", "But if they are");
  const loopAt = T.word("b", "the cable closes a loop");
  const redAt = T.word("b", "it's redundant");
  const bOut = T.s.c - 4;
  const H = O.hook as number[][];
  // cable k is drawn at hookT[k]: two while the network grows, the third after the question, three more quickly
  const hookT = [growAt + 8, growAt + 34, usuallyAt + 2, twoAt + 6, twoAt + 22, twoAt + 38, loopAt];
  const hookGroups = O.hookGroups as number[];
  const hookNodeFx: NodeFx[] = [];
  const hookEdgeFx: EdgeFx[] = [];
  const hookPulses: EdgePulse[] = [];
  // the group each cable creates, for the merge flash
  const groupOf = (k: number, v: number) => {
    const adj: Record<number, number[]> = {};
    H.slice(0, k + 1).forEach(([a, b]) => {
      (adj[a] = adj[a] ?? []).push(b);
      (adj[b] = adj[b] ?? []).push(a);
    });
    const seen = new Set([v]);
    const st = [v];
    while (st.length) {
      const u = st.pop() as number;
      for (const w of adj[u] ?? []) if (!seen.has(w)) (seen.add(w), st.push(w));
    }
    return [...seen].map(String);
  };
  H.slice(0, 6).forEach(([a], k) => {
    const g = groupOf(k, a);
    hookNodeFx.push({ at: hookT[k] + 10, until: hookT[k] + 30, color: C.mint, ids: g, fill: 0.55 });
    hookNodeFx.push({ at: hookT[k] + 10, until: bOut, color: C.mint, ids: g, fill: 0.16 });
    hookEdgeFx.push({ at: hookT[k] + 10, until: hookT[k] + 30, keys: H.slice(0, k + 1).map(([x, y]) => ek(x, y)).filter((key) => g.includes(key.split(">")[0])), color: C.mint, width: 6 });
  });
  const pathKeys = (O.hookLoop as number[]).slice(1).map((v, i) => ek((O.hookLoop as number[])[i], v));
  hookEdgeFx.push({ at: ifAt + 10, until: bOut, keys: pathKeys, color: C.amber, width: 6 });
  pathKeys.forEach((key, i) => hookPulses.push({ key, at: ifAt + 10 + i * 7, dur: 10, color: C.amber }));
  hookPulses.push(...flow(pathKeys, redAt + 10, bOut, C.red, 46, 14, 5));
  /* c · LC 684 */
  const lcAt = T.s.c;
  const treeAt = T.word("c", "A tree on n nodes got one extra edge.");
  const extraAt = T.word("c", "one extra edge");
  const retAt = T.word("c", "Return an edge whose removal leaves a tree");
  const lastAt = T.word("c", "the one that comes last in the input");
  const cOut = T.s.d - 4;
  /* e · constraints */
  const conAt = T.s.e + 6;
  const upAt = T.word("e", "Up to a thousand nodes");
  const asManyAt = T.word("e", "with exactly as many edges");
  const connAt = T.word("e", "all connected");
  const treeNAt = T.word("e", "A tree needs only n minus one");
  const cycAt = T.word("e", "so there's exactly one cycle");
  const searchAt = T.word("e", "And one search of the whole graph");
  const fourAt = T.word("e", "about four thousand steps");
  const conOut = T.s.f - 2;
  /* f · brute force */
  const twoStepAt = T.s.f;
  const removeAt = T.word("f", "Remove the last edge");
  const leftAt = T.word("f", "and search what's left");
  const reachesAt = T.word("f", "If the search reaches every node");
  const ifNotAt = T.word("f", "if not, try the one before");
  const atMostAt = T.word("f", "At most a thousand searches");
  const millAt = T.word("f", "four million steps");
  const passesAt = T.word("f", "That passes");
  const oracleAt = T.word("f", "keep it as your oracle");
  const slowAt = T.word("f", "But it answers one question the slow way");
  const qAt = T.word("f", "are these two connected?");
  const kruskalAt = T.word("f", "Kruskal's algorithm asks that half a million times.");
  const fEnd = T.e.f + 30;
  // the two tries on example 2 (remove [1, 5]: 5 unreached; remove [1, 4]: all reached)
  const L2 = O.ex2Log as { skip: number; edge: number[]; reached: number[] }[];
  const try1 = removeAt + 4;
  const s1 = leftAt + 4;
  const try2 = ifNotAt + 2;
  const s2 = try2 + 26;
  const bfs1 = ["1", "2", "4", "3"];
  const bfs2 = ["1", "2", "4", "5", "3"];
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: the hook ---------------- */}
      <Count x={170} y={262} w={300} label="GROUPS" at={growAt} until={bOut} states={[{ at: growAt, v: "7" }, ...hookGroups.slice(0, 6).map((g, k) => ({ at: hookT[k] + 10, v: String(g) }))]} size={64} color={C.mint} />
      <DagView
        at={growAt - 6}
        until={bOut}
        pos={HOOKP}
        r={34}
        nodes={Object.keys(HOOKP).map((id, i) => ({ id, label: "", at: growAt - 6 + i * 3 }))}
        edges={H.map(([a, b], k) => ({ a: String(a), b: String(b), at: hookT[k], head: false, width: 5, ...(k === 6 ? { bend: 300, color: C.red, width: 6, draw: 20 } : {}) }))}
        nodeFx={[...hookNodeFx, { at: redAt, until: bOut, color: C.red, ids: ["0", "6"], fill: 0.4 }]}
        edgeFx={hookEdgeFx}
        pulses={hookPulses}
        rings={[
          { id: "0", at: askAt - 4, until: usuallyAt + 8, color: C.amber },
          { id: "1", at: askAt - 4, until: usuallyAt + 8, color: C.amber },
          { id: "0", at: ifAt, until: bOut, color: C.amber },
          { id: "6", at: ifAt, until: bOut, color: C.amber },
        ]}
      />
      <Tag at={askAt} until={usuallyAt + 6} x={410} y={402} center>
        <Big size={64} color={C.amber}>
          ?
        </Big>
      </Tag>
      <Tag at={usuallyAt + 8} until={ifAt} x={960} y={300} center>
        <Label size={26} color={C.mint}>
          NOT YET → TWO GROUPS BECOME ONE
        </Label>
      </Tag>
      <Tag at={ifAt + 8} until={bOut} x={960} y={300} center>
        <Label size={26} color={C.amber}>
          ALREADY CONNECTED · THROUGH ALL SEVEN
        </Label>
      </Tag>
      <Stamp text="REDUNDANT" at={redAt + 4} until={bOut - 6} x={810} y={800} size={66} rotate={-4} color={C.red} />

      {/* ---------------- c: LC 684 ---------------- */}
      <Tag at={lcAt + 2} until={cOut} x={170} y={262}>
        <div style={{ width: 860 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p684.id} · ${p684.title.toUpperCase()}`} color={C.red} size={28} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p684.difficulty.toUpperCase()} · ≈${p684.rating} EST. RATING`}</Label>
          </div>
        </div>
      </Tag>
      <DagView
        at={treeAt}
        until={cOut}
        pos={TREEP}
        r={30}
        nodes={["a", "b", "c", "d", "e"].map((id, i) => ({ id, label: "", at: treeAt + i * 3 }))}
        edges={[
          { a: "a", b: "b", at: treeAt + 8, head: false, width: 5 },
          { a: "b", b: "c", at: treeAt + 11, head: false, width: 5 },
          { a: "c", b: "d", at: treeAt + 14, head: false, width: 5 },
          { a: "d", b: "e", at: treeAt + 17, head: false, width: 5 },
          { a: "a", b: "c", at: extraAt + 2, head: false, width: 6, color: C.red, bend: 90 },
        ]}
        edgeFx={[{ at: extraAt + 18, until: cOut, keys: [ek("a", "b"), ek("b", "c")], color: C.amber }]}
        pulses={flow([ek("a", "b"), ek("b", "c")], extraAt + 20, cOut, C.amber, 44, 16, 8)}
      />
      <Tag at={treeAt + 12} until={cOut} x={580} y={420} center>
        <Label size={22}>A TREE ON n NODES</Label>
      </Tag>
      <Tag at={extraAt + 12} until={cOut} x={420} y={680} center>
        <Label size={22} color={C.red}>
          + ONE EXTRA EDGE → ONE CYCLE
        </Label>
      </Tag>
      <Column x={170} y={760} w={900} at={retAt} until={cOut}>
        <Code size={28} color={C.text}>
          find_redundant_connection(edges) → [a, b]
        </Code>
        <div style={{ marginTop: 14, opacity: prog(f, lastAt, 10, SOFT) }}>
          <Big size={46} color={C.mint}>
            SEVERAL WORK? THE LAST ONE IN THE INPUT
          </Big>
        </div>
      </Column>
      <Card x={1110} y={280} w={690} h={272} at={treeAt + 6} until={cOut} title="EXAMPLE 1">
        <div style={{ position: "absolute", left: 26, top: 62 }}>
          <Mono size={26} color={C.cyan}>
            [[1, 2], [1, 3], [2, 3]]
          </Mono>
        </div>
        <div style={{ position: "absolute", left: 450, top: 150, opacity: prog(f, treeAt + 30, 10, SOFT) }}>
          <Big size={54} color={C.mint}>
            → [2, 3]
          </Big>
        </div>
      </Card>
      <DagView
        at={treeAt + 12}
        until={cOut}
        pos={EX1P}
        r={30}
        nodes={["1", "2", "3"].map((id) => ({ id, at: treeAt + 12 }))}
        edges={[
          { a: "1", b: "2", at: treeAt + 14, head: false, width: 4 },
          { a: "1", b: "3", at: treeAt + 17, head: false, width: 4 },
          { a: "2", b: "3", at: treeAt + 20, head: false, width: 4 },
        ]}
        edgeFx={[{ at: treeAt + 30, until: cOut, keys: [ek(2, 3)], color: C.mint, width: 6 }]}
      />
      <Card x={1110} y={572} w={690} h={358} at={retAt} until={cOut} title="EXAMPLE 2">
        <div style={{ position: "absolute", left: 26, top: 62 }}>
          <Mono size={24} color={C.cyan}>
            [[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]
          </Mono>
        </div>
        <div style={{ position: "absolute", left: 420, top: 170, opacity: prog(f, lastAt + 24, 10, SOFT) }}>
          <Big size={54} color={C.mint}>
            → [1, 4]
          </Big>
          <div style={{ marginTop: 8 }}>
            <Label size={20} color={C.mint}>
              LAST CYCLE EDGE
            </Label>
          </div>
        </div>
      </Card>
      <DagView
        at={retAt + 6}
        until={cOut}
        pos={EX2P}
        r={26}
        fontSize={28}
        nodes={["1", "2", "3", "4", "5"].map((id) => ({ id, at: retAt + 6 }))}
        edges={(O.ex2 as number[][]).map(([a, b], i) => ({ a: String(a), b: String(b), at: retAt + 8 + i * 3, head: false, width: 4, label: i < 4 ? orderLabel(i, C.amber) : undefined, labelAt: lastAt + 2 + i * 4 }))}
        edgeFx={[
          { at: lastAt, until: cOut, keys: [ek(1, 2), ek(2, 3), ek(3, 4), ek(1, 4)], color: C.amber },
          { at: lastAt + 20, until: cOut, keys: [ek(1, 4)], color: C.mint, width: 6 },
        ]}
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
            { at: upAt, t: "3 ≤ n ≤ 1000", c: C.text, big: true },
            { at: asManyAt, t: "n == edges.length", c: C.text, big: true },
            { at: asManyAt + 14, t: "1 ≤ aᵢ < bᵢ ≤ n · no repeated edges", c: C.muted },
            { at: connAt, t: "the given graph is connected", c: C.muted },
          ].map((l, k) => (
            <div key={k} style={{ position: "absolute", left: 36, top: 80 + k * 52, ...MONO, fontSize: l.big ? 30 : 25, color: l.c, opacity: prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 20}px 0px` }}>
              {l.t}
            </div>
          ))}
        </div>
      </Column>
      <Column x={170} y={640} w={820} at={treeNAt} until={conOut}>
        <Label size={24} color={C.mint}>
          A TREE ON n NODES: n − 1 EDGES
        </Label>
        <div style={{ marginTop: 18, opacity: prog(f, cycAt, 10, SOFT) }}>
          <Label size={24} color={C.amber}>
            n EDGES: ONE MORE THAN A TREE
          </Label>
        </div>
      </Column>
      <Column x={1150} y={280} w={660} at={upAt - 4} until={conOut}>
        <Morph
          dy={10}
          states={[
            { at: -1e6, text: <Label size={22}>THE GRAPH · n NODES, n EDGES, CONNECTED</Label> },
            { at: searchAt, text: <Label size={22} color={C.cyan}>ONE SEARCH OF THE WHOLE GRAPH</Label> },
          ]}
        />
      </Column>
      {/* 12 nodes, 12 edges (compute_numbers: open.g12): the first 11 are a tree, the last one closes the only cycle */}
      <DagView
        at={upAt - 4}
        until={conOut}
        pos={SEARCHP}
        r={20}
        nodes={Object.keys(SEARCHP).map((id, i) => ({ id, label: "", at: upAt - 4 + i * 2 }))}
        edges={SEARCH_E.map(([a, b], i) => {
          const extra = i === SEARCH_E.length - 1;
          return { a, b, at: extra ? cycAt - 8 : asManyAt + 2 + i * 3, head: false, width: extra ? 4 : 3, color: extra ? C.amber : undefined, draw: extra ? 18 : 12 };
        })}
        nodeFx={[
          { at: connAt, until: connAt + 26, color: C.mint, ids: Object.keys(SEARCHP), fill: 0.4 },
          ...SEARCH_LEVELS.map((lv, k) => ({ at: searchAt + 16 + k * 10, color: C.cyan, ids: lv, fill: 0.5 })),
        ]}
        edgeFx={[
          { at: treeNAt + 4, until: cycAt + 4, keys: TREE_KEYS, color: C.mint },
          { at: cycAt + 4, until: searchAt + 8, keys: CYCLE_KEYS, color: C.amber, width: 5 },
          ...SEARCH_LEVELS.slice(1).map((lv, k) => ({ at: searchAt + 16 + (k + 1) * 10, keys: SEARCH_E.filter(([a, b]) => lv.includes(a) || lv.includes(b)).map(([a, b]) => ek(a, b)), color: C.cyan })),
        ]}
        pulses={[
          ...flow(TREE_KEYS, asManyAt + 40, treeNAt + 4, C.muted, 44, 14, 5),
          ...flow(TREE_KEYS, treeNAt + 8, cycAt, C.mint, 40, 14, 5),
          ...flow(CYCLE_KEYS, cycAt + 8, searchAt + 8, C.amber, 44, 14, 6),
          ...flow(SEARCH_KEYS, searchAt + 70, conOut, C.cyan, 46, 14, 5),
        ]}
      />
      <Column x={1150} y={730} w={660} at={searchAt + 30} until={conOut}>
        {[
          { t: `read n edges`, v: fmtK(O.nmax) },
          { t: `pop n nodes`, v: fmtK(O.nmax) },
          { t: `scan 2(n − 1) neighbours`, v: fmtK(2 * (O.nmax - 1)) },
        ].map((r, k) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", width: 560, ...MONO, fontSize: 24, color: C.muted, marginTop: k ? 4 : 0, opacity: prog(f, searchAt + 30 + k * 8, 10, SOFT) }}>
            <span>{r.t}</span>
            <span style={{ color: C.text }}>{r.v}</span>
          </div>
        ))}
        <div style={{ marginTop: 14, opacity: prog(f, fourAt, 10, SOFT) }}>
          <Chip text={`= ${fmtK(O.search)} ≈ 4,000 STEPS`} color={C.cyan} solid size={28} />
        </div>
      </Column>

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.brute.w}
        fontSize={N.widths.brute.fs}
        title="brute.py"
        code={O.bruteCode}
        appearAt={twoStepAt + 4}
        keys={[
          { at: twoStepAt + 4, reveal: 17 },
          { at: removeAt, hl: [3, 6], color: C.amber, tag: "LEAVE ONE OUT · THE LAST FIRST" },
          { at: leftAt, hl: [9, 10, 11, 12, 13, 14, 15], color: C.cyan, tag: "SEARCH WHAT'S LEFT" },
          { at: reachesAt, hl: [16, 17], color: C.mint, tag: "EVERY NODE REACHED → THE ANSWER" },
          // fade out, then in at line 3: a 13-line glide would sweep the whole window in a few frames
          { at: ifNotAt - 4, hl: [] },
          { at: ifNotAt + 6, hl: [3], color: C.amber, tag: "ELSE: THE EDGE BEFORE" },
          { at: atMostAt, hl: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], color: C.red, tag: "≤ n SEARCHES" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Column x={1100} y={278} w={700} at={removeAt - 4} until={slowAt}>
        <Label size={22}>EXAMPLE 2 · REMOVE FROM THE BACK</Label>
      </Column>
      <DagView
        at={removeAt - 6}
        until={slowAt}
        pos={BRP}
        r={36}
        nodes={["1", "2", "3", "4", "5"].map((id) => ({ id, at: removeAt - 6 }))}
        edges={(O.ex2 as number[][]).map(([a, b], i) => ({ a: String(a), b: String(b), at: removeAt - 2 + i * 2, head: false, width: 5 }))}
        dims={[
          { at: try1, until: try2, keys: [ek(L2[0].edge[0], L2[0].edge[1])], amount: 0.85 },
          { at: try2, keys: [ek(L2[1].edge[0], L2[1].edge[1])], amount: 0.85 },
        ]}
        nodeFx={[
          ...bfs1.map((id, k) => ({ at: s1 + k * 9, until: try2, color: C.cyan, ids: [id], fill: 0.5 })),
          { at: s1 + 44, until: try2, color: C.red, ids: ["5"], fill: 0.35 },
          ...bfs2.map((id, k) => ({ at: s2 + k * 8, until: slowAt, color: C.mint, ids: [id], fill: 0.5 })),
        ]}
        rings={[{ id: "5", at: s1 + 44, until: try2, color: C.red }]}
        notes={[
          { id: "5", at: s1 + 46, until: try2, dy: 52, text: <Label size={22} color={C.red}>NOT REACHED ✗</Label> },
          { id: "1", at: s1, until: s1 + 40, dy: -(36 + 40), text: <Label size={20} color={C.cyan}>START</Label> },
        ]}
      />
      <Readout
        x={1100}
        y={690}
        w={700}
        until={slowAt}
        states={[
          { at: try1, text: <Mono size={26} color={C.amber}>try 1 · without [1, 5]</Mono> },
          { at: s1 + 44, text: <Mono size={26} color={C.red}>try 1 · without [1, 5] → 4 of 5 ✗</Mono> },
          { at: try2, text: <Mono size={26} color={C.amber}>try 2 · without [1, 4]</Mono> },
          { at: s2 + 40, text: <Mono size={26} color={C.mint}>try 2 · without [1, 4] → 5 of 5 ✓ [1, 4]</Mono> },
        ]}
      />
      <Card x={1100} y={750} w={700} h={170} at={atMostAt} until={slowAt} title="THE WORST CASE · n = 1,000">
        <div style={{ position: "absolute", left: 26, top: 60, ...MONO, fontSize: 26, color: C.text }}>
          ≤ {fmtK(O.nmax)} searches × ≈ 4,000 steps
        </div>
        <div style={{ position: "absolute", left: 26, top: 104, ...MONO, fontSize: 28, color: C.mint, opacity: prog(f, millAt, 10, SOFT) }}>
          = {sci(O.bruteBound)} steps ≈ {O.bruteSec} s <span style={{ opacity: prog(f, passesAt, 10, SOFT) }}>✓ PASSES</span>
        </div>
      </Card>
      <Tag at={oracleAt + 4} until={slowAt} x={1100} y={884}>
        <Chip text="ORACLE · EVERY FASTER VERSION MUST MATCH IT" color={C.amber} solid size={22} />
      </Tag>
      <Column x={1100} y={320} w={700} at={slowAt + 4} until={fEnd}>
        <Label size={24} color={C.muted}>
          ONE QUESTION, ANSWERED THE SLOW WAY
        </Label>
        <div style={{ marginTop: 18, opacity: prog(f, qAt, 10, SOFT) }}>
          <Big size={76} color={C.amber} style={{ scale: String(1 + 0.03 * pulse(f, 30)) }}>
            ARE THESE TWO
          </Big>
          <Big size={76} color={C.amber} style={{ scale: String(1 + 0.03 * pulse(f, 30)) }}>
            CONNECTED?
          </Big>
        </div>
        <div style={{ marginTop: 40, opacity: prog(f, kruskalAt, 10, SOFT) }}>
          <Label size={24} color={C.red}>
            KRUSKAL&apos;S ALGORITHM ASKS IT
          </Label>
          <div style={{ marginTop: 8 }}>
            <Big size={70} color={C.red}>
              {fmtK(O.kruskalQ)} TIMES
            </Big>
          </div>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — six nodes: the answer by eye, then union-find by hand *
 * ======================================================================= */
/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  const TR = S.trace as unknown as TraceStep[];
  /* a */
  const sixAt = T.word("a", "Six nodes, six edges, in this order.");
  const removeAt = T.word("a", "Remove one edge to get a tree");
  const lastAt = T.word("a", "take the last");
  const whichAt = T.word("a", "Which one?");
  /* b */
  const bAt = T.s.b;
  const cycleAt = T.word("b", "The edges form one cycle");
  const anyAt = T.word("b", "Removing any of its five edges leaves a tree");
  const lastCAt = T.word("b", "four-five comes last");
  const cutAt = T.word("b", "Removing five-six cuts node six off.");
  /* c */
  const cAt = T.s.c;
  const parentAt = T.word("c", "Give every node a parent");
  const itselfAt = T.word("c", "at first, itself.");
  const groupAt = T.word("c", "Each group is a tree");
  const rootAt = T.word("c", "its root names the group");
  const followAt = T.word("c", "To find a node's group, follow parents up to the root.");
  /* d */
  const dAt = T.s.d;
  const e1At = T.word("d", "Edge one-two");
  const hang2At = T.word("d", "so hang two under one");
  const e2At = T.word("d", "Three-four: four under three.");
  const e3At = T.word("d", "Two-three: two's root is one");
  const threeRootAt = T.word("d", "and three is a root");
  const linkAt = T.word("d", "so link the roots: three under one");
  const e4At = T.word("d", "One-five: five joins.");
  const e5At = T.word("d", "Four-five: four climbs to three, then to one.");
  const climb3At = T.word("d", "to three");
  const climb1At = T.word("d", "then to one");
  const fiveRootAt = T.word("d", "Five's root is one, too.");
  const sameAt = T.word("d", "Same root: that's the redundant edge.");
  const t2 = e2At + 14;
  const t4 = e4At + 12;
  const edgeAt = E6.map((_, i) => sixAt + 12 + i * 9);
  const cycKeys = (S.cycleEdges as number[]).map((i) => ek(E6[i][0], E6[i][1]));
  const removeFlash = (S.cycleEdges as number[]).map((_, k) => anyAt + 6 + k * 9);
  const curEdge: { at: number; until: number; i: number }[] = [
    { at: e1At, until: e2At, i: 0 },
    { at: e2At, until: e3At, i: 1 },
    { at: e3At, until: e4At, i: 2 },
    { at: e4At, until: e5At, i: 3 },
  ];
  const vals0 = [1, 2, 3, 4, 5, 6];
  const arrStates = [
    { at: -1e6, vals: vals0 },
    { at: hang2At + 6, vals: TR[0].parent },
    { at: t2 + 6, vals: TR[1].parent },
    { at: linkAt + 10, vals: TR[2].parent },
    { at: t4 + 6, vals: TR[3].parent },
  ];
  return (
    <>
      <LoopRing visited={[1, 2]} keys={[{ at: T.s.a, step: 3 }]} />
      {/* the graph as given (left) */}
      <DagView
        pos={G6}
        r={R}
        nodes={nodes6(ID6.map((_, i) => sixAt + 2 + i * 3))}
        edges={graphEdges(edgeAt, (i) => ({ label: orderLabel(i, C.muted), labelAt: edgeAt[i] + 6 }))}
        nodeFx={[
          { at: cycleAt, until: cAt - 4, color: C.mint, ids: ["1", "2", "3", "4", "5"], fill: 0.25 },
          { at: cutAt + 8, until: cAt - 4, color: C.red, ids: ["6"], fill: 0.4 },
          // d: the edge being read lights its two ends
          ...curEdge.map((c) => ({ at: c.at, until: c.until, color: C.amber, ids: E6[c.i].map(String), fill: 0.35 })),
          { at: e5At, until: sameAt, color: C.amber, ids: ["4", "5"], fill: 0.35 },
          { at: sameAt, color: C.red, ids: ["4", "5"], fill: 0.4 },
        ]}
        edgeFx={[
          { at: cycleAt + 4, until: cAt - 4, keys: cycKeys, color: C.mint, width: 6 },
          { at: lastCAt, until: cAt - 4, keys: [ek(4, 5)], color: C.red, width: 7 },
          ...curEdge.map((c) => ({ at: c.at, until: c.until, keys: [ek(E6[c.i][0], E6[c.i][1])], color: C.amber, width: 7 })),
          { at: e5At, until: sameAt, keys: [ek(4, 5)], color: C.amber, width: 7 },
          { at: sameAt, keys: [ek(4, 5)], color: C.red, width: 7 },
        ]}
        dims={[
          ...removeFlash.map((t, k) => ({ at: t, until: t + 8, keys: [cycKeys[k]], amount: 0.8 })),
          { at: cutAt + 4, until: cAt - 4, keys: [ek(5, 6)], amount: 0.85 },
          { at: dAt, keys: [ek(5, 6)], amount: 0.55 },
        ]}
        pulses={[
          // a: while the question is read, dots run along the six edges in input order
          ...flow(E6.map(([a, b]) => ek(a, b)), edgeAt[5] + 20, bAt + 6, C.amber, 48, 16, 8),
          ...flow(cycKeys, cycleAt + 8, anyAt, C.mint, 50, 14, 8),
          ...flow(cycKeys, lastCAt + 30, cutAt, C.mint, 50, 14, 8),
        ]}
        rings={[{ id: "6", at: cutAt + 8, until: cAt - 4, color: C.red }]}
        notes={[{ id: "6", at: cutAt + 10, until: cAt - 4, dy: R + 14, text: <Label size={22} color={C.red}>CUT OFF ✗</Label> }]}
      />
      {/* a: the edge list, each pair lighting as its edge draws */}
      <Column x={1080} y={300} w={720} at={sixAt + 6} until={bAt}>
        <Label size={22}>THE EDGES, IN INPUT ORDER</Label>
        <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 12, width: 720 }}>
          {E6.map(([a, b], i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, opacity: prog(f, edgeAt[i], 8, SOFT) }}>
              <Badge v={i + 1} size={30} />
              <Code size={26} color={C.text} style={{ padding: "6px 12px 4px" }}>{`[${a}, ${b}]`}</Code>
            </div>
          ))}
        </div>
      </Column>
      <Column x={1080} y={520} w={720} at={removeAt} until={bAt}>
        <Body size={30} color={C.muted}>
          Remove one edge → a tree.
        </Body>
        <div style={{ opacity: prog(f, lastAt, 10, SOFT), marginTop: 8 }}>
          <Body size={30} color={C.muted}>
            Several work? The last one.
          </Body>
        </div>
        <div style={{ marginTop: 28, opacity: prog(f, whichAt, 10, SOFT) }}>
          <Big size={96} color={C.amber} style={{ scale: String(1 + 0.04 * pulse(f, 28)) }}>
            ? WHICH EDGE
          </Big>
        </div>
      </Column>
      {/* b: the answer */}
      <Column x={1080} y={300} w={720} at={bAt + 2} until={cAt - 4}>
        <Chip text="C · [4, 5] ✓" color={C.mint} solid size={34} />
        <div style={{ marginTop: 30, opacity: prog(f, cycleAt, 10, SOFT) }}>
          <Label size={26} color={C.mint}>
            ONE CYCLE: 1 · 2 · 3 · 4 · 5
          </Label>
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, anyAt, 10, SOFT) }}>
          <Body size={30}>Remove any of its 5 edges → a tree ✓</Body>
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, lastCAt, 10, SOFT), display: "flex", alignItems: "center", gap: 14 }}>
          <Badge v={5} color={C.red} solid size={36} />
          <Body size={30} color={C.red}>
            [4, 5] comes last of the five
          </Body>
        </div>
        <div style={{ marginTop: 18, opacity: prog(f, cutAt, 10, SOFT) }}>
          <Body size={30} color={C.muted}>
            Remove [5, 6] → node 6 is cut off ✗
          </Body>
        </div>
      </Column>
      {/* c, d: the forest and the parent array (right) */}
      <Column x={1000} y={268} w={800} at={parentAt - 2}>
        <Label size={22} color={C.cyan}>
          UNION-FIND · EVERY NODE HAS A PARENT
        </Label>
      </Column>
      <DagView
        at={parentAt}
        pos={[
          { at: -1e6, pos: F0 },
          { at: hang2At, pos: F1 },
          { at: t2, pos: F2 },
          { at: linkAt + 2, pos: F3, dur: 24 },
          { at: t4, pos: F4, dur: 22 },
        ]}
        r={R}
        nodes={nodes6(ID6.map((_, i) => parentAt + i * 3))}
        edges={[
          { a: "2", b: "1", at: hang2At + 4 },
          { a: "4", b: "3", at: t2 + 4 },
          { a: "3", b: "1", at: linkAt + 8 },
          { a: "5", b: "1", at: t4 + 4 },
        ]}
        nodeFx={[
          { at: rootAt, until: hang2At, color: C.cyan, ids: ID6, fill: 0.3 },
          { at: hang2At, until: t2, color: C.cyan, ids: ["1", "3", "4", "5", "6"], fill: 0.3 },
          { at: t2, until: linkAt + 8, color: C.cyan, ids: ["1", "3", "5", "6"], fill: 0.3 },
          { at: linkAt + 8, until: t4, color: C.cyan, ids: ["1", "5", "6"], fill: 0.3 },
          { at: t4, until: sameAt, color: C.cyan, ids: ["1", "6"], fill: 0.3 },
          { at: sameAt, color: C.red, ids: ["1"], fill: 0.45 },
        ]}
        cursor={[
          { at: e3At, id: "2" },
          { at: e3At + 14, id: "1" },
          { at: threeRootAt, id: "3" },
          { at: e5At, id: "4" },
          { at: climb3At, id: "3" },
          { at: climb1At, id: "1" },
          { at: fiveRootAt, id: "5" },
          { at: fiveRootAt + 14, id: "1" },
        ]}
        cursorUntil={sameAt + 6}
        cursorColor={C.amber}
        rings={[
          ...ID6.map((id) => ({ id, at: rootAt + 2, until: hang2At - 2, color: alpha(C.cyan, 0.7) })),
          { id: "1", at: threeRootAt + 8, until: linkAt + 8, color: C.amber },
          { id: "3", at: threeRootAt + 8, until: linkAt + 8, color: C.amber },
          { id: "1", at: sameAt, color: C.red },
        ]}
        notes={[
          ...ID6.map((id) => ({ id, at: itselfAt, until: hang2At - 2, dy: -(R + 44), text: <Mono size={30} color={C.cyan}>↺</Mono> })),
          { id: "1", at: sameAt + 6, dx: R + 26, dy: -16, center: false, text: <Label size={22} color={C.red}>ROOT OF BOTH 4 AND 5</Label> },
        ]}
      />
      <ParentArray x={1036} y={808} at={itselfAt} states={arrStates} hot={[{ at: sameAt, i: 3, color: C.red }, { at: sameAt, i: 4, color: C.red }]} cellW={104} gap={20} />
      <Tag at={rootAt + 4} until={hang2At - 4} x={1000} y={560}>
        <Label size={24} color={C.cyan}>
          A ROOT POINTS AT ITSELF
        </Label>
      </Tag>
      <Tag at={followAt} until={dAt + 4} x={1000} y={620}>
        <Mono size={26} color={C.text}>
          find(x): follow parent[x] up to the root
        </Mono>
      </Tag>
      <Readout
        x={1000}
        y={708}
        w={800}
        dur={8}
        dy={10}
        states={[
          { at: e1At, text: <Label size={24} color={C.amber}>[1, 2] · ROOTS 1 ≠ 2 → 2 UNDER 1</Label> },
          { at: e2At, text: <Label size={24} color={C.amber}>[3, 4] · ROOTS 3 ≠ 4 → 4 UNDER 3</Label> },
          { at: e3At, text: <Label size={24} color={C.amber}>[2, 3] · ROOTS 1 ≠ 3 → 3 UNDER 1</Label> },
          { at: e4At, text: <Label size={24} color={C.amber}>[1, 5] · ROOTS 1 ≠ 5 → 5 UNDER 1</Label> },
          { at: e5At, text: <Label size={24} color={C.amber}>[4, 5] · 4 → 3 → 1 · 5 → 1</Label> },
          { at: sameAt, text: <Label size={24} color={C.red}>SAME ROOT → [4, 5] IS REDUNDANT ✓ (= C)</Label> },
        ]}
      />
      <Tag at={sameAt + 10} x={176} y={890}>
        <Label size={22} color={C.muted}>
          EDGE 6 IS NEVER READ
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 03 · UNION-FIND — groups only merge: a parent array; redundant.py       *
 * ======================================================================= */
const UFP = shift(F4, 0, 14);
const UFB0: PosMap = { "1": [1160, 392], "2": [1160, 540], "3": [1420, 392], "4": [1420, 540], "5": [1620, 420], "6": [1760, 420] };
const UFB1: PosMap = { "1": [1290, 372], "2": [1170, 512], "3": [1410, 512], "4": [1410, 652], "5": [1620, 420], "6": [1760, 420] };

/* @scene uf */
export const Uf: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const U = N.uf;
  const TR = N.small.trace as unknown as TraceStep[];
  /* a */
  const joinAt = T.word("a", "Edges only ever join groups");
  const splitAt = T.word("a", "nothing ever splits");
  const keepsAt = T.word("a", "That's exactly what union-find keeps");
  const arrAt = T.word("a", "one parent array");
  const forestAt = T.word("a", "a forest of trees");
  const rootAt = T.word("a", "one root per group");
  const aOut = T.s.b - 4;
  /* b */
  const codeAt = T.s.b;
  const walkAt = T.word("b", "find walks up until a node is its own parent");
  const bothAt = T.word("b", "For each edge, find both roots.");
  const sameAt = T.word("b", "The same root means the edge is redundant.");
  const linkAt = T.word("b", "Otherwise, link one root under the other.");
  const L = U.lines;
  // a: the merge history of the example, as group chips (1)(2)(3)(4)(5)(6) -> (1 2)(3 4) -> (1 2 3 4) -> (1 2 3 4 5)
  const groups = [
    { at: joinAt - 2, g: [[1], [2], [3], [4], [5], [6]] },
    { at: joinAt + 10, g: [[1, 2], [3], [4], [5], [6]] },
    { at: joinAt + 22, g: [[1, 2], [3, 4], [5], [6]] },
    { at: joinAt + 34, g: [[1, 2, 3, 4], [5], [6]] },
    { at: joinAt + 46, g: [[1, 2, 3, 4, 5], [6]] },
  ];
  return (
    <>
      <LoopRing visited={[1, 2, 3]} keys={[{ at: T.s.a, step: 4 }]} />
      {/* ---------------- a: groups only merge ---------------- */}
      <Column x={170} y={300} w={820} at={joinAt - 4} until={aOut}>
        <div style={{ opacity: prog(f, joinAt, 10, SOFT) }}>
          <Big size={84}>EDGES ONLY JOIN GROUPS</Big>
        </div>
        <div style={{ marginTop: 6, opacity: prog(f, splitAt, 10, SOFT) }}>
          <Big size={84} color={C.mint}>
            NOTHING EVER SPLITS
          </Big>
        </div>
      </Column>
      <Readout
        x={170}
        y={560}
        w={820}
        until={aOut}
        dur={8}
        dy={0}
        states={groups.map((s) => ({
          at: s.at,
          text: (
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
              {s.g.map((g, k) => (
                <span key={k} style={{ ...MONO, fontSize: 32, color: g.length > 1 ? C.mint : C.muted, padding: "8px 14px 6px", border: `2px solid ${g.length > 1 ? C.mint : C.line}`, clipPath: cut(8), background: g.length > 1 ? alpha(C.mint, 0.1) : C.panel2 }}>
                  {g.join(" ")}
                </span>
              ))}
            </div>
          ),
        }))}
      />
      <Column x={170} y={680} w={820} at={keepsAt} until={aOut}>
        <Big size={70} color={C.cyan}>
          UNION-FIND
        </Big>
        <div style={{ marginTop: 14, display: "flex", gap: 12, flexWrap: "wrap" }}>
          {[
            { at: arrAt, t: "ONE PARENT ARRAY" },
            { at: forestAt, t: "A FOREST OF TREES" },
            { at: rootAt, t: "ONE ROOT PER GROUP" },
          ].map((c, k) => (
            <span key={k} style={{ opacity: prog(f, c.at, 10, SOFT), translate: `0px ${(1 - prog(f, c.at, 10, SOFT)) * 10}px` }}>
              <Chip text={c.t} color={C.cyan} size={24} />
            </span>
          ))}
        </div>
      </Column>
      <DagView
        at={T.s.a + 2}
        until={aOut}
        pos={UFP}
        r={R}
        nodes={nodes6(T.s.a + 2)}
        edges={[
          { a: "2", b: "1", at: T.s.a + 6 },
          { a: "4", b: "3", at: T.s.a + 8 },
          { a: "3", b: "1", at: T.s.a + 10 },
          { a: "5", b: "1", at: T.s.a + 12 },
        ]}
        nodeFx={[{ at: rootAt, until: aOut, color: C.cyan, ids: ["1", "6"], fill: 0.45 }]}
        edgeFx={[{ at: forestAt, until: aOut, keys: [ek(2, 1), ek(4, 3), ek(3, 1), ek(5, 1)], color: C.cyan, width: 6 }]}
        pulses={flow([ek(4, 3), ek(3, 1), ek(2, 1), ek(5, 1)], forestAt + 6, aOut, C.cyan, 50, 14, 8)}
        rings={[
          { id: "1", at: rootAt + 2, until: aOut, color: C.cyan },
          { id: "6", at: rootAt + 2, until: aOut, color: C.cyan },
        ]}
      />
      <ParentArray x={1036} y={808} at={T.s.a} until={aOut} states={[{ at: -1e6, vals: TR[3].parent }]} cellW={104} gap={20} hot={[0, 1, 2, 3, 4, 5].map((i) => ({ at: arrAt + i * 3, until: arrAt + 30 + i * 3, i, color: C.cyan }))} />

      {/* ---------------- b: redundant.py, mirrored on edge [2, 3] ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.uf.w}
        fontSize={N.widths.uf.fs}
        title="redundant.py"
        code={U.code}
        appearAt={codeAt}
        keys={[
          { at: codeAt, reveal: 13 },
          { at: walkAt, hl: [L.find[0], L.find[0] + 1, L.find[0] + 2, L.find[1]], color: C.cyan, tag: "FIND: WALK UP TO THE ROOT" },
          { at: bothAt, hl: [L.roots - 1, L.roots], color: C.amber, tag: "BOTH ROOTS" },
          { at: sameAt, hl: [L.same[0], L.same[1]], color: C.red, tag: "SAME ROOT → REDUNDANT" },
          { at: linkAt, hl: [L.link], color: C.mint, tag: "LINK ROOT UNDER ROOT" },
        ]}
      />
      <Column x={1110} y={280} w={700} at={codeAt + 6}>
        <Label size={22}>EDGE [2, 3], STEP BY STEP</Label>
      </Column>
      <DagView
        at={codeAt + 4}
        pos={[
          { at: -1e6, pos: UFB0 },
          { at: linkAt + 6, pos: UFB1, dur: 24 },
        ]}
        r={R}
        nodes={nodes6(codeAt + 4)}
        edges={[
          { a: "2", b: "1", at: codeAt + 8 },
          { a: "4", b: "3", at: codeAt + 10 },
          { a: "3", b: "1", at: linkAt + 12, color: C.mint, width: 5 },
        ]}
        nodeFx={[
          { at: bothAt + 6, until: linkAt + 12, color: C.amber, ids: ["1", "3"], fill: 0.4 },
          { at: linkAt + 12, color: C.mint, ids: ["1"], fill: 0.4 },
        ]}
        cursor={[
          { at: walkAt + 4, id: "2" },
          { at: walkAt + 22, id: "1" },
          { at: bothAt, id: "3" },
        ]}
        cursorUntil={sameAt}
        cursorColor={C.cyan}
        rings={[
          { id: "1", at: bothAt + 6, until: linkAt + 12, color: C.amber },
          { id: "3", at: bothAt + 6, until: linkAt + 12, color: C.amber },
        ]}
      />
      <Readout
        x={1110}
        y={760}
        w={700}
        dur={8}
        dy={10}
        states={[
          { at: walkAt + 4, text: <Mono size={28} color={C.cyan}>find(2): 2 → 1 · root 1</Mono> },
          { at: bothAt, text: <Mono size={28} color={C.amber}>find(2) = 1 · find(3) = 3</Mono> },
          { at: sameAt, text: <Mono size={28} color={C.text}>1 ≠ 3 → not redundant</Mono> },
          { at: linkAt, text: <Mono size={28} color={C.mint}>parent[3] = 1 · one group ✓</Mono> },
        ]}
      />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT — the first shared root is the answer; union by size (cp2); *
 *      path compression                                                    *
 * ======================================================================= */
const CHAINP: PosMap = { c1: [300, 352], c2: [300, 442], c3: [300, 532], cd: [300, 620], c998: [300, 708], c999: [300, 798], c1000: [300, 888] };
/** the chain 1000 → 999 → … → 1 (parent pointers); the dashed middle stands for nodes 4 … 997 */
const CHAIN_EDGES: EdgeSpec[] = [
  { a: "c2", b: "c1", at: 0 },
  { a: "c3", b: "c2", at: 0 },
  { a: "cd", b: "c3", at: 0, dashed: true },
  { a: "c998", b: "cd", at: 0, dashed: true },
  { a: "c999", b: "c998", at: 0 },
  { a: "c1000", b: "c999", at: 0 },
];
/** the chain's edges from the bottom up: dots climb toward the root, the way find walks */
const CHAIN_UP = [...CHAIN_EDGES].reverse().map((e) => ek(e.a, e.b));
const BIG1: PosMap = { A: [1170, 420], A1: [1060, 560], A2: [1170, 560], A3: [1280, 560], b: [1560, 420], x: [1560, 560] };
const BIG2: PosMap = { A: [1250, 400], A1: [1100, 530], A2: [1220, 530], A3: [1340, 530], b: [1470, 530], x: [1470, 660] };
/** the four doubling panels: node 8's group (sizes 1, 2, 4, 8) */
const DPAN = [
  { cx: 290, ids: ["8"], pos: { "8": [290, 470] } as PosMap, edges: [] as string[][] },
  { cx: 620, ids: ["7", "8"], pos: { "7": [620, 420], "8": [620, 540] } as PosMap, edges: [["8", "7"]] },
  { cx: 1000, ids: ["5", "6", "7", "8"], pos: { "5": [1000, 380], "6": [920, 490], "7": [1080, 490], "8": [1080, 600] } as PosMap, edges: [["6", "5"], ["7", "5"], ["8", "7"]] },
  {
    cx: 1500,
    ids: ["1", "2", "3", "4", "5", "6", "7", "8"],
    pos: { "1": [1500, 340], "2": [1320, 450], "3": [1440, 450], "5": [1620, 450], "4": [1440, 560], "6": [1560, 560], "7": [1680, 560], "8": [1680, 670] } as PosMap,
    edges: [["2", "1"], ["3", "1"], ["5", "1"], ["4", "3"], ["6", "5"], ["7", "5"], ["8", "7"]],
  },
];
/** the edges on x's way up to its root in a doubling panel (x = node "8") */
const xPath = (edges: string[][], k: number) => {
  const out: string[] = [];
  let cur = "8";
  for (let i = 0; i < k; i++) {
    const e = edges.find(([a]) => a === cur);
    if (!e) break;
    out.push(ek(e[0], e[1]));
    cur = e[1];
  }
  return out;
};
/** the six-level path before / after one find with halving (node 0 = the root) */
const PATH0: PosMap = Object.fromEntries(Array.from({ length: 7 }, (_, k) => [String(k), [420, 372 + k * 86] as [number, number]]));
const PATH_H1: PosMap = { ...PATH0, "6": [540, 802] };
const PATH_H2: PosMap = { ...PATH0, "4": [540, 630], "5": [540, 716], "6": [660, 802] };
const PATH_H3: PosMap = { "0": [400, 380], "1": [300, 500], "2": [520, 500], "3": [430, 630], "4": [610, 630], "5": [540, 760], "6": [680, 760] };

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  /* a */
  const firstAt = T.word("a", "First, the answer is right.");
  const earlierAt = T.word("a", "Every earlier edge joined two different groups");
  const noneAt = T.word("a", "so none closed a loop");
  const closesAt = T.word("a", "This one closes the only cycle");
  const otherAt = T.word("a", "so the other cycle edges all came earlier");
  const lastAt = T.word("a", "it's the last cycle edge in the input");
  const aOut = T.s.b - 4;
  /* b */
  const bAt = T.s.b;
  const costAt = T.word("b", "Find costs one step per level");
  const chainAt = T.word("b", "careless linking can build a chain");
  const deepAt = T.word("b", "almost a thousand levels deep");
  const sizeAt = T.word("b", "So link by size");
  const smallerAt = T.word("b", "the smaller group hangs under the bigger root");
  const sayAt = T.word("b", "Now say a node just got one level deeper.");
  const guarAt = T.word("b", "What's guaranteed?");
  /* c */
  const cAt = T.s.c;
  const wasAt = T.word("c", "it was in the smaller group");
  const joinedAt = T.word("c", "and joined one at least as big");
  const nineAt = T.word("c", "A single node can double only nine times");
  const soAt = T.word("c", "so no node is ever more than nine steps below its root");
  const cOut = T.s.d - 4;
  /* d */
  const dAt = T.s.d;
  const walksAt = T.word("d", "as find walks up");
  const skipsAt = T.word("d", "every node it passes skips to its grandparent");
  const halvingAt = T.word("d", "halving the path");
  const bothAt = T.word("d", "With both tricks");
  const constAt = T.word("d", "nearly constant on average");
  const thousandAt = T.word("d", "a thousand edges cost at most eighteen thousand steps");
  const notAt = T.word("d", "not four million");
  const joinT = [0, 1, 2, 3].map((k) => earlierAt + 6 + k * 12);
  const panelAt = [cAt + 2, cAt + 22, wasAt + 10, joinedAt + 4];
  const hopT = [skipsAt, skipsAt + 22, skipsAt + 44];
  const H = P.hops as number[][];
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4]} keys={[{ at: T.s.a, step: 5 }]} />
      {/* ---------------- a: claim 1 ---------------- */}
      <DagView
        at={T.s.a + 2}
        until={aOut}
        pos={G6}
        r={R}
        nodes={nodes6(T.s.a + 2)}
        edges={graphEdges(E6.map((_, i) => T.s.a + 6 + i * 3), (i) => ({ label: orderLabel(i, i === 4 ? C.red : i < 4 ? C.mint : C.dim, i === 4), labelAt: i < 4 ? joinT[i] : i === 4 ? closesAt : lastAt + 6 }))}
        edgeFx={[
          ...joinT.map((t, k) => ({ at: t, until: aOut, keys: [ek(E6[k][0], E6[k][1])], color: C.mint, width: 6 })),
          { at: closesAt, until: aOut, keys: [ek(4, 5)], color: C.red, width: 7 },
        ]}
        dims={[{ at: lastAt + 6, until: aOut, keys: [ek(5, 6)], amount: 0.75 }]}
        pulses={flow(
          (N.small.cycleEdges as number[]).map((i) => ek(E6[i][0], E6[i][1])),
          closesAt + 10,
          aOut,
          C.amber,
          52,
          14,
          9,
        )}
        nodeFx={[{ at: closesAt + 6, until: aOut, color: C.amber, ids: ["1", "2", "3", "4", "5"], fill: 0.22 }]}
      />
      <Card x={1080} y={290} w={720} h={372} at={firstAt} until={aOut} title="CLAIM 1 · THE ANSWER IS RIGHT" color={alpha(C.mint, 0.5)}>
        <div style={{ position: "absolute", left: 26, right: 26, top: 66 }}>
          <div style={{ opacity: prog(f, earlierAt, 10, SOFT) }}>
            <Body size={30}>Edges 1–4 each joined two groups:</Body>
          </div>
          <div style={{ opacity: prog(f, noneAt, 10, SOFT), marginTop: 6 }}>
            <Body size={30} color={C.mint}>
              no loop yet.
            </Body>
          </div>
          <div style={{ opacity: prog(f, closesAt, 10, SOFT), marginTop: 18 }}>
            <Body size={30}>
              Edge 5 closes <span style={{ color: C.amber }}>the only cycle</span>,
            </Body>
          </div>
          <div style={{ opacity: prog(f, otherAt, 10, SOFT), marginTop: 6 }}>
            <Body size={30}>so the other cycle edges came earlier.</Body>
          </div>
          <div style={{ opacity: prog(f, lastAt, 10, SOFT), marginTop: 22 }}>
            <Chip text="= THE ANSWER THE PROBLEM WANTS ✓" color={C.mint} solid size={26} />
          </div>
        </div>
      </Card>
      <Tag at={lastAt + 10} until={aOut} x={1080} y={700}>
        <Label size={22} color={C.muted}>
          EDGE 6 IS NEVER EVEN READ
        </Label>
      </Tag>

      {/* ---------------- b: claim 2, speed; union by size; cp2 ---------------- */}
      <Column x={170} y={262} w={560} at={bAt + 2} until={cAt - 4}>
        <Label size={24} color={C.red}>
          CLAIM 2 · SPEED
        </Label>
      </Column>
      <DagView
        at={bAt + 4}
        until={cAt - 4}
        pos={CHAINP}
        r={30}
        nodes={[
          { id: "c1", label: "1", at: bAt + 4 },
          { id: "c2", label: "2", at: bAt + 7 },
          { id: "c3", label: "3", at: bAt + 10 },
          { id: "cd", label: "⋮", at: bAt + 13 },
          { id: "c998", label: "998", at: bAt + 16, pill: { w: 82, h: 52 }, size: 28 },
          { id: "c999", label: "999", at: bAt + 19, pill: { w: 82, h: 52 }, size: 28 },
          { id: "c1000", label: "1000", at: bAt + 22, pill: { w: 96, h: 52 }, size: 28 },
        ]}
        edges={CHAIN_EDGES.map((e, i) => ({ ...e, at: bAt + 10 + i * 3 }))}
        edgeFx={[{ at: chainAt, until: cAt - 4, keys: CHAIN_EDGES.map((e) => ek(e.a, e.b)), color: C.red }]}
        pulses={[...flow(CHAIN_UP, costAt + 70, chainAt, C.amber, 34, 10, 5), ...flow(CHAIN_UP, chainAt + 6, cAt - 4, C.red, 34, 10, 5)]}
        cursor={[
          { at: costAt, id: "c1000" },
          { at: costAt + 8, id: "c999" },
          { at: costAt + 16, id: "c998" },
          { at: costAt + 26, id: "cd" },
          { at: costAt + 38, id: "c3" },
          { at: costAt + 46, id: "c2" },
          { at: costAt + 54, id: "c1" },
        ]}
        cursorUntil={chainAt + 8}
        cursorColor={C.amber}
      />
      <Count
        x={400}
        y={400}
        w={300}
        label="FIND(1000) · STEPS UP"
        at={costAt}
        until={cAt - 4}
        color={C.amber}
        size={52}
        states={[
          { at: costAt, v: "0" },
          { at: costAt + 8, v: "1" },
          { at: costAt + 16, v: "2" },
          { at: costAt + 26, v: "…" },
          { at: costAt + 38, v: String(P.chainDepth - 2) },
          { at: costAt + 46, v: String(P.chainDepth - 1) },
          { at: costAt + 54, v: String(P.chainDepth) },
        ]}
      />
      <Column x={400} y={330} w={420} at={costAt} until={cAt - 4}>
        <Body size={28} color={C.muted}>
          find: one step per level
        </Body>
        <div style={{ marginTop: 170, opacity: prog(f, chainAt + 10, 10, SOFT) }}>
          <Label size={22} color={C.red}>
            CARELESS LINKING: A CHAIN
          </Label>
        </div>
        <div style={{ marginTop: 10, opacity: prog(f, deepAt, 10, SOFT) }}>
          <Big size={76} color={C.red}>
            {P.chainDepth} LEVELS
          </Big>
        </div>
      </Column>
      <Column x={1000} y={262} w={800} at={sizeAt} until={cAt - 4}>
        <Label size={24} color={C.mint}>
          UNION BY SIZE · SMALLER UNDER BIGGER
        </Label>
      </Column>
      <DagView
        at={sizeAt + 2}
        until={cAt - 4}
        pos={[
          { at: -1e6, pos: BIG1 },
          { at: smallerAt + 8, pos: BIG2, dur: 24 },
        ]}
        r={34}
        nodes={[
          { id: "A", label: "", at: sizeAt + 2 },
          { id: "A1", label: "", at: sizeAt + 4 },
          { id: "A2", label: "", at: sizeAt + 6 },
          { id: "A3", label: "", at: sizeAt + 8 },
          { id: "b", label: "", at: sizeAt + 10 },
          { id: "x", label: VarX, at: sizeAt + 12 },
        ]}
        edges={[
          { a: "A1", b: "A", at: sizeAt + 8 },
          { a: "A2", b: "A", at: sizeAt + 10 },
          { a: "A3", b: "A", at: sizeAt + 12 },
          { a: "x", b: "b", at: sizeAt + 14 },
          { a: "b", b: "A", at: smallerAt + 20, color: C.mint, width: 5 },
        ]}
        nodeFx={[
          { at: sizeAt + 6, color: C.cyan, ids: ["A"], fill: 0.35 },
          { at: sizeAt + 12, until: smallerAt + 20, color: C.cyan, ids: ["b"], fill: 0.35 },
          { at: sayAt, color: C.amber, ids: ["x"], fill: 0.5 },
        ]}
        badges={[
          { id: "A", states: [{ at: sizeAt + 10, v: 4 }, { at: smallerAt + 22, v: 6 }] },
          { id: "b", states: [{ at: sizeAt + 14, v: 2 }, { at: smallerAt + 22, v: null }] },
        ]}
        rings={[{ id: "x", at: sayAt, until: cAt - 4, color: C.amber }]}
        notes={[
          { id: "x", at: sayAt + 4, until: cAt - 4, dx: 66, dy: -14, center: false, text: <Label size={24} color={C.amber}>+1 LEVEL</Label> },
          { id: "A", at: sizeAt + 12, until: smallerAt + 8, dy: -(34 + 44), text: <Label size={20} color={C.muted}>SIZE 4</Label> },
          { id: "b", at: sizeAt + 16, until: smallerAt + 8, dy: -(34 + 44), text: <Label size={20} color={C.muted}>SIZE 2</Label> },
        ]}
      />
      <Column x={1000} y={760} w={800} at={guarAt} until={cAt - 4}>
        <Big size={64} color={C.amber} style={{ scale: String(1 + 0.04 * pulse(f, 28)) }}>
          WHAT&apos;S GUARANTEED?
        </Big>
      </Column>

      {/* ---------------- c: the group at least doubles ---------------- */}
      {DPAN.map((p, k) => (
        <DagView
          key={k}
          at={panelAt[k]}
          until={cOut}
          pos={p.pos}
          r={26}
          fontSize={26}
          nodes={p.ids.map((id) => ({ id, label: id === "8" ? VarX : "", at: panelAt[k] }))}
          edges={p.edges.map(([a, b], i) => ({ a, b, at: panelAt[k] + 4 + i * 2, head: true }))}
          nodeFx={[{ at: panelAt[k], color: C.amber, ids: ["8"], fill: 0.55 }]}
          edgeFx={p.edges.length ? [{ at: panelAt[k] + 8, until: cOut, keys: xPath(p.edges, k), color: C.amber }] : []}
          pulses={p.edges.length ? flow(xPath(p.edges, k), panelAt[k] + 14 + k * 6, cOut, C.amber, 30 + 14 * k, 9 + 3 * k, 10) : []}
          head={13}
        />
      ))}
      {DPAN.map((p, k) => (
        <Tag key={`t${k}`} at={panelAt[k] + 6} until={cOut} x={p.cx} y={720} center>
          <div style={{ textAlign: "center" }}>
            <Mono size={26} color={C.amber}>
              depth {k}
            </Mono>
            <Mono size={26} color={C.text} style={{ marginTop: 4 }}>
              group {2 ** k}
            </Mono>
          </div>
        </Tag>
      ))}
      <Column x={170} y={262} w={1640} at={cAt + 2} until={cOut}>
        <Label size={24} color={C.amber}>
          x GOES ONE LEVEL DEEPER ⇒ x&apos;S GROUP AT LEAST DOUBLES
        </Label>
      </Column>
      <Column x={170} y={830} w={1640} at={nineAt} until={cOut}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 26 }}>
          <Mono size={32} color={C.text}>
            1 → 2 → 4 → … → 2⁹ = 512 ≤ 1,000 &lt; 1,024 = 2¹⁰
          </Mono>
          <span style={{ opacity: prog(f, soAt, 10, SOFT) }}>
            <Chip text={`DEPTH ≤ ${P.logDepth}`} color={C.mint} solid size={32} />
          </span>
        </div>
      </Column>

      {/* ---------------- d: path compression (halving) ---------------- */}
      <Column x={170} y={262} w={900} at={dAt + 2}>
        <Label size={24} color={C.cyan}>
          PATH COMPRESSION · HALVING
        </Label>
      </Column>
      <DagView
        at={dAt + 2}
        pos={[
          { at: -1e6, pos: PATH0 },
          { at: hopT[0] + 4, pos: PATH_H1 },
          { at: hopT[1] + 4, pos: PATH_H2 },
          { at: hopT[2] + 4, pos: PATH_H3, dur: 26 },
        ]}
        r={32}
        nodes={["0", "1", "2", "3", "4", "5", "6"].map((id, i) => ({ id, label: id === "0" ? "R" : id, at: dAt + 2 + i * 2 }))}
        edges={[
          { a: "1", b: "0", at: dAt + 6 },
          { a: "2", b: "1", at: dAt + 8, until: hopT[2] + 4 },
          { a: "3", b: "2", at: dAt + 10 },
          { a: "4", b: "3", at: dAt + 12, until: hopT[1] + 4 },
          { a: "5", b: "4", at: dAt + 14 },
          { a: "6", b: "5", at: dAt + 16, until: hopT[0] + 4 },
          { a: "6", b: "4", at: hopT[0] + 6, color: C.cyan, width: 5 },
          { a: "4", b: "2", at: hopT[1] + 6, color: C.cyan, width: 5 },
          { a: "2", b: "0", at: hopT[2] + 6, color: C.cyan, width: 5 },
        ]}
        nodeFx={[
          { at: walksAt, color: C.amber, ids: ["6"], fill: 0.5 },
          { at: hopT[0] + 6, color: C.cyan, ids: ["6"], fill: 0.4 },
          { at: hopT[1] + 6, color: C.cyan, ids: ["4"], fill: 0.4 },
          { at: hopT[2] + 6, color: C.cyan, ids: ["2"], fill: 0.4 },
        ]}
        cursor={[
          { at: walksAt, id: String(H[0][0]) },
          { at: hopT[0] + 8, id: String(H[1][0]) },
          { at: hopT[1] + 8, id: String(H[2][0]) },
          { at: hopT[2] + 8, id: "0" },
        ]}
        cursorUntil={bothAt}
        cursorColor={C.amber}
        notes={[{ id: "0", at: dAt + 6, dx: -112, dy: -14, center: false, text: <Label size={20} color={C.muted}>ROOT</Label> }]}
      />
      <Readout
        x={600}
        y={360}
        w={380}
        dur={8}
        dy={10}
        states={[
          { at: walksAt, text: <Mono size={26} color={C.amber}>find(6): depth 6</Mono> },
          { at: hopT[0], text: <Mono size={26} color={C.cyan}>6 → grandparent 4</Mono> },
          { at: hopT[1], text: <Mono size={26} color={C.cyan}>4 → grandparent 2</Mono> },
          { at: hopT[2], text: <Mono size={26} color={C.cyan}>2 → grandparent R</Mono> },
          { at: halvingAt + 10, text: <Mono size={26} color={C.mint}>depth 6 → {P.depthAfter} ✓</Mono> },
        ]}
      />
      <Column x={1000} y={300} w={800} at={bothAt}>
        <Label size={24} color={C.text}>
          UNION BY SIZE + PATH COMPRESSION
        </Label>
        <div style={{ marginTop: 18, opacity: prog(f, constAt, 10, SOFT) }}>
          <Big size={84} color={C.mint}>
            NEARLY CONSTANT
          </Big>
          <div style={{ marginTop: 8 }}>
            <Body size={28} color={C.muted}>
              per operation, on average: amortized O(α(n)), and α(n) ≤ 4 for any n you will ever store
            </Body>
          </div>
        </div>
      </Column>
      <LogBars
        x={1000}
        y={640}
        w={760}
        lo={3}
        hi={7}
        bars={[
          { at: thousandAt + 6, label: "UNION-FIND · 1,000 EDGES", v: P.ufSteps, color: C.mint, note: `≤ 2 × ${P.logDepth} × 1,000 = ${fmtK(P.ufSteps)} steps` },
          { at: notAt, label: "BRUTE FORCE", v: P.bruteBound, color: C.red, note: `${sci(P.bruteBound)} steps · ${P.ratio}× more` },
        ]}
      />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · TEMPLATE & KRUSKAL — dsu.py, counting groups, Kruskal (cp3)        *
 * ======================================================================= */
/** #547 example 1, re-solved with union-find: the table and its three cities */
const M547 = N.template.m547 as number[][];
const CITY: PosMap = { "0": [1300, 446], "1": [1440, 446], "2": [1570, 446] };
const NET: PosMap = { "0": [1130, 760], "1": [1290, 660], "2": [1290, 860], "3": [1520, 760] };
/** 1584 example 1 on a grid: x 0..7, y 0..10 */
const PX = (x: number) => 1120 + x * 80;
const PY = (y: number) => 890 - y * 52;
/** where each point's coordinates sit: left of A and B, right of C, D and E */
const NOTE_DX = [-118, -118, 36, 36, 36];
const LETTER = ["A", "B", "C", "D", "E"];

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  const L = TP.dsuLines;
  const KL = TP.krLines;
  /* a */
  const aAt = T.s.a;
  const findAt = T.word("a", "Find walks up, halving the path.");
  const unionAt = T.word("a", "Union hangs the smaller root under the bigger");
  const falseAt = T.word("a", "and returns False if they're already joined");
  const threeAt = T.word("a", "Redundant Connection is then three lines");
  const failsAt = T.word("a", "the first edge whose union fails");
  /* b */
  const bAt = T.s.b;
  const startAt = T.word("b", "start at n");
  const subAt = T.word("b", "subtract one for every union that succeeds");
  const provAt = T.word("b", "That's Number of Provinces");
  const netAt = T.word("b", "And a network needs one moved cable per extra group.");
  /* c */
  const cAt = T.s.c;
  const anyAt = T.word("c", "Any two points can be joined");
  const manAt = T.word("c", "at their Manhattan distance");
  const sortsAt = T.word("c", "Kruskal's algorithm sorts every edge");
  const cheapAt = T.word("c", "cheapest first");
  const keepsAt = T.word("c", "keeps an edge only if union joins two groups");
  const exactAt = T.word("c", "exactly n minus one of them");
  /* d, e */
  const dAt = T.s.d;
  const eAt = T.s.e;
  const tfAt = T.word("e", "Three, four, and four.");
  const sevensAt = T.word("e", "Then all three sevens would close a loop");
  const nineAt = T.word("e", "and nine reaches the last point.");
  const cheap4At = T.word("e", "The four cheapest edges give eighteen");
  const leaveAt = T.word("e", "but leave that point out.");
  const thouAt = T.word("e", "A thousand points make half a million edges");
  const sortAt = T.word("e", "the sort costs about ten million steps");
  const freeAt = T.word("e", "and each union is nearly free.");
  const C1319 = TP.c1319 as { n: number; cables: number[][]; unions: boolean[]; groups: number[] };
  const cabT = [startAt + 6, startAt + 22, subAt + 14];
  const PTS = TP.points as number[][];
  const KE = TP.edges as number[][]; // [cost, a, b], sorted
  const KR = TP.kr as { cost: number; a: number; b: number; took: boolean; total: number }[];
  const ppos: PosMap = Object.fromEntries(PTS.map(([x, y], i) => [LETTER[i], [PX(x), PY(y)] as [number, number]]));
  // Kruskal's run: the edge k is read at kt[k] (3, 4, 4, then the 7s, then 9)
  const kt = [tfAt, tfAt + 14, tfAt + 28, sevensAt, sevensAt + 12, sevensAt + 24, nineAt, nineAt + 30, nineAt + 38, nineAt + 46];
  const chipX = (k: number) => 130 + k * 84;
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5]} keys={[{ at: T.s.a, step: 6 }]} />
      {/* ---------------- a: dsu.py + redundant.py ---------------- */}
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.dsu.w}
        fontSize={N.widths.dsu.fs}
        title="dsu.py"
        code={TP.dsu}
        appearAt={aAt + 4}
        disappearAt={cAt - 4}
        accent={C.mint}
        keys={[
          { at: aAt + 4, reveal: 18 },
          { at: findAt, hl: [L.find[0], L.find[0] + 1, L.find[0] + 2, L.find[0] + 3, L.find[1]], color: C.cyan, tag: "FIND · HALVE THE PATH" },
          { at: unionAt, hl: [L.bigger[0], L.bigger[1], L.link[0], L.link[1]], color: C.mint, tag: "SMALLER UNDER BIGGER" },
          { at: falseAt, hl: [L.joined], color: C.amber, tag: "ALREADY JOINED → False" },
          { at: threeAt, hl: [L.union[0], L.union[0] + 1, L.joined, L.bigger[0], L.bigger[1], L.link[0], L.link[1], L.union[1]], color: C.mint, tag: "UNION" },
          { at: bAt, hl: [] },
        ]}
      />
      <CodeBlock
        x={1020}
        y={290}
        w={N.widths.use684.w}
        fontSize={N.widths.use684.fs}
        title="redundant.py"
        code={TP.use684}
        appearAt={aAt + 14}
        disappearAt={provAt - 8}
        accent={C.red}
        keys={[
          { at: aAt + 14, reveal: 5 },
          { at: threeAt, hl: [3, 4, 5], color: C.mint, tag: "THREE LINES" },
          { at: failsAt, hl: [4, 5], color: C.red, tag: "THE FIRST UNION THAT FAILS" },
        ]}
      />
      {/* ---------------- b: counting groups (547, 1319) ---------------- */}
      <Column x={1020} y={590} w={780} at={bAt + 2} until={cAt - 4}>
        <Label size={24} color={C.cyan}>
          GROUPS = n − SUCCESSFUL UNIONS
        </Label>
      </Column>
      <DagView
        at={startAt}
        until={cAt - 4}
        pos={NET}
        r={32}
        nodes={["0", "1", "2", "3"].map((id, i) => ({ id, at: startAt + i * 3 }))}
        edges={[
          ...C1319.cables.map(([a, b], k) => ({ a: String(a), b: String(b), at: cabT[k], head: false, width: 5, until: k === 2 ? netAt + 10 : undefined })),
          { a: "2", b: "3", at: netAt + 14, head: false, width: 5, color: C.mint, draw: 18 },
        ]}
        edgeFx={[
          { at: cabT[0] + 10, until: cabT[0] + 30, keys: [ek(0, 1)], color: C.mint, width: 7 },
          { at: cabT[1] + 10, until: cabT[1] + 30, keys: [ek(0, 2)], color: C.mint, width: 7 },
          { at: cabT[2] + 10, until: netAt + 10, keys: [ek(1, 2)], color: C.amber, width: 6 },
        ]}
        nodeFx={[
          { at: cabT[0] + 10, color: C.mint, ids: ["0", "1"], fill: 0.2 },
          { at: cabT[1] + 10, color: C.mint, ids: ["2"], fill: 0.2 },
          { at: netAt + 30, color: C.mint, ids: ["3"], fill: 0.2 },
        ]}
        pulses={[
          ...flow([ek(0, 1), ek(0, 2)], cabT[1] + 24, cAt - 4, C.mint, 30, 14, 10, 13),
          ...flow([ek(1, 2)], cabT[2] + 24, netAt + 4, C.amber, 30, 14, 0, 13),
          ...flow([ek(2, 3)], netAt + 36, cAt - 4, C.mint, 30, 14, 0, 13),
        ]}
        notes={[
          { id: "2", at: cabT[2] + 12, until: netAt + 10, dx: 44, dy: -100, center: false, text: <Label size={20} color={C.amber}>SPARE ✗</Label> },
          { id: "3", at: startAt + 12, until: netAt + 24, dy: 46, text: <Label size={20} color={C.muted}>ALONE</Label> },
        ]}
      />
      <Count x={1640} y={640} w={160} label="GROUPS" at={startAt} until={cAt - 4} color={C.cyan} states={[{ at: startAt, v: "4" }, { at: cabT[0] + 10, v: "3" }, { at: cabT[1] + 10, v: "2" }, { at: netAt + 30, v: "1" }]} size={60} />
      {/* #547 (E12) re-solved: 3 cities, 1 union that succeeds -> 2 provinces (compute_numbers checks it) */}
      <Tag at={provAt - 4} until={cAt - 4} x={1020} y={292}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Chip text="#547 · NUMBER OF PROVINCES" color={C.cyan} size={24} />
          <Label size={20} color={C.amber}>
            FROM E12
          </Label>
        </div>
      </Tag>
      {M547.map((row, i) =>
        row.map((v, j) => {
          const t = prog(f, provAt + 2 + (i * 3 + j) * 2, 10, SOFT);
          if (t <= 0) return null;
          const link = v === 1 && i !== j;
          const lit = link ? prog(f, provAt + 24, 10, SOFT) : 0;
          return (
            <div key={`m${i}${j}`} style={{ position: "absolute", left: 1030 + j * 60, top: 356 + i * 60, width: 54, height: 54, opacity: t * vis(f, provAt, cAt - 4, 1, 10), background: mixCss(C.panel2, alpha(C.mint, 0.25), lit), border: `2px solid ${mixCss(v ? alpha(C.text, 0.45) : C.line, C.mint, lit)}`, clipPath: cut(6), boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: 26, color: v ? C.text : C.dim }}>
              {v}
            </div>
          );
        }),
      )}
      <DagView
        at={provAt + 10}
        until={cAt - 4}
        pos={CITY}
        r={30}
        nodes={["0", "1", "2"].map((id, i) => ({ id, at: provAt + 10 + i * 3 }))}
        edges={[{ a: "0", b: "1", at: provAt + 28, head: false, width: 5, color: C.mint }]}
        pulses={flow([ek(0, 1)], provAt + 44, cAt - 4, C.mint, 28, 14, 0, 13)}
        nodeFx={[{ at: provAt + 32, color: C.mint, ids: ["0", "1"], fill: 0.3 }, { at: provAt + 32, color: C.cyan, ids: ["2"], fill: 0.25 }]}
      />
      <Count x={1640} y={356} w={160} label="PROVINCES" at={provAt + 10} until={cAt - 4} color={C.cyan} states={[{ at: provAt + 10, v: String(M547.length) }, { at: provAt + 32, v: String(N.template.provinces547) }]} size={60} />
      <Tag at={netAt + 4} until={cAt - 4} x={1020} y={900}>
        <Label size={22} color={C.mint}>
          #1319: MOVES = GROUPS − 1 = {C1319.groups[2] - 1} ✓ (WITH ≥ n − 1 CABLES)
        </Label>
      </Tag>

      {/* ---------------- c: Kruskal ---------------- */}
      <ProblemTag id={1584} x={1060} y={262} at={cAt + 2} />
      <CodeBlock
        x={120}
        y={262}
        w={N.widths.kruskal.w}
        fontSize={N.widths.kruskal.fs}
        title="kruskal.py"
        code={TP.kruskal}
        appearAt={cAt + 6}
        accent={C.mint}
        keys={[
          { at: cAt + 6, reveal: 10 },
          { at: manAt, hl: [3], color: C.amber, tag: "MANHATTAN DISTANCE" },
          { at: sortsAt, hl: [KL.sort[0], KL.sort[0] + 1, KL.sort[1]], color: C.cyan, tag: "SORT EVERY EDGE" },
          { at: cheapAt, hl: [KL.loop], color: C.cyan, tag: "IN SORTED ORDER" },
          { at: keepsAt, hl: [KL.union[0], KL.union[1]], color: C.mint, tag: "ONLY IF IT JOINS TWO GROUPS" },
          { at: exactAt, hl: [KL.union[0]], color: C.mint, tag: "n − 1 OF THEM" },
          { at: tfAt, hl: [KL.loop, KL.union[0], KL.union[1]], color: C.mint, tag: "RUN" },
        ]}
      />
      {/* the sorted edges as a strip of chips: cost on top, the pair below */}
      {KE.map(([c, a, b], k) => {
        const t = prog(f, sortsAt + 6 + k * 3, 10, SOFT);
        if (t <= 0) return null;
        const s = KR[k];
        const read = k <= 6 ? prog(f, kt[k], 8, SOFT) : 0;
        const col = k > 6 ? C.line : s.took ? C.mint : C.red;
        const struck = k <= 6 && !s.took ? prog(f, kt[k] + 4, 10, EASE_IN_OUT) : 0;
        const ghost = k < 4 ? prog(f, cheap4At, 10, SOFT) * (1 - prog(f, thouAt, 10, EASE_IN_OUT)) : 0;
        return (
          <div key={k} style={{ position: "absolute", left: chipX(k), top: 720, width: 72, height: 96, opacity: t, translate: `0px ${(1 - t) * 14}px` }}>
            <div style={{ position: "absolute", inset: 0, background: mixCss(C.panel2, alpha(col, 0.18), read), border: `3px solid ${mixCss(C.line, col, read)}`, clipPath: cut(8), boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: 0, width: 72, top: 10, textAlign: "center", fontFamily: FONT.display, fontSize: 42, lineHeight: 1, color: C.text }}>{c}</div>
            <div style={{ position: "absolute", left: 0, width: 72, top: 60, textAlign: "center", ...MONO, fontSize: 20, color: C.muted }}>{`${LETTER[b]}${LETTER[a]}`}</div>
            {struck > 0 ? <div style={{ position: "absolute", left: 8, top: 44, height: 5, width: 56 * struck, background: C.red, rotate: "-20deg" }} /> : null}
            {ghost > 0 ? <div style={{ position: "absolute", left: -4, top: -4, width: 80, height: 104, border: `3px dashed ${alpha(C.amber, ghost)}`, boxSizing: "border-box" }} /> : null}
          </div>
        );
      })}
      <Tag at={sortsAt + 30} until={eAt} x={130} y={836}>
        <Label size={22} color={C.muted}>
          ALL 10 PAIRS, SORTED BY COST
        </Label>
      </Tag>
      <Tag at={cheap4At + 4} until={thouAt} x={130} y={836}>
        <Label size={22} color={C.amber}>
          THE 4 CHEAPEST: 3 + 4 + 4 + 7 = {TP.cheap4}, BUT C IS LEFT OUT ✗
        </Label>
      </Tag>
      <DagView
        at={anyAt}
        until={thouAt}
        pos={ppos}
        r={26}
        fontSize={28}
        nodes={LETTER.map((id, i) => ({ id, at: anyAt + i * 3 }))}
        edges={[
          // every candidate pair, dashed and faint
          ...KE.map(([, a, b], k) => ({ a: LETTER[b], b: LETTER[a], at: anyAt + 12 + k * 2, head: false, width: 3, dashed: true, color: alpha(C.text, 0.32) })),
          // Kruskal's run: a kept edge draws solid mint and stays; a skipped one flashes red and fades
          ...KR.slice(0, 7).map((s, k) => ({
            a: LETTER[s.a],
            b: LETTER[s.b],
            at: kt[k],
            until: s.took ? thouAt : kt[k] + 22,
            head: false,
            width: 6,
            draw: 12,
            color: s.took ? C.mint : C.red,
            label: <Mono size={22} color={s.took ? C.mint : C.red} style={{ background: alpha(C.bg, 0.9), padding: "1px 6px" }}>{s.cost}</Mono>,
            labelAt: kt[k] + 6,
          })),
          // the four cheapest edges would take the 7 from A to D: amber, while C is left out
          { a: "D", b: "A", at: cheap4At + 2, until: thouAt, head: false, width: 5, color: C.amber, draw: 14 },
        ]}
        edgeFx={[{ at: manAt, until: sortsAt, keys: [ek("A", "C")], color: C.amber, width: 5 }]}
        nodeFx={[
          { at: kt[0], color: C.mint, ids: ["B", "D"], fill: 0.35 },
          { at: kt[1], color: C.mint, ids: ["A"], fill: 0.35 },
          { at: kt[2], color: C.mint, ids: ["E"], fill: 0.35 },
          { at: kt[6], color: C.mint, ids: ["C"], fill: 0.35 },
          { at: leaveAt, until: thouAt, color: C.red, ids: ["C"], fill: 0.45 },
        ]}
        rings={[{ id: "C", at: leaveAt, until: thouAt, color: C.red }]}
        notes={LETTER.map((id, i) => ({ id, at: anyAt + 6 + i * 3, dx: NOTE_DX[i], dy: -14, center: false, text: <Mono size={20} color={C.muted} style={{ background: alpha(C.bg, 0.88), padding: "1px 4px" }}>{`(${PTS[i][0]}, ${PTS[i][1]})`}</Mono> }))}
      />
      <Tag at={manAt + 4} until={sortsAt} x={PX(0.2)} y={PY(6.2)}>
        <Mono size={22} color={C.amber} style={{ background: alpha(C.bg, 0.88), padding: "2px 6px" }}>
          |3 − 0| + |10 − 0| = 13
        </Mono>
      </Tag>
      <Column x={1500} y={388} w={300} at={dAt + 2} until={thouAt}>
        <Morph
          dy={12}
          style={{ height: 120 }}
          states={[
            { at: -1e6, text: <Big size={92} color={C.amber} style={{ scale: String(1 + 0.04 * pulse(f, 28)) }}>? TOTAL</Big> },
            { at: eAt + 2, text: <Big size={92} color={C.mint}>{`${TP.mst} ✓`}</Big> },
          ]}
        />
      </Column>
      <Count x={1500} y={528} w={300} label="RUNNING TOTAL" at={tfAt} until={thouAt} color={C.mint} states={[{ at: tfAt, v: "3" }, { at: kt[1], v: "7" }, { at: kt[2], v: "11" }, { at: kt[6], v: String(TP.mst) }]} size={56} />
      <Readout
        x={1060}
        y={940}
        w={740}
        until={thouAt}
        dur={8}
        dy={8}
        states={[
          { at: sevensAt, text: <Label size={22} color={C.red}>7: SAME ROOT → SKIP (IT WOULD CLOSE A LOOP)</Label> },
          { at: nineAt, text: <Label size={22} color={C.mint}>9 REACHES C · 4 EDGES = n − 1 ✓</Label> },
        ]}
      />
      <Card x={1060} y={330} w={740} h={440} at={thouAt} title="1,000 POINTS" color={alpha(C.mint, 0.5)}>
        <div style={{ position: "absolute", left: 26, top: 70, ...MONO, fontSize: 30, color: C.text }}>
          {fmtK(TP.e1000)} edges
        </div>
        <div style={{ position: "absolute", left: 26, top: 130, ...MONO, fontSize: 28, color: C.cyan, opacity: prog(f, sortAt, 10, SOFT) }}>
          sort: E·log₂E ≈ {sci(TP.sortSteps)} steps
        </div>
        <div style={{ position: "absolute", left: 26, top: 290, ...MONO, fontSize: 28, color: C.mint, opacity: prog(f, freeAt, 10, SOFT) }}>
          unions: a few steps each ✓
        </div>
        <div style={{ position: "absolute", left: 26, right: 26, top: 346, opacity: prog(f, freeAt + 16, 10, SOFT) }}>
          <Body size={26} color={C.muted}>
            A search per edge instead: up to {sci(TP.searchSteps)} steps (one far-away point forces almost every edge to be checked).
          </Body>
        </div>
      </Card>
      <SortStrip x={1086} y={516} w={688} h={70} at={thouAt + 16} round={7} />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · STRESS TEST — a draft that hangs the node, not its root             *
 * ======================================================================= */
const TRI: PosMap = { "1": [1090, 640], "2": [1330, 640], "3": [1210, 830] };
const DF0: PosMap = { "1": [1520, 620], "2": [1720, 620], "3": [1620, 800] };
const DF1: PosMap = { "1": [1520, 620], "2": [1720, 620], "3": [1520, 800] };
const DF2: PosMap = { "1": [1520, 620], "2": [1720, 620], "3": [1720, 800] };
/** the fix on the same input: 3 under 1, then 1 (3's root) under 2 */
const DFX: PosMap = { "2": [1720, 600], "1": [1580, 710], "3": [1580, 820] };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const ST = N.stress;
  const FI = ST.first as { test: number; n: number; edges: number[][]; draft: null; brute: number[] };
  const DL = ST.draftLines;
  const SL = ST.stressLines;
  /* a */
  const draftAt = T.word("a", "Here's a first draft.");
  const eachAt = T.word("a", "For each new edge");
  const hangsAt = T.word("a", "it hangs the second node under the first");
  const notRootAt = T.word("a", "the node itself, not its root");
  const passesAt = T.word("a", "It passes both LeetCode examples.");
  /* b */
  const testAt = T.word("b", "Test it against the brute force");
  const tinyAt = T.word("b", "on tiny random graphs");
  const sizesAt = T.word("b", "three to eight nodes");
  const hundredAt = T.word("b", "a hundred per size, smallest first.");
  /* c */
  const cAt = T.s.c;
  const edgesAt = T.word("c", "Edges one-three, two-three, then one-two.");
  const noneAt = T.word("c", "The draft finds no redundant edge at all.");
  const bruteAt = T.word("c", "The brute force says one-two.");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const dAt = T.s.d;
  const cutAt = T.word("d", "so node one was cut off from its group");
  const mustAt = T.word("d", "Union must link roots, never nodes.");
  const instAt = T.word("d", "Link the two roots instead");
  const allAt = T.word("d", "and all six hundred tests pass");
  /* e */
  const eAt = T.s.e;
  const bothAt = T.word("e", "Both examples passed only because");
  const triT = [edgesAt + 4, edgesAt + 18, edgesAt + 32];
  // the draft's forest in d: [1, 3] hangs 3 under 1, [2, 3] re-points 3 under 2, [1, 2] finds roots 1 and 2
  const h1 = dAt + 2;
  const h2 = dAt + 22;
  const fixT = instAt + 4;
  const termRows: TRow[] = [
    { at: cAt + 4, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>test 1 · 3 nodes <span style={{ color: C.mint }}>✓</span></span> },
    { at: cAt + 18, node: <span style={{ ...MONO, fontSize: 24, color: C.red }}>test {FI.test} · {JSON.stringify(FI.edges).replace(/,/g, ", ")}</span> },
    { at: noneAt, node: <span style={{ ...MONO, fontSize: 24, color: C.text }}>draft None <span style={{ color: C.red, opacity: prog(f, bruteAt, 8, SOFT) }}>≠ brute force [1, 2] ✗</span></span> },
    { at: allAt, node: <span style={{ ...MONO, fontSize: 24, color: C.mint }}>fixed: all {ST.total} tests pass ✓</span> },
  ];
  const per = ST.perSize as { n: number; bad: number }[];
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
        accent={C.amber}
        keys={[
          { at: draftAt, reveal: 12 },
          { at: eachAt, hl: [9], color: C.amber, tag: "FOR EACH NEW EDGE" },
          { at: hangsAt, hl: [DL.hang], color: C.amber, tag: "HANG b UNDER a" },
          { at: passesAt, hl: [9, DL.same[0], DL.same[1], DL.hang], color: C.mint, tag: "BOTH EXAMPLES ✓" },
          { at: testAt, hl: [] },
          { at: dAt, hl: [DL.hang], color: C.red, tag: "THE NODE, NOT ITS ROOT ✗" },
          { at: mustAt, hl: [DL.hang], color: C.mint, tag: "LINK THE ROOTS" },
          { at: allAt, hl: [DL.hang], color: C.mint, tag: `${ST.total} / ${ST.total} ✓` },
        ]}
        marks={[{ line: DL.hang, text: "parent[b]", color: C.red, from: notRootAt, to: passesAt, label: "THE NODE ITSELF" }]}
        edits={[{ line: DL.hang, text: ST.fixLine, at: mustAt + 6 }]}
      />
      <Column x={1020} y={300} w={780} at={eachAt} until={testAt}>
        <Label size={22}>THE LEETCODE EXAMPLES</Label>
        <Mono size={24} color={C.text} style={{ marginTop: 16 }}>
          [[1, 2], [1, 3], [2, 3]] → [2, 3] <span style={{ color: C.mint, opacity: prog(f, passesAt, 10, SOFT) }}>✓</span>
        </Mono>
        <Mono size={24} color={C.text} style={{ marginTop: 12 }}>
          [[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]] → [1, 4] <span style={{ color: C.mint, opacity: prog(f, passesAt + 8, 10, SOFT) }}>✓</span>
        </Mono>
        <div style={{ marginTop: 26, opacity: prog(f, passesAt + 14, 10, SOFT) }}>
          <Chip text="BOTH PASS ✓" color={C.mint} size={26} />
        </div>
      </Column>

      {/* ---------------- b: the harness ---------------- */}
      <CodeBlock
        x={1000}
        y={262}
        w={N.widths.stress.w}
        fontSize={N.widths.stress.fs}
        title="stress.py"
        code={ST.stressCode}
        appearAt={testAt}
        disappearAt={cAt - 4}
        keys={[
          { at: testAt, reveal: 19 },
          { at: tinyAt, hl: Array.from({ length: SL.gen[1] }, (_, i) => i + 1), color: C.amber, tag: "A TREE + ONE EXTRA EDGE" },
          { at: sizesAt, hl: [SL.sizes], color: C.mint, tag: "3 TO 8 NODES, SMALL FIRST" },
          { at: hundredAt, hl: [SL.hundred, SL.hundred + 1, SL.hundred + 2, SL.oracle], color: C.mint, tag: "100 PER SIZE · THE ORACLE" },
        ]}
      />
      <Terminal x={1000} y={262} w={800} h={200} title="RUN · stress(find_redundant_connection)" at={cAt} until={eAt - 4} rows={termRows} lineH={34} />
      {/* a red scan keeps passing over the failing test's row until the input is drawn */}
      {f >= cAt + 20 && f < edgesAt + 50
        ? (() => {
            const per = 36;
            const sw = ((f - (cAt + 20)) % per) / per;
            const o = prog(f, cAt + 20, 8, SOFT) * (1 - prog(f, edgesAt + 36, 12, EASE_IN_OUT));
            return (
              <div style={{ position: "absolute", left: 1022, top: 352, width: 756, height: 34, overflow: "hidden", opacity: o }}>
                <div style={{ position: "absolute", top: 0, left: -180 + 936 * sw, width: 180, height: 34, background: `linear-gradient(90deg, transparent, ${alpha(C.red, 0.5)}, transparent)` }} />
              </div>
            );
          })()
        : null}

      {/* ---------------- c, d: the triangle and the draft's forest ---------------- */}
      <Column x={1000} y={500} w={360} at={edgesAt - 2} until={eAt - 4}>
        <Label size={22}>TEST {FI.test} · THE INPUT</Label>
      </Column>
      <DagView
        at={edgesAt}
        until={eAt - 4}
        pos={TRI}
        r={R}
        nodes={["1", "2", "3"].map((id, i) => ({ id, at: edgesAt + i * 2 }))}
        edges={FI.edges.map(([a, b], i) => ({ a: String(a), b: String(b), at: triT[i], head: false, width: 5, label: orderLabel(i, C.amber), labelAt: triT[i] + 6 }))}
        edgeFx={[{ at: bruteAt + 12, until: eAt - 4, keys: [ek(1, 2)], color: C.mint, width: 6 }]}
        dims={[{ at: bruteAt, until: bruteAt + 14, keys: [ek(1, 2)], amount: 0.85 }]}
        pulses={FI.edges.flatMap(([a, b], i) => flow([ek(a, b)], triT[i] + 14, eAt - 4, C.amber, 36, 16, 0, 13))}
        cursor={FI.edges.flatMap(([a, b], i) => [
          { at: noneAt + i * 16, id: String(a) },
          { at: noneAt + i * 16 + 8, id: String(b) },
        ])}
        cursorUntil={noneAt + 54}
        cursorColor={C.amber}
      />
      <Readout
        x={1000}
        y={900}
        w={420}
        until={eAt - 4}
        dur={8}
        dy={8}
        states={[
          { at: noneAt, text: <Label size={22} color={C.red}>DRAFT: NO REDUNDANT EDGE ✗</Label> },
          { at: bruteAt, text: <Label size={22} color={C.mint}>BRUTE FORCE: [1, 2] ✓</Label> },
        ]}
      />
      <Column x={1640} y={520} w={160} at={wrongAt} until={dAt}>
        <Big size={110} color={C.amber} style={{ scale: String(1 + 0.06 * pulse(f, 26)) }}>
          ?
        </Big>
      </Column>
      <Column x={1440} y={500} w={380} at={dAt} until={eAt - 4}>
        <Morph
          dy={8}
          states={[
            { at: -1e6, text: <Label size={22}>THE DRAFT&apos;S PARENTS</Label> },
            { at: fixT, text: <Label size={22} color={C.mint}>THE FIX&apos;S PARENTS</Label> },
          ]}
        />
      </Column>
      <DagView
        at={dAt}
        until={eAt - 4}
        pos={[
          { at: -1e6, pos: DF0 },
          { at: h1, pos: DF1 },
          { at: h2, pos: DF2, dur: 22 },
          { at: fixT, pos: DFX, dur: 22 },
        ]}
        r={R}
        nodes={["1", "2", "3"].map((id) => ({ id, at: dAt }))}
        edges={[
          { a: "3", b: "1", at: h1 + 4, until: h2 },
          { a: "3", b: "2", at: h2 + 8, color: C.red, width: 5, until: fixT },
          // the fix (compute_numbers: fixedTrace): [1, 3] hangs 3 under 1; [2, 3] hangs 3's root 1 under 2
          { a: "3", b: "1", at: fixT + 10, color: C.mint, width: 5 },
          { a: "1", b: "2", at: fixT + 26, color: C.mint, width: 5 },
        ]}
        nodeFx={[
          { at: cutAt, until: fixT, color: C.amber, ids: ["1"], fill: 0.45 },
          { at: cutAt + 30, until: fixT, color: C.red, ids: ["2"], fill: 0.3 },
          { at: fixT + 30, color: C.mint, ids: ["2"], fill: 0.45 },
          { at: fixT + 30, color: C.mint, ids: ["1", "3"], fill: 0.2 },
        ]}
        rings={[
          { id: "1", at: cutAt, until: fixT, color: C.amber },
          { id: "2", at: fixT + 32, color: C.mint },
        ]}
        notes={[
          { id: "3", at: h2 + 10, until: fixT, dy: R + 14, text: <Label size={20} color={C.red}>RE-POINTED</Label> },
          { id: "1", at: cutAt + 4, until: fixT, dy: R + 14, text: <Label size={20} color={C.amber}>CUT OFF</Label> },
        ]}
      />
      <Readout
        x={1440}
        y={900}
        w={370}
        until={eAt - 4}
        dur={8}
        dy={8}
        states={[
          { at: cutAt + 30, text: <Label size={22} color={C.red}>ROOTS 1 ≠ 2: MISSED ✗</Label> },
          { at: fixT + 34, text: <Label size={22} color={C.mint}>FIXED: ROOT 2 → [1, 2] ✓</Label> },
        ]}
      />

      {/* ---------------- e: three nodes were enough ---------------- */}
      <Column x={120} y={800} w={860} at={eAt + 2}>
        <Chip text={`FIRST FAILURE · TEST ${FI.test} OF ${ST.total} · ${FI.n} NODES`} color={C.red} solid size={26} />
        <div style={{ marginTop: 18, opacity: prog(f, bothAt, 10, SOFT) }}>
          <Label size={22} color={C.mint}>
            BOTH EXAMPLES ONLY EVER HUNG NODES THAT WERE STILL ROOTS
          </Label>
        </div>
      </Column>
      <Column x={1020} y={300} w={780} at={eAt + 4}>
        <Label size={22}>DRAFT MISMATCHES PER 100 TESTS</Label>
      </Column>
      {per.map((p, k) => {
        const t = prog(f, eAt + 8 + k * 4, 16, EASE_IN_OUT);
        if (t <= 0) return null;
        return (
          <div key={p.n} style={{ position: "absolute", left: 1020, top: 350 + k * 64, width: 780, height: 54, opacity: Math.min(1, t * 1.5) }}>
            <div style={{ position: "absolute", left: 0, top: 10, ...MONO, fontSize: 24, color: C.muted }}>{p.n} nodes</div>
            <div style={{ position: "absolute", left: 150, top: 8, height: 34, width: 5.2 * p.bad * t, background: `linear-gradient(90deg, ${alpha(C.red, 0.4)}, ${C.red})`, clipPath: cut(5) }} />
            <div style={{ position: "absolute", left: 160 + 5.2 * p.bad, top: 10, ...MONO, fontSize: 24, color: C.text, opacity: prog(f, eAt + 18 + k * 4, 8, SOFT) }}>{p.bad}</div>
          </div>
        );
      })}
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 08 · YOUR TURN — pattern card, matches, next episode                     *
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
        ruleAts={[T.word("b", "Constraints first"), T.word("b", "Find walks up to the root."), T.word("b", "Union hangs the smaller root under the bigger."), T.word("b", "A shared root means already connected."), T.word("b", "And stress test, smallest first.")]}
      />
      <TemplateHighlight
        until={matchAt}
        fs={N.outro.tplFs}
        keys={[
          { at: T.word("b", "Find walks up to the root."), from: 1, to: 5 },
          { at: T.word("b", "Union hangs the smaller root under the bigger."), from: 9, to: 12 },
          { at: T.word("b", "A shared root means already connected."), from: 8, to: 8 },
        ]}
        out={T.word("b", "And stress test, smallest first.")}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={318}
        lit={{ 547: T.word("c", "Number of Provinces"), 947: T.word("c", "Most Stones Removed") }}
        tags={{ 547: { text: "FROM E12", color: C.amber }, 684: { text: "IN THIS VIDEO", color: C.mint }, 947: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E15" title="The Weighted Road" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E15 · THE WEIGHTED ROAD</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP14_SCENES = {
  open: Open,
  small: Small,
  uf: Uf,
  prove: Prove,
  template: Template,
  stress: Stress,
  outro: Outro,
};
