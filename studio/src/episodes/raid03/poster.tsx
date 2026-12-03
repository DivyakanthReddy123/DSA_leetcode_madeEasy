import React from "react";
import { AbsoluteFill } from "remotion";
import { C, FONT, cut } from "../../theme";
import { alpha } from "../../lib/anim";
import type { EpisodeScript } from "../../lib/timeline";
import { Background, Wordmark } from "../../components/Frame";
import { Chart, TicketCard } from "./market";

/** Poster for BOSS RAID 03: the market is the star — a price line with buys and sells, and the heap of tickets
 *  with an amber undo ticket at the front (script only — no scenes). */
export const MarketPoster: React.FC<{ s: EpisodeScript }> = ({ s }) => {
  const ON = -1000; // everything already on screen (a still renders frame 0)
  return (
    <AbsoluteFill>
      <Background />
      <div style={{ position: "absolute", left: 0, top: 640, width: 1920, height: 16, background: C.red, transform: "skewX(-24deg)", boxShadow: `0 0 50px ${alpha(C.red, 0.6)}`, opacity: 0.9 }} />
      <Chart
        geo={{ x: 1090, y: 170, w: 720, h: 340, lo: 0, hi: 9 }}
        prices={[5, 1, 3, 2, 8, 6]}
        at={ON}
        markers={[
          { day: 1, kind: "buy", at: ON },
          { day: 3, kind: "buy", at: ON },
          { day: 4, kind: "sell", at: ON },
          { day: 5, kind: "sell", at: ON },
        ]}
        cellHl={[
          { day: 1, at: ON, color: C.cyan },
          { day: 3, at: ON, color: C.cyan },
          { day: 4, at: ON, color: C.mint },
          { day: 5, at: ON, color: C.mint },
        ]}
      />
      {/* the heap: undo ticket at the front */}
      <div style={{ position: "absolute", left: 1270, top: 700, width: 520, height: 140, background: alpha(C.bgDeep, 0.75), border: `2px solid ${C.line}`, clipPath: cut(16) }} />
      {[
        { p: 2, kind: "ticket" as const, x: 1292, front: 1 },
        { p: 5, kind: "offer" as const, x: 1420, front: 0 },
        { p: 8, kind: "offer" as const, x: 1548, front: 0 },
      ].map((t) => (
        <div key={t.p} style={{ position: "absolute", left: t.x, top: 718 }}>
          <TicketCard p={t.p} kind={t.kind} w={112} h={104} front={t.front} />
        </div>
      ))}
      <div style={{ position: "absolute", left: 1300, top: 852, fontFamily: FONT.mono, fontWeight: 700, fontSize: 24, color: C.red }}>heap[0]</div>
      <div style={{ position: "absolute", left: 130, top: 110 }}>
        <Wordmark size={64} />
      </div>
      <div style={{ position: "absolute", left: 130, top: 290, fontFamily: FONT.head, fontWeight: 800, fontSize: 48, letterSpacing: 14, color: C.red }}>BOSS {s.code}</div>
      <div style={{ position: "absolute", left: 120, top: 350, whiteSpace: "nowrap", fontFamily: FONT.display, fontSize: 230, lineHeight: 0.92, letterSpacing: 4, color: C.text, textShadow: `0 10px 60px ${alpha(C.bg, 0.95)}` }}>
        {s.title.toUpperCase()}
      </div>
      <div style={{ position: "absolute", left: 130, top: 700, width: 960, fontFamily: FONT.body, fontWeight: 500, fontSize: 40, lineHeight: 1.25, color: C.muted }}>{s.tagline}</div>
      <div style={{ position: "absolute", left: 130, bottom: 110, display: "flex", gap: 20 }}>
        {["BOSS RAID", "CODEFORCES 865D", "RATED 2400", "4 RUNGS"].map((t, i) => (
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
