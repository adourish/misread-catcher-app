"""Search the reading research graph. Standard library only. See SKILL.md for the commands."""
import argparse, collections, functools, heapq, json, math, os, re, sys, unicodedata, urllib.request

URL = "https://adourish.github.io/misread-catcher/graph/graph.json"
HERE = os.path.dirname(os.path.abspath(__file__))
PLACES = [os.path.join(HERE, "..", "..", "..", "research", "graph.json"), os.path.join(HERE, "graph.json")]
# What a step in a chain costs. Links between findings are real connections; a shared group or method is hardly one.
COST = {"supports": 1, "goes-against": 1, "narrows": 1, "fails-to-repeat": 1, "idea-from": 12, "cites": 4, "in-paper": 4, "about": 5, "measures": 6, "uses-method": 30, "studied-in": 30, "gap-in": 30}
# Not a connection between studies: a shared method or group, our own idea, or a paper both cite (often a statistics program)
LOOSE = {"uses-method", "studied-in", "gap-in", "idea-from", "cites"}
FINDING_LINKS = {"supports", "goes-against", "narrows", "fails-to-repeat"}
# The search rules, the same as in try/graph/app.js (try/graph/check_page.py fails if the two differ). What each one means is written there.
RULES = {
    "same": [
        ["font", "typeface"], ["text to speech", "tts", "?read aloud", "voice", "listening", "audio", "narration"], ["skim", "scan"],
        ["swapped", "transposed", "transposition", "switched"], ["highlight", "marks", "emphasis"], ["bold", "boldface"], ["bionic", "bold first letters", "bold starts"],
        ["dyslexia", "dyslexic", "reading difficulties", "reading disability"], ["adhd", "attention deficit"], ["child", "kid", "pupil"], ["adult", "grown up"],
        ["student", "undergraduate"], ["miss", "overlook", "unnoticed", "not notice", "fail to notice"], ["repeated", "repetition", "doubled", "duplicate"],
        ["omitted", "omission", "left out"], ["ai", "artificial intelligence", "language model", "chatbot", "llm", "chatgpt", "gpt"], ["comprehension", "understanding"],
        ["negation", "negative", "negated"], ["double negation", "double negative", "two nots", "two negations"],
        ["misspelling", "misspelled", "typo", "spelling mistake", "spelling error", "spelling slip"], ["mistake", "error", "slip"],
        ["proofread", "spot the mistake", "find mistakes"], ["colour", "color"], ["overlay", "colour filter", "coloured filter", "tinted", "blue filter"],
        ["reread", "re read", "look back", "regression"], ["eye tracking", "eye tracker", "eyetracking", "eye movement", "gaze"], ["skipping", "skipped over"],
        ["summary", "summarise", "summarize"], ["medicine", "medication", "drug"], ["mind wandering", "daydream", "zoning out"], ["phone", "mobile", "smartphone"],
        ["spelling checker", "spell check", "spellcheck", "autocorrect"], ["second language", "non native", "bilingual", "foreign language"],
        ["easy read", "plain language", "plain english"], ["reading speed", "reading rate", "reading time", "words per minute"]],
    "small": "a an the of for in on to and or is are was were be been do does did can could should how what which who whose why when where with about by from this that it its there their if as at than any some help helps",
    "common": "people person reader readers study studies research paper word words text texts",
    "tags": [
        {"id": "dyslexia", "label": "Dyslexia", "condition": ["dyslexia", "both"]},
        {"id": "adhd", "label": "ADHD", "condition": ["adhd", "both"]},
        {"id": "children", "label": "Children", "age": ["children"]},
        {"id": "marks", "label": "Marks and highlighting", "concept": ["c-text-emphasis", "c-reader-highlighting", "c-highlight-limit", "c-bionic-reading", "c-colour-coding"]},
        {"id": "missed", "label": "Missed words", "concept": ["c-missed-mistakes", "c-forced-fixation", "c-word-skipping"]},
        {"id": "noeffect", "label": "Found no clear effect", "noEffect": True},
        {"id": "disagree", "label": "Studies disagree", "disagree": True},
        {"id": "adults", "label": "Adults", "age": ["adults"]},
        {"id": "eye", "label": "Eye tracking", "method": ["m-eye-tracking", "m-webcam-eye-tracking", "m-gaze-contingent-display"]},
        {"id": "fonts", "label": "Fonts", "concept": ["c-fonts", "c-font-size", "c-dyslexia-simulation"]},
        {"id": "listening", "label": "Listening", "concept": ["c-text-to-speech", "c-pictures-and-voice"]},
        {"id": "skimming", "label": "Skimming", "concept": ["c-skimming", "c-word-fading"]},
        {"id": "swapped", "label": "Swapped words or letters", "concept": ["c-transposed-words", "c-letter-position"]},
        {"id": "ai", "label": "AI answers and tools", "concept": ["c-ai-reliance", "c-ai-reliance-interventions", "c-ai-reading-tools"]},
        {"id": "models", "label": "AI models, not people", "age": ["not a person"]},
        {"id": "opendata", "label": "Has open data", "data": ["open"]}],
    "noEffectName": "\\bno (clear |reliable |extra |instant |real |overall |detectable |measurable |group |word-class |significant |cue |tested |sign of )*(difference|effect|gain|change|benefit|advantage|help|link|improvement|spill-over|gap|gaps)|\\bno (faster|better|font type helped|sign the)|made no|did not (?!match|repeat)|not (significant|improved)|neither|same (reading )?(speed|scores|understanding)|unchanged|changed nothing",
    "noEffectText": "no (clear |reliable |significant |detectable |measurable |group )*(difference|effect|benefit|gain)|did not (differ|change|reach|make)|not (statistically |reliably )?(significant|different)|made no|about (equally|the same)|not reliable|gave the same",
    "design": [
        {"id": "review", "label": "Review of earlier studies", "method": ["m-literature-review", "m-meta-analysis"]},
        {"id": "training", "label": "Training study", "method": ["m-training-study"]},
        {"id": "model", "label": "Test of an AI model or program", "method": ["m-model-benchmark", "m-model-probing", "m-machine-learning", "m-program-test"]},
        {"id": "within", "label": "Each person tried every version", "words": "within[- ](subject|person|participant)|repeated measures"},
        {"id": "between", "label": "Groups of people compared", "words": "between[- ](subject|group|person|participant)|group comparison|\\bgroups?\\b.{0,20}\\b(vs|versus|x)\\b"},
        {"id": "chance", "label": "People put into groups by chance", "words": "random(ly)? (assign|allocat|put|placed|split)|assigned at random|randomi[sz]ed (controlled )?(trial|experiment|study)"},
        {"id": "survey", "label": "Questions or interviews", "words": "survey|questionnaire|interview|self-report"},
        {"id": "records", "label": "Collected texts or records", "method": ["m-corpus-analysis", "m-usage-logs"], "words": "corpus|natural reading"}],
    "languages": [
        "English", "Spanish", "French", "Hebrew", "Italian", "Danish", "German", "Swedish", "Dutch", "Chinese", "Croatian", "Portuguese", "Polish", "Czech", "Russian"],
    "copies": "\\bCC[- ]?(BY|0)|creative commons|apache license|\\bMIT\\b",
}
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


def plain(s):
    s = "".join(c for c in unicodedata.normalize("NFD", str(s)) if not "\u0300" <= c <= "\u036f").lower()
    return re.sub("([a-z])'(?=[a-z])", r"\1", re.sub("[\u2018\u2019`\u00b4]", "'", s))


@functools.lru_cache(None)
def stem(w):
    """One form for highlight, highlights, highlighted and highlighting. Plain rules, the same as the page's."""
    s = {"children": "child", "analyses": "analysis"}.get(w, w)
    if len(s) <= 3 or re.search(r"[0-9]", s): return s
    if s.endswith("ies") and len(s) > 4: s = s[:-3] + "y"
    elif re.search(r"(ss|sh|ch|x|zz)es$", s): s = s[:-2]
    elif s.endswith("s") and not re.search(r"(ss|us|is)$", s): s = s[:-1]
    if s.endswith("ied") and len(s) > 4: s = s[:-3] + "y"
    elif not s.endswith("eed") and re.search(r"(ed|ing)$", s):
        r = re.sub(r"(ed|ing)$", "", s)
        if len(r) >= 3 and re.search(r"[aeiouy]", r):
            if len(r) > 3 and re.search(r"([^aeiouylsz])\1$", r): r = r[:-1]
            elif re.fullmatch(r"[^aeiou][aeiouy][^aeiouwxy]", r): r += "e"
            s = r
    return s[:-1] if len(s) > 4 and s.endswith("e") else s


def words(s): return re.findall(r"[a-z0-9]+", plain(s))
def stems(s): return [stem(w) for w in words(s)]


def slips(a, b, most):
    """How many typing slips apart two words are: a letter added, dropped, changed or swapped with the next."""
    if abs(len(a) - len(b)) > most: return 99
    p2, p = None, list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        c = [i]
        for j in range(1, len(b) + 1):
            v = min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] != b[j - 1]))
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]: v = min(v, p2[j - 2] + 1)
            c.append(v)
        if min(c) > most: return 99
        p2, p = p, c
    return p[-1]


def first(s, t): return t[0] in s[:2] or t[1] == s[0]   # the first letters must agree, give or take one


class Search:
    """The same search as the page's (try/graph/app.js): the main fields first, the small print apart, because a word there
    can mean the opposite ("dyslexia was not asked about")."""

    def __init__(self, g, L):
        self.g, self.L, self.docs, self.core, self.fine = g, L, [], {}, {}
        self.same = collections.defaultdict(list)
        for i, group in enumerate(RULES["same"]):
            for t in group: s = stems(t); self.same[s[0]].append((s, i))
        for v in self.same.values(): v.sort(key=lambda x: -len(x[0]))
        self.small, self.common = set(RULES["small"].split()), set(RULES["common"].split())
        for i, k in enumerate(g["nodes"]): self.docs.append(self.doc(i, k))

    def names(self, ks): return [self.g["nodes"][k]["label"] for k in ks]

    def doc(self, i, k):
        g, L, n, m = self.g, self.L, self.g["nodes"][k], meta(self.g, k); F = []; slug = lambda x: re.sub(r"^[a-z]+-", "", x).replace("-", " ")
        def add(v, w):
            s = stems(v) if v not in (None, "") else []
            if s: F.append((s, w))
        p = (around(g, L, k, "in-paper") or [None])[0] if m["type"] == "finding" else None; pm = meta(g, p) if p else {}
        d = dict(i=i, k=k, finding=m["type"] == "finding", year=m.get("year") or 0)
        if d["finding"]:
            es = [(t, e) for t, e, fwd in L[k] if fwd and e["relation"] == "about"]; main = ([t for t, e in es if e["metadata"].get("main")] or [t for t, _ in es] or [None])[0]
            about, how, meas, people = [t for t, _ in es], around(g, L, k, "uses-method"), list(dict.fromkeys(around(g, L, k, "measures"))), around(g, L, k, "studied-in")
            topic = meta(g, main).get("topic") or "Other ideas" if main else "Other findings"
            add(n["label"], 8); add(m.get("text"), 5)
            if main: add(g["nodes"][main]["label"], 6)
            for x in about:
                if x != main: add(g["nodes"][x]["label"], 4)
            for x in people: add(re.sub(r"\([^)]*\)|\bwithout .*$|, no condition$", "", g["nodes"][x]["label"]), 4)
            for x in how: add(g["nodes"][x]["label"], 3)
            for x in meas: add(g["nodes"][x]["label"], 2)
            for x in about + how + meas: add(slug(x), 2)
            add(topic, 2); add(m.get("language"), 3)
            if p: add(g["nodes"][p]["label"], 6); add(pm.get("title"), 3); add(pm.get("authors"), 3)
            self.facets(d, k, m, pm, p, about, how, meas, people, topic)
        else:
            add(n["label"], 8)
            for f in ("text", "title", "authors", "year"): add(m.get(f), 5)
            add(m.get("topic"), 2); add(slug(k), 2); add(m["type"], 2)
        got = {}
        for s, w in F:
            for x in set(s): t = got.setdefault(x, [w, 0]); t[0] = max(t[0], w); t[1] += w
        for x, (top, total) in got.items(): self.core.setdefault(x, {})[i] = top + 0.25 * (total - top)
        d["f"] = [(" " + " ".join(s) + " ", w) for s, w in F]
        fine = stems(" | ".join(str(v) for v in [m.get(f) for f in ("who", "n", "design", "limits", "numbers", "section", "checkNote", "shortestFixation", "skipping", "comprehension", "groups", "terms", "licence", "language", "venue", "via", "toTest", "guess", "needs", "readNote", "dataNote")] + [pm.get("venue")] if v not in (None, "")))
        d["fine"] = " " + " ".join(fine) + " "
        for x in set(fine): self.fine.setdefault(x, {})[i] = 0.5
        return d

    def facets(self, d, k, m, pm, p, about, how, meas, people, topic):
        g, L = self.g, self.L; sets = [meta(g, t) for t, e, fwd in L[p] if fwd and e["relation"] in ("has-data", "uses-data")] if p else []; data = []
        if pm.get("data") == "public" or any(s.get("access") == "open" for s in sets): data.append("open")
        if any(s.get("access") == "open" and re.search(RULES["copies"], s.get("licence") or "", re.I) for s in sets): data.append("copies")
        if not data: data = ["request" if pm.get("data") == "on request" or any(s.get("access") == "on request" for s in sets) else "none"]
        ages, cond = [meta(g, x).get("age") for x in people if meta(g, x).get("age")], [meta(g, x).get("condition") for x in people]
        def one_study(o):   # the two papers report one experiment, so it is not two studies disagreeing
            q = (around(g, L, o, "in-paper") or [None])[0]; return p and q and p != q and any(e["relation"] == "same-data" and t == q for t, e, _ in L[p])
        clash = any(e["relation"] in ("goes-against", "fails-to-repeat") and not one_study(t) for t, e, _ in L[k])
        lang = [x for x in RULES["languages"] if x in (m.get("language") or "")]; hit = lambda a, b: bool(set(a) & set(b or []))
        design = [r["id"] for r in RULES["design"] if hit(how, r.get("method")) or r.get("words") and re.search(r["words"], m.get("design") or "", re.I)]
        d["v"] = dict(topic=[topic], method=how, people=people, language=(lang or ["other"]) + ([m["language"]] if m.get("language") and m["language"] not in lang else []), strength=[m.get("strength") or ""], read=[pm.get("read") or ""], design=design or ["other"], age=ages, measure=meas, data=data, against=["yes" if clash else "no"], checked=[m.get("checked") or "no"])
        none = re.search(RULES["noEffectName"], g["nodes"][k]["label"], re.I) or m.get("strength") == "none" and re.search(RULES["noEffectText"], m.get("text") or "", re.I)
        d["t"] = [t["id"] for t in RULES["tags"] if hit(about, t.get("concept")) or hit(how, t.get("method")) or hit(cond, t.get("condition")) or hit(ages, t.get("age")) or hit(data, t.get("data")) or t.get("noEffect") and none or t.get("disagree") and clash]
        d["n"] = 0 if any(meta(g, x).get("participant") == "AI model" for x in people) else m.get("n") or 0
        d["even"] = {"strong": 0.6, "some": 0.3}.get(m.get("strength"), 0) + math.log10(1 + d["n"]) / 10

    def group(self, run, i):
        for s, n in self.same.get(run[i][1], []):
            if [x[1] for x in run[i:i + len(s)]] == s: return s, n
        return None

    def like(self, hit, first):
        return [(hit[0], first, None)] + [(stems(t), 0.6 * first, t) for t in RULES["same"][hit[1]] if t[0] != "?" and stems(t) != hit[0]]

    def single(self, w, s):
        """One word: as it is, or words that start with it, or the closest word in the data."""
        if s in self.core:   # a rare word one slip from a common one is probably a slip: look for both
            near = [(slips(s, t, 1), -len(p), t) for t, p in self.core.items() if len(p) >= 20 and t != s and len(t) >= 3 and first(s, t) and not re.search("[0-9]", t)] if len(s) >= 6 and not re.search("[0-9]", s) and len(self.core.get(s, ())) <= 2 else []
            if not near or min(near)[0] > 1: return dict(alts=[([s], 1, None)])
            c = min(near)[2]; hit = self.group([(c, c)], 0)
            return dict(alts=[([s], 1, None)] + (self.like(hit, 0.8) if hit else [([c], 0.8, None)]), both=c)
        starts = [t for t in self.core if t.startswith(w) or len(s) >= 3 and t.startswith(s)] if len(w) >= 3 else []
        if starts: return dict(alts=[([t], 0.7, None) for t in sorted(starts, key=lambda t: (len(t), t))[:30]])
        if s in self.fine: return dict(alts=[([s], 1, None)])   # only in the small print
        most = 2 if len(w) >= 8 else 1 if len(w) >= 4 and not re.search("[0-9]", w) else 0; best = None
        if most:
            seen = {t: len(p) for t, p in self.core.items()}
            for t in list(self.fine) + list(self.same): seen.setdefault(t, 0)
            near = [(slips(s, t, most), -n, t) for t, n in seen.items() if len(t) >= 3 and first(s, t) and not re.search("[0-9]", t)]; best = min(near) if near else None
        if not best or best[0] > most: return dict(alts=[([s], 1, None)], unknown=True)
        c = best[2]; hit = self.group([(c, c)], 0)
        return dict(alts=self.like(hit, 0.8) if hit else [([c], 0.8, None)], closest=c)

    def parse(self, q):
        parts, run = [], []
        def flush():
            i = 0
            while i < len(run):
                hit = self.group(run, i); w, s = run[i]; w2 = run[i + 1][0] if i + 1 < len(run) else ""; one = stem(w + w2) if not hit and len(w) > 2 and len(w2) > 2 else ""; one = one if one in self.core else ""   # "open dyslexic" is "OpenDyslexic"
                n = len(hit[0]) if hit else 2 if one else 1; part = dict(words=run[i:i + n], text=" ".join(x[0] for x in run[i:i + n]))
                if hit: part["alts"] = self.like(hit, 1)
                elif one: part["alts"] = [([one], 1, None), ([s, run[i + 1][1]], 1, None)]
                elif w in self.small: part["small"] = True
                else: part.update(self.single(w, s)); part["common"] = w in self.common
                parts.append(part); i += n
            run.clear()
        for x in re.finditer("([-\u2212\u2013]?)\"([^\"]*)(?:\"|$)|(\\S+)", re.sub("[\u201c\u201d\u201e]", '"', q)):
            quoted = x[3] is None; t = x[2] if quoted else x[3]; minus = bool(x[1]) if quoted else bool(re.match("[-\u2212\u2013].", t)); ws = [(w, stem(w)) for w in words(t[1:] if minus and not quoted else t)]
            if not ws: continue
            if not quoted and not minus: run.extend(ws); continue
            flush(); hit = None if quoted else self.group(ws, 0)
            alts = self.like(hit, 1) if hit and len(hit[0]) == len(ws) else [([s for _, s in ws], 1, None)] if quoted or len(ws) > 1 else self.single(*ws[0])["alts"]
            parts.append(dict(words=ws, text=x[0], minus=minus, quoted=quoted, alts=alts))
        flush()
        if not any(p.get("minus") or not p.get("small") and not p.get("common") for p in parts):   # only small words: then they count
            for p in parts:
                if p.get("common") or p.get("small") and len(p["words"][0][0]) > 1: p["small"] = p["common"] = False; p.setdefault("alts", [([p["words"][0][1]], 1, None)])
        return [p for p in parts if not p.get("small")]

    def weigh(self, part, fine):
        def one(index, s, f, out):
            lists = [index.get(x) for x in s]
            if None in lists: return
            if len(s) == 1:
                for i, w in lists[0].items(): out[i] = max(out.get(i, 0), w * f)
                return
            find = " " + " ".join(s) + " "
            for i in min(lists, key=len):
                d = self.docs[i]; at = [0.5] * (find in d["fine"]) if index is self.fine else [w for t, w in d["f"] if find in t]
                if at: out[i] = max(out.get(i, 0), (max(at) + 0.25 * (sum(at) - max(at))) * f)
        out, small = {}, {}
        for s, f, _ in part["alts"]:
            one(self.core, s, f, out)
            if fine: one(self.fine, s, f, small)
        return {**small, **out}

    def find(self, q, ok, fine=False, sort="best"):
        """The boxes that fit, best first; how many more only the small print has; and, for none, what each word keeps out."""
        parts = self.parse(q); need = [p for p in parts if not p.get("common") and not p.get("minus")]; minus = [p for p in parts if p.get("minus")]
        def go(fine):
            W = [self.weigh(p, fine) for p in need]; X = [self.weigh(p, False) for p in minus]; C = [self.weigh(p, False) for p in parts if p.get("common")]; hits, cause = [], collections.Counter()
            close = [" " + " ".join(s for _, s in a["words"] + b["words"]) + " " for a, b in zip(parts, parts[1:]) if not a.get("minus") and not b.get("minus")]
            for d in self.docs:
                if not ok(d): continue
                no = [p["text"] for p, w in zip(need, W) if d["i"] not in w] + [p["text"] for p, x in zip(minus, X) if d["i"] in x]
                if len(no) == 1: cause[no[0]] += 1
                if no: continue
                s = sum(w.get(d["i"], 0) for w in W + C) + sum(3 for c in close if any(w >= 5 and c in t for t, w in d["f"]))
                hits.append((d, math.floor(s * 1000 + 0.5) / 1000 + d.get("even", 0)))
            return hits, cause
        hits, cause = go(fine); extra = 0; auto = False
        if not fine and need:
            more, cause2 = go(True)
            if not hits and more: hits, cause, auto = more, cause2, True
            else: extra = len(more) - len(hits)
        by = {"newest": lambda d: d["year"], "people": lambda d: d.get("n", 0), "strongest": lambda d: ["none", "weak", "some", "strong"].index(meta(self.g, d["k"]).get("strength") or "none")}.get(sort, lambda d: 0)
        hits.sort(key=lambda x: (-by(x[0]), -x[1], x[0]["i"]))
        return [d["k"] for d, _ in hits], dict(parts=parts, cause=cause, extra=extra, auto=auto)


def search(g, L, a):
    """The ids that fit, best first, and what to tell the reader about how it searched."""
    S = Search(g, L)
    def named(want, ks): return any(want.lower() == k.lower() or want.lower() in n.lower() for k, n in zip(ks, S.names(ks)))
    def ok(d):
        k = d["k"]; m = meta(g, k)
        if m["type"] != a.kind: return False
        p = around(g, L, k, "in-paper"); year = (meta(g, p[0]) if p else m).get("year") or 0
        if a.people and not named(a.people, around(g, L, k, "studied-in")): return False
        if a.first and year < a.first or a.last and year > a.last: return False
        if a.min_n and (m.get("n") or 0) < a.min_n: return False
        if a.strength and m.get("strength") != a.strength: return False
        if not d["finding"]: return not (a.tag or a.method or a.measure or a.topic or a.language or a.design or a.age or a.data or a.against or a.checked) and (not a.read or m.get("read") == a.read)
        v = d["v"]
        if a.method and not named(a.method, v["method"]) or a.measure and not named(a.measure, v["measure"]): return False
        if a.topic and a.topic.lower() not in v["topic"][0].lower() or a.language and a.language.lower() not in [x.lower() for x in v["language"]]: return False
        return all(t in d["t"] for t in a.tag) and all(not getattr(a, f) or getattr(a, f) in v[f] for f in ("read", "design", "age", "data", "against", "checked"))
    hits, r = S.find(a.words, ok, a.all_fields, a.sort); notes = []
    for p in r["parts"]:
        if p.get("both"): notes.append('"%s" is rare here, so this looked for "%s" too.' % (p["text"], p["both"]))
        if p.get("closest"): notes.append('Nothing here has "%s", so this looked for "%s".' % (p["text"], p["closest"]))
        elif p.get("unknown") and not p.get("common"): notes.append('Nothing here has "%s" or anything close to it.' % p["text"])
    like = [t for p in r["parts"] if not p.get("minus") for s, _, t in p["alts"] if t and all(x in S.core for x in s)]
    if like: notes.append("Also looked for words that mean nearly the same: %s." % ", ".join(like))
    if r["auto"]: notes.append("Only the small print has this: who took part, how it was done, the limits or the numbers. Read each one with care.")
    if r["extra"] > 0: notes.append("%d more only have it in the small print: add --all-fields to see them." % r["extra"])
    if not hits:
        notes += ['Without %s: %d.' % (w, n) for w, n in r["cause"].most_common(5)]
        notes.append("None here means none in this file. It never means nobody has studied it.")
    return hits, notes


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
    s.add_parser("about"); s.add_parser("tags", help="the tags and filter choices, with how many findings each has")
    q = s.add_parser("search", help="forgiving search: word endings, like words and small slips; words in quotes stay together; a minus leaves a word out", epilog="A search that starts with a minus needs two dashes first: search -- \"-children eye tracking\"")
    q.add_argument("words"); q.add_argument("--kind", default="finding"); q.add_argument("--people", help="words in the name of a group of people")
    q.add_argument("--tag", action="append", default=[], choices=[t["id"] for t in RULES["tags"]], help="may be given more than once"); q.add_argument("--method", help="words in its name, or its id"); q.add_argument("--topic", help="words in its name"); q.add_argument("--measure", help="words in its name, or its id"); q.add_argument("--language", help="one language, or \"other\"")
    q.add_argument("--read", choices=["full", "part", "summary", "none"]); q.add_argument("--design", choices=[d["id"] for d in RULES["design"]] + ["other"]); q.add_argument("--age", choices=["children", "teens", "adults", "mixed", "not a person"]); q.add_argument("--data", choices=["open", "copies", "request", "none"]); q.add_argument("--against", choices=["yes", "no"], help="does another finding here go against it"); q.add_argument("--checked", choices=["agent", "person", "no"]); q.add_argument("--sort", choices=["best", "newest", "people", "strongest"], default="best"); q.add_argument("--from", dest="first", type=int); q.add_argument("--to", dest="last", type=int)
    q.add_argument("--min-n", type=int); q.add_argument("--strength", choices=["strong", "some", "weak", "none"]); q.add_argument("--all-fields", action="store_true", help="also look in the small print: numbers, limits, who took part and design"); q.add_argument("--limit", type=int, default=20); q.add_argument("--json", action="store_true")
    q = s.add_parser("show"); q.add_argument("id"); q.add_argument("--json", action="store_true"); q = s.add_parser("connect"); q.add_argument("a"); q.add_argument("b"); q.add_argument("--json", action="store_true")
    q = s.add_parser("gaps"); q.add_argument("words", nargs="?", default=""); q = s.add_parser("ideas"); a = p.parse_args(); g = load(a.file); L = links(g); js = getattr(a, "json", False)
    if a.cmd == "about":
        m = g["metadata"]; print(g["label"]); print(m["summary"]); print("Read by:", m["readBy"]); c = m["checked"]; print("Checked: another AI agent checked %s of %s findings. It found %s wrong and %s with small slips; all were fixed. Checked by a person: %s." % (c["byAgent"], c["findings"], str(c["errors"]).split(" of ")[0], c["smallSlips"], c["byPerson"])); print("Licence:", m["licence"]); print("Boxes:", dict(collections.Counter(n["metadata"]["type"] for n in g["nodes"].values())))
    elif a.cmd == "search":
        hits, notes = search(g, L, a)
        for x in notes: print(x, file=sys.stderr if js else sys.stdout)
        if js: print(json.dumps([dict(id=k, label=g["nodes"][k]["label"], **meta(g, k)) for k in hits[:a.limit]], ensure_ascii=False, indent=1)); return
        print("%d found%s. Read by AI, not checked by a person." % (len(hits), ", first %d" % a.limit if len(hits) > a.limit else "")); [print("-", line(g, L, k)) for k in hits[:a.limit]]
    elif a.cmd == "tags":
        S = Search(g, L); F = [d for d in S.docs if d["finding"]]
        print("Tags, for --tag (several together narrow the search):"); [print("  %-10s %s (%d)" % (t["id"], t["label"], sum(t["id"] in d["t"] for d in F))) for t in RULES["tags"]]
        for k in ("design", "age", "language", "read", "data", "against", "checked"): c = collections.Counter(v for d in F for v in d["v"][k] if k != "language" or v == "other" or v in RULES["languages"]); print("--%s: %s" % (k, ", ".join("%s (%d)" % x for x in c.most_common())))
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
