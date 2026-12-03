// Checks the ranked bank's pattern families (site/data/problems.js → OPT_DATA.patternFamilies):
// every problem maps to exactly one family, every confusable id exists, and the "name the pattern"
// choices are 8 distinct families that include the right one. Run: node tools/check_patterns.js
"use strict";
const path = require("path");
global.window = global;
require(path.join(__dirname, "..", "site", "data", "problems.js"));

const P = OPT_DATA.problems;
const F = OPT_DATA.patternFamilies;
const ids = new Set(F.map((f) => f.id));
let fails = 0;
const fail = (msg) => {
  fails++;
  console.log("  FAIL", msg);
};

if (ids.size !== F.length) fail("duplicate family ids");
for (const f of F) for (const c of f.confusable) if (!ids.has(c) || c === f.id) fail(`${f.id}: bad confusable ${c}`);
const count = {};
for (const p of P) {
  const hits = F.filter((f) => f.prefixes.some((x) => p.pattern.startsWith(x)));
  if (hits.length !== 1) fail(`#${p.id} "${p.pattern}" matches ${hits.length} families`);
  else count[hits[0].id] = (count[hits[0].id] || 0) + 1;
}
for (const f of F) if (!count[f.id]) fail(`family ${f.id} has no problems`);

// the same chooser the ranked view uses (kept in sync by hand: js/views/ranked.js R.patternChoices)
function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const byId = Object.fromEntries(F.map((f) => [f.id, f]));
function choices(right, seed) {
  const rnd = rng(seed || 1);
  const conf = right.confusable.map((id) => byId[id]).filter(Boolean).slice(0, 3);
  const rest = shuffle(F.filter((f) => f !== right && !conf.includes(f)), rnd);
  return shuffle([right, ...conf, ...rest].slice(0, 8), rnd);
}
for (const f of F)
  for (let seed = 1; seed < 400; seed += 37) {
    const c = choices(f, seed);
    if (c.length !== 8 || new Set(c).size !== 8 || !c.includes(f)) fail(`choices for ${f.id} (seed ${seed})`);
    if (!f.confusable.slice(0, 3).every((id) => c.includes(byId[id]))) fail(`choices for ${f.id} miss a confusable`);
  }
// the right answer should land in every position across seeds (no position bias)
const pos = new Set();
for (let seed = 1; seed < 2000; seed++) pos.add(choices(F[0], seed).indexOf(F[0]));
if (pos.size !== 8) fail(`the right answer only appears in positions ${[...pos].sort()}`);

console.log(`${P.length} problems → ${F.length} families:`, Object.entries(count).map(([k, v]) => `${k} ${v}`).join(", "));
console.log(fails ? `${fails} FAILED` : "ALL OK");
process.exit(fails ? 1 : 0);
