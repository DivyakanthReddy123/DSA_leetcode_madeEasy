import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, pop, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { ArrayRow } from "../../components/ArrayRow";
import { EpisodeTitle, KeyLine, MatchCards, PatternCardView, RankLadder } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import {
  Axis,
  BarKey,
  Bars,
  BarSpec,
  Caption,
  chainNum,
  Fade,
  KeyedChip,
  latest,
  LockIcon,
  LockOn,
  Region,
  Scale,
  sx,
  TextKey,
  VMarker,
} from "./Intervals";

/* ======================================================================= *
 * Shared data — the tournament requests used all episode.                  *
 * Half-open slots: a match ending at 4 does NOT clash with one at 4.       *
 *   earliest-END greedy on BY_END keeps A, D, F (3) — and 3 is optimal.    *
 *   B, E, F is another optimal schedule (2 swaps away from greedy's).      *
 * ======================================================================= */
const MATCH: Record<string, [number, number]> = { A: [0, 3], B: [1, 4], C: [2, 6], D: [4, 7], E: [5, 8], F: [8, 10] };
const REQUEST_ORDER = ["C", "A", "E", "B", "F", "D"]; // the order the requests came in
const BY_END = [...REQUEST_ORDER].sort((p, q) => MATCH[p][1] - MATCH[q][1]); // A B C D E F
const NEUTRAL = C.muted;
const TL: Scale = { x: 330, w: 1200, lo: 0, hi: 10 };
const TAG_X = 1566;

const Label: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({
  children,
  color = C.muted,
  size = 22,
  style,
}) => (
  <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: size, letterSpacing: size * 0.22, color, whiteSpace: "nowrap", ...style }}>
    {children}
  </div>
);

/* ======================================================================= *
 * 01 · COLD OPEN                                                           *
 * ======================================================================= */
const LockBox: React.FC<{ at: number; until: number; x: number; y: number }> = ({ at, until, x, y }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const out = prog(f, until, 10);
  if (out >= 1) return null;
  const p = pulse(f, 26);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 620,
        height: 124,
        opacity: t * (1 - out),
        translate: `0px ${(1 - t) * 20}px`,
        display: "flex",
        alignItems: "center",
        gap: 28,
        padding: "0 38px",
        boxSizing: "border-box",
        background: alpha(C.amber, 0.08),
        border: `3px solid ${C.amber}`,
        clipPath: cut(18),
      }}
    >
      <LockIcon size={46} color={C.amber} />
      <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 34, letterSpacing: 6, color: C.text, whiteSpace: "nowrap" }}>LOCK IN FIRST</div>
      <div
        style={{
          fontFamily: FONT.display,
          fontSize: 92,
          lineHeight: 1,
          paddingTop: 8,
          color: C.amber,
          textShadow: `0 0 ${14 + 22 * p}px ${alpha(C.amber, 0.7)}`,
        }}
      >
        ??
      </div>
    </div>
  );
};

export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const top = 252;
  const rowH = 80;
  const barH = 56;
  const axisY = top + 6 * rowH;
  const tAxis = T.s.b + 6;
  const tArena = T.word("b", "one arena");
  const tReq = T.word("b", "Teams have");
  const tOver = T.word("b", "Some of them overlap");
  const tGoal = T.word("b", "as many matches");
  const tPre = T.s.c;
  const tEarly = T.word("d", "earliest start");
  const tShort = T.word("d", "shortest match");
  const tBreak = T.word("d", "Let's break");
  const rowTop = (id: string) => top + REQUEST_ORDER.indexOf(id) * rowH;
  const bars: BarSpec[] = REQUEST_ORDER.map((id, row) => {
    const keys: BarKey[] = [{ at: tReq + row * 8, row, color: NEUTRAL }];
    if (id === "C" || id === "A") keys.push({ at: tOver, color: C.red, hot: 1 }, { at: tOver + 56, color: NEUTRAL, hot: 0 });
    keys.push({ at: tPre + 4 + row * 3, color: C.amber, hot: 1 }, { at: T.s.d, color: NEUTRAL, hot: 0 });
    if (id === "A") keys.push({ at: tEarly + 4, color: C.red, glow: 0.7, tag: "EARLIEST START", tagColor: C.red });
    if (id === "F") keys.push({ at: tShort + 4, color: C.red, glow: 0.7, tag: "SHORTEST", tagColor: C.red });
    return { id, s: MATCH[id][0], e: MATCH[id][1], label: id, keys };
  });
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />
      <div style={{ position: "absolute", left: 110, top: 150, opacity: prog(f, tArena, 12), translate: `${(1 - prog(f, tArena, 12)) * -20}px 0px` }}>
        <Chip text="TOURNAMENT · ONE ARENA · ONE MATCH AT A TIME" color={C.red} size={24} />
      </div>
      <KeyedChip x={1810} y={150} anchor="right" size={24} keys={[{ at: tGoal, text: "GOAL · HOST THE MOST MATCHES", color: C.amber }]} />
      <Axis sc={TL} y={axisY} at={tAxis} gridTop={top - 16} label="TIME" />
      <Bars sc={TL} top={top} rowH={rowH} barH={barH} bars={bars} tagX={TAG_X} />
      <Region sc={TL} from={2} to={3} y1={top - 8} y2={top + rowH + barH + 8} at={tOver} until={tOver + 50} color={C.red} label="OVERLAP" edges={false} />
      <LockOn x1={sx(TL, 0)} y1={rowTop("A")} x2={sx(TL, 3)} y2={rowTop("A") + barH} at={tEarly} />
      <LockOn x1={sx(TL, 8)} y1={rowTop("F")} x2={sx(TL, 10)} y2={rowTop("F") + barH} at={tShort} />
      <LockBox at={tPre + 4} until={T.s.d - 6} x={620} y={808} />
      <Stamp text="BREAK BOTH" at={tBreak} x={748} y={820} size={72} rotate={-5} />
    </>
  );
};

/* ======================================================================= *
 * 02 · BREAK THE GREEDY                                                    *
 * ======================================================================= */
const Score: React.FC<{ x: number; y: number; at: number; label: string; value: string; color: string }> = ({ x, y, at, label, value, color }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 12);
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: t, translate: `0px ${(1 - t) * 18}px`, textAlign: "center", width: 220 }}>
      <Label size={24}>{label}</Label>
      <div style={{ fontFamily: FONT.display, fontSize: 108, lineHeight: 1, marginTop: 4, color, textShadow: `0 0 30px ${alpha(color, 0.35)}` }}>{value}</div>
    </div>
  );
};

const RuleCard: React.FC<{ x: number; y: number; at: number; idx: number; title: string; notes: { at: number; text: string; color: string }[]; brokenAt: number }> = ({
  x,
  y,
  at,
  idx,
  title,
  notes,
  brokenAt,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const broken = f >= brokenAt;
  const note = latest(f, notes, () => true);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 520, height: 300, opacity: t, translate: `0px ${(1 - t) * 40}px` }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: C.panel,
          clipPath: cut(22),
          borderTop: `4px solid ${broken ? C.red : C.line}`,
          boxShadow: broken ? `inset 0 0 60px ${alpha(C.red, 0.12)}` : undefined,
        }}
      />
      <Label size={22} style={{ position: "absolute", left: 32, top: 28 }}>
        RULE {idx}
      </Label>
      <div style={{ position: "absolute", left: 32, top: 64, fontFamily: FONT.display, fontSize: 66, lineHeight: 1, color: C.text, whiteSpace: "nowrap" }}>{title}</div>
      {note ? (
        <div
          key={note.at}
          style={{
            position: "absolute",
            left: 32,
            top: 148,
            fontFamily: FONT.mono,
            fontSize: 26,
            color: note.color,
            whiteSpace: "nowrap",
            opacity: prog(f, note.at, 10),
          }}
        >
          {note.text}
        </div>
      ) : null}
      <Stamp text="BROKEN" at={brokenAt} x={32} y={204} size={54} rotate={-4} />
    </div>
  );
};

export const Break: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const top = 330;
  const rowH = 86;
  const barH = 60;
  const axisY = 690;

  /* ---- rule 1: earliest start ---- */
  const a0 = T.s.a;
  const aOne = T.word("a", "One match starts");
  const aLock = T.word("a", "Lock it in");
  const aBlock = T.word("a", "blocks three");
  const aScore = T.word("a", "One match, instead");
  const aBest = T.word("a", "instead of three");
  const aBroken = T.word("a", "Broken");
  const aOut = T.s.b - 6;
  const rule1: BarSpec[] = [
    {
      id: "L",
      s: 0,
      e: 10,
      label: "ALL DAY",
      keys: [
        { at: a0 + 8, row: 0, color: NEUTRAL },
        { at: aOne, color: C.amber, hot: 1, tag: "STARTS FIRST", tagColor: C.amber },
        { at: aLock, color: C.red, hot: 0, fill: 1, lock: 1, glow: 0.7, tag: "GREEDY PICK", tagColor: C.red },
      ],
    },
    ...([
      [1, 3],
      [4, 6],
      [7, 9],
    ] as [number, number][]).map(([s, e], k) => ({
      id: `s${k}`,
      s,
      e,
      keys: [
        { at: a0 + 14 + k * 6, row: k + 1, color: NEUTRAL },
        { at: aBlock + 4 + k * 8, color: C.red, strike: 1, op: 0.45, tag: "BLOCKED", tagColor: C.red },
        { at: aBest + k * 6, color: C.mint, strike: 0, op: 1, glow: 0.5, tag: "BEST", tagColor: C.mint },
      ] as BarKey[],
    })),
  ];

  /* ---- rule 2: shortest first ---- */
  const b0 = T.s.b;
  const bMid = T.word("b", "A short match");
  const bOverlap = T.word("b", "overlapping two");
  const bEach = T.word("b", "don't overlap each other");
  const bTake = T.word("b", "Take the short one");
  const bLose = T.word("b", "lose both");
  const bScore = T.word("b", "One instead");
  const bBest = T.word("b", "of two");
  const bBroken = T.word("b", "Broken");
  const bOut = T.s.c - 6;
  const rule2: BarSpec[] = [
    {
      id: "L1",
      s: 1,
      e: 5,
      keys: [
        { at: b0 + 8, row: 0, color: NEUTRAL },
        { at: bEach, color: C.mint, tag: "FIT TOGETHER", tagColor: C.mint },
        { at: bLose, color: C.red, strike: 1, op: 0.45, tag: "BLOCKED", tagColor: C.red },
        { at: bBest, color: C.mint, strike: 0, op: 1, glow: 0.5, tag: "BEST", tagColor: C.mint },
      ],
    },
    {
      id: "SH",
      s: 4,
      e: 7,
      label: "SHORT",
      keys: [
        { at: b0 + 14, row: 1, color: NEUTRAL },
        { at: bMid, color: C.amber, hot: 1, tag: "SHORTEST", tagColor: C.amber },
        { at: bTake, color: C.red, hot: 0, fill: 1, lock: 1, glow: 0.7, tag: "GREEDY PICK", tagColor: C.red },
      ],
    },
    {
      id: "L2",
      s: 6,
      e: 10,
      keys: [
        { at: b0 + 20, row: 2, color: NEUTRAL },
        { at: bEach + 6, color: C.mint, tag: "FIT TOGETHER", tagColor: C.mint },
        { at: bLose + 8, color: C.red, strike: 1, op: 0.45, tag: "BLOCKED", tagColor: C.red },
        { at: bBest + 6, color: C.mint, strike: 0, op: 1, glow: 0.5, tag: "BEST", tagColor: C.mint },
      ],
    },
  ];

  /* ---- summary + lesson ---- */
  const c0 = T.s.c;
  const cFail = T.word("c", "it fails too");
  const cTrick = T.word("c", "trickier example");
  const cLesson = T.word("c", "The lesson");
  const cProve = T.word("c", "It's correct when");
  const d0 = T.s.d;
  const dq = f >= d0 - 4 ? prog(f, d0 - 4, 14) : 0;

  return (
    <>
      {/* RULE 1 */}
      <Fade from={a0} to={aOut}>
        <div style={{ position: "absolute", left: 110, top: 244 }}>
          <Chip text="RULE 1 · EARLIEST START" color={C.red} size={26} />
        </div>
        <Axis sc={TL} y={axisY} at={a0 + 2} gridTop={top - 14} label="TIME" />
        <Bars sc={TL} top={top} rowH={rowH} barH={barH} bars={rule1} tagX={TAG_X} />
        <LockOn x1={sx(TL, 0)} y1={top} x2={sx(TL, 10)} y2={top + barH} at={aOne} until={aLock + 10} color={C.amber} />
        <Score x={470} y={758} at={aScore} label="GREEDY" value="1" color={C.red} />
        <div style={{ position: "absolute", left: 690, top: 830, fontFamily: FONT.head, fontWeight: 800, fontSize: 30, letterSpacing: 6, color: C.dim, opacity: prog(f, aBest, 10) }}>
          VS
        </div>
        <Score x={770} y={758} at={aBest} label="BEST" value="3" color={C.mint} />
        <Stamp text="BROKEN" at={aBroken} x={1080} y={790} size={84} rotate={-7} />
      </Fade>

      {/* RULE 2 (starts once rule 1 has fully faded) */}
      <Fade from={aOut + 12} to={bOut}>
        <div style={{ position: "absolute", left: 110, top: 244 }}>
          <Chip text="RULE 2 · SHORTEST FIRST" color={C.red} size={26} />
        </div>
        <Axis sc={TL} y={axisY} at={b0 + 2} gridTop={top - 14} label="TIME" />
        <Bars sc={TL} top={top} rowH={rowH} barH={barH} bars={rule2} tagX={TAG_X} />
        <Region
          sc={TL}
          from={4}
          to={5}
          y1={top - 8}
          y2={top + rowH + barH + 8}
          at={bOverlap}
          until={bTake}
          color={C.red}
          label="CLASH"
          labelY={top - 44}
          edges={false}
        />
        <Region
          sc={TL}
          from={6}
          to={7}
          y1={top + rowH - 8}
          y2={top + 2 * rowH + barH + 8}
          at={bOverlap + 10}
          until={bTake}
          color={C.red}
          label="CLASH"
          labelY={top + 2 * rowH + barH + 20}
          edges={false}
        />
        <Score x={470} y={758} at={bScore} label="GREEDY" value="1" color={C.red} />
        <div style={{ position: "absolute", left: 690, top: 830, fontFamily: FONT.head, fontWeight: 800, fontSize: 30, letterSpacing: 6, color: C.dim, opacity: prog(f, bBest, 10) }}>
          VS
        </div>
        <Score x={770} y={758} at={bBest} label="BEST" value="2" color={C.mint} />
        <Stamp text="BROKEN" at={bBroken} x={1080} y={790} size={84} rotate={-7} />
      </Fade>

      {/* SUMMARY CARDS (start once rule 2 has fully faded) */}
      <Fade from={bOut + 12}>
        <RuleCard
          x={110}
          y={252}
          at={bOut + 12}
          idx={1}
          title="EARLIEST START"
          notes={[{ at: bOut + 12, text: "greedy 1 · best 3", color: C.muted }]}
          brokenAt={bOut + 20}
        />
        <RuleCard
          x={700}
          y={252}
          at={bOut + 18}
          idx={2}
          title="SHORTEST FIRST"
          notes={[{ at: bOut + 18, text: "greedy 1 · best 2", color: C.muted }]}
          brokenAt={bOut + 26}
        />
        <RuleCard
          x={1290}
          y={252}
          at={bOut + 26}
          idx={3}
          title="FEWEST CONFLICTS"
          notes={[
            { at: bOut + 26, text: "sounds clever…", color: C.amber },
            { at: cTrick, text: "fails on a trickier input", color: C.red },
          ]}
          brokenAt={cFail}
        />
      </Fade>
      <Fade from={cLesson} to={d0 - 4}>
        <div
          style={{
            position: "absolute",
            left: 110,
            top: 610,
            width: 1700,
            textAlign: "center",
            fontFamily: FONT.body,
            fontWeight: 500,
            fontSize: 42,
            color: C.muted,
          }}
        >
          A greedy idea isn&apos;t correct because it <span style={{ color: C.text }}>sounds right</span>.
        </div>
        {f >= cProve ? (
          <div
            style={{
              position: "absolute",
              left: 110,
              top: 690,
              width: 1700,
              textAlign: "center",
              fontFamily: FONT.display,
              fontSize: 104,
              lineHeight: 1,
              letterSpacing: 2,
              color: C.text,
              opacity: prog(f, cProve, 12),
              translate: `0px ${(1 - prog(f, cProve, 12)) * 24}px`,
            }}
          >
            IT&apos;S CORRECT WHEN YOU CAN{" "}
            <span style={{ color: C.mint, textShadow: `0 0 30px ${alpha(C.mint, 0.5)}` }}>PROVE IT.</span>
          </div>
        ) : null}
      </Fade>
      {dq > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 640,
            width: 1920,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 30,
            opacity: dq,
            scale: String(0.9 + 0.1 * dq),
          }}
        >
          <div
            style={{
              fontFamily: FONT.display,
              fontSize: 150,
              lineHeight: 1,
              color: C.amber,
              textShadow: `0 0 ${20 + 20 * pulse(f, 26)}px ${alpha(C.amber, 0.6)}`,
            }}
          >
            ?
          </div>
          <div style={{ fontFamily: FONT.display, fontSize: 88, lineHeight: 1, letterSpacing: 3, color: C.text, paddingTop: 12 }}>
            SO WHAT ACTUALLY WORKS
          </div>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 03 · EARLIEST FINISH WINS                                                *
 * ======================================================================= */
const StepStrip: React.FC<{ x: number; y: number; w: number; steps: { at: number; text: string }[]; until?: number }> = ({ x, y, w, steps, until }) => {
  const f = useCurrentFrame();
  const first = steps[0].at;
  if (f < first - 10) return null;
  const vis = prog(f, first - 10, 12) * (until !== undefined ? 1 - prog(f, until, 10) : 1);
  if (vis <= 0) return null;
  const gap = 18;
  const cw = (w - gap * (steps.length - 1)) / steps.length;
  const cur = steps.reduce((acc, s, i) => (f >= s.at ? i : acc), -1);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: vis }}>
      {steps.map((s, i) => {
        const lit = f >= s.at;
        const isCur = i === cur;
        const col = isCur ? C.red : lit ? C.mint : C.line;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + i * (cw + gap),
              top: y,
              width: cw,
              height: 66,
              boxSizing: "border-box",
              border: `2px solid ${col}`,
              background: isCur ? alpha(C.red, 0.14) : lit ? alpha(C.mint, 0.06) : "transparent",
              clipPath: cut(12),
              display: "flex",
              alignItems: "center",
              gap: 14,
              paddingLeft: 18,
            }}
          >
            <span style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 1, paddingTop: 4, color: lit ? col : C.dim }}>{i + 1}</span>
            <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 25, letterSpacing: 3, color: lit ? C.text : C.dim, whiteSpace: "nowrap" }}>{s.text}</span>
          </div>
        );
      })}
    </div>
  );
};

const LaneLabel: React.FC<{ y: number; at: number; title: string; color: string; sub: TextKey[] }> = ({ y, at, title, color, sub }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 12);
  const cur = latest(f, sub, () => true);
  return (
    <div style={{ position: "absolute", left: 110, top: y, width: 200, opacity: t, translate: `${(1 - t) * -20}px 0px` }}>
      <div style={{ fontFamily: FONT.display, fontSize: 50, lineHeight: 1, color, whiteSpace: "nowrap" }}>{title}</div>
      {cur ? (
        <div
          key={cur.at}
          style={{
            fontFamily: FONT.head,
            fontWeight: 700,
            fontSize: 20,
            letterSpacing: 2,
            color: cur.color ?? C.muted,
            marginTop: 6,
            whiteSpace: "nowrap",
            opacity: prog(f, cur.at, 10),
          }}
        >
          {cur.text}
        </div>
      ) : null}
    </div>
  );
};

const Stopwatch: React.FC<{ at: number; until: number }> = ({ at, until }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const out = prog(f, until, 10);
  if (out >= 1) return null;
  const sweep = prog(f, at + 6, 70, (x) => x);
  const R = 92;
  const circ = 2 * Math.PI * R;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        opacity: t * (1 - out),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 56,
        scale: String(0.92 + 0.08 * t),
      }}
    >
      <div style={{ position: "relative", width: 230, height: 230 }}>
        <svg width={230} height={230} style={{ position: "absolute", left: 0, top: 0, rotate: "-90deg" }}>
          <circle cx={115} cy={115} r={R} stroke={C.line} strokeWidth={10} fill="none" />
          <circle cx={115} cy={115} r={R} stroke={C.amber} strokeWidth={10} fill="none" strokeDasharray={circ} strokeDashoffset={circ * (1 - sweep)} />
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ fontFamily: FONT.display, fontSize: 96, lineHeight: 1, color: C.amber, paddingTop: 10 }}>30</div>
          <Label size={22}>SECONDS</Label>
        </div>
      </div>
      <div>
        <Label size={30} color={C.red}>
          NOT INTUITION
        </Label>
        <div style={{ fontFamily: FONT.display, fontSize: 130, lineHeight: 1, color: C.text, marginTop: 6 }}>THE PROOF</div>
      </div>
    </div>
  );
};

const Chain: React.FC<{ x: number; y: number; items: { at: number; value: string; label: string; color: string }[]; until?: number }> = ({
  x,
  y,
  items,
  until,
}) => {
  const f = useCurrentFrame();
  if (f < items[0].at) return null;
  const out = until !== undefined ? prog(f, until, 10) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "flex-start", gap: 26, opacity: 1 - out }}>
      {items.map((it, i) => {
        if (f < it.at) return null;
        const t = prog(f, it.at, 12);
        return (
          <React.Fragment key={i}>
            {i > 0 ? (
              <div style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 64, lineHeight: 1.15, color: C.text, opacity: t }}>≤</div>
            ) : null}
            <div style={{ opacity: t, translate: `0px ${(1 - t) * 16}px`, textAlign: "center", minWidth: 170 }}>
              <div style={{ fontFamily: FONT.display, fontSize: 84, lineHeight: 1, color: it.color, textShadow: `0 0 24px ${alpha(it.color, 0.4)}` }}>{it.value}</div>
              <Label size={21} color={C.muted} style={{ marginTop: 6 }}>
                {it.label}
              </Label>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const Earliest: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;

  /* ---------- phase 1: the greedy, on the tournament ---------- */
  const top = 262;
  const rowH = 78;
  const barH = 56;
  const axisY = top + 6 * rowH;
  const a0 = T.s.a;
  const tSort = a0 + 22;
  const tLock = T.word("a", "Lock in");
  const tThrow = T.word("a", "Throw out");
  const tRepeat = T.word("a", "Repeat");
  const tPick2 = tRepeat + 2;
  const tDrop2 = tRepeat + 18;
  const tPick3 = tRepeat + 34;
  const bFree = T.word("b", "frees the arena");
  const bRoom = T.word("b", "leaves the most room");
  const bAfter = T.word("b", "everything after");
  const cInt = T.s.c;
  const cProof = T.word("c", "Here's the proof");
  const cExch = T.word("c", "exchange argument");

  const p1: BarSpec[] = REQUEST_ORDER.map((id, i) => {
    const keys: BarKey[] = [
      { at: a0 + i * 3, row: i, color: NEUTRAL },
      { at: a0 + 10, endHot: 1 },
      { at: tSort, row: BY_END.indexOf(id), d: 20 },
      { at: tLock - 6, endHot: 0 },
    ];
    const pick = (at: number, n: number): BarKey => ({ at, color: C.mint, fill: 1, lock: 1, glow: 0.6, tag: `PICK ${n}`, tagColor: C.mint });
    const drop = (at: number, by: string): BarKey => ({ at, color: C.red, strike: 1, op: 0.38, tag: `OVERLAPS ${by}`, tagColor: C.red });
    if (id === "A") keys.push(pick(tLock, 1));
    if (id === "B") keys.push(drop(tThrow, "A"));
    if (id === "C") keys.push(drop(tThrow + 10, "A"));
    if (id === "D") keys.push(pick(tPick2, 2));
    if (id === "E") keys.push(drop(tDrop2, "D"));
    if (id === "F") keys.push(pick(tPick3, 3));
    return { id, s: MATCH[id][0], e: MATCH[id][1], label: id, keys };
  });

  /* ---------- phase 2: the exchange argument ---------- */
  const L0 = 430;
  const laneH = 150;
  const LB = 72;
  const AX2 = 700;
  const MK1 = 396;
  const MK2 = 676;
  const dOpt = T.s.d;
  const dFirst = T.word("d", "Look at its first");
  const dGreedy = T.word("d", "Greedy's first match");
  const dNoLater = T.word("d", "ends no later");
  const dBecause = T.word("d", "because greedy picked");
  const eSwap = T.s.e;
  const eReplace = T.word("e", "Replace the optimal");
  const eCollide = T.word("e", "can't collide");
  const eValid = T.word("e", "Still valid");
  const eSame = T.word("e", "Same number");
  const eOpt = T.word("e", "Still optimal");
  const fRep = T.s.f;
  const fSecond = T.word("f", "for the second match");
  const fThird = T.word("f", "then the third");
  const fSoOn = T.word("f", "and so on");
  const fTurns = T.word("f", "turns into greedy");
  const fLose = T.word("f", "without ever losing");
  const fQed = T.word("f", "So greedy is optimal");
  const proofEnd = T.s.h - 24;

  const proof: BarSpec[] = [
    {
      id: "oB",
      s: 1,
      e: 4,
      label: "B",
      keys: [
        { at: dOpt + 4, row: 0, color: C.cyan },
        { at: dFirst, hot: 1, color: C.amber },
        { at: eSwap, hot: 0, color: C.red },
        { at: eReplace, dy: -64, op: 0, d: 16 },
      ],
    },
    {
      id: "oE",
      s: 5,
      e: 8,
      label: "E",
      keys: [
        { at: dOpt + 10, row: 0, color: C.cyan },
        { at: fRep + 4, hot: 1, color: C.amber },
        { at: fSecond, hot: 0, color: C.red },
        { at: fSecond + 10, dy: -64, op: 0, d: 16 },
      ],
    },
    {
      id: "oF",
      s: 8,
      e: 10,
      label: "F",
      keys: [
        { at: dOpt + 16, row: 0, color: C.cyan },
        { at: fThird, hot: 1, color: C.amber },
        { at: fThird + 22, hot: 0, color: C.mint, fill: 0.6 },
      ],
    },
    {
      id: "gA",
      s: 0,
      e: 3,
      label: "A",
      keys: [
        { at: dGreedy, row: 1, color: C.mint, fill: 0.6 },
        { at: dGreedy + 8, hot: 1 },
        { at: eSwap, hot: 0 },
      ],
    },
    {
      id: "gD",
      s: 4,
      e: 7,
      label: "D",
      keys: [
        { at: dGreedy + 6, row: 1, color: C.mint, fill: 0.6 },
        { at: fRep + 4, hot: 1 },
        { at: fSecond + 10, hot: 0 },
      ],
    },
    {
      id: "gF",
      s: 8,
      e: 10,
      label: "F",
      keys: [
        { at: dGreedy + 12, row: 1, color: C.mint, fill: 0.6 },
        { at: fThird, hot: 1 },
        { at: fThird + 22, hot: 0 },
      ],
    },
    {
      id: "cA",
      s: 0,
      e: 3,
      label: "A",
      keys: [
        { at: eReplace + 6, row: 1, color: C.mint, fill: 0.6, glow: 1 },
        { at: eReplace + 12, row: 0, d: 18 },
        { at: eReplace + 40, glow: 0.2 },
      ],
    },
    {
      id: "cD",
      s: 4,
      e: 7,
      label: "D",
      keys: [
        { at: fSecond + 14, row: 1, color: C.mint, fill: 0.6, glow: 1 },
        { at: fSecond + 20, row: 0, d: 18 },
        { at: fSecond + 48, glow: 0.2 },
      ],
    },
  ];
  // after the last swap both lanes are identical: pulse them together
  const matchGlow: BarKey[] = [
    { at: fTurns, glow: 0.8 },
    { at: fTurns + 40, glow: 0.25 },
  ];
  for (const b of proof) if (["oF", "gA", "gD", "gF", "cA", "cD"].includes(b.id)) b.keys.push(...matchGlow);

  /* ---------- after the checkpoint: why the swap is safe ---------- */
  const h0 = T.s.h;
  const hAfter = T.word("h", "Everything after");
  const hStarts = T.word("h", "starts at or after that match ends");
  const hAlso = T.word("h", "so it also starts");
  const hNo = T.word("h", "No collisions");
  const hSwap = hNo - 16; // the payoff: greedy's A takes B's place, and nothing collides
  const replay: BarSpec[] = [
    {
      id: "rB",
      s: 1,
      e: 4,
      label: "B",
      keys: [
        { at: h0 - 20, row: 0, color: C.cyan },
        { at: hSwap - 8, color: C.red },
        { at: hSwap, dy: -64, op: 0, d: 16 },
      ],
    },
    {
      id: "rA2",
      s: 0,
      e: 3,
      label: "A",
      keys: [
        { at: hSwap + 4, row: 1, color: C.mint, fill: 0.6, glow: 1 },
        { at: hSwap + 8, row: 0, d: 18 },
        { at: hSwap + 40, glow: 0.3 },
      ],
    },
    {
      id: "rE",
      s: 5,
      e: 8,
      label: "E",
      keys: [
        { at: h0 - 16, row: 0, color: C.cyan },
        { at: hAfter, hot: 1, color: C.amber },
        { at: hNo, hot: 0, color: C.cyan },
      ],
    },
    {
      id: "rF",
      s: 8,
      e: 10,
      label: "F",
      keys: [
        { at: h0 - 12, row: 0, color: C.cyan },
        { at: hAfter + 6, hot: 1, color: C.amber },
        { at: hNo, hot: 0, color: C.cyan },
      ],
    },
    { id: "rA", s: 0, e: 3, label: "A", keys: [{ at: h0 - 20, row: 1, color: C.mint, fill: 0.6, glow: 0.4 }] },
    { id: "rD", s: 4, e: 7, label: "D", keys: [{ at: h0 - 16, row: 1, color: C.mint, op: 0.22 }] },
    { id: "rF2", s: 8, e: 10, label: "F", keys: [{ at: h0 - 12, row: 1, color: C.mint, op: 0.22 }] },
  ];

  const mono = (s: string, color: string) => <span style={{ fontFamily: FONT.mono, fontWeight: 700, color }}>{s}</span>;

  return (
    <>
      {/* ===== phase 1 ===== */}
      <Fade from={a0} to={cProof} dim={{ at: cInt, to: 0.35 }}>
        <Axis sc={TL} y={axisY} at={a0} gridTop={top - 16} label="TIME" />
        <Region
          sc={TL}
          from={3}
          to={10}
          keys={[{ at: bAfter, from: 7 }]}
          y1={top - 10}
          y2={top + 5 * rowH + barH + 10}
          at={bFree}
          color={C.mint}
          labelKeys={[]}
        />
        <Bars sc={TL} top={top} rowH={rowH} barH={barH} bars={p1} tagX={TAG_X} />
        <StepStrip
          x={330}
          y={830}
          w={1480}
          until={T.s.b - 4}
          steps={[
            { at: a0 + 8, text: "SORT BY END" },
            { at: tLock, text: "LOCK EARLIEST END" },
            { at: tThrow, text: "DROP OVERLAPS" },
            { at: tRepeat, text: "REPEAT" },
          ]}
        />
        <Caption
          x={330}
          y={826}
          w={1480}
          until={cInt}
          keys={[
            {
              at: bFree,
              node: (
                <>
                  Ending at <span style={{ color: C.mint }}>3</span> frees the arena as early as possible.
                </>
              ),
            },
            {
              at: bRoom,
              node: (
                <>
                  Most room left for <span style={{ color: C.mint }}>everything after</span>.
                </>
              ),
            },
            {
              at: bAfter,
              node: (
                <>
                  After each pick: free from <span style={{ color: C.mint }}>7</span>, room for F.
                </>
              ),
            },
          ]}
        />
      </Fade>
      <Fade from={cInt} to={cProof} dur={8}>
        <Stamp text="JUST INTUITION" at={cInt + 4} x={680} y={430} size={70} color={C.amber} rotate={-6} />
      </Fade>
      <Stopwatch at={cProof + 8} until={cExch - 6} />

      {/* ===== phase 2 frame ===== */}
      <Fade from={cExch}>
        <div style={{ position: "absolute", left: 110, top: 246, display: "flex", alignItems: "center", gap: 20 }}>
          <Chip text="PROOF" color={C.red} solid size={26} />
          <span style={{ fontFamily: FONT.display, fontSize: 60, lineHeight: 1, letterSpacing: 2, color: C.text, paddingTop: 6 }}>EXCHANGE ARGUMENT</span>
        </div>
        <LaneLabel
          y={L0 + 2}
          at={cExch + 6}
          title="OPTIMAL"
          color={C.cyan}
          sub={[
            { at: cExch + 6, text: "ANY BEST SCHEDULE" },
            { at: fTurns, text: "NOW = GREEDY", color: C.mint },
            { at: h0 - 20, text: "ANY BEST SCHEDULE" },
          ]}
        />
        <LaneLabel y={L0 + laneH + 2} at={cExch + 12} title="GREEDY" color={C.mint} sub={[{ at: cExch + 12, text: "EARLIEST END FIRST" }]} />
        <Axis sc={TL} y={AX2} at={cExch + 4} gridTop={MK1} label="TIME" />
      </Fade>

      {/* ===== phase 2: the proof (c–f) ===== */}
      <Fade from={cExch} to={proofEnd}>
        <Bars sc={TL} top={L0} rowH={laneH} barH={LB} bars={proof} labelSize={40} rangeSize={24} />
        <VMarker sc={TL} v={3} y1={MK1} y2={MK2} at={dNoLater} until={eSwap + 12} color={C.mint} label="3" />
        <VMarker sc={TL} v={4} y1={MK1} y2={MK2} at={dNoLater + 6} until={eSwap + 12} color={C.cyan} label="4" />
        <div
          style={{
            position: "absolute",
            left: sx(TL, 3.5) - 40,
            width: 80,
            top: MK1 - 42,
            textAlign: "center",
            fontFamily: FONT.mono,
            fontWeight: 700,
            fontSize: 30,
            color: C.text,
            opacity: prog(f, dNoLater + 10, 10) * (1 - prog(f, eSwap + 12, 10)),
          }}
        >
          ≤
        </div>
        <Region sc={TL} from={3} to={5} y1={L0 - 10} y2={L0 + LB + 10} at={eCollide} until={fRep} color={C.mint} label="NO COLLISION" labelY={MK1 - 40} />
        <VMarker sc={TL} v={7} y1={MK1} y2={MK2} at={fRep + 4} until={fSecond + 26} color={C.mint} label="7" />
        <VMarker sc={TL} v={8} y1={MK1} y2={MK2} at={fRep + 10} until={fSecond + 26} color={C.cyan} label="8" />
        <div
          style={{
            position: "absolute",
            left: sx(TL, 7.5) - 40,
            width: 80,
            top: MK1 - 42,
            textAlign: "center",
            fontFamily: FONT.mono,
            fontWeight: 700,
            fontSize: 30,
            color: C.text,
            opacity: prog(f, fRep + 14, 10) * (1 - prog(f, fSecond + 26, 10)),
          }}
        >
          ≤
        </div>
        <KeyedChip
          x={TAG_X}
          y={L0 + LB / 2 - 20}
          keys={[
            { at: dOpt + 22, text: "3 MATCHES", color: C.cyan },
            { at: eValid, text: "STILL VALID", color: C.mint },
            { at: eSame, text: "STILL 3 MATCHES", color: C.mint },
            { at: eOpt, text: "STILL OPTIMAL", color: C.mint },
            { at: fRep, text: "3 MATCHES", color: C.cyan },
            { at: fLose, text: "NEVER LOST ONE", color: C.mint },
          ]}
        />
        <KeyedChip x={TAG_X} y={L0 + laneH + LB / 2 - 20} keys={[{ at: dGreedy + 18, text: "3 MATCHES", color: C.mint }]} />
        <Caption
          x={330}
          y={784}
          w={1120}
          keys={[
            { at: dOpt, node: <>Take any optimal schedule. Look at its first match.</> },
            {
              at: dNoLater,
              node: (
                <>
                  Greedy&apos;s first ends no later: {mono("3", C.mint)} {mono("≤", C.text)} {mono("4", C.cyan)}
                </>
              ),
            },
            {
              at: dBecause,
              node: (
                <>
                  Greedy took the <span style={{ color: C.mint }}>earliest end of all</span>.
                </>
              ),
            },
            {
              at: eSwap,
              node: (
                <>
                  Swap: optimal&apos;s 1st match <span style={{ color: C.red }}>B</span> out, greedy&apos;s{" "}
                  <span style={{ color: C.mint }}>A</span> in.
                </>
              ),
            },
            {
              at: eCollide,
              node: (
                <>
                  A ends no later than B, so it <span style={{ color: C.mint }}>can&apos;t collide</span> with E or F.
                </>
              ),
            },
            {
              at: eValid,
              node: (
                <>
                  Still valid · same count · <span style={{ color: C.mint }}>still optimal</span>.
                </>
              ),
            },
            {
              at: fRep,
              node: (
                <>
                  Match 2: {mono("7", C.mint)} {mono("≤", C.text)} {mono("8", C.cyan)} → swap <span style={{ color: C.red }}>E</span> for{" "}
                  <span style={{ color: C.mint }}>D</span>.
                </>
              ),
            },
            {
              at: fThird,
              node: (
                <>
                  Match 3: <span style={{ color: C.mint }}>F</span> is already greedy&apos;s pick. And so on…
                </>
              ),
            },
            {
              at: fTurns,
              node: (
                <>
                  Optimal became greedy, and <span style={{ color: C.mint }}>never lost a match</span>.
                </>
              ),
            },
          ]}
        />
        <Stamp text="Q.E.D." at={fQed} x={1500} y={772} size={84} color={C.mint} rotate={-7} />
      </Fade>

      {/* ===== after the checkpoint: the gap that guarantees no collision ===== */}
      <Fade from={h0 - 20}>
        <div style={{ position: "absolute", left: 1290, top: 254 }}>
          <KeyedChip x={0} y={0} keys={[{ at: h0 - 20, text: "WHY THE SWAP IS SAFE", color: C.amber }]} size={24} />
        </div>
        <Region
          sc={TL}
          from={3}
          to={5}
          y1={MK1}
          y2={MK2}
          at={hAlso}
          color={C.mint}
          label="NO-COLLISION GAP"
          labelY={MK1 - 40}
        />
        <Bars sc={TL} top={L0} rowH={laneH} barH={LB} bars={replay} labelSize={40} rangeSize={24} />
        <VMarker sc={TL} v={3} y1={MK1} y2={MK2} at={h0 + 2} color={C.mint} label="3" labelY={MK1 - 74} />
        <VMarker sc={TL} v={4} y1={MK1} y2={MK2} at={h0 + 10} color={C.cyan} label="4" labelY={MK1 - 74} />
        <VMarker sc={TL} v={5} y1={MK1} y2={MK2} at={hStarts} color={C.amber} label="5" labelY={MK1 - 74} />
        <Chain
          x={330}
          y={770}
          items={[
            { at: h0 + 4, value: "3", label: "GREEDY ENDS", color: C.mint },
            { at: h0 + 14, value: "4", label: "OPTIMAL ENDS", color: C.cyan },
            { at: hStarts, value: "5", label: "NEXT STARTS", color: C.amber },
          ]}
        />
        <Stamp text="NO COLLISIONS" at={hNo} x={1160} y={800} size={64} color={C.mint} rotate={-5} />
      </Fade>
    </>
  );
};

/* ======================================================================= *
 * 04 · LC 435 · NON-OVERLAPPING INTERVALS                                  *
 * ======================================================================= */
const LC435_CODE = `def eraseOverlapIntervals(intervals):
    intervals.sort(key=lambda iv: iv[1])
    kept, end = 0, float('-inf')
    for s, e in intervals:
        if s >= end:
            kept += 1
            end = e
    return len(intervals) - kept`;

/** LeetCode-style input, given unsorted. */
const LC435_IN: [number, number][] = [
  [2, 5],
  [0, 2],
  [5, 8],
  [1, 4],
  [3, 6],
];
const LC435_SORTED = [...LC435_IN].sort((p, q) => p[1] - q[1]);
/** The real decisions of the code above (s >= end). */
const LC435_SCAN = (() => {
  let end = -Infinity;
  let kept = 0;
  return LC435_SORTED.map(([s, e]) => {
    const before = end;
    const keep = s >= end;
    if (keep) {
      kept += 1;
      end = e;
    }
    return { s, e, keep, before, after: end, kept };
  });
})();
const fmtEnd = (v: number) => (v === -Infinity ? "-inf" : String(v));

const RowCursor: React.FC<{ keys: { at: number; row: number }[]; top: number; rowH: number; barH: number; x1: number; x2: number; until: number }> = ({
  keys,
  top,
  rowH,
  barH,
  x1,
  x2,
  until,
}) => {
  const f = useCurrentFrame();
  if (f < keys[0].at) return null;
  const t = prog(f, keys[0].at, 10) * (1 - prog(f, until, 10));
  if (t <= 0) return null;
  const row = chainNum(f, keys, (k) => k.row, 0, 10);
  const y = top + row * rowH;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t }}>
      <div
        style={{
          position: "absolute",
          left: x1,
          top: y - 7,
          width: x2 - x1,
          height: barH + 14,
          background: `linear-gradient(90deg, ${alpha(C.red, 0.16)}, ${alpha(C.red, 0.03)})`,
          borderLeft: `4px solid ${C.red}`,
        }}
      />
      <svg width={30} height={30} style={{ position: "absolute", left: x1 + 12, top: y + barH / 2 - 15 }}>
        <path d="M 4 3 L 26 15 L 4 27 Z" fill={C.red} />
      </svg>
    </div>
  );
};

export const LC435: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const sc: Scale = { x: 250, w: 640, lo: 0, hi: 8 };
  const top = 492;
  const rowH = 62;
  const barH = 46;
  const axisY = top + 5 * rowH + 6;
  const a0 = T.s.a;
  const aFlip = T.word("a", "flips the question");
  const aRest = T.word("a", "so the rest");
  const aSame = T.word("a", "Same thing");
  const aKeep = T.word("a", "Keep the maximum");
  const aRemove = T.word("a", "Remove the rest");
  const b0 = T.s.b;
  const bTrack = T.word("b", "Track where");
  const bEach = T.word("b", "For each interval");
  const bIf = T.word("b", "if it starts");
  const bKeep = T.word("b", "keep it");
  const bMove = T.word("b", "move the end");
  const bOther = T.word("b", "Otherwise");
  const bRemove = T.word("b", "Remove it");
  const cLog = T.word("c", "n log n");
  const cLinear = T.word("c", "the scan is linear");
  const cWhole = T.word("c", "That's the whole");

  // scan timing: the first two steps follow the narration, the rest keep its rhythm
  const cursorAt = [bEach, bMove + 20, bRemove + 14, bRemove + 46, bRemove + 78];
  const cmpAt = [bIf, bOther, cursorAt[2] + 6, cursorAt[3] + 6, cursorAt[4] + 6];
  const verdictAt = [bKeep, bRemove, cursorAt[2] + 14, cursorAt[3] + 14, cursorAt[4] + 14];
  const endAt = [bMove, -1, cursorAt[2] + 20, -1, cursorAt[4] + 20];
  const retAt = cursorAt[4] + 34;
  const sortAt = b0 + 10;

  const bars: BarSpec[] = LC435_SORTED.map(([s, e], i) => {
    const inRow = LC435_IN.findIndex(([p, q]) => p === s && q === e);
    const st = LC435_SCAN[i];
    const keys: BarKey[] = [
      { at: aRest + inRow * 6, row: inRow, color: NEUTRAL },
      { at: sortAt, row: i, d: 20 },
      st.keep
        ? { at: verdictAt[i], color: C.mint, fill: 1, glow: 0.5, tag: "KEEP", tagColor: C.mint }
        : { at: verdictAt[i], color: C.red, strike: 1, op: 0.5, tag: "REMOVE", tagColor: C.red },
    ];
    return { id: `iv${i}`, s, e, keys };
  });

  const endKeys: { at: number; v: number }[] = [{ at: bTrack, v: -0.45 }];
  const endLabels: { at: number; text: string }[] = [{ at: bTrack, text: "end = -inf" }];
  LC435_SCAN.forEach((st, i) => {
    if (st.keep) {
      endKeys.push({ at: endAt[i], v: st.after });
      endLabels.push({ at: endAt[i] + 8, text: `end = ${st.after}` });
    }
  });

  const codeKeys = [
    { at: b0, reveal: 2, hl: [2], color: C.amber, tag: "SORT BY END" },
    { at: bTrack, reveal: 3, hl: [3], color: C.amber, tag: "TRACK END" },
    { at: bEach, reveal: 4, hl: [4], color: C.red, tag: "SCAN" },
    { at: bIf, reveal: 5, hl: [5], color: C.red, tag: "s >= end ?" },
    { at: bKeep, reveal: 7, hl: [6, 7], color: C.mint, tag: "KEEP" },
    { at: bOther, hl: [5], color: C.red, tag: "OVERLAP" },
    { at: bRemove, hl: [5], color: C.red, tag: "REMOVE" },
    ...[2, 3, 4].flatMap((i) => [
      { at: cmpAt[i], hl: [5], color: C.red, tag: "s >= end ?" },
      LC435_SCAN[i].keep ? { at: verdictAt[i], hl: [6, 7], color: C.mint, tag: "KEEP" } : { at: verdictAt[i], hl: [5], color: C.red, tag: "REMOVE" },
    ]),
    { at: retAt, reveal: 8, hl: [8], color: C.mint, tag: "RETURN 5 − 3" },
  ];

  const n = LC435_IN.length;
  const kept = LC435_SCAN[LC435_SCAN.length - 1].kept;
  const readKeys = LC435_SCAN.map((st, i) => ({
    at: cmpAt[i],
    node: (
      <span style={{ fontFamily: FONT.mono, fontSize: 30 }}>
        <span style={{ color: C.muted }}>[{st.s}, {st.e}]:</span> {st.s} {">="} {fmtEnd(st.before)} ?{" "}
        {f >= verdictAt[i] ? (
          <span style={{ color: st.keep ? C.mint : C.red, fontWeight: 700 }}>{st.keep ? "yes → KEEP" : "no → REMOVE"}</span>
        ) : null}
      </span>
    ),
  }));
  const keptNow = (() => {
    let k = 0;
    LC435_SCAN.forEach((st, i) => {
      if (st.keep && f >= verdictAt[i]) k = st.kept;
    });
    return k;
  })();
  const flip = prog(f, aSame, 14);
  const done = f >= retAt;

  return (
    <>
      <div style={{ position: "absolute", left: 110, top: 244, opacity: prog(f, a0, 12) }}>
        <Chip text="LC 435 · NON-OVERLAPPING INTERVALS" color={C.red} size={26} />
      </div>
      {/* the flipped question */}
      {f >= aFlip ? (
        <div
          style={{
            position: "absolute",
            left: 112,
            top: 314,
            display: "flex",
            alignItems: "baseline",
            gap: 20,
            whiteSpace: "nowrap",
            opacity: prog(f, aFlip, 12),
          }}
        >
          <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.amber }}>MIN TO REMOVE</span>
          <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.text, opacity: flip }}>=</span>
          <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: C.text, opacity: flip }}>N −</span>
          <span
            style={{
              fontFamily: FONT.display,
              fontSize: 56,
              lineHeight: 1,
              color: C.mint,
              opacity: prog(f, aKeep, 12),
              textShadow: `0 0 20px ${alpha(C.mint, 0.4)}`,
            }}
          >
            MAX TO KEEP
          </span>
        </div>
      ) : null}
      {f >= aRemove ? (
        <div style={{ position: "absolute", left: 112, top: 384, fontFamily: FONT.mono, fontSize: 32, color: C.text, opacity: prog(f, aRemove, 12), whiteSpace: "nowrap" }}>
          removals = n − kept
          {done ? (
            <span style={{ opacity: prog(f, retAt, 10) }}>
              {"  "}= {n} − {kept} = <span style={{ color: C.mint, fontWeight: 700 }}>{n - kept}</span>
            </span>
          ) : null}
        </div>
      ) : null}
      {/* timeline */}
      <Axis sc={sc} y={axisY} at={aRest - 6} gridTop={top - 14} />
      <div style={{ position: "absolute", left: 676, top: 254, opacity: prog(f, aRest, 10) }}>
        <Label size={26} color={C.text}>
          n = {n}
        </Label>
      </div>
      <RowCursor
        keys={cursorAt.map((at, row) => ({ at, row }))}
        top={top}
        rowH={rowH}
        barH={barH}
        x1={122}
        x2={1000}
        until={retAt}
      />
      <VMarker sc={sc} vKeys={endKeys} labelKeys={endLabels} y1={top - 12} y2={axisY} at={bTrack} color={C.amber} labelSize={22} labelY={top - 40} />
      <Bars sc={sc} top={top} rowH={rowH} barH={barH} bars={bars} />
      <Caption x={122} y={axisY + 52} w={900} keys={readKeys} until={retAt} size={30} />
      {f >= bEach ? (
        <div
          style={{
            position: "absolute",
            left: 122,
            top: axisY + 100,
            fontFamily: FONT.mono,
            fontSize: 28,
            color: C.muted,
            opacity: prog(f, bEach, 10),
            whiteSpace: "nowrap",
          }}
        >
          kept = <span style={{ color: C.mint, fontWeight: 700 }}>{keptNow}</span>
        </div>
      ) : null}
      {/* code + cost */}
      <CodeBlock x={1040} y={250} w={770} fontSize={26} title="lc435.py" code={LC435_CODE} appearAt={b0} keys={codeKeys} />
      <KeyedChip x={1040} y={700} keys={[{ at: cLog, text: "SORT · O(n log n)", color: C.amber }]} size={24} />
      <KeyedChip x={1360} y={700} keys={[{ at: cLinear, text: "SCAN · O(n)", color: C.cyan }]} size={24} />
      {f >= cWhole ? (
        <div style={{ position: "absolute", left: 1040, top: 768, opacity: prog(f, cWhole, 12), scale: String(0.9 + 0.1 * prog(f, cWhole, 12)) }}>
          <Label size={24}>TOTAL TIME</Label>
          <div
            style={{
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 104,
              lineHeight: 1.05,
              color: C.mint,
              whiteSpace: "nowrap",
              textShadow: `0 0 36px ${alpha(C.mint, 0.4)}`,
            }}
          >
            O(n log n)
          </div>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 05 · JUMP GAME                                                           *
 * ======================================================================= */
const JUMP_CODE = `def canJump(nums):
    reach = 0
    for i, x in enumerate(nums):
        if i > reach:
            return False
        reach = max(reach, i + x)
    return True`;

const JX = 170;
const JY = 440;
const JW = 124;
const JG = 18;
const jL = (i: number) => JX + i * (JW + JG);
const jC = (i: number) => jL(i) + JW / 2;

type JumpStep = { i: number; x: number; before: number; reach: number; stuck: boolean };
const traceJump = (nums: number[]): { steps: JumpStep[]; ok: boolean } => {
  let reach = 0;
  const steps: JumpStep[] = [];
  for (let i = 0; i < nums.length; i++) {
    if (i > reach) {
      steps.push({ i, x: nums[i], before: reach, reach, stuck: true });
      return { steps, ok: false };
    }
    const nr = Math.max(reach, i + nums[i]);
    steps.push({ i, x: nums[i], before: reach, reach: nr, stuck: false });
    reach = nr;
  }
  return { steps, ok: true };
};
const RUN1 = [2, 3, 1, 1, 4];
const RUN2 = [3, 2, 1, 0, 4];
const TRACE1 = traceJump(RUN1); // reach 2, 4, 4, 4, 8 → True
const TRACE2 = traceJump(RUN2); // reach 3, 3, 3, 3, then 4 > 3 → False

const ReachBar: React.FC<{ at: number; keys: { at: number; v: number }[]; y: number; n: number; wallAt?: number; wallUntil?: number }> = ({
  at,
  keys,
  y,
  n,
  wallAt,
  wallUntil,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const v = chainNum(f, keys, (k) => k.v, 0, 16);
  const shown = Math.min(v, n - 1);
  const right = jL(0) + JW + shown * (JW + JG);
  const h = 48;
  const wall = wallAt !== undefined && f >= wallAt && (wallUntil === undefined || f < wallUntil) ? prog(f, wallAt, 10) : 0;
  const val = Math.round(v);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t }}>
      <div style={{ position: "absolute", left: jL(0), top: y, width: jL(n - 1) + JW - jL(0), height: h, border: `2px dashed ${C.line}`, boxSizing: "border-box" }} />
      <div
        style={{
          position: "absolute",
          left: jL(0),
          top: y,
          width: (right - jL(0)) * t,
          height: h,
          background: `linear-gradient(90deg, ${alpha(C.mint, 0.25)}, ${alpha(C.mint, 0.75)})`,
          borderRight: `5px solid ${C.mint}`,
          boxSizing: "border-box",
          boxShadow: `0 0 24px ${alpha(C.mint, 0.35)}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          paddingRight: 14,
        }}
      >
        <span style={{ fontFamily: FONT.display, fontSize: 34, lineHeight: 1, paddingTop: 4, color: C.bg, whiteSpace: "nowrap" }}>REACH {val}</span>
      </div>
      {v > n - 1 + 0.05 ? (
        <div
          style={{
            position: "absolute",
            left: jL(n - 1) + JW + 14,
            top: y + 6,
            fontFamily: FONT.mono,
            fontWeight: 700,
            fontSize: 28,
            color: C.mint,
            whiteSpace: "nowrap",
            opacity: prog(v, n - 1, 1),
          }}
        >
          → {val}
        </div>
      ) : null}
      {wall > 0 ? (
        <div
          style={{
            position: "absolute",
            left: right - 3,
            top: y - 18,
            width: 6,
            height: h + 36,
            background: C.red,
            opacity: wall,
            boxShadow: `0 0 16px ${alpha(C.red, 0.8)}`,
          }}
        />
      ) : null}
    </div>
  );
};

/**
 * "+x" label sitting ON a jump arc at its true apex. ArrayRow draws each arc as a quadratic Bézier from
 * (cx(from), y−10) with control point h = 46 + 0.22·|dx| above it, so the curve's apex is h/2 above the chord.
 */
const ArcLabel: React.FC<{ from: number; to: number; at: number; until?: number; text: string; color: string }> = ({ from, to, at, until, text, color }) => {
  const f = useCurrentFrame();
  if (f < at + 8) return null;
  const t = prog(f, at + 8, 10) * (until !== undefined ? 1 - prog(f, until, 10) : 1);
  if (t <= 0) return null;
  const x1 = jC(from);
  const x2 = jC(to);
  const h = 46 + Math.abs(x2 - x1) * 0.22;
  const apexY = JY - 10 - h / 2;
  return (
    <div
      style={{
        position: "absolute",
        left: (x1 + x2) / 2 - 40,
        top: apexY - 17,
        width: 80,
        display: "flex",
        justifyContent: "center",
        opacity: t,
      }}
    >
      <span
        style={{
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 24,
          lineHeight: 1,
          letterSpacing: 1,
          color,
          background: C.bg,
          border: `2px solid ${color}`,
          padding: "4px 9px 3px",
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </span>
    </div>
  );
};

const Pointer: React.FC<{ keys: { at: number; i: number }[]; until: number; y: number }> = ({ keys, until, y }) => {
  const f = useCurrentFrame();
  if (f < keys[0].at) return null;
  const t = prog(f, keys[0].at, 10) * (1 - prog(f, until, 10));
  if (t <= 0) return null;
  const i = chainNum(f, keys, (k) => k.i, 0, 10);
  const x = jL(0) + JW / 2 + i * (JW + JG);
  return (
    <div style={{ position: "absolute", left: x - 30, top: y, width: 60, opacity: t, textAlign: "center" }}>
      <svg width={30} height={18} style={{ display: "block", margin: "0 auto" }}>
        <path d="M 15 0 L 30 18 L 0 18 Z" fill={C.red} />
      </svg>
      <div style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 26, color: C.red, lineHeight: 1.1 }}>i</div>
    </div>
  );
};

export const Jump: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const aJump = T.word("a", "Jump Game");
  const aEach = T.word("a", "Each number");
  const aMax = T.word("a", "maximum jump");
  const aGoal = T.word("a", "Can you reach");
  const bDP = T.word("b", "every jump");
  const bGreedy = T.word("b", "greedy shortcut");
  const bReach = T.word("b", "farthest index");
  const c0 = T.s.c;
  const cBeyond = T.word("c", "if it's beyond");
  const cOther = T.word("c", "Otherwise");
  const cJump = T.word("c", "i plus the jump");
  const dRead = [T.word("d", "Two"), T.word("d", "three"), T.word("d", "one"), T.word("d", "one", 1), T.word("d", "four")];
  const dGrow2 = T.word("d", "grows to two");
  const dThen4 = T.word("d", "then four");
  const dReach = T.word("d", "last index is reachable");
  const e0 = T.s.e;
  const eNums = [T.word("e", "three"), T.word("e", "two"), T.word("e", "one"), T.word("e", "zero"), T.word("e", "four")];
  const f0 = T.s.f;
  const fEvery = T.word("f", "Every path");
  const fZero = T.word("f", "the zero at index three");
  const fStuck = T.word("f", "gets stuck");
  const fAt4 = T.word("f", "At index four");
  const fPast = T.word("f", "four is past");
  const fFalse = T.word("f", "the answer is false");

  // run 1 step frames (i = 0..4) — reach 2 and 4 land on the spoken words
  const s1 = [dGrow2 - 4, dThen4 - 6, dReach - 6, dReach + 6, dReach + 18];
  const true1 = dReach + 34;
  // run 2 step frames (i = 0..4)
  const s2 = [f0, fEvery + 12, fEvery + 32, fZero, fAt4];

  const reachKeys = [
    { at: bReach, v: 0 },
    ...TRACE1.steps.map((st, k) => ({ at: s1[k] + 6, v: st.reach })),
    { at: e0, v: 0 },
    ...TRACE2.steps.filter((st) => !st.stuck).map((st, k) => ({ at: s2[k] + 6, v: st.reach })),
  ];
  const ptrKeys = [
    ...TRACE1.steps.map((st, k) => ({ at: s1[k], i: st.i })),
    { at: e0, i: 0 },
    ...TRACE2.steps.map((st, k) => ({ at: s2[k], i: st.i })),
  ];

  const allJumps: [number, number][] = [];
  RUN1.forEach((x, i) => {
    for (let j = i + 1; j <= Math.min(RUN1.length - 1, i + x); j++) allJumps.push([i, j]);
  });

  const hl1 = [
    { at: aGoal, until: c0, cells: [4], color: C.amber, pulse: true },
    ...dRead.map((at, i) => ({ at, until: at + 12, cells: [i], color: C.amber })),
    ...TRACE1.steps.map((st, k) => ({ at: s1[k], until: k < 4 ? s1[k + 1] : true1, cells: [st.i], color: C.red })),
    { at: dThen4 + 6, until: s1[4], cells: [4], color: C.mint },
    { at: true1, cells: [0, 1, 2, 3, 4], color: C.mint },
  ];
  const hl2 = [
    ...TRACE2.steps.map((st, k) => ({ at: s2[k], until: k < 4 ? s2[k + 1] : undefined, cells: [st.i], color: C.red })),
    { at: fStuck, cells: [3], color: C.amber, pulse: true },
    { at: fAt4, cells: [4], color: C.red, pulse: true },
  ];
  // the greedy's own jumps (labelled on the arc apex by ArcLabel, not by ArrayRow)
  const trace1Arcs = [
    { at: s1[0] + 2, from: 0, to: 2, color: C.mint, text: "+2" },
    { at: s1[1] + 2, from: 1, to: 4, color: C.mint, text: "+3" },
  ];
  const trace2Arcs = [
    { at: s2[0] + 2, from: 0, to: 3, color: C.mint, text: "+3" },
    { at: s2[1] + 2, from: 1, to: 3, color: C.amber, text: "+2" },
    { at: s2[2] + 2, from: 2, to: 3, color: C.amber, text: "+1" },
  ];
  const arcs1 = [
    ...allJumps.map(([a, b], k) => ({ at: bDP + k * 4, until: bGreedy + 6, from: a, to: b, color: alpha(C.amber, 0.6) })),
    ...trace1Arcs.map(({ at, from, to, color }) => ({ at, from, to, color })),
  ];
  const arcs2 = trace2Arcs.map(({ at, from, to, color }) => ({ at, from, to, color }));

  const line = (st: JumpStep) =>
    st.stuck ? (
      <>
        i = {st.i} {">"} reach = {st.before} <span style={{ color: C.red, fontWeight: 700 }}>→ return False</span>
      </>
    ) : (
      <>
        i={st.i}: reach = max({st.before}, {st.i}+{st.x}) = <span style={{ color: C.mint, fontWeight: 700 }}>{st.reach}</span>
      </>
    );
  const readKeys = [
    ...TRACE1.steps.map((st, k) => ({ at: s1[k], node: <span style={{ fontFamily: FONT.mono, fontSize: 28 }}>{line(st)}</span> })),
    {
      at: true1,
      node: (
        <span style={{ fontFamily: FONT.mono, fontSize: 28 }}>
          loop done <span style={{ color: C.mint, fontWeight: 700 }}>→ return True</span>
        </span>
      ),
    },
    { at: e0, node: <span /> },
    ...TRACE2.steps.map((st, k) => ({
      at: st.stuck ? fPast : s2[k],
      node: <span style={{ fontFamily: FONT.mono, fontSize: 28 }}>{line(st)}</span>,
    })),
  ];

  const codeKeys = [
    { at: c0, reveal: 3, hl: [3], color: C.amber, tag: "LEFT TO RIGHT" },
    { at: cBeyond, reveal: 5, hl: [4, 5], color: C.red, tag: "STUCK" },
    { at: cOther, reveal: 6, hl: [6], color: C.mint, tag: "GROW REACH" },
    { at: cJump + 24, reveal: 7, hl: [] },
    ...TRACE1.steps.map((st, k) => ({ at: s1[k], hl: [6], color: C.mint, tag: `REACH ${st.reach}` })),
    { at: true1, hl: [7], color: C.mint, tag: "TRUE" },
    { at: e0, hl: [] },
    ...TRACE2.steps
      .filter((st) => !st.stuck)
      .map((st, k) => ({ at: s2[k], hl: [6], color: k === 0 ? C.mint : C.amber, tag: k === 0 ? `REACH ${st.reach}` : `STILL ${st.reach}` })),
    { at: fAt4, hl: [4], color: C.red, tag: "4 > 3 ?" },
    { at: fPast, hl: [4, 5], color: C.red, tag: "FALSE" },
  ];

  return (
    <>
      <div style={{ position: "absolute", left: 110, top: 244, opacity: prog(f, aJump, 12) }}>
        <Chip text="LC 55 · JUMP GAME" color={C.red} size={26} />
      </div>
      {/* problem card (until the code arrives) */}
      <Fade from={aEach} to={c0 - 8}>
        <div
          style={{
            position: "absolute",
            left: 1080,
            top: 300,
            width: 720,
            padding: "30px 36px",
            boxSizing: "border-box",
            background: C.panel,
            clipPath: cut(20),
            borderLeft: `5px solid ${C.amber}`,
          }}
        >
          <Label size={22}>THE RULES</Label>
          <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 34, lineHeight: 1.35, color: C.text, marginTop: 12, whiteSpace: "nowrap" }}>
            <span style={{ fontFamily: FONT.mono, color: C.amber }}>nums[i]</span> = the <b>maximum</b> jump from i.
          </div>
          <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 34, lineHeight: 1.35, color: C.text, marginTop: 14, opacity: prog(f, aGoal, 12) }}>
            Start at 0. Can you reach the <span style={{ color: C.amber }}>last index</span>?
          </div>
        </div>
      </Fade>
      {f >= aGoal && f < c0 + 10 ? (
        <div
          style={{
            position: "absolute",
            left: jL(4),
            width: JW,
            top: JY + JW + 40,
            textAlign: "center",
            opacity: prog(f, aGoal, 10) * (1 - prog(f, c0, 10)),
          }}
        >
          <Label size={22} color={C.amber}>
            GOAL
          </Label>
        </div>
      ) : null}
      {/* beat a opening: the jump lengths on stage, ghosted, until "Each number tells you…" wakes the row up */}
      {f < aEach + 22 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 0.4 }}>
          <ArrayRow x={JX} y={JY} values={RUN1} cellW={JW} cellH={JW} gap={JG} fontSize={64} appearAt={T.s.a + 6} disappearAt={aEach + 8} />
        </div>
      ) : null}
      <ArrayRow x={JX} y={JY} values={RUN1} cellW={JW} cellH={JW} gap={JG} fontSize={64} appearAt={aEach} disappearAt={e0} hl={hl1} arcs={arcs1} />
      <ArrayRow
        x={JX}
        y={JY}
        values={RUN2}
        cellW={JW}
        cellH={JW}
        gap={JG}
        fontSize={64}
        appearAt={e0 + 4}
        fillAt={Object.fromEntries(eNums.map((at, i) => [i, at]))}
        hl={hl2}
        arcs={arcs2}
      />
      {trace1Arcs.map((a) => (
        <ArcLabel key={`a1${a.from}`} from={a.from} to={a.to} at={a.at} until={e0} text={a.text} color={a.color} />
      ))}
      {trace2Arcs.map((a) => (
        <ArcLabel key={`a2${a.from}`} from={a.from} to={a.to} at={a.at} text={a.text} color={a.color} />
      ))}
      <Pointer keys={ptrKeys} until={T.dur} y={JY + JW + 40} />
      <ReachBar at={bReach} keys={reachKeys} y={668} n={5} wallAt={fPast} />
      <Caption x={JX} y={752} w={760} keys={readKeys} size={28} />
      <Fade from={true1} to={e0} dur={8}>
        <Stamp text="TRUE" at={true1 + 4} x={690} y={800} size={78} color={C.mint} rotate={-6} />
      </Fade>
      <Stamp text="FALSE" at={fFalse} x={690} y={800} size={78} color={C.red} rotate={-6} />
      {/* DP vs greedy */}
      <KeyedChip x={1080} y={700} keys={[{ at: bDP, text: "DP · TRY EVERY JUMP · O(n²)", color: C.amber }]} size={24} />
      <KeyedChip x={1080} y={764} keys={[{ at: bGreedy, text: "GREEDY · TRACK THE FARTHEST REACH · O(n)", color: C.mint }]} size={24} />
      <CodeBlock x={1080} y={250} w={730} fontSize={28} title="lc55.py" code={JUMP_CODE} appearAt={c0} keys={codeKeys} />
    </>
  );
};

/* ======================================================================= *
 * 06 · GREEDY OR DP?                                                       *
 * ======================================================================= */
const Coin: React.FC<{ x: number; y: number; v: number; at: number; d?: number; color?: string }> = ({ x, y, v, at, d = 78, color = C.amber }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = pop(f, at);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: d,
        height: d,
        borderRadius: "50%",
        border: `4px solid ${color}`,
        background: `radial-gradient(circle at 35% 30%, ${alpha(color, 0.38)}, ${alpha(color, 0.08)})`,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT.display,
        fontSize: d * 0.5,
        paddingTop: 4,
        color: C.text,
        scale: String(t),
        opacity: Math.min(1, t * 1.5),
      }}
    >
      {v}
    </div>
  );
};

const CoinPanel: React.FC<{
  x: number;
  y: number;
  at: number;
  coins: number[];
  amount: number;
  greedy: number[];
  greedyAt: number;
  best: number[];
  bestAt: number;
  verdictAt: number;
  ok: boolean;
}> = (p) => {
  const f = useCurrentFrame();
  if (f < p.at) return null;
  const t = prog(f, p.at, 14);
  const W = 800;
  const H = 420;
  const verdict = f >= p.verdictAt;
  const vCol = p.ok ? C.mint : C.red;
  const row = (label: string, y: number, coins: number[], at: number, isBest: boolean) => {
    const totalAt = at + coins.length * 9 + 8;
    const totCol = isBest ? C.mint : verdict && !p.ok ? C.red : C.text;
    return (
      <>
        <Label size={24} color={C.muted} style={{ position: "absolute", left: 32, top: y + 26 }}>
          {label}
        </Label>
        {coins.map((c, k) => (
          <Coin key={k} x={190 + k * 92} y={y} v={c} at={at + k * 9} />
        ))}
        {f >= totalAt ? (
          <div
            style={{
              position: "absolute",
              left: 590,
              top: y + 14,
              fontFamily: FONT.display,
              fontSize: 50,
              lineHeight: 1,
              color: totCol,
              opacity: prog(f, totalAt, 10),
              whiteSpace: "nowrap",
            }}
          >
            {coins.length} COINS
          </div>
        ) : null}
      </>
    );
  };
  return (
    <div style={{ position: "absolute", left: p.x, top: p.y, width: W, height: H, opacity: t, translate: `0px ${(1 - t) * 30}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, clipPath: cut(22), borderTop: `4px solid ${verdict ? vCol : C.line}` }} />
      <div style={{ position: "absolute", left: 32, top: 26, display: "flex", alignItems: "baseline", gap: 16, whiteSpace: "nowrap" }}>
        <Label size={24}>COINS</Label>
        <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 40, color: C.text }}>{`{${p.coins.join(", ")}}`}</span>
      </div>
      <div style={{ position: "absolute", right: 32, top: 22, display: "flex", alignItems: "baseline", gap: 12, whiteSpace: "nowrap" }}>
        <Label size={24} color={C.amber}>
          MAKE
        </Label>
        <span style={{ fontFamily: FONT.display, fontSize: 60, lineHeight: 1, color: C.amber }}>{p.amount}</span>
      </div>
      {row("GREEDY", 112, p.greedy, p.greedyAt, false)}
      {row("BEST", 222, p.best, p.bestAt, true)}
      <Stamp text={p.ok ? "WORKS" : "BROKEN"} at={p.verdictAt} x={p.ok ? 540 : 500} y={322} size={58} color={vCol} rotate={-5} />
    </div>
  );
};

const FlowNode: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  at: number;
  color: string;
  title: string;
  titleSize?: number;
  sub?: React.ReactNode;
  subAt?: number;
  icon?: React.ReactNode;
}> = ({ x, y, w, h, at, color, title, titleSize = 52, sub, subAt, icon }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const ts = subAt !== undefined ? prog(f, subAt, 12) : 1;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: t, scale: String(0.9 + 0.1 * t) }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `linear-gradient(160deg, ${alpha(color, 0.16)}, ${C.panelSolid} 70%)`,
          border: `3px solid ${color}`,
          clipPath: cut(18),
          boxSizing: "border-box",
        }}
      />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", gap: 20, padding: "0 26px", boxSizing: "border-box" }}>
        {icon}
        <div>
          <div style={{ fontFamily: FONT.display, fontSize: titleSize, lineHeight: 1, letterSpacing: 1.5, color, whiteSpace: "nowrap", paddingTop: 4 }}>{title}</div>
          {sub ? (
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, lineHeight: 1.22, color: C.text, marginTop: 6, opacity: ts }}>{sub}</div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const FlowArrow: React.FC<{ x1: number; y1: number; x2: number; y2: number; at: number; color?: string; label?: string; lx?: number; ly?: number }> = ({
  x1,
  y1,
  x2,
  y2,
  at,
  color = C.muted,
  label,
  lx,
  ly,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14, EASE_IN_OUT);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={4} strokeDasharray={len} strokeDashoffset={len * (1 - t)} />
        <g transform={`translate(${x2} ${y2}) rotate(${ang})`} opacity={t > 0.85 ? 1 : 0}>
          <path d="M 2 0 L -16 -10 L -16 10 Z" fill={color} />
        </g>
      </svg>
      {label ? (
        <div
          style={{
            position: "absolute",
            left: lx ?? (x1 + x2) / 2 - 40,
            top: ly ?? (y1 + y2) / 2 - 40,
            width: 80,
            textAlign: "center",
            opacity: prog(f, at + 6, 10),
          }}
        >
          <Label size={24} color={color}>
            {label}
          </Label>
        </div>
      ) : null}
    </>
  );
};

const Crosshair: React.FC<{ size: number; color: string }> = ({ size, color }) => {
  const f = useCurrentFrame();
  const r = size / 2 - 6;
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <g transform={`translate(${size / 2} ${size / 2}) rotate(${f * 0.6})`}>
        <circle r={r} fill="none" stroke={color} strokeWidth={3} />
        <circle r={r * 0.3} fill={color} />
        {[0, 90, 180, 270].map((a) => (
          <line key={a} x1={0} y1={-r - 4} x2={0} y2={-r + 12} stroke={color} strokeWidth={3} transform={`rotate(${a})`} />
        ))}
      </g>
    </svg>
  );
};

export const Vs: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const a0 = T.s.a;
  const aRemember = T.word("a", "Remember the coins");
  const aOne = T.word("a", "With coins one");
  const aFailed = T.word("a", "greedy failed");
  const aEveryday = T.word("a", "With everyday coins");
  const aWorks = T.word("a", "greedy works");
  const aSame = T.word("a", "Same problem");
  const b0 = T.s.b;
  const bIdea = T.word("b", "Got a greedy idea");
  const bAttack = T.word("b", "attack it");
  const bTwo = T.word("b", "two minutes");
  const bTiny = T.word("b", "tiny inputs");
  const c0 = T.s.c;
  const cDP = T.word("c", "switch to D P");
  const cCant = T.word("c", "If you can't");
  const cExch = T.word("c", "try the exchange argument");
  const cSwap = T.word("c", "Can you swap");
  const cShip = T.word("c", "If yes, ship it");
  const d0 = T.s.d;

  const ring = prog(f, bTwo, 110, (x) => x); // the 2-minute timebox filling up
  const q = f >= d0 - 2 ? prog(f, d0 - 2, 14) : 0;

  return (
    <>
      {/* ---- coins: same problem, different input ---- */}
      <Fade from={a0} to={b0 - 4}>
        <KeyLine at={a0} y={246} size={46}>
          When is greedy <span style={{ color: C.amber }}>safe</span>?
        </KeyLine>
        <CoinPanel x={130} y={330} at={aRemember} coins={[1, 3, 4]} amount={6} greedy={[4, 1, 1]} greedyAt={aOne + 10} best={[3, 3]} bestAt={aOne + 46} verdictAt={aFailed} ok={false} />
        <CoinPanel
          x={990}
          y={330}
          at={aRemember + 8}
          coins={[1, 5, 10, 25]}
          amount={41}
          greedy={[25, 10, 5, 1]}
          greedyAt={aEveryday + 30}
          best={[25, 10, 5, 1]}
          bestAt={aEveryday + 70}
          verdictAt={aWorks}
          ok
        />
        <KeyLine at={aSame} y={800} size={52}>
          Same problem. <span style={{ color: C.amber }}>Different input.</span>
        </KeyLine>
      </Fade>

      {/* ---- the 2-minute workflow ---- */}
      <Fade from={b0} dim={{ at: d0 - 2, to: 0.16 }}>
        <div style={{ position: "absolute", left: 110, top: 244 }}>
          <Chip text="THE 2-MINUTE WORKFLOW" color={C.red} size={26} />
        </div>
        <FlowNode x={130} y={360} w={300} h={130} at={bIdea} color={C.text} title="GREEDY IDEA" titleSize={50} />
        <FlowArrow x1={436} y1={425} x2={514} y2={425} at={bAttack - 8} />
        <FlowNode
          x={520}
          y={360}
          w={400}
          h={130}
          at={bAttack}
          color={C.red}
          title="1 · ATTACK"
          titleSize={58}
          icon={<Crosshair size={74} color={C.red} />}
        />
        {f >= bTwo ? (
          <div style={{ position: "absolute", left: 520, top: 506, display: "flex", alignItems: "center", gap: 16, opacity: prog(f, bTwo, 12) }}>
            <svg width={56} height={56} style={{ rotate: "-90deg" }}>
              <circle cx={28} cy={28} r={22} stroke={C.line} strokeWidth={6} fill="none" />
              <circle
                cx={28}
                cy={28}
                r={22}
                stroke={C.red}
                strokeWidth={6}
                fill="none"
                strokeDasharray={2 * Math.PI * 22}
                strokeDashoffset={2 * Math.PI * 22 * (1 - ring)}
              />
            </svg>
            <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 34, color: C.text }}>2:00</span>
            <Label size={22}>TIMEBOX</Label>
          </div>
        ) : null}
        {f >= bTiny ? (
          <div style={{ position: "absolute", left: 520, top: 578, opacity: prog(f, bTiny, 10), translate: `0px ${(1 - prog(f, bTiny, 10)) * 10}px` }}>
            <Chip text="TINY INPUTS · HUNT A COUNTEREXAMPLE" color={C.amber} size={22} />
          </div>
        ) : null}
        {/* decision */}
        <FlowArrow x1={926} y1={425} x2={998} y2={425} at={c0 - 6} />
        {f >= c0 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: prog(f, c0, 12) }}>
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              <polygon points="1115,310 1230,425 1115,540 1000,425" fill={alpha(C.amber, 0.08)} stroke={C.amber} strokeWidth={3} />
            </svg>
            <div style={{ position: "absolute", left: 1015, width: 200, top: 396, textAlign: "center" }}>
              <Label size={26} color={C.text}>
                FOUND ONE?
              </Label>
            </div>
          </div>
        ) : null}
        <FlowArrow x1={1232} y1={425} x2={1334} y2={425} at={c0 + 10} color={C.amber} label="YES" lx={1243} ly={380} />
        <FlowNode
          x={1340}
          y={360}
          w={440}
          h={130}
          at={cDP}
          color={C.amber}
          title="SWITCH TO DP"
          titleSize={54}
          sub={<span style={{ color: C.muted }}>greedy is unsafe here</span>}
        />
        <FlowArrow x1={1115} y1={542} x2={1115} y2={642} at={cCant} color={C.text} label="NO" lx={1130} ly={572} />
        <FlowNode
          x={800}
          y={648}
          w={630}
          h={160}
          at={cExch}
          color={C.cyan}
          title="2 · EXCHANGE ARGUMENT"
          titleSize={46}
          sub={
            <>
              Swap any optimal choice for greedy&apos;s:
              <br />
              still no worse?
            </>
          }
          subAt={cSwap}
        />
        <FlowArrow x1={1436} y1={728} x2={1494} y2={728} at={cShip - 6} color={C.mint} label="YES" lx={1425} ly={684} />
        <FlowNode x={1500} y={648} w={290} h={160} at={cShip} color={C.mint} title="SHIP IT" titleSize={64} sub={<span style={{ color: C.muted }}>greedy, proven</span>} />
      </Fade>

      {/* ---- the quote ---- */}
      {q > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 260,
            top: 380,
            width: 1400,
            height: 330,
            opacity: q,
            scale: String(0.94 + 0.06 * q),
          }}
        >
          <div style={{ position: "absolute", inset: 0, background: alpha(C.bgDeep, 0.94), clipPath: cut(30), borderLeft: `8px solid ${C.red}` }} />
          <div style={{ position: "absolute", left: 70, top: 44, fontFamily: FONT.display, fontSize: 130, lineHeight: 1, color: C.text, whiteSpace: "nowrap" }}>
            GREEDY IS A <span style={{ color: C.amber }}>BET</span>.
          </div>
          <div
            style={{
              position: "absolute",
              left: 70,
              top: 196,
              fontFamily: FONT.display,
              fontSize: 72,
              lineHeight: 1,
              color: C.mint,
              whiteSpace: "nowrap",
              opacity: prog(f, T.word("d", "The proof"), 12),
            }}
          >
            THE PROOF IS HOW YOU KNOW IT&apos;LL PAY OUT.
          </div>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 07 · SEASON FINALE                                                       *
 * ======================================================================= */
const RangePreview: React.FC<{ at: number; until: number; tGame: number; tBreak: number; tFast: number; tInstinct: number }> = ({
  at,
  until,
  tGame,
  tBreak,
  tFast,
  tInstinct,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 16);
  const out = prog(f, until, 12);
  if (out >= 1) return null;
  const px = 310;
  const py = 262;
  const W = 1300;
  const H = 668;
  const sc: Scale = { x: px + 150, w: 1000, lo: 0, hi: 10 };
  const top = py + 276;
  const rowH = 60;
  const barH = 44;
  const dragEnd = tBreak + 26;
  const run = tBreak + 40;
  const bars: BarSpec[] = [
    {
      id: "p1",
      s: 1,
      e: 5,
      keys: [
        { at: tGame + 6, row: 0, color: NEUTRAL },
        { at: run + 10, color: C.red, strike: 1, op: 0.45 },
        { at: tFast, color: C.mint, strike: 0, op: 1, glow: 0.5 },
      ],
    },
    {
      id: "p2",
      s: 6,
      e: 10,
      keys: [
        { at: tGame + 12, row: 2, color: NEUTRAL },
        { at: run + 16, color: C.red, strike: 1, op: 0.45 },
        { at: tFast + 6, color: C.mint, strike: 0, op: 1, glow: 0.5 },
      ],
    },
    {
      id: "p3",
      s: 4,
      e: 7,
      keys: [
        { at: tBreak, row: 1, color: C.amber, dx: 360, glow: 0.6 },
        { at: tBreak + 2, dx: 0, d: 24 },
        { at: run, color: C.red, fill: 1, lock: 1, glow: 0.7 },
      ],
    },
  ];
  const dragX = chainNum(f, [{ at: tBreak, dx: 360 }, { at: tBreak + 2, dx: 0, d: 24 }], (k) => k.dx, 360, 24);
  const cursorVis = f >= tBreak && f < dragEnd + 14 ? prog(f, tBreak, 6) * (1 - prog(f, dragEnd, 12)) : 0;
  const cx = sx(sc, 7) + dragX - 26;
  const cy = top + rowH + barH / 2 + 4;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t * (1 - out) }}>
      <div
        style={{
          position: "absolute",
          left: px,
          top: py,
          width: W,
          height: H,
          background: `linear-gradient(150deg, ${C.panel2}, ${C.panelSolid} 55%, ${C.bgDeep})`,
          clipPath: cut(30),
          border: `2px solid ${alpha(C.red, 0.55)}`,
          scale: String(0.96 + 0.04 * t),
        }}
      />
      <div style={{ position: "absolute", left: px + 44, top: py + 36, display: "flex", alignItems: "center", gap: 18 }}>
        <Chip text="THE RANGE" color={C.red} solid size={24} />
        <Label size={22}>MINI-GAME · PREVIEW</Label>
      </div>
      <div style={{ position: "absolute", right: 1920 - (px + W - 44), top: py + 34 }}>
        <Wordmark size={34} />
      </div>
      <div
        style={{
          position: "absolute",
          left: px + 44,
          top: py + 92,
          fontFamily: FONT.display,
          fontSize: 96,
          lineHeight: 1,
          letterSpacing: 3,
          color: C.text,
          opacity: prog(f, tGame, 12),
          whiteSpace: "nowrap",
        }}
      >
        BREAK THE <span style={{ color: C.red }}>GREEDY</span>
      </div>
      <div
        style={{
          position: "absolute",
          left: px + 44,
          top: py + 200,
          display: "flex",
          alignItems: "center",
          gap: 22,
          opacity: prog(f, tGame + 6, 12),
          whiteSpace: "nowrap",
        }}
      >
        <Chip text="GREEDY RULE: SHORTEST FIRST" color={C.amber} size={24} />
        <span style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, color: C.muted }}>Drag in intervals until it loses.</span>
      </div>
      {f >= tGame ? (
        <>
          <Axis sc={sc} y={top + 3 * rowH + 2} at={tGame} step={2} fontSize={20} />
          <Bars sc={sc} top={top} rowH={rowH} barH={barH} bars={bars} rangeSize={22} />
        </>
      ) : null}
      {cursorVis > 0 ? (
        <svg width={44} height={52} style={{ position: "absolute", left: cx, top: cy, opacity: cursorVis }}>
          <path d="M 4 2 L 4 40 L 14 31 L 21 47 L 28 44 L 21 28 L 34 28 Z" fill={C.text} stroke={C.bg} strokeWidth={2.5} />
        </svg>
      ) : null}
      {f >= run ? (
        <div
          style={{
            position: "absolute",
            left: px + 44,
            top: py + H - 108,
            display: "flex",
            alignItems: "center",
            gap: 26,
            opacity: prog(f, run, 10),
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 34, color: C.red }}>GREEDY 1</span>
          <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 26, letterSpacing: 5, color: C.dim }}>VS</span>
          <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 34, color: C.mint, opacity: prog(f, tFast, 10) }}>BEST 2</span>
        </div>
      ) : null}
      <div style={{ position: "absolute", left: px + 700, top: py + H - 128 }}>
        <Stamp text="BROKEN · +100 XP" at={tInstinct - 14} x={0} y={0} size={56} color={C.mint} rotate={-4} />
      </div>
    </div>
  );
};

const TOPICS = ["RECURSION", "DECISION TREES", "BACKTRACKING", "DP", "GREEDY"];

export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const d0 = T.s.d;
  const topicAt = [T.word("d", "Recursion"), T.word("d", "decision trees"), T.word("d", "backtracking"), T.word("d", "D P"), T.word("d", "greedy")];
  const tTools = T.word("d", "You've got the tools");
  const tClimb = T.word("d", "Now go climb");
  const fin = f >= d0 + 6 ? prog(f, d0 + 6, 16) : 0;
  // ladder geometry (mirrors RankLadder: 8 tiers × 190 px, 14 px gap, centred; tier i top = y − 18·i)
  const ladderY = 720;
  const lw = 190;
  const lgap = 14;
  const lx0 = 960 - (8 * lw + 7 * lgap) / 2;
  const climb = prog(f, tClimb, 36, EASE_IN_OUT);
  const pts = Array.from({ length: 8 }, (_, i) => [lx0 + i * (lw + lgap) + lw / 2, ladderY - 18 * i - 30]);
  const pathD = pts.map((p, i) => `${i ? "L" : "M"} ${p[0]} ${p[1]}`).join(" ");
  const pathLen = pts.reduce((acc, p, i) => (i ? acc + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const last = pts[pts.length - 1];
  return (
    <>
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={T.s.b - 4}
        ruleAts={[
          T.word("a", "Sort by the right key"),
          T.word("a", "Take the locally"),
          T.word("a", "break it with a counterexample"),
          T.word("a", "prove it with an exchange"),
          T.word("a", "counterexample") + 12,
        ]}
      />
      <MatchCards
        ids={script.matches}
        at={T.s.b + 8}
        until={T.s.c - 4}
        tags={{ 134: "STRETCH" }}
        lit={{
          455: T.word("b", "Assign Cookies"),
          55: T.word("b", "Jump Game"),
          435: T.word("b", "Non-overlapping"),
          452: T.word("b", "Minimum Number"),
          763: T.word("b", "Partition Labels"),
          134: T.word("b", "Gas Station"),
        }}
      />
      <RangePreview
        at={T.s.c}
        until={d0 - 4}
        tGame={T.word("c", "mini-game")}
        tBreak={T.word("c", "break greedy")}
        tFast={T.word("c", "It's the fastest")}
        tInstinct={T.word("c", "build the instinct")}
      />
      {fin > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: 1920,
              top: 252,
              textAlign: "center",
              fontFamily: FONT.display,
              fontSize: 132,
              lineHeight: 1,
              letterSpacing: 4,
              color: C.text,
              opacity: fin,
              scale: String(1.15 - 0.15 * fin),
              textShadow: `0 10px 60px ${alpha(C.bg, 0.9)}`,
            }}
          >
            SEASON <span style={{ color: C.red }}>01</span> COMPLETE
          </div>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 414, display: "flex", justifyContent: "center", gap: 18 }}>
            {TOPICS.map((tp, i) => {
              const tt = prog(f, topicAt[i], 10);
              return (
                <div key={tp} style={{ opacity: 0.25 + 0.75 * tt, translate: `0px ${(1 - tt) * 10}px` }}>
                  <Chip text={tp} color={mixCss(C.dim, C.mint, tt)} size={24} fill={tt} />
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      <RankLadder at={tTools} y={ladderY} />
      {climb > 0 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={pathD} fill="none" stroke={C.red} strokeWidth={5} strokeDasharray={pathLen} strokeDashoffset={pathLen * (1 - climb)} />
          <g transform={`translate(${last[0]} ${last[1]}) rotate(${(Math.atan2(-18, lw + lgap) * 180) / Math.PI})`} opacity={climb > 0.95 ? 1 : 0}>
            <path d="M 8 0 L -14 -12 L -14 12 Z" fill={C.red} />
          </g>
        </svg>
      ) : null}
      <KeyLine at={tClimb} y={900} size={56}>
        <span style={{ fontFamily: FONT.display, letterSpacing: 6 }}>
          NOW GO <span style={{ color: C.red }}>CLIMB.</span>
        </span>
      </KeyLine>
    </>
  );
};

export const EP05_SCENES: Record<string, React.FC<SceneProps>> = {
  open: Open,
  "break": Break,
  earliest: Earliest,
  lc435: LC435,
  jump: Jump,
  vs: Vs,
  outro: Outro,
};
