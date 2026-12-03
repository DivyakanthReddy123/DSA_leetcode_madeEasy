import React from "react";
import { useCurrentFrame } from "../lib/time";
import { C, FONT, cut } from "../theme";
import { alpha, EASE_IN_OUT, EASE_OUT, prog } from "../lib/anim";
import type { EpisodeLayout } from "../lib/timeline";

/**
 * KEY-PHRASE captions — a small HUD chip that signals the point of the current beat.
 * Not a transcript: only beats with a `key` in script.json get one (a 2–6 word verbatim span
 * of the narration), so the words on screen reinforce what is heard instead of competing with
 * the visuals (signalling vs. redundancy, Mayer). The full transcript is the website's CC track.
 *
 * Timing (scene frames, 30/s): the chip eases in as its phrase is spoken (layout `key.at`), holds
 * until shortly after the beat's speech ends, then eases out. A following key replaces it with a
 * quick swap. It never shows over a CHECKPOINT card or across a scene transition.
 * Placement: bottom-left, just above the progress bar (y 950–1002), or `keyPos: "top"` →
 * top-right under the HUD bar (y 112–164) for beats whose scene uses the bottom edge.
 */
const ENTER = 9; // ease-in length
const EXIT = 8; // ease-out length
const SWAP = 6; // faster ease-out when the next key takes over
const HOLD = 15; // hold after the beat's speech ends
const MIN_SHOW = 66; // a key spoken at the very end of its beat still stays ~2.2 s (unless the next key, a card or the scene end comes first)
const LEAD = 2; // start this many frames before the phrase so it is readable as it is heard
const CHIP_H = 52;
const BOTTOM_Y = 1002 - CHIP_H; // bottom edge 12 px above the progress-bar ticks (y 1014)
const TOP_Y = 112;

type Slot = { id: string; text: string; at: number; until: number; exit: number; pos: "bottom" | "top" };

export const keySlots = (layout: EpisodeLayout): Slot[] => {
  const slots: Slot[] = [];
  for (const sc of layout.scenes) {
    const sceneEnd = sc.from + sc.durationInFrames;
    for (const b of sc.beats) {
      if (!b.key) continue;
      const at = sc.from + b.from + b.key.at - LEAD;
      let until = Math.max(sc.from + b.from + b.durationInFrames + HOLD, at + MIN_SHOW);
      for (const c of sc.checkpoints) {
        const cs = sc.from + c.from;
        if (cs > at) until = Math.min(until, cs - EXIT - 1);
      }
      until = Math.min(until, sceneEnd - 9 - EXIT); // gone before the slash wipe
      slots.push({ id: `${sc.id}.${b.id}`, text: b.key.text, at, until, exit: EXIT, pos: b.key.pos ?? "bottom" });
    }
  }
  slots.sort((a, b) => a.at - b.at);
  for (let i = 0; i + 1 < slots.length; i++) {
    const next = slots[i + 1];
    if (next.at < slots[i].until + slots[i].exit) {
      slots[i].until = Math.min(slots[i].until, next.at);
      slots[i].exit = SWAP;
    }
  }
  return slots;
};

const Chip: React.FC<{ slot: Slot; frame: number }> = ({ slot, frame }) => {
  const pin = prog(frame, slot.at, ENTER, EASE_OUT);
  const edge = prog(frame, slot.at, 5, EASE_OUT);
  const pout = prog(frame, slot.until, slot.exit, EASE_IN_OUT);
  const o = pin * (1 - pout);
  if (o <= 0.001) return null;
  const top = slot.pos === "top";
  const dy = (1 - pin) * (top ? -14 : 14) + pout * (top ? -8 : 8);
  return (
    <div
      style={{
        position: "absolute",
        top: top ? TOP_Y : BOTTOM_Y,
        ...(top ? { right: 110 } : { left: 110 }),
        height: CHIP_H,
        opacity: o,
        translate: `0px ${dy}px`,
        // the chip wipes open away from its coral edge
        clipPath: `inset(-2px ${(1 - pin) * 100}% -2px 0)`,
        display: "flex",
        alignItems: "stretch",
        filter: `drop-shadow(0 6px 18px ${alpha(C.bgDeep, 0.55)})`,
      }}
    >
      <div style={{ width: 6, background: C.red, scale: `1 ${edge}`, boxShadow: `0 0 14px ${alpha(C.red, 0.55)}` }} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "0 24px 0 18px",
          background: alpha(C.bg, 0.8),
          clipPath: cut(12),
          borderTop: `1px solid ${alpha(C.text, 0.1)}`,
        }}
      >
        <span
          style={{
            fontFamily: FONT.head,
            fontWeight: 700,
            fontSize: 34,
            lineHeight: 1,
            letterSpacing: 2.2,
            textTransform: "uppercase",
            color: C.text,
            whiteSpace: "nowrap",
            translate: `${(1 - pin) * -10}px 0px`,
            paddingTop: 3,
          }}
        >
          {slot.text}
        </span>
      </div>
    </div>
  );
};

export const KeyCaption: React.FC<{ layout: EpisodeLayout }> = ({ layout }) => {
  const frame = useCurrentFrame();
  const slots = React.useMemo(() => keySlots(layout), [layout]);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, pointerEvents: "none" }}>
      {slots
        .filter((s) => frame >= s.at - 1 && frame <= s.until + s.exit + 1)
        .map((s) => (
          <Chip key={s.id} slot={s} frame={frame} />
        ))}
    </div>
  );
};
