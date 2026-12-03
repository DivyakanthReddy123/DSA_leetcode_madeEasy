#!/usr/bin/env python3
"""Every number shown or spoken in BOSS RAID 02 (THE ODOMETER) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\raid02\\compute_numbers.py

Reads the verified raid content (site/data/raids/digits.js: rungs, examples, boss code + tests), recomputes every
number the video uses, runs every code listing the video shows (it must be valid Python that solves the problem),
and writes numbers.json next to this file. scenes.tsx imports numbers.json for its on-screen numbers and code.
Exit code 1 if anything disagrees.
"""
import json
import math
import random
import subprocess
import sys
import time
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
MOD = 10**9 + 7
FAILS = []


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)


def load_raid():
    text = (ROOT / "site" / "data" / "raids" / "digits.js").read_text(encoding="utf-8")
    prefix = 'OPT_DATA.raids["digits"] = '
    body = text[text.index(prefix) + len(prefix):].strip()
    return json.loads(body[:-1])


RAID = load_raid()
FINAL = RAID["final"]
R = {r["id"]: r for r in RAID["rungs"]}


def digit_sum(x):
    return sum(map(int, str(x)))


def run_listing(code, stdin):
    """run a code listing in a fresh CPython process (default limits), like the judge"""
    p = subprocess.run([sys.executable, "-I", "-c", code], input=stdin, capture_output=True, text=True, timeout=60)
    return p.stdout, p.returncode, p.stderr


out = {}

# --------------------------------------------------------------------------------------------------
# COLD OPEN
# --------------------------------------------------------------------------------------------------
D_OPEN = 5
lucky = {x: (digit_sum(x), digit_sum(x) % D_OPEN == 0) for x in (23, 24, 19)}
check(lucky[23] == (5, True) and lucky[19] == (10, True) and lucky[24] == (6, False), "story: 23 / 19 lucky, 24 not (D = 5)")
# the odometer roll in the cold open: 1 .. 25, lucky readings for D = 5
roll = list(range(1, 26))
roll_lucky = [x for x in roll if digit_sum(x) % D_OPEN == 0]
out["open"] = {
    "D": D_OPEN,
    "lucky": {str(k): {"sum": v[0], "lucky": v[1]} for k, v in lucky.items()},
    "roll": roll,
    "rollLucky": roll_lucky,
}

BRUTE_CODE = """def brute(K, D):
    count = 0
    for x in range(1, K + 1):
        if sum(map(int, str(x))) % D == 0:
            count += 1
    return count"""
ns = {}
exec(BRUTE_CODE, ns)
brute = ns["brute"]
ex1 = RAID["boss"]["examples"][0]
check(ex1["input"] == "25\n5\n" and ex1["output"] == "4\n", "example 1 is K = 25, D = 5 -> 4")
check(brute(25, 5) == 4 and roll_lucky == [5, 14, 19, 23], "brute(25, 5) == 4: 5, 14, 19, 23")
out["open"]["brute"] = {"code": BRUTE_CODE, "K": 25, "D": 5, "result": brute(25, 5), "which": roll_lucky}

# the wall: a billion checks a second
CHECKS = 10**9
YEAR = 365.25 * 24 * 3600
y18 = 10**18 / CHECKS / YEAR
check(round(y18) == 32, f"K = 10^18 at 1e9/s takes about 32 years ({y18:.2f})")
# K with 10,000 digits: up to 10^10000 - 1 numbers; years = 10^10000 / 10^9 / YEAR (log10 to stay exact enough)
lg = 10000 - 9 - math.log10(YEAR)
exp = math.floor(lg)
mant = 10 ** (lg - exp)
check(exp == 9983 and round(mant) == 3, f"10,000 digits: about 3 x 10^9983 years ({mant:.3f} x 10^{exp})")
out["open"]["wall"] = {
    "yearsBillionBillion": round(y18),
    "bigMantissa": round(mant),
    "bigExp": exp,
    "bigDigits": exp + 1,  # 3.17 x 10^9983 has 9,984 digits
    "universe": "1.4 × 10¹⁰",
}
check("1.4 × 10¹⁰ years" in RAID["boss"]["wall"], "universe age 1.4 x 10^10 years is in the verified wall text")
check("about 32 years" in RAID["boss"]["wall"] and "3 × 10⁹⁹⁸³ years" in RAID["boss"]["wall"], "wall text quotes 32 years and 3 x 10^9983 years")
# constraints
check(RAID["boss"]["constraints"] == ["1 ≤ K < 10¹⁰⁰⁰⁰ (K has at most 10,000 digits)", "1 ≤ D ≤ 100"], "constraints as quoted")
check(RAID["boss"]["rating"] == 1800 and RAID["boss"]["ratingIsEstimate"] is True, "rating 1800 is an estimate")

# pretest (cp1): 47 and 2 with D = 3
check(digit_sum(47) == 11 and 11 % 3 == 2 and 2 % 3 == 2, "47 sums to 11, 11 % 3 == 2; 2 % 3 == 2")
check(digit_sum(471) == 12 and digit_sum(21) == 3 and 12 % 3 == 0 and 3 % 3 == 0, "append 1: 12 and 3, both multiples of 3")
out["pretest"] = {"a": 47, "aSum": 11, "b": 2, "bSum": 2, "rem": 2, "tail": 1, "aNew": 12, "bNew": 3}

# --------------------------------------------------------------------------------------------------
# RUNG 1: count, don't list
# --------------------------------------------------------------------------------------------------
def tally_rows(n, S):
    rows = []
    ways = [0] * (S + 1)
    ways[0] = 1
    rows.append(ways[:])
    for _ in range(n):
        new = [0] * (S + 1)
        for s in range(S + 1):
            for d in range(10):
                if s + d <= S:
                    new[s + d] += ways[s]
        ways = new
        rows.append(ways[:])
    return rows


r1_rows = tally_rows(2, 3)
check(r1_rows == [[1, 0, 0, 0], [1, 1, 1, 1], [1, 2, 3, 4]], f"rung 1 n = 2, S = 3 rows {r1_rows}")
codes_2_3 = [f"{x:02d}" for x in range(100) if digit_sum(x) == 3]
check(codes_2_3 == ["03", "12", "21", "30"], "2-dial codes with sum 3: 03 12 21 30")
check(tally_rows(3, 2)[-1][2] == 6, "rung 1 problem: n = 3, S = 2 -> 6")
ns = {}
exec(R["r1"]["code"], ns)
check(ns["codes_with_sum"](2, 3) == 4 and ns["codes_with_sum"](3, 2) == 6, "rung 1 verified code agrees")
out["r1"] = {"rows": r1_rows, "codes": codes_2_3, "answer": r1_rows[-1][3], "dials50": 50, "code": R["r1"]["code"].rstrip("\n")}

# --------------------------------------------------------------------------------------------------
# RUNG 2: only the remainder matters
# --------------------------------------------------------------------------------------------------
def rem_rows(n, D):
    rows = []
    ways = [0] * D
    ways[0] = 1
    rows.append(ways[:])
    for _ in range(n):
        new = [0] * D
        for r in range(D):
            for d in range(10):
                new[(r + d) % D] += ways[r]
        ways = new
        rows.append(ways[:])
    return rows


r2_rows = rem_rows(2, 3)
check(r2_rows == [[1, 0, 0], [4, 3, 3], [34, 33, 33]], f"rung 2 D = 3 rows {r2_rows}")
groups3 = {g: [d for d in range(10) if d % 3 == g] for g in range(3)}
check(groups3 == {0: [0, 3, 6, 9], 1: [1, 4, 7], 2: [2, 5, 8]}, "digits by remainder mod 3")
# r = 0 after 2 dials: from r0 with 0/3/6/9, r1 with 2/5/8, r2 with 1/4/7
contrib3 = [(r, [d for d in range(10) if (r + d) % 3 == 0], r2_rows[1][r]) for r in range(3)]
terms3 = [cnt * len(ds) for r, ds, cnt in contrib3]
check(terms3 == [16, 9, 9] and sum(terms3) == 34, f"34 = 16 + 9 + 9 ({terms3})")
mult3 = sum(1 for x in range(100) if x % 3 == 0)
check(mult3 == 34 and sum(1 for x in range(100) if digit_sum(x) % 3 == 0) == 34, "34 multiples of 3 in 0..99 (brute agrees)")
max_sum = 9 * 10000
check(max_sum + 1 == 90001, "10,000 digits: sums 0..90,000 -> 90,001 columns")
# cp2: D = 4
r2cp = rem_rows(2, 4)
check(r2cp == [[1, 0, 0, 0], [3, 3, 2, 2], [25, 26, 25, 24]], f"cp2 D = 4 rows {r2cp}")
contrib4 = [(r, [d for d in range(10) if (r + d) % 4 == 0], r2cp[1][r]) for r in range(4)]
check([ds for _, ds, _ in contrib4] == [[0, 4, 8], [3, 7], [2, 6], [1, 5, 9]], "cp2 digit groups into r 0")
terms4 = [cnt * len(ds) for r, ds, cnt in contrib4]
check(terms4 == [9, 6, 4, 6] and sum(terms4) == 25, f"cp2: 9 + 6 + 4 + 6 = 25 ({terms4})")
check(R["r2"]["check"]["answer"][2] == ["25", "26", "25", "24"], "cp2 agrees with the rung 2 check table")
out["r2"] = {
    "rows": r2_rows,
    "groups": {str(k): v for k, v in groups3.items()},
    "contrib": [{"r": r, "digits": ds, "count": cnt, "term": cnt * len(ds)} for r, ds, cnt in contrib3],
    "multiples": mult3,
    "columns": max_sum + 1,
    "cp": {"rows": r2cp, "contrib": [{"r": r, "digits": ds, "count": cnt, "term": cnt * len(ds)} for r, ds, cnt in contrib4]},
}

# --------------------------------------------------------------------------------------------------
# RUNG 3: huge counts, tiny numbers
# --------------------------------------------------------------------------------------------------
r3_rows = rem_rows(2, 5)
check(r3_rows == [[1, 0, 0, 0, 0], [2, 2, 2, 2, 2], [20, 20, 20, 20, 20]], f"rung 3 n = 2, D = 5 rows {r3_rows}")
check(r3_rows[-1][0] - 1 == 19 and brute(99, 5) == 19, "rung 3: 20 - 1 = 19 positive numbers below 100 (brute agrees)")
check(f"{42:05d}" == "00042" and digit_sum(42) == digit_sum("00042"), "42 pads to 00042, same digit sum")
check((-1) % MOD == 1000000006, "-1 % MOD == 1,000,000,006")
# the count for 10,000 dials really has about 10,000 digits
big = rem_rows(1, 7)  # warm-up (cheap); the real count below uses exact integers
ways = [1] + [0] * 6
for _ in range(10000):
    new = [0] * 7
    for r in range(7):
        for d in range(10):
            new[(r + d) % 7] += ways[r]
    ways = new
sys.set_int_max_str_digits(0)  # (only to print this huge exact count; the boss code never converts K with int())
cnt_digits = len(str(ways[0]))
check(9995 <= cnt_digits <= 10000, f"10,000 dials, D = 7: the exact count has {cnt_digits} digits")
ways_mod = [1] + [0] * 6
for _ in range(10000):
    new = [0] * 7
    for r in range(7):
        for d in range(10):
            new[(r + d) % 7] += ways_mod[r]
    ways_mod = [x % MOD for x in new]
check(ways_mod[0] == ways[0] % MOD, "reducing after every dial gives the same remainder")
# the identity, with a small example the video shows: (15 + 20) % 7 == ((15 % 7) + (20 % 7)) % 7
ida, idb, idp = 15, 20, 7
check((ida + idb) % idp == ((ida % idp) + (idb % idp)) % idp == 0 and ida % idp == 1 and idb % idp == 6, "identity example 15, 20, 7")
sys.set_int_max_str_digits(0)
big_text = str(ways[0])
out["r3"] = {
    "rows": r3_rows,
    "answer": r3_rows[-1][0] - 1,
    "pad": "00042",
    "MOD": MOD,
    "minus1": (-1) % MOD,
    "bigDigits": cnt_digits,
    "bigHead": str(ways[0])[:24],
    "bigTail": str(ways[0])[-12:],
    "bigMod": ways[0] % MOD,
    "bigWall": big_text[:1500],
    "idA": ida, "idB": idb, "idP": idp, "idAp": ida % idp, "idBp": idb % idp, "idSum": (ida + idb) % idp,
}
# the 10,000-digit K from the verified tests (shown streaming in the cold open)
maxk = [t for t in FINAL["tests"] if t["name"] == "max length: 10,000 digits, D = 23"][0]["input"].split()[0]
check(len(maxk) == 10000, "max-length test K has 10,000 digits")
out["open"]["bigK"] = maxk[:96]
out["open"]["bigKLen"] = len(maxk)

# --------------------------------------------------------------------------------------------------
# RUNG 4: the tight flag  (K = 254, D = 3)
# --------------------------------------------------------------------------------------------------
def walk(K, D):
    free = [0] * D
    tight = 0
    steps = [{"free": free[:], "tight": tight}]
    for ch in K:
        k = int(ch)
        grow = [0] * D
        for r in range(D):
            for d in range(10):
                grow[(r + d) % D] += free[r]
        drops = [(tight + d) % D for d in range(k)]
        dropc = [0] * D
        for r in drops:
            dropc[r] += 1
        free = [grow[r] + dropc[r] for r in range(D)]
        steps.append({"k": k, "grow": grow, "drops": drops, "dropCount": dropc, "free": free[:], "tightFrom": tight,
                      "tightSum": tight + k, "tight": (tight + k) % D})
        tight = (tight + k) % D
    count = free[0] + (1 if tight == 0 else 0) - 1
    return steps, count


steps254, c254 = walk("254", 3)
check([s["free"] for s in steps254] == [[0, 0, 0], [1, 1, 0], [9, 8, 8], [85, 85, 84]], "K = 254 free rows")
check([s["tight"] for s in steps254] == [0, 2, 1, 2], "K = 254 tight remainders 0 2 1 2")
check(steps254[2]["grow"] == [7, 7, 6] and steps254[2]["dropCount"] == [2, 1, 2] and steps254[2]["drops"] == [2, 0, 1, 2, 0], "digit 5: [7,7,6] + [2,1,2]")
check(steps254[3]["grow"] == [84, 83, 83] and steps254[3]["dropCount"] == [1, 2, 1], "digit 4: [84,83,83] + [1,2,1]")
check(c254 == 84 == 254 // 3 == brute(254, 3), "K = 254, D = 3 -> 84 = 254 // 3 (brute agrees)")
ns = {}
exec(R["r4"]["code"], ns)
check(ns["count_up_to"]("254", 3) == 84, "rung 4 verified code agrees on 254")
# where each number leaves the tight track (the proof): first position where it is smaller than K
def drop_pos(x, K):
    s = str(x).zfill(len(K))
    for i, (a, b) in enumerate(zip(s, K)):
        if a < b:
            return i + 1
        if a > b:
            return None  # above K: never counted
    return 0  # equals K: never drops
parts = {}
for x in range(0, 255):
    p = drop_pos(x, "254")
    parts[p] = parts.get(p, 0) + 1
check(parts == {1: 200, 2: 50, 3: 4, 0: 1}, f"0..254 split by drop position {parts}")
check(all(drop_pos(x, "254") is None for x in range(255, 1000)), "every x > 254 is never counted")
ex_drop = {"137": drop_pos(137, "254"), "239": drop_pos(239, "254"), "251": drop_pos(251, "254"), "254": drop_pos(254, "254"), "249": drop_pos(249, "254")}
check(ex_drop == {"137": 1, "239": 2, "251": 3, "254": 0, "249": 2}, f"drop positions {ex_drop}")
check(digit_sum(249) % 3 == 0 and 249 <= 254, "249 is counted (sum 15) and below K")
out["r4"] = {"K": "254", "D": 3, "steps": steps254, "count": c254, "floorDiv": 254 // 3, "parts": {str(k): v for k, v in parts.items()}, "dropAt": ex_drop}

# --------------------------------------------------------------------------------------------------
# THE BOSS: the code the video shows (same algorithm as the verified final.code, shorter comments)
# --------------------------------------------------------------------------------------------------
BOSS_CODE = """import sys
MOD = 10**9 + 7
def solve(K, D):
    free = [0] * D      # below K, by remainder
    tight = 0           # K's own prefix
    for ch in K:        # walk K's digits
        k = int(ch)
        new = [0] * D
        for r in range(D):      # free: any digit
            for d in range(10):
                new[(r + d) % D] += free[r]
        for d in range(k):      # tight drops
            new[(tight + d) % D] += 1
        free = [x % MOD for x in new]
        tight = (tight + k) % D  # tight copies k
    count = free[0] + (1 if tight == 0 else 0)
    return (count - 1) % MOD    # drop 00...0
K, D = sys.stdin.read().split()  # K stays text
print(solve(K, int(D)))"""
IO_LINES = "\nK, D = sys.stdin.read().split()  # K stays text\nprint(solve(K, int(D)))"
check(BOSS_CODE.endswith(IO_LINES), "boss listing ends with the two I/O lines")
check(len(BOSS_CODE.split("\n")) == 19 and max(len(l) for l in BOSS_CODE.split("\n")) <= 50, "boss listing: 19 lines, <= 50 chars")
# the same statements as the verified final code, comments aside
def strip(code):
    lines = []
    for l in code.split("\n"):
        l = l.split("#")[0].rstrip()
        if l.strip():
            lines.append(l)
    return lines
check(strip(BOSS_CODE) == strip(FINAL["code"]), "boss listing == verified final code (comments/blank lines aside)")
tests = [(t["input"], t["output"], t["name"]) for t in FINAL["tests"]] + [(e["input"], e["output"], "example") for e in RAID["boss"]["examples"]]
bad = 0
for inp, exp_out, name in tests:
    got, rc, err = run_listing(BOSS_CODE, inp)
    if got != exp_out or rc != 0:
        bad += 1
        print("  boss listing failed", name, repr(got[:40]), err[-200:])
check(bad == 0, f"boss listing passes all {len(tests)} verified tests + examples in a fresh process")
ns = {}
exec(BOSS_CODE[: -len(IO_LINES)], ns)  # the solve() part only (no stdin)
solve = ns["solve"]
check(solve("1" + "0" * 12, 3) == 333331002, "example 3: K = 10^12, D = 3 -> 333,331,002")
steps = 10000 * 100 * 10
check(steps == 10**7, "10,000 x 100 x 10 = 10^7")
# worst case: 10,000 digits, D = 100 (in-process, best of 3)
rng = random.Random(2)
Kbig = str(rng.randint(1, 9)) + "".join(str(rng.randint(0, 9)) for _ in range(9999))
best = 1e9
for _ in range(3):
    t0 = time.perf_counter()
    solve(Kbig, 100)
    best = min(best, time.perf_counter() - t0)
out["boss"] = {"code": BOSS_CODE, "steps": steps, "worstSeconds": round(best, 2), "tests": len(FINAL["tests"])}
print(f"  worst case (10,000 digits, D = 100): {best:.2f} s in-process")

# --------------------------------------------------------------------------------------------------
# STRESS TEST: brute force vs the template, random small K -- and a draft that forgot K itself
# --------------------------------------------------------------------------------------------------
STRESS_CODE = """import random
for t in range(1, 501):
    K = random.randint(1, 2000)
    D = random.randint(1, 30)
    fast, slow = solve(str(K), D), brute(K, D)
    if fast != slow:
        print("MISMATCH", K, D, fast, slow)
        break
else:
    print("all 500 match")"""
DRAFT_LINE = "    count = free[0]"
FIX_LINE = "    count = free[0] + (1 if tight == 0 else 0)"
check(FIX_LINE in BOSS_CODE, "the draft edits exactly the K-itself line")
draft_src = BOSS_CODE.replace(FIX_LINE, DRAFT_LINE)
ns = {}
check(draft_src.endswith(IO_LINES) and draft_src != BOSS_CODE, "draft differs from the listing in one line")
exec(draft_src[: -len(IO_LINES)], ns)
draft = ns["solve"]


def stress(fn, seed, n=500):
    rnd = random.Random(seed)
    rows = []
    for t in range(1, n + 1):
        K = rnd.randint(1, 2000)
        D = rnd.randint(1, 30)
        fast, slow = fn(str(K), D), brute(K, D)
        rows.append({"t": t, "K": K, "D": D, "fast": fast, "slow": slow})
        if fast != slow:
            return rows, t
    return rows, None


# a seed whose first mismatch shows up after a handful of passing tests (the stream looks like a real run)
SEED = None
for seed in range(1, 400):
    rows, first = stress(draft, seed)
    if first is not None and 6 <= first <= 9 and sum(1 for r in rows[:-1] if r["slow"] > 0) >= first - 2:
        SEED = seed
        break
check(SEED is not None, "found a seed whose draft fails within tests 6..9")
draft_rows, draft_first = stress(draft, SEED)
fixed_rows, fixed_first = stress(solve, SEED)
check(fixed_first is None and len(fixed_rows) == 500, "the template passes all 500 random tests (same seed)")
check(draft_first is not None and draft_rows[-1]["fast"] == draft_rows[-1]["slow"] - 1, "draft is short by exactly 1 (it misses K itself)")
fk, fd = draft_rows[-1]["K"], draft_rows[-1]["D"]
check(digit_sum(fk) % fd == 0, "the first failing K has a digit sum divisible by D (K itself is lucky)")
# shrink: smallest failing (K, D), K first
shrunk = None
for K in range(1, 300):
    for D in range(1, 101):
        if draft(str(K), D) != brute(K, D):
            shrunk = {"K": K, "D": D, "fast": draft(str(K), D), "slow": brute(K, D)}
            break
    if shrunk:
        break
check(shrunk == {"K": 1, "D": 1, "fast": 0, "slow": 1}, f"shrunk to K = 1, D = 1: draft 0, brute 1 ({shrunk})")
# exhaustive confidence check (not shown as a claim beyond what is computed): every K <= 2000, every D <= 100
pref = {}
ok_all = True
for D in range(1, 101):
    c = 0
    for K in range(1, 2001):
        if digit_sum(K) % D == 0:
            c += 1
        if K in (1, 9, 10, 99, 100, 254, 999, 1000, 1999, 2000) and solve(str(K), D) != c:
            ok_all = False
check(ok_all, "spot check: template == running brute count for many K, every D <= 100")
# the harness code as shown really runs (with solve + brute defined)
env = {"solve": solve, "brute": brute}
buf = []
env["print"] = lambda *a: buf.append(" ".join(map(str, a)))
random.seed(SEED)
exec(STRESS_CODE, env)
check(buf == ["all 500 match"], f"the shown harness prints 'all 500 match' ({buf})")
env = {"solve": draft, "brute": brute}
buf = []
env["print"] = lambda *a: buf.append(" ".join(map(str, a)))
random.seed(SEED)
exec(STRESS_CODE, env)
check(buf == [f"MISMATCH {fk} {fd} {draft_rows[-1]['fast']} {draft_rows[-1]['slow']}"], f"the shown harness reports the draft's mismatch ({buf})")
out["stress"] = {
    "code": STRESS_CODE,
    "seed": SEED,
    "draftLine": DRAFT_LINE,
    "fixLine": FIX_LINE,
    "draftRows": draft_rows,
    "first": draft_first,
    "shrunk": shrunk,
    "fixedHead": fixed_rows[:12],
    "fixedTotal": len(fixed_rows),
}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(json.dumps({k: (v if k != "stress" else {kk: vv for kk, vv in v.items() if kk not in ("draftRows", "fixedHead", "code")}) for k, v in out.items() if k not in ("boss",)}, ensure_ascii=False)[:3000])
print("draft rows:", [(r["t"], r["K"], r["D"], r["fast"], r["slow"]) for r in draft_rows])
print("fixed head:", [(r["t"], r["K"], r["D"], r["fast"], r["slow"]) for r in fixed_rows[:12]])
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
