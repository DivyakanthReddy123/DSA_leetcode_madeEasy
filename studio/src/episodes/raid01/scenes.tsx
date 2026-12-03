import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, EASE_OUT, fmtInt, mix, mixCss, prog, pulse, rand } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { CallStack, StackEvent } from "../../components/CallStack";
import { EpisodeTitle, KeyLine, PatternCardView } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { Bracket, Fence, Geo, MinScale, Morph, px, ry, SOFT, Stroke, StrokeCount, strokeHead, strokeT, Tag } from "./fence";

/* ----------------------------------------------------------------------- *
 * shared bits                                                              *
 * ----------------------------------------------------------------------- */
const HEAD: React.CSSProperties = { fontFamily: FONT.head, fontWeight: 800, letterSpacing: 5, whiteSpace: "nowrap" };
const MONO: React.CSSProperties = { fontFamily: FONT.mono, fontWeight: 700, whiteSpace: "nowrap" };

/** a stat line: small caps label + big value */
const Stat: React.FC<{ label: string; value: React.ReactNode; color?: string; size?: number }> = ({ label, value, color = C.text, size = 96 }) => (
  <div>
    <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>{label}</div>
    <div style={{ fontFamily: FONT.display, fontSize: size, lineHeight: 1, color, marginTop: 4, whiteSpace: "nowrap" }}>{value}</div>
  </div>
);

/** red ✕ where a stroke is blocked */
const Blocked: React.FC<{ x: number; y: number; at: number; until?: number; label?: string }> = ({ x, y, at, until, label }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 10, SOFT);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (t <= 0 || out >= 1) return null;
  const s = 22 * (0.6 + 0.4 * t);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t * (1 - out) }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <circle cx={x} cy={y} r={34} fill={alpha(C.red, 0.15)} stroke={C.red} strokeWidth={3} />
        <path d={`M ${x - s} ${y - s} L ${x + s} ${y + s} M ${x + s} ${y - s} L ${x - s} ${y + s}`} stroke={C.red} strokeWidth={7} strokeLinecap="round" />
      </svg>
      {label ? <div style={{ position: "absolute", left: x + 46, top: y - 16, ...HEAD, fontSize: 24, color: C.red }}>{label}</div> : null}
    </div>
  );
};

/* ======================================================================= *
 * 01 · COLD OPEN — THE WALL                                                *
 * ======================================================================= */
const OPEN_H = [3, 5, 1, 4, 4, 1, 2];
const PRE_H = [1, 4, 4, 1, 4, 4, 1];

/** brush icon: the bristle tip sits at (x, y) */
const Brush: React.FC<{ x: number; y: number; w: number; opacity: number }> = ({ x, y, w, opacity }) => (
  <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity }}>
    <g transform={`translate(${x}, ${y}) rotate(35)`}>
      <rect x={-w / 2} y={-6} width={w} height={34} rx={6} fill={C.red} />
      <rect x={-w / 2 + 4} y={26} width={w - 8} height={26} fill={alpha(C.text, 0.85)} />
      <rect x={-12} y={50} width={24} height={150} rx={10} fill={C.panel2} stroke={alpha(C.text, 0.5)} strokeWidth={3} />
    </g>
  </svg>
);

export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const g: Geo = { x: 540, baseY: 790, pw: 120, u: 74 };
  const sV = T.word("c", "up a single plank");
  const sH = T.word("c", "or along one row");
  const sB = T.word("c", "until a shorter plank breaks it");
  const s2At = Math.max(sH, sV + 28 + 12);
  const s3At = Math.max(sB - 4, s2At + 34 + 14);
  const strokes: Stroke[] = [
    { kind: "v", p: 1, a: 1, b: 5, at: sV, dur: 28 },
    { kind: "h", r: 1, a: 0, b: 6, at: s2At, dur: 34 },
    { kind: "h", r: 3, a: 3, b: 4, at: s3At, dur: 18 },
  ];
  const fenceOut = T.s.e + 2;
  // the brush glides between strokes and rides each stroke's leading edge
  const idle: [number, number] = [1500, 600];
  const brushXY = (): [number, number] => {
    for (const s of strokes) {
      const t = strokeT(s, f);
      if (f >= s.at && t < 1) return strokeHead(g, s, t, OPEN_H);
    }
    let from: [number, number] = idle;
    let fromAt = T.word("b", "a brush exactly one plank wide");
    for (const s of strokes) {
      const start = strokeHead(g, s, 0, OPEN_H);
      if (f < s.at) {
        const k = prog(f, Math.max(fromAt, s.at - 40), Math.min(40, Math.max(1, s.at - fromAt)), EASE_IN_OUT);
        return [mix(from[0], start[0], k), mix(from[1], start[1], k)];
      }
      from = strokeHead(g, s, 1, OPEN_H);
      fromAt = s.at + (s.dur ?? 16);
    }
    const k = prog(f, fromAt + 4, 18, EASE_IN_OUT);
    return [mix(from[0], idle[0], k), mix(from[1], idle[1], k)];
  };
  const [bx, by] = brushXY();
  const brushIn = prog(f, T.word("b", "a brush exactly one plank wide"), 14) * (1 - prog(f, fenceOut - 6, 10, EASE_IN_OUT));

  // the wall
  const skyAt = T.word("e", "up to five thousand planks");
  const tallAt = T.word("e", "each up to a billion rows tall");
  const wallAt = T.s.f;
  const hoursAt = T.word("f", "Even at a hundred million a second");
  const secAt = T.word("f", "You get one second");
  const skyOut = T.s.g;
  const sky = prog(f, skyAt, 30, EASE_OUT);
  const tall = prog(f, tallAt, 30, EASE_IN_OUT);
  const skyDim = 1 - 0.65 * prog(f, wallAt, 14);
  const skyO = (1 - prog(f, skyOut, 12, EASE_IN_OUT)) * prog(f, skyAt, 10);
  const statsO = prog(f, skyAt, 12) * (1 - prog(f, wallAt - 4, 10, EASE_IN_OUT));
  const wallO = prog(f, wallAt, 12) * (1 - prog(f, skyOut, 12, EASE_IN_OUT));
  const barT = prog(f, hoursAt + 6, 50, EASE_IN_OUT);

  // boss card + ladder
  const bossAt = T.s.g;
  const bossOut = T.s.h;
  const bossO = prog(f, bossAt, 14) * (1 - prog(f, bossOut, 12, EASE_IN_OUT));
  const rungsAt = T.word("g", "Climb five small rungs");
  const RUNGS = ["FLAT FENCE", "THE BOTTOM BAND", "A HIGHER FLOOR", "THE CHEAPER PLAN", "HOW DEEP"];

  // the gut check
  const gp: Geo = { x: 540, baseY: 800, pw: 120, u: 80 };
  const vAt = T.word("h", "One stroke per plank costs seven");
  const hAt = T.word("h", "So does row by row");
  const qAt = T.word("h", "Can you beat seven?");
  const preV: Stroke[] = PRE_H.map((h, p) => ({ kind: "v", p, a: 1, b: h, at: vAt + p * 5, dur: 12, until: hAt - 6 }));
  const preHRows: [number, number, number][] = [
    [1, 0, 6],
    [2, 1, 2],
    [2, 4, 5],
    [3, 1, 2],
    [3, 4, 5],
    [4, 1, 2],
    [4, 4, 5],
  ];
  const preH: Stroke[] = preHRows.map(([r, a, b], k) => ({ kind: "h", r, a, b, at: hAt + k * 5, dur: 12, until: qAt + 2 }));

  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* the fence and the brush */}
      <Fence geo={g} heights={OPEN_H} appearAt={T.s.b} until={fenceOut} strokes={strokes} />
      <Brush x={bx} y={by} w={g.pw} opacity={brushIn} />
      <Tag at={T.word("b", "a brush exactly one plank wide") + 4} until={sV - 4} x={1430} y={410}>
        <div style={{ ...HEAD, fontSize: 26, color: C.text }}>BRUSH</div>
        <div style={{ ...HEAD, fontSize: 22, color: C.muted, marginTop: 6 }}>EXACTLY 1 PLANK WIDE</div>
        <div style={{ marginTop: 10, width: g.pw, height: 4, background: C.red }} />
      </Tag>
      <Tag at={sV + 6} until={fenceOut} x={g.x + 1.5 * g.pw - 80} y={g.baseY - 5 * g.u - 64}>
        <Chip text="VERTICAL" color={C.red} size={22} />
      </Tag>
      <Tag at={s2At + 10} until={fenceOut} x={g.x - 210} y={g.baseY - g.u + 14}>
        <Chip text="HORIZONTAL" color={C.red} size={22} />
      </Tag>
      <Blocked x={px(g, 5) + g.pw / 2} y={ry(g, 3) + g.u / 2} at={s3At + 18} until={fenceOut - 4} label="BROKEN ROW" />
      <Tag at={T.s.d} until={fenceOut} x={960} y={862} center>
        <div style={{ ...HEAD, fontSize: 34, color: C.text }}>
          PAINT EVERY SQUARE · <span style={{ color: C.red }}>FEWEST STROKES WINS</span>
        </div>
      </Tag>

      {/* skyline: 5,000 planks, a billion rows */}
      {skyO > 0 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: skyO * skyDim }}>
          {Array.from({ length: 96 }).map((_, k) => {
            const h0 = 90 + rand(k + 3) * 230;
            const grow = Math.min(1, Math.max(0, sky * 1.6 - (k % 12) * 0.05));
            const hh = Math.min(470, h0 * grow * (1 + 0.6 * tall * (0.5 + rand(k + 50))));
            const x = 150 + k * 17;
            return <rect key={k} x={x} y={900 - hh} width={13} height={hh} fill={alpha(C.red, 0.35 + 0.4 * rand(k + 9))} />;
          })}
          <line x1={130} x2={1790} y1={901} y2={901} stroke={C.line} strokeWidth={3} />
        </svg>
      ) : null}
      {statsO > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: statsO }}>
          <div style={{ position: "absolute", left: 200, top: 250, opacity: prog(f, skyAt, 12) }}>
            <Stat label="PLANKS" value={<>UP TO 5,000</>} />
          </div>
          <div style={{ position: "absolute", left: 1060, top: 250, opacity: prog(f, tallAt, 12) }}>
            <Stat label="EACH PLANK" value={<>UP TO 10⁹ ROWS</>} color={C.red} />
          </div>
        </div>
      ) : null}
      {wallO > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: wallO }}>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 236, textAlign: "center" }}>
            <div style={{ ...HEAD, fontSize: 28, color: C.muted }}>5,000 PLANKS × 10⁹ ROWS</div>
            <div style={{ fontFamily: FONT.display, fontSize: 150, lineHeight: 1, color: C.text, marginTop: 6 }}>
              5 × 10¹² <span style={{ color: C.red }}>SQUARES</span>
            </div>
          </div>
          {/* time bars */}
          <div style={{ position: "absolute", left: 200, top: 520, opacity: prog(f, hoursAt, 12) }}>
            <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>JUST LOOKING AT EACH ONE · 10⁸ SQUARES A SECOND</div>
          </div>
          <div style={{ position: "absolute", left: 200, top: 566, height: 54, width: 1720 * barT, background: `linear-gradient(90deg, ${C.red}, ${alpha(C.red, 0.55)})`, opacity: prog(f, hoursAt, 8) }} />
          <div style={{ position: "absolute", left: 230, top: 572, ...HEAD, fontSize: 36, color: C.bg, opacity: prog(f, hoursAt + 30, 12) }}>≈ 50,000 SECONDS · ABOUT 14 HOURS →</div>
          <div style={{ position: "absolute", left: 200, top: 680, opacity: prog(f, secAt, 12) }}>
            <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>YOUR TIME LIMIT</div>
          </div>
          <div style={{ position: "absolute", left: 200, top: 726, height: 54, width: 6 * prog(f, secAt + 4, 10), background: C.mint, boxShadow: `0 0 18px ${alpha(C.mint, 0.7)}` }} />
          <div style={{ position: "absolute", left: 232, top: 728, ...HEAD, fontSize: 40, color: C.mint, opacity: prog(f, secAt + 6, 12) }}>1 SECOND</div>
          <Stamp text="THE WALL" at={secAt + 26} x={1240} y={700} size={110} rotate={-6} />
        </div>
      ) : null}

      {/* the boss + the ladder */}
      {bossO > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: bossO }}>
          <div
            style={{
              position: "absolute",
              left: 170,
              top: 300,
              width: 780,
              padding: "34px 40px",
              boxSizing: "border-box",
              background: `linear-gradient(150deg, ${alpha(C.red, 0.16)}, ${C.panelSolid} 60%)`,
              border: `3px solid ${C.red}`,
              clipPath: cut(26),
              translate: `0px ${(1 - prog(f, bossAt, 16)) * 30}px`,
            }}
          >
            <div style={{ ...HEAD, fontSize: 28, color: C.red }}>BOSS · CODEFORCES 448C</div>
            <div style={{ fontFamily: FONT.display, fontSize: 112, lineHeight: 1, color: C.text, marginTop: 10 }}>PAINTING FENCE</div>
            <div style={{ display: "flex", gap: 16, marginTop: 22 }}>
              <Chip text="RATED 1900" color={C.red} solid size={26} />
              <Chip text="1 SECOND" color={C.text} size={26} />
              <Chip text="n ≤ 5,000 · aᵢ ≤ 10⁹" color={C.text} size={26} />
            </div>
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.muted, marginTop: 26, opacity: prog(f, T.word("g", "Don't fight it head on"), 12) }}>
              Don't fight it head on.
            </div>
          </div>
          {/* ladder: R1 at the bottom, R5 at the top */}
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, rungsAt - 10, 14) }}>
            <line x1={1180} x2={1180} y1={250} y2={900} stroke={alpha(C.text, 0.3)} strokeWidth={6} />
            <line x1={1700} x2={1700} y1={250} y2={900} stroke={alpha(C.text, 0.3)} strokeWidth={6} />
          </svg>
          {RUNGS.map((name, i) => {
            const at = rungsAt + i * 7;
            const t = prog(f, at, 12);
            const y = 800 - i * 125;
            return (
              <div
                key={name}
                style={{
                  position: "absolute",
                  left: 1150,
                  top: y,
                  width: 580,
                  height: 76,
                  display: "flex",
                  alignItems: "center",
                  gap: 22,
                  padding: "0 26px",
                  boxSizing: "border-box",
                  background: mixCss(C.panel, alpha(C.mint, 0.12), t),
                  border: `3px solid ${mixCss(C.line, C.mint, t)}`,
                  clipPath: cut(12),
                  opacity: 0.35 + 0.65 * t,
                  translate: `${(1 - t) * 30}px 0px`,
                }}
              >
                <span style={{ fontFamily: FONT.display, fontSize: 50, color: C.mint, lineHeight: 1 }}>R{i + 1}</span>
                <span style={{ ...HEAD, fontSize: 30, color: C.text }}>{name}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* the gut check */}
      <Fence geo={gp} heights={PRE_H} appearAt={T.s.h} strokes={[...preV, ...preH]} />
      <Tag at={T.s.h + 6} x={960} y={300} center>
        <Morph
          states={[
            { at: T.s.h + 6, text: <div style={{ ...HEAD, fontSize: 40, color: C.text, textAlign: "center", width: 900 }}>GUT CHECK · 1 4 4 1 4 4 1</div> },
            { at: vAt, text: <div style={{ ...HEAD, fontSize: 40, color: C.text, width: 900, display: "flex", justifyContent: "center", gap: 12 }}>ONE STROKE PER PLANK = <StrokeCount strokes={preV} style={{ color: C.red, minWidth: 30 }} /></div> },
            { at: hAt, text: <div style={{ ...HEAD, fontSize: 40, color: C.text, width: 900, display: "flex", justifyContent: "center", gap: 12 }}>ROW BY ROW = <StrokeCount strokes={preH} style={{ color: C.red, minWidth: 30 }} /></div> },
            { at: qAt, text: <div style={{ ...HEAD, fontSize: 40, color: C.amber, textAlign: "center", width: 900 }}>CAN YOU BEAT 7 ?</div> },
          ]}
        />
      </Tag>
      {f >= qAt ? (
        <div
          style={{
            position: "absolute",
            left: 1440,
            top: 470,
            fontFamily: FONT.display,
            fontSize: 220,
            lineHeight: 1,
            color: C.amber,
            opacity: prog(f, qAt, 12),
            scale: String(0.7 + 0.3 * prog(f, qAt, 14)),
            textShadow: `0 0 ${24 + 24 * pulse(f, 30)}px ${alpha(C.amber, 0.6)}`,
          }}
        >
          ?
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 02 · RUNG 1 — FLAT FENCE                                                 *
 * ======================================================================= */
const FLAT = [6, 6, 6, 6];

export const R1: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const slide = prog(f, T.s.b, 20, EASE_IN_OUT);
  const gA: Geo = { x: mix(752, 300, slide), baseY: 780, pw: 104, u: 60 };
  const gB: Geo = { x: 1110, baseY: 780, pw: 104, u: 60 };
  const gM: Geo = { x: 220, baseY: 800, pw: 104, u: 60 };
  const vAt = T.word("b", "one vertical stroke per plank");
  const hAt = T.word("c", "one horizontal stroke per row");
  const plansOut = T.s.d;
  const sA: Stroke[] = [0, 1, 2, 3].map((p) => ({ kind: "v", p, a: 1, b: 6, at: vAt + 6 + p * 11, dur: 18 }));
  const sB: Stroke[] = [1, 2, 3, 4, 5, 6].map((r, k) => ({ kind: "h", r, a: 0, b: 3, at: hAt + 4 + k * 9, dur: 14 }));
  // the mixed plan
  const mixAt = T.s.d + 14;
  const scanAt = T.word("d", "Check any plan, row by row");
  const caseAt = T.s.e;
  const needAt = T.word("e", "each plank needs its own vertical stroke there");
  const sM: Stroke[] = [
    { kind: "h", r: 1, a: 0, b: 3, at: mixAt, dur: 14 },
    { kind: "h", r: 2, a: 0, b: 3, at: mixAt + 10, dur: 14 },
    ...[0, 1, 2, 3].map((p): Stroke => ({ kind: "v", p, a: 1, b: 6, at: needAt + 4 + p * 10, dur: 20 })),
  ];
  const scan = prog(f, scanAt, 46, EASE_IN_OUT);
  const scanO = prog(f, scanAt, 8) * (1 - prog(f, caseAt - 6, 8, EASE_IN_OUT));
  const eitherAt = T.word("f", "Either way");
  const dimLabel = 1 - prog(f, T.s.b, 10, EASE_IN_OUT);
  const caseCard = (at: number, y: number, head: string, body: string, bound: React.ReactNode, boundAt: number, color: string) => {
    const t = prog(f, at, 14, SOFT);
    if (t <= 0) return null;
    return (
      <div
        style={{
          position: "absolute",
          left: 860,
          top: y,
          width: 940,
          padding: "22px 30px",
          boxSizing: "border-box",
          background: C.panel,
          borderLeft: `6px solid ${color}`,
          clipPath: cut(16),
          opacity: t,
          translate: `${(1 - t) * 40}px 0px`,
          display: "flex",
          alignItems: "center",
          gap: 26,
        }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ ...HEAD, fontSize: 28, color }}>{head}</div>
          <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, color: C.text, marginTop: 6, lineHeight: 1.25 }}>{body}</div>
        </div>
        <div style={{ ...MONO, fontSize: 58, color, lineHeight: 1, opacity: prog(f, boundAt, 12, SOFT) }}>{bound}</div>
      </div>
    );
  };
  return (
    <>
      {/* plan A / plan B */}
      <Fence geo={gA} heights={FLAT} appearAt={T.s.a + 4} until={plansOut} strokes={sA} labels={false} />
      {dimLabel > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: prog(f, T.word("a", "four planks, all six tall"), 12) * dimLabel }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={`M ${gA.x + 4} 812 L ${gA.x + 4} 822 L ${gA.x + 412} 822 L ${gA.x + 412} 812`} stroke={C.cyan} strokeWidth={3} fill="none" />
            <path d={`M ${gA.x + 440} 420 L ${gA.x + 450} 420 L ${gA.x + 450} 780 L ${gA.x + 440} 780`} stroke={C.cyan} strokeWidth={3} fill="none" />
          </svg>
          <div style={{ position: "absolute", left: gA.x + 208, top: 838, translate: "-50% 0px", ...MONO, fontSize: 32, color: C.cyan }}>n = 4 planks</div>
          <div style={{ position: "absolute", left: gA.x + 470, top: 578, ...MONO, fontSize: 32, color: C.cyan }}>h = 6 rows</div>
        </div>
      ) : null}
      <Tag at={T.s.b + 8} until={plansOut} x={300} y={300}>
        <div style={{ ...HEAD, fontSize: 30, color: C.red }}>PLAN A · ONE VERTICAL STROKE PER PLANK</div>
      </Tag>
      <Tag at={T.word("b", "Four strokes")} until={plansOut} x={300} y={812}>
        <Stat label="STROKES" value={<StrokeCount strokes={sA} />} size={84} />
      </Tag>
      <Tag at={T.word("b", "That works on any fence")} until={plansOut} x={480} y={846}>
        <Chip text="WORKS ON ANY FENCE" color={C.mint} size={24} />
      </Tag>
      <Fence geo={gB} heights={FLAT} appearAt={T.s.c} until={plansOut} strokes={sB} labels={false} />
      <Tag at={T.s.c + 4} until={plansOut} x={1110} y={300}>
        <div style={{ ...HEAD, fontSize: 30, color: C.red }}>PLAN B · ONE HORIZONTAL STROKE PER ROW</div>
      </Tag>
      <Tag at={T.word("c", "Six strokes")} until={plansOut} x={1110} y={812}>
        <Stat label="STROKES" value={<StrokeCount strokes={sB} />} size={84} />
      </Tag>

      {/* a mixed plan, checked row by row */}
      <Fence geo={gM} heights={FLAT} appearAt={T.s.d + 4} strokes={sM} labels={false} rowMarks={[{ r: 3, a: 0, b: 3, at: caseAt + 4, color: C.amber }]} />
      <Tag at={T.s.d + 6} until={caseAt} x={220} y={330}>
        <div style={{ ...HEAD, fontSize: 30, color: C.text }}>A MIX OF BOTH?</div>
      </Tag>
      {scanO > 0 ? (
        <div style={{ position: "absolute", left: gM.x - 30, top: gM.baseY - (0.5 + 5 * scan) * gM.u - 2, width: 4 * gM.pw + 60, height: 4, background: C.amber, boxShadow: `0 0 16px ${C.amber}`, opacity: scanO }} />
      ) : null}
      <Tag at={caseAt + 8} x={gM.x + 4 * gM.pw + 28} y={ry(gM, 3) + 8}>
        <div style={{ ...HEAD, fontSize: 24, color: C.amber, lineHeight: 1.2 }}>
          ROW 3 · NO
          <br />
          HORIZONTAL STROKE
        </div>
      </Tag>
      {caseCard(caseAt, 300, "SOME ROW HAS NO HORIZONTAL STROKE", "Each plank needs its own vertical stroke in that row.", <>≥ n = 4</>, T.word("e", "That's four, at least"), C.amber)}
      {caseCard(T.s.f, 500, "EVERY ROW HAS A HORIZONTAL STROKE", "One stroke per row, at the very least.", <>≥ h = 6</>, T.word("f", "that's six, at least"), C.cyan)}
      {f >= eitherAt ? (
        <div style={{ position: "absolute", left: 860, top: 720, width: 940, opacity: prog(f, eitherAt, 14), translate: `0px ${(1 - prog(f, eitherAt, 14)) * 20}px` }}>
          <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>EITHER WAY</div>
          <div style={{ ...MONO, fontSize: 56, color: C.text, marginTop: 8 }}>
            best = <span style={{ color: C.mint }}>min(n, h)</span>
          </div>
          <div style={{ ...MONO, fontSize: 40, color: C.muted, marginTop: 8, opacity: prog(f, T.word("f", "min of n and h") + 8, 12) }}>
            = min(4, 6) = <span style={{ color: C.mint }}>4</span>
          </div>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 03 · RUNG 2 — THE BOTTOM BAND                                            *
 * ======================================================================= */
const R2_H = [3, 5, 1, 4, 4, 1, 2];
const CP2_H = [2, 4, 2, 2, 7, 7, 2, 5, 3];

export const R2: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const g: Geo = { x: 150, baseY: 790, pw: 116, u: 72 };
  const bandAt = T.word("b", "one horizontal stroke paints");
  const wallAt = T.s.c;
  const airAt = T.word("c", "Above them is empty air");
  const ghostAt = T.s.d + 4;
  const blockAt = T.word("d", "can't cross air");
  const cutAt = T.word("d", "So these walls cut the fence");
  const out1 = T.s.f;
  const pieces1 = [
    { a: 0, b: 1, label: "[3 5]" },
    { a: 3, b: 4, label: "[4 4]" },
    { a: 6, b: 6, label: "[2]" },
  ];
  const top = (hs: number[], a: number, b: number) => Math.max(...hs.slice(a, b + 1));
  // the checkpoint fence
  const g2: Geo = { x: 150, baseY: 800, pw: 90, u: 50 };
  const revAt = T.s.g;
  const wallsAt2 = T.word("g", "Only planks exactly two tall are walls");
  const pieces2 = [
    { a: 1, b: 1, label: "[4]", at: revAt + 2 },
    { a: 4, b: 5, label: "[7 7]", at: T.word("g", "then seven seven") },
    { a: 7, b: 8, label: "[5 3]", at: T.word("g", "then five three") },
  ];
  const line = (at: number, y: number, node: React.ReactNode, until?: number) => (
    <Tag at={at} until={until} x={1060} y={y}>
      {node}
    </Tag>
  );
  return (
    <>
      <Fence
        geo={g}
        heights={R2_H}
        appearAt={T.s.a + 4}
        until={out1}
        strokes={[
          { kind: "h", r: 1, a: 0, b: 6, at: bandAt, dur: 30 },
          { kind: "h", r: 3, a: 0, b: 1, at: ghostAt, dur: 14, ghost: true, until: cutAt + 16 },
        ]}
        walls={[
          { p: 2, at: wallAt + 4 },
          { p: 5, at: wallAt + 10 },
        ]}
        boxes={pieces1.map((p) => ({ a: p.a, b: p.b, floor: 1, at: T.word("d", "pieces that never share a stroke"), color: C.cyan, dash: true }))}
      />
      {/* empty air above the walls */}
      {f >= airAt && f < out1 + 12 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, airAt, 14) * (1 - prog(f, out1, 10, EASE_IN_OUT)) }}>
          <defs>
            {[2, 5].map((p) => (
              <clipPath key={p} id={`raid01-air-${p}`}>
                <rect x={px(g, p)} y={ry(g, 5) + 14} width={g.pw} height={ry(g, 1) - ry(g, 5) - 14} />
              </clipPath>
            ))}
          </defs>
          {[2, 5].map((p) => (
            <g key={p}>
              <g clipPath={`url(#raid01-air-${p})`}>
                {Array.from({ length: 11 }).map((_, k) => {
                  const x0 = px(g, p) + 8;
                  const y0 = ry(g, 1) + 30 - k * 30 - ((f * 0.9) % 30);
                  return <line key={k} x1={x0} y1={y0} x2={x0 + g.pw - 16} y2={y0 - 26} stroke={alpha(C.text, 0.2)} strokeWidth={2} />;
                })}
              </g>
              <text x={px(g, p) + g.pw / 2} y={ry(g, 5) + 6} textAnchor="middle" fill={C.muted} fontFamily={FONT.head} fontWeight={800} fontSize={24} letterSpacing={4}>
                AIR
              </text>
            </g>
          ))}
        </svg>
      ) : null}
      <Blocked x={px(g, 2) + g.pw / 2} y={ry(g, 3) + g.u / 2} at={blockAt} until={cutAt + 16} />
      {pieces1.map((p) => (
        <Bracket key={p.label} geo={g} a={p.a} b={p.b} y={ry(g, top(R2_H, p.a, p.b)) - 26} at={T.word("d", "pieces that never share a stroke") + 4} until={out1} label={p.label} />
      ))}
      {line(T.s.b, 290, <div style={{ ...HEAD, fontSize: 32, color: C.text }}>SHORTEST PLANK = <span style={{ color: C.red }}>1</span></div>, out1)}
      {line(T.word("b", "So row one is unbroken"), 350, <div style={{ ...HEAD, fontSize: 32, color: C.text }}>ROW 1 IS UNBROKEN → <span style={{ color: C.red }}>BAND = 1 STROKE</span></div>, out1)}
      {line(wallAt + 6, 430, <div style={{ ...HEAD, fontSize: 32, color: C.mint }}>PLANKS EXACTLY 1 TALL: FINISHED</div>, out1)}
      {line(blockAt, 490, <div style={{ ...HEAD, fontSize: 32, color: C.red }}>NO STROKE CROSSES AIR</div>, out1)}
      {line(cutAt, 550, <div style={{ ...HEAD, fontSize: 32, color: C.cyan }}>→ 3 INDEPENDENT PIECES</div>, out1)}
      {line(
        T.s.e,
        650,
        <div style={{ padding: "22px 28px", background: C.panel, clipPath: cut(16), borderLeft: `6px solid ${C.cyan}` }}>
          <div style={{ ...HEAD, fontSize: 24, color: C.muted }}>SOLVE EACH ONE ALONE, THEN ADD</div>
          <div style={{ ...MONO, fontSize: 34, color: C.text, marginTop: 10, lineHeight: 1.4 }}>
            <span style={{ color: C.red }}>1</span> + best([3 5])
            <br />+ best([4 4]) + best([2])
          </div>
        </div>,
        out1,
      )}

      {/* your turn to cut */}
      <Fence
        geo={g2}
        heights={CP2_H}
        appearAt={T.s.f + 2}
        strokes={[
          { kind: "h", r: 1, a: 0, b: 8, at: revAt - 12, dur: 16 },
          { kind: "h", r: 2, a: 0, b: 8, at: revAt - 2, dur: 16 },
        ]}
        walls={[0, 2, 3, 6].map((p, k) => ({ p, at: wallsAt2 + k * 3 }))}
        boxes={pieces2.map((p) => ({ a: p.a, b: p.b, floor: 2, at: p.at, color: C.cyan, dash: true }))}
        rowMarks={[{ r: 3, a: 8, b: 8, at: T.word("g", "The three still has a row to paint"), color: C.amber }]}
      />
      {pieces2.map((p) => (
        <Bracket key={p.label} geo={g2} a={p.a} b={p.b} y={ry(g2, top(CP2_H, p.a, p.b)) - 24} at={p.at} label={p.label} />
      ))}
      <Tag at={T.s.f + 12} x={1060} y={330}>
        <div style={{ ...HEAD, fontSize: 30, color: C.muted }}>FENCE 2 4 2 2 7 7 2 5 3</div>
        <div style={{ ...HEAD, fontSize: 40, color: C.text, marginTop: 10 }}>AFTER THE BAND,</div>
        <div style={{ ...HEAD, fontSize: 40, color: C.text }}>WHICH PIECES ARE LEFT?</div>
      </Tag>
      <Tag at={revAt + 4} x={1060} y={520}>
        <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>BAND = 2 STROKES · THEN</div>
        <div style={{ ...MONO, fontSize: 46, color: C.cyan, marginTop: 8 }}>[4] · [7 7] · [5 3]</div>
      </Tag>
      <Tag at={wallsAt2} x={1060} y={660}>
        <div style={{ ...HEAD, fontSize: 30, color: C.mint }}>WALLS: ONLY PLANKS EXACTLY 2 TALL</div>
      </Tag>
      <Tag at={T.word("g", "The three still has a row to paint")} x={1060} y={720}>
        <div style={{ ...HEAD, fontSize: 30, color: C.amber }}>THE 3 STILL HAS ROW 3 TO PAINT</div>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 04 · RUNG 3 — A HIGHER FLOOR                                             *
 * ======================================================================= */
const R3_H = [2, 3, 1, 3];
const R3_CODE = `def paint(lo, hi, floor):
    if lo == hi:
        return 0
    low = min(heights[lo:hi])
    strokes = low - floor
    start = lo
    for i in range(lo, hi):
        if heights[i] == low:
            strokes += paint(start, i, low)
            start = i + 1
    strokes += paint(start, hi, low)
    return strokes`;

export const R3: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const g: Geo = { x: 170, baseY: 770, pw: 132, u: 84 };
  const LIFT = 70;
  const fenceAt = T.word("b", "Take two, three, one, three");
  const bandAt = T.word("b", "The band costs one stroke");
  const wallAt = T.word("b", "the wall leaves two pieces");
  const liftAt = T.word("c", "on a floor at height one");
  const sameAt = T.word("c", "Same problem, higher floor");
  const codeAt = T.s.d;
  const promiseAt = T.word("d", "Give it a piece");
  const baseAt = T.word("e", "Base: an empty piece costs zero");
  const trustAt = T.word("f", "paint on each piece");
  const valAt = T.word("f", "Don't trace inside it") + 8;
  const buildAt = T.s.g;
  const oneAt = T.word("g", "One, plus two");
  const p1At = T.word("g", "plus two");
  const p2At = T.word("g", "plus two", 1);
  const fiveAt = T.word("g", "Five.");
  const endsAt = T.s.h;
  const lifted = (i: number) => (i === 2 ? 0 : LIFT * prog(f, liftAt, 20, EASE_IN_OUT));
  const trustBoxes = [
    { a: 0, b: 1, label: "paint(0, 2, 1)", top: 3 },
    { a: 3, b: 3, label: "paint(3, 4, 1)", top: 3 },
  ];
  const chain = [
    { call: "paint(0,4,0)", note: "floor 0 · 4 planks" },
    { call: "paint(0,2,1)", note: "floor 1 · 2 planks" },
    { call: "paint(1,2,2)", note: "floor 2 · 1 plank" },
    { call: "paint(2,2,3)", note: "BASE · empty" },
  ];
  return (
    <>
      <Tag at={T.s.a + 8} until={sameAt} x={170} y={256}>
        <Chip text="HORIZONTAL STROKES ONLY · FOR NOW" color={C.amber} size={26} />
      </Tag>
      <Tag at={T.word("a", "horizontal strokes only") - 4} until={fenceAt} x={960} y={470} center>
        <div style={{ display: "flex", gap: 120, alignItems: "flex-end" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 300, height: 56, background: alpha(C.red, 0.86), boxShadow: `0 0 24px ${alpha(C.red, 0.4)}` }} />
            <div style={{ ...HEAD, fontSize: 28, color: C.mint, marginTop: 18 }}>HORIZONTAL ✓</div>
          </div>
          <div style={{ textAlign: "center", opacity: 0.55 }}>
            <div style={{ position: "relative", width: 56, height: 220, margin: "0 auto", border: `3px dashed ${C.red}`, boxSizing: "border-box" }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: 50, height: 214, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: 80, color: C.red }}>✕</div>
            </div>
            <div style={{ ...HEAD, fontSize: 28, color: C.red, marginTop: 18 }}>VERTICAL · LATER</div>
          </div>
        </div>
      </Tag>
      <Fence
        geo={g}
        heights={R3_H}
        appearAt={fenceAt}
        strokes={[{ kind: "h", r: 1, a: 0, b: 3, at: bandAt, dur: 24 }]}
        walls={[{ p: 2, at: wallAt }]}
        lifts={[
          { a: 0, b: 1, floor: 1, at: liftAt, dy: LIFT },
          { a: 3, b: 3, floor: 1, at: liftAt, dy: LIFT },
        ]}
        boxes={trustBoxes.map((b) => ({ a: b.a, b: b.b, floor: 1, top: b.top, at: trustAt, color: C.cyan }))}
      />
      <Tag at={liftAt + 14} x={px(g, 4) + 22} y={ry(g, 1) - LIFT - 16}>
        <div style={{ ...HEAD, fontSize: 24, color: C.cyan }}>FLOOR 1</div>
      </Tag>
      <Tag at={liftAt + 14} x={px(g, 4) + 22} y={g.baseY - 16}>
        <div style={{ ...HEAD, fontSize: 24, color: C.muted }}>FLOOR 0</div>
      </Tag>
      {/* top line: same problem → whole fence call → the build */}
      <Tag at={sameAt} x={170} y={300}>
        <Morph
          states={[
            { at: sameAt, text: <div style={{ ...HEAD, fontSize: 40, color: C.cyan }}>SAME PROBLEM · HIGHER FLOOR</div> },
            { at: codeAt + 10, text: <div style={{ ...MONO, fontSize: 40, color: C.text }}>whole fence = <span style={{ color: C.cyan }}>paint(0, 4, 0)</span></div> },
            {
              at: oneAt,
              text: (
                <div style={{ ...MONO, fontSize: 52, color: C.text }}>
                  <span style={{ color: C.red }}>1</span>
                  <span style={{ opacity: prog(f, p1At, 10) }}> + <span style={{ color: C.mint }}>2</span></span>
                  <span style={{ opacity: prog(f, p2At, 10) }}> + <span style={{ color: C.mint }}>2</span></span>
                  <span style={{ opacity: prog(f, fiveAt, 10) }}> = <span style={{ color: C.mint }}>5</span> strokes</span>
                </div>
              ),
            },
          ]}
        />
      </Tag>
      {/* trust boxes: labels + returned values */}
      {trustBoxes.map((b) => {
        const cx = (px(g, b.a) + px(g, b.b + 1)) / 2;
        const ty = ry(g, b.top) - LIFT - 14;
        const v = prog(f, valAt, 12);
        return (
          <React.Fragment key={b.label}>
            <Tag at={trustAt + 4} x={cx} y={ty - 44} center>
              <div style={{ ...MONO, fontSize: 26, color: C.cyan }}>{b.label}</div>
            </Tag>
            {f >= trustAt ? (
              <div
                style={{
                  position: "absolute",
                  left: cx,
                  top: ry(g, 3) - lifted(b.a) + 18,
                  translate: "-50% 0px",
                  fontFamily: FONT.display,
                  fontSize: 92,
                  lineHeight: 1,
                  color: mixCss(C.cyan, C.mint, v),
                  opacity: prog(f, trustAt + 4, 12),
                  textShadow: `0 0 24px ${alpha(v > 0.5 ? C.mint : C.cyan, 0.6)}`,
                }}
              >
                <Morph
                  dur={8}
                  states={[
                    { at: trustAt, text: "?" },
                    { at: valAt, text: "2" },
                  ]}
                />
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
      <CodeBlock
        x={1000}
        y={252}
        w={810}
        fontSize={26}
        title="paint.py  ·  horizontal strokes only"
        code={R3_CODE}
        appearAt={codeAt}
        keys={[
          { at: codeAt, reveal: 1, hl: [1], color: C.cyan, tag: "THE PROMISE" },
          { at: baseAt, reveal: 3, hl: [2, 3], color: C.mint, tag: "BASE" },
          { at: trustAt, reveal: 11, hl: [9, 11], color: C.cyan, tag: "TRUST" },
          { at: buildAt, reveal: 12, hl: [5, 12], color: C.red, tag: "BUILD" },
          { at: endsAt, hl: [9, 11], color: C.cyan, tag: "FLOOR ↑ · PLANKS ↓" },
        ]}
        marks={[{ line: 5, text: "low - floor", color: C.red, from: T.word("g", "its shortest height minus the floor"), to: endsAt, label: "THE BAND" }]}
      />
      {/* the promise */}
      {f >= promiseAt ? (
        <div
          style={{
            position: "absolute",
            left: 1000,
            top: 852,
            width: 810,
            padding: "16px 24px",
            boxSizing: "border-box",
            background: C.panel,
            borderLeft: `5px solid ${C.cyan}`,
            clipPath: cut(14),
            opacity: prog(f, promiseAt, 14) * (1 - prog(f, endsAt, 10, EASE_IN_OUT)),
          }}
        >
          <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 28, lineHeight: 1.3, color: C.text }}>
            <span style={{ ...MONO, color: C.cyan }}>paint(lo, hi, floor)</span>: fewest strokes for planks lo … hi−1, when everything up to <b>floor</b> is painted.
          </div>
        </div>
      ) : null}
      {/* it always ends: the chain of calls */}
      {f >= endsAt ? (
        <div style={{ position: "absolute", left: 1000, top: 858, width: 810, display: "flex", alignItems: "flex-start", gap: 6 }}>
          {chain.map((c, i) => {
            const t = prog(f, endsAt + 4 + i * 9, 12);
            const last = i === chain.length - 1;
            return (
              <React.Fragment key={c.call}>
                {i > 0 ? <div style={{ ...HEAD, fontSize: 26, letterSpacing: 0, color: C.muted, opacity: t, marginTop: 10 }}>→</div> : null}
                <div style={{ opacity: t, translate: `${(1 - t) * 16}px 0px`, padding: "8px 8px", minWidth: 150, border: `2px solid ${last ? C.mint : C.cyan}`, background: alpha(last ? C.mint : C.cyan, 0.08), clipPath: cut(8) }}>
                  <div style={{ ...MONO, fontSize: 21, color: last ? C.mint : C.text }}>{c.call}</div>
                  <div style={{ ...HEAD, fontSize: 17, letterSpacing: 1, color: C.muted, marginTop: 4 }}>{c.note}</div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 05 · RUNG 4 — THE CHEAPER PLAN                                           *
 * ======================================================================= */
const SPIKE = [1, 1, 1, 1, 1, 1, 1e9];
const PIECE = [3, 3, 5, 3, 3];
const CP3_H = [2, 2, 5, 5, 2, 2];

export const R4: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  // phase 1: the scale + the spike
  const out1 = T.s.e;
  const spikeAt = T.s.c;
  const forSpike = T.word("c", "For the spike");
  const keepOne = T.word("c", "It keeps the one");
  const wholeAt = T.word("d", "For the whole fence");
  const keepTwo = T.word("d", "It keeps two");
  const slide = prog(f, spikeAt, 40, EASE_IN_OUT);
  const gs: Geo = { x: 150, baseY: 860, pw: 96, u: 62 };
  // phase 2: the proof
  const out2 = T.s.h;
  const proofAt = T.s.e;
  const c1At = T.s.f;
  const needAt = T.word("f", "each plank needs a vertical stroke there");
  const finAt = T.word("f", "And one per plank already finishes the piece");
  const c2At = T.s.g;
  const payAt = T.word("g", "you pay the band");
  const aboveAt = T.word("g", "each piece above still needs its own best");
  const winAt = T.word("g", "Either way, the cheaper plan wins");
  const gL: Geo = { x: 330, baseY: 800, pw: 72, u: 50 };
  const gR: Geo = { x: 1230, baseY: 800, pw: 72, u: 50 };
  const floorStroke = (at: number): Stroke => ({ kind: "h", r: 1, a: 0, b: 4, at, dur: 1, color: C.dim });
  // phase 3: the gut check
  const out3 = T.s.i;
  const gp: Geo = { x: 540, baseY: 790, pw: 120, u: 80 };
  const band3 = T.word("h", "Band one");
  const pairs3 = T.word("h", "each four, four pair");
  const five3 = T.word("h", "Five.");
  // phase 4: your try
  const gc: Geo = { x: 170, baseY: 800, pw: 110, u: 66 };
  const revAt = T.s.j;
  const bandJ = T.word("j", "Two for the band");
  const pieceJ = T.word("j", "then the five, five piece");
  const vertJ = T.word("j", "keeps two vertical strokes");
  const overJ = T.word("j", "over a band of three");
  return (
    <>
      {/* ---------- phase 1 ---------- */}
      <MinScale
        cx={mix(960, 1350, slide)}
        y={480}
        at={T.s.a + 6}
        until={out1}
        titleA="A · ALL VERTICAL"
        titleB="B · BAND + PIECES"
        states={[
          { at: T.s.a + 6, a: "?", b: "?" },
          { at: T.word("b", "Plan A"), a: "hi − lo", b: "?" },
          { at: T.word("b", "Plan B"), a: "hi − lo", b: "band + …" },
          { at: forSpike, a: "1", b: "999,999,999", decideAt: keepOne, keep: "a", caption: "THE SPIKE · ON FLOOR 1" },
          { at: wholeAt, a: "7", b: "1 + 1 = 2", decideAt: keepTwo, keep: "b", caption: "THE WHOLE FENCE · FLOOR 0" },
        ]}
      />
      <Fence
        geo={gs}
        heights={SPIKE}
        appearAt={spikeAt + 20}
        until={out1}
        cap={7}
        capLabel="10⁹"
        strokes={[
          { kind: "v", p: 6, a: 2, b: 1e9, at: keepOne + 6, dur: 24 },
          { kind: "h", r: 1, a: 0, b: 6, at: keepTwo + 4, dur: 26 },
        ]}
        boxes={[
          { a: 6, b: 6, floor: 1, top: 7, at: forSpike, until: wholeAt, color: C.red },
          { a: 0, b: 6, floor: 0, top: 7, at: wholeAt, color: C.red },
        ]}
      />
      <Tag at={keepTwo + 30} until={out1} x={170} y={300}>
        <div style={{ ...HEAD, fontSize: 28, color: C.text, lineHeight: 1.35 }}>
          THE BOTTOM KEPT THE <span style={{ color: C.cyan }}>BAND</span>
          <br />
          THE SPIKE KEPT <span style={{ color: C.amber }}>VERTICAL</span>
        </div>
      </Tag>

      {/* ---------- phase 2: why the local choice is safe ---------- */}
      <Tag at={proofAt + 4} until={winAt} x={960} y={250} center>
        <div style={{ ...HEAD, fontSize: 34, color: C.text }}>
          RUNG 1's EITHER-OR, ON A PIECE'S <span style={{ color: C.cyan }}>BAND</span>
        </div>
      </Tag>
      <Tag at={winAt} until={out2} x={960} y={244} center>
        <div style={{ ...MONO, fontSize: 50, color: C.text }}>
          best = <span style={{ color: C.mint }}>min</span>(<span style={{ color: C.amber }}>hi − lo</span>, <span style={{ color: C.cyan }}>band + pieces</span>)
        </div>
      </Tag>
      {[
        { x: 170, at: c1At, head: "SOME BAND ROW HAS NO HORIZONTAL STROKE", color: C.amber, geo: gL },
        { x: 1010, at: c2At, head: "EVERY BAND ROW HAS ONE", color: C.cyan, geo: gR },
      ].map((p) => {
        const t = prog(f, proofAt + (p.x > 500 ? 6 : 0), 14) * (1 - prog(f, out2, 12, EASE_IN_OUT));
        if (t <= 0) return null;
        return (
          <div key={p.x} style={{ position: "absolute", left: p.x, top: 320, width: 740, height: 600, background: alpha(C.panelSolid, 0.7), border: `2px solid ${mixCss(C.line, p.color, prog(f, p.at, 12))}`, clipPath: cut(20), opacity: t }}>
            <div style={{ position: "absolute", left: 28, top: 22, ...HEAD, fontSize: 26, color: p.color, opacity: prog(f, p.at, 12) }}>{p.head}</div>
          </div>
        );
      })}
      {/* the same piece twice: 3 3 5 3 3 standing on floor 1, its band = rows 2..3 */}
      <Fence
        geo={gL}
        heights={PIECE}
        appearAt={proofAt + 6}
        until={out2}
        rise={false}
        strokes={[floorStroke(proofAt), ...[0, 1, 2, 3, 4].map((p): Stroke => ({ kind: "v", p, a: 2, b: PIECE[p], at: needAt + 6 + p * 8, dur: 16 }))]}
        rowMarks={[{ r: 3, a: 0, b: 4, at: c1At + 6, until: finAt, color: C.amber }]}
        boxes={[{ a: 0, b: 4, floor: 1, top: 3, at: proofAt + 10, until: c1At, color: C.cyan, dash: true }]}
      />
      <Fence
        geo={gR}
        heights={PIECE}
        appearAt={proofAt + 12}
        until={out2}
        rise={false}
        strokes={[floorStroke(proofAt), { kind: "h", r: 2, a: 0, b: 4, at: payAt, dur: 16 }, { kind: "h", r: 3, a: 0, b: 4, at: payAt + 10, dur: 16 }]}
        boxes={[
          { a: 0, b: 4, floor: 1, top: 3, at: proofAt + 16, until: c2At, color: C.cyan, dash: true },
          { a: 2, b: 2, floor: 3, top: 5, at: aboveAt, color: C.cyan },
        ]}
      />
      <Tag at={proofAt + 12} until={out2} x={gL.x + 5 * gL.pw + 26} y={ry(gL, 3) + 6}>
        <div style={{ ...HEAD, fontSize: 22, color: C.cyan, lineHeight: 1.2 }}>
          BAND
          <br />
          ROWS 2–3
        </div>
      </Tag>
      <Tag at={proofAt + 12} until={out2} x={gL.x + 5 * gL.pw + 26} y={ry(gL, 1) + 10}>
        <div style={{ ...HEAD, fontSize: 22, color: C.muted }}>FLOOR 1</div>
      </Tag>
      <Tag at={c1At + 10} until={finAt} x={gL.x + 5 * gL.pw + 26} y={ry(gL, 5) - 4}>
        <div style={{ ...HEAD, fontSize: 22, color: C.amber, lineHeight: 1.2 }}>
          ROW 3:
          <br />
          NO HORIZONTAL
        </div>
      </Tag>
      <Tag at={finAt} until={out2} x={200} y={850}>
        <div style={{ ...HEAD, fontSize: 28, color: C.amber }}>≥ ONE PER PLANK → PLAN A FINISHES IT</div>
      </Tag>
      <Tag at={aboveAt + 6} until={out2} x={gR.x + 2.5 * gR.pw + 60} y={ry(gR, 5) - 6}>
        <div style={{ ...HEAD, fontSize: 22, color: C.cyan, lineHeight: 1.2 }}>
          STILL NEEDS
          <br />
          ITS OWN BEST
        </div>
      </Tag>
      <Tag at={aboveAt + 10} until={out2} x={1040} y={850}>
        <div style={{ ...HEAD, fontSize: 28, color: C.cyan }}>BAND + EACH PIECE'S BEST → PLAN B</div>
      </Tag>

      {/* ---------- phase 3: the gut check ---------- */}
      <Fence
        geo={gp}
        heights={PRE_H}
        appearAt={T.s.h + 2}
        until={out3}
        strokes={[
          { kind: "h", r: 1, a: 0, b: 6, at: band3, dur: 22 },
          ...[1, 2, 4, 5].map((p, k): Stroke => ({ kind: "v", p, a: 2, b: 4, at: pairs3 + 8 + k * 8, dur: 14 })),
        ]}
      />
      {[1, 4].map((p) => (
        <Bracket key={p} geo={gp} a={p} b={p + 1} y={ry(gp, 4) - 22} at={pairs3} until={out3} label="min(2, 3) = 2" size={24} color={C.mint} />
      ))}
      <Tag at={T.s.h + 4} until={out3} x={960} y={290} center>
        <Morph
          states={[
            { at: T.s.h + 4, text: <div style={{ ...HEAD, fontSize: 40, color: C.text, width: 1200, textAlign: "center" }}>THE GUT CHECK · 1 4 4 1 4 4 1</div> },
            {
              at: band3,
              text: (
                <div style={{ ...MONO, fontSize: 54, color: C.text, width: 1200, textAlign: "center" }}>
                  <span style={{ color: C.red }}>1</span>
                  <span style={{ opacity: prog(f, pairs3 + 10, 10) }}> + <span style={{ color: C.mint }}>2</span> + <span style={{ color: C.mint }}>2</span></span>
                  <span style={{ opacity: prog(f, five3, 10) }}> = <span style={{ color: C.mint }}>5</span></span>
                </div>
              ),
            },
          ]}
        />
      </Tag>
      <Tag at={five3 + 6} until={out3} x={960} y={864} center>
        <div style={{ ...HEAD, fontSize: 30, color: C.muted }}>
          BOTH PURE PLANS COST 7 · THE MIX COSTS <span style={{ color: C.mint }}>5</span>
        </div>
      </Tag>

      {/* ---------- phase 4: now you try ---------- */}
      <Fence
        geo={gc}
        heights={CP3_H}
        appearAt={T.s.i}
        strokes={[
          { kind: "h", r: 1, a: 0, b: 5, at: bandJ, dur: 16 },
          { kind: "h", r: 2, a: 0, b: 5, at: bandJ + 10, dur: 16 },
          { kind: "v", p: 2, a: 3, b: 5, at: vertJ + 4, dur: 14 },
          { kind: "v", p: 3, a: 3, b: 5, at: vertJ + 14, dur: 14 },
        ]}
        boxes={[{ a: 2, b: 3, floor: 2, at: pieceJ, color: C.red }]}
      />
      <Tag at={T.s.i + 4} x={1000} y={330}>
        <div style={{ ...HEAD, fontSize: 30, color: C.muted }}>BOTH KINDS OF STROKES · FENCE 2 2 5 5 2 2</div>
        <div style={{ ...HEAD, fontSize: 48, color: C.text, marginTop: 10 }}>FEWEST STROKES?</div>
      </Tag>
      <MinScale
        cx={1390}
        y={640}
        arm={210}
        cardW={260}
        at={pieceJ}
        titleA="VERTICAL"
        titleB="BAND"
        states={[{ at: pieceJ, a: "2", b: "3", decideAt: overJ, keep: "a", caption: "THE [5 5] PIECE · FLOOR 2" }]}
      />
      <Tag at={revAt} x={170} y={300}>
        <div style={{ ...MONO, fontSize: 54, color: C.text }}>
          <span style={{ color: C.mint }}>4</span>
          <span style={{ opacity: prog(f, bandJ, 10) }}> = <span style={{ color: C.red }}>2</span></span>
          <span style={{ opacity: prog(f, vertJ + 10, 10) }}> + <span style={{ color: C.mint }}>2</span></span>
        </div>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 06 · RUNG 5 — HOW DEEP, HOW LONG                                         *
 * ======================================================================= */
const STAIR = [1, 2, 3, 4];

export const R5: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const g: Geo = { x: 170, baseY: 760, pw: 120, u: 84 };
  const gw: Geo = { x: 220, baseY: 740, pw: 130, u: 90 };
  const lookAt = T.word("a", "Each call looks at its own planks once");
  const sumAt = T.word("a", "the total work");
  // the non-empty calls of paint on 2 3 1 3 (checked in Python: 4 + 2 + 1 + 1 = 8 plank visits)
  const WCALLS = [
    { call: "paint(0, 4, 0)", a: 0, b: 3, floor: 0, n: 4 },
    { call: "paint(0, 2, 1)", a: 0, b: 1, floor: 1, n: 2 },
    { call: "paint(1, 2, 2)", a: 1, b: 1, floor: 2, n: 1 },
    { call: "paint(3, 4, 1)", a: 3, b: 3, floor: 1, n: 1 },
  ];
  const stairAt = T.word("b", "The worst fence is a staircase");
  const peelAt = T.word("b", "Each call peels off just one plank");
  const callAt = [peelAt, T.word("c", "plus three"), T.word("c", "plus two"), T.word("c", "plus one")];
  const tenAt = T.word("c", "Ten plank visits");
  const deepAt = T.word("c", "four calls deep");
  const out1 = T.s.d;
  const rampAt = T.s.d;
  const visitsAt = T.s.e;
  const fineAt = T.word("e", "That's fine");
  const dangerAt = T.word("e", "The danger is depth");
  const growAt = T.word("e", "five thousand calls");
  const stopAt = T.word("e", "Python stops at one thousand");
  const fixAt = T.s.f;
  const cacheAt = T.s.g;
  const uselessAt = T.word("g", "Useless here");
  const twiceAt = T.word("g", "No piece is ever solved twice");
  const dncAt = T.word("g", "That's divide and conquer");
  const events: StackEvent[] = callAt.map((at, k) => ({ at, op: "push", label: `paint(${k}, 4, ${k}) · ${4 - k} plank${k === 3 ? "" : "s"}` }));
  // call boxes: the newest is red (running), older ones wait (dim)
  const boxes = callAt.flatMap((at, k) => {
    const next = callAt[k + 1];
    const run = { a: k, b: 3, floor: k, top: 4, at, until: next, color: C.red };
    return next !== undefined ? [run, { a: k, b: 3, floor: k, top: 4, at: next, color: alpha(C.text, 0.35) }] : [run];
  });
  // tower: depth → y (1,000 at 640, 5,000 at 330, 10,000 at 262)
  const depthY = (d: number) => (d <= 1000 ? 900 - d * 0.26 : d <= 5000 ? 640 - (d - 1000) * 0.0775 : 330 - (d - 5000) * 0.0136);
  const grow = prog(f, growAt, 40, EASE_IN_OUT);
  const depth = 5000 * grow;
  const over = depth > 1000;
  const fixT = prog(f, fixAt + 10, 26, EASE_IN_OUT);
  const limitY = mix(depthY(1000), depthY(10000), fixT);
  const towerO = prog(f, dangerAt, 12) * (1 - 0.6 * prog(f, cacheAt, 12));
  const redT = over ? prog(f, stopAt - 8, 10) * (1 - fixT) : 0;
  return (
    <>
      {/* the work, measured on rung 3's fence: every call scans its own piece once */}
      <Fence geo={gw} heights={R3_H} appearAt={T.s.a + 6} until={stairAt - 6} boxes={WCALLS.map((c, k) => ({ a: c.a, b: c.b, floor: c.floor, top: 3, at: lookAt + k * 16, until: k < WCALLS.length - 1 ? lookAt + (k + 1) * 16 : sumAt + 20, color: C.amber }))} />
      <Tag at={lookAt} until={stairAt - 6} x={1000} y={300}>
        <div style={{ ...HEAD, fontSize: 28, color: C.muted }}>EACH CALL LOOKS AT ITS OWN PLANKS ONCE</div>
      </Tag>
      {WCALLS.map((c, k) => (
        <Tag key={c.call} at={lookAt + k * 16} until={stairAt - 6} x={1000} y={360 + k * 66}>
          <div style={{ ...MONO, fontSize: 34, color: C.text }}>
            {c.call} <span style={{ color: C.muted }}>looks at</span> <span style={{ color: C.amber }}>{c.n}</span>
          </div>
        </Tag>
      ))}
      <Tag at={sumAt} until={stairAt - 6} x={1000} y={640}>
        <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>TOTAL WORK = ALL THE PIECE SIZES, ADDED UP</div>
        <div style={{ ...MONO, fontSize: 50, color: C.text, marginTop: 10 }}>
          4 + 2 + 1 + 1 = <span style={{ color: C.amber }}>8</span> visits
        </div>
      </Tag>
      <Fence geo={g} heights={STAIR} appearAt={stairAt} until={out1} riseGap={8} walls={callAt.map((at, k) => ({ p: k, at: at + 8, tag: false }))} boxes={boxes} />
      <CallStack x={1000} baseY={830} w={780} events={events} appearAt={peelAt} disappearAt={out1} fontSize={30} title="CALL STACK · ONE PIECE INSIDE THE NEXT" />
      <Tag at={peelAt} until={out1} x={170} y={300}>
        <Morph
          states={[
            { at: peelAt, text: <div style={{ ...MONO, fontSize: 46, color: C.text }}>visits: <span style={{ color: C.amber }}>4</span></div> },
            { at: callAt[1], text: <div style={{ ...MONO, fontSize: 46, color: C.text }}>visits: <span style={{ color: C.amber }}>4 + 3</span></div> },
            { at: callAt[2], text: <div style={{ ...MONO, fontSize: 46, color: C.text }}>visits: <span style={{ color: C.amber }}>4 + 3 + 2</span></div> },
            { at: callAt[3], text: <div style={{ ...MONO, fontSize: 46, color: C.text }}>visits: <span style={{ color: C.amber }}>4 + 3 + 2 + 1</span></div> },
            { at: tenAt, text: <div style={{ ...MONO, fontSize: 46, color: C.text }}>visits: <span style={{ color: C.amber }}>10</span> = 4 · 5 / 2</div> },
          ]}
        />
      </Tag>
      <Tag at={deepAt} until={out1} x={170} y={850}>
        <Chip text="DEPTH · 4 CALLS" color={C.red} size={28} />
      </Tag>

      {/* five thousand steps */}
      {f >= rampAt ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, rampAt, 14) * (1 - prog(f, fixAt - 6, 12, EASE_IN_OUT)) }}>
          <path
            d={`M 170 860 ${Array.from({ length: 40 })
              .map((_, k) => `L ${170 + (k * 560) / 40} ${860 - ((k + 1) * 230) / 40} L ${170 + ((k + 1) * 560) / 40} ${860 - ((k + 1) * 230) / 40}`)
              .join(" ")} L 730 860 Z`}
            fill={alpha(C.red, 0.35)}
            stroke={C.red}
            strokeWidth={2}
          />
          <line x1={140} x2={760} y1={861} y2={861} stroke={C.line} strokeWidth={3} />
          <text x={450} y={900} textAnchor="middle" fill={C.muted} fontFamily={FONT.mono} fontSize={26}>
            1, 2, 3, …, 5000
          </text>
        </svg>
      ) : null}
      <Tag at={visitsAt} until={cacheAt} x={170} y={300}>
        <Stat label="PLANK VISITS · 5000 · 5001 / 2" value="12,502,500" color={C.mint} size={110} />
      </Tag>
      <Tag at={fineAt} until={cacheAt} x={170} y={470}>
        <Chip text="12.5 MILLION · FINE ✓" color={C.mint} size={28} />
      </Tag>
      {towerO > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: towerO }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            {Array.from({ length: 48 }).map((_, k) => {
              const d0 = (k / 48) * 5000;
              const d1 = ((k + 1) / 48) * 5000;
              if (depth <= d0) return null;
              const y0 = depthY(Math.min(d1, depth));
              const y1 = depthY(d0);
              const above = d0 >= 1000;
              const col = above ? mixCss(mixCss(alpha(C.text, 0.2), alpha(C.red, 0.7), redT), alpha(C.mint, 0.55), fixT) : mixCss(alpha(C.cyan, 0.45), alpha(C.mint, 0.55), fixT);
              return <rect key={k} x={1200 + (above && redT > 0 ? Math.sin(f * 2 + k) * 4 * redT : 0)} y={y0} width={300} height={Math.max(0, y1 - y0 - 2)} fill={col} />;
            })}
            <line x1={1170} x2={1530} y1={900} y2={900} stroke={C.line} strokeWidth={3} />
            <line x1={1160} x2={1540} y1={limitY} y2={limitY} stroke={mixCss(C.red, C.mint, fixT)} strokeWidth={4} />
          </svg>
          <div style={{ position: "absolute", left: 1556, top: limitY - 18, ...HEAD, fontSize: 24, color: mixCss(C.red, C.mint, fixT) }}>
            <Morph
              states={[
                { at: dangerAt, text: <>LIMIT 1,000</> },
                { at: fixAt + 10, text: <>LIMIT 10,000</> },
              ]}
            />
          </div>
          <div style={{ position: "absolute", left: 1556, top: depthY(5000) - 16, ...HEAD, fontSize: 26, color: C.text, opacity: prog(f, growAt + 30, 12) }}>5,000 DEEP</div>
          <div style={{ position: "absolute", left: 1200, top: 912, ...HEAD, fontSize: 22, color: C.muted }}>CALL STACK · 1 FRAME PER CALL</div>
        </div>
      ) : null}
      <Stamp text="RecursionError" at={stopAt + 8} until={fixAt + 6} x={1130} y={480} size={58} rotate={-6} />
      <CodeBlock x={170} y={560} w={700} fontSize={30} title="first line of the program" code={"import sys\nsys.setrecursionlimit(10000)"} appearAt={fixAt} disappearAt={cacheAt} keys={[{ at: fixAt, reveal: 2, hl: [2], color: C.mint, tag: "R5" }]} />
      {/* @cache: useless here */}
      <Tag at={cacheAt + 2} x={170} y={330}>
        <div style={{ position: "relative", display: "inline-block", ...MONO, fontSize: 64, color: C.amber }}>
          @cache
          <div style={{ position: "absolute", left: -8, top: "52%", height: 6, width: `${prog(f, uselessAt, 12) * 106}%`, background: C.red }} />
        </div>
      </Tag>
      <Tag at={twiceAt} x={170} y={470}>
        <div style={{ ...HEAD, fontSize: 40, color: C.text }}>NO PIECE IS EVER SOLVED TWICE</div>
      </Tag>
      <Tag at={dncAt} x={170} y={540}>
        <div style={{ ...HEAD, fontSize: 32, color: C.muted, lineHeight: 1.3 }}>
          DIVIDE &amp; CONQUER: THE PIECES NEVER OVERLAP,
          <br />
          SO A CACHE WOULD NEVER GET A HIT
        </div>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 07 · THE BOSS — every line from a rung                                   *
 * ======================================================================= */
const BOSS_CODE = `import sys
sys.setrecursionlimit(10000)
n, *heights = map(int, sys.stdin.read().split())
def paint(lo, hi, floor):
    if lo == hi:
        return 0
    low = min(heights[lo:hi])
    strokes = low - floor
    start = lo
    for i in range(lo, hi):
        if heights[i] == low:
            strokes += paint(start, i, low)
            start = i + 1
    strokes += paint(start, hi, low)
    vertical = hi - lo
    return min(vertical, strokes)
print(paint(0, n, 0))`;

const BOSS_RUNGS = [
  { n: 1, name: "FLAT FENCE", note: "one stroke per plank always works" },
  { n: 2, name: "THE BOTTOM BAND", note: "band = low − floor · walls split" },
  { n: 3, name: "A HIGHER FLOOR", note: "same function, trust each piece" },
  { n: 4, name: "THE CHEAPER PLAN", note: "keep the cheaper plan per piece" },
  { n: 5, name: "HOW DEEP", note: "raise the recursion limit" },
];

export const Boss: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const CX = 900;
  const CY = 246;
  const FS = 24;
  const lineY = (l: number) => CY + 66 + (l - 0.5) * FS * 1.55;
  const rungY = (n: number) => 790 - (n - 1) * 130; // R1 bottom … R5 top
  const parts = [
    { rung: 5, at: T.word("b", "rung five"), from: 2, to: 2 },
    { rung: 3, at: T.word("c", "rung three"), from: 4, to: 6 },
    { rung: 2, at: T.word("d", "rung two"), from: 7, to: 11 },
    { rung: 3, at: T.word("e", "rung three again"), from: 12, to: 14 },
    { rung: 1, at: T.word("f", "rung one"), from: 15, to: 15 },
    { rung: 4, at: T.word("f", "rung four"), from: 16, to: 16 },
  ];
  const doneAt = T.s.g;
  const ladderDim = prog(f, doneAt, 14);
  const litAt = (n: number) => Math.min(...parts.filter((p) => p.rung === n).map((p) => p.at));
  return (
    <>
      <CodeBlock
        x={CX}
        y={CY}
        w={910}
        fontSize={FS}
        title="fence.py  ·  Codeforces 448C"
        code={BOSS_CODE}
        appearAt={T.s.a + 6}
        keys={[
          { at: T.s.a + 6, reveal: 0 },
          { at: T.s.b, reveal: 3, hl: [2], color: C.mint, tag: "R5" },
          { at: T.s.c, reveal: 6, hl: [4, 5, 6], color: C.mint, tag: "R3 · BASE" },
          { at: T.s.d, reveal: 11, hl: [7, 8, 9, 10, 11], color: C.mint, tag: "R2 · BAND + WALLS" },
          { at: T.s.e, reveal: 14, hl: [12, 13, 14], color: C.cyan, tag: "R3 · TRUST" },
          { at: T.s.f, reveal: 15, hl: [15], color: C.mint, tag: "R1" },
          { at: T.word("f", "And each piece keeps the cheaper plan"), reveal: 16, hl: [16], color: C.mint, tag: "R4" },
          { at: doneAt, reveal: 17, hl: [] },
        ]}
      />
      {/* the ladder you climbed */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: prog(f, T.s.a, 14) * (1 - ladderDim) }}>
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          <line x1={190} x2={190} y1={250} y2={900} stroke={alpha(C.text, 0.25)} strokeWidth={6} />
          <line x1={800} x2={800} y1={250} y2={900} stroke={alpha(C.text, 0.25)} strokeWidth={6} />
          {parts.map((p, k) => {
            const t = prog(f, p.at - 4, 16, EASE_IN_OUT);
            if (t <= 0) return null;
            const later = parts.find((q, j) => j > k && f >= q.at - 4);
            const dimT = later ? prog(f, later.at - 4, 12) : 0;
            const y0 = rungY(p.rung) + 44;
            const y1 = (lineY(p.from) + lineY(p.to)) / 2;
            const x0 = 820;
            const x1 = CX - 6;
            const len = Math.hypot(x1 - x0, y1 - y0) + 40;
            const col = p.rung === 3 && p.from === 12 ? C.cyan : C.mint;
            return (
              <g key={k} opacity={1 - 0.65 * dimT}>
                <path d={`M ${x0} ${y0} C ${x0 + 40} ${y0}, ${x1 - 40} ${y1}, ${x1} ${y1}`} stroke={col} strokeWidth={3} fill="none" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - t)} />
                <circle cx={x1} cy={y1} r={6 * t} fill={col} />
              </g>
            );
          })}
        </svg>
        {BOSS_RUNGS.map((r) => {
          const at = litAt(r.n);
          const t = prog(f, at - 4, 14);
          return (
            <div
              key={r.n}
              style={{
                position: "absolute",
                left: 170,
                top: rungY(r.n),
                width: 650,
                height: 88,
                display: "flex",
                alignItems: "center",
                gap: 22,
                padding: "0 24px",
                boxSizing: "border-box",
                background: mixCss(C.panel, alpha(C.mint, 0.12), t),
                border: `3px solid ${mixCss(C.line, C.mint, t)}`,
                clipPath: cut(14),
                boxShadow: t > 0 ? `0 0 ${30 * t}px ${alpha(C.mint, 0.3)}` : undefined,
              }}
            >
              <span style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 1, color: mixCss(C.dim, C.mint, t) }}>R{r.n}</span>
              <div>
                <div style={{ ...HEAD, fontSize: 28, color: mixCss(C.muted, C.text, t) }}>{r.name}</div>
                <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 24, color: C.muted, marginTop: 2 }}>{r.note}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Tag at={T.word("g", "Worst case")} x={170} y={300}>
        <div style={{ display: "flex", gap: 24 }}>
          {[
            { k: "TIME", v: "O(n²)", c: C.amber },
            { k: "STACK", v: "O(n)", c: C.cyan },
          ].map((b) => (
            <div key={b.k} style={{ padding: "18px 26px", background: alpha(b.c, 0.1), border: `3px solid ${b.c}`, clipPath: cut(16) }}>
              <div style={{ ...HEAD, fontSize: 24, color: C.muted }}>{b.k}</div>
              <div style={{ fontFamily: FONT.display, fontSize: 96, lineHeight: 1, color: b.c }}>{b.v}</div>
            </div>
          ))}
        </div>
      </Tag>
      <Tag at={T.word("g", "Five small ideas")} x={170} y={560}>
        <div style={{ ...HEAD, fontSize: 40, color: C.text }}>FIVE SMALL IDEAS.</div>
      </Tag>
      <Stamp text="BOSS DOWN" at={T.word("g", "One boss down")} x={200} y={650} size={110} rotate={-6} color={C.mint} />
    </>
  );
};

/* ======================================================================= *
 * 08 · YOUR TURN                                                           *
 * ======================================================================= */
const TESTS = ["one plank", "dip in the middle", "the floor matters", "spike in the middle", "comb: 1,000 planks", "final blow: staircase 1 to 5,000"];

export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const turnAt = T.s.c;
  const judgeAt = T.word("c", "a judge that runs your Python");
  const blowAt = T.word("d", "land the final blow");
  const endAt = T.s.e;
  const cardO = prog(f, turnAt, 16) * (1 - prog(f, endAt, 12, EASE_IN_OUT));
  return (
    <>
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={turnAt}
        ruleAts={[T.word("b", "Paint what's unbroken"), T.word("b", "Let the finished planks split the rest"), T.word("b", "Solve each piece the same way")]}
      />
      {cardO > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: cardO, translate: `0px ${(1 - prog(f, turnAt, 16)) * 30}px` }}>
          <div style={{ position: "absolute", left: 170, top: 270 }}>
            <div style={{ ...HEAD, fontSize: 30, color: C.red }}>YOUR TURN</div>
            <div style={{ fontFamily: FONT.display, fontSize: 120, lineHeight: 1, color: C.text, marginTop: 8 }}>THE FENCE RAID</div>
            <div style={{ ...HEAD, fontSize: 26, color: C.muted, marginTop: 10 }}>OPTIMAL// · RAIDS · THE FENCE</div>
            <div style={{ display: "flex", gap: 12, marginTop: 40 }}>
              {["R1", "R2", "R3", "R4", "R5", "BOSS"].map((r, i) => {
                const t = prog(f, turnAt + 20 + i * 5, 12);
                const boss = r === "BOSS";
                return (
                  <div key={r} style={{ padding: "14px 18px 10px", fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: boss ? C.red : C.mint, border: `3px solid ${boss ? C.red : C.mint}`, background: alpha(boss ? C.red : C.mint, 0.1), clipPath: cut(10), opacity: t, translate: `0px ${(1 - t) * 14}px` }}>
                    {r}
                  </div>
                );
              })}
            </div>
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.text, marginTop: 36, width: 760, lineHeight: 1.35, opacity: prog(f, T.word("d", "Write the boss from memory"), 12) }}>
              Write the boss <b>from memory</b>. Getting it back out is what makes it stick.
            </div>
          </div>
          {/* judge panel */}
          <div
            style={{
              position: "absolute",
              left: 1040,
              top: 270,
              width: 760,
              padding: "26px 30px",
              boxSizing: "border-box",
              background: C.panelSolid,
              border: `2px solid ${C.line}`,
              clipPath: cut(20),
              opacity: prog(f, judgeAt, 14),
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ ...HEAD, fontSize: 24, color: C.cyan }}>IN-BROWSER JUDGE · YOUR PYTHON</div>
              <Chip text="RUN ▸" color={C.red} solid size={22} />
            </div>
            <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              {TESTS.map((t, i) => {
                const last = i === TESTS.length - 1;
                const at = last ? blowAt : judgeAt + 16 + i * 8;
                const o = prog(f, at, 12);
                return (
                  <div
                    key={t}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      padding: "10px 14px",
                      background: last ? alpha(C.amber, 0.12 + 0.06 * pulse(f, 30)) : alpha(C.text, 0.04),
                      border: `2px solid ${last ? C.amber : "transparent"}`,
                      opacity: o,
                      translate: `${(1 - o) * 20}px 0px`,
                    }}
                  >
                    <span style={{ fontFamily: FONT.mono, fontSize: 22, color: last ? C.amber : C.mint, width: 24 }}>{last ? "▸" : "✓"}</span>
                    <span style={{ fontFamily: FONT.mono, fontSize: 22, color: last ? C.amber : C.text, whiteSpace: "nowrap" }}>{t}</span>
                    {last ? <span style={{ ...HEAD, fontSize: 18, letterSpacing: 2, color: C.amber, marginLeft: "auto" }}>5,000 CALLS DEEP</span> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
      {f >= endAt ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: prog(f, endAt, 16) }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>BOSS RAID 01 · THE FENCE</div>
        </div>
      ) : null}
    </>
  );
};

export const RAID01_SCENES = {
  open: Open,
  r1: R1,
  r2: R2,
  r3: R3,
  r4: R4,
  r5: R5,
  boss: Boss,
  outro: Outro,
};
