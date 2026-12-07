import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mixCss, prog } from "../../lib/anim";
import { Chip } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { FULL, HEAD, Label, MONO, Morph, SOFT, Tag, vis } from "./kit";

/* ======================================================================= *
 * TWO STRINGS, ONE TABLE — text and layout helpers (copied from ep15's    *
 * road.tsx: episode folders never import each other).                      *
 * ======================================================================= */

const SUPS: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
export const sup = (n: number | string) =>
  String(n)
    .split("")
    .map((c) => SUPS[c])
    .join("");
/** 20971520 -> "2.1·10⁷" */
export const sci = (x: number, digits = 1) => {
  const e = Math.floor(Math.log10(x));
  return `${(x / 10 ** e).toFixed(digits)}·10${sup(e)}`;
};
export const fmtK = (n: number) => n.toLocaleString("en-US");

/** a readout line that cross-fades between states */
export const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; until?: number; dur?: number; dy?: number }> = ({ x, y, w, states, until, dur = 10, dy = 14 }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <Morph dur={dur} dy={dy} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w }}>{s.text}</div> }))]} />
    </div>
  );
};
export const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 32, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
/** a block that eases in and out */
export const Column: React.FC<{ x: number; y: number; w: number; at: number; until?: number; children: React.ReactNode }> = ({ x, y, w, at, until, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>{children}</div>;
};
export const Code: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.cyan, size = 28, style }) => (
  <div style={{ ...MONO, fontSize: size, color, padding: "10px 16px 8px", background: alpha("#081017", 0.94), border: `2px solid ${alpha(color, 0.7)}`, clipPath: cut(10), display: "inline-block", ...style }}>{children}</div>
);
/** a light panel with a title */
export const Card: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; title?: React.ReactNode; color?: string; children?: React.ReactNode }> = ({ x, y, w, h, at, until, title, color = C.line, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>
      <div style={{ position: "absolute", inset: 0, background: C.panel, border: `2px solid ${color}`, clipPath: cut(20), boxSizing: "border-box" }} />
      {title ? <div style={{ position: "absolute", left: 26, top: 20, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>{title}</div> : null}
      {children}
    </div>
  );
};
/** a big mono line */
export const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 28, color = C.text, style }) => <div style={{ ...MONO, fontSize: size, color, ...style }}>{children}</div>;

export const ProblemTag: React.FC<{ id: number; x: number; y: number; at: number; until?: number; extra?: string; size?: number }> = ({ id, x, y, at, until, extra, size = 24 }) => {
  const p = PROBLEMS[id];
  return (
    <Tag at={at} until={until} x={x} y={y}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Chip text={`#${p.id} · ${p.title.toUpperCase()}`} color={C.red} size={size} />
        <Label size={20}>{extra ?? `${p.difficulty.toUpperCase()} · ≈${p.rating} EST.`}</Label>
      </div>
    </Tag>
  );
};

/** a check line that eases in: ✓ / ✗ + text */
export const CheckLine: React.FC<{ at: number; ok?: boolean; children: React.ReactNode; size?: number; color?: string }> = ({ at, ok = true, children, size = 28, color }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 10, SOFT);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: t, translate: `${(1 - t) * 14}px 0px`, whiteSpace: "nowrap" }}>
      <span style={{ fontFamily: FONT.display, fontSize: size + 6, lineHeight: 1, color: ok ? C.mint : C.red }}>{ok ? "✓" : "✗"}</span>
      <span style={{ ...HEAD, fontSize: size, letterSpacing: 3, color: color ?? C.text }}>{children}</span>
    </div>
  );
};

/** horizontal bars on a log scale; a bar may run past the panel (an arrow marks it) */
export const LogBars: React.FC<{ x: number; y: number; w: number; lo: number; hi: number; bars: { at: number; label: string; v: number; color: string; note: string; over?: boolean }[]; until?: number; rowH?: number }> = ({ x, y, w, lo, hi, bars, until, rowH = 118 }) => {
  const f = useCurrentFrame();
  return (
    <>
      {bars.map((b, k) => {
        const o = vis(f, b.at - 4, until, 10, 10);
        if (o <= 0) return null;
        const t = prog(f, b.at, 20, EASE_IN_OUT);
        const frac = Math.min(1, (Math.log10(b.v) - lo) / (hi - lo));
        return (
          <div key={k} style={{ position: "absolute", left: x, top: y + k * rowH, width: w, opacity: o }}>
            <div style={{ ...HEAD, fontSize: 22, letterSpacing: 3, color: b.color }}>{b.label}</div>
            <div style={{ position: "absolute", left: 0, top: 36, width: Math.max(6, w * frac * t), height: 30, background: `linear-gradient(90deg, ${alpha(b.color, 0.35)}, ${alpha(b.color, 0.9)})`, boxShadow: `0 0 16px ${alpha(b.color, 0.35)}`, clipPath: cut(6), overflow: "hidden" }}>
              {f > b.at + 24 ? (
                <div style={{ position: "absolute", top: 0, left: -120 + (w * frac + 240) * EASE_IN_OUT(((f - b.at - 24 + k * 23) % 80) / 80), width: 90, height: 30, background: `linear-gradient(90deg, transparent, ${alpha("#FFFFFF", 0.28)}, transparent)` }} />
              ) : null}
            </div>
            {b.over ? <div style={{ position: "absolute", left: w * t + 8, top: 32, fontFamily: FONT.display, fontSize: 34, lineHeight: 1, color: b.color, opacity: prog(f, b.at + 16, 8, SOFT) }}>»</div> : null}
            <div style={{ position: "absolute", left: 0, top: 76, ...MONO, fontSize: 24, color: C.text, opacity: prog(f, b.at + 10, 10, SOFT) }}>{b.note}</div>
          </div>
        );
      })}
    </>
  );
};

/* ======================================================================= *
 * PAIR GRID — a grid of position pairs; a bright band sweeps it row by    *
 * row again and again (one step for each pair)                             *
 * ======================================================================= */
export const PairGrid: React.FC<{ x: number; y: number; n: number; cell: number; gap?: number; at: number; until?: number; period?: number; color?: string }> = ({ x, y, n, cell, gap = 3, at, until, period = 70, color = C.mint }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const size = n * cell + (n - 1) * gap;
  const pass = Math.max(0, f - at - 8) / period;
  const head = (pass % 1) * (n * n + 2 * n); // the cell index the sweep has reached (row by row)
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x - 10, top: y - 10, width: size + 20, height: size + 20, border: `2px solid ${alpha(C.text, 0.16)}`, clipPath: cut(14), boxSizing: "border-box" }} />
      {Array.from({ length: n * n }, (_, k) => {
        const r = Math.floor(k / n);
        const c = k % n;
        const d = head - k;
        const lit = f > at + 8 && d >= 0 ? Math.max(0, 1 - d / (n * 1.6)) * prog(f, at + 8, 10, SOFT) : 0;
        const t = prog(f, at + (r + c) * 0.5, 8, SOFT);
        return <div key={k} style={{ position: "absolute", left: x + c * (cell + gap), top: y + r * (cell + gap), width: cell, height: cell, background: mixCss(C.panel2, color, 0.85 * lit), opacity: t, borderRadius: 2 }} />;
      })}
    </div>
  );
};

/* ======================================================================= *
 * SHEEN — a soft band that keeps sweeping across a region (left to right, *
 * or top to bottom), so an explanation never sits on a frozen picture      *
 * ======================================================================= */
export const Sheen: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; period?: number; band?: number; peak?: number; color?: string; vertical?: boolean; feather?: boolean }> = ({
  x,
  y,
  w,
  h,
  at,
  until,
  period = 72,
  band = 200,
  peak = 0.14,
  color = C.text,
  vertical,
  feather,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 14, 12);
  if (o <= 0) return null;
  const s = (((f - at) % period) + period) % period / period;
  const lean = vertical ? 0 : Math.ceil(Math.tan((18 * Math.PI) / 180) * (h / 2 + 60)) + 12;
  const len = (vertical ? h : w) + 2 * band + 2 * lean;
  const pos = -band - lean + s * len;
  const grad = `linear-gradient(${vertical ? 180 : 90}deg, transparent, ${alpha(color, peak)}, transparent)`;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", opacity: o, pointerEvents: "none", ...(feather ? { maskImage: "linear-gradient(180deg, transparent, black 22%, black 78%, transparent), linear-gradient(90deg, transparent, black 12%, black 88%, transparent)", maskComposite: "intersect", WebkitMaskImage: "linear-gradient(180deg, transparent, black 22%, black 78%, transparent), linear-gradient(90deg, transparent, black 12%, black 88%, transparent)", WebkitMaskComposite: "source-in" } : {}) }}>
      {vertical ? (
        <div style={{ position: "absolute", left: 0, top: pos, width: w, height: band, background: grad }} />
      ) : (
        <div style={{ position: "absolute", top: -60, left: pos, width: band, height: h + 120, background: grad, transform: "skewX(-18deg)" }} />
      )}
    </div>
  );
};
