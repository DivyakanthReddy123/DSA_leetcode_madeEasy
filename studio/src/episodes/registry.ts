import type React from "react";
import type { EpisodeLayout, EpisodeScript, SceneProps } from "../lib/timeline";

import l1 from "./ep01/layout.json";
import s1 from "./ep01/script.json";
import { EP01_SCENES } from "./ep01/scenes";
import l2 from "./ep02/layout.json";
import s2 from "./ep02/script.json";
import { EP02_SCENES } from "./ep02/scenes";
import l3 from "./ep03/layout.json";
import s3 from "./ep03/script.json";
import { EP03_SCENES } from "./ep03/scenes";
import l4 from "./ep04/layout.json";
import s4 from "./ep04/script.json";
import { EP04_SCENES } from "./ep04/scenes";
import l5 from "./ep05/layout.json";
import s5 from "./ep05/script.json";
import { EP05_SCENES } from "./ep05/scenes";
import l6 from "./ep06/layout.json";
import s6 from "./ep06/script.json";
import { EP06_SCENES } from "./ep06/scenes";
import l7 from "./ep07/layout.json";
import s7 from "./ep07/script.json";
import { EP07_SCENES } from "./ep07/scenes";
import l8 from "./ep08/layout.json";
import s8 from "./ep08/script.json";
import { EP08_SCENES } from "./ep08/scenes";
import l9 from "./ep09/layout.json";
import s9 from "./ep09/script.json";
import { EP09_SCENES } from "./ep09/scenes";
import l10 from "./ep10/layout.json";
import s10 from "./ep10/script.json";
import { EP10_SCENES } from "./ep10/scenes";
import l11 from "./ep11/layout.json";
import s11 from "./ep11/script.json";
import { EP11_SCENES } from "./ep11/scenes";
import l12 from "./ep12/layout.json";
import s12 from "./ep12/script.json";
import { EP12_SCENES } from "./ep12/scenes";
import l13 from "./ep13/layout.json";
import s13 from "./ep13/script.json";
import { EP13_SCENES } from "./ep13/scenes";
import l14 from "./ep14/layout.json";
import s14 from "./ep14/script.json";
import { EP14_SCENES } from "./ep14/scenes";
import l15 from "./ep15/layout.json";
import s15 from "./ep15/script.json";
import { EP15_SCENES } from "./ep15/scenes";
import l16 from "./ep16/layout.json";
import s16 from "./ep16/script.json";
import { EP16_SCENES } from "./ep16/scenes";
import l17 from "./ep17/layout.json";
import s17 from "./ep17/script.json";
import { EP17_SCENES } from "./ep17/scenes";
import l18 from "./ep18/layout.json";
import s18 from "./ep18/script.json";
import { EP18_SCENES } from "./ep18/scenes";
import l19 from "./ep19/layout.json";
import s19 from "./ep19/script.json";
import { EP19_SCENES } from "./ep19/scenes";
import lr1 from "./raid01/layout.json";
import sr1 from "./raid01/script.json";
import { RAID01_SCENES } from "./raid01/scenes";
import lr2 from "./raid02/layout.json";
import sr2 from "./raid02/script.json";
import { RAID02_SCENES } from "./raid02/scenes";
import lr3 from "./raid03/layout.json";
import sr3 from "./raid03/script.json";
import { RAID03_SCENES } from "./raid03/scenes";

export type EpisodeEntry = {
  layout: EpisodeLayout;
  script: EpisodeScript;
  scenes: Record<string, React.FC<SceneProps>>;
};

export const EPISODES: Record<string, EpisodeEntry> = {
  ep01: { layout: l1 as unknown as EpisodeLayout, script: s1 as unknown as EpisodeScript, scenes: EP01_SCENES },
  ep02: { layout: l2 as unknown as EpisodeLayout, script: s2 as unknown as EpisodeScript, scenes: EP02_SCENES },
  ep03: { layout: l3 as unknown as EpisodeLayout, script: s3 as unknown as EpisodeScript, scenes: EP03_SCENES },
  ep04: { layout: l4 as unknown as EpisodeLayout, script: s4 as unknown as EpisodeScript, scenes: EP04_SCENES },
  ep05: { layout: l5 as unknown as EpisodeLayout, script: s5 as unknown as EpisodeScript, scenes: EP05_SCENES },
  // Season 02 (series "season02")
  ep06: { layout: l6 as unknown as EpisodeLayout, script: s6 as unknown as EpisodeScript, scenes: EP06_SCENES },
  ep07: { layout: l7 as unknown as EpisodeLayout, script: s7 as unknown as EpisodeScript, scenes: EP07_SCENES },
  ep08: { layout: l8 as unknown as EpisodeLayout, script: s8 as unknown as EpisodeScript, scenes: EP08_SCENES },
  ep09: { layout: l9 as unknown as EpisodeLayout, script: s9 as unknown as EpisodeScript, scenes: EP09_SCENES },
  ep10: { layout: l10 as unknown as EpisodeLayout, script: s10 as unknown as EpisodeScript, scenes: EP10_SCENES },
  ep11: { layout: l11 as unknown as EpisodeLayout, script: s11 as unknown as EpisodeScript, scenes: EP11_SCENES },
  ep12: { layout: l12 as unknown as EpisodeLayout, script: s12 as unknown as EpisodeScript, scenes: EP12_SCENES },
  ep13: { layout: l13 as unknown as EpisodeLayout, script: s13 as unknown as EpisodeScript, scenes: EP13_SCENES },
  ep14: { layout: l14 as unknown as EpisodeLayout, script: s14 as unknown as EpisodeScript, scenes: EP14_SCENES },
  ep15: { layout: l15 as unknown as EpisodeLayout, script: s15 as unknown as EpisodeScript, scenes: EP15_SCENES },
  ep16: { layout: l16 as unknown as EpisodeLayout, script: s16 as unknown as EpisodeScript, scenes: EP16_SCENES },
  ep17: { layout: l17 as unknown as EpisodeLayout, script: s17 as unknown as EpisodeScript, scenes: EP17_SCENES },
  ep18: { layout: l18 as unknown as EpisodeLayout, script: s18 as unknown as EpisodeScript, scenes: EP18_SCENES },
  ep19: { layout: l19 as unknown as EpisodeLayout, script: s19 as unknown as EpisodeScript, scenes: EP19_SCENES },
  // BOSS RAID build-up videos (series "raids")
  raid01: { layout: lr1 as unknown as EpisodeLayout, script: sr1 as unknown as EpisodeScript, scenes: RAID01_SCENES },
  raid02: { layout: lr2 as unknown as EpisodeLayout, script: sr2 as unknown as EpisodeScript, scenes: RAID02_SCENES },
  raid03: { layout: lr3 as unknown as EpisodeLayout, script: sr3 as unknown as EpisodeScript, scenes: RAID03_SCENES },
};
