import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { MatchCards, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Wordmark } from "../../components/Frame";
import { makeCue } from "./cues";
import { Caps, win } from "./kit";

/* A tiny two-path picture for the teaser: different decisions, same (i, sum) state → same subtree twice. */
const Node: React.FC<{ x: number; y: number; text: string; o: number; color?: string; w?: number }> = ({ x, y, text, o, color, w = 120 }) =>
  o <= 0 ? null : (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: y - 26,
        width: w,
        height: 52,
        opacity: o,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT.mono,
        fontSize: 26,
        color: C.text,
        background: color ? alpha(color, 0.14) : C.panelSolid,
        border: `3px solid ${color ?? alpha(C.text, 0.6)}`,
        clipPath: cut(9),
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );

const SameState: React.FC<{ f: number; at: number; twiceAt: number; fixAt: number; outAt: number }> = ({ f, at, twiceAt, fixAt, outAt }) => {
  const o = win(f, at, outAt, 12, 12);
  if (o <= 0) return null;
  const s = (k: number) => prog(f, at + k * 8, 10);
  const A = [
    { x: 960, y: 300, t: "[]" },
    { x: 760, y: 410, t: "[1]", e: "+1" },
    { x: 640, y: 520, t: "[1,2]", e: "+2" },
    { x: 640, y: 630, t: "[1,2]", e: "skip 3" },
  ];
  const B = [
    { x: 960, y: 300, t: "[]" },
    { x: 1160, y: 410, t: "[]", e: "skip 1" },
    { x: 1280, y: 520, t: "[]", e: "skip 2" },
    { x: 1280, y: 630, t: "[3]", e: "+3" },
  ];
  const twice = prog(f, twiceAt, 12);
  const fix = prog(f, fixAt, 14);
  const tri = (cx: number, y: number, op: number, col: string, dashed = false) => (
    <g opacity={op}>
      <path d={`M ${cx} ${y} L ${cx - 90} ${y + 120} L ${cx + 90} ${y + 120} Z`} fill={alpha(col, 0.1)} stroke={col} strokeWidth={3} strokeDasharray={dashed ? "8 8" : undefined} />
      <text x={cx} y={y + 106} textAnchor="middle" fill={col} fontFamily={FONT.head} fontWeight={800} fontSize={21} letterSpacing={1.5}>
        DECIDE 4 …
      </text>
    </g>
  );
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {[A, B].map((P, pi) =>
          P.slice(1).map((n, k) => {
            const p = P[k];
            const t = s(k + 1 + pi * 0.5);
            return (
              <g key={`${pi}${k}`} opacity={t}>
                <line x1={p.x} y1={p.y + 26} x2={n.x} y2={n.y - 26} stroke={alpha(C.text, 0.45)} strokeWidth={3} />
                <text
                  x={(p.x + n.x) / 2 + (n.x < p.x ? -14 : n.x > p.x ? 14 : 14)}
                  y={(p.y + n.y) / 2 + 6}
                  textAnchor={n.x < p.x ? "end" : "start"}
                  fill={n.e?.startsWith("skip") ? C.muted : C.amber}
                  fontFamily={FONT.head}
                  fontWeight={700}
                  fontSize={24}
                  letterSpacing={1.5}
                >
                  {n.e}
                </text>
              </g>
            );
          }),
        )}
        {tri(640, 668, twice, C.amber)}
        {tri(1280, 668, twice * (1 - 0.7 * fix), fix > 0.5 ? C.dim : C.amber, fix > 0.5)}
        {fix > 0 ? (
          <g opacity={fix}>
            <path d="M 1190 744 C 1060 846, 860 846, 742 750" fill="none" stroke={C.amber} strokeWidth={4} strokeDasharray="10 8" />
            <path d="M 734 742 L 760 748 L 744 768 Z" fill={C.amber} />
            <text x={966} y={866} textAnchor="middle" fill={C.amber} fontFamily={FONT.head} fontWeight={800} fontSize={24} letterSpacing={3}>
              CACHE HIT
            </text>
          </g>
        ) : null}
      </svg>
      {A.map((n, k) => (
        <Node key={`a${k}`} x={n.x} y={n.y} text={n.t} o={s(k)} color={k === 3 ? C.amber : undefined} />
      ))}
      {B.slice(1).map((n, k) => (
        <Node key={`b${k}`} x={n.x} y={n.y} text={n.t} o={s(k + 1.5)} color={k === 2 ? C.amber : undefined} />
      ))}
      <Caps x={0} w={1920} align="center" y={612} size={28} color={C.amber} o={s(4)} ls={4}>
        SAME STATE: i = 3, sum = 3
      </Caps>
      <Caps x={0} w={1920} align="center" y={650} size={22} color={C.muted} o={s(4.5)} ls={3}>
        (WHEN ONLY THE RUNNING SUM MATTERS)
      </Caps>
      <Caps x={0} w={1920} align="center" y={900} size={30} color={fix > 0.5 ? C.amber : C.red} o={twice} ls={5}>
        {fix > 0.5 ? "SOLVE IT ONCE · CACHE IT · REUSE IT" : "THE SAME WORK, TWICE"}
      </Caps>
    </div>
  );
};

export const OutroScene: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const cue = makeCue(T, "outro");
  const f = T.frame;
  const sigAt = [cue("b", "all,"), cue("b", "every,"), cue("b", "generate,"), cue("b", "list all possible")];
  const sigWords = ["ALL", "EVERY", "GENERATE", "LIST ALL"];
  const teaseAt = cue("d", "We're going full dynamic programming");
  const end = prog(f, T.e.d + 8, 16);
  return (
    <>
      <PatternCardView
        // same text; the last separator gets an em space so the long name breaks cleanly onto two lines
        card={{ ...script.patternCard, name: script.patternCard.name.replace(/ · (?=[^·]*$)/, " ·" + String.fromCharCode(0x2003)) }}
        at={T.s.a}
        until={T.s.b - 4}
        ruleAts={[T.s.a + 8, cue("a", "Choose."), cue("a", "Save a copy at the leaves"), cue("a", "Prune early")]}
      />

      {/* signals */}
      {f >= T.s.b ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: win(f, T.s.b + 4, T.s.c, 10, 10) }}>
          <Caps x={0} w={1920} align="center" y={300} size={32} color={C.muted} ls={12}>
            SIGNALS · THE PROBLEM SAYS
          </Caps>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 380, display: "flex", justifyContent: "center", gap: 36 }}>
            {sigWords.map((w, k) => {
              const t = prog(f, sigAt[k] - 2, 10);
              return (
                <div key={w} style={{ opacity: t, translate: `0px ${(1 - t) * 30}px`, scale: String(1.3 - 0.3 * t) }}>
                  <Chip text={w} color={C.red} fill={1 - prog(f, sigAt[k] + 24, 10)} size={58} />
                </div>
              );
            })}
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: 1920,
              top: 560,
              textAlign: "center",
              opacity: prog(f, cue("b", "That's your cue for backtracking"), 12),
            }}
          >
            <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 30, letterSpacing: 8, color: C.muted }}>
              … COMBINATIONS · PERMUTATIONS · SUBSETS · BOARDS
            </div>
            <div
              style={{
                marginTop: 18,
                fontFamily: FONT.display,
                fontSize: 110,
                lineHeight: 1,
                letterSpacing: 6,
                color: C.text,
                textShadow: `0 0 ${20 + 20 * pulse(f, 30)}px ${alpha(C.red, 0.45)}`,
              }}
            >
              → <span style={{ color: C.red }}>BACKTRACK</span>
            </div>
          </div>
        </div>
      ) : null}

      <MatchCards
        ids={script.matches}
        at={T.s.c}
        until={T.s.d}
        tags={{ 79: "STRETCH" }}
        lit={{
          78: cue("c", "Subsets"),
          46: cue("c", "Permutations"),
          17: cue("c", "Letter Combinations"),
          39: cue("c", "Combination Sum"),
          79: cue("c", "Word Search"),
        }}
      />

      {/* teaser lead-in: two paths, one situation */}
      <div style={{ position: "absolute", left: 130, top: 236, opacity: win(f, T.s.d + 2, teaseAt - 8, 10, 10) }}>
        <Chip text="NEXT EPISODE" color={C.red} size={24} />
      </div>
      <SameState
        f={f}
        at={cue("d", "What if two different paths")}
        twiceAt={cue("d", "Then we're doing the same work twice")}
        fixAt={cue("d", "and you already know the fix")}
        outAt={teaseAt - 8}
      />
      <Teaser code="S01 · E04" title="The DP Recipe" at={teaseAt} until={T.e.d + 2} />
      {f >= teaseAt ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 1920,
            top: 640,
            display: "flex",
            justifyContent: "center",
            gap: 14,
            opacity: win(f, cue("d", "five-step recipe"), T.e.d + 2, 10, 12),
          }}
        >
          {[1, 2, 3, 4, 5].map((k) => (
            <div
              key={k}
              style={{
                width: 54,
                height: 54,
                boxSizing: "border-box",
                border: `3px solid ${C.amber}`,
                background: alpha(C.amber, 0.12),
                clipPath: cut(8),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: 4,
                fontFamily: FONT.display,
                fontSize: 34,
                color: C.amber,
                opacity: prog(f, cue("d", "five-step recipe") + k * 4, 8),
              }}
            >
              {k}
            </div>
          ))}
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
          <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT: THE DP RECIPE</div>
        </div>
      ) : null}
    </>
  );
};
