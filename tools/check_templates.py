"""Verifier for site/data/templates.js and site/data/idioms.js.

Run:  PYTHONIOENCODING=utf-8 python tools/check_templates.py

For every template: exec ref (+ setup), run every hidden test (eval(call) == eval(expect)),
check fn/signature/length, and cross-check the reference against an independently written
brute force on >= 300 random small inputs.  For every idiom: run the snippet in a subprocess
and compare stdout to `out`.  Prints ALL OK and exits 0 only if everything passes.
"""
import itertools
import json
import os
import random
import subprocess
import zlib
import sys
from collections import deque

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data")
INF = float("inf")
N_RANDOM = 400
failures = []


def load(file, key):
    js = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.%s))" % key
    out = subprocess.run(["node", "-e", js, os.path.join(DATA, file)], capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(out.stdout)


# ---------------------------------------------------------------- brute forces
def b_first_true(f, rng):
    lo = rng.randint(-8, 8)
    hi = lo + rng.randint(-1, 12)
    t = rng.randint(lo - 3, hi + 3)
    ok = lambda x: x >= t
    exp = next((x for x in range(lo, hi + 1) if ok(x)), hi + 1)
    return f(lo, hi, ok) == exp, (lo, hi, t)


def b_min_capacity(f, rng):
    n = rng.randint(1, 8)
    w = [rng.randint(1, 9) for _ in range(n)]
    days = rng.randint(1, n + 2)

    def best(i, d):  # min over splits of the max group sum, using at most d groups
        if i == n:
            return 0
        if d == 0:
            return INF
        r = INF
        for j in range(i + 1, n + 1):
            r = min(r, max(sum(w[i:j]), best(j, d - 1)))
        return r

    return f(w, days) == best(0, days), (w, days)


def b_pair_sum(f, rng):
    n = rng.randint(0, 8)
    a = sorted(rng.randint(-6, 8) for _ in range(n))
    t = rng.randint(-8, 14)
    r = f(a, t)
    exist = any(a[i] + a[j] == t for i in range(n) for j in range(i + 1, n))
    if r is None:
        return not exist, (a, t)
    i, j = r
    return 0 <= i < j < n and a[i] + a[j] == t, (a, t)


def b_longest_unique(f, rng):
    s = "".join(rng.choice("abcd") for _ in range(rng.randint(0, 12)))
    best = 0
    for i in range(len(s)):
        for j in range(i, len(s)):
            sub = s[i:j + 1]
            if len(set(sub)) == len(sub):
                best = max(best, len(sub))
    return f(s) == best, s


def b_range_sums(f, rng):
    n = rng.randint(0, 9)
    a = [rng.randint(-9, 9) for _ in range(n)]
    qs = []
    for _ in range(rng.randint(0, 6) if n else 0):
        l = rng.randint(0, n - 1)
        qs.append((l, rng.randint(l, n - 1)))
    return f(a, qs) == [sum(a[l:r + 1]) for l, r in qs], (a, qs)


def b_next_greater(f, rng):
    a = [rng.randint(0, 6) for _ in range(rng.randint(0, 10))]
    exp = []
    for i in range(len(a)):
        v = -1
        for j in range(i + 1, len(a)):
            if a[j] > a[i]:
                v = a[j]
                break
        exp.append(v)
    return f(a) == exp, a


def b_top_k(f, rng):
    a = [rng.randint(-5, 9) for _ in range(rng.randint(0, 10))]
    k = rng.randint(0, 12)
    return f(a, k) == sorted(a, reverse=True)[:k], (a, k)


def b_grid(f, rng):
    R, C = rng.randint(1, 5), rng.randint(1, 5)
    g = ["".join("#" if rng.random() < 0.3 else "." for _ in range(C)) for _ in range(R)]
    cells = [(r, c) for r in range(R) for c in range(C) if g[r][c] != "#"]
    if not cells:
        return True, g
    s, e = rng.choice(cells), rng.choice(cells)
    # independent: Bellman-style relaxation of a distance matrix until stable
    d = {c: INF for c in cells}
    d[s] = 0
    changed = True
    while changed:
        changed = False
        for (r, c) in cells:
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nb = (r + dr, c + dc)
                if nb in d and d[nb] + 1 < d[(r, c)]:
                    d[(r, c)] = d[nb] + 1
                    changed = True
    exp = -1 if d[e] == INF else d[e]
    return f(g, s, e) == exp, (g, s, e)


def b_components(f, rng):
    n = rng.randint(0, 9)
    edges = [(rng.randrange(n), rng.randrange(n)) for _ in range(rng.randint(0, 10))] if n else []
    adj = {i: set() for i in range(n)}
    for u, v in edges:
        adj[u].add(v)
        adj[v].add(u)
    seen, cnt = set(), 0
    for s in range(n):  # BFS flood (the reference uses an explicit DFS stack)
        if s in seen:
            continue
        cnt += 1
        q = deque([s])
        seen.add(s)
        while q:
            u = q.popleft()
            for v in adj[u]:
                if v not in seen:
                    seen.add(v)
                    q.append(v)
    return f(n, edges) == cnt, (n, edges)


def b_subsets(f, rng):
    a = rng.sample(range(-5, 10), rng.randint(0, 7))
    exp = sorted(list(c) for k in range(len(a) + 1) for c in itertools.combinations(sorted(a), k))
    got = f(list(a))
    return sorted(sorted(s) for s in got) == exp and len(got) == 2 ** len(a), a


def b_coin_change(f, rng):
    coins = [rng.randint(1, 7) for _ in range(rng.randint(0, 4))]
    amount = rng.randint(0, 13)

    def rec(a):  # unmemoised exhaustive recursion
        if a == 0:
            return 0
        r = INF
        for c in coins:
            if c <= a:
                r = min(r, 1 + rec(a - c))
        return r

    exp = rec(amount)
    exp = -1 if exp == INF else exp
    return f(coins, amount) == exp, (coins, amount)


def b_knapsack(f, rng):
    n = rng.randint(0, 8)
    w = [rng.randint(1, 7) for _ in range(n)]
    v = [rng.randint(0, 9) for _ in range(n)]
    cap = rng.randint(0, 15)
    best = 0
    for mask in range(1 << n):
        tw = sum(w[i] for i in range(n) if mask >> i & 1)
        if tw <= cap:
            best = max(best, sum(v[i] for i in range(n) if mask >> i & 1))
    return f(w, v, cap) == best, (w, v, cap)


def b_dijkstra(f, rng):
    n = rng.randint(1, 7)
    edges = [(rng.randrange(n), rng.randrange(n), rng.randint(0, 9)) for _ in range(rng.randint(0, 14))]
    src = rng.randrange(n)
    d = [INF] * n  # Bellman-Ford
    d[src] = 0
    for _ in range(n):
        for u, v, w in edges:
            if d[u] + w < d[v]:
                d[v] = d[u] + w
    return f(n, edges, src) == d, (n, edges, src)


def b_dsu(cls, rng):
    n = rng.randint(1, 9)
    d = cls(n)
    edges = []

    def connected(a, b):  # BFS over the edges merged so far
        seen, q = {a}, deque([a])
        while q:
            u = q.popleft()
            for x, y in edges:
                for p, r in ((x, y), (y, x)):
                    if p == u and r not in seen:
                        seen.add(r)
                        q.append(r)
        return b in seen

    for _ in range(rng.randint(0, 14)):
        a, b = rng.randrange(n), rng.randrange(n)
        want = not connected(a, b)
        got = d.union(a, b)
        if got is not want and got != want:
            return False, (n, edges, a, b)
        edges.append((a, b))
        x, y = rng.randrange(n), rng.randrange(n)
        if (d.find(x) == d.find(y)) != connected(x, y):
            return False, (n, edges, x, y)
    return True, None


BRUTE = {
    "first_true": b_first_true, "min_capacity": b_min_capacity, "pair_sum": b_pair_sum,
    "longest_unique": b_longest_unique, "range_sums": b_range_sums, "next_greater": b_next_greater,
    "top_k": b_top_k, "grid_steps": b_grid, "count_components": b_components, "subsets": b_subsets,
    "coin_change": b_coin_change, "knapsack": b_knapsack, "dijkstra": b_dijkstra, "DSU": b_dsu,
}
EXPECTED_IDS = ["bs-first-true", "bs-answer", "two-pointers", "sliding-window", "prefix-sums", "mono-stack", "heap-top-k",
                "bfs-grid", "dfs-iterative", "backtracking", "dp-coin-change", "knapsack-01", "dijkstra", "union-find"]


def fail(msg):
    failures.append(msg)
    print("  FAIL:", msg)


def check_template(t):
    errs0 = len(failures)
    ref_src = "\n".join(t["ref"])
    ns = {}
    try:
        exec(ref_src, ns)
        if t.get("setup"):
            exec(t["setup"], ns)
    except Exception as e:  # noqa: BLE001
        fail("%s: ref/setup raised %r" % (t["id"], e))
        return
    if t["fn"] not in ns:
        fail("%s: fn %s not defined by ref" % (t["id"], t["fn"]))
        return
    sig_lines = t["signature"].split("\n")
    if t["ref"][:len(sig_lines)] != sig_lines:
        fail("%s: signature is not the first %d line(s) of ref" % (t["id"], len(sig_lines)))
    if len(t["ref"]) > 22:
        fail("%s: ref has %d lines (>22)" % (t["id"], len(t["ref"])))
    for ln in t["ref"]:
        if not ln.isascii():
            fail("%s: non-ASCII in ref" % t["id"])
    if not 5 <= len(t["tests"]) <= 8:
        fail("%s: %d tests (want 5-8)" % (t["id"], len(t["tests"])))
    for k in ("name", "group", "contract", "minutes", "why", "pitfall"):
        if not t.get(k):
            fail("%s: missing %s" % (t["id"], k))
    for i, tc in enumerate(t["tests"]):
        try:
            got, want = eval(tc["call"], ns), eval(tc["expect"], ns)
            if got != want:
                fail("%s test %d: %s -> %r, expected %r" % (t["id"], i, tc["call"], got, want))
        except Exception as e:  # noqa: BLE001
            fail("%s test %d raised %r" % (t["id"], i, e))
    rng = random.Random(zlib.crc32(t["id"].encode()))
    brute = BRUTE[t["fn"]]
    for it in range(N_RANDOM):
        try:
            ok, info = brute(ns[t["fn"]], rng)
        except Exception as e:  # noqa: BLE001
            ok, info = False, "raised %r" % (e,)
        if not ok:
            fail("%s: brute-force mismatch on %r" % (t["id"], info))
            break
    print("%-16s %-16s tests=%d random=%d ref_lines=%d %s" % (
        t["id"], t["fn"], len(t["tests"]), N_RANDOM, len(t["ref"]), "ok" if len(failures) == errs0 else "FAILED"))


def check_idiom(i):
    errs0 = len(failures)
    if len(i["code"]) > 10:
        fail("%s: %d code lines (>10)" % (i["id"], len(i["code"])))
    for ln in i["code"]:
        if not ln.isascii():
            fail("%s: non-ASCII in code" % i["id"])
    for k in ("title", "when", "gotcha"):
        if not i.get(k):
            fail("%s: missing %s" % (i["id"], k))
    r = subprocess.run([sys.executable, "-c", "\n".join(i["code"])], input=i["stdin"], capture_output=True,
                       text=True, encoding="utf-8", timeout=30)
    got = r.stdout.strip().replace("\r\n", "\n")
    if r.returncode != 0:
        fail("%s: exit %d: %s" % (i["id"], r.returncode, r.stderr.strip()[-200:]))
    elif got != i["out"]:
        fail("%s: output %r != out %r" % (i["id"], got, i["out"]))
    if i["out"] != i["out"].strip():
        fail("%s: out has leading/trailing whitespace" % i["id"])
    print("%-16s idiom lines=%d out=%d chars %s" % (i["id"], len(i["code"]), len(i["out"]), "ok" if len(failures) == errs0 else "FAILED"))


def main():
    templates = load("templates.js", "templates")
    idioms = load("idioms.js", "idioms")
    ids = [t["id"] for t in templates]
    if ids != EXPECTED_IDS:
        fail("template ids/order differ: %r" % ids)
    if not 10 <= len(idioms) <= 12:
        fail("%d idioms (want 10-12)" % len(idioms))
    for t in templates:
        check_template(t)
    for i in idioms:
        check_idiom(i)
    if failures:
        print("\n%d FAILURE(S)" % len(failures))
        sys.exit(1)
    print("ALL OK  (%d templates, %d idioms)" % (len(templates), len(idioms)))


if __name__ == "__main__":
    main()
