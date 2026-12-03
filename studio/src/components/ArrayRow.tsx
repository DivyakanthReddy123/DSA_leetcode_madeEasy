import React from "react";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, mixCss, prog, pulse } from "../lib/anim";

/**
 * A row of cells (arrays, DP tables, jump-game tiles …).
 *  - values: final contents; a cell shows its value from fillAt[i] onward (or from appearAt if not listed
 *    and fillAt is omitted entirely).
 *  - hl: coloured cell highlights over time windows.
 *  - arcs: dependency arrows (curved, above or below the row) — "dp[i] comes from dp[i-2]".
 */
export const ArrayRow: React.FC<{
  x: number;
  y: number;
  values: (string | number | null)[];
  cellW?: number;
  cellH?: number;
  gap?: number;
  fontSize?: number;
  fillAt?: Record<number, number>;
  empty?: string;
  label?: string;
  indices?: boolean;
  indexLabels?: string[];
  hl?: { at: number; until?: number; cells: number[]; color: string; pulse?: boolean }[];
  arcs?: { at: number; until?: number; from: number; to: number; color?: string; label?: string; below?: boolean }[];
  appearAt?: number;
  disappearAt?: number;
  textColor?: (i: number) => string | undefined;
}> = ({
  x,
  y,
  values,
  cellW = 112,
  cellH = 112,
  gap = 12,
  fontSize = 56,
  fillAt,
  empty = "",
  label,
  indices = true,
  indexLabels,
  hl = [],
  arcs = [],
  appearAt = 0,
  disappearAt,
  textColor,
}) => {
  const f = useCurrentFrame();
  const inT = prog(f, appearAt, 14);
  const outT = disappearAt !== undefined ? prog(f, disappearAt, 12, EASE_IN_OUT) : 0;
  if (inT <= 0) return null;
  const cx = (i: number) => x + i * (cellW + gap) + cellW / 2;
  const activeHl = (i: number) => {
    let res: { color: string; t: number; pulse?: boolean } | undefined;
    for (const h of hl) {
      if (!h.cells.includes(i) || f < h.at) continue;
      const t = prog(f, h.at, 8) * (h.until !== undefined ? 1 - prog(f, h.until, 8, EASE_IN_OUT) : 1);
      // a later highlight blends over the one underneath (no colour jump when one hands over to the next)
      if (t > 0) res = res ? { color: mixCss(res.color, h.color, t), t: Math.max(res.t, t), pulse: h.pulse || res.pulse } : { color: h.color, t, pulse: h.pulse };
    }
    return res;
  };
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: inT * (1 - outT), pointerEvents: "none" }}>
      {label ? (
        <div
          style={{
            position: "absolute",
            left: x - 20 - 160,
            width: 160,
            top: y + cellH / 2 - 26,
            textAlign: "right",
            fontFamily: FONT.mono,
            fontWeight: 700,
            fontSize: 38,
            color: C.muted,
          }}
        >
          {label}
        </div>
      ) : null}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {arcs.map((a, k) => {
          if (f < a.at) return null;
          const t = prog(f, a.at, 14);
          const tout = a.until !== undefined ? prog(f, a.until, 10, EASE_IN_OUT) : 0;
          if (tout >= 1) return null;
          const x1 = cx(a.from);
          const x2 = cx(a.to);
          const below = !!a.below;
          const yb = below ? y + cellH + 10 : y - 10;
          const h = 46 + Math.abs(x2 - x1) * 0.22;
          const ym = below ? yb + h : yb - h;
          const d = `M ${x1} ${yb} Q ${(x1 + x2) / 2} ${ym} ${x2} ${yb}`;
          const len = Math.abs(x2 - x1) * 1.25 + h;
          const col = a.color ?? C.amber;
          const ang = below ? -60 : 60;
          return (
            <g key={k} opacity={1 - tout}>
              <path d={d} stroke={col} strokeWidth={4} fill="none" strokeDasharray={len} strokeDashoffset={len * (1 - t)} />
              <g transform={`translate(${x2} ${yb}) rotate(${x2 >= x1 ? ang : 180 - ang})`} opacity={t > 0.9 ? 1 : 0}>
                <path d="M 0 0 L -15 -9 L -15 9 Z" fill={col} />
              </g>
              {a.label ? (
                <text
                  x={(x1 + x2) / 2}
                  y={below ? (yb + ym) / 2 + 30 : (yb + ym) / 2 - 10}
                  textAnchor="middle"
                  fill={col}
                  fontFamily={FONT.head}
                  fontWeight={800}
                  fontSize={26}
                  letterSpacing={2}
                  opacity={t}
                >
                  {a.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {values.map((v, i) => {
        const tCell = prog(f, appearAt + i * 2, 10);
        const fa = fillAt ? fillAt[i] : appearAt;
        const filled = fa !== undefined && f >= fa;
        const tv = filled ? prog(f, fa as number, 10) : 0;
        const h = activeHl(i);
        const border = h ? mixCss(alpha(C.text, 0.5), h.color, h.t) : alpha(C.text, 0.5);
        return (
          <div key={i}>
            <div
              style={{
                position: "absolute",
                left: x + i * (cellW + gap),
                top: y,
                width: cellW,
                height: cellH,
                opacity: tCell,
                background: h ? mixCss(C.panelSolid, mixCss(C.bg, h.color, 0.15 + (h.pulse ? 0.08 * pulse(f, 26) : 0)), h.t) : C.panelSolid,
                border: `3px solid ${border}`,
                boxShadow: h ? `0 0 ${16 * h.t}px ${alpha(h.color, 0.45 * h.t)}` : undefined,
                clipPath: cut(12),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
                paddingTop: 6,
                fontFamily: FONT.display,
                fontSize,
                color: textColor?.(i) ?? (h ? mixCss(C.text, h.color, h.t) : C.text),
              }}
            >
              <span style={{ opacity: filled ? tv : 0.35, scale: String(filled ? 0.6 + 0.4 * tv : 1) }}>
                {filled ? (v === null ? empty : String(v)) : empty}
              </span>
            </div>
            {indices ? (
              <div
                style={{
                  position: "absolute",
                  left: x + i * (cellW + gap),
                  width: cellW,
                  top: y + cellH + 8,
                  textAlign: "center",
                  fontFamily: FONT.mono,
                  fontSize: 22,
                  color: C.dim,
                  opacity: tCell,
                }}
              >
                {indexLabels ? indexLabels[i] : i}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
