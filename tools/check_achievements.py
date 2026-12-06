"""Achievements stay in step: every award("id", "TITLE", "desc") call on the site has a row in Career's list
(ACH or MORE in site/js/views/career.js) with the same title, every row has a call that can unlock it, and no two
achievements share a title. Run: python tools/check_achievements.py
"""
import glob
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site", "js")
CALL = re.compile(r'award\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"')
ROW = re.compile(r'^\s*\["([^"]+)",\s*"([^"]+)",\s*"')

fails = []


def check(ok, msg):
    print(("  ok   " if ok else "  FAIL ") + msg)
    if not ok:
        fails.append(msg)


# every award() call: id → {titles}
calls = {}
for path in sorted(glob.glob(os.path.join(ROOT, "**", "*.js"), recursive=True)):
    src = open(path, encoding="utf-8").read()
    for m in CALL.finditer(src):
        calls.setdefault(m.group(1), set()).add(m.group(2))

# Career's rows: the ACH and MORE arrays
career = open(os.path.join(ROOT, "views", "career.js"), encoding="utf-8").read()
rows = {}
order = []
for block in ("ACH", "MORE"):
    m = re.search(r"const %s = \[(.*?)\n  \];" % block, career, re.S)
    check(m is not None, f"career.js has a {block} list")
    if not m:
        continue
    for line in m.group(1).splitlines():
        r = ROW.match(line)
        if r:
            check(r.group(1) not in rows, f"{r.group(1)} is listed once")
            rows[r.group(1)] = r.group(2)
            order.append(r.group(2))

check(len(calls) > 0, f"found {len(calls)} achievements awarded on the site")
for aid, titles in sorted(calls.items()):
    check(len(titles) == 1, f"{aid} has one title everywhere it's awarded ({' / '.join(sorted(titles))})")
    check(aid in rows, f"{aid} is in Career's list")
    if aid in rows:
        check(rows[aid] in titles, f"{aid}: Career says {rows[aid]!r}, the award says {sorted(titles)[0]!r}")
for aid in rows:
    check(aid in calls, f"{aid} (Career) can actually be unlocked by an award() call")
dupes = sorted({t for t in order if order.count(t) > 1})
check(not dupes, "no two achievements share a title" + (f" (shared: {', '.join(dupes)})" if dupes else ""))

print("ALL OK (%d achievements)" % len(rows) if not fails else "%d FAILED" % len(fails))
sys.exit(1 if fails else 0)
