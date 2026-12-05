"""Verifier for the Drills' COMPARE mode (site/data/drills.js → OPT_DATA.drills.twins and .solpairs).

Run:  PYTHONIOENCODING=utf-8 python tools/check_compare.py      (prints ALL OK and exits 0 only if everything passes)

Twin problems: both ids are in the bank (site/data/problems.js), each maps to exactly one pattern family, `same` agrees
with the families (a `cross` pair has different family labels but the same principle), extra accepted families exist,
and every side can be offered four distinct family options.

Two solutions, one problem: both solutions run on the stated separating input and their outputs (repr, or the exception
name) must equal what the UI shows; `want` must equal an independent oracle's answer; the `ans` solution must be the one
that matches (bug / greedy pairs), or both must match and the work counts shown must be exactly what running them
counts (speed pairs: calls to count.fn, or executions of line count.a / count.b). Then 400 random inputs per pair: the
correct solution(s) must agree with the oracle on every one, and a buggy one must disagree at least once.
"""
import itertools
import json
import os
import random
import re
import subprocess
import sys
import zlib
from collections import deque
from functools import lru_cache

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data")
N_RANDOM = 400
failures = []


def fail(msg):
    failures.append(msg)
    print("  FAIL:", msg)


def load(file, key):
    js = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.%s))" % key
    out = subprocess.run(["node", "-e", js, os.path.join(DATA, file)], capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(out.stdout)


# ---------------------------------------------------------------- oracles (independent of both solutions)
def o_longest(s):
    best = 0
    for i in range(len(s)):
        for j in range(i, len(s)):
            if len(set(s[i:j + 1])) == j - i + 1:
                best = max(best, j - i + 1)
    return best


def o_min_speed(piles, h):
    return next(k for k in range(1, max(piles) + 1) if sum(-(-p // k) for p in piles) <= h)


def o_ways(n):
    a, b = 1, 1
    for _ in range(n):
        a, b = b, a + b
    return a


def o_fewest_coins(coins, amount):
    @lru_cache(maxsize=None)
    def f(a):
        if a == 0:
            return 0
        best = None
        for c in coins:
            if c <= a:
                r = f(a - c)
                if r is not None and (best is None or r + 1 < best):
                    best = r + 1
        return best
    r = f(amount)
    return -1 if r is None else r


def o_can_reach(nums):
    seen, q = {0}, deque([0])
    while q:
        i = q.popleft()
        for j in range(i + 1, min(len(nums) - 1, i + nums[i]) + 1):
            if j not in seen:
                seen.add(j)
                q.append(j)
    return len(nums) - 1 in seen


def o_rob(nums):
    best = 0
    for mask in range(1 << len(nums)):
        if mask & (mask >> 1) == 0:
            best = max(best, sum(x for i, x in enumerate(nums) if mask >> i & 1))
    return best


def o_valid(s):
    prev = None
    while prev != s:
        prev, s = s, s.replace("()", "").replace("[]", "").replace("{}", "")
    return s == ""


def o_merge(intervals):
    pts = set()  # closed integer intervals: cover the half-steps, touching intervals share a point
    for s, e in intervals:
        pts.update(range(2 * s, 2 * e + 1))
    out, run = [], None
    for x in sorted(pts):
        if run and x == run[1] + 1:
            run[1] = x
        else:
            if run:
                out.append(run)
            run = [x, x]
    if run:
        out.append(run)
    return [[a // 2, b // 2] for a, b in out]


def o_kth_largest(nums, k):
    return sorted(nums, reverse=True)[k - 1]


def o_most_water(h):
    return max((j - i) * min(h[i], h[j]) for i in range(len(h)) for j in range(i + 1, len(h)))


def o_wait_days(t):
    return [min([j - i for j in range(i + 1, len(t)) if t[j] > t[i]] or [0]) for i in range(len(t))]


def o_max_profit(p):
    return max([0] + [p[j] - p[i] for i in range(len(p)) for j in range(i + 1, len(p))])


def o_gen(n):
    return sorted("".join(c) for c in itertools.product("()", repeat=2 * n) if o_valid("".join(c)))


# ---------------------------------------------------------------- random inputs: (args, judge(result) -> ok)
def r_longest(rng):
    s = "".join(rng.choice("abcd") for _ in range(rng.randint(0, 10)))
    return (s,), lambda r: r == o_longest(s)


def r_min_speed(rng):
    piles = [rng.randint(1, 20) for _ in range(rng.randint(1, 6))]
    h = rng.randint(len(piles), len(piles) + 12)
    return (piles, h), lambda r: r == o_min_speed(piles, h)


def r_two_sum(rng):
    nums = [rng.randint(-5, 10) for _ in range(rng.randint(2, 10))]
    i, j = rng.sample(range(len(nums)), 2)
    t = nums[i] + nums[j]
    return (nums, t), lambda r: isinstance(r, list) and len(r) == 2 and 0 <= r[0] < r[1] < len(nums) and nums[r[0]] + nums[r[1]] == t


def r_ways(rng):
    n = rng.randint(0, 20)
    return (n,), lambda r: r == o_ways(n)


def r_fewest_coins(rng):
    coins = rng.sample(range(1, 10), rng.randint(1, 4))
    amount = rng.randint(0, 24)
    return (coins, amount), lambda r: r == o_fewest_coins(tuple(coins), amount)


def r_can_reach(rng):
    nums = [rng.randint(0, 4) for _ in range(rng.randint(1, 8))]
    return (nums,), lambda r: r == o_can_reach(nums)


def r_rob(rng):
    nums = [rng.randint(0, 9) for _ in range(rng.randint(1, 8))]
    return (nums,), lambda r: r == o_rob(nums)


def r_valid(rng):
    if rng.random() < 0.4:  # uniform noise
        s = "".join(rng.choice("()[]{}") for _ in range(rng.choice([0, 2, 3, 4, 6, 8])))
    else:  # every bracket closed, but not always the most recent one first: nested AND crossed strings
        n, opened, out = rng.randint(1, 4), [], []
        while len(out) < 2 * n:
            if len(opened) + len(out) // 2 < n and (not opened or rng.random() < 0.5):
                c = rng.choice("([{")
                opened.append(c)
                out.append(c)
            else:
                c = opened.pop(rng.randrange(len(opened)))
                out.append({"(": ")", "[": "]", "{": "}"}[c])
        s = "".join(out)
    return (s,), lambda r: r == o_valid(s)


def r_merge(rng):
    iv = []
    for _ in range(rng.randint(1, 5)):
        s = rng.randint(0, 8)
        iv.append([s, s + rng.randint(0, 4)])
    want = o_merge(iv)
    return ([list(x) for x in iv],), lambda r: r == want


def r_kth_largest(rng):
    nums = [rng.randint(-5, 9) for _ in range(rng.randint(1, 8))]
    k = rng.randint(1, len(nums))
    return (nums, k), lambda r: r == o_kth_largest(nums, k)


def r_most_water(rng):
    h = [rng.randint(0, 9) for _ in range(rng.randint(2, 8))]
    return (h,), lambda r: r == o_most_water(h)


def r_wait_days(rng):
    t = [rng.randint(30, 40) for _ in range(rng.randint(0, 10))]
    return (t,), lambda r: r == o_wait_days(t)


def r_max_profit(rng):
    p = [rng.randint(0, 9) for _ in range(rng.randint(1, 8))]
    return (p,), lambda r: r == o_max_profit(p)


def r_gen(rng):
    n = rng.randint(0, 5)
    return (n,), lambda r: isinstance(r, list) and len(set(r)) == len(r) and sorted(r) == o_gen(n)


PROBLEMS = {  # pid -> (function name, oracle used to evaluate sep.call, random case maker)
    3: ("longest", o_longest, r_longest), 875: ("min_speed", o_min_speed, r_min_speed), 1: ("two_sum", None, r_two_sum),
    70: ("ways", o_ways, r_ways), 322: ("fewest_coins", lambda c, a: o_fewest_coins(tuple(c), a), r_fewest_coins),
    55: ("can_reach", o_can_reach, r_can_reach), 198: ("rob", o_rob, r_rob), 20: ("valid", o_valid, r_valid),
    56: ("merge", o_merge, r_merge), 215: ("kth_largest", o_kth_largest, r_kth_largest), 11: ("most_water", o_most_water, r_most_water),
    739: ("wait_days", o_wait_days, r_wait_days), 121: ("max_profit", o_max_profit, r_max_profit), 22: ("gen", o_gen, r_gen),
}


def exec_snippet(lines):
    ns = {"__name__": "snippet"}
    exec(compile("\n".join(lines) + "\n", "snippet.py", "exec"), ns)
    return ns


def show(call, ns, count=None, side=None):
    """(the string the UI shows, ops counted)"""
    n = [0]

    def prof(frame, event, arg):
        if event == "call" and frame.f_code.co_filename == "snippet.py" and frame.f_code.co_name == count["fn"]:
            n[0] += 1

    def tr(frame, event, arg):
        if frame.f_code.co_filename != "snippet.py":
            return None
        if event == "line" and frame.f_lineno == count[side] + 1:
            n[0] += 1
        return tr

    try:
        if count and "fn" in count:
            sys.setprofile(prof)
            try:
                r = eval(call, ns)
            finally:
                sys.setprofile(None)
        elif count:
            sys.settrace(tr)
            try:
                r = eval(call, ns)
            finally:
                sys.settrace(None)
        else:
            r = eval(call, ns)
        out = repr(r)
    except Exception as e:  # noqa: BLE001
        out = type(e).__name__
    return out, n[0]


def check_twins(twins, problems, fams, fam_of):
    ids = [t["id"] for t in twins]
    if len(set(ids)) != len(ids):
        fail("duplicate twin ids")
    if len(twins) < 12:
        fail("%d twin pairs (want >= 12)" % len(twins))
    covered = set()
    for t in twins:
        tid = t["id"]
        if t["a"] == t["b"]:
            fail("%s: a and b are the same problem" % tid)
        sides = {}
        for side in ("a", "b"):
            p = problems.get(t[side])
            if not p:
                fail("%s: problem %r is not in the bank" % (tid, t[side]))
                continue
            if not p.get("hook"):
                fail("%s: problem %r has no hook to show" % (tid, t[side]))
            sides[side] = fam_of(p)
        if len(sides) < 2 or None in sides.values():
            fail("%s: a side has no unique family" % tid)
            continue
        covered |= set(sides.values())
        fa, fb = sides["a"], sides["b"]
        if t.get("cross"):
            if not t["same"] or fa == fb:
                fail("%s: cross pairs must have the same principle and different family labels" % tid)
        elif t["same"] != (fa == fb):
            fail("%s: same=%r but the families are %s / %s" % (tid, t["same"], fa, fb))
        for side, extra in (t.get("ok") or {}).items():
            for f in extra:
                if f not in fams or f == sides.get(side):
                    fail("%s: bad extra family %r for side %s" % (tid, f, side))
        if not t.get("principle") or len(t["principle"]) > 240:
            fail("%s: principle missing or longer than 240 chars" % tid)
        for side in ("a", "b"):  # four distinct options: the right family + at least three that aren't accepted
            okset = {sides[side]} | set((t.get("ok") or {}).get(side, []))
            if len([f for f in fams if f not in okset]) < 3:
                fail("%s: side %s can't get three distractors" % (tid, side))
    look = sum(1 for t in twins if not t["same"])
    print("twins: %d pairs (%d look alike but differ, %d look different but share a principle), families covered: %d/%d" % (
        len(twins), look, len(twins) - look, len(covered), len(fams)))


def check_solpairs(pairs, problems, fam_of):
    ids = [p["id"] for p in pairs]
    if len(set(ids)) != len(ids):
        fail("duplicate solution-pair ids")
    if len(pairs) < 10:
        fail("%d solution pairs (want >= 10)" % len(pairs))
    fams = set()
    for P in pairs:
        errs0 = len(failures)
        sid = P["id"]
        prob = problems.get(P["pid"])
        if not prob:
            fail("%s: pid %r not in the bank" % (sid, P["pid"]))
            continue
        fams.add(fam_of(prob))
        if P["pid"] not in PROBLEMS:
            fail("%s: no oracle for pid %r" % (sid, P["pid"]))
            continue
        fn, oracle, maker = PROBLEMS[P["pid"]]
        if P["kind"] not in ("bug", "greedy", "speed") or P["ans"] not in ("a", "b"):
            fail("%s: bad kind/ans" % sid)
        if len(P["why"]) != 3 or not 0 <= P["whyAns"] < 3:
            fail("%s: want 3 why options" % sid)
        for txt in P["why"] + [P["explain"], P["task"]]:
            if re.findall(r"\{(?!a\}|b\})[A-Za-z_]\w*\}", txt):
                fail("%s: unknown placeholder in %r" % (sid, txt))
        for side in ("a", "b"):
            for ln in P[side]:
                if not ln.isascii():
                    fail("%s: non-ASCII code line %r" % (sid, ln))
        if P["a"] == P["b"]:
            fail("%s: the two solutions are identical" % sid)
        sep = P["sep"]
        speed = P["kind"] == "speed"
        if speed and not (P.get("count") and sep.get("ops") and sep.get("unit")):
            fail("%s: speed pairs need count, sep.ops and sep.unit" % sid)
        ns = {s: exec_snippet(P[s]) for s in ("a", "b")}
        for s in ("a", "b"):
            if fn not in ns[s]:
                fail("%s: solution %s doesn't define %s" % (sid, s, fn))
        if len(failures) > errs0:
            continue
        # the separating input, exactly as shown
        outs = {}
        for s in ("a", "b"):
            out, ops = show(sep["call"], ns[s], P.get("count") if speed else None, s)
            outs[s] = out
            if out != sep[s]:
                fail("%s: %s shows %r but running it gives %r" % (sid, s, sep[s], out))
            if speed and ops != sep["ops"][s]:
                fail("%s: %s shows %r %s but running it counts %r" % (sid, s, sep["ops"][s], sep["unit"], ops))
        if oracle is not None:
            want = repr(eval(sep["call"], {fn: oracle, "list": list, "range": range, "len": len}))
            if want != sep["want"]:
                fail("%s: want %r but the oracle says %r" % (sid, sep["want"], want))
        other = "b" if P["ans"] == "a" else "a"
        if speed:
            if not (outs["a"] == outs["b"] == sep["want"]):
                fail("%s: a speed pair must give the same, right answer on its input" % sid)
            if not sep["ops"][P["ans"]] * 5 <= sep["ops"][other]:
                fail("%s: the faster solution should do at least 5x less work on its input" % sid)
        else:
            if outs[P["ans"]] != sep["want"] or outs[other] == sep["want"]:
                fail("%s: the separating input doesn't separate (%r / %r vs want %r)" % (sid, outs["a"], outs["b"], sep["want"]))
        # random tests
        rng = random.Random(zlib.crc32(sid.encode()))
        wrong = {"a": 0, "b": 0}
        for _ in range(N_RANDOM):
            args, judge = maker(rng)
            for s in ("a", "b"):
                try:
                    r = ns[s][fn](*json.loads(json.dumps(args)))
                    ok = judge(r)
                except Exception:  # noqa: BLE001
                    ok = False
                if not ok:
                    wrong[s] += 1
        must_ok = ("a", "b") if speed else (P["ans"],)
        for s in must_ok:
            if wrong[s]:
                fail("%s: solution %s is supposed to be correct but fails %d/%d random tests" % (sid, s, wrong[s], N_RANDOM))
        if not speed and not wrong[other]:
            fail("%s: the buggy solution %s passes all %d random tests" % (sid, other, N_RANDOM))
        print("%-4s #%-4s %-6s %-13s sep %-48s a=%-16s b=%-16s random: a wrong %3d, b wrong %3d  %s" % (
            sid, P["pid"], P["kind"], fn, sep["call"][:48], outs["a"][:16], outs["b"][:16], wrong["a"], wrong["b"],
            "ok" if len(failures) == errs0 else "FAILED"))
    print("solution pairs: %d across %d families" % (len(pairs), len(fams)))


def main():
    bank = load("problems.js", "problems")
    families = load("problems.js", "patternFamilies")
    problems = {p["id"]: p for p in bank}
    fams = [f["id"] for f in families]

    def fam_of(p):
        hits = [f["id"] for f in families if any(p["pattern"].startswith(x) for x in f["prefixes"])]
        return hits[0] if len(hits) == 1 else None

    check_twins(load("drills.js", "drills.twins"), problems, fams, fam_of)
    check_solpairs(load("drills.js", "drills.solpairs"), problems, fam_of)
    if failures:
        print("\n%d FAILURE(S)" % len(failures))
        sys.exit(1)
    print("ALL OK")


if __name__ == "__main__":
    main()
