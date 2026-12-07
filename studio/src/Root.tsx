import React from "react";
import { CalculateMetadataFunction, Composition, Folder, Still } from "remotion";
import { EpisodeShell } from "./components/EpisodeShell";
import { PosterView } from "./components/Poster";
import { EPISODES } from "./episodes/registry";
import type { EpisodeScript } from "./lib/timeline";
import { RaidPoster } from "./episodes/raid01/poster";
import { OdometerPoster } from "./episodes/raid02/poster";
import { MarketPoster } from "./episodes/raid03/poster";
import { OUT_FPS, toReal } from "./lib/time";
import "./lib/finish.css";

type EpProps = { ep: string };

// each Boss Raid build-up has its own poster (the boss is the star); anything else in series "raids" falls back to the fence poster
const RAID_POSTERS: Record<string, React.FC<{ s: EpisodeScript }>> = { raid01: RaidPoster, raid02: OdometerPoster, raid03: MarketPoster };
const Poster: React.FC<EpProps> = ({ ep }) => {
  const s = EPISODES[ep].script;
  if ((s as unknown as { series?: string }).series !== "raids") return <PosterView s={s} />;
  const P = RAID_POSTERS[ep] ?? RaidPoster;
  return <P s={s} />;
};

const Episode: React.FC<EpProps> = ({ ep }) => {
  const E = EPISODES[ep];
  return <EpisodeShell layout={E.layout} script={E.script} scenes={E.scenes} />;
};

// Duration is dynamic: it comes from the narration timings in layout.json.
const calculateMetadata: CalculateMetadataFunction<EpProps> = ({ props }) => ({
  durationInFrames: toReal(EPISODES[props.ep].layout.durationInFrames),
  defaultOutName: props.ep,
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Episodes">
        <Composition id="ep01" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep01" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep02" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep02" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep03" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep03" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep04" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep04" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep05" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep05" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep06" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep06" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep07" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep07" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep08" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep08" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep09" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep09" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep10" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep10" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep11" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep11" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep12" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep12" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep13" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep13" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep14" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep14" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep15" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep15" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep16" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep16" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep17" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep17" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep18" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep18" }} calculateMetadata={calculateMetadata} />
        <Composition id="ep19" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "ep19" }} calculateMetadata={calculateMetadata} />
      </Folder>
      <Folder name="Raids">
        <Composition id="raid01" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "raid01" }} calculateMetadata={calculateMetadata} />
        <Composition id="raid02" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "raid02" }} calculateMetadata={calculateMetadata} />
        <Composition id="raid03" component={Episode} durationInFrames={300} fps={OUT_FPS} width={1920} height={1080} defaultProps={{ ep: "raid03" }} calculateMetadata={calculateMetadata} />
      </Folder>
      <Folder name="Posters">
        <Still id="poster-ep01" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep01" }} />
        <Still id="poster-ep02" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep02" }} />
        <Still id="poster-ep03" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep03" }} />
        <Still id="poster-ep04" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep04" }} />
        <Still id="poster-ep05" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep05" }} />
        <Still id="poster-ep06" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep06" }} />
        <Still id="poster-ep07" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep07" }} />
        <Still id="poster-ep08" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep08" }} />
        <Still id="poster-ep09" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep09" }} />
        <Still id="poster-ep10" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep10" }} />
        <Still id="poster-ep11" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep11" }} />
        <Still id="poster-ep12" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep12" }} />
        <Still id="poster-ep13" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep13" }} />
        <Still id="poster-ep14" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep14" }} />
        <Still id="poster-ep15" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep15" }} />
        <Still id="poster-ep16" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep16" }} />
        <Still id="poster-ep17" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep17" }} />
        <Still id="poster-ep18" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep18" }} />
        <Still id="poster-ep19" component={Poster} width={1920} height={1080} defaultProps={{ ep: "ep19" }} />
        <Still id="poster-raid01" component={Poster} width={1920} height={1080} defaultProps={{ ep: "raid01" }} />
        <Still id="poster-raid02" component={Poster} width={1920} height={1080} defaultProps={{ ep: "raid02" }} />
        <Still id="poster-raid03" component={Poster} width={1920} height={1080} defaultProps={{ ep: "raid03" }} />
      </Folder>
    </>
  );
};
