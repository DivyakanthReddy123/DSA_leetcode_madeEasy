import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixColor, pop, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { ArrayRow } from "../../components/ArrayRow";
import { CodeBlock } from "../../components/CodeBlock";
import { Tree, layoutTree, TreeSpec } from "../../components/Tree";
import { EpisodeTitle, KeyLine, MatchCards, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { Arcs, ArcSpec, Badge, CellText, Coin, CodeText, colorAt, House, Layer, RecipeColumn, win } from "./parts";

/* ======================================================================= *
 * 01 · COLD OPEN — the change machine                                      *
 * ======================================================================= */
const HOP = { x: 150, y: 150, w: 720, h: 290 };
const HOP_Y = 318;
const HOP_R = 72;
const HOP_X: Record<number, number> = { 1: 290, 3: 510, 4: 730 };
const DISP = { x: 1050, y: 150, w: 720, h: 290 };
const GT = { x: 150, y: 490, w: 720, h: 290 };
const OT = { x: 1050, y: 490, w: 720, h: 290 };
const TRAY_CY = 625;
const TRAY_R = 60;
const G_X = [275, 425, 575];
const O_X = [1175, 1325];

const Box: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
  accent: string;
  title?: string;
  titleColor?: string;
  recessed?: boolean;
  children?: React.ReactNode;
}> = ({ x, y, w, h, t, accent, title, titleColor, recessed, children }) => {
  if (t <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: t, translate: `0px ${(1 - t) * 26}px` }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          clipPath: cut(20),
          background: recessed ? `linear-gradient(180deg, ${C.bgDeep} 0%, ${C.panelSolid} 100%)` : C.panel,
          boxShadow: recessed ? "inset 0 18px 40px rgba(0,0,0,0.55)" : undefined,
          border: recessed ? `2px solid ${alpha(accent, 0.45)}` : undefined,
          borderTop: `3px solid ${accent}`,
          boxSizing: "border-box",
        }}
      />
      {title ? (
        <div
          style={{
            position: "absolute",
            left: 28,
            top: 20,
            fontFamily: FONT.head,
            fontWeight: 800,
            fontSize: 22,
            letterSpacing: 5,
            color: titleColor ?? C.muted,
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </div>
      ) : null}
      {children}
    </div>
  );
};

/** A coin copy flying from the hopper into a tray (stays in the tray after landing). */
const FlyCoin: React.FC<{
  at: number;
  dur?: number;
  from: [number, number];
  to: [number, number];
  r0: number;
  r1: number;
  value: number;
  color: string;
  lift?: number;
  colorKeys?: { at: number; color: string }[];
}> = ({ at, dur = 16, from, to, r0, r1, value, color, lift = 70, colorKeys = [] }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, dur, EASE_IN_OUT);
  const x = mix(from[0], to[0], t);
  const y = mix(from[1], to[1], t) - Math.sin(Math.PI * t) * lift;
  const land = f >= at + dur ? 1 - prog(f, at + dur, 8) : 0;
  const col = colorAt(f, color, colorKeys);
  return <Coin x={x} y={y} r={mix(r0, r1, t)} value={value} color={col} scale={1 + 0.12 * land} glow={0.35 + 0.65 * land} />;
};

/** Brute force: a 3-way call fan that multiplies level by level. */
const BruteFan: React.FC<{ at: number; until: number; x0: number; cy: number }> = ({ at, until, x0, cy }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const out = prog(f, until, 10);
  if (out >= 1) return null;
  const dx = 230;
  const spread = [0, 50, 64, 70, 72];
  const rad = [10, 7, 5, 3.4, 2.2];
  const sw = [3, 2.4, 1.7, 1.1, 0.8];
  const pos = (L: number, k: number) => {
    const n = 3 ** L;
    return { x: x0 + L * dx, y: n === 1 ? cy : cy - spread[L] + (2 * spread[L] * k) / (n - 1) };
  };
  const els: React.ReactNode[] = [];
  for (let L = 0; L < 5; L++) {
    const tL = prog(f, at + L * 7, 9);
    if (tL <= 0) continue;
    const n = 3 ** L;
    for (let k = 0; k < n; k++) {
      const p = pos(L, k);
      if (L > 0) {
        const pp = pos(L - 1, Math.floor(k / 3));
        els.push(
          <line
            key={`e${L}-${k}`}
            x1={pp.x}
            y1={pp.y}
            x2={mix(pp.x, p.x, tL)}
            y2={mix(pp.y, p.y, tL)}
            stroke={alpha(C.red, 0.7)}
            strokeWidth={sw[L]}
          />,
        );
      }
      els.push(<circle key={`n${L}-${k}`} cx={p.x} cy={p.y} r={rad[L] * tL} fill={L === 0 ? C.text : C.red} />);
    }
  }
  return (
    <Layer style={{ opacity: 1 - out }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {els}
      </svg>
    </Layer>
  );
};

export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  // beat b — the machine
  const machineAt = T.s.b;
  const coinAt: Record<number, number> = { 1: T.word("b", "one,"), 3: T.word("b", "three,"), 4: T.word("b", "four.") };
  const sixAt = T.word("b", "six in change");
  const goalAt = T.word("b", "as few coins");
  // beat c — greedy
  const trayAt = T.s.c;
  const ruleAt = T.word("c", "grab the biggest");
  const drops = [T.word("c", "Four.") - 6, T.word("c", "Then one.") - 6, T.word("c", "Then one.", 1) - 6];
  const gVals = [4, 1, 1];
  const countAt = T.word("c", "Three coins");
  // beat d — pre-question
  const qAt = T.s.d + 4;
  // beat e — the reveal
  const optAt = T.s.e;
  const oDrops = [T.word("e", "Three plus") - 6, T.word("e", "plus three") - 6];
  const oCountAt = T.word("e", "plus three") + 14;
  const brokenAt = T.word("e", "and lost");
  const bruteAt = T.word("e", "Brute force");
  const boomAt = T.word("e", "explodes");
  const needAt = T.word("e", "We need");

  const tMachine = prog(f, machineAt, 14);
  const greedyCountCol = colorAt(f, C.text, [
    { at: qAt, color: C.amber },
    { at: brokenAt, color: C.red },
  ]);
  const bandOut = prog(f, needAt, 10);

  // which hopper coin is being "taken" right now (flash)
  const takes: { v: number; at: number; color: string }[] = [
    ...drops.map((at, i) => ({ v: gVals[i], at, color: C.red })),
    ...oDrops.map((at) => ({ v: 3, at, color: C.mint })),
  ];

  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* coin hopper */}
      <Box x={HOP.x} y={HOP.y} w={HOP.w} h={HOP.h} t={tMachine} accent={C.text} title="COIN HOPPER · UNLIMITED" />
      {[1, 3, 4].map((v) => {
        const at = coinAt[v];
        if (f < at) return null;
        const p = pop(f, at);
        let col: string = C.text;
        let glow = 0;
        for (const tk of takes) {
          if (tk.v !== v || f < tk.at) continue;
          // flash blooms in over 4 frames, then decays (it used to snap to full red/mint in one frame)
          const g = prog(f, tk.at, 4) * (1 - prog(f, tk.at + 4, 20));
          if (g > 0) {
            col = mixColor(C.text, tk.color, g);
            glow = Math.max(glow, g);
          }
        }
        return <Coin key={v} x={HOP_X[v]} y={HOP_Y} r={HOP_R} value={v} color={col} scale={Math.max(0, p)} glow={glow} />;
      })}

      {/* change-due display */}
      <Box x={DISP.x} y={DISP.y} w={DISP.w} h={DISP.h} t={tMachine} accent={C.red} title="CHANGE DUE">
        {f >= sixAt ? (
          <div
            style={{
              position: "absolute",
              left: 40,
              top: 52,
              width: 250,
              textAlign: "center",
              fontFamily: FONT.display,
              fontSize: 210,
              lineHeight: 1,
              color: C.red,
              textShadow: `0 0 ${30 + 14 * pulse(f, 40)}px ${alpha(C.red, 0.55)}`,
              opacity: prog(f, sixAt, 8),
              scale: String(1.5 - 0.5 * prog(f, sixAt, 10)),
            }}
          >
            6
          </div>
        ) : null}
        <div style={{ position: "absolute", left: 318, top: 70, width: 2, height: 180, background: C.line, opacity: prog(f, sixAt, 12) }} />
        {f >= goalAt ? (
          <div style={{ position: "absolute", left: 350, top: 92, opacity: prog(f, goalAt, 12), translate: `${(1 - prog(f, goalAt, 12)) * 20}px 0px` }}>
            <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 6, color: C.muted }}>GOAL</div>
            <div style={{ fontFamily: FONT.display, fontSize: 80, lineHeight: 1, color: C.text, marginTop: 8, whiteSpace: "nowrap" }}>FEWEST COINS</div>
            <div style={{ fontFamily: FONT.head, fontWeight: 600, fontSize: 24, letterSpacing: 3, color: C.muted, marginTop: 10, whiteSpace: "nowrap" }}>
              COINS: 1 · 3 · 4
            </div>
          </div>
        ) : null}
      </Box>

      {/* greedy tray */}
      <Box
        x={GT.x}
        y={GT.y}
        w={GT.w}
        h={GT.h}
        t={prog(f, trayAt, 14)}
        accent={C.red}
        recessed
        title={f >= ruleAt ? "GREEDY · BIGGEST COIN THAT FITS" : "CHANGE TRAY"}
        titleColor={f >= ruleAt ? C.red : C.muted}
      >
        {G_X.map((x, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - GT.x - TRAY_R,
              top: TRAY_CY - GT.y - TRAY_R,
              width: TRAY_R * 2,
              height: TRAY_R * 2,
              borderRadius: "50%",
              border: `2px dashed ${alpha(C.text, 0.18)}`,
              boxSizing: "border-box",
            }}
          />
        ))}
        <div style={{ position: "absolute", left: 25, width: 500, top: 206, textAlign: "center", fontFamily: FONT.mono, fontSize: 34, color: C.text, whiteSpace: "pre" }}>
          <span style={{ opacity: prog(f, drops[0] + 16, 8) }}>4</span>
          <span style={{ opacity: prog(f, drops[1] + 16, 8) }}> + 1</span>
          <span style={{ opacity: prog(f, drops[2] + 16, 8) }}> + 1</span>
          <span style={{ opacity: prog(f, drops[2] + 24, 8), color: C.muted }}> = 6</span>
        </div>
        {f >= countAt ? (
          <div style={{ position: "absolute", left: 510, top: 60, width: 200, textAlign: "center", opacity: prog(f, countAt, 10) }}>
            <div
              style={{
                fontFamily: FONT.display,
                fontSize: 124,
                lineHeight: 1,
                color: greedyCountCol,
                scale: String(1.3 - 0.3 * prog(f, countAt, 10)),
                textShadow: f >= qAt && f < brokenAt ? `0 0 ${16 + 16 * pulse(f, 28)}px ${alpha(C.amber, 0.6)}` : undefined,
              }}
            >
              3
            </div>
            <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 6, color: greedyCountCol, marginTop: -4 }}>COINS</div>
          </div>
        ) : null}
      </Box>

      {/* optimal tray */}
      <Box x={OT.x} y={OT.y} w={OT.w} h={OT.h} t={prog(f, optAt, 14)} accent={C.mint} recessed title="OPTIMAL · TRUE MINIMUM" titleColor={C.mint}>
        {O_X.map((x, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - OT.x - TRAY_R,
              top: TRAY_CY - OT.y - TRAY_R,
              width: TRAY_R * 2,
              height: TRAY_R * 2,
              borderRadius: "50%",
              border: `2px dashed ${alpha(C.mint, 0.25)}`,
              boxSizing: "border-box",
            }}
          />
        ))}
        <div style={{ position: "absolute", left: 0, width: 400, top: 206, textAlign: "center", fontFamily: FONT.mono, fontSize: 34, color: C.text, whiteSpace: "pre" }}>
          <span style={{ opacity: prog(f, oDrops[0] + 18, 8) }}>3</span>
          <span style={{ opacity: prog(f, oDrops[1] + 18, 8) }}> + 3</span>
          <span style={{ opacity: prog(f, oDrops[1] + 26, 8), color: C.muted }}> = 6</span>
        </div>
        {f >= oCountAt ? (
          <div style={{ position: "absolute", left: 470, top: 60, width: 200, textAlign: "center", opacity: prog(f, oCountAt, 10) }}>
            <div
              style={{
                fontFamily: FONT.display,
                fontSize: 124,
                lineHeight: 1,
                color: C.mint,
                scale: String(1.3 - 0.3 * prog(f, oCountAt, 10)),
                textShadow: `0 0 ${18 + 10 * pulse(f, 34)}px ${alpha(C.mint, 0.5)}`,
              }}
            >
              2
            </div>
            <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 6, color: C.mint, marginTop: -4 }}>COINS</div>
          </div>
        ) : null}
      </Box>

      {/* flying coins */}
      {drops.map((at, i) => (
        <FlyCoin
          key={`g${i}`}
          at={at}
          from={[HOP_X[gVals[i]], HOP_Y]}
          to={[G_X[i], TRAY_CY]}
          r0={HOP_R}
          r1={TRAY_R}
          value={gVals[i]}
          color={C.red}
          lift={50}
          colorKeys={[{ at: brokenAt, color: C.dim }]}
        />
      ))}
      {oDrops.map((at, i) => (
        <FlyCoin key={`o${i}`} at={at} dur={22} from={[HOP_X[3], HOP_Y]} to={[O_X[i], TRAY_CY]} r0={HOP_R} r1={TRAY_R} value={3} color={C.mint} lift={110} />
      ))}

      {/* pre-question */}
      {f >= qAt ? (
        <div
          style={{
            position: "absolute",
            left: 704,
            top: 436,
            width: 120,
            textAlign: "center",
            fontFamily: FONT.display,
            fontSize: 120,
            lineHeight: 1,
            color: C.amber,
            opacity: prog(f, qAt, 10) * (1 - prog(f, brokenAt - 6, 10)),
            scale: String(0.5 + 0.5 * pop(f, qAt)),
            textShadow: `0 0 ${20 + 20 * pulse(f, 30)}px ${alpha(C.amber, 0.6)}`,
          }}
        >
          ??
        </div>
      ) : null}
      <Stamp text="BROKEN" at={brokenAt} x={GT.x + 120} y={GT.y + 96} size={100} rotate={-9} />

      {/* brute force explodes */}
      <BruteFan at={bruteAt} until={needAt} x0={200} cy={884} />
      {f >= bruteAt ? (
        <div style={{ position: "absolute", left: 1220, top: 808, opacity: prog(f, bruteAt, 10) * (1 - bandOut), whiteSpace: "nowrap" }}>
          <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 5, color: C.red }}>BRUTE FORCE · TRY EVERY COIN</div>
          <div style={{ fontFamily: FONT.display, fontSize: 54, lineHeight: 1, color: C.text, marginTop: 12, letterSpacing: 1 }}>
            {["1", "3", "9", "27", "81"].map((n, L) => (
              <span key={n} style={{ opacity: prog(f, bruteAt + L * 7, 8) }}>
                {L > 0 ? <span style={{ color: C.red }}> → </span> : null}
                {n}
              </span>
            ))}
            <span style={{ opacity: prog(f, bruteAt + 36, 8), color: C.red }}> …</span>
          </div>
        </div>
      ) : null}
      <Layer style={{ opacity: 1 - bandOut }}>
        <Stamp text="EXPLODES" at={boomAt} x={780} y={826} size={62} rotate={-6} />
      </Layer>
      <KeyLine at={needAt} y={846} size={60}>
        We need something better: <span style={{ color: C.red }}>a recipe.</span>
      </KeyLine>
    </>
  );
};

/* ======================================================================= *
 * 02 · THE LAST MOVE                                                       *
 * ======================================================================= */
const LMX = (i: number) => 330 + i * 210;
const LMY = 600;
const LMR = 50;
const LM_ARC_Y = LMY - LMR - 8;

const BEST_TREE: TreeSpec = {
  id: "r",
  label: "best(6)",
  children: [
    {
      id: "r5",
      label: "best(5)",
      children: [
        { id: "r54", label: "best(4)" },
        { id: "r52", label: "best(2)" },
        { id: "r51", label: "best(1)" },
      ],
    },
    {
      id: "r3",
      label: "best(3)",
      children: [
        { id: "r32", label: "best(2)" },
        { id: "r30", label: "best(0)" },
      ],
    },
    { id: "r2", label: "best(2)", children: [{ id: "r21", label: "best(1)" }] },
  ],
};

export const LastMove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const lineAt = T.s.a + 4;
  const chipAt = T.word("a", "Think about");
  const targetAt = T.word("a", "the last move");
  const sixAt = T.word("b", "make six");
  const arcAt: Record<number, number> = { 5: T.word("b", "was a one"), 3: T.word("b", "was a three"), 2: T.word("b", "was a four") };
  const subAt: Record<number, number> = { 5: T.word("b", "make five"), 3: T.word("b", "make three"), 2: T.word("b", "make two") };
  const f6At = T.s.c + 4;
  const candAt = T.word("c", "try all three");
  const minAt = T.word("c", "keep the minimum");
  const oneAt = T.word("c", "one coin, plus");
  const smallAt = T.word("c", "the smallest");
  const dAt = T.s.d;
  const lvl1 = T.word("d", "each of those");
  const sameAt = T.word("d", "same question");
  const lvl2 = T.word("d", "smaller amount");
  const recAt = T.word("d", "recursion");
  const overlapAt = T.word("d", "overlap");
  const dpAt = T.word("d", "So that's");

  const lineOut = prog(f, dAt, 12);
  const move = prog(f, dAt + 2, 20, EASE_IN_OUT);

  const stationColor = (i: number): string => {
    if (i === 6) return colorAt(f, C.muted, [{ at: targetAt, color: C.red }]);
    if (subAt[i] !== undefined) return colorAt(f, C.muted, [{ at: subAt[i], color: C.cyan }]);
    return C.muted;
  };

  // the shortest arc lands left-most on station 6 so the nested arcs never cross near the target
  const endDx: Record<number, number> = { 5: -20, 3: 0, 2: 20 };
  const arcs: ArcSpec[] = [5, 3, 2].map((k) => {
    const x2 = LMX(6) + endDx[k];
    return {
      x1: LMX(k),
      x2,
      y: LM_ARC_Y,
      h: 40 + 0.26 * (x2 - LMX(k)),
      at: arcAt[k],
      color: C.cyan,
      label: `+${6 - k}`,
      labelSize: 34,
      labelT: k === 5 ? 0.3 : 0.5,
      keys: [{ at: candAt, color: C.amber }, { at: oneAt, color: C.cyan }],
    };
  });

  const tree = layoutTree(BEST_TREE, { x: 340, y: 440, w: 1240, h: 390 });
  const rep2 = { at: overlapAt, color: C.amber, badge: "×3" };
  const rep1 = { at: overlapAt + 6, color: C.amber, badge: "×2" };

  const part = (at: number, color: string, text: string) => (
    <span style={{ color, opacity: prog(f, at, 10) }}>{text}</span>
  );
  const minGlow = prog(f, smallAt, 12);

  return (
    <>
      <Layer style={{ opacity: 1 - lineOut, translate: `0px ${-30 * lineOut}px` }}>
        {f >= chipAt ? (
          <div style={{ position: "absolute", left: 130, top: 244, opacity: prog(f, chipAt, 12), translate: `${(1 - prog(f, chipAt, 12)) * -20}px 0px` }}>
            <Chip text="THE CLIMBING-STAIRS TRICK: THINK ABOUT THE LAST MOVE" color={C.red} size={24} />
          </div>
        ) : null}
        <div
          style={{
            position: "absolute",
            left: 130,
            top: LMY - 14,
            fontFamily: FONT.head,
            fontWeight: 800,
            fontSize: 24,
            letterSpacing: 5,
            color: C.muted,
            opacity: prog(f, lineAt, 12),
          }}
        >
          AMOUNT
        </div>
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          <line
            x1={LMX(0)}
            y1={LMY}
            x2={mix(LMX(0), LMX(6), prog(f, lineAt, 24, EASE_IN_OUT))}
            y2={LMY}
            stroke={C.line}
            strokeWidth={4}
          />
        </svg>
        <Arcs arcs={arcs} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const t = prog(f, lineAt + i * 3, 10);
          if (t <= 0) return null;
          const col = stationColor(i);
          const lit = col !== C.muted;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: LMX(i) - LMR,
                top: LMY - LMR,
                width: LMR * 2,
                height: LMR * 2,
                borderRadius: "50%",
                border: `4px solid ${col}`,
                background: lit ? mixColor(C.panelSolid, col, 0.16) : C.panelSolid,
                boxShadow: lit ? `0 0 ${18 + (i === 6 ? 10 * pulse(f, 30) : 0)}px ${alpha(col, 0.45)}` : undefined,
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONT.display,
                fontSize: 58,
                lineHeight: 1,
                paddingTop: 6,
                color: lit ? col : C.text,
                opacity: t,
                scale: String(0.6 + 0.4 * t),
              }}
            >
              {i}
            </div>
          );
        })}
        {[6, 5, 3, 2].map((i) => {
          const at = i === 6 ? sixAt : subAt[i];
          if (f < at) return null;
          const t = prog(f, at, 10);
          return (
            <div
              key={`b${i}`}
              style={{
                position: "absolute",
                left: LMX(i) - 100,
                width: 200,
                top: LMY + LMR + 14,
                textAlign: "center",
                fontFamily: FONT.mono,
                fontWeight: 700,
                fontSize: 30,
                color: i === 6 ? C.red : C.cyan,
                opacity: t,
                translate: `0px ${(1 - t) * -10}px`,
              }}
            >
              best({i})
            </div>
          );
        })}
      </Layer>

      {/* the formula */}
      {f >= f6At ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: mix(780, 250, move),
            textAlign: "center",
            fontFamily: FONT.mono,
            fontWeight: 700,
            fontSize: mix(46, 40, move),
            whiteSpace: "pre",
            color: C.text,
          }}
        >
          {part(f6At, C.red, "best(6)")}
          {part(f6At, C.muted, " = ")}
          {part(oneAt, C.mint, "1 + ")}
          <span
            style={{
              background: alpha(C.amber, 0.13 * minGlow),
              boxShadow: minGlow > 0 ? `0 0 0 3px ${alpha(C.amber, 0.7 * minGlow)}` : undefined,
              padding: "2px 6px",
            }}
          >
            {part(minAt, C.amber, "min(")}
            {part(candAt, C.cyan, "best(5)")}
            {part(candAt + 6, C.muted, ", ")}
            {part(candAt + 6, C.cyan, "best(3)")}
            {part(candAt + 12, C.muted, ", ")}
            {part(candAt + 12, C.cyan, "best(2)")}
            {part(minAt, C.amber, ")")}
          </span>
        </div>
      ) : null}
      {f >= oneAt && f < dAt + 10 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: 862,
            textAlign: "center",
            fontFamily: FONT.head,
            fontWeight: 700,
            fontSize: 28,
            letterSpacing: 4,
            color: C.muted,
            opacity: prog(f, oneAt + 8, 12) * (1 - lineOut),
          }}
        >
          <span style={{ color: C.mint }}>ONE LAST COIN</span> + <span style={{ color: C.amber }}>THE SMALLEST OF THE THREE ANSWERS</span>
        </div>
      ) : null}

      {/* recursion tree with overlapping subproblems */}
      {f >= dAt ? (
        <Tree
          layout={tree}
          appear={{
            r: dAt + 12,
            r5: lvl1,
            r3: lvl1 + 5,
            r2: lvl1 + 10,
            r54: lvl2,
            r52: lvl2 + 4,
            r51: lvl2 + 8,
            r32: lvl2 + 12,
            r30: lvl2 + 16,
            r21: lvl2 + 20,
          }}
          marks={{ r: { at: dAt + 12, color: C.red }, r2: rep2, r52: rep2, r32: rep2, r51: rep1, r21: rep1 }}
          nodeW={200}
          nodeH={64}
          fontSize={30}
        />
      ) : null}
      {f >= sameAt ? (
        <div
          style={{
            position: "absolute",
            left: 130,
            top: 480,
            fontFamily: FONT.head,
            fontWeight: 700,
            fontSize: 26,
            letterSpacing: 4,
            color: C.muted,
            opacity: prog(f, sameAt, 12),
            whiteSpace: "nowrap",
          }}
        >
          SAME QUESTION · SMALLER AMOUNT
        </div>
      ) : null}
      {f >= recAt ? (
        <div style={{ position: "absolute", left: 130, top: 410, display: "flex", gap: 14, alignItems: "center" }}>
          {[
            { at: recAt, text: "RECURSION", color: C.cyan, solid: false },
            { at: overlapAt, text: "+ OVERLAP", color: C.amber, solid: false },
            { at: dpAt, text: "= DP", color: C.red, solid: true },
          ].map((c) => {
            const t = f >= c.at ? prog(f, c.at, 10) : 0;
            return (
              <div key={c.text} style={{ opacity: t, scale: String(0.7 + 0.3 * t) }}>
                <Chip text={c.text} color={c.color} solid={c.solid} size={30} />
              </div>
            );
          })}
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 03 · THE 5-STEP RECIPE — loadout slots                                   *
 * ======================================================================= */
const STEPS = [
  { key: "S", name: "STATE", prompt: "WHAT dp[i] MEANS", code: ["dp[a]"], gloss: ["fewest coins that", "make amount a"] },
  { key: "T", name: "TRANSITION", prompt: "THE LAST MOVE", code: ["dp[a] =", "1 + min(dp[a - c])"], gloss: ["for every coin c"] },
  { key: "B", name: "BASE", prompt: "KNOWN FOR FREE", code: ["dp[0] = 0"], gloss: ["making 0 takes 0 coins"] },
  { key: "O", name: "ORDER", prompt: "SMALL → BIG", code: ["a = 1 → amount"], gloss: ["one up to the target"] },
  { key: "A", name: "ANSWER", prompt: "WHICH STATE · COST", code: ["dp[amount]"], gloss: ["time = states × work"] },
];
const SLOT_W = 300;
const SLOT_X = (i: number) => 130 + i * 340;
const SLOT_Y = 300;
const SLOT_H = 320;
const CARD_Y = 646;
const CARD_H = 168;

const SlotTile: React.FC<{
  i: number;
  appear: number;
  lockAt: number;
  doneAt: number;
  glowAt: number;
  step: (typeof STEPS)[number];
  promptPulseAt?: number;
}> = ({ i, appear, lockAt, doneAt, glowAt, step, promptPulseAt }) => {
  const f = useCurrentFrame();
  const tIn = prog(f, appear, 14);
  if (tIn <= 0) return null;
  const locked = f >= lockAt;
  const col = colorAt(f, C.dim, [
    { at: lockAt, color: C.red },
    { at: doneAt, color: C.mint },
    { at: glowAt, color: C.red },
  ]);
  const flash = locked ? 1 - prog(f, lockAt, 16) : 0;
  const isCurrent = locked && f < doneAt;
  const glowing = f >= glowAt;
  const glow = glowing ? 0.65 + 0.35 * pulse(f - glowAt, 30) : isCurrent ? 0.55 : 0;
  const s = locked ? 0.93 + 0.07 * pop(f, lockAt) : 1;
  const tLock = prog(f, lockAt, 12);
  const pp = promptPulseAt !== undefined && f >= promptPulseAt && f < doneAt ? pulse(f - promptPulseAt, 26) : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: SLOT_X(i),
        top: SLOT_Y,
        width: SLOT_W,
        height: SLOT_H,
        opacity: tIn,
        translate: `0px ${(1 - tIn) * 40}px`,
        scale: String(s),
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          clipPath: cut(22),
          background: locked ? `linear-gradient(165deg, ${alpha(col, 0.2)}, ${C.panelSolid} 60%)` : alpha(C.panelSolid, 0.55),
          border: locked ? `3px solid ${col}` : `3px dashed ${C.line}`,
          boxSizing: "border-box",
          boxShadow: glow > 0 ? `inset 0 0 ${40 * glow}px ${alpha(col, 0.25)}` : undefined,
        }}
      />
      {flash > 0 ? <div style={{ position: "absolute", inset: 0, clipPath: cut(22), background: alpha(C.text, 0.35 * flash) }} /> : null}
      <div
        style={{
          position: "absolute",
          left: 20,
          top: 18,
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 20,
          letterSpacing: 4,
          color: locked ? col : C.dim,
          whiteSpace: "nowrap",
        }}
      >
        STEP 0{i + 1}
      </div>
      <div
        style={{
          position: "absolute",
          right: 18,
          top: 14,
          width: 34,
          height: 34,
          border: `2px solid ${locked ? alpha(col, 0.8) : C.line}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 20,
          color: locked ? C.text : C.dim,
          boxSizing: "border-box",
        }}
      >
        {i + 1}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: SLOT_W,
          top: 48,
          textAlign: "center",
          fontFamily: FONT.display,
          fontSize: 168,
          lineHeight: 1,
          color: locked ? col : alpha(C.text, 0.07),
          textShadow: glow > 0 ? `0 0 ${24 + 30 * glow}px ${alpha(col, 0.7 * glow)}` : undefined,
          scale: glowing ? String(1 + 0.12 * (1 - prog(f, glowAt, 14))) : undefined,
        }}
      >
        {locked ? step.key : "?"}
      </div>
      {locked ? (
        <>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: SLOT_W,
              top: 214,
              textAlign: "center",
              fontFamily: FONT.display,
              fontSize: 52,
              lineHeight: 1,
              letterSpacing: 1,
              color: C.text,
              opacity: tLock,
              translate: `0px ${(1 - tLock) * 14}px`,
            }}
          >
            {step.name}
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: SLOT_W,
              top: 276,
              textAlign: "center",
              fontFamily: FONT.head,
              fontWeight: 700,
              fontSize: 22,
              letterSpacing: 3,
              color: pp > 0 ? mixColor(C.muted, C.red, pp) : C.muted,
              opacity: prog(f, lockAt + 6, 10),
              whiteSpace: "nowrap",
            }}
          >
            {step.prompt}
          </div>
        </>
      ) : null}
      {f >= doneAt && f < glowAt ? (
        <div
          style={{
            position: "absolute",
            right: 60,
            top: 14,
            fontFamily: FONT.head,
            fontWeight: 800,
            fontSize: 20,
            letterSpacing: 3,
            color: C.mint,
            opacity: prog(f, doneAt, 10),
          }}
        >
          LOCKED
        </div>
      ) : null}
    </div>
  );
};

const ExampleCard: React.FC<{ i: number; codeAt: number; glossAt: number; step: (typeof STEPS)[number]; color: string }> = ({
  i,
  codeAt,
  glossAt,
  step,
  color,
}) => {
  const f = useCurrentFrame();
  if (f < codeAt) return null;
  const t = prog(f, codeAt, 12);
  const g = prog(f, glossAt, 12);
  return (
    <div
      style={{
        position: "absolute",
        left: SLOT_X(i),
        top: CARD_Y,
        width: SLOT_W,
        height: CARD_H,
        opacity: t,
        translate: `0px ${(1 - t) * -18}px`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: alpha("#0B141C", 0.92),
          borderLeft: `4px solid ${color}`,
          clipPath: cut(14),
        }}
      />
      <div style={{ position: "absolute", left: 22, top: 18, right: 14 }}>
        {step.code.map((c, k) => (
          <div key={k} style={{ height: 36, whiteSpace: "nowrap" }}>
            <CodeText text={c} size={24} />
          </div>
        ))}
        {step.gloss.map((gl, k) => (
          <div
            key={`g${k}`}
            style={{
              fontFamily: FONT.head,
              fontWeight: 600,
              fontSize: 28,
              lineHeight: "34px",
              color: C.text,
              opacity: g,
              whiteSpace: "nowrap",
            }}
          >
            {gl}
          </div>
        ))}
      </div>
    </div>
  );
};

export const Recipe: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const creditAt = T.word("a", "inspired by");
  const lockAt = [T.word("b", "State."), T.word("c", "Transition."), T.word("d", "Base."), T.word("e", "Order."), T.word("f", "Answer.")];
  const doneAt = [lockAt[1], lockAt[2], lockAt[3], lockAt[4], T.s.g];
  const codeAt = [T.word("b", "For coins"), T.word("c", "D P of a is one"), T.word("d", "Making zero"), T.word("e", "Here, amounts"), T.word("f", "D P of the target")];
  const glossAt = [T.word("b", "fewest coins"), T.word("c", "over every coin"), T.word("d", "Making zero"), T.word("e", "up to the target"), T.word("f", "the complexity")];
  const glowAt = [T.word("g", "State."), T.word("g", "Transition."), T.word("g", "Base."), T.word("g", "Order."), T.word("g", "Answer.")];
  const sayAt = T.word("g", "Say it");
  const coinChipAt = codeAt[0];
  const railY = 850;
  const railP = (() => {
    if (f < glowAt[0]) return -1;
    let k = 0;
    for (let j = 0; j < 5; j++) if (f >= glowAt[j]) k = j;
    const next = k < 4 ? prog(f, glowAt[k], 10) : 1;
    return k - 1 + next;
  })();
  return (
    <>
      {f >= creditAt ? (
        <div style={{ position: "absolute", left: 130, top: 240, opacity: prog(f, creditAt, 12) }}>
          <Chip text="INSPIRED BY MIT 6.006" color={C.muted} size={22} />
        </div>
      ) : null}
      {f >= coinChipAt ? (
        <div style={{ position: "absolute", right: 130, top: 240, opacity: prog(f, coinChipAt, 12) }}>
          <Chip text="EXAMPLE · COIN CHANGE, COINS [1, 3, 4]" color={C.amber} size={22} />
        </div>
      ) : null}
      {STEPS.map((st, i) => (
        <SlotTile
          key={st.key}
          i={i}
          appear={T.s.a + 8 + i * 5}
          lockAt={lockAt[i]}
          doneAt={doneAt[i]}
          glowAt={glowAt[i]}
          step={st}
          promptPulseAt={i === 1 ? T.word("c", "Think about") : undefined}
        />
      ))}
      {STEPS.map((st, i) => (
        <ExampleCard
          key={`c${st.key}`}
          i={i}
          codeAt={codeAt[i]}
          glossAt={glossAt[i]}
          step={st}
          color={colorAt(f, C.red, [{ at: doneAt[i], color: C.mint }])}
        />
      ))}
      {f >= glowAt[0] ? (
        <Layer>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={SLOT_X(0) + SLOT_W / 2} y1={railY} x2={SLOT_X(4) + SLOT_W / 2} y2={railY} stroke={C.line} strokeWidth={4} />
            {railP > 0 ? (
              <line
                x1={SLOT_X(0) + SLOT_W / 2}
                y1={railY}
                x2={SLOT_X(0) + SLOT_W / 2 + 340 * Math.min(4, railP)}
                y2={railY}
                stroke={C.red}
                strokeWidth={5}
                style={{ filter: `drop-shadow(0 0 8px ${alpha(C.red, 0.8)})` }}
              />
            ) : null}
            {[0, 1, 2, 3, 4].map((j) => {
              const lit = f >= glowAt[j];
              return (
                <rect
                  key={j}
                  x={SLOT_X(j) + SLOT_W / 2 - 9}
                  y={railY - 9}
                  width={18}
                  height={18}
                  fill={lit ? C.red : C.bg}
                  stroke={lit ? C.red : C.line}
                  strokeWidth={3}
                  transform={`rotate(45 ${SLOT_X(j) + SLOT_W / 2} ${railY})`}
                />
              );
            })}
          </svg>
        </Layer>
      ) : null}
      {f >= sayAt ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: 880,
            textAlign: "center",
            fontFamily: FONT.head,
            fontWeight: 800,
            fontSize: 36,
            letterSpacing: 12,
            color: C.text,
            opacity: prog(f, sayAt, 12),
            translate: `0px ${(1 - prog(f, sayAt, 12)) * 16}px`,
          }}
        >
          SAY IT UNTIL IT&apos;S <span style={{ color: C.red }}>BORING.</span>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 04 · HOUSE ROBBER (LC 198)                                               *
 * ======================================================================= */
const RB = { x0: 230, cw: 150, gap: 40, y: 640, ch: 130 };
const rbx = (i: number) => RB.x0 + i * (RB.cw + RB.gap) + RB.cw / 2;
const HOUSE_TOP = 296;
const CASH = [2, 7, 9, 3, 1];
const DPV = [2, 7, 11, 11, 12];
const ROB_Y = RB.y - 8;
const SKIP_Y = RB.y + RB.ch + 8;
const ROB_H = 96;
const SKIP_H = 50;

type HouseWin = { from: number; to?: number; color: string; fill?: number; glow?: number };
const houseLook = (f: number, wins: HouseWin[]) => {
  let color: string = C.muted;
  let fill = 0;
  let glow = 0;
  for (const w of wins) {
    const v = win(f, w.from, w.to ?? Infinity, 8, 8);
    if (v <= 0) continue;
    color = mixColor(color, w.color, v);
    fill = mix(fill, w.fill ?? 0.4, v);
    glow = mix(glow, w.glow ?? 0.6, v);
  }
  return { color, fill, glow };
};

export const Robber: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  // a
  const hdrAt = T.word("a", "House Robber");
  const slotsAt = T.word("a", "run the recipe");
  const housesAt = T.word("a", "Houses in a row");
  const cashAt = T.word("a", "each with some cash");
  const alarmAt = T.word("a", "Rob two neighbors");
  const maxAt = T.word("a", "Maximize");
  // b
  const rowAt = T.s.b;
  const stateLineAt = T.word("b", "D P of i is");
  const bandAt = T.word("b", "up to and including");
  // c
  const lastAt = T.word("c", "the last house");
  const robAt = T.word("c", "rob it");
  const offAt = T.word("c", "off-limits");
  const skipAt = T.word("c", "skip it");
  const biggerAt = T.word("c", "Take the bigger");
  // d
  const base0Line = T.word("d", "D P of zero");
  const d0At = T.word("d", "the first house");
  const base1Line = T.word("d", "D P of one");
  const d1At = T.word("d", "better of the first two");
  // e
  const sweepAt = T.word("e", "left to right");
  const twoAt = T.word("e", "Two.");
  const sevenAt = T.word("e", "Seven.");
  const thirdAt = T.word("e", "the third house");
  const rob2At = T.word("e", "rob it for");
  const skip2At = T.word("e", "skip it for");
  const fill2At = T.word("e", "Eleven.");
  // f / g
  const qAt = T.s.f;
  const fill3At = T.s.g + 2;
  const rob3At = T.word("g", "Robbing the fourth");
  const skip3At = T.word("g", "Skipping keeps");
  const last2At = T.word("g", "Then the last house");
  const rob4At = T.word("g", "one plus eleven");
  const skip4At = T.word("g", "versus eleven");
  const fill4At = T.word("g", "Twelve.");
  // h
  const ansAt = T.word("h", "D P of the last house");
  const h0At = T.word("h", "Two,");
  const h2At = T.word("h", "plus nine");
  const h4At = T.word("h", "plus one");
  const linAt = T.word("h", "Linear time");
  const backAt = T.word("h", "look back two");
  const constAt = T.word("h", "constant space");

  const looks: HouseWin[][] = [
    [
      { from: d0At, to: d0At + 45, color: C.mint },
      { from: twoAt, to: twoAt + 18, color: C.red, glow: 0.3, fill: 0.15 },
      { from: h0At, color: C.mint, fill: 0.55, glow: 0.8 },
    ],
    [
      { from: alarmAt, to: maxAt, color: C.red, glow: 0.9 },
      { from: d1At, to: d1At + 45, color: C.mint },
      { from: sevenAt, to: sevenAt + 18, color: C.red, glow: 0.3, fill: 0.15 },
    ],
    [
      { from: alarmAt, to: maxAt, color: C.red, glow: 0.9 },
      { from: thirdAt, to: fill2At, color: C.red },
      { from: fill2At, to: fill2At + 40, color: C.mint },
      { from: h2At, color: C.mint, fill: 0.55, glow: 0.8 },
    ],
    [
      { from: qAt, to: fill3At, color: C.amber },
      { from: rob3At, to: last2At, color: C.red },
    ],
    [
      { from: lastAt, to: T.s.d, color: C.red },
      { from: last2At, to: fill4At, color: C.red },
      { from: fill4At, to: fill4At + 40, color: C.mint },
      { from: h4At, color: C.mint, fill: 0.55, glow: 0.8 },
    ],
  ];

  const arcs: ArcSpec[] = [
    // generic transition at i = 4 (the last house)
    { x1: rbx(2), x2: rbx(4), y: ROB_Y, h: ROB_H, at: robAt, until: T.s.d, color: C.amber, label: "ROB · nums[i] + dp[i−2]" },
    { x1: rbx(3), x2: rbx(4), y: SKIP_Y, h: SKIP_H, side: "down", at: skipAt, until: T.s.d, color: C.muted, label: "SKIP · dp[i−1]" },
    // dp[2]
    { x1: rbx(0), x2: rbx(2), y: ROB_Y, h: ROB_H, at: rob2At, until: qAt, color: C.amber, label: "ROB · 9 + 2 = 11", keys: [{ at: fill2At, color: C.mint }] },
    { x1: rbx(1), x2: rbx(2), y: SKIP_Y, h: SKIP_H, side: "down", at: skip2At, until: qAt, color: C.muted, label: "SKIP · 7", keys: [{ at: fill2At, opacity: 0.35 }] },
    // dp[3]
    { x1: rbx(1), x2: rbx(3), y: ROB_Y, h: ROB_H, at: rob3At, until: last2At, color: C.amber, label: "ROB · 3 + 7 = 10", keys: [{ at: skip3At + 18, opacity: 0.35 }] },
    { x1: rbx(2), x2: rbx(3), y: SKIP_Y, h: SKIP_H, side: "down", at: skip3At, until: last2At, color: C.muted, label: "SKIP · 11", keys: [{ at: skip3At + 18, color: C.mint }] },
    // dp[4]
    { x1: rbx(2), x2: rbx(4), y: ROB_Y, h: ROB_H, at: rob4At, until: T.s.h, color: C.amber, label: "ROB · 1 + 11 = 12", keys: [{ at: fill4At, color: C.mint }] },
    { x1: rbx(3), x2: rbx(4), y: SKIP_Y, h: SKIP_H, side: "down", at: skip4At, until: T.s.h, color: C.muted, label: "SKIP · 11", keys: [{ at: fill4At, opacity: 0.35 }] },
  ];

  const step = 190;
  const cellX = (i: number) => RB.x0 + i * step;

  return (
    <>
      {/* header chips */}
      <div style={{ position: "absolute", left: 130, top: 236, display: "flex", gap: 14 }}>
        {[
          { at: hdrAt, text: "LC 198 · HOUSE ROBBER", color: C.red },
          { at: alarmAt, text: "NO TWO NEIGHBORS", color: C.red },
          { at: maxAt, text: "MAXIMIZE THE HAUL", color: C.mint },
        ].map((c) => (
          <div key={c.text} style={{ opacity: f >= c.at ? prog(f, c.at, 10) : 0 }}>
            <Chip text={c.text} color={c.color} size={22} />
          </div>
        ))}
      </div>

      {/* "houses 0..i" band (STATE illustration) */}
      {f >= bandAt && f < T.s.c + 12 ? (
        <div style={{ opacity: win(f, bandAt, T.s.c, 10, 10) }}>
          <div
            style={{
              position: "absolute",
              left: rbx(0) - 96,
              top: HOUSE_TOP - 12,
              width: rbx(2) - rbx(0) + 192,
              height: 212,
              border: `3px dashed ${alpha(C.red, 0.7)}`,
              background: alpha(C.red, 0.05),
              boxSizing: "border-box",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: rbx(0) - 96,
              width: rbx(2) - rbx(0) + 192,
              top: HOUSE_TOP + 214,
              textAlign: "center",
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: 4,
              color: C.red,
            }}
          >
            HOUSES 0..i → dp[i]
          </div>
        </div>
      ) : null}

      {/* houses */}
      <div
        style={{
          position: "absolute",
          left: 110,
          width: 84,
          top: HOUSE_TOP + 112,
          textAlign: "right",
          fontFamily: FONT.mono,
          fontWeight: 700,
          fontSize: 30,
          color: C.muted,
          opacity: prog(f, cashAt, 12),
        }}
      >
        nums
      </div>
      {CASH.map((c, i) => {
        const lk = houseLook(f, looks[i]);
        const alarm = (i === 1 || i === 2) && f >= alarmAt && f < maxAt + 8 ? pulse(f - alarmAt, 14) : 0;
        const xMark = i === 3 ? win(f, offAt, T.s.d, 8, 8) : 0;
        const dimmed = (i === 1 || i === 3) && f >= h4At ? prog(f, h4At + 8, 12) : 0;
        return (
          <House
            key={i}
            cx={rbx(i)}
            top={HOUSE_TOP}
            cash={c}
            index={i}
            t={prog(f, housesAt + i * 4, 12)}
            cashT={prog(f, cashAt + i * 3, 10)}
            color={lk.color}
            fill={lk.fill + 0.3 * alarm}
            glow={lk.glow * (alarm > 0 ? 0.4 + 0.6 * alarm : 1)}
            xMark={xMark}
            dim={xMark > 0 ? 0.35 * xMark : dimmed}
          />
        );
      })}

      {/* dp row */}
      <ArrayRow
        x={RB.x0}
        y={RB.y}
        values={DPV}
        cellW={RB.cw}
        cellH={RB.ch}
        gap={RB.gap}
        fontSize={64}
        label="dp"
        indices={false}
        appearAt={rowAt}
        fillAt={{ 0: d0At, 1: d1At, 2: fill2At, 3: fill3At, 4: fill4At }}
        hl={[
          { at: bandAt, until: T.s.c, cells: [2], color: C.red },
          { at: lastAt, until: T.s.d, cells: [4], color: C.red },
          { at: robAt, until: T.s.d, cells: [2], color: C.cyan },
          { at: skipAt, until: T.s.d, cells: [3], color: C.cyan },
          { at: d0At, until: d0At + 40, cells: [0], color: C.mint },
          { at: d1At, until: d1At + 40, cells: [1], color: C.mint },
          { at: twoAt, until: twoAt + 18, cells: [0], color: C.red },
          { at: sevenAt, until: sevenAt + 18, cells: [1], color: C.red },
          { at: thirdAt, until: fill2At, cells: [2], color: C.red },
          { at: rob2At, until: qAt, cells: [0], color: C.cyan },
          { at: skip2At, until: qAt, cells: [1], color: C.cyan },
          { at: fill2At, until: qAt, cells: [2], color: C.mint },
          { at: qAt, until: fill3At, cells: [3], color: C.amber, pulse: true },
          { at: fill3At, until: last2At, cells: [3], color: C.mint },
          { at: rob3At, until: last2At, cells: [1], color: C.cyan },
          { at: skip3At, until: last2At, cells: [2], color: C.cyan },
          { at: last2At, until: fill4At, cells: [4], color: C.red },
          { at: rob4At, until: T.s.h, cells: [2], color: C.cyan },
          { at: skip4At, until: T.s.h, cells: [3], color: C.cyan },
          { at: fill4At, cells: [4], color: C.mint },
          { at: backAt, cells: [2, 3], color: C.amber },
        ]}
      />
      {/* placeholders inside empty cells */}
      <CellText x={cellX(2)} y={RB.y} w={RB.cw} h={RB.ch} text="dp[i]" at={bandAt} until={T.s.c} color={C.red} size={32} />
      <CellText x={cellX(4)} y={RB.y} w={RB.cw} h={RB.ch} text="i" at={lastAt} until={T.s.d} color={C.red} size={40} />
      <CellText x={cellX(3)} y={RB.y} w={RB.cw} h={RB.ch} text="i−1" at={offAt} until={T.s.d} color={C.cyan} size={36} />
      <CellText x={cellX(2)} y={RB.y} w={RB.cw} h={RB.ch} text="i−2" at={robAt} until={T.s.d} color={C.cyan} size={36} />
      <CellText x={cellX(3)} y={RB.y} w={RB.cw} h={RB.ch} text="?" at={qAt} until={fill3At} color={C.amber} size={72} mono={false} pulseIt />

      {/* left-to-right sweep */}
      {f >= sweepAt && f < sweepAt + 40 ? (
        <div
          style={{
            position: "absolute",
            left: mix(RB.x0 - 30, RB.x0 + 4 * step + RB.cw - 30, prog(f, sweepAt, 34, EASE_IN_OUT)),
            top: RB.y + RB.ch + 14,
            fontFamily: FONT.display,
            fontSize: 44,
            color: C.red,
            opacity: win(f, sweepAt, sweepAt + 30, 6, 10),
          }}
        >
          ▶
        </div>
      ) : null}

      <Arcs arcs={arcs} />

      {/* answer marker */}
      {f >= ansAt ? (
        <div
          style={{
            position: "absolute",
            left: cellX(4),
            width: RB.cw,
            top: RB.y - 52,
            textAlign: "center",
            opacity: prog(f, ansAt, 10),
          }}
        >
          <Chip text="ANSWER" color={C.mint} solid size={22} />
        </div>
      ) : null}

      {/* only two values matter */}
      {f >= backAt ? (
        <div style={{ opacity: prog(f, backAt, 12) }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <path
              d={`M ${cellX(2) + 6} ${RB.y + RB.ch + 10} v 14 H ${cellX(3) + RB.cw - 6} v -14`}
              stroke={C.amber}
              strokeWidth={3}
              fill="none"
            />
          </svg>
          <div
            style={{
              position: "absolute",
              left: cellX(2),
              width: RB.cw * 2 + RB.gap,
              top: RB.y + RB.ch + 30,
              textAlign: "center",
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 22,
              letterSpacing: 4,
              color: C.amber,
            }}
          >
            ONLY THE LAST TWO
          </div>
        </div>
      ) : null}
      <Badge at={linAt} x={RB.x0} y={866} w={420} label="TIME" value="O(n)" color={C.mint} valueSize={70} />
      <Badge at={constAt} x={RB.x0 + 450} y={866} w={420} label="SPACE" value="O(1)" color={C.amber} valueSize={70} />

      {/* the recipe, applied */}
      <RecipeColumn
        x={1200}
        y={290}
        w={590}
        appearAt={slotsAt}
        slots={[
          { key: "S", name: "STATE", lockAt: T.s.b, doneAt: T.s.c, lines: [{ text: "dp[i] = best haul, houses 0..i", at: stateLineAt }] },
          {
            key: "T",
            name: "TRANSITION",
            lockAt: T.s.c,
            doneAt: T.s.d,
            lines: [
              { text: "rob  = nums[i] + dp[i-2]", at: robAt },
              { text: "skip = dp[i-1]", at: skipAt },
              { text: "dp[i] = max(rob, skip)", at: biggerAt },
            ],
          },
          {
            key: "B",
            name: "BASE",
            lockAt: T.s.d,
            doneAt: T.s.e,
            lines: [
              { text: "dp[0] = nums[0]", at: base0Line },
              { text: "dp[1] = max(nums[0], nums[1])", at: base1Line },
            ],
          },
          { key: "O", name: "ORDER", lockAt: T.s.e, doneAt: T.s.h, lines: [{ text: "for i in range(2, n)", at: sweepAt }] },
          {
            key: "A",
            name: "ANSWER",
            lockAt: T.s.h,
            doneAt: linAt,
            lines: [
              { text: "return dp[n-1]   # 12", at: ansAt },
              { text: "2 + 9 + 1 = 12", at: h4At + 6 },
            ],
          },
        ]}
      />
    </>
  );
};

/* ======================================================================= *
 * 05 · COIN CHANGE, SOLVED                                                 *
 * ======================================================================= */
const CN = { x0: 363, cw: 150, gap: 24, y: 560, ch: 130 };
const cnx = (i: number) => CN.x0 + i * (CN.cw + CN.gap) + CN.cw / 2;
const CN_ARC_Y = CN.y - 8;
const cnH = (from: number, to: number) => 40 + 0.3 * (cnx(to) - cnx(from));
const CN_DP = [0, 1, 2, 1, 1, 2, 2];
const STACKS: number[][] = [[], [1], [1, 1], [3], [4], [1, 4], [3, 3]];

const COIN_CODE = `def coinChange(coins, amount):
    dp = [0] + [float('inf')] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] != float('inf') else -1`;

/** The three "last coin" candidates for one cell, then the minimum. */
const Candidates: React.FC<{
  target: number;
  at: number;
  until: number;
  items: { coin: number; at: number; valAt: number }[];
  decideAt: number;
}> = ({ target, at, until, items, decideAt }) => {
  const f = useCurrentFrame();
  const v = win(f, at, until, 10, 10);
  if (v <= 0) return null;
  const vals = items.map((it) => CN_DP[target - it.coin] + 1);
  const best = Math.min(...vals);
  const W = 300;
  const G = 22;
  const ARW = 60;
  const MINW = 250;
  const total = items.length * W + (items.length - 1) * G + ARW + MINW;
  const x0 = 960 - total / 2;
  const y = 836;
  const H = 96;
  const decided = f >= decideAt;
  const td = prog(f, decideAt, 10);
  const mono: React.CSSProperties = { fontFamily: FONT.mono, fontWeight: 700, fontSize: 30, whiteSpace: "pre", fontVariantLigatures: "none" };
  return (
    <Layer style={{ opacity: v }}>
      {items.map((it, k) => {
        if (f < it.at) return null;
        const t = prog(f, it.at, 10);
        const isMin = vals[k] === best;
        const col = decided ? (isMin ? C.mint : C.dim) : C.cyan;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x0 + k * (W + G),
              top: y,
              width: W,
              height: H,
              opacity: t * (decided && !isMin ? 1 - 0.5 * td : 1),
              translate: `0px ${(1 - t) * 16}px`,
            }}
          >
            <div style={{ position: "absolute", inset: 0, background: alpha(col, 0.08), border: `2px solid ${col}`, clipPath: cut(12), boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: 20, top: 12, fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 4, color: col, whiteSpace: "nowrap" }}>
              LAST COIN {it.coin}
            </div>
            <div style={{ ...mono, position: "absolute", left: 20, top: 44, color: C.text }}>
              dp[{target - it.coin}] + 1
              <span style={{ opacity: prog(f, it.valAt, 8), color: decided && isMin ? C.mint : C.text }}> = {vals[k]}</span>
            </div>
          </div>
        );
      })}
      {decided ? (
        <>
          <div
            style={{
              position: "absolute",
              left: x0 + items.length * (W + G) - G,
              width: ARW,
              top: y + 18,
              textAlign: "center",
              fontFamily: FONT.display,
              fontSize: 56,
              lineHeight: 1,
              color: C.mint,
              opacity: td,
            }}
          >
            →
          </div>
          <div
            style={{
              position: "absolute",
              left: x0 + items.length * (W + G) - G + ARW,
              top: y,
              width: MINW,
              height: H,
              opacity: td,
              scale: String(0.85 + 0.15 * td),
            }}
          >
            <div style={{ position: "absolute", inset: 0, background: alpha(C.mint, 0.14), border: `3px solid ${C.mint}`, clipPath: cut(12), boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: 20, top: 12, fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 4, color: C.mint, whiteSpace: "nowrap" }}>
              MINIMUM
            </div>
            <div style={{ ...mono, position: "absolute", left: 20, top: 44, color: C.mint }}>
              dp[{target}] = {best}
            </div>
          </div>
        </>
      ) : null}
    </Layer>
  );
};

const EqBox: React.FC<{ at: number; x: number; w: number; y: number; label: string; value: string; color: string }> = ({ at, x, w, y, label, value, color }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 12);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: 128,
        opacity: t,
        scale: String(0.9 + 0.1 * t),
        background: alpha(color, 0.08),
        border: `3px solid ${color}`,
        clipPath: cut(16),
        boxSizing: "border-box",
        padding: "18px 24px",
      }}
    >
      <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 5, color: C.muted, whiteSpace: "nowrap" }}>{label}</div>
      <div style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 38, color, marginTop: 10, whiteSpace: "nowrap" }}>{value}</div>
    </div>
  );
};

export const Coins: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  // a
  const rackAt = T.word("a", "Back to the coins");
  const rowAt = T.word("a", "fill the table");
  // b
  const fills = [T.word("b", "zero is zero"), T.word("b", "One:"), T.word("b", "Two:"), T.word("b", "Three:"), T.word("b", "Four:")];
  // c
  const c5At = T.s.c;
  const a4 = T.word("c", "Five minus one");
  const p4 = T.word("c", "plus one, two");
  const a2 = T.word("c", "Five minus three");
  const p2 = T.word("c", "plus one, three");
  const a1 = T.word("c", "Five minus four");
  const p1 = T.word("c", "plus one, two", 1);
  const minAt = T.word("c", "Minimum");
  // d / e
  const qAt = T.s.d;
  const fill6At = T.s.e + 2;
  const a3 = T.word("e", "Six minus three");
  const stack6At = T.word("e", "Three plus three");
  const verdictAt = T.word("e", "The table found");
  // f
  const shrinkAt = T.s.f;
  const resetAt = T.word("f", "A table filled");
  const baseAt = T.word("f", "zero for amount zero");
  const loopA = T.word("f", "two loops");
  const coinsLoopAt = T.word("f", "then coins");
  const finalAt = T.word("f", "If the final cell");
  const minusAt = T.word("f", "return minus one");
  // g
  const cxAt = T.word("g", "Complexity");
  const statesAt = T.word("g", "the states");
  const workAt = T.word("g", "the work per state");
  const step5At = T.word("g", "step five");

  const fillAt: Record<number, number> = { 0: fills[0], 1: fills[1], 2: fills[2], 3: fills[3], 4: fills[4], 5: minAt, 6: fill6At };
  const groupB = 1 - prog(f, shrinkAt, 12);
  const sh = prog(f, shrinkAt + 4, 22, EASE_IN_OUT);
  const rowScale = mix(1, 0.62, sh);
  const rowDy = mix(0, 276 - (CN.y + CN.ch / 2), sh);
  // loop replay on the mini table: "two loops: amounts, then coins" fills a = 1..6 left to right
  const loopStart = loopA + 6;
  const loopEnd = finalAt - 6;
  const loopStep = Math.max(6, (loopEnd - loopStart) / 6);
  const loopFill: Record<number, number> = { 0: resetAt };
  for (let a = 1; a <= 6; a++) loopFill[a] = Math.round(loopStart + (a - 0.5) * loopStep);

  const cellX = (i: number) => CN.x0 + i * (CN.cw + CN.gap);
  // arcs carry only the coin used (+1/+3/+4); the arithmetic lives in the candidates strip below
  const arc = (from: number, to: number, at: number, color: string, until: number, keys?: ArcSpec["keys"]): ArcSpec => ({
    x1: cnx(from),
    x2: cnx(to),
    y: CN_ARC_Y,
    h: cnH(from, to),
    at,
    until,
    color,
    label: `+${to - from}`,
    labelAt: at + 6,
    labelSize: 28,
    labelT: to - from === 4 ? 0.5 : to - from === 1 ? 0.25 : 0.3,
    keys,
  });
  const arcs: ArcSpec[] = [
    arc(4, 5, a4, C.cyan, qAt, [{ at: minAt, color: C.mint }]),
    arc(2, 5, a2, C.cyan, qAt, [{ at: minAt, color: C.muted, opacity: 0.4 }]),
    arc(1, 5, a1, C.cyan, qAt, [{ at: minAt, color: C.mint }]),
    arc(5, 6, fill6At + 8, C.muted, shrinkAt, [{ at: fill6At + 8, opacity: 0.45 }]),
    arc(2, 6, fill6At + 14, C.muted, shrinkAt, [{ at: fill6At + 14, opacity: 0.45 }]),
    arc(3, 6, a3, C.mint, shrinkAt),
  ];
  const six = fill6At + 8;

  const rowHl = [
    ...fills.map((at, i) => ({ at, until: at + 22, cells: [i], color: C.red })),
    { at: c5At, until: minAt, cells: [5], color: C.red },
    { at: a4, until: a2, cells: [4], color: C.cyan },
    { at: a2, until: a1, cells: [2], color: C.cyan },
    { at: a1, until: minAt, cells: [1], color: C.cyan },
    { at: minAt, until: qAt, cells: [5], color: C.mint },
    { at: qAt, until: fill6At, cells: [6], color: C.amber, pulse: true },
    { at: fill6At, until: shrinkAt, cells: [6], color: C.mint },
    { at: a3, until: shrinkAt, cells: [3], color: C.cyan },
  ];

  return (
    <>
      {/* group B: everything that leaves when the code arrives */}
      <Layer style={{ opacity: groupB }}>
        {f >= rackAt ? (
          <div style={{ position: "absolute", left: 130, top: 244, opacity: prog(f, rackAt, 12), display: "flex", alignItems: "center", gap: 18 }}>
            <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 6, color: C.muted }}>COINS</span>
          </div>
        ) : null}
        {[1, 3, 4].map((v, k) => (f >= rackAt ? <Coin key={v} x={290 + k * 84} y={262} r={34} value={v} scale={pop(f, rackAt + 4 + k * 4)} /> : null))}
        {f >= rowAt ? (
          <>
            <div
              style={{
                position: "absolute",
                left: CN.x0 - 180,
                width: 160,
                top: CN.y + CN.ch + 10,
                textAlign: "right",
                fontFamily: FONT.mono,
                fontSize: 24,
                color: C.dim,
                opacity: prog(f, rowAt, 12),
              }}
            >
              amount
            </div>
            {CN_DP.map((_, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: cellX(i),
                  width: CN.cw,
                  top: CN.y + CN.ch + 10,
                  textAlign: "center",
                  fontFamily: FONT.mono,
                  fontSize: 24,
                  color: C.dim,
                  opacity: prog(f, rowAt + i * 2, 10),
                }}
              >
                {i}
              </div>
            ))}
          </>
        ) : null}
        {STACKS.map((st, i) => {
          const at = (fillAt[i] ?? 0) + 6;
          const showAt = i === 6 ? stack6At : at;
          if (st.length === 0 || f < showAt) return null;
          return st.map((v, k) => (
            <Coin
              key={`${i}-${k}`}
              x={cnx(i) + (k - (st.length - 1) / 2) * 50}
              y={CN.y + CN.ch + 82}
              r={22}
              value={v}
              color={i === 6 ? C.mint : C.text}
              scale={pop(f, showAt + k * 4)}
            />
          ));
        })}
        <Arcs arcs={arcs} />
        <CellText x={cellX(6)} y={CN.y} w={CN.cw} h={CN.ch} text="?" at={qAt} until={fill6At} color={C.amber} size={72} mono={false} pulseIt />
        <Candidates
          target={5}
          at={a4}
          until={qAt}
          decideAt={minAt}
          items={[
            { coin: 1, at: a4, valAt: p4 },
            { coin: 3, at: a2, valAt: p2 },
            { coin: 4, at: a1, valAt: p1 },
          ]}
        />
        <Candidates
          target={6}
          at={six}
          until={verdictAt}
          decideAt={a3 + 10}
          items={[
            { coin: 1, at: six, valAt: six + 4 },
            { coin: 3, at: six + 5, valAt: six + 9 },
            { coin: 4, at: six + 10, valAt: six + 14 },
          ]}
        />
        {f >= verdictAt ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              width: 1920,
              top: 868,
              display: "flex",
              justifyContent: "center",
              gap: 30,
              opacity: prog(f, verdictAt + 8, 12),
              translate: `0px ${(1 - prog(f, verdictAt + 8, 12)) * 16}px`,
            }}
          >
            <div style={{ position: "relative" }}>
              <Chip text="GREEDY · 4 + 1 + 1 · 3 COINS" color={C.red} size={26} />
              <div
                style={{
                  position: "absolute",
                  left: -6,
                  right: -6,
                  top: "48%",
                  height: 4,
                  background: C.red,
                  scale: `${prog(f, verdictAt + 20, 10)} 1`,
                  transformOrigin: "left center",
                }}
              />
            </div>
            <Chip text="TABLE · 3 + 3 · 2 COINS ✓" color={C.mint} size={26} />
          </div>
        ) : null}
      </Layer>

      {/* the table (shrinks to the top when the code arrives) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          transformOrigin: `960px ${CN.y + CN.ch / 2}px`,
          transform: `translate(0px, ${rowDy}px) scale(${rowScale})`,
        }}
      >
        <ArrayRow
          x={CN.x0}
          y={CN.y}
          values={CN_DP}
          cellW={CN.cw}
          cellH={CN.ch}
          gap={CN.gap}
          fontSize={64}
          label="dp"
          indices={false}
          appearAt={rowAt}
          disappearAt={resetAt}
          fillAt={fillAt}
          hl={rowHl}
        />
        {f >= resetAt ? (
          <ArrayRow
            x={CN.x0}
            y={CN.y}
            values={CN_DP}
            cellW={CN.cw}
            cellH={CN.ch}
            gap={CN.gap}
            fontSize={64}
            label="dp"
            indices={false}
            empty="∞"
            appearAt={resetAt}
            fillAt={loopFill}
            hl={[
              { at: baseAt, until: loopStart, cells: [0], color: C.mint },
              ...[1, 2, 3, 4, 5, 6].map((a) => ({ at: loopFill[a] - Math.round(loopStep / 2), until: loopFill[a] + Math.round(loopStep / 2), cells: [a], color: C.red })),
              { at: finalAt, cells: [6], color: C.mint },
            ]}
          />
        ) : null}
      </div>

      {/* the code */}
      <CodeBlock
        x={392}
        y={345}
        w={1136}
        fontSize={28}
        title="lc322_coin_change.py"
        code={COIN_CODE}
        appearAt={shrinkAt + 10}
        keys={[
          { at: shrinkAt + 10, reveal: 1 },
          { at: resetAt, reveal: 2, hl: [2], color: C.red, tag: "TABLE OF INFINITY" },
          { at: baseAt, hl: [2], color: C.mint, tag: "BASE" },
          { at: loopA, reveal: 3, hl: [3], color: C.amber, tag: "ORDER · AMOUNTS" },
          { at: coinsLoopAt, reveal: 6, hl: [4, 5, 6], color: C.cyan, tag: "TRANSITION · COINS" },
          { at: finalAt, reveal: 7, hl: [7], color: C.mint, tag: "ANSWER" },
          { at: cxAt, hl: [3, 4], color: C.amber, tag: "AMOUNT × COINS" },
        ]}
        marks={[
          { line: 2, text: "[0]", color: C.mint, from: baseAt, to: loopA },
          { line: 7, text: "-1", color: C.red, from: minusAt, to: cxAt },
        ]}
      />

      {/* complexity: states × work per state */}
      <EqBox at={statesAt} x={270} w={360} y={790} label="STATES" value="amount + 1" color={C.text} />
      {f >= workAt ? (
        <div style={{ position: "absolute", left: 630, width: 70, top: 812, textAlign: "center", fontFamily: FONT.display, fontSize: 72, color: C.muted, opacity: prog(f, workAt, 10) }}>
          ×
        </div>
      ) : null}
      <EqBox at={workAt} x={700} w={360} y={790} label="WORK PER STATE" value="len(coins)" color={C.text} />
      {f >= statesAt ? (
        <div style={{ position: "absolute", left: 1060, width: 70, top: 812, textAlign: "center", fontFamily: FONT.display, fontSize: 72, color: C.muted, opacity: prog(f, statesAt, 10) }}>
          =
        </div>
      ) : null}
      <EqBox at={cxAt} x={1130} w={520} y={790} label="TIME" value="O(amount × coins)" color={C.mint} />
      {f >= step5At ? (
        <div style={{ position: "absolute", left: 1500, top: 772, opacity: prog(f, step5At, 10), scale: String(0.7 + 0.3 * prog(f, step5At, 10)) }}>
          <Chip text="STEP 5" color={C.mint} solid size={22} />
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 06 · TWO DIRECTIONS — top-down vs bottom-up                              *
 * ======================================================================= */
const TOP_DOWN = `from functools import cache
from math import inf

def coinChange(coins, amount):
    @cache
    def best(a):
        if a == 0: return 0
        if a < 0: return inf
        return 1 + min(best(a - c) for c in coins)
    ans = best(amount)
    return ans if ans < inf else -1`;

const BOTTOM_UP = `from math import inf

def coinChange(coins, amount):
    dp = [0] + [inf] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] < inf else -1`;

const Pro: React.FC<{ at: number; until: number; x: number; y: number; text: string }> = ({ at, until, x, y, text }) => {
  const f = useCurrentFrame();
  const v = win(f, at, until, 12, 10);
  if (v <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        display: "flex",
        alignItems: "center",
        gap: 16,
        opacity: v,
        translate: `${(1 - prog(f, at, 12)) * 20}px 0px`,
        whiteSpace: "nowrap",
      }}
    >
      <div
        style={{
          width: 34,
          height: 34,
          background: alpha(C.mint, 0.15),
          border: `2px solid ${C.mint}`,
          clipPath: cut(6),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 24,
          color: C.mint,
          boxSizing: "border-box",
        }}
      >
        ✓
      </div>
      <span style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.text }}>{text}</span>
    </div>
  );
};

export const TwoWays: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const tdAt = T.word("a", "Top down");
  const transAt = T.word("a", "straight from the transition");
  const cacheAt = T.word("a", "add at cache");
  const buAt = T.word("a", "Bottom up");
  const orderAt = T.word("a", "fill the table in order");
  const p1 = T.word("b", "easier to write");
  const p2 = T.word("b", "only touches");
  const p3 = T.word("b", "avoids recursion limits");
  const p4 = T.word("b", "space savings");
  const fineAt = T.s.c;
  const sayAt = T.word("c", "What matters");
  const glowAt = T.word("c", "the state and the transition");
  const prosOut = T.s.c;
  // width rule: 30 + gutter(24·1.8+18) + 50 chars·24·0.6 + 30 ≈ 841 → 845
  const LX = 110;
  const RX = 965;
  const CW = 845;
  return (
    <>
      {/* divider */}
      <div
        style={{
          position: "absolute",
          left: 959,
          top: 240,
          width: 2,
          height: 700 * prog(f, T.s.a, 20, EASE_IN_OUT),
          background: `linear-gradient(180deg, ${alpha(C.text, 0.25)}, transparent)`,
        }}
      />
      {/* headers */}
      {[
        { at: tdAt, x: LX, chip: "TOP-DOWN · MEMO", color: C.amber, sub: "the recursion + @cache" },
        { at: buAt, x: RX, chip: "BOTTOM-UP · TABLE", color: C.mint, sub: "fill dp[] in order" },
      ].map((h) =>
        f >= h.at ? (
          <div
            key={h.chip}
            style={{
              position: "absolute",
              left: h.x,
              top: 238,
              display: "flex",
              alignItems: "center",
              gap: 18,
              opacity: prog(f, h.at, 12),
              whiteSpace: "nowrap",
            }}
          >
            <Chip text={h.chip} color={h.color} size={24} />
            <span style={{ fontFamily: FONT.head, fontWeight: 600, fontSize: 26, letterSpacing: 2, color: C.muted }}>{h.sub}</span>
          </div>
        ) : null,
      )}
      {/* "two ways": both editors are on stage, ghosted, from the beat start; each wakes up and types in on its cue */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: mix(0.45, 1, prog(f, tdAt, 12)) }}>
        <CodeBlock
          x={LX}
          y={296}
          w={CW}
          fontSize={24}
          title="top_down.py"
          code={TOP_DOWN}
          appearAt={T.s.a + 8}
          accent={C.amber}
          keys={[
            { at: tdAt, reveal: 11 },
            { at: transAt, hl: [9], color: C.cyan, tag: "TRANSITION" },
            { at: cacheAt, hl: [5], color: C.amber, tag: "MEMO" },
            { at: T.s.b, hl: [] },
          ]}
          marks={[
            { line: 6, text: "best(a)", color: C.red, from: glowAt },
            { line: 9, text: "1 + min(best(a - c) for c in coins)", color: C.red, from: glowAt },
          ]}
        />
      </div>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: mix(0.45, 1, prog(f, buAt, 12)) }}>
        <CodeBlock
          x={RX}
          y={296}
          w={CW}
          fontSize={24}
          title="bottom_up.py"
          code={BOTTOM_UP}
          appearAt={T.s.a + 14}
          accent={C.mint}
          keys={[
            { at: buAt, reveal: 9 },
            { at: orderAt, hl: [5, 6, 7, 8], color: C.mint, tag: "IN ORDER" },
            { at: T.s.b, hl: [] },
          ]}
          marks={[
            { line: 8, text: "dp[a]", color: C.red, from: glowAt },
            { line: 8, text: "min(dp[a], dp[a - c] + 1)", color: C.red, from: glowAt },
          ]}
        />
      </div>
      {/* pros */}
      <Pro at={p1} until={prosOut} x={LX + 10} y={826} text="Easier to write: straight from the transition" />
      <Pro at={p2} until={prosOut} x={LX + 10} y={884} text="Touches only the states it needs" />
      <Pro at={p3} until={prosOut} x={RX + 10} y={826} text="No recursion limit to hit" />
      <Pro at={p4} until={prosOut} x={RX + 10} y={884} text="Space savings are easy to spot" />
      {/* interview line */}
      <KeyLine at={fineAt} until={sayAt} y={850} size={44} color={C.muted}>
        In an interview, either is fine.
      </KeyLine>
      <KeyLine at={sayAt} y={846} size={48}>
        Say the{" "}
        <span style={{ color: C.red, textShadow: f >= glowAt ? `0 0 ${16 + 14 * pulse(f, 30)}px ${alpha(C.red, 0.7)}` : undefined }}>STATE</span> and
        the <span style={{ color: C.red, textShadow: f >= glowAt ? `0 0 ${16 + 14 * pulse(f, 30)}px ${alpha(C.red, 0.7)}` : undefined }}>TRANSITION</span>{" "}
        out loud.
      </KeyLine>
    </>
  );
};

/* ======================================================================= *
 * 07 · PATTERN CARD + MATCHES + TEASER                                     *
 * ======================================================================= */
export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const sig = [
    { at: T.word("b", "minimum"), text: "MIN" },
    { at: T.word("b", "maximum"), text: "MAX" },
    { at: T.word("b", "number of ways"), text: "# WAYS" },
    { at: T.word("b", "can you reach"), text: "CAN YOU REACH" },
  ];
  const addAt = T.word("b", "choices at each step");
  const greedyAt = T.word("b", "When greedy");
  const finaleAt = T.word("d", "Greedy algorithms");
  const endAt = T.e.d - 6;
  const sigOut = prog(f, T.s.c, 12);
  const end = prog(f, endAt, 16);
  return (
    <>
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={T.s.c}
        ruleAts={[T.word("a", "State"), T.word("a", "Transition"), T.word("a", "Base"), T.word("a", "Order"), T.word("a", "Answer")]}
      />
      {f >= sig[0].at ? (
        <div style={{ position: "absolute", left: 1000, top: 652, width: 720, opacity: 1 - sigOut }}>
          <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 6, color: C.muted, opacity: prog(f, sig[0].at, 10) }}>
            SIGNALS · REACH FOR DP WHEN YOU SEE
          </div>
          <div style={{ display: "flex", gap: 14, marginTop: 16 }}>
            {sig.map((s) => {
              const t = f >= s.at ? prog(f, s.at, 10) : 0;
              return (
                <div key={s.text} style={{ opacity: t, scale: String(0.7 + 0.3 * t) }}>
                  <Chip text={s.text} color={C.red} size={28} />
                </div>
              );
            })}
          </div>
          <div
            style={{
              marginTop: 18,
              fontFamily: FONT.head,
              fontWeight: 700,
              fontSize: 26,
              letterSpacing: 3,
              color: C.text,
              opacity: f >= addAt ? prog(f, addAt, 10) : 0,
              whiteSpace: "nowrap",
            }}
          >
            + CHOICES AT EACH STEP WHOSE EFFECTS ADD UP
          </div>
          <div
            style={{
              marginTop: 22,
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 30,
              letterSpacing: 3,
              color: C.amber,
              opacity: f >= greedyAt ? prog(f, greedyAt, 10) : 0,
              whiteSpace: "nowrap",
            }}
          >
            GREEDY FEELS RISKY? → RUN THE RECIPE.
          </div>
        </div>
      ) : null}
      <MatchCards
        ids={script.matches}
        at={T.s.c}
        until={T.s.d}
        tags={{ 139: "STRETCH" }}
        lit={{
          746: T.word("c", "Min Cost"),
          198: T.word("c", "House Robber"),
          213: T.word("c", "House Robber Two"),
          322: T.word("c", "Coin Change"),
          139: T.word("c", "Word Break"),
        }}
      />
      <Teaser code="S01 · E05" title="Prove It or Lose It" at={T.s.d} until={endAt} />
      {f >= finaleAt && f < endAt + 14 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: 646,
            textAlign: "center",
            fontFamily: FONT.head,
            fontWeight: 800,
            fontSize: 28,
            letterSpacing: 8,
            color: C.muted,
            opacity: prog(f, finaleAt, 12) * (1 - prog(f, endAt, 12)),
          }}
        >
          SEASON FINALE · GREEDY
        </div>
      ) : null}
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
          <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT: THE SEASON FINALE · GREEDY</div>
        </div>
      ) : null}
    </>
  );
};

export const EP04_SCENES = {
  open: Open,
  lastmove: LastMove,
  recipe: Recipe,
  robber: Robber,
  coins: Coins,
  twoways: TwoWays,
  outro: Outro,
};
