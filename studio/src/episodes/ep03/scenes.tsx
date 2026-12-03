import { Open } from "./open";
import { TreeScene } from "./tree";
import { TemplateScene } from "./template";
import { PermsScene } from "./perms";
import { PruneScene } from "./prune";
import { CostScene } from "./cost";
import { OutroScene } from "./outro";

/**
 * EP03 · Choose · Explore · Unchoose (backtracking).
 * Each scene lives in its own file in this folder; narration-measured timing cues are in cues.tsx,
 * the local tree renderer + helpers in kit.tsx.
 */
export const EP03_SCENES = {
  open: Open,
  tree: TreeScene,
  template: TemplateScene,
  perms: PermsScene,
  prune: PruneScene,
  cost: CostScene,
  outro: OutroScene,
};
