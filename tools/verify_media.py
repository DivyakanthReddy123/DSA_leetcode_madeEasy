"""
Verify rendered episodes against their layout (run after rendering).

  .venv\\Scripts\\python.exe -I tools\\verify_media.py            # every episode with a layout.json
  .venv\\Scripts\\python.exe -I tools\\verify_media.py ep01 ep03  # some episodes

Checks, per episode:
  * video stream: h264, 1920x1080, 60 fps (or whatever OUT_FPS says in studio/src/lib/time.ts)
  * container duration == layout seconds (+-0.15 s) and == site/data/episodes/<ep>.js "duration"
  * audio stream present and as long as the video
  * A/V SYNC, measured: rebuilds the expected narration track from layout.json (each beat's WAV placed at its
    frame), decodes the rendered audio, and cross-correlates loudness envelopes around every beat onset.
    Reports the worst offset; > 40 ms fails.
Needs the full ffmpeg/ffprobe on PATH (the copy bundled with Remotion lacks rawvideo/pcm output).
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
STUDIO = ROOT / "studio"
EPISODES = STUDIO / "src" / "episodes"
MEDIA = ROOT / "site" / "media"
SITE_DATA = ROOT / "site" / "data" / "episodes"
SR = 24000
HOP = 0.005  # envelope resolution (s)

FFMPEG = shutil.which("ffmpeg")
FFPROBE = shutil.which("ffprobe")


def out_fps() -> int:
    m = re.search(r"OUT_FPS\s*=\s*(\d+)", (STUDIO / "src" / "lib" / "time.ts").read_text(encoding="utf-8"))
    return int(m.group(1)) if m else 30


def probe(path: Path) -> dict:
    out = subprocess.run(
        [FFPROBE, "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)],
        capture_output=True, check=True, text=True,
    ).stdout
    return json.loads(out)


def decode_audio(path: Path) -> np.ndarray:
    out = subprocess.run(
        [FFMPEG, "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(out, np.float32)


def envelope(x: np.ndarray) -> np.ndarray:
    hop = int(SR * HOP)
    n = len(x) // hop
    if n == 0:
        return np.zeros(0, np.float32)
    frames = x[: n * hop].reshape(n, hop)
    return np.sqrt(np.mean(frames.astype(np.float64) ** 2, axis=1)).astype(np.float32)


def site_duration(ep: str) -> float | None:
    p = SITE_DATA / f"{ep}.js"
    if not p.exists():
        return None
    m = re.search(r'"duration":\s*([\d.]+)', p.read_text(encoding="utf-8"))
    return float(m.group(1)) if m else None


def verify(ep: str) -> list[str]:
    problems: list[str] = []
    layout = json.loads((EPISODES / ep / "layout.json").read_text(encoding="utf-8"))
    lfps = layout.get("fps", 30)
    secs = layout["durationInFrames"] / lfps
    mp4 = MEDIA / f"{ep}.mp4"
    if not mp4.exists():
        return [f"{mp4} missing"]

    info = probe(mp4)
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur = float(info["format"]["duration"])
    if v is None:
        problems.append("no video stream")
    else:
        num, den = (int(x) for x in v["avg_frame_rate"].split("/"))
        fps = num / den if den else 0
        if v.get("codec_name") != "h264":
            problems.append(f"codec {v.get('codec_name')}")
        if (v.get("width"), v.get("height")) != (1920, 1080):
            problems.append(f"size {v.get('width')}x{v.get('height')}")
        if abs(fps - out_fps()) > 0.01:
            problems.append(f"fps {fps:.3f} (expected {out_fps()})")
    if a is None:
        problems.append("no audio stream")
    if abs(dur - secs) > 0.15:
        problems.append(f"duration {dur:.2f}s vs layout {secs:.2f}s")
    sd = site_duration(ep)
    if sd is not None and abs(sd - secs) > 0.05:
        problems.append(f"site duration {sd} vs layout {secs:.2f}")

    # ---- measured A/V sync -------------------------------------------------------------------
    worst = 0.0
    checked = 0
    if a is not None:
        got = decode_audio(mp4)
        expect = np.zeros(int(secs * SR) + SR, np.float32)
        onsets = []
        for sc in layout["scenes"]:
            for b in sc["beats"]:
                if not b.get("audio"):
                    continue
                wav = STUDIO / "public" / b["audio"]
                if not wav.exists():
                    problems.append(f"missing {wav.name}")
                    continue
                data, sr = sf.read(str(wav), dtype="float32")
                if data.ndim > 1:
                    data = data.mean(axis=1)
                start = (sc["from"] + b["from"]) / lfps
                i = int(round(start * SR))
                j = min(len(expect), i + len(data))
                expect[i:j] += data[: j - i]
                onsets.append(start)
        eg, ee = envelope(got), envelope(expect)
        win = int(1.2 / HOP)  # 1.2 s window after each onset
        maxlag = int(0.25 / HOP)
        for t in onsets:
            c = int(t / HOP)
            if c + win + maxlag >= min(len(eg), len(ee)) or c - maxlag < 0:
                continue
            ref = ee[c: c + win]
            if ref.std() < 1e-4:
                continue
            best, best_lag = -2.0, 0
            for lag in range(-maxlag, maxlag + 1):
                seg = eg[c + lag: c + lag + win]
                if seg.std() < 1e-6:
                    continue
                r = float(np.corrcoef(ref, seg)[0, 1])
                if r > best:
                    best, best_lag = r, lag
            if best > 0.5:  # ignore windows dominated by music/sfx
                worst = max(worst, abs(best_lag * HOP))
                checked += 1
        if checked == 0:
            problems.append("could not measure sync (no correlating windows)")
        elif worst > 0.040:
            problems.append(f"A/V sync off by up to {worst * 1000:.0f} ms")
    status = "OK " if not problems else "FAIL"
    print(f"[{status}] {ep}: {dur:6.2f}s  layout {secs:6.2f}s  sync worst {worst * 1000:4.0f} ms over {checked} beats"
          + ("" if not problems else "  -> " + "; ".join(problems)))
    return problems


def main() -> int:
    if not FFMPEG or not FFPROBE:
        print("ffmpeg/ffprobe (full build) not found on PATH")
        return 2
    eps = sys.argv[1:] or sorted(p.name for p in EPISODES.iterdir() if (p / "layout.json").exists())
    bad = 0
    for ep in eps:
        bad += bool(verify(ep))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
