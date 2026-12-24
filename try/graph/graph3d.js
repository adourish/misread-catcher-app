/* The research graph in 3D, laid out like the notes app's 3D map: one glass box for each topic, with its findings in
   neat stacks inside, and solid cubes with their titles on their faces. It opens on the topic boxes alone, joined by
   links as thick as the number of findings they share. Tapping a topic flies in and opens it; tapping a cube shows its
   links, with what each one means in words.
   The drawing follows the notes map (cube3, faceText, the camera, picking and flying), rewritten for this data.
   Plain canvas, no libraries, nothing sent anywhere. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var cv = $("g3"), ctx = cv.getContext("2d"), wrap = $("g3wrap");
  var calmQ = matchMedia("(prefers-reduced-motion: reduce)");
  // Each kind of box: its colour (the style guide's three, or plain), its height (half), and the word on its side.
  var KIND = {
    paper:   { c: "yellow",  hy: 40, word: "Paper" },
    finding: { c: "cyan",    hy: 34, word: "Finding" },
    concept: { c: "magenta", hy: 44, word: "Subject" },
    method:  { c: "plain",   hy: 24, word: "Method" },
    measure: { c: "plain",   hy: 24, word: "Measure" },
    people:  { c: "plain",   hy: 24, word: "People" },
    dataset: { c: "plain",   hy: 12, word: "Dataset" },   // a flat slab: the data behind studies, never a finding
    gap:     { c: "magenta", hy: 34, word: "Nothing found", hollow: true },
    feature: { c: "cyan",    hy: 40, word: "Our feature" },
    analysis: { c: "yellow", hy: 26, word: "Our analysis (not peer reviewed)", hollow: true, longDash: true },
    idea:    { c: "cyan",    hy: 34, word: "Idea to test (ours, not tested)", hollow: true, dots: true }
  };
  // Each kind of link: colour, dash pattern, width, and the words for it. Colour is never the only sign.
  var LINK = {
    "supports":             { c: "cyan",    dash: [],             say: "supports" },
    "goes-against":         { c: "magenta", dash: [10, 6],        say: "goes against" },
    "fails-to-repeat":      { c: "magenta", dash: [12, 4, 2, 4],  say: "fails to repeat" },
    "narrows":              { c: "cyan",    dash: [3, 3],         say: "narrows" },
    "cites":                { c: "yellow",  dash: [2, 5], w: 1.2, say: "cites" },
    "in-paper":             { c: "dim-on",  dash: [], w: 1.2,     say: "is in", quiet: true },
    "uses-method":          { c: "dim-on",  dash: [1, 4], w: 1.2, say: "uses the method", quiet: true },
    "studied-in":           { c: "dim-on",  dash: [1, 4], w: 1.2, say: "was studied in", quiet: true },
    "about":                { c: "dim-on",  dash: [1, 4], w: 1.2, say: "is about", quiet: true },
    "measures":             { c: "dim-on",  dash: [1, 4], w: 1.2, say: "measures", quiet: true },
    "gap-in":               { c: "magenta", dash: [1, 4], w: 1.2, say: "is a gap in", quiet: true },
    "rests-on":             { c: "cyan",    dash: [], w: 1.8,     say: "rests on" },
    "goes-against-feature": { c: "magenta", dash: [7, 5], w: 1.8, say: "is why we left out" },
    "uses-data":            { c: "yellow",  dash: [8, 4], w: 1.4, say: "reuses the data of" },
    "same-data":            { c: "yellow",  dash: [2, 3], w: 2,   say: "counted as one study with" },
    "has-data":             { c: "yellow",  dash: [8, 4], w: 1.4, say: "has its data in" },
    "described-in":         { c: "yellow",  dash: [8, 4], w: 1.2, say: "is described in", quiet: true },
    "could-test":           { c: "cyan",    dash: [8, 4], w: 1.4, say: "could test" },
    "tests-idea":           { c: "cyan",    dash: [8, 4], w: 1.6, say: "tests the idea" },
    "idea-from":            { c: "cyan",    dash: [2, 4], w: 1.4, say: "draws on" },
    "idea-fills":           { c: "cyan",    dash: [2, 4], w: 1.4, say: "would fill" }
  };
  var WIDTH = [1.2, 1.4, 2.4, 3.6];
  var FACES = [[[-1, -1, -1], [1, -1, -1], [-1, 1, -1]], [[1, -1, -1], [1, -1, 1], [1, 1, -1]], [[1, -1, 1], [-1, -1, 1], [1, 1, 1]], [[-1, -1, 1], [-1, -1, -1], [-1, 1, 1]]];   // front, right, back, left: top-left, top-right, bottom-left, read from outside
  var CELL = 150, HW = 56, STACK = 4, PAD = 50, GAPW = 340;   // a stack's footprint, a cube's half-width, cubes per stack, room inside a box, room between boxes
  var EXTRA = [["paper", "Papers"], ["method", "Methods"], ["people", "Groups of people"], ["measure", "Measures"], ["unread", "Papers we haven't read"], ["dataset", "Datasets"], ["idea", "Ideas to test (ours, not tested)"], ["analysis", "Our analyses (not peer reviewed)"]];   // boxes behind the switches
  var C = {}, FAM = "sans-serif", N = [], E = [], by = {}, G = [], gBy = {}, TL = [], W = 0, H = 0, DPR = 1, FOCAL = 900, cols0 = 0;
  var cam = { yaw: 0.5, pitch: 0.5, dist: 4000, tx: 0, ty: 0, tz: 0 }, goal = null, sel = null, hov = null, raf = 0, hits = [];
  var isReady = false, roomH = 0, show = { paper: false, method: false, people: false, measure: false, unread: false, dataset: false, idea: false, analysis: false }, allLinks = false, light = null, kept = null, drawn = [],   // kept: what the search and filters leave, or null when nothing is chosen
     META = {}, PLAIN = null, close = false, names = [], ptrs = {}, drag = null, pinch = null;

  function colours() {
    var s = getComputedStyle(document.documentElement);
    ["cyan", "yellow", "magenta", "ink", "dim", "dim-on", "panel", "night", "line"].forEach(function (k) { C[k] = s.getPropertyValue("--" + k).trim() || "#888"; });
    C.plain = C["dim-on"]; FAM = getComputedStyle(document.body).fontFamily || "sans-serif";
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- data and grouping ---------- */
  function load(data) {
    var gr = data.graph || (data.graphs || [])[0]; META = gr.metadata || {};
    Object.keys(gr.nodes).forEach(function (id, i) {
      var m = gr.nodes[id].metadata || {}, k = KIND[m.type] ? m.type : "concept";
      var n = { id: id, i: i, label: gr.nodes[id].label || id, m: m, kind: k, links: [], h: [HW, KIND[k].hy, HW] };
      if (k === "paper" && m.read === "none") n.look = { c: "yellow", hy: 40, word: "Paper we haven't read", hollow: true };   // found through who cites whom: an empty, dashed cube
      by[id] = n; N.push(n);
    });
    gr.edges.forEach(function (e) {
      var a = by[e.source], b = by[e.target]; if (!a || !b || a === b) return;
      var md = e.metadata || {}, x = { a: a, b: b, rel: LINK[e.relation] ? e.relation : "about", w: md.weight == null ? 1 : md.weight, md: md };
      E.push(x); a.links.push(x); b.links.push(x);
    });
    group();
  }
  function other(e, n) { return e.a === n ? e.b : e.a; }
  function topicOf(n) {   // the topic box a box sits in
    if (n.kind === "concept") return n.m.topic || "Other ideas";
    if (n.kind === "finding") {
      var ab = n.links.filter(function (e) { return e.rel === "about" && e.a === n; }), main = ab.filter(function (e) { return e.md.main; })[0] || ab[0];
      n.mainConcept = main ? main.b : null;
      return main ? topicOf(main.b) : "Other findings";
    }
    if (n.kind === "gap") { var c = n.links.filter(function (e) { return e.rel === "gap-in" && e.b.kind === "concept"; })[0]; return c ? topicOf(c.b) : "Not yet studied"; }
    if (n.kind === "feature") return "What we built or left out";
    var key = n.look ? "unread" : n.kind; return (EXTRA.filter(function (x) { return x[0] === key; })[0] || [0, "Other"])[1];
  }
  function group() {
    N.forEach(function (n) {
      var t = topicOf(n);
      if (!gBy[t]) { gBy[t] = { id: "topic:" + t, label: t, kind: "group", extra: (EXTRA.filter(function (x) { return x[1] === t; })[0] || [])[0] || null, items: [], open: false }; G.push(gBy[t]); }
      n.g = gBy[t]; gBy[t].items.push(n);
    });
    var rank = { concept: 0, feature: 0, finding: 1, gap: 2 };
    G.forEach(function (g) {
      g.items.sort(function (a, b) {   // ideas first; each idea's findings together; gaps last
        var ka = rank[a.kind] || 0, kb = rank[b.kind] || 0; if (ka !== kb) return ka - kb;
        var ca = a.mainConcept ? a.mainConcept.label : "", cb = b.mainConcept ? b.mainConcept.label : ""; return ca < cb ? -1 : ca > cb ? 1 : a.label < b.label ? -1 : 1;
      });
      g.findings = g.items.filter(function (n) { return n.kind === "finding"; }).length;
    });
    G.sort(function (a, b) { return (a.extra ? 1 : 0) - (b.extra ? 1 : 0) || b.items.length - a.items.length; });
    // Links between topics: a finding in one topic about an idea in another, or two findings that support or go
    // against each other across topics. The number is how many.
    var pair = {};
    E.forEach(function (e) {
      var ga = e.a.g, gb = e.b.g; if (ga === gb || ga.extra || gb.extra) return;
      if (!(e.rel === "about" || !LINK[e.rel].quiet)) return;
      var k = ga.label < gb.label ? ga.label + "|" + gb.label : gb.label + "|" + ga.label;
      (pair[k] = pair[k] || { a: ga.label < gb.label ? ga : gb, b: ga.label < gb.label ? gb : ga, n: 0 }).n++;
    });
    TL = Object.keys(pair).map(function (k) { return pair[k]; }).sort(function (a, b) { return b.n - a.n; });
    TL.min = TL.length > 18 ? TL[17].n : 1;   // at most about 18 lines: the pairs sharing the most findings
    TL = TL.filter(function (t) { return t.n >= TL.min; }); TL.min = TL.length ? TL[TL.length - 1].n : 0;
  }
  function shape(g, list) {   // a box just big enough for its stacks of cubes
    g.list = list; g.deep = close ? 3 : STACK;
    var st = Math.ceil(list.length / g.deep); g.cols = Math.ceil(Math.sqrt(st)); g.rows = Math.ceil(st / g.cols);
    g.h = [(g.cols * CELL) / 2 + PAD, 0, (g.rows * CELL) / 2 + PAD];
    var tall = 0; for (var s = 0; s < st; s++) { var hh = 0; list.slice(s * g.deep, s * g.deep + g.deep).forEach(function (n) { hh += n.h[1] * 2 + 10; }); tall = Math.max(tall, hh); }
    g.h[1] = Math.max(close ? 60 : 110, tall / 2 + PAD * .7);
  }
  // Drawn close: when a question, a search or a filter is on, only the boxes that match are there, each just big enough for the cubes that match, so they can be large and their names have room.
  function setClose() { close = !!kept && !light && G.some(function (g) { return !g.extra && g.left > 0; }); return close; }
  function again() {   // true when the boxes were laid out again, so the view has to be fitted to them
    var was = close, n = lent.length; if (!setClose() && !was) return false;
    if (n) lend(null); cols0 = 0; place(); if (n && sel) lend(sel); return true;
  }
  function place() {   // the topic boxes on the floor in a grid, the three extra boxes in a row behind; cubes in stacks inside
    var cols = W < 600 ? 2 : W > H * 1.7 ? 5 : W < 1000 ? 3 : 4; if (cols === cols0) return; cols0 = cols;
    G.forEach(function (g) { if (!close || g.left > 0 || g.extra) shape(g, close ? g.items.filter(function (n) { return kept.has(n); }) : g.items); });
    var topics = G.filter(function (g) { return !g.extra && (!close || g.left > 0); }), extras = G.filter(function (g) { return g.extra; });
    if (close) { topics.sort(function (a, b) { return b.left - a.left; }); if (W < 600 && topics.length < 4) cols = 1; }
    var colW = [], rowD = [], z0 = 0, GAPX = close ? 90 : GAPW;
    topics.forEach(function (g, i) { var c = i % cols, r = Math.floor(i / cols); colW[c] = Math.max(colW[c] || 0, g.h[0] * 2); rowD[r] = Math.max(rowD[r] || 0, g.h[2] * 2); });
    var xAt = function (c) { var x = 0; for (var j = 0; j < c; j++) x += colW[j] + GAPX; return x + colW[c] / 2; }, zAt = function (r) { var z = 0; for (var j = 0; j < r; j++) z += rowD[j] + GAPX; return z + rowD[r] / 2; };
    var totW = colW.reduce(function (a, b) { return a + b + GAPX; }, -GAPX);
    topics.forEach(function (g, i) { var c = i % cols, r = Math.floor(i / cols); g.x = xAt(c) - totW / 2; g.z = zAt(r); });
    z0 = rowD.reduce(function (a, b) { return a + b + GAPX; }, 0) + 200;
    var ex = extras.reduce(function (a, g) { return a + g.h[0] * 2 + GAPX; }, -GAPX), x = -ex / 2;
    extras.forEach(function (g) { g.x = x + g.h[0]; g.z = z0 + g.h[2]; x += g.h[0] * 2 + GAPX; });
    G.forEach(function (g) {
      g.y = -g.h[1];   // sitting on the floor (y is down)
      if (close && !g.extra && !(g.left > 0)) return;
      var st = Math.ceil(g.list.length / g.deep);
      for (var s = 0; s < st; s++) {
        var c = s % g.cols, r = Math.floor(s / g.cols), cx = g.x - g.h[0] + PAD + c * CELL + CELL / 2, cz = g.z - g.h[2] + PAD + r * CELL + CELL / 2, yb = 0;
        g.list.slice(s * g.deep, s * g.deep + g.deep).forEach(function (n) { n.x = cx; n.z = cz; n.y = yb - n.h[1] - 4; yb -= n.h[1] * 2 + 10; });
      }
    });
    // the same middles as before, from z = 0
    var lo = Math.min.apply(null, topics.map(function (g) { return g.z - g.h[2]; })), hi = Math.max.apply(null, G.filter(vis).map(function (g) { return g.z + g.h[2]; }));
    var mid = (lo + hi) / 2; G.forEach(function (g) { g.z -= mid; g.items.forEach(function (n) { n.z -= mid; }); });
  }
  function vis(g) { return (!g.extra || show[g.extra]) && (!close || g.left > 0); }

  /* ---------- camera ---------- */
  function proj(x, y, z, c) {   // y is down on the screen, as in the notes map
    c = c || cam;
    var dx = x - c.tx, dy = y - c.ty, dz = z - c.tz, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    var x1 = dx * cy - dz * sy, z1 = dx * sy + dz * cy, y1 = dy * cp - z1 * sp, z2 = dy * sp + z1 * cp, d = z2 + c.dist;
    if (d < 30) return null;
    var s = FOCAL / d; return { x: W / 2 + x1 * s, y: H / 2 + y1 * s, s: s, d: d };
  }
  function axes() { var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); return { r: [cy, 0, -sy], u: [-sy * sp, cp, -cy * sp] }; }
  function fit(boxes, yaw, pitch, m) {   // a camera at this angle that shows every box whole, with m pixels to spare, filling the frame
    var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    boxes.forEach(function (b) { for (var i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], [b.x, b.y, b.z][i] - b.h[i]); hi[i] = Math.max(hi[i], [b.x, b.y, b.z][i] + b.h[i]); } });
    var c = { yaw: yaw, pitch: pitch, tx: (lo[0] + hi[0]) / 2, ty: (lo[1] + hi[1]) / 2, tz: (lo[2] + hi[2]) / 2, dist: 0 };
    var corners = []; boxes.forEach(function (b) { for (var k = 0; k < 8; k++) corners.push([b.x + (k & 1 ? b.h[0] : -b.h[0]), b.y + (k & 2 ? b.h[1] : -b.h[1]), b.z + (k & 4 ? b.h[2] : -b.h[2])]); });
    var ok = function (d) { c.dist = d; return corners.every(function (p) { var q = proj(p[0], p[1], p[2], c); return q && q.x >= m && q.x <= W - m && q.y >= m && q.y <= H - m; }); };
    for (var round = 0; round < 4; round++) {   // find the nearest distance that fits, then centre the picture, and again
      var a = 200, b = 60000; for (var i = 0; i < 40; i++) { var md = (a + b) / 2; if (ok(md)) b = md; else a = md; }
      c.dist = b; var sx = [1e9, -1e9], sy = [1e9, -1e9];
      corners.forEach(function (p) { var q = proj(p[0], p[1], p[2], c); if (!q) return; sx[0] = Math.min(sx[0], q.x); sx[1] = Math.max(sx[1], q.x); sy[0] = Math.min(sy[0], q.y); sy[1] = Math.max(sy[1], q.y); });
      var k = c.dist / FOCAL, ox = ((sx[0] + sx[1]) / 2 - W / 2) * k, oy = ((sy[0] + sy[1]) / 2 - H / 2) * k, cyw = Math.cos(yaw), syw = Math.sin(yaw), cpp = Math.cos(pitch), spp = Math.sin(pitch);
      c.tx += cyw * ox - syw * spp * oy; c.ty += cpp * oy; c.tz += -syw * ox - cyw * spp * oy;
    }
    c.dist = b; return c;
  }
  function live(g) { return vis(g) && (!kept || g.left > 0); }   // a topic with something left in it
  function whole() {   // every topic in view, or with a filter on, every topic with something left
    var tall = H > W * 1.2, some = G.filter(live); return fit(some.length ? some : G.filter(vis), tall ? 0.05 : 0.45, tall ? 1.2 : 0.78, W < 600 ? 10 : 24);
  }
  function keep(set) {   // the search and filters: cubes that don't fit go away, and each topic says how many are left
    kept = set || null; 
    G.forEach(function (g) { g.left = kept ? g.items.filter(function (n) { return kept.has(n) && (n.kind === "finding" || g.extra || !g.findings); }).length : 0; });
    var moved = again(), o = G.filter(function (g) { return g.open; })[0];
    if ((!calmQ.matches || moved) && !sel && !o) goal = whole(); else if (moved && !sel && o && vis(o)) goal = fit([o], cam.yaw, clamp(cam.pitch, .35, .7), W < 600 ? 10 : 30);   // with less motion asked for, the view stays where it is
    go();
  }
  function home(now) {
    G.forEach(function (g) { g.open = false; }); lend(null); sel = null;
    goal = whole();
    if (now) { Object.assign(cam, goal); goal = null; }
    tell(null); go();
  }
  function openGroup(g) {
    if (g.extra && !show[g.extra]) { show[g.extra] = true; cols0 = 0; place(); }
    G.forEach(function (o) { o.open = o === g; }); lend(null); sel = null;
    goal = fit([g], cam.yaw, clamp(cam.pitch, .35, .7), W < 600 ? 10 : 30); tell(g); go();
  }
  var lent = [];   // cubes brought over from switched-off boxes, with where they live
  function lend(n) {
    lent.forEach(function (o) { o.n.x = o.x; o.n.y = o.y; o.n.z = o.z; }); lent = [];
    if (!n || n.kind === "group") return;
    var away = n.links.map(function (e) { return other(e, n); }).filter(function (o) { return !vis(o.g) || close && !kept.has(o); });
    var a = axes(), r = 200 + away.length * 70;
    away.forEach(function (o, i) {
      lent.push({ n: o, x: o.x, y: o.y, z: o.z });
      var t = away.length === 1 ? 0 : (i / (away.length - 1) - .5) * 2.4, along = Math.sin(t) * r, up = n.y - n.h[1] - 190 - Math.cos(t) * 90 - (i % 2) * 70;
      o.x = n.x + a.r[0] * along; o.y = up; o.z = n.z + a.r[2] * along;
    });
  }
  function choose(n, fly) {
    if (n && n.kind === "group") { if (n.open) { sel = n; tell(n); go(); } else { lend(null); G.forEach(function (g) { g.open = false; }); sel = n; tell(n); go(); } return; }
    lend(n); sel = n; if (n && n.kind !== "group" && !n.g.open) G.forEach(function (o) { o.open = o === n.g; });
    if (n && fly) {   // move back until the chosen cube and every cube it links to are in view
      var boxes = [n].concat(n.links.map(function (e) { return other(e, n); }));
      goal = fit(boxes, cam.yaw, cam.pitch, W < 600 ? 34 : 60); goal.dist = Math.max(goal.dist, 420);
    }
    tell(n); go();
  }
  function tell(x) { if (window.GraphPanel) window.GraphPanel.show(x); }
  function go() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    if (goal) {
      var done = true;
      ["tx", "ty", "tz", "dist", "yaw", "pitch"].forEach(function (p) {
        if (goal[p] == null) return;
        if (calmQ.matches) { cam[p] = goal[p]; return; }   // less motion: go straight there
        var d = goal[p] - cam[p]; cam[p] += d * 0.14; if (Math.abs(d) > (p === "yaw" || p === "pitch" ? .002 : .5)) done = false;
      });
      if (done || calmQ.matches) { Object.keys(goal).forEach(function (p) { cam[p] = goal[p]; }); goal = null; }
    }
    draw();
    if (goal) raf = requestAnimationFrame(frame);
  }

  /* ---------- drawing ---------- */
  function corners(o) { var c = []; for (var i = 0; i < 8; i++) { var q = proj(o.x + (i & 1 ? o.h[0] : -o.h[0]), o.y + (i & 2 ? o.h[1] : -o.h[1]), o.z + (i & 4 ? o.h[2] : -o.h[2])); if (!q) return null; c.push(q); } return c; }
  var F6 = [[0, 1, 3, 2, 0, 0, -1, 0], [4, 5, 7, 6, 0, 0, 1, 0], [0, 1, 5, 4, 0, -1, 0, .14], [2, 3, 7, 6, 0, 1, 0, -.2], [0, 2, 6, 4, -1, 0, 0, -.08], [1, 3, 7, 5, 1, 0, 0, -.08]];   // corners, outward direction, light
  function faces(o, mid, front) {   // the sides of a box nearer the camera than its middle (front) or further (!front), far first
    return F6.map(function (f) { var q = proj(o.x + f[4] * o.h[0], o.y + f[5] * o.h[1], o.z + f[6] * o.h[2]); return { f: f, d: q ? q.d : 1e9 }; })
      .filter(function (s) { return front ? s.d < mid.d : s.d >= mid.d; }).sort(function (a, b) { return b.d - a.d; });
  }
  function path(c, f) { ctx.beginPath(); ctx.moveTo(c[f[0]].x, c[f[0]].y); for (var j = 1; j < 4; j++) ctx.lineTo(c[f[j]].x, c[f[j]].y); ctx.closePath(); }
  function cube(n, alpha, ghost) {   // a solid cube: only the sides facing the camera, filled all the way
    var k = n.look || KIND[n.kind], c = corners(n); if (!c) return null;
    var fill = C[k.c] || C.plain, chosen = n === sel;
    if (k.hollow) ctx.setLineDash(k.dots ? [2, 4] : k.longDash ? [10, 3] : [5, 4]);
    faces(n, n.P, true).forEach(function (o) {
      var f = o.f; path(c, f);
      if (!ghost) {
        ctx.globalAlpha = alpha; ctx.fillStyle = C.night; ctx.fill();
        ctx.globalAlpha = (k.hollow ? .14 : .92) * alpha; ctx.fillStyle = fill; ctx.fill();
        if (f[7] && !k.hollow) { ctx.globalAlpha = Math.abs(f[7]) * 2 * alpha; ctx.fillStyle = f[7] > 0 ? "#ffffff" : "#000000"; ctx.fill(); }
      }
      ctx.globalAlpha = ghost ? .07 : alpha; ctx.strokeStyle = chosen ? C.ink : k.hollow || ghost ? fill : C.night; ctx.lineWidth = chosen ? 2.5 : 1; ctx.stroke();
    });
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    return c;
  }
  function glass(g, front, fade) {
    fade = fade || 1;   // a topic's glass box: the far sides first (before what is inside), the near sides after
    var c = corners(g); if (!c) return null;
    faces(g, g.P, front).forEach(function (o) {
      path(c, o.f);
      ctx.globalAlpha = (g.open ? .03 : front ? .16 : .1) * fade; ctx.fillStyle = g === sel || g === hov ? C.cyan : C["dim-on"]; ctx.fill();
      if (o.f[7] > 0 && !g.open) { ctx.globalAlpha = .06 * fade; ctx.fillStyle = "#ffffff"; ctx.fill(); }
      ctx.globalAlpha = (g.open ? .45 : .7) * fade; ctx.strokeStyle = g === hov || g === sel ? C.cyan : C["dim-on"]; ctx.lineWidth = g === sel ? 3 : g === hov ? 2 : 1.2; if (!live(g)) ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
    });
    ctx.globalAlpha = 1; return c;
  }
  function linkStyle(e, on) {
    var L = LINK[e.rel]; ctx.strokeStyle = C[L.c] || C.dim; ctx.setLineDash(L.dash); ctx.lineWidth = (L.w || WIDTH[clamp(e.w, 0, 3)]) * (on ? 1.3 : 1);
    ctx.globalAlpha = on ? .95 : .45;
  }
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
    var shown = G.filter(vis), open = G.filter(function (g) { return g.open; });
    shown.forEach(function (g) { g.P = proj(g.x, g.y, g.z); });
    var near = new Set(), cubes = new Set();
    open.forEach(function (g) { g.items.forEach(function (n) { if (!kept || kept.has(n)) cubes.add(n); }); });
    if (kept) kept.forEach(function (n) { if (n.kind !== "group" && vis(n.g)) cubes.add(n); });   // what fits the filters shows even in a closed box
    if (sel && sel.kind !== "group") { cubes.add(sel); sel.links.forEach(function (e) { var o = other(e, sel); near.add(o); cubes.add(o); }); }   // so do the chosen cube's links
    if (light) light.nodes.forEach(function (n) { cubes.add(n); });   // lit cubes show wherever they are
    cubes = Array.from(cubes); drawn = cubes;
    var out = function (n) { return kept && !kept.has(n); };   // only here because the chosen cube or a chain links to it
    var focusSet = null;
    if (sel && sel.kind !== "group") { focusSet = new Set(near); focusSet.add(sel); }
    if (light) { focusSet = focusSet || new Set(); light.nodes.forEach(function (n) { focusSet.add(n); }); }
    cubes.forEach(function (n) { n.P = proj(n.x, n.y, n.z); });
    hits = []; var labels = [], boxNames = [];
    // 1. far sides of the boxes
    shown.forEach(function (g) { if (g.P) glass(g, false, open.length && !g.open || !live(g) ? .35 : 1); });
    // 2. links: between topics at the start; the chosen cube's links when one is chosen; the findings' own links inside an open box
    var focus = sel && sel.kind === "group" ? sel : hov && hov.kind === "group" ? hov : null;   // lines only for the topic pointed at or chosen, unless all are asked for
    var lines = open.length ? [] : TL.filter(function (t) { return allLinks || t.a === focus || t.b === focus; });
    TL.forEach(function (t) { t.mid = null; });
    lines.forEach(function (t) {   // an arc from the top of one box to the top of the other, as thick as the findings they share
      var q = arc(t); if (!q) return; t.mid = q.mid;
      ctx.strokeStyle = C["dim-on"]; ctx.globalAlpha = .75; ctx.lineWidth = clamp(1 + t.n * .5, 1.5, 9); ctx.beginPath(); ctx.moveTo(q.a.x, q.a.y); ctx.quadraticCurveTo(q.c.x, q.c.y, q.b.x, q.b.y); ctx.stroke();
    });
    var drawLinks = E.filter(function (e) {
      if (light && light.edges.indexOf(e) >= 0) return true;
      if (sel && sel.kind !== "group") return e.a === sel || e.b === sel;
      return !light && !LINK[e.rel].quiet && e.a.g.open && e.b.g.open;
    });
    drawLinks.forEach(function (e) { var a = e.a.P, b = e.b.P; if (!a || !b) return; linkStyle(e, !!sel || !!light); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); });
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    // 3. cubes and closed boxes, far to near
    var items = cubes.filter(function (n) { return n.P; }).concat(shown.filter(function (g) { return g.P && !g.open; }));
    items.sort(function (a, b) { return b.P.d - a.P.d; });
    var selD = sel && sel.P ? sel.P.d : 0;
    items.forEach(function (n) {
      if (n.kind === "group") {
        var c = glass(n, true, open.length || !live(n) ? .35 : 1); if (!c) return;
        if (!open.length) boxNames.push({ g: n, b: bbox(c) });
        hits.push({ o: n, box: bbox(c), d: n.P.d + 1e5 });   // a closed box is picked only where no cube is
        return;
      }
      var related = !focusSet || focusSet.has(n), inFront = sel && sel.kind !== "group" && !related && n.P.d < selD - 60;
      var alpha = !related ? .1 : out(n) && n !== sel ? .35 : 1, c = cube(n, alpha, inFront);   // a cube between the camera and the chosen one is drawn as an outline, so it can't hide it
      if (!c) return; hits.push({ o: n, box: bbox(c), d: n.P.d });
      if (inFront) return;
      if (n !== sel && related && (n === hov || near.has(n) || (light && light.nodes.has(n)) || !focusSet && (!close || cubes.length < 13 || open.length))) labels.push(n);
    });
    // Names and link words never cover each other: each one is placed at the nearest free spot, moving up or down a
    // little, and left off when there is none (the lists and the panel name everything). The chosen cube's title is
    // placed first, so nothing covers it.
    var taken = [];
    var free = function (x, y, w, h) { return !taken.some(function (t) { return Math.abs(t.x - x) < (t.w + w) / 2 + 4 && Math.abs(t.y - y) < (t.h + h) / 2 + 3; }); };
    var spot = function (x, y, w, h, must) {
      var offs = [[0, 0], [0, -26], [0, 26], [0, -52], [0, 52], [-.5, 0], [.5, 0], [-.5, -26], [.5, -26], [-.5, 26], [.5, 26], [0, -78], [0, 78], [0, -104], [0, 104]];
      for (var i = 0; i < offs.length; i++) {
        var xx = clamp(x + offs[i][0] * w, w / 2 + 4, W - w / 2 - 4), yy = y + offs[i][1];
        if (yy < h / 2 + 2 || yy > H - h / 2 - 2) continue; if (free(xx, yy, w, h)) return { x: xx, y: yy };
      }
      x = clamp(x, w / 2 + 4, W - w / 2 - 4);
      return must ? { x: x, y: clamp(y, h / 2 + 2, H - h / 2 - 2) } : null;
    };
    var size = function (t, fs) { ctx.font = "700 " + fs + "px " + FAM; return Math.min(ctx.measureText(t.length > 40 ? t.slice(0, 38) + "…" : t).width, 272) + 16; };
    // 4. near sides of the open boxes, and their names above them
    open.forEach(function (g) { if (g.P) { glass(g, true); var c = corners(g); if (c) { var top = Math.min.apply(null, c.map(function (q) { return q.y; })); taken.push(tag(g.label, g.P.x, top - 16, 15, true)); } } });
    var chosen = sel && sel.kind !== "group" && sel.P;
    if (chosen) taken.push(title(sel));   // the chosen cube's whole title, beside it
    // 5. how many findings each pair of topics shares, written on the link
    lines.forEach(function (t) { if (t.mid) { var w = size(String(t.n), 12) + 6, at = spot(t.mid.x, t.mid.y, w, 20, false); if (at) { pill(String(t.n), at.x, at.y, null); taken.push({ x: at.x, y: at.y, w: w, h: 20 }); } } });
    // topic names: the chosen one and the biggest first; a name that would lie on another is left off (the list carries it)
    boxNames.sort(function (a, b) { return (b.g === sel) - (a.g === sel) || (kept ? b.g.left - a.g.left : 0) || (b.g.findings || 0) - (a.g.findings || 0); }).forEach(function (o) {
      var args = [o.g.label, (o.b.x0 + o.b.x1) / 2, close ? o.b.y0 - 6 : (o.b.y0 + o.b.y1) / 2, W < 600 ? 15 : 16, false, Math.max(close ? 170 : 90, (o.b.x1 - o.b.x0) * .9), count(o.g), o.g === sel, !live(o.g)];
      var r = tag.apply(null, args.concat([true]));   // measured first
      if (o.g === sel || o.g === hov || free(r.x, r.y, r.w, r.h)) taken.push(tag.apply(null, args));
    });
    // cube names: the chosen cube's links, a lit chain and the pointed-at cube first; then as many as fit, nearest first
    labels.sort(function (a, b) { return (near.has(b) || b === hov ? 1 : 0) - (near.has(a) || a === hov ? 1 : 0) || a.P.d - b.P.d; }).forEach(function (n) {
      var b = bbox(corners(n)); if (!b) return; var must = n === hov;   // a lit chain's names are listed in full under the cubes, so they too give way when there is no room
      var name = (out(n) ? "Not in your filters: " : "") + n.label, w = size(name, 14), at = spot((b.x0 + b.x1) / 2, clamp(b.y0 - 14, 16, H - 16), w, 25, must);
      if (at) taken.push(tag(name, at.x, at.y, 14));
    });
    if (light && light.pills) light.edges.forEach(function (e) { if (e.a.P && e.b.P) linkWords(e, e.a.P, e.b.P, false); });
    if (chosen) sel.links.forEach(function (e) { var o = other(e, sel); if (o.P) linkWords(e, sel.P, o.P, false); });
    names = taken;
    // a link's words go at the first free spot along its line, else nearby, else are left off
    function linkWords(e, a, b, must) {
      var model = function (n) { return n.kind === "finding" && n.links.some(function (l) { return l.rel === "studied-in" && l.a === n && l.b.m.participant === "AI model"; }); };
      var text = LINK[e.rel].say + (e.md.strength ? ", " + e.md.strength : "") + (["supports", "goes-against", "fails-to-repeat", "narrows"].indexOf(e.rel) >= 0 && model(e.a) !== model(e.b) ? ", model vs people" : ""), w = size(text, 12) - 2;
      var spots = [.5, .6, .4, .7, .3, .8].map(function (f) { return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; });
      var at = spots.filter(function (q) { return q.x > w / 2 + 2 && q.x < W - w / 2 - 2 && q.y > 12 && q.y < H - 12 && free(q.x, q.y, w, 20); })[0] || spot(spots[0].x, spots[0].y, w, 20, must);
      if (!at) return;
      pill(text, at.x, at.y, e); taken.push({ x: at.x, y: at.y, w: w, h: 20 });
    }
  }
  function arc(t) {
    var A = t.a, B = t.b, ya = A.y - A.h[1], yb = B.y - B.h[1], d = Math.hypot(A.x - B.x, A.z - B.z);
    var a = proj(A.x, ya, A.z), b = proj(B.x, yb, B.z), c = proj((A.x + B.x) / 2, Math.min(ya, yb) - Math.min(d * .2, 500), (A.z + B.z) / 2); if (!a || !b || !c) return null;
    return { a: a, b: b, c: c, mid: { x: .25 * a.x + .5 * c.x + .25 * b.x, y: .25 * a.y + .5 * c.y + .25 * b.y } };
  }
  function bbox(c) { if (!c) return null; var b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; c.forEach(function (q) { b.x0 = Math.min(b.x0, q.x); b.x1 = Math.max(b.x1, q.x); b.y0 = Math.min(b.y0, q.y); b.y1 = Math.max(b.y1, q.y); }); return b; }
  function wrapText(t, max) { var rows = [""]; t.split(/\s+/).forEach(function (w) { var cur = rows[rows.length - 1], s = cur ? cur + " " + w : w; if (ctx.measureText(s).width <= max || !cur) rows[rows.length - 1] = s; else rows.push(w); }); return rows; }
  function count(g) {
    if (kept) { var all = g.findings || g.items.length; return g.left ? g.left + " of " + all + (g.findings ? " findings" : "") : "none of " + all; }
    if (g.extra) return g.items.length + " " + g.label.toLowerCase();
    if (!g.findings) return g.items.length + (g.items[0] && g.items[0].kind === "feature" ? " features" : " boxes");
    return g.findings + (g.findings === 1 ? " finding" : " findings");
  }
  function tag(t, x, y, fs, big, maxw, sub, on, faint, dry) {   // dry: only measure it   // a flat, upright name label; with maxw, wrapped to that width; sub: a smaller line under it
    ctx.font = "700 " + fs + "px " + FAM; if (!big && !maxw && t.length > 40) t = t.slice(0, 38) + "…";
    var rows = maxw ? wrapText(t, maxw - 14) : [t], lh = fs + 3, sh = sub ? 17 : 0;
    var w = Math.max.apply(null, rows.map(function (r) { return ctx.measureText(r).width; }).concat(sub ? [(ctx.font = "600 13px " + FAM, ctx.measureText(sub).width)] : [])) + 16, hh = rows.length * lh + 8 + sh;
    x = clamp(x, w / 2 + 4, W - w / 2 - 4); y = clamp(y, hh / 2 + 2, H - hh / 2 - 2);
    if (dry) return { x: x, y: y, w: w, h: hh };
    ctx.globalAlpha = .95; rr(x - w / 2, y - hh / 2, w, hh, 6); ctx.fillStyle = C.panel; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = on ? C.cyan : C.line; ctx.lineWidth = on ? 2.5 : 1; if (faint) ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = faint ? C["dim-on"] : C.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 " + fs + "px " + FAM; var top = y - hh / 2 + 4 + lh / 2;
    rows.forEach(function (r, i) { ctx.fillText(r, x, top + i * lh); });
    if (sub) { ctx.font = "600 13px " + FAM; ctx.fillStyle = C["dim-on"]; ctx.fillText(sub, x, top + rows.length * lh - 1); }
    ctx.textAlign = "left";
    return { x: x, y: y, w: w, h: hh };
  }
  function title(n) {   // a panel beside the chosen cube with its whole title and what it is
    var b = bbox(corners(n)); if (!b) return { x: -1e4, y: -1e4, w: 0, h: 0 };
    ctx.font = "700 14px " + FAM; var maxw = Math.min(260, W * .5), rows = wrapText(n.label, maxw), sub = (n.look || KIND[n.kind]).word + (n.g && !n.g.extra ? " · " + n.g.label : "");
    var w = Math.max.apply(null, rows.map(function (r) { return ctx.measureText(r).width; }).concat([(ctx.font = "600 12px " + FAM, ctx.measureText(sub).width)])) + 20, hh = rows.length * 18 + 30;
    var x = b.x1 + 12; if (x + w > W - 6) x = b.x0 - 12 - w; if (x < 6) x = clamp((b.x0 + b.x1) / 2 - w / 2, 6, W - w - 6);
    var y = clamp((b.y0 + b.y1) / 2 - hh / 2, 6, H - hh - 6); if (x === clamp((b.x0 + b.x1) / 2 - w / 2, 6, W - w - 6)) y = b.y1 + 10 + hh < H ? b.y1 + 10 : Math.max(6, b.y0 - 10 - hh);
    ctx.globalAlpha = .96; rr(x, y, w, hh, 8); ctx.fillStyle = C.panel; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C.cyan; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = C.ink; ctx.textBaseline = "middle"; ctx.font = "700 14px " + FAM; rows.forEach(function (r, i) { ctx.fillText(r, x + 10, y + 14 + i * 18); });
    ctx.font = "600 12px " + FAM; ctx.fillStyle = C["dim-on"]; ctx.fillText(sub, x + 10, y + hh - 12);
    return { x: x + w / 2, y: y + hh / 2, w: w, h: hh };
  }
  function pill(text, x, y, e) {
    ctx.font = "700 12px " + FAM; var w = ctx.measureText(text).width + 14, L = e ? LINK[e.rel] : null;
    ctx.globalAlpha = 1; ctx.fillStyle = C.panel; rr(x - w / 2, y - 10, w, 20, 10); ctx.fill();
    ctx.strokeStyle = L ? C[L.c] || C.dim : C["dim-on"]; ctx.lineWidth = 1; ctx.setLineDash(L && L.dash.length ? [4, 3] : []); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y + 1); ctx.textAlign = "left";
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  /* ---------- choosing and moving ---------- */
  function pickAt(x, y) {
    var best = null, bd = 1e12;
    hits.forEach(function (h) { var b = h.box; if (b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && h.d < bd) { best = h.o; bd = h.d; } });
    return best;
  }
  function tap(o) {
    if (!o) { if (sel) choose(null); return; }
    if (o.kind === "group") { if (sel === o || G.some(function (g) { return g.open; })) openGroup(o); else { lend(null); sel = o; tell(o); go(); } }
    else choose(o, true);
  }
  function pos(ev) { var r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
  cv.addEventListener("pointerdown", function (ev) {
    var p = pos(ev); ptrs[ev.pointerId] = p; cv.setPointerCapture(ev.pointerId); goal = null;
    var ids = Object.keys(ptrs);
    if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: cam.dist }; drag = null; }
    else drag = { x: p.x, y: p.y, moved: 0, pan: ev.shiftKey || ev.button === 2 };
  });
  cv.addEventListener("pointermove", function (ev) {
    var p = pos(ev);
    if (!ptrs[ev.pointerId]) { if (ev.pointerType === "mouse") { var h = pickAt(p.x, p.y); cv.style.cursor = h ? "pointer" : "grab"; if (h !== hov) { hov = h; draw(); } } return; }
    ptrs[ev.pointerId] = p;
    if (pinch) { var ids = Object.keys(ptrs); if (ids.length < 2) return; var a = ptrs[ids[0]], b = ptrs[ids[1]];
      cam.dist = clamp(pinch.dist * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 150, 60000); draw(); return; }
    if (!drag) return;
    var dx = p.x - drag.x, dy = p.y - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = p.x; drag.y = p.y;
    if (drag.pan) panBy(dx, dy); else { cam.yaw -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.006, -0.2, 1.45); }
    draw();
  });
  function panBy(dx, dy) { var a = axes(), k = cam.dist / FOCAL; ["tx", "ty", "tz"].forEach(function (c, i) { cam[c] -= (a.r[i] * dx + a.u[i] * dy) * k; }); }
  cv.addEventListener("pointerup", function (ev) {
    var p = pos(ev), d = drag; delete ptrs[ev.pointerId]; if (Object.keys(ptrs).length < 2) pinch = null;
    if (d && d.moved < 8) tap(pickAt(p.x, p.y));
    drag = null;
  });
  cv.addEventListener("pointercancel", function (ev) { delete ptrs[ev.pointerId]; drag = null; pinch = null; });
  // The keyboard: the arrows move from box to box (topics, or the cubes of an open topic, in stack order), Enter opens a
  // topic, Shift and the arrows turn the view, + and - come closer or go back. Escape is handled by the page.
  cv.addEventListener("keydown", function (ev) {
    var k = ev.key, open = G.filter(function (g) { return g.open; })[0];
    if (/^Arrow/.test(k) && ev.shiftKey) {
      goal = null; if (k === "ArrowLeft") cam.yaw += .15; if (k === "ArrowRight") cam.yaw -= .15;
      if (k === "ArrowUp") cam.pitch = clamp(cam.pitch - .12, -0.2, 1.45); if (k === "ArrowDown") cam.pitch = clamp(cam.pitch + .12, -0.2, 1.45);
      ev.preventDefault(); draw(); return;
    }
    if (/^Arrow/.test(k)) {
      var list = (open ? open.items : G.filter(vis)).filter(function (n) { return !kept || (open ? kept.has(n) : n.left > 0); }), at = list.indexOf(sel), step = k === "ArrowRight" || k === "ArrowDown" ? 1 : -1;
      var next = list[at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length];
      if (next) { if (next.kind === "group") choose(next); else choose(next, true); }
      ev.preventDefault(); return;
    }
    if (k === "Enter" && sel && sel.kind === "group" && !sel.open) { openGroup(sel); ev.preventDefault(); return; }
    if (k === "+" || k === "=" || k === "-" || k === "_") { goal = null; cam.dist = clamp(cam.dist * (k === "-" || k === "_" ? 1.25 : .8), 150, 60000); ev.preventDefault(); draw(); }
  });
  cv.addEventListener("focus", function () { draw(); });
  cv.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
  cv.addEventListener("wheel", function (ev) {   // zoom towards the point under the pointer
    ev.preventDefault(); goal = null;
    var p = pos(ev), f = Math.exp(ev.deltaY * 0.0012), k = cam.dist / FOCAL, before = cam.dist;
    cam.dist = clamp(cam.dist * f, 150, 60000);
    var a = axes(), shift = (1 - cam.dist / before) * k, ox = (p.x - W / 2) * shift, oy = (p.y - H / 2) * shift;
    ["tx", "ty", "tz"].forEach(function (c, i) { cam[c] += a.r[i] * ox + a.u[i] * oy; });
    draw();
  }, { passive: false });

  function room() { var box = $("vbody"), s = box && getComputedStyle(box).overflowY; return s === "auto" ? box.clientHeight : box && getComputedStyle($("vpane")).overflowY === "auto" ? $("vpane").clientHeight * .75 : 0; }   // the height of the pane the cubes stand in, when it scrolls on its own
  function size() {
    var w0 = W; roomH = room(); W = Math.max(240, wrap.clientWidth); H = roomH ? Math.max(280, roomH - 60) : Math.round(W < 600 ? Math.max(420, Math.min(innerHeight * 0.72, W * 1.3)) : Math.max(480, Math.min(innerHeight * 0.78, 860)));
    DPR = window.devicePixelRatio || 1; FOCAL = Math.min(W, H) * 1.1;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + "px"; cv.style.height = H + "px";
    var c0 = cols0, was = close; if (N.length && setClose() !== was) cols0 = 0; place(); if (was !== close) c0 = -1; if (c0 && c0 !== cols0 && !sel && !G.some(function (g) { return g.open; })) home(true);
    else if ((sel || G.some(function (g) { return g.open; })) && Math.abs(w0 - W) > 100) {   // the details opened or closed beside the cubes: what is chosen is brought back into view
      var o = G.filter(function (g) { return g.open; })[0];
      if (sel && sel.kind !== "group") { goal = fit([sel].concat(sel.links.map(function (e) { return other(e, sel); })), cam.yaw, cam.pitch, W < 600 ? 34 : 60); goal.dist = Math.max(goal.dist, 420); } else goal = o ? fit([o], cam.yaw, clamp(cam.pitch, .35, .7), W < 600 ? 10 : 30) : whole();
      draw(); go();
    } else { if (!sel && !goal && !G.some(function (g) { return g.open; }) && (w0 !== W || !calmQ.matches)) Object.assign(cam, whole()); draw(); }   // a pane made wider or narrower: all the topics still fit
  }
  function setShow(kind, on) {
    lend(null); sel = null; show[kind] = on; cols0 = 0; place();
    if (!G.some(function (g) { return g.open; }) && !sel) home(); else draw();
  }
  function setLight(l, fly) {   // light up a set of cubes (and links): l = { nodes: Set, edges: [], must, pills } or null
    light = l && l.nodes.size ? l : null; again();
    if (light && fly) { goal = fit(Array.from(light.nodes), cam.yaw, cam.pitch, W < 600 ? 30 : 60); goal.dist = Math.max(goal.dist, 420); }
    go();
  }
  window.Graph3D = { isReady: function () { return isReady; }, plain: function () { return PLAIN; }, names: function () { return names; }, boxes: function () { return drawn.filter(function (n) { return n.P; }).map(function (n) { var b = bbox(corners(n)); return b ? b.x1 - b.x0 : 0; }); }, showing: function () { return G.filter(vis).map(function (g) { return g.label; }); }, light: setLight, keep: keep, drawn: function () { return drawn.filter(function (n) { return n.kind === "finding" && (!kept || kept.has(n)); }).map(function (n) { return n.id; }); }, left: function () { return kept ? G.filter(function (g) { return !g.extra; }).map(function (g) { return [g.label, count(g)]; }) : null; }, meta: function () { return META; }, minLink: function () { return TL.min; }, allLinks: function (on) { allLinks = on; draw(); }, chosen: function () { return sel; }, openTopic: function () { return G.filter(function (g) { return g.open; })[0] || null; }, shown: function (k) { return show[k]; }, choose: choose, home: home, open: function (label) { if (gBy[label]) openGroup(gBy[label]); }, show: setShow,
    byId: function (id) { return by[id]; }, nodes: function () { return N; }, edges: function () { return E; }, groups: function () { return G; }, LINK: LINK, KIND: KIND };

  var src = (new URLSearchParams(location.search).get("data") || cv.dataset.src || "graph.json");
  if (!/^[\w.-]+\.json$/.test(src)) src = "graph.json";   // only a file beside this page
  // The questions and plain words come in with the data. Without them the page still works: it only has no questions.
  var words = fetch("plain.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  Promise.all([fetch(src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), words]).then(function (both) {
    var data = both[0]; PLAIN = both[1];
    colours(); load(data); size(); home(true);
    var topics = G.filter(function (g) { return !g.extra; }).length;
    var findings = N.filter(function (n) { return n.kind === "finding"; }).length, papers = N.filter(function (n) { return n.kind === "paper" && n.m.read !== "none"; }).length;   // in words a visitor knows: findings and papers we read
    $("count").textContent = findings + " findings from " + papers + " papers, in " + topics + " topics" + (data.graph && data.graph.metadata && data.graph.metadata.fake ? " (made-up data)" : "") + ".";
    isReady = true; document.body.classList.add("ready"); document.dispatchEvent(new CustomEvent("graphready"));
  }).catch(function (err) { $("count").textContent = $("found").textContent = "The graph could not be loaded (" + err.message + ")."; var gg = $("gapgrid"); if (gg) gg.textContent = "The data could not be loaded, so there is no grid. This says nothing about the research."; });
  document.querySelectorAll("[data-show]").forEach(function (b) {
    b.addEventListener("click", function () { var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); setShow(b.dataset.show, on); });
  });
  var watch = window.ResizeObserver && new ResizeObserver(function () { if (N.length && wrap.clientWidth > 0 && (Math.abs(wrap.clientWidth - W) > 1 || Math.abs(room() - roomH) > 1)) size(); });
  if (watch) { watch.observe(wrap); if ($("vbody")) watch.observe($("vbody")); }
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", function () { setTimeout(function () { colours(); draw(); }, 0); });
})();
