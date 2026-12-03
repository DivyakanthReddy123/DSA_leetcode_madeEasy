#!/usr/bin/env node
// Resolve beat references to absolute frame numbers for still renders.
//
//   node tools/frames.mjs ep02 open.c  tree.e:end  count.d+30  cp:cp2  repeats.b:end-15  memo.g@0.5
//
//   scene.beat        start of the beat
//   scene.beat:end    end of the beat's speech
//   scene.beat+N/-N   offset in frames (works with :end too, e.g. tree.e:end-10)
//   scene.beat@0.5    halfway through the beat's speech
//   cp:<id>           1.5 s into checkpoint card <id>
//   scene             start of the scene (+N allowed)
// Refs are resolved in 30-fps scene frames (layout.json) and printed as 60-fps composition frames
// (x TIME_SCALE, see src/lib/time.ts), comma-separated, ready for `--frames=`.
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const here = path.dirname(url.fileURLToPath(import.meta.url));
const [ep, ...refs] = process.argv.slice(2);
if (!ep || refs.length === 0) {
  console.error("usage: node tools/frames.mjs <ep> <ref> [ref...]");
  process.exit(1);
}
const L = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "episodes", ep, "layout.json"), "utf8"));
const TIME_SCALE = 2; // keep in sync with src/lib/time.ts (OUT_FPS / SCENE_FPS)
const out = [];
for (const ref of refs) {
  let m;
  if ((m = /^cp:(\w+)([+-]\d+)?$/.exec(ref))) {
    const sc = L.scenes.find((s) => s.checkpoints.some((c) => c.id === m[1]));
    if (!sc) throw new Error(`no checkpoint ${m[1]}`);
    const c = sc.checkpoints.find((c) => c.id === m[1]);
    out.push((sc.from + c.from + 45 + Number(m[2] ?? 0)) * TIME_SCALE);
    continue;
  }
  m = /^([\w-]+)(?:\.(\w+))?(?::(end))?(?:@([\d.]+))?([+-]\d+)?$/.exec(ref);
  if (!m) throw new Error(`bad ref ${ref}`);
  const [, sid, bid, isEnd, fracS, offS] = m;
  const sc = L.scenes.find((s) => s.id === sid);
  if (!sc) throw new Error(`no scene ${sid}`);
  let f = sc.from;
  if (bid) {
    const b = sc.beats.find((x) => x.id === bid);
    if (!b) throw new Error(`no beat ${sid}.${bid}`);
    if (fracS) f += b.from + Math.round(b.durationInFrames * Number(fracS));
    else f += isEnd ? b.from + b.durationInFrames : b.from;
  }
  f += Number(offS ?? 0);
  out.push(Math.round(Math.max(0, Math.min(L.durationInFrames - 0.5, f)) * TIME_SCALE));
}
console.log(out.join(","));
