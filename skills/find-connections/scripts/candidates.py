"""Lists places to look for connections in a graph of research findings. It only counts: nothing here is a result.

    python candidates.py <graph.json> <output folder>

Writes: findings.md (every finding, short, by topic), leads.md (the lists below), and leads.json.
Standard library only. The file format is research/GRAPH-FIELDS.md in the misread-catcher repository.
"""
import collections, itertools, json, os, sys

if len(sys.argv) != 3:
    sys.exit(__doc__)
g = json.load(open(sys.argv[1], encoding="utf-8"))["graph"]; out = sys.argv[2]; os.makedirs(out, exist_ok=True)
N = {k: dict(n["metadata"], label=n["label"]) for k, n in g["nodes"].items()}
to = collections.defaultdict(lambda: collections.defaultdict(list)); extra = {}
for e in g["edges"]:
    to[e["source"]][e["relation"]].append(e["target"]); extra[(e["source"], e["relation"], e["target"])] = e.get("metadata", {})
F = [k for k, m in N.items() if m["type"] == "finding"]
paper = {f: (to[f]["in-paper"] or ["?"])[0] for f in F}
about = {f: set(to[f]["about"]) for f in F}; people = {f: set(to[f]["studied-in"]) for f in F}; measures = {f: set(to[f]["measures"]) for f in F}
name = lambda k: N[k]["label"] if k in N else k
short = lambda f: "%s [%s; n=%s; %s; %s] %s" % (f, name(paper[f]), N[f].get("n", "?"), ", ".join(map(name, sorted(people[f]))) or "people not given", N[f].get("strength", "?"), N[f].get("text", ""))
linked = {frozenset((e["source"], e["target"])) for e in g["edges"] if e["relation"] in ("supports", "goes-against", "narrows", "fails-to-repeat")}
leads, md = {}, ["# Places to look\n\nMade by counting. None of this is a connection yet. Papers read: %d. Findings: %d." % (len(set(paper.values())), len(F))]

# 1. Two topics never studied together in a paper, that each share papers with the same third topic
topics = collections.defaultdict(set)
for f in F:
    for c in about[f]: topics[c].add(paper[f])
met = {frozenset(p) for f in F for p in itertools.combinations(sorted({c for h in F if paper[h] == paper[f] for c in about[h]}), 2)}
rows = []
for a, b in itertools.combinations(sorted(topics), 2):
    if frozenset((a, b)) in met or min(len(topics[a]), len(topics[b])) < 2: continue
    via = [c for c in topics if c not in (a, b) and frozenset((a, c)) in met and frozenset((b, c)) in met]
    if via: rows.append((len(via) * min(len(topics[a]), len(topics[b])), a, b, sorted(via, key=lambda c: -len(topics[c]))[:4]))
rows.sort(key=lambda r: -r[0]); leads["never_together"] = [dict(a=name(a), b=name(b), through=[name(c) for c in v], score=s) for s, a, b, v in rows[:40]]
md.append("\n## 1. Topics no paper here studied together, though both meet a third\n" + "\n".join("- **%s** and **%s**, through %s" % (r["a"], r["b"], ", ".join(r["through"])) for r in leads["never_together"]))

# 2. One measure, different people or papers: can be laid side by side, never averaged
same = collections.defaultdict(list)
for f in F:
    for m in measures[f]: same[m].append(f)
md.append("\n## 2. The same measure in different studies\nCompare by eye only. Check first that it was measured the same way."); leads["same_measure"] = []
for m, fs in sorted(same.items(), key=lambda x: -len({paper[f] for f in x[1]})):
    if len({paper[f] for f in fs}) < 3: continue
    items = []
    for f in sorted(fs, key=lambda f: name(paper[f])):
        x = extra.get((f, "measures", m), {}); v = " ".join(str(x[k]) for k in ("value", "unit", "group") if x.get(k) not in (None, ""))
        items.append(f + " (" + name(paper[f]) + ")" + (": " + v if v else ""))
    leads["same_measure"].append(dict(measure=name(m), findings=items)); md.append("- **%s**, %d studies: %s" % (name(m), len({paper[f] for f in fs}), "; ".join(items)))

# 3. Same main topic and people, no link yet, from different papers: do they agree?
pairs = []
for a, b in itertools.combinations(F, 2):
    if paper[a] == paper[b] or frozenset((a, b)) in linked: continue
    s = 3 * len(about[a] & about[b]) + 2 * len(measures[a] & measures[b]) + len(people[a] & people[b])
    if about[a] & about[b] and measures[a] & measures[b]: pairs.append((s, a, b))
pairs.sort(key=lambda p: -p[0]); leads["unlinked_pairs"] = [[a, b] for _, a, b in pairs[:60]]
md.append("\n## 3. Pairs on one topic with one measure that nobody has compared\n" + "\n".join("- %s\n  %s" % (short(a), short(b)) for _, a, b in pairs[:60]))

# 4. Results that found nothing, and links that go against
none = [f for f in F if N[f].get("strength") == "none"]; leads["found_nothing"] = none
md.append("\n## 4. Results that found nothing\n" + "\n".join("- " + short(f) for f in none))
md.append("\n## 5. Findings already marked as disagreeing\n" + "\n".join("- %s\n  %s\n  %s: %s" % (short(e["source"]), short(e["target"]), e["relation"], e.get("metadata", {}).get("reason", "")) for e in g["edges"] if e["relation"] in ("goes-against", "fails-to-repeat", "narrows") and e["source"] in paper and e["target"] in paper))

# 6. Who a topic was never studied in
groups = [k for k, m in N.items() if m["type"] == "people"]; md.append("\n## 6. Topics by people: findings here, and none"); leads["people"] = {}
for c in sorted(topics, key=lambda c: -len(topics[c])):
    n = {p: sum(c in about[f] and p in people[f] for f in F) for p in groups}; leads["people"][name(c)] = {name(p): v for p, v in n.items()}
    md.append("- **%s**: %s. None in: %s" % (name(c), ", ".join("%s %d" % (name(p), v) for p, v in n.items() if v), ", ".join(name(p) for p, v in n.items() if not v) or "nobody"))
open(os.path.join(out, "leads.md"), "w", encoding="utf-8", newline="\n").write("\n".join(md) + "\n")
json.dump(leads, open(os.path.join(out, "leads.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

by = collections.defaultdict(list)
for f in F: by[N.get((to[f]["about"] or ["?"])[0], {}).get("topic", "Other")].append(f)
with open(os.path.join(out, "findings.md"), "w", encoding="utf-8", newline="\n") as h:
    h.write("# Every finding\n\nRead by AI, checked by another AI, by no person. Open the paper before relying on a number.\n")
    for t in sorted(by):
        h.write("\n## %s\n" % t)
        for f in by[t]:
            m = N[f]; h.write("\n**%s** %s\n- Numbers: %s\n- Who: %s (n=%s)\n- How: %s\n- Limits: %s\n- Where: %s, %s, p. %s. Strength: %s\n" % (f, m.get("text", ""), m.get("numbers", ""), m.get("who", ""), m.get("n", "?"), m.get("design", ""), m.get("limits", ""), name(paper[f]), m.get("section", ""), m.get("page", ""), m.get("strength", "")))
print(len(F), "findings;", len(leads["never_together"]), "topic pairs;", len(leads["same_measure"]), "shared measures;", len(pairs), "unlinked pairs (60 listed);", len(none), "that found nothing")
