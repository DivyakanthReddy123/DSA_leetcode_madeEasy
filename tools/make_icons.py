"""
Draw the OPTIMAL// app icons (hexagon "O" logo) as PNGs with nothing but the standard library
(zlib + struct): signed-distance shapes with analytic anti-aliasing.

    python tools/make_icons.py        # writes site/icons/*.png

Brand colours: navy #0F1923 · coral #FF4655 · bone #ECE8E1.
"""
from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "site" / "icons"

NAVY = (0x0F, 0x19, 0x23)
DEEP = (0x0A, 0x12, 0x19)
PANEL = (0x16, 0x24, 0x31)
CORAL = (0xFF, 0x46, 0x55)
BONE = (0xEC, 0xE8, 0xE1)

# logo geometry in a 100 x 100 design box (same hexagon as the favicon / rank emblem)
HEX = [(50, 4), (94, 28), (94, 72), (50, 96), (6, 72), (6, 28)]
HEX_IN = [(50, 15), (84, 33.5), (84, 66.5), (50, 85), (16, 66.5), (16, 33.5)]


def sd_polygon(px: float, py: float, pts) -> float:
    """Signed distance to a closed polygon (negative inside)."""
    d = float("inf")
    inside = False
    n = len(pts)
    for i in range(n):
        ax, ay = pts[i]
        bx, by = pts[(i + 1) % n]
        ex, ey = bx - ax, by - ay
        wx, wy = px - ax, py - ay
        t = max(0.0, min(1.0, (wx * ex + wy * ey) / (ex * ex + ey * ey)))
        dx, dy = wx - ex * t, wy - ey * t
        d = min(d, dx * dx + dy * dy)
        if (ay > py) != (by > py) and px < (bx - ax) * (py - ay) / (by - ay) + ax:
            inside = not inside
    d = math.sqrt(d)
    return -d if inside else d


def sd_round_rect(px, py, cx, cy, hw, hh, r) -> float:
    qx = abs(px - cx) - (hw - r)
    qy = abs(py - cy) - (hh - r)
    outside = math.hypot(max(qx, 0.0), max(qy, 0.0))
    inside = min(max(qx, qy), 0.0)
    return outside + inside - r


def cover(d: float, px_size: float) -> float:
    """Anti-aliased coverage of a shape whose signed distance is d (design units)."""
    return max(0.0, min(1.0, 0.5 - d / px_size))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def render(size: int, scale: float, rounded: bool = False) -> bytes:
    """scale = logo height as a fraction of the canvas (maskable icons keep it inside the safe zone)."""
    unit = 100.0 / (size * scale)  # design units per pixel
    off = (1.0 - scale) / 2.0 * size
    rows = []
    for y in range(size):
        row = bytearray([0])  # PNG filter: none
        for x in range(size):
            # pixel centre in design units
            px = (x + 0.5 - off) * unit
            py = (y + 0.5 - off) * unit
            c = NAVY
            # faint vertical glow behind the logo
            g = max(0.0, 1.0 - math.hypot(px - 50, py - 40) / 70.0)
            c = mix(c, (0x14, 0x22, 0x2E), g * 0.9)
            dh = sd_polygon(px, py, HEX)
            c = mix(c, mix(PANEL, DEEP, max(0.0, min(1.0, (py - 10) / 90.0))), cover(dh, unit))
            di = abs(sd_polygon(px, py, HEX_IN)) - 0.9
            c = mix(c, mix(PANEL, CORAL, 0.35), cover(di, unit) * cover(dh + 3, unit))
            ds = abs(dh) - 4.2  # coral rim (stroke 8.4 units)
            c = mix(c, CORAL, cover(ds, unit))
            # the "O": a tall stadium ring like Impact / Bebas
            do = sd_round_rect(px, py, 50, 51, 14.5, 21.5, 12.5)
            dn = sd_round_rect(px, py, 50, 51, 6.6, 13.2, 6.0)
            c = mix(c, BONE, cover(max(do, -dn), unit))
            alpha = 255
            if rounded:  # optional rounded square corners for "any" icons on desktop shelves
                dr = sd_round_rect(x + 0.5, y + 0.5, size / 2, size / 2, size / 2, size / 2, size * 0.18)
                alpha = int(round(255 * cover(dr, 1.0)))
            row += bytes((int(round(c[0])), int(round(c[1])), int(round(c[2])), alpha))
        rows.append(bytes(row))
    return b"".join(rows)


def png(size: int, raw: bytes) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)  # 8-bit RGBA
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [
        ("icon-192.png", 192, 0.90, False),
        ("icon-512.png", 512, 0.90, False),
        ("icon-maskable-192.png", 192, 0.72, False),  # logo inside the 80 % safe circle
        ("icon-maskable-512.png", 512, 0.72, False),
        ("apple-touch-icon.png", 180, 0.82, False),  # iOS rounds the corners itself; must be opaque
    ]
    for name, size, scale, rounded in jobs:
        data = png(size, render(size, scale, rounded))
        (OUT / name).write_bytes(data)
        print(f"wrote {OUT / name}  ({len(data):,} bytes)")


if __name__ == "__main__":
    main()
