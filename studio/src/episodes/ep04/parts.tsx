import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, mix, mixColor, prog, pulse } from "../../lib/anim";
import { tokenizeLine } from "../../lib/python";

/* ------------------------------------------------------------------ *
 *  Small local helpers for EP04 (coins, arcs, houses, recipe slots)   *
 * ------------------------------------------------------------------ */

/** Full-frame wrapper (rule 4: absolute wrappers at 0,0 must be 1920×1080). */
export const Layer: React.FC<{ children?: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, ...style }}>{children}</div>
);

/** Hex colour that eases between keyed states. */
export const colorAt = (f: number, base: string, keys: { at: number; color: string }[], dur = 8): string => {
  let c = base;
  for (const k of [...keys].sort((a, b) => a.at - b.at)) {
    if (f < k.at) break;
    c = mixColor(c, k.color, prog(f, k.at, dur));
  }
  return c;
};

/** Number that eases between keyed states. */
export const numAt = (f: number, base: number, keys: { at: number; v: number }[], dur = 10): number => {
  let v = base;
  for (const k of [...keys].sort((a, b) => a.at - b.at)) {
    if (f < k.at) break;
    v = mix(v, k.v, prog(f, k.at, dur));
  }
  return v;
};

/** 0..1 visibility window with fades (in at `a`, out at `b`). */
export const win = (f: number, a: number, b = Infinity, fadeIn = 10, fadeOut = 10) =>
  f < a ? 0 : Math.min(prog(f, a, fadeIn), b === Infinity ? 1 : 1 - prog(f, b, fadeOut));

/* ------------------------------------------------------------------ */
export const Coin: React.FC<{
  x: number;
  y: number;
  r: number;
  value: React.ReactNode;
  color?: string;
  textColor?: string;
  opacity?: number;
  scale?: number;
  glow?: number;
}> = ({ x, y, r, value, color = C.text, textColor, opacity = 1, scale = 1, glow = 0 }) => {
  const ring = Math.max(3, Math.round(r * 0.07));
  const inner = Math.round(r * 0.15);
  return (
    <div
      style={{
        position: "absolute",
        left: x - r,
        top: y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: "50%",
        boxSizing: "border-box",
        background: `radial-gradient(circle at 36% 30%, ${alpha(color, 0.32)} 0%, ${C.panel2} 52%, ${C.bgDeep} 100%)`,
        border: `${ring}px solid ${color}`,
        boxShadow: [
          `inset 0 0 0 ${inner}px ${alpha(C.bgDeep, 0.22)}`,
          `inset 0 0 0 ${inner + 2}px ${alpha(color, 0.5)}`,
          glow > 0 ? `0 0 ${10 + 26 * glow}px ${alpha(color, 0.6 * glow)}` : `0 6px 16px rgba(0,0,0,0.35)`,
        ].join(", "),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT.display,
        fontSize: r * 1.08,
        lineHeight: 1,
        paddingTop: r * 0.1,
        color: textColor ?? color,
        opacity,
        scale: String(scale),
      }}
    >
      {value}
    </div>
  );
};

/* ------------------------------------------------------------------ */
export type ArcSpec = {
  x1: number;
  x2: number;
  /** y where both ends sit */
  y: number;
  /** apex height (px) */
  h: number;
  side?: "up" | "down";
  at: number;
  until?: number;
  color: string;
  width?: number;
  label?: string;
  labelAt?: number;
  labelSize?: number;
  /** where the label sits along the curve (0 = start, 0.5 = apex, 1 = end) */
  labelT?: number;
  /** colour / opacity changes over time */
  keys?: { at: number; color?: string; opacity?: number }[];
  draw?: number;
};

const bez = (p0: number, p1: number, p2: number, t: number) => (1 - t) * (1 - t) * p0 + 2 * (1 - t) * t * p1 + t * t * p2;
const arcLen = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number) => {
  let L = 0;
  let px = x1;
  let py = y1;
  for (let i = 1; i <= 24; i++) {
    const t = i / 24;
    const x = bez(x1, cx, x2, t);
    const y = bez(y1, cy, y2, t);
    L += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return L;
};

/** Curved dependency arrows with pill labels sitting on the apex. */
export const Arcs: React.FC<{ arcs: ArcSpec[] }> = ({ arcs }) => {
  const f = useCurrentFrame();
  const items = arcs.map((a) => {
    if (f < a.at) return null;
    const out = a.until !== undefined ? prog(f, a.until, 10) : 0;
    if (out >= 1) return null;
    const t = prog(f, a.at, a.draw ?? 14);
    const ck = (a.keys ?? []).filter((k) => k.color).map((k) => ({ at: k.at, color: k.color as string }));
    const ok = (a.keys ?? []).filter((k) => k.opacity !== undefined).map((k) => ({ at: k.at, v: k.opacity as number }));
    const col = colorAt(f, a.color, ck);
    const op = numAt(f, 1, ok) * (1 - out);
    const up = (a.side ?? "up") === "up";
    const mx = (a.x1 + a.x2) / 2;
    const cy = up ? a.y - 2 * a.h : a.y + 2 * a.h;
    const lt = a.labelT ?? 0.5;
    const lx = bez(a.x1, mx, a.x2, lt);
    const ly = bez(a.y, cy, a.y, lt);
    return { a, t, col, op, mx, cy, lx, ly };
  });
  return (
    <Layer>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {items.map((it, k) => {
          if (!it) return null;
          const { a, t, col, op, mx, cy } = it;
          const len = arcLen(a.x1, a.y, mx, cy, a.x2, a.y);
          const ang = (Math.atan2(a.y - cy, a.x2 - mx) * 180) / Math.PI;
          return (
            <g key={k} opacity={op}>
              <path
                d={`M ${a.x1} ${a.y} Q ${mx} ${cy} ${a.x2} ${a.y}`}
                stroke={col}
                strokeWidth={a.width ?? 4}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={len}
                strokeDashoffset={len * (1 - t)}
              />
              <g transform={`translate(${a.x2} ${a.y}) rotate(${ang})`} opacity={t > 0.85 ? 1 : 0}>
                <path d="M 3 0 L -16 -10 L -16 10 Z" fill={col} />
              </g>
            </g>
          );
        })}
      </svg>
      {items.map((it, k) => {
        if (!it || !it.a.label) return null;
        const la = it.a.labelAt ?? it.a.at + 6;
        if (f < la) return null;
        const lt = prog(f, la, 10);
        return (
          <div
            key={`l${k}`}
            style={{
              position: "absolute",
              left: it.lx,
              top: it.ly,
              transform: "translate(-50%, -50%)",
              opacity: lt * it.op,
              scale: String(0.8 + 0.2 * lt),
              whiteSpace: "nowrap",
              fontFamily: FONT.head,
              fontWeight: 800,
              fontSize: it.a.labelSize ?? 24,
              letterSpacing: 1.5,
              lineHeight: 1,
              color: it.col,
              background: alpha(C.bgDeep, 0.95),
              border: `2px solid ${it.col}`,
              padding: "8px 14px 6px",
              clipPath: cut(7),
            }}
          >
            {it.a.label}
          </div>
        );
      })}
    </Layer>
  );
};

/* ------------------------------------------------------------------ */
/** One line of syntax-coloured mono text. */
export const CodeText: React.FC<{ text: string; size?: number; style?: React.CSSProperties }> = ({ text, size = 26, style }) => (
  <span
    style={{
      fontFamily: FONT.mono,
      fontSize: size,
      whiteSpace: "pre",
      lineHeight: 1.35,
      fontVariantLigatures: "none",
      fontFeatureSettings: '"liga" 0, "calt" 0',
      ...style,
    }}
  >
    {tokenizeLine(text).map((t, i) => (
      <span key={i} style={{ color: t.color, fontStyle: t.italic ? "italic" : "normal" }}>
        {t.text}
      </span>
    ))}
  </span>
);

/* ------------------------------------------------------------------ */
/** A house with a cash amount; colours/glow are driven by the caller. */
export const House: React.FC<{
  cx: number;
  top: number;
  cash: number;
  index: number;
  t: number;
  cashT: number;
  color: string;
  fill?: number;
  glow?: number;
  xMark?: number;
  dim?: number;
}> = ({ cx, top, cash, index, t, cashT, color, fill = 0, glow = 0, xMark = 0, dim = 0 }) => {
  if (t <= 0) return null;
  const W = 190;
  const H = 196;
  return (
    <div
      style={{
        position: "absolute",
        left: cx - W / 2,
        top,
        width: W,
        height: H,
        opacity: Math.min(1, t) * (1 - 0.55 * dim),
        translate: `0px ${(1 - t) * 30}px`,
      }}
    >
      <svg
        width={W}
        height={H}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          overflow: "visible",
          filter: glow > 0 ? `drop-shadow(0 0 ${16 * glow}px ${alpha(color, 0.75)})` : undefined,
        }}
      >
        <polygon points="8,78 95,6 182,78" fill={alpha(color, 0.08 + 0.22 * fill)} stroke={color} strokeWidth={4} strokeLinejoin="round" />
        <rect x={24} y={78} width={142} height={114} fill={C.panelSolid} stroke={color} strokeWidth={4} />
        <rect x={26} y={80} width={138} height={110} fill={alpha(color, 0.22 * fill)} />
        <circle cx={95} cy={50} r={17} fill={C.bgDeep} stroke={alpha(color, 0.85)} strokeWidth={2} />
        <text x={95} y={57} textAnchor="middle" fill={C.muted} fontFamily={FONT.mono} fontSize={20} fontWeight={700}>
          {index}
        </text>
      </svg>
      <div
        style={{
          position: "absolute",
          left: 24,
          top: 78,
          width: 142,
          height: 114,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
          paddingTop: 6,
          fontFamily: FONT.display,
          fontSize: 64,
          lineHeight: 1,
          color: C.text,
          opacity: cashT,
        }}
      >
        ${cash}
      </div>
      {xMark > 0 ? (
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: xMark }}>
          <g stroke={C.red} strokeWidth={7} strokeLinecap="round">
            <line x1={36} y1={90} x2={154} y2={182} />
            <line x1={154} y1={90} x2={36} y2={182} />
          </g>
        </svg>
      ) : null}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/** Big stat badge (TIME / SPACE). */
export const Badge: React.FC<{
  at: number;
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  value: string;
  color: string;
  until?: number;
  valueSize?: number;
  mono?: boolean;
}> = ({ at, x, y, w, h, label, value, color, until, valueSize = 80, mono = false }) => {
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
        width: w,
        height: h,
        padding: "16px 26px 14px",
        boxSizing: "border-box",
        background: alpha(color, 0.08),
        border: `3px solid ${color}`,
        clipPath: cut(18),
        opacity: t * (1 - out),
        scale: String(0.9 + 0.1 * t),
        display: "flex",
        alignItems: "center",
        gap: 22,
      }}
    >
      <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 6, color: C.muted, whiteSpace: "nowrap" }}>{label}</div>
      <div
        style={{
          fontFamily: mono ? FONT.mono : FONT.display,
          fontWeight: mono ? 700 : 400,
          fontSize: valueSize,
          lineHeight: 1,
          color,
          whiteSpace: "nowrap",
          paddingTop: mono ? 0 : 6,
        }}
      >
        {value}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
export type RecipeSlot = {
  key: string;
  name: string;
  lockAt: number;
  doneAt?: number;
  lines: { text: string; at: number; color?: string }[];
};

/** Compact vertical recipe checklist (S · T · B · O · A) that fills as the narration walks the steps. */
export const RecipeColumn: React.FC<{ x: number; y: number; w: number; appearAt: number; slots: RecipeSlot[]; gap?: number }> = ({
  x,
  y,
  w,
  appearAt,
  slots,
  gap = 12,
}) => {
  const f = useCurrentFrame();
  if (f < appearAt) return null;
  const tileW = 70;
  const lineH = 34;
  let yy = y;
  return (
    <Layer>
      <div
        style={{
          position: "absolute",
          left: x,
          top: y - 34,
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 22,
          letterSpacing: 6,
          color: C.muted,
          opacity: prog(f, appearAt, 12),
          whiteSpace: "nowrap",
        }}
      >
        THE RECIPE
      </div>
      {slots.map((s, i) => {
        const h = 60 + lineH * s.lines.length;
        const top = yy;
        yy += h + gap;
        const tIn = prog(f, appearAt + i * 4, 12);
        const col = colorAt(f, C.dim, [
          { at: s.lockAt, color: C.red },
          ...(s.doneAt !== undefined ? [{ at: s.doneAt, color: C.mint }] : []),
        ]);
        const locked = f >= s.lockAt;
        const flash = locked ? 1 - prog(f, s.lockAt, 16) : 0;
        const current = locked && (s.doneAt === undefined || f < s.doneAt);
        return (
          <div
            key={s.key}
            style={{
              position: "absolute",
              left: x,
              top,
              width: w,
              height: h,
              opacity: tIn,
              translate: `${(1 - tIn) * 30}px 0px`,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: locked ? C.panel : alpha(C.panelSolid, 0.5),
                border: locked ? `2px solid ${alpha(col, 0.75)}` : `2px dashed ${C.line}`,
                clipPath: cut(12),
                boxSizing: "border-box",
                boxShadow: current ? `0 0 26px ${alpha(C.red, 0.25)}` : undefined,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: tileW,
                height: h,
                background: locked ? alpha(col, 0.16 + 0.3 * flash) : "transparent",
                borderRight: `2px solid ${locked ? alpha(col, 0.6) : C.line}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONT.display,
                fontSize: 58,
                lineHeight: 1,
                paddingTop: 6,
                boxSizing: "border-box",
                color: locked ? col : alpha(C.text, 0.18),
                clipPath: cut(12),
              }}
            >
              {s.key}
            </div>
            <div
              style={{
                position: "absolute",
                left: tileW + 18,
                top: 14,
                fontFamily: FONT.head,
                fontWeight: 800,
                fontSize: 22,
                letterSpacing: 5,
                color: locked ? col : C.dim,
                whiteSpace: "nowrap",
              }}
            >
              {s.name}
              {f >= (s.doneAt ?? Infinity) ? <span style={{ color: C.mint, marginLeft: 12 }}>✓</span> : null}
            </div>
            {s.lines.map((ln, j) => {
              const lt = f >= ln.at ? prog(f, ln.at, 10) : 0;
              return (
                <div
                  key={j}
                  style={{
                    position: "absolute",
                    left: tileW + 18,
                    top: 48 + j * lineH,
                    height: lineH,
                    opacity: lt,
                    translate: `${(1 - lt) * 16}px 0px`,
                    whiteSpace: "nowrap",
                  }}
                >
                  <CodeText text={ln.text} size={24} style={ln.color ? { color: ln.color } : undefined} />
                </div>
              );
            })}
          </div>
        );
      })}
    </Layer>
  );
};

/** Pulsing amber "?" (or any text) placed in the centre of a box. */
export const CellText: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  at: number;
  until?: number;
  color?: string;
  size?: number;
  mono?: boolean;
  pulseIt?: boolean;
}> = ({ x, y, w, h, text, at, until, color = C.dim, size = 34, mono = true, pulseIt = false }) => {
  const f = useCurrentFrame();
  const v = win(f, at, until ?? Infinity, 8, 8);
  if (v <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: mono ? FONT.mono : FONT.display,
        fontWeight: mono ? 500 : 400,
        fontSize: size,
        paddingTop: mono ? 0 : 6,
        boxSizing: "border-box",
        color,
        opacity: v * (pulseIt ? 0.55 + 0.45 * pulse(f, 24) : 1),
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
};
