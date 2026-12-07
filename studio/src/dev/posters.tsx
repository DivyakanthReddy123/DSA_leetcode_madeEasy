// Isolated entry for episode posters: imports only the scripts (never the scenes), so it always bundles.
// Usage (from studio/): npx remotion still src/dev/posters.tsx poster-ep01 ../site/media/ep01.jpg --image-format=jpeg
import React from "react";
import { Folder, registerRoot, Still } from "remotion";
import { PosterView } from "../components/Poster";
import type { EpisodeScript } from "../lib/timeline";
import s1 from "../episodes/ep01/script.json";
import s2 from "../episodes/ep02/script.json";
import s3 from "../episodes/ep03/script.json";
import s4 from "../episodes/ep04/script.json";
import s5 from "../episodes/ep05/script.json";
import s6 from "../episodes/ep06/script.json";
import s7 from "../episodes/ep07/script.json";
import s8 from "../episodes/ep08/script.json";
import s9 from "../episodes/ep09/script.json";
import s10 from "../episodes/ep10/script.json";
import s11 from "../episodes/ep11/script.json";
import s12 from "../episodes/ep12/script.json";
import s13 from "../episodes/ep13/script.json";
import s14 from "../episodes/ep14/script.json";
import s15 from "../episodes/ep15/script.json";
import s16 from "../episodes/ep16/script.json";
import s17 from "../episodes/ep17/script.json";
import s18 from "../episodes/ep18/script.json";
import s19 from "../episodes/ep19/script.json";
import sr1 from "../episodes/raid01/script.json";
import { RaidPoster } from "../episodes/raid01/poster";
import sr2 from "../episodes/raid02/script.json";
import { OdometerPoster } from "../episodes/raid02/poster";
import sr3 from "../episodes/raid03/script.json";
import { MarketPoster } from "../episodes/raid03/poster";
import "../lib/finish.css";

const SCRIPTS: Record<string, EpisodeScript> = {
  ep01: s1 as unknown as EpisodeScript,
  ep02: s2 as unknown as EpisodeScript,
  ep03: s3 as unknown as EpisodeScript,
  ep04: s4 as unknown as EpisodeScript,
  ep05: s5 as unknown as EpisodeScript,
  ep06: s6 as unknown as EpisodeScript,
  ep07: s7 as unknown as EpisodeScript,
  ep08: s8 as unknown as EpisodeScript,
  ep09: s9 as unknown as EpisodeScript,
  ep10: s10 as unknown as EpisodeScript,
  ep11: s11 as unknown as EpisodeScript,
  ep12: s12 as unknown as EpisodeScript,
  ep13: s13 as unknown as EpisodeScript,
  ep14: s14 as unknown as EpisodeScript,
  ep15: s15 as unknown as EpisodeScript,
  ep16: s16 as unknown as EpisodeScript,
  ep17: s17 as unknown as EpisodeScript,
  ep18: s18 as unknown as EpisodeScript,
  ep19: s19 as unknown as EpisodeScript,
  raid01: sr1 as unknown as EpisodeScript,
  raid02: sr2 as unknown as EpisodeScript,
  raid03: sr3 as unknown as EpisodeScript,
};
// series "raids" (Boss Raid build-ups) get their own posters: the boss itself is the star
const RAID_POSTERS: Record<string, React.FC<{ s: EpisodeScript }>> = { raid01: RaidPoster, raid02: OdometerPoster, raid03: MarketPoster };
const Poster: React.FC<{ ep: string }> = ({ ep }) => {
  const s = SCRIPTS[ep];
  if ((s as unknown as { series?: string }).series !== "raids") return <PosterView s={s} />;
  const P = RAID_POSTERS[ep] ?? RaidPoster;
  return <P s={s} />;
};

const Root: React.FC = () => (
  <Folder name="Posters">
    {Object.keys(SCRIPTS).map((ep) => (
      <Still key={ep} id={`poster-${ep}`} component={Poster} width={1920} height={1080} defaultProps={{ ep }} />
    ))}
  </Folder>
);
registerRoot(Root);
