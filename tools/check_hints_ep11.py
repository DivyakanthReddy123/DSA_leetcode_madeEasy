#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the heap problems added with S02 · E11 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep11.py

For each problem (703, 1046, 973, 215, 621, 295, 23 -- plus 347, which moved into the block):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared, statement by statement, with a
     Python transcription of it (the transcription's lines, flattened with "; ", must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs typed from the problem pages; the independent
     brute force must agree with them too) and on >= 1,000 random small inputs against an independent brute force
     that does NOT use a heap: re-sorting the list (703, 215), sorting every round (1046), sorting by distance (973),
     a breadth-first search over every schedule (621), the middle of a sorted list after random operation sequences
     (295), sorting every value of real linked lists (23) and sorting the counts (347).
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import heapq
import itertools
import json
import random
import subprocess
import sys
from collections import Counter, deque
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = Path(__file__).resolve().parents[1]
FAILS = []


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)
    return cond


# ---- hint text <-> transcription -------------------------------------------------------------------------------
def flatten(body):
    """the transcription's statements, joined the way the hints write them: ';' between, ' ' after a ':' header"""
    lines = [l.strip() for l in body.strip("\n").split("\n") if l.strip()]
    out = lines[0]
    for prev, cur in zip(lines, lines[1:]):
        out += (" " if prev.endswith(":") else "; ") + cur
    return out


NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.problems))"
BANK = {p["id"]: p for p in json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))}
IDS = (703, 1046, 973, 215, 621, 295, 23, 347)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
check(len(H3) == len(IDS), "all 8 heap problems are in the bank")
for pid in H3:
    p = BANK[pid]
    check(p["topic"] == "foundations" and p.get("episode") == "ep11" and len(p["hints"]) == 3 and p["pattern"].startswith("Heap") and p["slug"] and p["hook"] and p["insight"],
          f"#{pid}: foundations / ep11 / 3 hints / a Heap… pattern / slug, hook, insight")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def body_fn(name, args, body, extra=None):
    """a function from a transcribed body"""
    ns = {"heapq": heapq, "Counter": Counter}
    ns.update(extra or {})
    exec(f"def {name}({args}):\n" + "\n".join("    " + l for l in body.strip("\n").split("\n")), ns)
    return ns[name]


def method(name, args, body):
    return f"    def {name}(self{', ' + args if args else ''}):\n" + "\n".join("        " + l for l in body.strip("\n").split("\n"))


def make_class(name, methods):
    ns = {"heapq": heapq}
    exec(f"class {name}:\n" + "\n".join(methods), ns)
    return ns[name]


# ================================================================================================================
# 703 Kth Largest Element in a Stream
# ================================================================================================================
I703 = """
self.k, self.heap = k, []
for x in nums:
    self.add(x)
"""
A703 = """
heapq.heappush(self.heap, val)
if len(self.heap) > self.k:
    heapq.heappop(self.heap)
return self.heap[0]
"""
tied(703, "__init__(k, nums): " + flatten(I703) + ". add(val): " + flatten(A703) + ".")
KthLargest = make_class("KthLargest", [method("__init__", "k, nums", I703), method("add", "val", A703)])


class Brute703:
    """keep everything; re-sort on every add"""

    def __init__(self, k, nums):
        self.k, self.nums = k, list(nums)

    def add(self, val):
        self.nums.append(val)
        return sorted(self.nums, reverse=True)[self.k - 1]


# ================================================================================================================
# 1046 Last Stone Weight
# ================================================================================================================
B1046 = """
h = [-s for s in stones]
heapq.heapify(h)
while len(h) > 1:
    y = -heapq.heappop(h)
    x = -heapq.heappop(h)
    if y > x:
        heapq.heappush(h, x - y)
return -h[0] if h else 0
"""
tied(1046, flatten(B1046) + ".")
last_stone = body_fn("last_stone", "stones", B1046)


def brute1046(stones):
    """sort the whole pile every round"""
    s = list(stones)
    while len(s) > 1:
        s.sort()
        y, x = s.pop(), s.pop()
        if y != x:
            s.append(y - x)
    return s[0] if s else 0


# ================================================================================================================
# 973 K Closest Points to Origin
# ================================================================================================================
B973 = """
h = []
for x, y in points:
    heapq.heappush(h, (-(x * x + y * y), x, y))
    if len(h) > k:
        heapq.heappop(h)
return [[x, y] for _, x, y in h]
"""
tied(973, flatten(B973) + ".")
closest = body_fn("closest", "points, k", B973)


def brute973(points, k):
    """sort by distance"""
    return sorted(points, key=lambda p: p[0] ** 2 + p[1] ** 2)[:k]


# ================================================================================================================
# 215 Kth Largest Element in an Array
# ================================================================================================================
B215 = """
heap = []
for x in nums:
    heapq.heappush(heap, x)
    if len(heap) > k:
        heapq.heappop(heap)
return heap[0]
"""
tied(215, flatten(B215) + ".")
kth215 = body_fn("kth215", "nums, k", B215)


def brute215(nums, k):
    return sorted(nums, reverse=True)[k - 1]


# ================================================================================================================
# 621 Task Scheduler
# ================================================================================================================
B621 = """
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
"""
tied(621, flatten(B621) + ".")
schedule = body_fn("schedule", "tasks, n", B621)


def brute621(tasks, n):
    """breadth-first search over every schedule: state = (copies left per task, time each task becomes free);
    each time unit runs one available task or idles; the answer is the fewest units until nothing is left"""
    names = sorted(set(tasks))
    start = (tuple(tasks.count(t) for t in names), tuple(0 for _ in names))
    seen, q = {start}, deque([(start, 0)])
    while q:
        (left, free), t = q.popleft()
        if not any(left):
            return t
        nxt = []
        # every step lowers each cooldown by one; running task j sets its cooldown to n
        cool = tuple(max(0, f - 1) for f in free)
        nxt.append((left, cool))  # idle
        for j in range(len(names)):
            if left[j] and free[j] == 0:
                l2 = list(left)
                l2[j] -= 1
                f2 = list(cool)
                f2[j] = n
                nxt.append((tuple(l2), tuple(f2)))
        for s in nxt:
            if s not in seen:
                seen.add(s)
                q.append((s, t + 1))
    raise AssertionError("unreachable")


def formula621(tasks, n):
    cnt = Counter(tasks)
    m = max(cnt.values())
    top = sum(1 for c in cnt.values() if c == m)
    return max(len(tasks), (m - 1) * (n + 1) + top)


# ================================================================================================================
# 295 Find Median from Data Stream
# ================================================================================================================
I295 = """
self.lo, self.hi = [], []
"""
A295 = """
heapq.heappush(self.lo, -num)
heapq.heappush(self.hi, -heapq.heappop(self.lo))
if len(self.hi) > len(self.lo):
    heapq.heappush(self.lo, -heapq.heappop(self.hi))
"""
M295 = """
if len(self.lo) > len(self.hi):
    return -self.lo[0]
return (-self.lo[0] + self.hi[0]) / 2
"""
tied(295, "__init__: " + flatten(I295) + " (lo is a max-heap of negated numbers). addNum(num): " + flatten(A295) + ". findMedian(): " + flatten(M295) + ".")
MedianFinder = make_class("MedianFinder", [method("__init__", "", I295), method("addNum", "num", A295), method("findMedian", "", M295)])


class Brute295:
    """a plain list: sort it and read the middle"""

    def __init__(self):
        self.a = []

    def addNum(self, num):
        self.a.append(num)

    def findMedian(self):
        s = sorted(self.a)
        n = len(s)
        return s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2


# ================================================================================================================
# 23 Merge k Sorted Lists (real linked lists)
# ================================================================================================================
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next


B23 = """
h = [(l.val, i) for i, l in enumerate(lists) if l]
heapq.heapify(h)
tail = dummy = ListNode()
while h:
    v, i = heapq.heappop(h)
    tail.next = lists[i]
    tail = tail.next
    lists[i] = lists[i].next
    if lists[i]:
        heapq.heappush(h, (lists[i].val, i))
return dummy.next
"""
tied(23, flatten(B23) + ".")
merge = body_fn("merge", "lists", B23, {"ListNode": ListNode})


def build(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head


def nodes_of(head, limit=10**4):
    out, seen = [], set()
    while head is not None:
        if id(head) in seen or len(out) > limit:
            return None  # a cycle
        seen.add(id(head))
        out.append(head)
        head = head.next
    return out


# ================================================================================================================
# 347 Top K Frequent Elements (moved into the block; its hint is unchanged)
# ================================================================================================================
B347 = """
cnt = Counter(nums)
return [x for x, _ in cnt.most_common(k)]
"""
tied(347, flatten(B347) + " — or buckets for O(n).")
topk347 = body_fn("topk347", "nums, k", B347)


def brute347(nums, k):
    """sort the distinct values by count, biggest first"""
    vals = sorted(set(nums), key=lambda x: -nums.count(x))
    return vals[:k]


# ================================================================================================================
# LeetCode examples (expected outputs as on the problem pages; the brute forces must agree)
# ================================================================================================================
EX = 0


def run703(cls, k, nums, adds):
    o = cls(k, nums)
    return [o.add(v) for v in adds]


for k, nums, adds, want in ((3, [4, 5, 8, 2], [3, 5, 10, 9, 4], [4, 5, 5, 8, 8]), (4, [7, 7, 7, 7, 8, 3], [2, 10, 9, 9], [7, 7, 7, 8])):
    check(run703(KthLargest, k, nums, adds) == want == run703(Brute703, k, nums, adds), f"703 example k={k} {nums} -> {want}")
    EX += 1
for stones, want in (([2, 7, 4, 1, 8, 1], 1), ([1], 1)):
    check(last_stone(stones) == want == brute1046(stones), f"1046 example {stones} -> {want}")
    EX += 1
for pts, k, want in (([[1, 3], [-2, 2]], 1, [[-2, 2]]), ([[3, 3], [5, -1], [-2, 4]], 2, [[3, 3], [-2, 4]])):
    check(sorted(closest([p[:] for p in pts], k)) == sorted(want) == sorted(brute973(pts, k)), f"973 example {pts}, k={k} -> {want}")
    EX += 1
for nums, k, want in (([3, 2, 1, 5, 6, 4], 2, 5), ([3, 2, 3, 1, 2, 4, 5, 5, 6], 4, 4)):
    check(kth215(nums, k) == want == brute215(nums, k), f"215 example {nums}, k={k} -> {want}")
    EX += 1
for tasks, n, want in ((list("AAABBB"), 2, 8), (list("ACABDB"), 1, 6), (list("AAABBB"), 3, 10)):
    check(schedule(tasks, n) == want == brute621(tasks, n) == formula621(tasks, n), f"621 example {''.join(tasks)}, n={n} -> {want}")
    EX += 1
mf, bf = MedianFinder(), Brute295()
res, resb = [], []
for op, arg in (("add", 1), ("add", 2), ("med", None), ("add", 3), ("med", None)):
    if op == "add":
        mf.addNum(arg)
        bf.addNum(arg)
    else:
        res.append(mf.findMedian())
        resb.append(bf.findMedian())
check(res == [1.5, 2.0] == resb, "295 example: add 1, add 2 -> 1.5, add 3 -> 2.0")
EX += 1
check([n.val for n in nodes_of(merge([build(l) for l in [[1, 4, 5], [1, 3, 4], [2, 6]]]))] == [1, 1, 2, 3, 4, 4, 5, 6], "23 example 1 -> 1 1 2 3 4 4 5 6")
check(merge([]) is None and merge([None]) is None, "23 examples 2, 3 -> []")
EX += 3
for nums, k, want in (([1, 1, 1, 2, 2, 3], 2, [1, 2]), ([1], 1, [1])):
    check(sorted(topk347(nums, k)) == want == sorted(brute347(nums, k)), f"347 example {nums}, k={k} -> {want}")
    EX += 1

# ================================================================================================================
# random small inputs vs the brute forces
# ================================================================================================================
rng = random.Random(11)
counts = {}

n_add = 0
for _ in range(2000):
    k = rng.randint(1, 6)
    nums = [rng.randint(-6, 6) for _ in range(rng.randint(max(0, k - 1), 9))]  # LC: at least k numbers once asked
    a, b = KthLargest(k, nums), Brute703(k, nums)
    for _ in range(rng.randint(1, 8)):
        v = rng.randint(-6, 6)
        n_add += 1
        check(a.add(v) == b.add(v), f"703 random k={k} start {nums}")
counts[703] = f"2000 streams / {n_add} adds"

for _ in range(2000):
    st = [rng.randint(1, 10) for _ in range(rng.randint(1, 9))]
    check(last_stone(st) == brute1046(st), f"1046 random {st}")
counts[1046] = "2000 piles"

n973 = 0
for _ in range(3000):
    n = rng.randint(1, 8)
    pts = [[rng.randint(-5, 5), rng.randint(-5, 5)] for _ in range(n)]
    k = rng.randint(1, n)
    got = closest([p[:] for p in pts], k)
    d = sorted(x * x + y * y for x, y in pts)
    # LC guarantees a unique answer (up to order); with a tie at the k-th distance any of the tied points is fine,
    # so compare distance multisets, check the points come from the input, and compare exactly when unique
    check(len(got) == k and sorted(x * x + y * y for x, y in got) == d[:k] and all(got.count(p) <= pts.count(p) for p in got), f"973 random {pts}, k={k}")
    if k == n or d[k - 1] != d[k]:
        n973 += 1
        check(sorted(got) == sorted(brute973(pts, k)), f"973 random (unique answer) {pts}, k={k}")
counts[973] = f"3000 point sets ({n973} with a unique answer, compared exactly)"

for _ in range(3000):
    n = rng.randint(1, 9)
    nums = [rng.randint(-9, 9) for _ in range(n)]
    k = rng.randint(1, n)
    check(kth215(nums, k) == brute215(nums, k), f"215 random {nums}, k={k}")
counts[215] = "3000 arrays"

n621 = 0
for _ in range(1500):
    kinds = "ABCD"[: rng.randint(1, 4)]
    tasks = [rng.choice(kinds) for _ in range(rng.randint(1, 7))]
    n = rng.randint(0, 3)
    n621 += 1
    want = brute621(tasks, n)
    check(schedule(tasks, n) == want == formula621(tasks, n), f"621 random {''.join(tasks)}, n={n}: heap {schedule(tasks, n)}, BFS {want}")
counts[621] = f"{n621} task lists (BFS over every schedule)"

n295 = 0
for _ in range(2000):
    m, b = MedianFinder(), Brute295()
    for _ in range(rng.randint(1, 14)):
        if b.a and rng.random() < 0.4:
            n295 += 1
            check(m.findMedian() == b.findMedian(), f"295 random median after {b.a}")
        else:
            v = rng.randint(-10, 10)
            m.addNum(v)
            b.addNum(v)
    n295 += 1
    check(m.findMedian() == b.findMedian(), f"295 random final median {b.a}")
counts[295] = f"2000 operation sequences / {n295} medians"

for _ in range(2000):
    ls = [sorted(rng.randint(-5, 5) for _ in range(rng.randint(0, 5))) for _ in range(rng.randint(0, 5))]
    heads = [build(l) for l in ls]
    all_nodes = set()
    for hd in heads:
        all_nodes |= {id(x) for x in nodes_of(hd)}
    res = merge(list(heads))
    got_nodes = nodes_of(res)
    ok = got_nodes is not None
    check(ok, f"23 random: the merged list has no cycle {ls}")
    if ok:
        check([x.val for x in got_nodes] == sorted(v for l in ls for v in l), f"23 random {ls}")
        check({id(x) for x in got_nodes} == all_nodes, "23 random: every original node used exactly once")
counts[23] = "2000 groups of real linked lists"

n347 = 0
for _ in range(3000):
    nums = [rng.randint(1, 6) for _ in range(rng.randint(1, 12))]
    cnt = sorted(Counter(nums).values(), reverse=True)
    k = rng.randint(1, len(cnt))
    if k < len(cnt) and cnt[k - 1] == cnt[k]:
        continue  # LC 347 guarantees the answer is unique
    n347 += 1
    check(sorted(topk347(nums, k)) == sorted(brute347(nums, k)), f"347 random {nums}, k={k}")
check(n347 >= 1000, f"347: {n347} random inputs with a unique answer")
counts[347] = f"{n347} arrays with a unique answer"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
