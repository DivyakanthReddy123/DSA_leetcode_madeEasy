import type { SceneTiming } from "../../lib/timeline";

/**
 * Word/phrase onsets in the narration (beat-relative frames @ 30 fps), one table per beat.
 *
 * GENERATED VALUES: tools/tts/build_audio.py rewrites the numbers (and `dur`) of this table every
 * time ep03's narration is rebuilt, from the measured sentence segments of the new audio — a key that
 * starts a sentence ("Push.", "Save.", "Pop.") is exact, one after a clause pause is exact, anything
 * else is placed by phoneme count inside its own sentence. Edit only the KEYS (add/remove phrases);
 * the build fills in the frames. Keys are literal phrases from the beat text; "#n" = n-th occurrence.
 *
 * Safety net: each entry stores the beat length it was measured on. If the narration changes without
 * a rebuild of this table, cue() falls back to T.word(beat, phrase, nth), which reads the same segments.
 */
type CueTable = Record<string, { dur: number; at: Record<string, number> }>;

export const CUES: CueTable = {
  "open.b": {
    dur: 306,
    at: {
      "You're in a maze": 1,
      "At every fork": 46,
      "you pick a path": 73,
      "and follow it": 99,
      "to the end": 125,
      "If it's a dead end": 156,
      "dead end": 176,
      "you walk back": 205,
      "the last fork": 235,
      "and try the next path": 264,
      "next path": 285,
    },
  },
  "open.c": {
    dur: 390,
    at: {
      "That walking back": 1,
      "backtracking": 56,
      "every subset": 137,
      "every permutation": 171,
      "every valid sudoku board": 228,
      "And it's the part": 305,
      "everyone forgets": 338,
    },
  },
  "open.d": {
    dur: 179,
    at: {
      "Pre-question": 1,
      "An array has twenty numbers": 47,
      "twenty numbers": 69,
      "How many different subsets": 112,
    },
  },
  "open.e": {
    dur: 250,
    at: {
      "About a million": 1,
      "Each number is either in": 45,
      "or out": 94,
      "Two choices": 126,
      "twenty times": 163,
      "Two to the twentieth": 204,
    },
  },
  "tree.a": {
    dur: 170,
    at: {
      "That in-or-out idea": 1,
      "Let's draw it": 113,
      "one, two, three": 145,
    },
  },
  "tree.b": {
    dur: 202,
    at: {
      "At the top": 1,
      "we decide about the number one": 38,
      "Take it": 100,
      "or skip it": 118,
      "That's two branches": 157,
    },
  },
  "tree.c": {
    dur: 264,
    at: {
      "Each branch": 1,
      "the number two": 65,
      "Then three": 102,
      "Three decisions": 144,
      "two options each": 185,
      "Eight leaves": 232,
    },
  },
  "tree.d": {
    dur: 438,
    at: {
      "And every leaf is a subset": 1,
      "One two three": 72,
      "One two.": 120,
      "One three": 156,
      "One.": 193,
      "Two three": 220,
      "Two.": 258,
      "Three.": 286,
      "And empty": 315,
      "All eight": 357,
      "none repeated": 374,
      "none missing": 413,
    },
  },
  "tree.e": {
    dur: 252,
    at: {
      "This is a decision tree": 1,
      "Every backtracking problem": 67,
      "and your code": 178,
      "walk through it": 225,
    },
  },
  "template.a": {
    dur: 218,
    at: {
      "Here's that walk in code": 1,
      "We keep a path": 63,
      "the choices we've made": 107,
      "and a list of results": 177,
    },
  },
  "template.b": {
    dur: 209,
    at: {
      "If we've decided": 1,
      "the path is a finished subset": 76,
      "Save a copy": 150,
      "and return": 181,
    },
  },
  "template.c": {
    dur: 106,
    at: {
      "Otherwise": 1,
      "choose": 24,
      "Append the number": 52,
    },
  },
  "template.d": {
    dur: 129,
    at: {
      "Explore": 1,
      "Recurse": 40,
      "to decide about the next number": 74,
    },
  },
  "template.e": {
    dur: 287,
    at: {
      "Unchoose": 1,
      "Pop the number back off": 42,
      "This is the backtrack": 99,
      "we're walking back to the fork": 153,
      "so the path is clean": 212,
      "other branch": 263,
    },
  },
  "template.f": {
    dur: 92,
    at: {
      "Then explore the skip branch": 1,
      "skip branch": 32,
      "without the number": 63,
    },
  },
  "template.g": {
    dur: 573,
    at: {
      "Watch the path breathe": 1,
      "Push#0": 90,
      "Push#1": 119,
      "Push#2": 149,
      "Save#0": 178,
      "Pop#0": 208,
      "Save#1": 237,
      "Pop#1": 267,
      "Push#3": 296,
      "Save#2": 326,
      "Pop#2": 356,
      "Save#3": 385,
      "That's every subset containing one": 418,
      "and the other half": 506,
    },
  },
  "template.h": {
    dur: 45,
    at: {
      "Here's a subtle one": 1,
    },
  },
  "template.i": {
    dur: 522,
    at: {
      "Because path is one list": 1,
      "keeps changing": 48,
      "Save the list itself": 93,
      "and you've only saved a reference": 134,
      "By the end": 226,
      "every entry points to the same list": 260,
      "which is now empty": 341,
      "You'd return eight empty lists": 391,
      "Always save a snapshot": 467,
    },
  },
  "perms.a": {
    dur: 314,
    at: {
      "Same template": 1,
      "different decisions": 40,
      "For permutations": 85,
      "isn't in or out": 193,
      "which unused number goes next": 247,
    },
  },
  "perms.b": {
    dur: 291,
    at: {
      "three choices": 24,
      "Then two": 67,
      "Then one": 101,
      "Three times": 136,
      "two times": 163,
      "times one": 172,
      "Six orderings": 207,
      "N factorial": 252,
    },
  },
  "perms.c": {
    dur: 311,
    at: {
      "In code": 1,
      "we track which numbers are used": 31,
      "Choose:": 98,
      "mark it": 112,
      "and append it": 131,
      "Explore:": 171,
      "recurse": 198,
      "Unchoose:": 231,
      "unmark it": 265,
      "and pop it": 287,
    },
  },
  "perms.e": {
    dur: 454,
    at: {
      "Every number stays marked as used": 1,
      "So after the first permutation": 84,
      "no branch can choose anything": 160,
      "exactly one answer": 268,
      "The rule": 317,
      "unchoose must undo": 349,
      "every single thing": 390,
      "that choose did": 424,
    },
  },
  "prune.a": {
    dur: 376,
    at: {
      "Now, the level up": 1,
      "Combination Sum": 54,
      "LeetCode thirty-nine": 104,
      "Find every combination": 158,
      "candidates": 218,
      "target": 278,
      "reuse numbers": 344,
    },
  },
  "prune.b": {
    dur: 369,
    at: {
      "Candidates two": 1,
      "two,": 25,
      "three,": 40,
      "six,": 51,
      "seven.": 62,
      "Target seven": 88,
      "Because numbers can repeat": 134,
      "grow forever": 247,
      "Two, plus": 286,
      "plus two#0": 296,
      "plus two#1": 327,
      "plus two#2": 347,
    },
  },
  "prune.c": {
    dur: 454,
    at: {
      "So we prune": 1,
      "Sort the candidates": 44,
      "and the moment": 94,
      "bigger than what's left": 151,
      "break out of the loop": 222,
      "Every candidate after it": 272,
      "so that whole part": 367,
      "never built": 432,
    },
  },
  "prune.d": {
    dur: 516,
    at: {
      "And to avoid": 1,
      "two two three": 134,
      "three two two": 172,
      "each call": 218,
      "only considers candidates": 240,
      "at or after its own index": 303,
      "Combinations come out": 371,
      "sorted order": 418,
      "so duplicates can't happen": 457,
    },
  },
  "prune.e": {
    dur: 87,
    at: {
      "The answers": 1,
      "two two three": 37,
      "and seven": 63,
    },
  },
  "prune.g": {
    dur: 451,
    at: {
      "Passing i": 1,
      "reuse the same number": 40,
      "Never going back": 102,
      "kills duplicate orderings": 177,
      "Change it to i plus one": 249,
      "different problem": 340,
      "each number used at most once": 385,
    },
  },
  "cost.a": {
    dur: 374,
    at: {
      "Is backtracking slow": 1,
      "Yes.": 65,
      "It's exponential": 96,
      "and often that's unavoidable": 144,
      "two to the n subsets": 241,
      "you have to write every one": 304,
    },
  },
  "cost.b": {
    dur: 311,
    at: {
      "brute force": 47,
      "good manners": 82,
      "It never builds a path further": 115,
      "and pruning": 215,
      "fast enough to pass": 275,
    },
  },
  "outro.a": {
    dur: 250,
    at: {
      "Pattern card": 1,
      "Choose.": 42,
      "Explore.": 75,
      "Unchoose.": 112,
      "Save a copy at the leaves": 153,
      "Prune early": 219,
    },
  },
  "outro.b": {
    dur: 245,
    at: {
      "Signals": 1,
      "all,": 64,
      "every,": 82,
      "generate,": 94,
      "list all possible": 134,
      "That's your cue for backtracking": 184,
    },
  },
  "outro.c": {
    dur: 328,
    at: {
      "Matches queued": 1,
      "Subsets": 51,
      "Permutations": 72,
      "Letter Combinations": 125,
      "Combination Sum": 217,
      "Stretch match": 265,
      "Word Search": 297,
    },
  },
  "outro.d": {
    dur: 586,
    at: {
      "Next episode": 1,
      "What if two different paths": 50,
      "same situation": 162,
      "Then we're doing the same work twice": 217,
      "and you already know the fix": 294,
      "We're going full dynamic programming": 354,
      "five-step recipe": 461,
    },
  },
};

/** cue(beat, phrase) → scene-relative frame when that phrase is spoken. */
export const makeCue =
  (T: SceneTiming, sceneId: string) =>
  (beat: string, key: string): number => {
    const m = CUES[`${sceneId}.${beat}`];
    const len = (T.e[beat] ?? 0) - (T.s[beat] ?? 0);
    if (m && Math.abs(len - m.dur) <= 1 && m.at[key] !== undefined) return T.s[beat] + m.at[key];
    const [phrase, nth] = key.split("#");
    return T.word(beat, phrase, nth ? Number(nth) : 0);
  };
