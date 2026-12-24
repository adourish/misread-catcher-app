/* The research graph page: three equal ways in (cubes in 3D, flat cards, a plain list), one search with filters, one
   panel, and one chosen box that all three share. Also: chains between two boxes, "More like this", downloads, a
   side-by-side comparison and the gaps grid. "Back to the start" always works. The page's address keeps the view, so a
   copied link opens the same thing. Nothing is sent anywhere: downloads are made in the page. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var G3 = window.Graph3D, N = [], G = [], E = [], byId = {}, mode = "3d", sel = null, topic = null, ready = false;
  var ends = [null, null], chains = [], chainOn = -1, cmp = [], matches = null;
  var WORD = { paper: "Paper", finding: "Finding", concept: "Subject", method: "Method", people: "Group of people", measure: "Measure", gap: "Nothing found yet", feature: "Our feature", idea: "Idea to test (ours, not tested)", analysis: "Our analysis (not peer reviewed)", dataset: "Dataset", group: "Topic" };
  var FF = ["supports", "goes-against", "fails-to-repeat", "narrows"];   // links from one finding to another: the strongest kind of chain
  var ORDER = FF.concat(["in-paper", "about", "measures", "studied-in", "uses-method", "rests-on", "goes-against-feature", "same-data", "tests-idea", "has-data", "uses-data", "described-in", "could-test", "idea-from", "idea-fills", "cites", "gap-in"]);
  var OUT = { "supports": "Supports", "goes-against": "Goes against", "fails-to-repeat": "Fails to repeat", "narrows": "Narrows", "cites": "Cites", "in-paper": "In the paper",
    "uses-method": "Method", "studied-in": "Who took part", "about": "About", "measures": "What was measured", "gap-in": "A gap in", "rests-on": "Rests on", "goes-against-feature": "Left out because of", "idea-from": "Draws on", "idea-from:for": "Findings for it", "idea-from:against": "Findings against it", "idea-from:background": "Background", "idea-fills": "Would fill the gap", "tests-idea": "The idea it tests", "uses-data": "Reuses the data of", "has-data": "Its own data", "described-in": "Described in", "could-test": "Ideas of ours it could test", "same-data": "Counted as one study with" };
  var IN = { "supports": "Supported by", "goes-against": "Findings that go against it", "fails-to-repeat": "Findings that failed to repeat it", "narrows": "Narrowed by", "cites": "Cited by",
    "in-paper": "Findings in this paper", "uses-method": "Findings that use it", "studied-in": "Findings from these people", "about": "Findings about it", "measures": "Findings that measure it",
    "gap-in": "Gaps we found here", "rests-on": "Our features that rest on it", "goes-against-feature": "Our features left out because of it", "idea-from": "Ideas to test (ours, not tested) that draw on it", "idea-fills": "Ideas to test (ours, not tested) that would fill it", "tests-idea": "Our analyses that test it", "uses-data": "Studies and analyses that reuse it", "has-data": "The study whose own data it is", "described-in": "Datasets it describes", "could-test": "Datasets that could test it", "same-data": "Counted as one study with" };
  var READ = { full: "Read in full", part: "Read in part", summary: "Only the summary was read", none: "Not read by us: found through who cites whom" };
  var CHECKED = { agent: "checked by a second AI agent", person: "checked by a person", no: "not checked yet" };
  var CHECK = { agent: "Checked against the paper by a second AI agent", person: "Checked against the paper by a person", no: "Not checked yet" };

  function el(tag, attrs, kids) {   // a small element maker: text always goes in as text, never as HTML
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else if (k === "on") e.addEventListener("click", attrs[k]); else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function other(e, n) { return e.a === n ? e.b : e.a; }
  function idOf(x) { return x ? x.id : ""; }
  function word(x) { return x.look ? x.look.word : WORD[x.kind]; }
  function kindWord(x) { return word(x).toLowerCase().replace(" (", ", ").replace(")", "").replace(/\bai\b/g, "AI"); }   // no brackets inside brackets
  function count(g) { return g.findings ? g.findings + (g.findings === 1 ? " finding" : " findings") : g.items.length + (g.items[0] && g.items[0].kind === "feature" ? " features" : " boxes"); }
  function go(x, label, small) {   // a button that chooses x
    var b = el("button", { type: "button", "class": "go", "data-id": idOf(x), on: function () { choose(x); } }, [label || x.label]);
    if (x === sel) b.setAttribute("aria-current", "true");
    return small ? el("span", {}, [b, el("span", { "class": "small", text: " " + small })]) : b;
  }
  function linksOf(n, rel, out) { return n.links.filter(function (e) { return e.rel === rel && (out == null || (e.a === n) === out); }).map(function (e) { return other(e, n); }); }
  function isModel(n) { return n.kind === "finding" && linksOf(n, "studied-in", true).some(function (g) { return g.m.participant === "AI model"; }); }   // a finding about AI models, never people
  function sameData(e) {   // a link between findings from two papers that report one experiment: not two studies agreeing
    if (FF.indexOf(e.rel) < 0) return false; var p = paperOf(e.a), q = paperOf(e.b);
    return !!(p && q && p !== q && p.links.some(function (l) { return l.rel === "same-data" && other(l, p) === q; }));
  }
  function crosses(e) { return FF.indexOf(e.rel) >= 0 && isModel(e.a) !== isModel(e.b); }   // a link between a model finding and a people finding
  function paperOf(f) { return linksOf(f, "in-paper", true)[0] || null; }
  function say(e) { return G3.LINK[e.rel].say + (e.md.strength ? " (" + e.md.strength + ")" : "") + (crosses(e) ? " (model vs people)" : "") + (sameData(e) ? " (we count these two reports as one study)" : ""); }

  /* ---------- choosing: the one place the views meet ---------- */
  function choose(x) {
    if (mode === "3d" && ready) {   // the cubes do the choosing and tell us back (GraphPanel.show)
      if (!x) G3.choose(null); else if (x.kind === "group") G3.open(x.label); else G3.choose(x, true);
      return;
    }
    sel = x; topic = !x ? topic : x.kind === "group" ? x : x.g; render();
  }
  window.GraphPanel = { show: function (x) { sel = x; topic = G3.openTopic(); render(); } };
  function start() {
    $("q").value = ""; clearFilters(); ends = [null, null]; chains = []; chainOn = -1; sel = null; topic = null; cmp = [];
    search(); connectBox(); compareBox();
    if (ready) { G3.light(null); G3.home(); }
    render();
    $("count").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function setMode(m) {
    mode = m; document.body.classList.remove("mode-3d", "mode-flat", "mode-list"); document.body.classList.add("mode-" + m);
    document.querySelectorAll("[data-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === m)); });
    if (m === "3d" && ready) requestAnimationFrame(function () {   // the cubes catch up with what was chosen in the other views
      if (sel && sel.kind !== "group") G3.choose(sel, true); else if (topic) G3.open(topic.label); else if (sel) G3.choose(sel); else G3.home();
      lightUp();
    });
    render();
  }
  function lightUp(fly) {   // what the cubes light up: a chosen chain first, else the search matches
    if (!ready) return;
    var c = chains[chainOn];
    if (c) G3.light({ nodes: new Set(c.nodes), edges: c.edges, must: true, pills: true }, fly);
    else if (matches) G3.light({ nodes: new Set(matches), edges: [] }, false);
    else G3.light(null);
  }

  /* ---------- the panel ---------- */
  function panel() {
    var d = $("detail"), x = sel || topic; d.textContent = "";
    if (!x) { d.appendChild(el("p", { "class": "small", text: "Nothing chosen yet. Choose a topic or a finding to see it here." })); return; }
    if (x.kind === "group") {
      d.appendChild(el("p", { "class": "kind", text: x.extra ? "Box" : "Topic" }));
      d.appendChild(el("h2", { text: x.label }));
      d.appendChild(el("p", { text: count(x) + "." }));
      if (mode === "3d" && !x.open) d.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { G3.open(x.label); } }, ["Open this topic"]));
      var ideas = x.items.filter(function (n) { return n.kind === "concept"; });
      if (ideas.length) { d.appendChild(el("h3", { text: "Ideas in this topic" })); d.appendChild(el("ul", { "class": "links" }, ideas.map(function (n) { return el("li", {}, [go(n)]); }))); }
      return;
    }
    var m = x.m, paper = paperOf(x);
    d.appendChild(el("p", { "class": "kind", text: word(x) + (x.g && !x.g.extra ? " · " + x.g.label : "") }));
    d.appendChild(el("h2", { text: x.label }));
    if (m.text) d.appendChild(el("p", { text: m.text }));
    if (x.kind === "gap") d.appendChild(el("p", { "class": "small", text: "This means we found no finding on it, not that none exists." }));
    // what you can do with it
    var acts = el("div", { "class": "acts" });
    acts.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { setEnd(0, x); } }, ["Start a connection here"]));
    if (ends[0] && ends[0] !== x) acts.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { setEnd(1, x); } }, ["Connect to here"]));
    if (x.kind === "finding") {
      var on = cmp.indexOf(x) >= 0;
      acts.appendChild(el("button", { type: "button", "class": "sg-chip", "aria-pressed": String(on), on: function () { tick(x); } }, [on ? "In the comparison" : "Add to the comparison"]));
    }
    d.appendChild(acts);
    var rows = [];
    var row = function (k, v) { if (v != null && v !== "") rows.push(el("dt", { text: k }), el("dd", {}, [typeof v === "string" || typeof v === "number" ? String(v) : v])); };
    if (x.kind === "analysis") {
      row("Status", m.status || "our analysis, not peer reviewed");
      if (m.dataset) row("Data", el("span", {}, [m.dataset.url ? el("a", { href: m.dataset.url, rel: "noopener", text: m.dataset.name || "the data" }) : (m.dataset.name || ""), m.dataset.licence ? " (" + m.dataset.licence + ")" : ""]));
      if (m.plan) row("Our plan", el("span", {}, [el("a", { href: m.plan, rel: "noopener", text: "The plan" }), m.planDate ? ", written " + m.planDate + ", before the data was opened" : ""]));
      row("Where the plan was first saved", m.planSaved);
      row("Changes from the plan", m.changes && m.changes.length ? el("ul", { "class": "links" }, m.changes.map(function (c) { return el("li", {}, [c.what, el("span", { "class": "why", text: c.when || "" })]); })) : "none");
      row("Redone from scratch by a second AI agent", { matched: "yes, and the result matched", differed: "yes, and the result differed", "not yet": "not yet" }[m.redone] || m.redone);
      if (m.code) row("The program", el("a", { href: m.code, rel: "noopener", text: "Open the program" }));
    }
    if (x.kind === "finding" || x.kind === "analysis") {
      if (paper) row("Paper", go(paper, paper.label));
      if (isModel(x)) d.appendChild(el("p", { "class": "small", text: "This finding is about AI models, not people. It is never counted as a study with people." }));
      row("The numbers", m.numbers); if (isModel(x)) row("What was tested", "AI models (not people)" + (m.models && m.models.length ? ": " + m.models.join(", ") : "")); else row("Who took part", [m.who, m.n && m.who && String(m.who).indexOf(String(m.n)) < 0 ? "(" + m.n + " people)" : ""].filter(Boolean).join(" "));
      row("Language", m.language); row("How it was done", m.design); row("Limits", m.limits);
      row("Where in the paper", [m.section, m.page ? "page " + m.page : ""].filter(Boolean).join(", "));
      if (m.sectionUrl && m.sectionLink !== "none") row("Link", el("a", { href: m.sectionUrl, rel: "noopener", text: { anchor: "Open the paper at this section", text: "Open the paper near these words", page: "Open a free copy at this page" }[m.sectionLink] || "Open the paper" }));
      if (m.linkTested) row("Link tested", m.linkTested);
      row("How strong the evidence is", m.strength ? m.strength + (m.strengthBy === "ours" ? (x.kind === "analysis" ? " (our judgement)" : " (our judgement, not the authors')") : "") : "");
      row("Checked", [x.kind === "analysis" ? CHECKED[m.checked] && CHECKED[m.checked].replace(/^./, function (c) { return c.toUpperCase(); }) || "" : CHECK[m.checked] || "", m.checkNote].filter(Boolean).join(". "));
      var ms = x.links.filter(function (e) { return e.rel === "measures" && e.a === x; });
      if (ms.length) row("What was measured", el("ul", { "class": "links" }, ms.map(function (e) {
        var md = e.md; return el("li", {}, [go(e.b, e.b.label), el("span", { "class": "why", text: [md.valueText || (md.value != null ? md.value + (md.unit ? " " + md.unit : "") : ""), md.group, md.condition, md.comparable === false ? "not comparable with other studies" : ""].filter(Boolean).join("; ") })]);
      })));
    } else if (x.kind === "paper") {
      row("Who", m.authors); row("Year", m.noDate ? "no date printed" : m.year); row("Title", m.title); row("Where it was published", m.venue);
      row("How much we read", READ[m.read] || m.read);
      if (m.data) row("Is its data available?", { "public": "yes, publicly", "on request": "on request", "not public": "no", "no statement found": "we found no statement" }[m.data] + (m.dataNote ? " (" + m.dataNote + ")" : ""));
      if (m.readNote) row("Note on the reading", m.readNote);
      if (m.via) row("Why it is here", m.via);
      if (m.url) row("Link", el("a", { href: m.url, rel: "noopener", text: "Open the paper" }));
      row("Reference", m.cite);
      (m.differ || []).forEach(function (df) { row("The paper disagrees with itself", df.what + " (" + df.here + "; " + df.there + ")"); });
    } else if (x.kind === "idea") {
      row("Status", m.status || "ours, not tested");
      row("After a check", m.verdict === "holds" ? "the idea holds as first written" : m.verdict === "reworded" ? "the idea was reworded" : m.verdict);
      row("How new it looks", m.novelty); row("What to test", m.toTest); row("Our guess", m.guess); row("What a test needs", m.needs);
      row("Checked", [m.checked === "agent" ? "Checked by a second AI agent" : m.checked === "person" ? "Checked by a person" : "Not checked yet", m.checkNote].filter(Boolean).join(". "));
      if (m.doc) row("More", el("a", { href: m.doc, rel: "noopener", text: "The ideas, in full" }));
    } else if (x.kind === "dataset") {
      if (m.url) row("Where it is", el("a", { href: m.url, rel: "noopener", text: "Open the dataset's page" }));
      row("How to get it", { open: "open to everyone", "after sign-up": "after signing up", "on request": "by asking the authors" }[m.access] || m.access);
      row("Licence", m.licence); row("What the authors ask", m.terms);
      row("What is in it", (m.contents || []).join(", "));
      row("Shortest looks in the files", m.shortestFixation); row("Skipped words", m.skipping); row("Questions on understanding", m.comprehension);
      if (m.describedIn && m.describedIn.length) row("Papers that describe it", el("ul", { "class": "links" }, m.describedIn.map(function (p) {
        var doi = p.doi && /^10\./.test(p.doi) ? p.doi : null;
        return el("li", {}, [p.cite || "", doi ? el("span", { "class": "why" }, [el("a", { href: "https://doi.org/" + doi, rel: "noopener", text: "doi " + doi })]) : p.doi ? el("span", { "class": "why", text: p.doi }) : null]);
      }))); row("Who", [m.groups, m.n ? "(" + m.n + " people)" : ""].filter(Boolean).join(" ")); row("Language", m.language); row("Size", m.dataSize);
      row("How far we looked", m.opened === "files" ? "we looked inside the files" : m.opened === "page only" ? "we read only its page, not the files" : m.opened === "not opened" ? "we did not open it: this rests on the paper's own description" : m.opened);
      row("Checked", [CHECKED[m.checked] ? CHECKED[m.checked].replace(/^./, function (c) { return c.toUpperCase(); }) : "", m.checkNote].filter(Boolean).join(". "));
      d.appendChild(el("p", { "class": "small", text: "This page describes the dataset and links to it. None of its data is copied here." }));
    } else if (x.kind === "people") { row("Condition", m.condition); row("Ages", m.age); }
    else if (x.kind === "feature") row("Status", m.status);
    if (rows.length) d.appendChild(el("dl", {}, rows));
    if (x.kind === "finding") likeThis(x, d);
    // its links, grouped by what they mean, with the reason in words
    var groups = {};
    x.links.forEach(function (e) { var k = (e.a === x ? "out:" : "in:") + e.rel + (e.rel === "idea-from" && e.a === x && e.md.role ? ":" + e.md.role : ""); (groups[k] = groups[k] || []).push(e); });
    Object.keys(groups).sort(function (a, b) { return ORDER.indexOf(a.split(":")[1]) - ORDER.indexOf(b.split(":")[1]) || (a < b ? -1 : 1); }).forEach(function (k) {
      var out = k.indexOf("out:") === 0, rel = k.split(":")[1], head = k.split(":").slice(1).join(":");
      if (x.kind === "finding" && out && (rel === "in-paper" || rel === "measures")) return;   // shown above
      d.appendChild(el("h3", { text: (out ? OUT[head] || OUT[rel] : IN[rel]) || rel }));
      d.appendChild(el("ul", { "class": "links" }, groups[k].slice(0, 40).map(function (e) {
        var o = other(e, x), md = e.md, bits = [];
        if (crosses(e)) bits.push("model vs people");
        if (sameData(e)) bits.push(SAME);
        if (md.which) bits.push(md.which);
        if (md.strength) bits.push("strength: " + md.strength);
        if (md.source) bits.push(md.source === "ours" ? "our reading" : "the authors' claim");
        if (md.cannotShow) bits.push("cannot show: " + md.cannotShow);
        if (md.checked) bits.push(CHECKED[md.checked] || md.checked);
        return el("li", {}, [go(o, o.label, o.kind !== "finding" ? "(" + kindWord(o) + ")" : ""), md.reason || bits.length ? el("span", { "class": "why", text: [md.reason, bits.join(", ")].filter(Boolean).join(" — ") }) : null]);
      })));
      if (groups[k].length > 40) d.appendChild(el("p", { "class": "small", text: "And " + (groups[k].length - 40) + " more, in the plain list." }));
    });
  }

  /* ---------- More like this: other findings sharing an idea, measure, method or people, with why ---------- */
  function likeThis(f, d) {
    var mine = {}, score = new Map(), why = new Map();
    var add = function (o, s, w) { if (o === f || o.kind !== "finding") return; score.set(o, (score.get(o) || 0) + s); (why.get(o) || why.set(o, []).get(o)).push(w); };
    ["about", "measures", "uses-method", "studied-in"].forEach(function (rel) { mine[rel] = linksOf(f, rel, true); });
    mine.about.forEach(function (c) {
      var main = c === f.mainConcept;
      linksOf(c, "about", false).forEach(function (o) { add(o, main && o.mainConcept === c ? 3 : 1, (main && o.mainConcept === c ? "same main idea: " : "also about ") + c.label); });
    });
    mine.measures.forEach(function (ms) { linksOf(ms, "measures", false).forEach(function (o) { add(o, 2, "same measure: " + ms.label); }); });
    mine["uses-method"].forEach(function (mt) { linksOf(mt, "uses-method", false).forEach(function (o) { add(o, 1, "same method: " + mt.label); }); });
    mine["studied-in"].forEach(function (g) { linksOf(g, "studied-in", false).forEach(function (o) { add(o, 1, "same people: " + g.label); }); });
    f.links.forEach(function (e) { if (FF.indexOf(e.rel) >= 0) add(other(e, f), 4, "linked: " + say(e)); });
    var list = Array.from(score.keys()).filter(function (o) { return score.get(o) >= 2; }).sort(function (a, b) { return score.get(b) - score.get(a); }).slice(0, 8);
    d.appendChild(el("h3", { text: "More like this" }));
    if (!list.length) { d.appendChild(el("p", { "class": "small", text: "No other finding shares enough with this one." })); return; }
    d.appendChild(el("ul", { "class": "links" }, list.map(function (o) {
      var w = why.get(o).filter(function (v, i, a) { return a.indexOf(v) === i; }); var p = paperOf(o);
      return el("li", {}, [go(o, o.label, p ? "(" + p.label + ")" : ""), el("span", { "class": "why", text: "Why: " + w.join("; ") })]);
    })));
  }

  /* ---------- Find connections: up to 5 ranked chains between two boxes ---------- */
  // What counts as a connection, the same rule as the research graph's reading skill (graph.py, grade):
  // 1: findings that bear on each other (only links between findings);
  // 2: the same topic or measure, worth comparing though no one has linked them (one shared subject, measure or paper at
  //    most, so at most two other links, and at most 4 steps);
  // 0: not a connection: anything through one of our ideas, a shared group of people or method, a gap, a paper both cite,
  //    or a longer way round.
  var SAME = "These two findings come from two papers we count as one study, so they are not two studies agreeing.";   // the reason itself is in the data, on the same-data link
  var LOOSE = ["uses-method", "studied-in", "gap-in", "idea-from", "idea-fills", "tests-idea", "cites", "has-data", "uses-data", "described-in", "could-test", "same-data"];   // sharing a dataset is not a connection either
  var COST = { "supports": 1, "goes-against": 1, "narrows": 1, "fails-to-repeat": 1, "idea-from": 12, "cites": 4, "in-paper": 4, "about": 5, "measures": 6, "uses-method": 30, "studied-in": 30, "gap-in": 30 };
  function cost(e) { return COST[e.rel] || 9; }
  function grade(c) {
    var es = c.edges;
    if (es.some(function (e) { return LOOSE.indexOf(e.rel) >= 0 || sameData(e); }) || es.filter(function (e) { return FF.indexOf(e.rel) < 0; }).length > 2 || es.length > 4) return 0;
    return es.every(function (e) { return FF.indexOf(e.rel) >= 0; }) ? 1 : 2;
  }
  var MAXSTEPS = 6;   // a connection has at most 4 steps; 6 leaves room for the loosely alike ones, and keeps the search fast
  function shortest(a, b, banN, banE, maxSteps) {   // the cheapest chain from a to b of at most maxSteps links, avoiding some boxes and links (Dijkstra with a heap)
    maxSteps = maxSteps == null ? MAXSTEPS : maxSteps;
    var dist = new Map([[a, 0]]), steps = new Map([[a, 0]]), prev = new Map(), done = new Set(), heap = [[0, a]];
    var push = function (x) { heap.push(x); var i = heap.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; var t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
    var pop = function () { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; var t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; };
    while (heap.length) {
      var u = pop()[1]; if (done.has(u)) continue; done.add(u); if (u === b) break;
      if (steps.get(u) >= maxSteps) continue;
      u.links.forEach(function (e) {
        var v = other(e, u); if (banN.has(v) || banE.has(e) || done.has(v)) return;
        if (v !== b && v.kind === "group") return;
        var dv = dist.get(u) + cost(e); if (!dist.has(v) || dv < dist.get(v)) { dist.set(v, dv); steps.set(v, steps.get(u) + 1); prev.set(v, { n: u, e: e }); push([dv, v]); }
      });
    }
    if (!done.has(b)) return null;
    var nodes = [b], edges = [], c = b; while (c !== a) { var p = prev.get(c); edges.unshift(p.e); nodes.unshift(p.n); c = p.n; }
    return { nodes: nodes, edges: edges, cost: dist.get(b) };
  }
  function kChains(a, b, k) {   // Yen's method: the k cheapest chains with no box twice
    var A = [], B = [], first = shortest(a, b, new Set(), new Set()); if (!first) return [];
    A.push(first);
    var key = function (p) { return p.edges.map(function (e) { return E.indexOf(e); }).join(","); };
    while (A.length < k) {
      var last = A[A.length - 1];
      for (var i = 0; i < last.nodes.length - 1; i++) {
        var spur = last.nodes[i], rootN = last.nodes.slice(0, i + 1), rootE = last.edges.slice(0, i), banE = new Set(), banN = new Set(rootN.slice(0, -1));
        A.concat(B).forEach(function (p) { if (p.nodes.length > i && p.nodes.slice(0, i + 1).every(function (n, j) { return n === rootN[j]; })) banE.add(p.edges[i]); });
        var sp = shortest(spur, b, banN, banE, MAXSTEPS - i); if (!sp) continue;
        var cand = { nodes: rootN.slice(0, -1).concat(sp.nodes), edges: rootE.concat(sp.edges) };
        cand.cost = cand.edges.reduce(function (s, e) { return s + cost(e); }, 0);
        if (cand.edges.length > MAXSTEPS) continue;
        var kk = key(cand); if (!A.concat(B).some(function (p) { return key(p) === kk; })) B.push(cand);
      }
      if (!B.length) break;
      B.sort(function (x, y) { return x.cost - y.cost; }); A.push(B.shift());
    }
    return A;
  }
  function loose(c) { return grade(c) === 0; }
  function kindOf(c) {   // what the chain says, in words
    var g = grade(c), via = c.nodes.slice(1, -1).filter(function (n) { return n.kind !== "finding"; });
    var name = function (n) { return (n.kind === "paper" ? "the paper “" : n.kind === "idea" ? "our untested idea “" : "the shared " + kindWord(n) + " “") + n.label + "”"; };
    if (g === 1) return "Findings that bear on each other" + (c.edges.some(crosses) ? " (one side is AI models, not people)" : "");
    if (g === 2) return "Same topic or measure: worth comparing, but no one has linked them" + (via.length ? " (through " + via.map(name).join(", then ") + ")" : "");
    if (c.edges.some(function (e) { return e.rel === "same-data" || sameData(e); })) return "Not a connection: two reports we count as one study";
    if (c.edges.some(function (e) { return e.rel === "idea-from" || e.rel === "idea-fills" || e.rel === "tests-idea"; })) return "Not a connection: only through our untested idea";
    return "Not a connection" + (via.length ? ": only through " + via.map(name).join(", then ") : "") + (c.edges.length > 4 ? ", a long way round" : "");
  }
  function setEnd(i, x) {
    ends[i] = x; if (i === 0) ends[1] = null; chains = []; chainOn = -1;
    if (ends[0] && ends[1]) {   // real connections first, at most 5 and never padded; loosely alike ones apart, at most 3
      var all = kChains(ends[0], ends[1], 10), real = all.filter(function (c) { return !loose(c); }).slice(0, 5), lo = all.filter(loose).slice(0, 3);
      lo.forEach(function (c) { c.loose = true; }); chains = real.concat(lo); chainOn = real.length ? 0 : -1; lightUp(true);
    }
    connectBox(); render(); save();
    $("connect").scrollIntoView({ block: "nearest" });
  }
  function connectBox() {
    var c = $("connect"); c.textContent = "";
    if (!ends[0]) { c.hidden = true; return; }
    c.hidden = false;
    c.appendChild(el("h2", { text: "Connections" }));
    c.appendChild(el("p", {}, ["From ", go(ends[0]), " to ", ends[1] ? go(ends[1]) : el("span", { "class": "small", text: "(choose another box, then “Connect to here”)" })]));
    c.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { ends = [null, null]; chains = []; chainOn = -1; lightUp(); connectBox(); render(); save(); } }, ["Clear the connection"]));
    if (!ends[1]) return;
    if (!chains.length) { c.appendChild(el("p", { text: "We found no chain between these two in our data. That means we found none, not that none exists." })); return; }
    var real = chains.filter(function (ch) { return !ch.loose; }), lo = chains.filter(function (ch) { return ch.loose; });
    var item = function (ch) {
      var ci = chains.indexOf(ch);
      return el("li", { "class": ci === chainOn ? "on" : "" }, [
        el("p", { "class": "how", text: kindOf(ch) + " (" + ch.edges.length + (ch.edges.length === 1 ? " step)" : " steps)") }),
        el("button", { type: "button", "class": "sg-chip", "aria-pressed": String(ci === chainOn), on: function () { chainOn = ci; lightUp(true); connectBox(); } }, [ci === chainOn ? "Lit up in the cubes" : "Light it up in the cubes"]),
        el("ol", { "class": "steps" }, ch.edges.map(function (e) {
          return el("li", {}, [go(e.a), " " + say(e) + " ", go(e.b), e.md.reason ? el("span", { "class": "why", text: e.md.reason + (e.md.source ? " (" + (e.md.source === "ours" ? "our reading" : "the authors' claim") + ")" : "") }) : null]);
        }))]);
    };
    if (real.length) {
      c.appendChild(el("p", { "class": "small", text: "Findings that bear on each other come first, then findings on the same topic or measure that no one has linked. Each step says which way the link points, with its reason. We list only what we found, so there may be fewer than five." }));
      c.appendChild(el("ol", { "class": "chains" }, real.map(item)));
    } else {
      var idea = lo[0] && lo[0].edges.some(function (e) { return e.rel === "idea-from"; });
      c.appendChild(el("p", { text: "We found no real connection. " + (idea ? "They meet only in an untested idea of ours." : lo.length ? "The nearest thing says little: a shared group of people, method, dataset or cited paper, or a long way round." : "") }));
    }
    if (lo.length) c.appendChild(el("details", { "class": "loose" }, [el("summary", { "class": "sg-btn", text: "Not connections, only loosely alike (" + lo.length + ")" }),
      el("p", { "class": "small", text: "These go through a shared group of people, a method, a dataset, a cited paper or one of our untested ideas, or the long way round. That says the two were studied alike, not that one bears on the other." }),
      el("ol", { "class": "chains" }, lo.map(item))]));
  }

  /* ---------- the comparison ---------- */
  function tick(f) {
    var i = cmp.indexOf(f); if (i >= 0) cmp.splice(i, 1); else if (cmp.length < 6) cmp.push(f); else { $("cmpnote").textContent = "Six at most: take one out first."; return; }
    compareBox(); render();
  }
  function compareBox() {
    var c = $("compare"); c.textContent = ""; c.hidden = !cmp.length; if (!cmp.length) return;
    c.appendChild(el("h2", { text: "Side by side" }));
    c.appendChild(el("p", { "class": "small", id: "cmpnote", text: cmp.length + " of up to 6 findings. " + (cmp.length < 2 ? "Add at least one more to compare." : "") }));
    c.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { cmp = []; compareBox(); render(); } }, ["Clear the comparison"]));
    if (cmp.length < 2) return;
    var rows = [["Finding", function (f) { return go(f); }], ["Paper", function (f) { var p = paperOf(f); return p ? p.label : ""; }], ["In one sentence", "text"], ["The numbers", "numbers"],
      ["What was measured", function (f) { return f.links.filter(function (e) { return e.rel === "measures" && e.a === f; }).map(function (e) { return e.b.label + (e.md.valueText ? ": " + e.md.valueText : "") + (e.md.group ? " (" + e.md.group + ")" : ""); }).join("; "); }],
      ["Who took part", "who"], ["How many people", function (f) { return isModel(f) ? "none: AI models" + (f.m.models && f.m.models.length ? " (" + f.m.models.join(", ") + ")" : "") : f.m.n; }], ["Language", "language"], ["How it was done", "design"], ["Limits", "limits"],
      ["How strong (our judgement)", "strength"], ["Checked", function (f) { return CHECK[f.m.checked] || ""; }], ["Where in the paper", function (f) { return [f.m.section, f.m.page ? "page " + f.m.page : ""].filter(Boolean).join(", "); }]];
    var t = el("table", { "class": "cmp" }, [el("caption", { "class": "small", text: "Each column is one finding." }),
      el("tbody", {}, rows.map(function (r) {
        return el("tr", {}, [el("th", { scope: "row", text: r[0] })].concat(cmp.map(function (f) { var v = typeof r[1] === "function" ? r[1](f) : f.m[r[1]]; return el("td", {}, [v == null ? "" : typeof v === "object" ? v : String(v)]); })));
      }))]);
    c.appendChild(el("div", { "class": "scroll", tabindex: "0", role: "region", "aria-label": "The comparison table, which scrolls sideways" }, [t]));
  }

  /* ---------- the gaps grid: topics against groups of people ---------- */
  function gaps() {
    var box = $("gapgrid"); box.textContent = "";
    var topics = G.filter(function (g) { return !g.extra && g.findings; }), people = N.filter(function (n) { return n.kind === "people" && n.m.participant !== "AI model"; });   // AI models are not a group of people
    if (!people.length || !topics.length) { box.appendChild(el("p", { "class": "small", text: "Not enough data for the grid yet." })); return; }
    var head = el("tr", {}, [el("th", { scope: "col", text: "Topic" })].concat(people.map(function (p) { return el("th", { scope: "col", text: p.label }); })));
    var body = topics.map(function (t) {
      return el("tr", {}, [el("th", { scope: "row", text: t.label })].concat(people.map(function (p) {
        var hits = t.items.filter(function (f) { return f.kind === "finding" && !isModel(f) && linksOf(f, "studied-in", true).indexOf(p) >= 0; });
        if (!hits.length) return el("td", { "class": "none" }, [el("span", { text: "none found" })]);
        return el("td", {}, [el("button", { type: "button", "class": "go", on: function () { setFilters({ topic: t.id, people: p.id }); } }, [hits.length + (hits.length === 1 ? " finding" : " findings")])]);
      })));
    });
    box.appendChild(el("div", { "class": "scroll", tabindex: "0", role: "region", "aria-label": "The gaps grid, which scrolls sideways" }, [el("table", { "class": "grid" }, [el("thead", {}, [head]), el("tbody", {}, body)])]));
    var noted = N.filter(function (n) { return n.kind === "gap"; });
    if (noted.length) { box.appendChild(el("h3", { text: "Gaps we noted while reading" })); box.appendChild(el("ul", { "class": "links" }, noted.map(function (n) { return el("li", {}, [go(n, n.label), el("span", { "class": "why", text: n.m.text || "" })]); }))); }
  }

  function trust() {   // how far to trust it, in numbers from the file itself
    var c = G3.meta().checked || {}, t = $("trustfacts"); t.textContent = "";
    var li = function (s) { t.appendChild(el("li", { text: s })); };
    li("AI agents read the papers and wrote every finding, in our own words.");
    if (c.findings) li("A second AI agent checked " + (c.byAgent || 0) + " of the " + c.findings + " findings against the paper. It found " + (c.errors || "an unknown number") + " wrong (a wrong number, group, direction or claim) and " + (c.smallSlips || 0) + " with small slips. All were fixed, but a check like this does not catch everything.");
    li(c.byPerson ? c.byPerson + " findings have been checked by a person." : "No person has checked the findings yet.");
    li("How strong a finding is, is our judgement, not the authors'. Read the paper before relying on a finding.");
    var rounds = Array.isArray(G3.meta().trust) ? G3.meta().trust : TRUST;   // the data's own wording when it has it
    rounds.forEach(function (r) {
      var item = el("li", {}, [el("b", { text: r.head + (r.text ? ": " : "") }), document.createTextNode(r.text || "")]);
      if (r.items && r.items.length) item.appendChild(el("ul", {}, r.items.map(function (x) { return el("li", { text: x }); })));
      t.appendChild(item);
    });
  }
  // From the research report's "How far to trust this", as the lead asked, without the names of our own check programs.
  // A trust list in the data's metadata (the same shape) takes its place.
  var TRUST = [
    { head: "The first 354 findings", text: "(rounds 1 to 4): in a later spot check, another AI agent re-read 60 of them at random and found none wrong and 14 with small slips (now fixed). Up to about 5 in 100 could still be wrong. 15 findings could not be re-checked, because we don't have the full paper (Azzarello 2026, Mason 2024, Silvers 1997)." },
    { head: "Round 5", text: "(31 papers, 247 findings): a first spot check of 60 found 4 still wrong after the fixes, so every finding was checked again by agents who had not seen the earlier checks. That found 7 wrong in all (2.8%) and 58 slips; all were fixed, each against its line in the paper. A last spot check of 60 then found none wrong and 15 with small slips (now fixed). Up to about 5 in 100 could still be wrong." },
    { head: "Round 6", text: "(the 5 papers added last, 48 findings): after the first check and fixes, another AI agent re-read every finding and found none wrong and 10 with small slips (now fixed). Up to about 7 in 100 could still be wrong, because 48 is a small number to check." },
    { head: "What went wrong and what we changed", text: "", items: [
      "A middle model's first pass made clearly more errors than a strong model's: in findings, about twice as many in one round. Papers our claims rest on now get a strong model's first pass.",
      "One unchecked claim from a checker went into 11 findings. A fix now goes in only with the line in the paper that supports it.",
      "Journal details were sometimes written from memory. Every paper's DOI, title, year, volume and pages are now checked against Crossref.",
      "Some short phrases were copied from the papers into the \"who\" and \"design\" fields. Every field is now scanned for 8 or more words in a row from the paper." ] }
  ];

  /* ---------- under the cubes: the open topic's findings, in the order of the stacks ---------- */
  function topicList() {
    var t = $("topiclist"); t.textContent = "";
    if (!topic) return;
    t.appendChild(el("h2", { text: topic.label + ": " + count(topic) }));
    t.appendChild(el("p", { "class": "small", text: "In the same order as the stacks, from the back left. Pressing a line picks its cube." }));
    t.appendChild(el("ol", {}, topic.items.map(function (n) { return el("li", {}, [go(n, n.label, n.kind !== "finding" ? "(" + kindWord(n) + ")" : "")]); })));
  }

  /* ---------- flat cards: a few boxes at a time ---------- */
  function flat() {
    var f = $("flat"); f.textContent = "";
    if (!topic) {
      f.appendChild(el("h2", { text: "Topics" }));
      f.appendChild(el("div", { "class": "cards" }, G.filter(function (g) { return !g.extra; }).map(function (g) {
        var ideas = g.items.filter(function (n) { return n.kind === "concept"; }).map(function (n) { return n.label; });
        var lit = matches ? g.items.filter(function (n) { return matches.indexOf(n) >= 0; }).length : 0;
        return el("div", { "class": "card" + (g === sel ? " on" : "") }, [
          el("button", { type: "button", "class": "topicbtn", "data-id": g.id, on: function () { choose(g); } }, [g.label]),
          el("p", { "class": "small", text: count(g) + (lit ? ", " + lit + " match the search" : "") + (ideas.length ? ". Ideas: " + ideas.slice(0, 4).join(", ") + (ideas.length > 4 ? ", and more" : "") : "") })]);
      })));
      return;
    }
    f.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { sel = null; topic = null; render(); } }, ["All topics"]));
    f.appendChild(el("h2", { text: topic.label + ": " + count(topic) }));
    var cards = [], byIdea = {};
    topic.items.forEach(function (n) {
      var k = n.kind === "concept" ? n.id : n.kind === "finding" && n.mainConcept && n.mainConcept.g === topic ? n.mainConcept.id : n.kind;
      (byIdea[k] = byIdea[k] || []).push(n);
    });
    Object.keys(byIdea).forEach(function (k) {
      var list = byIdea[k], head = byId[k] && byId[k].kind === "concept" ? byId[k] : null;
      var rest = head ? list.filter(function (n) { return n !== head; }) : list;
      cards.push(el("div", { "class": "card" + (list.indexOf(sel) >= 0 ? " on" : "") }, [
        el("h3", {}, [head ? go(head, head.label) : (WORD[k] || k) + "s"]),
        el("ul", {}, rest.map(function (n) { return el("li", {}, [go(n, n.label, n.kind === "finding" ? [n.m.strength, n.m.year, matches && matches.indexOf(n) >= 0 ? "matches" : ""].filter(Boolean).join(", ") : "")]); }))]));
    });
    f.appendChild(el("div", { "class": "cards" }, cards));
  }

  /* ---------- the plain list: everything, made once ---------- */
  function list() {
    var l = $("list");
    l.appendChild(el("h2", { text: "Everything, by topic" }));
    G.forEach(function (g) {
      l.appendChild(el("h3", {}, [go(g, g.label + " (" + count(g) + ")")]));
      l.appendChild(el("ul", {}, g.items.map(function (n) { return el("li", {}, [go(n, n.label, "(" + kindWord(n) + (n.m.year ? ", " + n.m.year : "") + ")")]); })));
    });
  }
  function mark() {   // the chosen box, marked wherever it is listed
    document.querySelectorAll("#list .go, #results .go").forEach(function (b) { if (b.dataset.id === idOf(sel)) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  }

  /* ---------- search with filters ---------- */
  var hay = new Map(), FIL = ["topic", "method", "people", "language", "from", "to", "strength", "nmin", "read"];
  function filters() { var f = {}; FIL.forEach(function (k) { var v = $("f-" + k).value.trim(); if (/^(from|to|nmin)$/.test(k)) v = v.replace(/\D/g, ""); if (v) f[k] = v; }); return f; }   // number boxes are text boxes with a number keypad: keep only the digits
  function clearFilters() { FIL.forEach(function (k) { $("f-" + k).value = ""; }); }
  function setFilters(f) { clearFilters(); Object.keys(f).forEach(function (k) { $("f-" + k).value = f[k]; }); $("filters").open = true; search(); $("q").scrollIntoView({ block: "start" }); }
  function fill() {   // the choices in each filter, from the data
    var opt = function (id, items) { var s = $("f-" + id); items.forEach(function (it) { s.appendChild(el("option", { value: it[0], text: it[1] })); }); };
    opt("topic", G.filter(function (g) { return !g.extra; }).map(function (g) { return [g.id, g.label]; }));
    opt("method", N.filter(function (n) { return n.kind === "method"; }).map(function (n) { return [n.id, n.label]; }));
    opt("people", N.filter(function (n) { return n.kind === "people"; }).map(function (n) { return [n.id, n.label]; }));
    var langs = {}; N.forEach(function (n) { if (n.kind === "finding" && n.m.language) langs[n.m.language] = 1; });
    opt("language", Object.keys(langs).sort().map(function (l) { return [l, l]; }));
  }
  function search() {
    var q = $("q").value.trim().toLowerCase(), f = filters(), r = $("results"), out = $("found"); r.textContent = "";
    var any = Object.keys(f).length;
    if (q.length < 2 && !any) { matches = null; out.textContent = ""; $("filtercount").textContent = ""; lightUp(); render(); return; }
    var terms = q.length >= 2 ? q.split(/\s+/) : [];
    var pool = any ? N.filter(function (n) { return n.kind === "finding" || (f.read && n.kind === "paper" && Object.keys(f).length === 1); }) : G.concat(N);
    matches = pool.filter(function (x) {
      var h = hay.get(x); if (!terms.every(function (t) { return h.indexOf(t) >= 0; })) return false;
      if (x.kind !== "finding") return x.kind !== "paper" || !f.read || x.m.read === f.read;
      var m = x.m, p = paperOf(x);
      if (f.topic && x.g.id !== f.topic) return false;
      if (f.method && linksOf(x, "uses-method", true).every(function (o) { return o.id !== f.method; })) return false;
      if (f.people && linksOf(x, "studied-in", true).every(function (o) { return o.id !== f.people; })) return false;
      if (f.language && m.language !== f.language) return false;
      if (f.from && !(m.year >= +f.from)) return false;
      if (f.to && !(m.year <= +f.to)) return false;
      if (f.strength && m.strength !== f.strength) return false;
      if (f.nmin && (isModel(x) || !(m.n >= +f.nmin))) return false;
      if (f.read && (!p || p.m.read !== f.read)) return false;
      return true;
    });
    out.textContent = matches.length ? matches.length + " found" + (mode === "3d" ? ", lit up in the cubes" : "") + (matches.length > 25 ? ". The first 25 are listed here; the downloads can take them all." : ".") : "Nothing found. That means nothing in our data matches, not that no study exists.";
    $("filtercount").textContent = any ? any + (any === 1 ? " filter on" : " filters on") : "";
    matches.slice(0, 25).forEach(function (x) { r.appendChild(el("li", {}, [go(x, x.label, "(" + kindWord(x) + (x.g ? ", " + x.g.label : "") + ")")])); });
    lightUp(); render();
  }

  /* ---------- downloads, made in the page ---------- */
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function about() {   // the same notes in every file: the date, how it was checked, that AI did the reading, how to cite it
    var M = G3.meta(), c = M.checked || {}, where = location.origin + location.pathname;
    return {
      made: "Downloaded " + today() + " from the Misread Catcher research graph, built " + (M.built || "unknown") + ".",
      read: M.readBy || "AI agents did the reading and wrote the findings in their own words.",
      checked: c.findings ? c.findings + " findings; " + (c.byAgent || 0) + " checked against the paper by a second AI agent and " + (c.byPerson || 0) + " by a person; " + (c.errors || "?") + " found wrong and " + (c.smallSlips || 0) + " with small slips, all fixed. " + (c.note || "") : "How it was checked: see the page.",
      cite: "Misread Catcher research graph (built " + (M.built || "unknown") + "). " + where + ". Downloaded " + today() + ".",
      licence: M.licence || "",
      scope: $("scope").value === "search" && matches ? "Only what the search showed: " + ($("q").value.trim() ? "words “" + $("q").value.trim() + "”" : "") + (Object.keys(filters()).length ? " filters " + JSON.stringify(filters()) : "") + "." : "Everything in the graph."
    };
  }
  function picked() {   // the findings and papers to put in a file
    var all = $("scope").value !== "search" || !matches;
    var fs = all ? N.filter(function (n) { return n.kind === "finding"; }) : matches.filter(function (n) { return n.kind === "finding"; });
    var ps = all ? N.filter(function (n) { return n.kind === "paper"; }) : [];
    if (!all) { var seen = new Set(); fs.forEach(function (f) { var p = paperOf(f); if (p) seen.add(p); }); matches.forEach(function (n) { if (n.kind === "paper") seen.add(n); }); ps = Array.from(seen); }
    return { findings: fs, papers: ps, all: all };
  }
  function linkSet() {   // the boxes and links for the connection files: links whose two ends are both in the results
    var all = $("scope").value !== "search" || !matches, keep = new Set(all ? N : matches.filter(function (n) { return n.kind !== "group"; }));
    return { boxes: Array.from(keep), links: E.filter(function (e) { return keep.has(e.a) && keep.has(e.b); }) };
  }
  var WHOSE = { ours: "our reading", authors: "the authors' claim" };
  function save_(name, text, type) {
    var a = el("a", { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    $("dlnote").textContent = "Made " + name + ".";
  }
  var csvCell = function (v) { v = v == null ? "" : String(v); return '"' + v.replace(/"/g, '""') + '"'; };
  var DL = {
    json: function () {
      var P = picked(), A = about(), keep = new Set(P.findings.concat(P.papers));
      if (P.all) N.forEach(function (n) { keep.add(n); }); else P.findings.forEach(function (f) { f.links.forEach(function (e) { keep.add(other(e, f)); }); });
      var nodes = {}; keep.forEach(function (n) { nodes[n.id] = { label: n.label, metadata: n.m }; });
      var edges = E.filter(function (e) { return keep.has(e.a) && keep.has(e.b); }).map(function (e, i) { return { id: "e" + (i + 1), source: e.a.id, target: e.b.id, relation: e.rel, metadata: e.md }; });
      var meta = Object.assign({}, G3.meta(), { download: A });
      return JSON.stringify({ graph: { id: "misread-catcher-research-graph", label: "Misread Catcher research graph", type: "research", directed: true, metadata: meta, nodes: nodes, edges: edges } }, null, 1);
    },
    csv: function () {   // one row per finding; a byte order mark and Windows line ends, so Excel shows accents right
      var P = picked(), A = about(), names = function (f, rel) { return linksOf(f, rel, true).map(function (o) { return o.label; }).join("; "); };
      var cols = ["finding id", "finding", "in one sentence", "numbers", "measures", "authors", "year", "title", "doi", "paper link", "section", "page", "link to the section", "who took part", "number of people", "language", "how it was done", "limits", "strength (our judgement)", "checked", "what the check found", "topic", "main idea", "methods", "groups of people", "how much of the paper we read", "is the paper's data available"];
      var notes = [A.made, A.read, A.checked, A.cite, A.scope, A.licence];   // the notes go in the last columns of every row, so the column names stay on the first line
      cols = cols.concat(["file made", "who did the reading", "how it was checked", "how to cite", "what is in this file", "licence"]);
      var lines = [cols.map(csvCell).join(",")];
      P.findings.forEach(function (f) {
        var m = f.m, p = paperOf(f) || { m: {} }, pm = p.m;
        var meas = f.links.filter(function (e) { return e.rel === "measures" && e.a === f; }).map(function (e) { return e.b.label + (e.md.valueText ? ": " + e.md.valueText : "") + (e.md.group ? " (" + e.md.group + ")" : ""); }).join("; ");
        lines.push([f.id, f.label, m.text, m.numbers, meas, pm.authors, pm.year, pm.title, pm.doi, pm.url, m.section, m.page, m.sectionLink !== "none" ? m.sectionUrl : "", m.who, m.n, m.language, m.design, m.limits, m.strength, m.checked, m.checkNote, f.g && f.g.label, f.mainConcept && f.mainConcept.label, names(f, "uses-method"), names(f, "studied-in"), READ[pm.read] || pm.read, pm.data].concat(notes).map(csvCell).join(","));
      });
      return "﻿" + lines.join("\r\n") + "\r\n";
    },
    bib: function () {
      var P = picked(), A = about(), esc = function (v) { return String(v == null ? "" : v).replace(/[{}]/g, "").replace(/([&%$#_])/g, "\\$1"); };
      var head = ["% " + A.made, "% " + A.read, "% " + A.checked, "% How to cite: " + A.cite, "% " + A.scope, ""];
      return head.concat(P.papers.map(function (p) {
        var m = p.m, f = [["author", (m.authors || "").replace(/,? and /g, " and ")], ["title", m.title], ["journal", m.venue], ["year", m.year], ["doi", m.doi], ["url", m.url], ["note", READ[m.read] || ""]];
        return "@article{" + p.id.replace(/^p-/, "").replace(/[^\w-]/g, "") + ",\n" + f.filter(function (x) { return x[1]; }).map(function (x) { return "  " + x[0] + " = {" + esc(x[1]) + "}"; }).join(",\n") + "\n}\n";
      })).join("\n");
    },
    links: function () {   // one row per link, for a spreadsheet
      var S = linkSet(), A = about(), notes = [A.made, A.read, A.checked, A.cite, A.scope, A.licence];
      var cols = ["from id", "from", "from kind", "to id", "to", "to kind", "kind of link", "relation", "strength", "reason", "whose reading", "checked", "file made", "who did the reading", "how it was checked", "how to cite", "what is in this file", "licence"];
      var lines = [cols.map(csvCell).join(",")];
      S.links.forEach(function (e) { lines.push([e.a.id, e.a.label, word(e.a), e.b.id, e.b.label, word(e.b), G3.LINK[e.rel] ? G3.LINK[e.rel].say : e.rel, e.rel, e.md.strength, e.md.reason, WHOSE[e.md.source] || e.md.source, CHECKED[e.md.checked] || e.md.checked].concat(notes).map(csvCell).join(",")); });
      return "\ufeff" + lines.join("\r\n") + "\r\n";
    },
    graphml: function () {   // the boxes and links for Gephi, Cytoscape, yEd and igraph
      var S = linkSet(), A = about();
      var x = function (v) { return String(v == null ? "" : v).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
      var GK = [["made", A.made], ["readBy", A.read], ["checked", A.checked], ["cite", A.cite], ["scope", A.scope], ["licence", A.licence]];
      var NK = [["label", function (n) { return n.label; }], ["kind", word], ["topic", function (n) { return n.g ? n.g.label : ""; }], ["text", function (n) { return n.m.text; }], ["year", function (n) { return n.m.year; }], ["strength", function (n) { return n.m.strength; }]];
      var EK = [["kind", function (e) { return G3.LINK[e.rel] ? G3.LINK[e.rel].say : e.rel; }], ["relation", function (e) { return e.rel; }], ["strength", function (e) { return e.md.strength; }], ["reason", function (e) { return e.md.reason; }], ["whose", function (e) { return WHOSE[e.md.source] || e.md.source; }], ["checked", function (e) { return CHECKED[e.md.checked] || e.md.checked; }]];
      var out = ['<?xml version="1.0" encoding="UTF-8"?>', '<graphml xmlns="http://graphml.graphdrawing.org/xmlns">'];
      GK.forEach(function (k) { out.push('  <key id="g_' + k[0] + '" for="graph" attr.name="' + k[0] + '" attr.type="string"/>'); });
      NK.forEach(function (k) { out.push('  <key id="n_' + k[0] + '" for="node" attr.name="' + k[0] + '" attr.type="string"/>'); });
      EK.forEach(function (k) { out.push('  <key id="e_' + k[0] + '" for="edge" attr.name="' + k[0] + '" attr.type="string"/>'); });
      out.push('  <graph id="misread-catcher-research-graph" edgedefault="directed">');
      GK.forEach(function (k) { out.push('    <data key="g_' + k[0] + '">' + x(k[1]) + "</data>"); });
      S.boxes.forEach(function (n) { out.push('    <node id="' + x(n.id) + '">' + NK.map(function (k) { var v = k[1](n); return v == null || v === "" ? "" : '<data key="n_' + k[0] + '">' + x(v) + "</data>"; }).join("") + "</node>"); });
      S.links.forEach(function (e, i) { out.push('    <edge id="e' + (i + 1) + '" source="' + x(e.a.id) + '" target="' + x(e.b.id) + '">' + EK.map(function (k) { var v = k[1](e); return v == null || v === "" ? "" : '<data key="e_' + k[0] + '">' + x(v) + "</data>"; }).join("") + "</edge>"); });
      out.push("  </graph>", "</graphml>");
      return out.join("\n") + "\n";
    },
    ris: function () {
      var P = picked(), A = about();
      return P.papers.map(function (p) {
        var m = p.m, out = ["TY  - JOUR"];
        String(m.authors || "").split(/,? and |, /).filter(Boolean).forEach(function (a) { out.push("AU  - " + a.trim()); });
        [["TI", m.title], ["JO", m.venue], ["PY", m.year], ["DO", m.doi], ["UR", m.url]].forEach(function (x) { if (x[1]) out.push(x[0] + "  - " + x[1]); });
        out.push("N1  - " + (READ[m.read] || "") + ". " + A.made + " " + A.read + " " + A.checked + " How to cite the graph: " + A.cite);
        out.push("ER  - "); return out.join("\r\n");
      }).join("\r\n\r\n") + "\r\n";
    }
  };
  function download(kind) {
    var P = picked();
    var none = kind === "links" || kind === "graphml" ? !linkSet().links.length : !P.findings.length && !P.papers.length || (kind === "bib" || kind === "ris") && !P.papers.length;
    if (none) { $("dlnote").textContent = "The search shows nothing to put in this file. Change the search, or choose “Everything”."; return; }
    var stem = "misread-catcher-research-graph-" + today() + ($("scope").value === "search" && matches ? "-search" : "");
    var t = { json: ["application/json", ".json"], csv: ["text/csv;charset=utf-8", ".csv"], bib: ["application/x-bibtex", ".bib"], ris: ["application/x-research-info-systems", ".ris"], links: ["text/csv;charset=utf-8", "-connections.csv"], graphml: ["application/graphml+xml", ".graphml"] }[kind];
    save_(stem + t[1], DL[kind](), t[0]);
  }

  /* ---------- the address: a copied link opens the same view ---------- */
  var restored = false;   // the address is read once, at the start; until then nothing may write over it
  function save() {
    if (!restored) return;
    var p = new URLSearchParams(location.search), h = new URLSearchParams(), f = filters();
    if (mode !== startMode()) h.set("view", mode);
    if (sel) h.set("chosen", sel.id); else if (topic) h.set("topic", topic.id);
    if ($("q").value.trim()) h.set("search", $("q").value.trim());
    Object.keys(f).forEach(function (k) { h.set("f-" + k, f[k]); });
    if (ends[0]) h.set("from", ends[0].id); if (ends[1]) h.set("to", ends[1].id);
    if (cmp.length) h.set("compare", cmp.map(idOf).join(","));
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : "") + (h.toString() ? "#" + h : ""));
  }
  function startMode() {   // a phone opens on the topics as flat cards: the cubes' names can't all fit on a small screen. Cubes are one press away
    return innerWidth < 600 ? "flat" : "3d";
  }
  function version() {   // the line at the foot of the page: its numbers come from the data
    var papers = N.filter(function (n) { return n.kind === "paper" && n.m.read !== "none"; }).length, findings = N.filter(function (n) { return n.kind === "finding"; }).length;
    $("vcount").textContent = ": " + papers + " papers, " + findings + " findings";
  }
  function door(b) {   // the three ways in: two of them open a view of the findings, here on the page
    b.addEventListener("click", function (ev) {
      ev.preventDefault(); setMode(b.dataset.door === "search" ? "list" : "flat"); save();
      $("explore").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (b.dataset.door === "search") $("q").focus({ preventScroll: true });
    });
  }
  function restore() {
    var h = new URLSearchParams(location.hash.slice(1)), v = h.get("view");
    restored = false;
    FIL.forEach(function (k) { if (h.get("f-" + k)) { $("f-" + k).value = h.get("f-" + k); $("filters").open = true; } });
    if (h.get("search")) $("q").value = h.get("search");
    cmp = (h.get("compare") || "").split(",").map(function (id) { return byId[id]; }).filter(function (f) { return f && f.kind === "finding"; }).slice(0, 6);
    var x = byId[h.get("chosen")] || byId[h.get("topic")] || null;
    setMode(v === "flat" || v === "list" || v === "3d" ? v : startMode());
    search(); compareBox();
    if (byId[h.get("from")]) { ends[0] = byId[h.get("from")]; if (byId[h.get("to")]) setEnd(1, byId[h.get("to")]); else connectBox(); }
    if (x) { if (mode === "3d") choose(x); else { sel = h.get("chosen") ? x : null; topic = x.kind === "group" ? x : x.g; render(); } }
    restored = true; save();
  }

  function render() { panel(); topicList(); if (mode === "flat") flat(); mark(); save(); }

  function init() {   // once the data is in; it may already be in when this script runs, so both ways are covered
    if (ready) return;
    N = G3.nodes(); G = G3.groups(); E = G3.edges(); ready = true;
    N.forEach(function (n) {
      byId[n.id] = n;
      var linked = n.links.map(function (e) { return other(e, n); }).filter(function (o) { return o.kind !== "finding" && o.kind !== "paper"; }).map(function (o) { return o.label; });
      var m = n.m, p = n.kind === "finding" ? paperOf(n) : null;
      hay.set(n, [n.label, m.text, m.shortestFixation, m.skipping, m.comprehension, m.groups, m.terms, m.licence, m.dataNote, m.toTest, m.guess, m.needs, m.readNote, m.numbers, m.who, m.n, m.language, m.design, m.limits, m.section, m.checkNote, m.authors, m.year, m.title, m.venue, m.via, p && p.label, n.g && n.g.label, word(n)].concat(linked).filter(function (v) { return v != null && v !== ""; }).join(" ").toLowerCase());
    });
    G.forEach(function (g) { byId[g.id] = g; hay.set(g, (g.label + " topic").toLowerCase()); });
    fill(); list(); gaps(); trust(); version(); restore(); render();
  }
  if (G3.isReady()) init(); else document.addEventListener("graphready", init);
  document.querySelectorAll("[data-mode]").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.mode); }); });
  $("start").addEventListener("click", start);
  document.querySelectorAll("[data-door]").forEach(door);
  var timer = 0; $("q").addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(search, 150); });
  $("q").addEventListener("keydown", function (ev) { if (ev.key === "Enter") { var b = document.querySelector("#results .go"); if (b) b.click(); } });
  FIL.forEach(function (k) { $("f-" + k).addEventListener("change", search); });
  $("clearfilters").addEventListener("click", function () { clearFilters(); search(); });
  document.querySelectorAll("[data-dl]").forEach(function (b) { b.addEventListener("click", function () { download(b.dataset.dl); }); });
  $("alllinks").addEventListener("click", function () { var on = this.getAttribute("aria-pressed") !== "true"; this.setAttribute("aria-pressed", String(on)); G3.allLinks(on); });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape" || ev.target === $("q") && $("q").value) return;
    if (sel && sel.kind !== "group") choose(null); else start();
  });
})();
