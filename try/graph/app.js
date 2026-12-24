/* The research graph page. It opens on questions with short answers in plain words (plain.json), for anyone. The other
   ways to look (the 3D map, topic cards, the full list) and the filters are one press away, and all share one search, one
   set of filters and one chosen box. Every link starts with a line that says what is shown. On a wide screen a chosen view
   stands beside the details; in plain words, and on a phone, a finding is a page of its own. A finding opens in plain
   words, with the details for researchers folded under it. Also: chains between two boxes, "More like this", downloads, a
   side-by-side comparison and the gaps grid. The page's address keeps the view, so a copied link opens the same thing.
   Nothing is sent anywhere: downloads are made in the page. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var G3 = window.Graph3D, N = [], G = [], E = [], byId = {}, mode = "easy", sel = null, topic = null, ready = false;
  var ends = [null, null], chains = [], chainOn = -1, cmp = [], matches = null, litSet = null;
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

  var EASY = { questions: [], say: {}, words: [], labels: {} }, ask = null, landed = false, touring = 0;   // the plain words; the question that is on; true while a link's own first screen is up; the tour, while it runs
  var SURE = { strong: "Quite sure", some: "Somewhat sure", weak: "Not very sure", none: "Can't tell from this study" };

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
    var b = el("button", { type: "button", "class": "go", "data-id": idOf(x), on: function (ev) { choose(x, ev); } }, [label || x.label]);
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
  function whose(md) { return md.source === "authors" ? "the authors' claim" : "our reading"; }   // only what the data marks as the authors' is called theirs
  function readPapers() { return N.filter(function (n) { return n.kind === "paper" && n.m.read !== "none"; }); }
  function say(e) { return G3.LINK[e.rel].say + (e.md.strength ? " (" + e.md.strength + ")" : "") + (crosses(e) ? " (model vs people)" : "") + (sameData(e) ? " (we count these two reports as one study)" : ""); }

  /* ---------- choosing: the one place the views meet ---------- */
  function choose(x, ev) {   // ev: the press that did it, so the keyboard's focus can follow
    var one = x && x.kind !== "group", inside = $("dpane").contains(document.activeElement) || !!(ev && ev.target.closest("#answer, #few")), keys = ev && ev.detail === 0;
    if (x && ev) step();   // a step of its own, so Back undoes it
    if (x && !one && mode === "easy") { full = false; setMode("flat"); }   // a topic has no page of its own in plain words: its card opens
    if (!wide.matches) { if (!one) full = false; else if (mode !== "3d" || inside || full) full = true; }
    if (mode === "3d" && ready) {   // the cubes do the choosing and tell us back (GraphPanel.show)
      if (!x) G3.choose(null); else if (x.kind === "group") G3.open(x.label); else G3.choose(x, true);
    } else { sel = x; topic = !x ? topic : x.kind === "group" ? x : x.g; render(); }
    pageOn();
    if (one) toDetail(full || keys || inside);
    else if (x && (keys || inside) && mode === "flat") { var h = $("flat").querySelector("h2"); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  window.GraphPanel = { show: function (x) { if (touring && !touring.moving) { if (!x) return; endTour("stay"); } sel = x; topic = G3.openTopic(); render(); } };
  function toDetail(focus) {   // show the chosen thing from its top, and move the focus to its name when asked
    var d = $("dpane"), h = $("detail").querySelector("h2"); if (!h) return;
    d.scrollTop = $("connect").hidden && $("compare").hidden ? 0 : $("detail").offsetTop - d.querySelector(".dtop").offsetHeight;
    if (focus) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function toBox(id) {   // the connection or the comparison, in the details pane
    var h = $(id).querySelector("h2"); $("dpane").scrollTop = $(id).offsetTop - $("dpane").querySelector(".dtop").offsetHeight; h.tabIndex = -1; h.focus({ preventScroll: true });
  }
  function shut() {   // close the details: back to the line, card or cube they came from
    var id = idOf(sel), was = full; full = false;
    if (was && mode === "3d") save();   // the cube stays chosen, and named under the cubes
    else if (sel && sel.kind !== "group") { if (mode === "list" || mode === "easy") topic = null; choose(null); }
    else { id = idOf(topic || sel); if (mode === "3d") G3.home(); else { sel = topic = null; render(); } }
    pageOn(); back(id);
  }
  function back(id) {
    var b = Array.prototype.filter.call(document.querySelectorAll("#few .go, #answer .go, #vbody .go, #vbody .topicbtn"), function (e) { return e.dataset.id === id && e.offsetParent; })[0];
    if (b || mode === "3d") (b || $("g3")).focus({ preventScroll: !b || wide.matches }); else toLine();
  }
  function toLine() { ($("plain").textContent ? $("plain") : $("askname").offsetParent ? $("askname") : $("morebtn")).focus({ preventScroll: true }); }   // the line that says what is shown
  function pageOn() {   // on a phone the details are a page of their own: the rest waits behind it
    var on = full && !wide.matches; document.body.classList.toggle("full", on);
    document.querySelectorAll(".site-menu, .skip, .intro, #ask, main > #answer, main > #few, #vpane, main > details, .foot, .reading-panel").forEach(function (e) { e.inert = on; });
  }
  function up() {   // Escape, one layer at a time. It never takes a filter off
    if (full && !wide.matches || sel || topic) shut();
  }
  function start() {
    step(); full = false; clearAll(); ends = [null, null]; chains = []; chainOn = -1; sel = null; topic = null; cmp = [];
    search(); connectBox(); compareBox();
    if (ready) { G3.light(null); G3.keep(null); G3.home(); }
    setMode("easy"); pageOn(); places = {}; $("vbody").scrollTop = $("vpane").scrollTop = 0; scrollTo(0, 0); toLine();
  }
  function setMode(m) {
    var from = mode, box = scroller(); if (box) places[from] = box.scrollTop;
    mode = m; document.body.classList.remove("mode-easy", "mode-3d", "mode-flat", "mode-list"); document.body.classList.add("mode-" + m); wasWide = wide.matches;
    if (m === "easy" && sel && sel.kind === "group") sel = topic = null;
    if (from !== m && (from === "easy" || m === "easy") && searching() && found) results();
    document.querySelectorAll("[data-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === m)); });
    if (m === "3d" && ready) requestAnimationFrame(function () {   // the cubes catch up with what was chosen in the other views
      if (mode !== "3d" || touring) return; keepCubes();
      if (sel && sel.kind !== "group") { if (G3.chosen() !== sel) G3.choose(sel, true); }
      else if (topic) { if (G3.openTopic() !== topic) G3.open(topic.label); }
      else if (sel) G3.choose(sel); else if (G3.chosen() || G3.openTopic()) G3.home();
      lightUp();
    });
    $("sortbox").hidden = !matches || !found || found.hits.length < 2 || m === "flat"; layout(); render(); layout();
    if (box && from !== m && scroller()) {   // each view keeps its place, and the chosen line is in sight
      box = scroller(); box.scrollTop = places[m] || 0;
      var on = Array.prototype.filter.call($("vbody").querySelectorAll(".go[aria-current]"), function (e) { return e.offsetParent; })[0];
      if (on && m !== "3d") { var a = on.getBoundingClientRect(), z = box.getBoundingClientRect(); if (a.top < z.top || a.bottom > z.bottom) box.scrollTop += a.top - z.top - z.height / 3; }
    }
  }
  function lightUp(fly) {   // what the cubes light up: a chosen chain. What the search leaves is told to them apart from it (G3.keep)
    if (!ready || mode !== "3d") return;
    var c = chains[chainOn];
    G3.light(c ? { nodes: new Set(c.nodes), edges: c.edges, must: true, pills: true } : null, fly);
  }
  function left(g) { return litSet ? g.items.filter(function (n) { return n.kind === "finding" && litSet.has(n); }).length : g.findings; }
  function leftSay(g) { return !litSet || !g.findings ? count(g) : left(g) ? left(g) + " of " + count(g) : "none of " + count(g); }   // "3 of 32 findings"

  /* ---------- the panel ---------- */
  function cautionOf(g) { return g && (G3.meta().topicNotes || {})[g.label] || ""; }
  function topicNote(g, d) { var t = cautionOf(g); if (t) d.appendChild(el("p", { "class": "caution", text: t })); }   // a caution for a whole topic: on the topic and on each box in it
  function panel() {
    var d = $("detail"), x = sel || topic, act = d.contains(document.activeElement) && document.activeElement.dataset.act; d.textContent = "";
    $("dclose").hidden = !x && !full || !!touring; peek(); waiting(); if (wide.matches && ready) layout();
    if (act) setTimeout(function () { var b = d.querySelector('[data-act="' + act + '"]'); if (document.activeElement === document.body && b) b.focus({ preventScroll: true }); }, 0);
    $("dname").textContent = x && x.kind === "finding" ? "One thing a study found" : !x && ask ? "The answer" : !x && fewOn() ? "In plain words" : "Details";
    if (!x) { if (!(wide.matches && (ask || fewOn()))) d.appendChild(el("p", { "class": "small", text: "Nothing chosen yet. Choose a topic or a finding to see it here." })); return; }
    if (x.kind === "group") {
      d.appendChild(el("p", { "class": "kind", text: x.extra ? "Box" : "Topic" }));
      d.appendChild(el("h2", { text: x.label }));
      d.appendChild(el("p", { text: leftSay(x) + (litSet && x.findings ? " fit your search and filters." : ".") }));
      topicNote(x, d);
      if (mode === "3d" && !x.open) d.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { G3.open(x.label); } }, ["Open this topic"]));
      var ideas = x.items.filter(function (n) { return n.kind === "concept"; });
      if (ideas.length) { d.appendChild(el("h3", { text: "Subjects in this topic" })); d.appendChild(el("ul", { "class": "links" }, ideas.map(function (n) { return el("li", {}, [go(n)]); }))); }
      return;
    }
    var m = x.m, paper = paperOf(x);
    if (ask && wide.matches) d.appendChild(el("button", { type: "button", "class": "sg-btn", id: "toanswer", on: function () { shut(); $("aname").focus({ preventScroll: true }); $("dpane").scrollTop = 0; } }, ["Back to the answer"]));
    d.appendChild(el("p", { "class": "kind", text: word(x) + (x.g && !x.g.extra ? " · " + x.g.label : "") }));
    d.appendChild(el("h2", { text: x.label })); topicNote(x.g, d);
    if (x.kind === "finding") {   // plain words first; everything else in a fold that remembers if it was open
      plainly(x, d); var deep = el("details", { "class": "fold deep", id: "deep" }, [el("summary", { text: "The details, for researchers" })]), top = d; deep.open = panes.deep;
      deep.addEventListener("toggle", function () { if (panes.deep !== deep.open) { panes.deep = deep.open; keepPanes(); } });
      top.appendChild(deep); likeThis(x, top); d = deep;
      if (EASY.say[x.id]) d.appendChild(el("p", {}, [el("b", { text: "In more exact words: " }), m.text]));
    } else if (m.text) d.appendChild(el("p", { text: m.text }));
    if (x.kind === "gap") d.appendChild(el("p", { "class": "small", text: "This means we found no finding on it, not that none exists." }));
    // what you can do with it
    var acts = el("div", { "class": "acts" });
    acts.appendChild(el("button", { type: "button", "class": "sg-btn", "data-act": "from", on: function () { setEnd(0, x); } }, ["Start a connection here"]));
    if (ends[0] && ends[0] !== x) acts.appendChild(el("button", { type: "button", "class": "sg-btn", "data-act": "to", on: function () { setEnd(1, x); } }, ["Connect to here"]));
    if (x.kind === "finding") {
      var on = cmp.indexOf(x) >= 0;
      acts.appendChild(el("button", { type: "button", "class": "sg-chip", "data-act": "cmp", "aria-pressed": String(on), on: function () { tick(x); } }, [on ? "In the comparison" : "Add to the comparison"]));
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
        if (md.source || md.reason) bits.push(whose(md));
        if (md.cannotShow) bits.push("cannot show: " + md.cannotShow);
        if (md.checked) bits.push(CHECKED[md.checked] || md.checked);
        return el("li", {}, [go(o, o.label, o.kind !== "finding" ? "(" + kindWord(o) + ")" : ""), md.reason || bits.length ? el("span", { "class": "why", text: [md.reason, bits.join(", ")].filter(Boolean).join(" — ") }) : null]);
      })));
      if (groups[k].length > 40) d.appendChild(el("p", { "class": "small", text: "And " + (groups[k].length - 40) + " more, in the plain list." }));
    });
  }

  /* ---------- a finding in plain words ---------- */
  function sayOf(f) { return EASY.say[f.id] || f.m.text || ""; }
  function whoIs(f) {   // who took part, from the data's own words: the first part, without what stands in brackets
    var m = f.m; if (isModel(f)) return "AI models, not people" + (m.models && m.models.length ? ": " + m.models.join(", ") : "") + ".";
    var w = String(m.who || "").replace(/\s*\([^()]*\)/g, "").replace(/\b(stated )?N = ([\d,]+)/g, "$2 people").replace(/^Experiments? [\d and,]+: /, "").split(/[;:]\s/)[0].trim();
    if (w.length > 150) { var c = w.lastIndexOf(", ", 150); w = w.slice(0, c > 40 ? c : w.lastIndexOf(" ", 150)); }
    w = w.replace(/[\s,.]+$/, ""); w = w ? w[0].toUpperCase() + w.slice(1) + "." : "";
    return !m.n ? w + " The total number of people isn't given." : w.replace(/,/g, "").indexOf(String(m.n)) >= 0 ? w : w + " This result counts " + m.n + " people.";
  }
  // What to be careful about: the finding's own limits. They are cut into parts, and only the parts without research words
  // or symbols are shown here, at most three. Nothing is added or reworded, and a line says when more are in the details.
  var TECHNICAL = /[=<>±²%]|\b(SD|SE|CI|BF\d*|ANOVA|Tables?|Fig|Figures?)\b|\bp values?\b|bayes|degrees of freedom|effect sizes?|interaction|moderat|covariat|correlation|correct(ed|ion)|one-sided|two-sided|random (intercept|effect)|\blog |z-score|regist|heterogen|imput|multilevel|linked effects|pairwise|post hoc|significan|between-item|item-level|counterbalanc|parafovea|fixation|saccad|corpus|reliability|omega|null result|confidence|permutation|estimat|median|percentile|ceiling|per condition|our sum|our check|discriminat|\bfinding \d/i;
  function careful(f) {
    var m = f.m, p = paperOf(f), out = [], all = String(m.limits || "").split(/;\s+|\.\s+(?=[A-Z0-9])/).map(function (t) { return t.trim().replace(/\.$/, ""); }).filter(Boolean);
    var ok = all.filter(function (t) { return t.length <= 170 && !TECHNICAL.test(t); }).slice(0, 3);
    if (p && p.m.read === "part") out.push("We read only part of this paper."); if (p && p.m.read === "summary") out.push("We read only this paper's summary.");
    ok.forEach(function (t) { out.push(t[0].toUpperCase() + t.slice(1) + "."); });
    if (all.length > ok.length) out.push(ok.length ? "There are more limits in the details below." : "Its limits are technical. They are in the details below.");
    return out;
  }
  function glossary(text) {   // what the hard words in a text mean
    var w = EASY.words.filter(function (x) { return new RegExp("\\b(" + x[0] + ")\\b", "i").test(text); });
    return w.length ? el("ul", { "class": "words small", "aria-label": "Words used here" }, w.map(function (x) { return el("li", {}, [el("b", { text: x[1] }), ": " + x[2]]); })) : null;
  }
  function agrees(f) {   // what else here bears on it, in people: never a model, and never the same study twice
    var seen = {}, sort = function (rels) { return f.links.filter(function (e) { return rels.indexOf(e.rel) >= 0 && !crosses(e) && !sameData(e); }).map(function (e) { return other(e, f); }).filter(function (o) { if (seen[o.id]) return false; seen[o.id] = 1; return true; }); };
    var box = el("dd");
    [[sort(["goes-against", "fails-to-repeat"]), " goes against it:", " go against it:"], [sort(["supports"]), " backs it up:", " back it up:"], [sort(["narrows"]), " puts a limit on one of the two:", " put a limit on one of the two:"]].forEach(function (x) {
      var n = x[0].length; if (!n) return; box.appendChild(el("p", { "class": "small", text: n + " other " + (n === 1 ? "finding here" + x[1] : "findings here" + x[2]) }));
      box.appendChild(el("ul", { "class": "links" }, x[0].slice(0, 3).map(function (o) { return el("li", {}, [go(o)]); }).concat(n > 3 ? [el("li", { "class": "small", text: "and " + (n - 3) + " more, in the details below" })] : [])));
    });
    if (!box.firstChild) box.textContent = "No other finding here is linked to it, for or against.";
    return box;
  }
  function plainly(f, d) {
    var m = f.m, p = paperOf(f), text = sayOf(f), rows = [], row = function (k, v) { rows.push(el("dt", { text: k }), v.tagName === "DD" ? v : el("dd", {}, [].concat(v))); };
    d.appendChild(el("p", { "class": "short", text: text })); var g = glossary(f.label + " " + text); if (g) d.appendChild(g);
    row("Who took part", whoIs(f));
    row("How sure are we?", (SURE[m.strength] || "We haven't said") + ". This is our judgement, not the authors'.");
    var c = careful(f); if (c.length) row("What to be careful about", el("ul", {}, c.map(function (t) { return el("li", { text: t }); })));
    row("Do other studies agree?", agrees(f));
    var far = m.sectionUrl && m.sectionLink !== "none" ? m.sectionUrl : p && p.m.url;
    if (p) row("The paper", [go(p), p.m.title ? el("span", { "class": "why", text: p.m.title }) : null, far ? el("a", { href: far, rel: "noopener", "class": "far", text: "Open the paper itself" }) : null]);
    d.appendChild(el("dl", { "class": "plainly" }, rows));
  }

  /* ---------- the first things anyone sees: the line that says what this is, the questions, and the first findings ---------- */
  var ABOUT = { dyslexia: "dyslexia", adhd: "ADHD", children: "children", marks: "marking and highlighting words", missed: "words people miss", adults: "adults", eye: "where people's eyes go", fonts: "fonts", listening: "listening", skimming: "skimming", swapped: "swapped words or letters", ai: "AI answers and tools", models: "AI models, not people" };
  var WITH = { noeffect: "that made no clear difference", disagree: "that other studies disagree with", opendata: "whose data anyone can open" };
  function things(n) { return plural(n, "thing") + " studies found"; }
  function join(a, w) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " " + w + " " + a[a.length - 1]; }
  function tagWords() {   // "about ADHD or children", or "about ADHD in children" when both are asked for
    var on = tags.filter(function (t) { return !WITH[t]; }), who = both ? on.filter(function (t) { return t === "children" || t === "adults"; }) : [], out = []; if (who.length === on.length) who = [];
    var what = on.filter(function (t) { return who.indexOf(t) < 0; }).map(function (t) { return ABOUT[t] || tagName(t); });
    if (what.length) out.push("about " + join(what, both ? "and" : "or") + (who.length ? " in " + join(who, "and") : ""));
    return join(out.concat(tags.filter(function (t) { return WITH[t]; }).map(function (t) { return WITH[t]; })), both ? "and" : "or");
  }
  function hasAll(h) { return tags.every(function (t) { return h.d.t.indexOf(t) >= 0; }); }
  function together() { return tags.length > 1 && !both && found ? found.hits.filter(hasAll).length : 0; }   // with "any of these" on: how many have them all
  function lineOf() {
    var n = found.hits.length, f = filters(), q = $("q").value.trim(), bits = [];
    if (!searching()) {
      if (sel && sel.kind === "finding") return "You're reading one thing a study found. There are " + (TOT - 1) + " more here.";
      if (topic || sel) { var g = topic || sel; return g.findings ? "You're looking at " + things(g.findings) + ", in the topic “" + g.label + "”." + (mode === "3d" ? " Each blue cube is one of them." : "") : "You're looking at “" + g.label + "”."; }
      return mode === "easy" ? "" : mode === "3d" ? "This is a map of " + things(TOT) + " about reading. Each box is a topic. Press a box twice to look inside." : mode === "flat" ? "These are " + things(TOT) + " about reading, sorted by topic. Press a topic to see what's in it." : "These are all " + things(TOT) + " about reading, by topic. Press one to read it.";
    }
    var more = Object.keys(f).map(function (k) { return LABEL[k].toLowerCase() + ": " + [].concat(f[k]).map(function (v) { return NAMES[k + "=" + v] || v; }).join(" or "); });
    if (ask) { if (mode === "easy" && !q && !tags.length && !more.length) return ""; bits.push("behind the question “" + ask.ask + "”"); }
    if (tags.length) bits.push(tagWords()); if (q.length >= 2) bits.push((tags.length ? "and " : "") + "that match “" + q + "”"); if (!bits.length) bits.push("about reading");
    var t = $("sort").value === "best" && !q ? together() : 0;
    return (n ? "You're looking at " + things(n) + " " : "We have no findings here ") + bits.join(" ") + "." + (t && t < n ? " " + (t > 1 ? t + " are" : "One is") + " about " + (tags.length > 2 ? "all of these." : "both.") : "") + (more.length ? " Only with " + more.join("; ") + "." : "") + (mode === "3d" && n && !(landed && !wide.matches) ? " On the map, each blue cube is one of them." : "");
  }
  function answering() { return ask || $("q").value.trim() ? [] : tags.map(function (t) { return EASY.questions.filter(function (q) { return (q.tags || []).indexOf(t) >= 0; })[0]; }).filter(function (q, i, all) { return q && all.indexOf(q) === i; }).slice(0, 2); }   // the questions that answer what the tags ask about
  function fewOn() { return !!found && searching() && !ask && found.hits.length > 0 && !(sel && sel.kind !== "group") && (wide.matches ? mode === "3d" : landed && (mode === "easy" || mode === "3d")); }
  function easyItem(n, head) {   // a finding as anyone can read it: its name, its sentence, how many people and how sure
    var q = $("q").value.trim().length >= 2, name = go(n), text = sayOf(n), put = function (t) { return q ? marked(t) : [t]; }; name.textContent = ""; put(n.label).forEach(function (x) { name.appendChild(typeof x === "string" ? document.createTextNode(x) : x); });
    return el("li", {}, [el(head || "h3", {}, [name]), el("p", {}, put(text)), glossary(n.label + " " + text), cautionOf(n.g) ? el("p", { "class": "caution small", text: cautionOf(n.g) }) : null, el("p", { "class": "small", text: (isModel(n) ? "AI models, not people" : n.m.n ? n.m.n + " people" : "Number of people not given") + " · " + (SURE[n.m.strength] || "How sure: not said") })]);
  }
  var FEW = 3;
  function easy() { step(); landed = false; setMode("easy"); results(); front(); save(); scrollTo(0, 0); if (ask) $("aname").focus({ preventScroll: true }); else toLine(); }   // the same findings, all in plain words
  function front() {   // what stands above the views, for what is on now
    if (!found) return;
    var w = wide.matches, line = lineOf(), c = document.body.classList, home = mode === "easy" && !searching();
    c.toggle("home", home); c.toggle("asked", !!ask); $("start").hidden = home || mode === "easy" && !!ask; if ($("plain").textContent !== line) $("plain").textContent = line;
    var o = $("only"), had = o.contains(document.activeElement), k = together(); o.textContent = "";
    if (k && k < found.hits.length) o.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { var keep = landed; step(); both = true; search(); landed = keep; results(); front(); toLine(); } }, ["Show only the " + k + " about " + (tags.length > 2 ? "all of these" : "both")]));
    if (had && o.firstChild) o.firstChild.focus();
    // the answer and the first findings stand above the view; beside a map, cards or a list they stand in the details pane
    var one = sel && sel.kind !== "group", a = $("answer"), f = $("few"), on = fewOn();
    if (w && a.parentNode !== $("dpane")) { $("dpane").insertBefore(a, $("detail")); $("dpane").insertBefore(f, $("detail")); } else if (!w && a.parentNode === $("dpane")) { document.querySelector(".intro").after(a); $("ask").after(f); }
    a.hidden = !ask || w && one; if (!ask) a.textContent = ""; else if (a.dataset.id !== ask.id + mode || !a.firstChild) answer();
    $("askname").textContent = ask ? "Other questions" : "What do you want to do?"; document.querySelectorAll("#asks button").forEach(function (b) { b.setAttribute("aria-pressed", String(!!ask && b.dataset.ask === ask.id)); });
    var focus = f.contains(document.activeElement) && document.activeElement.dataset.id; c.toggle("few", on); f.hidden = !on; f.textContent = ""; if (!on) return;
    var n = found.hits.length, qs = answering();
    if (qs.length) {   // what they add up to comes before the findings one by one
      f.appendChild(el("h2", { text: "What they add up to" }));
      qs.forEach(function (q) { f.appendChild(el("div", { "class": "quick" }, [el("h3", { text: q.ask }), el("p", { text: q.answer }), el("button", { type: "button", "class": "sg-btn", "aria-label": "What you could try, and why: " + q.ask, on: function () { setAsk(q); } }, ["What you could try, and why"])])); });
    }
    f.appendChild(el("h2", { id: "fewname", text: n > FEW ? "The first " + FEW + " findings" : n === 1 ? "The finding" : "The findings" })); f.appendChild(el("ul", { "class": "easy" }, found.hits.slice(0, FEW).map(function (h) { return easyItem(h.d.n); })));
    if (n > FEW && mode !== "easy") f.appendChild(el("button", { type: "button", "class": "sg-btn", on: easy }, ["Read all " + n + " in plain words"]));
    if (focus) { var b = f.querySelector('.go[data-id="' + focus + '"]'); if (b) b.focus({ preventScroll: true }); }
  }
  var SIDE = { "for": "Points to yes", against: "Points to no", "no difference": "No clear difference", unclear: "Not settled" }, FIT = { agree: "These agree", disagree: "These disagree", limit: "One limits the other" };
  function paperLinks(ids) { return el("p", { "class": "small from" }, ids.map(function (id, i) { var f = byId[id], p = paperOf(f), nth = p ? ids.slice(0, i + 1).filter(function (o) { return paperOf(byId[o]) === p; }).length : 1, b = go(f, p ? p.label + (nth > 1 ? " (" + nth + ")" : "") : f.label); b.setAttribute("aria-label", (p ? p.label + ": " : "") + f.label); return b; })); }
  function answer() {   // what the studies add up to, what someone could try, what nobody knows; the single findings come last, folded
    var a = $("answer"), q = ask, fs = q.findings.map(function (id) { return byId[id]; }), easyNow = mode === "easy", had = a.contains(document.activeElement); a.textContent = ""; a.dataset.id = q.id + mode;
    var head = function (t) { a.appendChild(el("h3", { text: t })); }, say = function (t) { a.appendChild(el("p", { text: t })); }, list = function (l, row) { a.appendChild(el("ul", { "class": "easy" }, l.map(row))); };
    var tips = function (l) { list(l, function (x) { return el("li", {}, [el("p", { text: x.text }), paperLinks(x.ids)]); }); };
    a.appendChild(el("h2", { id: "aname", tabindex: "-1", text: q.ask })); a.appendChild(el("p", { "class": "short", text: q.answer }));
    a.appendChild(el("div", { "class": "acts" }, [el("button", { type: "button", "class": "sg-btn", id: "everything", on: function () { setAsk(null); } }, ["Back to everything"]), easyNow ? null : el("button", { type: "button", "class": "sg-btn", on: easy }, ["Read it in plain words"])]));
    head("What you could try"); if (q.try.length) { tips(q.try); say("Try it and judge for yourself. Nobody can promise it works for you."); } else say("These studies don't point to anything to try.");
    head("What probably isn't worth your time"); if (q.skip.length) tips(q.skip); else say("These studies don't rule anything out.");
    head("What the studies add up to"); list(q.adds, function (x) { return el("li", { "class": "side", "data-side": x.side }, [el("b", { "class": "sidename", text: SIDE[x.side] || x.side }), el("p", { text: x.text }), paperLinks(x.ids)]); });
    if (q.links.length) { head("How they fit together"); list(q.links, function (x) { return el("li", { "class": "side", "data-side": x.kind }, [el("b", { "class": "sidename", text: FIT[x.kind] || x.kind }), el("p", { text: x.text }), paperLinks([x.a, x.b])]); }); }
    head("How sure are we?"); say(q.sure); head("What nobody knows yet"); say(q.unknown);
    var under = el("details", { "class": "fold", id: "under" }, [el("summary", { text: "The " + fs.length + " findings this rests on" }), el("ul", { "class": "easy" }, fs.map(function (f) { return easyNow ? easyItem(f, "h4") : el("li", {}, [go(f)]); }))]); under.open = !!answer.open; under.addEventListener("toggle", function () { answer.open = under.open; }); a.appendChild(under);
    if (easyNow) a.appendChild(el("button", { type: "button", "class": "sg-btn", id: "asmap", on: toMap }, ["See it as a map"]));
    if (EASY.note) a.appendChild(el("p", { "class": "small", text: EASY.note })); if (had) $("aname").focus({ preventScroll: true });
  }
  function setAsk(q) {   // a question on, or off again. It takes the place of any search, and a search can then narrow it
    var was = ask; step(); clearAll(); full = false; sel = topic = null; G3.light(null); if (mode === "3d") G3.home(); ask = q; search(); render(); pageOn(); layout();
    if (q) { $("aname").focus({ preventScroll: true }); if (wide.matches) $("dpane").scrollTop = 0; else $("answer").scrollIntoView({ block: "start", behavior: calm() }); return; }
    var b = mode === "easy" && was && document.querySelector('#asks [data-ask="' + was.id + '"]'); if (!wide.matches) scrollTo(0, 0); if (b) b.focus({ preventScroll: true }); else toLine();
  }
  function questions() {   // only the ones whose findings are all in the data
    Object.assign(EASY, G3.plain() || {}); EASY.questions = EASY.questions.filter(function (q) { return q.findings.every(function (id) { return byId[id] && byId[id].kind === "finding" && !cautionOf(byId[id].g); }); });
    (EASY.groups || []).forEach(function (name, i) {
      var qs = EASY.questions.filter(function (q) { return q.group === i; }); if (!qs.length) return;
      $("asks").appendChild(el("div", { "class": "want", role: "group", "aria-labelledby": "want" + i }, [el("h3", { id: "want" + i, text: name }), el("ul", {}, qs.map(function (q) { return el("li", {}, [el("button", { type: "button", "data-ask": q.id, "aria-pressed": "false", on: function () { setAsk(q); } }, [q.ask])]); }))]));
    });
    $("ask").hidden = !EASY.questions.length;
  }

  /* ---------- the map, and the tour of it: the first time someone chooses the map, and again when they ask ---------- */
  function toMap() { step(); setMode("3d"); save(); if (!wide.matches) $("g3wrap").scrollIntoView({ block: "start", behavior: calm() }); else if (ask) $("dpane").scrollTop = 0; $("g3").focus({ preventScroll: true }); if (!panes.toured) startTour(false); }
  function tourSteps() {   // on a small topic that has both findings and gaps
    var ok = G.filter(function (g) { return !g.extra && g.findings; }), has = function (n) { return n.kind === "gap"; };
    var g = ok.filter(function (g) { return g.items.some(has); }).sort(function (a, b) { return a.items.length - b.items.length; })[0] || ok[0], out = [["Each box is a topic", "The number says how many findings are in it.", function () { G3.home(); }]]; if (!g) return out;
    out.push(["Each blue cube is something a study found", "This box is open, so you can see inside. Press a blue cube to read it. The solid pink ones name the subjects.", function () { G3.open(g.label); }]);
    var gaps = g.items.filter(has); if (gaps.length) out.push(["Dashed cubes are where we found nothing", "That doesn't mean nobody has studied it.", function () { G3.open(g.label); G3.light({ nodes: new Set(gaps), edges: [] }, true); }]);
    return out;
  }
  function startTour(asked) {
    if (touring || !ready) return; if (mode !== "3d") { step(); setMode("3d"); save(); }
    touring = { at: 0, steps: tourSteps(), sel: sel, topic: topic, moving: true }; G3.keep(null); document.body.classList.add("touring"); $("tour").hidden = false; tourStep(); if (asked) $("tourname").focus({ preventScroll: true });
    if (!wide.matches) $("g3wrap").scrollIntoView({ block: "start", behavior: calm() });
  }
  function tourStep() {
    var t = touring, s = t.steps[t.at], last = t.at === t.steps.length - 1; t.moving = true; G3.light(null); s[2](); t.moving = false;
    $("tourname").textContent = s[0]; $("toursay").textContent = s[1] + " (" + (t.at + 1) + " of " + t.steps.length + ")"; $("tournext").textContent = last ? "Done" : "Next"; $("tourskip").hidden = last;
  }
  function endTour(how) {   // closed is closed: it never comes back by itself. how: "leave" when something else was pressed, "stay" when a cube was
    if (!touring) return; var t = touring, inside = $("tour").contains(document.activeElement); panes.toured = true; keepPanes(); touring = 0; $("tour").hidden = true; document.body.classList.remove("touring");
    G3.light(null); if (how === "stay") return; keepCubes();
    if (how || !t.sel && !t.topic) G3.home(); else if (t.sel) G3.choose(t.sel, true); else G3.open(t.topic.label);
    if (inside) $("g3").focus({ preventScroll: true });
  }

  /* ---------- More like this: other findings sharing an idea, measure, method or people, with why ---------- */
  function likeThis(f, d) {
    var mine = {}, score = new Map(), why = new Map();
    var add = function (o, s, w) { if (o === f || o.kind !== "finding") return; score.set(o, (score.get(o) || 0) + s); (why.get(o) || why.set(o, []).get(o)).push(w); };
    ["about", "measures", "uses-method", "studied-in"].forEach(function (rel) { mine[rel] = linksOf(f, rel, true); });
    mine.about.forEach(function (c) {
      var main = c === f.mainConcept;
      linksOf(c, "about", false).forEach(function (o) { add(o, main && o.mainConcept === c ? 3 : 1, (main && o.mainConcept === c ? "same main subject: " : "also about ") + c.label); });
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
    connectBox(); render(); save(); if (restored) $("dpane").scrollTop = 0;
  }
  function waiting() {   // what waits in the details pane besides the chosen thing: the connection and the comparison
    var c = !!ends[0], n = cmp.length; $("dcon").hidden = !c; $("dcmp").hidden = !n; $("dcmp").textContent = "Comparison (" + n + ")";
    var t = $("trays"), had = t.contains(document.activeElement); t.textContent = "";   // on a phone, the way back to them from the list
    var add = function (id, say) { t.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { step(); full = true; save(); panel(); pageOn(); toBox(id); } }, [say])); };
    if (c) add("connect", ends[1] ? "See the connection" : "Connecting from: " + ends[0].label); if (n) add("compare", "Comparison (" + n + ")");
    if (had && t.firstChild) t.firstChild.focus();
  }
  function peek() {   // on a phone, the cube or topic just tapped, named under the cubes
    var p = $("peek"), x = sel; p.textContent = ""; p.hidden = !x || x.kind === "group" && x.open; if (p.hidden) return;
    var one = x.kind !== "group"; p.appendChild(el("p", {}, [el("b", { text: x.label }), " · " + (one ? word(x) : leftSay(x))]));
    if (one) p.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { step(); full = true; save(); pageOn(); toDetail(true); } }, ["Read it"]));
    else if (!x.open) p.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { G3.open(x.label); } }, ["Open this topic"]));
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
        el("button", { type: "button", "class": "sg-chip", "aria-pressed": String(ci === chainOn), on: function () { chainOn = ci; lightUp(true); connectBox(); } }, [ci === chainOn ? "Lit up on the map" : "Light it up on the map"]),
        el("ol", { "class": "steps" }, ch.edges.map(function (e) {
          return el("li", {}, [go(e.a), " " + say(e) + " ", go(e.b), e.md.reason ? el("span", { "class": "why", text: e.md.reason + " (" + whose(e.md) + ")" }) : null]);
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
        return el("td", {}, [el("button", { type: "button", "class": "go", on: function () { setFilters({ topic: [t.id], people: [p.id] }); } }, [hits.length + (hits.length === 1 ? " finding" : " findings")])]);
      })));
    });
    box.appendChild(el("div", { "class": "scroll", tabindex: "0", role: "region", "aria-label": "The gaps grid, which scrolls sideways" }, [el("table", { "class": "grid" }, [el("thead", {}, [head]), el("tbody", {}, body)])]));
    var noted = N.filter(function (n) { return n.kind === "gap"; });
    if (noted.length) { box.appendChild(el("h3", { text: "Where these " + readPapers().length + " papers had no finding (worked out by a program)" })); box.appendChild(el("ul", { "class": "links" }, noted.map(function (n) { return el("li", {}, [go(n, n.label), el("span", { "class": "why", text: n.m.text || "" })]); }))); }
  }

  function trust() {   // how far to trust it, in numbers from the file itself
    var c = G3.meta().checked || {}, t = $("trustfacts"); t.textContent = "";
    var li = function (s) { t.appendChild(el("li", { text: s })); };
    li("Every finding is in our own words, not the authors'.");
    if (c.findings) li("A second AI agent checked " + (c.byAgent || 0) + " of the " + c.findings + " findings against the paper. It found " + (c.errors || "an unknown number") + " wrong (a wrong number, group, direction or claim) and " + (c.smallSlips || 0) + " with small slips. All were fixed, but a check like this does not catch everything.");
    if (c.byPerson) li(c.byPerson + " findings have been checked by a person.");   // that no person has is said once, just above
    li("Each finding says whether a second agent or a person has checked it against the paper.");
    li("How strong a finding is, is our judgement, not the authors'. Follow the link to the paper before relying on a finding.");
    li("A topic with few findings, or an empty one, means we found little, not that nothing has been studied.");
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
    if (!topic || touring) return;
    var here = litSet ? topic.items.filter(function (n) { return litSet.has(n); }) : topic.items;
    t.appendChild(el("h2", { text: topic.label + ": " + leftSay(topic) })); topicNote(topic, t);
    if (!here.length) { t.appendChild(el("p", { "class": "small", text: "Nothing in this topic fits your search and filters." })); return; }
    t.appendChild(el("p", { "class": "small", text: "In the same order as the stacks, from the back left. Pressing a line picks its cube." }));
    t.appendChild(el("ol", {}, here.map(function (n) { return el("li", {}, [go(n, n.label, n.kind !== "finding" ? "(" + kindWord(n) + ")" : "")]); })));
  }

  /* ---------- flat cards: a few boxes at a time ---------- */
  function flat() {
    var f = $("flat"); f.textContent = "";
    if (!topic) {
      f.appendChild(el("h2", { text: "Topics" }));
      var all = G.filter(function (g) { return !g.extra; }); if (litSet) all = all.filter(left).sort(function (x, y) { return left(y) - left(x); }).concat(ask ? [] : all.filter(function (g) { return !left(g); }));   // the topics with something left come first
      f.appendChild(el("div", { "class": "cards" }, all.map(function (g) {
        var ideas = g.items.filter(function (n) { return n.kind === "concept"; }).map(function (n) { return n.label; });
        var fit = litSet ? g.items.filter(function (n) { return n.kind === "finding" && litSet.has(n); }) : [], none = litSet && !fit.length;
        var kids = [el("button", { type: "button", "class": "topicbtn", "data-id": g.id, on: function (ev) { choose(g, ev); } }, [g.label]),
          cautionOf(g) ? el("p", { "class": "caution small", text: cautionOf(g) }) : null, el("p", { "class": "small", text: leftSay(g) + (!litSet && ideas.length ? ". Subjects: " + ideas.slice(0, 4).join(", ") + (ideas.length > 4 ? ", and more" : "") : "") })];
        if (fit.length) kids.push(el("ul", {}, fit.slice(0, 4).map(function (n) { return el("li", {}, [go(n)]); }).concat(fit.length > 4 ? [el("li", { "class": "small", text: "and " + (fit.length - 4) + " more: open the topic" })] : [])));
        return el("div", { "class": "card" + (g === sel || sel && sel.g === g ? " on" : "") + (none ? " none" : "") }, kids);
      })));
      return;
    }
    f.appendChild(el("button", { type: "button", "class": "sg-btn", on: function () { var id = topic.id; full = false; sel = null; topic = null; render(); back(id); } }, ["All topics"]));
    f.appendChild(el("h2", { text: topic.label + ": " + leftSay(topic) })); topicNote(topic, f);
    var cards = [], byIdea = {};
    if (litSet && !topic.items.some(function (n) { return litSet.has(n); })) f.appendChild(el("p", { "class": "small", text: "Nothing in this topic fits your search and filters." }));
    topic.items.forEach(function (n) {
      if (litSet && !litSet.has(n)) return;
      var k = n.kind === "concept" ? n.id : n.kind === "finding" && n.mainConcept && n.mainConcept.g === topic ? n.mainConcept.id : n.kind;
      (byIdea[k] = byIdea[k] || []).push(n);
    });
    Object.keys(byIdea).forEach(function (k) {
      var list = byIdea[k], head = byId[k] && byId[k].kind === "concept" ? byId[k] : null;
      var rest = head ? list.filter(function (n) { return n !== head; }) : list;
      cards.push(el("div", { "class": "card" + (list.indexOf(sel) >= 0 ? " on" : "") }, [
        el("h3", {}, [head ? go(head, head.label) : (WORD[k] || k) + "s"]),
        el("ul", {}, rest.map(function (n) { return el("li", {}, [go(n, n.label, n.kind === "finding" ? [n.m.strength, n.m.year].filter(Boolean).join(", ") : "")]); }))]));
    });
    f.appendChild(el("div", { "class": "cards" }, cards));
  }

  /* ---------- the plain list: everything, made once ---------- */
  function list() {
    var l = $("list");
    l.appendChild(el("h2", { text: "Everything, by topic" }));
    G.forEach(function (g) {
      l.appendChild(el("h3", {}, [go(g, g.label + " (" + count(g) + ")")])); topicNote(g, l);
      l.appendChild(el("ul", {}, g.items.map(function (n) { return el("li", {}, [go(n, n.label, "(" + kindWord(n) + (n.m.year ? ", " + n.m.year : "") + ")")]); })));
    });
  }
  function mark() {   // the chosen box, marked wherever it is listed
    document.querySelectorAll("#list .go, #results .go, #flat .go, #topiclist .go").forEach(function (b) { if (b.dataset.id === idOf(sel)) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  }

  /* ---------- the search: its rules (graph.py in the reading-research-graph skill holds a copy, and check_page.py
     fails if the two differ) ---------- */
  var RULES = {
    // Words that mean nearly the same. A word with "?" in front starts the group when asked for, but is not looked for
    // on behalf of the others.
    same: [["font", "typeface"], ["text to speech", "tts", "?read aloud", "voice", "listening", "audio", "narration"], ["skim", "scan"],
      ["swapped", "transposed", "transposition", "switched"], ["highlight", "marks", "emphasis"], ["bold", "boldface"], ["bionic", "bold first letters", "bold starts"],
      ["dyslexia", "dyslexic", "reading difficulties", "reading disability"], ["adhd", "attention deficit"], ["child", "kid", "pupil"], ["adult", "grown up"],
      ["student", "undergraduate"], ["miss", "overlook", "unnoticed", "not notice", "fail to notice"], ["repeated", "repetition", "doubled", "duplicate"],
      ["omitted", "omission", "left out"], ["ai", "artificial intelligence", "language model", "chatbot", "llm", "chatgpt", "gpt"], ["comprehension", "understanding"],
      ["negation", "negative", "negated"], ["double negation", "double negative", "two nots", "two negations"], ["misspelling", "misspelled", "typo", "spelling mistake", "spelling error", "spelling slip"],
      ["mistake", "error", "slip"], ["proofread", "spot the mistake", "find mistakes"], ["colour", "color"], ["overlay", "colour filter", "coloured filter", "tinted", "blue filter"],
      ["reread", "re read", "look back", "regression"], ["eye tracking", "eye tracker", "eyetracking", "eye movement", "gaze"], ["skipping", "skipped over"], ["summary", "summarise", "summarize"],
      ["medicine", "medication", "drug"], ["mind wandering", "daydream", "zoning out"], ["phone", "mobile", "smartphone"], ["spelling checker", "spell check", "spellcheck", "autocorrect"],
      ["second language", "non native", "bilingual", "foreign language"], ["easy read", "plain language", "plain english"], ["reading speed", "reading rate", "reading time", "words per minute"]],
    small: "a an the of for in on to and or is are was were be been do does did can could should how what which who whose why when where with about by from this that it its there their if as at than any some help helps",   // left out of a search unless quoted
    common: "people person reader readers study studies research paper word words text texts",   // in almost everything: they change the order, never the count
    // Tags, worked out from fields the data already has. A tag is on when any one part fits.
    tags: [
      { id: "dyslexia", label: "Dyslexia", condition: ["dyslexia", "both"] },
      { id: "adhd", label: "ADHD", condition: ["adhd", "both"] },
      { id: "children", label: "Children", age: ["children"] },
      { id: "marks", label: "Marks and highlighting", concept: ["c-text-emphasis", "c-reader-highlighting", "c-highlight-limit", "c-bionic-reading", "c-colour-coding"] },
      { id: "missed", label: "Missed words", concept: ["c-missed-mistakes", "c-forced-fixation", "c-word-skipping"] },
      { id: "noeffect", label: "Found no clear effect", noEffect: true },
      { id: "disagree", label: "Studies disagree", disagree: true },
      { id: "adults", label: "Adults", age: ["adults"] },
      { id: "eye", label: "Eye tracking", method: ["m-eye-tracking", "m-webcam-eye-tracking", "m-gaze-contingent-display"] },
      { id: "fonts", label: "Fonts", concept: ["c-fonts", "c-font-size", "c-dyslexia-simulation"] },
      { id: "listening", label: "Listening", concept: ["c-text-to-speech", "c-pictures-and-voice"] },
      { id: "skimming", label: "Skimming", concept: ["c-skimming", "c-word-fading"] },
      { id: "swapped", label: "Swapped words or letters", concept: ["c-transposed-words", "c-letter-position"] },
      { id: "ai", label: "AI answers and tools", concept: ["c-ai-reliance", "c-ai-reliance-interventions", "c-ai-reading-tools"] },
      { id: "models", label: "AI models, not people", age: ["not a person"] },
      { id: "opendata", label: "Has open data", data: ["open"] }],
    // "Found no clear effect": the finding's own short name says so, or its strength is "none" and its sentence says so
    noEffectName: "\\bno (clear |reliable |extra |instant |real |overall |detectable |measurable |group |word-class |significant |cue |tested |sign of )*(difference|effect|gain|change|benefit|advantage|help|link|improvement|spill-over|gap|gaps)|\\bno (faster|better|font type helped|sign the)|made no|did not (?!match|repeat)|not (significant|improved)|neither|same (reading )?(speed|scores|understanding)|unchanged|changed nothing",
    noEffectText: "no (clear |reliable |significant |detectable |measurable |group )*(difference|effect|benefit|gain)|did not (differ|change|reach|make)|not (statistically |reliably )?(significant|different)|made no|about (equally|the same)|not reliable|gave the same",
    // How a study was done: by its methods, or by the words in its description. A study can be in more than one.
    design: [
      { id: "review", label: "Review of earlier studies", method: ["m-literature-review", "m-meta-analysis"] },
      { id: "training", label: "Training study", method: ["m-training-study"] },
      { id: "model", label: "Test of an AI model or program", method: ["m-model-benchmark", "m-model-probing", "m-machine-learning", "m-program-test"] },
      { id: "within", label: "Each person tried every version", words: "within[- ](subject|person|participant)|repeated measures" },
      { id: "between", label: "Groups of people compared", words: "between[- ](subject|group|person|participant)|group comparison|\\bgroups?\\b.{0,20}\\b(vs|versus|x)\\b" },
      { id: "chance", label: "People put into groups by chance", words: "random(ly)? (assign|allocat|put|placed|split)|assigned at random|randomi[sz]ed (controlled )?(trial|experiment|study)" },
      { id: "survey", label: "Questions or interviews", words: "survey|questionnaire|interview|self-report" },
      { id: "records", label: "Collected texts or records", method: ["m-corpus-analysis", "m-usage-logs"], words: "corpus|natural reading" }],
    languages: ["English", "Spanish", "French", "Hebrew", "Italian", "Danish", "German", "Swedish", "Dutch", "Chinese", "Croatian", "Portuguese", "Polish", "Czech", "Russian"],
    copies: "\\bCC[- ]?(BY|0)|creative commons|apache license|\\bMIT\\b"
  };
  var SMALL = {}, COMMON = {}, LIKE = {};   // LIKE: first word of a term -> the terms that start with it, longest first

  function plain(s) { s = String(s); return (/[^\x00-\x7f]/.test(s) ? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : s).toLowerCase().replace(/[\u2018\u2019`\u00b4]/g, "'").replace(/([a-z])'(?=[a-z])/g, "$1"); }
  var stems = new Map(), shown = new Map();   // word -> its stem, and stem -> a word to show for it
  function stem(w) {   // one form for highlight, highlights, highlighted and highlighting. Plain rules, not a dictionary
    var s = stems.get(w); if (s !== undefined) return s;
    s = w === "children" ? "child" : w === "analyses" ? "analysis" : w;
    if (s.length > 3 && !/\d/.test(s)) {
      if (/ies$/.test(s) && s.length > 4) s = s.slice(0, -3) + "y"; else if (/(ss|sh|ch|x|zz)es$/.test(s)) s = s.slice(0, -2); else if (/s$/.test(s) && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
      var cut = /ied$/.test(s) && s.length > 4 ? -1 : /eed$/.test(s) ? 0 : /ed$/.test(s) ? 2 : /ing$/.test(s) ? 3 : 0;
      if (cut === -1) s = s.slice(0, -3) + "y";
      else if (cut) {
        var r = s.slice(0, -cut);
        if (r.length >= 3 && /[aeiouy]/.test(r)) {
          if (r.length > 3 && /([^aeiouylsz])\1$/.test(r)) r = r.slice(0, -1);
          else if (r.length === 3 && /^[^aeiou][aeiouy][^aeiouwxy]$/.test(r)) r += "e";
          s = r;
        }
      }
      if (s.length > 4 && /e$/.test(s)) s = s.slice(0, -1);
    }
    stems.set(w, s); return s;
  }
  function words(s) { return plain(s).match(/[a-z0-9]+/g) || []; }
  function stemsOf(s) { return words(s).map(function (w) { var t = stem(w), old = shown.get(t); if (old === undefined || w.length < old.length) shown.set(t, w); return t; }); }
  RULES.same.forEach(function (g, i) { g.forEach(function (t) { var s = stemsOf(t); (LIKE[s[0]] = LIKE[s[0]] || []).push({ s: s, g: i, text: t.replace("?", "") }); }); });
  Object.keys(LIKE).forEach(function (k) { LIKE[k].sort(function (a, b) { return b.s.length - a.s.length; }); });
  RULES.small.split(" ").forEach(function (w) { SMALL[w] = 1; }); RULES.common.split(" ").forEach(function (w) { COMMON[w] = 1; });

  /* The index: for each box, its main fields with a weight each, and its small print (who took part in words, how it was
     done, limits, numbers). The small print is apart because a word there can mean the opposite: "dyslexia was not asked about". */
  var DOCS = [], CORE = new Map(), FINE = new Map(), coreDone = 0, fineDone = 0, NOBODY = /\([^)]*\)|\bwithout .*$|, no condition$/g;
  function put(map, i, fields) {
    var got = new Map();
    fields.forEach(function (f) { new Set(f[0]).forEach(function (s) { var g = got.get(s); if (!g) got.set(s, [f[1], f[1]]); else { g[0] = Math.max(g[0], f[1]); g[1] += f[1]; } }); });
    got.forEach(function (g, s) { var p = map.get(s); if (!p) map.set(s, p = { d: [], w: [] }); p.d.push(i); p.w.push(g[0] + 0.25 * (g[1] - g[0])); });
  }
  function slug(n) { return n.id.replace(/^[a-z]+-/, "").replace(/-/g, " "); }   // an id often holds the technical name: "parafoveal preview"
  function buildDocs() { DOCS = N.concat(G).map(function (n, i) { return { n: n, i: i, f: [], fine: "", finding: n.kind === "finding" }; }); DOCS.forEach(facetsOf); }
  // Reading every word takes a while on a phone, so it is done in small steps once the page is up: the main fields first,
  // then the small print. A search that comes sooner finishes only what it needs.
  function indexCore(ms) { var t = performance.now(); while (coreDone < DOCS.length && (!ms || performance.now() - t < ms)) indexDoc(DOCS[coreDone++]); return coreDone === DOCS.length; }
  function indexFine(ms) { var t = performance.now(); indexCore(ms); while (coreDone === DOCS.length && fineDone < DOCS.length && (!ms || performance.now() - t < ms)) fineDoc(DOCS[fineDone++]); return fineDone === DOCS.length; }
  function indexQuietly() { if (!indexFine(30)) setTimeout(indexQuietly, 10); else if (found && found.waiting) { found.waiting = false; found.extra = extraOf(found); notes(); quotes(); } }
  var pieces = new Map();   // names of subjects, methods and papers come back again and again: read each once
  function read(v) { v = String(v); if (v.length > 400) return stemsOf(v); var s = pieces.get(v); if (!s) pieces.set(v, s = stemsOf(v)); return s; }
  function indexDoc(d) {
    var n = d.n, m = n.m || {}, F = [], p = d.finding ? paperOf(n) : null;
    var add = function (v, w) { if (v == null || v === "") return; var s = read(v); if (s.length) F.push([s, w]); };
    if (d.finding) {
      var about = linksOf(n, "about", true), meas = Array.from(new Set(linksOf(n, "measures", true))), how = linksOf(n, "uses-method", true);
      add(n.label, 8); add(m.text, 5); if (n.mainConcept) add(n.mainConcept.label, 6);
      about.forEach(function (c) { if (c !== n.mainConcept) add(c.label, 4); });
      linksOf(n, "studied-in", true).forEach(function (g) { add(g.label.replace(NOBODY, ""), 4); });   // "Children without dyslexia" must not answer to "dyslexia"
      how.forEach(function (x) { add(x.label, 3); }); meas.forEach(function (x) { add(x.label, 2); });
      about.concat(how, meas).forEach(function (x) { add(slug(x), 2); });
      add(n.g && n.g.label, 2); add(m.language, 3);
      if (p) { add(p.label, 6); add(p.m.title, 3); add(p.m.authors, 3); }
    } else {
      add(n.label, 8); add(m.text, 5); add(m.title, 5); add(m.authors, 5); add(m.year, 5); add(n.g && n.g.label, 2);
      if (n.kind === "group") add("topic", 2); else { add(slug(n), 2); add(word(n), 2); }
    }
    put(CORE, d.i, F); d.f = F.map(function (f) { return [" " + f[0].join(" ") + " ", f[1]]; });
  }
  function fineDoc(d) {
    var n = d.n, m = n.m, p = d.finding ? paperOf(n) : null; if (n.kind === "group") return;
    var s = stemsOf([m.who, m.n, m.design, m.limits, m.numbers, m.section, m.checkNote, m.shortestFixation, m.skipping, m.comprehension, m.groups, m.terms, m.licence, m.language, m.venue, m.via, m.toTest, m.guess, m.needs, m.readNote, m.dataNote, p && p.m.venue].filter(function (v) { return v != null && v !== ""; }).join(" | "));
    d.fine = " " + s.join(" ") + " "; put(FINE, d.i, [[s, 0.5]]);
  }

  /* what the filters and tags know about each finding */
  var RX = { copies: new RegExp(RULES.copies, "i"), name: new RegExp(RULES.noEffectName, "i"), text: new RegExp(RULES.noEffectText, "i") }; RULES.design.forEach(function (d) { if (d.words) RX[d.id] = new RegExp(d.words, "i"); });
  var DIMS = ["topic", "method", "people", "language", "strength", "read", "design", "age", "measure", "data", "against", "checked"], LIMS = ["from", "to", "nmin"], FIL = DIMS.concat(LIMS);
  function facetsOf(d) {
    var n = d.n, m = n.m; if (!d.finding) return;
    var ids = function (rel) { return Array.from(new Set(linksOf(n, rel, true).map(idOf))); }, p = paperOf(n), people = linksOf(n, "studied-in", true), how = ids("uses-method"), about = ids("about");
    var any = function (a, b) { return !!b && a.some(function (x) { return b.indexOf(x) >= 0; }); };
    var sets = p ? p.links.filter(function (e) { return (e.rel === "has-data" || e.rel === "uses-data") && e.a === p; }).map(function (e) { return e.b.m; }) : [], data = [];
    if (p && p.m.data === "public" || sets.some(function (s) { return s.access === "open"; })) data.push("open");
    if (sets.some(function (s) { return s.access === "open" && RX.copies.test(s.licence || ""); })) data.push("copies");
    if (!data.length && (p && p.m.data === "on request" || sets.some(function (s) { return s.access === "on request"; }))) data.push("request");
    if (!data.length) data.push("none");
    var ages = Array.from(new Set(people.map(function (g) { return g.m.age; }).filter(Boolean))), cond = people.map(function (g) { return g.m.condition; });
    var clash = n.links.some(function (e) { return (e.rel === "goes-against" || e.rel === "fails-to-repeat") && !sameData(e); });
    var lang = RULES.languages.filter(function (l) { return (m.language || "").indexOf(l) >= 0; });
    var design = RULES.design.filter(function (r) { return any(how, r.method) || r.words && RX[r.id].test(m.design || ""); }).map(function (r) { return r.id; });
    d.v = { topic: n.g ? [n.g.id] : [], method: how, people: ids("studied-in"), language: (lang.length ? lang : ["other"]).concat(m.language && lang.indexOf(m.language) < 0 ? [m.language] : []), strength: [m.strength || ""], read: [p ? p.m.read : ""],
      design: design.length ? design : ["other"], age: ages, measure: ids("measures"), data: data, against: [clash ? "yes" : "no"], checked: [m.checked || "no"] };
    var none = RX.name.test(n.label) || m.strength === "none" && RX.text.test(m.text || "");
    d.t = RULES.tags.filter(function (t) { return any(about, t.concept) || any(how, t.method) || any(cond, t.condition) || any(ages, t.age) || any(data, t.data) || t.noEffect && none || t.disagree && clash; }).map(idOf);
    d.people = isModel(n) ? 0 : m.n || 0; d.year = m.year || 0;
    d.even = ({ strong: 0.6, some: 0.3 }[m.strength] || 0) + Math.log10(1 + d.people) / 10;   // settles a tie: stronger, then more people
  }

  /* one search box's words, as a list of parts: each has the other ways to say it, and where it stands in the box */
  function slips(a, b, most) {   // how many typing slips apart two words are (a letter added, dropped, changed or swapped with the next)
    if (Math.abs(a.length - b.length) > most) return 99;
    var p2 = null, p = [], i, j; for (j = 0; j <= b.length; j++) p.push(j);
    for (i = 1; i <= a.length; i++) {
      var c = [i], best = i;
      for (j = 1; j <= b.length; j++) {
        var v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < best) best = v;
      }
      if (best > most) return 99; p2 = p; p = c;
    }
    return p[b.length];
  }
  function inData(s) { if (CORE.has(s)) return true; indexFine(); return FINE.has(s); }
  function many(s) { var p = CORE.get(s); return p ? p.d.length : 0; }
  function near(w, least) {
    if (!least) indexFine();   // the closest word in the data (in at least so many boxes), or null
    var s = stem(w), most = least ? 1 : w.length >= 8 ? 2 : w.length >= 4 && !/\d/.test(w) ? 1 : 0, best = null, bd = 99, bn = -1;
    if (!most) return null;
    // the first letters must agree, give or take one: it keeps this quick on a phone
    var look = function (t, n) { if (t.length < 3 || t[0] !== s[0] && t[0] !== s[1] && t[1] !== s[0] || /\d/.test(t) || least && (n < least || t === s)) return; var x = slips(s, t, most); if (x < bd || x === bd && (n > bn || n === bn && t < best)) { best = t; bd = x; bn = n; } };
    CORE.forEach(function (p, t) { look(t, p.d.length); }); FINE.forEach(function (p, t) { if (!CORE.has(t)) look(t, 0); }); Object.keys(LIKE).forEach(function (t) { if (!inData(t)) look(t, 0); });
    return bd <= most ? best : null;
  }
  function groupAt(list, i) {   // the longest term of a group of like words that starts at word i
    var opts = LIKE[list[i].s] || [];
    for (var k = 0; k < opts.length; k++) if (opts[k].s.every(function (s, j) { return list[i + j] && list[i + j].s === s; })) return opts[k];
    return null;
  }
  function likeWords(hit, first) {   // the group's words, the asked-for one first at full weight
    var alts = [{ s: hit.s, f: first }];
    RULES.same[hit.g].forEach(function (t) { if (t[0] === "?") return; var s = stemsOf(t); if (s.join(" ") !== hit.s.join(" ")) alts.push({ s: s, f: 0.6 * first, like: t }); });
    return alts;
  }
  function single(tok) {   // one word: as it is, or words that start with it, or the closest word
    if (CORE.has(tok.s)) {   // a rare word one slip from a common one is probably a slip ("dislexia" is in one title): look for both
      var rare = tok.s.length >= 6 && !/\d/.test(tok.s) && many(tok.s) <= 2 && near(tok.w, 20), alts = [{ s: [tok.s], f: 1 }];
      if (!rare) return { alts: alts }; var h = groupAt([{ s: rare }], 0);
      return { alts: alts.concat(h ? likeWords(h, 0.8) : [{ s: [rare], f: 0.8 }]), both: shown.get(rare) || rare };
    }
    var starts = [], w = tok.w;
    if (w.length >= 3) CORE.forEach(function (p, t) { if (t.indexOf(w) === 0 || t.indexOf(tok.s) === 0 && tok.s.length >= 3) starts.push(t); });
    if (starts.length) return { alts: starts.sort(function (a, b) { return a.length - b.length || (a < b ? -1 : 1); }).slice(0, 30).map(function (t) { return { s: [t], f: 0.7 }; }) };
    if (inData(tok.s)) return { alts: [{ s: [tok.s], f: 1 }] };   // only in the small print
    var c = near(w); if (!c) return { alts: [{ s: [tok.s], f: 1 }], unknown: true };
    var g = groupAt([{ s: c }], 0); return { alts: g ? likeWords(g, 0.8) : [{ s: [c], f: 0.8 }], closest: shown.get(c) || c };
  }
  function joined(a, b) {   // two words the data writes as one: "open dyslexic" is "OpenDyslexic"
    var s = b && a.w.length > 2 && b.w.length > 2 ? stem(a.w + b.w) : ""; return CORE.has(s) ? s : "";
  }
  function parse(q) {
    indexCore();
    var src = q.replace(/[\u201c\u201d\u201e]/g, '"'), re = /([-\u2212\u2013]?)"([^"]*)(?:"|$)|(\S+)/g, m, parts = [], run = [];
    var flush = function () {   // plain words next to each other: like words first, then one at a time
      for (var i = 0; i < run.length;) {
        var g = groupAt(run, i), one = !g && joined(run[i], run[i + 1]), n = g ? g.s.length : one ? 2 : 1, a = run[i], z = run[i + n - 1], part = { from: a.from, to: z.to, text: q.slice(a.from, z.to), words: run.slice(i, i + n) };
        if (g) part.alts = likeWords(g, 1);
        else if (one) part.alts = [{ s: [one], f: 1 }, { s: [a.s, z.s], f: 1 }];
        else if (SMALL[a.w]) part.small = true;
        else { Object.assign(part, single(a)); if (COMMON[a.w]) part.common = true; if (a.last && a.w.length < 3 && part.unknown) part.small = true; }   // still being typed
        parts.push(part); i += n;
      }
      run = [];
    };
    while ((m = re.exec(src))) {
      var from = m.index, to = re.lastIndex, quoted = m[3] === undefined, t = quoted ? m[2] : m[3], minus = quoted ? !!m[1] : /^[-\u2212\u2013]./.test(t), ws = words(minus && !quoted ? t.slice(1) : t);
      if (!ws.length) continue;
      if (!quoted && !minus) { ws.forEach(function (w) { run.push({ w: w, s: stem(w), from: from, to: to, last: to === q.length }); }); continue; }
      flush();
      var list = ws.map(function (w) { return { w: w, s: stem(w) }; }), g = !quoted && groupAt(list, 0);
      parts.push({ from: from, to: to, text: q.slice(from, to), words: list, minus: minus, quoted: quoted, alts: g && g.s.length === list.length ? likeWords(g, 1) : quoted || list.length > 1 ? [{ s: list.map(function (x) { return x.s; }), f: 1 }] : single(list[0]).alts });
    }
    flush();
    var need = parts.filter(function (p) { return !p.small && !p.common && !p.minus; });
    if (!need.length && !parts.some(function (p) { return p.minus; })) parts.forEach(function (p) { if (p.small && p.words[0].w.length > 1 || p.common) { p.small = p.common = false; if (!p.alts) p.alts = [{ s: [p.words[0].s], f: 1 }]; } });   // only small words: then they count
    return parts.filter(function (p) { return !p.small; });
  }
  function weigh(part, fine) {   // how well each box fits one part: 0 is not at all
    var out = new Float64Array(DOCS.length);
    var one = function (map, s, f) {
      var lists = s.map(function (x) { return map.get(x); }); if (lists.some(function (l) { return !l; })) return;
      if (s.length === 1) { lists[0].d.forEach(function (i, k) { var v = lists[0].w[k] * f; if (v > out[i]) out[i] = v; }); return; }
      var least = lists.reduce(function (a, b) { return b.d.length < a.d.length ? b : a; }), find = " " + s.join(" ") + " ";
      least.d.forEach(function (i) {
        var d = DOCS[i], top = 0, sum = 0;
        if (map === FINE) { if (d.fine.indexOf(find) >= 0) top = sum = 0.5; } else d.f.forEach(function (x) { if (x[0].indexOf(find) >= 0) { top = Math.max(top, x[1]); sum += x[1]; } });
        var v = (top + 0.25 * (sum - top)) * f; if (v > out[i]) out[i] = v;
      });
    };
    part.alts.forEach(function (a) { one(CORE, a.s, a.f); });
    if (fine) { var got = out.slice(); part.alts.forEach(function (a) { one(FINE, a.s, a.f); }); got.forEach(function (v, i) { if (v) out[i] = v; }); }
    return out;
  }
  function blocks(d, st) {   // which chosen filters and tags this finding does not fit
    var out = [];
    DIMS.forEach(function (k) { var w = st.f[k]; if (w && !d.v[k].some(function (v) { return w.indexOf(v) >= 0; })) out.push("f-" + k); });   // any one of the ticks in a list will do
    if (st.f.from && !(d.year >= +st.f.from)) out.push("f-from"); if (st.f.to && !(d.year <= +st.f.to)) out.push("f-to"); if (st.f.nmin && !(d.people >= +st.f.nmin && d.people)) out.push("f-nmin");
    if (st.tags.length && !st.tags[st.all ? "every" : "some"](function (t) { return d.t.indexOf(t) >= 0; })) out.push("f-tags");
    return out;
  }
  // st: { q, f: {filter: [values]}, tags: [], all: true for findings with every tag, not any one, sort, small }. Gives the findings in order, the other boxes, the counts for each
  // choice, and for an empty answer, what each word or filter is keeping out.
  function find(st) {
    var parts = st.q.trim().length >= 2 ? parse(st.q) : [], nf = Object.keys(st.f).length, need = parts.filter(function (p) { return !p.common && !p.minus; }), minus = parts.filter(function (p) { return p.minus; });
    var on = nf + st.tags.length > 0 || !!st.only, all = !parts.length && !on, papers = st.f.read && nf === 1 && !st.tags.length;
    var go = function (fine) {
      var W = need.map(function (p) { return weigh(p, fine); }), X = minus.map(function (p) { return weigh(p, false); }), C = parts.filter(function (p) { return p.common; }).map(function (p) { return weigh(p, false); });
      var close = []; for (var k = 0; k + 1 < parts.length; k++) if (!parts[k].minus && !parts[k + 1].minus) close.push(" " + parts[k].words.concat(parts[k + 1].words).map(function (x) { return x.s; }).join(" ") + " ");   // two words side by side in the box and in the finding
      var R = { hits: [], others: [], count: {}, cause: {}, parts: parts, fine: fine };
      var bump = function (o, x) { o[x] = (o[x] || 0) + 1; };
      DOCS.forEach(function (d) {
        var no = []; W.forEach(function (w, i) { if (!w[d.i]) no.push(need[i]); }); X.forEach(function (x, i) { if (x[d.i]) no.push(minus[i]); });
        if (st.only && st.only.indexOf(d.n.id) < 0) return;
        if (!d.finding) {
          if (no.length || all || on && !(papers && d.n.kind === "paper" && st.f.read.indexOf(d.n.m.read) >= 0)) return;
        } else {
          if (no.length > 1) return;
          var b = blocks(d, st);
          if (no.length + b.length === 1) bump(R.cause, no.length ? parts.indexOf(no[0]) : b[0]);
          if (no.length) return;
          DIMS.forEach(function (k) { if (!b.length || b.length === 1 && b[0] === "f-" + k) d.v[k].forEach(function (v) { bump(R.count, k + "=" + v); }); });
          if (!b.length || !st.all && b.length === 1 && b[0] === "f-tags") d.t.forEach(function (t) { bump(R.count, "tags=" + t); });
          if (b.length) return;
        }
        var s = 0; W.concat(C).forEach(function (w) { s += w[d.i]; });
        close.forEach(function (c) { if (d.f.some(function (x) { return x[1] >= 5 && x[0].indexOf(c) >= 0; })) s += 3; });
        (d.finding ? R.hits : R.others).push({ d: d, s: Math.round(s * 1000) / 1000 + (d.even || 0) });
      });
      return R;
    };
    if (st.small) indexFine();
    var r = go(!!st.small && need.length > 0); r.st = st;
    if (!r.fine && need.length) {
      if (r.hits.length) { if (fineDone === DOCS.length) r.extra = extraOf(r); else r.waiting = true; }
      else { indexFine(); var more = go(true); if (more.hits.length) { r = more; r.auto = true; } }
    }
    var by = { newest: function (x) { return x.d.year; }, people: function (x) { return x.d.people; }, strongest: function (x) { return ["none", "weak", "some", "strong"].indexOf(x.d.n.m.strength); } }[st.sort];
    var order = function (a, b) { return b.s - a.s || a.d.i - b.d.i; };
    r.hits.sort(function (a, b) { return by && by(b) - by(a) || order(a, b); }); r.others.sort(order);
    return r;
  }
  function extraOf(r) {   // how many more findings have the words only in the small print
    var W = [], X = []; r.parts.forEach(function (p) { if (p.minus) X.push(weigh(p, false)); else if (!p.common) W.push(weigh(p, true)); });
    return DOCS.filter(function (d) { return d.finding && (!r.st.only || r.st.only.indexOf(d.n.id) >= 0) && W.every(function (w) { return w[d.i]; }) && !X.some(function (x) { return x[d.i]; }) && !blocks(d, r.st).length; }).length - r.hits.length;
  }
  window.GraphSearch = { rules: RULES, ids: function (q, more) { return find(Object.assign({ q: q, f: {}, tags: [], sort: "best" }, more || {})).hits.map(function (h) { return h.d.n.id; }); }, notes: function (q) { return parse(q).map(function (p) { return p.closest || p.both || ""; }); } };   // for the checks

  /* ---------- the search on the page: tags, filters, chips and results ---------- */
  var F = {}, OPT = {}, TOT = 0, lastKey = "", tags = [], both = false, small = false, found = null, shownN = 0, PAGE = 20, NAMES = {}, plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };
  var LABEL = { topic: "Topic", method: "How it was tested", people: "Group", language: "Language", strength: "How sure we are", read: "How much we read", design: "Kind of study", age: "Age", measure: "Measured", data: "Data", against: "Goes against it", checked: "Checked", from: "From the year", to: "To the year", nmin: "People, at least" };
  function filters() {   // what is chosen now: a list for each list of ticks, a number for each number box
    var f = {}; DIMS.forEach(function (k) { if (F[k] && F[k].length) f[k] = F[k].slice(); });
    LIMS.forEach(function (k) { var v = $("f-" + k).value.replace(/\D/g, ""); if (v) f[k] = v; }); return f;   // number boxes are text boxes with a number keypad: keep only the digits
  }
  function clearFilters() { F = {}; LIMS.forEach(function (k) { $("f-" + k).value = ""; }); }
  function clearAll() { clearFilters(); tags = []; both = false; small = false; $("q").value = ""; $("sort").value = "best"; ask = null; }
  function setFilters(f) { step(); full = false; clearAll(); sel = topic = null; if (mode === "3d") G3.home(); F = f; search(); render(); pageOn(); document.querySelector(".intro").scrollIntoView({ block: "start" }); toLine(); }
  function tagName(id) { return EASY.labels[id] || RULES.tags.filter(function (t) { return t.id === id; })[0].label; }
  function fill() {   // the choices in each filter, and the tags, from the data
    var total = {}; DOCS.forEach(function (d) { if (d.finding) { DIMS.forEach(function (k) { d.v[k].forEach(function (v) { var x = k + "=" + v; total[x] = (total[x] || 0) + 1; }); }); d.t.forEach(function (t) { total["tags=" + t] = (total["tags=" + t] || 0) + 1; }); } });
    TOT = DOCS.filter(function (d) { return d.finding; }).length;
    var opt = function (id, items) { items.forEach(function (it) { NAMES[id + "=" + it[0]] = it[1]; it[2] = total[id + "=" + it[0]] || 0; }); OPT[id] = items.length > CUT ? items.sort(function (a, b) { return b[2] - a[2]; }) : items; };   // a long list has its most common choices first
    var boxes = function (kind) { return N.filter(function (n) { return n.kind === kind; }).map(function (n) { return [n.id, EASY.labels[n.id] || n.label]; }); };
    var used = function (id, items) { return items.filter(function (it) { return total[id + "=" + it[0]]; }); };
    opt("topic", G.filter(function (g) { return !g.extra; }).map(function (g) { return [g.id, g.label]; }));
    opt("method", boxes("method")); opt("people", boxes("people"));
    opt("language", used("language", RULES.languages.slice().sort().map(function (l) { return [l, l]; }).concat([["other", "Other or not stated"]])));
    opt("strength", ["strong", "some", "weak", "none"].map(function (s) { return [s, SURE[s]]; }));
    opt("read", [["full", "Read in full"], ["part", "Read in part"], ["summary", "Only the summary"], ["none", "Not read by us"]]);
    opt("design", used("design", RULES.design.map(function (r) { return [r.id, r.label]; }).concat([["other", "We could not sort it"]])));
    opt("age", used("age", [["children", "Children"], ["teens", "Teenagers"], ["adults", "Adults"], ["mixed", "Mixed ages"], ["not a person", "AI models, not people"]]));
    opt("measure", used("measure", boxes("measure")).sort(function (a, b) { return a[1] < b[1] ? -1 : 1; }));
    opt("data", used("data", [["open", "Open to everyone"], ["copies", "Open, and allows copies"], ["request", "On request"], ["none", "None that we know of"]]));
    opt("against", [["yes", "Yes, something does"], ["no", "Nothing here does"]]);
    opt("checked", [["agent", "By a second AI agent"], ["person", "By a person"], ["no", "Not checked yet"]]);
    opt("tags", used("tags", RULES.tags.map(function (t) { return [t.id, tagName(t.id)]; })));
    GROUPS.forEach(makeGroup);
  }
  function toggleTag(id) { var i = tags.indexOf(id); if (i >= 0) tags.splice(i, 1); else tags.push(id); search(); }

  /* ---------- the filter groups: one set, in one of three places. In the filter pane and in the sheet each is a fold; in
     the row above the view each is a drop-down. What is ticked lives in F and tags, never in the page ---------- */
  var MANY = 12, CUT = 16, GR = {}, pop = null;   // a find box past MANY choices; past CUT, the most common MANY and "Show all"
  var GROUPS = [["tags", "Tags", 1], ["strength", "How sure we are", 1], ["age", "Age group"], ["topic", "Topic", 1], ["people", "Group of people", 2], ["method", "How it was tested"], ["design", "Kind of study"], ["measure", "What was measured"],
    ["language", "Language"], ["data", "The study's data"], ["read", "How much of the paper we read"], ["against", "Does anything here go against it?"], ["checked", "Checked against the paper"], ["years", "Years", 2], ["size", "Number of people"], ["cubes", "Show on the map"]];
  var BOXES = { years: [["from", "From the year", 4], ["to", "To the year", 4]], size: [["nmin", "At least this many people", 6]] };
  function picks(k) { return k === "tags" ? tags : F[k] || []; }
  function setPicks(k, v) { if (k === "tags") tags = v; else F[k] = v; }
  function makeGroup(x) {
    var k = x[0], g = GR[k] = { k: k, name: x[1], all: false, rows: {} };
    g.btn = el("button", { type: "button", "class": "fbtn", "aria-expanded": "false", "aria-controls": "fb-" + k, on: function () { toggleGroup(g); } }, [el("span", { text: g.name })]);
    g.body = el("div", { "class": "fbody", id: "fb-" + k, role: "group", "aria-label": g.name, hidden: "" });
    g.box = el("div", { "class": "fg" + (x[2] ? x[2] > 1 ? " second" : "" : " extra") + (k === "cubes" ? " only3d" : ""), "data-group": k }, [g.btn, g.body]);
    $("groups").insertBefore(g.box, $("morefilters"));
    g.clear = el("button", { type: "button", "class": "sg-btn", hidden: "", "aria-label": "Clear: " + g.name, on: function () {
      step(); if (BOXES[k]) BOXES[k].forEach(function (b) { $("f-" + b[0]).value = ""; }); else setPicks(k, []);
      search(); (g.body.querySelector("input") || g.btn).focus({ preventScroll: true });
    } }, ["Clear"]);
    if (k === "cubes") { g.body.appendChild($("cubeshow")); return; }
    if (BOXES[k]) {
      BOXES[k].forEach(function (b) {
        var i = el("input", { type: "text", id: "f-" + b[0], inputmode: "numeric", pattern: "[0-9]*", maxlength: b[2], autocomplete: "off" });
        i.addEventListener("change", function () { step(); search(); }); g.body.appendChild(el("label", { "class": "lim" }, [b[1] + " ", i]));
      });
      g.body.appendChild(el("div", { "class": "fend" }, [g.clear])); return;
    }
    if (OPT[k].length > MANY) {
      g.find = el("input", { type: "search", autocomplete: "off", spellcheck: "false", "aria-label": "Find in the list: " + g.name, placeholder: "Find in this list" });
      g.find.addEventListener("input", function () { ticks(g); });
    }
    g.list = el("ul", { "class": "ticks" }); g.note = el("p", { "class": "small", role: "status" });
    g.more = el("button", { type: "button", "class": "sg-btn", hidden: "", on: function () { g.all = !g.all; ticks(g); if (!g.all) g.more.scrollIntoView({ block: "nearest" }); } });
    g.anyall = el("div");
    [el("div", { "class": "ftop" }, [g.find, g.clear]), g.anyall, g.list, g.note, el("div", { "class": "fend" }, [g.more])].forEach(function (e) { g.body.appendChild(e); });
  }
  function ticks(g) {   // the choices in a list, made when it is first opened
    var on = picks(g.k), ask = g.find ? plain(g.find.value).split(/\s+/).filter(Boolean) : [], all = OPT[g.k], long = all.length > CUT;
    var show = ask.length ? all.filter(function (o) { var t = plain(o[1]); return ask.every(function (w) { return t.indexOf(w) >= 0; }); }) : long && !g.all ? all.filter(function (o, i) { return i < MANY || on.indexOf(o[0]) >= 0; }) : all;
    g.list.textContent = ""; g.rows = {}; g.made = true;
    show.forEach(function (o) {
      var i = el("input", { type: "checkbox", value: o[0] }), n = el("small"), l = el("label", { "class": "tick" }, [i, el("span", { text: o[1] }), n]);
      i.addEventListener("change", function () { step(); setPicks(g.k, i.checked ? picks(g.k).concat([o[0]]) : picks(g.k).filter(function (v) { return v !== o[0]; })); search(); });
      g.rows[o[0]] = { i: i, n: n, l: l }; g.list.appendChild(el("li", {}, [l]));
    });
    g.note.textContent = ask.length && !show.length ? "Nothing in this list has those words." : "";
    g.more.hidden = !long || ask.length > 0; g.more.textContent = g.all ? "Show fewer" : "Show all " + all.length;
    tally(g);
  }
  function tally(g) {   // how many findings each choice would leave
    var on = picks(g.k); Object.keys(g.rows).forEach(function (v) {
      var r = g.rows[v], n = found.count[g.k + "=" + v] || 0, t = String(n || "none"); if (!n && g.k === "read" && found.read && found.read[v]) t = plural(found.read[v], "paper");
      if (r.n.textContent !== t) r.n.textContent = t;
      var c = on.indexOf(v) >= 0, cls = "tick" + (c ? " on" : "") + (t === "none" ? " none" : ""); if (r.i.checked !== c) r.i.checked = c; if (r.l.className !== cls) r.l.className = cls;
    });
  }
  function counts() {   // the number on each filter's button, and the counts in the lists that are open
    GROUPS.forEach(function (x) {
      var g = GR[x[0]], n = BOXES[g.k] ? BOXES[g.k].filter(function (b) { return $("f-" + b[0]).value.trim(); }).length : picks(g.k).length;
      if (g.k === "cubes") return;
      if (g.n !== n) {
        g.n = n; if (g.btn.children[1]) g.btn.children[1].remove(); if (n) g.btn.appendChild(el("span", { "class": "n" }, [String(n), el("span", { "class": "sg-vh", text: " chosen" })]));
        g.box.classList.toggle("on", !!n); g.clear.hidden = !n;
      }
      if (g.k === "tags") { g.anyall.textContent = ""; if (n > 1) g.anyall.appendChild(anyAll("fb-tags")); }
      if (!g.body.hidden && g.list) { if (g.made) tally(g); else ticks(g); }
    });
  }
  function inRow() { return $("groups").parentNode === $("droprow"); }
  function toggleGroup(g) {
    if (inRow()) { drop(pop === g.k ? null : g.k); return; }
    var i = panes.groups.indexOf(g.k); if (i >= 0) panes.groups.splice(i, 1); else panes.groups.push(g.k); keepPanes(); openGroups();
  }
  function openGroups() {   // what is open: any number of folds, but one drop-down at a time
    var row = inRow(); if (!row) pop = null;
    Object.keys(GR).forEach(function (k) {
      var g = GR[k], on = row ? pop === k : panes.groups.indexOf(k) >= 0, was = !g.body.hidden; g.btn.setAttribute("aria-expanded", String(on)); g.body.removeAttribute("style");
      if (on && g.list && found) { if (was && g.made) tally(g); else ticks(g); } g.body.hidden = !on;
    });
    if (row && pop) putDrop();
  }
  function putDrop() {   // under its button, or above it when there is more room there, always whole on the screen
    var g = GR[pop], r = g.btn.getBoundingClientRect(), b = g.body, below = innerHeight - r.bottom - 12, above = r.top - 12, down = below >= Math.min(320, b.scrollHeight) || below >= above;
    b.style.left = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - b.offsetWidth - 8)) + "px"; b.style.maxHeight = Math.max(120, Math.min(480, down ? below : above)) + "px";
    if (down) { b.style.top = r.bottom + 4 + "px"; b.style.bottom = "auto"; } else { b.style.bottom = innerHeight - r.top + 4 + "px"; b.style.top = "auto"; }
  }
  function drop(k, quiet) {   // open one drop-down, or close it and give the focus back to its button
    var was = pop; pop = k; openGroups();
    if (k) { var i = GR[k].body.querySelector("input") || GR[k].body.querySelector("button"); if (i) i.focus({ preventScroll: true }); } else if (was && !quiet) GR[was].btn.focus({ preventScroll: true });
  }

  /* ---------- the panes: widths, what is open, and what closes when they don't all fit ---------- */
  var wq = matchMedia("(min-width: 900px)"), wide = { get matches() { return wq.matches && mode !== "easy"; } }, KEY = "misread-graph-panes", USUAL = { f: 280, l: 420, d: 400 }, LIM = { f: [240, 360], l: [240, 600], d: [320, 600] };
  var panes = { f: 280, l: 420, d: 400, open: { list: true, cards: true, "3d": false }, groups: ["tags"], more: false, deep: false, toured: false }, full = false, places = {}, docked = false, now = { f: 280, l: 420, d: 400 };
  try {   // kept only in this browser
    var saved = JSON.parse(localStorage.getItem(KEY) || "{}"); Object.keys(LIM).forEach(function (k) { if (saved[k] >= LIM[k][0] && saved[k] <= LIM[k][1]) panes[k] = saved[k]; });
    if (saved.open) Object.assign(panes.open, saved.open); if (Array.isArray(saved.groups)) panes.groups = saved.groups; ["more", "deep", "toured"].forEach(function (k) { panes[k] = saved[k] === true; });
  } catch (e) { panes.toured = true; }   // nothing can be kept here, so the tour waits to be asked for
  function keepPanes() { try { localStorage.setItem(KEY, JSON.stringify(panes)); } catch (e) {} }
  function view() { return mode === "easy" ? "list" : mode === "flat" ? "cards" : mode; }
  function scroller() { return !wide.matches ? null : $("vpane").classList.contains("loose") ? $("vpane") : $("vbody"); }
  function layout() {
    var w = wide.matches, W = $("explore").clientWidth, edge = matchMedia("(pointer: coarse)").matches ? 24 : 12, list = mode === "list", side = $("sheet").open;
    // The details always stay. The filters close first (they open over the view instead), before the view gets too small.
    document.body.classList.toggle("panes", w); document.body.classList.toggle("more", panes.more); $("morebtn").setAttribute("aria-expanded", String(panes.more));   // plain words have no panes, at any width
    docked = w && panes.more && panes.open[view()] && !side && panes.f + (list ? Math.min(panes.l, 320) + 480 : 440 + Math.min(panes.d, 320)) + 2 * edge <= W;
    var shown = !w || list || !!(sel && sel.kind !== "group" || ends[0] || cmp.length || ask || fewOn());   // in the cubes and the cards the details open when there is something to read, and the view has the whole width until then
    document.body.classList.toggle("nodet", !shown);
    var rest = W - (docked ? panes.f + edge : 0) - edge;
    now.f = panes.f; now.l = Math.max(LIM.l[0], Math.min(panes.l, rest - 480)); now.d = Math.max(LIM.d[0], Math.min(panes.d, rest - 440));
    var home = docked ? $("fslot") : $("sheet"), row = w && panes.more && !docked && !side ? $("droprow") : $("fpane");   // when it is not beside the view, the pane waits in the sheet, out of sight
    if ($("fpane").parentNode !== home) home.appendChild($("fpane"));
    if ($("groups").parentNode !== row) {
      if (row === $("fpane")) row.insertBefore($("groups"), row.querySelector(".fnote")); else row.appendChild($("groups"));
      $("groups").className = row === $("fpane") ? "fold-list" : "drop-list"; $("morefilters").setAttribute("aria-expanded", "false"); $("morefilters").textContent = "More filters";
      if (GR.tags) openGroups();
    }
    $("edge-f").style.display = docked ? "" : "none";
    $("explore").style.setProperty("--cols", (docked ? now.f + "px " + edge + "px " : "") + (list ? now.l + "px " + edge + "px minmax(0, 1fr)" : "minmax(0, 1fr)" + (shown ? " " + edge + "px " + now.d + "px" : "")));
    document.documentElement.style.setProperty("--fw", Math.max(300, panes.f) + "px");
    var sb = list || !w && mode !== "3d" ? $("foundbar") : $("matching"); if ($("sortbox").parentNode !== sb) sb.insertBefore($("sortbox"), sb === $("matching") ? $("results") : null);   // the order belongs to the list: under the cubes it goes down there with it
    if (w) {
      $("vpane").classList.toggle("slim", $("vpane").clientWidth < 640); var top = $("explore").getBoundingClientRect().top + scrollY;
      $("explore").style.setProperty("--ph", Math.max(420, Math.round(innerHeight - top - 46)) + "px");   // the first fold below shows, so it is plain that the page goes on
      $("vpane").classList.toggle("loose", $("vhead").offsetHeight > $("vpane").clientHeight * .62);   // very large text: the search scrolls away with the findings
    }
    [["edge-f", "f"], ["edge-d", list ? "l" : "d"]].forEach(function (x) { var e = $(x[0]), k = x[1]; e.dataset.k = k; e.setAttribute("aria-valuemin", LIM[k][0]); e.setAttribute("aria-valuemax", LIM[k][1]); e.setAttribute("aria-valuenow", Math.round(now[k])); e.setAttribute("aria-valuetext", Math.round(now[k]) + " pixels"); });
    $("edge-d").setAttribute("aria-label", "Width of the " + (list ? "list" : "details") + ". Left and right arrow keys change it, Enter puts it back.");
    $("filterbtn").setAttribute("aria-expanded", String(docked || side));
  }
  function setWidth(k, v) { panes[k] = Math.round(Math.max(LIM[k][0], Math.min(LIM[k][1], v))); layout(); }
  ["edge-f", "edge-d"].forEach(function (id) {
    var e = $(id), at = null, sign = function () { return e.dataset.k === "d" ? -1 : 1; };   // the details grow to the left
    e.addEventListener("pointerdown", function (ev) { at = { x: ev.clientX, v: now[e.dataset.k] }; e.classList.add("drag"); e.setPointerCapture(ev.pointerId); ev.preventDefault(); e.focus({ preventScroll: true }); });
    e.addEventListener("pointermove", function (ev) { if (at && ev.clientX !== at.x) setWidth(e.dataset.k, at.v + (ev.clientX - at.x) * sign()); });
    var stop = function () { if (at) { at = null; e.classList.remove("drag"); keepPanes(); } }; e.addEventListener("pointerup", stop); e.addEventListener("pointercancel", stop);
    e.addEventListener("dblclick", function () { setWidth(e.dataset.k, USUAL[e.dataset.k]); keepPanes(); });
    e.addEventListener("keydown", function (ev) {
      var k = e.dataset.k, by = { ArrowLeft: -24, ArrowRight: 24 }[ev.key], v = by ? now[k] + by * sign() : ev.key === "Home" ? LIM[k][0] : ev.key === "End" ? LIM[k][1] : ev.key === "Enter" ? USUAL[k] : null;
      if (v === null) return; ev.preventDefault(); setWidth(k, v); keepPanes();
    });
  });
  function openFilters() {
    drop(null, true);
    if (wide.matches) { panes.open[view()] = true; keepPanes(); layout(); }
    if (!docked) { $("sheet").classList.toggle("side", wide.matches); $("sheet").showModal(); layout(); }
    openGroups(); $("fname").focus({ preventScroll: true }); $("sheet").scrollTop = 0;
  }
  $("morebtn").addEventListener("click", function () { drop(null, true); panes.more = !panes.more; keepPanes(); layout(); });
  function closeFilters() {
    if ($("sheet").open) { $("sheet").close(); return; }   // its close event does the rest
    panes.open[view()] = false; keepPanes(); layout(); $("filterbtn").focus({ preventScroll: true });
  }
  $("sheet").addEventListener("close", function () { if (wide.matches) { panes.open[view()] = false; keepPanes(); } layout(); openGroups(); $("filterbtn").focus({ preventScroll: true }); });
  $("sheet").addEventListener("click", function (ev) {   // a press outside closes it
    if (ev.target !== this) return; var r = this.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) this.close();
  });
  $("filterbtn").addEventListener("click", function () { if (docked) closeFilters(); else openFilters(); });
  $("fclose").addEventListener("click", closeFilters); $("fdone").addEventListener("click", closeFilters);
  $("fclear").addEventListener("click", function () { step(); clearAll(); search(); $("fname").focus({ preventScroll: true }); });
  $("morefilters").addEventListener("click", function () { var on = $("groups").classList.toggle("all"); this.setAttribute("aria-expanded", String(on)); this.textContent = on ? "Fewer filters" : "More filters"; layout(); });
  $("groups").addEventListener("keydown", function (ev) {   // in a list: the arrows move, Space or Enter ticks, Escape closes a drop-down
    var row = inRow(), t = ev.target, g = t.closest(".fg"); if (!g) return;
    if (ev.key === "Escape" && row && pop) { ev.preventDefault(); ev.stopPropagation(); drop(null); return; }
    if (t.classList.contains("fbtn")) { if (ev.key === "ArrowDown" && row && pop !== g.dataset.group) { ev.preventDefault(); drop(g.dataset.group); } return; }
    if (t.type === "checkbox" && ev.key === "Enter") { ev.preventDefault(); t.click(); return; }
    if (!/^(ArrowDown|ArrowUp|Home|End)$/.test(ev.key) || t.type === "text" || t.type === "search" && ev.key !== "ArrowDown") return;
    var all = Array.prototype.slice.call(g.querySelectorAll(".fbody input")), i = all.indexOf(t); if (i < 0) return;
    var n = ev.key === "Home" ? 0 : ev.key === "End" ? all.length - 1 : i + (ev.key === "ArrowDown" ? 1 : -1); ev.preventDefault(); if (all[n]) all[n].focus();
  });
  $("groups").addEventListener("focusout", function (ev) { if (inRow() && pop && ev.relatedTarget && !GR[pop].box.contains(ev.relatedTarget)) drop(null, true); });
  document.addEventListener("pointerdown", function (ev) { if (inRow() && pop && !GR[pop].box.contains(ev.target)) drop(null, true); }, true);
  window.addEventListener("scroll", function () { if (inRow() && pop) putDrop(); }, { passive: true, capture: true });
  var wasWide = wide.matches;
  window.addEventListener("resize", function () {
    if (wasWide !== wide.matches) {   // changing the width never loses what is open
      wasWide = wide.matches; if ($("sheet").open) $("sheet").close(); full = !wasWide && !!sel && sel.kind !== "group" && mode !== "3d"; if (ready) { panel(); pageOn(); save(); }
    }
    layout(); if (inRow() && pop) putDrop();
  });
  if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(document.querySelector(".intro"));   // larger text, or a fold opened above
  function anyAll(where) {   // two tags or more: findings with any of them, or with all of them. The same choice in the tag list and beside the chips
    var one = function (say, v) { return el("button", { type: "button", "aria-pressed": String(both === v), on: function () { if (both === v) return; step(); both = v; search(); var b = $(where).querySelector('.anyall [aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); } }, [say]); };
    return el("div", { "class": "sg-switch switch anyall", role: "group", "aria-label": "Findings with" }, [one("Any of these", false), one("All of these", true)]);
  }
  function chips(f) {   // what is chosen, each with a way to take it off
    var box = $("chosen"), had = box.contains(document.activeElement); box.textContent = "";
    var many = 0, chip = function (name, off) { many++; box.appendChild(el("button", { type: "button", "class": "sg-chip", on: function () { step(); off(); search(); var b = $("chosen").querySelector("button"); (b && !$("chosen").hidden ? b : $("q")).focus({ preventScroll: true }); } }, [el("span", { "class": "sg-vh", text: "Take off: " }), name + " ", el("span", { "aria-hidden": "true", text: "✕" })])); };
    if (ask) chip("Question: " + ask.ask, function () { ask = null; });
    tags.forEach(function (t) { chip(tagName(t), function () { tags = tags.filter(function (x) { return x !== t; }); }); });
    if (tags.length > 1) box.appendChild(anyAll("chosen"));
    Object.keys(f).forEach(function (k) {
      if (LIMS.indexOf(k) >= 0) return chip(LABEL[k] + ": " + f[k], function () { $("f-" + k).value = ""; });
      f[k].forEach(function (v) { chip(LABEL[k] + ": " + (NAMES[k + "=" + v] || v), function () { F[k] = F[k].filter(function (x) { return x !== v; }); }); });
    });
    if (small) chip("Small print too", function () { small = false; });
    box.hidden = !box.firstChild && !$("q").value.trim(); $("fclear").hidden = box.hidden;
    $("filtercount").textContent = ""; if (many) { $("filtercount").appendChild(document.createTextNode(String(many))); $("filtercount").appendChild(el("span", { "class": "sg-vh", text: " on" })); }
    if (!box.hidden) box.appendChild(el("button", { type: "button", "class": "sg-btn", id: "clearall", on: function () { step(); clearAll(); search(); $("q").focus({ preventScroll: true }); } }, ["Clear all"]));
    if (had && !box.contains(document.activeElement) && document.activeElement === document.body) $("q").focus({ preventScroll: true });
  }
  function searching() { return !!ask || $("q").value.trim().length >= 2 || tags.length > 0 || Object.keys(filters()).length > 0; }
  function listKey() { if (tags.length < 2) both = false; return JSON.stringify([$("q").value, filters(), tags, both, $("sort").value, small, idOf(ask)]); }
  function search() {
    var f = filters(), nf = Object.keys(f).length, on = searching(), out = $("found"), key = listKey(), same = key === lastKey; lastKey = key; if (restored) landed = false;
    found = find({ only: ask ? ask.findings : null, q: $("q").value, f: f, tags: tags.slice(), all: both, sort: $("sort").value, small: small });
    if ($("sort").value === "best" && $("q").value.trim().length < 2) {   // a question's findings keep its own order
      if (ask) found.hits.sort(function (a, b) { return ask.findings.indexOf(a.d.n.id) - ask.findings.indexOf(b.d.n.id); });
      else {   // with only tags on, the findings an answer rests on lead, then the ones with every tag
        var lead = answering().reduce(function (l, q) { return l.concat(q.findings); }, []), rank = function (h) { return lead.indexOf(h.d.n.id) >= 0 ? 0 : tags.length > 1 && !both && hasAll(h) ? 1 : 2; };
        found.hits = [0, 1, 2].reduce(function (l, i) { return l.concat(found.hits.filter(function (h) { return rank(h) === i; })); }, []); var led = found.hits.filter(function (h) { return !rank(h); }).sort(function (a, b) { return lead.indexOf(a.d.n.id) - lead.indexOf(b.d.n.id); }); found.hits.splice.apply(found.hits, [0, led.length].concat(led));
      }
    }
    if (!ask && on && $("sort").value === "best" && $("q").value.trim().length < 2) {   // a topic with a caution (medicine) is never the first thing a link shows
      var last = function (h) { return !!cautionOf(h.d.n.g); }; found.hits = found.hits.filter(function (h) { return !last(h); }).concat(found.hits.filter(last));
    }
    if (!found.read) { found.read = {}; N.forEach(function (n) { if (n.kind === "paper" && n.m.read) found.read[n.m.read] = (found.read[n.m.read] || 0) + 1; }); if (on && !(nf === 1 && f.read) || tags.length) found.read = null; }
    document.body.classList.toggle("searching", on); $("hits").hidden = !on; $("sortbox").hidden = !on || found.hits.length < 2 || mode === "flat";
    counts(); chips(f); $("results").textContent = ""; shownN = 0;
    if (!same && restored) { places = {}; $("vbody").scrollTop = 0; }   // new findings are read from the top
    var n = found.hits.length, k = found.others.length, said = !on ? "Showing all " + plural(TOT, "finding") : "Showing " + n + " of " + plural(TOT, "finding") + (n || !k ? "" : ". " + (k === 1 ? "1 other thing matches" : k + " other things match"));
    if (out.textContent !== said) out.textContent = said;
    $("fdone").textContent = !on ? "Show all " + plural(TOT, "finding") : "Show " + plural(n, "finding");
    if (!on) { found.hits = []; matches = litSet = null; $("close").textContent = ""; $("answers").hidden = $("nothing").hidden = true; keepCubes(); after(); return; }
    matches = found.hits.concat(found.others).map(function (h) { return h.d.n; }); litSet = new Set(matches);
    answersFor(); notes(); quotes(); nothing(f); results(); others(); keepCubes(); after();
  }
  function results() { $("results").textContent = ""; shownN = fewOn() && mode === "easy" ? Math.min(FEW, found.hits.length) : 0; more(); $("results").hidden = !$("results").firstChild; }   // on a link's first screen the first few already stand above the search
  function keepCubes() { if (ready && mode === "3d" && !touring) G3.keep(litSet); }
  function after() {
    front();   // a chosen finding does not depend on the search, so its details are left alone while typing; a topic's count does
    if (mode === "flat") flat(); if (mode === "3d") topicList(); if (sel ? sel.kind === "group" : topic) panel(); mark(); save(); if (wide.matches && ready) layout();
  }
  var CHAT = " you your yours want need get make better best more most good bad way tell know really very have has can will much many " + ["my", "me", "mine", "our", "i", "im", "son", "daughter", "pupil", "please"].join(" ") + " ";
  function answersFor() {   // a search that one of the questions answers: say so before the findings
    var box = $("answers"), q = $("q").value.trim(), ws = q.length < 3 ? [] : stemsOf(q).filter(function (s, i, l) { return !SMALL[shown.get(s)] && s.length > 2 && l.indexOf(s) === i; }), hit = [];
    var starts = function (l, s) { return l.some(function (w) { return w === s || s.length > 3 && w.indexOf(s) === 0; }); }; ws = ws.filter(function (s) { return CHAT.indexOf(" " + s + " ") < 0; });
    if (ws.length && !ask) EASY.questions.forEach(function (x) {   // people type whole questions, so most of their words are enough
      var a = stemsOf(x.ask + " " + EASY.groups[x.group]), b = stemsOf(x.answer), c = stemsOf(x.try.concat(x.skip, x.adds).map(function (y) { return y.text; }).join(" ")), n = 0, got = 0;
      ws.forEach(function (s) { var v = starts(a, s) ? 3 : starts(b, s) ? 2 : starts(c, s) ? 1 : 0; n += v; if (v) got++; }); if (got / ws.length > .6) hit.push([n, x]);
    });
    hit.sort(function (a, b) { return b[0] - a[0]; }); box.textContent = ""; box.hidden = !hit.length; if (!hit.length) return;
    box.appendChild(el("p", { text: "A short answer:" })); hit.slice(0, 3).forEach(function (h) { box.appendChild(el("button", { type: "button", "class": "go", on: function () { setAsk(h[1]); } }, [h[1].ask])); });
  }
  function notes() {   // in plain words: when it looked for something close, not only the words typed
    var c = $("close"), P = found.parts, bits = []; c.textContent = "";
    P.forEach(function (p) {
      if (p.both) bits.push("“" + p.text + "” is rare here, so this looked for “" + p.both + "” too.");
      if (p.closest) bits.push("Nothing here has “" + p.text + "”, so this looked for “" + p.closest + "”.");
      else if (p.unknown && !p.common) bits.push("Nothing here has “" + p.text + "” or anything close to it.");
    });
    var like = []; P.forEach(function (p) { if (!p.minus) (p.alts || []).forEach(function (a) { if (a.like && a.s.every(function (s) { return CORE.has(s); })) like.push(a.like); }); });
    if (like.length) bits.push("Also looked for words that mean nearly the same: " + like.slice(0, 4).join(", ") + (like.length > 4 ? " and more" : "") + ".");
    var common = P.filter(function (p) { return p.common; }).map(function (p) { return "“" + p.text + "”"; }); if (common.length) bits.push(common.join(" and ") + (common.length > 1 ? " are" : " is") + " in almost everything, so " + (common.length > 1 ? "they only change" : "it only changes") + " the order.");
    if (found.auto) bits.push("Only the small print has this: who took part, how it was done, the limits or the numbers. Read each one with care.");
    c.textContent = bits.join(" ");
    if (found.extra > 0 && !small) { c.appendChild(document.createTextNode(" ")); c.appendChild(el("button", { type: "button", "class": "go", on: function () { step(); small = true; search(); toLine(); } }, ["Look in the small print too (" + found.extra + " more)"])); }
  }
  function quotes() {   // words in quotes find only those words, so say what the same words find without them
    var q = $("q").value, free = q.replace(/["\u201c\u201d\u201e]/g, ""); if (free === q || found.hits.length >= 10) return;
    var n = find({ q: free, f: filters(), tags: tags, all: both, sort: "best", only: ask ? ask.findings : null }).hits.length; if (n <= found.hits.length) return;
    $("close").appendChild(document.createTextNode(" Quotes find only those very words. ")); $("close").appendChild(el("button", { type: "button", "class": "go", on: function () { step(); $("q").value = free; search(); toLine(); } }, ["Search without the quotes (" + plural(n, "finding") + ")"]));
  }
  function nothing(f) {   // an empty answer: which word or filter is the cause, and a way to take it out
    var box = $("nothing"); box.textContent = ""; box.hidden = found.hits.length > 0; if (box.hidden) return;
    var P = found.parts, c = found.cause, tries = [];
    P.forEach(function (p, i) { if (c[i]) tries.push([c[i], (p.minus ? "Stop leaving out “" : "Take out “") + p.text.replace(/^[-\u2212\u2013]/, "") + "”", function () { var q = $("q").value; $("q").value = (q.slice(0, p.from) + " " + q.slice(p.to)).replace(/\s+/g, " ").trim(); }]); });
    if (both) tries.push([find({ q: $("q").value, f: filters(), tags: tags, sort: "best", only: ask ? ask.findings : null }).hits.length, "Show findings with any of the tags", function () { both = false; }]); tries = tries.filter(function (t) { return t[0]; });
    if (c["f-tags"]) tries.push([c["f-tags"], tags.length > 1 ? "Take off the tags" : "Take off the tag “" + tagName(tags[0]) + "”", function () { tags = []; }]);
    Object.keys(f).forEach(function (k) { if (c["f-" + k]) tries.push([c["f-" + k], "Take off “" + LABEL[k] + ": " + [].concat(f[k]).map(function (v) { return NAMES[k + "=" + v] || v; }).join(" or ") + "”", function () { if (LIMS.indexOf(k) >= 0) $("f-" + k).value = ""; else F[k] = []; }]); });
    tries.sort(function (a, b) { return b[0] - a[0]; });
    if (ask) tries.unshift([0, "Search everything, not only this question", function () { ask = null; }]);
    if (tries.length) box.appendChild(el("p", { text: tries.length === 1 ? "One thing is keeping the findings out:" : "Take out any one of these to see findings:" }));
    else if (P.length + (tags.length ? 1 : 0) + Object.keys(f).length > 1) {
      box.appendChild(el("p", { text: "No single word or filter is the cause: they don't fit together. Try fewer." }));
      if (P.length && tags.length + Object.keys(f).length) tries.push([0, "Keep the words, take off the tags and filters", function () { tags = []; clearFilters(); }]);
    } else box.appendChild(el("p", { text: "Try another word for the same thing, or a shorter one." }));
    box.appendChild(el("div", { "class": "acts" }, tries.slice(0, 6).map(function (t) { return el("button", { type: "button", "class": "sg-btn", on: function () { step(); t[2](); search(); toLine(); } }, [t[1] + (t[0] ? " (" + plural(t[0], "finding") + ")" : "")]); })));
    box.appendChild(el("p", { "class": "small", text: "None here means none in this file. It never means nobody has studied it: we read only some of the research." }));
  }
  function wordsIn(text) {   // the words in a text that the search matched, as [from, to] places
    var re = /[\p{L}\p{M}\p{N}]+(?:['\u2019][\p{L}\p{M}]+)*/gu, m, at = [], out = [], alts = [];
    while ((m = re.exec(text))) { var from = m.index, to = re.lastIndex; words(m[0]).forEach(function (w) { at.push([stem(w), from, to]); }); }
    found.parts.forEach(function (p) { if (!p.minus) alts = alts.concat(p.alts); });
    for (var i = 0; i < at.length; i++) alts.forEach(function (a) { if (a.s.every(function (s, j) { return at[i + j] && at[i + j][0] === s; })) out.push([at[i][1], at[i + a.s.length - 1][2]]); });
    out.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    return out.reduce(function (r, x) { var l = r[r.length - 1]; if (l && x[0] < l[1]) l[1] = Math.max(l[1], x[1]); else r.push(x); return r; }, []);
  }
  function marked(text) {   // the text with its matching words marked, as pieces for el()
    var out = [], pos = 0; wordsIn(text).forEach(function (x) { if (x[0] > pos) out.push(text.slice(pos, x[0])); out.push(el("mark", { text: text.slice(x[0], x[1]) })); pos = x[1]; });
    if (pos < text.length) out.push(text.slice(pos)); return out;
  }
  function elsewhere(n, seen) {   // where a word matched when it is not in the sentence shown
    var out = [], m = n.m, p = paperOf(n), rest = found.parts.filter(function (x) { return !x.minus && !x.common; });
    var has = function (part, text) { var t = " " + stemsOf(text || "").join(" ") + " "; return part.alts.some(function (a) { return t.indexOf(" " + a.s.join(" ") + " ") >= 0; }); };
    rest.forEach(function (part) {
      if (has(part, seen)) return;
      var places = [["Subject", linksOf(n, "about", true)], ["Group", linksOf(n, "studied-in", true)], ["Method", linksOf(n, "uses-method", true)], ["Measured", linksOf(n, "measures", true)]];
      for (var i = 0; i < places.length; i++) for (var j = 0; j < places[i][1].length; j++) { var o = places[i][1][j]; if (has(part, i === 1 ? o.label.replace(NOBODY, "") : o.label + " " + slug(o))) { out.push(places[i][0] + ": " + o.label); return; } }
      if (has(part, m.language)) return out.push("Language: " + m.language);
      if (p && has(part, p.m.title + " | " + p.m.authors)) return out.push("Paper: " + p.m.title);
      if (has(part, n.g && n.g.label)) return out.push("Topic: " + n.g.label);
      [["Who took part", m.who], ["How it was done", m.design], ["Limits", m.limits], ["Numbers", m.numbers], ["Check note", m.checkNote]].some(function (x) {
        if (!has(part, x[1])) return false;
        var w = wordsIn(x[1])[0], a = w ? Math.max(0, w[0] - 60) : 0, z = w ? Math.min(x[1].length, w[1] + 60) : 120;
        out.push(x[0] + ": " + (a ? "…" : "") + x[1].slice(a, z) + (z < x[1].length ? "…" : "")); return true;
      });
    });
    return out.filter(function (v, i, a) { return a.indexOf(v) === i; });
  }
  function result(n) {
    var m = n.m, p = paperOf(n), d = DOCS[n.at], who = isModel(n) ? "AI models, not people" : m.n ? m.n + " people" : "Number of people not given";
    var name = go(n); name.textContent = ""; marked(n.label).forEach(function (x) { name.appendChild(typeof x === "string" ? document.createTextNode(x) : x); });
    var also = elsewhere(n, n.label + " | " + m.text + " | " + (p ? p.label : ""));
    return el("li", {}, [el("h3", {}, [name]), el("p", {}, marked(m.text || "")), cautionOf(n.g) ? el("p", { "class": "caution small", text: cautionOf(n.g) }) : null,
      el("p", { "class": "small" }, marked(p ? p.label : "").concat([" · " + who + " · Evidence: " + (m.strength || "not said") + " (our judgement)"])),
      also.length ? el("p", { "class": "small" }, ["Also matches in "].concat(marked(also.join("; ")))) : null,
      d.t.length ? el("div", { "class": "tags", role: "group", "aria-label": "Tags on this finding" }, d.t.map(function (t) {
        return el("button", { type: "button", "class": "sg-chip", "aria-pressed": String(tags.indexOf(t) >= 0), on: function () { step(); toggleTag(t); toLine(); if (!wide.matches) $("vhead").scrollIntoView({ block: "start" }); } }, [tagName(t)]);
      })) : null]);
  }
  function more() {   // the next 20
    var r = $("results"), next = found.hits.slice(shownN, shownN + PAGE); next.forEach(function (h) { r.appendChild(mode === "easy" ? easyItem(h.d.n) : result(h.d.n)); }); shownN += next.length;
    var left = found.hits.length - shownN; $("more").hidden = !left; $("more").textContent = "Show " + Math.min(PAGE, left) + " more (" + left + " left)";
    return r.children[r.children.length - next.length];
  }
  function others() {   // topics, papers, gaps and the rest, apart from the findings
    var o = $("others"), n = found.others.length, ul = o.querySelector("ul"); ul.textContent = ""; o.hidden = !n; o.open = n > 0 && !found.hits.length; if (!n) return;
    o.querySelector("summary").textContent = "Not findings, but they match too: topics, papers, gaps and more (" + n + ")";
    var draw = function () { if (ul.firstChild) return; found.others.slice(0, 50).forEach(function (h) { var x = h.d.n; ul.appendChild(el("li", {}, [go(x, x.label, "(" + kindWord(x) + (x.kind === "paper" && x.m.year ? ", " + x.m.year : "") + ")")])); }); if (n > 50) ul.appendChild(el("li", { "class": "small", text: "And " + (n - 50) + " more. Add a word to narrow it." })); };
    o.ontoggle = function () { if (o.open) draw(); }; if (o.open) draw();
  }
  function calm() { return matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; }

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
      scope: $("scope").value === "search" && matches ? "Only what the search showed: " + ($("q").value.trim() ? "words “" + $("q").value.trim() + "”" : "") + (tags.length ? " tags " + tags.map(tagName).join(both ? " and " : " or ") : "") + (Object.keys(filters()).length ? " filters " + JSON.stringify(filters()) : "") + "." : "Everything in the graph."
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
      var cols = ["finding id", "finding", "in one sentence", "numbers", "measures", "authors", "year", "title", "doi", "paper link", "section", "page", "link to the section", "who took part", "number of people", "language", "how it was done", "limits", "strength (our judgement)", "checked", "what the check found", "topic", "main subject", "methods", "groups of people", "how much of the paper we read", "is the paper's data available"];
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
      S.links.forEach(function (e) { lines.push([e.a.id, e.a.label, word(e.a), e.b.id, e.b.label, word(e.b), G3.LINK[e.rel] ? G3.LINK[e.rel].say : e.rel, e.rel, e.md.strength, e.md.reason, whose(e.md), CHECKED[e.md.checked] || e.md.checked].concat(notes).map(csvCell).join(",")); });
      return "\ufeff" + lines.join("\r\n") + "\r\n";
    },
    graphml: function () {   // the boxes and links for Gephi, Cytoscape, yEd and igraph
      var S = linkSet(), A = about();
      var x = function (v) { return String(v == null ? "" : v).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
      var GK = [["made", A.made], ["readBy", A.read], ["checked", A.checked], ["cite", A.cite], ["scope", A.scope], ["licence", A.licence]];
      var NK = [["label", function (n) { return n.label; }], ["kind", word], ["topic", function (n) { return n.g ? n.g.label : ""; }], ["text", function (n) { return n.m.text; }], ["year", function (n) { return n.m.year; }], ["strength", function (n) { return n.m.strength; }]];
      var EK = [["kind", function (e) { return G3.LINK[e.rel] ? G3.LINK[e.rel].say : e.rel; }], ["relation", function (e) { return e.rel; }], ["strength", function (e) { return e.md.strength; }], ["reason", function (e) { return e.md.reason; }], ["whose", function (e) { return whose(e.md); }], ["checked", function (e) { return CHECKED[e.md.checked] || e.md.checked; }]];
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
  var pushNext = false, typing = false;
  var depth = 0;   // how many steps this visit has made, so the Back button knows there is one to undo
  function step() { endTour("leave"); pushNext = true; typing = false; }   // the next change to the address is a new step, so Back undoes it
  function save() {
    if (!restored || touring) return;
    var p = new URLSearchParams(location.search), h = new URLSearchParams(), f = filters();
    if (mode !== startMode()) h.set("view", mode);
    if (ask) h.set("ask", ask.id); if (sel) h.set("chosen", sel.id); else if (topic) h.set("topic", topic.id);
    if ($("q").value.trim()) h.set("search", $("q").value.trim());
    if (tags.length) h.set("tags", tags.join(",")); if (both) h.set("tagmode", "all"); if ($("sort").value !== "best") h.set("sort", $("sort").value); if (small) h.set("small", "1");
    Object.keys(f).forEach(function (k) { [].concat(f[k]).forEach(function (v) { h.append("f-" + k, v); }); });   // two ticks in one list: the same name twice
    if (ends[0]) h.set("from", ends[0].id); if (ends[1]) h.set("to", ends[1].id);
    if (cmp.length) h.set("compare", cmp.map(idOf).join(","));
    var to = location.pathname + (p.toString() ? "?" + p : "") + (h.toString() ? "#" + h : "");
    var st = history.state, page = full && !wide.matches;
    if (to === location.pathname + location.search + location.hash && st && !!st.full === page) return;   // nothing changed: a step stays waiting
    if (pushNext) depth++; history[pushNext ? "pushState" : "replaceState"]({ depth: depth, full: page }, "", to); pushNext = false;
  }
  function startMode() { return "easy"; }   // everyone starts with the questions, in plain words. The map, the cards and the list are a choice
  function version() {   // the line at the foot of the page: its numbers come from the data
    var papers = readPapers().length, models = N.filter(isModel), from = new Set(models.map(paperOf)).size;
    $("nmodels").textContent = models.length ? plural(models.length, "finding") + ", from " + plural(from, "paper") + ", " + (models.length === 1 ? "is" : "are") + " about AI models, not people." : "";
    var findings = N.filter(function (n) { return n.kind === "finding"; }).length;
    $("vcount").textContent = ": " + papers + " papers, " + findings + " findings";
  }
  function restore() {
    endTour("leave"); var h = new URLSearchParams(location.hash.slice(1)), v = h.get("view"), first = lastKey === "";
    var st = history.state, a0 = byId[h.get("from")] || null, b0 = a0 && byId[h.get("to")] || null, newEnds = ends[0] !== a0 || ends[1] !== b0;
    restored = pushNext = typing = false; depth = st && st.depth || 0; clearAll(); sel = topic = null; if (newEnds) { ends = [null, null]; chains = []; chainOn = -1; }
    LIMS.forEach(function (k) { $("f-" + k).value = h.get("f-" + k) || ""; });
    DIMS.forEach(function (k) {
      F[k] = h.getAll("f-" + k).filter(function (v, i, all) {
        if (!v || all.indexOf(v) !== i) return false; if (NAMES[k + "=" + v] !== undefined) return true;
        if (k === "language" && found0(v)) { NAMES["language=" + v] = v; OPT.language.push([v, v, 0]); return true; } return false;   // an older link can name a language in the paper's own longer words
      });
    });
    ask = EASY.questions.filter(function (q) { return q.id === h.get("ask"); })[0] || null;
    if (h.get("search")) $("q").value = h.get("search");
    tags = (h.get("tags") || "").split(",").filter(function (t, i, a) { return a.indexOf(t) === i && RULES.tags.some(function (x) { return x.id === t; }); }); small = h.get("small") === "1"; both = h.get("tagmode") === "all";
    $("sort").value = h.get("sort") || "best"; if (!$("sort").value) $("sort").value = "best";
    cmp = (h.get("compare") || "").split(",").map(function (id) { return byId[id]; }).filter(function (f) { return f && f.kind === "finding"; }).slice(0, 6);
    var x = byId[h.get("chosen")] || byId[h.get("topic")] || null;
    full = !!x && x.kind !== "group" && (st ? !!st.full : true) || !!(st && st.full && (a0 || cmp.length));   // a shared link to one finding opens at that finding on a phone too
    if (first || listKey() !== lastKey) { landed = first; search(); }   // Back from a finding: the list is as it was left
    setMode(v === "flat" || v === "list" || v === "3d" ? v : x && x.kind === "group" ? "flat" : startMode());
    compareBox(); if (newEnds) { ends[0] = a0; if (b0) setEnd(1, b0); } connectBox();
    if (x) { if (mode === "3d") choose(x); else { sel = h.get("chosen") ? x : null; topic = x.kind === "group" ? x : x.g; render(); } }
    restored = true; save(); pageOn(); if (sel && sel.kind !== "group") toDetail(full && !wide.matches);
  }

  function found0(l) { return DOCS.some(function (d) { return d.finding && d.v.language.indexOf(l) >= 0; }); }

  function render() { front(); panel(); if (mode === "3d") topicList(); if (mode === "flat") flat(); mark(); save(); }

  function init() {   // once the data is in; it may already be in when this script runs, so both ways are covered
    if (ready) return;
    N = G3.nodes(); G = G3.groups(); E = G3.edges(); ready = true;
    N.forEach(function (n) {
      byId[n.id] = n;
    });
    G.forEach(function (g) { byId[g.id] = g; });
    buildDocs(); N.forEach(function (n, i) { n.at = i; });
    questions(); fill(); list(); gaps(); trust(); version(); openGroups(); restore(); render();
    setTimeout(indexQuietly, 200);   // ready before the first word is typed
  }
  if (G3.isReady()) init(); else document.addEventListener("graphready", init);
  document.querySelectorAll("[data-mode]").forEach(function (b) { b.addEventListener("click", function () { if (b.dataset.mode === "3d" && mode !== "3d") toMap(); else if (b.dataset.mode !== mode) { endTour("leave"); setMode(b.dataset.mode); } }); });
  $("start").addEventListener("click", start);
  $("around").addEventListener("click", function () { startTour(true); }); $("around2").addEventListener("click", function () { startTour(true); });
  $("tournext").addEventListener("click", function () { if (touring.at < touring.steps.length - 1) { touring.at++; tourStep(); } else endTour(); }); $("tourskip").addEventListener("click", function () { endTour(); });
  var timer = 0;
  $("q").addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { if (!typing) { step(); typing = true; } search(); }, 200); });
  $("q").addEventListener("keydown", function (ev) { if (ev.key === "Enter" && ready) { clearTimeout(timer); if (!typing) step(); search(); if (searching()) { toLine(); if (!wide.matches) document.querySelector(".intro").scrollIntoView({ block: "start", behavior: calm() }); } } });   // Enter goes to the results, and puts the phone's keyboard away
  $("q").addEventListener("blur", function () { typing = false; });
  $("sort").addEventListener("change", function () { step(); search(); });
  $("dclose").addEventListener("click", shut);
  $("dback").addEventListener("click", function () { if (depth > 0) history.back(); else shut(); });
  $("dcon").addEventListener("click", function () { toBox("connect"); }); $("dcmp").addEventListener("click", function () { toBox("compare"); });
  $("more").addEventListener("click", function () { var li = more(); if (li) li.querySelector(".go").focus(); });
  window.addEventListener("popstate", function () { if (ready && (!location.hash || location.hash.indexOf("=") > 0)) {   // Back and Forward
    var id = idOf(sel), was = full && !wide.matches, inside = $("dpane").contains(document.activeElement); restore(); render();
    if (!(full && !wide.matches) && (was || inside && !sel)) back(id);
  } });
  document.querySelectorAll("[data-dl]").forEach(function (b) { b.addEventListener("click", function () { download(b.dataset.dl); }); });
  $("alllinks").addEventListener("click", function () { var on = this.getAttribute("aria-pressed") !== "true"; this.setAttribute("aria-pressed", String(on)); G3.allLinks(on); });
  $("vbody").addEventListener("keydown", function (ev) {   // up and down move from line to line
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp" || !ev.target.matches(".go, .topicbtn")) return;
    var all = Array.prototype.filter.call(this.querySelectorAll(".go, .topicbtn"), function (e) { return e.offsetParent; }), b = all[all.indexOf(ev.target) + (ev.key === "ArrowDown" ? 1 : -1)]; if (b) { ev.preventDefault(); b.focus(); }
  });
  document.addEventListener("keydown", function (ev) {
    var t = ev.target; if (ev.defaultPrevented || $("sheet").open) return; if (touring && ev.key === "Escape") { endTour(); return; }
    if (ev.key === "/" && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && !(full && !wide.matches)) { ev.preventDefault(); $("q").focus(); return; }
    if (ev.key !== "Escape" || t === $("q") && $("q").value || t.tagName === "SELECT") return;
    up();
  });
  layout();
})();
