import React from "react";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../lib/anim";

export type StackEvent = { at: number; op: "push"; label: string; note?: string } | { at: number; op: "pop"; value?: string };

const POP_HOLD = 14;
const POP_OUT = 12;

/**
 * A call stack that grows UPWARD from a base line.
 * push → a frame slides in on top (red = currently running).
 * pop  → the frame shows "returns v" in mint, then lifts away.
 */
export const CallStack: React.FC<{
  x: number;
  /** y of the base line (stack grows upward from here) */
  baseY: number;
  w: number;
  events: StackEvent[];
  frameH?: number;
  fontSize?: number;
  appearAt?: number;
  disappearAt?: number;
  title?: string;
}> = ({ x, baseY, w, events, frameH = 70, fontSize = 30, appearAt = 0, disappearAt, title = "CALL STACK" }) => {
  const f = useCurrentFrame();
  const inT = prog(f, appearAt, 14);
  const outT = disappearAt !== undefined ? prog(f, disappearAt, 12, EASE_IN_OUT) : 0;
  if (inT <= 0) return null;

  // each frame remembers its previous visual state so RUNNING / WAITING / RETURNS changes cross-fade
  type St = "running" | "waiting" | "returning";
  type Fr = { label: string; note?: string; pushedAt: number; poppedAt?: number; value?: string; depth: number; st: St; was: St; stAt: number };
  const setSt = (fr: Fr | undefined, st: St, at: number) => {
    if (!fr || fr.st === st) return;
    fr.was = fr.st;
    fr.st = st;
    fr.stAt = at;
  };
  const frames: Fr[] = [];
  const live: Fr[] = [];
  for (const ev of [...events].sort((a, b) => a.at - b.at)) {
    if (ev.at > f) break;
    if (ev.op === "push") {
      setSt(live[live.length - 1], "waiting", ev.at);
      const fr: Fr = { label: ev.label, note: ev.note, pushedAt: ev.at, depth: live.length, st: "running", was: "running", stAt: ev.at };
      frames.push(fr);
      live.push(fr);
    } else {
      const top = live.pop();
      if (top) {
        top.poppedAt = ev.at;
        top.value = ev.value;
        setSt(top, "returning", ev.at);
      }
      setSt(live[live.length - 1], "running", ev.at);
    }
  }
  const gap = 12;
  const look = (st: St) =>
    st === "returning"
      ? { border: C.mint, bg: alpha(C.mint, 0.1), glow: 0 }
      : st === "running"
        ? { border: C.red, bg: alpha(C.red, 0.1), glow: 1 }
        : { border: C.line, bg: alpha(C.text, 0.035), glow: 0 };

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: inT * (1 - outT) }}>
      {/* base */}
      <div style={{ position: "absolute", left: x, top: baseY + 6, width: w, height: 3, background: C.line }} />
      <div
        style={{
          position: "absolute",
          left: x,
          top: baseY + 18,
          fontFamily: FONT.head,
          fontWeight: 700,
          fontSize: 22,
          letterSpacing: 5,
          color: C.muted,
        }}
      >
        {title}
      </div>
      {frames.map((fr, i) => {
        const tIn = prog(f, fr.pushedAt, 10);
        // the returned frame lifts away with an in-out ease (an ease-out exit jumps half-way in one frame)
        const outT2 = fr.poppedAt !== undefined ? prog(f, fr.poppedAt + POP_HOLD, POP_OUT, EASE_IN_OUT) : 0;
        if (outT2 >= 1) return null;
        const yPos = baseY - (fr.depth + 1) * (frameH + gap);
        const tSt = prog(f, fr.stAt, 8);
        const A = look(fr.was);
        const B = look(fr.st);
        const glow = mix(A.glow, B.glow, tSt);
        const stateLabel = (st: St, o: number, key: string) =>
          st === "returning" ? (
            <span
              key={key}
              style={{ gridArea: "1 / 1", fontFamily: FONT.head, fontWeight: 800, fontSize: fontSize * 0.85, letterSpacing: 2, color: C.mint, opacity: o, whiteSpace: "nowrap" }}
            >
              RETURNS {fr.value}
            </span>
          ) : (
            <span
              key={key}
              style={{
                gridArea: "1 / 1",
                fontFamily: FONT.head,
                fontWeight: 700,
                fontSize: fontSize * 0.62,
                letterSpacing: 3,
                color: st === "running" ? C.red : C.dim,
                opacity: o,
                whiteSpace: "nowrap",
              }}
            >
              {st === "running" ? "RUNNING" : fr.note ?? "WAITING"}
            </span>
          );
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: yPos - (1 - tIn) * 40 - outT2 * 50,
              width: w,
              height: frameH,
              opacity: tIn * (1 - outT2),
              background: mixCss(A.bg, B.bg, tSt),
              borderLeft: `6px solid ${mixCss(A.border, B.border, tSt)}`,
              clipPath: cut(12),
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              boxSizing: "border-box",
              padding: "0 22px",
              boxShadow: glow > 0 ? `0 0 ${18 + 10 * pulse(f, 30)}px ${alpha(C.red, 0.25 * glow)}` : undefined,
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize, color: C.text, whiteSpace: "pre" }}>{fr.label}</span>
            <div style={{ display: "grid", justifyItems: "end", alignItems: "center" }}>
              {fr.was !== fr.st && tSt < 1 ? stateLabel(fr.was, 1 - tSt, "was") : null}
              {stateLabel(fr.st, fr.was !== fr.st ? tSt : 1, "now")}
            </div>
          </div>
        );
      })}
    </div>
  );
};
