import React from "react";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, countUp, EASE_IN_OUT, EASE_OUT, fmtInt, frameSeed, mixCss, prog, pulse, rand } from "../lib/anim";
import { PROBLEMS, TIERS } from "../lib/problems";
import type { PatternCardDef } from "../lib/timeline";
import { CodeLines } from "./CodeBlock";
import { Wordmark } from "./Frame";

/* ===================================================================== *
 *  EpisodeTitle — the cold-open title slam                               *
 * ===================================================================== */
export const EpisodeTitle: React.FC<{ code: string; title: string; tagline?: string; at: number; until: number }> = ({
  code,
  title,
  tagline,
  at,
  until,
}) => {
  const f = useCurrentFrame();
  if (f < at || f > until + 16) return null;
  const slash = prog(f, at, 12, EASE_IN_OUT);
  const t1 = prog(f, at + 6, 16);
  const t2 = prog(f, at + 14, 16);
  const out = prog(f, until, 14, EASE_IN_OUT);
  const words = title.toUpperCase().split(" ");
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - out }}>
      {/* big red slash */}
      <div
        style={{
          position: "absolute",
          left: 960 - 900,
          top: 520,
          width: 1800 * slash,
          height: 14,
          background: C.red,
          transform: "skewX(-24deg)",
          boxShadow: `0 0 40px ${alpha(C.red, 0.6)}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: 290,
          textAlign: "center",
          fontFamily: FONT.head,
          fontWeight: 700,
          fontSize: 34,
          letterSpacing: 14,
          color: C.red,
          opacity: t1,
          translate: `0px ${(1 - t1) * -20}px`,
        }}
      >
        {code}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: 330,
          textAlign: "center",
          fontFamily: FONT.display,
          fontSize: words.join(" ").length > 18 ? 170 : 200,
          lineHeight: 1,
          letterSpacing: 4,
          color: C.text,
          textShadow: `0 10px 60px ${alpha(C.bg, 0.9)}`,
        }}
      >
        {words.map((w, i) => {
          const tw = prog(f, at + 8 + i * 4, 14);
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                marginRight: 34,
                opacity: tw,
                translate: `0px ${(1 - tw) * 60}px`,
                clipPath: `inset(0 0 ${(1 - tw) * 100}% 0)`,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
      {tagline ? (
        <div
          style={{
            position: "absolute",
            left: 260,
            width: 1400,
            top: 580,
            textAlign: "center",
            fontFamily: FONT.body,
            fontWeight: 500,
            fontSize: 40,
            lineHeight: 1.3,
            color: C.muted,
            opacity: t2,
          }}
        >
          {tagline}
        </div>
      ) : null}
    </div>
  );
};

/* ===================================================================== *
 *  Counter — big animated number (optionally glitchy)                    *
 * ===================================================================== */
export const Counter: React.FC<{
  x: number;
  y: number;
  w?: number;
  at: number;
  dur: number;
  from: number;
  to: number;
  fontSize?: number;
  color?: string;
  label?: string;
  glitch?: boolean;
  align?: "left" | "center" | "right";
  until?: number;
}> = ({ x, y, w = 900, at, dur, from, to, fontSize = 150, color = C.text, label, glitch = false, align = "center", until }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const v = countUp(f, at, dur, from, to);
  const t = prog(f, at, 10);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  const settling = f < at + dur;
  const jitter = glitch && settling ? (rand(frameSeed(f)) - 0.5) * 10 : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, opacity: t * (1 - out) }}>
      <div
        style={{
          fontFamily: FONT.display,
          fontSize,
          lineHeight: 1,
          letterSpacing: 3,
          color,
          translate: `${jitter}px 0px`,
          textShadow: glitch && settling ? `${-jitter}px 0 ${alpha(C.cyan, 0.6)}, ${jitter}px 0 ${alpha(C.red, 0.6)}` : `0 0 40px ${alpha(color, 0.25)}`,
        }}
      >
        {fmtInt(v)}
      </div>
      {label ? (
        <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 28, letterSpacing: 6, color: C.muted, marginTop: 8 }}>
          {label}
        </div>
      ) : null}
    </div>
  );
};

/* ===================================================================== *
 *  PatternCardView — the end-of-episode "pattern card"                   *
 * ===================================================================== */
export const PatternCardView: React.FC<{ card: PatternCardDef; at: number; ruleAts?: number[]; until?: number }> = ({
  card,
  at,
  ruleAts = [],
  until,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 16);
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  const shine = ((f - at) % 150) / 150;
  return (
    <div
      style={{
        position: "absolute",
        left: 150,
        top: 250,
        width: 1620,
        height: 690,
        opacity: t * (1 - out),
        translate: `0px ${(1 - t) * 40}px`,
        scale: String(0.96 + 0.04 * t),
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `linear-gradient(135deg, ${C.panel2} 0%, ${C.panelSolid} 60%, ${C.bgDeep} 100%)`,
          clipPath: cut(34),
          border: `2px solid ${alpha(C.red, 0.5)}`,
        }}
      />
      {/* shine sweep */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: -400 + 2400 * shine,
          width: 180,
          height: 690,
          background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.05)}, transparent)`,
          transform: "skewX(-20deg)",
        }}
      />
      <div style={{ position: "absolute", left: 50, top: 40, display: "flex", alignItems: "center", gap: 18 }}>
        <span
          style={{
            fontFamily: FONT.head,
            fontWeight: 800,
            fontSize: 22,
            letterSpacing: 6,
            color: C.bg,
            background: C.red,
            padding: "8px 14px 6px",
            clipPath: cut(8),
          }}
        >
          PATTERN CARD
        </span>
        <Wordmark size={30} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 100,
          width: 640,
          fontFamily: FONT.display,
          // at most two lines inside the left column, never under the template panel
          fontSize: Math.min(76, Math.floor((640 * 2) / (Math.max(1, card.name.length) * 0.44))),
          lineHeight: 0.95,
          letterSpacing: 1.5,
          color: C.text,
        }}
      >
        {card.name}
      </div>
      <div style={{ position: "absolute", left: 50, top: Math.max(290, 100 + Math.ceil((card.name.length * 0.5 * Math.min(76, Math.floor((640 * 2) / (Math.max(1, card.name.length) * 0.44)))) / 640) * 74 + 40), width: 640, display: "flex", flexDirection: "column", gap: 18 }}>
        {card.rules.map((r, i) => {
          const ra = ruleAts[i];
          const lt = ra !== undefined ? prog(f, ra, 10) : 0; // rule lights up over 10 frames
          const tr = prog(f, at + 8 + i * 5, 12);
          const [head, ...rest] = r.split(" — ");
          return (
            <div
              key={i}
              style={{
                display: "flex",
                gap: 16,
                alignItems: "flex-start",
                opacity: tr,
                translate: `${(1 - tr) * 20}px 0px`,
              }}
            >
              <div
                style={{
                  width: 14,
                  height: 14,
                  marginTop: 12,
                  rotate: "45deg",
                  scale: String(1 + 0.35 * Math.sin(Math.PI * lt)),
                  background: mixCss(alpha(C.text, 0.35), C.red, lt),
                  boxShadow: lt > 0 ? `0 0 12px ${alpha(C.red, lt)}` : undefined,
                  flexShrink: 0,
                }}
              />
              <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, lineHeight: 1.3, color: mixCss(C.muted, C.text, lt) }}>
                {rest.length ? (
                  <>
                    <span style={{ fontFamily: FONT.head, fontWeight: 800, letterSpacing: 2, color: mixCss(C.text, C.red, lt) }}>{head}</span>
                    {" — " + rest.join(" — ")}
                  </>
                ) : (
                  r
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          left: 720,
          top: 100,
          width: 860,
          background: alpha("#081017", 0.9),
          padding: "26px 28px",
          clipPath: cut(18),
          borderLeft: `4px solid ${C.red}`,
        }}
      >
        <div style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 20, letterSpacing: 5, color: C.muted, marginBottom: 12 }}>
          TEMPLATE · PYTHON
        </div>
        <CodeLines
          code={card.template}
          fontSize={Math.max(17, Math.min(26, Math.floor(800 / (0.6 * Math.max(...card.template.split("\n").map((l) => l.length))))))}
        />
      </div>
    </div>
  );
};

/* ===================================================================== *
 *  MatchCards — "your ranked matches are queued"                         *
 * ===================================================================== */
const tierOf = (r: number) => [...TIERS].reverse().find((t) => r >= t.min) ?? TIERS[0];

export const MatchCards: React.FC<{
  ids: number[];
  at: number;
  until?: number;
  tags?: Record<number, string>;
  lit?: Record<number, number>;
  y?: number;
}> = ({ ids, at, until, tags = {}, lit = {}, y = 300 }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  const n = ids.length;
  const cardW = n <= 3 ? 470 : n === 4 ? 380 : n === 5 ? 310 : 260;
  const gap = 26;
  const total = n * cardW + (n - 1) * gap;
  const x0 = 960 - total / 2;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - out }}>
      <div
        style={{
          position: "absolute",
          left: x0,
          top: y - 70,
          whiteSpace: "nowrap",
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 28,
          letterSpacing: 8,
          color: C.text,
          opacity: prog(f, at, 10),
        }}
      >
        RANKED MATCHES <span style={{ color: C.red }}>// QUEUED</span>
      </div>
      {ids.map((id, i) => {
        const p = PROBLEMS[id];
        if (!p) return null;
        const t = prog(f, at + 6 + i * 5, 14);
        const tier = tierOf(p.rating);
        const litT = lit[id] !== undefined ? prog(f, lit[id], 10) : 0;
        const tag = tags[id];
        const diffColor = p.difficulty === "Easy" ? C.mint : p.difficulty === "Medium" ? C.amber : C.red;
        return (
          <div
            key={id}
            style={{
              position: "absolute",
              left: x0 + i * (cardW + gap),
              top: y,
              width: cardW,
              height: 400,
              opacity: t,
              translate: `0px ${(1 - t) * 50}px`,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: `linear-gradient(180deg, ${C.panel2}, ${C.panelSolid})`,
                clipPath: cut(22),
                border: `2px solid ${mixCss(C.line, C.red, litT)}`,
                boxShadow: litT > 0 ? `0 0 ${30 * litT}px ${alpha(C.red, 0.35 * litT)}` : undefined,
              }}
            />
            {/* slow staggered sheen so the queued cards never sit frozen while the outro narration runs */}
            {(() => {
              const cyc = f - at - 30 - i * 24;
              const s = cyc > 0 ? (cyc % 150) / 60 : -1;
              return s >= 0 && s <= 1 ? (
                <div style={{ position: "absolute", inset: 0, clipPath: cut(22), overflow: "hidden" }}>
                  <div
                    style={{
                      position: "absolute",
                      top: -40,
                      left: -260 + (cardW + 420) * EASE_IN_OUT(s),
                      width: 140,
                      height: 480,
                      background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.07)}, transparent)`,
                      transform: "skewX(-20deg)",
                    }}
                  />
                </div>
              ) : null;
            })()}
            <div style={{ position: "absolute", left: 0, top: 0, width: cardW, height: 6, background: tier.color }} />
            <div style={{ position: "absolute", left: 26, top: 30, fontFamily: FONT.display, fontSize: 64, color: C.text, lineHeight: 1 }}>
              #{id}
            </div>
            {tag ? (
              <div
                style={{
                  position: "absolute",
                  right: 22,
                  top: 34,
                  fontFamily: FONT.head,
                  fontWeight: 800,
                  fontSize: 18,
                  letterSpacing: 3,
                  color: C.bg,
                  background: tag === "STRETCH" ? C.red : C.cyan,
                  padding: "6px 10px 4px",
                  clipPath: cut(6),
                }}
              >
                {tag}
              </div>
            ) : null}
            <div
              style={{
                position: "absolute",
                left: 26,
                right: 22,
                top: 112,
                fontFamily: FONT.head,
                fontWeight: 700,
                fontSize: cardW < 300 ? 30 : 36,
                lineHeight: 1.08,
                color: C.text,
              }}
            >
              {p.title}
            </div>
            <div style={{ position: "absolute", left: 26, bottom: 96, fontFamily: FONT.head, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: diffColor }}>
              {p.difficulty.toUpperCase()}
            </div>
            <div style={{ position: "absolute", left: 26, bottom: 36, display: "flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 46, color: tier.color, lineHeight: 1 }}>{p.rating}</span>
              <span style={{ fontFamily: FONT.head, fontWeight: 600, fontSize: 18, letterSpacing: 3, color: C.muted }}>EST. RATING</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ===================================================================== *
 *  Teaser — "next episode" lock-on                                       *
 * ===================================================================== */
export const Teaser: React.FC<{ code: string; title: string; at: number; until?: number }> = ({ code, title, at, until }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 16);
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  const ring = prog(f, at, 30, EASE_OUT);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: t * (1 - out) }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {[0, 1, 2].map((k) => (
          <circle
            key={k}
            cx={960}
            cy={560}
            r={350 + k * 70 + (1 - ring) * 260}
            fill="none"
            stroke={k === 0 ? C.red : alpha(C.text, 0.12)}
            strokeWidth={k === 0 ? 4 : 2}
            strokeDasharray={k === 1 ? "8 14" : undefined}
            // the dashed ring turns slowly (lock-on radar), the red ring breathes
            transform={k === 1 ? `rotate(${(f - at) * 0.3} 960 560)` : undefined}
            opacity={(1 - k * 0.25) * (k === 0 ? 0.8 + 0.2 * pulse(f, 70) : 1)}
          />
        ))}
        <line x1={960 - 560} y1={560} x2={960 - 370} y2={560} stroke={C.red} strokeWidth={3} />
        <line x1={960 + 370} y1={560} x2={960 + 560} y2={560} stroke={C.red} strokeWidth={3} />
        <line x1={960} y1={170} x2={960} y2={230} stroke={C.red} strokeWidth={3} />
        <line x1={960} y1={890} x2={960} y2={950} stroke={C.red} strokeWidth={3} />
      </svg>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: 440,
          textAlign: "center",
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 30,
          letterSpacing: 12,
          color: C.red,
          opacity: 0.6 + 0.4 * pulse(f, 26),
        }}
      >
        NEXT · {code}
      </div>
      {(() => {
        // fit inside the inner ring (~640 px): one line if it stays big enough, otherwise two lines
        const T = title.toUpperCase();
        const one = Math.min(120, Math.floor(640 / (T.length * 0.42)));
        let lines = [T];
        let size = one;
        if (one < 80) {
          const parts = T.split(" · ");
          if (parts.length > 1) lines = [parts.slice(0, -1).join(" · "), parts[parts.length - 1]];
          else {
            const mid = T.length / 2;
            let cut = T.indexOf(" ");
            for (let i = 0; i < T.length; i++) if (T[i] === " " && Math.abs(i - mid) < Math.abs(cut - mid)) cut = i;
            lines = [T.slice(0, cut), T.slice(cut + 1)];
          }
          size = Math.min(110, Math.floor(640 / (Math.max(...lines.map((l) => l.length)) * 0.42)));
        }
        const blockH = size * lines.length;
        return (
          <div
            style={{
              position: "absolute",
              left: 0,
              width: 1920,
              top: 560 + 22 - blockH / 2,
              textAlign: "center",
              fontFamily: FONT.display,
              fontSize: size,
              letterSpacing: 4,
              color: C.text,
              lineHeight: 1,
              whiteSpace: "nowrap",
            }}
          >
            {lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        );
      })()}
    </div>
  );
};

/* ===================================================================== *
 *  RankLadder — the complexity-class rank tiers, used in finales         *
 * ===================================================================== */
export const RankLadder: React.FC<{ at: number; y?: number }> = ({ at, y = 640 }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const w = 190;
  const gap = 14;
  const total = TIERS.length * w + (TIERS.length - 1) * gap;
  const x0 = 960 - total / 2;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }}>
      {TIERS.map((t, i) => {
        const tt = prog(f, at + i * 5, 14);
        return (
          <div
            key={t.name}
            style={{
              position: "absolute",
              left: x0 + i * (w + gap),
              top: y - i * 18,
              width: w,
              height: 150 + i * 18,
              opacity: tt,
              translate: `0px ${(1 - tt) * 40}px`,
              background: alpha(t.color, 0.12),
              border: `2px solid ${t.color}`,
              clipPath: cut(16),
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <span style={{ fontFamily: FONT.display, fontSize: 44, color: t.color, lineHeight: 1 }}>
              {t.name.includes("ⁿ") ? (
                <>
                  O(2<span style={{ fontSize: "0.62em", verticalAlign: "0.7em" }}>N</span>)
                </>
              ) : (
                t.name
              )}
            </span>
            <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 16, letterSpacing: 3, color: C.muted }}>{t.word}</span>
            <span style={{ fontFamily: FONT.head, fontWeight: 600, fontSize: 16, letterSpacing: 2, color: C.dim }}>{t.min}+</span>
          </div>
        );
      })}
    </div>
  );
};

/** Simple caption-style line of large text (key idea). */
export const KeyLine: React.FC<{ at: number; until?: number; x?: number; y: number; w?: number; size?: number; color?: string; children: React.ReactNode; align?: "left" | "center" }> = ({
  at,
  until,
  x = 160,
  y,
  w = 1600,
  size = 52,
  color = C.text,
  children,
  align = "center",
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = prog(f, at, 14);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        textAlign: align,
        fontFamily: FONT.body,
        fontWeight: 600,
        fontSize: size,
        lineHeight: 1.25,
        color,
        opacity: t * (1 - out),
        translate: `0px ${(1 - t) * 20}px`,
      }}
    >
      {children}
    </div>
  );
};
