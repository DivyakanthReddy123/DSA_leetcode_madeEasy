#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E11 (HEAPS & TOP-K) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep11\\compute_numbers.py

Recomputes every heap, trace, count and checkpoint answer with assertions, runs every code listing the video
shows in a fresh CPython process (each must be valid Python that solves its problem), checks every checkpoint option
(exactly one is right), checks the narration's numbers, the flashcards, the pattern card, the match cards against
site/data/problems.js and studio/src/lib/problems.ts, and every T.word phrase in scenes.tsx, then writes numbers.json
next to this file (scenes.tsx imports it for its heaps, traces and code). Exit code 1 if anything disagrees.

The heap animations use the textbook sift-up / sift-down (the one the narration describes); every state they draw
is also checked against Python's heapq, which must produce the very same list.
"""
import heapq
import itertools
import json
import math
import random
import re
import subprocess
import sys
from collections import Counter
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
    return cond


def run_listing(code, tail, timeout=300):
    """run a code listing + a test tail in a fresh CPython process; return (stdout, returncode)"""
    p = subprocess.run([sys.executable, "-I", "-c", code + "\n" + tail], capture_output=True, text=True, timeout=timeout)
    if p.returncode != 0:
        print(p.stderr[-1500:])
    return p.stdout.strip(), p.returncode


def load(code, name, extra=None):
    ns = dict(extra or {})
    exec(code, ns)
    return ns[name]


def strip_comments(code):
    """the listing without comments, trailing spaces and blank lines (to compare two listings)"""
    out = []
    for l in code.split("\n"):
        l = l.split("#")[0].rstrip()
        if l:
            out.append(l)
    return out


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# the textbook heap, with item ids, recording every step (the animations) -- checked against heapq
# --------------------------------------------------------------------------------------------------
def is_heap(a):
    return all(a[(i - 1) // 2] <= a[i] for i in range(1, len(a)))


class Tracer:
    """a min-heap of (value, id) items; push / pop record steps:
    push  {"k": "push", "id", "v"}       the item lands at the end
    swap  {"k": "swap", "a", "b"}        the items at indices a and b trade places (sift up / down)
    take  {"k": "take", "id", "v"}       the root leaves (pop)
    move  {"k": "move", "id"}            the last item jumps to the root
    after each step: the list of ids by index ("ids")"""

    def __init__(self, values=(), prefix="a"):
        self.v = {}
        self.ids = []
        self.steps = []
        self.n = 0
        for x in values:
            nid = f"{prefix}{self.n}"
            self.n += 1
            self.v[nid] = x
            self.ids.append(nid)
        check(is_heap(self.vals()), f"Tracer start {self.vals()} is a heap")

    def vals(self):
        return [self.v[i] for i in self.ids]

    def rec(self, **st):
        st["ids"] = list(self.ids)
        self.steps.append(st)

    def push(self, x, prefix="p"):
        nid = f"{prefix}{self.n}"
        self.n += 1
        self.v[nid] = x
        self.ids.append(nid)
        self.rec(k="push", id=nid, v=x)
        i = len(self.ids) - 1
        while i > 0 and self.v[self.ids[(i - 1) // 2]] > self.v[self.ids[i]]:
            p = (i - 1) // 2
            self.ids[p], self.ids[i] = self.ids[i], self.ids[p]
            self.rec(k="swap", a=i, b=p)
            i = p
        return nid

    def pop(self):
        orig = list(self.ids)
        top = orig[0]
        if len(orig) == 1:
            self.ids = []
            self.rec(k="take", id=top, v=self.v[top])
            return self.v[top]
        last = orig[-1]
        # the root leaves (its slot is empty for a moment, the last item still sits at the end) ...
        self.ids = [None] + orig[1:]
        self.rec(k="take", id=top, v=self.v[top])
        # ... then the last item jumps to the root
        self.ids = [last] + orig[1:-1]
        self.rec(k="move", id=last)
        i = 0
        while True:
            l, r, m = 2 * i + 1, 2 * i + 2, i
            if l < len(self.ids) and self.v[self.ids[l]] < self.v[self.ids[m]]:
                m = l
            if r < len(self.ids) and self.v[self.ids[r]] < self.v[self.ids[m]]:
                m = r
            if m == i:
                break
            self.ids[i], self.ids[m] = self.ids[m], self.ids[i]
            self.rec(k="swap", a=i, b=m)
            i = m
        return self.v[top]


def swaps(steps):
    return sum(1 for s in steps if s["k"] == "swap")


# sanity: the tracer against heapq on random sequences: the same popped values, the same items, always a heap.
# (The layouts may differ: heapq's pop sifts to a leaf and back up. Every state the video DRAWS is compared with
#  heapq exactly, below.)
rng = random.Random(11)
for _ in range(3000):
    t, hq = Tracer([]), []
    for _ in range(rng.randint(1, 14)):
        if hq and rng.random() < 0.4:
            a, b = t.pop(), heapq.heappop(hq)
            check(a == b, "tracer pop == heapq pop")
        else:
            x = rng.randint(1, 9)
            t.push(x)
            heapq.heappush(hq, x)
        check(sorted(t.vals()) == sorted(hq) and is_heap(t.vals()) and is_heap(hq), f"tracer items == heapq items, both heaps ({t.vals()} vs {hq})")
        if not check(all(s["ids"].count(None) <= 1 for s in t.steps), "at most one empty slot"):
            break
    # every swap happens between a node and its parent
    for s in t.steps:
        if s["k"] == "swap":
            check((max(s["a"], s["b"]) - 1) // 2 == min(s["a"], s["b"]), "a swap is always parent <-> child")

# --------------------------------------------------------------------------------------------------
# 01 · THE PROBLEM -- sorting (cold open), LC 703, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
K = 3
NUMS = [4, 5, 8, 2]
ADDS = [3, 5, 10, 9, 4]
WANT = [4, 5, 5, 8, 8]  # LC 703 example 1 output (after the null for the constructor)
ranked0 = sorted(NUMS, reverse=True)
check(ranked0 == [8, 5, 4, 2] and ranked0[K - 1] == 4, "the cold open: sorted 8 5 4 2, the third largest is 4")
BRUTE = """class Brute:
    def __init__(self, k, nums):
        self.k, self.nums = k, list(nums)

    def add(self, val):
        self.nums.append(val)
        ranked = sorted(self.nums, reverse=True)
        return ranked[self.k - 1]"""
KTH = """import heapq

class KthLargest:
    def __init__(self, k, nums):
        self.k, self.heap = k, []     # a min-heap
        for x in nums:
            self.add(x)

    def add(self, val):
        heapq.heappush(self.heap, val)
        if len(self.heap) > self.k:
            heapq.heappop(self.heap)  # doorkeeper out
        return self.heap[0]           # the kth largest"""
LC703 = """
def run(cls, k, nums, adds):
    obj = cls(k, nums)
    return [obj.add(v) for v in adds]
print(run(Brute, 3, [4, 5, 8, 2], [3, 5, 10, 9, 4]))
print(run(KthLargest, 3, [4, 5, 8, 2], [3, 5, 10, 9, 4]))
print(run(Brute, 4, [7, 7, 7, 7, 8, 3], [2, 10, 9, 9]))
print(run(KthLargest, 4, [7, 7, 7, 7, 8, 3], [2, 10, 9, 9]))
print(run(KthLargest, 1, [], [-3, -2, -4, 0, 4]))
"""
got, rc = run_listing(BRUTE + "\n\n" + KTH, LC703)
check(rc == 0 and got.split("\n") == ["[4, 5, 5, 8, 8]"] * 2 + ["[7, 7, 7, 8]"] * 2 + ["[-3, -2, -2, 0, 4]"], f"LC 703 examples 1, 2 (+ k = 1 from empty) for brute.py and kth.py ({got!r})")
Brute = load(BRUTE, "Brute")
KthLargest = load(KTH, "KthLargest")
# the heap class == the brute force on thousands of random streams (LC: at least k numbers when asked)
rng = random.Random(703)
nadds = 0
for _ in range(4000):
    k = rng.randint(1, 6)
    m = rng.randint(max(0, k - 1), 8)
    nums = [rng.randint(-5, 5) for _ in range(m)]
    a, b = KthLargest(k, nums), Brute(k, nums)
    for _ in range(rng.randint(1, 8)):
        v = rng.randint(-5, 5)
        nadds += 1
        check(a.add(v) == b.add(v), f"kth.py == brute.py on k={k} {nums}")
check(nadds > 15000, f"{nadds} random adds: the heap == the brute force")

# step 1: constraints (LC 703: 0 <= nums.length <= 10^4, at most 10^4 calls to add, values within +-10^4)
NMAX, CALLS, VMAX = 10**4, 10**4, 10**4
resort = sum(n * math.log2(n) for n in range(NMAX + 1, NMAX + CALLS + 1))  # add i sorts NMAX + i numbers
onepass = sum(range(NMAX + 1, NMAX + CALLS + 1))
check(1.5e9 < resort < 2.5e9 and round(resort / 1e9, 1) == 2.1, f"re-sort after every add: {resort:.3e} steps ('about two billion', shown 2.1e9)")
secs = resort / RATE
check(180 < secs < 240 and round(secs) == 209, f"{resort:.3e} steps at 10^7 a second = {secs:.1f} s ('over three minutes')")
check(onepass == 150_005_000 and round(onepass / RATE) == 15, f"one pass over all the numbers per add: {onepass:,} steps = {onepass / RATE:.1f} s ('too slow')")
budget_steps = (NMAX + CALLS) * math.ceil(math.log2(NMAX + CALLS))
check(budget_steps < 10**6, f"log n per add: {NMAX + CALLS} numbers x {math.ceil(math.log2(NMAX + CALLS))} = {budget_steps:,} steps (well under a second)")
# the brute force really is the slow one, and obviously right (it IS the definition)
out["open"] = {
    "k": K,
    "nums": NUMS,
    "adds": ADDS,
    "want": WANT,
    "ranked0": ranked0,
    "nmax": NMAX,
    "calls": CALLS,
    "vmax": VMAX,
    "resort": resort,
    "resortSec": secs,
    "onepass": onepass,
    "onepassSec": onepass / RATE,
    "budgetSteps": budget_steps,
    "bruteCode": BRUTE,
}

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- k = 3, 4 5 8 2 then 3: keep only the top three; the doorkeeper (step 3)
# --------------------------------------------------------------------------------------------------
SOFAR = NUMS + ADDS[:1]
rk = sorted(SOFAR, reverse=True)
check(SOFAR == [4, 5, 8, 2, 3] and rk[:3] == [8, 5, 4] and rk[K - 1] == 4 == WANT[0], "so far 4 5 8 2 3: top three 8 5 4, answer 4")
DROPPED = rk[K:]
check(DROPPED == [3, 2] and all(sum(1 for y in SOFAR if y > x) >= K for x in DROPPED), "2 and 3 sit below three bigger numbers")


def kth_of(seq, k):
    return sorted(seq, reverse=True)[k - 1]


def answers_keeping(start, k, keep, future):
    """keep only the `keep` largest of `start`, then answer each future add from what's kept (keeping the top `keep`)"""
    kept = sorted(start, reverse=True)[:keep]
    res = []
    for v in future:
        kept = sorted(kept + [v], reverse=True)[:keep]
        res.append(kept[k - 1] if len(kept) >= k else None)
    return res


def true_answers(start, k, future):
    seq, res = list(start), []
    for v in future:
        seq.append(v)
        res.append(kth_of(seq, k))
    return res


DOMAIN = [1, 2, 3, 4, 5, 6, 8, 10]
suffices = {}
for keep in (1, 2, 3, 4, 5):
    ok = True
    for L in (1, 2, 3):
        for fut in itertools.product(DOMAIN, repeat=L):
            if answers_keeping(SOFAR, K, keep, fut) != true_answers(SOFAR, K, fut):
                ok = False
                break
        if not ok:
            break
    suffices[keep] = ok
check(suffices == {1: False, 2: False, 3: True, 4: True, 5: True}, f"keeping the top 3 answers every future (up to 3 adds over {DOMAIN}); 1 or 2 don't ({suffices})")
check(true_answers(SOFAR, K, [10]) == [5] and answers_keeping(SOFAR, K, 1, [10]) != [5], "if 10 arrives, the answer moves up to 5 (keeping only the answer can't know it)")
# a number with k bigger numbers above it never again counts: exhaustive over short futures
for L in (1, 2, 3):
    for fut in itertools.product(DOMAIN, repeat=L):
        seq = SOFAR + list(fut)
        for x in DROPPED:
            check(sum(1 for y in seq if y > x) >= K, "a dropped number stays below k bigger ones")
CP1 = cps["cp1"]
cp1_vals = [5, 3, 1, 4]
check([o.split(":")[0] for o in CP1["options"]] == ["All 5", "3", "1", "4"], "cp1 options read All 5 / 3 / 1 / 4")
minimum_keep = min(k_ for k_, ok in suffices.items() if ok)
check(minimum_keep == 3 and [v == minimum_keep for v in cp1_vals] == [False, True, False, False] and CP1["answer"] == 1, "cp1: exactly one option (B, 3) is the minimum that always works")
check(suffices[4] and suffices[5], "keeping more (a spare, or all 5) also works -- but 3 is what you must keep")
# the doorkeeper: 5 arrives (LC's next add) and beats 4
kept = rk[:3]
door = min(kept)
nxt = ADDS[1]
after = sorted(kept + [nxt], reverse=True)[:3]
check(door == 4 and nxt == 5 and nxt > door and after == [8, 5, 5] and min(after) == 5 == WANT[1], "5 beats the doorkeeper 4: kept 8 5 5, the new doorkeeper (and answer) is 5")
out["small"] = {"sofar": SOFAR, "ranked": rk, "dropped": DROPPED, "kept": kept, "door": door, "next": nxt, "after": after, "ifTen": true_answers(SOFAR, K, [10])[0], "cp1": cp1_vals}

# --------------------------------------------------------------------------------------------------
# 03 · THE MIN-HEAP -- [2, 4, 3, 7, 5, 8]: the list layout, push 1 (sift up), pop (sift down); cp2
# --------------------------------------------------------------------------------------------------
H0 = [2, 4, 3, 7, 5, 8]
hz = list(H0)
heapq.heapify(hz)
check(is_heap(H0) and hz == H0, "[2, 4, 3, 7, 5, 8] is a min-heap (heapify leaves it as is)")
check(all(H0[i] <= H0[c] for i in range(len(H0)) for c in (2 * i + 1, 2 * i + 2) if c < len(H0)), "every parent <= its children (2i + 1, 2i + 2)")
CHILD = {i: [c for c in (2 * i + 1, 2 * i + 2) if c < len(H0)] for i in range(len(H0))}
check(CHILD == {0: [1, 2], 1: [3, 4], 2: [5], 3: [], 4: [], 5: []}, f"children by index: {CHILD}")
check(all((c - 1) // 2 == i for i, cs in CHILD.items() for c in cs), "parent of c = (c - 1) // 2")
TR = Tracer(H0, "h")
PUSH_V = 1
TR.push(PUSH_V, "n")
push_steps = list(TR.steps)
hq = list(H0)
heapq.heappush(hq, PUSH_V)
check(TR.vals() == hq == [1, 4, 2, 7, 5, 8, 3], f"push 1 -> [1, 4, 2, 7, 5, 8, 3] (heapq agrees) {TR.vals()}")
check([(s["k"], s.get("a"), s.get("b")) for s in push_steps] == [("push", None, None), ("swap", 6, 2), ("swap", 2, 0)], f"push 1: lands at index 6 (under 3), swaps 6<->2, 2<->0 ({[(s['k'], s.get('a'), s.get('b')) for s in push_steps]})")
check(H0[(6 - 1) // 2] == 3 and H0[0] == 2, "1 lands under 3, then passes 2: two swaps, one per level")
height7 = math.floor(math.log2(7))
check(swaps(push_steps) == 2 == height7, "push 1 takes 2 swaps = the height of a 7-item heap")
TR.steps = []
popped = TR.pop()
pop_steps = list(TR.steps)
hq_pop = heapq.heappop(hq)
check(popped == hq_pop == 1 and TR.vals() == hq == H0, f"pop -> 1, the heap is [2, 4, 3, 7, 5, 8] again (heapq agrees) {TR.vals()}")
kinds = [(s["k"], s.get("a"), s.get("b")) for s in pop_steps]
check(kinds == [("take", None, None), ("move", None, None), ("swap", 0, 2)], f"pop: the root leaves, the last item (3) moves to the root, swaps with index 2 ({kinds})")
moved_v = TR.v[pop_steps[1]["id"]]
st_move = pop_steps[1]["ids"]
kids = [TR.v[st_move[1]], TR.v[st_move[2]]]
check(moved_v == 3 and kids == [4, 2], f"3 moves to the root; its children are 4 (left) and 2 (right) ({moved_v}, {kids})")
after_swap = [TR.v[i] for i in pop_steps[2]["ids"]]
check(after_swap == [2, 4, 3, 7, 5, 8] and CHILD[2] == [5] and after_swap[5] == 8 and 3 < 8, "after the swap, 3 sits at index 2 with one child, 8: it stops")


# cp2: which child does 3 swap with? simulate each option's first move and check the heap rule
def first_move(option):
    a = [3, 4, 2, 7, 5, 8]  # the list right after the move
    if option == "left":
        a[0], a[1] = a[1], a[0]
    elif option == "smaller":
        a[0], a[2] = a[2], a[0]
    return a  # "stay" / "done": unchanged


def finish_sift(a):
    """continue sifting from wherever the 3 sits (the option's own rule is irrelevant after the first move)"""
    i = a.index(3)
    while True:
        l, r, m = 2 * i + 1, 2 * i + 2, i
        if l < len(a) and a[l] < a[m]:
            m = l
        if r < len(a) and a[r] < a[m]:
            m = r
        if m == i:
            return a
        a[i], a[m] = a[m], a[i]
        i = m


cp2_ok = {
    "A": is_heap(first_move("left")),          # 4 becomes the root, above 2
    "B": is_heap(first_move("stay")),          # 3 stays above 2
    "C": is_heap(finish_sift(first_move("smaller"))) and finish_sift(first_move("smaller")) == H0,
    "D": is_heap(first_move("stay")),          # "the pop is done": 3 above 2 again
}
check(cp2_ok == {"A": False, "B": False, "C": True, "D": False}, f"cp2: only C (2, the smaller child) keeps every parent <= its children ({cp2_ok})")
check(first_move("left")[:3] == [4, 3, 2] and first_move("stay")[:3] == [3, 4, 2], "swap with 4 -> 4 above 2; staying -> 3 above 2")
check(cps["cp2"]["answer"] == 2 and cps["cp2"]["options"][2].startswith("2, the smaller child"), "cp2 card: C")
check("[2, 4, 3, 7, 5, 8] again" in cps["cp2"]["explain"], "cp2 explanation: the heap is [2, 4, 3, 7, 5, 8] again")


# push and pop cost at most the height: random heaps of many sizes
def textbook_swaps(heap_vals, op, x=None):
    t = Tracer(sorted(heap_vals))  # a sorted list is a heap
    t.steps = []
    if op == "push":
        t.push(x)
    else:
        t.pop()
    return swaps(t.steps), len(t.ids)


rng = random.Random(4)
for _ in range(2000):
    n = rng.randint(1, 200)
    vals = [rng.randint(0, 999) for _ in range(n)]
    sw, _ = textbook_swaps(vals, "push", rng.randint(-5, 1005))
    check(sw <= math.floor(math.log2(n + 1)), f"a push into {n} items swaps <= floor(log2({n + 1}))")
    sw, _ = textbook_swaps(vals, "pop")
    check(sw <= max(0, math.floor(math.log2(max(1, n - 1)))), f"a pop from {n} items swaps <= the height of {n - 1} items")
out["heap"] = {
    "h0": H0,
    "children": {str(i): c for i, c in CHILD.items()},
    "pushV": PUSH_V,
    "pushSteps": push_steps,
    "popSteps": pop_steps,
    "vals": TR.v,
    "afterPush": [1, 4, 2, 7, 5, 8, 3],
    "moved": moved_v,
    "kids": kids,
}

# --------------------------------------------------------------------------------------------------
# 04 · KEEP THE TOP K -- kth.py; the example run on a 3-item heap (still step 4)
# --------------------------------------------------------------------------------------------------
KL = KTH.split("\n")
check(KL[9].strip() == "heapq.heappush(self.heap, val)" and KL[10].strip() == "if len(self.heap) > self.k:" and KL[11].strip().startswith("heapq.heappop(self.heap)") and KL[12].strip().startswith("return self.heap[0]"), "kth.py lines 10-13: push, if more than k, pop, return the top")
check(KL[2].strip() == "class KthLargest:" and KL[4].strip().startswith("self.k, self.heap = k, []") and KL[5].strip() == "for x in nums:" and KL[6].strip() == "self.add(x)", "kth.py lines 3-7: the constructor adds every starting number")
LN = {"init": [4, 5, 6, 7], "add": [9, 10, 11, 12, 13], "push": [10], "pop": [11, 12], "top": [13]}
RUN = Tracer([], "r")
events = []  # one per number: the steps of its add (push + maybe pop), the answer
for idx, x in enumerate(NUMS + ADDS):
    s0 = len(RUN.steps)
    RUN.push(x, "x")
    popped_v = None
    if len(RUN.ids) > K:
        popped_v = RUN.pop()
    events.append({"x": x, "start": s0, "end": len(RUN.steps), "popped": popped_v, "answer": RUN.v[RUN.ids[0]] if idx >= len(NUMS) else None, "heap": RUN.vals(), "init": idx < len(NUMS)})
answers = [e["answer"] for e in events if not e["init"]]
check(answers == WANT, f"the run's answers {answers} == LC's 4 5 5 8 8")
bb = Brute(K, NUMS)
check(answers == [bb.add(v) for v in ADDS], "the run's answers match the brute force")
pops = [e["popped"] for e in events]
check(pops == [None, None, None, 2, 3, 4, 5, 5, 4], f"pops in order: 2 (pushed and popped at once), 3 (same), 4, 5, 5, 4 ({pops})")
check(events[3]["popped"] == 2 == events[3]["x"] and events[4]["popped"] == 3 == events[4]["x"], "2 and 3 are pushed and popped at once")
check(events[5]["x"] == 5 and events[5]["popped"] == 4, "five beats the doorkeeper, so four leaves")
check(events[6]["x"] == 10 and events[6]["popped"] == 5 and events[7]["x"] == 9 and events[7]["popped"] == 5, "ten beats a five, nine beats the other five")
check(events[8]["x"] == 4 and events[8]["popped"] == 4 and events[8]["heap"] == [8, 9, 10], "four loses to eight (pushed and popped at once): 8 9 10")
# every state the scene draws == heapq's list
hq = []
for e in events:
    heapq.heappush(hq, e["x"])
    if len(hq) > K:
        heapq.heappop(hq)
    check(hq == e["heap"], f"after add({e['x']}): tracer {e['heap']} == heapq {hq}")
check(all(is_heap(e["heap"]) and len(e["heap"]) == min(K, i + 1) for i, e in enumerate(events)), "after every add the list is a heap of min(k, numbers so far) items")
check(max(len(s["ids"]) for s in RUN.steps) == K + 1, "the heap never holds more than k + 1 = 4 items")
out["topk"] = {"code": KTH, "lines": LN, "steps": RUN.steps, "vals": RUN.v, "events": events, "answers": answers}

# --------------------------------------------------------------------------------------------------
# 05 · PROVE IT -- the invariant, why a dropped number never returns (cp3), the cost (step 5)
# --------------------------------------------------------------------------------------------------
rng = random.Random(5)
for _ in range(3000):
    k = rng.randint(1, 5)
    seq = [rng.randint(0, 9) for _ in range(rng.randint(1, 12))]
    h, seen, dropped = [], [], []
    for x in seq:
        heapq.heappush(h, x)
        seen.append(x)
        if len(h) > k:
            d = heapq.heappop(h)
            dropped.append((d, len(seen)))
            check(sum(1 for y in h if y >= d) >= k, "a popped number has k numbers at least as big left in the heap")
        check(sorted(h) == sorted(seen)[-k:], "invariant: the heap holds the k largest so far")
        if len(seen) >= k:
            check(h[0] == kth_of(seen, k), "its top is the kth largest")
    # a dropped value never again ranks above the kth largest of any later prefix
    for d, at in dropped:
        for j in range(max(at, k), len(seq) + 1):
            check(kth_of(seq[:j], k) >= d, "a dropped number is never needed again")
# cp3: only D is the reason
pop_order = [e["popped"] for e in events if e["popped"] is not None]
seen_before_4 = [x for x in (NUMS + ADDS)[: 6]]
check(pop_order[2] == 4 and 2 in seen_before_4 and 3 in seen_before_4 and min(seen_before_4) < 4, "C is false: when 4 was popped, 2 and 3 had already come (and gone)")


# A is not the reason: a size-k heap that drops the LARGEST also 'only has room for k', and it's wrong
def wrong_room(seq, k):
    h = []
    for x in seq:
        heapq.heappush(h, -x)
        if len(h) > k:
            heapq.heappop(h)
    return -h[0]


check(wrong_room([1, 2, 3], 1) == 1 != kth_of([1, 2, 3], 1) and wrong_room([5, 4, 9], 1) == 4 != kth_of([5, 4, 9], 1), "A is not why: a heap with room for k that drops the wrong one fails")
# B: a popped item is gone for good: its id never shows up in any later state of the run
for j, s in enumerate(RUN.steps):
    if s["k"] == "take":
        check(all(s["id"] not in later["ids"] for later in RUN.steps[j + 1 :]), f"B is wrong: popped item {s['id']} never comes back ('popped later' can't happen)")
check(cps["cp3"]["answer"] == 3 and cps["cp3"]["options"][3].startswith("The k bigger numbers never leave"), "cp3 card: D")
check("2 and 3 were already gone when 4 was popped" in cps["cp3"]["explain"], "cp3 explanation uses the example's pops")
# the cost: LC 703 k <= nums.length + 1 <= 10^4 + 1 (older statements: k <= 10^4) -> heap size <= k + 1
KMAX = NMAX + 1
SIZE = KMAX + 1
HEIGHT = math.floor(math.log2(SIZE))
check(HEIGHT == 13 and math.floor(math.log2(2**14 - 1)) == 13, f"at most {SIZE:,} items: height {HEIGHT} ('at most thirteen swaps each way')")
TOTAL_NUMS = NMAX + CALLS
SWAPS_MAX = TOTAL_NUMS * 2 * HEIGHT
check(TOTAL_NUMS == 20000 and SWAPS_MAX == 520_000, f"20,000 numbers x 26 swaps = {SWAPS_MAX:,} ('about half a million')")
check(resort / SWAPS_MAX > 4000, f"re-sorting {resort:.2e} vs {SWAPS_MAX:,}: ~{resort / SWAPS_MAX:,.0f}x more")


# measured on worst-ish streams: the textbook heap's real swap counts stay under the bound
def count_swaps(seq, k):
    t, total = Tracer([]), 0
    for x in seq:
        t.steps = []
        t.push(x)
        if len(t.ids) > k:
            t.pop()
        total += swaps(t.steps)
        t.steps = []
    return total


for name, seq in (("rising", list(range(4000))), ("falling", list(range(4000, 0, -1))), ("random", [random.Random(1).randint(-10**4, 10**4) for _ in range(4000)])):
    k = 1000
    sw = count_swaps(seq, k)
    check(sw <= len(seq) * 2 * math.floor(math.log2(k + 1)), f"{name} stream of {len(seq)} with k = {k}: {sw} swaps <= the bound")
out["prove"] = {"kmax": KMAX, "size": SIZE, "height": HEIGHT, "totalNums": TOTAL_NUMS, "swapsMax": SWAPS_MAX, "pops": pop_order}

# --------------------------------------------------------------------------------------------------
# 06 · ONE HEAP, MANY PROBLEMS -- heapq, 1046 (+621), 973 / 347, 295, 23 (step 6)
# --------------------------------------------------------------------------------------------------
HEAPQ = """import heapq
h = []                    # a plain list
heapq.heappush(h, 5)      # add: O(log n)
heapq.heappush(h, 2)
h[0]                      # peek: 2, the smallest
heapq.heappop(h)          # take it: 2

mx = []                   # a max-heap: store -x
heapq.heappush(mx, -5)
heapq.heappush(mx, -2)
-mx[0]                    # peek: 5, the biggest"""
ns = {}
exec(HEAPQ.replace("h[0]                      # peek", "peek1 = h[0]                # peek").replace("heapq.heappop(h)          # take", "took = heapq.heappop(h)   # take").replace("-mx[0]                    # peek", "peek2 = -mx[0]            # peek"), ns)
check(ns["peek1"] == 2 and ns["took"] == 2 and ns["peek2"] == 5 and ns["h"] == [5] and ns["mx"] == [-5, -2], "the heapq cheat sheet: peek 2, pop 2, max-heap peek 5")
for l in HEAPQ.split("\n"):
    if l.strip() and not l.startswith("import"):
        compile(l, "<line>", "exec")
STONES = [2, 7, 4, 1, 8, 1]
LAST = """def last_stone(stones):            # LC 1046
    h = [-s for s in stones]       # a max-heap
    heapq.heapify(h)
    while len(h) > 1:
        y = -heapq.heappop(h)      # heaviest
        x = -heapq.heappop(h)      # next
        if y > x:
            heapq.heappush(h, x - y)
    return -h[0] if h else 0"""
got, rc = run_listing("import heapq\n" + LAST, "print(last_stone([2, 7, 4, 1, 8, 1]), last_stone([1]), last_stone([2, 2]))")
check(rc == 0 and got == "1 1 0", f"LC 1046 examples: [2,7,4,1,8,1] -> 1, [1] -> 1; [2, 2] -> 0 ({got!r})")
last_stone = load("import heapq\n" + LAST, "last_stone")


def brute_stone(stones):
    s = list(stones)
    while len(s) > 1:
        s.sort()
        y, x = s.pop(), s.pop()
        if y > x:
            s.append(y - x)
    return s[0] if s else 0


rng = random.Random(1046)
for _ in range(2000):
    st = [rng.randint(1, 9) for _ in range(rng.randint(1, 8))]
    check(last_stone(st) == brute_stone(st), f"1046 heap == sort-every-round on {st}")
# the smashes the scene shows (round by round: the two heaviest, what's pushed back)
bag, rounds = list(STONES), []
while len(bag) > 1:
    y = max(bag)
    bag.remove(y)
    x = max(bag)
    bag.remove(x)
    if y > x:
        bag.append(y - x)
    rounds.append({"y": y, "x": x, "back": y - x if y > x else None, "bag": list(bag)})
check([(r["y"], r["x"], r["back"]) for r in rounds] == [(8, 7, 1), (4, 2, 2), (2, 1, 1), (1, 1, None)] and bag == [1], f"1046 rounds: 8 & 7 -> 1, 4 & 2 -> 2, 2 & 1 -> 1, 1 & 1 -> 0; 1 left ({rounds})")
# LC 621 (a chip): tasks A A A B B B, n = 2 -> 8 (A B idle A B idle A B)
TASKS, TN = list("AAABBB"), 2


def sched(tasks, n):
    """the max-heap greedy: in each round of n + 1 slots run the tasks with the most copies left"""
    h = [-c for c in Counter(tasks).values()]
    heapq.heapify(h)
    time = 0
    while h:
        ran, back = 0, []
        for _ in range(n + 1):
            if h:
                c = heapq.heappop(h) + 1
                ran += 1
                if c:
                    back.append(c)
        for c in back:
            heapq.heappush(h, c)
        time += ran if not h else n + 1
    return time


check(sched(TASKS, TN) == 8 and sched(list("AAABBB"), 0) == 6 and sched(list("ACABDB"), 1) == 6, "LC 621 examples: AAABBB n=2 -> 8; n=0 -> 6; ACABDB n=1 -> 6")


def sched_slots(tasks, n):
    """the same greedy, keeping the task names: the timeline the scene draws (None = idle)"""
    h = [(-c, t) for t, c in Counter(tasks).items()]
    heapq.heapify(h)
    slots = []
    while h:
        ran, back = [], []
        for _ in range(n + 1):
            if h:
                c, t = heapq.heappop(h)
                ran.append(t)
                if c + 1:
                    back.append((c + 1, t))
        for e in back:
            heapq.heappush(h, e)
        slots += ran + ([None] * (n + 1 - len(ran)) if h else [])
    return slots


SLOTS = sched_slots(TASKS, TN)
check(SLOTS == ["A", "B", None, "A", "B", None, "A", "B"] and len(SLOTS) == sched(TASKS, TN), f"621 timeline: A B idle A B idle A B = 8 ({SLOTS})")
check(all(SLOTS[i] is None or SLOTS[j] != SLOTS[i] for i in range(len(SLOTS)) for j in range(i + 1, min(len(SLOTS), i + TN + 1))), "621 timeline: equal tasks are at least n = 2 apart")
# LC 973: k closest points (a max-heap of size k by negated distance)
PTS, PK = [[3, 3], [5, -1], [-2, 4]], 2
CLOSE = """h = []                                     # LC 973
for x, y in points:
    heapq.heappush(h, (-(x * x + y * y), x, y))
    if len(h) > k:
        heapq.heappop(h)                   # the farthest
return [[x, y] for _, x, y in h]"""
closest = load("import heapq\ndef closest(points, k):\n" + "\n".join("    " + l for l in CLOSE.split("\n")), "closest")
dists = [x * x + y * y for x, y in PTS]
res973 = closest(PTS, PK)
check(dists == [18, 26, 20] and sorted(res973) == sorted([[3, 3], [-2, 4]]), f"LC 973 example 2: distances 18 26 20, k = 2 -> (3,3), (-2,4) ({res973})")
check(closest([[1, 3], [-2, 2]], 1) == [[-2, 2]], "LC 973 example 1 -> [[-2, 2]]")
rng = random.Random(973)
for _ in range(2000):
    n = rng.randint(1, 8)
    pts = [[rng.randint(-4, 4), rng.randint(-4, 4)] for _ in range(n)]
    k = rng.randint(1, n)
    got973 = closest([p[:] for p in pts], k)
    d_sorted = sorted(x * x + y * y for x, y in pts)
    check(sorted(x * x + y * y for x, y in got973) == d_sorted[:k] and len(got973) == k and all(got973.count(p) <= pts.count(p) for p in got973), f"973: k closest by distance on {pts}, k={k}")
# the size-2 max-heap the scene shows: push 18, 26 (room), 20 -> 3 items, pop the farthest (26)
h973, log973 = [], []
for (x, y), d in zip(PTS, dists):
    heapq.heappush(h973, (-d, x, y))
    popped = heapq.heappop(h973) if len(h973) > PK else None
    log973.append({"d": d, "popped": -popped[0] if popped else None, "kept": sorted(-e[0] for e in h973)})
check([e["popped"] for e in log973] == [None, None, 26] and log973[-1]["kept"] == [18, 20], f"973 trace: the third point (20) makes 3 items, the farthest (26) is popped ({log973})")
# LC 347 (count first, then a size-k min-heap of counts)
TOPN, TK = [1, 1, 1, 2, 2, 3], 2
cnt347 = Counter(TOPN)
h347, log347 = [], []
for x, c in cnt347.items():
    heapq.heappush(h347, (c, x))
    popped = heapq.heappop(h347) if len(h347) > TK else None
    log347.append({"x": x, "c": c, "popped": popped[1] if popped else None})
res347 = sorted(x for _, x in h347)
check(dict(cnt347) == {1: 3, 2: 2, 3: 1} and res347 == [1, 2] and [e["popped"] for e in log347] == [None, None, 3], f"LC 347 example: counts 3 2 1, keep the 2 biggest -> [1, 2] ({log347})")
# LC 295: two heaps (lo = max-heap of negatives, hi = min-heap), sizes within one
MEDIAN = """def addNum(self, num):                 # LC 295
    heapq.heappush(self.lo, -num)      # lo: a max-heap
    heapq.heappush(self.hi, -heapq.heappop(self.lo))
    if len(self.hi) > len(self.lo):
        heapq.heappush(self.lo, -heapq.heappop(self.hi))

def findMedian(self):
    if len(self.lo) > len(self.hi):
        return -self.lo[0]
    return (-self.lo[0] + self.hi[0]) / 2"""
MF = load("import heapq\nclass MedianFinder:\n    def __init__(self):\n        self.lo, self.hi = [], []\n\n" + "\n".join("    " + l if l else l for l in MEDIAN.split("\n")), "MedianFinder")
mf = MF()
med = []
lohi = []
for v in (1, 2, 3):
    mf.addNum(v)
    lohi.append({"add": v, "lo": sorted(-x for x in mf.lo), "hi": sorted(mf.hi), "median": mf.findMedian()})
check([e["median"] for e in lohi] == [1, 1.5, 2.0], f"LC 295 example: add 1, 2 -> 1.5, add 3 -> 2.0 ({lohi})")
check([(e["lo"], e["hi"]) for e in lohi] == [([1], []), ([1], [2]), ([1, 2], [3])], "two heaps after each add: lo [1] | hi []; lo [1] | hi [2]; lo [1, 2] | hi [3]")
rng = random.Random(295)
nmed = 0
for _ in range(2000):
    m, seq = MF(), []
    for _ in range(rng.randint(1, 15)):
        v = rng.randint(-20, 20)
        m.addNum(v)
        seq.append(v)
        s_ = sorted(seq)
        n = len(s_)
        want = s_[n // 2] if n % 2 else (s_[n // 2 - 1] + s_[n // 2]) / 2
        nmed += 1
        check(m.findMedian() == want and 0 <= len(m.lo) - len(m.hi) <= 1 and (not m.hi or -m.lo[0] <= m.hi[0]), f"295 median == sorted list on {seq}")
check(nmed > 10000, f"{nmed} random medians")
# LC 23: k-way merge with (value, list index) pairs, real linked lists
MERGE = """h = [(l.val, i) for i, l in enumerate(lists) if l]
heapq.heapify(h)                    # LC 23
tail = dummy = ListNode()
while h:
    v, i = heapq.heappop(h)         # smallest head
    tail.next = lists[i]
    tail = tail.next
    lists[i] = lists[i].next
    if lists[i]:
        heapq.heappush(h, (lists[i].val, i))
return dummy.next"""
NODE = """class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next"""
merge_ns = {}
exec("import heapq\n" + NODE + "\ndef merge(lists):\n" + "\n".join("    " + l for l in MERGE.split("\n")), merge_ns)
ListNode, merge = merge_ns["ListNode"], merge_ns["merge"]


def build(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head


def to_list(node):
    out_, seen_ = [], set()
    while node:
        check(id(node) not in seen_, "no cycle in the merged list")
        seen_.add(id(node))
        out_.append(node.val)
        node = node.next
    return out_


LISTS = [[1, 4, 5], [1, 3, 4], [2, 6]]
check(to_list(merge([build(l) for l in LISTS])) == [1, 1, 2, 3, 4, 4, 5, 6], "LC 23 example 1 -> 1 1 2 3 4 4 5 6")
check(to_list(merge([])) == [] and to_list(merge([None])) == [], "LC 23 examples 2, 3 -> []")
rng = random.Random(23)
for _ in range(2000):
    ls = [sorted(rng.randint(-5, 5) for _ in range(rng.randint(0, 5))) for _ in range(rng.randint(0, 5))]
    heads = [build(l) for l in ls]
    nodes = set()
    for hd in heads:
        n_ = hd
        while n_:
            nodes.add(id(n_))
            n_ = n_.next
    res = merge(list(heads))
    vals_ = to_list(res)
    check(vals_ == sorted(v for l in ls for v in l), f"23: merged == sorted(all) on {ls}")
    n_, used = res, set()
    while n_:
        used.add(id(n_))
        n_ = n_.next
    check(used == nodes, "23: the merged list reuses exactly the original nodes")
# the heap's contents step by step (the scene shows them): one (value, list index) per non-empty list
h23 = [(l[0], i) for i, l in enumerate(LISTS) if l]
heapq.heapify(h23)
ptr = [0] * len(LISTS)
log23 = [{"heap": sorted(h23), "out": None}]
while h23:
    v, i = heapq.heappop(h23)
    ptr[i] += 1
    if ptr[i] < len(LISTS[i]):
        heapq.heappush(h23, (LISTS[i][ptr[i]], i))
    log23.append({"heap": sorted(h23), "out": [v, i]})
check([e["out"] for e in log23[1:]] == [[1, 0], [1, 1], [2, 2], [3, 1], [4, 0], [4, 1], [5, 0], [6, 2]], f"23 trace: (1,0) (1,1) (2,2) (3,1) (4,0) (4,1) (5,0) (6,2) ({[e['out'] for e in log23[1:]]})")
check(max(len(e["heap"]) for e in log23) == len(LISTS), "the heap never holds more than k = 3 pairs")
out["template"] = {
    "heapqCode": HEAPQ,
    "lastCode": LAST,
    "stones": STONES,
    "rounds": rounds,
    "tasks": "".join(TASKS),
    "taskN": TN,
    "taskTime": sched(TASKS, TN),
    "taskSlots": SLOTS,
    "points": PTS,
    "pk": PK,
    "dists": dists,
    "log973": log973,
    "closeCode": CLOSE,
    "topNums": TOPN,
    "topK": TK,
    "counts": [[x, c] for x, c in cnt347.items()],
    "log347": log347,
    "res347": res347,
    "medianCode": MEDIAN,
    "lohi": lohi,
    "mergeCode": MERGE,
    "lists": LISTS,
    "log23": log23,
}

# --------------------------------------------------------------------------------------------------
# 07 · STRESS TEST -- LC 215: a draft that keeps a max-heap of size k (step 7)
# --------------------------------------------------------------------------------------------------
DRAFT = """import heapq

def kth_largest(nums, k):
    heap = []
    for x in nums:
        heapq.heappush(heap, -x)   # max-heap?
        if len(heap) > k:
            heapq.heappop(heap)
    return -heap[0]"""
DL = DRAFT.split("\n")
FIX = {6: "        heapq.heappush(heap, x)    # min-heap", 9: "    return heap[0]"}
FIXED = "\n".join(FIX.get(i + 1, l) for i, l in enumerate(DL))
check(DL[5].strip().startswith("heapq.heappush(heap, -x)") and DL[8].strip() == "return -heap[0]" and DL[6].strip() == "if len(heap) > k:", "draft lines 6-9: push -x, pop past k, return -heap[0]")
check(sum(a != b for a, b in zip(DL, FIXED.split("\n"))) == 2, "the fix changes exactly two lines (6 and 9): both minus signs")
SEED = 15
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 7):          # small first
        for _ in range(100):
            test += 1
            a = [rng.randint(1, 9) for _ in range(n)]
            k = rng.randint(1, n)
            if fast(a, k) != sorted(a)[-k]:   # the oracle
                return test, a, k
    return f'all {{test}} tests pass'"""
PROG = "import random\n\n" + HARNESS
got, rc = run_listing(DRAFT + "\n\n" + PROG, "print(stress(kth_largest))")
check(rc == 0 and got == "(101, [3, 7], 1)", f"harness: the draft first fails at test 101: [3, 7], k = 1 ({got!r})")
got, rc = run_listing(FIXED + "\n\n" + PROG, "print(stress(kth_largest))\nprint(kth_largest([3, 2, 1, 5, 6, 4], 2), kth_largest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4))")
check(rc == 0 and got.split("\n") == ["all 600 tests pass", "5 4"], f"harness: the fixed version passes all 600; LC 215 examples -> 5, 4 ({got!r})")
draft = load(DRAFT, "kth_largest")
fixed = load(FIXED, "kth_largest")
check(draft([3, 7], 1) == 3 and fixed([3, 7], 1) == 7 == sorted([3, 7])[-1], "[3, 7], k = 1: draft 3, sorting 7, the fix 7")


def run_harness(fast):
    rng_, test, first, per = random.Random(SEED), 0, None, []
    for n in range(1, 7):
        bad = 0
        for _ in range(100):
            test += 1
            a = [rng_.randint(1, 9) for _ in range(n)]
            k = rng_.randint(1, n)
            if fast(a, k) != sorted(a)[-k]:
                bad += 1
                if first is None:
                    first = {"test": test, "n": n, "nums": a, "k": k, "draft": fast(a, k), "brute": sorted(a)[-k]}
        per.append({"n": n, "bad": bad})
    return first, per, test


first, per_size, total = run_harness(draft)
check(first == {"test": 101, "n": 2, "nums": [3, 7], "k": 1, "draft": 3, "brute": 7} and total == 600, f"first mismatch: test 101, two numbers [3, 7], k = 1 -> draft 3, sorting 7 ({first})")
check(per_size[0]["bad"] == 0 and all(p["bad"] > 0 for p in per_size[1:]), f"one number never fails; every bigger size does ({per_size})")
ffix, per_fix, _ = run_harness(fixed)
check(ffix is None and all(p["bad"] == 0 for p in per_fix), "the fixed version never disagrees with sorting")
# exhaustive: one number never fools the draft; two numbers fool it exactly when they differ
for a in range(1, 10):
    check(draft([a], 1) == a, "one number: the draft is right")
    for b in range(1, 10):
        for k in (1, 2):
            check((draft([a, b], k) != sorted([a, b])[-k]) == (a != b), "two numbers: wrong exactly when they differ")
# the draft returns the kth SMALLEST (it keeps the k smallest)
rng = random.Random(2)
for _ in range(3000):
    n = rng.randint(1, 8)
    a = [rng.randint(-9, 9) for _ in range(n)]
    k = rng.randint(1, n)
    check(draft(a, k) == sorted(a)[k - 1], f"the draft returns the kth smallest on {a}, k={k}")
# the failing test, op by op (the scene draws both heaps as lists)
dtrace, h = [], []
for x in first["nums"]:
    heapq.heappush(h, -x)
    dtrace.append({"op": f"push {-x}", "heap": list(h)})
    if len(h) > first["k"]:
        p_ = heapq.heappop(h)
        dtrace.append({"op": f"pop {p_}", "heap": list(h)})
ftrace, h = [], []
for x in first["nums"]:
    heapq.heappush(h, x)
    ftrace.append({"op": f"push {x}", "heap": list(h)})
    if len(h) > first["k"]:
        p_ = heapq.heappop(h)
        ftrace.append({"op": f"pop {p_}", "heap": list(h)})
check(dtrace == [{"op": "push -3", "heap": [-3]}, {"op": "push -7", "heap": [-7, -3]}, {"op": "pop -7", "heap": [-3]}], f"draft: push -3, push -7 (top -7 = the 7), pop -7 -> -3 left: returns 3 ({dtrace})")
check(ftrace == [{"op": "push 3", "heap": [3]}, {"op": "push 7", "heap": [3, 7]}, {"op": "pop 3", "heap": [7]}], f"fixed: push 3, push 7, pop 3 -> 7 left: returns 7 ({ftrace})")


# cp4: only A explains it
def pop_first(nums, k):
    heap = []
    for x in nums:
        if len(heap) == k:
            heapq.heappop(heap)
        heapq.heappush(heap, -x)
    return -heap[0]


pf_first, _, _ = run_harness(pop_first)
cp4_ok = {
    "A": all(draft(a, k) == sorted(a)[k - 1] for a, k in ([[3, 7], 1], [[5, 1, 4], 2], [[9, 2, 6, 3], 3])) and ffix is None,
    "B": pop_first([3, 7], 1) == 7 and pop_first([7, 3], 1) == 7 and pf_first is None,
    "C": len(set(first["nums"])) < len(first["nums"]),
    "D": sorted([3, 2, 1, 5, 6, 4])[-2] != 5,
}
check(cp4_ok == {"A": True, "B": False, "C": False, "D": False}, f"cp4: only A explains it ({cp4_ok}); popping first fails [7, 3] ({pop_first([7, 3], 1)}) and the harness ({pf_first})")
check(pop_first([7, 3], 1) == 3, "popping first: [7, 3], k = 1 still fails (returns 3)")
check(cps["cp4"]["answer"] == 0 and cps["cp4"]["options"][0].startswith("Popping a max-heap drops the biggest"), "cp4 card: A")
cp4_code = "\n".join(l[4:] for l in DL[4:9])
check(strip_comments(cps["cp4"]["code"]) == strip_comments(cp4_code), "cp4 card code = the draft's lines 5-9 (comments aside)")
check(cps["cp4"]["prompt"].startswith("kth_largest([3, 7], 1): the draft says 3, sorting says 7"), "cp4 prompt = the failing test")
check("[7, 3] still fails" in cps["cp4"]["explain"] and "all 600 tests pass" in cps["cp4"]["explain"], "cp4 explanation numbers")
out["stress"] = {
    "draft": DRAFT,
    "fixed": FIXED,
    "fix": {str(k_): v for k_, v in FIX.items()},
    "harness": HARNESS,
    "seed": SEED,
    "first": first,
    "perSize": per_size,
    "total": total,
    "dtrace": dtrace,
    "ftrace": ftrace,
}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 24, 820),
    "kth": (KTH, 22, 850),
    "heapq": (HEAPQ, 22, 780),
    "close": (CLOSE, 21, 860),
    "median": (MEDIAN, 20, 860),
    "merge": (MERGE, 21, 860),
    "draft": (DRAFT, 22, 760),
    "fixed": (FIXED, 22, 760),
    "harness": (HARNESS, 20, 830),
}
for name, (code, fs, w) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
out["widths"] = {k_: {"fs": v[1], "w": v[2]} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 08 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
check(len(lines) <= 12, f"pattern card template has {len(lines)} lines (<= 12 fit the card)")
check(max(map(len, lines)) <= 55, f"pattern card template longest line {max(map(len, lines))} chars (font >= 24 px)")
check(strip_comments(tpl) == strip_comments(KTH), "the card's template IS kth.py (comments and blank lines aside)")
TT = load(tpl, "KthLargest")
rng = random.Random(8)
for _ in range(1500):
    k = rng.randint(1, 5)
    nums = [rng.randint(-9, 9) for _ in range(rng.randint(k - 1, 7))]
    a, b = TT(k, nums), Brute(k, nums)
    for _ in range(5):
        v = rng.randint(-9, 9)
        check(a.add(v) == b.add(v), "pattern card template == brute force")
check(all(len(r) <= 46 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 46 chars)")
MATCHES = [1046, 703, 215, 973, 347, 621, 23, 295]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "BCDA", "answer letters B, C, D, A (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
check(len(script["flashcards"]) == 6, "6 flashcards")
FC = script["flashcards"]
check("about 2.1·10⁹ steps" in FC[0]["a"] and "1.5·10⁸ steps (15 s)" in FC[0]["a"] and "over three minutes" in FC[0]["a"], "flashcard 1 numbers")
check("4, 5, 8, 2, 3 so far (top three 8, 5, 4), adding 10 makes 5 the answer" in FC[1]["a"], "flashcard 2 numbers")
check("2i + 1 and 2i + 2" in FC[2]["a"], "flashcard 3")
check("k = 3, start 4, 5, 8, 2, then add 3, 5, 10, 9, 4 → 4, 5, 5, 8, 8" in FC[3]["a"], "flashcard 4 numbers")
check("(value, list index)" in FC[4]["a"] and "O(N log k)" in FC[4]["a"], "flashcard 5")
check("Test 101 of 600, the first array with two numbers: [3, 7], k = 1 → draft 3, sorting 7" in FC[5]["a"] and "all 600 pass" in FC[5]["a"], "flashcard 6 numbers")
check("≈ 2·10⁹ steps, over three minutes" in script["objectives"][0] and "2i + 1 and 2i + 2" in script["objectives"][2], "objectives numbers")
check("if 10 arrives, the answer becomes 5" in cps["cp1"]["explain"], "cp1 explanation")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    1046: ("Last Stone Weight", "Easy", 1200, "last-stone-weight"),
    703: ("Kth Largest Element in a Stream", "Easy", 1300, "kth-largest-element-in-a-stream"),
    215: ("Kth Largest Element in an Array", "Medium", 1400, "kth-largest-element-in-an-array"),
    973: ("K Closest Points to Origin", "Medium", 1450, "k-closest-points-to-origin"),
    347: ("Top K Frequent Elements", "Medium", 1500, "top-k-frequent-elements"),
    621: ("Task Scheduler", "Medium", 1700, "task-scheduler"),
    23: ("Merge k Sorted Lists", "Hard", 1750, "merge-k-sorted-lists"),
    295: ("Find Median from Data Stream", "Hard", 1850, "find-median-from-data-stream"),
}
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
for pid, (title, diff, rating, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    for pid, (title, diff, rating, slug) in WANT_P.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, "foundations", "ep11", slug), f"problems.js #{pid} = {title} / {diff} / {rating} / foundations / ep11 / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith("Heap"), f"#{pid}: hook, 3 hints, insight, a Heap… pattern")
    fam = [f for f in J["f"] if f["id"] == "heap"]
    check(len(fam) == 1 and fam[0]["prefixes"] == ["Heap"] and len(fam[0]["confusable"]) == 3, "pattern family 'heap' exists (prefix Heap, 3 confusables)")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep11") == sorted(MATCHES), "the bank's ep11 problems are exactly the 8 matches")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"].lower() in b_.get("say", "").lower(), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
SAYS = {
    ("open", "c"): ["LeetCode seven oh three"],
    ("open", "e"): ["Up to ten thousand starting numbers, then up to ten thousand adds", "about two billion steps", "Over three minutes, at ten million a second", "is too slow"],
    ("small", "a"): ["k is three", "four, five, eight, two", "Then three arrives", "eight, five and four, so the answer is four", "these five numbers"],
    ("small", "b"): ["Just three", "If ten arrives, the answer moves up to five"],
    ("heap", "a"): ["two i plus one, and two i plus two"],
    ("heap", "b"): ["Push one. Two swaps, and it's on top."],
    ("heap", "c"): ["three moves up to the root", "Its children are four, and two"],
    ("heap", "d"): ["The smaller child: two", "would put four above two", "three stops above eight"],
    ("topk", "b"): ["Four, five, and eight go in", "Two is pushed, and popped at once", "So is three", "Five beats the doorkeeper, so four leaves", "Ten beats a five", "Nine beats the other five", "Four loses to eight", "four, five, five, eight, eight"],
    ("prove", "c"): ["at most thirteen swaps each way", "Twenty thousand numbers", "about half a million swaps", "two billion steps"],
    ("stress", "a"): ["LeetCode two fifteen"],
    ("stress", "b"): ["One number, then two, up to six", "A hundred tests per size"],
    ("stress", "c"): ["test one hundred and one", "three and seven, with k equal to one", "The draft says three", "Sorting says seven"],
    ("stress", "d"): ["all six hundred tests pass", "drop both minus signs"],
    ("stress", "e"): ["Two numbers were enough"],
    ("outro", "c"): ["Eight matches", "about twelve hundred", "about eighteen fifty"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(first["test"] == 101 and first["n"] == 2 and total == 600 and len(per_size) == 6, "spoken: test 101, two numbers, six hundred tests, sizes one to six")
check(round(resort / 1e9) == 2 and 3 * 60 < secs < 4 * 60, "spoken: about two billion steps, over three minutes")
check(HEIGHT == 13 and TOTAL_NUMS == 20000 and 450_000 <= SWAPS_MAX <= 550_000, "spoken: thirteen swaps, twenty thousand numbers, about half a million")
check(WANT_P[1046][2] == 1200 and WANT_P[295][2] == 1850 and len(MATCHES) == 8, "outro: 'about twelve hundred' (#1046) ... 'about eighteen fifty' (#295)")
check(sched(TASKS, TN) == 8 and last_stone(STONES) == 1, "template numbers: 621 -> 8, 1046 -> 1")
# every T.word phrase in scenes.tsx is verbatim in its beat
SC = (HERE / "scenes.tsx").read_text(encoding="utf-8") if (HERE / "scenes.tsx").exists() else ""
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"open: re-sort {resort:.3e} steps = {secs:.0f} s | one pass {onepass:,} = {onepass / RATE:.0f} s | log-n budget {budget_steps:,}")
print("small: so far", SOFAR, "top", rk[:3], "| keep suffices", suffices)
print("heap: push 1 ->", out["heap"]["afterPush"], f"({swaps(push_steps)} swaps) | pop -> 1, 3 sinks once | cp2", cp2_ok)
print("topk: pops", pops, "answers", answers)
print(f"prove: height {HEIGHT} for {SIZE:,} items; {TOTAL_NUMS:,} numbers x {2 * HEIGHT} = {SWAPS_MAX:,} swaps")
print("template: 1046", [(r['y'], r['x'], r['back']) for r in rounds], "| 973", log973, "| 347", res347, "| 295", [e['median'] for e in lohi], "| 23", [e['out'] for e in log23[1:]])
print("stress:", first, per_size, "| cp4", cp4_ok)
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
