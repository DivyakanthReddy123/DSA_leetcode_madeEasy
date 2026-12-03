"""Verify the Stress Test Lab presets (site/data/stress.js) with the SAME driver the browser runs.

For every preset and 200 seeds (maxn 8, 100 tests per size — the lab's defaults):
  * the shipped buggy FAST is caught, always at size `minN` (the smallest failing size),
  * the hidden fix passes all 800 tests,
  * the brute force and generator never crash.
Also checks the custom starter passes and that a crash / a load error / a missing function are reported.

    PYTHONIOENCODING=utf-8 python tools/check_stress.py
"""
import contextlib
import io
import json
import statistics
import subprocess
import sys
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # arrows print fine on a cp1252 Windows console

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "site" / "data" / "stress.js"
NODE = (
    "global.window=global;require(process.argv[1]);"
    "process.stdout.write(JSON.stringify({driver:OPT_DATA.stressDriver,presets:OPT_DATA.stress,custom:OPT_DATA.stressCustom}))"
)
D = json.loads(subprocess.check_output(["node", "-e", NODE, str(DATA)], text=True, encoding="utf-8"))
DRIVER = "\n".join(D["driver"])
MAXN, PER = 8, 100


def drive(gen, brute, fast, seed, maxn=MAXN, per=PER):
    cfg = json.dumps({"gen": "\n".join(gen), "brute": "\n".join(brute), "fast": "\n".join(fast), "seed": seed, "maxn": maxn, "per": per})
    out = io.StringIO()
    old_in = sys.stdin
    sys.stdin = io.StringIO(cfg)
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(DRIVER, "solution.py", "exec"), {"__name__": "__main__"})
    finally:
        sys.stdin = old_in
    return json.loads(out.getvalue().strip().splitlines()[-1])


fail = 0
for p in D["presets"]:
    ns = []
    for seed in range(1, 201):
        r = drive(p["gen"], p["brute"], p["fast"], seed)
        assert not r["ok"] and r["stage"] == "fast", (p["id"], seed, r)
        ns.append(r["n"])
        ok = drive(p["gen"], p["brute"], p["fixed"], seed)
        assert ok["ok"] and ok["tests"] == MAXN * PER, (p["id"], seed, ok)
    bad = [n for n in ns if n != p["minN"]]
    status = "OK" if not bad else "FAIL"
    fail += bool(bad)
    sample = drive(p["gen"], p["brute"], p["fast"], 1)
    print(f"{status} {p['id']:10s} caught at n={p['minN']} in {200 - len(bad)}/200 seeds (median test #{statistics.median([drive(p['gen'], p['brute'], p['fast'], s)['test'] for s in range(1, 21)])}); fix passes 800/800 ×200 · e.g. input {sample['input']} → brute {sample['want']} vs fast {sample.get('got', sample.get('error'))}")

c = D["custom"]
r = drive(c["gen"], c["brute"], c["fast"], 7)
assert r["ok"], r
print("OK custom starter passes", r["tests"], "tests")
r = drive(c["gen"], c["brute"], ["def fast(nums):", "    return nums[10]"], 7)
assert not r["ok"] and r["kind"] == "crash" and r["error"]["type"] == "IndexError" and r["error"]["line"] == 2, r
r = drive(c["gen"], c["brute"], ["def fast(nums)", "    return 1"], 7)
assert not r["ok"] and r["stage"] == "load" and r["error"]["where"] == "fast", r
r = drive(c["gen"], c["brute"], ["def quick(nums):", "    return 1"], 7)
assert not r["ok"] and r["stage"] == "load" and "define a function called fast" in r["error"]["msg"], r
print("OK error reporting (crash line, syntax error, missing function)")
print("ALL OK" if not fail else f"{fail} PRESET(S) FAILED")
sys.exit(1 if fail else 0)
