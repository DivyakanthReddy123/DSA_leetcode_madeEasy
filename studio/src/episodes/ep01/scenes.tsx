import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { CallStack, StackEvent } from "../../components/CallStack";
import { LinkedList } from "../../components/LinkedList";
import { EpisodeTitle, KeyLine, MatchCards, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";

/* ======================================================================= *
 * 01 · COLD OPEN                                                           *
 * ======================================================================= */
const ITER = `prev, cur = None, head
while cur:
    nxt = cur.next
    cur.next = prev
    prev, cur = cur, nxt
return prev`;

export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const strikeAt = T.word("c", "No while");
  const q = f >= T.s.d ? prog(f, T.s.d, 14) : 0;
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />
      <LinkedList
        values={[1, 2, 3, 4]}
        keys={[{ at: 0, next: [1, 2, 3, null], labels: { 0: "head" } }]}
        x={190}
        y={400}
        gap={210}
        size={112}
        appearAt={T.s.b}
      />
      <CodeBlock
        x={1110}
        y={300}
        w={700}
        title="iterative.py  ·  the version you know"
        fontSize={28}
        code={ITER}
        appearAt={T.s.b + 10}
        accent={C.dim}
        strikes={[
          { line: 2, at: strikeAt },
          { line: 3, at: strikeAt + 3 },
          { line: 4, at: strikeAt + 6 },
          { line: 5, at: strikeAt + 9 },
        ]}
      />
      <Stamp text="NO LOOPS" at={T.word("c", "No for")} x={1270} y={470} size={86} />
      <KeyLine at={T.s.c} x={150} w={960} y={640} size={50} align="left">
        Reverse it with <span style={{ color: C.red }}>zero loops</span>.
        <br />
        <span style={{ color: C.muted }}>Just a function that calls itself.</span>
      </KeyLine>
      {q > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 150,
            top: 820,
            display: "flex",
            alignItems: "center",
            gap: 20,
            opacity: q,
          }}
        >
          <div
            style={{
              fontFamily: FONT.display,
              fontSize: 110,
              lineHeight: 1,
              color: C.amber,
              textShadow: `0 0 ${20 + 20 * pulse(f, 30)}px ${alpha(C.amber, 0.6)}`,
            }}
          >
            ?
          </div>
          <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 32, letterSpacing: 5, color: C.amber }}>
            GUESS FIRST — THE PRETESTING EFFECT
          </div>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 02 · WHY IT FEELS HARD                                                   *
 * ======================================================================= */
const MemorySlots: React.FC<{ fills: { at: number; text: string }[]; overflowAt: number; extra: { at: number; text: string }[]; until: number }> = ({
  fills,
  overflowAt,
  extra,
  until,
}) => {
  const f = useCurrentFrame();
  const out = prog(f, until, 12);
  const over = f >= overflowAt;
  const overT = over ? prog(f, overflowAt, 8) : 0; // slots turn red with the stamp instead of in one frame
  const shake = over ? Math.sin(f * 1.9) * 7 * (1 - prog(f, overflowAt + 40, 20)) : 0;
  const x0 = 1000;
  const y0 = 300;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - out }}>
      <div style={{ position: "absolute", left: x0, top: y0, fontFamily: FONT.head, fontWeight: 800, fontSize: 30, letterSpacing: 6, color: mixCss(C.text, C.red, overT) }}>
        YOUR WORKING MEMORY
      </div>
      <div style={{ position: "absolute", left: x0, top: y0 + 42, fontFamily: FONT.head, fontWeight: 600, fontSize: 22, letterSpacing: 3, color: C.muted }}>
        ≈ 4 CHUNKS AT ONCE · COWAN (2001)
      </div>
      {[0, 1, 2, 3].map((i) => {
        const fill = fills[i];
        const t = fill && f >= fill.at ? prog(f, fill.at, 10) : 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x0 + (i % 2) * 400,
              top: y0 + 100 + Math.floor(i / 2) * 150,
              width: 380,
              height: 130,
              translate: `${shake * (i % 2 ? -1 : 1)}px 0px`,
              border: `3px solid ${mixCss(mixCss(C.line, C.amber, t), C.red, overT)}`,
              background: mixCss(alpha(C.amber, 0.08 * t), alpha(C.red, 0.12), overT),
              clipPath: cut(14),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxSizing: "border-box",
              padding: 16,
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize: 25, color: C.text, opacity: t, textAlign: "center" }}>{fill?.text}</span>
          </div>
        );
      })}
      {extra.map((e, i) => {
        if (f < e.at) return null;
        const t = prog(f, e.at, 12);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x0 + 60 + i * 380,
              top: y0 + 430 - (1 - t) * 30,
              width: 340,
              padding: "14px 16px",
              border: `3px dashed ${C.red}`,
              color: C.red,
              fontFamily: FONT.mono,
              fontSize: 24,
              textAlign: "center",
              opacity: t,
              rotate: `${(i ? 1 : -1) * 3}deg`,
              background: alpha(C.bg, 0.8),
            }}
          >
            {e.text}
          </div>
        );
      })}
      <Stamp text="OVERFLOW" at={overflowAt} x={x0 + 240} y={y0 + 200} size={92} />
    </div>
  );
};

export const Why: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const p1 = T.s.a + 20;
  const p2 = T.word("b", "calls reverse of node two");
  const p3 = T.word("b", "which calls");
  const p4 = T.word("b", "fourth level");
  const events: StackEvent[] = [
    { at: p1, op: "push", label: "reverse(node 1)" },
    { at: p2, op: "push", label: "reverse(node 2)" },
    { at: p3, op: "push", label: "reverse(node 3)" },
    { at: p4, op: "push", label: "reverse(node 4)" },
  ];
  const fadeAt = T.s.d - 4;
  return (
    <>
      <CallStack x={150} baseY={880} w={720} events={events} appearAt={T.s.a} disappearAt={fadeAt} title="CALL STACK · TRACING IN YOUR HEAD" />
      <MemorySlots
        fills={[
          { at: p1 + 6, text: "node 1 is waiting…" },
          { at: p2 + 6, text: "node 2 is waiting…" },
          { at: p3 + 6, text: "node 3 is waiting…" },
          { at: p4 + 6, text: "what does 4 return?" },
        ]}
        extra={[
          { at: T.word("c", "Working memory"), text: "who fixes 1 → 2 ?" },
          { at: T.word("c", "deep recursion"), text: "where's the new head?" },
        ]}
        overflowAt={T.word("c", "overflows")}
        until={fadeAt}
      />
      <KeyLine at={T.s.d + 6} y={500} size={96}>
        <span style={{ fontFamily: FONT.display, letterSpacing: 4 }}>
          STOP TRACING. START <span style={{ color: C.cyan, textShadow: `0 0 30px ${alpha(C.cyan, 0.6)}` }}>TRUSTING.</span>
        </span>
      </KeyLine>
    </>
  );
};

/* ======================================================================= *
 * 03 · THE THEATER                                                         *
 * ======================================================================= */
const ROW_X = (row: number) => 1480 - (row - 1) * 300; // row 1 = front (right), row 5 = you (left)
const BASE_Y = 640;

const Person: React.FC<{ row: number; color: string; glow?: number }> = ({ row, color, glow = 0 }) => {
  const x = ROW_X(row);
  return (
    <g>
      {/* seat */}
      <rect x={x - 70} y={BASE_Y - 150} width={16} height={150} fill={alpha(C.text, 0.25)} />
      <rect x={x - 70} y={BASE_Y - 40} width={120} height={18} fill={alpha(C.text, 0.25)} />
      <rect x={x + 36} y={BASE_Y - 22} width={12} height={22} fill={alpha(C.text, 0.25)} />
      {/* body */}
      <rect x={x - 46} y={BASE_Y - 150} width={62} height={112} rx={20} fill={color} opacity={0.9} />
      <circle cx={x - 12} cy={BASE_Y - 182} r={30} fill={color} />
      {glow > 0 ? <circle cx={x - 12} cy={BASE_Y - 120} r={110} fill={alpha(C.mint, 0.12 * glow)} /> : null}
      <text x={x - 12} y={BASE_Y + 50} textAnchor="middle" fill={C.muted} fontFamily={FONT.head} fontWeight={700} fontSize={24} letterSpacing={4}>
        ROW {row}
      </text>
    </g>
  );
};

export const Theater: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const askAt: Record<number, number> = {
    5: T.s.b + 12,
    4: T.frac("c", 0.12),
    3: T.frac("c", 0.42),
    2: T.frac("c", 0.72),
  };
  const ansAt: Record<number, number> = {
    1: T.s.d + 10,
    2: T.word("e", "Two"),
    3: T.word("e", "Three"),
    4: T.word("e", "Four"),
    5: T.word("e", "Five"),
  };
  const codeAt = T.s.g;
  const dimForCode = prog(f, codeAt, 14);
  const lift = mix(0, -40, prog(f, codeAt, 18, EASE_IN_OUT));
  const helpers = 1 - prog(f, codeAt, 12);
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, translate: `0px ${lift}px`, opacity: 1 - 0.25 * dimForCode }}>
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: prog(f, T.s.a, 16) }}>
          {/* screen */}
          <rect x={1700} y={300} width={22} height={360} fill={alpha(C.text, 0.85)} />
          <rect x={1660} y={300} width={60} height={360} fill={alpha(C.text, 0.06)} />
          <text x={1711} y={700} textAnchor="middle" fill={C.muted} fontFamily={FONT.head} fontWeight={700} fontSize={22} letterSpacing={5}>
            SCREEN
          </text>
          {/* floor */}
          <line x1={150} y1={BASE_Y} x2={1740} y2={BASE_Y} stroke={C.line} strokeWidth={3} />
          {[5, 4, 3, 2, 1].map((r) => (
            <Person
              key={r}
              row={r}
              color={r === 5 ? C.red : r === 1 ? mixCss(alpha(C.text, 0.55), C.mint, prog(f, ansAt[1], 12)) : alpha(C.text, 0.55)}
              glow={r === 1 ? prog(f, ansAt[1], 12) * (0.8 + 0.4 * pulse(f, 64)) : 0}
            />
          ))}
          {/* question bubbles: row k asks row k-1 */}
          {[5, 4, 3, 2].map((k) => {
            const at = askAt[k];
            if (f < at) return null;
            const t = prog(f, at, 12);
            const fade = prog(f, T.s.e, 12);
            const x1 = ROW_X(k) + 20;
            const x2 = ROW_X(k - 1) - 60;
            const len = x2 - x1;
            return (
              <g key={k} opacity={t * (1 - 0.7 * fade) * helpers}>
                <line x1={x1} y1={BASE_Y - 250} x2={x1 + len * t} y2={BASE_Y - 250} stroke={C.amber} strokeWidth={4} strokeDasharray="10 8" />
                <path d={`M ${x1 + len * t} ${BASE_Y - 250} l -14 -9 l 0 18 z`} fill={C.amber} />
                <rect x={(x1 + x2) / 2 - 56} y={BASE_Y - 300} width={112} height={40} fill={C.bg} stroke={C.amber} strokeWidth={2} />
                <text x={(x1 + x2) / 2} y={BASE_Y - 271} textAnchor="middle" fill={C.amber} fontFamily={FONT.head} fontWeight={800} fontSize={24} letterSpacing={3}>
                  ROW?
                </text>
              </g>
            );
          })}
          {/* answers flowing back: row k-1 → row k with +1 */}
          {[2, 3, 4, 5].map((k) => {
            const at = ansAt[k];
            // the arc starts drawing 8 frames early; the old `f < at` guard made it appear ~97 % in one frame
            if (f < at - 8) return null;
            const t = prog(f, at - 8, 10);
            const x1 = ROW_X(k - 1) - 60;
            const x2 = ROW_X(k) + 20;
            const mid = (x1 + x2) / 2;
            return (
              <g key={k} opacity={t * (0.15 + 0.85 * helpers)}>
                <path d={`M ${x1} ${BASE_Y - 330} Q ${mid} ${BASE_Y - 400} ${x2} ${BASE_Y - 330}`} stroke={C.mint} strokeWidth={4} fill="none" />
                <path d={`M ${x2} ${BASE_Y - 330} l 12 -12 l 4 16 z`} fill={C.mint} />
                <text x={mid} y={BASE_Y - 384} textAnchor="middle" fill={C.mint} fontFamily={FONT.display} fontSize={40}>
                  +1
                </text>
              </g>
            );
          })}
        </svg>
        {/* numbers above heads */}
        {[1, 2, 3, 4, 5].map((r) => {
          const at = ansAt[r];
          if (f < at) return null;
          const t = prog(f, at, 10);
          const big = r === 5;
          return (
            <div
              key={r}
              style={{
                position: "absolute",
                left: ROW_X(r) - 12 - 60,
                width: 120,
                top: BASE_Y - 262 - (big ? 30 : 0),
                textAlign: "center",
                fontFamily: FONT.display,
                fontSize: big ? 110 : 76,
                lineHeight: 1,
                color: r === 1 ? C.mint : big ? C.red : C.text,
                opacity: t,
                scale: String(0.4 + 0.6 * t),
                textShadow: big ? `0 0 30px ${alpha(C.red, 0.6)}` : undefined,
              }}
            >
              {r}
            </div>
          );
        })}
        {/* labels */}
        <div style={{ position: "absolute", left: ROW_X(5) - 60, top: BASE_Y + 70, opacity: prog(f, T.s.a + 10, 12) * helpers }}>
          <Chip text="YOU" color={C.red} solid />
        </div>
        {f >= ansAt[1] ? (
          <div style={{ position: "absolute", left: ROW_X(1) - 110, top: BASE_Y + 70, opacity: prog(f, ansAt[1], 12) * helpers }}>
            <Chip text="BASE CASE" color={C.mint} solid />
          </div>
        ) : null}
      </div>
      <KeyLine at={T.s.f} until={codeAt} y={770} size={46}>
        Nobody counted the whole theater. Everyone did <span style={{ color: C.mint }}>one step</span> and{" "}
        <span style={{ color: C.cyan }}>trusted</span> the person in front.
      </KeyLine>
      <CodeBlock
        x={420}
        y={712}
        w={1080}
        fontSize={30}
        title="row.py"
        appearAt={codeAt}
        code={`def row(person):\n    if person.in_front:\n        return 1\n    return row(person.ahead) + 1`}
        keys={[
          { at: codeAt, reveal: 1 },
          { at: T.word("g", "If you're in the front"), reveal: 3, hl: [2, 3], color: C.mint, tag: "BASE" },
          { at: T.word("g", "Otherwise"), reveal: 4, hl: [4], color: C.cyan, tag: "TRUST + BUILD" },
        ]}
      />
    </>
  );
};

/* ======================================================================= *
 * 04 · THE CONTRACT                                                        *
 * ======================================================================= */
const FlipCard: React.FC<{ x: number; at: number; idx: string; title: string; color: string; body: string; glowAt: number }> = ({
  x,
  at,
  idx,
  title,
  color,
  body,
  glowAt,
}) => {
  const f = useCurrentFrame();
  const enter = prog(f, 4 + Number(idx) * 4, 14);
  const flip = prog(f, at, 18, EASE_IN_OUT);
  const angle = 180 - 180 * flip;
  const glow = f >= glowAt ? 0.6 + 0.4 * pulse(f, 30) : 0;
  const face: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    backfaceVisibility: "hidden",
    clipPath: cut(26),
    boxSizing: "border-box",
  };
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: 280,
        width: 470,
        height: 590,
        perspective: 1600,
        opacity: enter,
        translate: `0px ${(1 - enter) * 60}px`,
      }}
    >
      {/* willChange keeps the card on its own layer, so the text doesn't re-rasterise (a visible snap) when the flip lands */}
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${angle}deg)`, willChange: "transform" }}>
        {/* front */}
        <div
          style={{
            ...face,
            background: `linear-gradient(160deg, ${alpha(color, 0.18)}, ${C.panelSolid} 55%)`,
            border: `3px solid ${color}`,
            padding: 40,
            boxShadow: glow ? `0 0 ${40 * glow}px ${alpha(color, 0.45)}` : undefined,
          }}
        >
          <div style={{ fontFamily: FONT.display, fontSize: 64, color: alpha(color, 0.85), lineHeight: 1 }}>{idx}</div>
          <div style={{ fontFamily: FONT.display, fontSize: 132, color, lineHeight: 1, marginTop: 10, letterSpacing: 3 }}>{title}</div>
          <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 36, lineHeight: 1.3, color: C.text, marginTop: 26 }}>{body}</div>
        </div>
        {/* back */}
        <div
          style={{
            ...face,
            transform: "rotateY(180deg)",
            background: `repeating-linear-gradient(-45deg, ${C.panelSolid} 0 18px, ${C.panel2} 18px 36px)`,
            border: `3px solid ${C.line}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ fontFamily: FONT.display, fontSize: 200, color: alpha(C.text, 0.12) }}>{idx}</div>
        </div>
      </div>
    </div>
  );
};

export const Contract: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const lock = prog(f, T.s.e, 14);
  return (
    <>
      <FlipCard x={170} at={T.s.b} idx="01" title="BASE" color={C.mint} body="What's the smallest input I can answer instantly, with no help?" glowAt={T.s.e} />
      <FlipCard x={725} at={T.s.c} idx="02" title="TRUST" color={C.cyan} body="If my function works on a smaller input, what does it hand back? That's the PROMISE." glowAt={T.s.e} />
      <FlipCard x={1280} at={T.s.d} idx="03" title="BUILD" color={C.red} body="How do I turn that smaller answer into my answer?" glowAt={T.s.e} />
      {lock > 0 ? (
        <div style={{ position: "absolute", left: 170, top: 900, width: 1580, opacity: lock }}>
          <div style={{ height: 3, background: `linear-gradient(90deg, ${C.mint}, ${C.cyan}, ${C.red})` }} />
          <div style={{ marginTop: 14, textAlign: "center", fontFamily: FONT.head, fontWeight: 800, fontSize: 34, letterSpacing: 12, color: C.text }}>
            THE RECURSION CONTRACT
          </div>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 05 · WARM-UP: SUM                                                        *
 * ======================================================================= */
const SUM = `def total(nums):
    if not nums:
        return 0
    rest = total(nums[1:])
    return nums[0] + rest`;

export const Sum: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const pushes = [T.frac("f", 0.02), T.frac("f", 0.28), T.frac("f", 0.52), T.frac("f", 0.76)];
  const pop0 = T.word("g", "returns zero");
  const pop4 = T.word("g", "Four");
  const pop5 = T.word("g", "Five");
  const pop8 = T.word("g", "Eight");
  // replay for [5,2] after the checkpoint
  const r1 = T.word("i", "Five two");
  const r2 = T.word("i", "then two");
  const r3 = T.word("i", "the empty list");
  const r4 = T.word("i", "base case");
  const r5 = T.word("i", "And it returns");
  const r6 = T.word("i", "seven");
  const events: StackEvent[] = [
    { at: pushes[0], op: "push", label: "total([3, 1, 4])" },
    { at: pushes[1], op: "push", label: "total([1, 4])" },
    { at: pushes[2], op: "push", label: "total([4])" },
    { at: pushes[3], op: "push", label: "total([])" },
    { at: pop0, op: "pop", value: "0" },
    { at: pop4, op: "pop", value: "4" },
    { at: pop5, op: "pop", value: "5" },
    { at: pop8, op: "pop", value: "8" },
    { at: r1, op: "push", label: "total([5, 2])" },
    { at: r2, op: "push", label: "total([2])" },
    { at: r3, op: "push", label: "total([])" },
    { at: r4, op: "pop", value: "0" },
    { at: r5, op: "pop", value: "2" },
    { at: r6, op: "pop", value: "7" },
  ];
  // the first result hands over to the replay with a short fade (it used to vanish in one frame at r1)
  const result1 = f >= pop8 + 10 && f < r1 ? prog(f, pop8 + 10, 12) * (1 - prog(f, r1 - 10, 10, EASE_IN_OUT)) : 0;
  const result2 = f >= r6 + 10 ? prog(f, r6 + 10, 12) : 0;
  return (
    <>
      <CodeBlock
        x={130}
        y={300}
        w={880}
        fontSize={34}
        title="total.py"
        code={SUM}
        appearAt={T.s.a}
        keys={[
          { at: T.s.a, reveal: 5 },
          { at: T.s.b, hl: [2, 3], color: C.mint, tag: "BASE" },
          { at: T.s.c, hl: [4], color: C.cyan, tag: "TRUST" },
          { at: T.s.d, hl: [5], color: C.red, tag: "BUILD" },
          { at: pushes[0], hl: [4], color: C.cyan, tag: "CALL" },
          { at: pop0 - 6, hl: [2, 3], color: C.mint, tag: "BASE" },
          { at: pop4 - 4, hl: [5], color: C.red, tag: "BUILD" },
          { at: T.s.h, hl: [] },
        ]}
        marks={[{ line: 4, text: "total(nums[1:])", color: C.cyan, from: T.word("c", "total of the rest"), to: T.s.d, label: "TRUST THE PROMISE" }]}
      />
      <CallStack x={1110} baseY={880} w={690} events={events} appearAt={T.s.e} fontSize={30} />
      {result1 > 0 ? (
        <div style={{ position: "absolute", left: 130, top: 690, opacity: result1, fontFamily: FONT.mono, fontSize: 40, color: C.text }}>
          total([3, 1, 4]) <span style={{ color: C.muted }}>=</span> <span style={{ color: C.mint, fontWeight: 700 }}>8</span>
          <div style={{ fontFamily: FONT.head, fontWeight: 600, fontSize: 24, letterSpacing: 4, color: C.muted, marginTop: 10 }}>
            0 → 4 → 5 → 8 · ANSWERS FLOW BACK DOWN THE STACK
          </div>
        </div>
      ) : null}
      {result2 > 0 ? (
        <div style={{ position: "absolute", left: 130, top: 690, opacity: result2, fontFamily: FONT.mono, fontSize: 40, color: C.text }}>
          total([5, 2]) <span style={{ color: C.muted }}>=</span> <span style={{ color: C.mint, fontWeight: 700 }}>7</span>
          <span style={{ color: C.muted }}> · </span>
          <span style={{ color: C.amber }}>3 calls</span>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 06 · BOSS: REVERSE A LIST                                                *
 * ======================================================================= */
const REV = `def reverseList(head):
    if head is None or head.next is None:
        return head
    new_head = reverseList(head.next)
    ____________________
    head.next = None
    return new_head`;

export const Reverse: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const fixAt = T.s.h;
  const cutAt = T.word("j", "Head dot next equals None");
  const finalAt = T.s.k;
  const cycleAt = T.word("m", "point at each other");
  const trapIn = T.s.i;
  const trapOut = T.s.j;
  return (
    <>
      <div style={{ position: "absolute", left: 130, top: 236, opacity: prog(f, T.s.a, 12) }}>
        <Chip text="LC 206 · REVERSE LINKED LIST" color={C.red} size={24} />
      </div>
      <LinkedList
        values={[1, 2, 3, 4]}
        x={170}
        y={380}
        gap={215}
        size={112}
        appearAt={T.s.a}
        trust={{ from: 1, to: 3, at: T.s.d, until: fixAt, label: "TRUST · reverseList(head.next)" }}
        keys={[
          { at: 0, next: [1, 2, 3, null], labels: { 0: "head" } },
          {
            at: T.word("e", "Four points to three"),
            next: [1, null, 1, 2],
            nullDir: { 1: "down" },
            labels: { 0: "head", 3: "new_head" },
            color: { 3: C.cyan },
          },
          {
            at: T.s.f,
            next: [1, null, 1, 2],
            nullDir: { 1: "down" },
            labels: { 0: "head", 3: "new_head" },
            color: { 1: C.amber, 3: C.cyan },
            arrowColor: { 0: C.amber },
          },
          {
            at: fixAt + 20,
            next: [1, 0, 1, 2],
            labels: { 0: "head", 3: "new_head" },
            color: { 1: C.amber, 3: C.cyan },
            arrowColor: { 1: C.red, 0: alpha(C.amber, 0.9) },
          },
          {
            at: cutAt,
            next: [null, 0, 1, 2],
            nullDir: { 0: "left" },
            labels: { 0: "head", 3: "new_head" },
            color: { 0: C.mint, 3: C.cyan },
            arrowColor: { 1: C.red },
          },
          {
            at: finalAt + 6,
            next: [null, 0, 1, 2],
            order: [3, 2, 1, 0],
            nullDir: { 0: "right" },
            labels: { 3: "new_head" },
            color: { 0: C.mint, 1: C.mint, 2: C.mint, 3: C.mint },
          },
          {
            at: cycleAt,
            next: [1, 0, 1, 2],
            order: [3, 2, 1, 0],
            labels: { 3: "new_head" },
            color: { 0: C.red, 1: C.red },
            arrowColor: { 0: C.red, 1: C.red },
          },
        ]}
      />
      {/* the promise */}
      <div
        style={{
          position: "absolute",
          left: 150,
          top: 650,
          width: 870,
          opacity: prog(f, T.s.b, 14),
          translate: `0px ${(1 - prog(f, T.s.b, 14)) * 20}px`,
          background: C.panel,
          clipPath: cut(18),
          borderLeft: `5px solid ${C.cyan}`,
          padding: "22px 28px",
          boxSizing: "border-box",
        }}
      >
        <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 6, color: C.cyan }}>THE PROMISE</div>
        <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 33, lineHeight: 1.3, color: C.text, marginTop: 8 }}>
          <span style={{ fontFamily: FONT.mono, color: C.cyan }}>reverseList(head)</span> reverses the list that starts at{" "}
          <span style={{ fontFamily: FONT.mono }}>head</span> and returns the <b>new head</b>.
        </div>
      </div>
      <CodeBlock
        x={1080}
        y={250}
        w={740}
        fontSize={25}
        title="lc206.py"
        code={REV}
        appearAt={T.s.c}
        keys={[
          { at: T.s.c, reveal: 3, hl: [2, 3], color: C.mint, tag: "BASE" },
          { at: T.s.d, reveal: 4, hl: [4], color: C.cyan, tag: "TRUST" },
          { at: T.s.g, reveal: 5, hl: [5], color: C.amber, tag: "?" },
          { at: fixAt, hl: [5], color: C.red, tag: "BUILD" },
          { at: cutAt - 4, reveal: 6, hl: [6], color: C.red, tag: "CUT" },
          { at: finalAt, reveal: 7, hl: [7], color: C.mint, tag: "RETURN" },
          { at: T.s.l, hl: [6], color: C.amber, tag: "DELETE?" },
          { at: T.e.m, hl: [] },
        ]}
        edits={[{ line: 5, text: "    head.next.next = head", at: fixAt }]}
        strikes={[{ line: 6, at: T.s.l + 10, color: C.amber }]}
      />
      {f >= trapIn && f < trapOut + 12 ? (
        <div
          style={{
            position: "absolute",
            left: 1080,
            top: 660,
            width: 740,
            opacity: prog(f, trapIn, 10) * (1 - prog(f, trapOut, 10)),
            background: alpha(C.red, 0.08),
            border: `2px solid ${C.red}`,
            clipPath: cut(14),
            padding: "18px 24px",
            boxSizing: "border-box",
          }}
        >
          <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 22, letterSpacing: 5, color: C.red }}>TRAP ANSWER</div>
          <div style={{ position: "relative", fontFamily: FONT.mono, fontSize: 30, color: C.text, marginTop: 8, display: "inline-block" }}>
            new_head.next = head
            <div
              style={{
                position: "absolute",
                left: -6,
                top: "52%",
                height: 4,
                width: `${prog(f, trapIn + 14, 10) * 104}%`,
                background: C.red,
              }}
            />
          </div>
          <div style={{ fontFamily: FONT.body, fontSize: 26, color: C.muted, marginTop: 8 }}>new_head is node 4 — wiring 4 → 1 wrecks the list.</div>
        </div>
      ) : null}
      {f >= finalAt + 20 && f < T.s.l ? (
        <div style={{ position: "absolute", left: 170, top: 560, opacity: prog(f, finalAt + 20, 12) * (1 - prog(f, T.s.l - 10, 10, EASE_IN_OUT)) }}>
          <Chip text="4 → 3 → 2 → 1 → NONE · ZERO LOOPS" color={C.mint} size={26} />
        </div>
      ) : null}
      <Stamp text="CYCLE · LOOPS FOREVER" at={cycleAt + 8} x={430} y={560} size={58} rotate={-4} />
    </>
  );
};

/* ======================================================================= *
 * 07 · WHAT IT COSTS                                                       *
 * ======================================================================= */
const Tower: React.FC<{ at: number; limitAt: number; until: number; ghostAt: number; sweepAt: number }> = ({ at, limitAt, until, ghostAt, sweepAt }) => {
  const f = useCurrentFrame();
  const out = prog(f, until, 12);
  const n = 17;
  const grow = prog(f, at, 40, EASE_IN_OUT);
  const over = f >= limitAt;
  const extra = over ? prog(f, limitAt, 24, EASE_IN_OUT) : 0;
  // continuous stack height: each frame-bar fades in as the level passes it (no one-frame pops)
  const level = n * grow + 7 * extra;
  const shown = Math.ceil(level);
  const redT = over ? prog(f, limitAt, 8) : 0;
  const x = 170;
  const base = 930;
  const h = 18;
  const limitY = base - (n + 2) * (h + 4);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - out }}>
      {/* beat a: the n frame slots, ghosted ("one frame per node"); a count-sweep runs up them on "one call per node";
          each ghost slot hands over to its solid frame as the stack grows in beat b */}
      {f >= ghostAt && f < at + 52
        ? Array.from({ length: n }).map((_, i) => {
            const g = prog(f, ghostAt + i * 1.5, 10) * (1 - Math.min(1, Math.max(0, level - i)));
            if (g <= 0) return null;
            const sw = f >= sweepAt + i * 2 ? prog(f, sweepAt + i * 2, 6) * (1 - prog(f, sweepAt + i * 2 + 6, 18)) : 0;
            return (
              <div
                key={`g${i}`}
                style={{
                  position: "absolute",
                  left: x,
                  top: base - (i + 1) * (h + 4),
                  width: 420,
                  height: h,
                  opacity: g,
                  background: mixCss(alpha(C.text, 0.05), alpha(C.cyan, 0.32), sw),
                  borderLeft: `5px solid ${mixCss(alpha(C.cyan, 0.3), C.cyan, sw)}`,
                }}
              />
            );
          })
        : null}
      {Array.from({ length: shown }).map((_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x + (over && i > n ? Math.sin(f * 2 + i) * 5 : 0),
            top: base - (i + 1) * (h + 4),
            width: 420,
            height: h,
            opacity: Math.min(1, Math.max(0, level - i)),
            background: i > n - 4 ? mixCss(alpha(C.text, 0.12 + 0.02 * (i % 3)), alpha(C.red, 0.6), redT) : alpha(C.text, 0.12 + 0.02 * (i % 3)),
            borderLeft: `5px solid ${i > n - 4 ? mixCss(C.cyan, C.red, redT) : C.cyan}`,
          }}
        />
      ))}
      <div style={{ position: "absolute", left: x, top: base + 10, fontFamily: FONT.head, fontWeight: 700, fontSize: 22, letterSpacing: 5, color: C.muted }}>
        ONE FRAME PER NODE · n FRAMES
      </div>
      {f >= limitAt - 20 ? (
        <div style={{ opacity: prog(f, limitAt - 20, 12) }}>
          <div style={{ position: "absolute", left: x - 30, top: limitY, width: 520, height: 3, background: C.red }} />
          <div
            style={{
              position: "absolute",
              left: x + 440,
              top: limitY - 16,
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: 3,
              color: C.red,
              whiteSpace: "nowrap",
            }}
          >
            ≈ 1000 FRAMES · PYTHON'S DEFAULT LIMIT
          </div>
        </div>
      ) : null}
      <Stamp text="RecursionError" at={limitAt + 14} x={x + 20} y={limitY - 110} size={60} />
    </div>
  );
};

const BigBadge: React.FC<{ at: number; x: number; y: number; label: string; value: string; color: string; until?: number }> = ({
  at,
  x,
  y,
  label,
  value,
  color,
  until,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const out = until !== undefined ? prog(f, until, 12) : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 470,
        padding: "26px 30px",
        boxSizing: "border-box",
        background: alpha(color, 0.08),
        border: `3px solid ${color}`,
        clipPath: cut(20),
        opacity: t * (1 - out),
        scale: String(0.9 + 0.1 * t),
      }}
    >
      <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 8, color: C.muted }}>{label}</div>
      <div style={{ fontFamily: FONT.display, fontSize: 120, lineHeight: 1, color, marginTop: 6 }}>{value}</div>
    </div>
  );
};

export const Cost: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const cmp = prog(f, T.s.d, 16);
  return (
    <>
      <Tower at={T.s.b} limitAt={T.word("c", "Go deeper")} until={T.s.d} ghostAt={T.s.a + 6} sweepAt={T.word("a", "one call per node")} />
      <BigBadge at={T.word("a", "So time")} x={820} y={250} label="TIME" value="O(n)" color={C.mint} until={T.s.d} />
      <BigBadge at={T.word("b", "O(n) extra space")} x={1320} y={250} label="STACK SPACE" value="O(n)" color={C.cyan} until={T.s.d} />
      <KeyLine at={T.s.b + 20} until={T.s.d} x={820} w={970} y={600} size={36} align="left">
        Every frame waits until the call above it returns, so all <b>n</b> frames sit on the stack at once.
      </KeyLine>
      {cmp > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: cmp }}>
          {[
            { x: 170, title: "RECURSIVE", time: "O(n)", space: "O(n)", note: "clearest to write", color: C.cyan },
            { x: 990, title: "ITERATIVE", time: "O(n)", space: "O(1)", note: "same work, constant space", color: C.mint },
          ].map((c, i) => (
            <div
              key={c.title}
              style={{
                position: "absolute",
                left: c.x,
                top: 300 + (1 - prog(f, T.s.d + i * 6, 14)) * 40,
                width: 760,
                height: 420,
                background: C.panel,
                clipPath: cut(24),
                borderTop: `5px solid ${c.color}`,
                padding: 36,
                boxSizing: "border-box",
              }}
            >
              <div style={{ fontFamily: FONT.display, fontSize: 80, color: c.color, lineHeight: 1 }}>{c.title}</div>
              <div style={{ display: "flex", gap: 60, marginTop: 30 }}>
                <div>
                  <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 24, letterSpacing: 6, color: C.muted }}>TIME</div>
                  <div style={{ fontFamily: FONT.display, fontSize: 96, color: C.text, lineHeight: 1 }}>{c.time}</div>
                </div>
                <div>
                  <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 24, letterSpacing: 6, color: C.muted }}>EXTRA SPACE</div>
                  <div style={{ fontFamily: FONT.display, fontSize: 96, color: c.color, lineHeight: 1 }}>{c.space}</div>
                </div>
              </div>
              <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.muted, marginTop: 26 }}>{c.note}</div>
            </div>
          ))}
          <KeyLine at={T.word("d", "That sentence")} y={780} size={40}>
            Interview move: write it recursively, then say <span style={{ color: C.mint }}>“the iterative version is O(1) space.”</span>
          </KeyLine>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 08 · PATTERN CARD + MATCHES + TEASER                                     *
 * ======================================================================= */
export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const end = prog(f, T.s.f, 16);
  return (
    <>
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={T.s.c}
        ruleAts={[T.word("b", "Base"), T.word("b", "Trust"), T.word("b", "Build")]}
      />
      <MatchCards
        ids={script.matches}
        at={T.s.c}
        until={T.s.e}
        tags={{ 50: "STRETCH" }}
        lit={{ 206: T.word("c", "Reverse Linked List"), 21: T.word("c", "Merge Two"), 50: T.word("c", "Pow") }}
      />
      <KeyLine at={T.s.d} until={T.s.e} y={760} size={42}>
        Before any code: write the <span style={{ color: C.cyan }}>promise</span> in one sentence.
      </KeyLine>
      <Teaser code="S01 · E02" title="The Explosion" at={T.s.e} until={T.s.f} />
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
          <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 34, letterSpacing: 12, color: C.muted }}>
            NEXT: DYNAMIC PROGRAMMING STARTS HERE
          </div>
        </div>
      ) : null}
    </>
  );
};

export const EP01_SCENES = {
  open: Open,
  why: Why,
  theater: Theater,
  contract: Contract,
  sum: Sum,
  reverse: Reverse,
  cost: Cost,
  outro: Outro,
};
