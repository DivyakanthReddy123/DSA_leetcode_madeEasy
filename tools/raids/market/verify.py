"""verify.py — checks the SHIPPED site/data/raids/market.js, claim by claim.

    python -I tools/raids/market/verify.py          (exit code 1 on any failure)

What it does
  1. parses the .js file (strict JSON after `OPT_DATA.raids["market"] = `) and checks it against SCHEMA.md
  2. runs every rung `code` and the boss `final.code` (exec'd from the file) against brute force on
     hundreds of random small inputs
  3. recomputes every interactive check (tables, mcq, Parsons uniqueness incl. distractors)
  4. evaluates every arithmetic equation written in the prose and re-derives every numeric claim
  5. validates boss examples, final.tests (constraints, outputs, independent DP oracle, timing, size)
     and the rung-4 coding task (starter + tests)
"""
import contextlib
import heapq
import io
import itertools
import json
import math
import os
import random
import re
import sys
import time

sys.stdout.reconfigure(encoding="utf-8")
sys.set_int_max_str_digits(0)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
# optional argument: another copy of the file (used to prove the checks catch broken content)
JS_PATH = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, "site", "data", "raids", "market.js")
PREFIX = 'OPT_DATA.raids["market"] = '

FAILS = []
COUNTS = {}


def check(cond, msg):
    if not cond:
        FAILS.append(msg)
        print("  FAIL:", msg)
    return cond


def section(title):
    print("\n== " + title)


def words(s):
    return len(s.split())


# =============================================================================================
# 0. load the shipped file
# =============================================================================================
section("load " + os.path.relpath(JS_PATH, ROOT))
raw = open(JS_PATH, encoding="utf-8").read()
FILE_BYTES = len(raw.encode("utf-8"))
head = raw.split("\n")[:4]
check(head[0].startswith("/* BOSS RAID: Buy Low Sell High") and "tools/raids/market/verify.py" in head[0],
      "header comment")
check(head[1] == "window.OPT_DATA = window.OPT_DATA || {};", "line 2 of header")
check(head[2] == "OPT_DATA.raids = OPT_DATA.raids || {};", "line 3 of header")
check(raw.count(PREFIX) == 1, "exactly one assignment")
body = raw[raw.index(PREFIX) + len(PREFIX):].rstrip()
check(body.endswith(";"), "file ends with ';'")
RAID = json.loads(body[:-1])
print("  parsed OK, %d bytes" % FILE_BYTES)
check(FILE_BYTES <= 120 * 1024, "raid file must be <= 120 KB (is %d bytes)" % FILE_BYTES)

# =============================================================================================
# 1. schema
# =============================================================================================
section("schema")
TOPICS = {"recursion", "backtracking", "dp", "greedy", "trees", "foundations"}
R = RAID
check(set(R) == {"id", "order", "codename", "topic", "tagline", "boss", "rungs", "final"}, "top-level keys")
check(R["id"] == "market" and re.fullmatch(r"[a-z0-9-]+", R["id"]) is not None, "id")
check(R["order"] == 3, "order")
check(len(R["codename"]) <= 18 and R["codename"] == R["codename"].upper(), "codename <= 18, uppercase")
check(R["topic"] in TOPICS and R["topic"] == "greedy", "topic")
check(len(R["tagline"]) <= 90, "tagline <= 90 chars (%d)" % len(R["tagline"]))

B = R["boss"]
check(set(B) == {"title", "source", "ref", "url", "rating", "ratingNote", "tags", "story", "io",
                 "constraints", "examples", "wall", "pretest"}, "boss keys")
check(B["title"] == "Buy Low Sell High" and B["source"] == "Codeforces" and B["ref"] == "865D", "boss identity")
check(B["url"] == "https://codeforces.com/problemset/problem/865/D", "boss url")
check(B["rating"] == 2400 and isinstance(B["rating"], int), "boss rating")
check("2400" in B["ratingNote"] and "2026-11-17" in B["ratingNote"], "ratingNote says how/when")
check(words(B["story"]) <= 130, "story <= 130 words (%d)" % words(B["story"]))
check(words(B["io"]) <= 60, "io <= 60 words (%d)" % words(B["io"]))
check(words(B["wall"]) <= 70, "wall <= 70 words (%d)" % words(B["wall"]))
check(isinstance(B["constraints"], list) and all(isinstance(c, str) for c in B["constraints"]), "constraints")
check(len(B["examples"]) >= 1 and all(set(e) == {"input", "output", "why"} for e in B["examples"]), "examples")
P = B["pretest"]
check(set(P) == {"prompt", "options", "reveal"} and 2 <= len(P["options"]) <= 5, "pretest shape")

RUNGS = R["rungs"]
check(4 <= len(RUNGS) <= 6, "4-6 rungs")
check([r["id"] for r in RUNGS] == ["r%d" % i for i in range(1, len(RUNGS) + 1)], "rung ids r1..rN")
n_tasks = 0
for r in RUNGS:
    rid = r["id"]
    required = {"id", "title", "idea", "problem", "explain", "example", "code", "check", "hints", "xp"}
    check(required <= set(r) <= required | {"practice", "task"}, rid + " keys")
    check(len(r["title"]) <= 32, rid + " title <= 32 chars")
    check(words(r["problem"]) <= 90, rid + " problem <= 90 words (%d)" % words(r["problem"]))
    check(1 <= len(r["explain"]) <= 3, rid + " explain has 1-3 paragraphs")
    ew = sum(words(p) for p in r["explain"])
    check(ew <= 130, rid + " explain <= 130 words (%d)" % ew)
    check(set(r["example"]) == {"caption", "steps"} and 3 <= len(r["example"]["steps"]) <= 7, rid + " example")
    code_lines = r["code"].rstrip("\n").split("\n")
    check(len(code_lines) <= 25, rid + " code <= 25 lines (%d)" % len(code_lines))
    check(len(r["hints"]) == 3, rid + " exactly 3 hints")
    check(30 <= r["xp"] <= 60, rid + " xp 30-60")
    if r.get("practice") is not None:
        check(set(r["practice"]) == {"label", "url"} and r["practice"]["url"].startswith("https://leetcode.com/problems/"),
              rid + " practice shape")
    c = r["check"]
    base = {"type", "prompt", "explain"}
    extra = {"mcq": {"options", "answer"}, "number": {"answer"}, "table": {"rows", "cols", "cells", "answer"},
             "order": {"lines"}, "line": {"code", "accept"}}[c["type"]]
    optional = {"code"} | ({"distractors"} if c["type"] == "order" else set())
    check(base | extra <= set(c) <= base | extra | optional, rid + " check keys for type " + c["type"])
    check(words(c["explain"]) <= 70, rid + " check explain <= 70 words (%d)" % words(c["explain"]))
    if c["type"] == "mcq":
        check(2 <= len(c["options"]) <= 5 and 0 <= c["answer"] < len(c["options"]), rid + " mcq shape")
    if c["type"] == "table":
        nr, nc = len(c["rows"]), len(c["cols"])
        check(len(c["cells"]) == nr and all(len(x) == nc for x in c["cells"]), rid + " cells dims")
        check(len(c["answer"]) == nr and all(len(x) == nc for x in c["answer"]), rid + " answer dims")
        blanks = 0
        for i in range(nr):
            for j in range(nc):
                if c["cells"][i][j] is None:
                    blanks += 1
                    check(re.fullmatch(r"-?\d+", c["answer"][i][j]) is not None,
                          rid + " blank answers are plain integers (row %d col %d)" % (i, j))
                else:
                    check(c["cells"][i][j] == c["answer"][i][j], rid + " given cell == answer cell")
        check(blanks > 0, rid + " table has blanks")
    if r.get("task") is not None:
        n_tasks += 1
        t = r["task"]
        check(set(t) == {"prompt", "starter", "tests"} and all(set(x) == {"input", "output"} for x in t["tests"]),
              rid + " task shape")
check(n_tasks <= 2, "at most 2 tasks")

F = R["final"]
check(set(F) == {"assemble", "labels", "code", "complexity", "pitfalls", "tests", "xp"}, "final keys")
check(sum(words(p) for p in F["assemble"]) <= 120, "assemble <= 120 words (%d)" % sum(words(p) for p in F["assemble"]))
check(2 <= len(F["pitfalls"]) <= 4, "2-4 pitfalls")
check(len(F["tests"]) >= 12, ">= 12 tests")
check(all(set(t) == {"input", "output", "name"} for t in F["tests"]), "test shape")
rung_ids = {r["id"] for r in RUNGS}
fc_lines = F["code"].rstrip("\n").split("\n")
for lab in F["labels"]:
    check(set(lab) == {"rung", "lines", "note"} and lab["rung"] in rung_ids, "label shape")
    a, b = lab["lines"]
    check(1 <= a <= b <= len(fc_lines), "label lines inside final code")

# =============================================================================================
# 2. oracles (brute force), written independently of the shipped code
# =============================================================================================
def bf_one_trade(p):
    return max([0] + [p[j] - p[i] for i in range(len(p)) for j in range(i + 1, len(p))])


def bf_lc122(p):
    """every action sequence with at most one share held; per day: skip, buy, sell, or sell-then-buy"""
    best = 0
    n = len(p)

    def go(d, holding, money):
        nonlocal best
        if d == n:
            if not holding:
                best = max(best, money)
            return
        x = p[d]
        go(d + 1, holding, money)                        # skip
        if not holding:
            go(d + 1, True, money - x)                   # buy
        else:
            go(d + 1, False, money + x)                  # sell
            go(d + 1, True, money)                       # sell, then buy again the same day
    go(0, False, 0)
    return best


def bf_market(events, must):
    """every way to give each customer a distinct earlier offer (or skip the customer if allowed)"""
    n = len(events)
    used = [False] * n
    best = None

    def go(i, profit):
        nonlocal best
        if i == n:
            best = profit if best is None else max(best, profit)
            return
        kind, x = events[i]
        if kind == "buy":
            go(i + 1, profit)
            return
        if not must:
            go(i + 1, profit)
        for j in range(i):
            if events[j][0] == "buy" and not used[j]:
                used[j] = True
                go(i + 1, profit + x - events[j][1])
                used[j] = False
    go(0, 0)
    return best


def boss_plans(p):
    """yield (actions, money) for every legal plan: 'B' buy, 'S' sell, '.' sit out"""
    for acts in itertools.product(".BS", repeat=len(p)):
        held = money = 0
        ok = True
        for a, x in zip(acts, p):
            if a == "B":
                held += 1
                money -= x
            elif a == "S":
                if held == 0:
                    ok = False
                    break
                held -= 1
                money += x
        if ok and held == 0:
            yield "".join(acts), money


def bf_boss(p):
    return max(m for _, m in boss_plans(p))


def dp_boss(p):
    """exact DP over (day, shares held) — the honest O(N^2) solution"""
    dp = {0: 0}
    for x in p:
        nd = {}
        for k, v in dp.items():
            for nk, nv in ((k, v), (k + 1, v - x), (k - 1, v + x)):
                if nk >= 0 and (nk not in nd or nv > nd[nk]):
                    nd[nk] = nv
        dp = nd
    return dp[0]


try:
    import numpy as np
except ImportError:   # numpy is optional; the pure DP is just slower
    np = None


def dp_boss_fast(p):
    if np is None:
        return dp_boss(p)
    K = len(p) // 2 + 2                     # a legal plan never holds more than N/2 shares
    NEG = -(1 << 60)
    dp = np.full(K, NEG, dtype=np.int64)
    dp[0] = 0
    buy = np.empty_like(dp)
    sell = np.empty_like(dp)
    for x in p:
        buy[0] = NEG
        buy[1:] = dp[:-1] - x
        sell[-1] = NEG
        sell[:-1] = dp[1:] + x
        dp = np.maximum(np.maximum(dp, buy), sell)
        np.maximum(dp, NEG, out=dp)
    return int(dp[0])


def plain_greedy(p):          # pair with the cheapest open price, no undo ticket
    h, ans = [], 0
    for x in p:
        if h and h[0] < x:
            ans += x - heapq.heappop(h)
        else:
            heapq.heappush(h, x)
    return ans


def one_push(p):              # undo ticket, but today's price pushed only once
    h, ans = [], 0
    for x in p:
        if h and h[0] < x:
            ans += x - heapq.heappop(h)
        heapq.heappush(h, x)
    return ans


def rises(p):
    return sum(max(0, b - a) for a, b in zip(p, p[1:]))


def max_hold_le1(p):          # one move per day, at most one share held
    best = 0
    for acts, m in boss_plans(p):
        held, ok = 0, True
        for a in acts:
            held += (a == "B") - (a == "S")
            ok = ok and held <= 1
        if ok:
            best = max(best, m)
    return best


def plain_market(events):     # rung 4's tempting greedy (no ticket)
    h, profit = [], 0
    for kind, x in events:
        if kind == "buy":
            heapq.heappush(h, x)
        elif h and h[0] < x:
            profit += x - heapq.heappop(h)
    return profit


def load_fn(code, name):
    ns = {"__name__": "rung"}
    exec(compile(code, "<rung>", "exec"), ns)
    return ns[name]


def run_program(code, stdin_text):
    out = io.StringIO()
    old = sys.stdin
    sys.stdin = io.StringIO(stdin_text)
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "<program>", "exec"), {"__name__": "__main__"})
    finally:
        sys.stdin = old
    return out.getvalue()


def boss_input(p):
    return "%d\n%s\n" % (len(p), " ".join(map(str, p)))


def parse_events(text):
    items = re.findall(r"(buy|sell) (\d+)", text)
    return [(k, int(v)) for k, v in items]


rnd = random.Random(20261117)


def rand_prices(n, hi):
    return [rnd.randint(1, hi) for _ in range(n)]


def rand_events(n, hi, must):
    ev, bal = [], 0
    for _ in range(n):
        if (bal > 0 or not must) and rnd.random() < 0.45:
            ev.append(("sell", rnd.randint(1, hi)))
            bal -= 1
        else:
            ev.append(("buy", rnd.randint(1, hi)))
            bal += 1
    return ev


# sanity: the oracles agree with each other on small inputs
section("oracles agree with each other")
for _ in range(400):
    p = rand_prices(rnd.randint(1, 8), rnd.choice([3, 6, 12]))
    check(bf_boss(p) == dp_boss(p) == dp_boss_fast(p), "bf_boss == dp_boss == dp_boss_fast on %s" % p)
print("  exhaustive 3^N search, dict DP and numpy DP agree on 400 random price lists")

# =============================================================================================
# 3. rung code vs brute force
# =============================================================================================
section("rung code vs brute force")
r1, r2, r3, r4 = RUNGS
f1 = load_fn(r1["code"], "max_profit")
f2 = load_fn(r2["code"], "max_profit")
f3 = load_fn(r3["code"], "contract_profit")
f4 = load_fn(r4["code"], "market_profit")

N_RAND = 600
for _ in range(N_RAND):
    p = rand_prices(rnd.randint(1, 10), rnd.choice([5, 10, 30]))
    check(f1(p) == bf_one_trade(p), "r1 code on %s" % p)
COUNTS["r1"] = N_RAND
for _ in range(N_RAND):
    p = rand_prices(rnd.randint(1, 10), rnd.choice([5, 10, 30]))
    check(f2(p) == bf_lc122(p), "r2 code on %s" % p)
COUNTS["r2"] = N_RAND
for _ in range(N_RAND):
    ev = rand_events(rnd.randint(1, 9), rnd.choice([5, 12, 30]), must=True)
    check(f3(ev) == bf_market(ev, must=True), "r3 code on %s" % ev)
COUNTS["r3"] = N_RAND
plain_fails = 0
for _ in range(N_RAND):
    ev = rand_events(rnd.randint(1, 9), rnd.choice([5, 12, 30]), must=False)
    best = bf_market(ev, must=False)
    check(f4(ev) == best, "r4 code on %s" % ev)
    plain_fails += plain_market(ev) != best
COUNTS["r4"] = N_RAND
check(plain_fails > 0, "rung 4's plain greedy must fail somewhere")
print("  r1..r4: %d random inputs each, all equal to brute force (plain greedy wrong on %d of r4's)"
      % (N_RAND, plain_fails))

# =============================================================================================
# 4. boss final.code vs brute force + DP, and a legal plan behind every answer
# =============================================================================================
section("boss final.code vs brute force")
FINAL = F["code"]
n_small = n_mid = 0
for _ in range(700):
    p = rand_prices(rnd.randint(2, 9), rnd.choice([3, 8, 20, 10 ** 6]))
    check(run_program(FINAL, boss_input(p)) == "%d\n" % bf_boss(p), "final.code vs exhaustive on %s" % p)
    n_small += 1
for _ in range(300):
    p = rand_prices(rnd.randint(10, 80), rnd.choice([5, 50, 10 ** 6]))
    check(run_program(FINAL, boss_input(p)) == "%d\n" % dp_boss(p), "final.code vs DP on %s" % p)
    n_mid += 1
COUNTS["boss"] = n_small + n_mid
print("  %d random inputs vs exhaustive search (N 2..9), %d vs the (day, shares) DP (N 10..80): all equal"
      % (n_small, n_mid))


def greedy_plan(p):
    """same greedy, but tracks which day owns each heap item and rebuilds every day's real move"""
    heap, profit, seq = [], 0, 0
    sold = [False] * len(p)
    pops = [0] * len(p)
    sizes = []
    for d, x in enumerate(p):
        if heap and heap[0][0] < x:
            v, _, owner = heapq.heappop(heap)
            pops[owner] += 1
            profit += x - v
            sold[d] = True
            heapq.heappush(heap, (x, seq, d)); seq += 1
        heapq.heappush(heap, (x, seq, d)); seq += 1
        sizes.append(len(heap))
    # a sold day: 0 pops -> sell, 1 pop -> its sale was undone (sit out), 2 pops -> buy
    # an unsold day: 0 pops -> sit out, 1 pop -> buy
    roles = []
    for d in range(len(p)):
        net = (1 if sold[d] else 0) - pops[d]
        roles.append({1: "S", 0: ".", -1: "B"}[net])
    return profit, "".join(roles), sizes


for _ in range(400):
    p = rand_prices(rnd.randint(2, 40), rnd.choice([5, 30, 10 ** 6]))
    profit, roles, sizes = greedy_plan(p)
    held = money = 0
    legal = True
    for a, x in zip(roles, p):
        held += (a == "B") - (a == "S")
        money += x if a == "S" else (-x if a == "B" else 0)
        legal = legal and held >= 0
    check(legal and held == 0 and money == profit, "greedy answer is a real one-move-per-day plan on %s" % p)
    check(str(profit) + "\n" == run_program(FINAL, boss_input(p)), "plan tracker == shipped code on %s" % p)
    check(sizes == list(range(1, len(p) + 1)), "heap grows by exactly one item per day on %s" % p)
print("  400 inputs: every answer rebuilt as a legal plan (one move per day, never short, ends at 0)")
print("  heap size after day d is exactly d (complexity claim)")

# final.assemble: "every boss day is two rung-4 events at the same price p: a customer, then an offer"
check("first a customer (`sell p`), then an offer (`buy p`)" in F["assemble"][0], "assemble states the reduction")
for _ in range(500):
    p = rand_prices(rnd.randint(2, 40), rnd.choice([5, 30, 10 ** 6]))
    expanded = [e for x in p for e in (("sell", x), ("buy", x))]
    check(f4(expanded) == int(run_program(FINAL, boss_input(p))), "boss == rung 4 code on sell p, buy p per day: %s" % p)
print("  500 inputs: boss answer == rung 4's market_profit on (sell p, buy p) for every day (assemble claim)")

# =============================================================================================
# 5. checks recomputed from the shipped file
# =============================================================================================
section("checks")
# r1 table
c = r1["check"]
lst = [int(x) for x in re.search(r"\[([\d, ]+)\]", c["prompt"]).group(1).split(",")]
check([row[0] for row in c["answer"]] == [str(x) for x in lst], "r1 table price column == prompt list")
low, best = None, 0
for i, x in enumerate(lst):
    if low is None:
        exp = [str(x), "—", "0"]
        low = x
    else:
        best = max(best, x - low)
        exp = [str(x), str(low), str(best)]
        low = min(low, x)
    check(c["answer"][i] == exp, "r1 table row %d: %s vs %s" % (i + 1, c["answer"][i], exp))
check(best == f1(lst) == bf_one_trade(lst), "r1 table final best == code == brute")
check("6, 6, 2, 2" in c["explain"] and [row[1] for row in c["answer"][1:]] == ["6", "6", "2", "2"],
      "r1 explain 'reads 6, 6, 2, 2'")
print("  r1 table recomputed (%s -> best %d)" % (lst, best))

# r2 mcq: prices 3, 7, 12; you hold the share bought at 3 and sold at 7
c = r2["check"]
check("3, 7, 12" in c["prompt"], "r2 prompt prices")
base = 7 - 3
effects = {                       # option text -> (extra profit, legal under rung-2 rules?)
    "Buy back at 7, sell at 12": (12 - 7, True),
    "Buy at 3 again, sell at 12": (12 - 3, False),          # needs a 2nd share held from day 1
    "Buy at 12, sell at 12": (0, True),
    "None — a sale is final": (0, True),
}
check(set(c["options"]) == set(effects), "r2 options are the known ones")
good = [i for i, o in enumerate(c["options"]) if effects[o][1] and base + effects[o][0] == 12 - 3]
check(good == [c["answer"]], "r2 mcq: exactly the keyed option reaches 12 - 3 legally")
check(bf_lc122([3, 7, 12]) == 9 == f2([3, 7, 12]), "r2: best on 3, 7, 12 under rung-2 rules is 9")
print("  r2 mcq: only '%s' turns 7 - 3 into 12 - 3" % c["options"][c["answer"]])

# r3 Parsons: the intended program is right, every impostor breaks it, and no other arrangement works
c = r3["check"]
frame = c["code"]
check(frame.count("# <- your loop goes here") == 1, "r3 frame placeholder")


def r3_program(lines):
    return frame.replace("    # <- your loop goes here", "\n".join(lines))


tests3 = [rand_events(rnd.randint(1, 8), 12, must=True) for _ in range(60)]
tests3 += [[("buy", 5), ("buy", 2), ("sell", 6)], [("buy", 3), ("buy", 1), ("sell", 4), ("sell", 4)]]
want3 = [bf_market(ev, True) for ev in tests3]


def passes3(lines):
    try:
        fn = load_fn(r3_program(lines), "contract_profit")
        return all(fn(list(ev)) == w for ev, w in zip(tests3, want3))
    except Exception:
        return False


check(passes3(c["lines"]), "r3 Parsons: intended order is correct")
for d in c["distractors"]:
    indent = len(d) - len(d.lstrip())
    for k, line in enumerate(c["lines"]):
        if len(line) - len(line.lstrip()) == indent:
            alt = c["lines"][:k] + [d] + c["lines"][k + 1:]
            check(not passes3(alt), "r3 impostor really breaks the loop: %r (in place of %r)" % (d.strip(), line.strip()))
pool = c["lines"] + c["distractors"]
winners = []
for size in (4, 5, 6):
    for perm in itertools.permutations(range(len(pool)), size):
        lines = [pool[i] for i in perm]
        try:
            compile(r3_program(lines), "<p>", "exec")
        except SyntaxError:
            continue
        if passes3(lines):
            winners.append(lines)
check(winners == [c["lines"]], "r3 Parsons: the intended order is the ONLY arrangement that works (%d found)" % len(winners))
print("  r3 Parsons: intended order passes; each impostor fails; 0 other arrangements of 4-6 lines pass")
check(f3([("buy", 5), ("buy", 2), ("buy", 8), ("sell", 6), ("buy", 3), ("sell", 1), ("sell", 9)]) == 6
      == bf_market([("buy", 5), ("buy", 2), ("buy", 8), ("sell", 6), ("buy", 3), ("sell", 1), ("sell", 9)], True),
      "r3 worked example ends at 6")
check(parse_events(r3["example"]["caption"]) == [("buy", 5), ("buy", 2), ("buy", 8), ("sell", 6), ("buy", 3),
                                                  ("sell", 1), ("sell", 9)], "r3 example caption events")

# r4 table
c = r4["check"]
events = [parse_events(row)[0] for row in c["rows"]]
check(parse_events(c["prompt"]) == events, "r4 prompt events == table rows")
heap, profit = [], 0
for i, (kind, x) in enumerate(events):
    popped = "—"
    if kind == "buy":
        heapq.heappush(heap, x)
    elif heap and heap[0] < x:
        v = heapq.heappop(heap)
        popped = str(v)
        profit += x - v
        heapq.heappush(heap, x)
    exp = [popped, str(heap[0]), str(profit)]
    check(c["answer"][i] == exp, "r4 table row %d: %s vs %s" % (i + 1, c["answer"][i], exp))
    check(f4(events[:i + 1]) == profit, "r4 table profit == shipped code on prefix %d" % (i + 1))
check(profit == bf_market(events, False) == (6 - 1) + (5 - 4), "r4 table final == brute == plan 1->6, 4->5")
check(6 - 3 == 3 and 6 - 4 == 2 and c["answer"][3][0] == "3", "r4 explain: ticket 3 popped, 3 beats 2")
print("  r4 table recomputed (%s -> %d)" % (", ".join("%s %d" % e for e in events), profit))

# =============================================================================================
# 6. every arithmetic equation in the prose, and the other numeric claims
# =============================================================================================
section("equations and numeric claims in the text")


def all_strings(obj, path="raid"):
    if isinstance(obj, str):
        yield path, obj
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from all_strings(v, "%s[%d]" % (path, i))
    elif isinstance(obj, dict):
        for k, v in obj.items():
            if k in ("code", "starter", "tests", "lines", "distractors", "input", "output"):
                continue
            yield from all_strings(v, path + "." + k)


# a run of digits / parentheses / + − = / spaces containing '=', optionally starting with a unary minus
EQ = re.compile(r"(?<![\w.·])(?:[−\-](?=[0-9(]))?[0-9(][0-9()+\-−\s]*(?:\s*=[0-9()+\-−\s]*[0-9()])+")
EQUATIONS = []
for path, s in all_strings(RAID):
    for m in EQ.finditer(s):
        expr = m.group(0)
        sides = [x.strip() for x in expr.split("=")]
        if any(not x for x in sides) or not re.search(r"\d\s*[+\-−]\s*[\d(]", expr):
            continue
        try:
            vals = [eval(x.replace("−", "-"), {"__builtins__": {}}) for x in sides]
        except Exception:
            check(False, "cannot evaluate equation %r in %s" % (expr, path))
            continue
        check(len(set(vals)) == 1, "equation %r in %s" % (expr, path))
        EQUATIONS.append((path, expr.strip()))
for path, expr in EQUATIONS:
    print("    %-34s %s" % (path.replace("raid.", ""), expr))
print("  %d arithmetic equations evaluated, all true" % len(EQUATIONS))
check(len(EQUATIONS) >= 15, "the equation scanner found the equations (%d)" % len(EQUATIONS))
check(("rungs[1].check.explain", "(7 − 3) + (12 − 7) = 9 = 12 − 3") in [(p.replace("raid.", ""), e) for p, e in EQUATIONS],
      "chained equations are read in full")
# the scanner must not have clipped a leading minus sign off any equation
for path, expr in EQUATIONS:
    s = dict(all_strings(RAID))[path]
    k = s.index(expr)
    check(k == 0 or s[k - 1] not in "−-", "equation %r in %s starts at its sign" % (expr, path))

trap = [("buy", 1), ("sell", 2), ("sell", 10)]        # rung 4's trap, used below

# the symbolic identity behind the undo ticket
for _ in range(1000):
    x, y, z = rnd.randint(-50, 50), rnd.randint(-50, 50), rnd.randint(-50, 50)
    check((y - x) + (z - y) == z - x, "identity (y - x) + (z - y) = z - x")
check("(y − x) + (z − y) = z − x" in r4["explain"][1], "r4 states the identity")

# r1 problem + worked example: every `low = ..` / `best = ..` state claimed in the steps
check("`[4, 2, 9, 1, 5]` gives 7" in r1["problem"] and bf_one_trade([4, 2, 9, 1, 5]) == 7 == f1([4, 2, 9, 1, 5]),
      "r1 problem example")
check("Answer 7" in r1["example"]["steps"][-1], "r1 example answer")
ex_prices = [int(v) for v in re.search(r"\[([\d, ]+)\]", r1["example"]["caption"]).group(1).split(",")]
check(ex_prices == [4, 2, 9, 1, 5], "r1 example caption")
low, best = None, 0
for p_, step in zip(ex_prices, r1["example"]["steps"]):
    if low is None:
        low = p_
    else:
        best = max(best, p_ - low)
        low = min(low, p_)
    check(step.startswith("Price %d:" % p_), "r1 step is about price %d" % p_)
    for v in re.findall(r"`low = (\d+)`", step):
        check(int(v) == low, "r1 step claims low = %s (is %d)" % (v, low))
    for v in re.findall(r"`best = (\d+)`", step):
        check(int(v) == best, "r1 step claims best = %s (is %d)" % (v, best))
check(len(r1["example"]["steps"]) == len(ex_prices), "one r1 step per price")

# r3 worked example: heap contents, the printed heap list, popped prices, running profit
ev3 = parse_events(r3["example"]["caption"])
h, profit, states = [], 0, []
for kind, x in ev3:
    popped = None
    if kind == "buy":
        heapq.heappush(h, x)
    else:
        popped = heapq.heappop(h)
        profit += x - popped
    states.append({"list": list(h), "sorted": sorted(h), "popped": popped, "profit": profit})
s3 = r3["example"]["steps"]
step_event = [2, 3, 4, 5, 6]          # the last event each step describes
check(len(s3) == len(step_event), "r3 step count")
for step, e in zip(s3, step_event):
    st = states[e]
    for grp in re.findall(r"(?:holds|Heap:) ((?:\d+, )*\d+)", step):
        check([int(v) for v in grp.split(", ")] == st["sorted"], "r3 step heap contents %s vs %s" % (grp, st["sorted"]))
    for grp in re.findall(r"`\[((?:\d+, )*\d+)\]`", step):
        check([int(v) for v in grp.split(", ")] == st["list"], "r3 step printed list %s vs %s" % (grp, st["list"]))
    for v in re.findall(r"[Pp]op(?: the cheapest,)? (\d+)", step):
        check(int(v) == st["popped"], "r3 step pops %s (is %s)" % (v, st["popped"]))
    for v in re.findall(r"= (-?\d+)\.", step):
        check(int(v) == st["profit"], "r3 step profit %s (is %d)" % (v, st["profit"]))
check("`h[0]` is 2" in s3[0] and states[2]["list"][0] == 2, "r3 step 1 h[0]")
check("8 is never bought" in s3[4] and states[-1]["sorted"] == [8], "r3: offer 8 left over")

# r4 worked example: the plain greedy, then the ticket version
s4 = r4["example"]["steps"]
h, profit, trail = [], 0, []
for kind, x in trap:                                   # plain greedy
    if kind == "buy":
        heapq.heappush(h, x)
    elif h and h[0] < x:
        profit += x - heapq.heappop(h)
    trail.append((list(h), profit))
check(trail[0] == ([1], 0) and "heap [1]" in s4[0], "r4 plain: heap [1] after buy 1")
check(trail[1] == ([], 1) and "Profit 1. Heap empty." in s4[0], "r4 plain: profit 1, heap empty after sell 2")
check(trail[2] == ([], 1) and "Final profit 1." in s4[1], "r4 plain: final profit 1")
h, profit, trail = [], 0, []
for kind, x in trap:                                   # with undo tickets
    popped = None
    if kind == "buy":
        heapq.heappush(h, x)
    elif h and h[0] < x:
        popped = heapq.heappop(h)
        profit += x - popped
        heapq.heappush(h, x)
    trail.append((list(h), profit, popped))
check(trail[1] == ([2], 1, 1) and "Heap [2]." in s4[2], "r4 ticket: heap [2] after sell 2")
check(trail[2] == ([10], 9, 2) and "Pop it: profit 1 + (10 − 2) = 9" in s4[3] and "new ticket 10" in s4[3],
      "r4 ticket: pops ticket 2, profit 9, ticket 10 on the heap")
# r2 problem + example
check("`[2, 5, 9, 4, 6]` gives 9" in r2["problem"] and bf_lc122([2, 5, 9, 4, 6]) == 9 == f2([2, 5, 9, 4, 6]),
      "r2 problem example")
check(9 - 2 == 7 and 6 - 4 == 2, "r2 'ride 2 -> 9 for 7, 4 -> 6 for 2'")
# r4 problem + example: the trap and the fix
check(parse_events(r4["problem"]) == trap and plain_market(trap) == 1 and bf_market(trap, False) == 9 == f4(trap),
      "r4 trap: plain greedy 1, best 9")
check(parse_events(r4["example"]["caption"]) == trap, "r4 example caption")
# boss examples
for ex in B["examples"]:
    nums = list(map(int, ex["input"].split()))
    p = nums[1:]
    check(nums[0] == len(p), "example N matches")
    check(ex["output"] == "%d\n" % bf_boss(p) == run_program(FINAL, ex["input"]), "boss example %s" % p)
ex1, ex2, ex3 = [list(map(int, e["input"].split()))[1:] for e in B["examples"]]
check([a for a, m in boss_plans(ex1) if m == bf_boss(ex1)] == ["BBSS."], "example 1 best plan is unique: BBSS.")
check(rises(ex1) < bf_boss(ex1), "example 1 beats the one-share answer")
plans2 = list(boss_plans(ex2))
best2 = max(m for _, m in plans2)
check([a for a, m in plans2 if m == best2] == [".B.BSS"], "example 2 best plan is unique: buy 1, 2; sell 8, 6")
best_sell3 = max(m for a, m in plans2 if a[2] == "S")
check("only reaches %d" % best_sell3 in B["examples"][1]["why"] and best_sell3 < best2,
      "example 2: best plan that sells on day 3 reaches %d" % best_sell3)
check(all(b <= a for a, b in zip(ex3, ex3[1:])) and bf_boss(ex3) == 0, "example 3 falls -> 0")
# pretest
pt = [1, 2, 10, 10]
check("1, 2, 10, 10" in P["prompt"] and "17" in P["options"], "pretest prices/options")
check(bf_boss(pt) == 17 == -1 - 2 + 10 + 10, "pretest answer 17")
check(plain_greedy(pt) == 1 and bf_one_trade(pt) == 9 and 2 * (10 - 1) == 18, "pretest distractors 1, 9, 18")
check("18 would need two buys on day 1" in P["reveal"], "pretest 18 explanation present")
# the wall
check("1.2·10¹⁹" in B["wall"] and round(3 ** 40 / 1e19, 1) == 1.2, "3^40 ~ 1.2e19")
check("143,137 digits" in B["wall"] and len(str(3 ** 300000)) == 143137, "3^300000 has 143,137 digits")
check("N²/4 ≈ 2.25·10¹⁰" in B["wall"] and 300000 ** 2 // 4 == 22_500_000_000, "N^2/4 = 2.25e10")
check(sum(min(d, 300000 - d) for d in range(300001)) == 22_500_000_000, "pruned DP state count is N^2/4")
check("over half an hour" in B["wall"] and 22_500_000_000 / 1e7 > 30 * 60, "2.25e10 steps at 1e7/s > 30 min")
# pitfalls
pf = " ".join(F["pitfalls"])
check("`1 2 10` it prints 1 instead of 9" in pf and plain_greedy([1, 2, 10]) == 1 and bf_boss([1, 2, 10]) == 9,
      "pitfall: plain greedy on 1 2 10")
check("`1 4 10 10` you get 9 instead of 15" in pf and one_push([1, 4, 10, 10]) == 9 and bf_boss([1, 4, 10, 10]) == 15,
      "pitfall: one push on 1 4 10 10")
check("`1 2 3 4 5 6` it gives 5" in pf and rises([1, 2, 3, 4, 5, 6]) == 5 and bf_boss([1, 2, 3, 4, 5, 6]) == 9,
      "pitfall: sum of rises on 1..6")
check("4.5·10¹⁰" in pf and abs(300000 * 299999 / 2 - 4.5e10) / 4.5e10 < 0.001, "pitfall: N(N-1)/2 ~ 4.5e10")
# assemble: "The whole loop is five lines."
loop_start = next(i for i, l in enumerate(fc_lines) if l.strip().startswith("for p in"))
loop_end = loop_start + 1
while loop_end < len(fc_lines) and fc_lines[loop_end].startswith("        "):
    loop_end += 1
check("five lines" in " ".join(F["assemble"]) and loop_end - loop_start == 5, "the boss loop is five lines")
# labels point at the right code
want = {"r3": ["heap = []"], "r1": ["if heap and heap[0] < p", "profit += p - heapq.heappop(heap)"],
        "r4": ["heapq.heappush(heap, p)           # undo ticket"], "r2": ["# today as an offer"]}
for lab in F["labels"]:
    a, b = lab["lines"]
    chunk = "\n".join(fc_lines[a - 1:b])
    check(all(w in chunk for w in want[lab["rung"]]), "label %s points at %s" % (lab["rung"], want[lab["rung"]]))
# rung 4 hint 3 matches the code
check("heapq.heappush(heap, price)" in r4["hints"][2] and "heapq.heappush(heap, price)       # undo ticket" in r4["code"],
      "r4 hint 3 matches r4 code")
print("  examples, pretest, wall, pitfalls, labels and loop length re-derived")

# =============================================================================================
# 7. final.tests
# =============================================================================================
section("final.tests (in-browser judge)")
tests = F["tests"]
check(len(tests) >= 12, ">= 12 tests")
total_bytes = sum(len(t["input"]) + len(t["output"]) for t in tests)
worst = 0.0
for i, t in enumerate(tests):
    toks = t["input"].split()
    n = int(toks[0])
    p = list(map(int, toks[1:]))
    check(t["input"] == boss_input(p), "test %d is formatted 'N\\np1 .. pN\\n'" % (i + 1))
    check(len(p) == n and 2 <= n <= 3 * 10 ** 5 and all(1 <= x <= 10 ** 6 for x in p),
          "test %d within official constraints" % (i + 1))
    t0 = time.perf_counter()
    got = run_program(FINAL, t["input"])
    worst = max(worst, time.perf_counter() - t0)
    check(got == t["output"], "test %d (%s): shipped output == final.code" % (i + 1, t["name"]))
    ans = int(t["output"])
    if n <= 10:
        check(ans == bf_boss(p), "test %d == exhaustive search" % (i + 1))
    check(ans == dp_boss_fast(p), "test %d == (day, shares) DP" % (i + 1))
    name = t["name"]
    if "not LC 122" in name:
        check(rises(p) < ans, "test %d really breaks the sum-of-rises idea" % (i + 1))
    if "sell-too-early" in name:
        check(plain_greedy(p) < ans, "test %d really breaks the plain greedy" % (i + 1))
    if "two shares" in name:
        check(max_hold_le1(p) < ans and one_push(p) < ans, "test %d needs 2 shares and the 2nd push" % (i + 1))
    if "2^31" in name:
        check(ans > 2 ** 31 - 1, "test %d answer above 2^31" % (i + 1))
    if name in ("mountain", "valley"):
        check(plain_greedy(p) < ans and one_push(p) < ans and rises(p) < ans,
              "test %d breaks all three wrong approaches" % (i + 1))
    print("  %2d. %-32s N=%-6d answer=%s" % (i + 1, name, n, ans))
check(worst < 1.0, "biggest test runs in < 1 s in CPython (%.3f s)" % worst)
print("  all %d tests valid; slowest %.3f s in CPython; tests use %d bytes" % (len(tests), worst, total_bytes))
first = [t["name"] for t in tests[:5]]
check(first[0].startswith("two days") and first[1].startswith("two days"), "edge cases first")

# =============================================================================================
# 8. rung 4 coding task
# =============================================================================================
section("rung 4 coding task")
task = r4["task"]
check(len(task["tests"]) <= 8, "task tests stay tiny")
starter = task["starter"]
marker = '        # your code: "buy" = an offer you may take, "sell" = an optional customer'
check(starter.count(marker) == 1, "starter has the placeholder line")
solution = starter.replace(marker, "\n".join([
    '        if kind == "buy":',
    "            heapq.heappush(heap, price)",
    "        elif heap and heap[0] < price:",
    "            profit += price - heapq.heappop(heap)",
    "            heapq.heappush(heap, price)",
]))
for t in task["tests"]:
    ev = parse_events(t["input"])
    check(int(t["input"].split()[0]) == len(ev), "task test N matches")
    check(t["output"] == "%d\n" % f4(ev) == "%d\n" % bf_market(ev, False), "task test %s" % ev)
    check(run_program(starter, t["input"]) == "0\n", "starter runs as-is and prints 0")
    check(run_program(solution, t["input"]) == t["output"], "starter + the rung-4 loop solves %s" % ev)
for _ in range(200):
    ev = rand_events(rnd.randint(1, 9), 15, must=False)
    inp = "%d\n%s\n" % (len(ev), "\n".join("%s %d" % e for e in ev))
    check(run_program(solution, inp) == "%d\n" % bf_market(ev, False), "completed starter on %s" % ev)
print("  %d task tests correct; starter runs; starter + loop passes them and 200 random markets"
      % len(task["tests"]))

# =============================================================================================
section("summary")
print("  random tests: r1 %d, r2 %d, r3 %d, r4 %d, boss %d (+400 plan rebuilds)"
      % (COUNTS["r1"], COUNTS["r2"], COUNTS["r3"], COUNTS["r4"], COUNTS["boss"]))
print("  file size: %d bytes (limit %d)" % (FILE_BYTES, 120 * 1024))
if FAILS:
    print("\nFAILED: %d problem(s)" % len(FAILS))
    sys.exit(1)
print("\nALL CHECKS PASSED")
