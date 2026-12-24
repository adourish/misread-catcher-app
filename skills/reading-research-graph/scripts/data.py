"""Get the open raw data behind studies in the reading research graph, in one common table layout.
Standard library only. See SKILL.md and data-layout.md. Commands:

  python data.py list
  python data.py get <id> --to <new folder>
  python data.py table <id> --from <folder> --out <file.csv>
  python data.py check <id> --table <file.csv>

Nothing is copied or hosted here. `get` downloads from the researchers' own page, one file at a time.
"""
import argparse, csv, hashlib, io, json, os, re, statistics, sys, time, urllib.error, urllib.request

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
UA = {"User-Agent": "reading-research-graph"}
GRAPH_URL = "https://adourish.github.io/misread-catcher/graph/graph.json"
HERE = os.path.dirname(os.path.abspath(__file__))
GRAPH_PLACES = [os.path.join(HERE, "..", "..", "..", "research", "graph.json"), os.path.join(HERE, "graph.json")]
OSF_API = "https://api.osf.io/v2"
MAX_FILE = 50 * 1024 * 1024  # nothing bigger than this is downloaded, unless the researchers clearly allow sharing
MAX_OPEN = 2 * 1024 ** 3     # the limit for files under an explicit open licence (a release file on GitHub)
MIN_FREE_GB = 5            # `get` stops when less disk than this is free; `get --min-free-gb N` allows less
MAX_MEMBER = 200 * 1024 ** 2 # the biggest file this program reads out of a zip, counted unzipped
LAYOUT = ["dataset", "experiment", "person", "group", "item", "condition", "kind", "answer", "right", "time_ms", "sentence"]


# ---------------------------------------------------------------- what we know about each loadable dataset
# Only facts about where the files are and how to read them. The licence is never copied here: it is read from the
# graph and from the researchers' page each time.
REG = {
    "d-bentley2026": {
        "osf": "n7ta4", "page": "https://osf.io/n7ta4/",
        "files": ["/readme.txt", "/data files/E1_data.csv", "/data files/E2_data.csv", "/data files/E3_data.csv",
                  "/data files/E4_data.csv", "/data files/E5_data.csv", "/data files/E6_data.csv"],
        "cite": "Bentley, K. and Staub, A. (2026). Which Word Repetitions Do Readers Fail to Notice? Exploring Effects of "
                "Word Length, Word Class, Predictability, and Frequency. https://doi.org/10.1177/17470218261473201",
        "what": "six experiments, one answer per sentence: was anything wrong with it?",
    },
    "d-staub2024": {
        "osf": "sv67j", "page": "https://osf.io/sv67j/",
        "files": ["/readme_for_OSF.txt", "/error.data.csv", "/subject.data.csv"],
        "cite": "Staub, A., Chen, A., Peck, E. and Taylor, N. (2024). Estimating the rate of failure to notice function "
                "word errors in natural reading. https://doi.org/10.3758/s13423-024-02586-1",
        "what": "nine planted small-word mistakes per reader in a newspaper article: was each one clicked?",
    },
    "d-elsherif2026": {
        "osf": "ra2nj", "page": "https://osf.io/ra2nj/", "proposed": True,
        "files": ["/data/Transposedwordfinal.csv", "/data/TWEindividualdifferences.csv"],
        "cite": "Elsherif and colleagues (manuscript, 2026): 'Transposed word and dyslexia'. Data and code: "
                "https://osf.io/ra2nj/ (the manuscript is on that page; it gives no journal or DOI yet)",
        "what": "372 adults, half with dyslexia: is this sentence grammatical? Swapped words, plainly wrong, and good sentences.",
        "box": {"label": "Transposed words and dyslexia (Elsherif)", "access": "open", "url": "https://osf.io/ra2nj/",
                "licence": "not stated (OSF shows no licence on the project)",
                "contents": ["per answer", "per person", "tests", "questionnaires"]},
    },
    "d-franzen2021": {
        "osf": "3r8gx", "page": "https://osf.io/3r8gx/",
        "files": ["/Data/IndividualsWithDyslexia_BehaviorAndEyeData_SingleTrialTable_67Participants_601Trials.csv",
                  "/Data/IndividualsWithDyslexia_BehaviorAndEyeData_SingleTrialTable_67Participants_601Trials.mat",
                  "/Data/CognitiveScoresAndDemographics_Table_67Subjects.csv",
                  "/Data/CognitiveScoresAndDemographics_Table_67Subjects.mat"],
        # Files `keep` does not copy into a held copy: exact age and age at diagnosis, with group and scores, for 67 coded people
        "hold": ["CognitiveScoresAndDemographics_Table_67Subjects.csv", "CognitiveScoresAndDemographics_Table_67Subjects.mat"],
        "cite": "Franzen, L., Stark, Z. and Johnson, A. P. (2021). Individuals with dyslexia use a different visual sampling "
                "strategy to read text. https://doi.org/10.1038/s41598-021-84945-9",
        "what": "67 adults, one question on understanding after each text, plus eye movements per text",
    },
    "d-johnson2023": {
        "osf": "yad93", "page": "https://osf.io/yad93/",
        # The researchers' page also has three spreadsheets of wrong words said or written, the sentence list and R scripts.
        # They are not fetched: the tables do not need them (see data-layout.md).
        "files": ["/Expt1-ACCdata.csv", "/Expt2-ACCdata.csv", "/Expt1-eyetrackingdata.csv"],
        "cite": "Johnson, R. L., Koch, C. and Wootten, M. (2024). Keep clam and carry on: Misperceptions of transposed-letter "
                "neighbours. https://doi.org/10.1177/17470218231196409",
        "what": "87 students in two experiments: was a word like 'clam' misread, and was it read as its twin 'calm'? Eye "
                "movements for the first 40",
    },
    # Sources on the UK Data Service ReShare: one zip on the researchers' page, of which only one file is taken out.
    "d-jayes2022": {
        "ukds": "855044", "page": "https://reshare.ukdataservice.ac.uk/855044/",
        "zips": [("https://reshare.ukdataservice.ac.uk/855044/3/Experiment1Data.zip", "Experiment1Data.zip"),
                 ("https://reshare.ukdataservice.ac.uk/855044/4/Experiment2Data.zip", "Experiment2Data.zip")],
        "files": ["Experiment1Data.zip", "Experiment2Data.zip"],
        "seen_on": "2026-12-24",  # SHA-256 of the zips as they were that day
        "seen": {"Experiment1Data.zip": "d4aa2af038a26d45253c23ff687462a88e643debe65e39c69f422a0f35e70341",
                 "Experiment2Data.zip": "d4b18e2c658d469b5b6b372d35d6dea2eab6ac5ba9732bcaea8848416f3649dd"},
        "what": "Experiment 1: how important people rated each sentence of a web page, with and without links. "
                "Experiment 2: eye tracking (67 MB, kept as published, not turned into a table)",
    },
    "d-fitzsimmons2020": {
        "ukds": "854153", "page": "https://reshare.ukdataservice.ac.uk/854153/",
        "zips": [("https://reshare.ukdataservice.ac.uk/854153/8/Experiment_01_Data.zip", "Experiment_01_Data.zip"),
                 ("https://reshare.ukdataservice.ac.uk/854153/9/Experiment_02_Data.zip", "Experiment_02_Data.zip")],
        "files": ["Experiment_01_Data.zip", "Experiment_02_Data.zip"],
        "seen_on": "2026-12-24",
        "seen": {"Experiment_01_Data.zip": "50a339f7a56ad1dec3b63a1dd1fdbf481b713b9af18da6ade59c246d5ef67bbb",
                 "Experiment_02_Data.zip": "f20b4041324afb9fec59da6a04a5cc842b6cff1d4d9083ccd6bdc60827943ac7"},
        "what": "Experiment 1: eye movements on four target words per page, reading to understand or skim reading. "
                "Experiment 2: the same with clickable pages (kept as published, not turned into a table)",
    },
}
LOADERS = {}  # id -> function(folder) -> list of rows; filled below


# ---------------------------------------------------------------- small helpers
def fail(msg, code=1):
    sys.stdout.flush()  # so the reason comes after what was already printed, also when the output goes to a file
    print(msg, file=sys.stderr)
    sys.exit(code)


def https_only(url):
    """Every address this program opens must be https: no plain http, ftp or local file addresses."""
    if not str(url).lower().startswith("https://"):
        raise ValueError("refused an address that is not https: %s" % str(url)[:80])


class HttpsRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        https_only(newurl)  # a page may send us on to another address, but only to an https one
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = urllib.request.build_opener(HttpsRedirects)


def http(url, retries=2):
    https_only(url)
    last = None
    for i in range(retries + 1):
        try:
            return OPENER.open(urllib.request.Request(url, headers=UA), timeout=60)
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403, 404, 410):  # no point trying again
                raise
            last = e
        except ValueError:
            raise  # an address we refuse: trying again will not help
        except Exception as e:
            last = e
        time.sleep(1 + i)
    raise last


def why(e):
    """The error as text, with a hint for the one that new Python installs on a Mac often hit."""
    s = str(e)
    if "CERTIFICATE_VERIFY_FAILED" in s:
        s += ". Python could not check the site's security certificate. On a Mac, run the 'Install Certificates.command' " \
             "that came with Python, then try again"
    return s


def api_json(url):
    return json.load(http(url))


def load_graph():
    for p in GRAPH_PLACES:
        if os.path.isfile(p):
            return json.load(open(p, encoding="utf-8"))["graph"], p
    try:
        raw = http(GRAPH_URL).read()
        g = json.loads(raw)["graph"]
    except Exception as e:
        print("Note: could not get the graph (%s). Showing only what this program knows itself." % why(e), file=sys.stderr)
        return None, None
    try:
        with open(GRAPH_PLACES[1], "wb") as f:
            f.write(raw)
        print("Note: fetched the research graph (%.1f MB) from %s and kept a copy at %s. Delete that file to fetch a "
              "fresh one." % (len(raw) / 1e6, GRAPH_URL, GRAPH_PLACES[1]), file=sys.stderr)
    except OSError:
        pass
    return g, GRAPH_URL


def box(g, i):
    return g["nodes"][i]["metadata"] if g and i in g["nodes"] else None


def cite_from_graph(g, i):
    if not g:
        return None
    for e in g["edges"]:
        if e["relation"] == "has-data" and e["target"] == i:
            m = g["nodes"][e["source"]]["metadata"]
            a = str(m.get("authors", "")).replace("�", "e")
            return "%s (%s). %s. %s" % (a, m.get("year"), m.get("title"), m.get("url", ""))
    return None


def cite(g, i):
    return cite_from_graph(g, i) or REG.get(i, {}).get("cite") or "see the researchers' page"


def info(g, i):
    """What we know about a dataset: the graph's box first, our own notes for ones the graph lacks."""
    b = box(g, i)
    if b:
        return b
    r = REG.get(i)
    if r and r.get("box"):
        return dict(r["box"], type="dataset")
    return None


def read_text(path):
    raw = open(path, "rb").read()
    for enc in ("utf-8-sig", "cp1252"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            pass
    return raw.decode("utf-8", errors="replace")


def rows_of(path):
    return list(csv.DictReader(io.StringIO(read_text(path), newline="")))


def zip_rows(path, member, delimiter=","):
    """Rows of one file inside a zip, read one row at a time."""
    import zipfile
    z = zipfile.ZipFile(path)
    try:
        info = z.getinfo(member)
    except KeyError:
        fail("%s has no file called %s: the researchers may have changed the zip." % (path, member))
    if info.file_size > MAX_MEMBER:  # a zip can unpack to far more than its own size
        fail("%s inside %s unpacks to %d MB, more than this program reads (%d MB)." % (member, path, info.file_size >> 20, MAX_MEMBER >> 20))
    with z.open(info) as raw:
        text = io.TextIOWrapper(raw, encoding="utf-8", errors="replace", newline="")
        if text.read(1) != "\ufeff":
            text.seek(0)
        for r in csv.DictReader(text, delimiter=delimiter):
            yield r


def sha256_of(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def need(folder, name):
    p = os.path.join(folder, name)
    if not os.path.isfile(p):
        fail("Missing %s in %s. Run `get` first, with the same --to folder." % (name, folder))
    return p


# ---------------------------------------------------------------- loaders: researchers' files -> common rows
def blank(**k):
    r = dict.fromkeys(LAYOUT, "")
    r.update(k)
    return r


# Bentley file number -> number in the paper (the readme on OSF gives this list)
BENTLEY_PAPER = {1: 4, 2: 5, 3: 2, 4: 1, 5: 3, 6: 6}
# Condition codes, from the authors' own script Repetition_Analysis.R (the name of each code is theirs):
#  every file: 0 = a filler sentence with a question on understanding; 1 = a good sentence.
#  E1, E2, E6: 2 = the same sentence with a doubled word.
#  E4: 1 good short word, 2 repeat short word, 3 good long word, 4 repeat long word (their `gram` and `char` lines)
#  E3: 1 good high frequency, 2 repeat high frequency, 3 good low frequency, 4 repeat low frequency
#  E5: 1 good, 2 doubled noun (content word), 3 doubled function word
BENTLEY_COND = {
    1: {1: ("correct", "good sentence"), 2: ("repeated", "doubled word")},
    2: {1: ("correct", "good sentence"), 2: ("repeated", "doubled word")},
    6: {1: ("correct", "good sentence"), 2: ("repeated", "doubled word")},
    4: {1: ("correct", "good sentence, short word"), 2: ("repeated", "doubled short word"),
        3: ("correct", "good sentence, long word"), 4: ("repeated", "doubled long word")},
    3: {1: ("correct", "good sentence, common word"), 2: ("repeated", "doubled common word"),
        3: ("correct", "good sentence, rarer word"), 4: ("repeated", "doubled rarer word")},
    5: {1: ("correct", "good sentence"), 2: ("repeated", "doubled noun"), 3: ("repeated", "doubled function word")},
}


def load_bentley(folder):
    out = []
    for e in range(1, 7):
        for r in rows_of(need(folder, "E%d_data.csv" % e)):
            c = int(r["condition"])
            if c == 0:
                kind, cond, ans = "filler", "filler sentence with a question on understanding", ""  # key meaning not stated
            else:
                kind, cond = BENTLEY_COND[e][c]
                ans = {"left": "wrong", "right": "fine"}.get(r["key.pressed"], "")  # right = accept, per the authors' script
            out.append(blank(dataset="d-bentley2026", experiment="E%d (paper %d)" % (e, BENTLEY_PAPER[e]),
                             person=r["participant"], item=r["item"], condition=cond, kind=kind, answer=ans,
                             right=r["correct"], sentence=r["sentence"]))
    return out


STAUB_KIND = {"repeat": "repeated", "missing": "missing", "transposition": "swapped"}


def load_staub(folder):
    out = []
    for r in rows_of(need(folder, "error.data.csv")):
        out.append(blank(dataset="d-staub2024", experiment="natural texts", person=r["new_id"],
                         item="%s#%s" % (r["image"], r["error_num"]), condition=r["condition"],
                         kind=STAUB_KIND[r["error_type"]], answer="clicked" if r["clicked"] == "1" else "not clicked",
                         right=r["clicked"]))
    return out


ELS_EXP = {"Parallel": "1 whole sentence at once", "Center": "2 one word at a time, one place",
           "Progressive": "3 one word at a time, moving across"}
ELS_KIND = {"baseline": "correct", "transposed": "swapped", "control": "control"}


def load_elsherif(folder):
    ind = {r["subject"]: r for r in rows_of(need(folder, "TWEindividualdifferences.csv"))}
    out = []
    for r in rows_of(need(folder, "Transposedwordfinal.csv")):
        i = ind.get(r["subject"])
        if i is None:
            fail("Person %s is in the answers file but not in the people file: the researchers may have changed the files." % r["subject"])
        g = {"PWD": "dyslexia", "NT": "no dyslexia"}.get(i["group"].strip())
        if g is None or {"1": "dyslexia", "-1": "no dyslexia"}.get(r["group"]) != g:
            fail("Group of person %s differs between the two files: the researchers may have changed them." % r["subject"])
        out.append(blank(dataset="d-elsherif2026", experiment=ELS_EXP[r["presentation"]], person=r["subject"], group=g,
                         item=r["item"], condition=r["Condition"], kind=ELS_KIND[r["Condition"]], right=r["Correct"],
                         time_ms=r["RT"]))
    return out


FRANZEN_TRIALS = "IndividualsWithDyslexia_BehaviorAndEyeData_SingleTrialTable_67Participants_601Trials.csv"
FRANZEN_SCORES = "CognitiveScoresAndDemographics_Table_67Subjects.csv"
FEWEST = 5  # no mix of person details (group, age band) may describe fewer people than this
FRANZEN_GROUP = {"1": "no dyslexia", "2": "dyslexia"}  # the researchers' MATLAB code: control_idx = group 1, dyslexia_idx = group 2


def load_franzen(folder):
    out = []
    for r in rows_of(need(folder, FRANZEN_TRIALS)):
        out.append(blank(dataset="d-franzen2021", person=r["participant_code"], group=FRANZEN_GROUP[r["group"]],
                         item=r["text_number"], condition="font code " + r["font"], kind="understanding",
                         right=r["accuracy_mcp_questions"]))
    return out


def franzen_extra(folder):
    texts = [dict(dataset="d-franzen2021", person=r["participant_code"], group=FRANZEN_GROUP[r["group"]], text=r["text_number"],
                  font_code=r["font"], words=r["words_per_text"], reading_ms=r["reading_duration"],
                  words_per_minute=r["speed_words_per_minute"], median_fixation_ms=r["median_fixation_duration"],
                  median_line_start_fixation_ms=r["median_lineInitial_fix_dur"], median_saccade_amplitude=r["median_saccade_amp"],
                  direction_deviations=r["number_directionalDeviations"]) for r in rows_of(need(folder, FRANZEN_TRIALS))]
    # Exact age and age at diagnosis are in the researchers' file but left out here: they could point to a person. Age is
    # given as a band. The usual bands (18-24, 25-34, 35-44, 45-54, 55 and over) left one and two people in the oldest
    # ones, so there are two bands; the smallest group-and-band cell then holds 5 people.
    band = lambda age: "18-24" if 18 <= float(age) < 25 else "25 and over" if float(age) >= 25 else ""
    scores = [dict(dataset="d-franzen2021", person=r["participant_code"], group=FRANZEN_GROUP[r["group"]], age_band=band(r["age"]),
                   symbol_search=r["score_SymbolSearch"], coding=r["score_Coding"]) for r in rows_of(need(folder, FRANZEN_SCORES))]
    cells = {}
    for r in scores:
        cells[(r["group"], r["age_band"])] = cells.get((r["group"], r["age_band"]), 0) + 1
    if min(cells.values()) < FEWEST or "" in {r["age_band"] for r in scores}:
        fail("The age bands would put fewer than %d people in one group-and-band cell (%s): the researchers may have changed "
             "the file. No scores table was written." % (FEWEST, cells))
    return {"-texts": (list(texts[0]), texts), "-scores": (list(scores[0]), scores)}


def load_jayes(folder):
    # `group`: which kind of page the person rated. The researchers' methods note says nobody rated both kinds, and four
    # person codes (p13c1 to p16c4) are used once in each, so a person is the group and the code together.
    out = []
    for r in zip_rows(need(folder, "Experiment1Data.zip"), "Experiment1Data/rate_DT.csv"):
        if r["Linked_Unlinked"] == "LINKED":
            grp = "rated pages with links"
            cond = "page with links, sentence has links" if r["LinksYN"] == "1" else "page with links, sentence has no links"
        else:
            grp, cond = "rated pages without links", "page without links"
        out.append(blank(dataset="d-jayes2022", experiment="Experiment 1 (importance ratings)", person=r["PPT"], group=grp,
                         item="page %s, sentence %s" % (r["stimulus_no"], r["real_sentence_no"]), condition=cond, kind="rating",
                         answer=r["rating_each_sentence"]))
    return out


FITZ_COLS = ["dataset", "experiment", "person", "item", "word", "task", "word_type", "frequency", "skipped", "first_fixation_ms",
             "first_run_dwell_ms", "total_dwell_ms"]
FITZ_COND = {"A": ("link", "high"), "B": ("plain", "high"), "C": ("link", "low"), "D": ("plain", "low")}  # researchers' conditions file
FITZ_TASK = {"NORMAL": "read to understand", "SKIM": "skim read"}


def load_fitzsimmons(folder):
    out = []
    dot = lambda v: "" if v in (".", "") else v
    member = "Experiment_01_Data/1 Reading based eye movement analysis/iareport_with_average_trial_durationsANDPROPERCONDITIONCODING.txt"
    for r in zip_rows(need(folder, "Experiment_01_Data.zip"), member, delimiter="\t"):
        wt, fr = FITZ_COND[r["TRUE_CONDITION"]]
        out.append(dict(dataset="d-fitzsimmons2020", experiment="Experiment 1", person=r["PPT_ID"], item=r["stimulus_no"],
                        word=r["IA_LABEL"].split("_", 2)[-1].strip().rstrip(",."), task=FITZ_TASK[r["Skimming_Condition"]], word_type=wt,
                        frequency=fr, skipped=r["IA_SKIP"], first_fixation_ms=dot(r["IA_FIRST_FIXATION_DURATION"]),
                        first_run_dwell_ms=dot(r["IA_FIRST_RUN_DWELL_TIME"]), total_dwell_ms=dot(r["IA_DWELL_TIME"])))
    return out


JOHN_COLS = ["dataset", "experiment", "person", "item", "word", "kind", "frequency", "answer", "right"]
JOHN_KIND = {"1": "has a swapped-letter twin", "2": "matched word, no twin", "TL": "has a swapped-letter twin", "control": "matched word, no twin"}
JOHN_FREQ = {"1": "rarer of the pair", "2": "commoner of the pair"}  # the researchers' R scripts: 1 low, 2 high; a matched word has its twin word's code
JOHN_ACC, JOHN_EYE = ("Expt1-ACCdata.csv", "Expt2-ACCdata.csv"), "Expt1-eyetrackingdata.csv"


def load_johnson(folder):
    out = []
    for f, exp, who in ((JOHN_ACC[0], "Experiment 1 (read aloud)", "SUBJECT"), (JOHN_ACC[1], "Experiment 2 (read silently, own report)", "SUBJ")):
        for r in rows_of(need(folder, f)):
            # ERROR: any mistake on the word. nonTLERROR: a mistake other than saying the twin. So 1 and 0 is the twin itself.
            ans = "" if r["ERROR"] == "0" else "read as its twin" if r["nonTLERROR"] == "0" else "another mistake"
            out.append(dict(dataset="d-johnson2023", experiment=exp, person=r[who], item=r["ITEM"], word=r["WORD"], kind=JOHN_KIND[r["COND"]],
                            frequency=JOHN_FREQ[r["freqcond"]], answer=ans, right=str(1 - int(r["ERROR"]))))
    return out


def johnson_extra(folder):
    """One row per target word with eye measures. The eye file numbers people 1 to 40; the answers file uses other numbers for the
    same 40. Put in order, they are the same people: every row's word kind, frequency and mistake agree, and we stop if not."""
    acc = {(r["SUBJECT"], r["ITEM"]): r for r in rows_of(need(folder, JOHN_ACC[0]))}
    code = {str(i): p for i, p in enumerate(sorted({k[0] for k in acc}, key=int), 1)}
    gone = lambda v: "" if v == "-1" else v
    out = []
    for r in rows_of(need(folder, JOHN_EYE)):
        a = acc.get((code.get(r["subj"]), r["item"]))
        if a is None or (a["COND"], a["ERROR"], a["freqcond"]) != (r["cond"], r["error"], r["freqcond"]):
            fail("The eye file and the answers file no longer fit together: the researchers may have changed them. No eye table was written.")
        out.append(dict(dataset="d-johnson2023", experiment="Experiment 1 (read aloud)", person=a["SUBJECT"], item=r["item"], word=a["WORD"],
                        kind=JOHN_KIND[r["cond"]], frequency=JOHN_FREQ[r["freqcond"]], right=str(1 - int(r["error"])), skipped=str(1 - int(r["PF"])),
                        first_fixation_ms=gone(r["FF"]), first_pass_ms=gone(r["FP"]), total_ms=gone(r["TT"]), looked_back_in=gone(r["RI"]),
                        second_pass_ms=gone(r["2ND"]), after_first_fixation_ms=gone(r["Ffpost"]), after_first_pass_ms=gone(r["Fppost"]),
                        after_total_ms=gone(r["Ttpost"]), after_looked_back_out=gone(r["Ropost"])))
    out.sort(key=lambda r: (int(r["person"]), int(r["item"])))
    return {"-eyes": (list(out[0]), out)}


LOADERS.update({"d-johnson2023": load_johnson, "d-bentley2026": load_bentley, "d-staub2024": load_staub, "d-elsherif2026": load_elsherif,
                "d-franzen2021": load_franzen, "d-jayes2022": load_jayes, "d-fitzsimmons2020": load_fitzsimmons})
LAYOUTS = {"d-fitzsimmons2020": FITZ_COLS, "d-johnson2023": JOHN_COLS}  # every other dataset uses LAYOUT
EXTRAS = {"d-franzen2021": franzen_extra, "d-johnson2023": johnson_extra}   # more tables written beside the main one


# ---------------------------------------------------------------- published numbers to check against
def share(rows, value, key="right", **flt):
    """Share of rows (matching flt) whose `key` equals value."""
    sel = [r for r in rows if all(r[k] == v for k, v in flt.items())]
    return (sum(1 for r in sel if r[key] == value) / len(sel)) if sel else float("nan"), len(sel)


def bentley_checks(rows):
    # Share of sentences accepted as fine (answer "fine"). Paper numbers are percentages.
    def acc(exp, cond):
        s, n = share(rows, "fine", key="answer", experiment=exp, condition=cond); return 100 * s
    P = "Bentley and Staub 2026, "
    return [
        (P + "Exp 1 (file E4), doubled 3-letter word accepted, %", 9.1, acc("E4 (paper 1)", "doubled short word"), 0.05),
        (P + "Exp 1 (file E4), doubled 5-letter word accepted, %", 9.1, acc("E4 (paper 1)", "doubled long word"), 0.05),
        (P + "Exp 1 (file E4), good sentence accepted, 3-letter set, %", 94.4, acc("E4 (paper 1)", "good sentence, short word"), 0.05),
        (P + "Exp 1 (file E4), good sentence accepted, 5-letter set, %", 93.3, acc("E4 (paper 1)", "good sentence, long word"), 0.05),
        (P + "Exp 2 (file E3), doubled common word accepted, %", 11.3, acc("E3 (paper 2)", "doubled common word"), 0.05),
        (P + "Exp 2 (file E3), doubled rarer word accepted, %", 8.4, acc("E3 (paper 2)", "doubled rarer word"), 0.05),
        (P + "Exp 3 (file E5), good sentence accepted, %", 92.9, acc("E5 (paper 3)", "good sentence"), 0.05),
        (P + "Exp 3 (file E5), doubled content word accepted, %", 10.0, acc("E5 (paper 3)", "doubled noun"), 0.05),
        (P + "Exp 3 (file E5), doubled function word accepted, %", 53.0, acc("E5 (paper 3)", "doubled function word"), 0.05),
    ]


def staub_checks(rows):
    P = "Staub et al. 2024, "
    people = {}
    for r in rows:
        people.setdefault(r["person"], []).append(r)
    found = [sum(int(x["right"]) for x in v) for v in people.values()]
    per = lambda kind: sum(int(r["right"]) for r in rows if r["kind"] == kind) / len(people)
    grp = lambda pre: statistics.mean(sum(int(x["right"]) for x in v) for v in people.values() if v[0]["condition"].startswith(pre))
    return [
        (P + "readers", 165, len(people), 0),
        (P + "planted errors found, of 9, mean", 2.07, statistics.mean(found), 0.005),
        (P + "planted errors found, of 9, median", 1, statistics.median(found), 0),
        (P + "planted errors found, of 9, most common score", 0, statistics.mode(found), 0),
        (P + "readers who found five or more, %", 14.5, 100 * sum(f >= 5 for f in found) / len(found), 0.05),
        (P + "mean found, of 3, missing words", 0.63, per("missing"), 0.005),
        (P + "mean found, of 3, repeated words", 0.63, per("repeated"), 0.005),
        (P + "mean found, of 3, swapped words", 0.81, per("swapped"), 0.005),
        (P + "mean found, of 9, professional (newspaper) texts", 2.32, grp("pro"), 0.005),
        (P + "mean found, of 9, school-paper texts", 1.83, grp("school"), 0.005),
    ]


def elsherif_checks(rows):
    # Table 4 of the manuscript: share right (accuracy), by display, group and kind of sentence.
    P = "Elsherif manuscript Table 4, "
    T = [("1 whole sentence at once", "dyslexia", .75, .65, .86), ("1 whole sentence at once", "no dyslexia", .79, .68, .88),
         ("2 one word at a time, one place", "dyslexia", .90, .74, .94), ("2 one word at a time, one place", "no dyslexia", .94, .84, .94),
         ("3 one word at a time, moving across", "dyslexia", .90, .73, .91), ("3 one word at a time, moving across", "no dyslexia", .93, .82, .95)]
    out = []
    for exp, grp, ctl, sw, ok in T:
        for kind, want in (("swapped", sw), ("control", ctl), ("correct", ok)):
            s, n = share(rows, "1", experiment=exp, group=grp, kind=kind)
            out.append((P + "%s, %s, %s: share right" % ("display " + exp[0], grp, kind), want, s, 0.0051))
    return out


def franzen_checks(rows, side=lambda s: []):
    P = "Franzen et al. 2021, "
    people = {}
    for r in rows:
        people.setdefault(r["person"], []).append(r)
    score = {p: statistics.mean(float(x["right"]) for x in v) for p, v in people.items()}
    grp = {p: v[0]["group"] for p, v in people.items()}
    out = [(P + "people with dyslexia", 35, sum(g == "dyslexia" for g in grp.values()), 0),
           (P + "people without dyslexia", 32, sum(g == "no dyslexia" for g in grp.values()), 0),
           (P + "people who got more than 75% right", 56, sum(s > .75 for s in score.values()), 0),
           (P + "people who got all right, %", 31.3, 100 * sum(s == 1 for s in score.values()) / len(score), 0.05),
           (P + "lowest score without dyslexia, %", 66.67, 100 * min(s for p, s in score.items() if grp[p] == "no dyslexia"), 0.005),
           (P + "lowest score with dyslexia, %", 55.56, 100 * min(s for p, s in score.items() if grp[p] == "dyslexia"), 0.005)]
    sc = side("-scores")
    for g, want in (("dyslexia", (9.40, 9.91)), ("no dyslexia", (12.84, 10.16))):
        for col, w in zip(("coding", "symbol_search"), want):
            out.append((P + "%s test, %s, mean scaled score" % (col, g), w, statistics.mean(float(r[col]) for r in sc if r["group"] == g), 0.005)) if sc else None
    tx = side("-texts")
    for g, want in (("dyslexia", 178.09), ("no dyslexia", 248.18)):
        if tx:
            out.append((P + "median words per minute over all texts, " + g, want, statistics.median(float(r["words_per_minute"]) for r in tx if r["group"] == g), 0.005))
    return out


def jayes_checks(rows, side=lambda s: []):
    P = "Jayes et al. 2022, Exp 1, "
    g = lambda c: [float(r["answer"]) for r in rows if r["condition"] == c]
    a, b = g("page with links, sentence has links"), g("page with links, sentence has no links")
    return [(P + "mean rating, sentences with links", 3.28, statistics.mean(a), 0.005), (P + "SD, sentences with links", 1.25, statistics.stdev(a), 0.005),
            (P + "mean rating, sentences without links on pages with links", 3.10, statistics.mean(b), 0.005),
            (P + "SD, sentences without links on pages with links", 1.30, statistics.stdev(b), 0.005)]


def fitzsimmons_checks(rows, side=lambda s: []):
    P = "Fitzsimmons et al. 2020, Table 1, Exp 1, % of target words skipped, "
    out = []
    pub = {("read to understand", "link", "high"): 52, ("read to understand", "link", "low"): 48, ("read to understand", "plain", "high"): 54,
           ("read to understand", "plain", "low"): 51, ("skim read", "link", "high"): 52, ("skim read", "link", "low"): 48,
           ("skim read", "plain", "high"): 68, ("skim read", "plain", "low"): 63}
    for (t, w, f), want in pub.items():
        v = [int(r["skipped"]) for r in rows if (r["task"], r["word_type"], r["frequency"]) == (t, w, f)]
        out.append((P + "%s, %s word, %s frequency" % (t, w, f), want, 100 * sum(v) / len(v), 0.5))
    return out


def johnson_checks(rows, side=lambda s: []):
    P = "Johnson et al. 2024, "
    twin, plain = JOHN_KIND["1"], JOHN_KIND["2"]
    def pc(e, k, f=None, ans=None):
        v = [r for r in rows if r["experiment"].startswith("Experiment %d" % e) and r["kind"] == k and f in (None, r["frequency"])]
        return 100 * sum(r["right"] == "0" and ans in (None, r["answer"]) for r in v) / len(v)
    n = lambda e: len({r["person"] for r in rows if r["experiment"].startswith("Experiment %d" % e)})
    out = [(P + "Exp 1, people", 40, n(1), 0), (P + "Exp 2, people", 47, n(2), 0),
           (P + "Exp 1, % misread, words with a twin", 7.6, pc(1, twin), 0.05), (P + "Exp 1, % misread, matched words", 1.7, pc(1, plain), 0.05),
           (P + "Exp 1, % read as the twin", 3.5, pc(1, twin, ans="read as its twin"), 0.05), (P + "Exp 1, % other mistakes, words with a twin", 4.1, pc(1, twin, ans="another mistake"), 0.05),
           (P + "Exp 2, % misread, words with a twin", 11.3, pc(2, twin), 0.05), (P + "Exp 2, % misread, matched words", 3.8, pc(2, plain), 0.05),
           (P + "Exp 2, % read as the twin", 6.6, pc(2, twin, ans="read as its twin"), 0.05)]
    for e, k, f, want in ((1, twin, "1", 8.9), (1, twin, "2", 6.5), (1, plain, "1", 2.0), (1, plain, "2", 1.4), (2, twin, "1", 15.5), (2, twin, "2", 7.9),
                          (2, plain, "1", 5.4), (2, plain, "2", 2.5)):
        out.append((P + "Exp %d, %% misread, %s, %s" % (e, "words with a twin" if k == twin else "matched words", JOHN_FREQ[f]), want, pc(e, k, JOHN_FREQ[f]), 0.051))
    eyes = side("-eyes")
    for col, what, a, b, m in (("skipped", "% skipped", 11.6, 11.9, 100), ("first_fixation_ms", "first look, ms", 292, 290, 1), ("first_pass_ms", "first pass, ms", 336, 328, 1),
                               ("total_ms", "total time, ms", 431, 385, 1), ("looked_back_in", "% looked back to", 19.7, 14.2, 100), ("second_pass_ms", "second pass, ms", 87, 51, 1),
                               ("after_total_ms", "total time on the words after, ms", 545, 511, 1)):
        for k, want in ((twin, a), (plain, b)) if eyes else ():
            v = [m * int(r[col]) for r in eyes if r["kind"] == k and r[col] != ""]
            out.append((P + "Table 3, %s, %s" % (what, "words with a twin" if k == twin else "matched words"), want, statistics.mean(v), 0.5 if m == 1 else 0.05))
    return out


CHECKS = {"d-johnson2023": johnson_checks, "d-franzen2021": franzen_checks, "d-jayes2022": jayes_checks, "d-fitzsimmons2020": fitzsimmons_checks,
          "d-bentley2026": bentley_checks, "d-staub2024": staub_checks, "d-elsherif2026": elsherif_checks}


# ---------------------------------------------------------------- commands
def cmd_list(a):
    g, src = load_graph()
    ids = [k for k, n in (g["nodes"].items() if g else []) if n["metadata"].get("type") == "dataset"]
    for k in REG:
        if k not in ids:
            ids.append(k)
    print("%-22s %-12s %-9s %s" % ("dataset", "access", "can load", "licence as the researchers state it; what is in it"))
    for k in sorted(ids):
        m = info(g, k) or {}
        can = "yes" if k in LOADERS else "no"
        note = " (not in the graph yet: proposed box in research/proposed/)" if k in REG and not box(g, k) else ""
        print("%-22s %-12s %-9s %s | %s%s" % (k, m.get("access", "?"), can, m.get("licence", "?"),
              ", ".join(m.get("contents", [])) or "not listed", note))
    print("\n'can load' = this program can download it from its researchers and write the common table. "
          "Others are listed so you can see their licence and where they are.")


def osf_files(node, wanted):
    """Walk the researchers' file list, only into folders that lead to the wanted files."""
    found = {}

    def walk(url):
        while url:
            d = api_json(url)
            for f in d["data"]:
                a = f["attributes"]; mp = a["materialized_path"]
                if a["kind"] == "folder":
                    if any(w.startswith(mp) for w in wanted):
                        walk(f["relationships"]["files"]["links"]["related"]["href"] + "?page[size]=100")
                elif mp in wanted:
                    found[mp] = dict(size=a["size"], url=f["links"]["download"], md5=(a.get("extra", {}).get("hashes", {}) or {}).get("md5"),
                                     sha256=(a.get("extra", {}).get("hashes", {}) or {}).get("sha256"))
            url = d["links"].get("next")
    walk("%s/nodes/%s/files/osfstorage/?page[size]=100" % (OSF_API, node))
    return found


live_licence = [None]


def free_ok(a):
    import shutil
    free = shutil.disk_usage(os.path.abspath(a.to)).free / 1024 ** 3
    if free < a.min_free_gb:
        fail("\nOnly %.0f GB of disk is free; this program stops below %g GB. Nothing more was downloaded. If that is "
             "enough room for you, run `get` again with --min-free-gb and a smaller number." % (free, a.min_free_gb))


def new_files_only(folder, names):
    """Stop before any download if a file we would write is already there. Nothing is overwritten, and a file that was
    there before is never removed when a download fails."""
    there = [n for n in list(names) + ["SHA256SUMS.txt", "SOURCE.txt"] if os.path.exists(os.path.join(folder, n))]
    if there:
        fail("\n%s already holds %s. Use a new folder so nothing is overwritten. Nothing was downloaded." % (folder, ", ".join(there)))


def stream_to(url, dest, limit, expect_size=None, expect_md5=None):
    """Download one file, one chunk at a time, to dest. Returns (bytes, sha256). Removes the part file on any failure."""
    tmp = dest + ".part"
    try:
        h = hashlib.sha256(); m5 = hashlib.md5(); n = 0
        with http(url) as resp, open(tmp, "wb") as out:
            size = expect_size if expect_size is not None else int(resp.headers.get("Content-Length") or 0)
            if size and size > limit:
                raise ValueError("the file is %d bytes, over this program's limit" % size)
            while True:
                b = resp.read(1 << 20)
                if not b:
                    break
                n += len(b)
                if n > limit:
                    raise ValueError("the file is over this program's limit")
                h.update(b); m5.update(b); out.write(b)
        if size and n != size:
            raise ValueError("got %d bytes, the researchers list %d" % (n, size))
        if expect_md5 and m5.hexdigest() != expect_md5:
            raise ValueError("the file does not match the researchers' checksum")
    except Exception:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise
    os.replace(tmp, dest)
    return n, h.hexdigest()


def get_ukds(a, g, m, r):
    """UK Data Service ReShare: open, no sign-in. The zips are kept exactly as published."""
    try:
        page = http(r["page"]).read().decode("utf-8", errors="replace")
    except Exception as e:
        fail("\nCould not reach the researchers' page (%s). Nothing was downloaded." % why(e))
    if "without the requirement for registration" not in page:
        fail("\nThe page no longer says the data is open without registration. Nothing was downloaded.")
    lics = {}
    for url, name in r["zips"]:
        i, seg = -1, ""
        for m_ in re.finditer(re.escape(name), page):  # the name appears first in page headers; take the file's own entry
            if "creativecommons.org/licenses/" in page[m_.start():m_.start() + 3000]:
                i, seg = m_.start(), page[m_.start():m_.start() + 3000]
                break
        j = seg.find("creativecommons.org/licenses/")
        k = re.match(r"([a-z-]+)/(\d\.\d)", seg[j + len("creativecommons.org/licenses/"):]) if j >= 0 else None
        if i < 0 or "Accessible to: Anyone (open access data)" not in re.sub(r"\s+", " ", re.sub("<[^>]+>", " ", seg)) or not k or k.group(1) != "by":
            fail("\n%s is not shown on the page as open to anyone under CC BY. Nothing was downloaded." % name)
        lics[name] = "CC BY " + k.group(2)
        print("On their page right now, %s: %s" % (name, lics[name]))
    print("Cite as:  %s" % cite(g, a.id))
    new_files_only(a.to, [name for _, name in r["zips"]])
    os.makedirs(a.to, exist_ok=True)
    got, sums = [], []
    for url, name in r["zips"]:  # one at a time
        dest = os.path.join(a.to, name)
        free_ok(a)
        try:
            n, sha = stream_to(url, dest, MAX_OPEN)
        except Exception as e:
            for d in got:
                os.remove(d)
            fail("\nDownload of %s failed (%s). The files fetched so far were removed." % (name, why(e)))
        got.append(dest); sums.append((sha, name)); print("  got %s (%d bytes, SHA-256 %s)" % (name, n, sha))
        seen = r.get("seen", {}).get(name)  # this site lists no checksum of its own, so compare with the file we checked
        if seen and seen != sha:
            print("  Note: %s is not the same file we checked on %s. The researchers may have changed it, so run `check` "
                  "before you trust a table made from it." % (name, r["seen_on"]))
        elif seen:
            print("  the same file we checked on %s" % r["seen_on"])
    finish_get(a, g, r, sums, "; ".join("%s: %s" % kv for kv in lics.items()), "see the page")


def finish_get(a, g, r, sums, licence, stamp):
    with open(os.path.join(a.to, "SHA256SUMS.txt"), "w", encoding="utf-8", newline="\n") as f:
        for sha, name in sums:
            f.write("%s  %s\n" % (sha, name))
    with open(os.path.join(a.to, "SOURCE.txt"), "w", encoding="utf-8") as s:
        s.write("These files come from their authors, downloaded on %s from %s\nLicence as the researchers state it: %s\n"
                "Researchers' page last changed: %s\nCite as: %s\nKept exactly as published (SHA256SUMS.txt). Not endorsed by the researchers.\n"
                % (time.strftime("%Y-%m-%d"), r["page"], licence, stamp, cite(g, a.id)))
    print("\nDone. These files come from their authors (%s). Cite them." % r["page"])


def cmd_get(a):
    g, _ = load_graph()
    r = REG.get(a.id)
    m = info(g, a.id)
    if m is None:
        fail("No dataset called %s. Run `list`." % a.id)
    access, url = m.get("access", ""), str(m.get("url", ""))
    print("Dataset:  %s\nLicence:  %s (as the researchers state it)\nOwners' page: %s" % (a.id, m.get("licence", "not stated"), url))
    if access != "open":
        fail("\nNot downloaded: this data is '%s'. It is not public, so ask the authors (see the paper). Nothing was fetched." % access, 2)
    if "view_only" in url or "view_only" in (r or {}).get("page", ""):
        fail("\nNot downloaded: the address is a view-only link, which the researchers shared privately. Nothing was fetched.", 2)
    if not r or not r["files"] or a.id not in LOADERS:
        fail("\nNot downloaded: this program does not know the files of %s yet. Open the researchers' page above." % a.id, 3)
    if r.get("ukds"):
        return get_ukds(a, g, m, r)
    # What the researchers' own page says about the licence, asked live.
    try:
        d = api_json("%s/nodes/%s/?embed=license" % (OSF_API, r["osf"]))["data"]
        lic = (d.get("embeds", {}).get("license", {}).get("data", {}) or {}).get("attributes", {}).get("name")
        print("On their page right now: %s" % (lic or "no licence is set"))
        live_licence[0] = lic
        stamp = api_json("%s/nodes/%s/?fields[nodes]=date_modified" % (OSF_API, r["osf"]))["data"]["attributes"]["date_modified"]
    except Exception as e:
        fail("\nCould not reach the researchers' page (%s). Nothing was downloaded." % why(e))
    print("Cite as:  %s" % cite(g, a.id))
    if str(m.get("licence", "")).lower().startswith("not stated") or not m.get("licence"):
        print("\nNo licence is stated. Use the files to read and check; do not put them on another site or hand them on. "
              "Ask the authors before reuse.")
    try:
        files = osf_files(r["osf"], set(r["files"]))
    except Exception as e:
        fail("\nCould not read the researchers' file list (%s). Nothing was downloaded." % why(e))
    miss = [w for w in r["files"] if w not in files]
    if miss:
        fail("\nThe researchers' page no longer has: %s. They may have moved or corrected the files. Nothing was downloaded." % ", ".join(miss))
    limit = MAX_OPEN if (lic or "").lower().startswith("cc-by") else MAX_FILE  # big files only under an explicit open licence
    big = [w for w, f in files.items() if (f["size"] or 0) > limit]
    if big or sum(f["size"] or 0 for f in files.values()) > limit:
        fail("\nThese files are over this program's limit (%d MB) for this licence: nothing was downloaded." % (limit >> 20))
    new_files_only(a.to, [os.path.basename(w) for w in r["files"]])
    os.makedirs(a.to, exist_ok=True)
    got, sums = [], []
    for w in r["files"]:  # one at a time
        f = files[w]; name = os.path.basename(w); dest = os.path.join(a.to, name)
        free_ok(a)
        try:
            n, sha = stream_to(f["url"], dest, limit, f["size"], f["md5"])
        except Exception as e:
            for d in got:
                os.remove(d)
            fail("\nDownload of %s failed (%s). The files fetched so far were removed." % (name, why(e)))
        got.append(dest); sums.append((sha, name))
        print("  got %s (%d bytes, SHA-256 %s, checked against the researchers' checksum)" % (name, n, sha))
    finish_get(a, g, r, sums, (lic or m.get("licence", "not stated")), stamp)


def write_csv(path, cols, rows):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, cols, lineterminator="\n"); w.writeheader(); w.writerows(rows)


def cmd_table(a):
    if a.id not in LOADERS:
        fail("No loader for %s. Run `list`; 'can load' says which." % a.id)
    rows = LOADERS[a.id](a.src)
    cols = LAYOUTS.get(a.id, LAYOUT)
    write_csv(a.out, cols, rows)
    kinds = {}
    for r in rows:
        kinds[r.get("kind", r.get("task", ""))] = kinds.get(r.get("kind", r.get("task", "")), 0) + 1
    print("Wrote %d rows to %s (%d people). Kinds: %s" % (len(rows), a.out, len({(r.get("experiment"), r.get("group"), r["person"]) for r in rows}), kinds))
    stem = a.out[:-4] if a.out.endswith(".csv") else a.out
    for suffix, (c, rs) in (EXTRAS[a.id](a.src).items() if a.id in EXTRAS else []):
        write_csv(stem + suffix + ".csv", c, rs)
        print("Also wrote %s (%d rows)" % (stem + suffix + ".csv", len(rs)))
    print("Empty means not known. Read data-layout.md for what each code means. Cite: %s" % cite(load_graph()[0], a.id))


def cmd_check(a):
    if a.id not in CHECKS:
        fail("No published numbers stored for %s." % a.id)
    rows = list(csv.DictReader(open(a.table, encoding="utf-8", newline="")))
    cols = LAYOUTS.get(a.id, LAYOUT)
    if rows and set(rows[0]) != set(cols):
        fail("%s is not in the layout of %s." % (a.table, a.id))
    stem = a.table[:-4] if a.table.endswith(".csv") else a.table
    side = lambda suffix: list(csv.DictReader(open(stem + suffix + ".csv", encoding="utf-8", newline=""))) if os.path.isfile(stem + suffix + ".csv") else []
    bad = 0
    print("%-92s %9s %9s  %s" % ("number printed by the researchers (or in our earlier check)", "printed", "table", ""))
    for what, want, got, tol in CHECKS[a.id](rows, side) if a.id in ("d-franzen2021", "d-jayes2022", "d-fitzsimmons2020", "d-johnson2023") else CHECKS[a.id](rows):
        ok = abs(want - got) <= tol
        bad += not ok
        print("%-92s %9s %9.4g  %s" % (what, want, got, "same" if ok else "DIFFERENT"))
    print("\n%d of the numbers differ." % bad if bad else "\nAll numbers agree.")
    sys.exit(1 if bad else 0)


def cmd_keep(a):
    """Make a held copy of an openly licensed dataset: originals byte for byte (except held-back files), checksums, tables."""
    import shutil
    r = REG.get(a.id)
    if not r or a.id not in LOADERS:
        fail("No loader for %s." % a.id)
    hold = set(r.get("hold", []))
    names = [os.path.basename(f) for f in r["files"]] if not r.get("ukds") else [n for _, n in r["zips"]]
    os.makedirs(a.release, exist_ok=True); os.makedirs(a.repo, exist_ok=True)
    sums = []
    for n in names:
        if n in hold:
            print("  held back, not copied: %s" % n); continue
        dest = os.path.join(a.release, n)
        if os.path.exists(dest):
            fail("%s already exists." % dest)
        shutil.copyfile(need(a.src, n), dest)
        sums.append((sha256_of(dest), n)); print("  copied %s" % n)
    with open(os.path.join(a.release, "SHA256SUMS.txt"), "w", encoding="utf-8", newline="\n") as f:
        for sha, n in sums:
            f.write("%s  %s\n" % (sha, n))
    shutil.copyfile(os.path.join(a.release, "SHA256SUMS.txt"), os.path.join(a.repo, "SHA256SUMS.txt"))
    tmp = argparse.Namespace(id=a.id, src=a.src, out=os.path.join(a.repo, a.id + "-table.csv"))
    cmd_table(tmp)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="cmd", required=True)
    s.add_parser("list").set_defaults(f=cmd_list)
    x = s.add_parser("get"); x.add_argument("id"); x.add_argument("--to", required=True, help="a folder name; made if new")
    x.add_argument("--min-free-gb", type=float, default=MIN_FREE_GB, help="stop when less disk than this is free (default %d)" % MIN_FREE_GB)
    x.set_defaults(f=cmd_get)
    x = s.add_parser("table"); x.add_argument("id"); x.add_argument("--from", dest="src", required=True); x.add_argument("--out", required=True); x.set_defaults(f=cmd_table)
    x = s.add_parser("keep"); x.add_argument("id"); x.add_argument("--from", dest="src", required=True)
    x.add_argument("--release", required=True, help="folder for the originals, outside the repository")
    x.add_argument("--repo", required=True, help="folder in the repository for checksums and tables"); x.set_defaults(f=cmd_keep)
    x = s.add_parser("check"); x.add_argument("id"); x.add_argument("--table", required=True); x.set_defaults(f=cmd_check)
    a = p.parse_args(); a.f(a)


if __name__ == "__main__":
    main()
