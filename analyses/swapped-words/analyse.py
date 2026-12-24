"""See PLAN.md. python analyse.py <folder with Transposedwordfinal.csv as t.csv and TWEindividualdifferences.csv as i.csv>"""
import csv, sys, collections
import numpy as np
from statistics import NormalDist
rng = np.random.default_rng(5); N = NormalDist(); T = {}
I = {r["subject"]: r for r in csv.DictReader(open(sys.argv[1] + "/i.csv", encoding="utf-8-sig"))}
for r in csv.DictReader(open(sys.argv[1] + "/t.csv", encoding="utf-8-sig")):
    p = T.setdefault(r["subject"], dict(g=r["group"], d=r["presentation"], t=[], c=[], b=[]))
    try:
        if float(r["RT"]) < 200: continue
        p[{"transposed": "t", "control": "c", "baseline": "b"}[r["Condition"]]].append((r["item"], float(r["Correct"])))
    except ValueError: continue
P = list(T.values()); mean = lambda v: float(np.mean([x for _, x in v]))
for s, p in T.items():
    p["hit"] = mean(p["t"]); p["fa"] = 1 - mean(p["b"]); p["ctl"] = mean(p["c"]); q = lambda h, n: N.inv_cdf((h * n + .5) / (n + 1))
    p["dp"] = q(p["hit"], len(p["t"])) - q(p["fa"], len(p["b"]))
    for k in ("ART", "TRT", "TOWRE", "spelling"):
        try: p[k] = float(I[s][k])
        except ValueError: p[k] = np.nan
print("people", len(P), "swapped each", np.mean([len(p["t"]) for p in P]))
def steady(ps, adj):
    c = collections.defaultdict(list)
    for p in ps:
        for i, x in p["t"]: c[i].append(x)
    R = [np.array([x - np.mean(c[i]) for i, x in p["t"]]) for p in ps]; h = []; f = np.array([p["fa"] for p in ps])
    for _ in range(500):
        A, B = [], []
        for v in R: o = rng.permutation(len(v)); A.append(v[o[::2]].mean()); B.append(v[o[1::2]].mean())
        if adj: X = np.c_[np.ones(len(f)), f]; A, B = (np.array(v) - X @ np.linalg.lstsq(X, np.array(v), rcond=None)[0] for v in (A, B))
        r = np.corrcoef(A, B)[0, 1]; h.append(2 * r / (1 + r))
    noise = np.mean([np.mean(v * v) / len(v) for v in R]); return np.mean(h), max(np.var([p["hit"] for p in ps], ddof=1) - noise, 0) ** .5
G = {"with": "1", "without": "-1"}; DISP = ("Parallel", "Center", "Progressive"); S = collections.defaultdict(list); sp = collections.defaultdict(list)
for d in DISP:
    for g, c in G.items():
        ps = [p for p in P if p["d"] == d and p["g"] == c]; a, true = steady(ps, 0); b, _ = steady(ps, 1); S[g].append((a, b)); sp[g].append(true); h = np.array([p["hit"] for p in ps])
        print("%-11s %-7s n %d | caught %.1f%% (lowest tenth %.0f, highest %.0f) true spread %.1f | plainly wrong caught %.1f%% | good called wrong %.1f%% | d' %.2f | steady %.2f, habit out %.2f" % (d, g, len(ps), 100 * h.mean(), 100 * np.quantile(h, .1), 100 * np.quantile(h, .9), 100 * true, 100 * np.mean([p["ctl"] for p in ps]), 100 * np.mean([p["fa"] for p in ps]), np.mean([p["dp"] for p in ps]), a, b))
for g in G: print("1. STEADY,", g, "dyslexia: %.2f, habit out %.2f" % tuple(np.mean(S[g], 0)))
def gap(ds, k):
    e, bs = [], []
    for d in ds:
        a, b = (np.array([p[k] for p in P if p["d"] == d and p["g"] == c]) for c in ("1", "-1")); e.append(a.mean() - b.mean()); bs.append(a[rng.integers(0, len(a), (5000, len(a)))].mean(1) - b[rng.integers(0, len(b), (5000, len(b)))].mean(1))
    return np.mean(e), *np.percentile(np.mean(bs, 0), [2.5, 97.5])
for t, ds in (("whole sentence", DISP[:1]), ("all three", DISP)):
    for k, m in (("hit", 100), ("fa", 100), ("ctl", 100), ("dp", 1)): print("2. %-14s %-3s with minus without %+.2f (%+.2f to %+.2f)" % ((t, k) + tuple(m * x for x in gap(ds, k))))
    print("   readers with dyslexia above the middle typical reader (d'): %.0f%%" % (100 * np.mean([np.mean([p["dp"] > np.median([q["dp"] for q in P if q["d"] == d and q["g"] == "-1"]) for p in P if p["d"] == d and p["g"] == "1"]) for d in ds])))
Z = lambda v: (v - np.nanmean(v)) / np.nanstd(v)
for g, c in G.items():
    for name, f in (("authors and titles", lambda p: p["ART"] + p["TRT"]), ("fast word reading", lambda p: p["TOWRE"]), ("spelling", lambda p: p["spelling"])):
        x, y = [], []
        for d in DISP: ps = [p for p in P if p["d"] == d and p["g"] == c and np.isfinite(f(p))]; x += list(Z(np.array([f(p) for p in ps]))); y += list(Z(np.array([p["dp"] for p in ps])))
        r = np.corrcoef(x, y)[0, 1]; s = 1 / np.sqrt(len(x) - 7); z = np.arctanh(r); print("3. %-7s %-18s r = %+.2f (%+.2f to %+.2f) p = %.4f n %d" % (g, name, r, np.tanh(z - 1.96 * s), np.tanh(z + 1.96 * s), 2 * (1 - N.cdf(abs(z) / s)), len(x)))
print("4. true spread, whole sentence: with %.1f, without %.1f" % (100 * sp["with"][0], 100 * sp["without"][0]))
