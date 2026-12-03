import React from "react";
import { C, FONT, cut } from "../../theme";
import { useCurrentFrame as useFrame } from "../../lib/time";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse, rand } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { Cancel, Chart, ChartGeo, dayX, Ev, FULL, HEAD, MONO, Morph, NoOpPin, priceY, Profit, SOFT, Tag, Tape, TAPE, tapeCX, TItem, Tray, TRAY, traySlotX, vis } from "./market";

/* ----------------------------------------------------------------------- *
 * shared bits                                                              *
 * ----------------------------------------------------------------------- */
const Big: React.FC<{ children: React.ReactNode; color?: string; size?: number }> = ({ children, color = C.text, size = 110 }) => (
  <div style={{ fontFamily: FONT.display, fontSize: size, lineHeight: 1, color, whiteSpace: "nowrap" }}>{children}</div>
);
const Label: React.FC<{ children: React.ReactNode; color?: string; size?: number }> = ({ children, color = C.muted, size = 26 }) => <div style={{ ...HEAD, fontSize: size, color }}>{children}</div>;

/** red ✕ (nothing left / blocked) */
const Cross: React.FC<{ x: number; y: number; at: number; until?: number; label?: string }> = ({ x, y, at, until, label }) => {
  const f = useFrame();
  const t = vis(f, at, until, 10, 10);
  if (t <= 0) return null;
  const s = 24 * (0.6 + 0.4 * prog(f, at, 10, SOFT));
  return (
    <div style={{ ...FULL, opacity: t }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <circle cx={x} cy={y} r={36} fill={alpha(C.red, 0.15)} stroke={C.red} strokeWidth={3} />
        <path d={`M ${x - s} ${y - s} L ${x + s} ${y + s} M ${x + s} ${y - s} L ${x - s} ${y + s}`} stroke={C.red} strokeWidth={7} strokeLinecap="round" />
      </svg>
      {label ? <div style={{ position: "absolute", left: x + 50, top: y - 16, ...HEAD, fontSize: 26, color: C.red }}>{label}</div> : null}
    </div>
  );
};

/** a curved arrow (drawn progressively) between two points, bulging up by `lift` */
const Arc: React.FC<{ a: [number, number]; b: [number, number]; at: number; until?: number; color: string; lift?: number; label?: string; dashed?: boolean; width?: number }> = ({ a, b, at, until, color, lift = 70, label, dashed, width = 4 }) => {
  const f = useFrame();
  const o = vis(f, at, until, 8, 10);
  if (o <= 0) return null;
  const t = prog(f, at, 18, EASE_IN_OUT);
  const mx = (a[0] + b[0]) / 2;
  const my = Math.min(a[1], b[1]) - lift;
  const d = `M ${a[0]} ${a[1]} Q ${mx} ${my} ${b[0]} ${b[1]}`;
  // arrow head direction at the end of the quadratic: from control point to end
  const ang = Math.atan2(b[1] - my, b[0] - mx);
  const hx = b[0];
  const hy = b[1];
  const hs = 14;
  return (
    <div style={{ ...FULL, opacity: o }}>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={d} pathLength={1} stroke={color} strokeWidth={width} fill="none" strokeDasharray={dashed ? undefined : "1 1"} strokeDashoffset={dashed ? undefined : 1 - t} style={dashed ? { strokeDasharray: "12 10", opacity: t } : undefined} />
        {t > 0.92 ? (
          <path d={`M ${hx} ${hy} L ${hx - hs * Math.cos(ang - 0.45)} ${hy - hs * Math.sin(ang - 0.45)} L ${hx - hs * Math.cos(ang + 0.45)} ${hy - hs * Math.sin(ang + 0.45)} Z`} fill={color} />
        ) : null}
      </svg>
      {label ? (
        <div style={{ position: "absolute", left: mx, top: (Math.min(a[1], b[1]) + my) / 2 - 40, translate: "-50% 0px", opacity: prog(f, at + 10, 10), ...MONO, fontSize: 28, color, textShadow: `0 0 12px ${C.bg}` }}>{label}</div>
      ) : null}
    </div>
  );
};

/* ======================================================================= *
 * 01 · COLD OPEN — THE WALL                                                *
 * ======================================================================= */
const OPEN_P = [5, 1, 3, 2, 8, 6];
const PRE_P = [1, 2, 10, 10];
const SKY = (() => {
  const a: number[] = [];
  let v = 190;
  for (let k = 0; k < 232; k++) {
    v = Math.max(50, Math.min(390, v + (rand(k + 11) - 0.5) * 76));
    a.push(v);
  }
  return a;
})();
const RUNGS = [
  { n: 1, name: "ONE TRADE", note: "sell against the cheapest earlier price" },
  { n: 2, name: "EVERY RISE COUNTS", note: "sell, then buy back at p = no-op" },
  { n: 3, name: "CHEAPEST OFFER FIRST", note: "a min-heap of prices you could buy at" },
  { n: 4, name: "THE UNDO TICKET", note: "push p after a sale: undo it later" },
];

export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;

  /* --- the market (b–d) --- */
  const g: ChartGeo = { x: 230, y: 370, w: 1080, h: 330, lo: 0, hi: 9 };
  const chartAt = T.s.b + 4;
  const ballAt = T.word("b", "A crystal ball shows you");
  const marketOut = T.s.e;
  const buyChip = T.word("c", "Buy one share");
  const sellChip = T.word("c", "Sell one share");
  const sitChip = T.word("c", "Or sit out");
  const holdAt = T.word("d", "You can hold many shares at once");
  const b1 = holdAt + 8;
  const b2 = holdAt + 30;
  const s1 = T.word("d", "But by the last day") + 6;
  const s2 = Math.max(s1 + 22, T.word("d", "you must hold none"));
  const mostAt = T.word("d", "Make the most money");
  const ballO = vis(f, ballAt, holdAt - 6, 14, 12);

  /* --- 300,000 days (e) --- */
  const skyAt = T.s.e + 4;
  const sweep = prog(f, T.s.e + 4, 44, EASE_IN_OUT);
  const skyO = vis(f, T.s.e, T.s.f, 12, 14);

  /* --- 3^N (f) --- */
  const treeAt = T.s.f;
  const lvAt = [treeAt + 2, treeAt + 14, treeAt + 28, treeAt + 42];
  const powAt = T.word("f", "three to the N move lists");
  const fortyAt = T.word("f", "At just forty days");
  const billAt = T.word("f", "twelve billion billion");
  const fullAt = T.word("f", "At full size");
  const digAt = T.word("f", "a hundred and forty-three thousand digits");
  const treeO = vis(f, treeAt, T.s.g, 12, 12);

  /* --- DP (g) --- */
  const dpAt = T.s.g;
  const statesAt = T.word("g", "over twenty-two billion states");
  const pyAt = T.word("g", "In Python, that's over half an hour");
  const secAt = T.word("g", "You get two seconds");
  const wallO = vis(f, dpAt, T.s.h, 12, 12);
  const barT = prog(f, pyAt + 4, 46, EASE_IN_OUT);

  /* --- boss card + ladder (h) --- */
  const bossAt = T.s.h;
  const bossO = vis(f, bossAt, T.s.i, 14, 12);
  const rungsAt = T.word("h", "Climb four small rungs");

  /* --- the gut check (i) --- */
  const gp: ChartGeo = { x: 500, y: 400, w: 880, h: 300, lo: 0, hi: 11 };
  const preRv = [T.word("i", "one"), T.word("i", "two"), T.word("i", "ten"), T.word("i", "ten", 1)];
  const ruleAt = T.word("i", "One move a day");
  const qAt = T.word("i", "What's the best profit?");

  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- the market ---------------- */}
      <Chart
        geo={g}
        prices={OPEN_P}
        at={chartAt}
        draw={40}
        until={marketOut}
        markers={[
          { day: 1, kind: "buy", at: b1 },
          { day: 3, kind: "buy", at: b2 },
          { day: 4, kind: "sell", at: s1 },
          { day: 5, kind: "sell", at: s2 },
        ]}
        cellHl={[
          { day: 1, at: b1, color: C.cyan },
          { day: 3, at: b2, color: C.cyan },
          { day: 4, at: s1, color: C.mint },
          { day: 5, at: s2, color: C.mint },
        ]}
      />
      <Tag at={ballAt} until={T.s.c - 12} x={g.x} y={262}>
        <Label color={C.text} size={30}>
          ONE STOCK · <span style={{ color: C.cyan }}>EVERY FUTURE PRICE</span>
        </Label>
      </Tag>
      {/* crystal ball */}
      {ballO > 0 ? (
        <div style={{ position: "absolute", left: 1440, top: 380, width: 300, opacity: ballO, translate: `0px ${(1 - prog(f, ballAt, 16, SOFT)) * 20}px`, textAlign: "center" }}>
          <svg width={300} height={250} style={{ display: "block" }}>
            <defs>
              <radialGradient id="r3ball" cx="38%" cy="34%" r="70%">
                <stop offset="0%" stopColor={alpha(C.text, 0.9)} />
                <stop offset="22%" stopColor={alpha(C.cyan, 0.75)} />
                <stop offset="70%" stopColor={alpha(C.violet, 0.35)} />
                <stop offset="100%" stopColor={alpha(C.bgDeep, 0.9)} />
              </radialGradient>
            </defs>
            <ellipse cx={150} cy={226} rx={92} ry={14} fill={alpha(C.cyan, 0.15 + 0.1 * pulse(f, 40))} />
            <circle cx={150} cy={118} r={100} fill="url(#r3ball)" stroke={alpha(C.cyan, 0.8)} strokeWidth={3} style={{ filter: `drop-shadow(0 0 ${22 + 12 * pulse(f, 40)}px ${alpha(C.cyan, 0.5)})` }} />
            <polyline points="80,150 108,128 128,140 152,104 176,116 214,80" fill="none" stroke={C.bg} strokeWidth={6} strokeLinejoin="round" opacity={0.75} />
          </svg>
          <div style={{ ...HEAD, fontSize: 24, color: C.cyan, marginTop: 8 }}>THE CRYSTAL BALL</div>
        </div>
      ) : null}
      {/* one move a day */}
      <Tag at={T.s.c} until={marketOut} x={g.x} y={262}>
        <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
          <Label color={C.text} size={30}>
            ONE MOVE A DAY:
          </Label>
          <span style={{ opacity: prog(f, buyChip, 10), translate: `0px ${(1 - prog(f, buyChip, 12, SOFT)) * 12}px` }}>
            <Chip text="▲ BUY ONE SHARE" color={C.cyan} size={26} />
          </span>
          <span style={{ opacity: prog(f, sellChip, 10), translate: `0px ${(1 - prog(f, sellChip, 12, SOFT)) * 12}px` }}>
            <Chip text="▼ SELL ONE SHARE" color={C.mint} size={26} />
          </span>
          <span style={{ opacity: prog(f, sitChip, 10), translate: `0px ${(1 - prog(f, sitChip, 12, SOFT)) * 12}px` }}>
            <Chip text="— SIT OUT" color={C.muted} size={26} />
          </span>
        </div>
      </Tag>
      {/* shares held + money */}
      <Tag at={holdAt} until={marketOut} x={1440} y={360}>
        <Label>SHARES HELD</Label>
        <Morph
          states={[
            { at: -1e6, text: <Big>0</Big> },
            { at: b1, text: <Big color={C.cyan}>1</Big> },
            { at: b2, text: <Big color={C.cyan}>2</Big> },
            { at: s1, text: <Big color={C.cyan}>1</Big> },
            { at: s2, text: <Big color={C.mint}>0 ✓</Big> },
          ]}
        />
      </Tag>
      <Profit
        x={1440}
        y={560}
        at={holdAt}
        until={marketOut}
        label="MONEY"
        states={[
          { at: -1e6, v: 0 },
          { at: b1, v: -1 },
          { at: b2, v: -3 },
          { at: s1, v: 5 },
          { at: s2, v: 11 },
        ]}
      />
      <Tag at={mostAt} until={marketOut} x={1440} y={718}>
        <Chip text="THE BEST PLAN · PROFIT 11" color={C.mint} solid size={24} />
      </Tag>

      {/* ---------------- 300,000 days ---------------- */}
      {skyO > 0 ? (
        <div style={{ ...FULL, opacity: skyO }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            {SKY.map((h, k) => {
              const show = sweep * SKY.length - k;
              if (show <= 0) return null;
              const t = Math.min(1, show / 6);
              return <rect key={k} x={150 + k * 7} y={880 - h * t} width={5} height={h * t} fill={alpha(k % 9 === 0 ? C.red : C.text, k % 9 === 0 ? 0.5 : 0.22)} />;
            })}
            <line x1={140} x2={1780} y1={881} y2={881} stroke={C.line} strokeWidth={3} />
          </svg>
          <div style={{ position: "absolute", left: 0, width: 1920, top: 236, textAlign: "center", opacity: prog(f, skyAt, 12), translate: `0px ${(1 - prog(f, skyAt, 14, SOFT)) * 16}px` }}>
            <Big size={128}>
              UP TO <span style={{ color: C.red }}>300,000</span> DAYS
            </Big>
            <div style={{ ...HEAD, fontSize: 28, color: C.muted, marginTop: 8 }}>N ≤ 3 · 10⁵ · ONE MOVE EACH DAY</div>
          </div>
        </div>
      ) : null}

      {/* ---------------- 3^N move lists ---------------- */}
      {treeO > 0 ? (
        <div style={{ ...FULL, opacity: treeO }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            {[1, 2, 3].map((L) =>
              Array.from({ length: 3 ** L }).map((_, j) => {
                const t = prog(f, lvAt[L] + (j % 3) * 2, 12, EASE_IN_OUT);
                if (t <= 0) return null;
                const W = 700;
                const px = 170 + ((Math.floor(j / 3) + 0.5) * W) / 3 ** (L - 1);
                const py = 340 + (L - 1) * 150;
                const cx = 170 + ((j + 0.5) * W) / 3 ** L;
                const cy = 340 + L * 150;
                const col = [C.cyan, C.mint, C.muted][j % 3];
                return (
                  <g key={`${L}-${j}`}>
                    <line x1={px} y1={py} x2={mix(px, cx, t)} y2={mix(py, cy, t)} stroke={alpha(col, 0.8)} strokeWidth={L === 1 ? 4 : 2.5} />
                    <circle cx={cx} cy={cy} r={(L === 3 ? 6 : 10) * t} fill={col} />
                  </g>
                );
              }),
            )}
            <circle cx={520} cy={340} r={12 * prog(f, lvAt[0], 10, SOFT)} fill={C.text} />
          </svg>
          {[
            { t: "BUY", c: C.cyan, x: 170 + 700 / 6 - 34 },
            { t: "SELL", c: C.mint, x: 520 + 10 },
            { t: "SIT", c: C.muted, x: 170 + (5 * 700) / 6 + 6 },
          ].map((e, k) => (
            <div key={e.t} style={{ position: "absolute", left: e.x, top: 400, opacity: prog(f, lvAt[1] + k * 2 + 6, 10), ...HEAD, fontSize: 22, color: e.c }}>
              {e.t}
            </div>
          ))}
          <div style={{ position: "absolute", left: 170, top: 818, width: 700, textAlign: "center", opacity: prog(f, lvAt[3] + 10, 12), ...HEAD, fontSize: 26, color: C.muted }}>
            3 DAYS → 27 MOVE LISTS
          </div>
          <div style={{ position: "absolute", left: 1000, top: 300, opacity: prog(f, powAt, 12), translate: `0px ${(1 - prog(f, powAt, 14, SOFT)) * 16}px` }}>
            <Big size={120}>
              3<sup style={{ fontSize: 70 }}>N</sup> <span style={{ color: C.muted, fontSize: 70 }}>MOVE LISTS</span>
            </Big>
          </div>
          <div style={{ position: "absolute", left: 1000, top: 470, opacity: prog(f, fortyAt, 12), translate: `0px ${(1 - prog(f, fortyAt, 14, SOFT)) * 16}px` }}>
            <Label>N = 40 DAYS</Label>
            <Big size={96} color={C.red}>
              ≈ 1.2 · 10<sup style={{ fontSize: 56 }}>19</sup>
            </Big>
            <div style={{ ...HEAD, fontSize: 24, color: C.text, marginTop: 4, opacity: prog(f, billAt, 10) }}>TWELVE BILLION BILLION</div>
          </div>
          <div style={{ position: "absolute", left: 1000, top: 680, opacity: prog(f, fullAt, 12), translate: `0px ${(1 - prog(f, fullAt, 14, SOFT)) * 16}px` }}>
            <Label>N = 300,000 DAYS · JUST WRITING THE COUNT DOWN</Label>
            <Big size={96} color={C.red}>
              <span style={{ opacity: prog(f, digAt, 10) }}>143,137 DIGITS</span>
            </Big>
          </div>
        </div>
      ) : null}

      {/* ---------------- DP: still a wall ---------------- */}
      {wallO > 0 ? (
        <div style={{ ...FULL, opacity: wallO }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            {Array.from({ length: 21 }).map((_, i) =>
              Array.from({ length: Math.min(i, 20 - i) + 1 }).map((__, s) => {
                const t = prog(f, dpAt + 6 + i * 2.2 + s * 0.6, 8);
                if (t <= 0) return null;
                return <rect key={`${i}-${s}`} x={170 + i * 34} y={800 - (s + 1) * 34} width={31} height={31} fill={alpha(C.amber, 0.12 + 0.28 * t)} stroke={alpha(C.amber, 0.7)} strokeWidth={1.5} opacity={t} />;
              }),
            )}
          </svg>
          <div style={{ position: "absolute", left: 170, top: 380, opacity: prog(f, dpAt + 4, 12) }}>
            <Label color={C.amber}>DYNAMIC PROGRAMMING · DAY × SHARES HELD</Label>
          </div>
          <div style={{ position: "absolute", left: 170, top: 812, width: 714, display: "flex", justifyContent: "space-between", opacity: prog(f, dpAt + 10, 12), ...HEAD, fontSize: 22, color: C.muted }}>
            <span>DAY 1</span>
            <span>DAY N →</span>
          </div>
          <div style={{ position: "absolute", left: 1000, top: 300, opacity: prog(f, statesAt, 12), translate: `0px ${(1 - prog(f, statesAt, 14, SOFT)) * 16}px` }}>
            <Label>ABOUT N² / 4 STATES</Label>
            <Big size={104} color={C.amber}>
              ≈ 2.25 · 10<sup style={{ fontSize: 60 }}>10</sup>
            </Big>
          </div>
          <div style={{ position: "absolute", left: 1000, top: 520, opacity: prog(f, pyAt, 12) }}>
            <Label>PYTHON · ABOUT 10⁷ STEPS A SECOND</Label>
          </div>
          <div style={{ position: "absolute", left: 1000, top: 562, height: 56, width: 780 * barT, background: `linear-gradient(90deg, ${C.red}, ${alpha(C.red, 0.55)})`, opacity: prog(f, pyAt, 8) }} />
          <div style={{ position: "absolute", left: 1024, top: 572, ...HEAD, fontSize: 32, color: C.bg, opacity: prog(f, pyAt + 30, 12) }}>≈ 2,250 S · OVER HALF AN HOUR →</div>
          <div style={{ position: "absolute", left: 1000, top: 660, opacity: prog(f, secAt, 12) }}>
            <Label>YOUR TIME LIMIT</Label>
          </div>
          <div style={{ position: "absolute", left: 1000, top: 702, height: 56, width: 6 * prog(f, secAt + 4, 10), background: C.mint, boxShadow: `0 0 18px ${alpha(C.mint, 0.7)}` }} />
          <div style={{ position: "absolute", left: 1030, top: 706, ...HEAD, fontSize: 40, color: C.mint, opacity: prog(f, secAt + 6, 12) }}>2 SECONDS</div>
          <Stamp text="THE WALL" at={secAt + 24} x={1330} y={790} size={104} rotate={-6} />
        </div>
      ) : null}

      {/* ---------------- the boss + the ladder ---------------- */}
      {bossO > 0 ? (
        <div style={{ ...FULL, opacity: bossO }}>
          <div
            style={{
              position: "absolute",
              left: 170,
              top: 300,
              width: 800,
              padding: "34px 40px",
              boxSizing: "border-box",
              background: `linear-gradient(150deg, ${alpha(C.red, 0.16)}, ${C.panelSolid} 60%)`,
              border: `3px solid ${C.red}`,
              clipPath: cut(26),
              translate: `0px ${(1 - prog(f, bossAt, 16, SOFT)) * 30}px`,
            }}
          >
            <div style={{ ...HEAD, fontSize: 28, color: C.red }}>BOSS · CODEFORCES 865D</div>
            <div style={{ fontFamily: FONT.display, fontSize: 98, lineHeight: 1, color: C.text, marginTop: 10, whiteSpace: "nowrap" }}>BUY LOW SELL HIGH</div>
            <div style={{ display: "flex", gap: 14, marginTop: 22, flexWrap: "wrap" }}>
              <Chip text="RATED 2400" color={C.red} solid size={26} />
              <Chip text="2 SECONDS" color={C.text} size={26} />
              <Chip text="N ≤ 3·10⁵ · pᵢ ≤ 10⁶" color={C.text} size={26} />
            </div>
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.muted, marginTop: 26, opacity: prog(f, T.word("h", "Don't fight it head on"), 12) }}>Don't fight it head on.</div>
          </div>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: prog(f, rungsAt - 10, 14) }}>
            <line x1={1180} x2={1180} y1={280} y2={880} stroke={alpha(C.text, 0.3)} strokeWidth={6} />
            <line x1={1720} x2={1720} y1={280} y2={880} stroke={alpha(C.text, 0.3)} strokeWidth={6} />
          </svg>
          {RUNGS.map((r, i) => {
            const t = prog(f, rungsAt + i * 7, 12, SOFT);
            return (
              <div
                key={r.n}
                style={{
                  position: "absolute",
                  left: 1150,
                  top: 760 - i * 140,
                  width: 600,
                  height: 80,
                  display: "flex",
                  alignItems: "center",
                  gap: 22,
                  padding: "0 26px",
                  boxSizing: "border-box",
                  background: mixCss(C.panel, alpha(C.mint, 0.12), t),
                  border: `3px solid ${mixCss(C.line, C.mint, t)}`,
                  clipPath: cut(12),
                  opacity: 0.35 + 0.65 * t,
                  translate: `${(1 - t) * 30}px 0px`,
                }}
              >
                <span style={{ fontFamily: FONT.display, fontSize: 50, color: C.mint, lineHeight: 1 }}>R{r.n}</span>
                <span style={{ ...HEAD, fontSize: 30, color: C.text }}>{r.name}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* ---------------- the gut check ---------------- */}
      <Chart geo={gp} prices={PRE_P} at={T.s.i} reveal={preRv} />
      <Tag at={T.s.i + 4} x={960} y={262} center>
        <Morph
          states={[
            { at: T.s.i + 4, text: <div style={{ ...HEAD, fontSize: 40, color: C.text, width: 1100, textAlign: "center" }}>GUT CHECK · FOUR DAYS</div> },
            {
              at: ruleAt,
              text: (
                <div style={{ ...HEAD, fontSize: 40, color: C.text, width: 1100, textAlign: "center" }}>
                  ONE MOVE A DAY · <span style={{ color: C.mint }}>END WITH 0 SHARES</span>
                </div>
              ),
            },
            { at: qAt, text: <div style={{ ...HEAD, fontSize: 40, color: C.amber, width: 1100, textAlign: "center" }}>BEST PROFIT = ?</div> },
          ]}
        />
      </Tag>
      {f >= qAt ? (
        <div style={{ position: "absolute", left: 1500, top: 420, fontFamily: FONT.display, fontSize: 220, lineHeight: 1, color: C.amber, opacity: prog(f, qAt, 12), scale: String(0.7 + 0.3 * prog(f, qAt, 14, SOFT)), textShadow: `0 0 ${24 + 24 * pulse(f, 30)}px ${alpha(C.amber, 0.6)}` }}>?</div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 02 · RUNG 1 — ONE TRADE                                                  *
 * ======================================================================= */
const R1_P = [4, 2, 9, 1, 5];
const R1_CODE = `def max_profit(prices):
    low = prices[0]
    best = 0
    for p in prices[1:]:
        best = max(best, p - low)
        low = min(low, p)
    return best`;

export const R1: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const slide = prog(f, T.s.c - 22, 26, EASE_IN_OUT);
  const g: ChartGeo = { x: mix(510, 150, slide), y: 330, w: 900, h: 330, lo: 0, hi: 10 };
  // b: fix the sell day
  const fixAt = T.word("b", "Fix the sell day first");
  const beforeAt = T.word("b", "If you sell today");
  const cheapAt = T.word("b", "the cheapest price before today");
  const bOut = T.s.c;
  // c: carry low
  const walkAt = T.word("c", "So walk left to right");
  const lowAt = T.word("c", "low, the cheapest price so far");
  // d: the trace
  const d1 = T.s.d;
  const d2 = T.word("d", "Then two: a new low");
  const d2low = T.word("d", "a new low");
  const d3 = T.word("d", "Nine: sell for nine minus two, seven");
  const d3sell = T.word("d", "sell for nine minus two");
  const d3best = T.word("d", "seven");
  const d4 = T.word("d", "Then one: a lower low, but too late");
  const d4low = T.word("d", "a lower low");
  const d4late = T.word("d", "but too late");
  const d5 = T.word("d", "Five minus one is only four");
  const dBest = T.word("d", "Best: seven");
  // e: code
  const codeAt = T.s.e;
  const shapeAt = T.word("e", "every sale wants the cheapest earlier buy");
  const varsO = vis(f, walkAt, codeAt, 12, 10);
  return (
    <>
      <Chart
        geo={g}
        prices={R1_P}
        at={T.s.a + 6}
        draw={30}
        opacity={1 - 0.35 * prog(f, shapeAt, 14)}
        washes={[
          { a: 2, b: 2, at: fixAt, until: bOut, color: C.red, label: "SELL TODAY" },
          { a: 0, b: 1, at: beforeAt, until: bOut, color: C.cyan, label: "BEFORE TODAY" },
        ]}
        markers={[
          { day: 2, kind: "sell", at: fixAt + 8, until: bOut },
          { day: 1, kind: "buy", at: cheapAt + 6, until: bOut },
          { day: 2, kind: "sell", at: d3sell, until: d4 },
          { day: 2, kind: "sell", at: dBest },
          { day: 1, kind: "buy", at: dBest },
        ]}
        trades={[
          { a: 1, b: 2, at: cheapAt + 14, until: bOut, label: "+7" },
          { a: 1, b: 2, at: d3sell, until: d4, label: "+7" },
          { a: 3, b: 4, at: d5, until: dBest, label: "+4", color: C.muted },
          { a: 1, b: 2, at: dBest + 2, label: "+7" },
        ]}
        cellHl={[
          { day: 1, at: cheapAt, until: bOut, color: C.cyan },
          { day: 2, at: fixAt, until: bOut, color: C.red },
        ]}
        cursor={[
          { day: 0, at: walkAt },
          { day: 1, at: d2 },
          { day: 2, at: d3 },
          { day: 3, at: d4 },
          { day: 4, at: d5 },
        ]}
        cursorUntil={dBest}
        low={[
          { p: 4, at: lowAt },
          { p: 2, at: d2low },
          { p: 1, at: d4low },
        ]}
        lowUntil={dBest}
      />
      <Tag at={T.s.a + 10} until={T.s.b - 14} x={g.x} y={250}>
        <div style={{ display: "flex", gap: 14 }}>
          <Chip text="BUY ONCE" color={C.cyan} size={24} />
          <Chip text="SELL LATER" color={C.mint} size={24} />
          <Chip text="OR DON'T TRADE · 0" color={C.muted} size={24} />
        </div>
      </Tag>
      <Tag at={T.s.a + 16} until={codeAt} x={1180} y={252}>
        <Label size={22}>PRACTICE · LEETCODE 121</Label>
      </Tag>
      <Tag at={d4late} until={d5} x={g.x + g.w + 14} y={priceY(g, 1) + 14}>
        <div style={{ ...HEAD, fontSize: 22, color: C.cyan }}>TOO LATE FOR THE 9</div>
      </Tag>
      {/* variables */}
      {varsO > 0 ? (
        <div style={{ ...FULL, opacity: varsO }}>
          <div style={{ position: "absolute", left: 1180, top: 330, display: "flex", gap: 70 }}>
            <div>
              <div style={{ ...MONO, fontSize: 34, color: C.cyan }}>low</div>
              <Morph
                states={[
                  { at: -1e6, text: <Big color={C.cyan}>4</Big> },
                  { at: d2low, text: <Big color={C.cyan}>2</Big> },
                  { at: d4low, text: <Big color={C.cyan}>1</Big> },
                ]}
              />
            </div>
            <div>
              <div style={{ ...MONO, fontSize: 34, color: C.mint }}>best</div>
              <Morph
                states={[
                  { at: -1e6, text: <Big color={C.mint}>0</Big> },
                  { at: d3best, text: <Big color={C.mint}>7</Big> },
                ]}
              />
            </div>
          </div>
          <div style={{ position: "absolute", left: 1180, top: 520, ...HEAD, fontSize: 24, color: C.muted, opacity: prog(f, lowAt, 12) }}>SELL TODAY = p − low</div>
          <div style={{ position: "absolute", left: 1180, top: 560 }}>
            <Morph
              states={[
                { at: -1e6, text: <span /> },
                { at: d1 + 2, text: <div style={{ ...MONO, fontSize: 40, color: C.muted }}>day 1: nothing to sell</div> },
                { at: d2, text: <div style={{ ...MONO, fontSize: 40, color: C.muted }}>2 − 4 &lt; 0 · skip</div> },
                { at: d3sell, text: <div style={{ ...MONO, fontSize: 40, color: C.mint }}>9 − 2 = 7 ✓ best</div> },
                { at: d4, text: <div style={{ ...MONO, fontSize: 40, color: C.muted }}>1 − 2 &lt; 0 · new low</div> },
                { at: d5, text: <div style={{ ...MONO, fontSize: 40, color: C.muted }}>5 − 1 = 4 &lt; 7</div> },
                { at: dBest, text: <div style={{ ...MONO, fontSize: 40, color: C.mint }}>answer: 7</div> },
              ]}
            />
          </div>
        </div>
      ) : null}
      <CodeBlock
        x={1120}
        y={290}
        w={690}
        fontSize={28}
        title="one_trade.py  ·  LeetCode 121"
        code={R1_CODE}
        appearAt={codeAt}
        keys={[
          { at: codeAt, reveal: 7, hl: [4, 5, 6], color: C.cyan, tag: "ONE PASS" },
          { at: shapeAt, hl: [5], color: C.mint, tag: "SELL VS THE CHEAPEST" },
        ]}
      />
      <Tag at={T.word("e", "One pass, O(n)") + 10} x={1120} y={720}>
        <div style={{ display: "flex", gap: 14 }}>
          <Chip text="ONE PASS · O(n)" color={C.mint} size={24} />
          <Chip text="O(1) MEMORY" color={C.text} size={24} />
        </div>
      </Tag>
      <Tag at={shapeAt} x={150} y={812}>
        <div style={{ ...HEAD, fontSize: 44, color: C.text }}>
          EVERY SALE <span style={{ color: C.mint }}>WANTS</span> THE <span style={{ color: C.cyan }}>CHEAPEST EARLIER BUY</span>
        </div>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 03 · RUNG 2 — EVERY RISE COUNTS                                          *
 * ======================================================================= */
const R2_P = [2, 5, 9, 4, 6];
const CP2_P = [3, 7, 12];

export const R2: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const slide = prog(f, T.s.b - 16, 24, EASE_IN_OUT);
  const g: ChartGeo = { x: mix(510, 150, slide), y: 330, w: 900, h: 330, lo: 0, hi: 10 };
  const rv = [T.word("b", "two"), T.word("b", "five"), T.word("b", "nine"), T.word("b", "four"), T.word("b", "six")];
  const buy2 = T.word("b", "buy at two");
  const sell9 = T.word("b", "sell at nine");
  const sevenAt = T.word("b", "Seven.");
  const splitAt = T.s.c;
  const sell5 = T.word("c", "Sell at five");
  const back5 = T.word("c", "then buy right back at five");
  const stillAt = T.word("c", "Still seven");
  const cancelAt = T.s.d;
  const pinAt = T.word("d", "Pin it to the wall");
  const stepsAt = T.s.e;
  const upAt = T.word("e", "Take every step up");
  const downAt = T.word("e", "Skip every step down");
  const sumAt = T.s.f;
  const plus4 = T.word("f", "plus four");
  const plus2 = T.word("f", "plus two");
  const nineAt = T.word("f", "Nine.");
  const mainOut = T.s.g;
  // cp2 + answer
  const g2: ChartGeo = { x: 230, y: 360, w: 690, h: 300, lo: 0, hi: 14 };
  const backAt = T.s.h;
  const sell12 = T.word("h", "and sell at twelve");
  const eqAt = T.word("h", "Seven minus three");
  const eq2 = T.word("h", "plus twelve minus seven");
  const eq3 = T.word("h", "is nine, the same as holding");
  const undoAt = T.word("h", "Buying back undoes the sale");
  const eqO = vis(f, sevenAt, stepsAt, 12, 10);
  const noopO = vis(f, cancelAt + 6, stepsAt, 12, 10);
  return (
    <>
      <Tag at={T.s.a + 8} until={T.s.b} x={g.x} y={250}>
        <div style={{ display: "flex", gap: 14 }}>
          <Chip text="TRADE AS OFTEN AS YOU LIKE" color={C.text} size={24} />
          <Chip text="HOLD AT MOST 1 SHARE" color={C.amber} size={24} />
        </div>
      </Tag>
      <Tag at={T.s.a + 16} until={mainOut} x={1240} y={252}>
        <Label size={22}>PRACTICE · LEETCODE 122</Label>
      </Tag>
      <Chart
        geo={g}
        prices={R2_P}
        at={T.s.a + 4}
        reveal={rv.map((r, i) => Math.min(r, T.s.a + 30 + i * 8))}
        until={mainOut}
        markers={[
          { day: 0, kind: "buy", at: buy2, until: stepsAt },
          { day: 2, kind: "sell", at: sell9, until: stepsAt },
          { day: 1, kind: "sell", at: sell5, until: cancelAt + 4 },
          { day: 1, kind: "buy", at: back5, until: cancelAt + 4 },
        ]}
        trades={[
          { a: 0, b: 2, at: sell9 + 2, until: back5 + 6, label: "+7" },
          { a: 0, b: 1, at: back5 + 4, until: stepsAt, label: "+3" },
          { a: 1, b: 2, at: back5 + 12, until: stepsAt, label: "+4" },
        ]}
        cellHl={rv.map((r, i) => ({ day: i, at: r, until: r + 14, color: C.text }))}
        steps={[
          { i: 0, at: sell9 + 4, until: stepsAt, color: C.mint },
          { i: 1, at: sell9 + 10, until: stepsAt, color: C.mint },
          { i: 0, at: stepsAt + 6, color: C.text, label: "+3", until: upAt },
          { i: 1, at: stepsAt + 12, color: C.text, label: "+4", until: upAt },
          { i: 2, at: stepsAt + 18, color: C.text, label: "−5", until: downAt },
          { i: 3, at: stepsAt + 24, color: C.text, label: "+2", until: upAt },
          { i: 0, at: upAt, color: C.mint, label: "+3" },
          { i: 1, at: upAt + 4, color: C.mint, label: "+4" },
          { i: 3, at: upAt + 8, color: C.mint, label: "+2" },
          { i: 2, at: downAt, color: C.red, label: "−5 · SKIP", skip: true },
        ]}
      />
      {/* "Now split it.": a cut through day 2 */}
      {(() => {
        const t = vis(f, splitAt, cancelAt + 8, 10, 12);
        if (t <= 0) return null;
        const x = dayX(g, 5, 1);
        const top = g.y - 24;
        return (
          <div style={{ ...FULL, opacity: t }}>
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              <line x1={x} x2={x} y1={mix(g.y + g.h, top, prog(f, splitAt, 16, EASE_IN_OUT))} y2={g.y + g.h} stroke={C.amber} strokeWidth={3} strokeDasharray="10 8" />
            </svg>
            <div style={{ position: "absolute", left: x, top: top - 34, translate: "-50% 0px", ...HEAD, fontSize: 22, color: C.amber }}>SPLIT</div>
          </div>
        );
      })()}
      {/* the two 5s cancel on the chart */}
      {noopO > 0 ? (
        <div style={{ ...FULL, opacity: noopO }}>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <circle cx={dayX(g, 5, 1)} cy={priceY(g, 5)} r={20 + 30 * prog(f, cancelAt + 2, 16, SOFT)} fill="none" stroke={C.amber} strokeWidth={4} opacity={1 - 0.6 * prog(f, cancelAt + 10, 16)} />
          </svg>
          <div style={{ position: "absolute", left: dayX(g, 5, 1) - 26, top: priceY(g, 5) - 112, translate: "-100% 0px", opacity: prog(f, cancelAt + 8, 12), textAlign: "right" }}>
            <div style={{ fontFamily: FONT.display, fontSize: 44, lineHeight: 1, color: C.amber }}>NO-OP</div>
            <div style={{ ...HEAD, fontSize: 20, color: C.amber, marginTop: 2 }}>SELL 5 + BUY 5</div>
          </div>
        </div>
      ) : null}
      {/* equation panel */}
      {eqO > 0 ? (
        <div style={{ ...FULL, opacity: eqO }}>
          <div style={{ position: "absolute", left: 1240, top: 520 }}>
            <Morph
              states={[
                { at: -1e6, text: <div style={{ ...MONO, fontSize: 52, color: C.text }}>9 − 2 = <span style={{ color: C.mint }}>7</span></div> },
                {
                  at: stillAt,
                  text: (
                    <div style={{ ...MONO, fontSize: 46, color: C.text }}>
                      (<Cancel at={cancelAt}>5</Cancel> − 2) + (9 − <Cancel at={cancelAt}>5</Cancel>)
                      <div style={{ marginTop: 6 }}>
                        = <span style={{ color: C.mint }}>7</span> <span style={{ color: C.muted, fontSize: 30 }}>still</span>
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        </div>
      ) : null}
      <NoOpPin x={1250} y={300} at={pinAt} until={mainOut} w={520} />
      {/* steps → sum */}
      <Profit
        x={1250}
        y={560}
        at={sumAt}
        until={mainOut}
        label="SUM OF THE UP-STEPS"
        states={[
          { at: -1e6, v: 3 },
          { at: plus4, v: 7 },
          { at: plus2, v: 9 },
        ]}
      />
      <Tag at={plus4 - 4} until={mainOut} x={1250} y={730}>
        <div style={{ ...MONO, fontSize: 40, color: C.muted }}>
          3 + 4<span style={{ opacity: prog(f, plus2, 10) }}> + 2</span>
          <span style={{ color: C.mint, opacity: prog(f, nineAt, 10) }}> = 9</span>
        </div>
      </Tag>

      {/* ---------------- your turn: 3, 7, 12 ---------------- */}
      <Chart
        geo={g2}
        prices={CP2_P}
        at={T.s.g + 4}
        draw={16}
        markers={[
          { day: 0, kind: "buy", at: T.s.g + 10 },
          { day: 1, kind: "sell", at: T.s.g + 18 },
          { day: 1, kind: "buy", at: backAt, label: "BUY BACK" },
          { day: 2, kind: "sell", at: sell12 },
        ]}
        trades={[
          { a: 0, b: 1, at: T.s.g + 20, label: "+4" },
          { a: 1, b: 2, at: sell12 + 2, label: "+5" },
        ]}
      />
      <Tag at={T.s.g + 8} until={backAt} x={1080} y={360}>
        <div style={{ ...HEAD, fontSize: 32, color: C.text, lineHeight: 1.5 }}>
          BOUGHT AT 3 · SOLD AT 7
          <br />
          <span style={{ color: C.amber }}>THEN IT CLIMBS TO 12</span>
        </div>
      </Tag>
      <Tag at={eqAt} x={1080} y={380}>
        <div style={{ ...MONO, fontSize: 46, color: C.text }}>
          (<Cancel at={undoAt}>7</Cancel> − 3)<span style={{ opacity: prog(f, eq2, 10) }}> + (12 − <Cancel at={undoAt}>7</Cancel>)</span>
        </div>
        <div style={{ ...MONO, fontSize: 46, color: C.text, marginTop: 10, opacity: prog(f, eq3, 10) }}>
          = <span style={{ color: C.mint }}>9</span> = 12 − 3 <span style={{ ...HEAD, fontSize: 26, color: C.muted }}>· SAME AS HOLDING</span>
        </div>
      </Tag>
      <NoOpPin x={1090} y={600} at={undoAt} w={520} glowAt={undoAt} />
    </>
  );
};

/* ======================================================================= *
 * 04 · RUNG 3 — CHEAPEST OFFER FIRST                                       *
 * ======================================================================= */
const R3_EV: Ev[] = [
  { kind: "offer", p: 5 },
  { kind: "offer", p: 2 },
  { kind: "offer", p: 8 },
  { kind: "customer", p: 6 },
  { kind: "offer", p: 3 },
  { kind: "customer", p: 1 },
  { kind: "customer", p: 9 },
];

export const R3: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TX = 229;
  const TY = 290;
  const card = (i: number): [number, number] => [tapeCX(TX, i), TY + TAPE.ch / 2];
  const tapeAt = T.s.a + 2;
  const offerAt = T.word("b", "An offer: you may buy one share at its price");
  const custAt = T.word("b", "A customer: they pay their price");
  const whichAt = T.s.c;
  const cheapAt = T.word("c", "The cheapest offer still open");
  // d: exchange argument
  const safeAt = T.s.d;
  const sayAt = T.word("d", "Say a best plan gives this customer a pricier share");
  const swapAt = T.word("d", "Swap in the cheapest");
  const laterAt = T.word("d", "If a later customer had it");
  const legalAt = T.word("d", "Still legal, never more expensive");
  // e: heap
  const scanAt = T.word("e", "so don't scan them every time");
  const heapAt = T.word("e", "A min-heap keeps the cheapest at the front");
  const costAt = T.word("e", "Push and pop cost O(log n)");
  // f: the run
  const runAt = T.s.f;
  const f5 = runAt;
  const f2 = T.word("f", "two and eight");
  const f8 = T.word("f", "eight");
  const c6 = T.word("f", "A customer pays six");
  const pop2 = T.word("f", "pop the two");
  const plus4 = T.word("f", "Plus four");
  const o3 = T.word("f", "An offer at three");
  const c1 = T.word("f", "A customer pays one, and you must sell");
  const pop3 = T.word("f", "pop the three");
  const minus2 = T.word("f", "Minus two");
  const c9 = T.word("f", "A customer pays nine");
  const pop5 = T.word("f", "pop the five");
  const sixAt = T.word("f", "Profit, six");
  const items: TItem[] = [
    { id: "o5", p: 5, kind: "offer", in: whichAt + 8, from: card(0), out: pop5, to: card(6) },
    { id: "o2", p: 2, kind: "offer", in: whichAt + 14, from: card(1), out: pop2, to: card(3) },
    { id: "o8", p: 8, kind: "offer", in: whichAt + 20, from: card(2) },
    { id: "o3", p: 3, kind: "offer", in: o3 + 4, from: card(4), out: pop3, to: card(5) },
  ];
  const trayX = 229;
  const trayY = 590;
  const exO = vis(f, safeAt, T.s.e, 14, 12);
  // exchange diagram geometry (right panel)
  const PX = 1060;
  const PY = 480;
  const offA: [number, number] = [PX + 170, PY + 150]; // cheapest (2)
  const offB: [number, number] = [PX + 170, PY + 300]; // pricier (5)
  const cusA: [number, number] = [PX + 560, PY + 150]; // now (6)
  const cusB: [number, number] = [PX + 560, PY + 300]; // later (9)
  const k1 = prog(f, swapAt, 16, EASE_IN_OUT);
  const k2 = prog(f, laterAt, 16, EASE_IN_OUT);
  // arrow 1 ends at NOW: starts from the pricier, swaps to the cheapest; arrow 2 ends at LATER: from the cheapest → the pricier
  const a1from: [number, number] = [offB[0] + 60, mix(offB[1], offA[1], k1)];
  const a2from: [number, number] = [offA[0] + 60, mix(offA[1], offB[1], k2)];
  const arrowO = prog(f, sayAt + 4, 12);
  return (
    <>
      <Tape
        x={TX}
        y={TY}
        events={R3_EV}
        at={tapeAt}
        stagger={6}
        glow={[
          { kind: "offer", at: offerAt, until: custAt + 20 },
          { kind: "customer", at: custAt, until: whichAt + 4 },
        ]}
        notes={[
          ...[0, 1, 2, 4].map((i) => ({ i, at: offerAt + 4, until: whichAt, text: "MAY BUY", color: C.cyan })),
          ...[3, 5, 6].map((i) => ({ i, at: custAt + 4, until: whichAt, text: "MUST SELL", color: C.mint })),
          { i: 3, at: pop2 + 14, text: "+4", color: C.mint },
          { i: 5, at: pop3 + 14, text: "−2", color: C.red },
          { i: 6, at: pop5 + 14, text: "+4", color: C.mint },
        ]}
        focus={[{ i: 3, at: whichAt, until: runAt, color: C.red }]}
        cursor={[
          { i: 0, at: f5 },
          { i: 1, at: f2 },
          { i: 2, at: f8 },
          { i: 3, at: c6 },
          { i: 4, at: o3 },
          { i: 5, at: c1 },
          { i: 6, at: c9 },
        ]}
        done={[
          { i: 0, at: f2 },
          { i: 1, at: f8 },
          { i: 2, at: c6 },
          { i: 3, at: o3 },
          { i: 4, at: c1 },
          { i: 5, at: c9 },
          { i: 6, at: sixAt + 10 },
        ]}
      />
      <Tray x={trayX} y={trayY} items={items} at={whichAt + 6} slots={4} heapAt={heapAt} />
      {/* c: the customer takes the cheapest */}
      <Arc a={[traySlotX(trayX, 1) + TRAY.sw / 2, trayY - 24]} b={[tapeCX(TX, 3) - 30, TY + TAPE.ch + 12]} at={cheapAt} until={safeAt + 10} color={C.red} lift={40} />
      <Tag at={cheapAt + 6} until={safeAt + 10} x={traySlotX(trayX, 1) + TRAY.sw / 2} y={trayY + TRAY.th + 26} center>
        <div style={{ ...HEAD, fontSize: 26, color: C.red }}>↑ THE CHEAPEST</div>
      </Tag>
      {/* e: no scanning */}
      {f >= scanAt - 2 && f < heapAt + 30 ? (
        <div
          style={{
            position: "absolute",
            left: mix(trayX + 10, trayX + 22 + 3 * (TRAY.sw + TRAY.gap) - 10, prog(f, scanAt, 30, EASE_IN_OUT)),
            top: trayY - 14,
            width: 5,
            height: TRAY.th + 28,
            background: C.red,
            boxShadow: `0 0 16px ${C.red}`,
            opacity: prog(f, scanAt, 6) * (1 - prog(f, heapAt - 4, 10, EASE_IN_OUT)),
          }}
        />
      ) : null}
      <Tag at={scanAt + 4} until={heapAt} x={trayX + 580} y={trayY + 28}>
        <div style={{ ...MONO, fontSize: 28, color: C.red }}>min(list): O(n) every time</div>
      </Tag>
      <Tag at={costAt} until={runAt} x={trayX} y={trayY + 170}>
        <div style={{ display: "flex", gap: 16 }}>
          <Chip text="heapq.heappush(h, x)" color={C.cyan} size={24} style={{ fontFamily: FONT.mono, letterSpacing: 0 }} />
          <Chip text="heapq.heappop(h)" color={C.red} size={24} style={{ fontFamily: FONT.mono, letterSpacing: 0 }} />
          <Chip text="O(log n) EACH" color={C.mint} solid size={24} />
        </div>
      </Tag>
      <Tag at={heapAt + 6} until={runAt} x={trayX + 580} y={trayY + 10}>
        <div style={{ ...HEAD, fontSize: 30, color: C.text, lineHeight: 1.3 }}>
          THE CHEAPEST
          <br />
          <span style={{ color: C.red }}>ALWAYS AT THE FRONT</span>
        </div>
      </Tag>
      <Tag at={sixAt + 6} x={traySlotX(trayX, 0) + TRAY.sw + 26} y={trayY + 34}>
        <div style={{ ...HEAD, fontSize: 26, color: C.muted }}>← THE 8 IS NEVER BOUGHT</div>
      </Tag>
      <Profit
        x={1330}
        y={560}
        at={runAt}
        states={[
          { at: -1e6, v: 0 },
          { at: plus4, v: 4 },
          { at: minus2, v: 2 },
          { at: sixAt, v: 6 },
        ]}
      />
      <Tag at={minus2 + 6} until={c9} x={1330} y={730}>
        <div style={{ ...HEAD, fontSize: 26, color: C.red }}>A FORCED LOSS · THE SMALLEST ONE</div>
      </Tag>

      {/* ---------------- d: why cheapest-first is safe ---------------- */}
      {exO > 0 ? (
        <div style={{ ...FULL, opacity: exO }}>
          <div style={{ position: "absolute", left: PX, top: PY, width: 740, height: 420, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(20) }} />
          <div style={{ position: "absolute", left: PX + 30, top: PY + 22, ...HEAD, fontSize: 26, color: C.text }}>
            WHY CHEAPEST FIRST IS <span style={{ color: C.mint }}>SAFE</span>
          </div>
          <div style={{ position: "absolute", left: PX + 70, top: PY + 74, ...HEAD, fontSize: 20, color: C.cyan }}>OFFERS</div>
          <div style={{ position: "absolute", left: PX + 470, top: PY + 74, ...HEAD, fontSize: 20, color: C.mint }}>CUSTOMERS</div>
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: arrowO }}>
            <defs>
              <marker id="r3head" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
                <path d="M 0 0 L 10 5 L 0 10 Z" fill={C.text} />
              </marker>
            </defs>
            <line x1={a1from[0]} y1={a1from[1]} x2={cusA[0] - 100} y2={cusA[1]} stroke={mixCss(C.red, C.mint, k1)} strokeWidth={5} />
            <line x1={a2from[0]} y1={a2from[1]} x2={cusB[0] - 100} y2={cusB[1]} stroke={mixCss(C.dim, C.mint, k2)} strokeWidth={5} opacity={arrowO} />
          </svg>
          {[
            { p: offA, t: "2", sub: "CHEAPEST", c: C.cyan },
            { p: offB, t: "5", sub: "PRICIER", c: C.cyan },
          ].map((o) => (
            <div key={o.t} style={{ position: "absolute", left: o.p[0] - 100, top: o.p[1] - 46 }}>
              <div style={{ width: 160, height: 92, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", boxSizing: "border-box", background: C.panel2, border: `3px solid ${o.c}`, clipPath: cut(12) }}>
                <span style={{ ...HEAD, fontSize: 18, color: C.muted }}>{o.sub}</span>
                <span style={{ ...MONO, fontSize: 44, color: C.text }}>{o.t}</span>
              </div>
            </div>
          ))}
          {[
            { p: cusA, t: "6", sub: "NOW" },
            { p: cusB, t: "9", sub: "LATER" },
          ].map((o) => (
            <div key={o.t} style={{ position: "absolute", left: o.p[0] - 100, top: o.p[1] - 46 }}>
              <div style={{ width: 236, height: 92, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px", boxSizing: "border-box", background: alpha(C.mint, 0.08), border: `3px solid ${C.mint}`, clipPath: cut(12) }}>
                <span style={{ ...HEAD, fontSize: 20, color: C.mint }}>{o.sub}</span>
                <span style={{ ...MONO, fontSize: 44, color: C.text }}>
                  <span style={{ fontSize: 22, color: C.muted }}>PAYS </span>
                  {o.t}
                </span>
              </div>
            </div>
          ))}
          <div style={{ position: "absolute", left: PX + 30, top: PY + 350, width: 690 }}>
            <Morph
              states={[
                { at: -1e6, text: <span /> },
                { at: sayAt + 6, text: <div style={{ ...HEAD, fontSize: 22, color: C.red }}>A BEST PLAN GIVES "NOW" THE PRICIER SHARE</div> },
                { at: swapAt, text: <div style={{ ...HEAD, fontSize: 22, color: C.mint }}>SWAP: "NOW" GETS THE CHEAPEST</div> },
                { at: laterAt, text: <div style={{ ...HEAD, fontSize: 22, color: C.mint }}>"LATER" GETS THE PRICIER ONE INSTEAD</div> },
                { at: legalAt, text: <div style={{ ...HEAD, fontSize: 22, color: C.mint }}>✓ STILL LEGAL · NEVER MORE EXPENSIVE</div> },
              ]}
            />
          </div>
        </div>
      ) : null}
    </>
  );
};

/* ======================================================================= *
 * 05 · RUNG 4 — THE UNDO TICKET                                            *
 * ======================================================================= */
const R4_EV: Ev[] = [
  { kind: "offer", p: 1 },
  { kind: "customer", p: 2 },
  { kind: "customer", p: 10 },
];
const CP3_EV: Ev[] = [
  { kind: "offer", p: 4 },
  { kind: "offer", p: 1 },
  { kind: "customer", p: 3 },
  { kind: "customer", p: 6 },
  { kind: "customer", p: 5 },
];
const R4_CODE = `if heap and heap[0] < price:
    profit += price - heapq.heappop(heap)
    heapq.heappush(heap, price)  # undo ticket`;

export const R4: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TX = 170;
  const TY = 300;
  const card = (i: number): [number, number] => [tapeCX(TX, i), TY + TAPE.ch / 2];
  const trayX = 170;
  const trayY = 610;
  const optAt = T.word("a", "every customer is optional");
  // b: plain greedy
  const plainAt = T.s.b;
  const bo1 = T.word("b", "An offer at one");
  const bc2 = T.word("b", "A customer pays two");
  const bsell = T.word("b", "sell, plus one");
  const bc10 = T.word("b", "A customer pays ten");
  const bnone = T.word("b", "nothing left");
  const btotal = T.word("b", "Total, one");
  const bbest = T.word("b", "But the best is nine");
  // c: the fix
  const fixAt = T.s.c;
  const csell = T.word("c", "After you sell at two");
  const cpush = T.word("c", "push two onto the heap");
  const cticket = T.word("c", "That's an undo ticket");
  // d: cash it in
  const dc10 = T.s.d;
  const dpop = T.word("d", "Pop it: plus eight");
  const dtotal = T.word("d", "Total, nine");
  // e: legal?
  const eqA = T.word("e", "Two minus one");
  const eqB = T.word("e", "plus ten minus two");
  const eqC = T.word("e", "is ten minus one");
  const twosAt = T.word("e", "The twos cancel");
  const noopAt = T.word("e", "rung two's no-op");
  // f: the real plan
  const skipAt = T.s.f;
  const shareAt = T.word("f", "and the share you bought at one");
  const realAt = T.word("f", "Every number the code prints is a real plan");
  // g/h: checkpoint
  const cpAt = T.s.g;
  const hAt = T.s.h;
  const h3 = T.word("h", "The customer paying three takes the one");
  const hTake1 = T.word("h", "takes the one");
  const hPlus2 = T.word("h", "plus two");
  const h6 = T.word("h", "The customer paying six cashes in that ticket");
  const hCash = T.word("h", "cashes in that ticket");
  const hPlus3 = T.word("h", "plus three");
  const h5 = T.word("h", "Then five takes the four");
  const hTake4 = T.word("h", "takes the four");
  const hPlus1 = T.word("h", "plus one");
  const run1Out = fixAt; // the plain run clears when the fix starts
  const items: TItem[] = [
    // plain greedy
    { id: "p1", p: 1, kind: "offer", in: bo1 + 4, from: card(0), out: bsell, to: card(1) },
    // with tickets
    { id: "q1", p: 1, kind: "offer", in: fixAt + 12, from: card(0), out: csell + 8, to: card(1) },
    { id: "t2", p: 2, kind: "ticket", in: cpush, from: card(1), out: dpop, to: card(2) },
    { id: "t10", p: 10, kind: "ticket", in: dpop + 16, from: card(2) },
  ];
  // checkpoint run
  const T2X = 441;
  const card2 = (i: number): [number, number] => [tapeCX(T2X, i), TY + TAPE.ch / 2];
  const cpItems: TItem[] = [
    { id: "c4", p: 4, kind: "offer", in: hAt + 4, from: card2(0), out: hTake4, to: card2(4) },
    { id: "c1", p: 1, kind: "offer", in: hAt + 12, from: card2(1), out: hTake1, to: card2(2) },
    { id: "k3", p: 3, kind: "ticket", in: hPlus2 + 4, from: card2(2), out: hCash, to: card2(3) },
    { id: "k6", p: 6, kind: "ticket", in: hPlus3 + 4, from: card2(3) },
    { id: "k5", p: 5, kind: "ticket", in: hPlus1 + 4, from: card2(4) },
  ];
  const mainOut = cpAt;
  return (
    <>
      {/* ---------------- the trap and the fix ---------------- */}
      <Tape
        x={TX}
        y={TY}
        events={R4_EV}
        at={T.s.a + 2}
        until={mainOut}
        cw={TAPE.cw}
        stagger={6}
        notes={[
          { i: 1, at: optAt, until: plainAt, text: "OPTIONAL", color: C.amber },
          { i: 2, at: optAt + 4, until: plainAt, text: "OPTIONAL", color: C.amber },
          { i: 1, at: bsell + 12, until: run1Out, text: "+1", color: C.mint },
          { i: 2, at: bnone, until: run1Out, text: "nothing left", color: C.red },
          { i: 1, at: csell + 18, until: skipAt, text: "+1", color: C.mint },
          { i: 2, at: dpop + 12, until: skipAt, text: "+8 · CASHED IN", color: C.amber },
        ]}
        cursor={[
          { i: 0, at: bo1 },
          { i: 1, at: bc2 },
          { i: 2, at: bc10 },
          { i: 0, at: fixAt + 8 },
          { i: 1, at: csell },
          { i: 2, at: dc10 },
        ]}
        cursorUntil={skipAt}
        skip={[{ i: 1, at: skipAt }]}
      />
      <Tray x={trayX} y={trayY} items={items} at={T.s.a + 12} until={mainOut} slots={3} />
      <Cross x={trayX + 206} y={trayY + TRAY.th / 2} at={bnone + 4} until={run1Out} label="EMPTY" />
      <Arc a={[tapeCX(TX, 0), TY - 8]} b={[tapeCX(TX, 2), TY - 8]} at={bbest} until={run1Out} color={C.mint} lift={44} label="BEST: 1 → 10 = 9" dashed />
      <Stamp text="SOLD TOO EARLY" at={bbest + 16} until={run1Out - 12} x={150} y={830} size={76} rotate={-5} />
      <Arc a={[tapeCX(TX, 0), TY - 8]} b={[tapeCX(TX, 2), TY - 8]} at={shareAt} until={mainOut} color={C.mint} lift={44} label="1 → 10 · +9" />
      {/* mode + profit */}
      <Tag at={plainAt} until={mainOut} x={1000} y={252}>
        <Morph
          states={[
            { at: plainAt, text: <Chip text="PLAIN GREEDY · SELL WHENEVER heap[0] < price" color={C.red} size={24} /> },
            { at: fixAt, text: <Chip text="GREEDY WITH UNDO TICKETS" color={C.amber} solid size={24} /> },
          ]}
        />
      </Tag>
      <Profit
        x={1000}
        y={320}
        at={T.s.a + 14}
        until={mainOut}
        states={[
          { at: -1e6, v: 0 },
          { at: bsell + 6, v: 1 },
          { at: fixAt + 4, v: 0 },
          { at: csell + 14, v: 1 },
          { at: dtotal, v: 9 },
        ]}
      />
      <Tag at={btotal} until={fixAt} x={1170} y={380}>
        <div style={{ ...HEAD, fontSize: 30, color: C.red, lineHeight: 1.3 }}>
          TOTAL 1
          <br />
          <span style={{ color: C.mint, opacity: prog(f, bbest, 10) }}>BEST IS 9</span>
        </div>
      </Tag>
      <CodeBlock
        x={1000}
        y={500}
        w={810}
        fontSize={24}
        title="the fix"
        code={R4_CODE}
        appearAt={cticket}
        disappearAt={T.s.e}
        keys={[
          { at: cticket, reveal: 3, hl: [3], color: C.amber, tag: "UNDO TICKET" },
          { at: dpop - 4, hl: [1, 2], color: C.mint, tag: "TICKET ON TOP" },
        ]}
      />
      <Tag at={cticket + 8} until={dc10} x={trayX + 420} y={trayY + 22}>
        <div style={{ ...HEAD, fontSize: 26, color: C.amber, lineHeight: 1.3 }}>
          ← UNDO TICKET
          <br />
          <span style={{ color: C.muted, fontSize: 22 }}>THE SALE AT 2, STILL OPEN</span>
        </div>
      </Tag>
      {/* the money checks out */}
      <Tag at={eqA} until={mainOut} x={1000} y={520}>
        <Label>IS THAT LEGAL?</Label>
        <div style={{ ...MONO, fontSize: 50, color: C.text, marginTop: 8 }}>
          (<Cancel at={twosAt}>2</Cancel> − 1)<span style={{ opacity: prog(f, eqB, 10) }}> + (10 − <Cancel at={twosAt}>2</Cancel>)</span>
        </div>
        <div style={{ ...MONO, fontSize: 50, color: C.text, marginTop: 6, opacity: prog(f, eqC, 10) }}>
          = <span style={{ color: C.mint }}>10 − 1</span>
        </div>
      </Tag>
      <NoOpPin x={1300} y={312} at={noopAt} until={mainOut} w={480} glowAt={noopAt} />
      <Tag at={realAt} until={mainOut} x={1000} y={800}>
        <Chip text="EVERY PROFIT IT PRINTS = A REAL, LEGAL PLAN" color={C.mint} solid size={26} />
      </Tag>

      {/* ---------------- your turn ---------------- */}
      <Tape
        x={T2X}
        y={TY}
        events={CP3_EV}
        at={cpAt + 4}
        stagger={4}
        cursor={[
          { i: 0, at: hAt + 4 },
          { i: 1, at: hAt + 12 },
          { i: 2, at: h3 },
          { i: 3, at: h6 },
          { i: 4, at: h5 },
        ]}
        notes={[
          { i: 2, at: hPlus2, text: "+2", color: C.mint },
          { i: 3, at: hPlus3, text: "+3 · TICKET", color: C.amber },
          { i: 4, at: hPlus1, text: "+1", color: C.mint },
        ]}
      />
      <Tray x={T2X} y={trayY} items={cpItems} at={cpAt + 10} slots={3} />
      <Tag at={cpAt + 8} until={hAt} x={960} y={500} center>
        <div style={{ ...HEAD, fontSize: 32, color: C.text }}>
          EVERY CUSTOMER OPTIONAL · <span style={{ color: C.amber }}>TICKETS ON</span>
        </div>
      </Tag>
      <Profit
        x={1560}
        y={560}
        at={cpAt + 10}
        states={[
          { at: -1e6, v: 0 },
          { at: hPlus2, v: 2 },
          { at: hPlus3, v: 5 },
          { at: hPlus1, v: 6 },
        ]}
      />
      <Tag at={hPlus1 + 6} x={T2X} y={800}>
        <div style={{ ...HEAD, fontSize: 30, color: C.text }}>
          REAL PLAN: <span style={{ color: C.mint }}>1 → 6</span> AND <span style={{ color: C.mint }}>4 → 5</span> · THE 3 IS SKIPPED
        </div>
      </Tag>
    </>
  );
};

/* ======================================================================= *
 * 06 · THE BOSS — five lines, every one from a rung                        *
 * ======================================================================= */
const BOSS_CODE = `import sys
import heapq

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    heap = []    # open buys + undo tickets
    profit = 0
    for p in map(int, data[1:n + 1]):
        if heap and heap[0] < p:     # customer
            profit += p - heapq.heappop(heap)
            heapq.heappush(heap, p)  # undo ticket
        heapq.heappush(heap, p)      # offer
    print(profit)

main()`;

export const Boss: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const CX = 998;
  const CY = 240;
  const FS = 23;
  const lineY = (l: number) => CY + 66 + (l - 0.5) * FS * 1.55;
  const rungY = (n: number) => 800 - (n - 1) * 124; // R1 bottom … R4 top
  const custAt = T.word("a", "first a customer");
  const offAt = T.word("a", "then an offer");
  const dayAt = T.word("a", "Every day is two events at one price");
  const parts = [
    { rung: 3, at: T.word("b", "rung three"), from: 7, to: 7, col: C.mint },
    { rung: 1, at: T.word("c", "rung one"), from: 10, to: 11, col: C.mint },
    { rung: 4, at: T.word("d", "rung four"), from: 12, to: 12, col: C.amber },
    { rung: 2, at: T.word("e", "rung two's no-op"), from: 13, to: 13, col: C.amber },
  ];
  const litAt = (n: number) => parts.find((p) => p.rung === n)!.at;
  // the run
  const runAt = T.s.f;
  const ladderO = vis(f, T.s.a, runAt, 14, 12);
  const rv = [T.word("f", "one"), T.word("f", "two"), T.word("f", "ten"), T.word("f", "ten", 1)];
  const day1 = T.word("f", "Day one is an offer");
  const day2 = T.word("f", "Day two sells against it");
  const plus1 = T.word("f", "plus one");
  const twice = T.word("f", "and pushes two twice");
  const anOffer = T.word("f", "and an offer");
  const day3 = T.word("f", "Day three cashes in the ticket");
  const plus8a = T.word("f", "plus eight");
  const day4 = T.word("f", "Day four takes the offer");
  const plus8b = T.word("f", "plus eight", 1);
  const seventeen = T.word("f", "Seventeen");
  const gp: ChartGeo = { x: 170, y: 300, w: 640, h: 220, lo: 0, hi: 11 };
  const dot = (d: number): [number, number] => [dayX(gp, 4, d), priceY(gp, PRE_P[d])];
  const trayX = 170;
  const trayY = 700;
  const runItems: TItem[] = [
    { id: "o1", p: 1, kind: "offer", in: day1 + 10, out: plus1, to: dot(1) },
    { id: "t2", p: 2, kind: "ticket", in: twice + 6, tie: 0, out: plus8a, to: dot(2) },
    { id: "o2", p: 2, kind: "offer", in: anOffer + 4, tie: 1, out: plus8b, to: dot(3) },
    { id: "t10a", p: 10, kind: "ticket", in: plus8a + 14 },
    { id: "o10a", p: 10, kind: "offer", in: plus8a + 22 },
    { id: "t10b", p: 10, kind: "ticket", in: plus8b + 14 },
    { id: "o10b", p: 10, kind: "offer", in: plus8b + 22 },
  ];
  const doneAt = T.s.g;
  const runDim = 1 - prog(f, doneAt, 14, EASE_IN_OUT);
  return (
    <>
      <CodeBlock
        x={CX}
        y={CY}
        w={812}
        fontSize={FS}
        title="market.py  ·  Codeforces 865D"
        code={BOSS_CODE}
        appearAt={T.s.a + 6}
        keys={[
          { at: T.s.a + 6, reveal: 0 },
          { at: dayAt, reveal: 6, hl: [5], color: C.muted, tag: "READ THE PRICES" },
          { at: T.s.b, reveal: 8, hl: [7], color: C.mint, tag: "R3 · THE HEAP" },
          { at: T.s.c, reveal: 11, hl: [9, 10, 11], color: C.mint, tag: "R1 · SELL VS THE CHEAPEST" },
          { at: T.s.d, reveal: 12, hl: [12], color: C.amber, tag: "R4 · UNDO TICKET" },
          { at: T.s.e, reveal: 13, hl: [13], color: C.cyan, tag: "TODAY'S OFFER" },
          { at: T.word("e", "Sold and bought on one day?"), hl: [11, 12, 13], color: C.amber, tag: "R2 · SAME PRICE = NO-OP" },
          { at: T.word("e", "Still one move a day"), reveal: 16, hl: [] },
          { at: day1, hl: [13], color: C.cyan, tag: "DAY 1 · p = 1" },
          { at: day2, hl: [10, 11], color: C.mint, tag: "DAY 2 · p = 2" },
          { at: twice, hl: [12, 13], color: C.amber, tag: "DAY 2 · TICKET + OFFER" },
          { at: day3, hl: [10, 11], color: C.mint, tag: "DAY 3 · p = 10" },
          { at: plus8a + 12, hl: [12, 13], color: C.amber, tag: "DAY 3 · TICKET + OFFER" },
          { at: day4, hl: [10, 11], color: C.mint, tag: "DAY 4 · p = 10" },
          { at: plus8b + 12, hl: [12, 13], color: C.amber, tag: "DAY 4 · TICKET + OFFER" },
          { at: seventeen, hl: [14], color: C.mint, tag: "PRINTS 17" },
          { at: doneAt, hl: [] },
        ]}
      />
      {/* the day = customer, then offer */}
      {ladderO > 0 ? (
        <div style={{ ...FULL, opacity: ladderO }}>
          <div style={{ position: "absolute", left: 170, top: 248, opacity: prog(f, dayAt, 12) }}>
            <Label color={C.text}>EVERY DAY · ONE PRICE p</Label>
          </div>
          {[
            { at: custAt, x: 170, n: "1", t: "CUSTOMER", c: C.mint },
            { at: offAt, x: 490, n: "2", t: "OFFER", c: C.cyan },
          ].map((e) => {
            const t = prog(f, e.at, 14, SOFT);
            if (t <= 0) return null;
            return (
              <div key={e.t} style={{ position: "absolute", left: e.x, top: 290, width: 290, height: 92, opacity: t, translate: `${(1 - t) * -24}px 0px`, display: "flex", alignItems: "center", gap: 16, padding: "0 20px", boxSizing: "border-box", background: alpha(e.c, 0.1), border: `3px solid ${e.c}`, clipPath: cut(14) }}>
                <span style={{ fontFamily: FONT.display, fontSize: 48, color: C.muted, lineHeight: 1 }}>{e.n}</span>
                <span style={{ ...HEAD, fontSize: 28, color: e.c }}>{e.t}</span>
                <span style={{ ...MONO, fontSize: 36, color: C.text, marginLeft: "auto" }}>p</span>
              </div>
            );
          })}
          <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={190} x2={190} y1={420} y2={900} stroke={alpha(C.text, 0.25)} strokeWidth={6} />
            <line x1={790} x2={790} y1={420} y2={900} stroke={alpha(C.text, 0.25)} strokeWidth={6} />
            {parts.map((p, k) => {
              const t = prog(f, p.at - 4, 16, EASE_IN_OUT);
              if (t <= 0) return null;
              const later = parts.find((q, j) => j > k && f >= q.at - 4);
              const dimT = later ? prog(f, later.at - 4, 12) : 0;
              const y0 = rungY(p.rung) + 44;
              const y1 = (lineY(p.from) + lineY(p.to)) / 2;
              const x0 = 806;
              const x1 = CX - 6;
              const len = Math.hypot(x1 - x0, y1 - y0) + 60;
              return (
                <g key={k} opacity={1 - 0.65 * dimT}>
                  <path d={`M ${x0} ${y0} C ${x0 + 60} ${y0}, ${x1 - 60} ${y1}, ${x1} ${y1}`} stroke={p.col} strokeWidth={3} fill="none" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - t)} />
                  <circle cx={x1} cy={y1} r={6 * t} fill={p.col} />
                </g>
              );
            })}
          </svg>
          {RUNGS.map((r) => {
            const part = parts.find((p) => p.rung === r.n)!;
            const t = prog(f, litAt(r.n) - 4, 14);
            return (
              <div
                key={r.n}
                style={{
                  position: "absolute",
                  left: 170,
                  top: rungY(r.n),
                  width: 636,
                  height: 88,
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                  padding: "0 22px",
                  boxSizing: "border-box",
                  background: mixCss(C.panel, alpha(part.col, 0.12), t),
                  border: `3px solid ${mixCss(C.line, part.col, t)}`,
                  clipPath: cut(14),
                  boxShadow: t > 0 ? `0 0 ${30 * t}px ${alpha(part.col, 0.3)}` : undefined,
                  opacity: prog(f, T.s.a + 8 + r.n * 4, 12),
                }}
              >
                <span style={{ fontFamily: FONT.display, fontSize: 54, lineHeight: 1, color: mixCss(C.dim, part.col, t) }}>R{r.n}</span>
                <div>
                  <div style={{ ...HEAD, fontSize: 27, color: mixCss(C.muted, C.text, t) }}>{r.name}</div>
                  <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 23, color: C.muted, marginTop: 2 }}>{r.note}</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* ---------------- the gut check, solved by the loop ---------------- */}
      <Chart
        geo={gp}
        prices={PRE_P}
        at={runAt}
        reveal={rv}
        opacity={runDim}
        cursor={[
          { day: 0, at: day1 },
          { day: 1, at: day2 },
          { day: 2, at: day3 },
          { day: 3, at: day4 },
        ]}
        cursorUntil={seventeen}
        markers={[
          { day: 0, kind: "buy", at: seventeen + 2 },
          { day: 1, kind: "buy", at: seventeen + 6 },
          { day: 2, kind: "sell", at: seventeen + 10 },
          { day: 3, kind: "sell", at: seventeen + 14 },
        ]}
        dayLabel={(i) => `DAY ${i + 1}`}
      />
      <Tray x={trayX} y={trayY} items={runItems} at={runAt + 6} slots={4} opacity={runDim} />
      <Profit
        x={760}
        y={672}
        at={runAt + 6}
        opacity={runDim}
        size={110}
        states={[
          { at: -1e6, v: 0 },
          { at: plus1, v: 1 },
          { at: plus8a + 6, v: 9 },
          { at: plus8b + 6, v: 17 },
        ]}
      />
      <Tag at={seventeen + 16} until={doneAt} x={170} y={862}>
        <div style={{ ...MONO, fontSize: 34, color: C.text }}>
          −1 − 2 + 10 + 10 = <span style={{ color: C.mint }}>17</span> <span style={{ ...HEAD, fontSize: 26, color: C.mint }}>· GUT CHECK ✓</span>
        </div>
      </Tag>
      <Tag at={twice + 10} until={day3} x={trayX + 560} y={trayY - 70}>
        <div style={{ ...HEAD, fontSize: 22, color: C.amber }}>SAME PRICE · NO-OP</div>
      </Tag>

      {/* ---------------- done ---------------- */}
      <Tag at={T.s.g} x={170} y={300}>
        <div style={{ display: "flex", gap: 24 }}>
          {[
            { k: "TIME", v: "O(n log n)", c: C.amber },
            { k: "MEMORY", v: "O(n)", c: C.cyan },
          ].map((b) => (
            <div key={b.k} style={{ padding: "18px 26px", background: alpha(b.c, 0.1), border: `3px solid ${b.c}`, clipPath: cut(16) }}>
              <div style={{ ...HEAD, fontSize: 24, color: C.muted }}>{b.k}</div>
              <div style={{ fontFamily: FONT.display, fontSize: 88, lineHeight: 1, color: b.c }}>{b.v}</div>
            </div>
          ))}
        </div>
        <div style={{ ...HEAD, fontSize: 24, color: C.muted, marginTop: 14 }}>AT MOST 3 HEAP OPERATIONS A DAY</div>
      </Tag>
      <Stamp text="BOSS DOWN" at={T.word("g", "One boss down")} x={210} y={600} size={110} rotate={-6} color={C.mint} />
    </>
  );
};

/* ======================================================================= *
 * 07 · YOUR TURN                                                           *
 * ======================================================================= */
const TESTS = ["two days, rising", "the sell-too-early trap", "two shares at once", "strictly rising (not LC 122!)", "saw-tooth, answer above 2^31", "final blow: 12,000 days"];

export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const turnAt = T.s.c;
  const judgeAt = T.word("c", "a judge that runs your Python");
  const blowAt = T.word("d", "land the final blow");
  const endAt = T.s.e;
  const cardO = prog(f, turnAt, 16) * (1 - prog(f, endAt, 12, EASE_IN_OUT));
  return (
    <>
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={turnAt}
        ruleAts={[T.word("b", "Sell against the cheapest price so far"), T.word("b", "Push an undo ticket after every sale"), T.word("b", "And push every day as an offer")]}
      />
      {cardO > 0 ? (
        <div style={{ ...FULL, opacity: cardO, translate: `0px ${(1 - prog(f, turnAt, 16, SOFT)) * 30}px` }}>
          <div style={{ position: "absolute", left: 170, top: 270 }}>
            <div style={{ ...HEAD, fontSize: 30, color: C.red }}>YOUR TURN</div>
            <div style={{ fontFamily: FONT.display, fontSize: 120, lineHeight: 1, color: C.text, marginTop: 8 }}>THE MARKET RAID</div>
            <div style={{ ...HEAD, fontSize: 26, color: C.muted, marginTop: 10 }}>OPTIMAL// · RAIDS · THE MARKET</div>
            <div style={{ display: "flex", gap: 12, marginTop: 40 }}>
              {["R1", "R2", "R3", "R4", "BOSS"].map((r, i) => {
                const t = prog(f, turnAt + 20 + i * 5, 12, SOFT);
                const boss = r === "BOSS";
                return (
                  <div key={r} style={{ padding: "14px 18px 10px", fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: boss ? C.red : C.mint, border: `3px solid ${boss ? C.red : C.mint}`, background: alpha(boss ? C.red : C.mint, 0.1), clipPath: cut(10), opacity: t, translate: `0px ${(1 - t) * 14}px` }}>
                    {r}
                  </div>
                );
              })}
            </div>
            <div style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 32, color: C.text, marginTop: 36, width: 760, lineHeight: 1.35, opacity: prog(f, T.word("d", "Write the boss from memory"), 12) }}>
              Write the boss <b>from memory</b>. Getting it back out is what makes it stick.
            </div>
          </div>
          <div
            style={{
              position: "absolute",
              left: 1040,
              top: 270,
              width: 760,
              padding: "26px 30px",
              boxSizing: "border-box",
              background: C.panelSolid,
              border: `2px solid ${C.line}`,
              clipPath: cut(20),
              opacity: prog(f, judgeAt, 14),
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ ...HEAD, fontSize: 24, color: C.cyan }}>IN-BROWSER JUDGE · YOUR PYTHON</div>
              <Chip text="RUN ▸" color={C.red} solid size={22} />
            </div>
            <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              {TESTS.map((t, i) => {
                const last = i === TESTS.length - 1;
                const at = last ? blowAt : judgeAt + 16 + i * 8;
                const o = prog(f, at, 12, SOFT);
                return (
                  <div
                    key={t}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      padding: "10px 14px",
                      background: last ? alpha(C.amber, 0.12 + 0.06 * pulse(f, 30)) : alpha(C.text, 0.04),
                      border: `2px solid ${last ? C.amber : "transparent"}`,
                      opacity: o,
                      translate: `${(1 - o) * 20}px 0px`,
                    }}
                  >
                    <span style={{ fontFamily: FONT.mono, fontSize: 22, color: last ? C.amber : C.mint, width: 24 }}>{last ? "▸" : "✓"}</span>
                    <span style={{ fontFamily: FONT.mono, fontSize: 22, color: last ? C.amber : C.text, whiteSpace: "nowrap" }}>{t}</span>
                    {last ? <span style={{ ...HEAD, fontSize: 18, letterSpacing: 2, color: C.amber, marginLeft: "auto" }}>SPEED CHECK</span> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
      {f >= endAt ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: prog(f, endAt, 16) }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>BOSS RAID 03 · THE MARKET</div>
        </div>
      ) : null}
    </>
  );
};

export const RAID03_SCENES = {
  open: Open,
  r1: R1,
  r2: R2,
  r3: R3,
  r4: R4,
  boss: Boss,
  outro: Outro,
};
