import React from "react";
import { AbsoluteFill } from "remotion";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, prog, pulse } from "../lib/anim";
import type { CheckpointDef } from "../lib/timeline";
import { CodeLines } from "./CodeBlock";

/**
 * The in-video CHECKPOINT card. In the OPTIMAL// website the video auto-pauses on this card and an
 * interactive overlay takes over; when the MP4 is watched on its own, viewers pause manually.
 * The answer is NOT shown here — the narration right after the card explains it.
 */
export const CheckpointCard: React.FC<{ def: CheckpointDef; id: string; durationInFrames: number; number: number }> = ({
  def,
  durationInFrames,
  number,
}) => {
  const f = useCurrentFrame();
  const inT = prog(f, 0, 12);
  const outT = prog(f, durationInFrames - 10, 10, EASE_IN_OUT);
  const vis = inT * (1 - outT);
  const pre = def.kind === "prequestion";
  const accent = pre ? C.amber : C.red;
  const longOptions = def.options.some((o) => o.length > 44);
  // tall cards (code + long single-column options) switch to a compact layout so they never reach the HUD
  const compact = !!def.code && longOptions;
  const remain = Math.max(0, 1 - f / Math.max(1, durationInFrames - 10));
  const R = 34;
  const circ = 2 * Math.PI * R;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: alpha("#070C11", 0.8 * vis), backdropFilter: `blur(${6 * vis}px)` }} />
      <div
        style={{
          position: "absolute",
          left: 250,
          top: compact ? 112 : def.code ? 150 : 205,
          width: 1420,
          opacity: vis,
          translate: `0px ${(1 - inT) * 40}px`,
          background: C.panelSolid,
          clipPath: cut(26),
          borderTop: `6px solid ${accent}`,
          boxSizing: "border-box",
          padding: "34px 46px 36px",
          boxShadow: `0 30px 80px rgba(0,0,0,0.5)`,
        }}
      >
        {/* header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 46,
                height: 46,
                background: accent,
                clipPath: cut(10),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
              }}
            >
              <div style={{ width: 8, height: 22, background: C.bg }} />
              <div style={{ width: 8, height: 22, background: C.bg }} />
            </div>
            <span style={{ fontFamily: FONT.display, fontSize: 46, letterSpacing: 2, color: C.text, lineHeight: 1 }}>
              {def.title}
            </span>
            <span
              style={{
                fontFamily: FONT.head,
                fontWeight: 700,
                fontSize: 22,
                letterSpacing: 4,
                color: accent,
                opacity: 0.55 + 0.45 * pulse(f, 30),
              }}
            >
              {pre ? "GUESS FIRST · NO PENALTY" : `CHECKPOINT ${String(number).padStart(2, "0")}`}
            </span>
          </div>
          <div style={{ position: "relative", width: 86, height: 86 }}>
            <svg width={86} height={86} style={{ position: "absolute", left: 0, top: 0, rotate: "-90deg" }}>
              <circle cx={43} cy={43} r={R} stroke={C.line} strokeWidth={6} fill="none" />
              <circle
                cx={43}
                cy={43}
                r={R}
                stroke={accent}
                strokeWidth={6}
                fill="none"
                strokeDasharray={circ}
                strokeDashoffset={circ * (1 - remain)}
              />
            </svg>
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONT.head,
                fontWeight: 700,
                fontSize: 20,
                letterSpacing: 2,
                color: C.text,
              }}
            >
              PAUSE
            </div>
          </div>
        </div>

        {/* prompt */}
        <div
          style={{
            marginTop: 22,
            fontFamily: FONT.body,
            fontWeight: 600,
            fontSize: compact ? 36 : 42,
            lineHeight: 1.25,
            color: C.text,
          }}
        >
          {def.prompt}
        </div>

        {def.code ? (
          <div
            style={{
              marginTop: 20,
              background: C.bgDeep,
              padding: "16px 24px",
              clipPath: cut(14),
              borderLeft: `4px solid ${alpha(accent, 0.8)}`,
            }}
          >
            <CodeLines code={def.code} fontSize={compact ? 24 : 27} />
          </div>
        ) : null}

        {/* options */}
        <div
          style={{
            marginTop: 26,
            display: "grid",
            gridTemplateColumns: longOptions ? "1fr" : "1fr 1fr",
            gap: 14,
          }}
        >
          {def.options.map((o, i) => {
            const t = prog(f, 8 + i * 4, 12);
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  background: alpha(C.text, 0.04),
                  border: `2px solid ${C.line}`,
                  padding: compact ? "9px 16px" : "14px 18px",
                  clipPath: cut(12),
                  opacity: t,
                  translate: `${(1 - t) * 20}px 0px`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT.display,
                    fontSize: 34,
                    lineHeight: 1,
                    width: 44,
                    height: 44,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: accent,
                    border: `2px solid ${accent}`,
                    flexShrink: 0,
                    paddingTop: 4,
                    boxSizing: "border-box",
                  }}
                >
                  {"ABCD"[i]}
                </span>
                <span style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: compact ? 26 : 30, lineHeight: 1.25, color: C.text }}>
                  {o}
                </span>
              </div>
            );
          })}
        </div>
        <div
          style={{
            display: compact ? "none" : "block",
            marginTop: 22,
            fontFamily: FONT.head,
            fontWeight: 600,
            fontSize: 21,
            letterSpacing: 4,
            color: C.muted,
          }}
        >
          PAUSE · LOCK IN YOUR ANSWER · THE EXPLANATION IS RIGHT AFTER THIS CARD
        </div>
      </div>
    </AbsoluteFill>
  );
};
