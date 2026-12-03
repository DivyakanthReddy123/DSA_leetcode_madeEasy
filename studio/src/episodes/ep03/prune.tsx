import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock, CodeKey } from "../../components/CodeBlock";
import { layoutTree, TreeSpec } from "../../components/Tree";
import { Chip } from "../../components/Frame";
import { makeCue } from "./cues";
import { Caps, cursorAt, DTree, Scissors, win, XMark } from "./kit";

/* ======================================================================= *
 *  The real DFS tree of LC 39 for sorted candidates [2,3,6,7], target 7    *
 *  (start index + `break` when c > remaining). Cut stubs are leaf slots.   *
 * ======================================================================= */
export const CANDS = [2, 3, 6, 7];
type Meta = { kind: "node" | "cut"; rem: number; path: number[]; start: number; c?: number };
export const META: Record<string, Meta> = {};
const build = (start: number, rem: number, path: number[], id: string, meta: Record<string, Meta>, prune: boolean): TreeSpec => {
  meta[id] = { kind: "node", rem, path, start };
  const kids: TreeSpec[] = [];
  if (rem > 0) {
    for (let i = start; i < CANDS.length; i++) {
      const c = CANDS[i];
      if (prune && c > rem) {
        const cid = `${id}x`;
        meta[cid] = { kind: "cut", rem, path, start: i, c };
        kids.push({ id: cid, label: `${c} > ${rem}` });
        break;
      }
      kids.push(build(i, rem - c, [...path, c], `${id}.${c}`, meta, prune));
    }
  }
  return { id, label: `[${path.join(",")}]`, children: kids.length ? kids : undefined };
};
export const csTree = (target: number, prune: boolean, meta: Record<string, Meta>) => build(0, target, [], "r", meta, prune);
const SPEC = csTree(7, true, META);
const L = layoutTree(SPEC, { x: 200, y: 430, w: 1520, h: 480 });
const NW = 150;
const NH = 72;

/** stub geometry: from the parent's bottom toward the would-be node, scissors at the end */
const stubGeo = (id: string) => {
  const s = L.byId[id];
  const p = L.byId[s.parent as string];
  const x0 = p.x;
  const y0 = p.y + NH / 2;
  const x1 = s.x;
  const y1 = s.y - NH / 2;
  const k = p.x === s.x ? 0.62 : 0.7;
  return { x0, y0, ex: mix(x0, x1, k), ey: mix(y0, y1, k) };
};

const COMBO_CODE = `def combinationSum(candidates, target):
    candidates.sort()
    res, path = [], []
    def dfs(start, remaining):
        if remaining == 0:
            res.append(path[:])
            return
        for i in range(start, len(candidates)):
            c = candidates[i]
            if c > remaining:
                break
            path.append(c)
            dfs(i, remaining - c)
            path.pop()
    dfs(0, target)
    return res`;

/* candidates row geometry */
const CX = 130;
const CY = 300;
const CW = 84;
const CP = 96;
const cellX = (i: number) => CX + i * CP;

/* ======================================================================= *
 *  i vs i + 1 mini row                                                     *
 * ======================================================================= */
const MiniRow: React.FC<{
  f: number;
  x: number;
  y: number;
  at: number;
  picked: number;
  from: number;
  color: string;
  fromAt: number;
  backAt: number;
  note: React.ReactNode;
}> = ({ f, x, y, at, picked, from, color, fromAt, backAt, note }) => {
  const W = 66;
  const P = 78;
  const t = prog(f, at, 12);
  const br = prog(f, fromAt, 12);
  const back = prog(f, backAt, 10);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t }}>
      {CANDS.map((c, i) => {
        const before = i < from;
        const inside = i >= from;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + i * P,
              top: y,
              width: W,
              height: W,
              boxSizing: "border-box",
              border: `3px solid ${inside && br > 0 ? color : alpha(C.text, 0.45)}`,
              background: i === picked ? alpha(C.amber, 0.18) : inside && br > 0 ? alpha(color, 0.1 * br) : C.panelSolid,
              clipPath: cut(8),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              paddingTop: 4,
              fontFamily: FONT.display,
              fontSize: 40,
              color: C.text,
              opacity: before ? 1 - 0.65 * back : 1,
            }}
          >
            {c}
          </div>
        );
      })}
      {/* the pick pointer */}
      <div
        style={{
          position: "absolute",
          left: x + picked * P,
          width: W,
          top: y + W + 6,
          textAlign: "center",
          fontFamily: FONT.mono,
          fontSize: 24,
          color: C.amber,
        }}
      >
        i
      </div>
      {/* X over the earlier indices */}
      {back > 0
        ? CANDS.map((_, i) =>
            i < from ? (
              <div key={`x${i}`} style={{ position: "absolute", left: x + i * P + 13, top: y + 13, opacity: back }}>
                <XMark size={40} color={C.red} t={back} />
              </div>
            ) : null,
          )
        : null}
      {/* bracket over candidates[from:] */}
      {br > 0 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: br }}>
          <path
            d={`M ${x + from * P - 4} ${y - 8} L ${x + from * P - 4} ${y - 18} L ${x + 3 * P + W + 4} ${y - 18} L ${x + 3 * P + W + 4} ${y - 8}`}
            fill="none"
            stroke={color}
            strokeWidth={4}
          />
        </svg>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: x + 4 * P + 18,
          top: y + 8,
          width: 420,
          fontFamily: FONT.head,
          fontWeight: 700,
          fontSize: 26,
          lineHeight: 1.2,
          letterSpacing: 2,
          color: C.text,
          opacity: br,
        }}
      >
        {note}
      </div>
    </div>
  );
};

/* ======================================================================= *
 *  Scene                                                                   *
 * ======================================================================= */
export const PruneScene: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const cue = makeCue(T, "prune");
  const f = T.frame;

  // ------------- timeline -------------
  const candAt = cue("a", "candidates");
  const targetAt = cue("a", "target");
  const pulses = [cue("b", "two,"), cue("b", "three,"), cue("b", "six,"), cue("b", "seven.")];
  const targetPulse = cue("b", "Target seven");
  const rootAt = cue("b", "Because numbers can repeat") + 4;
  const kidsAt = cue("b", "grow forever") - 24;
  const chain = [cue("b", "Two, plus") - 2, cue("b", "plus two#0") - 2, cue("b", "plus two#1") - 2, cue("b", "plus two#2") - 2];
  const pruneAt = T.s.c;
  const sortAt = cue("c", "Sort the candidates");
  const momentAt = cue("c", "and the moment");
  const breakAt = cue("c", "break out of the loop");
  const afterAt = cue("c", "Every candidate after it");
  const sweep0 = afterAt + 12;
  const sweepEnd = cue("c", "never built") + 14;
  const SWEEP = ["r.2.2.3", "r.2.2x", "r.2.3", "r.2.3x", "r.2x", "r.3", "r.3.3", "r.3.3x", "r.3x", "r.6", "r.6x", "r.7"];
  const sweepAt: Record<string, number> = {};
  SWEEP.forEach((id, k) => (sweepAt[id] = Math.round(sweep0 + (k * (sweepEnd - sweep0)) / (SWEEP.length - 1))));
  const appear: Record<string, number> = {
    r: rootAt,
    "r.2": kidsAt,
    "r.3": kidsAt + 4,
    "r.6": kidsAt + 8,
    "r.7": kidsAt + 12,
    "r.2.2": chain[1],
    "r.2.2.2": chain[2],
    "r.2.2.2x": breakAt,
    ...Object.fromEntries(SWEEP.filter((id) => !["r.3", "r.6", "r.7"].includes(id)).map((id) => [id, sweepAt[id]])),
  };
  const solidAt: Record<string, number> = { "r.2": chain[0], "r.3": sweepAt["r.3"], "r.6": sweepAt["r.6"], "r.7": sweepAt["r.7"] };
  // d: the start index
  const d0 = T.s.d;
  const dupA = cue("d", "two two three");
  const dupB = cue("d", "three two two");
  const eachAt = cue("d", "each call");
  const tour = [
    { at: eachAt, id: "r", start: 0 },
    { at: eachAt + 34, id: "r.3", start: 1 },
    { at: cue("d", "at or after its own index") + 4, id: "r.6", start: 2 },
    { at: cue("d", "at or after its own index") + 34, id: "r.7", start: 3 },
  ];
  const sortedAt = cue("d", "Combinations come out");
  const noDupAt = cue("d", "so duplicates can't happen");
  // e: answers
  const ans1 = cue("e", "two two three") - 2;
  const ans2 = cue("e", "and seven") + 2;
  // f/g: code + comparison
  const treeOut = T.s.f - 12;
  const codeAt = T.s.f - 8;

  // ------------- start bracket -------------
  const tk = (() => {
    let k = -1;
    tour.forEach((t, i) => {
      if (t.at <= f) k = i;
    });
    return k;
  })();
  const bracketO = win(f, eachAt, T.s.e, 10, 10);
  const prevStart = tk > 0 ? tour[tk - 1].start : 0;
  const curStart = tk >= 0 ? tour[tk].start : 0;
  const sStart = mix(prevStart, curStart, tk >= 0 ? prog(f, tour[tk].at, 12, EASE_IN_OUT) : 0);
  const cur = cursorAt(
    f,
    tour.map((t) => ({ at: t.at, id: t.id })),
    L,
    10,
  );
  const cursorO = win(f, eachAt, sortedAt, 8, 10);

  const treeO = 1 - prog(f, treeOut, 12);
  const chainO = f >= chain[3] ? prog(f, chain[3], 10) * (1 - prog(f, breakAt + 4, 14)) : 0;
  const ghostLongO = f >= chain[3] + 8 ? prog(f, chain[3] + 8, 12) * (1 - prog(f, pruneAt + 20, 14)) : 0;

  // ------------- code keys (f, g) -------------
  const ga = (k: string) => cue("g", k);
  const keys: CodeKey[] = [
    { at: codeAt, reveal: 16 },
    { at: T.s.f, hl: [13], color: C.amber, tag: "WHY dfs(i, …)?" },
    { at: T.s.g, hl: [13], color: C.mint, tag: "REUSE + NO LOOKING BACK" },
    { at: ga("Change it to i plus one"), hl: [13], color: C.amber, tag: "WHAT IF: i + 1" },
    { at: T.e.g + 4, hl: [13], color: C.mint, tag: "LC 39 KEEPS dfs(i, …)" },
  ];

  return (
    <>
      {/* ================= tree view (a–e) ================= */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: treeO }}>
        {/* header chip */}
        <div style={{ position: "absolute", left: 130, top: 236, opacity: prog(f, cue("a", "Combination Sum"), 12) }}>
          <Chip text="LC 39 · COMBINATION SUM" color={C.red} size={24} />
        </div>
        {/* problem statement (beat a) */}
        <div
          style={{
            position: "absolute",
            left: 130,
            top: 470,
            width: 1300,
            opacity: win(f, cue("a", "Find every combination"), rootAt - 6, 12, 10),
            fontFamily: FONT.body,
            fontWeight: 600,
            fontSize: 44,
            lineHeight: 1.3,
            color: C.text,
          }}
        >
          Find <span style={{ color: C.amber }}>every combination</span> of candidates that adds up to the target.
          <div style={{ marginTop: 20, opacity: prog(f, cue("a", "reuse numbers"), 10) }}>
            <Chip text="REUSE ALLOWED · 2 + 2 + 3 IS FINE" color={C.amber} size={28} />
          </div>
        </div>
        {/* beat a opening: the input on stage, ghosted (candidates + target); each part turns solid when it is named */}
        {f >= T.s.a && f < targetAt + 12 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 0.4 }}>
            {CANDS.map((c, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: cellX(i),
                  top: CY,
                  width: CW,
                  height: CW,
                  opacity: prog(f, T.s.a + 6 + i * 3, 12) * (1 - prog(f, candAt + i * 4, 10)),
                  background: C.panelSolid,
                  border: `3px solid ${alpha(C.text, 0.6)}`,
                  clipPath: cut(10),
                  boxSizing: "border-box",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  paddingTop: 5,
                  fontFamily: FONT.display,
                  fontSize: 50,
                  color: C.text,
                }}
              >
                {c}
              </div>
            ))}
            <div
              style={{
                position: "absolute",
                left: 740,
                top: CY,
                height: CW,
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "0 22px",
                opacity: prog(f, T.s.a + 18, 12) * (1 - prog(f, targetAt, 10)),
                border: `3px solid ${C.red}`,
                background: alpha(C.red, 0.08),
                clipPath: cut(10),
                boxSizing: "border-box",
              }}
            >
              <span style={{ fontFamily: FONT.mono, fontSize: 28, color: C.muted }}>target</span>
              <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.text, paddingTop: 5 }}>7</span>
            </div>
          </div>
        ) : null}
        {/* candidates row */}
        {CANDS.map((c, i) => {
          const t = prog(f, candAt + i * 4, 10);
          if (t <= 0) return null;
          // the call-out pulse blooms in over 4 frames and its colour eases back (no on/off snap)
          const pl = f >= pulses[i] ? prog(f, pulses[i], 4) * (1 - prog(f, pulses[i] + 4, 18)) : 0;
          const inBracket = bracketO > 0 && i >= Math.round(sStart - 0.49);
          const before = bracketO > 0 && i < sStart - 0.01;
          const baseCol = inBracket ? C.cyan : alpha(C.text, 0.6);
          const col = mixCss(baseCol, C.amber, pl);
          const baseBg = inBracket ? alpha(C.cyan, 0.12 * bracketO) : C.panelSolid;
          return (
            <div key={i}>
              <div
                style={{
                  position: "absolute",
                  left: cellX(i),
                  top: CY,
                  width: CW,
                  height: CW,
                  opacity: t * (before ? 0.35 : 1),
                  translate: `0px ${(1 - t) * 20}px`,
                  scale: String(1 + 0.12 * pl),
                  background: mixCss(baseBg, alpha(C.amber, 0.25), pl),
                  border: `3px solid ${col}`,
                  clipPath: cut(10),
                  boxSizing: "border-box",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  paddingTop: 5,
                  fontFamily: FONT.display,
                  fontSize: 50,
                  color: C.text,
                }}
              >
                {c}
              </div>
              <div
                style={{ position: "absolute", left: cellX(i), width: CW, top: CY + CW + 6, textAlign: "center", fontFamily: FONT.mono, fontSize: 22, color: C.dim, opacity: t }}
              >
                {i}
              </div>
            </div>
          );
        })}
        <Caps x={cellX(4) + 4} y={CY + 26} size={28} color={C.muted} o={prog(f, candAt + 10, 10)} ls={0}>
          <span style={{ fontFamily: FONT.mono, fontWeight: 500 }}>candidates</span>
        </Caps>
        {/* target */}
        {f >= targetAt ? (
          <div
            style={{
              position: "absolute",
              left: 740,
              top: CY,
              height: CW,
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "0 22px",
              opacity: prog(f, targetAt, 10),
              border: `3px solid ${C.red}`,
              background: alpha(C.red, 0.08 + (f >= targetPulse ? 0.3 * prog(f, targetPulse, 4) * (1 - prog(f, targetPulse + 4, 18)) : 0)),
              clipPath: cut(10),
              boxSizing: "border-box",
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize: 28, color: C.muted }}>target</span>
            <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.text, paddingTop: 5 }}>7</span>
          </div>
        ) : null}
        {/* SORTED (c) */}
        <Caps x={CX} y={CY + CW + 38} size={26} color={C.mint} o={win(f, sortAt, eachAt - 4, 10, 8)} ls={5}>
          SORTED ↑ · SMALLEST FIRST
        </Caps>
        {/* start bracket (d) */}
        {bracketO > 0 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: bracketO }}>
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              <path
                d={`M ${cellX(0) + sStart * CP - 6} ${CY + CW + 34} L ${cellX(0) + sStart * CP - 6} ${CY + CW + 46} L ${cellX(3) + CW + 6} ${CY + CW + 46} L ${cellX(3) + CW + 6} ${CY + CW + 34}`}
                fill="none"
                stroke={C.cyan}
                strokeWidth={4}
              />
            </svg>
            <Caps x={CX} y={CY + CW + 56} size={26} color={C.cyan} ls={3}>
              <span style={{ fontFamily: FONT.mono, fontWeight: 500, letterSpacing: 0 }}>start = {curStart}</span>
              <span style={{ marginLeft: 14 }}>· ONLY candidates[start:]</span>
            </Caps>
          </div>
        ) : null}
        {/* duplicate orderings (d) */}
        <div style={{ position: "absolute", left: CX, top: 488, opacity: win(f, dupA, T.s.e, 10, 10), whiteSpace: "nowrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontFamily: FONT.mono, fontSize: 30, color: C.amber }}>[2,2,3]</span>
            <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 30, color: C.muted, opacity: prog(f, dupB, 10) }}>=</span>
            <span style={{ position: "relative", fontFamily: FONT.mono, fontSize: 30, color: C.text, opacity: prog(f, dupB, 10) }}>
              [3,2,2]
              <span
                style={{
                  position: "absolute",
                  left: -4,
                  top: "50%",
                  height: 4,
                  width: `${prog(f, noDupAt, 10) * 108}%`,
                  background: C.red,
                }}
              />
            </span>
          </div>
          <div
            style={{
              marginTop: 8,
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: 3,
              color: f >= noDupAt ? C.red : f >= sortedAt ? C.mint : C.muted,
              opacity: prog(f, dupB + 8, 10),
            }}
          >
            {f >= noDupAt ? "NEVER GENERATED" : f >= sortedAt ? "PATHS ONLY GO UP ↑" : "SAME COMBINATION"}
          </div>
        </div>

        {/* the tree */}
        <DTree
          layout={L}
          nodeW={NW}
          nodeH={NH}
          font={26}
          subFont={21}
          cursor={cur ? { x: cur.x, y: cur.y, o: cursorO, color: C.cyan } : null}
          edge={(id) => {
            const m = META[id];
            const a = appear[id];
            if (m.kind === "cut" || a === undefined || f < a) return null;
            const faint = solidAt[id] !== undefined && f < solidAt[id];
            return { v: prog(f, a, 10), dim: faint ? 0.6 : 0 };
          }}
          node={(id) => {
            const m = META[id];
            const a = appear[id];
            if (m.kind === "cut" || a === undefined || f < a) return null;
            const faint = solidAt[id] !== undefined && f < solidAt[id] ? 0.6 : 0;
            const ans = id === "r.2.2.3" ? ans1 : id === "r.7" ? ans2 : undefined;
            const at = ans !== undefined && f >= ans ? prog(f, ans, 10) : 0;
            const dupT = id === "r.2.2.3" ? win(f, dupA, T.s.e, 8, 8) : 0;
            const chainLit = (id === "r.2" && f >= chain[0]) || (id === "r.2.2" && f >= chain[1]) || (id === "r.2.2.2" && f >= chain[2]);
            const chainT = chainLit && f < pruneAt + 20 ? 1 - prog(f, pruneAt, 20) : 0;
            const remCol = m.rem === 0 ? C.mint : C.muted;
            return {
              v: prog(f, a, 10),
              sub: `rem ${m.rem}`,
              subColor: remCol,
              accent: at > 0 ? C.mint : dupT > 0.05 ? C.amber : chainT > 0.05 ? C.amber : undefined,
              tint: at > 0 ? at : dupT > 0.05 ? 0.6 * dupT : chainT * 0.5,
              glow: at > 0 ? 0.5 + 0.5 * pulse(f, 30) : dupT,
              dim: faint,
              badge: at > 0 ? { text: "SAVE", color: C.mint, t: at } : undefined,
            };
          }}
        />

        {/* overlay: unpruned chain (beat b), cut stubs, ghosts */}
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          {chainO > 0 ? (
            <g opacity={chainO}>
              <line x1={200} y1={790 + NH / 2} x2={200} y2={910 - NH / 2} stroke={C.red} strokeWidth={3} strokeDasharray="7 7" />
              <line x1={200} y1={910 + NH / 2} x2={200} y2={978} stroke={C.red} strokeWidth={3} strokeDasharray="3 9" opacity={ghostLongO} />
            </g>
          ) : null}
          {Object.keys(META)
            .filter((id) => META[id].kind === "cut")
            .map((id) => {
              const a = appear[id];
              if (a === undefined || f < a) return null;
              const t = prog(f, a, 10);
              const g = stubGeo(id);
              const m = META[id];
              const pl = id === "r.2.2.2x" && f < afterAt + 70 ? pulse(f - a, 20) : 0;
              return (
                <g key={id} opacity={t}>
                  <line x1={g.x0} y1={g.y0} x2={g.ex} y2={g.ey} stroke={C.red} strokeWidth={3} strokeDasharray="6 6" />
                  <Scissors x={g.ex} y={g.ey} size={26 + 6 * pl} color={C.red} rotate={g.x0 === g.ex ? 90 : 60} />
                  <text x={g.ex + 22} y={g.ey + 9} fill={C.red} fontFamily={FONT.head} fontWeight={800} fontSize={26} letterSpacing={1}>
                    {`${m.c} > ${m.rem}`}
                  </text>
                </g>
              );
            })}
        </svg>
        {/* the overshooting node (beat b) */}
        {chainO > 0 ? (
          <div
            style={{
              position: "absolute",
              left: 200 - NW / 2,
              top: 910 - NH / 2,
              width: NW,
              height: NH,
              opacity: chainO,
              translate: `0px ${prog(f, breakAt, 14) * 40}px`,
              border: `3px dashed ${C.red}`,
              background: alpha(C.red, 0.1),
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize: 24, color: C.text }}>[2,2,2,2]</span>
            <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 21, letterSpacing: 1.5, color: C.red }}>rem −1</span>
          </div>
        ) : null}
        <Caps x={290} y={890} size={26} color={C.red} o={ghostLongO} ls={3}>
          −3, −5, −7 … FOREVER
        </Caps>
        <Caps x={222} y={838} size={26} color={C.amber} o={win(f, momentAt + 30, breakAt, 10, 6)} ls={1}>
          2 &gt; 1 ?
        </Caps>
        <Caps x={216} y={884} size={24} color={C.muted} o={win(f, afterAt, sweep0 + 60, 10, 12)} ls={3}>
          3 · 6 · 7 NEVER TRIED (EVEN BIGGER)
        </Caps>
        {/* rule cards */}
        <CodeBlock
          x={1240}
          y={768}
          w={420}
          fontSize={24}
          title="prune"
          lineNumbers={false}
          code={`candidates.sort()\nif c > remaining:\n    break`}
          appearAt={sortAt}
          disappearAt={T.s.d - 6}
          keys={[
            { at: sortAt, reveal: 1, hl: [1], color: C.mint },
            { at: momentAt, reveal: 3, hl: [2], color: C.amber },
            { at: breakAt, hl: [3], color: C.red, tag: "BREAK" },
          ]}
        />
        <CodeBlock
          x={1180}
          y={790}
          w={630}
          fontSize={24}
          title="the start index"
          lineNumbers={false}
          code={`for i in range(start, len(candidates)):\n    ...\n    dfs(i, remaining - c)`}
          appearAt={eachAt - 10}
          disappearAt={T.s.e - 4}
          keys={[
            { at: eachAt - 10, reveal: 3, hl: [1], color: C.cyan },
            { at: cue("d", "at or after its own index"), hl: [1, 3], color: C.cyan },
          ]}
          marks={[{ line: 1, text: "start", color: C.cyan, from: eachAt + 4, to: T.s.e - 10 }]}
        />
        {/* answers (e) */}
        <div
          style={{
            position: "absolute",
            left: 1240,
            top: 840,
            opacity: win(f, ans1 + 10, treeOut, 10, 10),
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "14px 24px",
            background: alpha(C.mint, 0.1),
            border: `2px solid ${C.mint}`,
            clipPath: cut(12),
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ fontFamily: FONT.mono, fontSize: 32, color: C.muted }}>res =</span>
          <span style={{ fontFamily: FONT.mono, fontSize: 32, color: C.mint }}>
            [[2,2,3]<span style={{ opacity: prog(f, ans2, 8) }}>, [7]</span>]
          </span>
        </div>
      </div>

      {/* ================= code + i vs i+1 (f, g) ================= */}
      <CodeBlock
        x={110}
        y={250}
        w={800}
        fontSize={24}
        title="lc39.py"
        code={COMBO_CODE}
        appearAt={codeAt}
        keys={keys}
        marks={[
          { line: 2, text: "candidates.sort()", color: C.mint, from: codeAt + 14, to: T.s.f + 24 },
          { line: 10, text: "if c > remaining:", color: C.red, from: codeAt + 14, to: T.s.f + 24 },
          { line: 13, text: "dfs(i, remaining - c)", color: C.amber, from: T.s.f + 4, to: T.s.g - 2 },
          { line: 13, text: "dfs(i + 1, remaining - c)", color: C.amber, from: ga("Change it to i plus one") + 4, to: T.e.g },
        ]}
        edits={[
          { line: 13, text: "            dfs(i + 1, remaining - c)", at: ga("Change it to i plus one") },
          { line: 13, text: "            dfs(i, remaining - c)", at: T.e.g + 4 },
        ]}
      />
      {/* panel A: dfs(i, …) */}
      {f >= T.s.g ? (
        <div
          style={{
            position: "absolute",
            left: 960,
            top: 250,
            width: 850,
            height: 330,
            opacity: prog(f, T.s.g, 12),
            background: C.panel,
            clipPath: cut(18),
            borderTop: `4px solid ${C.mint}`,
          }}
        />
      ) : null}
      {f >= T.s.g ? (
        <>
          <div style={{ position: "absolute", left: 990, top: 274, display: "flex", alignItems: "center", gap: 18, opacity: prog(f, T.s.g, 12), whiteSpace: "nowrap" }}>
            <span style={{ fontFamily: FONT.mono, fontSize: 32, color: C.mint }}>dfs(i, …)</span>
            <Chip text="REUSE ALLOWED" color={C.mint} size={22} style={{ opacity: prog(f, ga("reuse the same number"), 10) }} />
            <Chip text="NO LOOKING BACK" color={C.cyan} size={22} style={{ opacity: prog(f, ga("Never going back"), 10) }} />
          </div>
          <MiniRow
            f={f}
            x={990}
            y={370}
            at={T.s.g + 6}
            picked={1}
            from={1}
            color={C.mint}
            fromAt={ga("reuse the same number")}
            backAt={ga("Never going back")}
            note={
              <>
                just picked 3 → the next call
                <br />
                may pick 3 again, never 2
              </>
            }
          />
          <div
            style={{
              position: "absolute",
              left: 990,
              top: 486,
              display: "flex",
              alignItems: "center",
              gap: 18,
              opacity: prog(f, ga("kills duplicate orderings"), 12),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize: 30, color: C.mint }}>[[2,2,3], [7]]</span>
            <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 3, color: C.muted }}>[3,2,2] CAN'T HAPPEN</span>
          </div>
        </>
      ) : null}
      {/* panel B: dfs(i + 1, …) */}
      {f >= ga("Change it to i plus one") ? (
        <>
          <div
            style={{
              position: "absolute",
              left: 960,
              top: 610,
              width: 850,
              height: 330,
              opacity: prog(f, ga("Change it to i plus one"), 12),
              background: C.panel,
              clipPath: cut(18),
              borderTop: `4px solid ${C.amber}`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 990,
              top: 634,
              display: "flex",
              alignItems: "center",
              gap: 18,
              opacity: prog(f, ga("Change it to i plus one"), 12),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize: 32, color: C.amber }}>dfs(i + 1, …)</span>
            <Chip text="DIFFERENT PROBLEM" color={C.amber} size={22} style={{ opacity: prog(f, ga("different problem"), 10) }} />
          </div>
          <MiniRow
            f={f}
            x={990}
            y={730}
            at={ga("Change it to i plus one") + 6}
            picked={1}
            from={2}
            color={C.amber}
            fromAt={ga("Change it to i plus one") + 16}
            backAt={ga("Change it to i plus one") + 16}
            note={
              <>
                just picked 3 → 3 is used up,
                <br />
                only 6 and 7 remain
              </>
            }
          />
          <div
            style={{
              position: "absolute",
              left: 990,
              top: 846,
              display: "flex",
              alignItems: "center",
              gap: 18,
              opacity: prog(f, ga("each number used at most once"), 12),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize: 30, color: C.amber }}>[[7]]</span>
            <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 3, color: C.muted }}>EACH NUMBER AT MOST ONCE</span>
          </div>
        </>
      ) : null}
    </>
  );
};
