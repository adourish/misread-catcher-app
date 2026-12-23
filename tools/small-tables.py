"""Makes a small set of tables that only finds the swaps that turn a sentence round: python tools/small-tables.py lib-tables small-tables"""
import gzip, re, sys
from pathlib import Path
A, B = Path(sys.argv[1]), Path(sys.argv[2]); B.mkdir(exist_ok=True)
rows = lambda f: [l.rsplit(" ", 1) for l in (A / f).read_text(encoding="ascii").splitlines()]
one, two, three = rows("words.txt"), rows("pairs.txt"), rows("threes.txt"); known = {w: int(c) for w, c in one}
js = (Path(__file__).parent.parent / "src/word-finder.js").read_text(encoding="utf-8")
bad = re.compile(re.search(r"NOT_OPPOSITE = /(.*?)/;", js).group(1)); keep = set(re.findall(r'"([^"]+)"', re.search(r"FLIPS = new Set\(\[(.*?)\]\)", js).group(1)))
keep = {w for p in keep for w in p.split()}
for w in known:
    for f in ("un", "in", "im", "dis", "non", "ir", "il", "mis"):
        s = w[len(f):]
        if w.startswith(f) and len(w) > len(f) + 3 and known.get(s, 0) >= 60 and not bad.match(w): keep |= {w, s}
t3 = [r for r in three if keep & set(r[0].split())]; need = {" ".join(r[0].split()[i:i + 2]) for r in t3 for i in (0, 1)}
t2 = [r for r in two if keep & set(r[0].split()) or r[0] in need]
for f, rs in (("words.txt", one), ("pairs.txt", t2), ("threes.txt", t3)):
    d = ("\n".join(" ".join(r) for r in rs) + "\n").encode(); (B / f).write_bytes(d); print(f, len(rs), "entries", round(len(d) / 1e6, 1), "MB, zipped", round(len(gzip.compress(d)) / 1e6, 2), "MB")
