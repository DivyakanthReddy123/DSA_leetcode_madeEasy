import { useCurrentFrame as useRealFrame } from "remotion";

/**
 * Scene time vs. video time
 * -------------------------
 * Every scene, layout.json and helper is authored in 30-fps "scene frames" (1 unit = 1/30 s).
 * The video itself renders at OUT_FPS (60) for smoother motion. This module is the ONLY bridge:
 *   - scenes call useCurrentFrame() from HERE (not from "remotion"): it returns scene frames,
 *     fractional between whole frames (0, 0.5, 1, 1.5, ...), so interpolate()/spring() animate
 *     on every rendered frame while all timing numbers keep their meaning;
 *   - EpisodeShell converts layout frames to composition frames with toReal() for <Sequence>.
 * Rule for scene code: if you index an array or seed rand() with a frame-derived number,
 * wrap it in Math.floor() first (frames are no longer always integers).
 */
export const SCENE_FPS = 30;
export const OUT_FPS = 60;
export const TIME_SCALE = OUT_FPS / SCENE_FPS;

/** Current time in scene frames (30 per second; fractional at 60 fps). */
export const useCurrentFrame = (): number => useRealFrame() / TIME_SCALE;

/** Scene frames -> composition (video) frames, for <Sequence from/durationInFrames> and composition length. */
export const toReal = (sceneFrames: number): number => Math.round(sceneFrames * TIME_SCALE);
