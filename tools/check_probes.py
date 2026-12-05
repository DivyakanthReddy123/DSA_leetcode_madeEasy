#!/usr/bin/env python3
"""Verify the held-out probes in site/data/probes.js (research roadmap #17).

For every item exactly one option must be correct, and it must be the item's `answer`:
  output   - the code is run and its printed output compared with each option
  calls    - each option's call is run; exactly one must recurse until Python stops it
  trust    - each option's expression is compared with the function on 3,000 random lists
  recurrence / value / order / states - brute force (bit strings, path enumeration, the loops themselves, a call tracker)
  rule     - each greedy rule is compared with brute force on thousands of small random inputs
It also checks the set's shape (3 areas x 4 items, 4 distinct options each) and that the items' distinctive lines appear
nowhere else on the site, so the probes stay held out.
Run: python tools/check_probes.py
"""
import contextlib
import functools
import io
import itertools
import json
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NODE = r"""
global.window = global;
require(process.argv[1]);
process.stdout.write(JSON.stringify(window.OPT_DATA.probes));
"""
P = json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "probes.js")], text=True, encoding="utf-8"))
ITEMS = {it["id"]: it for it in P["items"]}
rng = random.Random(20261205)

fails = 0
checks = 0


def expect(name, ok, got=None):
    global fails, checks
    checks += 1
    if not ok:
        fails += 1
    print(("  ok   " if ok else "  FAIL ") + name + ("" if ok or got is None else f"  (got {got!r})"))


def verdict(item, correct, detail=""):
    expect(f"{item['id']}: exactly one correct option, and it is the answer{detail}", correct == [item["answer"]], correct)


# ---------------------------------------------------------------- shape
print("shape")
areas = [a["id"] for a in P["areas"]]
expect("3 areas: recursion, dp, greedy", areas == ["recursion", "dp", "greedy"], areas)
expect("12 items with unique ids", len(P["items"]) == 12 and len(ITEMS) == 12)
for a in areas:
    expect(f"4 items in {a}", sum(1 for it in P["items"] if it["area"] == a) == 4)
for it in P["items"]:
    texts = [o["t"] for o in it["options"]]
    expect(f"{it['id']}: 4 distinct options, answer in range", len(texts) == 4 and len(set(texts)) == 4 and 0 <= it["answer"] < 4)
expect("retaken every 28 days", P["everyDays"] == 28)


# ---------------------------------------------------------------- recursion
def run_output(code):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(code, {"__name__": "__probe__"})
    return buf.getvalue().strip()


print("recursion")
for iid in ("r1", "r2"):
    it = ITEMS[iid]
    out = run_output(it["code"])
    verdict(it, [i for i, o in enumerate(it["options"]) if o["t"].strip() == out], f" (prints {out!r})")

it = ITEMS["r3"]
ns = {}
exec(it["code"], ns)
old = sys.getrecursionlimit()
sys.setrecursionlimit(300)
endless = []
for i, o in enumerate(it["options"]):
    assert o["k"] in o["t"], o
    try:
        eval(o["k"], ns)
    except RecursionError:
        endless.append(i)
sys.setrecursionlimit(old)
verdict(it, endless)

it = ITEMS["r4"]
ns = {}
exec(it["code"], ns)
h = ns["h"]
lists = [[], [-3], [-5, -2], [0], [7]] + [[rng.randint(-9, 9) for _ in range(rng.randint(0, 6))] for _ in range(3000)]
match = [i for i, o in enumerate(it["options"]) if all(eval(o["k"], {"xs": xs}) == h(xs) for xs in lists)]
verdict(it, match, " (3,005 lists)")

# ---------------------------------------------------------------- dynamic programming
print("dynamic programming")
it = ITEMS["d1"]
brute = {n: sum(1 for bits in itertools.product("01", repeat=n) if "11" not in "".join(bits)) for n in range(1, 15)}
expect("d1: the stated bases hold (a[1] = 2, a[2] = 3)", brute[1] == 2 and brute[2] == 3, (brute[1], brute[2]))
good = []
for i, o in enumerate(it["options"]):
    a = [None, 2, 3]
    for n in range(3, 15):
        a.append(eval(o["k"], {"a": a, "n": n}))
    if all(a[n] == brute[n] for n in range(1, 15)):
        good.append(i)
verdict(it, good, " (n = 1…14 by enumeration)")

it = ITEMS["d2"]
grid = [row.split() for row in it["code"].split("\n")]
R, C = len(grid), len(grid[0])
paths = 0
for downs in itertools.combinations(range(R + C - 2), R - 1):  # every right/down move sequence
    r = c = 0
    ok = grid[0][0] == "."
    for step in range(R + C - 2):
        if step in downs:
            r += 1
        else:
            c += 1
        ok = ok and grid[r][c] == "."
    paths += ok
verdict(it, [i for i, o in enumerate(it["options"]) if int(o["t"]) == paths], f" ({paths} paths by enumeration)")

it = ITEMS["d3"]
valid = []
for i, o in enumerate(it["options"]):
    good_all = True
    for n in range(1, 9):
        order = []
        exec(o["t"] + "\n        order.append((i, j))", {"n": n, "order": order})
        cells = [(a, b) for a in range(n) for b in range(a, n)]
        if sorted(order) != cells:
            good_all = False
            break
        pos = {cell: t for t, cell in enumerate(order)}
        for (a, b), t in pos.items():
            for ra, rb in ((a + 1, b - 1), (a + 1, b), (a, b - 1)):
                if 0 <= ra <= rb < n and pos[(ra, rb)] > t:
                    good_all = False
    if good_all:
        valid.append(i)
verdict(it, valid, " (each loop run for n = 1…8)")

it = ITEMS["d4"]
seen = set()


def tracking_cache(fn):
    memo = {}

    def wrapper(*args):
        seen.add(args)
        if args not in memo:
            memo[args] = fn(*args)
        return memo[args]

    return wrapper


exec(it["code"].replace("from functools import cache\n", ""), {"cache": tracking_cache})
ns = {}
exec(it["code"], ns)
expect("d4: functools.cache stores the same number of states", ns["f"].cache_info().currsize == len(seen), (ns["f"].cache_info().currsize, len(seen)))
verdict(it, [i for i, o in enumerate(it["options"]) if int(o["t"]) == len(seen)], f" ({len(seen)} states)")


# ---------------------------------------------------------------- greedy
print("greedy")


def lemonade(seq, pick):
    """pick(five, ten, can_ten, can_fives) -> 'ten' | 'fives'; False when stuck"""
    five = ten = 0
    for b in seq:
        if b == 5:
            five += 1
        elif b == 10:
            if not five:
                return False
            five, ten = five - 1, ten + 1
        else:
            can_ten, can_fives = ten >= 1 and five >= 1, five >= 3
            if not (can_ten or can_fives):
                return False
            if pick(five, ten, can_ten, can_fives) == "ten":
                five, ten = five - 1, ten - 1
            else:
                five -= 3
    return True


def lemonade_possible(seq, five=0, ten=0):
    """some sequence of change choices gets through (exhaustive)"""
    for k, b in enumerate(seq):
        if b == 5:
            five += 1
        elif b == 10:
            if not five:
                return False
            five, ten = five - 1, ten + 1
        else:
            rest = seq[k + 1:]
            return (ten >= 1 and five >= 1 and lemonade_possible(rest, five - 1, ten - 1)) or (five >= 3 and lemonade_possible(rest, five - 3, ten))
    return True


LEMON = {
    "fives_first": lambda f, t, ct, cf: "fives" if cf else "ten",
    "ten_first": lambda f, t, ct, cf: "ten" if ct else "fives",
    "more_fives": lambda f, t, ct, cf: ("fives" if cf else "ten") if f > t else ("ten" if ct else "fives"),
}
it = ITEMS["g1"]
seqs = [s for n in range(1, 10) for s in itertools.product((5, 10, 20), repeat=n)]  # all 29,523 sequences up to 9 customers
poss = {s: lemonade_possible(s) for s in seqs}
good = []
for i, o in enumerate(it["options"]):
    if o["k"] == "either":
        ok = all(lemonade(s, LEMON["fives_first"]) == lemonade(s, LEMON["ten_first"]) == poss[s] for s in seqs)
    else:
        ok = all(lemonade(s, LEMON[o["k"]]) == poss[s] for s in seqs)
    if ok:
        good.append(i)
verdict(it, good, f" (all {len(seqs):,} sequences of up to 9 customers)")


def waiting(order):
    total = elapsed = 0
    for d in order:
        total += elapsed
        elapsed += d
    return total


def alternate(jobs):
    s = sorted(jobs)
    out = []
    while s:
        out.append(s.pop(0))
        if s:
            out.append(s.pop())
    return out


JOBS = {"ljf": lambda js: sorted(js, reverse=True), "fifo": list, "sjf": sorted, "alt": alternate}
it = ITEMS["g2"]
cases = [[rng.randint(1, 9) for _ in range(rng.randint(2, 6))] for _ in range(4000)]
good = [i for i, o in enumerate(it["options"]) if all(waiting(JOBS[o["k"]](js)) == min(waiting(p) for p in itertools.permutations(js)) for js in cases)]
verdict(it, good, " (4,000 random job lists vs every order)")


def boats_best(ws, L):
    """fewest boats by trying every pairing"""
    ws = tuple(sorted(ws))

    @functools.lru_cache(maxsize=None)
    def go(rest):
        if not rest:
            return 0
        first, others = rest[0], rest[1:]
        best = 1 + go(others)
        for k, w in enumerate(others):
            if first + w <= L:
                best = min(best, 1 + go(others[:k] + others[k + 1:]))
        return best

    return go(ws)


def two_ends(ws, L):
    s, i, j, n = sorted(ws), 0, len(ws) - 1, 0
    while i <= j:
        if i < j and s[i] + s[j] <= L:
            i += 1
        j -= 1
        n += 1
    return n


def neighbours(ws, L, desc):
    s, k, n = sorted(ws, reverse=desc), 0, 0
    while k < len(s):
        k += 2 if k + 1 < len(s) and s[k] + s[k + 1] <= L else 1
        n += 1
    return n


def next_fit(ws, L):
    n, cur = 0, None  # cur = weight of a boat holding one person, or None
    for w in ws:
        if cur is not None and cur + w <= L:
            cur = None
        else:
            n += 1
            cur = w
    return n


BOATS = {"two_ends": two_ends, "neighbours_up": lambda ws, L: neighbours(ws, L, False), "neighbours_down": lambda ws, L: neighbours(ws, L, True), "next_fit": next_fit}
it = ITEMS["g3"]
cases = []
for _ in range(4000):
    L = rng.randint(3, 10)
    cases.append(([rng.randint(1, L) for _ in range(rng.randint(1, 7))], L))
good = [i for i, o in enumerate(it["options"]) if all(BOATS[o["k"]](ws, L) == boats_best(ws, L) for ws, L in cases)]
verdict(it, good, " (4,000 random groups vs every pairing)")

LARGEST = {
    "str_desc": lambda xs: sorted(map(str, xs), reverse=True),
    "int_desc": lambda xs: [str(x) for x in sorted(xs, reverse=True)],
    "first_digit": lambda xs: sorted(map(str, xs), key=lambda s: (-int(s[0]), len(s))),
    "concat": lambda xs: sorted(map(str, xs), key=functools.cmp_to_key(lambda a, b: -1 if a + b > b + a else (1 if a + b < b + a else 0))),
}
it = ITEMS["g4"]
pool = [0, 1, 3, 9, 10, 12, 30, 34, 121, 5, 50, 56, 8, 89, 898, 99, 991, 2, 21, 212]
cases = [[3, 30, 34, 5, 9]] + [[rng.choice(pool) if rng.random() < 0.7 else rng.randint(0, 999) for _ in range(rng.randint(1, 5))] for _ in range(4000)]
good = [i for i, o in enumerate(it["options"]) if all("".join(LARGEST[o["k"]](xs)) == max("".join(map(str, p)) for p in itertools.permutations(xs)) for xs in cases)]
verdict(it, good, " (4,001 lists vs every arrangement)")
expect("g4: the example's answer is 9534330", "".join(LARGEST["concat"]([3, 30, 34, 5, 9])) == "9534330")

# ---------------------------------------------------------------- held out
print("held out")
needles = ["steps_by_two", "paint(n - 1)", "acc * 10 + xs[0]", "rest = h(xs[1:])", "max(rest, xs[0])", "f(i - 1, j) + f(i, j - 1)", "no two 1s", "lemonade", "Lemonade", "str(a) + str(b)", "total waiting time"]
others = [p for p in (ROOT / "site").rglob("*.js") if p.name != "probes.js"]
hits = sorted({f"{n} → {p.relative_to(ROOT)}" for p in others for n in needles if n in p.read_text(encoding="utf-8", errors="ignore")})
expect("no probe's distinctive lines appear anywhere else on the site", not hits, hits)

print(f"{fails} FAILED of {checks}" if fails else f"ALL OK ({checks} checks)")
sys.exit(1 if fails else 0)
