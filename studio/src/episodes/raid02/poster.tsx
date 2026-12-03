import React from "react";
import { AbsoluteFill } from "remotion";
import { C, FONT, cut } from "../../theme";
import { alpha } from "../../lib/anim";
import type { EpisodeScript } from "../../lib/timeline";
import { Background, Wordmark } from "../../components/Frame";
import { Wheel, wheelValues } from "./odometer";
import N from "./numbers.json";

/** Poster for BOSS RAID 02: the odometer is the star — six wheels just starting the carry from 19,999 to 20,000 —
 *  over rung 4's two tracks after walking K = 254 (script + numbers only — no scenes). */
export const OdometerPoster: React.FC<{ s: EpisodeScript }> = ({ s }) => {
  const vals = wheelValues(19999.28, 6);
  const last = N.r4.steps[N.r4.steps.length - 1] as { free: number[]; tight: number };
  return (
    <AbsoluteFill>
      <Background />
      <div style={{ position: "absolute", left: 0, top: 640, width: 1920, height: 16, background: C.red, transform: "skewX(-24deg)", boxShadow: `0 0 50px ${alpha(C.red, 0.6)}`, opacity: 0.9 }} />
      {/* the odometer */}
      <div style={{ position: "absolute", left: 1066, top: 190, width: 744, height: 296, background: `linear-gradient(160deg, ${C.panel2}, ${C.bgDeep})`, border: `2px solid ${C.line}`, clipPath: cut(26), boxShadow: `0 30px 80px ${alpha("#000", 0.5)}` }} />
      <div style={{ position: "absolute", left: 1094, top: 220, display: "flex", gap: 12 }}>
        {vals.map((v, i) => (
          <Wheel key={i} v={v} w={104} h={236} fontSize={166} color={i >= 1 ? C.text : C.muted} glow={i >= 1 ? 0.3 : 0} />
        ))}
      </div>
      <div style={{ position: "absolute", left: 1094, top: 520, display: "flex", gap: 18, alignItems: "center" }}>
        <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 40, color: C.muted }}>digit sum % D</span>
        <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 40, color: C.amber }}>== 0 ?</span>
      </div>
      <div style={{ position: "absolute", left: 1094, top: 690, display: "flex", gap: 12 }}>
        {[
          { t: "free r0", v: last.free[0], c: C.mint },
          { t: "free r1", v: last.free[1], c: C.mint },
          { t: "free r2", v: last.free[2], c: C.mint },
          { t: "tight r", v: last.tight, c: C.red },
        ].map((b) => (
          <div key={b.t} style={{ width: 168, height: 128, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, background: alpha(b.c, 0.08), border: `2px solid ${alpha(b.c, 0.8)}`, clipPath: cut(12) }}>
            <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 22, color: b.c }}>{b.t}</span>
            <span style={{ fontFamily: FONT.display, fontSize: 64, lineHeight: 1, color: C.text }}>{b.v}</span>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 130, top: 110 }}>
        <Wordmark size={64} />
      </div>
      <div style={{ position: "absolute", left: 130, top: 290, fontFamily: FONT.head, fontWeight: 800, fontSize: 48, letterSpacing: 14, color: C.red }}>BOSS {s.code}</div>
      <div style={{ position: "absolute", left: 120, top: 350, whiteSpace: "nowrap", fontFamily: FONT.display, fontSize: 176, lineHeight: 0.92, letterSpacing: 4, color: C.text, textShadow: `0 10px 60px ${alpha(C.bg, 0.95)}` }}>
        {s.title.toUpperCase()}
      </div>
      <div style={{ position: "absolute", left: 130, top: 700, width: 860, fontFamily: FONT.body, fontWeight: 500, fontSize: 40, lineHeight: 1.25, color: C.muted }}>{s.tagline}</div>
      <div style={{ position: "absolute", left: 130, bottom: 110, display: "flex", gap: 20 }}>
        {["BOSS RAID", "ATCODER EDPC S", "≈1800 EST.", "4 RUNGS"].map((t, i) => (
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
