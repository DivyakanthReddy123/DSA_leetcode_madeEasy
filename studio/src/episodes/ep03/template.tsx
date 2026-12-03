import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, frameSeed, mixCss, prog, pulse, rand } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock, CodeKey } from "../../components/CodeBlock";
import { layoutTree, subsetsTree } from "../../components/Tree";
import { Chip } from "../../components/Frame";
import { makeCue } from "./cues";
import { Caps, cursorAt, DTree, pathTo, subtree, win } from "./kit";

export const SUBSETS_CODE = `def subsets(nums):
    res, path = [], []
    def dfs(i):
        if i == len(nums):
            res.append(path[:])  # copy
            return
        path.append(nums[i])  # choose
        dfs(i + 1)            # explore
        path.pop()            # unchoose
        dfs(i + 1)            # skip it
    dfs(0)
    return res`;
const LINE5_BUG = "            res.append(path)     # bug!";
const LINE5_OK = "            res.append(path[:])  # copy";

const SPEC = subsetsTree([1, 2, 3]);
const L = layoutTree(SPEC, { x: 960, y: 270, w: 790, h: 230 });
const LABEL = (id: string) => L.byId[id].label;

/* layout of the PATH / RES panels */
const PX = 920; // path cells x
const PY = 650; // path cells y
const CELL = 84;
const PITCH = 96;
const RX = 1420; // res list x
const RY = 640; // first res row y
const RH = 38;
const RP = 42;
const RW = 300;

type PEv = { at: number; op: "push"; v: number } | { at: number; op: "pop" };
type Item = { v: number; inAt: number; outAt?: number; idx: number };
const runPath = (evs: PEv[], f: number) => {
  const items: Item[] = [];
  const live: Item[] = [];
  for (const ev of evs) {
    if (ev.at > f) break;
    if (ev.op === "push") {
      const it: Item = { v: ev.v, inAt: ev.at, idx: live.length };
      items.push(it);
      live.push(it);
    } else {
      const it = live.pop();
      if (it) it.outAt = ev.at;
    }
  }
  return { items, live };
};
const fmt = (vals: number[]) => `[${vals.join(", ")}]`;

/* ----------------------------------------------------------------------- */
const PathView: React.FC<{ f: number; evs: PEv[]; appearAt: number; frameO: number; empty: { at: number; until: number } }> = ({
  f,
  evs,
  appearAt,
  frameO,
  empty,
}) => {
  const o = prog(f, appearAt, 12);
  if (o <= 0) return null;
  const { items } = runPath(evs, f);
  let count = 0;
  const cells = items.map((it) => {
    const tin = prog(f, it.inAt, 8);
    const tout = it.outAt !== undefined ? prog(f, it.outAt, 9) : 0;
    count += tin * (1 - tout);
    return { it, tin, tout };
  });
  const rightX = PX + count * PITCH - (count > 0 ? PITCH - CELL : 0) + 10;
  const emptyT = win(f, empty.at, empty.until, 10, 10);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o }}>
      <Caps x={PX - 4} y={PY - 50} size={26} color={C.muted} ls={4}>
        <span style={{ fontFamily: FONT.mono, fontWeight: 500, letterSpacing: 0, fontSize: 28 }}>path</span>
        <span style={{ marginLeft: 14 }}>· THE CHOICES SO FAR</span>
      </Caps>
      {/* "one list object" frame (bug section) */}
      {frameO > 0 ? (
        <div
          style={{
            position: "absolute",
            left: PX - 22,
            top: PY - 12,
            width: 3 * PITCH + 30,
            height: CELL + 24,
            border: `3px dashed ${C.amber}`,
            opacity: frameO,
            boxSizing: "border-box",
          }}
        />
      ) : null}
      {/* brackets */}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={`M ${PX - 4} ${PY + 4} L ${PX - 12} ${PY + 4} L ${PX - 12} ${PY + CELL - 4} L ${PX - 4} ${PY + CELL - 4}`} fill="none" stroke={C.muted} strokeWidth={4} />
        <path
          d={`M ${rightX - 8} ${PY + 4} L ${rightX} ${PY + 4} L ${rightX} ${PY + CELL - 4} L ${rightX - 8} ${PY + CELL - 4}`}
          fill="none"
          stroke={C.muted}
          strokeWidth={4}
        />
      </svg>
      {cells.map(({ it, tin, tout }, k) => {
        if (tout >= 1) return null;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: PX + it.idx * PITCH,
              top: PY - (1 - tin) * 34 - tout * 14,
              width: CELL,
              height: CELL,
              opacity: tin * (1 - tout),
              background: tout > 0 ? alpha(C.red, 0.25) : alpha(C.amber, 0.12 + 0.2 * (1 - prog(f, it.inAt + 4, 14))),
              border: `3px solid ${tout > 0 ? C.red : C.amber}`,
              clipPath: cut(10),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              paddingTop: 6,
              fontFamily: FONT.display,
              fontSize: 54,
              color: C.text,
            }}
          >
            {it.v}
          </div>
        );
      })}
      {emptyT > 0 ? (
        <Caps x={PX + 40} y={PY + 22} size={30} color={C.red} o={emptyT} ls={5}>
          EMPTY
        </Caps>
      ) : null}
    </div>
  );
};

/* ----------------------------------------------------------------------- */
type ResEntry = { at: number; text: string };
const ResView: React.FC<{
  f: number;
  appearAt: number;
  entries: ResEntry[];
  clearAt: number;
  refs: number[]; // frames at which a reference entry is appended (bug replay)
  liveText: string; // what every reference currently "shows"
  fixAt: number;
  fixed: string[];
  glitchAt: number;
}> = ({ f, appearAt, entries, clearAt, refs, liveText, fixAt, fixed, glitchAt }) => {
  const o = prog(f, appearAt, 12);
  if (o <= 0) return null;
  const clearT = prog(f, clearAt, 10);
  const fixT = prog(f, fixAt, 12);
  const glitch = f >= glitchAt && f < fixAt ? 1 : 0;
  const wireO = (1 - fixT) * (f >= refs[0] ? 1 : 0);
  const anchorX = PX - 22 + 3 * PITCH + 30;
  const anchorY = PY + CELL / 2;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o }}>
      <Caps x={RX} y={RY - 46} size={26} color={C.muted} ls={4}>
        <span style={{ fontFamily: FONT.mono, fontWeight: 500, letterSpacing: 0, fontSize: 28 }}>res</span>
        <span style={{ marginLeft: 14 }}>· SAVED SUBSETS</span>
      </Caps>
      {/* wires: every saved entry is a reference to the SAME path list */}
      {wireO > 0 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: wireO }}>
          {refs.map((at, k) => {
            if (f < at) return null;
            const t = prog(f, at, 10);
            const x2 = RX - 6;
            const y2 = RY + k * RP + RH / 2;
            const d = `M ${anchorX} ${anchorY} C ${anchorX + 70} ${anchorY}, ${x2 - 80} ${y2}, ${x2} ${y2}`;
            const wl = Math.hypot(x2 - anchorX, y2 - anchorY) * 1.25 + 30;
            return (
              <g key={k}>
                <path d={d} fill="none" stroke={C.red} strokeWidth={3} strokeDasharray={wl} strokeDashoffset={wl * (1 - t)} opacity={0.85} />
                <circle cx={x2} cy={y2} r={5} fill={C.red} opacity={t} />
              </g>
            );
          })}
          <circle cx={anchorX} cy={anchorY} r={7} fill={C.red} />
        </svg>
      ) : null}
      {/* normal entries (snapshots) */}
      {entries.map((e, k) => {
        if (f < e.at) return null;
        const t = prog(f, e.at, 10);
        const vis = t * (1 - clearT);
        if (vis <= 0) return null;
        return (
          <div
            key={`e${k}`}
            style={{
              position: "absolute",
              left: RX,
              top: RY + k * RP - (1 - t) * 20,
              width: RW,
              height: RH,
              opacity: vis,
              background: alpha(C.mint, 0.1 + 0.25 * (1 - prog(f, e.at + 4, 16))),
              border: `2px solid ${C.mint}`,
              clipPath: cut(8),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              paddingLeft: 16,
              fontFamily: FONT.mono,
              fontSize: 25,
              color: C.text,
              whiteSpace: "nowrap",
            }}
          >
            {e.text}
          </div>
        );
      })}
      {/* reference entries (bug replay) → repaired into snapshots */}
      {refs.map((at, k) => {
        if (f < at) return null;
        const t = prog(f, at, 10);
        const jitter = glitch ? (rand(frameSeed(f) * 7 + k) - 0.5) * 12 : 0;
        // repaired entries: colour eases red → mint and the live text cross-fades into the snapshot
        const col = mixCss(C.red, C.mint, fixT);
        return (
          <div
            key={`r${k}`}
            style={{
              position: "absolute",
              left: RX + jitter,
              top: RY + k * RP - (1 - t) * 20,
              width: RW,
              height: RH,
              opacity: t,
              background: alpha(col, 0.1),
              border: `2px solid ${col}`,
              clipPath: cut(8),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              paddingLeft: 16,
              fontFamily: FONT.mono,
              fontSize: 25,
              color: C.text,
              whiteSpace: "nowrap",
              textShadow: glitch ? `${-jitter * 0.6}px 0 ${alpha(C.cyan, 0.8)}, ${jitter * 0.6}px 0 ${alpha(C.red, 0.8)}` : undefined,
            }}
          >
            <span style={{ display: "grid" }}>
              {fixT < 1 ? <span style={{ gridArea: "1 / 1", opacity: 1 - fixT }}>{liveText}</span> : null}
              {fixT > 0 ? <span style={{ gridArea: "1 / 1", opacity: fixT }}>{fixed[k]}</span> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 *  Scene                                                                   *
 * ======================================================================= */
type Step = { at: number; cur?: string; push?: number; pop?: boolean; save?: string };

export const TemplateScene: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const cue = makeCue(T, "template");
  const f = T.frame;

  // ---------------- beats c–f: the root call, in slow motion ----------------
  const chooseAt = cue("c", "choose") - 2;
  const appendAt = cue("c", "Append the number");
  const exploreAt = cue("d", "Explore");
  const unchooseAt = cue("e", "Unchoose");
  const popAt = cue("e", "Pop the number back off");
  const walkBackAt = cue("e", "we're walking back to the fork");
  const cleanAt = cue("e", "so the path is clean");
  const skipAt = cue("f", "skip branch") - 4;

  // ---------------- beat g: the real trace (word-synced) ----------------
  const gStart = T.s.g;
  const W = (k: string) => cue("g", k) - 2;
  const P = ["Push#0", "Push#1", "Push#2", "Save#0", "Pop#0", "Save#1", "Pop#1", "Push#3", "Save#2", "Pop#2", "Save#3"].map(W);
  const steps: Step[] = [
    { at: gStart + 6, cur: "r" },
    { at: P[0], push: 1, cur: "rT" },
    { at: P[1], push: 2, cur: "rTT" },
    { at: P[2], push: 3, cur: "rTTT" },
    { at: P[3], save: "rTTT" },
    { at: P[4] - 4, cur: "rTT" },
    { at: P[4], pop: true },
    { at: P[4] + 6, cur: "rTTS" },
    { at: P[5], save: "rTTS" },
    { at: P[6] - 8, cur: "rTT" },
    { at: P[6] - 3, cur: "rT" },
    { at: P[6], pop: true },
    { at: P[6] + 6, cur: "rTS" },
    { at: P[7], push: 3, cur: "rTST" },
    { at: P[8], save: "rTST" },
    { at: P[9] - 4, cur: "rTS" },
    { at: P[9], pop: true },
    { at: P[9] + 6, cur: "rTSS" },
    { at: P[10], save: "rTSS" },
  ];
  // fast-forward through the right half (same moves, ~4 frames each)
  const ff0 = cue("g", "and the other half") - 8;
  const ffPlan: [number, Omit<Step, "at">][] = [
    [3, { cur: "rTS" }],
    [3, { cur: "rT" }],
    [3, { cur: "r" }],
    [5, { pop: true }],
    [4, { cur: "rS" }],
    [5, { push: 2, cur: "rST" }],
    [5, { push: 3, cur: "rSTT" }],
    [6, { save: "rSTT" }],
    [5, { cur: "rST", pop: true }],
    [4, { cur: "rSTS" }],
    [6, { save: "rSTS" }],
    [3, { cur: "rST" }],
    [5, { cur: "rS", pop: true }],
    [4, { cur: "rSS" }],
    [5, { push: 3, cur: "rSST" }],
    [6, { save: "rSST" }],
    [5, { cur: "rSS", pop: true }],
    [4, { cur: "rSSS" }],
    [6, { save: "rSSS" }],
    [3, { cur: "rSS" }],
    [3, { cur: "rS" }],
    [3, { cur: "r" }],
  ];
  let acc = ff0;
  for (const [d, s] of ffPlan) {
    steps.push({ at: Math.round(acc), ...s });
    acc += d;
  }
  const ffEnd = acc;

  // ---------------- beat i: the reference bug, replayed ----------------
  const bugAt = T.s.i + 2;
  const replay0 = T.s.i + 18;
  const replayStep = Math.min(11.5, (cue("i", "which is now empty") - 8 - replay0) / 22);
  const fullTrace: ({ op: "push"; v: number } | { op: "pop" } | { op: "save" })[] = [
    { op: "push", v: 1 }, { op: "push", v: 2 }, { op: "push", v: 3 }, { op: "save" }, { op: "pop" }, { op: "save" }, { op: "pop" },
    { op: "push", v: 3 }, { op: "save" }, { op: "pop" }, { op: "save" }, { op: "pop" },
    { op: "push", v: 2 }, { op: "push", v: 3 }, { op: "save" }, { op: "pop" }, { op: "save" }, { op: "pop" },
    { op: "push", v: 3 }, { op: "save" }, { op: "pop" }, { op: "save" },
  ];
  const replayEvs: PEv[] = [];
  const refs: number[] = [];
  fullTrace.forEach((ev, k) => {
    const at = Math.round(replay0 + k * replayStep);
    if (ev.op === "push") replayEvs.push({ at, op: "push", v: ev.v });
    else if (ev.op === "pop") replayEvs.push({ at, op: "pop" });
    else refs.push(at);
  });
  const fixAt = cue("i", "Always save a snapshot") + 6;
  const glitchAt = cue("i", "You'd return eight empty lists") + 4;

  // ---------------- PATH events over the whole scene ----------------
  const pathEvs: PEv[] = [{ at: appendAt, op: "push", v: 1 }, { at: popAt, op: "pop" }];
  steps.forEach((s) => {
    if (s.push !== undefined) pathEvs.push({ at: s.at, op: "push", v: s.push });
    if (s.pop) pathEvs.push({ at: s.at, op: "pop" });
  });
  pathEvs.push(...replayEvs);
  pathEvs.sort((a, b) => a.at - b.at);
  const liveNow = runPath(pathEvs, f).live.map((it) => it.v);

  // ---------------- cursor ----------------
  const curKeys: { at: number; id: string }[] = [
    { at: chooseAt, id: "r" },
    { at: exploreAt + 2, id: "rT" },
    { at: popAt - 2, id: "r" },
    { at: skipAt, id: "rS" },
    ...steps.filter((s) => s.cur).map((s) => ({ at: s.at, id: s.cur as string })),
  ];
  const cur = cursorAt(f, curKeys, L, 5);
  const cursorO = f >= chooseAt ? prog(f, chooseAt, 8) * (1 - prog(f, ffEnd + 6, 10)) : 0;
  const curId = cur?.id ?? "r";
  const onStack = new Set(f < ffEnd + 6 && f >= chooseAt ? pathTo(L, curId) : []);
  const saves = steps.filter((s) => s.save);
  const savedAt: Record<string, number> = {};
  saves.forEach((s) => (savedAt[s.save as string] = s.at));

  // tints for "explore" in the slow-motion demo
  const tintT = (root: string, a: number, b: number) => (id: string) => (subtree(L, root).includes(id) ? win(f, a, b, 10, 10) : 0);
  const exploreTint = tintT("rT", exploreAt + 4, popAt - 4);
  const skipTint = tintT("rS", skipAt + 4, gStart);
  const leftBracket = win(f, cue("g", "That's every subset containing one") - 4, T.s.h, 10, 10);
  const treeDim = f >= T.s.i ? prog(f, T.s.i, 12) * (1 - prog(f, fixAt + 10, 14)) : 0;

  // ---------------- code highlight keys ----------------
  const keys: CodeKey[] = [
    { at: T.s.a, reveal: 3 },
    { at: cue("b", "If we've decided"), reveal: 6, hl: [4, 5, 6], color: C.mint, tag: "BASE CASE · SAVE" },
    { at: chooseAt, reveal: 7, hl: [7], color: C.amber, tag: "CHOOSE" },
    { at: exploreAt, reveal: 8, hl: [8], color: C.cyan, tag: "EXPLORE" },
    { at: unchooseAt, reveal: 9, hl: [9], color: C.red, tag: "UNCHOOSE" },
    { at: T.s.f, reveal: 12, hl: [10], color: C.cyan, tag: "EXPLORE · SKIP" },
    { at: gStart, hl: [] },
  ];
  [0, 1, 2, 7].forEach((k) => keys.push({ at: P[k], hl: [7], color: C.amber, tag: "CHOOSE" }));
  [3, 5, 8, 10].forEach((k) => keys.push({ at: P[k], hl: [5], color: C.mint, tag: "SAVE" }));
  [4, 6, 9].forEach((k) => keys.push({ at: P[k], hl: [9], color: C.red, tag: "UNCHOOSE" }));
  keys.push({ at: ff0, hl: [] });
  keys.push({ at: T.s.h, hl: [5], color: C.amber, tag: "WHY A COPY?" });
  keys.push({ at: bugAt, hl: [5], color: C.red, tag: "WHAT IF: NO COPY" });
  keys.push({ at: fixAt, hl: [5], color: C.mint, tag: "SNAPSHOT" });
  keys.sort((a, b) => a.at - b.at);

  // ---------------- ticker under the code (beat g) ----------------
  const tickWords = ["PUSH", "PUSH", "PUSH", "SAVE", "POP", "SAVE", "POP", "PUSH", "SAVE", "POP", "SAVE"];
  const tickO = win(f, gStart + 20, T.s.h, 12, 10);

  const resEntries: ResEntry[] = saves.map((s) => ({ at: s.at, text: LABEL(s.save as string) }));
  const fixed = ["[1,2,3]", "[1,2]", "[1,3]", "[1]", "[2,3]", "[2]", "[3]", "[]"];

  return (
    <>
      <CodeBlock
        x={110}
        y={250}
        w={750}
        fontSize={26}
        title="subsets.py"
        code={SUBSETS_CODE}
        appearAt={T.s.a}
        keys={keys}
        marks={[
          { line: 2, text: "path", color: C.amber, from: cue("a", "We keep a path"), to: cue("a", "and a list of results") + 30 },
          { line: 2, text: "res", color: C.mint, from: cue("a", "and a list of results"), to: T.s.b },
          { line: 5, text: "path[:]", color: C.mint, from: cue("b", "Save a copy"), to: T.s.c },
          { line: 5, text: "path[:]", color: C.amber, from: T.s.h + 4, to: T.s.i },
        ]}
        edits={[
          { line: 5, text: LINE5_BUG, at: bugAt },
          { line: 5, text: LINE5_OK, at: fixAt },
        ]}
      />

      {/* PUSH · SAVE · POP ticker */}
      {tickO > 0 ? (
        <div style={{ position: "absolute", left: 110, top: 852, display: "flex", gap: 6, opacity: tickO }}>
          {tickWords.map((w, k) => {
            // the chip lights over 3 frames, flashes, then settles (colours ease; no one-frame snap)
            const lt = prog(f, P[k], 3);
            const col = w === "PUSH" ? C.amber : w === "SAVE" ? C.mint : C.red;
            const flash = lt * (1 - prog(f, P[k] + 3, 14));
            return (
              <div
                key={k}
                style={{
                  width: 62,
                  padding: "8px 0 6px",
                  textAlign: "center",
                  fontFamily: FONT.head,
                  fontWeight: 800,
                  fontSize: 21,
                  letterSpacing: 1,
                  color: mixCss(mixCss(C.dim, col, lt), C.bg, flash),
                  background: alpha(col, lt * (0.14 + 0.86 * flash)),
                  border: `2px solid ${mixCss(C.line, col, lt)}`,
                  clipPath: cut(6),
                }}
              >
                {w}
              </div>
            );
          })}
        </div>
      ) : null}

      {/* compact decision tree */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - 0.8 * treeDim }}>
        <DTree
          layout={L}
          nodeW={100}
          nodeH={44}
          font={21}
          cursor={cur ? { x: cur.x, y: cur.y, o: cursorO } : null}
          edge={(id) => {
            const n = L.byId[id];
            const a = T.s.a + 18 + n.depth * 5;
            if (f < a) return null;
            const stackE = onStack.has(id) && cursorO > 0.5;
            const chosen = id === "rT" && f >= appendAt && f < exploreAt + 2 ? 1 : 0;
            const back = id === "rT" ? win(f, walkBackAt, cleanAt + 20, 8, 12) : 0;
            return {
              v: prog(f, a, 10),
              color: back > 0.05 ? C.red : chosen ? C.amber : stackE ? C.red : undefined,
              width: stackE || chosen || back > 0.05 ? 4 : 3,
              glow: back > 0.05 ? back * (0.6 + 0.4 * pulse(f, 16)) : stackE ? 0.6 : 0,
              dash: back > 0.05 ? "6 8" : undefined,
            };
          }}
          node={(id) => {
            const n = L.byId[id];
            const a = T.s.a + 18 + n.depth * 5;
            if (f < a) return null;
            const sv = savedAt[id];
            const saved = sv !== undefined && f >= sv && f < T.s.i + 2 ? prog(f, sv, 8) : 0;
            const savedBack = sv !== undefined && f >= fixAt ? prog(f, fixAt, 12) : 0;
            const tint = Math.max(exploreTint(id), skipTint(id));
            const s = Math.max(saved, savedBack);
            return {
              v: prog(f, a, 10),
              accent: s > 0 ? C.mint : tint > 0.05 ? C.cyan : undefined,
              tint: s > 0 ? s : tint,
              glow: s > 0 ? 0.3 + 0.7 * (1 - prog(f, sv + 6, 16)) : 0,
            };
          }}
        />
      </div>
      {/* "explore = recursive call" note during the slow-motion demo */}
      <Caps x={960} y={538} size={24} color={C.cyan} o={win(f, exploreAt + 8, popAt - 4, 10, 8)} ls={4}>
        dfs(1) DECIDES 2 AND 3 FOR US
      </Caps>
      <Caps x={1300} y={538} size={24} color={C.cyan} o={win(f, skipAt + 8, gStart - 4, 10, 8)} ls={4}>
        SAME TREE, WITHOUT 1
      </Caps>
      <Caps x={960} y={538} size={24} color={C.red} o={win(f, walkBackAt, gStart - 30, 10, 8)} ls={4}>
        WALK BACK TO THE FORK · path IS CLEAN
      </Caps>
      {/* bracket under the left half */}
      {leftBracket > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: leftBracket }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={`M 912 530 L 912 540 L 1346 540 L 1346 530`} fill="none" stroke={C.mint} strokeWidth={3} />
          </svg>
          <Caps x={912} w={434} align="center" y={548} size={24} color={C.mint} ls={4}>
            EVERY SUBSET WITH 1
          </Caps>
        </div>
      ) : null}
      {f >= ff0 && f < T.s.h + 8 ? (
        <div style={{ position: "absolute", left: 1440, top: 228, opacity: win(f, ff0, T.s.h - 6, 8, 10) }}>
          <Chip text="FAST-FORWARD · RIGHT HALF" color={C.cyan} size={22} />
        </div>
      ) : null}

      <PathView f={f} evs={pathEvs} appearAt={cue("a", "We keep a path")} frameO={win(f, T.s.i + 4, fixAt, 12, 12)} empty={{ at: cue("i", "which is now empty"), until: fixAt }} />
      <ResView
        f={f}
        appearAt={cue("a", "and a list of results")}
        entries={resEntries}
        clearAt={bugAt}
        refs={refs}
        liveText={fmt(liveNow).replace(/, /g, ",")}
        fixAt={fixAt}
        fixed={fixed}
        glitchAt={glitchAt}
      />

      {/* bug annotations */}
      <Caps x={PX - 22} y={PY + CELL + 22} size={24} color={C.amber} o={win(f, T.s.i + 6, fixAt, 10, 10)} ls={4}>
        ONE LIST · KEEPS CHANGING
      </Caps>
      <Caps x={PX - 22} y={PY + CELL + 58} size={24} color={C.red} o={win(f, cue("i", "and you've only saved a reference"), fixAt, 10, 10)} ls={4}>
        EVERY ENTRY = THE SAME LIST
      </Caps>
      {f >= glitchAt && f < fixAt + 14 ? (
        <div
          style={{
            position: "absolute",
            left: 960,
            top: 360,
            width: 820,
            padding: "22px 26px",
            boxSizing: "border-box",
            background: alpha(C.bg, 0.92),
            border: `3px solid ${C.red}`,
            clipPath: cut(14),
            opacity: prog(f, glitchAt, 8) * (1 - prog(f, fixAt, 12)),
            translate: `${(rand(frameSeed(f) * 3) - 0.5) * 8 * (f < glitchAt + 30 ? 1 : 0.3)}px 0px`,
          }}
        >
          <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 5, color: C.red }}>WHAT YOU'D RETURN</div>
          <div style={{ fontFamily: FONT.mono, fontSize: 30, color: C.text, marginTop: 8, whiteSpace: "nowrap" }}>[[], [], [], [], [], [], [], []]</div>
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: 110,
          top: 862,
          width: 750,
          opacity: prog(f, fixAt + 4, 12),
          fontFamily: FONT.body,
          fontWeight: 600,
          fontSize: 34,
          lineHeight: 1.25,
          color: C.text,
        }}
      >
        <span style={{ fontFamily: FONT.mono, color: C.mint }}>path[:]</span> = a brand-new list.{" "}
        <span style={{ color: C.muted }}>A snapshot.</span>
      </div>
    </>
  );
};
