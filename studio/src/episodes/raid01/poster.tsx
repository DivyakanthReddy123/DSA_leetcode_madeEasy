import React from "react";
import { AbsoluteFill } from "remotion";
import { C, FONT, cut } from "../../theme";
import { alpha } from "../../lib/anim";
import type { EpisodeScript } from "../../lib/timeline";
import { Background, Wordmark } from "../../components/Frame";

/** Poster for a BOSS RAID build-up video: the fence itself is the star (script only — no scenes). */
export const RaidPoster: React.FC<{ s: EpisodeScript }> = ({ s }) => {
  const H = [3, 5, 1, 4, 4, 1, 2, 6, 2, 3];
  const pw = 74;
  const u = 62;
  const x0 = 1080;
  const base = 900;
  return (
    <AbsoluteFill>
      <Background />
      <div style={{ position: "absolute", left: 0, top: 640, width: 1920, height: 16, background: C.red, transform: "skewX(-24deg)", boxShadow: `0 0 50px ${alpha(C.red, 0.6)}`, opacity: 0.9 }} />
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {H.map((h, i) =>
          Array.from({ length: h }).map((_, r) => (
            <g key={`${i}-${r}`}>
              <rect x={x0 + i * pw + 1} y={base - (r + 1) * u} width={pw - 2} height={u} fill={C.bgLift} />
              <rect x={x0 + i * pw + 1} y={base - (r + 1) * u} width={pw - 2} height={u} fill={alpha(C.text, 0.06)} stroke={alpha(C.text, 0.14)} strokeWidth={1} />
            </g>
          )),
        )}
        {/* the bottom band, one vertical stroke, a wall */}
        <rect x={x0} y={base - u + 5} width={H.length * pw} height={u - 10} fill={alpha(C.red, 0.88)} />
        <rect x={x0 + 7 * pw + 6} y={base - 6 * u} width={pw - 12} height={5 * u - 4} fill={alpha(C.red, 0.88)} />
        <rect x={x0 + 1 * pw + 6} y={base - 5 * u} width={pw - 12} height={4 * u - 4} fill={alpha(C.red, 0.88)} />
        {[2, 5].map((p) => (
          <rect key={p} x={x0 + p * pw - 2} y={base - u - 2} width={pw + 4} height={u + 4} fill="none" stroke={C.mint} strokeWidth={4} />
        ))}
        <line x1={x0 - 40} x2={x0 + H.length * pw + 40} y1={base + 2} y2={base + 2} stroke={C.line} strokeWidth={4} />
      </svg>
      <div style={{ position: "absolute", left: 130, top: 110 }}>
        <Wordmark size={64} />
      </div>
      <div style={{ position: "absolute", left: 130, top: 290, fontFamily: FONT.head, fontWeight: 800, fontSize: 48, letterSpacing: 14, color: C.red }}>BOSS {s.code}</div>
      <div style={{ position: "absolute", left: 120, top: 350, whiteSpace: "nowrap", fontFamily: FONT.display, fontSize: 230, lineHeight: 0.92, letterSpacing: 4, color: C.text, textShadow: `0 10px 60px ${alpha(C.bg, 0.95)}` }}>
        {s.title.toUpperCase()}
      </div>
      <div style={{ position: "absolute", left: 130, top: 700, width: 900, fontFamily: FONT.body, fontWeight: 500, fontSize: 40, lineHeight: 1.25, color: C.muted }}>{s.tagline}</div>
      <div style={{ position: "absolute", left: 130, bottom: 110, display: "flex", gap: 20 }}>
        {["BOSS RAID", "CODEFORCES 448C", "RATED 1900", "5 RUNGS"].map((t, i) => (
          <div
            key={t}
            style={{
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 34,
              letterSpacing: 6,
              padding: "14px 22px 10px",
              color: i === 0 ? C.bg : C.text,
              background: i === 0 ? C.red : alpha(C.text, 0.06),
              border: `2px solid ${i === 0 ? C.red : C.line}`,
              clipPath: cut(12),
              whiteSpace: "nowrap",
            }}
          >
            {t}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
