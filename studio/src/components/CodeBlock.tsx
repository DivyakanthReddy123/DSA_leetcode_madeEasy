import React from "react";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../lib/anim";
import { tokenizeLine, Tok } from "../lib/python";

const TagChip: React.FC<{ text: string; color: string }> = ({ text, color }) => (
  <span
    style={{
      fontFamily: FONT.head,
      fontWeight: 800,
      fontSize: 24,
      letterSpacing: 4,
      padding: "8px 14px 6px",
      color: C.bg,
      background: color,
      clipPath: cut(8),
      whiteSpace: "nowrap",
    }}
  >
    {text}
  </span>
);

const CHAR_W = 0.6; // JetBrains Mono advance width in em
const LINE_H = 1.55;
const isBlank = (line: string) => /^\s*_{3,}\s*$/.test(line);

const sliceTokens = (toks: Tok[], n: number): Tok[] => {
  const out: Tok[] = [];
  let left = n;
  for (const t of toks) {
    if (left <= 0) break;
    if (t.text.length <= left) {
      out.push(t);
      left -= t.text.length;
    } else {
      out.push({ ...t, text: t.text.slice(0, left) });
      left = 0;
    }
  }
  return out;
};

const Line: React.FC<{ text: string; fontSize: number; chars?: number; blankPulse?: number }> = ({
  text,
  fontSize,
  chars,
  blankPulse = 0,
}) => {
  if (isBlank(text)) {
    const indent = text.length - text.trimStart().length;
    return (
      <span style={{ whiteSpace: "pre" }}>
        {" ".repeat(indent)}
        <span
          style={{
            display: "inline-block",
            width: fontSize * CHAR_W * 20,
            height: fontSize * 1.1,
            verticalAlign: "middle",
            border: `2px dashed ${alpha(C.amber, 0.55 + 0.45 * blankPulse)}`,
            background: alpha(C.amber, 0.06 + 0.08 * blankPulse),
          }}
        />
      </span>
    );
  }
  const toks = tokenizeLine(text);
  const shown = chars === undefined ? toks : sliceTokens(toks, chars);
  return (
    <span style={{ whiteSpace: "pre" }}>
      {shown.map((t, i) => (
        <span key={i} style={{ color: t.color, fontStyle: t.italic ? "italic" : "normal" }}>
          {t.text}
        </span>
      ))}
    </span>
  );
};

/** Static highlighted code (used inside cards). */
export const CodeLines: React.FC<{ code: string; fontSize?: number; color?: string }> = ({ code, fontSize = 28 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ fontFamily: FONT.mono, fontSize, lineHeight: LINE_H, color: C.text, fontVariantLigatures: "none", fontFeatureSettings: '"liga" 0, "calt" 0' }}>
      {code.split("\n").map((l, i) => (
        <div key={i} style={{ height: fontSize * LINE_H }}>
          <Line text={l} fontSize={fontSize} blankPulse={pulse(f, 30)} />
        </div>
      ))}
    </div>
  );
};

export type CodeKey = {
  /** scene-relative frame when this state begins */
  at: number;
  /** number of lines visible (typing reveal); omit to keep previous */
  reveal?: number;
  /** 1-based line numbers to highlight; [] clears */
  hl?: number[];
  color?: string;
  tag?: string;
  /** dim lines that are not highlighted */
  dim?: boolean;
};
export type CodeMark = { line: number; text: string; color: string; from: number; to?: number; label?: string; nth?: number };
export type CodeEdit = { line: number; text: string; at: number };
export type CodeStrike = { line: number; at: number; color?: string };

export const CodeBlock: React.FC<{
  x: number;
  y: number;
  w: number;
  code: string;
  keys?: CodeKey[];
  marks?: CodeMark[];
  edits?: CodeEdit[];
  strikes?: CodeStrike[];
  fontSize?: number;
  title?: string;
  appearAt?: number;
  disappearAt?: number;
  accent?: string;
  lineNumbers?: boolean;
}> = ({
  x,
  y,
  w,
  code,
  keys = [],
  marks = [],
  edits = [],
  strikes = [],
  fontSize = 34,
  title = "solution.py",
  appearAt = 0,
  disappearAt,
  accent = C.red,
  lineNumbers = true,
}) => {
  const f = useCurrentFrame();
  const baseLines = code.split("\n");
  const n = baseLines.length;
  const lh = fontSize * LINE_H;
  const padX = 30;
  const padTop = 66;
  const gutter = lineNumbers ? fontSize * CHAR_W * 3 + 18 : 0;
  const charW = fontSize * CHAR_W;

  const inT = prog(f, appearAt, 14);
  const outT = disappearAt !== undefined ? prog(f, disappearAt, 12, EASE_IN_OUT) : 0;
  if (inT <= 0) return null;

  // ---- reveal times per line -------------------------------------------------------------
  const revealKeys = keys.filter((k) => k.reveal !== undefined).sort((a, b) => a.at - b.at);
  const revealAt: number[] = baseLines.map((_, i) => {
    if (revealKeys.length === 0) return appearAt;
    const k = revealKeys.find((rk) => (rk.reveal as number) > i);
    return k ? k.at : Infinity;
  });

  // ---- current line texts (edits) ---------------------------------------------------------
  // `old` = the text the edit replaces; it lifts away while the new text types in (no hard swap)
  const lines = baseLines.map((l, i) => {
    const applied = edits.filter((e) => e.line === i + 1 && f >= e.at).sort((a, b) => b.at - a.at);
    if (!applied.length) return { text: l, since: revealAt[i], old: undefined as string | undefined };
    const wasShown = applied[1] !== undefined || revealAt[i] <= applied[0].at;
    return { text: applied[0].text, since: applied[0].at, old: wasShown ? applied[1]?.text ?? l : undefined };
  });

  // ---- highlight state ---------------------------------------------------------------------
  // The bar glides between consecutive highlights, fades in when there was none and fades out
  // when cleared (hl: []); colour, tag, gutter numbers and dimming all ease over the same 10 frames.
  const hlKeys = keys.filter((k) => k.hl !== undefined).sort((a, b) => a.at - b.at);
  const curIdx = hlKeys.reduce((acc, k, i) => (k.at <= f ? i : acc), -1);
  const cur = curIdx >= 0 ? hlKeys[curIdx] : undefined;
  const prev = curIdx > 0 ? hlKeys[curIdx - 1] : undefined;
  const box = (k?: CodeKey) =>
    k && k.hl && k.hl.length
      ? { top: (Math.min(...k.hl) - 1) * lh, h: (Math.max(...k.hl) - Math.min(...k.hl) + 1) * lh }
      : undefined;
  const bCur = box(cur);
  const bPrev = box(prev);
  const tHl = cur ? prog(f, cur.at, 10) : 0;
  const hlColor = cur?.color ?? C.red;
  const prevColor = prev?.color ?? C.red;
  const bar =
    bCur && bPrev
      ? { top: mix(bPrev.top, bCur.top, tHl), h: mix(bPrev.h, bCur.h, tHl), o: 1, color: mixCss(prevColor, hlColor, tHl) }
      : bCur
        ? { top: bCur.top, h: bCur.h, o: tHl, color: hlColor }
        : bPrev && tHl < 1
          ? { top: bPrev.top, h: bPrev.h, o: 1 - tHl, color: prevColor }
          : undefined;
  // one continuous phase (never reset on a key change, so a gliding bar doesn't jump)
  const breathe = pulse(f, 80);
  const dimOf = (k: CodeKey | undefined, line: number) => (k?.dim && k.hl && k.hl.length && !k.hl.includes(line) ? 0.32 : 1);
  const lineOpacity = (line: number) => (cur ? mix(dimOf(prev, line), dimOf(cur, line), tHl) : 1);
  const gutterColor = (line: number) => {
    const was = prev?.hl?.includes(line) ? alpha(prevColor, 0.95) : C.dim;
    const now = cur?.hl?.includes(line) ? alpha(hlColor, 0.95) : C.dim;
    return mixCss(was, now, tHl);
  };
  // window-bar tag: an unchanged tag stays put; a changed / removed one fades out while the new one fades in
  const sameTag = !!cur?.tag && !!bCur && !!bPrev && prev?.tag === cur.tag && prevColor === hlColor;
  const tagIn = bCur && cur?.tag ? (sameTag ? 1 : prog(f, cur.at + 4, 10)) : 0;
  const tagOut = bPrev && prev?.tag && !sameTag && cur ? 1 - prog(f, cur.at, 8, EASE_IN_OUT) : 0;

  const height = padTop + n * lh + 28;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height,
        opacity: inT * (1 - outT),
        translate: `0px ${(1 - inT) * 24}px`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: alpha("#0B141C", 0.94),
          clipPath: cut(20),
          border: `1px solid ${C.line}`,
          borderTop: `3px solid ${accent}`,
        }}
      />
      {/* window bar */}
      <div style={{ position: "absolute", left: padX, top: 20, display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 12, height: 12, background: C.red }} />
        <div style={{ width: 12, height: 12, background: C.dim }} />
        <div style={{ width: 12, height: 12, background: C.dim }} />
        <span
          style={{
            marginLeft: 14,
            fontFamily: FONT.head,
            fontWeight: 600,
            fontSize: 20,
            letterSpacing: 3,
            color: C.muted,
          }}
        >
          {title.toUpperCase()}
        </span>
      </div>
      {/* highlight bar */}
      {bar && bar.o > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 10,
            width: w - 20,
            top: padTop + bar.top - 3,
            height: bar.h + 6,
            // the line under discussion breathes softly (period 2.7 s) so long explanations never freeze
            background: alpha(bar.color, 0.13 + 0.06 * breathe),
            borderLeft: `5px solid ${bar.color}`,
            boxShadow: `inset 14px 0 ${18 + 14 * breathe}px -10px ${alpha(bar.color, 0.22 + 0.18 * breathe)}`,
            opacity: bar.o,
          }}
        />
      ) : null}
      {/* tag — lives in the window bar so it can never cover code */}
      {tagOut > 0 && prev?.tag ? (
        <div style={{ position: "absolute", right: 26, top: 12, opacity: tagOut, translate: `0px ${(1 - tagOut) * -10}px` }}>
          <TagChip text={prev.tag} color={prevColor} />
        </div>
      ) : null}
      {tagIn > 0 && cur?.tag ? (
        <div style={{ position: "absolute", right: 26, top: 12, opacity: tagIn, translate: `${(1 - tagIn) * 20}px 0px` }}>
          <TagChip text={cur.tag} color={hlColor} />
        </div>
      ) : null}
      {/* lines */}
      <div style={{ position: "absolute", left: padX, top: padTop, fontFamily: FONT.mono, fontSize, lineHeight: LINE_H, fontVariantLigatures: "none", fontFeatureSettings: '"liga" 0, "calt" 0' }}>
        {lines.map((ln, i) => {
          const since = ln.since;
          if (f < since) return <div key={i} style={{ height: lh }} />;
          const typeDur = Math.min(16, Math.max(6, ln.text.length / 2.2));
          const chars = Math.ceil(ln.text.length * prog(f, since, typeDur, (t) => t));
          const strike = strikes.find((s) => s.line === i + 1 && f >= s.at);
          const oldOut = ln.old !== undefined ? 1 - prog(f, since, 8) : 0;
          return (
            <div key={i} style={{ height: lh, display: "flex", alignItems: "center", position: "relative" }}>
              {lineNumbers ? (
                <span style={{ width: gutter, color: gutterColor(i + 1), flexShrink: 0, fontSize: fontSize * 0.8 }}>
                  {String(i + 1).padStart(2, " ")}
                </span>
              ) : null}
              {oldOut > 0 ? (
                <span
                  style={{
                    position: "absolute",
                    left: gutter,
                    top: 0,
                    height: lh,
                    display: "flex",
                    alignItems: "center",
                    opacity: oldOut * lineOpacity(i + 1),
                    translate: `0px ${(1 - oldOut) * -8}px`,
                  }}
                >
                  <Line text={ln.old as string} fontSize={fontSize} blankPulse={pulse(f, 30)} />
                </span>
              ) : null}
              <span style={{ opacity: lineOpacity(i + 1) }}>
                <Line text={ln.text} fontSize={fontSize} chars={chars} blankPulse={pulse(f, 30)} />
              </span>
              {strike ? (
                <div
                  style={{
                    position: "absolute",
                    left: gutter - 6,
                    top: lh / 2 - 2,
                    height: 4,
                    width: (ln.text.length * charW + 12) * prog(f, strike.at, 10),
                    background: strike.color ?? C.red,
                    boxShadow: `0 0 12px ${alpha(strike.color ?? C.red, 0.7)}`,
                  }}
                />
              ) : null}
            </div>
          );
        })}
      </div>
      {/* substring marks */}
      {marks.map((m, k) => {
        if (f < m.from || (m.to !== undefined && f > m.to + 10)) return null;
        const ln = lines[m.line - 1]?.text ?? "";
        let col = -1;
        let from = 0;
        for (let q = 0; q <= (m.nth ?? 0); q++) {
          col = ln.indexOf(m.text, from);
          from = col + 1;
        }
        if (col < 0) return null;
        const tIn = prog(f, m.from, 10);
        const tOut = m.to !== undefined ? prog(f, m.to, 10) : 0;
        return (
          <div key={k}>
            <div
              style={{
                position: "absolute",
                left: padX + gutter + col * charW - 6,
                top: padTop + (m.line - 1) * lh + 2,
                width: m.text.length * charW + 12,
                height: lh - 4,
                border: `3px solid ${m.color}`,
                boxShadow: `0 0 ${16 + 10 * pulse(f, 34)}px ${alpha(m.color, 0.55)}`,
                background: alpha(m.color, 0.08),
                opacity: tIn * (1 - tOut),
              }}
            />
            {m.label ? (
              // label sits to the right of the marked text on the same line if it fits, else in the window bar
              (() => {
                const endX = padX + gutter + (col + m.text.length) * charW + 22;
                const fitsRight = endX + m.label.length * 13 + 24 < w;
                return (
                  <div
                    style={{
                      position: "absolute",
                      left: fitsRight ? endX : undefined,
                      right: fitsRight ? undefined : 26 + (cur?.tag ? cur.tag.length * 17 + 50 : 0),
                      top: fitsRight ? padTop + (m.line - 1) * lh + lh / 2 - 12 : 18,
                      opacity: tIn * (1 - tOut),
                      fontFamily: FONT.head,
                      fontWeight: 800,
                      fontSize: 20,
                      letterSpacing: 3,
                      color: m.color,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {fitsRight ? "◀ " : ""}
                    {m.label}
                  </div>
                );
              })()
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/** Height in px of a CodeBlock with `lines` lines at `fontSize`. */
export const codeHeight = (lines: number, fontSize = 34) => 66 + lines * fontSize * LINE_H + 28;
