import React from "react";
import { AbsoluteFill } from "remotion";
import { C, FONT, cut } from "../theme";
import { alpha } from "../lib/anim";
import type { EpisodeScript } from "../lib/timeline";
import { Background, Wordmark } from "./Frame";

/** Thumbnail / poster frame for the website's episode cards (needs only the script, not the scenes). */
export const PosterView: React.FC<{ s: EpisodeScript }> = ({ s }) => {
  const n = s.id.replace("ep0", "");
  return (
    <AbsoluteFill>
      <Background />
      <div
        style={{
          position: "absolute",
          right: -40,
          top: -120,
          fontFamily: FONT.display,
          fontSize: 1100,
          lineHeight: 1,
          color: "transparent",
          WebkitTextStroke: `3px ${alpha(C.red, 0.22)}`,
        }}
      >
        {n}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 600,
          width: 1920,
          height: 18,
          background: C.red,
          transform: "skewX(-24deg)",
          boxShadow: `0 0 50px ${alpha(C.red, 0.6)}`,
        }}
      />
      <div style={{ position: "absolute", left: 130, top: 110 }}>
        <Wordmark size={64} />
      </div>
      <div style={{ position: "absolute", left: 130, top: 300, fontFamily: FONT.head, fontWeight: 800, fontSize: 48, letterSpacing: 14, color: C.red }}>
        {s.code}
      </div>
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 360,
          width: 1700,
          whiteSpace: "nowrap",
          fontFamily: FONT.display,
          fontSize: Math.min(230, Math.floor(1660 / (s.title.length * 0.43))),
          lineHeight: 0.92,
          letterSpacing: 4,
          color: C.text,
          textShadow: `0 10px 60px ${alpha(C.bg, 0.95)}`,
        }}
      >
        {s.title.toUpperCase()}
      </div>
      <div style={{ position: "absolute", left: 130, top: 700, width: 1300, fontFamily: FONT.body, fontWeight: 500, fontSize: 46, lineHeight: 1.25, color: C.muted }}>
        {s.tagline}
      </div>
      <div style={{ position: "absolute", left: 130, bottom: 110, display: "flex", gap: 20 }}>
        {[`LEVEL ${s.level}`, s.topic.toUpperCase(), `${s.ratingBand[0]}–${s.ratingBand[1]}`].map((t, i) => (
          <div
            key={t}
            style={{
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: 36,
              letterSpacing: 6,
              padding: "14px 22px 10px",
              color: i === 0 ? C.bg : C.text,
              background: i === 0 ? C.red : alpha(C.text, 0.06),
              border: `2px solid ${i === 0 ? C.red : C.line}`,
              clipPath: cut(12),
            }}
          >
            {t}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
