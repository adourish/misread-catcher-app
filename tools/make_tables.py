"""Builds the word tables from text that may be shared: Simple English Wikipedia and Wikibooks (Creative Commons
Attribution-ShareAlike 4.0) and Tatoeba sentences (Creative Commons Attribution 2.0). See TABLES-LICENCE.md.

  python tools/make_tables.py corpus out      reads corpus/tatoeba.tsv.bz2, books.xml.bz2 and simple.xml.bz2

Works in little memory: runs of three words go to 32 files on disk as numbers, and each file is counted by itself."""
import bz2, collections, re, sys
from pathlib import Path
import numpy as np

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2]); OUT.mkdir(exist_ok=True); TMP = SRC / "runs"; TMP.mkdir(exist_ok=True)
VOCAB, SHARDS = 60000, 32
MIN2, MIN3 = 10, 10
TAGS = re.compile(r"<ref[^>]*/>|<ref.*?</ref>|<!--.*?-->|<(math|gallery|syntaxhighlight|source|pre|code|nowiki|table)\b.*?</\1>|<[^>]+>", re.S)
WORD = re.compile(r"[a-z]+(?:'[a-z]+)?")


def clean(t):
    t = t.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&amp;", "&").replace("&nbsp;", " ")
    t = TAGS.sub(" ", t)
    for _ in range(4):
        n = re.sub(r"\{\{[^{}]*\}\}", " ", t)
        if n == t: break
        t = n
    t = re.sub(r"\{\|.*?\|\}", " ", t, flags=re.S)
    t = re.sub(r"\[\[(?:File|Image|Category|[a-z\-]{2,12}):[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]", " ", t)
    t = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", t); t = re.sub(r"\[https?:\S*\s?([^\]]*)\]", r"\1", t)
    return re.sub(r"(?m)^(?:[|!{}].*|=+.*=+\s*)$", " ", t).replace("'''", "").replace("''", "")


def wiki(p):
    buf, on, skip = [], False, False
    with bz2.open(p, "rt", encoding="utf-8", errors="replace") as f:
        for l in f:
            if "<ns>" in l: skip = "<ns>0</ns>" not in l
            if "<text" in l and not skip: on = True; l = l.split(">", 1)[-1]; buf = []
            if on:
                end = "</text>" in l; buf.append(l.split("</text>")[0])
                if end:
                    on = False; t = "".join(buf)
                    if not t.lstrip().lower().startswith("#redirect"): yield clean(t)


def tatoeba(p):
    with bz2.open(p, "rt", encoding="utf-8", errors="replace") as f:
        for l in f: yield l.rstrip("\n").split("\t")[-1]


SOURCES = [("tatoeba.tsv.bz2", tatoeba), ("books.xml.bz2", wiki), ("simple.xml.bz2", wiki)]   # any that are there


def parts():   # runs of words with nothing but a space between them, in small letters
    for t in (x for name, read in SOURCES if (SRC / name).exists() for x in read(SRC / name)):
        for s in re.split(r"[^A-Za-z' ’]+", t.replace("’", "'")):
            w = WORD.findall(s.lower())
            if w: yield w


cache = TMP / "parts.txt"
if not cache.exists():
    with open(TMP / "parts.tmp", "w", encoding="ascii") as f:
        for w in parts(): f.write(" ".join(w) + "\n")
    (TMP / "parts.tmp").rename(cache)
one = collections.Counter(w for l in open(cache) for w in l.split())
top = [w for w, c in one.most_common(VOCAB) if len(w) > 1 or w in "ai"]
(OUT / "words.txt").write_text("\n".join("%s %d" % (w, one[w]) for w in top) + "\n", encoding="ascii", newline="\n")
print("words of text", sum(one.values())); del one
ids = {w: i + 1 for i, w in enumerate(top)}   # 0: a word not in the list


def count(size, least, name):
    B = 65536; files = [open(TMP / ("%s%02d.bin" % (name, i)), "wb") for i in range(SHARDS)]; hold = []
    def spill():
        a = np.array(hold, dtype=np.int64); hold.clear(); k = (a * 2654435761 % 4294967291) % SHARDS
        for i in range(SHARDS): a[k == i].tofile(files[i])
    for l in open(cache):
        x = [ids.get(w, 0) for w in l.split()]
        for i in range(len(x) - size + 1):
            r = x[i:i + size]
            if 0 not in r:
                v = 0
                for q in r: v = v * B + q
                hold.append(v)
        if len(hold) > 1500000: spill()
    spill(); [f.close() for f in files]; n = 0
    with open(OUT / (name + ".txt"), "w", encoding="ascii", newline="\n") as o:
        for i in range(SHARDS):
            u, c = np.unique(np.fromfile(TMP / ("%s%02d.bin" % (name, i)), dtype=np.int64), return_counts=True); m = c >= least
            for v, k in zip(u[m].tolist(), c[m].tolist()):
                w = []
                for _ in range(size): w.append(top[v % B - 1]); v //= B
                o.write(" ".join(reversed(w)) + " %d\n" % k); n += 1
    print(name, n, "kept")


count(2, MIN2, "pairs"); count(3, MIN3, "threes")
