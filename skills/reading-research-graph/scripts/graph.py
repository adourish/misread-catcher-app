"""Search the reading research graph. Standard library only. See SKILL.md for the commands."""
import argparse, collections, heapq, json, os, re, sys, urllib.request

URL = "https://adourish.github.io/misread-catcher/graph/graph.json"
HERE = os.path.dirname(os.path.abspath(__file__))
PLACES = [os.path.join(HERE, "..", "..", "..", "research", "graph.json"), os.path.join(HERE, "graph.json")]
# What a step in a chain costs. Links between findings are real connections; a shared group or method is hardly one.
COST = {"supports": 1, "goes-against": 1, "narrows": 1, "fails-to-repeat": 1, "idea-from": 12, "cites": 4, "in-paper": 4, "about": 5, "measures": 6, "uses-method": 30, "studied-in": 30, "gap-in": 30}
# Not a connection between studies: a shared method or group, our own idea, or a paper both cite (often a statistics program)
LOOSE = {"uses-method", "studied-in", "gap-in", "idea-from", "cites"}
FINDING_LINKS = {"supports", "goes-against", "narrows", "fails-to-repeat"}
sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def load(path):
    for p in [path] if path else PLACES:
        if os.path.isfile(p):
            return json.load(open(p, encoding="utf-8"))["graph"]
    if path:
        sys.exit("Not found: " + path)
    try:
        raw = urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "reading-research-graph"}), timeout=60).read()
        g = json.loads(raw)["graph"]
    except Exception as e:
        sys.exit("Could not get the data from %s (%s). Give a copy with --file." % (URL, e))
    open(PLACES[1], "wb").write(raw)
    return g


def meta(g, k):
    return g["nodes"][k]["metadata"]


def links(g):
    out = collections.defaultdict(list)
    for e in g["edges"]:
        out[e["source"]].append((e["target"], e, True)); out[e["target"]].append((e["source"], e, False))
    return out


def around(g, L, k, relation):
    return [t for t, e, fwd in L[k] if fwd and e["relation"] == relation]


def line(g, L, k):
    m = meta(g, k); p = around(g, L, k, "in-paper")
    return "%s  [%s%s]  %s%s" % (k, g["nodes"][p[0]]["label"] if p else m["type"], ", n=%s" % m["n"] if m.get("n") else "", m.get("text", ""), "  (strength: %s)" % m["strength"] if m.get("strength") else "")


def search(g, L, a):
    want = [w.lower() for w in a.words.split()]; hits = []
    for k, n in g["nodes"].items():
        m = n["metadata"]
        if m["type"] != a.kind: continue
        p = around(g, L, k, "in-paper"); pm = meta(g, p[0]) if p else m; people = [g["nodes"][x]["label"] for x in around(g, L, k, "studied-in")]
        about = [g["nodes"][x]["label"] for x in around(g, L, k, "about")]
        text = n["label"] + " " + m.get("text", "") + " " + " ".join(people + about) + " " + str(pm.get("title", "")) + " " + str(pm.get("authors", ""))
        if a.all_fields: text += " " + " ".join(str(v) for v in m.values())
        text = text.lower()
        if not all(w in text for w in want): continue
        if a.people and not any(a.people.lower() in x.lower() for x in people): continue
        year = pm.get("year") or 0
        if a.first and year < a.first or a.last and year > a.last: continue
        if a.min_n and (m.get("n") or 0) < a.min_n: continue
        if a.strength and m.get("strength") != a.strength: continue
        hits.append((-sum((n["label"] + " " + m.get("text", "")).lower().count(w) for w in want), k))
    return [k for _, k in sorted(hits)]


def show(g, L, k):
    if k not in g["nodes"]: sys.exit("No box called %s. Use search to find its id." % k)
    n, m = g["nodes"][k], meta(g, k); print("%s  (%s, %s)" % (n["label"], m["type"], k))
    for f, v in m.items():
        if f not in ("type",) and v not in (None, "", []): print("  %s: %s" % (f, v))
    print("Links:")
    for t, e, fwd in sorted(L[k], key=lambda x: COST.get(x[1]["relation"], 9)):
        x = e.get("metadata", {}); value = " ".join(str(x[f]) for f in ("value", "unit", "group") if x.get(f) not in (None, "")); print("  %s %s %s \"%s\"%s%s" % ("->" if fwd else "<-", e["relation"], t, g["nodes"][t]["label"], " (%s)" % x["strength"] if x.get("strength") and e["relation"] in FINDING_LINKS else ": " + value if value else "", "  %s [%s]" % (x["reason"], x.get("source", "")) if x.get("reason") else ""))


def grade(es):
    """How much a chain says. 1: findings that bear on each other. 2: the same topic or measure, so they can be compared. 0: nothing."""
    if any(e["relation"] in LOOSE for e in es) or sum(e["relation"] not in FINDING_LINKS for e in es) > 2 or len(es) > 4: return 0   # one shared topic at most
    return 1 if all(e["relation"] in FINDING_LINKS for e in es) else 2


def connect(g, L, a, b, many=12):
    for k in (a, b):
        if k not in g["nodes"]: sys.exit("No box called %s." % k)
    found, heap, tick = [], [(0, 0, [a], [])], 0
    seen = collections.Counter()
    while heap and len(found) < many:
        cost, _, path, es = heapq.heappop(heap); k = path[-1]
        if k == b: found.append((cost, path, es)); continue
        seen[k] += 1
        if seen[k] > many or len(path) > 6: continue
        for t, e, fwd in L[k]:
            if t not in path: tick += 1; heapq.heappush(heap, (cost + COST.get(e["relation"], 9), tick, path + [t], es + [e]))
    return found


def main():
    p = argparse.ArgumentParser(description=__doc__); p.add_argument("--file", help="a copy of graph.json"); s = p.add_subparsers(dest="cmd", required=True)
    s.add_parser("about"); q = s.add_parser("search"); q.add_argument("words"); q.add_argument("--kind", default="finding"); q.add_argument("--people"); q.add_argument("--from", dest="first", type=int); q.add_argument("--to", dest="last", type=int)
    q.add_argument("--min-n", type=int); q.add_argument("--strength", choices=["strong", "some", "weak", "none"]); q.add_argument("--all-fields", action="store_true", help="also look in the numbers, limits, who and design"); q.add_argument("--limit", type=int, default=20); q.add_argument("--json", action="store_true")
    q = s.add_parser("show"); q.add_argument("id"); q.add_argument("--json", action="store_true"); q = s.add_parser("connect"); q.add_argument("a"); q.add_argument("b"); q.add_argument("--json", action="store_true")
    q = s.add_parser("gaps"); q.add_argument("words", nargs="?", default=""); q = s.add_parser("ideas"); a = p.parse_args(); g = load(a.file); L = links(g); js = getattr(a, "json", False)
    if a.cmd == "about":
        m = g["metadata"]; print(g["label"]); print(m["summary"]); print("Read by:", m["readBy"]); c = m["checked"]; print("Checked: another AI agent checked %s of %s findings. It found %s wrong and %s with small slips; all were fixed. Checked by a person: %s." % (c["byAgent"], c["findings"], str(c["errors"]).split(" of ")[0], c["smallSlips"], c["byPerson"])); print("Licence:", m["licence"]); print("Boxes:", dict(collections.Counter(n["metadata"]["type"] for n in g["nodes"].values())))
    elif a.cmd == "search":
        hits = search(g, L, a)
        if js: print(json.dumps([dict(id=k, label=g["nodes"][k]["label"], **meta(g, k)) for k in hits[:a.limit]], ensure_ascii=False, indent=1)); return
        print("%d found%s. Read by AI, not checked by a person." % (len(hits), ", first %d" % a.limit if len(hits) > a.limit else "")); [print("-", line(g, L, k)) for k in hits[:a.limit]]
    elif a.cmd == "show":
        print(json.dumps(g["nodes"][a.id], ensure_ascii=False, indent=1)) if js and a.id in g["nodes"] else show(g, L, a.id)
    elif a.cmd == "connect":
        chains = connect(g, L, a.a, a.b); real = [c for c in chains if grade(c[2])][:5]
        if js: print(json.dumps([dict(path=c[1], links=[e["relation"] for e in c[2]], loose=c not in real) for c in chains], ensure_ascii=False, indent=1)); return
        if not real: print("No real connection found. " + ("" if not chains else "They meet only in an untested idea of ours:" if any(e["relation"] == "idea-from" for e in chains[0][2]) else "The nearest thing says little: a shared group of people, method or cited paper, or a long way round:"))
        for cost, path, es in real or chains[:1]:
            print("\n" + {1: "Findings that bear on each other.", 2: "Same topic or measure: worth comparing, but no one has linked them.", 0: "Not a connection."}[grade(es)])
            print("From \"%s\" to \"%s\", steps: %d" % (g["nodes"][path[0]]["label"], g["nodes"][path[-1]]["label"], len(es)))
            for e in es: x = e.get("metadata", {}); print("   \"%s\"  --%s-->  \"%s\"%s" % (g["nodes"][e["source"]]["label"], e["relation"], g["nodes"][e["target"]]["label"], "\n        why: %s [%s]" % (x["reason"], x.get("source", "")) if x.get("reason") else ""))
    elif a.cmd == "gaps":
        w = a.words.lower().split(); hits = [k for k, n in g["nodes"].items() if n["metadata"]["type"] == "gap" and all(x in (n["label"] + n["metadata"]["text"]).lower() for x in w)]
        print("%d gaps. They are about the papers in this file only, not all research." % len(hits)); [print("-", meta(g, k)["text"]) for k in hits]
    else:
        for k, n in g["nodes"].items():
            if n["metadata"]["type"] == "idea": m = n["metadata"]; print("- %s  %s\n    %s\n    To test: %s\n    How new: %s. Status: %s" % (k, n["label"], m["text"], m.get("toTest", ""), m.get("novelty", ""), m.get("status", "")))


if __name__ == "__main__":
    main()
