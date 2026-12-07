"""
OPTIMAL// narration + timing builder
===================================

Turns an episode script (narration beats + checkpoints) into:
  * studio/public/audio/<ep>/<scene>-<beat>.wav   Kokoro TTS narration, 24 kHz mono, loudness-normalised
  * studio/src/episodes/<ep>/layout.json          frame-accurate timings that the Remotion video uses
                                                  (per beat: sentence `segments` with word onsets, optional `key`)
  * site/data/episodes/<ep>.js                    the same timings + checkpoints + per-sentence captions for the website
  * studio/src/episodes/<ep>/cues.tsx             (only if the episode has one) its CUES table is re-measured

Because Remotion AND the website both read the timings produced here, the video's
"CHECKPOINT" cards and the website's auto-pause-and-ask overlay always line up.

How a beat is voiced (calm, easy-to-follow narration):
  1. `say` is split into sentences (never inside "O(n)", "e.g.", "2.7", "dp[i]" ...).
  2. Each sentence is synthesised on its own (cached per sentence: text + voice + speed + SYNTH_TAG)
     and trimmed to its speech.
  3. Pauses inside a sentence are matched to its commas/colons/dashes; a clear clause pause that is
     still short gets ~0.1 s more silence (spliced into the middle of the existing silence only).
  4. Sentences are joined with a deliberate gap (longer after a question), then the beat is
     loudness-normalised on its active speech.
  5. Word onsets are estimated per sentence: exact at sentence starts and after matched clause
     pauses, phoneme-weighted in between. They drive T.word(), key captions and site captions.

Usage (run from the leetcode/ folder):
  .venv\\Scripts\\python.exe -I tools\\tts\\build_audio.py ep01            # one episode
  .venv\\Scripts\\python.exe -I tools\\tts\\build_audio.py all             # every episode
  .venv\\Scripts\\python.exe -I tools\\tts\\build_audio.py ep01 --voice am_michael --force
  .venv\\Scripts\\python.exe -I tools\\tts\\build_audio.py --sfx           # (re)make the UI sound effects

Unchanged sentences are cached in tools/tts/.cache, so editing one sentence only
re-synthesises that sentence (everything else is re-assembled in seconds).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]          # .../leetcode
STUDIO = ROOT / "studio"
EPISODES_SRC = STUDIO / "src" / "episodes"
AUDIO_OUT = STUDIO / "public" / "audio"
SFX_OUT = STUDIO / "public" / "sfx"
SITE_DATA = ROOT / "site" / "data" / "episodes"
MODELS = ROOT / "tools" / "models" / "kokoro"
CACHE = ROOT / "tools" / "tts" / ".cache"

FPS = 30          # layout.json is in 30-fps "scene frames" (the video renders at 60, see studio/src/lib/time.ts)
SR = 24000

DEFAULT_VOICE = "af_heart"   # best-graded Kokoro voice (samples: tools/tts/voice-samples)
DEFAULT_SPEED = 0.80         # script.json "speed" overrides (0.85 measured 159 wpm; 0.80 lands in the 135-145 target)
SYNTH_TAG = "s1"             # bump to invalidate every cached sentence

# ---- pacing (seconds) -------------------------------------------------------
SCENE_LEAD = 0.7         # silence at the start of every scene (title animates in)
BEAT_PAUSE = 0.6         # default gap after each spoken beat (script beat "pause" overrides)
SENTENCE_GAP = 0.32      # silence inserted between two sentences of a beat (+ the clips' own soft edges)
QUESTION_GAP = 0.44      # ...after a question: a moment to think
LIST_GAP = 0.22          # ...between two one/two-word sentences ("Two. Three. Four." / "Push. Pop.") - a counting rhythm
SCENE_TAIL = 0.7         # gap at the end of a scene before the transition
CHECKPOINT_DUR = 7.0     # how long the in-video CHECKPOINT card stays up
CHECKPOINT_AFTER = 0.5   # breathing room after a checkpoint card
EPISODE_TAIL = 2.0       # end card hold

# ---- clause pauses ----------------------------------------------------------
CLAUSE_MIN = 0.14        # a silence inside a sentence counts as a clause pause from this length...
CLAUSE_FULL = 0.34       # ...it is topped up only while shorter than this...
CLAUSE_TOPUP = 0.10      # ...by this much (spliced into the middle of the silence, never into speech)
ANCHOR_MIN = 0.09        # shortest pause used as a timing anchor (only when it sits on punctuation)

# ---- trimming / analysis ----------------------------------------------------
HOP = 0.005
WIN = 0.020
EDGE_DB = -45.0          # sentence edges: first/last frame within 45 dB of the loud level
QUIET_DB = -40.0         # pause frames: 40 dB below the loud level
LEAD_KEEP = 0.02
TAIL_KEEP = 0.07

# ---- site captions ----------------------------------------------------------
CAPTION_MAX_WORDS = 15
CAPTION_MAX_CHARS = 90

# Pronunciation fixes applied only to the spoken text (on-screen text and captions keep the original).
# Order matters: specific patterns before general ones.
SAY_FIXES = [
    (r"\bLeetCode\b", "Leet Code"),
    (r"\bDijkstra", "Dikestra"),  # Kokoro reads "Dijkstra" as DAYK-struh; this spelling comes out DIKE-struh
    (r"\bXOR\b", "ex-or"),  # Kokoro says "zor" alone and spells X-O-R mid-sentence; "ex-or" is the same every time
    (r"\bmemoization\b", "memo-ization"),
    (r"\bmemoize\b", "memo-ize"),
    (r"\bmemoized\b", "memo-ized"),
    (r"\bpretesting\b", "pre-testing"),
    (r"\bfunctools\b", "func tools"),
    (r"@cache\b", "at cache"),
    (r"@lru_cache\b", "at L R U cache"),
    (r"\bsys\.setrecursionlimit\b", "sys dot set recursion limit"),
    # big-O
    (r"\bO\(1\)", "O of one"),
    (r"\bO\(log n\)", "O of log n"),
    (r"\bO\(n log n\)", "O of n log n"),
    (r"\bO\(n\^2\)|\bO\(n²\)", "O of n squared"),
    (r"\bO\(2\^n\)|\bO\(2ⁿ\)", "O of two to the n"),
    (r"\bO\(n!\)", "O of n factorial"),
    (r"\bO\(n ?[*·×] ?m\)|\bO\(nm\)", "O of n times m"),
    (r"\bO\(n\)", "O of n"),
    (r"\bO\(([a-z])\)", r"O of \1"),
    # ordinals written as letters: n-th / nth / k-th / i-th
    (r"\b[nN]-?th\b", "enth"),
    (r"\b[kK]-?th\b", "kayth"),
    (r"\bi-th\b", "eyeth"),
    # powers
    (r"\b10\^9\b|\b10⁹", "ten to the ninth"),
    (r"\b10\^(\d+)\b", r"ten to the \1"),
    (r"\b2\^n\b|\b2ⁿ", "two to the n"),
    (r"\b([a-z])\^2\b|\b([a-z])²", r"\1\2 squared"),
    # code read aloud
    (r"\bdp\[([^\]]+)\]", r"D P of \1"),
    (r"\b([A-Za-z_]\w*)\[([^\]]+)\]", r"\1 of \2"),
    (r"\blen\(([^)]*)\)", r"length of \1"),
    (r"\s*==\s*", " equals "),
    (r"\s*!=\s*", " is not equal to "),
    (r"\s*<=\s*", " is at most "),
    (r"\s*>=\s*", " is at least "),
    (r"\b([a-z])\s*\+\s*1\b", r"\1 plus one"),
    (r"\b([a-z])\s*-\s*1\b", r"\1 minus one"),
    (r"\b([a-z])\s*-\s*2\b", r"\1 minus two"),
    (r"\b([a-z])\s*\+\s*(\d+)\b", r"\1 plus \2"),
    (r"\b([a-z])\s*-\s*(\d+)\b", r"\1 minus \2"),
    (r"\bDP\b", "D P"),
    (r"\be\.g\.", "for example"),
    (r"\bi\.e\.", "that is"),
    (r"\bvs\.(?=\s)|\bvs\b", "versus"),
    # the variable "a" otherwise reads as the article ("D P of a" -> "D P of uh")
    (r"\bD P of a\b", "D P of eigh"),
    (r"\bamount a\b", "amount eigh"),
]


def speakable(text: str) -> str:
    out = text
    for pat, rep in SAY_FIXES:
        out = re.sub(pat, rep, out)
    return re.sub(r"\s+", " ", out).strip()


# ---------------------------------------------------------------------------------------------
# Text: sentences and words
# ---------------------------------------------------------------------------------------------
ABBREV = {"e.g.", "i.e.", "etc.", "vs.", "approx.", "cf."}
SENT_END = ".!?…"
CLOSERS = "\"'”’)]"
CLAUSE_PUNCT = re.compile(r"(?:[,;:—–]|\.\.\.|…)[\"'”’)\]]*$")


def split_sentences(text: str) -> list[tuple[int, int]]:
    """Sentence spans (start, end) in `text`. Splits after . ! ? … only when the next word starts a
    sentence (capital letter, digit or quote), never inside brackets ("O(n)", "dp[i]"), decimals
    ("2.7"), known abbreviations ("e.g.") or a mid-sentence ellipsis followed by lowercase."""
    spans: list[tuple[int, int]] = []
    n = len(text)
    start, depth, i = 0, 0, 0
    while i < n and text[i].isspace():
        i += 1
    start = i
    while i < n:
        ch = text[i]
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth = max(0, depth - 1)
        elif ch in SENT_END and depth == 0:
            j = i
            while j + 1 < n and text[j + 1] in SENT_END:
                j += 1
            k = j
            while k + 1 < n and text[k + 1] in CLOSERS:
                k += 1
            if k + 1 < n and text[k + 1].isspace():
                m = k + 1
                while m < n and text[m].isspace():
                    m += 1
                nxt = text[m] if m < n else ""
                token = text[text.rfind(" ", 0, i) + 1 : j + 1].lower()
                ellipsis = text[i : j + 1] in ("...", "…")
                starts_sentence = nxt.isupper() or nxt.isdigit() or nxt in "\"'“‘"
                if nxt and starts_sentence and token not in ABBREV and not (ellipsis and nxt.islower()):
                    spans.append((start, k + 1))
                    start = m
                    i = m
                    continue
            i = k + 1
            continue
        i += 1
    end = len(text.rstrip())
    if start < end:
        spans.append((start, end))
    return spans


def word_spans(text: str) -> list[tuple[int, int]]:
    return [(m.start(), m.end()) for m in re.finditer(r"\S+", text)]


class Phonemes:
    """Phoneme counts per word (duration weights for word timing)."""

    def __init__(self, tts: "Voice") -> None:
        self.tts = tts

    @lru_cache(maxsize=None)
    def weight(self, word: str) -> float:
        spoken = speakable(word)
        core = re.sub(r"[^\w' -]", " ", spoken).strip()
        if not core:
            return 0.6
        try:
            ph = self.tts.phonemize(core)
        except Exception:
            ph = core
        ph = re.sub(r"[ˈˌ\s.,!?;:()\-—–'\"]", "", ph)
        return max(1.0, float(len(ph)))


# ---------------------------------------------------------------------------------------------
# Audio helpers
# ---------------------------------------------------------------------------------------------
def frame_rms(a: np.ndarray, hop: float = HOP, win: float = WIN) -> np.ndarray:
    """RMS energy of windows centred on t = k * hop."""
    h, w = int(hop * SR), int(win * SR)
    pad = np.pad(a.astype(np.float64), (w // 2, w // 2))
    c = np.concatenate([[0.0], np.cumsum(pad * pad)])
    idx = np.arange(0, len(a), h)
    return np.sqrt(np.maximum(c[idx + w] - c[idx], 0.0) / w)


def loud_ref(e: np.ndarray) -> float:
    return float(np.percentile(e, 95)) + 1e-9


def quiet_runs(e: np.ndarray, thr: float, lo: int, hi: int) -> list[tuple[int, int]]:
    """Runs (start, length) of frames below thr strictly inside [lo, hi)."""
    out = []
    i = lo
    while i < hi:
        if e[i] < thr:
            j = i
            while j + 1 < hi and e[j + 1] < thr:
                j += 1
            if i > lo and j < hi - 1:
                out.append((i, j - i + 1))
            i = j + 1
        else:
            i += 1
    return out


def normalise(audio: np.ndarray) -> np.ndarray:
    """Loudness-normalise on ACTIVE speech (so sentence gaps don't change the level), -1 dBFS peak
    ceiling, 12 ms fades at both ends."""
    a = audio.astype(np.float32)
    if a.size == 0:
        return a
    e = frame_rms(a)
    active = e[e > loud_ref(e) * 10 ** (-35 / 20)]
    rms = float(np.sqrt(np.mean(active**2))) if active.size else float(np.sqrt(np.mean(a**2)) + 1e-9)
    a = a * (0.125 / max(rms, 1e-6))
    peak = float(np.max(np.abs(a)))
    if peak > 0.89:
        a = a * (0.89 / peak)
    fade = int(0.012 * SR)
    if a.size > 2 * fade:
        ramp = np.linspace(0.0, 1.0, fade, dtype=np.float32)
        a[:fade] *= ramp
        a[-fade:] *= ramp[::-1]
    return a


class Voice:
    def __init__(self) -> None:
        self._k = None

    def _kokoro(self):
        if self._k is None:
            from kokoro_onnx import Kokoro  # imported lazily so --sfx works without the model

            self._k = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
        return self._k

    def synth(self, spoken: str, voice: str, speed: float) -> np.ndarray:
        audio, sr = self._kokoro().create(spoken, voice=voice, speed=speed, lang="en-us")
        assert sr == SR, sr
        return np.asarray(audio, dtype=np.float32)

    def phonemize(self, text: str) -> str:
        return self._kokoro().tokenizer.phonemize(text, "en-us")


def cache_key(spoken: str, voice: str, speed: float) -> str:
    return hashlib.sha1(f"{spoken}|{voice}|{speed:.3f}|{SYNTH_TAG}".encode("utf-8")).hexdigest()[:20]


def sentence_audio(tts: Voice, spoken: str, voice: str, speed: float, force: bool, stats: dict) -> np.ndarray:
    path = CACHE / voice / f"{cache_key(spoken, voice, speed)}.flac"
    if path.exists() and not force:
        a, sr = sf.read(str(path), dtype="float32")
        return a
    a = tts.synth(spoken, voice, speed)
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), np.clip(a, -1, 1), SR, format="FLAC", subtype="PCM_16")
    stats["synth"] += 1
    return a


# ---------------------------------------------------------------------------------------------
# One sentence: trim, find clause pauses, estimate word onsets, top up short clause pauses
# ---------------------------------------------------------------------------------------------
@dataclass
class Sentence:
    text: str
    c: int                       # char offset in the beat text
    audio: np.ndarray            # trimmed (+ topped-up) clip
    onset: float                 # speech onset inside the clip (s)
    offset: float                # speech end inside the clip (s)
    words: list[float]           # onset of each whitespace word, seconds inside the clip
    pauses: dict = field(default_factory=dict)   # word index k -> (pause start, pause end) BEFORE word k
    topups: int = 0              # clause pauses that were lengthened
    pos: float = 0.0             # where the clip starts inside the beat WAV (s), set when joining


def match_pauses(runs: list[tuple[float, float]], sp: list[float], pred: dict[int, float], tol: float) -> list[tuple[int, int]]:
    """Monotonic best matching of silences (speech-time sp[i], duration) to punctuated word
    boundaries (pred[j] = predicted speech-time). Longer silences closer to the prediction win;
    silences left unmatched (stop closures, breaths) stay part of the speech."""
    bs = sorted(pred)
    n, m = len(runs), len(bs)
    NEG = -1e9
    dp = [[0.0] * (m + 1) for _ in range(n + 1)]
    back = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        dur = runs[i - 1][1] - runs[i - 1][0]
        for j in range(0, m + 1):
            best, how = dp[i - 1][j], 0                       # skip this silence
            if j and dp[i][j - 1] > best:
                best, how = dp[i][j - 1], 1                   # skip this boundary
            if j:
                # a real clause pause is long (stop closures are < ~0.1 s); the phoneme-weighted
                # prediction can drift by ~0.5 s in a long sentence, so distance only breaks ties
                d = abs(pred[bs[j - 1]] - sp[i - 1])
                score = min(1.0, max(0.0, (dur - 0.08) / 0.2)) - (d / tol) ** 2 if d <= tol else NEG
                if score > 0.15 and dp[i - 1][j - 1] + score > best:
                    best, how = dp[i - 1][j - 1] + score, 2   # match
            dp[i][j], back[i][j] = best, how
    out, i, j = [], n, m
    while i > 0 and j >= 0:
        how = back[i][j]
        if how == 2:
            out.append((i - 1, bs[j - 1]))
            i, j = i - 1, j - 1
        elif how == 1:
            j -= 1
        else:
            i -= 1
    return out[::-1]


def analyse_sentence(text: str, c: int, raw: np.ndarray, ph: Phonemes) -> Sentence:
    e = frame_rms(raw)
    ref = loud_ref(e)
    loud = np.nonzero(e >= ref * 10 ** (EDGE_DB / 20))[0]
    if loud.size == 0:
        a = raw.copy()
        return Sentence(text, c, a, 0.0, len(a) / SR, [0.0] * len(word_spans(text)))
    first, last = int(loud[0]), int(loud[-1])
    s0 = max(0, int((first * HOP - LEAD_KEEP) * SR))
    s1 = min(len(raw), int((last * HOP + TAIL_KEEP) * SR))
    a = raw[s0:s1].astype(np.float32).copy()
    tail = min(len(a), int(0.015 * SR))
    if tail > 0:
        a[-tail:] *= np.linspace(1.0, 0.0, tail, dtype=np.float32)
    onset = first * HOP - s0 / SR
    offset = min(len(a) / SR, last * HOP - s0 / SR + 0.02)

    # ---- pauses inside the speech --------------------------------------------------------
    e2 = frame_rms(a)
    lo = max(0, int(onset / HOP))
    hi = min(len(e2), int(offset / HOP) + 1)
    runs = [(i * HOP, (i + n) * HOP, e2[i : i + n]) for i, n in quiet_runs(e2, ref * 10 ** (QUIET_DB / 20), lo, hi) if n * HOP >= ANCHOR_MIN]

    spans = word_spans(text)
    nw = len(spans)
    weights = [ph.weight(text[s:t]) for s, t in spans]
    punct_after = [bool(CLAUSE_PUNCT.search(text[s:t])) for s, t in spans]
    for k in range(nw - 1):   # a dash written as its own token marks the boundary before it
        if text[spans[k + 1][0] : spans[k + 1][1]] in ("—", "–", "-", "--"):
            punct_after[k] = True

    total_pause = sum(p1 - p0 for p0, p1, _ in runs)
    speech_len = max(1e-3, (offset - onset) - total_pause)
    wsum = max(1e-6, sum(weights))
    cum = np.cumsum(weights)

    def speech_time(t: float) -> float:
        st = t - onset
        for p0, p1, _ in runs:
            if p1 <= t:
                st -= p1 - p0
            elif p0 < t:
                st -= t - p0
        return st

    pred = {j: speech_len * float(cum[j]) / wsum for j in range(nw - 1) if punct_after[j]}
    pairs = match_pauses([(p0, p1) for p0, p1, _ in runs], [speech_time(p0) for p0, _, _ in runs], pred, max(0.5, 0.25 * speech_len))
    anchors: list[tuple[int, float, float, np.ndarray]] = [(j, runs[i][0], runs[i][1], runs[i][2]) for i, j in pairs]

    # ---- word onsets: exact after anchors, phoneme-weighted inside each stretch ----------
    words = [0.0] * nw
    bounds = [(-1, onset)] + [(j, p1) for j, _, p1, _ in anchors]
    ends = [p0 for _, p0, _, _ in anchors] + [offset]
    for r, ((j0, t0), t1) in enumerate(zip(bounds, ends)):
        k0 = j0 + 1
        k1 = anchors[r][0] if r < len(anchors) else nw - 1
        seg_w = weights[k0 : k1 + 1]
        tot = max(1e-6, sum(seg_w))
        acc = 0.0
        for k in range(k0, k1 + 1):
            words[k] = t0 + (t1 - t0) * acc / tot
            acc += weights[k]

    # ---- top up short clause pauses (splice silence into the quietest point of the pause) ---
    pauses: dict[int, tuple[float, float]] = {}
    shift_at: list[tuple[float, float]] = []
    pieces, cut = [], 0
    for j, p0, p1, en in anchors:
        dur = p1 - p0
        if CLAUSE_MIN <= dur < CLAUSE_FULL:
            mid_f = int(np.argmin(en))
            mid = int((p0 + mid_f * HOP) * SR)
            mid = min(max(mid, int((p0 + 0.04) * SR)), int((p1 - 0.04) * SR))
            fade = int(0.005 * SR)
            left = a[cut:mid].copy()
            if left.size > fade:
                left[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
            pieces += [left, np.zeros(int(CLAUSE_TOPUP * SR), dtype=np.float32)]
            cut = mid
            shift_at.append((mid / SR, CLAUSE_TOPUP))
            if fade < len(a) - mid:
                a[mid : mid + fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
    if pieces:
        pieces.append(a[cut:])
        a = np.concatenate(pieces)

    def shifted(t: float) -> float:
        return t + sum(dt for at, dt in shift_at if at <= t)

    words = [shifted(t) for t in words]
    for j, p0, p1, _ in anchors:
        pauses[j + 1] = (shifted(p0), shifted(p1))
    return Sentence(text, c, a, onset, shifted(offset), words, pauses, len(shift_at))


# ---------------------------------------------------------------------------------------------
# Beat timing helpers (mirrored in studio/src/lib/timeline.ts -> timeAtChar)
# ---------------------------------------------------------------------------------------------
def time_at_char(beat: dict, idx: int) -> float:
    """Beat-relative frame at which the character `idx` of the beat text is spoken."""
    segs = beat.get("segments") or []
    if not segs:
        return beat["durationInFrames"] * max(0, idx - 1) / max(1, len(beat["text"]))
    k = 0
    for j, sg in enumerate(segs):
        if sg["c"] <= idx:
            k = j
    seg = segs[k]
    local = idx - seg["c"]
    if local >= len(seg["text"]) and k + 1 < len(segs):   # in the gap between two sentences
        return float(segs[k + 1]["from"])
    w = seg.get("w") or []
    starts = [s for s, _ in word_spans(seg["text"])]
    if w and len(w) == len(starts):
        k = 0
        for j, s in enumerate(starts):
            if s <= local:
                k = j
        c0 = starts[k]
        c1 = starts[k + 1] if k + 1 < len(starts) else len(seg["text"])
        f0 = w[k]
        f1 = w[k + 1] if k + 1 < len(w) else seg["from"] + seg["durationInFrames"]
        return f0 + (f1 - f0) * min(1.0, max(0.0, (local - c0) / max(1, c1 - c0)))
    return seg["from"] + seg["durationInFrames"] * min(1.0, local / max(1, len(seg["text"])))


def find_nth(text: str, phrase: str, nth: int = 0) -> int:
    idx, start = -1, 0
    for _ in range(nth + 1):
        idx = text.find(phrase, start)
        if idx < 0:
            return -1
        start = idx + 1
    return idx


def caption_parts(sent: Sentence) -> list[tuple[int, int]]:
    """Split a long sentence at clause punctuation near its middle -> word index ranges [k0, k1)."""
    spans = word_spans(sent.text)

    def split(k0: int, k1: int) -> list[tuple[int, int]]:
        chars = spans[k1 - 1][1] - spans[k0][0]
        if (k1 - k0) <= CAPTION_MAX_WORDS and chars <= CAPTION_MAX_CHARS:
            return [(k0, k1)]
        mid = spans[k0][0] + chars / 2
        best, best_d = None, None
        for k in range(k0 + 3, k1 - 2):        # boundary before word k, >= 3 words each side
            if CLAUSE_PUNCT.search(sent.text[spans[k - 1][0] : spans[k - 1][1]]):
                d = abs(spans[k][0] - mid)
                if best_d is None or d < best_d:
                    best, best_d = k, d
        if best is None:
            return [(k0, k1)]
        return split(k0, best) + split(best, k1)

    return split(0, len(spans)) if spans else []


# ---------------------------------------------------------------------------------------------
# Episode build
# ---------------------------------------------------------------------------------------------
def frames(sec: float) -> int:
    return int(round(sec * FPS))


def fr1(sec: float) -> float:
    return round(sec * FPS, 1)


def dump_json(obj) -> str:
    """indent=1 JSON with numeric arrays kept on one line."""
    s = json.dumps(obj, indent=1, ensure_ascii=False)
    return re.sub(r"\[\s*\n\s*(-?[\d.]+(?:,\s*\n\s*-?[\d.]+)*)\s*\n\s*\]", lambda m: "[" + ", ".join(x.strip() for x in m.group(1).split(",")) + "]", s)


def build_episode(ep: str, voice_override: str | None, speed_override: float | None, force: bool, tts: Voice) -> dict:
    script_path = EPISODES_SRC / ep / "script.json"
    script = json.loads(script_path.read_text(encoding="utf-8"))
    voice = voice_override or script.get("voice", DEFAULT_VOICE)
    speed = speed_override or float(script.get("speed", DEFAULT_SPEED))
    ph = Phonemes(tts)

    out_dir = AUDIO_OUT / ep
    out_dir.mkdir(parents=True, exist_ok=True)

    checkpoints_def = script.get("checkpoints", {})
    t = 0.0  # absolute seconds, but we snap everything to frames to stay frame-exact
    layout_scenes = []
    flat_checkpoints = []
    captions = []
    chapters = []
    stats = {"synth": 0, "sentences": 0, "topups": 0, "keys": 0, "spoken": 0}
    words_total, speech_s, voiced_s = 0, 0.0, 0.0
    manifest = {}

    for s_index, scene in enumerate(script["scenes"]):
        scene_start_f = frames(t)
        chapters.append({"label": scene.get("label", scene["id"]), "time": round(scene_start_f / FPS, 3)})
        cursor_f = scene_start_f + frames(scene.get("lead", SCENE_LEAD))
        beats_out = []
        cps_out = []
        for beat in scene["beats"]:
            bid = f'{scene["id"]}-{beat["id"]}'
            say = beat.get("say", "").strip()
            if say:
                stats["spoken"] += 1
                rel = f"audio/{ep}/{bid}.wav"
                wav_path = STUDIO / "public" / rel
                sents: list[Sentence] = []
                for c0, c1 in split_sentences(say):
                    text = say[c0:c1]
                    raw = sentence_audio(tts, speakable(text), voice, speed, force, stats)
                    sents.append(analyse_sentence(text, c0, raw, ph))
                    stats["sentences"] += 1
                # join
                parts, segs, pos = [], [], 0.0
                for k, snt in enumerate(sents):
                    if k:
                        prev = sents[k - 1].text
                        if prev.rstrip(CLOSERS).endswith("?"):
                            gap = QUESTION_GAP
                        elif len(prev.split()) <= 2 and len(snt.text.split()) <= 2:
                            gap = LIST_GAP
                        else:
                            gap = SENTENCE_GAP
                        parts.append(np.zeros(int(round(gap * SR)), dtype=np.float32))
                        pos += round(gap * SR) / SR
                    parts.append(snt.audio)
                    segs.append({
                        "text": snt.text,
                        "c": snt.c,
                        "from": frames(pos + snt.onset),
                        "durationInFrames": max(1, frames(snt.offset - snt.onset)),
                        "w": [fr1(pos + w) for w in snt.words],
                    })
                    snt.pos = pos
                    pos += len(snt.audio) / SR
                    stats["topups"] += snt.topups
                audio = normalise(np.concatenate(parts))
                sf.write(str(wav_path), audio, SR, subtype="PCM_16")
                dur = len(audio) / SR
                dur_f = max(1, math.ceil(dur * FPS))
                manifest[bid] = {"dur": round(dur, 4), "sentences": len(sents)}
                b_out = {
                    "id": beat["id"],
                    "from": cursor_f - scene_start_f,
                    "durationInFrames": dur_f,
                    "audio": rel,
                    "text": say,
                    "segments": segs,
                }
                key = beat.get("key")
                if key:
                    kidx = say.lower().find(key.lower())
                    if kidx < 0:
                        raise SystemExit(f"{ep}: beat {bid} key {key!r} is not a verbatim part of its narration")
                    nwords = len(key.split())
                    if not 2 <= nwords <= 6:
                        print(f"  ! {ep} {bid}: key {key!r} has {nwords} words (aim for 2-6)")
                    pos_ = beat.get("keyPos", "bottom")
                    if pos_ not in ("bottom", "top"):
                        raise SystemExit(f"{ep}: beat {bid} keyPos must be 'bottom' or 'top'")
                    b_out["key"] = {"text": say[kidx : kidx + len(key)], "at": int(round(time_at_char(b_out, kidx)))}
                    if pos_ != "bottom":
                        b_out["key"]["pos"] = pos_
                    stats["keys"] += 1
                beats_out.append(b_out)
                # captions: one per sentence (long ones split at clause punctuation), exact times
                beat_abs = cursor_f / FPS
                for snt in sents:
                    spans = word_spans(snt.text)
                    pr = caption_parts(snt)
                    for q, (k0, k1) in enumerate(pr):
                        start = snt.pos + (snt.onset if k0 == 0 else snt.words[k0])
                        if q + 1 < len(pr):
                            nk = pr[q + 1][0]
                            end = snt.pos + (snt.pauses[nk][0] if nk in snt.pauses else snt.words[nk])
                        else:
                            end = snt.pos + snt.offset
                        end = max(end, start + 0.3)
                        captions.append({
                            "start": round(beat_abs + start, 3),
                            "end": round(beat_abs + end, 3),
                            "text": snt.text[spans[k0][0] : spans[k1 - 1][1]],
                        })
                words_total += len(say.split())
                speech_s += dur
                voiced_s += sum(s.offset - s.onset for s in sents)
                cursor_f += dur_f + frames(beat.get("pause", BEAT_PAUSE))
            else:
                hold_f = frames(float(beat.get("hold", 1.0)))
                beats_out.append({
                    "id": beat["id"],
                    "from": cursor_f - scene_start_f,
                    "durationInFrames": hold_f,
                    "audio": None,
                    "text": "",
                })
                cursor_f += hold_f
            cp_id = beat.get("checkpoint")
            if cp_id:
                if cp_id not in checkpoints_def:
                    raise SystemExit(f"{ep}: beat {bid} references unknown checkpoint {cp_id}")
                cp_f = frames(CHECKPOINT_DUR)
                cps_out.append({"id": cp_id, "from": cursor_f - scene_start_f, "durationInFrames": cp_f})
                flat_checkpoints.append({
                    "id": cp_id,
                    "sceneId": scene["id"],
                    "time": round(cursor_f / FPS, 3),
                    "pauseAt": round((cursor_f + frames(0.9)) / FPS, 3),
                    "resumeAt": round((cursor_f + cp_f) / FPS, 3),
                    **checkpoints_def[cp_id],
                })
                cursor_f += cp_f + frames(CHECKPOINT_AFTER)
        cursor_f += frames(scene.get("tail", SCENE_TAIL))
        layout_scenes.append({
            "id": scene["id"],
            "label": scene.get("label", scene["id"]),
            "index": s_index,
            "from": scene_start_f,
            "durationInFrames": cursor_f - scene_start_f,
            "beats": beats_out,
            "checkpoints": cps_out,
        })
        t = cursor_f / FPS

    total_f = frames(t) + frames(EPISODE_TAIL)
    # the last scene absorbs the end-card hold so scenes tile the whole video
    layout_scenes[-1]["durationInFrames"] += frames(EPISODE_TAIL)

    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")

    layout = {
        "id": ep,
        "fps": FPS,
        "durationInFrames": total_f,
        "seconds": round(total_f / FPS, 3),
        "voice": voice,
        "speed": speed,
        "scenes": layout_scenes,
        "checkpoints": [{"id": c["id"], "sceneId": c["sceneId"], "frame": frames(c["time"])} for c in flat_checkpoints],
    }
    (EPISODES_SRC / ep / "layout.json").write_text(dump_json(layout) + "\n", encoding="utf-8")

    site_payload = {
        "id": ep,
        "series": script.get("series", "season01"),  # "raids" = a Boss Raid build-up video (own group on the site)
        "raid": script.get("raid"),  # the raid it belongs to (series "raids" only)
        "code": script.get("code"),
        "title": script.get("title"),
        "tagline": script.get("tagline"),
        "level": script.get("level"),
        "ratingBand": script.get("ratingBand"),
        "topic": script.get("topic"),
        "duration": round(total_f / FPS, 2),
        "video": f"media/{ep}.mp4",
        "poster": f"media/{ep}.jpg",
        "chapters": chapters,
        "checkpoints": flat_checkpoints,
        "captions": captions,
        "matches": script.get("matches", []),
        "flashcards": script.get("flashcards", []),
        "objectives": script.get("objectives", []),
        "patternCard": script.get("patternCard"),
    }
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    js = (
        "/* AUTO-GENERATED by tools/tts/build_audio.py - edit studio/src/episodes/"
        + ep
        + "/script.json instead */\n"
        + "window.OPT_DATA = window.OPT_DATA || {};\n"
        + "OPT_DATA.episodes = OPT_DATA.episodes || {};\n"
        + f"OPT_DATA.episodes[{json.dumps(ep)}] = "
        + json.dumps(site_payload, indent=1, ensure_ascii=False)
        + ";\n"
    )
    (SITE_DATA / f"{ep}.js").write_text(js, encoding="utf-8")

    refresh_cue_table(ep, layout)

    print(
        f"{ep}: {len(layout_scenes)} scenes, {stats['spoken']} spoken beats, {stats['sentences']} sentences "
        f"({stats['synth']} synthesised, {stats['topups']} clause pauses topped up), "
        f"{len(flat_checkpoints)} checkpoints, {stats['keys']} keys, "
        f"{total_f / FPS / 60:.2f} min total, {words_total} words, "
        f"{words_total / max(speech_s, 1) * 60:.0f} wpm while speaking "
        f"({words_total / max(voiced_s, 1) * 60:.0f} wpm articulation), {len(captions)} captions"
    )
    return layout


# ---------------------------------------------------------------------------------------------
# Hand-keyed cue tables (episodes/<ep>/cues.tsx): re-measure every entry against the new audio
# ---------------------------------------------------------------------------------------------
CUE_ENTRY = re.compile(r'"([\w-]+)\.([\w-]+)":\s*\{\s*dur:\s*\d+,\s*at:\s*\{(.*?)\}\s*,?\s*\}', re.S)
CUE_KEY = re.compile(r'(?:"((?:[^"\\]|\\.)*)"|([A-Za-z_]\w*))\s*:\s*-?\d+')


def refresh_cue_table(ep: str, layout: dict) -> None:
    path = EPISODES_SRC / ep / "cues.tsx"
    if not path.exists():
        return
    src = path.read_text(encoding="utf-8")
    head = "export const CUES: CueTable = {"
    a = src.find(head)
    b = src.find("\n};", a)
    if a < 0 or b < 0:
        print(f"  ! {ep}: cues.tsx has no CUES table, skipped")
        return
    body = src[a + len(head) : b]
    scenes = {s["id"]: {bb["id"]: bb for bb in s["beats"]} for s in layout["scenes"]}
    lines = [head]
    missing = []
    for m in CUE_ENTRY.finditer(body):
        sid, bid, keys_src = m.group(1), m.group(2), m.group(3)
        beat = scenes.get(sid, {}).get(bid)
        if not beat:
            missing.append(f"{sid}.{bid}")
            continue
        entries = []
        for km in CUE_KEY.finditer(keys_src):
            key = km.group(1) if km.group(1) is not None else km.group(2)
            phrase, _, nth = key.partition("#")
            idx = find_nth(beat["text"], phrase, int(nth or 0))
            if idx < 0:
                missing.append(f"{sid}.{bid}:{key}")
                continue
            entries.append((key, int(round(time_at_char(beat, idx)))))
        lines.append(f'  "{sid}.{bid}": {{')
        lines.append(f"    dur: {beat['durationInFrames']},")
        lines.append("    at: {")
        for key, f in entries:
            lines.append(f"      {json.dumps(key, ensure_ascii=False)}: {f},")
        lines.append("    },")
        lines.append("  },")
    new_src = src[:a] + "\n".join(lines) + src[b:]
    if new_src != src:
        path.write_text(new_src, encoding="utf-8")
    print(f"  {ep}: cues.tsx re-measured ({len(lines)} lines)" + (f", MISSING {missing}" if missing else ""))


# ---------------------------------------------------------------------------------------------
# Tiny synthesised sound effects (no downloads, no licences to worry about)
# ---------------------------------------------------------------------------------------------
def _env(n: int, attack: float, release: float) -> np.ndarray:
    t = np.arange(n) / SR
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    r = np.exp(-t / max(release, 1e-4))
    return (a * r).astype(np.float32)


def make_sfx() -> None:
    SFX_OUT.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(7)

    # whoosh: band-limited noise with a rising-then-falling envelope
    n = int(0.55 * SR)
    noise = rng.standard_normal(n).astype(np.float32)
    k = np.ones(18, dtype=np.float32) / 18
    noise = np.convolve(noise, k, mode="same")
    t = np.linspace(0, 1, n, dtype=np.float32)
    env = np.clip(np.sin(np.pi * t), 0.0, 1.0) ** 2.2
    whoosh = noise * env
    whoosh /= np.max(np.abs(whoosh)) + 1e-9
    sf.write(str(SFX_OUT / "whoosh.wav"), (whoosh * 0.5).astype(np.float32), SR, subtype="PCM_16")

    # tick: short bright click
    n = int(0.07 * SR)
    tt = np.arange(n) / SR
    tick = np.sin(2 * np.pi * 2400 * tt) * _env(n, 0.001, 0.012)
    sf.write(str(SFX_OUT / "tick.wav"), (tick * 0.6).astype(np.float32), SR, subtype="PCM_16")

    # lock: two-tone "checkpoint" chime (perfect fifth)
    n = int(0.9 * SR)
    tt = np.arange(n) / SR
    tone = (np.sin(2 * np.pi * 660 * tt) + 0.6 * np.sin(2 * np.pi * 990 * tt)) * _env(n, 0.004, 0.25)
    tone[int(0.12 * SR):] += (np.sin(2 * np.pi * 880 * tt[: n - int(0.12 * SR)]) * _env(n - int(0.12 * SR), 0.004, 0.3)) * 0.8
    tone /= np.max(np.abs(tone)) + 1e-9
    sf.write(str(SFX_OUT / "lock.wav"), (tone * 0.55).astype(np.float32), SR, subtype="PCM_16")

    # reveal: soft upward sweep
    n = int(0.45 * SR)
    tt = np.arange(n) / SR
    freq = 300 + 900 * (tt / tt[-1]) ** 2
    phase = 2 * np.pi * np.cumsum(freq) / SR
    rev = np.sin(phase) * np.sin(np.pi * tt / tt[-1]) ** 1.5
    sf.write(str(SFX_OUT / "reveal.wav"), (rev * 0.35).astype(np.float32), SR, subtype="PCM_16")

    # thud: low impact for "BROKEN" / errors
    n = int(0.5 * SR)
    tt = np.arange(n) / SR
    f = 110 * np.exp(-tt * 6) + 45
    ph = 2 * np.pi * np.cumsum(f) / SR
    thud = np.sin(ph) * _env(n, 0.002, 0.12)
    sf.write(str(SFX_OUT / "thud.wav"), (thud * 0.8).astype(np.float32), SR, subtype="PCM_16")
    print("sfx written to", SFX_OUT)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", nargs="?", help="ep01 .. ep05 or 'all'")
    ap.add_argument("--voice")
    ap.add_argument("--speed", type=float)
    ap.add_argument("--force", action="store_true", help="re-synthesise every sentence (ignore the cache)")
    ap.add_argument("--sfx", action="store_true")
    args = ap.parse_args()

    if args.sfx:
        make_sfx()
    if not args.episode:
        if not args.sfx:
            ap.print_help()
        return
    tts = Voice()
    eps = sorted(p.name for p in EPISODES_SRC.iterdir() if (p / "script.json").exists()) if args.episode == "all" else [args.episode]
    for ep in eps:
        build_episode(ep, args.voice, args.speed, args.force, tts)


if __name__ == "__main__":
    sys.exit(main())
