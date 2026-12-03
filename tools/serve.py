"""
Tiny local web server for the OPTIMAL// site — with HTTP Range support so videos can seek
(Python's built-in `http.server` can't seek inside MP4s) and a small save API so your
progress syncs between this PC and your phone.

    python tools/serve.py            # serves ./site on http://localhost:8765 and opens your browser
    python tools/serve.py --port 9000 --no-open
    python tools/serve.py --lan      # also reachable from your phone on the same Wi-Fi (PLAY-PHONE.bat)

Save API (same origin as the site):
    GET  /api/info   -> {"lan": "http://192.168.x.y:8765/" | null, "api": 1}
    GET  /api/save   -> {"updatedAt": ms, "state": {...}}   (state is null when nothing saved yet)
    PUT  /api/save   <- {"updatedAt": ms, "state": {...}, "base": ms | null}
                     -> 200 {"ok": true, "updatedAt": ms}
                     -> 409 {"conflict": true, "updatedAt": ms, "state": {...}} when the server copy
                        changed since `base` (another device saved) — the client decides who wins.
The save lives in leetcode/save/progress.json (atomic write); the copy it replaces is kept in
leetcode/save/backups/ (5 rolling "auto-*" copies, plus "keep-*" copies whenever a write would
lower your XP — e.g. a reset or an older device — so nothing is ever silently lost).
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import re
import shutil
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
SAVE_DIR = ROOT / "save"  # may be overridden with --save-dir (used by tests)
MAX_SAVE_BYTES = 2 * 1024 * 1024
AUTO_BACKUPS = 5
KEEP_BACKUPS = 10
SAVE_LOCK = threading.Lock()
LAN_URL: str | None = None


def lan_ipv4() -> str | None:
    """Best-guess LAN IPv4 of this PC. A UDP connect() picks the outgoing interface without sending a packet."""
    for probe in ("10.255.255.255", "192.168.255.255", "8.8.8.8"):
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect((probe, 1))
            ip = s.getsockname()[0]
            if ip and not ip.startswith(("127.", "0.", "169.254.")):
                return ip
        except OSError:
            pass
        finally:
            s.close()
    try:  # fallback: whatever the hostname resolves to
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith(("127.", "169.254.")):
                return ip
    except OSError:
        pass
    return None


def banner(port: int, lan_ip: str | None) -> str:
    local = f"http://localhost:{port}/"
    lines = [f"OPTIMAL// is live at {local}   (Ctrl+C to stop)"]
    if lan_ip:
        phone = f"http://{lan_ip}:{port}/"
        bar = "=" * (len(phone) + 26)
        lines += [
            "",
            bar,
            f"  Open on your phone:  {phone}",
            bar,
            "  Phone and PC must be on the same Wi-Fi. Progress syncs through this PC",
            "  (keep this window open). If Windows asks about the firewall, allow",
            "  Python on PRIVATE networks only.",
        ]
    elif lan_ip is None and LAN_REQUESTED:
        lines += ["", "  Could not detect this PC's Wi-Fi/LAN address. Is it connected to a network?"]
    return "\n".join(lines)


LAN_REQUESTED = False


# ---------------------------------------------------------------- save store
def save_file() -> Path:
    return SAVE_DIR / "progress.json"


def read_save() -> dict | None:
    p = save_file()
    try:
        with open(p, "r", encoding="utf-8") as f:
            obj = json.load(f)
        if isinstance(obj, dict) and isinstance(obj.get("state"), dict):
            return obj
    except (OSError, ValueError):
        pass
    return None


def _xp(obj: dict | None) -> float:
    try:
        return float((obj or {}).get("state", {}).get("xp", 0) or 0)
    except (TypeError, ValueError):
        return 0.0


def _prune(folder: Path, pattern: str, keep: int) -> None:
    files = sorted(folder.glob(pattern), key=lambda p: p.name, reverse=True)
    for old in files[keep:]:
        try:
            old.unlink()
        except OSError:
            pass


def write_save(new: dict, current: dict | None) -> None:
    """Atomic write; back up the copy being replaced first."""
    SAVE_DIR.mkdir(parents=True, exist_ok=True)
    target = save_file()
    if target.exists():
        backups = SAVE_DIR / "backups"
        backups.mkdir(exist_ok=True)
        regress = current is not None and _xp(new) < _xp(current)
        stamp = time.strftime("%Y%m%d-%H%M%S") + f"-{int(time.time() * 1000) % 1000:03d}"
        kind = "keep" if regress else "auto"
        try:
            shutil.copy2(target, backups / f"{kind}-{stamp}.json")
        except OSError:
            pass
        _prune(backups, "auto-*.json", AUTO_BACKUPS)
        _prune(backups, "keep-*.json", KEEP_BACKUPS)
    tmp = target.with_name(f"progress.{os.getpid()}.{threading.get_ident()}.tmp")
    data = json.dumps(new, ensure_ascii=False, separators=(",", ":"))
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, target)


class RangeHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mp4": "video/mp4",
        ".vtt": "text/vtt",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".png": "image/png",
    }

    def end_headers(self) -> None:
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    # ------------------------------------------------------------ save API
    def _json(self, code: int, obj) -> None:
        body = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        super().end_headers()  # skip the Accept-Ranges / no-cache pair added for files
        if self.command != "HEAD":
            self.wfile.write(body)

    def _api_path(self) -> str | None:
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        return path if path.startswith("/api/") else None

    def do_GET(self):  # noqa: N802
        api = self._api_path()
        if api is None:
            return super().do_GET()
        if api == "/api/info":
            return self._json(200, {"lan": LAN_URL, "api": 1})
        if api == "/api/save":
            with SAVE_LOCK:
                cur = read_save()
            if cur is None:
                return self._json(200, {"updatedAt": 0, "state": None})  # 200 keeps the browser console clean
            return self._json(200, cur)
        return self._json(404, {"error": "unknown endpoint"})

    def do_HEAD(self):  # noqa: N802
        if self._api_path() is not None:
            return self._json(405, {"error": "method not allowed"})
        return super().do_HEAD()

    def do_PUT(self):  # noqa: N802
        api = self._api_path()
        if api != "/api/save":
            return self._json(404 if api else 405, {"error": "not found"})
        try:
            length = int(self.headers.get("Content-Length") or "-1")
        except ValueError:
            length = -1
        if length < 0:
            return self._json(411, {"error": "Content-Length required"})
        if length > MAX_SAVE_BYTES:
            self.close_connection = True  # don't read a huge body
            return self._json(413, {"error": "save too large (max 2 MB)"})
        raw = self.rfile.read(length)
        try:
            body = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            return self._json(400, {"error": "invalid JSON"})
        state = body.get("state") if isinstance(body, dict) else None
        stamp = body.get("updatedAt") if isinstance(body, dict) else None
        if not isinstance(state, dict) or state.get("version") != 1:
            return self._json(400, {"error": "not an OPTIMAL// save"})
        if not isinstance(stamp, (int, float)) or isinstance(stamp, bool) or stamp <= 0:
            return self._json(400, {"error": "updatedAt must be a positive number"})
        base = body.get("base")
        with SAVE_LOCK:
            cur = read_save()
            if cur is not None and cur.get("updatedAt") != base:
                # someone else saved since this client last synced: let the client decide
                return self._json(409, {"conflict": True, "updatedAt": cur.get("updatedAt"), "state": cur.get("state")})
            new = {"updatedAt": stamp, "state": state}
            try:
                write_save(new, cur)
            except OSError as e:
                return self._json(500, {"error": f"could not write save: {e}"})
        return self._json(200, {"ok": True, "updatedAt": stamp})

    do_POST = do_PUT  # navigator.sendBeacon-style clients

    # ------------------------------------------------------------ files + HTTP Range
    def send_head(self):  # type: ignore[override]
        self._range = None
        path = self.translate_path(self.path)
        rng = self.headers.get("Range")
        if not rng or os.path.isdir(path):
            return super().send_head()
        m = re.match(r"bytes=(\d*)-(\d*)$", rng.strip())
        if not m:
            return super().send_head()
        try:
            f = open(path, "rb")
        except OSError:
            self.send_error(404, "File not found")
            return None
        size = os.fstat(f.fileno()).st_size
        a, b = m.group(1), m.group(2)
        if a == "":
            start, end = max(0, size - int(b or 0)), size - 1
        else:
            start = int(a)
            end = int(b) if b else size - 1
        end = min(end, size - 1)
        if start >= size or start > end:
            f.close()
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return None
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        f.seek(start)
        self._range = end - start + 1
        return f

    def copyfile(self, source, outputfile) -> None:  # type: ignore[override]
        left = getattr(self, "_range", None)
        try:
            if left is None:
                return super().copyfile(source, outputfile)
            while left > 0:
                chunk = source.read(min(256 * 1024, left))
                if not chunk:
                    break
                outputfile.write(chunk)
                left -= len(chunk)
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass  # the browser cancelled a range request — normal while seeking

    def log_message(self, fmt: str, *args) -> None:  # quieter console
        if os.environ.get("OPTIMAL_VERBOSE"):
            super().log_message(fmt, *args)


class Server(http.server.ThreadingHTTPServer):
    # On Windows SO_REUSEADDR lets a second server bind the same port *silently* (requests then go to
    # either one). Without it, starting OPTIMAL// twice fails loudly and we can point at the running one.
    allow_reuse_address = os.name != "nt"
    daemon_threads = True


def main() -> None:
    global LAN_URL, LAN_REQUESTED, SAVE_DIR
    ap = argparse.ArgumentParser(description="Serve the OPTIMAL// site (with video seeking and progress sync).")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--no-open", action="store_true", help="don't open a browser tab")
    ap.add_argument("--lan", action="store_true", help="also serve on your home network so your phone can open it")
    ap.add_argument("--save-dir", type=Path, default=None, help=argparse.SUPPRESS)  # tests: keep the real save untouched
    args = ap.parse_args()
    if args.save_dir:
        SAVE_DIR = args.save_dir.resolve()
    LAN_REQUESTED = args.lan
    lan_ip = lan_ipv4() if args.lan else None
    if lan_ip:
        LAN_URL = f"http://{lan_ip}:{args.port}/"
    handler = functools.partial(RangeHandler, directory=str(SITE))
    host = "0.0.0.0" if args.lan else "127.0.0.1"
    url = f"http://localhost:{args.port}/"
    try:
        httpd = Server((host, args.port), handler)
    except OSError as e:
        print(f"Could not start the server on port {args.port}: {e}")
        print("OPTIMAL// is probably already running in another window - using that one.")
        print("(To switch between PLAY.bat and PLAY-PHONE.bat, close the other window first.)")
        if not args.no_open:
            webbrowser.open(url)
        sys.exit(1)
    print(banner(args.port, lan_ip))
    sys.stdout.flush()
    if not args.no_open:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")
        sys.exit(0)


if __name__ == "__main__":
    main()
