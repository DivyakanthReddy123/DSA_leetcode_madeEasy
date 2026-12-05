// Isolated dev entry for ep11: bundles ONLY this episode, so work on other episodes can't break its renders.
// Frames passed to --frames are 60-fps composition frames: get them from `node tools/frames.mjs`.
// Usage (from studio/): npx remotion render src/dev/ep11.tsx ep11 out/stills-ep11 --frames=... --image-format=png --muted
import React from "react";
import { Composition, registerRoot } from "remotion";
import { EpisodeShell } from "../components/EpisodeShell";
import type { EpisodeLayout, EpisodeScript } from "../lib/timeline";
import { OUT_FPS, toReal } from "../lib/time";
import layout from "../episodes/ep11/layout.json";
import script from "../episodes/ep11/script.json";
import { EP11_SCENES } from "../episodes/ep11/scenes";
import "../lib/finish.css";

const L = layout as unknown as EpisodeLayout;
const S = script as unknown as EpisodeScript;
const Ep: React.FC = () => <EpisodeShell layout={L} script={S} scenes={EP11_SCENES} />;
const Root: React.FC = () => (
  <Composition id="ep11" component={Ep} durationInFrames={toReal(L.durationInFrames)} fps={OUT_FPS} width={1920} height={1080} />
);
registerRoot(Root);
