import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { FULL, HEAD, MONO, SOFT, vis } from "./kit";
import { wOf } from "./table";

/* ======================================================================= *
 * BALLOONS — a row of numbered balloons between two walls worth 1. A       *
 * burst pops a balloon (it swells, fades and throws shards), then its      *
 * neighbours glide together to close the gap.                              *
 * ======================================================================= */
export type BalloonRowProps = {
  /** centre x of the left wall (slot 0); balloons sit in slots 1..n, the right wall in slot n + 1 */
  x0: number;
  y: number;
  pitch: number;
  r: number;
  values: number[];
  at: number;
  until?: number;
  walls?: boolean;
  bursts?: { idx: number; at: number }[];
  fx?: { at: number; until?: number; idx: number[]; color: string }[];
  ghost?: { at: number; until?: number; idx: number[]; amount?: number }[];
  /** a balloon that stays put and acts as a wall (its shape eases towards the wall's) */
  wallify?: { at: number; until?: number; idx: number }[];
  marks?: { at: number; until?: number; idx: number; text: React.ReactNode; color: string; above?: boolean }[];
  /** the walls' own highlight */
  wallFx?: { at: number; until?: number; side: "L" | "R"; color: string }[];
  stagger?: number;
  /** balloons float gently (a slow bob, out of phase), so a held row never sits frozen */
  bob?: number;
};

/** the slot (fractional while gliding) of balloon k, or of a wall (k = -1: left, k = n: right) */
export const slotOf = (f: number, k: number, n: number, bursts: { idx: number; at: number }[] = []) => {
  if (k < 0) return 0;
  let s = k + 1;
  for (const b of bursts) if (b.idx < k || k >= n) s -= prog(f, b.at + 6, 16, EASE_IN_OUT);
  return s;
};
export const slotX = (x0: number, pitch: number, slot: number) => x0 + slot * pitch;

export const BalloonRow: React.FC<BalloonRowProps> = ({ x0, y, pitch, r, values, at, until, walls = true, bursts = [], fx = [], ghost = [], wallify = [], marks = [], wallFx = [], stagger = 4, bob = 4 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const n = values.length;
  const wallW = r * 1.35;
  const wall = (side: "L" | "R") => {
    const slot = side === "L" ? 0 : slotOf(f, n, n, bursts);
    const cx = slotX(x0, pitch, slot);
    const t = prog(f, at + (side === "L" ? 0 : n * stagger), 12, SOFT);
    const hl = wallFx.filter((w) => w.side === side).map((w) => ({ c: w.color, w: wOf(f, w.at, w.until) })).filter((q) => q.w > 0);
    const lead = hl.length ? hl.reduce((m, q) => (q.w > m.w ? q : m)) : null;
    return (
      <div key={side} style={{ position: "absolute", left: cx - wallW / 2, top: y - r, width: wallW, height: 2 * r, opacity: t }}>
        <div style={{ position: "absolute", inset: 0, background: `repeating-linear-gradient(135deg, ${alpha(C.text, 0.07)} 0 6px, transparent 6px 14px), ${C.bgDeep}`, border: `3px solid ${lead ? mixCss(alpha(C.text, 0.35), lead.c, lead.w) : alpha(C.text, 0.35)}`, clipPath: cut(10), boxSizing: "border-box", boxShadow: lead ? `0 0 ${18 * lead.w}px ${alpha(lead.c, 0.45 * lead.w)}` : undefined }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: Math.round(r * 0.8), paddingTop: 4, color: lead ? mixCss(C.muted, lead.c, lead.w) : C.muted }}>1</div>
      </div>
    );
  };
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {walls ? wall("L") : null}
      {walls ? wall("R") : null}
      {values.map((v, k) => {
        const t = prog(f, at + (k + 1) * stagger, 12, SOFT);
        if (t <= 0) return null;
        const b = bursts.find((q) => q.idx === k);
        const bt = b ? prog(f, b.at, 10, EASE_IN_OUT) : 0;
        if (bt >= 1 && f > (b?.at ?? 0) + 16) return null;
        const cx = slotX(x0, pitch, slotOf(f, k, n, bursts));
        let gh = 0;
        for (const g of ghost) if (g.idx.includes(k)) gh = Math.max(gh, (g.amount ?? 0.78) * wOf(f, g.at, g.until, 12, 12));
        const rings = fx.filter((e) => e.idx.includes(k)).map((e) => ({ c: e.color, w: wOf(f, e.at, e.until) })).filter((q) => q.w > 0);
        const lead = rings.length ? rings.reduce((m, q) => (q.w > m.w ? q : m)) : null;
        let wl = 0;
        for (const w of wallify) if (w.idx === k) wl = Math.max(wl, wOf(f, w.at, w.until, 14, 12));
        const flash = b ? Math.sin(Math.PI * Math.min(1, bt * 1.4)) : 0;
        const sc = 1 + 0.35 * bt;
        const radius = `${mix(50, 12, wl)}%`;
        const body = mixCss(mixCss("#2B4A63", "#1E3447", wl), C.amber, 0.6 * flash);
        // the float stops while the balloon stands in as a wall
        const dyB = bob * (1 - wl) * Math.sin(((f + k * 23) / 96) * Math.PI * 2);
        return (
          <div key={k} style={{ position: "absolute", left: cx - r, top: y - r + dyB, width: 2 * r, height: 2 * r, opacity: t * (1 - gh) * (1 - bt), scale: String(sc * (0.85 + 0.15 * t)) }}>
            {/* the knot and the string */}
            <svg width={2 * r} height={2 * r + 60} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: 1 - wl }}>
              <path d={`M ${r - 7} ${2 * r + 9} L ${r + 7} ${2 * r + 9} L ${r} ${2 * r - 2} Z`} fill={mixCss("#2B4A63", C.text, 0.15)} />
              <path d={`M ${r} ${2 * r + 9} q 8 14 0 26 q -8 12 0 24`} stroke={alpha(C.text, 0.28)} strokeWidth={2} fill="none" />
            </svg>
            <div style={{ position: "absolute", inset: 0, borderRadius: radius, background: `radial-gradient(circle at 34% 30%, ${mixCss(body, "#FFFFFF", 0.28)} 0%, ${body} 46%, ${mixCss(body, "#000000", 0.35)} 100%)`, border: `3px solid ${lead ? mixCss(alpha(C.text, 0.4), lead.c, lead.w) : wl > 0 ? mixCss(alpha(C.text, 0.4), C.mint, wl) : alpha(C.text, 0.4)}`, boxSizing: "border-box", boxShadow: lead ? `0 0 ${22 * lead.w}px ${alpha(lead.c, 0.5 * lead.w)}` : wl > 0 ? `0 0 ${18 * wl}px ${alpha(C.mint, 0.4 * wl)}` : `inset 0 -6px 14px ${alpha("#000000", 0.25)}` }} />
            {/* a soft highlight that slowly drifts, so a held row of balloons never looks frozen */}
            <div style={{ position: "absolute", left: r * 0.42 + 3 * Math.sin((f + k * 17) / 23), top: r * 0.3, width: r * 0.42, height: r * 0.26, borderRadius: "50%", background: alpha("#FFFFFF", 0.22 * (1 - wl)), rotate: "-28deg" }} />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: Math.round(r * 0.95), paddingTop: 5, color: lead ? mixCss(C.text, lead.c, 0.3 * lead.w) : C.text, textShadow: `0 2px 6px ${alpha("#000000", 0.4)}` }}>{v}</div>
          </div>
        );
      })}
      {/* shards of the bursts */}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {bursts.map((b, q) => {
          const st = prog(f, b.at, 16, SOFT);
          if (f < b.at || st >= 1) return null;
          const cx = slotX(x0, pitch, slotOf(b.at, b.idx, n, bursts));
          return (
            <g key={q} opacity={1 - st}>
              {Array.from({ length: 10 }, (_, s) => {
                const a = (s / 10) * Math.PI * 2 + 0.3;
                const r1 = r * (0.9 + 0.7 * st);
                const r2 = r * (1.15 + 1.1 * st);
                return <line key={s} x1={cx + r1 * Math.cos(a)} y1={y + r1 * Math.sin(a)} x2={cx + r2 * Math.cos(a)} y2={y + r2 * Math.sin(a)} stroke={s % 2 ? C.amber : C.text} strokeWidth={4} strokeLinecap="round" />;
              })}
            </g>
          );
        })}
      </svg>
      {marks.map((m, q) => {
        const mo = wOf(f, m.at, m.until, 10, 10);
        if (mo <= 0) return null;
        const cx = slotX(x0, pitch, slotOf(f, m.idx, n, bursts));
        return (
          <div key={`m${q}`} style={{ position: "absolute", left: cx, top: m.above ? y - r - 46 : y + r + 70, translate: "-50% 0px", opacity: mo, ...HEAD, fontSize: 22, letterSpacing: 3, color: m.color, whiteSpace: "nowrap" }}>
            {m.text}
          </div>
        );
      })}
    </div>
  );
};

/* ======================================================================= *
 * ORDER GRID — every burst order of four balloons, with what it pays       *
 * ======================================================================= */
export const OrderGrid: React.FC<{ x: number; y: number; orders: { total: number; order: number[] }[]; at: number; until?: number; bestAt: number; cols?: number; step?: number }> = ({ x, y, orders, at, until, bestAt, cols = 4, step = 3 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 10, 10);
  if (o <= 0) return null;
  const cw = 168;
  const ch = 50;
  const gx = 12;
  const gy = 10;
  const best = Math.max(...orders.map((q) => q.total));
  // orders are shown in burst-order sequence (lexicographic), so the best one is somewhere in the middle
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {orders.map((q, k) => {
        const t = prog(f, at + k * step, 10, SOFT);
        if (t <= 0) return null;
        const col = k % cols;
        const row = Math.floor(k / cols);
        const isBest = q.total === best;
        const bt = isBest ? prog(f, bestAt, 12, SOFT) : 0;
        const dimT = !isBest ? 0.45 * prog(f, bestAt, 12, SOFT) : 0;
        return (
          <div key={k} style={{ position: "absolute", left: x + col * (cw + gx), top: y + row * (ch + gy), width: cw, height: ch, opacity: t * (1 - dimT), translate: `0px ${(1 - t) * 10}px` }}>
            <div style={{ position: "absolute", inset: 0, background: isBest ? mixCss(C.panel2, alpha(C.mint, 0.25), bt) : C.panel2, border: `2px solid ${isBest ? mixCss(C.line, C.mint, bt) : C.line}`, clipPath: cut(8), boxSizing: "border-box", boxShadow: bt > 0 ? `0 0 ${20 * bt}px ${alpha(C.mint, 0.4 * bt)}` : undefined }} />
            <div style={{ position: "absolute", left: 12, top: 13, ...MONO, fontSize: 20, color: C.muted }}>{q.order.join(" ")}</div>
            <div style={{ position: "absolute", right: 12, top: 9, fontFamily: FONT.display, fontSize: 32, lineHeight: 1, color: isBest ? mixCss(C.text, C.mint, bt) : C.text }}>{q.total}</div>
          </div>
        );
      })}
      {/* a slow scan keeps passing over the grid while the narration runs */}
      {f > at + orders.length * step
        ? (() => {
            const per = 90;
            const s = ((f - at - orders.length * step) % per) / per;
            const H = Math.ceil(orders.length / cols) * (ch + gy);
            const W = cols * (cw + gx);
            return (
              <div style={{ position: "absolute", left: x, top: y, width: W, height: H, overflow: "hidden", opacity: 0.8 * prog(f, at + orders.length * step, 12, SOFT) }}>
                <div style={{ position: "absolute", left: 0, top: -120 + (H + 240) * EASE_IN_OUT(s), width: W, height: 110, background: `linear-gradient(180deg, transparent, ${alpha(C.text, 0.08)}, transparent)` }} />
              </div>
            );
          })()
        : null}
    </div>
  );
};
