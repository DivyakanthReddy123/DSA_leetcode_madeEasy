import { SCENE_FPS, useCurrentFrame } from "./time";
import { prog } from "./anim";

/* ------------------------------------------------------------------ *
 * Types for layout.json (written by tools/tts/build_audio.py)         *
 * All frame numbers inside a scene are RELATIVE to the scene start.  *
 * Inside a beat (segments, key) they are relative to the beat start. *
 * ------------------------------------------------------------------ */
/** One spoken sentence of a beat, measured from the narration audio. */
export type Segment = {
  text: string;
  /** char offset of this sentence inside the beat text */
  c: number;
  /** beat-relative frame where the sentence's speech starts (exact) */
  from: number;
  durationInFrames: number;
  /** beat-relative onset frame of each whitespace-separated word (exact after a sentence start or a clause pause, phoneme-weighted between) */
  w?: number[];
};
/** On-screen key phrase (lower-third chip) — a verbatim span of the beat's narration. */
export type BeatKey = { text: string; at: number; pos?: "bottom" | "top" };
export type Beat = {
  id: string;
  from: number;
  durationInFrames: number;
  audio: string | null;
  text: string;
  segments?: Segment[];
  key?: BeatKey;
};
export type CheckpointSlot = { id: string; from: number; durationInFrames: number };
export type SceneLayout = {
  id: string;
  label: string;
  index: number;
  from: number;
  durationInFrames: number;
  beats: Beat[];
  checkpoints: CheckpointSlot[];
};
export type EpisodeLayout = {
  id: string;
  fps: number;
  durationInFrames: number;
  seconds: number;
  scenes: SceneLayout[];
  checkpoints: { id: string; sceneId: string; frame: number }[];
};

export type CheckpointDef = {
  kind: "prequestion" | "mcq";
  title: string;
  prompt: string;
  code?: string;
  options: string[];
  answer: number;
  explain: string;
};

export type PatternCardDef = { name: string; rules: string[]; template: string };

export type EpisodeScript = {
  id: string;
  code: string;
  title: string;
  tagline: string;
  topic: string;
  level: number;
  ratingBand: [number, number];
  matches: number[];
  patternCard: PatternCardDef;
  checkpoints: Record<string, CheckpointDef>;
  scenes: { id: string; label: string; beats: { id: string; say?: string; v?: string; key?: string; keyPos?: "bottom" | "top" }[] }[];
};

export type SceneProps = { scene: SceneLayout; script: EpisodeScript };

const wordStarts = (s: string): number[] => {
  const out: number[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out.push(m.index);
  return out;
};

/**
 * Beat-relative frame at which character `idx` of the beat text is spoken.
 * Finds the sentence segment holding `idx` and interpolates inside that sentence only
 * (between its measured word onsets when present). Mirrors time_at_char() in tools/tts/build_audio.py.
 */
export const timeAtChar = (b: Beat, idx: number): number => {
  const segs = b.segments;
  if (!segs || segs.length === 0) return (b.durationInFrames * Math.max(0, idx - 1)) / Math.max(1, b.text.length);
  let k = 0;
  for (let j = 0; j < segs.length; j++) if (segs[j].c <= idx) k = j;
  const seg = segs[k];
  const local = idx - seg.c;
  if (local >= seg.text.length && k + 1 < segs.length) return segs[k + 1].from; // between two sentences
  const end = seg.from + seg.durationInFrames;
  const starts = wordStarts(seg.text);
  if (seg.w && seg.w.length === starts.length && starts.length > 0) {
    let j = 0;
    for (let q = 0; q < starts.length; q++) if (starts[q] <= local) j = q;
    const c0 = starts[j];
    const c1 = j + 1 < starts.length ? starts[j + 1] : seg.text.length;
    const f0 = seg.w[j];
    const f1 = j + 1 < seg.w.length ? seg.w[j + 1] : end;
    return f0 + (f1 - f0) * Math.min(1, Math.max(0, (local - c0) / Math.max(1, c1 - c0)));
  }
  return seg.from + seg.durationInFrames * Math.min(1, local / Math.max(1, seg.text.length));
};

/**
 * useScene(scene) — the timing toolkit every scene uses.
 *
 *   const T = useScene(scene);
 *   T.s.b            start frame of beat "b"
 *   T.e.b            end frame of beat "b" (speech finished)
 *   T.cp.cp2         start frame of checkpoint card "cp2" within this scene
 *   T.p("b", 15)     0→1 progress over 15 frames from the start of beat b
 *   T.after("b")     true once beat b has started
 *   T.word("g", "Five")   frame when the word "Five" is spoken in beat g (its sentence is measured
 *                         from the audio: exact at sentence starts, ~0.1 s inside a sentence)
 *   T.frac("g", 0.5)      frame halfway through beat g's speech
 */
export const useScene = (scene: SceneLayout) => {
  const frame = useCurrentFrame(); // scene frames (30/s), fractional at 60 fps
  const fps = SCENE_FPS;
  const s: Record<string, number> = {};
  const e: Record<string, number> = {};
  const text: Record<string, string> = {};
  const beat: Record<string, Beat> = {};
  for (const b of scene.beats) {
    s[b.id] = b.from;
    e[b.id] = b.from + b.durationInFrames;
    text[b.id] = b.text;
    beat[b.id] = b;
  }
  const cp: Record<string, number> = {};
  const cpEnd: Record<string, number> = {};
  for (const c of scene.checkpoints) {
    cp[c.id] = c.from;
    cpEnd[c.id] = c.from + c.durationInFrames;
  }
  const frac = (id: string, f: number) => Math.round(s[id] + (e[id] - s[id]) * f);
  /** Frame when `phrase` (its `nth` occurrence) is spoken inside beat `id` — found in its sentence segment. */
  const word = (id: string, phrase: string, nth = 0) => {
    const t = text[id] ?? "";
    let idx = -1;
    let from = 0;
    for (let k = 0; k <= nth; k++) {
      idx = t.indexOf(phrase, from);
      if (idx < 0) break;
      from = idx + 1;
    }
    if (idx < 0) {
      if (typeof console !== "undefined") console.warn(`[useScene.word] phrase "${phrase}" not found in beat "${id}" of scene "${scene.id}" — falling back to the beat start`);
      return s[id];
    }
    return Math.round(s[id] + timeAtChar(beat[id], idx));
  };
  return {
    frame,
    fps,
    s,
    e,
    cp,
    cpEnd,
    dur: scene.durationInFrames,
    frac,
    word,
    p: (id: string, dur = 15, offset = 0) => prog(frame, (s[id] ?? 0) + offset, dur),
    after: (id: string, offset = 0) => frame >= (s[id] ?? 0) + offset,
  };
};

export type SceneTiming = ReturnType<typeof useScene>;
