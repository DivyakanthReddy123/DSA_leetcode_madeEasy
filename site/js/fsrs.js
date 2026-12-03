/* FSRS-6 memory model — the review scheduler (docs/research/B_adaptive_practice.md §2.1).
 * A port of py-fsrs at day granularity with the published default weights and no learning steps.
 * Pure functions (no DOM), so tools/check_fsrs.js can run the research's test vectors in Node.
 *
 *   D difficulty 1–10 · S stability (days until recall falls to 90 %) · R retrievability (recall now)
 *   grades g: 1 Again · 2 Hard · 3 Good · 4 Easy · t = whole days since the last review
 */
(function (root) {
  "use strict";
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const DECAY = -W[20];
  const FACTOR = Math.pow(0.9, 1 / DECAY) - 1; // makes R(S, S) = 0.9
  const clampD = (d) => Math.min(10, Math.max(1, d));
  const clampS = (s) => Math.max(0.001, s);
  /** initial difficulty for a first grade (unclamped: the mean reversion targets D0(4) as is) */
  const D0 = (g) => W[4] - Math.exp(W[5] * (g - 1)) + 1;
  /** forgetting curve: recall probability t days after a review of stability S */
  const R = (t, S) => Math.pow(1 + (FACTOR * t) / S, DECAY);
  /** days until recall falls to the desired retention r (1 … maxI) */
  const interval = (S, r = 0.9, maxI = 365) => Math.min(maxI, Math.max(1, Math.round((S / FACTOR) * (Math.pow(r, 1 / DECAY) - 1))));
  /** difficulty after grade g: linear damping, then mean reversion towards D0(Easy) */
  const nextD = (D, g) => clampD(W[7] * D0(4) + (1 - W[7]) * (D - (W[6] * (g - 3) * (10 - D)) / 9));

  /** card = {S, D} (or null for a first review); returns the new {S, D}, the interval I in days and the R it was reviewed at */
  function review(card, g, t, r = 0.9, maxI = 365) {
    if (!card) {
      const S = clampS(W[g - 1]);
      return { S, D: clampD(D0(g)), I: interval(S, r, maxI), R: null };
    }
    const { S, D } = card;
    let S2;
    let Rv = null;
    if (t < 1) {
      // same-day review
      const inc = Math.exp(W[17] * (g - 3 + W[18])) * Math.pow(S, -W[19]);
      S2 = S * (g >= 2 ? Math.max(inc, 1) : inc);
    } else if (g === 1) {
      // lapse
      Rv = R(t, S);
      S2 = Math.min(W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - Rv)), S / Math.exp(W[17] * W[18]));
    } else {
      // successful recall: Hard is penalised, Easy gets a bonus
      Rv = R(t, S);
      const hard = g === 2 ? W[15] : 1;
      const easy = g === 4 ? W[16] : 1;
      S2 = S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - Rv)) - 1) * hard * easy);
    }
    S2 = clampS(S2);
    return { S: S2, D: nextD(D, g), I: interval(S2, r, maxI), R: Rv }; // the stability update used the OLD D (as py-fsrs)
  }

  root.FSRS = { W, R, D0, interval, review };
})(typeof window !== "undefined" ? window : globalThis);
