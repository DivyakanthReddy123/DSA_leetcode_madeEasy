import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, mix, prog } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { layoutTree, TreeLayout } from "../../components/Tree";
import { Stamp } from "../../components/Frame";
import { makeCue } from "./cues";
import { csTree } from "./prune";
import { Caps, Scissors, Sup, win } from "./kit";

/* ---- the same LC 39 instance as the last scene, with and without pruning (real call trees) ---- */
type M = Record<string, { kind: "node" | "cut"; rem: number; path: number[]; start: number; c?: number }>;
const RAW_META: M = {};
const RAW = layoutTree(csTree(7, false, RAW_META), { x: 190, y: 415, w: 700, h: 380 });
const PR_META: M = {};
const PR = layoutTree(csTree(7, true, PR_META), { x: 1050, y: 415, w: 680, h: 380 });
const RAW_CALLS = RAW.nodes.length; // 28
const PR_CALLS = PR.nodes.filter((n) => PR_META[n.id].kind === "node").length; // 10

/* subsets of [1..5] in the order the take/skip DFS writes them */
const SUBSETS5: string[] = (() => {
  const out: string[] = [];
  const go = (i: number, p: number[]) => {
    if (i === 5) {
      out.push(`[${p.join(",")}]`);
      return;
    }
    go(i + 1, [...p, i + 1]);
    go(i + 1, p);
  };
  go(0, []);
  return out;
})();

const DotTree: React.FC<{ f: number; layout: TreeLayout; meta: M; at: number; step: number; r?: number }> = ({ f, layout, meta, at, step, r = 11 }) => {
  const order = layout.pre;
  const shown = (id: string) => at + order.indexOf(id) * step;
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
      {layout.nodes.map((n) => {
        if (!n.parent) return null;
        const a = shown(n.id);
        if (f < a) return null;
        const p = layout.byId[n.parent];
        const t = prog(f, a, 6);
        const m = meta[n.id];
        if (m.kind === "cut") {
          const ex = mix(p.x, n.x, 0.55);
          const ey = mix(p.y, n.y, 0.55);
          return (
            <g key={n.id} opacity={t}>
              <line x1={p.x} y1={p.y} x2={ex} y2={ey} stroke={C.red} strokeWidth={3} strokeDasharray="5 5" />
              <Scissors x={ex} y={ey} size={20} color={C.red} rotate={p.x === n.x ? 90 : 60} />
            </g>
          );
        }
        return <line key={n.id} x1={p.x} y1={p.y} x2={mix(p.x, n.x, t)} y2={mix(p.y, n.y, t)} stroke={alpha(C.text, 0.4)} strokeWidth={3} />;
      })}
      {layout.nodes.map((n) => {
        const m = meta[n.id];
        if (m.kind === "cut") return null;
        const a = shown(n.id);
        if (f < a) return null;
        const t = prog(f, a, 6);
        const col = m.rem === 0 ? C.mint : m.rem < 0 ? C.red : C.text;
        return (
          <g key={`n${n.id}`} opacity={t}>
            {m.rem === 0 ? <circle cx={n.x} cy={n.y} r={r + 8} fill={alpha(C.mint, 0.25)} /> : null}
            <circle cx={n.x} cy={n.y} r={r * (0.6 + 0.4 * t)} fill={m.rem < 0 ? alpha(C.red, 0.85) : m.rem === 0 ? C.mint : C.panelSolid} stroke={col} strokeWidth={3} />
          </g>
        );
      })}
    </svg>
  );
};

const Badge: React.FC<{ f: number; at: number; until: number; x: number; label: string; big: React.ReactNode; note: React.ReactNode; hiAt?: number }> = ({
  f,
  at,
  until,
  x,
  label,
  big,
  note,
  hiAt,
}) => {
  const o = win(f, at, until, 14, 12);
  if (o <= 0) return null;
  const t = prog(f, at, 14);
  const hi = hiAt !== undefined && f >= hiAt ? prog(f, hiAt, 10) : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: 262,
        width: 760,
        height: 250,
        opacity: o,
        scale: String(0.92 + 0.08 * t),
        boxSizing: "border-box",
        padding: "26px 34px",
        background: alpha(C.amber, 0.07 + 0.08 * hi),
        border: `3px solid ${C.amber}`,
        clipPath: cut(20),
      }}
    >
      <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 30, letterSpacing: 8, color: C.muted }}>{label}</div>
      <div style={{ fontFamily: FONT.display, fontSize: 110, lineHeight: 1, letterSpacing: 2, color: C.amber, marginTop: 16, whiteSpace: "nowrap" }}>{big}</div>
      <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 28, letterSpacing: 2, color: C.text, marginTop: 8, whiteSpace: "nowrap" }}>{note}</div>
    </div>
  );
};

export const CostScene: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const cue = makeCue(T, "cost");
  const f = T.frame;
  const expAt = cue("a", "It's exponential");
  const nAt = cue("a", "two to the n subsets");
  const writeAt = cue("a", "you have to write every one");
  const aOut = T.s.b - 4;
  const qO = win(f, T.s.a + 2, expAt - 4, 10, 8);
  // beat b
  const rawAt = T.s.b + 10;
  const rawStep = 2.4;
  const prAt = cue("b", "It never builds a path further");
  const prStep = 3.2;
  const rawCount = Math.min(RAW_CALLS, Math.max(0, Math.floor((f - rawAt) / rawStep) + 1));
  const prOrder = PR.pre.filter((id) => PR_META[id].kind === "node");
  const prCount = prOrder.filter((id) => f >= prAt + PR.pre.indexOf(id) * prStep).length;
  const manners = cue("b", "good manners");
  const passAt = cue("b", "and pruning");
  return (
    <>
      {/* ---- a: is it slow? ---- */}
      {qO > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: qO }}>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 420, textAlign: "center", fontFamily: FONT.display, fontSize: 130, letterSpacing: 4, color: C.text }}>
            IS BACKTRACKING SLOW?
          </div>
          <Stamp text="YES." at={cue("a", "Yes.")} x={1420} y={580} size={96} rotate={-8} />
        </div>
      ) : null}
      <Badge
        f={f}
        at={expAt}
        until={aOut}
        x={150}
        label="SUBSETS"
        big={
          <>
            O(2<Sup>N</Sup> · N)
          </>
        }
        note={
          <>
            2<Sup scale={0.78}>n</Sup> answers × copy each one (n)
          </>
        }
        hiAt={nAt}
      />
      <Badge
        f={f}
        at={expAt + 10}
        until={aOut}
        x={1010}
        label="PERMUTATIONS"
        big={<>O(N! · N)</>}
        note="n! orderings × copy each one (n)"
      />
      {/* the output itself is exponential: 2^5 = 32 subsets to write down */}
      {f >= writeAt - 6 && f < aOut + 14 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - prog(f, aOut, 12) }}>
          <Caps x={150} y={556} size={26} color={C.muted} o={prog(f, writeAt - 6, 10)} ls={5}>
            n = 5 → 2<Sup>5</Sup> = 32 SUBSETS TO WRITE DOWN
          </Caps>
          {SUBSETS5.map((s, k) => {
            const t = prog(f, writeAt + k * 1.4, 6);
            if (t <= 0) return null;
            const col = k % 8;
            const row = Math.floor(k / 8);
            return (
              <div
                key={k}
                style={{
                  position: "absolute",
                  left: 150 + col * 204,
                  top: 604 + row * 64,
                  width: 192,
                  height: 52,
                  opacity: t,
                  boxSizing: "border-box",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: FONT.mono,
                  fontSize: 24,
                  color: C.text,
                  background: alpha(C.mint, 0.08),
                  border: `2px solid ${alpha(C.mint, 0.7)}`,
                  clipPath: cut(8),
                  whiteSpace: "nowrap",
                }}
              >
                {s}
              </div>
            );
          })}
        </div>
      ) : null}

      {/* ---- b: brute force vs brute force with manners ---- */}
      {f >= T.s.b ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: prog(f, T.s.b, 12) }}>
          {[
            { x: 130, title: "BRUTE FORCE", color: C.red, sub: "every path runs until it overshoots", count: rawCount, total: RAW_CALLS, at: rawAt },
            { x: 990, title: "WITH GOOD MANNERS", color: C.mint, sub: "sorted + break: stops the moment it can't work", count: prCount, total: PR_CALLS, at: prAt },
          ].map((p) => (
            <div key={p.title}>
              <div
                style={{
                  position: "absolute",
                  left: p.x,
                  top: 250,
                  width: 800,
                  height: 690,
                  background: C.panel,
                  clipPath: cut(20),
                  borderTop: `4px solid ${p.color}`,
                  opacity: p.title === "BRUTE FORCE" ? 1 : prog(f, manners - 6, 12),
                }}
              />
              <div style={{ position: "absolute", left: p.x + 30, top: 268, opacity: p.title === "BRUTE FORCE" ? 1 : prog(f, manners - 6, 12), whiteSpace: "nowrap" }}>
                <div style={{ fontFamily: FONT.display, fontSize: 62, lineHeight: 1, letterSpacing: 2, color: p.color }}>{p.title}</div>
                <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 26, letterSpacing: 2, color: C.muted, marginTop: 6 }}>{p.sub}</div>
              </div>
              <div
                style={{
                  position: "absolute",
                  left: p.x + 30,
                  top: 852,
                  display: "flex",
                  alignItems: "baseline",
                  gap: 14,
                  opacity: f >= p.at ? 1 : 0,
                  whiteSpace: "nowrap",
                }}
              >
                <span style={{ fontFamily: FONT.display, fontSize: 70, lineHeight: 1, color: C.text }}>{p.count}</span>
                <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 5, color: C.muted }}>CALLS</span>
              </div>
            </div>
          ))}
          <DotTree f={f} layout={RAW} meta={RAW_META} at={rawAt} step={rawStep} />
          <DotTree f={f} layout={PR} meta={PR_META} at={prAt} step={prStep} r={13} />
          {/* legend */}
          <div
            style={{
              position: "absolute",
              left: 420,
              top: 866,
              display: "flex",
              gap: 26,
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: 3,
              opacity: prog(f, rawAt + 40, 12),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ color: C.red, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 16, height: 16, borderRadius: 8, background: C.red, display: "inline-block" }} /> WASTED (OVERSHOT)
            </span>
            <span style={{ color: C.mint, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 16, height: 16, borderRadius: 8, background: C.mint, display: "inline-block" }} /> ANSWER
            </span>
          </div>
          <div
            style={{
              position: "absolute",
              left: 1290,
              top: 862,
              opacity: prog(f, passAt, 12),
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 28,
              letterSpacing: 3,
              color: C.mint,
              whiteSpace: "nowrap",
            }}
          >
            SAME 2 ANSWERS · {Math.round((1 - PR_CALLS / RAW_CALLS) * 100)}% FEWER CALLS
          </div>
        </div>
      ) : null}
    </>
  );
};
