"""
motion_audit.py - measure motion problems in rendered OPTIMAL// episodes (or partial renders).

What it finds (per frame, on a 16 x 9 grid of screen blocks, after decoding at 384 x 216 grey):
  POP      a block changes a lot in ONE frame while the frames on both sides are (nearly) still:
           an element appearing / disappearing / jumping / swapping without a transition.
  FLICKER  a frame that does not sit between its neighbours (prev ~= next but this frame differs):
           a one-frame blink, or a half frame at 60 fps that is a glitch rather than an in-between.
  STATIC   a stretch of >= --static-sec seconds in which essentially nothing moves on screen.
Every finding is mapped to scene.beat with layout.json. Known structural events (slash wipes / scene
cuts, checkpoint-card entrance and exit, start / end of the video) are tagged "structural" and kept
out of the counts.

Usage (from the leetcode folder; needs ffmpeg WITH filters on PATH, plus numpy):
  .venv\\Scripts\\python.exe -I tools\\motion_audit.py site\\media\\ep01.mp4 --layout studio\\src\\episodes\\ep01\\layout.json
  .venv\\Scripts\\python.exe -I tools\\motion_audit.py studio\\out\\v-ep02.mp4 --layout ...\\ep02\\layout.json --offset 4810
  .venv\\Scripts\\python.exe -I tools\\motion_audit.py studio\\out\\seq-ep03 --layout ...\\ep03\\layout.json --fps 60
      (a directory of PNGs rendered with `npx remotion render ... --sequence`; the frame numbers in the
       file names are used as the offset automatically)
Options:
  --layout PATH        layout.json used to name scenes / beats (frames in it are 30-fps scene frames)
  --offset N           composition frame of the first decoded frame (for `--frames=a-b` renders: a)
  --fps F              video fps (read from the file when possible; PNG sequences default to 60)
  --scene-fps 30       fps of layout.json frames
  --static-sec 5       minimum length of a reported static stretch
  --pop-abs 6          min block change (grey levels, 0-255) for a POP
  --pop-ratio 3        POP step must be >= ratio x the larger neighbouring step
  --cache FILE.npz     save / reuse the per-frame block metrics (skip decoding on re-runs)
  --json FILE          write findings as JSON
  --sheets DIR         contact sheets (frame-1 | frame | frame+1, cropped, red box) of the listed events
  --only a.b,c         list only events in these scene / scene.beat prefixes
  --every 2            keep every 2nd frame: judge a 60-fps render at 30 fps (comparable with old renders)
  --all                also list structural findings in the table
At 60 fps the summary also counts events on odd frames (the in-between "half" frames).
Exit code 0 always; read the table.

Metrics (per block b, frame t, F = grey frame):
  D[t,b]  = mean |F[t] - F[t-1]|              (step size)
  G[t,b]  = mean |F[t] - (F[t-1]+F[t+1])/2|   (how far a frame is from being an in-between)
  S[t,b]  = mean |F[t+1] - F[t-1]|            (skip step)
  POP:     D >= pop_abs and D >= pop_ratio * max(D[t-1], D[t+1], noise)
  FLICKER: G >= flick_abs and G >= flick_ratio * S   (prev ~= next, this one is off)
  STATIC:  rolling 1-s max of the frame's activity (sum of block steps above noise) stays below
           --static-act for >= --static-sec.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys

import numpy as np

W, H = 384, 216
BX, BY = 16, 9  # block grid
BW, BH = W // BX, H // BY
FULL_W, FULL_H = 1920, 1080


# ----------------------------------------------------------------------------------------------
# decoding
# ----------------------------------------------------------------------------------------------
def ffmpeg_bin() -> str:
    exe = shutil.which("ffmpeg")
    if not exe:
        sys.exit("ffmpeg not found on PATH (use the full build, not the one inside node_modules)")
    return exe


def probe_fps(path: str) -> float | None:
    probe = shutil.which("ffprobe")
    if not probe:
        return None
    out = subprocess.run(
        [probe, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path],
        capture_output=True,
        text=True,
    ).stdout.strip()
    m = re.match(r"(\d+)/(\d+)", out)
    return int(m.group(1)) / int(m.group(2)) if m else None


def sequence_input(folder: str) -> tuple[list[str], int]:
    """ffmpeg image2 input args + the frame number of the first PNG."""
    files = sorted(f for f in os.listdir(folder) if f.lower().endswith(".png"))
    if not files:
        sys.exit(f"no PNGs in {folder}")
    m = re.match(r"^(.*?)(\d+)\.png$", files[0], re.I)
    if not m:
        sys.exit(f"cannot parse frame number from {files[0]}")
    prefix, digits = m.group(1), m.group(2)
    pattern = os.path.join(folder, f"{prefix}%0{len(digits)}d.png")
    return ["-start_number", str(int(digits)), "-i", pattern], int(digits)


def decode(path: str, fps_hint: float | None):
    """Yield grey uint8 frames (H, W)."""
    args = [ffmpeg_bin(), "-v", "error"]
    seq_offset = None
    if os.path.isdir(path):
        inp, seq_offset = sequence_input(path)
        args += ["-framerate", str(fps_hint or 60)] + inp
    else:
        args += ["-i", path]
    args += ["-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-pix_fmt", "gray", "-"]
    proc = subprocess.Popen(args, stdout=subprocess.PIPE)
    size = W * H

    def gen():
        assert proc.stdout is not None
        while True:
            buf = proc.stdout.read(size)
            if len(buf) < size:
                break
            yield np.frombuffer(buf, np.uint8).reshape(H, W)
        proc.wait()

    return gen(), seq_offset


def block_mean(a: np.ndarray) -> np.ndarray:
    return a.reshape(BY, BH, BX, BW).mean(axis=(1, 3))


def compute_metrics(frames) -> dict[str, np.ndarray]:
    D, G, S, MEAN = [], [], [], []
    prev2 = prev = None
    for fr in frames:
        cur = fr.astype(np.float32)
        MEAN.append(float(cur.mean()))
        if prev is None:
            D.append(np.zeros((BY, BX), np.float32))
        else:
            D.append(block_mean(np.abs(cur - prev)))
        if prev is not None and prev2 is not None:
            # metrics for the middle frame (prev)
            G.append(block_mean(np.abs(prev - (prev2 + cur) * 0.5)))
            S.append(block_mean(np.abs(cur - prev2)))
        elif prev is not None:
            G.append(np.zeros((BY, BX), np.float32))
            S.append(np.zeros((BY, BX), np.float32))
        prev2, prev = prev, cur
    if prev is not None:
        G.append(np.zeros((BY, BX), np.float32))
        S.append(np.zeros((BY, BX), np.float32))
    return {
        "D": np.array(D, np.float32).reshape(-1, BY * BX),
        "G": np.array(G, np.float32).reshape(-1, BY * BX),
        "S": np.array(S, np.float32).reshape(-1, BY * BX),
        "mean": np.array(MEAN, np.float32),
    }


# ----------------------------------------------------------------------------------------------
# layout mapping
# ----------------------------------------------------------------------------------------------
class Layout:
    def __init__(self, path: str | None):
        self.L = None
        if path:
            with open(path, encoding="utf-8") as fh:
                self.L = json.load(fh)

    def locate(self, sf: float) -> str:
        """scene frame -> 'scene.beat+N' (N = scene frames into the beat; ':end+N' after speech)."""
        if not self.L:
            return ""
        for sc in self.L["scenes"]:
            if sc["from"] <= sf < sc["from"] + sc["durationInFrames"]:
                rel = sf - sc["from"]
                for c in sc.get("checkpoints", []):
                    if c["from"] <= rel < c["from"] + c["durationInFrames"]:
                        return f"{sc['id']}.cp:{c['id']}+{rel - c['from']:.0f}"
                best = None
                for b in sc["beats"]:
                    if b["from"] <= rel:
                        best = b
                if best is None:
                    return f"{sc['id']}+{rel:.0f}"
                into = rel - best["from"]
                if into <= best["durationInFrames"]:
                    return f"{sc['id']}.{best['id']}+{into:.0f}"
                return f"{sc['id']}.{best['id']}:end+{into - best['durationInFrames']:.0f}"
        return "end"

    def speaking(self, sf: float) -> bool:
        if not self.L:
            return True
        for sc in self.L["scenes"]:
            rel = sf - sc["from"]
            if 0 <= rel < sc["durationInFrames"]:
                return any(b["from"] <= rel < b["from"] + b["durationInFrames"] and b.get("audio") for b in sc["beats"])
        return False

    def in_checkpoint(self, sf: float) -> bool:
        if not self.L:
            return False
        for sc in self.L["scenes"]:
            rel = sf - sc["from"]
            for c in sc.get("checkpoints", []):
                if c["from"] <= rel < c["from"] + c["durationInFrames"]:
                    return True
        return False

    def structural(self, sf: float) -> str | None:
        """Name of a known hard event near scene frame sf (excluded from POP counts)."""
        if not self.L:
            return None
        if sf < 2:
            return "video start"
        if sf >= self.L["durationInFrames"] - 3:
            return "video end"
        for sc in self.L["scenes"]:
            if sc["index"] > 0 and sc["from"] - 10 <= sf <= sc["from"] + 13:
                return f"wipe->{sc['id']}"
            for c in sc.get("checkpoints", []):
                s = sc["from"] + c["from"]
                e = s + c["durationInFrames"]
                if s - 1 <= sf <= s + 14:
                    return f"card-in {c['id']}"
                if e - 12 <= sf <= e + 2:
                    return f"card-out {c['id']}"
        return None


def dilate(mask: np.ndarray) -> np.ndarray:
    """(T, BY*BX) bool -> same, with each block's 8 spatial neighbours OR-ed in (block itself excluded)."""
    m = mask.reshape(-1, BY, BX)
    p = np.pad(m, ((0, 0), (1, 1), (1, 1)))
    out = np.zeros_like(m)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx:
                out |= p[:, 1 + dy : 1 + dy + BY, 1 + dx : 1 + dx + BX]
    return out.reshape(mask.shape)


def group(rows: list[dict], gap: int) -> list[dict]:
    """Merge per-frame POP / FLICKER rows of the same kind that are close in time and space."""
    events: list[dict] = []
    for r in rows:
        if r["kind"] == "STATIC":
            events.append(dict(r, n=1, last=r["frame"]))
            continue
        bb = r["_bb"]
        hit = None
        for ev in reversed(events):
            if ev["kind"] != r["kind"] or r["frame"] - ev["last"] > gap:
                continue
            e = ev["_bb"]
            if bb[0] <= e[2] + 1 and e[0] <= bb[2] + 1 and bb[1] <= e[3] + 1 and e[1] <= bb[3] + 1:
                hit = ev
                break
            if r["frame"] - ev["last"] > gap:
                break
        if hit is None:
            events.append(dict(r, n=1, last=r["frame"]))
        else:
            e = hit["_bb"]
            hit["_bb"] = (min(e[0], bb[0]), min(e[1], bb[1]), max(e[2], bb[2]), max(e[3], bb[3]))
            hit["n"] += 1
            hit["last"] = r["frame"]
            hit["strength"] = max(hit["strength"], r["strength"])
            hit["structural"] = hit["structural"] or r["structural"]
    for ev in events:
        if "_bb" in ev:
            x0, y0, x1, y1 = ev["_bb"]
            ev["region"] = f"x{x0 * FULL_W // BX}-{(x1 + 1) * FULL_W // BX} y{y0 * FULL_H // BY}-{(y1 + 1) * FULL_H // BY}"
            ev.pop("_bb")
    return events


def fmt_t(sec: float) -> str:
    m = int(sec // 60)
    return f"{m:02d}:{sec - 60 * m:05.2f}"


def bbox(blocks: np.ndarray) -> tuple[int, int, int, int]:
    ys, xs = np.divmod(blocks, BX)
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


def region(blocks: np.ndarray) -> str:
    ys, xs = np.divmod(blocks, BX)
    x0, x1 = xs.min() * FULL_W // BX, (xs.max() + 1) * FULL_W // BX
    y0, y1 = ys.min() * FULL_H // BY, (ys.max() + 1) * FULL_H // BY
    return f"x{x0}-{x1} y{y0}-{y1}"


# ----------------------------------------------------------------------------------------------
# analysis
# ----------------------------------------------------------------------------------------------
def analyse(M: dict[str, np.ndarray], fps: float, offset: int, scene_fps: float, lay: Layout, a) -> list[dict]:
    D, G, S = M["D"], M["G"], M["S"]
    n = D.shape[0]
    scale = fps / scene_fps
    noise = a.noise
    out: list[dict] = []

    def sframe(t: int) -> float:
        return (t + offset) / scale

    def base(kind: str, t: int, strength: float, blocks: np.ndarray) -> dict:
        sf = sframe(t)
        return {
            "kind": kind,
            "frame": t + offset,  # composition frame at the video's fps
            "scene_frame": round(sf, 2),
            "time": fmt_t((t + offset) / fps),
            "at": lay.locate(sf),
            "strength": round(float(strength), 1),
            "region": region(blocks),
            "blocks": int(len(blocks)),
            "structural": lay.structural(sf),
            "_bb": bbox(blocks),
        }

    # ---- POP: isolated one-frame steps -------------------------------------------------------
    Dp = np.vstack([D[1:2] * 0, D[:-1]])  # D[t-1]   (frame 0 has no step)
    Dn = np.vstack([D[1:], D[-1:] * 0])  # D[t+1]
    neigh = np.maximum(np.maximum(Dp, Dn), noise)
    popmask = (D >= a.pop_abs) & (D >= a.pop_ratio * neigh)
    popmask[0] = False
    # a moving edge (sweep / slide) hits each block in one frame too: drop pops whose spatial
    # neighbours change in the frame before or after
    big = D >= 0.5 * a.pop_abs
    sweep = dilate(np.vstack([big[:1] * False, big[:-1]])) | dilate(np.vstack([big[1:], big[-1:] * False]))
    popmask &= ~sweep
    for t in np.nonzero(popmask.any(axis=1))[0]:
        blocks = np.nonzero(popmask[t])[0]
        out.append(base("POP", int(t), D[t, blocks].max(), blocks))

    # ---- FLICKER: frame not between its neighbours --------------------------------------------
    fl = (G >= a.flick_abs) & (G >= a.flick_ratio * np.maximum(S, noise))
    fl[0] = False
    fl[-1] = False
    for t in np.nonzero(fl.any(axis=1))[0]:
        blocks = np.nonzero(fl[t])[0]
        out.append(base("FLICKER", int(t), G[t, blocks].max(), blocks))

    # ---- STATIC stretches ----------------------------------------------------------------------
    act = np.clip(D - a.static_noise, 0, None).sum(axis=1)  # per-frame activity
    win = max(1, int(round(fps)))
    # rolling max over a 1-s window (centred) so a single blink does not split a stretch
    pad = np.pad(act, (win // 2, win - win // 2 - 1), mode="edge")
    roll = np.lib.stride_tricks.sliding_window_view(pad, win).max(axis=1)
    still = roll < a.static_act
    t = 0
    min_len = int(a.static_sec * fps)
    while t < n:
        if not still[t]:
            t += 1
            continue
        u = t
        while u < n and still[u]:
            u += 1
        if u - t >= min_len:
            sf0, sf1 = sframe(t), sframe(u)
            spoken = np.mean([lay.speaking(sf0 + k) for k in np.arange(0, sf1 - sf0, 3)])
            cp = np.mean([lay.in_checkpoint(sf0 + k) for k in np.arange(0, sf1 - sf0, 3)])
            out.append(
                {
                    "kind": "STATIC",
                    "frame": t + offset,
                    "frame_end": u + offset,
                    "scene_frame": round(sf0, 2),
                    "time": fmt_t((t + offset) / fps),
                    "seconds": round((u - t) / fps, 1),
                    "at": lay.locate(sf0),
                    "until": lay.locate(sframe(u - 1)),
                    "speech": round(float(spoken), 2),
                    "strength": round(float(act[t:u].mean()), 2),
                    "region": "",
                    "blocks": 0,
                    "structural": "checkpoint card" if cp > 0.5 else None,
                }
            )
        t = u
    out.sort(key=lambda r: (r["frame"], r["kind"]))
    return out


def contact_sheets(video: str, events: list[dict], fps: float, offset: int, folder: str, per: int = 6) -> None:
    """Per event one row [frame-1 | frame | frame+1], cropped around the event (red box), `per` rows per PNG."""
    os.makedirs(folder, exist_ok=True)
    cw, ch = 480, 270
    seq: dict[int, str] = {}
    if os.path.isdir(video):
        for f in os.listdir(video):
            m = re.match(r"^.*?(\d+)\.png$", f, re.I)
            if m:
                seq[int(m.group(1))] = os.path.join(video, f)

    def grab(t: int, crop: str) -> np.ndarray:
        # regions are in 1920x1080 coordinates: normalise low-res renders (--scale=0.25) first
        vf = f"scale={FULL_W}:{FULL_H},{crop},scale={cw}:{ch}:flags=area,format=rgb24"
        if seq:
            src = seq.get(t + offset)
            if src is None:
                return np.zeros((ch, cw, 3), np.uint8)
            args = [ffmpeg_bin(), "-v", "error", "-i", src]
        else:
            args = [ffmpeg_bin(), "-v", "error", "-ss", f"{max(0.0, (t - 0.3) / fps):.4f}", "-i", video, "-frames:v", "1"]
        buf = subprocess.run(args + ["-vf", vf, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
        if len(buf) < cw * ch * 3:
            return np.zeros((ch, cw, 3), np.uint8)
        return np.frombuffer(buf[: cw * ch * 3], np.uint8).reshape(ch, cw, 3).copy()

    rows = []
    for ev in events:
        m = re.match(r"x(\d+)-(\d+) y(\d+)-(\d+)", ev.get("region") or "")
        x0, x1, y0, y1 = (int(v) for v in m.groups()) if m else (0, FULL_W, 0, FULL_H)
        w, h = max(x1 - x0 + 240, 640), max(y1 - y0 + 135, 360)
        if w / h > 16 / 9:
            h = int(w * 9 / 16)
        else:
            w = int(h * 16 / 9)
        w, h = min(w, FULL_W), min(h, FULL_H)
        left = min(max(0, (x0 + x1) // 2 - w // 2), FULL_W - w)
        top = min(max(0, (y0 + y1) // 2 - h // 2), FULL_H - h)
        crop = f"crop={w}:{h}:{left}:{top}"
        t = ev["frame"] - offset
        tiles = [grab(t - 1, crop), grab(t, crop), grab(t + 1, crop)]
        sx, sy = cw / w, ch / h
        bx0, bx1 = int((x0 - left) * sx), int((x1 - left) * sx) - 1
        by0, by1 = int((y0 - top) * sy), int((y1 - top) * sy) - 1
        mid = tiles[1]
        for yy in (by0, by1):
            if 0 <= yy < ch:
                mid[yy, max(0, bx0) : min(cw, bx1 + 1)] = (255, 40, 40)
        for xx in (bx0, bx1):
            if 0 <= xx < cw:
                mid[max(0, by0) : min(ch, by1 + 1), xx] = (255, 40, 40)
        sep = np.full((ch, 4, 3), 255, np.uint8)
        rows.append(np.hstack([tiles[0], sep, tiles[1], sep, tiles[2]]))
    for k in range(0, len(rows), per):
        chunk = rows[k : k + per]
        hsep = np.full((6, chunk[0].shape[1], 3), 90, np.uint8)
        img = np.vstack([np.vstack([r, hsep]) for r in chunk])
        out = os.path.join(folder, f"sheet-{k // per + 1:02d}.png")
        subprocess.run(
            [ffmpeg_bin(), "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{img.shape[1]}x{img.shape[0]}", "-i", "-", out],
            input=img.tobytes(),
        )
    print(f"contact sheets -> {folder}: rows = listed events in order ({per} per sheet), columns = frame-1 | frame | frame+1")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video", help="mp4/webm file or a folder of PNG frames")
    ap.add_argument("--layout")
    ap.add_argument("--offset", type=int, default=None)
    ap.add_argument("--fps", type=float, default=None)
    ap.add_argument("--scene-fps", type=float, default=30.0)
    ap.add_argument("--pop-abs", type=float, default=6.0)
    ap.add_argument("--pop-ratio", type=float, default=3.0)
    ap.add_argument("--flick-abs", type=float, default=4.0)
    ap.add_argument("--flick-ratio", type=float, default=1.5)
    ap.add_argument("--noise", type=float, default=0.6, help="block noise floor (grey levels)")
    ap.add_argument("--static-sec", type=float, default=5.0)
    ap.add_argument("--static-act", type=float, default=6.0, help="activity below which a 1-s window counts as still")
    ap.add_argument("--static-noise", type=float, default=0.35, help="per-block step ignored by the STATIC test")
    ap.add_argument("--group-gap", type=float, default=0.2, help="merge findings closer than this (seconds) in the same area")
    ap.add_argument("--cache")
    ap.add_argument("--json")
    ap.add_argument("--sheets", help="folder for contact sheets of the listed POP/FLICKER events")
    ap.add_argument("--all", action="store_true", help="also list structural events (wipes, checkpoint cards)")
    ap.add_argument("--only", help="comma-separated scene / scene.beat prefixes to list (e.g. tree.d,memo)")
    ap.add_argument("--every", type=int, default=1, help="keep every Nth frame (2 = judge a 60-fps render at 30 fps)")
    ap.add_argument("--top", type=int, default=0, help="list only the N strongest POP/FLICKER events (plus STATIC)")
    ap.add_argument("--odd", action="store_true", help="60 fps: list only events on odd (half) frames")
    a = ap.parse_args()

    fps = a.fps
    if fps is None and not os.path.isdir(a.video):
        fps = probe_fps(a.video)
    fps = fps or 60.0

    if a.cache and os.path.exists(a.cache):
        Z = np.load(a.cache)
        M = {k: Z[k] for k in Z.files}
        seq_offset = int(M.pop("seq_offset")[0])
    else:
        frames, seq = decode(a.video, fps)
        if a.every > 1:  # e.g. judge a 60-fps render at 30 fps, comparable with an old 30-fps render
            frames = (fr for k, fr in enumerate(frames) if k % a.every == 0)
        M = compute_metrics(frames)
        seq_offset = -1 if seq is None else seq
        if a.cache:
            np.savez_compressed(a.cache, seq_offset=np.array([seq_offset]), **M)
    offset = a.offset if a.offset is not None else max(0, seq_offset)
    if a.every > 1:
        fps /= a.every
        offset //= a.every

    lay = Layout(a.layout)
    rows = analyse(M, fps, offset, a.scene_fps, lay, a)
    events = group(rows, max(1, int(round(a.group_gap * fps))))
    n = M["D"].shape[0]
    shown = [r for r in events if a.all or not r["structural"]]
    if a.only:
        shown = [r for r in shown if any(r["at"].startswith(p) for p in a.only.split(","))]
    if a.odd:
        shown = [r for r in shown if r["kind"] != "STATIC" and r["frame"] % 2 == 1]
    if a.top:
        best = sorted((r for r in shown if r["kind"] != "STATIC"), key=lambda r: -r["strength"])[: a.top]
        shown = sorted(best + [r for r in shown if r["kind"] == "STATIC"], key=lambda r: r["frame"])

    print(f"{a.video}: {n} frames @ {fps:g} fps (offset {offset}); scene frame = frame / {fps / a.scene_fps:g}")
    print(f"{'#':>3} {'kind':7} {'time':9} {'frame':>6} {'scene.beat':26} {'str':>5}  region / notes")
    for i, r in enumerate(shown, 1):
        if r["kind"] == "STATIC":
            note = f"{r['seconds']}s until {r['until']} (speech {int(r['speech'] * 100)}%)"
        else:
            note = r["region"] + (f"  x{r['n']} frames to {r['last']}" if r["n"] > 1 else "")
        if r["structural"]:
            note += f"  [{r['structural']}]"
        print(f"{i:>3} {r['kind']:7} {r['time']:9} {r['frame']:>6} {r['at']:26} {r['strength']:>5}  {note}")
    cnt = lambda k, s: sum(1 for r in events if r["kind"] == k and bool(r["structural"]) == s)  # noqa: E731
    print(
        f"SUMMARY pops={cnt('POP', False)} flicker={cnt('FLICKER', False)} static={cnt('STATIC', False)}"
        f"  (structural, not counted: pops={cnt('POP', True)} flicker={cnt('FLICKER', True)} static={cnt('STATIC', True)})"
    )
    if fps > 1.5 * a.scene_fps:
        # 60 fps: odd frames are the in-between half frames; a glitch there shows up as a FLICKER on an odd frame
        odd = [r for r in events if r["kind"] in ("POP", "FLICKER") and not r["structural"] and r["frame"] % 2 == 1]
        print(f"HALF-FRAMES events on odd (in-between) frames: {len(odd)}  (pops={sum(r['kind'] == 'POP' for r in odd)} flicker={sum(r['kind'] == 'FLICKER' for r in odd)})")
    if a.json:
        with open(a.json, "w", encoding="utf-8") as fh:
            json.dump({"video": a.video, "fps": fps, "offset": offset, "frames": n, "events": events}, fh, indent=1)
    if a.sheets:
        contact_sheets(a.video, [r for r in shown if r["kind"] != "STATIC"], fps, offset, a.sheets)


if __name__ == "__main__":
    main()
