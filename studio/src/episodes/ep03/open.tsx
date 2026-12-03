import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, countUp, EASE_IN_OUT, fmtInt, frameSeed, mix, prog, pulse, rand } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { EpisodeTitle } from "../../components/Cards";
import { Stamp } from "../../components/Frame";
import { makeCue } from "./cues";
import { Caps, polyLen, pointAt, Pt, ptsAttr, slicePoly, Sup, win } from "./kit";

/* ======================================================================= *
 *  The maze — 9 × 5 cells, a perfect maze (every cell reachable, no loops) *
 * ======================================================================= */
const COLS = 9;
const ROWS = 5;
const S = 100;
const MAZE_Y = 300;
type Cell = [number, number];
// passages (44 = a spanning tree of the 45 cells)
const PASSAGES: [Cell, Cell][] = [
  // entrance corridor → fork (3,2)
  [[0, 2], [1, 2]], [[1, 2], [2, 2]], [[2, 2], [3, 2]],
  // branch A → dead end (7,3)
  [[3, 2], [4, 2]], [[4, 2], [5, 2]], [[5, 2], [5, 3]], [[5, 3], [6, 3]], [[6, 3], [7, 3]],
  // branch B → exit (8,1)
  [[3, 2], [3, 1]], [[3, 1], [4, 1]], [[4, 1], [4, 0]], [[4, 0], [5, 0]], [[5, 0], [6, 0]], [[6, 0], [7, 0]], [[7, 0], [7, 1]], [[7, 1], [8, 1]],
  // side pockets
  [[3, 0], [4, 0]], [[2, 0], [3, 0]], [[1, 0], [2, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 1], [1, 1]], [[1, 1], [2, 1]],
  [[6, 0], [6, 1]], [[6, 1], [5, 1]],
  [[8, 0], [8, 1]],
  [[8, 1], [8, 2]], [[8, 2], [7, 2]], [[7, 2], [6, 2]], [[8, 2], [8, 3]], [[8, 3], [8, 4]], [[8, 4], [7, 4]], [[7, 4], [6, 4]],
  [[6, 4], [5, 4]], [[5, 4], [4, 4]], [[4, 4], [4, 3]], [[4, 3], [3, 3]], [[3, 3], [2, 3]], [[2, 3], [1, 3]], [[1, 3], [0, 3]],
  [[0, 3], [0, 4]], [[0, 4], [1, 4]], [[1, 4], [2, 4]], [[2, 4], [3, 4]],
];
const key = (a: Cell, b: Cell) => {
  const [p, q] = a[0] * 10 + a[1] < b[0] * 10 + b[1] ? [a, b] : [b, a];
  return `${p[0]},${p[1]}|${q[0]},${q[1]}`;
};
const OPEN = new Set(PASSAGES.map(([a, b]) => key(a, b)));
type Seg = { x1: number; y1: number; x2: number; y2: number };
const WALLS: Seg[] = (() => {
  const w: Seg[] = [];
  for (let c = 0; c < COLS; c++)
    for (let r = 0; r < ROWS; r++) {
      if (c < COLS - 1 && !OPEN.has(key([c, r], [c + 1, r]))) w.push({ x1: (c + 1) * S, y1: r * S, x2: (c + 1) * S, y2: (r + 1) * S });
      if (r < ROWS - 1 && !OPEN.has(key([c, r], [c, r + 1]))) w.push({ x1: c * S, y1: (r + 1) * S, x2: (c + 1) * S, y2: (r + 1) * S });
    }
  w.push({ x1: 0, y1: 0, x2: COLS * S, y2: 0 });
  w.push({ x1: 0, y1: ROWS * S, x2: COLS * S, y2: ROWS * S });
  w.push({ x1: 0, y1: 0, x2: 0, y2: 2 * S }); // entrance gap at row 2 (left)
  w.push({ x1: 0, y1: 3 * S, x2: 0, y2: ROWS * S });
  w.push({ x1: COLS * S, y1: 0, x2: COLS * S, y2: S }); // exit gap at row 1 (right)
  w.push({ x1: COLS * S, y1: 2 * S, x2: COLS * S, y2: ROWS * S });
  return w;
})();
const ctr = (c: number, r: number): Pt => [(c + 0.5) * S, (r + 0.5) * S];
const P1: Pt[] = [ctr(-0.8, 2), ctr(3, 2)];
const P2: Pt[] = [ctr(3, 2), ctr(5, 2), ctr(5, 3), ctr(7, 3)];
const P4: Pt[] = [ctr(3, 2), ctr(3, 1), ctr(4, 1), ctr(4, 0), ctr(7, 0), ctr(7, 1), ctr(8.9, 1)];
const L1 = polyLen(P1);
const L2 = polyLen(P2);
const L4 = polyLen(P4);
const FORK = ctr(3, 2);
const DEAD = ctr(7, 3);

const Maze: React.FC<{
  f: number;
  at: number;
  slideAt: number;
  outAt: number;
  ph: { p1: [number, number]; p2: [number, number]; dead: number; p3: [number, number]; lastFork: number; p4: [number, number] };
  glowAt: number;
  labelAt: number;
}> = ({ f, at, slideAt, outAt, ph, glowAt, labelAt }) => {
  if (f < at) return null;
  const o = win(f, at, outAt, 12, 12);
  if (o <= 0) return null;
  const x0 = mix(960 - (COLS * S) / 2, 170, prog(f, slideAt, 22, EASE_IN_OUT));
  const e = (a: number, b: number) => prog(f, a, Math.max(1, b - a), EASE_IN_OUT);
  // runner progress along each leg
  const s1 = e(...ph.p1) * L1;
  const s2 = e(...ph.p2) * L2;
  const back = e(...ph.p3) * L2; // how far it has walked back along branch A
  const s4 = e(...ph.p4) * L4;
  let runner: Pt;
  let stack: Pt[]; // the current path (solid)
  let dashed: Pt[] = []; // abandoned trail (walked back over)
  if (f < ph.p2[0]) {
    runner = pointAt(P1, s1);
    stack = slicePoly(P1, 0, s1);
  } else if (f < ph.p3[0]) {
    runner = pointAt(P2, s2);
    stack = [...P1, ...slicePoly(P2, 0, s2).slice(1)];
  } else if (f < ph.p4[0]) {
    runner = pointAt(P2, L2 - back);
    stack = [...P1, ...slicePoly(P2, 0, L2 - back).slice(1)];
    dashed = slicePoly(P2, L2 - back, L2);
  } else {
    runner = pointAt(P4, s4);
    stack = [...P1, ...slicePoly(P4, 0, s4).slice(1)];
    dashed = P2;
  }
  const exited = f >= ph.p4[1];
  const runnerO = prog(f, ph.p1[0] - 6, 8) * (1 - prog(f, ph.p4[1] - 4, 8));
  const forkT = prog(f, ph.p1[1] - 2, 10);
  const forkPulse = f >= ph.lastFork - 6 && f < ph.lastFork + 40 ? pulse(f - ph.lastFork, 14) : 0;
  const deadT = prog(f, ph.dead, 10);
  const glow = f >= glowAt ? prog(f, glowAt, 14) * (0.55 + 0.45 * pulse(f, 26)) : 0;
  const exitT = exited ? prog(f, ph.p4[1] - 4, 12) : 0;
  const drawIn = (i: number, w: Seg) => prog(f, at + 2 + ((w.x1 + w.x2) / 2 / (COLS * S)) * 14 + (i % 3), 12);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <g transform={`translate(${x0} ${MAZE_Y})`}>
          {/* floor */}
          <rect x={0} y={0} width={COLS * S} height={ROWS * S} fill={alpha(C.text, 0.025)} opacity={prog(f, at, 14)} />
          {/* abandoned (walked-back) trail */}
          {dashed.length > 1 ? (
            <>
              {glow > 0 ? (
                <polyline points={ptsAttr(dashed)} fill="none" stroke={C.red} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" opacity={0.28 * glow} />
              ) : null}
              <polyline
                points={ptsAttr(dashed)}
                fill="none"
                stroke={glow > 0 ? C.red : alpha(C.text, 0.42)}
                strokeWidth={6}
                strokeDasharray="4 14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : null}
          {/* current path (solid) */}
          {stack.length > 1 ? (
            <polyline
              points={ptsAttr(stack)}
              fill="none"
              stroke={exited ? C.mint : C.red}
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={exited ? 0.85 : 0.75}
            />
          ) : null}
          {/* walls */}
          {WALLS.map((w, i) => {
            const t = drawIn(i, w);
            if (t <= 0) return null;
            return (
              <line
                key={i}
                x1={w.x1}
                y1={w.y1}
                x2={mix(w.x1, w.x2, t)}
                y2={mix(w.y1, w.y2, t)}
                stroke={alpha(C.text, 0.7)}
                strokeWidth={7}
                strokeLinecap="round"
              />
            );
          })}
          {/* fork marker */}
          {forkT > 0 ? (
            <g transform={`translate(${FORK[0]} ${FORK[1]})`} opacity={forkT}>
              <rect x={-15} y={-15} width={30} height={30} fill="none" stroke={C.amber} strokeWidth={4} transform="rotate(45)" />
              {forkPulse > 0 ? <circle r={30 + 16 * forkPulse} fill="none" stroke={C.amber} strokeWidth={3} opacity={1 - forkPulse} /> : null}
            </g>
          ) : null}
          {forkT > 0 ? (
            <text
              x={FORK[0]}
              y={FORK[1] + 40}
              textAnchor="middle"
              fill={C.amber}
              fontFamily={FONT.head}
              fontWeight={800}
              fontSize={22}
              letterSpacing={4}
              opacity={forkT}
            >
              {f >= ph.lastFork - 6 ? "LAST FORK" : "FORK"}
            </text>
          ) : null}
          {/* dead end: ✕ against the far wall, label in the open corridor just above */}
          {deadT > 0 ? (
            <g transform={`translate(${DEAD[0] + 30} ${DEAD[1]}) scale(${1.6 - 0.6 * deadT})`} opacity={deadT}>
              <line x1={-11} y1={-11} x2={11} y2={11} stroke={C.red} strokeWidth={5} strokeLinecap="round" />
              <line x1={11} y1={-11} x2={-11} y2={11} stroke={C.red} strokeWidth={5} strokeLinecap="round" />
            </g>
          ) : null}
          {deadT > 0 ? (
            <text x={DEAD[0]} y={DEAD[1] - 64} textAnchor="middle" fill={C.red} fontFamily={FONT.head} fontWeight={800} fontSize={24} letterSpacing={4} opacity={deadT}>
              DEAD END
            </text>
          ) : null}
          {/* runner */}
          {runnerO > 0 ? (
            <g transform={`translate(${runner[0]} ${runner[1]})`} opacity={runnerO}>
              <circle r={30} fill={alpha(C.red, 0.18)} />
              <circle r={17} fill={C.red} />
              <circle r={6} fill={C.text} />
            </g>
          ) : null}
          {/* entrance / exit labels */}
          <text
            x={-46}
            y={2.5 * S + 8}
            textAnchor="end"
            fill={C.muted}
            fontFamily={FONT.head}
            fontWeight={800}
            fontSize={24}
            letterSpacing={4}
            opacity={prog(f, at + 8, 12) * (1 - prog(f, slideAt, 8))}
          >
            START
          </text>
          <text
            x={COLS * S + 10}
            y={0.62 * S}
            fill={C.mint}
            fontFamily={FONT.head}
            fontWeight={800}
            fontSize={26}
            letterSpacing={4}
            opacity={prog(f, at + 8, 12)}
            style={{ filter: exitT > 0 ? `drop-shadow(0 0 ${10 * exitT}px ${C.mint})` : undefined }}
          >
            EXIT
          </text>
        </g>
      </svg>
      {/* "walk back" label under branch A (beat c) */}
      {f >= labelAt ? (
        <div
          style={{
            position: "absolute",
            left: x0 + 3 * S,
            top: MAZE_Y + ROWS * S + 18,
            opacity: prog(f, labelAt, 12),
            display: "flex",
            alignItems: "center",
            gap: 14,
            whiteSpace: "nowrap",
          }}
        >
          <svg width={70} height={24}>
            <line x1={66} y1={12} x2={8} y2={12} stroke={C.red} strokeWidth={4} strokeDasharray="4 8" strokeLinecap="round" />
            <path d="M 2 12 L 14 4 L 14 20 Z" fill={C.red} />
          </svg>
          <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 5, color: C.red }}>WALKING BACK = BACKTRACKING</span>
        </div>
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 *  "Where you'll use it" cards that orbit in during beat c                 *
 * ======================================================================= */
const UseCard: React.FC<{ f: number; at: number; outAt: number; y: number; title: string; idx: number; children: React.ReactNode }> = ({
  f,
  at,
  outAt,
  y,
  title,
  idx,
  children,
}) => {
  if (f < at) return null;
  const t = prog(f, at, 18, EASE_IN_OUT);
  const o = win(f, at, outAt, 10, 12);
  // swing in along an arc from behind the maze, then bob gently
  const ang = (1 - t) * 0.9;
  const dx = -Math.sin(ang) * 420;
  const dy = (1 - Math.cos(ang)) * 160 * (idx === 1 ? 0 : idx === 0 ? -1 : 1);
  const bob = Math.sin((f - at) / 22 + idx * 2.1) * 5;
  return (
    <div
      style={{
        position: "absolute",
        left: 1210,
        top: y,
        width: 580,
        height: 150,
        opacity: o,
        translate: `${dx}px ${dy + bob}px`,
        rotate: `${(1 - t) * -8}deg`,
      }}
    >
      <div style={{ position: "absolute", inset: 0, background: C.panel, clipPath: cut(18), borderLeft: `5px solid ${C.red}` }} />
      <div style={{ position: "absolute", left: 32, top: 22, fontFamily: FONT.display, fontSize: 60, lineHeight: 1, letterSpacing: 2, color: C.text }}>
        {title}
      </div>
      <div style={{ position: "absolute", left: 34, top: 92 }}>{children}</div>
    </div>
  );
};

const SudokuMini: React.FC = () => {
  const g = ["53·", "6··", "·98"];
  return (
    <div style={{ position: "absolute", left: 396, top: -76, display: "grid", gridTemplateColumns: "repeat(3, 40px)", gap: 4 }}>
      {g.join("").split("").map((ch, i) => (
        <div
          key={i}
          style={{
            width: 40,
            height: 40,
            border: `2px solid ${alpha(C.text, 0.35)}`,
            boxSizing: "border-box",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONT.mono,
            fontSize: 24,
            color: ch === "·" ? C.dim : C.text,
          }}
        >
          {ch === "·" ? "" : ch}
        </div>
      ))}
    </div>
  );
};

/* ======================================================================= *
 *  20 numbered chips + the ?? counter                                      *
 * ======================================================================= */
const N = 20;
const CHIP_W = 72;
const CHIP_GAP = 10;
const CHIPS_X = 960 - (N * CHIP_W + (N - 1) * CHIP_GAP) / 2;
const CHIPS_Y = 360;

const Chips: React.FC<{
  f: number;
  at: number;
  qAt: number;
  millionAt: number;
  toggleAt: number;
  freezeAt: number;
  x2At: number;
  powAt: number;
}> = ({ f, at, qAt, millionAt, toggleAt, freezeAt, x2At, powAt }) => {
  if (f < at) return null;
  // in/out toggling: each chip flips on its own pseudo-random clock while "in, or out" is spoken
  const stateAt = (i: number, fr: number) => {
    if (fr < toggleAt) return -1;
    const tick = Math.floor((Math.min(fr, freezeAt) - toggleAt) / (5 + (i % 4)));
    return rand(i * 97 + tick * 13) > 0.5 ? 1 : 0;
  };
  const qT = win(f, qAt, millionAt, 10, 8);
  const powT = prog(f, powAt, 16, EASE_IN_OUT);
  const count = countUp(f, millionAt, 34, 0, 1048576);
  const settling = f < millionAt + 34;
  const jitter = settling && f >= millionAt ? (rand(frameSeed(f)) - 0.5) * 10 : 0;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }}>
      <Caps x={CHIPS_X} y={CHIPS_Y - 56} size={26} color={C.muted} o={prog(f, at, 12)}>
        nums · 20 DISTINCT NUMBERS
      </Caps>
      {Array.from({ length: N }).map((_, i) => {
        const t = prog(f, at + i * 2, 10);
        const st = stateAt(i, f);
        const inC = st === 1;
        const outC = st === 0;
        return (
          <div key={i}>
            <div
              style={{
                position: "absolute",
                left: CHIPS_X + i * (CHIP_W + CHIP_GAP),
                top: CHIPS_Y,
                width: CHIP_W,
                height: 84,
                opacity: t * (outC ? 0.45 : 1),
                translate: `0px ${(1 - t) * 30}px`,
                background: inC ? alpha(C.mint, 0.22) : C.panelSolid,
                border: `3px solid ${inC ? C.mint : outC ? C.dim : alpha(C.text, 0.6)}`,
                clipPath: cut(10),
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: 5,
                fontFamily: FONT.display,
                fontSize: 44,
                color: inC ? C.mint : outC ? C.dim : C.text,
              }}
            >
              {i + 1}
            </div>
            {f >= x2At ? (
              <div
                style={{
                  position: "absolute",
                  left: CHIPS_X + i * (CHIP_W + CHIP_GAP),
                  width: CHIP_W,
                  top: CHIPS_Y + 94,
                  textAlign: "center",
                  fontFamily: FONT.display,
                  fontSize: 38,
                  lineHeight: 1,
                  color: C.amber,
                  opacity: prog(f, x2At + i * 1.5, 8),
                  translate: `0px ${(1 - prog(f, x2At + i * 1.5, 8)) * -10}px`,
                }}
              >
                ×2
              </div>
            ) : null}
          </div>
        );
      })}
      {/* IN / OUT legend while toggling */}
      <div
        style={{
          position: "absolute",
          left: CHIPS_X,
          top: CHIPS_Y + 104,
          display: "flex",
          gap: 26,
          opacity: win(f, toggleAt, x2At - 4, 10, 8),
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 26,
          letterSpacing: 5,
          whiteSpace: "nowrap",
        }}
      >
        <span style={{ color: C.mint }}>■ IN</span>
        <span style={{ color: C.dim }}>■ OUT</span>
        <span style={{ color: C.muted }}>· EVERY NUMBER, INDEPENDENTLY</span>
      </div>
      {/* ?? */}
      {qT > 0 ? (
        <div style={{ position: "absolute", left: 0, width: 1920, top: 560, textAlign: "center", opacity: qT }}>
          <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 30, letterSpacing: 10, color: C.muted }}>HOW MANY SUBSETS?</div>
          <div
            style={{
              fontFamily: FONT.display,
              fontSize: 220,
              lineHeight: 1,
              color: C.amber,
              textShadow: `0 0 ${24 + 24 * pulse(f, 30)}px ${alpha(C.amber, 0.55)}`,
            }}
          >
            ??
          </div>
        </div>
      ) : null}
      {/* the answer: 1,048,576 — then "2^20 =" slides in beside it */}
      {f >= millionAt ? (
        <>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: 1920,
              top: 600,
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              opacity: prog(f, millionAt, 10),
              fontFamily: FONT.display,
              fontSize: 190,
              lineHeight: 1,
              letterSpacing: 3,
              whiteSpace: "nowrap",
            }}
          >
            <div style={{ maxWidth: 420 * powT, overflow: "hidden", opacity: powT, color: C.amber, paddingTop: 70, marginTop: -70 }}>
              <span style={{ paddingRight: 40 }}>
                2<Sup>20</Sup> =
              </span>
            </div>
            <div
              style={{
                color: C.text,
                translate: `${jitter}px 0px`,
                textShadow: settling ? `${-jitter}px 0 ${alpha(C.cyan, 0.6)}, ${jitter}px 0 ${alpha(C.red, 0.6)}` : `0 0 40px ${alpha(C.text, 0.2)}`,
              }}
            >
              {fmtInt(count)}
            </div>
          </div>
          <Caps x={0} w={1920} align="center" y={815} size={30} color={C.muted} o={prog(f, millionAt + 20, 12)} ls={10}>
            {f >= powAt ? "TWO CHOICES, TWENTY TIMES" : "SUBSETS · ABOUT A MILLION"}
          </Caps>
        </>
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 *  Scene                                                                   *
 * ======================================================================= */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const cue = makeCue(T, "open");
  const f = T.frame;
  const ph = {
    p1: [cue("b", "At every fork") - 3, cue("b", "you pick a path") - 4] as [number, number],
    p2: [cue("b", "you pick a path") + 4, cue("b", "If it's a dead end") + 6] as [number, number],
    dead: cue("b", "dead end") - 4,
    p3: [cue("b", "you walk back") + 3, cue("b", "the last fork") + 12] as [number, number],
    lastFork: cue("b", "the last fork") + 10,
    p4: [cue("b", "and try the next path") + 2, cue("b", "next path") + 34] as [number, number],
  };
  const outAt = T.s.d - 6;
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />
      <Maze
        f={f}
        at={T.s.b}
        slideAt={cue("c", "backtracking") + 16}
        outAt={outAt}
        ph={ph}
        glowAt={cue("c", "That walking back")}
        labelAt={cue("c", "backtracking")}
      />
      <UseCard f={f} at={cue("c", "every subset")} outAt={outAt} y={270} title="EVERY SUBSET" idx={0}>
        <span style={{ fontFamily: FONT.mono, fontSize: 28, color: C.muted, whiteSpace: "nowrap" }}>[] [1] [2] [1,2] [3] …</span>
      </UseCard>
      <UseCard f={f} at={cue("c", "every permutation")} outAt={outAt} y={455} title="EVERY PERMUTATION" idx={1}>
        <span style={{ fontFamily: FONT.mono, fontSize: 28, color: C.muted, whiteSpace: "nowrap" }}>123 132 213 231 312 …</span>
      </UseCard>
      <UseCard f={f} at={cue("c", "every valid sudoku board")} outAt={outAt} y={640} title="EVERY SUDOKU" idx={2}>
        <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: C.muted, whiteSpace: "nowrap" }}>
          STUCK? WALK BACK.
        </span>
        <SudokuMini />
      </UseCard>
      {f < outAt + 12 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - prog(f, outAt, 12) }}>
          <Stamp text="THE PART EVERYONE FORGETS" at={cue("c", "everyone forgets")} x={170} y={880} size={52} rotate={-3} />
        </div>
      ) : null}
      <Chips
        f={f}
        at={cue("d", "An array has twenty numbers")}
        qAt={cue("d", "How many different subsets")}
        millionAt={cue("e", "About a million")}
        toggleAt={cue("e", "Each number is either in")}
        freezeAt={cue("e", "Two choices") - 4}
        x2At={cue("e", "Two choices")}
        powAt={cue("e", "Two to the twentieth")}
      />
    </>
  );
};
