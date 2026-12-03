import React from "react";
import { AbsoluteFill, Sequence, staticFile } from "remotion";
import { Audio } from "@remotion/media";
import { C, FONT } from "../theme";
import { Background, Hud, SceneTitle, SlashWipe } from "./Frame";
import { CheckpointCard } from "./CheckpointCard";
import { KeyCaption } from "./KeyCaption";
import type { EpisodeLayout, EpisodeScript, SceneProps } from "../lib/timeline";
import { toReal } from "../lib/time";

const Missing: React.FC<{ id: string }> = ({ id }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
    <div style={{ fontFamily: FONT.display, fontSize: 80, color: C.dim }}>SCENE “{id}” NOT BUILT YET</div>
  </AbsoluteFill>
);

/**
 * Assembles an episode from its layout (timings) + script (checkpoints) + scene components:
 *  - one <Sequence> per scene (scene components get scene-relative frames)
 *  - layout frames are 30-fps scene frames; toReal() maps them onto the 60-fps composition
 *  - narration audio per beat, whoosh on transitions, chime on checkpoints
 *  - HUD, chapter titles, slash wipes and the CHECKPOINT cards
 */
export const EpisodeShell: React.FC<{
  layout: EpisodeLayout;
  script: EpisodeScript;
  scenes: Record<string, React.FC<SceneProps>>;
}> = ({ layout, script, scenes }) => {
  const cpNumbers: Record<string, number> = {};
  let n = 0;
  layout.scenes.forEach((sc) =>
    sc.checkpoints.forEach((c) => {
      if (script.checkpoints[c.id]?.kind !== "prequestion") cpNumbers[c.id] = ++n;
      else cpNumbers[c.id] = 0;
    }),
  );
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      {layout.scenes.map((sc) => {
        const Comp = scenes[sc.id];
        return (
          <Sequence
            key={sc.id}
            from={toReal(sc.from)}
            durationInFrames={toReal(sc.durationInFrames)}
            name={`${String(sc.index + 1).padStart(2, "0")} · ${sc.label}`}
          >
            <Background bigIndex={sc.index > 0 ? String(sc.index + 1).padStart(2, "0") : undefined} />
            {Comp ? <Comp scene={sc} script={script} /> : <Missing id={sc.id} />}
            {sc.index > 0 ? <SceneTitle index={sc.index + 1} label={sc.label} /> : null}
            {sc.checkpoints.map((c) => (
              <Sequence key={c.id} from={toReal(c.from)} durationInFrames={toReal(c.durationInFrames)} name={`Checkpoint ${c.id}`}>
                <CheckpointCard
                  def={script.checkpoints[c.id]}
                  id={c.id}
                  durationInFrames={c.durationInFrames}
                  number={cpNumbers[c.id]}
                />
              </Sequence>
            ))}
          </Sequence>
        );
      })}

      {layout.scenes.slice(1).map((sc) => (
        <Sequence key={`wipe-${sc.id}`} from={toReal(sc.from - 9)} durationInFrames={toReal(21)} name={`Wipe → ${sc.label}`}>
          <SlashWipe />
        </Sequence>
      ))}

      <Hud layout={layout} script={script} />
      <KeyCaption layout={layout} />

      {layout.scenes.flatMap((sc) =>
        sc.beats
          .filter((b) => b.audio)
          .map((b) => (
            <Sequence
              key={`vo-${sc.id}-${b.id}`}
              from={toReal(sc.from + b.from)}
              durationInFrames={toReal(b.durationInFrames + 4)}
              layout="none"
              name={`VO ${sc.id}.${b.id}`}
            >
              <Audio src={staticFile(b.audio as string)} />
            </Sequence>
          )),
      )}
      {layout.scenes.slice(1).map((sc) => (
        <Sequence key={`sfx-w-${sc.id}`} from={toReal(sc.from - 8)} durationInFrames={toReal(18)} layout="none" name="sfx whoosh">
          <Audio src={staticFile("sfx/whoosh.wav")} volume={0.16} />
        </Sequence>
      ))}
      {layout.scenes.flatMap((sc) =>
        sc.checkpoints.map((c) => (
          <Sequence key={`sfx-c-${c.id}`} from={toReal(sc.from + c.from)} durationInFrames={toReal(28)} layout="none" name="sfx checkpoint">
            <Audio src={staticFile("sfx/lock.wav")} volume={0.3} />
          </Sequence>
        )),
      )}
    </AbsoluteFill>
  );
};
