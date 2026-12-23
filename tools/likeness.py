"""How alike two words are in use, from 0 to 1: do they keep the same company? No AI, only the word tables.

  python tools/likeness.py src/picked-pairs.txt > src/picked-likeness.txt      each line: likeness, word, word

Each word gets a list of the words seen just before and after it, each weighed by how much more often the two meet than
chance would give (positive pointwise mutual information). The likeness is the cosine of the two lists."""
import collections, math, re, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
def load(f): return (l.rsplit(" ", 1) for l in open(R / "lib-tables" / f, encoding="ascii"))


def vectors(want):
    n = {w: int(c) for w, c in load("words.txt")}; total = sum(n.values()); v = collections.defaultdict(dict)
    for t, c in load("pairs.txt"):
        x, y = t.split(); s = math.log(int(c) * total / (n[x] * n[y])) if x in n and y in n else 0
        if s <= 0: continue
        if y in want: v[y]["<" + x] = s
        if x in want: v[x][">" + y] = s
    return v


def cos(a, b):
    d = sum(s * b[k] for k, s in a.items() if k in b); m = math.sqrt(sum(s * s for s in a.values()) * sum(s * s for s in b.values()))
    return d / m if m else 0


if __name__ == "__main__":
    text = " ".join(l for l in open(sys.argv[1], encoding="utf-8") if not l.startswith("#"))
    pairs = [p.split() for p in text.split(";") if len(p.split()) == 2]; v = vectors({w for p in pairs for w in p})
    for s, a, b in sorted(((cos(v[a], v[b]), a, b) for a, b in pairs), reverse=True): print("%.3f %s %s" % (s, a, b))
