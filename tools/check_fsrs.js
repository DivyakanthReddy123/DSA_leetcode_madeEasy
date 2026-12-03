// Runs the FSRS-6 test vectors from docs/research/B_adaptive_practice.md §2.1.7 against site/js/fsrs.js.
// Run: node tools/check_fsrs.js
"use strict";
const path = require("path");
global.window = global;
require(path.join(__dirname, "..", "site", "js", "fsrs.js"));
const { review, R, interval } = window.FSRS;

let fails = 0;
const near = (a, b, tol) => Math.abs(a - b) <= tol;
function expect(name, got, want, tol = 0.0015) {
  const ok = Array.isArray(want) ? want.every((w, i) => near(got[i], w, tol)) : near(got, want, tol);
  if (!ok) fails++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}: ${JSON.stringify(Array.isArray(got) ? got.map((x) => +x.toFixed(3)) : +got.toFixed(3))}${ok ? "" : ` (want ${JSON.stringify(want)})`}`);
}

// 1. a new item graded Again / Hard / Good / Easy
const first = [1, 2, 3, 4].map((g) => review(null, g, 0));
expect("new item S", first.map((c) => c.S), [0.212, 1.293, 2.307, 8.296]);
expect("new item D", first.map((c) => c.D), [6.413, 5.112, 2.118, 1.0]);
expect("new item interval", first.map((c) => c.I), [1, 1, 2, 8], 0);

// 2. Good each time it falls due: 2 d → 11 d → 46 d → 163 d
let c = review(null, 3, 0);
const days = [c.I];
const stab = [];
for (let k = 0; k < 3; k++) {
  c = review(c, 3, c.I);
  days.push(c.I);
  stab.push(c.S);
}
expect("Good × 4 intervals", days, [2, 11, 46, 163], 0);
expect("Good × 4 stability", stab, [10.964, 46.28, 162.862], 0.002);

// 3. S = 20, D = 5, reviewed at t = 20 (R = .900)
const mid = [1, 2, 3, 4].map((g) => review({ S: 20, D: 5 }, g, 20));
expect("S=20 D=5 t=20 → S'", mid.map((x) => x.S), [1.944, 43.604, 59.249, 93.509], 0.002);
expect("S=20 D=5 t=20 → D'", mid.map((x) => x.D), [8.342, 6.666, 4.99, 3.314], 0.002);
expect("…reviewed at R", mid[0].R, 0.9, 0.0005);

// 4. the forgetting curve
expect("R at t = S, 2S, 5S", [R(10, 10), R(20, 10), R(50, 10)], [0.9, 0.846, 0.761]);

// 5. desired retention
expect("S = 10 interval at r = .90 / .85 / .80", [interval(10, 0.9), interval(10, 0.85), interval(10, 0.8)], [10, 19, 33], 0);

console.log(fails ? `${fails} FAILED` : "ALL OK");
process.exit(fails ? 1 : 0);
