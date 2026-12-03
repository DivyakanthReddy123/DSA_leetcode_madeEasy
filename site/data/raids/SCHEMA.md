# BOSS RAIDS — data contract

A **Boss Raid** takes one genuinely hard contest problem that *looks impossible* (Codeforces ≈ 1900–2400 or an
AtCoder hard problem) and climbs to it through 4–6 **rungs**. Each rung is a much smaller problem that adds
**exactly one new idea** the boss needs and reuses the rung before it. After the last rung the boss is solvable.

One raid = one file `site/data/raids/<id>.js` (already linked from `index.html`). The engine
(`site/js/views/raids.js`) renders whatever raids are registered, sorted by `order`. Content and engine are
built independently, so **both sides follow this contract exactly**. The engine may *add* optional fields; it
must never require a field that is not listed here. Content must not invent fields the engine does not know
(put extra material inside the existing text fields instead).

```js
/* BOSS RAID: <boss title> — content verified by tools/raids/<id>/verify.py */
window.OPT_DATA = window.OPT_DATA || {};
OPT_DATA.raids = OPT_DATA.raids || {};
OPT_DATA.raids["fence"] = {
  id: "fence",                 // file name, [a-z0-9-]
  order: 1,                    // position in the raid list
  codename: "THE FENCE",       // short boss name for HUD/cards (≤ 18 chars, uppercase)
  topic: "recursion",          // one of OPT.TOPICS ids: recursion | backtracking | dp | greedy | trees | foundations
  tagline: "…",                // one-line hook (≤ 90 chars)

  boss: {
    title: "Painting Fence",   // official title
    source: "Codeforces",      // "Codeforces" | "AtCoder"
    ref: "448C",               // official id as people search for it ("448C", "EDPC S", …)
    url: "https://codeforces.com/problemset/problem/448/C",
    rating: 1900,              // number on the Codeforces scale
    ratingNote: "…",           // where the number comes from, e.g. "Codeforces problem rating, checked 2026-11-17"
    tags: ["divide and conquer", "dp", "greedy"],
    story: "…",                // the task in OUR OWN WORDS (never copied), ≤ 130 words
    io: "…",                   // input/output format, paraphrased, ≤ 60 words
    constraints: ["1 ≤ n ≤ 5000", "1 ≤ aᵢ ≤ 10⁹"],
    examples: [                // our OWN small examples (not the official samples), verified by verify.py
      { input: "5\n2 2 1 2 1\n", output: "3\n", why: "…" }
    ],
    wall: "…",                 // the "why brute force is impossible" moment, with real numbers (≤ 70 words)
    pretest: {                 // asked BEFORE the ladder (pretesting effect) — any answer is fine, never graded
      prompt: "…", options: ["…", "…", "…"], reveal: "…"
    },
  },

  rungs: [                     // 4–6 rungs, in climbing order
    {
      id: "r1",
      title: "…",              // ≤ 32 chars
      idea: "…",               // the ONE new idea, one sentence — shown as the rung's headline
      problem: "…",            // the small problem for this rung, ≤ 90 words (our own wording)
      practice: { label: "LeetCode 70 · Climbing Stairs", url: "https://leetcode.com/problems/climbing-stairs/" }, // optional, real & verified
      explain: ["…", "…"],     // the 1-minute explanation: 1–3 short paragraphs, ≤ 130 words total
      example: {               // tiny worked example, revealed step by step
        caption: "…",
        steps: ["…", "…", "…"] // 3–7 steps; each may contain `inline code`
      },
      code: "def …",           // short reference solution for THIS rung (Python 3, ≤ 25 lines, tested)
      check: { /* one interactive check — see "Checks" */ },
      hints: ["nudge", "stronger hint", "almost the answer"],   // exactly 3, increasing strength
      xp: 40,                  // 30–60
      task: null               // optional coding task (at most 2 rungs per raid) — see "Tasks"
    }
  ],

  final: {
    assemble: ["…", "…"],      // how the rungs click together (≤ 120 words); name the rung each part came from
    labels: [                  // subgoal labels for the final code: which lines came from which rung
      { rung: "r2", lines: [3, 6], note: "split at the shortest plank" }
    ],
    code: "import sys\n…",     // full boss solution: reads stdin, prints the answer (tested vs brute force)
    complexity: "O(n²) time in the worst case, O(n) extra memory",
    pitfalls: ["…", "…"],      // 2–4 classic mistakes (recursion depth, overflow, off-by-one …)
    tests: [                   // the in-browser judge: ≥ 12 tests, edge cases first; total ≤ 120 KB per raid
      { input: "…", output: "…", name: "single plank" }
    ],
    xp: 300
  }
};
```

## Checks (`rung.check`)
Every check has `type`, `prompt` (may contain `inline code`), optional `code` (a Python snippet shown above
the question) and `explain` (shown after answering, ≤ 70 words).

| type     | extra fields | how it works |
|----------|--------------|--------------|
| `mcq`    | `options: string[]` (2–5), `answer: index` | pick one |
| `number` | `answer: string` | type a value (e.g. predicted output); compared after trimming, case-insensitive; numbers compared numerically |
| `table`  | `rows: string[]`, `cols: string[]`, `cells: (string\|null)[][]` (null = blank to fill), `answer: string[][]` (full table) | fill the blank cells of a DP/recursion table; each blank checked separately |
| `order`  | `lines: string[]` (correct order, indentation kept), `distractors?: string[]` | Parsons problem: lines arrive shuffled, the player orders them (and leaves distractors out) |
| `line`   | `code` with exactly one `____`, `accept: string[]` | fill the blank in a line of code; compared after removing all whitespace |

## Tasks (`rung.task`, optional, at most 2 per raid)
`{ prompt, starter, tests: [{ input, output }] }` — a small stdin→stdout program the player can write and run in
the in-browser Python runner (same runner as the boss). Keep tests tiny.

## Clarifications (added after the first raids landed — engine and content both follow these)
- `inline code` in backticks may appear in **any** prose field (story, io, wall, idea, problem, explain, example
  caption/steps, check prompt/explain, hints, assemble, label notes, pitfalls, task prompt): render it everywhere.
- `final.labels[].lines` are **1-based, inclusive** line ranges of `final.code`.
- `rung.task` may be `null`; `rung.practice` may be absent.
- `boss.ratingIsEstimate` (optional, `true`): the rating is OUR estimate, not an official/derived rating (AtCoder's
  Educational DP Contest is unrated). The UI shows it as "≈1800" with an "est." marker and the `ratingNote` on hover/tap.
- Table checks: blank cells (`null`) are the ones the player fills; given cells may hold any text (e.g. `"—"`).
- Judge: each test's `input` is supplied as stdin, so `sys.stdin.read()`, `sys.stdin.readline()` and `input()` all
  work; stdout is compared after trimming trailing whitespace per line and trailing blank lines; generous per-test
  limit (~10 s) because Pyodide is several times slower than CPython. Solutions may raise the recursion limit
  (the fence staircase test recurses 5,000 calls deep).

## Rules for content
- **Verify** the boss online (title, id, URL, rating) and record how in `ratingNote`.
- **Paraphrase** every statement. Link to the original. Never paste official statement text or official samples.
- Every rung adds **one** idea and must be solvable with only the rungs before it plus Season 01 knowledge
  (recursion, memoization, backtracking, the DP recipe, greedy with an exchange argument).
- `tools/raids/<id>/verify.py` must: run every rung `code` and the boss `final.code` against a brute force on
  hundreds of random small inputs; recompute every `check` answer that is computable; regenerate/validate
  `final.tests` from the reference solution; and fail loudly on any mismatch. It reads the `.js` file itself, so
  the shipped data is exactly what was tested.
- Style: second person, short sentences, concrete numbers, no fluff. Python 3, readable names.
