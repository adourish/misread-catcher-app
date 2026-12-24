"""Update, extend or start your own copy of the reading research graph. Standard library only, Python 3.9 or later.
See SKILL.md for the whole routine. Every command that changes a file keeps a backup beside it.

How a copy is kept: `metadata.base` holds our own wording as it was when you got it, and a short fingerprint of each of
our boxes with its links, so the program can tell our part, your additions and your changes apart. Everything you add
carries `addedWith` (the paper's key). The notes on who read what are written again from these after every change."""
import argparse, collections, copy, datetime, difflib, hashlib, http.server, json, os, re, shutil, sys, tempfile, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
SITE = "https://adourish.github.io/misread-catcher/"
URL = SITE + "graph/graph.json"
CODE = "https://github.com/adourish/misread-catcher-app"
NAME = "Misread Catcher research graph"
CREDIT = NAME + ", " + SITE + "graph/ , Creative Commons Attribution 4.0 (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/"
FILL = "FILL IN"
WEIGHT = {"strong": 3, "some": 2, "weak": 1, "none": 0}
READERS = {"AI agent": "an AI agent", "person": "a person"}
CHECKED = ("no", "agent", "person")
BETWEEN = ("supports", "goes-against", "fails-to-repeat", "narrows")
# Labels: the start of the id, and the extra fields each needs.
LABELS = {"concept": ("c-", ["topic"]), "method": ("m-", []), "people": ("g-", ["condition", "age"]), "measure": ("ms-", [])}
PREFIX = {"paper": "p-", "finding": "f-", "gap": "gap-", "feature": "x-", "idea": "i-", "analysis": "a-", "dataset": "d-",
          **{k: v[0] for k, v in LABELS.items()}}
# Each kind of link: from which kinds of box, to which.
REL = {"in-paper": ("finding", "paper"), "uses-method": ("finding analysis", "method"),
       "studied-in": ("finding analysis", "people"), "about": ("finding analysis", "concept"),
       "measures": ("finding analysis", "measure"), "cites": ("paper", "paper"), "same-data": ("paper", "paper"),
       "rests-on": ("feature", "finding"), "goes-against-feature": ("feature", "finding"),
       "gap-in": ("gap", "concept people measure"), "idea-from": ("idea", "finding"), "idea-fills": ("idea", "gap"),
       "uses-data": ("analysis paper", "dataset"), "tests-idea": ("analysis", "idea"), "has-data": ("paper", "dataset"),
       "described-in": ("dataset", "paper"), "could-test": ("dataset", "idea"),
       **{r: ("finding analysis", "finding") for r in BETWEEN}}
NEED = {"paper": "title url read cite", "finding": "numbers section who language design limits strength checked",
        "people": "condition age", "concept": "topic"}
GAP_NOTE = " Added to this copy since: "
CHECKED_HERE = "Checked in this copy, not by Misread Catcher: "
for _s in (sys.stdout, sys.stderr):
    if hasattr(_s, "reconfigure"):
        _s.reconfigure(encoding="utf-8", errors="replace")


def many(n, one, more=None):
    return "%d %s" % (n, one if n == 1 else more or one + "s")


def some(items, most=6):
    items = list(items)
    return ", ".join(items[:most]) + (" and %d more" % (len(items) - most) if len(items) > most else "")


# ---------- files ----------
def today():
    return datetime.date.today().isoformat()


def parse(raw, name):
    """JSON as a browser would take it: no NaN, no key twice, no broken characters."""
    def pairs(ps):
        d = dict(ps)
        if len(d) != len(ps):
            twice = [k for k, n in collections.Counter(k for k, _ in ps).items() if n > 1][0]
            sys.exit("%s: \"%s\" is there twice in one place. Take one out." % (name, twice))
        return d

    def odd(x):
        sys.exit("%s: %s is not a value JSON allows. Use null." % (name, x))
    try:
        d = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=pairs, parse_constant=odd)
        json.dumps(d, ensure_ascii=False).encode("utf-8")
        return d
    except json.JSONDecodeError as e:
        sys.exit("%s is not valid JSON: line %d, column %d: %s. Often a comma is missing, or there is one too many."
                 % (name, e.lineno, e.colno, e.msg))
    except (UnicodeError, RecursionError) as e:
        sys.exit("%s can't be read as text (UTF-8): %s" % (name, e))


def read(path):
    if not os.path.isfile(path):
        sys.exit("Not found: " + path)
    with open(path, "rb") as f:
        return f.read()


def load(path):
    d = parse(read(path), path)
    g = d.get("graph") if isinstance(d, dict) else None
    if not isinstance(g, dict) or not isinstance(g.get("nodes"), dict) or not isinstance(g.get("edges"), list) \
            or not isinstance(g.setdefault("metadata", {}), dict):
        sys.exit(path + " is not a research graph: it needs \"graph\", with \"metadata\", \"nodes\" and \"edges\" in it.")
    bad = shape(g)
    if bad:
        tell(bad)
        sys.exit("%s has %s that must be mended by hand first." % (path, many(len(bad), "problem")))
    return g


def shape(g):
    """What the rest of this program and the graph page both take for granted."""
    bad = []
    for k, n in g["nodes"].items():
        if not isinstance(n, dict) or not isinstance(n.get("metadata"), dict) or not isinstance(n.get("label"), str) \
                or not isinstance(n["metadata"].get("type"), str):
            bad.append("%s: a box needs a label (text), and metadata with a type" % k)
    for i, e in enumerate(g["edges"], 1):
        if not isinstance(e, dict) or not all(isinstance(e.get(f), str) for f in ("source", "target", "relation")) \
                or not isinstance(e.setdefault("metadata", {}), dict):
            bad.append("link number %d: needs source, target and relation as text" % i)
    return bad


def not_ours(path):
    a, b = (os.path.normcase(os.path.realpath(p)) for p in (path, os.path.join(REPO, "research", "graph.json")))
    if a == b:
        sys.exit("That is the repository's own file, which this program never changes. Make your own copy first:\n"
                 "  python scripts/update.py latest my-graph.json")


def write(path, g):
    """A backup, then the new file in one step, so a stop halfway can't spoil it."""
    not_ours(path)
    folder = os.path.dirname(os.path.abspath(path))
    if not os.path.isdir(folder):
        sys.exit("There is no folder " + folder)
    tmp = None
    try:
        if os.path.isfile(path):
            stem = "%s.backup-%s" % (path, datetime.datetime.now().strftime("%Y%m%d-%H%M%S"))
            backup, i = stem, 2
            while os.path.exists(backup):
                backup, i = "%s-%d" % (stem, i), i + 1
            shutil.copyfile(path, backup)
            print("Backup of the old file: " + backup)
        fd, tmp = tempfile.mkstemp(dir=folder, suffix=".tmp")
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
            json.dump({"graph": g}, f, ensure_ascii=False, indent=1)
        if os.path.exists(path):
            shutil.copymode(path, tmp)
        elif os.name != "nt":
            os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    except OSError as e:
        sys.exit("Could not write %s: %s" % (path, e))
    finally:
        if tmp and os.path.exists(tmp):
            os.remove(tmp)
    print("Wrote " + path)


def download():
    print("Downloading " + URL)
    try:
        ask = urllib.request.Request(URL, headers={"User-Agent": "update-research-graph"})
        with urllib.request.urlopen(ask, timeout=60) as r:
            raw = r.read(100_000_001)
        if len(raw) > 100_000_000:
            raise ValueError("the file is far bigger than it should be")
    except Exception as e:
        sys.exit("Could not get the graph (%s). Nothing was changed. Check the internet connection, or download it in a "
                 "browser and give that file with --from." % e)
    d = parse(raw, "The downloaded file")
    g = d.get("graph") if isinstance(d, dict) else None
    if not isinstance(g, dict) or not isinstance(g.get("nodes"), dict) or not g["nodes"] \
            or not isinstance(g.get("edges"), list) or not isinstance(g.get("metadata"), dict) or shape(g):
        sys.exit("What came back is not the research graph. Nothing was changed.")
    return g


def newest(path):
    """Our newest graph, from the site or a file, ready to be a copy."""
    g = load(path) if path else download()
    if kind(g) != "latest" or any(is_added(n) for n in g["nodes"].values()) or not untouched(g):
        sys.exit("%s is not our graph as we published it: it was changed, added to, or made with the start command. "
                 "Get a fresh one with the latest command." % path)
    return refresh(begin(g))


# ---------- our part, your part ----------
def kind(g):
    return g["metadata"].get("base", {}).get("kind", "latest")


def is_added(x):
    return "addedWith" in x["metadata"]


def plain(x):
    """The same text for the same data: a browser writes 6.0 as 6."""
    def whole_numbers(v):
        if isinstance(v, dict):
            return {k: whole_numbers(w) for k, w in v.items()}
        if isinstance(v, list):
            return [whole_numbers(w) for w in v]
        return int(v) if isinstance(v, float) and v.is_integer() else v
    return json.dumps(whole_numbers(x), sort_keys=True, ensure_ascii=False)


def edge_key(e):
    return plain([e["source"], e["relation"], e["target"], e["metadata"]])


def same(a, b):
    """The same graph, whatever order the links are in."""
    rest = lambda g: {k: v for k, v in g.items() if k != "edges"}
    return rest(a) == rest(b) and sorted(map(edge_key, a["edges"])) == sorted(map(edge_key, b["edges"]))


def stand_in(e, end, old, new):
    """Point one end of a link of ours at an added paper that takes our unread box's place, and remember where it went."""
    return {**e, end: new, "metadata": {**e["metadata"], "was": {**e["metadata"].get("was", {}), end: old}}}


def put_back(e, olds=None):
    """The link as it was before (for the boxes in olds, or for all)."""
    was = e["metadata"].get("was")
    if not was:
        return e
    back = {s: k for s, k in was.items() if olds is None or k in olds}
    left = {s: k for s, k in was.items() if s not in back}
    m = {k: v for k, v in e["metadata"].items() if k != "was"}
    return {**e, **back, "metadata": {**m, **({"was": left} if left else {})}}


def our_part(g):
    """Our boxes and links, with everything added taken back out."""
    nodes = {k: n for k, n in g["nodes"].items() if not is_added(n)}
    for k, r in g["metadata"]["base"]["replaced"].items():
        nodes[k] = r["box"]
    for k, n in nodes.items():
        m = n["metadata"]
        if m["type"] == "gap" and GAP_NOTE in str(m.get("text")):
            nodes[k] = {**n, "metadata": {**m, "text": m["text"].split(GAP_NOTE)[0]}}
    return nodes, [put_back(e) for e in g["edges"] if not is_added(e)]


def marks(nodes, edges):
    """A short fingerprint of each box (the first 8 letters) and of the links that start from it (the last 8).
    People's copies hold these, so if this ever works differently, every copy will look changed by hand."""
    out = collections.defaultdict(list)
    for e in edges:
        out[e["source"]].append(edge_key(e))
    h = lambda s: hashlib.sha256(s.encode("utf-8")).hexdigest()[:8]
    return {k: h(plain([n["label"], n["metadata"]])) + h("\n".join(sorted(out[k])))
            for k, n in nodes.items()}


def begin(g, how="latest"):
    """Remember our part as it is now, once."""
    M = g["metadata"]
    if "base" not in M:
        M["base"] = {"kind": how, "from": URL, "label": g.get("label") or "Research graph", "readBy": M.get("readBy", ""),
                     "licence": M.get("licence", ""), "trust": M.get("trust") or [], "marks": marks(g["nodes"], g["edges"]),
                     "trimmed": [], "replaced": {}}
    return g


def by_hand(k, now, was, trimmed):
    """Did someone change this box of ours? A box that only lost links, because the other end was taken out, doesn't count."""
    return now[k][:8] != was[k][:8] if k in trimmed else now[k] != was[k]


def changes(g):
    """(our boxes changed by hand, our boxes taken out, boxes made by hand)"""
    B = g["metadata"]["base"]
    was, now = B["marks"], marks(*our_part(g))
    return ([k for k in now if k in was and by_hand(k, now, was, B["trimmed"])], [k for k in was if k not in now],
            [k for k in now if k not in was])


def untouched(g):
    """Is this copy just what we published?"""
    if "base" not in g["metadata"]:
        return True
    return not additions(g) and not any(changes(g)) and same(g, refresh(copy.deepcopy(g)))


def additions(g):
    """Each added paper, with counts from the boxes themselves."""
    of = collections.defaultdict(list)
    for n in g["nodes"].values():
        if n["metadata"]["type"] == "finding" and is_added(n):
            of[n["metadata"]["addedWith"]].append(n["metadata"].get("checked"))
    return [{"key": m["addedWith"], "paper": n["label"], "findings": len(of[m["addedWith"]]),
             "checkedByAgent": of[m["addedWith"]].count("agent"), "checkedByPerson": of[m["addedWith"]].count("person"),
             "notChecked": of[m["addedWith"]].count("no"),
             **{f: m.get(f, "not stated") for f in ("addedBy", "readBy", "addedOn", "licence")}}
            for n in g["nodes"].values() for m in [n["metadata"]] if m["type"] == "paper" and is_added(n)]


def refresh(g):
    """Write everything that follows from the boxes: counts, who read what, credit, and the notes on gaps."""
    M, N = g["metadata"], g["nodes"]
    B, own = M["base"], kind(g) != "latest"
    used = {e["target"] for e in g["edges"]}   # a label that came with a paper goes when nothing uses it any more
    for k in [k for k, n in N.items() if is_added(n) and n["metadata"]["type"] in LABELS and k not in used]:
        del N[k]
    add, (edited, gone, made) = additions(g), changes(g)
    M.pop("added", None)
    M.pop("changed", None)
    g["label"], M["readBy"], M["licence"], trust = B["label"], B["readBy"], B["licence"], []
    if add:
        M["added"] = add
        total = lambda f: sum(a[f] for a in add)
        reader = lambda a: "read by %s, added by %s" % (READERS.get(a["readBy"], a["readBy"]), a["addedBy"])
        count = "%s from %s" % (many(total("findings"), "finding"), many(len(add), "paper"))
        state = ("The people who added them say that another AI agent checked %d against the paper, a person checked %d, and "
                 "nobody has checked %d." % (total("checkedByAgent"), total("checkedByPerson"), total("notChecked")))
        M["readBy"] = ("%s %s %s, not read or checked by Misread Catcher: %s. %s" % (
            B["readBy"], "This graph has" if own else "Added to this copy:", count,
            "; ".join("%s (%s)" % (a["paper"], reader(a)) for a in add), state)).strip()
        M["licence"] += " %s are not by Misread Catcher. Their terms, from the people who added them: %s." % (
            "The findings here" if own else "The added papers' findings",
            "; ".join("%s: %s" % (a["paper"], a["licence"]) for a in add))
        trust.append({"head": "Findings that are not by Misread Catcher" if own else "Added to this copy, not by Misread Catcher",
                      "text": "%s. Misread Catcher has not read or checked them. %s" % (count, state),
                      "items": ["%s: %s on %s. Not checked by anyone: %d of %s." % (
                          a["paper"], reader(a), a["addedOn"], a["notChecked"], many(a["findings"], "finding")) for a in add]})
    elif own:
        M["readBy"] = "No findings yet."
    if edited or gone or made:
        M["changed"] = {"changedByHand": edited, "takenOut": gone, "madeByHand": made}
        trust.append({"head": "Changes to our part of this copy", "text": "Boxes that differ from what Misread Catcher "
                      "published: %d changed by hand, %d taken out, %d made by hand." % (len(edited), len(gone), len(made))})
    if (add or "changed" in M) and not own:
        g["label"] += " (a changed copy)"
    M["trust"] = trust + B["trust"]
    fs = [n["metadata"].get("checked") for n in N.values() if n["metadata"]["type"] == "finding"]
    M.setdefault("checked", {}).update({"findings": len(fs), "byAgent": fs.count("agent"), "byPerson": fs.count("person")})
    # A box that says "we found nothing" is out of date once an added finding fills it.
    has = collections.defaultdict(set)
    for e in g["edges"]:
        if e["source"] in N and is_added(N[e["source"]]) and N[e["source"]]["metadata"]["type"] == "finding":
            has[e["source"]].add(e["target"])
    for n in N.values():
        m = n["metadata"]
        if m["type"] == "gap" and isinstance(m.get("text"), str):
            want = {m[f] for f in ("concept", "people", "measure") if m.get(f)}
            hit = sorted(f for f, to in has.items() if want and want <= to)
            m["text"] = m["text"].split(GAP_NOTE)[0] + (GAP_NOTE + ", ".join(hit) + "." if hit else "")
    return g


def take_out(g, key):
    """Remove an added paper, its findings and its links, and put back our unread box if it stood in for one.
    Returns the links that came from elsewhere and pointed at it."""
    N, R = g["nodes"], g["metadata"]["base"]["replaced"]
    gone = {k for k, n in N.items() if n["metadata"].get("addedWith") == key and n["metadata"]["type"] in ("paper", "finding")}
    back = {k: r["box"] for k, r in R.items() if r["by"] in gone}
    foreign, keep = [], []
    for e in g["edges"]:
        if e["metadata"].get("addedWith") != key:
            e = put_back(e, back)
            (foreign if e["source"] in gone or e["target"] in gone else keep).append(e)
    for k in gone:
        del N[k]
    for k in back:
        del R[k]
    N.update(back)
    g["edges"] = keep
    return foreign


# ---------- the paper file ----------
HELP = {
    "added": {
        "by": "Who adds this: a group or a role, such as 'a reading lab in Leeds'. It is shown with the paper, so leave out private names.",
        "readBy": "Who read the paper and wrote the findings: 'AI agent' or 'person'.",
        "licence": "How others may use your wording, such as 'CC BY 4.0'. Leave 'not stated' if you have not decided."},
    "paper": {
        "key": "First author and year, small letters and digits only, such as smith2020.",
        "short": "The short name people will see, such as 'Smith 2020'.",
        "authors": "All the authors.", "year": "A number, without quotes.", "title": "The full title.",
        "venue": "The journal or conference, with volume and pages.",
        "doi": "Only the DOI, such as 10.1371/journal.pone.0000000. Empty if there is none.",
        "url": "A legal page to read it on, starting with https://.", "cite": "The full reference.",
        "read": "How much was really read: full, part or summary.",
        "about": "One plain sentence on what the paper is about.",
        "readNote": "Anything to know about the reading. May be empty.",
        "differs": "Places where the paper disagrees with itself: [{\"what\": \"...\", \"here\": \"Table 2\", \"there\": \"text, p. 7\"}]. Usually empty."},
    "findings": {
        "n_in_paper": "1, 2, 3 and so on. Never use a number again for another finding.",
        "label": "The finding in 3 to 8 plain words.", "text": "One plain sentence, in your own words.",
        "numbers": "The exact numbers and test results, or 'no numbers given'.",
        "section": "The heading it is under.", "page": "The page, as text. Empty if the copy has no pages.",
        "sectionUrl": "A link that opens at the section (it has # in it). Empty if there is none.",
        "linkTested": "The day you opened that link and it worked, such as 2026-01-31. Empty without a link.",
        "n": "How many people this finding rests on: a whole number, or null if not given.",
        "who": "Who took part: how many, ages, and how a diagnosis was decided.", "language": "The language they read.",
        "design": "How the study was set up.", "limits": "Limits, the authors' and yours.",
        "strength": "Your judgement of the evidence: strong, some, weak or none.",
        "concepts": "What it is about: ids of subject labels, the main one first. The labels command lists them.",
        "people": "Ids of groups of people.", "methods": "Ids of methods.",
        "measures": "What was measured, one entry for each group or condition. May be []. value: a number or null. "
                    "comparable: true only if the value and unit mean the same as in other studies.",
        "models": "Only for g-ai-models: the AI models tested, as a list. Then n is null.",
        "checked": "'no' until someone who did not write it has checked it against the paper. Then 'agent' (another AI agent) or 'person'.",
        "checkNote": "What the check looked at and found, such as 'numbers match Table 2'. Needed when checked is not 'no'."},
    "newLabels": "Labels the graph does not have yet: [{\"id\": \"c-line-length\", \"label\": \"Line length\", \"text\": "
                 "\"One plain sentence.\", \"topic\": \"Fonts and layout\"}]. Ids start with c- (subject, needs topic), g- (people, needs "
                 "condition, such as dyslexia, adhd, none or unknown, and age: children, teens, adults or mixed), m- (method) or ms- (measure).",
    "cites": "Keys of papers in the graph that this paper cites, such as [\"rello2013\"].",
    "links": "How a finding here bears on a finding in another paper: [{\"from\": 1, \"relation\": \"supports\", \"to\": "
             "\"f-rello2013-1\", \"strength\": \"weak\", \"reason\": \"A full sentence a scientist could check.\", \"source\": \"ours\", "
             "\"checked\": \"no\"}]. Relations: supports, goes-against, fails-to-repeat, narrows. source: 'authors' if the paper "
             "says so, 'ours' if it is your reading."}
FINDING_TEXT = {"label": 120, "text": 700, "numbers": 2000, "section": 300, "who": 2000, "language": 300, "design": 2000, "limits": 2000}


def template(key):
    F = FILL
    m = re.match(r"([a-z]+)(\d{4}[a-z]?)$", key)
    how = {"what this is": "Fill in every '%s', then run: python scripts/update.py add <your graph> <this file>. "
                           "Anything called _help is only for you, and is not added." % F}
    measure = {"measure": F, "value": None, "valueText": F, "unit": F, "group": F, "condition": "", "comparable": False}
    return {
        "_help": {**how, **{k: v for k, v in HELP.items() if isinstance(v, str)}},
        "added": {"_help": HELP["added"], "by": F, "readBy": F, "licence": "not stated"},
        "paper": {"_help": HELP["paper"], "key": key, "short": "%s %s" % (m.group(1).capitalize(), m.group(2)) if m else F,
                  **{f: F for f in ("authors", "year", "title", "venue")}, "doi": "", "url": F, "cite": F, "read": F,
                  "about": F, "readNote": "", "differs": []},
        "findings": [{"_help": HELP["findings"], "n_in_paper": 1, **{f: F for f in ("label", "text", "numbers", "section")},
                      "page": "", "sectionUrl": "", "linkTested": "", "n": None,
                      **{f: F for f in ("who", "language", "design", "limits", "strength")},
                      "concepts": [F], "people": [F], "methods": [F], "measures": [measure], "checked": "no", "checkNote": ""}],
        "newLabels": [], "cites": [], "links": []}


def web(u):
    return isinstance(u, str) and re.match(r"https?://[^\s\"<>]+$", u) is not None


def day(v):
    try:
        return isinstance(v, str) and re.match(r"\d{4}-\d\d-\d\d$", v) is not None and bool(datetime.date.fromisoformat(v))
    except ValueError:
        return False


def whole(v):
    return isinstance(v, int) and not isinstance(v, bool)


def number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def bare_doi(v):
    return re.sub(r"^(https?://(dx\.)?doi\.org/|doi:\s*)", "", str(v or "").strip(), flags=re.I)


def same_paper(a, b):
    """The same DOI, or the same title when one of them has no DOI."""
    x, y = bare_doi(a.get("doi")).lower(), bare_doi(b.get("doi")).lower()
    if x and y:
        return x == y
    title = lambda m: re.sub(r"\W+", "", str(m.get("title", "")).lower())
    return bool(title(a)) and title(a) == title(b)


def label_kind(k):
    return next((t for t in ("measure", "concept", "method", "people")
                 if isinstance(k, str) and re.match(LABELS[t][0] + r"[a-z0-9]+(-[a-z0-9]+)*$", k)), None)


def label_box(t, x, by, key):
    m = {"type": t, "text": x.get("text"), **{f: x.get(f) for f in LABELS[t][1]}}
    if t == "people":
        m["participant"] = x.get("participant", "people")
    return {"label": x.get("label"), "metadata": {**m, "addedWith": key, "addedBy": by}}


def core(n):
    """A label without the note on who added it."""
    return [n["label"], {k: v for k, v in n["metadata"].items() if k not in ("addedWith", "addedBy")}]


def check_paper(d, g):
    """Everything wrong with a paper file, said plainly. Returns (problems, notes)."""
    bad, notes, N = [], [], g["nodes"]

    def group(x, where, known, quiet=()):
        if not isinstance(x, dict):
            bad.append("%s must be a group of fields: { ... }" % where)
            return {}
        for k in x:
            if not k.startswith("_") and k not in known and k not in quiet:
                near = difflib.get_close_matches(k, known, 1)
                notes.append("%s: the field \"%s\" is not used%s" % (where, k, "; did you mean \"%s\"?" % near[0] if near else ""))
        return x

    def rows(x, where):
        if x is None or isinstance(x, list):
            return x or []
        bad.append("%s must be a list: [ ... ]" % where)
        return []

    def text(x, f, where, empty=False, most=2000):
        v = x.get(f)
        if v is None or v == "":
            if not empty:
                bad.append("%s: %s is missing" % (where, f))
        elif not isinstance(v, str):
            bad.append("%s: %s must be text, in quotes" % (where, f))
        elif FILL in v:
            bad.append("%s: %s still says %s" % (where, f, FILL))
        elif not v.strip():
            bad.append("%s: %s is only spaces" % (where, f))
        elif len(v) > most:
            bad.append("%s: %s is %d letters long, and %d is the most. Say it shorter, in your own words. Never paste in the "
                       "paper's text" % (where, f, len(v), most))
        else:
            return v
        return ""

    def one_of(x, f, where, allowed):
        v = x.get(f)
        if not isinstance(v, str) or v not in allowed:
            says = "" if v in (None, "", FILL) else " (it says %s)" % json.dumps(v, ensure_ascii=False)
            bad.append("%s: %s must be one of: %s%s" % (where, f, ", ".join(allowed), says))
            return ""
        return v

    def check_state(x, where):
        c = one_of({"checked": "no", **x}, "checked", where, CHECKED)
        note = text(x, "checkNote", where, True)
        if c in ("agent", "person") and len(note.split()) < 3:
            bad.append("%s: checked says \"%s\", so checkNote must say what was checked against the paper. If nobody has "
                       "checked it, write \"no\"" % (where, c))

    d = group(d, "the file", ["added", "paper", "findings", "newLabels", "cites", "links"])
    A = group(d.get("added", {}), "added", list(HELP["added"]))
    text(A, "by", "added", most=120)
    one_of(A, "readBy", "added", tuple(READERS))
    text(A, "licence", "added", most=300)

    P = group(d.get("paper", {}), "paper", list(HELP["paper"]), ("venueNote",))
    key = P["key"] if isinstance(P.get("key"), str) else ""
    if not re.match(r"[a-z0-9]+$", key):
        bad.append("paper: key must be small letters and digits only, such as smith2020")
    for f, most in (("short", 60), ("authors", 1000), ("title", 1000), ("venue", 1000), ("cite", 1000), ("about", 600)):
        text(P, f, "paper", most=most)
    text(P, "readNote", "paper", True)
    doi = text(P, "doi", "paper", True)
    if doi and not re.match(r"10\.\d{4,9}/\S+$", bare_doi(doi)):
        bad.append("paper: doi should look like 10.1371/journal.pone.0000000")
    if not whole(P.get("year")) or not 1500 <= P["year"] <= datetime.date.today().year + 1:
        bad.append("paper: year must be a year as a number, such as 2020")
    if not web(P.get("url")):
        bad.append("paper: url must be a web address starting with https://")
    one_of(P, "read", "paper", ("full", "part", "summary"))
    for i, x in enumerate(rows(P.get("differs"), "paper: differs"), 1):
        x = group(x, "paper: differs %d" % i, ["what", "here", "there"])
        for f in ("what", "here", "there"):
            text(x, f, "paper: differs %d" % i)

    # Is it there already, as ours or under another key?
    pid = "p-" + key
    there = N.get(pid)
    mine = there is not None and is_added(there)
    if there and not mine:
        bad.append("paper: %s (%s) is one of our papers, and this program doesn't write over it. If a finding of ours is wrong, "
                   "please tell us: %s/issues . To put your own reading in your copy instead, first run: remove <graph> %s"
                   % (pid, there["label"], CODE, key))
    elif there and not same_paper(there["metadata"], P):
        bad.append("paper: the key %s already belongs to another paper that was added (%s). Use %sb"
                   % (key, there["metadata"].get("title"), key))
    for k, n in N.items():
        m = n["metadata"]
        if k != pid and m["type"] == "paper" and m.get("read") != "none" and same_paper(m, P):
            bad.append("paper: this paper is in the graph already, as %s (%s)" % (k, n["label"]))

    new = {}
    for i, x in enumerate(rows(d.get("newLabels"), "newLabels"), 1):
        x = group(x, "new label %d" % i, ["id", "label", "text", "topic", "condition", "age", "participant"])
        k, t = x.get("id"), label_kind(x.get("id"))
        if not t:
            bad.append("new label %d: id must start with c-, g-, m- or ms-, and hold only small letters, digits and hyphens" % i)
            continue
        where = "new label " + k
        if k in new:
            bad.append("%s is there twice" % where)
        for f in ["label", "text"] + LABELS[t][1]:
            text(x, f, where, most=80 if f != "text" else 300)
        if len(str(x.get("label")).split()) > 8:
            bad.append("%s: its label has more than 8 words" % where)
        if "participant" in x:
            one_of(x, "participant", where, ("people", "AI model"))
        new[k] = label_box(t, x, A.get("by"), key)
        if k in N and N[k]["metadata"].get("addedWith") != key and core(N[k]) != core(new[k]):
            bad.append("%s: the graph has a label with this id already (\"%s\"), and it differs from yours. Use that one, or "
                       "choose another id" % (where, N[k]["label"]))
    boxes = {**N, **new}
    kinds = {k: n["metadata"]["type"] for k, n in boxes.items()}
    used = set()

    def label(v, t, where):
        if not isinstance(v, str) or FILL in v or not v:
            bad.append("%s: give the id of a label. The labels command lists them" % where)
            return
        used.add(v)
        if kinds.get(v) != t:
            near = difflib.get_close_matches(v, [k for k, x in kinds.items() if x == t], 2, .5)
            bad.append("%s: there is no such label as %s%s. The labels command lists them, or describe a new one in newLabels"
                       % (where, v, " (close: %s)" % ", ".join(near) if near else ""))

    F, seen = rows(d.get("findings"), "findings"), set()
    if not F:
        bad.append("findings: at least one is needed")
    for i, f in enumerate(F, 1):
        where = "finding %d" % i
        f = group(f, where, list(HELP["findings"]), ("where", "sectionId", "pdfPage"))
        no = f.get("n_in_paper")
        if not whole(no) or no < 1:
            bad.append("%s: n_in_paper must be 1, 2, 3 and so on" % where)
            no = None
        elif no in seen:
            bad.append("%s: n_in_paper %d is used twice" % (where, no))
        else:
            seen.add(no)
            where = "finding %d" % no
        for x, most in FINDING_TEXT.items():
            text(f, x, where, most=most)
        if isinstance(f.get("label"), str) and FILL not in f["label"] and len(f["label"].split()) > 8:
            bad.append("%s: label has more than 8 words" % where)
        if not whole(f.get("page")):
            text(f, "page", where, True, 60)
        one_of(f, "strength", where, tuple(WEIGHT))
        if f.get("n") is not None and (not whole(f["n"]) or f["n"] < 0):
            bad.append("%s: n must be a whole number of people, or null" % where)
        if f.get("sectionUrl"):
            if not web(f["sectionUrl"]) or "#" not in f["sectionUrl"]:
                bad.append("%s: sectionUrl must start with https:// and have a # part that opens at the section. Leave it empty "
                           "if there is none" % where)
            if not day(f.get("linkTested")):
                bad.append("%s: open the link in sectionUrl, and write the day it worked in linkTested, such as %s" % (where, today()))
        for field, t in (("concepts", "concept"), ("people", "people"), ("methods", "method")):
            ids = rows(f.get(field), "%s: %s" % (where, field))
            if not ids:
                bad.append("%s: %s needs at least one label" % (where, field))
            if len({str(v) for v in ids}) != len(ids):
                bad.append("%s: %s has the same label twice" % (where, field))
            for v in ids:
                label(v, t, "%s: %s" % (where, field))
        for j, m in enumerate(rows(f.get("measures"), where + ": measures"), 1):
            w = "%s, measure %d" % (where, j)
            m = group(m, w, ["measure", "value", "valueText", "unit", "group", "condition", "comparable"])
            label(m.get("measure"), "measure", w)
            for x in ("valueText", "unit", "group"):
                text(m, x, w, most=600)
            text(m, "condition", w, True, 600)
            if m.get("value") is not None and not number(m["value"]):
                bad.append("%s: value must be a number, or null" % w)
            if not isinstance(m.get("comparable", False), bool):
                bad.append("%s: comparable must be true or false, without quotes" % w)
            elif m.get("comparable") and not number(m.get("value")):
                bad.append("%s: comparable is true, so value must be a number" % w)
        if any(about_models(boxes, v) for v in rows(f.get("people"), where)):
            if f.get("n") is not None:
                bad.append("%s: it is about AI models, so n must be null (n counts people)" % where)
            if not isinstance(f.get("models"), list) or not f["models"] or not all(isinstance(v, str) for v in f["models"]):
                bad.append("%s: it is about AI models, so list them in models" % where)
        check_state(f, where)
        # A check stands only for the words that were checked.
        old = N.get("f-%s-%s" % (key, no)) if mine else None
        if old and f.get("checked") in ("agent", "person") and old["metadata"].get("checkNote") == CHECKED_HERE + str(f.get("checkNote")):
            now = {**old["metadata"], "label": old["label"]}
            diff = [x for x in [*FINDING_TEXT, "n", "strength"] if f.get(x) != now.get(x)]
            if diff:
                bad.append("%s: %s changed since it was checked. Have the change checked and say so in checkNote, or set checked "
                           "to \"no\"" % (where, " and ".join(diff)))
    for k in new:
        if k not in used:
            notes.append("new label %s is not used by any finding, so it is left out" % k)

    for v in rows(d.get("cites"), "cites"):
        other = "p-" + re.sub(r"^p-", "", v) if isinstance(v, str) else None
        if other == pid:
            bad.append("cites: a paper can't cite itself")
        elif kinds.get(other) != "paper":
            bad.append("cites: there is no paper with the key %s in the graph. Leave it out" % json.dumps(v, ensure_ascii=False))
    for i, l in enumerate(rows(d.get("links"), "links"), 1):
        where = "link %d" % i
        l = group(l, where, ["from", "relation", "to", "strength", "reason", "source", "checked", "checkNote"])
        if not whole(l.get("from")) or l["from"] not in seen:
            bad.append("%s: from must be the number of a finding in this file" % where)
        to = l.get("to")
        if not isinstance(to, str) or kinds.get(to) != "finding":
            bad.append("%s: there is no finding %s in the graph" % (where, json.dumps(to, ensure_ascii=False)))
        elif to.startswith("f-%s-" % key):
            bad.append("%s: links join findings from different papers" % where)
        one_of(l, "relation", where, BETWEEN)
        one_of(l, "strength", where, tuple(WEIGHT))
        one_of(l, "source", where, ("authors", "ours"))
        reason = text(l, "reason", where, most=900)
        if reason and len(reason.split()) < 6:
            bad.append("%s: the reason must be a full sentence" % where)
        check_state(l, where)
    return bad, notes


def about_models(boxes, k):
    return isinstance(k, str) and k in boxes and boxes[k]["metadata"].get("participant") == "AI model"


def put_in(g, d):
    """Add one checked paper file, in place of the same paper if it was added before.
    Returns (what happened, links that had to go, the unread box of ours it stands in for)."""
    before = copy.deepcopy(g)
    A, P, N = d["added"], d["paper"], g["nodes"]
    key, pid = P["key"], "p-" + P["key"]
    old = N.get(pid)
    mine = {"addedWith": key, "addedBy": A["by"]}
    foreign = take_out(g, key)
    note = "Read by %s and added to this copy by %s. Misread Catcher has not read or checked it." % (READERS[A["readBy"]], A["by"])
    N[pid] = {"label": P["short"], "metadata": {
        "type": "paper", "text": P["about"], **{f: P[f] for f in ("authors", "year", "title", "venue")},
        "doi": bare_doi(P.get("doi")), **{f: P[f] for f in ("url", "read", "cite")},
        "readNote": (note + " " + (P.get("readNote") or "")).strip(),
        **({"differ": [{f: x[f] for f in ("what", "here", "there")} for x in P["differs"]]} if P.get("differs") else {}),
        "readBy": A["readBy"], "licence": A["licence"], "addedOn": old["metadata"]["addedOn"] if old else today(), **mine}}
    # A box of ours for a paper we have not read gives way, and its links move over.
    stood = next((k for k, n in N.items() if k != pid and n["metadata"]["type"] == "paper" and n["metadata"].get("read") == "none"
                  and same_paper(n["metadata"], P)), None)
    if stood:
        give_way(g, stood, pid)
    for x in d.get("newLabels") or []:
        if x["id"] not in N or N[x["id"]]["metadata"].get("addedWith") == key:
            N[x["id"]] = label_box(label_kind(x["id"]), x, A["by"], key)

    def link(s, r, t, **m):
        g["edges"].append({"source": s, "target": t, "relation": r, "metadata": {**m, **mine}})
    for f in d["findings"]:
        fid = "f-%s-%d" % (key, f["n_in_paper"])
        u, checked = f.get("sectionUrl") or "", f.get("checked", "no")
        how = "none" if not u else "text" if "#:~:text=" in u else "page" if "#page=" in u else "anchor"
        people = {"n": None, "models": f["models"]} if any(about_models(N, v) for v in f["people"]) else {"n": f["n"]} if f.get("n") is not None else {}
        N[fid] = {"label": f["label"], "metadata": {
            "type": "finding", **{x: f[x] for x in ("text", "numbers", "section")}, "page": str(f.get("page") or ""),
            **({"sectionUrl": u, "linkTested": f["linkTested"]} if u else {}), "sectionLink": how, **people,
            **{x: f[x] for x in ("who", "language", "design", "limits", "strength")}, "strengthBy": "ours", "year": P["year"],
            "checked": checked,
            "checkNote": CHECKED_HERE + f["checkNote"] if checked != "no" else "Not checked against the paper by anyone.", **mine}}
        s = {"strength": f["strength"], "weight": WEIGHT[f["strength"]], "source": "ours"}
        link(fid, "in-paper", pid, source="authors")
        for field, r in (("methods", "uses-method"), ("people", "studied-in"), ("concepts", "about")):
            for j, v in enumerate(f[field]):
                link(fid, r, v, **s, **({"main": True} if r == "about" and j == 0 else {}))
        for m in f.get("measures") or []:
            link(fid, "measures", m["measure"], **s, value=m.get("value"), valueText=m["valueText"], unit=m["unit"],
                 group=m["group"], condition=m.get("condition") or "", comparable=m.get("comparable", False))
    there = {(e["source"], e["target"]) for e in g["edges"] if e["relation"] == "cites"}
    for v in d.get("cites") or []:
        t = "p-" + re.sub(r"^p-", "", v)
        if t in N and (pid, t) not in there:
            there.add((pid, t))
            link(pid, "cites", t, source="authors")
    for l in d.get("links") or []:
        link("f-%s-%d" % (key, l["from"]), l["relation"], l["to"], strength=l["strength"], weight=WEIGHT[l["strength"]],
             reason="%s (Added by %s, not by Misread Catcher.)" % (l["reason"], A["by"]), source=l["source"],
             checked=l.get("checked", "no"), **({"checkNote": l["checkNote"]} if l.get("checkNote") else {}))
    lost = [e for e in foreign if e["source"] not in N or e["target"] not in N]
    g["edges"] += [e for e in foreign if e["source"] in N and e["target"] in N]
    refresh(g)
    if same(before, g):
        return "same", [], None
    N[pid]["metadata"]["addedOn"] = today()
    refresh(g)
    return "replaced" if old else "added", lost, stood


def give_way(g, ours, pid):
    """An added paper takes the place of our box for the same paper, which we had not read."""
    g["metadata"]["base"]["replaced"][ours] = {"by": pid, "box": g["nodes"].pop(ours)}
    for end in ("source", "target"):
        g["edges"] = [stand_in(e, end, ours, pid) if e[end] == ours else e for e in g["edges"]]


# ---------- checking a whole graph ----------
def check_graph(g):
    """(what is wrong, what is only worth knowing)"""
    bad, notes = shape(g), []
    if bad:
        return bad, notes
    N, M = g["nodes"], g["metadata"]
    kinds = {k: n["metadata"]["type"] for k, n in N.items()}

    def addresses(x, where):   # the page turns these into links, so nothing but a web address may stand in them
        for k, v in x.items() if isinstance(x, dict) else enumerate(x) if isinstance(x, list) else ():
            if isinstance(v, (dict, list)):
                addresses(v, where)
            elif k in ("url", "sectionUrl", "doc", "plan", "code") and isinstance(v, str):
                s = re.match(r"([a-z][a-z0-9+.-]*):", re.sub(r"[\t\r\n]|^[\x00-\x20]+", "", v), re.I)
                if s and s.group(1).lower() not in ("http", "https"):
                    bad.append("%s: %s is not a web address (it starts with %s:)" % (where, k, s.group(1)))
    for k, n in N.items():
        m = n["metadata"]
        t = m["type"]
        addresses(m, k)
        if t not in PREFIX:
            bad.append("%s: the page doesn't know this kind of box: %s" % (k, t))
            continue
        if not re.match(PREFIX[t] + r"[a-z0-9-]+$", k):
            bad.append("%s: its id must start with %s and hold only small letters, digits and hyphens" % (k, PREFIX[t]))
        if not n["label"].strip() or not isinstance(m.get("text"), str) or not m["text"]:
            bad.append("%s: label and text are needed" % k)
        for f in NEED.get(t, "").split():
            if m.get(f) in (None, ""):
                bad.append("%s: %s is missing" % (k, f))
        for f, v in m.items():   # the page goes through a few fields as lists, and shows the rest as text
            if f in ("contents", "models", "differ", "describedIn", "changes"):
                inner = str if f in ("contents", "models") else dict
                if not isinstance(v, list) or not all(isinstance(x, inner) for x in v):
                    bad.append("%s: %s must be a list of %s" % (k, f, "texts" if inner is str else "groups of fields"))
            elif isinstance(v, (dict, list)) and (t, f) != ("analysis", "dataset"):
                bad.append("%s: %s must be text or a number" % (k, f))
        if t == "paper" and m.get("read") not in ("full", "part", "summary", "none"):
            bad.append("%s: read must be full, part, summary or none" % k)
        if t == "finding":
            if m.get("checked") not in CHECKED:
                bad.append("%s: checked must be no, agent or person" % k)
            elif m["checked"] != "no" and not m.get("checkNote"):
                bad.append("%s: it says it was checked, but not what was found (checkNote)" % k)
            if m.get("strength") not in WEIGHT:
                bad.append("%s: strength must be strong, some, weak or none" % k)
            if m.get("n") is not None and not whole(m["n"]):
                bad.append("%s: n must be a whole number" % k)
            if not isinstance(m.get("page", ""), str):
                bad.append("%s: page must be text" % k)
            if m.get("sectionLink") not in (None, "none") and not re.match("https?://", str(m.get("sectionUrl"))):
                bad.append("%s: sectionUrl is missing or is not a web address" % k)
    papers, about, main, seen = collections.Counter(), collections.Counter(), collections.Counter(), set()
    for e in g["edges"]:
        s, r, t, m = e["source"], e["relation"], e["target"], e["metadata"]
        where = "link %s %s %s" % (s, r, t)
        lost = [x for x in (s, t) if x not in N]
        if lost:
            bad.append("%s: there is no box %s" % (where, " or ".join(lost)))
            continue
        if r not in REL:
            bad.append("%s: the page doesn't know this kind of link" % where)
            continue
        if kinds[s] not in REL[r][0].split() or kinds[t] not in REL[r][1].split():
            bad.append("%s: this kind of link goes from %s to %s" % (where, *(x.replace(" ", " or ") for x in REL[r])))
        if s == t:
            bad.append("%s: a box linked to itself" % where)
        if m.get("source") not in ("authors", "ours"):
            bad.append("%s: source must be authors or ours" % where)
        if "strength" in m and (m["strength"] not in WEIGHT or m.get("weight") != WEIGHT[m["strength"]]):
            bad.append("%s: strength and weight don't match" % where)
        if r in BETWEEN:
            if not isinstance(m.get("reason"), str) or len(m["reason"].split()) < 6:
                bad.append("%s: the reason must be a full sentence" % where)
            if m.get("checked") not in CHECKED:
                bad.append("%s: checked must be no, agent or person" % where)
        if r == "measures" and any(m.get(f) in (None, "") for f in ("valueText", "unit", "group", "comparable")):
            bad.append("%s: needs valueText, unit, group and comparable" % where)
        if edge_key(e) in seen:
            bad.append("%s: is there twice" % where)
        seen.add(edge_key(e))
        papers[s] += r == "in-paper"
        about[s] += r == "about"
        main[s] += r == "about" and bool(m.get("main"))
    fs = [k for k, t in kinds.items() if t == "finding"]
    for k in fs:
        if papers[k] != 1:
            bad.append("%s: must be in exactly one paper, and is in %d" % (k, papers[k]))
        if about[k] and main[k] != 1:
            bad.append("%s: exactly one of its subjects must be the main one" % k)
        if not about[k]:
            notes.append("%s has no subject, so the page puts it under \"Other findings\"" % k)
    c = M.get("checked") if isinstance(M.get("checked"), dict) else {}
    states = [N[k]["metadata"].get("checked") for k in fs]
    for f, v in (("findings", len(fs)), ("byAgent", states.count("agent")), ("byPerson", states.count("person"))):
        if c.get(f) != v:
            bad.append("the count checked.%s in the metadata is %s, and should be %d" % (f, c.get(f), v))
    if M.get("format") != "notes-graph/1":
        bad.append("metadata.format must be notes-graph/1")
    for f in ("built", "readBy", "licence"):
        if not isinstance(M.get(f), str):
            bad.append("metadata.%s is missing" % f)
    tr = M.get("trust", [])
    if not isinstance(tr, list) or not all(isinstance(x, dict) and isinstance(x.get("head"), str)
                                           and isinstance(x.get("items", []), list) for x in tr):
        bad.append("metadata.trust must be a list of {head, text, items}")
    if NAME not in str(M.get("licence")):
        bad.append("the credit line for the %s is gone from metadata.licence, and its licence asks for it" % NAME)
    if not any(t in ("concept", "finding", "gap", "feature") for t in kinds.values()):
        notes.append("there are no subjects or findings yet, so the page has nothing to draw. Add a paper first")
    size = collections.Counter(N[e["target"]]["metadata"].get("topic") for e in g["edges"]
                               if e["relation"] == "about" and e["metadata"].get("main") and e["target"] in N)
    for t, n in size.items():
        if n > 50:
            notes.append("the topic \"%s\" has %d findings. Past about 50 it is hard to read on the page: think about splitting it" % (t, n))
    no = [k for k in fs if N[k]["metadata"].get("checked") == "no"]
    if no:
        notes.append("%s not checked by anyone: %s" % (many(len(no), "finding"), some(no, 12)))
    return bad, notes


def tell(bad, notes=(), where=""):
    for x in bad[:60]:
        print("PROBLEM  " + where + x)
    if len(bad) > 60:
        print("         and %d more" % (len(bad) - 60))
    for x in notes:
        print("note     " + where + x)


def counts(g):
    a, n = additions(g), sum(n["metadata"]["type"] == "finding" for n in g["nodes"].values())
    print("%d boxes, %d links, %s. Of these, added and not by Misread Catcher: %s, %s." % (
        len(g["nodes"]), len(g["edges"]), many(n, "finding"), many(len(a), "paper"), many(sum(x["findings"] for x in a), "finding")))


def finish(g, path, before):
    """Write the graph, unless this change broke something. `before`: what was wrong with it already."""
    bad, notes = check_graph(g)
    old = [x for x in bad if x in before]   # most likely a newer kind of box than this program knows
    bad = [x for x in bad if x not in before]
    if old:
        notes = old[:5] + ["these %s were in the graph before. If they are in our own part, get the newest copy of this skill: %s"
                           % (many(len(old), "problem"), CODE)] + notes
    if bad:
        tell(bad)
        sys.exit("The result would have %s, so nothing was written." % many(len(bad), "problem"))
    write(path, g)
    counts(g)
    tell([], notes)


# ---------- the commands ----------
def c_latest(a):
    not_ours(a.file)
    new = newest(a.source)
    if os.path.isfile(a.file) and not a.force:
        old = load(a.file)
        if same(old, new):
            print("%s is already our newest graph (built %s)." % (a.file, new["metadata"]["built"]))
            return
        if "base" not in old["metadata"] or kind(old) != "latest" or not untouched(old):
            sys.exit("%s was left alone: it has changes in it, or was not made by this program.\n"
                     "To keep your changes and add our news, get our newest under another name, then merge:\n"
                     "  python scripts/update.py latest newest.json\n  python scripts/update.py merge %s newest.json\n"
                     "To throw your changes away, add --force (a backup is kept)." % (a.file, a.file))
    finish(new, a.file, check_graph(new)[0])
    print("Our graph, built %s. Credit: %s" % (new["metadata"]["built"], CREDIT))


def c_start(a):
    not_ours(a.file)
    if os.path.exists(a.file) and not a.force:
        sys.exit("%s is there already. Choose another name, or add --force (a backup is kept)." % a.file)
    nodes = {}
    if not a.bare:
        local = os.path.join(REPO, "research", "graph.json")
        nodes = {k: n for k, n in newest(a.source or (local if os.path.isfile(local) else None))["nodes"].items()
                 if n["metadata"]["type"] in LABELS}
    credit = ("The labels (subjects, methods, groups of people and measures) come from the " if nodes
              else "Made with the tools of the ") + CREDIT + "."
    g = {"id": "my-research-graph", "label": a.title, "type": "research", "directed": True, "metadata": {
        "format": "notes-graph/1", "built": today(),
        "summary": "Single findings from studies, where each one is in its paper, and how they connect.",
        "readBy": "", "licence": credit, "trust": [],
        "checked": {"findings": 0, "byAgent": 0, "byPerson": 0, "errors": "an unknown number", "smallSlips": "an unknown number",
                    "note": "Each finding's checkNote says what was checked."}}, "nodes": nodes, "edges": []}
    finish(refresh(begin(g, "bare" if a.bare else "start")), a.file, [])
    print("A new graph with %s and no findings. Next: python scripts/update.py template <key>"
          % ("no labels" if a.bare else many(len(nodes), "label")))


def c_template(a):
    if not re.match(r"[a-z0-9]+$", a.key):
        sys.exit("The key must be small letters and digits only: first author and year, such as smith2020.")
    out = a.out or a.key + ".json"
    try:
        with open(out, "x", encoding="utf-8", newline="\n") as f:
            f.write(json.dumps(template(a.key), ensure_ascii=False, indent=1) + "\n")
    except FileExistsError:
        sys.exit("%s is there already, and was left alone." % out)
    except OSError as e:
        sys.exit("Could not write %s: %s" % (out, e))
    print("Wrote %s. Fill in every \"%s\", then: python scripts/update.py add <your graph> %s" % (out, FILL, out))


def c_labels(a):
    g, words = load(a.graph), a.words.lower().split()
    heads = {"concept": "Subjects (concepts)", "method": "Methods", "people": "Groups of people", "measure": "Measures"}
    for t in LABELS:
        found = []
        for k, n in g["nodes"].items():
            m = n["metadata"]
            line = "%s  %s%s: %s" % (k, n["label"], " [topic: %s]" % m["topic"] if m.get("topic") else "", m.get("text"))
            if m["type"] == t and all(w in line.lower() for w in words):
                found.append((str(m.get("topic", "")), line))
        if found:
            print("\n%s:" % heads[t])
            for _, line in sorted(found):
                print("  " + line)


def c_add(a):
    not_ours(a.out or a.graph)
    g, wrong, said, news = begin(load(a.graph)), 0, [], False
    before = check_graph(g)[0]
    for p in a.papers:   # all or nothing: one bad file stops the lot
        d = parse(read(p), p)
        bad, notes = check_paper(d, g)
        tell(bad, notes, p + ": ")
        wrong += len(bad)
        if bad:
            continue
        what, lost, stood = put_in(g, d)
        news = news or what != "same"
        key, states = d["paper"]["key"], [f.get("checked", "no") for f in d["findings"]]
        said.append("%s %s: %s, %d not checked by anyone." % (d["paper"]["short"], {
            "same": "is in the graph already, just like this", "added": "added", "replaced": "replaced"}[what],
            many(len(states), "finding"), states.count("no")))
        if what == "same":
            continue
        if stood:
            said.append("  It takes the place of our box for this paper, which we had not read (%s)." % stood)
        said += ["  This link had to go, because its finding is no longer there: %s %s %s" % (e["source"], e["relation"], e["target"]) for e in lost]
        hit = [k for k, n in g["nodes"].items() if n["metadata"]["type"] == "gap" and "f-%s-" % key in n["metadata"]["text"].partition(GAP_NOTE)[2]]
        if hit:
            said.append("  These boxes say \"we found no finding\", and now point to yours: %s" % some(hit))
    if wrong:
        sys.exit("%s. Nothing was written." % many(wrong, "problem"))
    print("\n".join(said))
    if not news and not a.out:
        print("Nothing to change.")
        return
    finish(g, a.out or a.graph, before)


def c_remove(a):
    not_ours(a.out or a.graph)
    g = begin(load(a.graph))
    before = check_graph(g)[0]
    key = re.sub(r"^p-", "", a.key)
    pid, N = "p-" + key, g["nodes"]
    if pid not in N or N[pid]["metadata"]["type"] != "paper":
        mine = some([x["key"] for x in additions(g)], 20)
        sys.exit("There is no paper with the key %s in %s. Papers added to it: %s." % (key, a.graph, mine or "none"))
    name, ours = N[pid]["label"], not is_added(N[pid])
    if ours:   # one of our own papers, with everything that hangs on its findings
        gone = {pid} | {e["source"] for e in g["edges"] if e["relation"] == "in-paper" and e["target"] == pid}
        lost = [e for e in g["edges"] if e["target"] in gone and e["source"] not in gone]
        g["edges"] = [e for e in g["edges"] if e["source"] not in gone and e["target"] not in gone]
        for k in gone:
            del N[k]
        B = g["metadata"]["base"]
        B["trimmed"] = sorted({*B["trimmed"], *(e["source"] for e in lost if not is_added(e))})
    else:
        lost = take_out(g, key)
    refresh(g)
    print("%s taken out, with its findings and links.%s" % (name, " It was one of ours: merge will not bring it back." if ours else ""))
    for e in lost[:20]:
        print("  This link from another box went too: %s %s %s" % (e["source"], e["relation"], e["target"]))
    if len(lost) > 20:
        print("  and %d more" % (len(lost) - 20))
    finish(g, a.out or a.graph, before)


def c_check(a):
    g = load(a.graph)
    bad, notes = check_graph(g)
    tell(bad, notes)
    counts(g)
    if "base" in g["metadata"] and not bad:
        for x, what in zip(changes(g), ("changed by hand", "taken out", "made by hand")):
            if x:
                print("Boxes of our part %s: %d (%s)" % (what, len(x), some(x)))
    if bad:
        sys.exit("%s." % many(len(bad), "problem"))
    print("No problems.")


def c_merge(a):
    not_ours(a.out or a.graph)
    T = load(a.graph)
    if kind(T) != "latest":
        sys.exit("%s was started as its own graph, so there is nothing of ours to update in it. To work with our findings, "
                 "begin with the latest command." % a.graph)
    L = newest(a.latest)
    if str(T["metadata"].get("built")) > str(L["metadata"].get("built")):
        sys.exit("%s (built %s) is older than the graph your copy came from (built %s). Get the newest with the latest command."
                 % (a.latest, L["metadata"]["built"], T["metadata"]["built"]))
    if "base" not in T["metadata"]:
        print("note     your copy was not made by this program, so changes made in it by hand can't be told from our updates. "
              "Ours take their place. The backup keeps the old file.")
    before = copy.deepcopy(begin(T))
    B = T["metadata"]["base"]
    was, new = B["marks"], L["metadata"]["base"]["marks"]        # our part when you got it, and now
    tn, te = our_part(T)
    now = marks(tn, te)                                          # our part as it is in your copy
    out_before = {k for k in was if k not in tn}                 # settled earlier: you took it out, or kept your own
    clash, use = [], {}

    def pick(k, why):   # "mine" or "latest", or None when the user has to say
        for ids, answer in ((a.mine, "mine"), (a.keep_latest, "latest")):
            if k in (ids or []):
                return answer
        for ids, answer in ((a.mine, "mine"), (a.keep_latest, "latest")):
            if "all" in (ids or []):
                return answer
        clash.append((k, why))

    # 1. The same paper, or the same label id, on both sides.
    theirs_go, ours_go = [], set()
    for x in additions(T):
        p = T["nodes"]["p-" + x["key"]]["metadata"]
        for k, n in L["nodes"].items():
            if n["metadata"]["type"] != "paper" or n["metadata"].get("read") == "none" or k in out_before:
                continue
            alike = same_paper(n["metadata"], p)
            if alike or k == "p-" + x["key"]:
                c = pick(k, "you added %s (key %s), and our newest has %s" % (
                    x["paper"], x["key"], "the same paper, read by us" if alike else "another paper under that key: " + n["label"]))
                if c == "mine":
                    ours_go |= {k} | {e["source"] for e in L["edges"] if e["relation"] == "in-paper" and e["target"] == k}
                elif c == "latest":
                    theirs_go.append(x["key"])
    for k, n in T["nodes"].items():
        if is_added(n) and n["metadata"]["type"] in LABELS and k in L["nodes"] and k not in out_before and core(n) != core(L["nodes"][k]):
            if pick(k, "you added this label as \"%s\", and our newest has it as \"%s\"" % (n["label"], L["nodes"][k]["label"])) == "mine":
                use[k] = n

    # 2. Our own boxes: our newest, unless you changed or took out yours.
    fresh, updated, kept, dropped, stay_out = [], [], [], [], []
    for k in [*L["nodes"], *(k for k in tn if k not in L["nodes"])]:
        if k in ours_go or k in use:
            continue
        in_l, in_t = k in L["nodes"], k in tn
        touched = in_t and (k not in was or by_hand(k, now, was, B["trimmed"]))
        if in_l and not in_t:
            if k in was:
                stay_out.append(k)
            else:
                use[k] = L["nodes"][k]
                fresh.append(k)
        elif in_l and (not touched or now[k] == new[k]):
            use[k] = L["nodes"][k]
            if new[k] != was.get(k, new[k]):
                updated.append(k)
        elif in_l:
            c = "mine" if new[k] == was.get(k) else pick(k, "you changed this box by hand, and we changed it too" if k in was
                                                         else "you made a box with this id by hand, and our newest has one too")
            use[k] = tn[k] if c == "mine" else L["nodes"][k]
            if c == "mine":
                kept.append(k)
        elif k not in was or touched and pick(k, "you changed this box by hand, and we have taken it out") == "mine":
            use[k] = tn[k]
            kept.append(k)
        elif not touched or not clash or clash[-1][0] != k:
            dropped.append(k)
    if clash:
        print("%s. Nothing was written." % many(len(clash), "clash", "clashes"))
        for k, why in clash:
            print("CLASH    %s: %s" % (k, why))
        sys.exit("Say which to keep, by id or for all:\n  --mine %s     keep yours\n  --latest %s   take ours\n"
                 "(--mine all and --latest all work too)" % (clash[0][0], clash[0][0]))

    for e in te:   # a finding you keep keeps its paper, even if we took that out
        if e["relation"] == "in-paper" and e["source"] in kept and e["target"] not in use:
            use[e["target"]] = tn[e["target"]]
            kept.append(e["target"])
            dropped = [k for k in dropped if k != e["target"]]

    # 3. Build it: our part first, then what was added.
    R = copy.deepcopy(L)
    RB, N = R["metadata"]["base"], {k: copy.deepcopy(use[k]) for k in [*L["nodes"], *(k for k in use if k not in L["nodes"])] if k in use}
    R["nodes"], keep = N, set(kept)
    ours = [e for e in L["edges"] if e["source"] not in keep] + [e for e in te if e["source"] in keep]
    R["edges"] = [copy.deepcopy(e) for e in ours if e["source"] in N and e["target"] in N]
    RB["trimmed"] = sorted({e["source"] for e in ours if e["source"] in N and e["target"] not in N})
    lost, theirs = [], [e for e in T["edges"] if is_added(e) and e["metadata"]["addedWith"] not in theirs_go]
    for k, n in T["nodes"].items():
        m = n["metadata"]
        if is_added(n) and k not in N and not (m["type"] in ("paper", "finding") and m["addedWith"] in theirs_go):
            N[k] = copy.deepcopy(n)
    for e in theirs:   # a label we have since dropped stays, as part of the paper that uses it
        k = e["target"]
        if k not in N and k in tn and tn[k]["metadata"]["type"] in LABELS:
            N[k] = {**tn[k], "metadata": {**tn[k]["metadata"], "addedWith": e["metadata"]["addedWith"], "addedBy": e["metadata"]["addedBy"]}}
    for pid in [k for k, n in N.items() if is_added(n) and n["metadata"]["type"] == "paper"]:
        for u in [u for u, n in N.items() if n["metadata"]["type"] == "paper" and n["metadata"].get("read") == "none"
                  and same_paper(n["metadata"], N[pid]["metadata"])]:
            give_way(R, u, pid)
    replaced_keys = tuple("f-%s-" % k for k in theirs_go) + tuple("p-%s" % k for k in theirs_go)
    for e in theirs:
        gone = e["source"] not in N or e["target"] not in N or replaced_keys and re.sub(r"-\d+$", "-", e["target"]) in replaced_keys
        (lost if gone else R["edges"]).append(copy.deepcopy(e))
    refresh(R)

    findings = lambda ks: many(sum(k.startswith("f-") for k in ks), "finding")
    print("From our newest (built %s): %s (%s), %d updated, %d taken out by us." % (
        L["metadata"]["built"], many(len(fresh), "new box", "new boxes"), findings(fresh), len(updated), len(dropped)))
    print("Kept of yours: %s, %s changed or made by hand. Of ours, %s you had taken out %s out." % (
        many(len(additions(R)), "added paper"), many(len(kept), "box", "boxes"), many(len(stay_out), "box", "boxes"),
        "stays" if len(stay_out) == 1 else "stay"))
    for k in theirs_go:
        print("  Your reading of %s went, and ours took its place. The backup still has yours." % k)
    for k in sorted(k for k in ours_go if k.startswith("p-")):
        print("  Our reading of %s was left out, because you keep your own." % k)
    for e in lost:
        print("  This link of yours had to go, because the box it pointed to is gone: %s %s %s" % (e["source"], e["relation"], e["target"]))
    if same(before, R) and not a.out:
        print("Nothing to change: your copy has all our news.")
        return
    finish(R, a.out or a.graph, check_graph(L)[0] + check_graph(before)[0])


# ---------- the page ----------
INDEX = "try/graph/index.html"
PAGE = {"/graph/graph3d.js": "try/graph/graph3d.js", "/graph/app.js": "try/graph/app.js", "/styleguide.css": "try/styleguide.css",
        "/site.css": "try/site.css", "/reading.js": "try/reading.js"}
TYPES = {".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".html": "text/html"}


def page_html(raw, g):
    """The public page, with its own words about who read the papers put right for this copy. Also: did that work?"""
    esc = lambda s: str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    add, own = additions(g), kind(g) != "latest"
    n, no = sum(x["findings"] for x in add), sum(x["notChecked"] for x in add)
    ours = "read by AI agents and checked by other AI agents, not by a person."
    by = " and ".join(sorted({{"AI agent": "AI agents", "person": "people"}.get(x["readBy"], "others") for x in add}))
    if own:
        note = "This is not the Misread Catcher graph, and we have not read or checked its findings. "
        note += "Its papers were read by %s. Not checked by anyone: %d of %s." % (by, no, many(n, "finding")) if add else "It has no findings yet."
    elif add:
        note = ("This is a changed copy. Misread Catcher's findings were %s Others added %s from %s, read by %s and not "
                "by Misread Catcher. Of those, not checked by anyone: %d." % (ours, many(n, "finding"), many(len(add), "paper"), by, no))
    elif "changed" in g["metadata"]:
        note = "This is a changed copy. The findings we published were " + ours
    else:
        note = "This is a copy on your own computer. The findings were " + ours
    raw, hits = re.subn(r'<p class="trust">.*?</p>', lambda m: '<p class="trust"><b>%s</b></p>' % esc(note), raw, count=1, flags=re.S)
    if own:
        lead = "Findings from papers, how they connect, and where this graph has nothing yet. Shown with the Misread Catcher graph page."
        raw = re.sub(r"<h1>.*?</h1>", lambda m: "<h1>%s</h1>" % esc(g["label"]), raw, count=1, flags=re.S)
        raw = re.sub(r'<p class="lead">.*?</p>', '<p class="lead">%s</p>' % lead, raw, count=1, flags=re.S)
    return raw, bool(hits)


def c_view(a):
    root = os.path.abspath(a.repo) if a.repo else REPO
    here = lambda f: os.path.join(root, *f.split("/"))
    gone = [f for f in [INDEX, *PAGE.values()] if not os.path.isfile(here(f))]
    if gone:
        sys.exit("The graph page is not all here. Missing from %s:\n  %s\nThe page comes with the repository, not with this skill "
                 "alone. Download it from\n  %s/archive/refs/heads/main.zip\nunpack it, and run view again with --repo <the "
                 "unpacked folder>." % (root, "\n  ".join(gone), CODE))
    g = load(a.graph)
    bad, notes = check_graph(g)
    if bad:
        tell(bad)
        sys.exit("The page could go wrong on this file. Mend it first. If the problems are in our own part, get the newest copy of this skill: " + CODE)
    if any("nothing to draw" in x for x in notes):
        sys.exit("There are no subjects or findings in %s yet, so there is nothing to draw. Add a paper first." % a.graph)
    index = lambda: read(here(INDEX)).decode("utf-8")
    if not page_html(index(), g)[1]:
        print("note     this copy of the page has changed, so its line on who checked the findings may be wrong for your graph")

    class Page(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            path, port = self.path.split("?")[0], self.server.server_address[1]
            if self.headers.get("Host") not in ("127.0.0.1:%d" % port, "localhost:%d" % port):
                return self.send_error(403)
            if path in ("/", "/graph", "/graph/index.html"):
                return self.go("/graph/")
            if re.match(r"/(try|research|design|data|help|map|ideas|credits|examples|accessibility)/$", path):
                return self.go(SITE + path[1:])   # the menu's other pages are on the public site
            try:   # read each time, so a reload shows the last change
                if path == "/graph/graph.json":
                    body, end = read(a.graph), ".json"
                elif path == "/graph/":
                    body, end = page_html(index(), load(a.graph))[0].encode("utf-8"), ".html"
                elif path in PAGE:
                    body, end = read(here(PAGE[path])), os.path.splitext(path)[1]
                else:
                    return self.send_error(404)
            except SystemExit as e:
                print(e, flush=True)
                return self.send_error(500, "The graph file can't be read")
            self.send_response(200)
            for h, v in (("Content-Type", TYPES[end] + "; charset=utf-8"), ("Content-Length", str(len(body))), ("Cache-Control", "no-store")):
                self.send_header(h, v)
            self.end_headers()
            self.wfile.write(body)

        def go(self, where):
            self.send_response(302)
            self.send_header("Location", where)
            self.send_header("Content-Length", "0")
            self.end_headers()

        def log_message(self, *x):
            pass

    class Server(http.server.ThreadingHTTPServer):
        allow_reuse_address = os.name != "nt"   # on Windows it would let two programs share one address
        daemon_threads = True
    try:
        srv = Server(("127.0.0.1", a.port), Page)
    except OSError:
        if a.port != 8765:
            sys.exit("Port %d is in use. Choose another with --port, or leave it out." % a.port)
        srv = Server(("127.0.0.1", 0), Page)
    counts(g)
    print("Open this in a browser on this computer:\n  http://127.0.0.1:%d/graph/\nNo other computer can reach it. Reload the page "
          "after a change. Press Ctrl+C here to stop." % srv.server_address[1], flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("Stopped.")


def main():
    p = argparse.ArgumentParser(description="Update, extend or start your own copy of the reading research graph. See SKILL.md.")
    s = p.add_subparsers(dest="cmd", required=True)

    def cmd(name, run, what, *args):
        q = s.add_parser(name, help=what, description=what)
        q.set_defaults(run=run)
        for names, more in args:
            q.add_argument(*names.split(), **more)
    flag = lambda what: {"action": "store_true", "help": what}
    out = ("--out", {"help": "write to another file, and leave the graph as it is"})
    graph = ("graph", {"help": "your copy of the graph"})
    cmd("latest", c_latest, "Download our newest graph into a file you name.", ("file", {}),
        ("--force", flag("write over a file you changed (a backup is kept)")),
        ("--from", {"dest": "source", "help": "use this copy of our graph.json, not the internet"}))
    cmd("start", c_start, "Start a new graph with our labels and none of our findings.", ("file", {}),
        ("--bare", flag("leave out the labels too")), ("--title", {"default": "My research graph", "help": "its name"}),
        ("--force", flag("write over the file (a backup is kept)")),
        ("--from", {"dest": "source", "help": "take the labels from this copy of our graph.json"}))
    cmd("template", c_template, "Write an example paper file to fill in.", ("key", {"help": "first author and year, such as smith2020"}),
        ("--out", {"help": "the file to write (<key>.json if left out)"}))
    cmd("labels", c_labels, "List the labels in a graph, with their ids.", graph,
        ("words", {"nargs": "?", "default": "", "help": "only labels with all these words"}))
    cmd("add", c_add, "Check paper files and add them. Safe to run twice.", graph, ("papers", {"nargs": "+", "metavar": "paper"}), out)
    cmd("remove", c_remove, "Take a paper and its findings out of your copy.", graph, ("key", {}), out)
    cmd("check", c_check, "Look for anything wrong in a graph.", graph)
    cmd("merge", c_merge, "Bring our newer findings into your copy, and keep what was added.", graph,
        ("latest", {"help": "our newest, from the latest command"}),
        ("--mine", {"nargs": "+", "metavar": "id", "help": "where both changed: keep yours for these ids, or all"}),
        ("--latest", {"dest": "keep_latest", "nargs": "+", "metavar": "id", "help": "where both changed: take ours for these ids, or all"}), out)
    cmd("view", c_view, "Show a graph on the public graph page, on this computer only.", graph, ("--port", {"type": int, "default": 8765}),
        ("--repo", {"help": "the folder of a downloaded copy of the repository, if this skill is not inside one"}))
    a = p.parse_args()
    a.run(a)


if __name__ == "__main__":
    main()
