#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E08 (STACKS & MONOTONIC STACKS) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep08\\compute_numbers.py

Recomputes every on-screen number, trace and checkpoint answer with assertions, runs every code listing the video
shows in a fresh CPython process (each must be valid Python that solves its problem), cross-checks the template with
the site's Template Sprint (site/data/templates.js), and writes numbers.json next to this file. scenes.tsx imports
numbers.json for its numbers, traces and code. Exit code 1 if anything disagrees.
"""
import itertools
import json
import random
import re
import subprocess
import sys
from collections import deque
from fractions import Fraction
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FAILS = []


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)


def run_listing(code, tail):
    """run a code listing + a test tail in a fresh CPython process; return stdout"""
    p = subprocess.run([sys.executable, "-I", "-c", code + "\n" + tail], capture_output=True, text=True, timeout=120)
    if p.returncode != 0:
        print(p.stderr[-800:])
    return p.stdout.strip(), p.returncode


def load(code, name, extra=None):
    ns = dict(extra or {})
    exec(code, ns)
    return ns[name]


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)


def brute_ref(a):
    """reference: scan ahead from every day to the first strictly warmer one"""
    n = len(a)
    ans = [0] * n
    for i in range(n):
        for j in range(i + 1, n):
            if a[j] > a[i]:
                ans[i] = j - i
                break
    return ans


def mono_trace(a):
    """the monotonic stack, step by step: per day i -> {pops: [(j, i - j)], stack: [...] after pushing i}"""
    ans = [0] * len(a)
    st = []
    rows = []
    for i, x in enumerate(a):
        pops = []
        while st and a[st[-1]] < x:
            j = st.pop()
            ans[j] = i - j
            pops.append({"j": j, "d": i - j})
        st.append(i)
        rows.append({"i": i, "x": x, "pops": pops, "stack": list(st)})
        # the invariant after every step: the stack never gets warmer from bottom to top
        check(all(a[st[k]] >= a[st[k + 1]] for k in range(len(st) - 1)), f"stack never gets warmer bottom -> top ({a}, day {i})")
    return rows, ans


# --------------------------------------------------------------------------------------------------
# 01 · COLD OPEN — the bracket warm-up (LC 20), LC 739, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
PAIRS = {")": "(", "]": "[", "}": "{"}


def valid_trace(s):
    st, ev = [], []
    for k, ch in enumerate(s):
        if ch in "([{":
            st.append(k)
            ev.append({"k": k, "ch": ch, "op": "push", "stack": [s[q] for q in st]})
        else:
            if not st or s[st[-1]] != PAIRS[ch]:
                ev.append({"k": k, "ch": ch, "op": "bad", "stack": [s[q] for q in st]})
                return ev, False
            o = st.pop()
            ev.append({"k": k, "ch": ch, "op": "pop", "match": o, "stack": [s[q] for q in st]})
    return ev, not st


def valid_brute(s):
    """reference: delete matched pairs until nothing changes"""
    prev = None
    while prev != s:
        prev = s
        s = s.replace("()", "").replace("[]", "").replace("{}", "")
    return s == ""


BR = "([]{})"
bev, bok = valid_trace(BR)
check(bok and [e["op"] for e in bev] == ["push", "push", "pop", "push", "pop", "pop"], f"warm-up ([]{{}}): push push pop push pop pop -> valid ({[e['op'] for e in bev]})")
check([e.get("match") for e in bev if e["op"] == "pop"] == [1, 3, 0], "each closer pops the latest opener still open: ] -> [ (1), } -> { (3), ) -> ( (0)")
check(bev[1]["stack"] == ["(", "["] and bev[2]["stack"] == ["("], "after ( [ the top is [; ] pops it and ( is the top again")
for s, want in (("()", True), ("()[]{}", True), ("(]", False), ("([])", True), ("([)]", False), ("(((", False), ("", True)):
    check(valid_trace(s)[1] == want == valid_brute(s), f"LC 20 example {s!r} -> {want}")
rng = random.Random(20)
for _ in range(3000):
    s = "".join(rng.choice("()[]{}") for _ in range(rng.randint(0, 8)))
    check(valid_trace(s)[1] == valid_brute(s), f"bracket stack == pair-deleting brute force on {s!r}")

T = [73, 74, 75, 71, 69, 72, 76, 73]  # LC 739 example 1
ANS = [1, 1, 4, 2, 1, 1, 0, 0]
check(brute_ref(T) == ANS, "LC 739 example 1: [73, 74, 75, 71, 69, 72, 76, 73] -> [1, 1, 4, 2, 1, 1, 0, 0]")
check(brute_ref([30, 40, 50, 60]) == [1, 1, 1, 0] and brute_ref([30, 60, 90]) == [1, 1, 0], "LC 739 examples 2, 3")
check(ANS[2] == 4 and T[6] > T[2] and all(T[q] <= T[2] for q in range(3, 6)), "the problem card: day 2 (75) waits 4 days, for day 6 (76)")
check(ANS[6] == 0 and all(T[q] <= T[6] for q in range(7, 8)), "the problem card: day 6 (76) never sees a warmer day: 0")

N_MAX = 10**5  # 1 <= temperatures.length <= 10^5 ; 30 <= temperatures[i] <= 100
worst = N_MAX * (N_MAX - 1) // 2
check(worst == 4_999_950_000 and round(worst / 10**9) == 5, f"no warmer day: n(n-1)/2 = {worst:,} ~ 5*10^9 scans")
secs = worst / RATE
check(round(secs) == 500, f"5*10^9 steps at 10^7/s = {secs:.1f} s ~ 500 s")
ops = 2 * N_MAX
check(ops == 2 * 10**5 and ops / RATE == 0.02, "the stack: at most 2n = 2*10^5 operations, 0.02 s")
check(N_MAX / RATE * 1000 == 10, "one pass over 10^5 days: 10^5 steps ~ 10 ms")


def brute_count(a):
    c = 0
    for i in range(len(a)):
        for j in range(i + 1, len(a)):
            c += 1
            if a[j] > a[i]:
                break
    return c


check(brute_count([50] * 2000) == 2000 * 1999 // 2, "the worst case is real: 2000 equal days -> every scan runs to the end, n(n-1)/2 comparisons")
check(brute_count([100 - (k % 71) for k in range(71)]) == 71 * 70 // 2, "falling temperatures (100 down to 30): every scan runs to the end too")
TRI = 12
check(sum(TRI - 1 - i for i in range(TRI)) == TRI * (TRI - 1) // 2 == 66, "the scan triangle on screen: 12 days, 66 scans = 12 * 11 / 2")

BRUTE = """def brute(a):              # two loops
    answer = [0] * len(a)
    for i in range(len(a)):
        for j in range(i + 1, len(a)):
            if a[j] > a[i]:    # first warmer day
                answer[i] = j - i
                break
    return answer"""
got, rc = run_listing(BRUTE, "print(brute([73, 74, 75, 71, 69, 72, 76, 73]), brute([30, 40, 50, 60]), brute([30, 60, 90]), brute([]), brute([5]))")
check(rc == 0 and got == "[1, 1, 4, 2, 1, 1, 0, 0] [1, 1, 1, 0] [1, 1, 0] [] [0]", f"brute.py runs; LC 739 examples ({got!r})")
brute = load(BRUTE, "brute")
# the brute force's run on the eight days: the j's each scan visits
scans = []
for i in range(len(T)):
    js, hit = [], None
    for j in range(i + 1, len(T)):
        js.append(j)
        if T[j] > T[i]:
            hit = j
            break
    scans.append({"i": i, "js": js, "hit": hit})
check([s["hit"] for s in scans] == [1, 2, 6, 5, 5, 6, None, None], f"brute scans: hits {[s['hit'] for s in scans]}")
check(sum(len(s["js"]) for s in scans) == brute_count(T) == 11, "the brute force's run on the 8 days: 11 comparisons")
out["open"] = {
    "brackets": BR,
    "bracketEvents": bev,
    "T": T,
    "answer": ANS,
    "nMax": N_MAX,
    "tMin": 30,
    "tMax": 100,
    "worst": worst,
    "rate": RATE,
    "seconds": round(secs),
    "ops": ops,
    "opsMs": round(ops / RATE * 1000),
    "passMs": round(N_MAX / RATE * 1000),
    "tri": TRI,
    "triScans": TRI * (TRI - 1) // 2,
    "bruteCode": BRUTE,
    "scans": scans,
    "compares": brute_count(T),
}

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES — the days still waiting, one day at a time (step 3)
# --------------------------------------------------------------------------------------------------
rows, ans = mono_trace(T)
check(ans == ANS, "the waiting-list walk gives [1, 1, 4, 2, 1, 1, 0, 0]")
want = [([], [0]), ([0], [1]), ([1], [2]), ([], [2, 3]), ([], [2, 3, 4]), ([4, 3], [2, 5]), ([5, 2], [6]), ([], [6, 7])]
check([([p["j"] for p in r["pops"]], r["stack"]) for r in rows] == want, f"trace (day: pops -> stack) {[([p['j'] for p in r['pops']], r['stack']) for r in rows]}")
check([[p["d"] for p in r["pops"]] for r in rows] == [[], [1], [1], [], [], [1, 2], [1, 4], []], "the distances spoken: day 5 answers 1 then 2; day 6 answers 1 then 4")
check([T[j] for j in rows[4]["stack"]] == [75, 71, 69], "before day 5 the list reads 75, 71, 69: it only goes down")
# cp1: day 5 (72) answers exactly the 69 and the 71; the 75 keeps waiting
waiting = rows[4]["stack"]
answered = [j for j in waiting if T[j] < T[5]]
check(answered == [3, 4] and [T[j] for j in answered] == [71, 69], "cp1 B: day 5 answers 69 and 71")
check(T[2] > T[5] and 2 in rows[5]["stack"], "cp1: 75 is warmer than 72, so day 2 keeps waiting")
check(len(answered) != 1 and len(answered) != len(waiting) and answered, "cp1 A (only 69), C (all three), D (none) are wrong")
check(ANS[3] == 2 and ANS[4] == 1 and ANS[2] == 4, "cp1 explain: day 4 waits 1, day 3 waits 2, day 2 waits 4 (until day 6)")
out["small"] = {"rows": rows}

# --------------------------------------------------------------------------------------------------
# 03 · THE MONOTONIC STACK — reduce (step 4): only the top matters; the filmstrip of stacks
# --------------------------------------------------------------------------------------------------
pushes = len(T)
pops = sum(len(r["pops"]) for r in rows)
check(pushes == 8 and pops == 6, "eight pushes, six pops")
per_day = [len(r["pops"]) for r in rows]
check(per_day == [0, 1, 1, 0, 0, 2, 2, 0], f"pops per day {per_day}")
# 'stop at a warmer top': a new day never needs to look under a top that is at least as warm
rng = random.Random(4)
for _ in range(2000):
    a = [rng.randint(1, 6) for _ in range(rng.randint(1, 10))]
    st = []
    for i, x in enumerate(a):
        while st and a[st[-1]] < x:
            st.pop()
        check(all(a[j] >= x for j in st), "after the pops, every day left is at least as warm as today: nothing under the stop can be answered")
        st.append(i)
out["reduce"] = {"pushes": pushes, "pops": pops, "perDay": per_day, "stacks": [r["stack"] for r in rows]}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT — 2n operations; the stack never gets warmer
# --------------------------------------------------------------------------------------------------
popped_by = {}
for r in rows:
    for p in r["pops"]:
        popped_by[p["j"]] = r["i"]
check(popped_by == {0: 1, 1: 2, 4: 5, 3: 5, 5: 6, 2: 6}, f"who pops whom {popped_by}")
never = [i for i in range(len(T)) if i not in popped_by]
check(never == [6, 7], "days 6 and 7 are never popped")
check(pushes + pops == 14 <= 2 * len(T) == 16, "8 + 6 = 14 <= 2n = 16")
rng = random.Random(5)
for _ in range(3000):
    a = [rng.randint(30, 100) for _ in range(rng.randint(0, 40))]
    st, npush, npop = [], 0, 0
    for i, x in enumerate(a):
        while st and a[st[-1]] < x:
            st.pop()
            npop += 1
        st.append(i)
        npush += 1
    check(npush == len(a) and npop <= len(a) and npush + npop <= 2 * len(a), "pushes = n, pops <= n: at most 2n operations")
# cp2 distractors
check(max(per_day) >= 2, "cp2 A is false: one day pops two (the while runs more than once)")
eq = [50] * 1000
st_max, st = 0, []
for i, x in enumerate(eq):
    while st and eq[st[-1]] < x:
        st.pop()
    st.append(i)
    st_max = max(st_max, len(st))
check(st_max == 1000, "cp2 B is false: temperatures are bounded, yet 1000 equal days all wait (the stack is not short)")
check(max(len(r["stack"]) for r in rows) == 3, "cp2 C is false: the stack holds 3 days (after day 4)")
# the impossible stack: 75 under 76. Day 6 (76) popped 72 and then 75 the moment it arrived
check(rows[6]["pops"] == [{"j": 5, "d": 1}, {"j": 2, "d": 4}] and rows[6]["stack"] == [6], "replay: day 6 pops 72 (1 day) and 75 (4 days); the stack is [76]")
# exhaustive on small inputs: a colder day is never under a warmer one
for n in range(1, 7):
    for a in itertools.product(range(1, 5), repeat=n):
        st = []
        for i, x in enumerate(a):
            while st and a[st[-1]] < x:
                st.pop()
            st.append(i)
            check(all(a[st[k]] >= a[st[k + 1]] for k in range(len(st) - 1)), "exhaustive: never warmer bottom -> top")
out["prove"] = {"poppedBy": {str(k): v for k, v in popped_by.items()}, "never": never, "total": pushes + pops, "bound": 2 * len(T), "bigOps": 2 * N_MAX, "bigBrute": worst}

# --------------------------------------------------------------------------------------------------
# 05 · VARIANTS — the same stack, new questions (each checked against a brute force)
# --------------------------------------------------------------------------------------------------
# 496 next greater element I: the pass over nums2 fills a map, then look nums1 up
def nge_trace(nums2):
    st, mp, ev = [], {}, []
    for x in nums2:
        popped = []
        while st and st[-1] < x:
            v = st.pop()
            mp[v] = x
            popped.append(v)
        st.append(x)
        ev.append({"x": x, "popped": popped, "stack": list(st)})
    return ev, mp


def lc496(nums1, nums2):
    _, mp = nge_trace(nums2)
    return [mp.get(v, -1) for v in nums1]


def lc496_brute(nums1, nums2):
    res = []
    for v in nums1:
        i = nums2.index(v)
        res.append(next((w for w in nums2[i + 1:] if w > v), -1))
    return res


N1, N2 = [4, 1, 2], [1, 3, 4, 2]
nev, nmap = nge_trace(N2)
check(lc496(N1, N2) == [-1, 3, -1] == lc496_brute(N1, N2), "496 LC example 1: [4,1,2] in [1,3,4,2] -> [-1, 3, -1]")
check(lc496([2, 4], [1, 2, 3, 4]) == [3, -1], "496 LC example 2")
check(nmap == {1: 3, 3: 4}, f"496 map {nmap}")
check([e["popped"] for e in nev] == [[], [1], [3], []] and nev[-1]["stack"] == [4, 2], "496 pass: 3 pops 1, 4 pops 3; 4 and 2 stay (no greater)")
rng = random.Random(496)
for _ in range(500):
    n2 = rng.sample(range(1, 30), rng.randint(1, 9))
    n1 = rng.sample(n2, rng.randint(1, len(n2)))
    check(lc496(n1, n2) == lc496_brute(n1, n2), "496 stack + map == brute")


# 84 largest rectangle in histogram: an increasing stack; a popped bar spans between its new neighbours
def lc84_trace(h):
    st, best, ev = [], 0, []
    for i, x in enumerate(h + [0]):
        while st and h[st[-1]] > x:
            j = st.pop()
            left = st[-1] if st else -1
            w = i - left - 1
            ev.append({"i": i, "j": j, "h": h[j], "left": left, "w": w, "area": h[j] * w})
            best = max(best, h[j] * w)
        st.append(i)
    return ev, best


def lc84_brute(h):
    return max((min(h[a:b + 1]) * (b - a + 1) for a in range(len(h)) for b in range(a, len(h))), default=0)


H84 = [2, 1, 5, 6, 2, 3]
hev, hbest = lc84_trace(H84)
check(hbest == 10 == lc84_brute(H84), "84 LC example 1: [2,1,5,6,2,3] -> 10")
check(lc84_trace([2, 4])[1] == 4, "84 LC example 2: [2, 4] -> 4")
at4 = [e for e in hev if e["i"] == 4]
check([(e["j"], e["h"], e["left"], e["w"], e["area"]) for e in at4] == [(3, 6, 2, 1, 6), (2, 5, 1, 2, 10)], f"84: the 2 at index 4 pops 6 (width 1 -> 6), then 5: new neighbours 1 and 4, width 2 -> 10 ({at4})")
rng = random.Random(84)
for _ in range(800):
    h = [rng.randint(0, 7) for _ in range(rng.randint(1, 9))]
    check(lc84_trace(h)[1] == lc84_brute(h), "84 increasing stack == brute")


# 239 sliding window maximum: a deque of indices with decreasing values
def lc239_trace(nums, k, keep=lambda back, x: back < x):
    dq, res, ev = deque(), [], []
    for i, x in enumerate(nums):
        front = []
        if dq and dq[0] <= i - k:  # the front leaves the window first
            front.append(dq.popleft())
        back = []
        while dq and keep(nums[dq[-1]], x):
            back.append(dq.pop())
        dq.append(i)
        if i >= k - 1:
            res.append(nums[dq[0]])
        ev.append({"i": i, "back": back, "front": front, "dq": list(dq), "max": nums[dq[0]] if i >= k - 1 else None})
    return ev, res


def lc239_brute(nums, k):
    return [max(nums[i:i + k]) for i in range(len(nums) - k + 1)]


W239, K239 = [1, 3, -1, -3, 5, 3, 6, 7], 3
dev, dres = lc239_trace(W239, K239)
check(dres == [3, 3, 5, 5, 6, 7] == lc239_brute(W239, K239), "239 LC example 1 -> [3, 3, 5, 5, 6, 7]")
check(lc239_trace([1], 1)[1] == [1], "239 LC example 2")
check(all(all(W239[e["dq"][q]] > W239[e["dq"][q + 1]] for q in range(len(e["dq"]) - 1)) for e in dev), "cp3 A: the deque's values go down, front to back")
check([e["i"] for e in dev if e["front"]] == [4] and dev[4]["front"] == [1], "cp3 A: the front is dropped when it leaves the window: at i = 4 the 3 (index 1) leaves")
check(any(e["max"] is not None and len(e["dq"]) < K239 for e in dev), "cp3 B is false: the deque often holds fewer than k values")
check(any(len(e["dq"]) > 1 for e in dev), "cp3 C is false: the deque holds more than the current maximum")
_, mins = lc239_trace(W239, K239, keep=lambda back, x: back > x)
check(mins == [min(W239[i:i + K239]) for i in range(len(W239) - K239 + 1)] and mins != dres, "cp3 D is false: increasing values give the window MINIMUM")
rng = random.Random(239)
for _ in range(800):
    nums = [rng.randint(-5, 5) for _ in range(rng.randint(1, 10))]
    k = rng.randint(1, len(nums))
    check(lc239_trace(nums, k)[1] == lc239_brute(nums, k), "239 deque == brute")
# per window: its range, deque values and max (the stage shows these)
wins = [{"l": e["i"] - K239 + 1, "r": e["i"], "dq": e["dq"], "vals": [W239[q] for q in e["dq"]], "max": e["max"]} for e in dev if e["max"] is not None]
check([w["vals"] for w in wins] == [[3, -1], [3, -1, -3], [5], [5, 3], [6], [7]], f"239 deque values per window {[w['vals'] for w in wins]}")


# 853 car fleet: from the car nearest the target, stack the arrival times
def lc853_trace(target, pos, spd):
    cars = sorted(zip(pos, spd), reverse=True)
    st, ev = [], []
    for p, s in cars:
        t = Fraction(target - p, s)
        joined = bool(st) and t <= st[-1]
        if not joined:
            st.append(t)
        ev.append({"p": p, "s": s, "t": float(t), "joined": joined, "stack": [float(q) for q in st]})
    return ev, len(st)


def lc853_brute(target, pos, spd):
    """a car leads its own fleet iff it would arrive strictly later than every car ahead of it"""
    t = {p: Fraction(target - p, s) for p, s in zip(pos, spd)}
    return sum(1 for p in pos if all(t[p] > t[q] for q in pos if q > p))


cev, cfleets = lc853_trace(12, [10, 8, 0, 5, 3], [2, 4, 1, 1, 3])
check(cfleets == 3 == lc853_brute(12, [10, 8, 0, 5, 3], [2, 4, 1, 1, 3]), "853 LC example 1 -> 3 fleets")
check(lc853_trace(10, [3], [3])[1] == 1 and lc853_trace(100, [0, 2, 4], [4, 2, 1])[1] == 1, "853 LC examples 2, 3")
check([e["t"] for e in cev] == [1.0, 1.0, 7.0, 3.0, 12.0] and [e["joined"] for e in cev] == [False, True, False, True, False] and cev[-1]["stack"] == [1.0, 7.0, 12.0], f"853: times 1 1 7 3 12, stack [1, 7, 12] ({cev})")
rng = random.Random(853)
for _ in range(800):
    n = rng.randint(1, 7)
    tg = rng.randint(n + 1, 20)
    ps = rng.sample(range(0, tg), n)
    ss = [rng.randint(1, 5) for _ in range(n)]
    check(lc853_trace(tg, ps, ss)[1] == lc853_brute(tg, ps, ss), "853 stack == brute")


# 155 min stack: push (value, minimum so far)
def min_stack_run(ops):
    st, outv, states = [], [], []
    for op in ops:
        if op[0] == "push":
            st.append((op[1], min(op[1], st[-1][1]) if st else op[1]))
            outv.append(None)
        elif op[0] == "pop":
            st.pop()
            outv.append(None)
        elif op[0] == "top":
            outv.append(st[-1][0])
        else:
            outv.append(st[-1][1])
        states.append([list(p) for p in st])
    return outv, states


OPS155 = [("push", -2), ("push", 0), ("push", -3), ("getMin",), ("pop",), ("top",), ("getMin",)]
o155, s155 = min_stack_run(OPS155)
check(o155 == [None, None, None, -3, None, 0, -2], "155 LC example: getMin -3, top 0, getMin -2")
check(s155[2] == [[-2, -2], [0, -2], [-3, -3]], "155 pairs (-2, -2) (0, -2) (-3, -3)")
rng = random.Random(155)
for _ in range(500):
    st, plain = [], []
    for _ in range(rng.randint(1, 12)):
        if plain and rng.random() < 0.4:
            st.pop()
            plain.pop()
        else:
            v = rng.randint(-9, 9)
            st.append((v, min(v, st[-1][1]) if st else v))
            plain.append(v)
        if plain:
            check(st[-1][1] == min(plain), "155 pair minimum == min() of the stack")


# 150 reverse Polish notation: an operand stack (division truncates toward zero)
def rpn(tokens):
    st, states = [], []
    for tk in tokens:
        if tk in "+-*/":
            b, a = st.pop(), st.pop()
            st.append(a + b if tk == "+" else a - b if tk == "-" else a * b if tk == "*" else int(a / b))
        else:
            st.append(int(tk))
        states.append(list(st))
    return st[0], states


R150 = ["2", "1", "+", "3", "*"]
r150, s150 = rpn(R150)
check(r150 == 9 and s150 == [[2], [2, 1], [3], [3, 3], [9]], "150 LC example 1 -> 9")
check(rpn(["4", "13", "5", "/", "+"])[0] == 6 and rpn(["10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"])[0] == 22, "150 LC examples 2, 3")
out["variants"] = {
    "n1": N1,
    "n2": N2,
    "nge": nev,
    "ngeMap": {str(k): v for k, v in nmap.items()},
    "ngeAns": lc496(N1, N2),
    "h84": H84,
    "ev84": hev,
    "best84": hbest,
    "w239": W239,
    "k239": K239,
    "ev239": dev,
    "wins239": wins,
    "max239": dres,
    "target853": 12,
    "pos853": [10, 8, 0, 5, 3],
    "spd853": [2, 4, 1, 1, 3],
    "ev853": cev,
    "fleets853": cfleets,
    "ops155": [list(o) for o in OPS155],
    "out155": o155,
    "states155": s155,
    "tokens150": R150,
    "states150": s150,
    "ans150": r150,
}

# --------------------------------------------------------------------------------------------------
# 06 · TEMPLATE — step 6
# --------------------------------------------------------------------------------------------------
TEMPLATE = """def daily_temperatures(a):
    answer = [0] * len(a)    # 0: none comes
    stack = []               # days still waiting
    for i, x in enumerate(a):
        while stack and a[stack[-1]] < x:
            j = stack.pop()  # day i answers j
            answer[j] = i - j
        stack.append(i)
    return answer"""
TEST_TEMPLATE = """
import random
rng = random.Random(2)
bad = 0
for _ in range(3000):
    a = [rng.randint(30, 100) for _ in range(rng.randint(0, 30))]
    bad += daily_temperatures(a) != brute(a)
for _ in range(1000):
    a = [rng.randint(1, 4) for _ in range(rng.randint(0, 12))]
    bad += daily_temperatures(a) != brute(a)
big = [rng.randint(30, 100) for _ in range(10**5)]
r = daily_temperatures(big)
print(bad, daily_temperatures([73, 74, 75, 71, 69, 72, 76, 73]), daily_temperatures([30, 40, 50, 60]), daily_temperatures([30, 60, 90]), len(r), daily_temperatures([50] * 5))
"""
got, rc = run_listing(BRUTE + "\n" + TEMPLATE, TEST_TEMPLATE)
check(rc == 0 and got == "0 [1, 1, 4, 2, 1, 1, 0, 0] [1, 1, 1, 0] [1, 1, 0] 100000 [0, 0, 0, 0, 0]", f"template listing == brute on 4000 random inputs; LC examples; 10^5 days run ({got!r})")
tl = TEMPLATE.split("\n")
LN = {"init": [2, 3], "for": [4], "while": [5], "pop": [6, 7], "push": [8], "ret": [9]}
check(tl[1].strip().startswith("answer = [0] * len(a)") and tl[2].strip().startswith("stack = []"), "template lines 2, 3: answer, stack")
check(tl[3].strip() == "for i, x in enumerate(a):" and tl[4].strip() == "while stack and a[stack[-1]] < x:", "template lines 4, 5: for, while")
check(tl[5].strip().startswith("j = stack.pop()") and tl[6].strip() == "answer[j] = i - j" and tl[7].strip() == "stack.append(i)" and tl[8].strip() == "return answer", "template lines 6-9")
out["template"] = {"code": TEMPLATE, "lines": LN}

# --------------------------------------------------------------------------------------------------
# 07 · STRESS TEST — brute force vs a draft with if instead of while; sizes 1..8, temps 1..4, seed 1
# --------------------------------------------------------------------------------------------------
WHILE_LINE = "        while stack and a[stack[-1]] < x:"
IF_LINE = "        if stack and a[stack[-1]] < x:"
check(WHILE_LINE in TEMPLATE, "the fix line is exactly the template's line")
DRAFT = TEMPLATE.replace("def daily_temperatures(a):", "def draft(a):").replace(WHILE_LINE, IF_LINE)
check(DRAFT.count("\n") == TEMPLATE.count("\n") and DRAFT.split("\n")[1:] != TEMPLATE.split("\n")[1:], "the draft differs from the template in one word")
check(sum(1 for x, y in zip(DRAFT.split("\n")[1:], TEMPLATE.split("\n")[1:]) if x != y) == 1, "exactly one body line differs (if vs while)")
FIXED = DRAFT.replace(IF_LINE, WHILE_LINE)
HARNESS = """import random
def stress(fast):
    rng, test = random.Random(1), 0
    for n in range(1, 9):    # small first
        for _ in range(100):
            test += 1
            a = [rng.randint(1, 4)
                 for _ in range(n)]
            if fast(a) != brute(a):
                return test, a
    return f'all {test} tests pass'"""
got, rc = run_listing(BRUTE + "\n" + DRAFT + "\n" + HARNESS, "print(stress(draft))\nt, a = stress(draft)\nprint(draft(a), brute(a))")
check(rc == 0 and got.split("\n") == ["(209, [1, 1, 3])", "[0, 1, 0] [2, 1, 0]"], f"harness: the draft first fails at test 209, [1, 1, 3]: draft [0, 1, 0], brute [2, 1, 0] ({got!r})")
got, rc = run_listing(BRUTE + "\n" + FIXED + "\n" + HARNESS, "print(stress(draft))")
check(rc == 0 and got == "all 800 tests pass", f"harness: the fixed draft (while) passes all 800 ({got!r})")
draft = load(DRAFT, "draft")
fixed = load(FIXED, "draft")
rngs = random.Random(1)
test, first, per_size = 0, None, []
for size in range(1, 9):
    ok_n = 0
    for _ in range(100):
        test += 1
        a = [rngs.randint(1, 4) for _ in range(size)]
        d_, b_ = draft(a), brute(a)
        if first is None and d_ != b_:
            first = {"test": test, "n": size, "a": a, "draft": d_, "brute": b_}
        ok_n += d_ == b_
        check(fixed(a) == b_, "the fixed loop passes every stress test")
        # cp4 B is false: whatever the draft does answer, it answers with the right distance
        check(all(d == bb for d, bb in zip(d_, b_) if d != 0), "the draft's non-zero answers are always right (it only misses answers)")
        # with if, the top is always yesterday: the draft only ever answers 1 (or 0)
        check(all(d in (0, 1) for d in d_), "the draft only ever answers 0 or 1: it compares with the day before")
    per_size.append({"n": size, "pass": ok_n})
check(first == {"test": 209, "n": 3, "a": [1, 1, 3], "draft": [0, 1, 0], "brute": [2, 1, 0]}, f"first mismatch: test 209, size 3, [1, 1, 3] ({first})")
check(test == 800, "8 sizes x 100 tests = 800")
check(per_size[0]["pass"] == 100 and per_size[1]["pass"] == 100, "sizes 1 and 2: the draft passes all 200 (tests 1-200)")
# the trace, both ways, on [1, 1, 3]
TA = [1, 1, 3]
dtrace = []
st, dans = [], [0, 0, 0]
for i, x in enumerate(TA):
    pp = []
    if st and TA[st[-1]] < x:
        j = st.pop()
        dans[j] = i - j
        pp.append({"j": j, "d": i - j})
    st.append(i)
    dtrace.append({"i": i, "pops": pp, "stack": list(st)})
ftrace, fans = mono_trace(TA)
check(dans == [0, 1, 0] and [r["stack"] for r in dtrace] == [[0], [0, 1], [0, 2]], "draft trace: [0] -> [0, 1] -> pops 1 -> [0, 2]; answer [0, 1, 0]")
check(fans == [2, 1, 0] and ftrace[2]["pops"] == [{"j": 1, "d": 1}, {"j": 0, "d": 2}] and ftrace[2]["stack"] == [2], "fixed trace: day 2 pops day 1 (1) then day 0 (2); answer [2, 1, 0]")
check(not (TA[1] > TA[0]), "1 degree isn't warmer than 1 degree: both wait")
# cp4 distractors
le_draft = load(DRAFT.replace("a[stack[-1]] < x", "a[stack[-1]] <= x"), "draft")
le_fixed = load(FIXED.replace("a[stack[-1]] < x", "a[stack[-1]] <= x"), "draft")
check(le_draft(TA) != brute(TA) and le_fixed(TA) == [1, 1, 0] != brute(TA), "cp4 D is false: popping equal days answers day 0 with 1 (a tie isn't warmer)")
inc = load(FIXED.replace("a[stack[-1]] < x", "a[stack[-1]] > x"), "draft")
check(inc(TA) != brute(TA), "cp4 A is false: an increasing stack answers a different question (next colder)")
check(dans[1] == brute(TA)[1] == 1, "cp4 B is false: the one answer the draft gives (day 1: 1) has the right distance")
out["stress"] = {
    "draft": DRAFT,
    "fixLine": WHILE_LINE,
    "ifLine": IF_LINE,
    "fixLineNo": DRAFT.split("\n").index(IF_LINE) + 1,
    "harness": HARNESS,
    "perSize": per_size,
    "first": first,
    "total": test,
    "TA": TA,
    "draftTrace": dtrace,
    "draftAnswer": dans,
    "fixedTrace": ftrace,
    "fixedAnswer": fans,
}

# the site: Template Sprint has the monotonic stack ('mono-stack')
NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.templates))"
try:
    TPL = json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "templates.js")], text=True, encoding="utf-8"))
    by = {t["id"]: t for t in TPL}
    check("mono-stack" in by, "site Template Sprint has mono-stack")
    if "mono-stack" in by:
        t = by["mono-stack"]
        ref = [l.strip() for l in t["ref"]]
        check("while stack and nums[stack[-1]] < x:" in ref and "stack.append(i)" in ref and "for i, x in enumerate(nums):" in ref, "mono-stack is this loop: while the top is smaller, pop; then push the index")
        fn = load("\n".join(t["ref"]), t["fn"])
        for tc in t["tests"]:
            check(repr(eval(tc["call"], {t["fn"]: fn})) == tc["expect"], f"mono-stack drill test {tc['call']} -> {tc['expect']}")
        out["stress"]["sprint"] = t["name"]
except FileNotFoundError:
    check(False, "node is needed to read site/data/templates.js")


# --------------------------------------------------------------------------------------------------
# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
# --------------------------------------------------------------------------------------------------
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


for name, code, fs, w in (("brute", BRUTE, 26, 900), ("template", TEMPLATE, 26, 900), ("draft", DRAFT, 24, 840), ("harness", HARNESS, 24, 760)):
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")

# --------------------------------------------------------------------------------------------------
# 08 · OUTRO — the pattern card template must run; checkpoints, matches and problems.ts agree
# --------------------------------------------------------------------------------------------------
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
check(len(lines) <= 12, f"pattern card template has {len(lines)} lines (<= 12 fit the card)")
check(max(map(len, lines)) <= 55, f"pattern card template longest line {max(map(len, lines))} chars (font >= 24 px)")
fn = load(tpl, "next_warmer")
rng = random.Random(8)
for _ in range(1000):
    a = [rng.randint(30, 100) for _ in range(rng.randint(0, 20))]
    check(fn(a) == brute(a), "pattern card template == brute")
check(fn(T) == ANS, "pattern card template on the example")
check(all(len(r.split(" — ")[0]) + len(r) <= 80 for r in script["patternCard"]["rules"]) and all(len(r) <= 48 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 48 chars)")
check(script["matches"] == [20, 496, 155, 150, 739, 853, 239, 84], "matches as specified")
cps = script["checkpoints"]
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "BDAC", "answer letters B, D, A, C")
check(cps["cp1"]["options"][cps["cp1"]["answer"]] == "69° and 71°", "cp1 answer: 69° and 71°")
check(cps["cp2"]["options"][cps["cp2"]["answer"]].startswith("Each day is pushed once and popped at most once"), "cp2 answer: pushed once, popped at most once")
check(cps["cp3"]["options"][cps["cp3"]["answer"]].startswith("Indices with decreasing values"), "cp3 answer: indices with decreasing values")
check(cps["cp4"]["options"][cps["cp4"]["answer"]].startswith("if pops only one waiting day"), "cp4 answer: if pops only one")
# the code on the cp4 card is the draft's loop: it behaves exactly like the draft
card4 = load("def card(a):\n    answer = [0] * len(a)\n    stack = []\n" + "\n".join("    " + l for l in cps["cp4"]["code"].split("\n")) + "\n    return answer", "card")
check(card4(TA) == [0, 1, 0], "cp4 card code returns [0, 1, 0] on [1, 1, 3], like the draft")
rng = random.Random(1)
for size in range(1, 9):
    for _ in range(100):
        a = [rng.randint(1, 4) for _ in range(size)]
        check(card4(a) == draft(a), "cp4 card code == the draft on every stress input")
# problems.ts carries the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT = {
    20: ("Valid Parentheses", "Easy", 1200),
    496: ("Next Greater Element I", "Easy", 1250),
    155: ("Min Stack", "Medium", 1350),
    150: ("Evaluate Reverse Polish Notation", "Medium", 1350),
    739: ("Daily Temperatures", "Medium", 1600),
    853: ("Car Fleet", "Medium", 1700),
    239: ("Sliding Window Maximum", "Hard", 1850),
    84: ("Largest Rectangle in Histogram", "Hard", 1950),
}
for pid, (title, diff, rating) in WANT.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
# the narration's spoken ratings: Valid Parentheses about 1200, Largest Rectangle about 1950
outro_c = next(b["say"] for sc in script["scenes"] if sc["id"] == "outro" for b in sc["beats"] if b["id"] == "c")
check("twelve hundred" in outro_c and "nineteen fifty" in outro_c and WANT[20][2] == 1200 and WANT[84][2] == 1950, "outro: 'about twelve hundred' (#20) ... 'about nineteen fifty' (#84)")
# every key phrase is verbatim (build_audio enforces it too) and every T.word phrase exists
SC = (HERE / "scenes.tsx").read_text(encoding="utf-8") if (HERE / "scenes.tsx").exists() else ""
beats = {}
for sc in script["scenes"]:
    for b in sc["beats"]:
        beats[(sc["id"], b["id"])] = b.get("say", "")
        if b.get("key"):
            check(b["key"].lower() in b.get("say", "").lower(), f"key {sc['id']}.{b['id']} {b['key']!r} is verbatim")
nword = 0
for sid, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sid, bid), ""), f"T.word {sid}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print("open:", {k: v for k, v in out["open"].items() if k not in ("bruteCode", "scans", "bracketEvents")})
print("small:", [(r["i"], [p["j"] for p in r["pops"]], r["stack"]) for r in rows], "->", ans)
print("reduce:", out["reduce"])
print("variants: 496", lc496(N1, N2), "map", nmap, "| 84", hbest, "| 239", dres, [w["vals"] for w in wins], "| 853", cfleets, [e["t"] for e in cev], "| 155", o155, "| 150", r150)
print("stress:", first, per_size)
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
