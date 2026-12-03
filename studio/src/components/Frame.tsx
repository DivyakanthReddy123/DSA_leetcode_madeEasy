import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, EASE_OUT, mixCss, prog, pulse } from "../lib/anim";
import type { EpisodeLayout, EpisodeScript } from "../lib/timeline";

/* ===================================================================== *
 *  Background — navy field, faint drifting grid, outlined scene number   *
 * ===================================================================== */
export const Background: React.FC<{ bigIndex?: string }> = ({ bigIndex }) => {
  const frame = useCurrentFrame();
  const drift = (frame * 0.12) % 80;
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 75% 65% at 50% 42%, ${C.bgLift} 0%, ${C.bg} 55%, ${C.bgDeep} 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.lineFaint} 1px, transparent 1px), linear-gradient(90deg, ${C.lineFaint} 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          backgroundPosition: `${drift}px ${drift}px`,
          opacity: 0.55,
        }}
      />
      {bigIndex ? (
        <div
          style={{
            position: "absolute",
            right: 40,
            bottom: -90,
            fontFamily: FONT.display,
            fontSize: 640,
            lineHeight: 1,
            color: "transparent",
            WebkitTextStroke: "2px rgba(236,232,225,0.04)",
          }}
        >
          {bigIndex}
        </div>
      ) : null}
      {/* diagonal accent strokes */}
      <div
        style={{
          position: "absolute",
          left: -260,
          top: 210,
          width: 820,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${alpha(C.red, 0.28)}, transparent)`,
          rotate: "-32deg",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -200,
          top: 760,
          width: 700,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${alpha(C.text, 0.1)}, transparent)`,
          rotate: "-32deg",
        }}
      />
      {/* vignette */}
      <AbsoluteFill style={{ boxShadow: "inset 0 0 220px rgba(0,0,0,0.55)" }} />
    </AbsoluteFill>
  );
};

/* ===================================================================== *
 *  Wordmark                                                              *
 * ===================================================================== */
export const Wordmark: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <span style={{ fontFamily: FONT.display, fontSize: size, letterSpacing: 1.5, color: C.text, lineHeight: 1 }}>
    OPTIMAL<span style={{ color: C.red }}>//</span>
  </span>
);

const fmtTime = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

/* ===================================================================== *
 *  HUD — top bar + bottom progress with scene ticks & checkpoint marks   *
 * ===================================================================== */
export const Hud: React.FC<{ layout: EpisodeLayout; script: EpisodeScript }> = ({ layout, script }) => {
  const frame = useCurrentFrame();
  const total = layout.durationInFrames;
  const idx = Math.max(
    0,
    layout.scenes.findIndex((s) => frame >= s.from && frame < s.from + s.durationInFrames),
  );
  const scene = layout.scenes[idx];
  const sinceScene = frame - scene.from;
  // the scene label fades out under the slash wipe (it used to vanish in one frame at the cut)
  const isLast = idx === layout.scenes.length - 1;
  const labelIn = prog(sinceScene, 4, 14) * (isLast ? 1 : 1 - prog(frame, scene.from + scene.durationInFrames - 9, 8, EASE_IN_OUT));
  const barX = 110;
  const barW = 1700;
  const p = Math.min(1, frame / total);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* top bar */}
      <div style={{ position: "absolute", left: 110, top: 44, display: "flex", alignItems: "center", gap: 22 }}>
        <Wordmark size={34} />
        <div style={{ width: 2, height: 28, background: C.line }} />
        <span style={{ fontFamily: FONT.head, fontWeight: 600, fontSize: 22, letterSpacing: 4, color: C.muted }}>
          {script.code}
        </span>
        <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 22, letterSpacing: 4, color: C.text }}>
          {script.title.toUpperCase()}
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          right: 110,
          top: 44,
          display: "flex",
          alignItems: "center",
          gap: 14,
          opacity: labelIn,
          translate: `${(1 - labelIn) * 30}px 0px`,
        }}
      >
        <span style={{ fontFamily: FONT.head, fontWeight: 600, fontSize: 22, letterSpacing: 4, color: C.muted }}>
          {String(idx + 1).padStart(2, "0")} / {String(layout.scenes.length).padStart(2, "0")}
        </span>
        <div style={{ width: 10, height: 10, background: C.red, rotate: "45deg" }} />
        <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 22, letterSpacing: 4, color: C.text }}>
          {scene.label.toUpperCase()}
        </span>
      </div>
      {/* hairline under top bar */}
      <div
        style={{
          position: "absolute",
          left: 110,
          right: 110,
          top: 92,
          height: 1,
          background: `linear-gradient(90deg, ${alpha(C.red, 0.6)}, ${C.lineSoft} 18%, ${C.lineSoft} 82%, transparent)`,
        }}
      />

      {/* progress */}
      <div style={{ position: "absolute", left: barX, top: 1022, width: barW, height: 4, background: C.lineSoft }} />
      <div style={{ position: "absolute", left: barX, top: 1022, width: barW * p, height: 4, background: C.red, boxShadow: `0 0 10px ${alpha(C.red, 0.55)}` }} />
      <div
        style={{
          position: "absolute",
          left: barX + barW * p - 5,
          top: 1019,
          width: 10,
          height: 10,
          background: C.text,
          rotate: "45deg",
        }}
      />
      {layout.scenes.map((s) => (
        <div
          key={s.id}
          style={{
            position: "absolute",
            left: barX + (barW * s.from) / total,
            top: 1014,
            width: 2,
            height: 20,
            background: frame >= s.from ? alpha(C.text, 0.55) : alpha(C.text, 0.22),
          }}
        />
      ))}
      {layout.checkpoints.map((c) => (
        <div
          key={c.id}
          style={{
            position: "absolute",
            left: barX + (barW * c.frame) / total - 6,
            top: 1018,
            width: 12,
            height: 12,
            background: alpha(C.amber, prog(frame, c.frame, 10)),
            border: `2px solid ${C.amber}`,
            rotate: "45deg",
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: barX,
          top: 1038,
          fontFamily: FONT.head,
          fontWeight: 600,
          fontSize: 18,
          letterSpacing: 3,
          color: C.dim,
        }}
      >
        LEVEL {script.level} · {script.topic.toUpperCase()}
      </div>
      <div
        style={{
          position: "absolute",
          right: 110,
          top: 1038,
          fontFamily: FONT.head,
          fontWeight: 600,
          fontSize: 18,
          letterSpacing: 3,
          color: C.dim,
        }}
      >
        {fmtTime(frame / 30)} / {fmtTime(total / 30)}
      </div>
    </AbsoluteFill>
  );
};

/* ===================================================================== *
 *  SceneTitle — the big chapter heading at the top-left of a scene       *
 * ===================================================================== */
export const SceneTitle: React.FC<{ index: number; label: string }> = ({ index, label }) => {
  const frame = useCurrentFrame();
  const a = prog(frame, 6, 16);
  const b = prog(frame, 12, 18);
  return (
    <div style={{ position: "absolute", left: 110, top: 122, display: "flex", alignItems: "center", gap: 20 }}>
      <div
        style={{
          fontFamily: FONT.display,
          fontSize: 40,
          lineHeight: 1,
          color: C.bg,
          background: C.red,
          padding: "8px 12px 4px",
          clipPath: cut(10),
          opacity: a,
          scale: String(0.6 + 0.4 * a),
        }}
      >
        {String(index).padStart(2, "0")}
      </div>
      <div
        style={{
          fontFamily: FONT.display,
          fontSize: 68,
          lineHeight: 1,
          letterSpacing: 1.5,
          color: C.text,
          clipPath: `inset(0 ${100 - b * 100}% 0 0)`,
        }}
      >
        {label.toUpperCase()}
      </div>
    </div>
  );
};

/* ===================================================================== *
 *  SlashWipe — navy panel with a red leading edge sweeps across          *
 * ===================================================================== */
export const SlashWipe: React.FC = () => {
  const f = useCurrentFrame();
  const right = interpolate(f, [0, 9], [-500, 2500], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE_IN_OUT,
  });
  const left = interpolate(f, [9, 20], [-500, 2500], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE_IN_OUT,
  });
  const leadingIsRight = f < 9;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: -100,
          height: 1280,
          left,
          width: Math.max(0, right - left),
          background: C.bgDeep,
          transform: "skewX(-18deg)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: -100,
          height: 1280,
          left: (leadingIsRight ? right : left) - 10,
          width: 18,
          background: C.red,
          boxShadow: `0 0 22px ${alpha(C.red, 0.5)}`,
          transform: "skewX(-18deg)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: -100,
          height: 1280,
          left: (leadingIsRight ? right - 40 : left + 28),
          width: 4,
          background: C.text,
          opacity: 0.7,
          transform: "skewX(-18deg)",
        }}
      />
    </AbsoluteFill>
  );
};

/* ===================================================================== *
 *  Small shared primitives                                               *
 * ===================================================================== */
export const Panel: React.FC<{
  x: number;
  y: number;
  w: number;
  h?: number;
  children?: React.ReactNode;
  accent?: string;
  opacity?: number;
  style?: React.CSSProperties;
  title?: string;
  pad?: number;
}> = ({ x, y, w, h, children, accent = C.red, opacity = 1, style, title, pad = 28 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: w,
      height: h,
      opacity,
      background: C.panel,
      clipPath: cut(18),
      boxSizing: "border-box",
      padding: pad,
      borderTop: `3px solid ${accent}`,
      ...style,
    }}
  >
    {title ? (
      <div
        style={{
          fontFamily: FONT.head,
          fontWeight: 700,
          fontSize: 22,
          letterSpacing: 5,
          color: C.muted,
          marginBottom: 14,
        }}
      >
        {title}
      </div>
    ) : null}
    {children}
  </div>
);

export const Chip: React.FC<{
  text: string;
  color?: string;
  solid?: boolean;
  /** 0 = outline … 1 = solid; animate it (e.g. prog(f, at, 8)) instead of flipping `solid` in one frame */
  fill?: number;
  size?: number;
  style?: React.CSSProperties;
}> = ({ text, color = C.red, solid = false, fill, size = 22, style }) => (
  <span
    style={{
      display: "inline-block",
      fontFamily: FONT.head,
      fontWeight: 700,
      fontSize: size,
      letterSpacing: size * 0.16,
      lineHeight: 1,
      padding: `${size * 0.36}px ${size * 0.6}px ${size * 0.3}px`,
      color: fill !== undefined ? mixCss(color, C.bg, fill) : solid ? C.bg : color,
      background: fill !== undefined ? mixCss(alpha(color, 0.12), color, fill) : solid ? color : alpha(color, 0.12),
      border: `2px solid ${color}`,
      clipPath: cut(Math.round(size * 0.35)),
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {text}
  </span>
);

/** A rubber "stamp" that slams in (BROKEN / NO LOOPS / QED …). */
export const Stamp: React.FC<{ text: string; at: number; x: number; y: number; color?: string; size?: number; rotate?: number; until?: number }> = ({
  text,
  at,
  x,
  y,
  color = C.red,
  size = 64,
  rotate = -8,
  until,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  if (until !== undefined && f > until + 12) return null;
  const t = prog(f, at, 10, EASE_OUT) * (until !== undefined ? 1 - prog(f, until, 12, EASE_IN_OUT) : 1);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        fontFamily: FONT.display,
        fontSize: size,
        letterSpacing: 4,
        lineHeight: 1,
        padding: "10px 22px 4px",
        color,
        border: `5px solid ${color}`,
        rotate: `${rotate}deg`,
        scale: String(1.9 - 0.9 * t),
        opacity: Math.min(1, t * 1.6),
        background: alpha(C.bg, 0.6),
        boxShadow: `0 0 ${30 * (1 - t) + 10}px ${alpha(color, 0.45)}`,
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
};

/** Text that appears with a slide-up + fade. */
export const Reveal: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties; dy?: number; dur?: number; until?: number }> = ({
  at,
  children,
  style,
  dy = 26,
  dur = 14,
  until,
}) => {
  const f = useCurrentFrame();
  const t = prog(f, at, dur);
  const out = until !== undefined ? prog(f, until, 10, EASE_IN_OUT) : 0;
  return (
    <div style={{ ...style, opacity: t * (1 - out), translate: `0px ${(1 - t) * dy - out * 14}px` }}>{children}</div>
  );
};

/** Pulsing "attention" ring/glow value (0..1) for the current frame. */
export const usePulse = (period = 36) => pulse(useCurrentFrame(), period);
