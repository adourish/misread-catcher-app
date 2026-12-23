"""Finds words that look alike AND turn up in the same places, from the word tables. No AI.

  python tools/find-pairs.py out.tsv

1. Look-alikes: every two words in lib-tables/words.txt that differ by one letter changed, added or missing, by two
   letters swapped, or (in words of 8 letters or more) by two such steps. The first letter must match: the studies we lean
   on kept it, and readers use it most. Plain forms of one word (walk, walks, walked) are left out.
2. Same places: a place is the two words before, the two after, or one on each side. "fits" is how much of the
   printed word's use is in places where the look-alike has been seen too, so high means the sentence gives no warning.
   Few places seen counts for less.
   Also taken: words that differ in one part that turns the meaning round (harmful, harmless; employer, employee; fifteen,
   fifty; include, exclude), whatever their first letter. The studies did not test that kind.
3. Direction: the look-alike must be at least a third as common as the printed word (readers drift to the
   commoner one), or a tenth for the opposites.

4. Company: "likeness" (tools/likeness.py) is how alike the two words' neighbours are, over all their uses. This is what tells
   "repaired, replaced" from "month, mouth", which do share some places. A pair needs 0.05, or 0.3
   of "fits", to be shown.

The output is a list to be judged, best first. It is not the list the extension uses."""
import collections, sys
from pathlib import Path
from likeness import cos, vectors
R = Path(__file__).resolve().parent.parent
LEAST, LEAST_PART, LONG = 40, 10, 8   # how often a word must be seen; the same for the opposites; what counts as a long word
rows = lambda f: (l.rsplit(" ", 1) for l in open(R / "lib-tables" / f, encoding="ascii"))
n = {w: int(c) for w, c in rows("words.txt")}
words = [w for w, c in n.items() if c >= LEAST and len(w) >= 4 and "'" not in w]


def holes(w, k):   # the word with up to k letters taken out: two look-alikes always share one of these
    out, last = {w}, {w}
    for _ in range(k):
        last = {x[:i] + x[i + 1:] for x in last for i in range(1, len(x))}; out |= last
    return out


def steps(a, b):   # letters changed, added, missing, or swapped with the next one
    p2, p = None, list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        c = [i]
        for j, y in enumerate(b, 1):
            v = min(p[j] + 1, c[-1] + 1, p[j - 1] + (x != y))
            if i > 1 and j > 1 and x == b[j - 2] and a[i - 2] == y: v = min(v, p2[j - 2] + 1)
            c.append(v)
        p2, p = p, c
    return p[-1]


ENDS = ["", "s", "es", "ed", "d", "ing", "er", "ers", "r", "rs", "ly", "y", "n", "en", "est", "ies", "ied", "ier", "e", "al", "ally", "ion", "ions", "or", "ors", "ive", "ity", "ment", "ness", "able", "ible", "ance", "ence", "ant", "ent", "ist", "ists", "ism", "ic", "ical", "ful", "ous"]
PARTS = [("ful", "less"), ("fully", "lessly"), ("teen", "ty"), ("er", "ee"), ("ers", "ees"), ("or", "ee"), ("ors", "ees")]   # ends
FRONTS = [("in", "ex"), ("im", "ex"), ("in", "de"), ("im", "em"), ("over", "under"), ("pre", "post"), ("pre", "pro"), ("inter", "intra"), ("hyper", "hypo"), ("macro", "micro"), ("max", "min"), ("up", "down"), ("a", "bi"), ("ante", "anti"), ("anti", "pro"), ("ap", "de"), ("as", "de"), ("en", "dis"), ("em", "dis"), ("bi", "semi"), ("pre", "re"), ("inner", "outer"), ("in", "out"), ("fore", "back"), ("on", "off")]
def swap_part(w):   # every word made by changing one such part for its opposite
    for ps, front in ((PARTS, False), (FRONTS, True)):
        for x, y in ps:
            for a, b in ((x, y), (y, x)):
                if front and w.startswith(a) and len(w) - len(a) >= 3: yield b + w[len(a):]
                if not front and w.endswith(a) and len(w) - len(a) >= 3: yield w[:-len(a)] + b


def plain(w):   # British and American spellings come out the same
    for a, b in (("isation", "ization"), ("ise", "ize"), ("isi", "izi"), ("yse", "yze"), ("ysi", "yzi"), ("our", "or"), ("tre", "ter"), ("ll", "l"), ("ogue", "og"), ("ence", "ense"), ("ae", "e"), ("oe", "e"), ("dgement", "dgment"), ("eing", "ing"), ("ph", "f"), ("tt", "t"), ("ss", "s"), ("ey", "y")): w = w.replace(a, b)
    return w


def family(a, b):   # the same word with another ending, or another spelling of it
    if plain(a) == plain(b): return True
    k = 0
    while k < min(len(a), len(b)) and a[k] == b[k]: k += 1
    return any(k - j >= 3 and a[k - j:] in ENDS and b[k - j:] in ENDS for j in range(0, 3))


groups = collections.defaultdict(list)
for w in words:
    for h in holes(w, 2 if len(w) >= LONG else 1): groups[h].append(w)
cand = {}
for g in groups.values():
    for i, a in enumerate(g):
        for b in g[i + 1:]:
            if (a, b) in cand or a[0] != b[0]: continue
            d = steps(a, b); cand[a, b] = 0 if d > (2 if min(len(a), len(b)) >= LONG else 1) or family(a, b) else d
cand = {k: d for k, d in cand.items() if d}
del groups
known = {w for w, c in n.items() if c >= LEAST_PART and len(w) >= 4 and "'" not in w}
for a in sorted(known):
    for b in swap_part(a):
        if b in known and b != a: cand[min(a, b), max(a, b)] = "part"; cand.pop((max(a, b), min(a, b)), None)
print(len(words), "words,", len(cand), "look-alike pairs")

want = {w for k in cand for w in k}; places = collections.defaultdict(dict)
for t, c in rows("threes.txt"):
    x, y, z = t.split(); c = int(c)
    if z in want: places[z][x, y, 0] = c
    if y in want: places[y][x, 0, z] = c
    if x in want: places[x][0, y, z] = c
near = collections.defaultdict(dict)
for t, c in rows("pairs.txt"):
    x, y = t.split(); c = int(c)
    if y in want: near[y][x, 0] = c
    if x in want: near[x][0, y] = c


def fits(a, b, m):
    A, B = m[a], m[b]; both = [p for p in A if p in B]; s = sum(A.values())
    return sum(A[p] for p in both) / (s + 60), len(both)   # 60: a word seen in few places can't score high by luck


out, V = [], vectors(want)
for (x, y), d in cand.items():
    like = cos(V[x], V[y])
    for a, b in ((x, y), (y, x)):
        if (10 if d == 'part' else 3) * n[b] < n[a]: continue
        f3, k3 = fits(a, b, places); f2, k2 = fits(a, b, near)
        if k2 < (1 if d == 'part' else 4): continue
        if d != 'part' and like < .05 and (f3 + f2) / 2 < .3: continue
        out.append((round(like, 3), round((f3 + f2) / 2, 3), a, b, n[a], n[b], d, k3, k2, round(f3, 3), round(f2, 3)))
out.sort(reverse=True)
with open(sys.argv[1], "w", encoding="ascii", newline="\n") as o:
    o.write("likeness\tfits\tprinted\tlookalike\tseen\tlookalike_seen\tsteps\tshared3\tshared2\tfit3\tfit2\n")
    for r in out: o.write("\t".join(map(str, r)) + "\n")
print(len(out), "word-and-look-alike rows that share places")
