import React from "react";
import { useCurrentFrame } from "../../lib/time";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog } from "../../lib/anim";
import { FULL, glide, MONO, Morph, PKey, SOFT, TileGeo, tileCX, tileX, vis } from "./kit";

/* ======================================================================= *
 * ep07's own pieces: banana piles (bites of k = hours), the hour track,   *
 * speed tiles with verdicts, lo / hi / mid markers and yes/no strips.     *
 * ======================================================================= */

/* ---------------------------- BANANA PILES ----------------------------- */
export type PileGeo = { x: number; base: number; colW: number; gap: number; bh: number; bgap: number };
export const pileX = (g: PileGeo, i: number) => g.x + i * (g.colW + g.gap);
export const pileCX = (g: PileGeo, i: number) => pileX(g, i) + g.colW / 2;
/** top y of banana j (0 = the bottom one) */
export const banY = (g: PileGeo, j: number) => g.base - (j + 1) * (g.bh + g.bgap) + g.bgap;
export const pilesW = (g: PileGeo, n: number) => n * g.colW + (n - 1) * g.gap;
const BANANA = "M 4 12 C 18 38, 76 40, 96 8 L 98 3 C 99 1, 96 0, 94 2 C 78 17, 30 21, 9 5 C 6 3, 2 7, 4 12 Z";
export const ceilDiv = (p: number, k: number) => Math.floor((p + k - 1) / k);

/** one bite grouping: at speed k each pile splits into ceil(p / k) bites (hours), eaten from the top */
export type PileState = { at: number; k: number; hoursAt?: number[] };
export const Piles: React.FC<{
  g: PileGeo;
  piles: number[];
  /** when each pile rises */
  at: number[];
  until?: number;
  states?: PileState[];
  /** hours labels under the piles */
  hours?: boolean;
  /** an illustrative bracket over the top n bananas of one pile */
  bracket?: { pile: number; n: number; at: number; until?: number; label: string };
  sizes?: boolean;
  /** amber glow on a pile's hours label (the narration naming it) */
  hourGlow?: { pile: number; at: number }[];
}> = ({ g, piles, at, until, states = [], hours = true, bracket, sizes = true, hourGlow = [] }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  const bw = g.colW - 16;
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {states.map((s, si) => {
          if (s.k <= 0) return null;
          const next = states[si + 1];
          const o = (f < s.at ? 0 : prog(f, s.at, 12, SOFT)) * (next ? 1 - prog(f, next.at, 10, EASE_IN_OUT) : 1);
          if (o <= 0) return null;
          return (
            <g key={si} opacity={o}>
              {piles.map((p, i) => {
                const n = ceilDiv(p, s.k);
                const pa = prog(f, at[i] + 6, 12, SOFT);
                const gk = hourGlow.filter((h) => h.pile === i && f >= h.at).pop();
                const gl = gk ? prog(f, gk.at, 8, SOFT) * (1 - prog(f, gk.at + 36, 14, EASE_IN_OUT)) : 0;
                return Array.from({ length: n }, (_, c) => {
                  const top = p - 1 - c * s.k;
                  const bot = Math.max(0, p - (c + 1) * s.k);
                  const y0 = banY(g, top) - 1;
                  const y1 = banY(g, bot) + g.bh + 1;
                  const grow = prog(f, s.at + c * 2, 10, SOFT);
                  return (
                    <rect
                      key={`${i}-${c}`}
                      x={pileX(g, i) - 3}
                      y={y0}
                      width={g.colW + 6}
                      height={Math.max(0, (y1 - y0) * grow)}
                      rx={8}
                      fill={mixCss(alpha(C.text, c % 2 ? 0.05 : 0.11), alpha(C.amber, 0.26), gl)}
                      stroke={mixCss(alpha(C.text, 0.6), C.amber, gl)}
                      strokeWidth={2.5 + 2 * gl}
                      opacity={pa}
                    />
                  );
                });
              })}
            </g>
          );
        })}
        {piles.map((p, i) =>
          Array.from({ length: p }, (_, j) => {
            const t = prog(f, at[i] + j * 1.5, 10, SOFT);
            if (t <= 0) return null;
            const x = pileX(g, i) + 8;
            const y = banY(g, j) + (1 - t) * 30;
            return <path key={`${i}-${j}`} d={BANANA} transform={`translate(${x} ${y}) scale(${bw / 100} ${g.bh / 40})`} fill={C.amber} stroke={alpha("#5A3B00", 0.55)} strokeWidth={3} opacity={t * 0.92} />;
          }),
        )}
      </svg>
      {sizes
        ? piles.map((p, i) => (
            <div key={i} style={{ position: "absolute", left: pileCX(g, i), top: banY(g, p - 1) - 54, translate: "-50% 0px", fontFamily: FONT.display, fontSize: 44, lineHeight: 1, color: C.text, opacity: prog(f, at[i] + 4, 12, SOFT) }}>
              {p}
            </div>
          ))
        : null}
      {hours && states.length
        ? piles.map((p, i) => {
            const gk = hourGlow.filter((h) => h.pile === i && f >= h.at).pop();
            const gl = gk ? prog(f, gk.at, 8, SOFT) * (1 - prog(f, gk.at + 30, 14, EASE_IN_OUT)) : 0;
            return (
              <div key={i} style={{ position: "absolute", left: pileCX(g, i) - 60, top: g.base + 16, width: 120 }}>
                <Morph
                  dy={10}
                  style={{ width: 120, height: 40 }}
                  states={[
                    { at: -1e6, text: <div style={{ width: 120 }} /> },
                    ...states.flatMap((s) => {
                      const ha = s.hoursAt?.[i] ?? s.at;
                      const val =
                        s.k > 0 ? (
                          <div style={{ width: 120, textAlign: "center", ...MONO, fontSize: 32, color: mixCss(C.text, C.amber, gl), textShadow: gl > 0 ? `0 0 ${14 * gl}px ${alpha(C.amber, 0.6)}` : undefined }}>{ceilDiv(p, s.k)} h</div>
                        ) : (
                          <div style={{ width: 120 }} />
                        );
                      // the bites regroup first; each pile's hours read "? h" until the narration counts it
                      return s.k > 0 && ha > s.at + 2
                        ? [
                            { at: s.at, text: <div style={{ width: 120, textAlign: "center", ...MONO, fontSize: 32, color: C.dim }}>? h</div> },
                            { at: ha, text: val },
                          ]
                        : [{ at: ha, text: val }];
                    }),
                  ]}
                />
              </div>
            );
          })
        : null}
      {bracket && f >= bracket.at
        ? (() => {
            const bt = vis(f, bracket.at, bracket.until, 12, 10);
            const p = piles[bracket.pile];
            const y0 = banY(g, p - 1) - 4;
            const y1 = banY(g, p - bracket.n) + g.bh + 4;
            const x = pileX(g, bracket.pile) + g.colW + 14;
            const grow = prog(f, bracket.at, 14, SOFT);
            return (
              <div style={{ ...FULL, opacity: bt }}>
                <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
                  <path d={`M ${x} ${y0} L ${x + 14} ${y0} L ${x + 14} ${mix(y0, y1, grow)} L ${x} ${mix(y0, y1, grow)}`} stroke={C.amber} strokeWidth={4} fill="none" />
                </svg>
                <div style={{ position: "absolute", left: x + 28, top: (y0 + y1) / 2, translate: "0px -50%", ...MONO, fontSize: 30, color: C.amber }}>{bracket.label}</div>
              </div>
            );
          })()
        : null}
    </div>
  );
};

/* ----------------------------- HOUR TRACK ------------------------------ */
/** h slots; the hours a speed needs fill them, mint when they fit, red (with the overflow) when they don't */
export const HourTrack: React.FC<{ x: number; y: number; h: number; slotW: number; slotH: number; gap: number; at: number; until?: number; states: { at: number; used: number }[] }> = ({ x, y, h, slotW, slotH, gap, at, until, states }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const past = states.filter((s) => f >= s.at);
  const cur = past.length ? past[past.length - 1] : null;
  const prev = past.length > 1 ? past[past.length - 2] : null;
  const fillOf = (s: { used: number } | null, i: number) => (s && i < Math.min(s.used, h) ? 1 : 0);
  const colOf = (s: { used: number } | null) => (s && s.used > h ? C.red : C.mint);
  const endX = x + h * (slotW + gap) - gap;
  const overNow = cur && cur.used > h ? cur.used - h : 0;
  const overPrev = prev && prev.used > h ? prev.used - h : 0;
  const tIn = cur ? prog(f, cur.at + h * 2 + 2, 12, SOFT) : 0;
  const tOut = cur ? prog(f, cur.at, 10, EASE_IN_OUT) : 0;
  const overO = overNow > 0 ? tIn : overPrev > 0 ? 1 - tOut : 0;
  const overV = overNow > 0 ? overNow : overPrev;
  return (
    <div style={{ ...FULL, opacity: o, pointerEvents: "none" }}>
      {Array.from({ length: h }, (_, i) => {
        const t = cur ? prog(f, cur.at + i * 2, 10, SOFT) : 0;
        const fill = mix(fillOf(prev, i), fillOf(cur, i), t);
        const col = mixCss(colOf(prev), colOf(cur), t);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + i * (slotW + gap),
              top: y,
              width: slotW,
              height: slotH,
              border: `2px solid ${mixCss(C.line, col, fill)}`,
              background: mixCss(alpha(C.text, 0.03), alpha(col, 0.55), fill),
              boxShadow: fill > 0 ? `0 0 ${14 * fill}px ${alpha(col, 0.35 * fill)}` : undefined,
              clipPath: cut(6),
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              ...MONO,
              fontWeight: 500,
              fontSize: 20,
              color: mixCss(C.dim, C.bg, fill),
            }}
          >
            {i + 1}
          </div>
        );
      })}
      {overO > 0 ? (
        <div style={{ position: "absolute", left: endX + 14, top: y, height: slotH, display: "flex", alignItems: "center", gap: 10, opacity: overO, translate: `${(1 - overO) * -16}px 0px` }}>
          <svg width={44} height={24}>
            <path d="M 0 12 L 34 12 M 24 3 L 36 12 L 24 21" stroke={C.red} strokeWidth={4} fill="none" />
          </svg>
          <span style={{ ...MONO, fontSize: 30, color: C.red }}>+{overV}</span>
        </div>
      ) : null}
    </div>
  );
};

/* ----------------------------- SPEED TILES ----------------------------- */
export type SpeedCell = { k: number; hours: number; ok: boolean };
type Win = { at: number; until?: number };
const wnd = (f: number, list: Win[]) => list.reduce((m, q) => Math.max(m, f < q.at ? 0 : prog(f, q.at, 10, SOFT) * (q.until !== undefined ? 1 - prog(f, q.until, 10, EASE_IN_OUT) : 1)), 0);
/** one tile per candidate answer: the value on top, its measure under it, coloured by the yes/no verdict */
export const SpeedRow: React.FC<{
  g: TileGeo;
  cells: SpeedCell[];
  at: number | number[];
  until?: number;
  /** k -> frame its measure + verdict appear */
  reveal: Record<number, number>;
  ask?: (Win & { ks: number[] })[];
  /** the answer: mint glow */
  first?: Win & { k: number };
  dim?: (Win & { ks: number[]; amount?: number })[];
  /** red focus outline (the current check) */
  focus?: (Win & { k: number })[];
  unit?: string;
  topSize?: number;
  botSize?: number;
  /** no measure line: the value fills the tile, only the colour says yes / no */
  bare?: boolean;
  /** fill strength of the verdict colour */
  tint?: number;
}> = ({ g, cells, at, until, reveal, ask = [], first, dim = [], focus = [], unit = " h", topSize, botSize, bare, tint = 0.12 }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 12, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  const ts = topSize ?? Math.round(g.h * (bare ? 0.5 : 0.36));
  const bs = botSize ?? Math.round(g.h * 0.24);
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      {cells.map((c, i) => {
        const a = Array.isArray(at) ? at[i] ?? at[at.length - 1] : at + i * 2;
        const t = prog(f, a, 12, SOFT);
        if (t <= 0) return null;
        const rv = reveal[c.k];
        const rt = rv !== undefined ? prog(f, rv, 10, SOFT) : 0;
        const vc = c.ok ? C.mint : C.red;
        const askT = wnd(f, ask.filter((q) => q.ks.includes(c.k)));
        const fT = first && first.k === c.k ? wnd(f, [first]) : 0;
        const dT = dim.filter((d) => d.ks.includes(c.k)).reduce((m, d) => Math.max(m, (d.amount ?? 0.62) * wnd(f, [d])), 0);
        const foT = wnd(f, focus.filter((q) => q.k === c.k));
        let border = mixCss(C.line, vc, rt);
        border = mixCss(border, C.amber, askT * (1 - rt));
        border = mixCss(border, C.red, foT);
        border = mixCss(border, C.mint, fT);
        const glowC = fT > 0 ? C.mint : foT > 0 ? C.red : askT > 0 ? C.amber : vc;
        const glowT = Math.max(fT, foT * 0.9, askT * 0.7 * (1 - rt), rt * 0.3);
        return (
          <div key={c.k} style={{ position: "absolute", left: tileX(g, i), top: g.y, width: g.w, height: g.h, opacity: t * (1 - dT), translate: `0px ${(1 - t) * 16}px` }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: fT > 0 ? mixCss(C.panel, alpha(C.mint, 0.22), fT) : mixCss(C.panel, alpha(vc, tint), rt),
                border: `3px solid ${border}`,
                boxShadow: glowT > 0 ? `0 0 ${24 * glowT}px ${alpha(glowC, 0.4 * glowT)}` : undefined,
                clipPath: cut(10),
                boxSizing: "border-box",
              }}
            />
            <div style={{ position: "absolute", left: 0, width: g.w, top: bare ? 0 : g.h * 0.08, height: bare ? g.h : g.h * 0.48, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 5, fontFamily: FONT.display, fontSize: ts, lineHeight: 1, color: mixCss(C.text, C.mint, fT) }}>{c.k}</div>
            {!bare ? (
              <div style={{ position: "absolute", left: 0, width: g.w, top: g.h * 0.56, height: g.h * 0.34, display: "flex", alignItems: "center", justifyContent: "center", ...MONO, fontSize: bs, color: vc }}>
                {rt > 0 ? (
                  <span style={{ opacity: rt, translate: `0px ${(1 - rt) * 8}px` }}>
                    {c.hours}
                    {unit} {c.ok ? "✓" : "✗"}
                  </span>
                ) : askT > 0 ? (
                  <span style={{ opacity: askT, color: C.amber, fontSize: bs * 1.25 }}>?</span>
                ) : (
                  <span style={{ color: C.dim }}>·</span>
                )}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/* -------------------------- lo / hi / mid ------------------------------ */
/** a pointer at x (gliding between keys): under a row pointing up, or (down) over it pointing down */
export const Marker: React.FC<{ keys: { at: number; x: number }[]; y: number; at: number; until?: number; label: string; color?: string; down?: boolean; dur?: number; glow?: number[]; dx?: number; size?: number }> = ({
  keys,
  y,
  at,
  until,
  label,
  color = C.red,
  down,
  dur = 12,
  glow = [],
  dx = 0,
  size = 32,
}) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const x = glide(f, keys.map((k) => ({ at: k.at, v: k.x })), dur) + dx;
  const gk = glow.filter((g) => f >= g).pop();
  const gl = gk !== undefined ? prog(f, gk, 8, SOFT) * (1 - prog(f, gk + 24, 12, EASE_IN_OUT)) : 0;
  const glyph = (
    <svg width={30} height={18} style={{ overflow: "visible", flexShrink: 0 }}>
      <path d={down ? "M 0 0 L 30 0 L 15 18 Z" : "M 15 0 L 30 18 L 0 18 Z"} fill={color} style={{ filter: `drop-shadow(0 0 ${6 + 10 * gl}px ${alpha(color, 0.7)})` }} />
    </svg>
  );
  const text = <div style={{ ...MONO, fontSize: size, lineHeight: 1, color, textShadow: `0 0 ${10 + 14 * gl}px ${alpha(color, 0.5)}` }}>{label}</div>;
  const enter = (1 - prog(f, at, 12, SOFT)) * (down ? -12 : 12);
  return (
    <div style={{ position: "absolute", left: x, top: down ? y - 18 - 6 - size : y, translate: `-50% ${enter}px`, opacity: o, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, scale: String(1 + 0.16 * gl) }}>
      {down ? text : glyph}
      {down ? glyph : text}
    </div>
  );
};

/** lo and hi under a row of tiles; they step apart when they share a tile */
export const LoHi: React.FC<{ g: TileGeo; y: number; lo: PKey[]; hi: PKey[]; at: number; until?: number; color?: string; glowLo?: number[]; glowHi?: number[]; dur?: number; size?: number }> = ({
  g,
  y,
  lo,
  hi,
  at,
  until,
  color = C.cyan,
  glowLo = [],
  glowHi = [],
  dur = 12,
  size = 30,
}) => {
  const f = useCurrentFrame();
  const kl = lo.map((k) => ({ at: k.at, x: tileCX(g, k.i) }));
  const kh = hi.map((k) => ({ at: k.at, x: tileCX(g, k.i) }));
  const xl = glide(f, kl.map((k) => ({ at: k.at, v: k.x })), dur);
  const xh = glide(f, kh.map((k) => ({ at: k.at, v: k.x })), dur);
  const sep = 28 * Math.max(0, 1 - Math.abs(xh - xl) / 64);
  return (
    <>
      <Marker keys={kl} y={y} at={at} until={until} label="lo" color={color} dur={dur} glow={glowLo} dx={-sep} size={size} />
      <Marker keys={kh} y={y} at={at} until={until} label="hi" color={color} dur={dur} glow={glowHi} dx={sep} size={size} />
    </>
  );
};

/* --------------------------- YES / NO STRIP ---------------------------- */
export const FTStrip: React.FC<{
  x: number;
  y: number;
  cw: number;
  ch: number;
  gap: number;
  values: boolean[];
  /** appear frame per cell (or one frame, staggered) */
  at: number | number[];
  until?: number;
  /** text inside each cell (default NO / YES) */
  text?: (v: boolean, i: number) => string;
  fontSize?: number;
  mono?: boolean;
  glow?: (Win & { i: number; color?: string })[];
  /** cells show "?" (dashed, unknown) from this frame on */
  unknownAt?: number;
  stagger?: number;
}> = ({ x, y, cw, ch, gap, values, at, until, text, fontSize, mono, glow = [], unknownAt, stagger = 3 }) => {
  const f = useCurrentFrame();
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  if (out >= 1) return null;
  const fs = fontSize ?? Math.round(ch * 0.42);
  return (
    <div style={{ ...FULL, opacity: 1 - out, pointerEvents: "none" }}>
      {values.map((v, i) => {
        const a = Array.isArray(at) ? at[i] ?? at[at.length - 1] : at + i * stagger;
        const t = prog(f, a, 10, SOFT);
        if (t <= 0) return null;
        const col = v ? C.mint : C.red;
        const gls = glow.filter((g) => g.i === i);
        const gT = wnd(f, gls);
        const gc = gls.length ? gls[gls.length - 1].color ?? C.mint : C.mint;
        const kn = unknownAt !== undefined ? prog(f, unknownAt + i * 1.5, 12, SOFT) : 0;
        const label = text ? text(v, i) : v ? "YES" : "NO";
        return (
          <div key={i} style={{ position: "absolute", left: x + i * (cw + gap), top: y, width: cw, height: ch, opacity: t, translate: `0px ${(1 - t) * 10}px` }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: mixCss(alpha(col, 0.16), alpha(C.text, 0.03), kn),
                border: `3px ${kn > 0.5 ? "dashed" : "solid"} ${mixCss(mixCss(col, C.dim, kn), gc, gT)}`,
                boxShadow: gT > 0 ? `0 0 ${22 * gT}px ${alpha(gc, 0.5 * gT)}` : undefined,
                clipPath: kn > 0.5 ? undefined : cut(6),
                boxSizing: "border-box",
              }}
            />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: mono ? 0 : 3, fontFamily: mono ? FONT.mono : FONT.head, fontWeight: mono ? 700 : 800, letterSpacing: mono ? 0 : 2, fontSize: fs, lineHeight: 1, color: col, whiteSpace: "nowrap" }}>
              <span style={{ opacity: 1 - kn }}>{label}</span>
              {kn > 0 ? <span style={{ position: "absolute", opacity: kn, color: C.dim }}>?</span> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};
