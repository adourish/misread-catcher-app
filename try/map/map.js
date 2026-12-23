/* The research map: what people struggle with, the studies, and what we built or left out.
   Reads research-map.json (JSON Graph Format v2, notes-graph/1 profile, the same file opens in the notes app).
   Plain canvas, no libraries, nothing sent anywhere. The camera ideas (yaw, pitch, distance, one projection)
   follow the notes app's 3D graph view. */
(function () {
  "use strict";
  var LAYERS = ["problem", "study", "feature"];
  var HEADS = ["What can go wrong", "Studies", "What we built or left out"];
  var TYPE = {
    problem: { c: "magenta", ink: "magenta-ink", shape: "diamond" },
    study: { c: "yellow", ink: "yellow-ink", shape: "circle" },
    feature: { c: "cyan", ink: "cyan-ink", shape: "square" }
  };
  var EVID = { strong: "Strong", some: "Some", weak: "Weak", none: "None: an idea or argument, not tested" };
  var WIDTH = { 3: 4, 2: 2.5, 1: 1.3, 0: 1.2 };
  var $ = function (id) { return document.getElementById(id); };
  var wrapEl = $("mapwrap"), cv = $("map"), g = cv.getContext("2d"), detail = $("detail"), listEl = $("list");
  var calmQ = matchMedia("(prefers-reduced-motion: reduce)"), darkQ = matchMedia("(prefers-color-scheme: light)");
  var N = [], E = [], by = {}, layer = [[], [], []], C = {}, FAM = "sans-serif";
  var mode = "flat", sel = null, hov = null, W = 0, H = 0, drawn = [];
  var HOME = { yaw: -0.3, pitch: 0.2, dist: 1700, ox: 0, oy: 0 }, cam = { yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist, ox: 0, oy: 0 };
  var spin = false, raf = 0, ptrs = {}, drag = null, pinch = null;

  function colours() {
    var s = getComputedStyle(document.documentElement);
    ["cyan", "yellow", "magenta", "cyan-ink", "yellow-ink", "magenta-ink", "ink", "dim", "dim-on", "panel", "night", "line"].forEach(function (k) {
      C[k] = s.getPropertyValue("--" + k).trim() || "#888";
    });
    FAM = getComputedStyle(document.body).fontFamily || "sans-serif";
  }
  function font(px, bold) { return (bold ? "700 " : "400 ") + px + "px " + FAM; }
  function lines(text, maxW, f) {
    g.font = f; var out = [], cur = "";
    text.split(/\s+/).forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (g.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = w; }
    });
    if (cur) out.push(cur);
    return out;
  }
  function tagOf(n) {
    var m = n.m;
    if (m.type === "problem") return "Problem";
    if (m.type === "study") return /^in full/i.test(m.read || "") ? "Study" : "Part read";
    return m.status === "left out" ? "Left out" : m.status === "planned" ? "Planned" : "Built";
  }
  function relWord(e) { return e.rel === "goes-against" ? "goes against" : "supports"; }
  function avg(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }

  /* ---------- data ---------- */
  function load(data) {
    var gr = data.graph || (data.graphs || [])[0];
    Object.keys(gr.nodes).forEach(function (id, i) {
      var n = { id: id, label: gr.nodes[id].label || id, m: gr.nodes[id].metadata || {}, i: i, links: [] };
      n.layer = Math.max(0, LAYERS.indexOf(n.m.type)); by[id] = n; N.push(n); layer[n.layer].push(n);
    });
    gr.edges.forEach(function (e) {
      var a = by[e.source], b = by[e.target]; if (!a || !b) return;
      var md = e.metadata || {}, x = { a: a, b: b, rel: e.relation || "supports", strength: md.strength || "some", w: md.weight == null ? 2 : md.weight, note: md.note || "" };
      x.twin = E.filter(function (o) { return o.a === a && o.b === b; }).length; E.push(x); a.links.push(x); b.links.push(x);
    });
    order();
  }
  function other(e, n) { return e.a === n ? e.b : e.a; }
  function order() {   // studies sorted by what they connect to, so lines cross less
    var rank = {};
    layer[0].forEach(function (n, i) { rank[n.id] = i; });
    layer[2].forEach(function (n, i) { var a = (n.m.aims || []).filter(function (id) { return id in rank; }); rank[n.id] = a.length ? avg(a.map(function (id) { return rank[id]; })) : 6 + i; });
    layer[1].forEach(function (n) { var r = n.links.map(function (e) { return rank[other(e, n).id]; }); n.rank = r.length ? avg(r) : 99; });
    layer[1].sort(function (a, b) { return a.rank - b.rank || a.i - b.i; });
  }

  /* ---------- flat ---------- */
  function subOf(n) {   // the small line under a study's finding: who and when, and if only part was read
    if (n.m.type !== "study") return "";
    return (n.m.name || "") + (/^(in full|our own)/i.test(n.m.read || "") ? "" : ", part read");
  }
  function measure(n, w, fs, p, compact) {   // sets the box's lines and gives its height
    var lh = Math.round(fs * 1.3), st = n.m.type === "study", inline = st || compact;
    n.lines = lines(n.label, w - 2 * p - 2 - (inline ? 13 : 0), font(fs, true));
    if (compact && n.lines.length > 2) { n.lines = n.lines.slice(0, 2); n.lines[1] = n.lines[1].replace(/\s*\S*$/, "") + "…"; }
    n.sub = st && !compact ? lines(subOf(n), w - 2 * p - 2, font(12, false)) : [];
    n.compact = !!compact;
    return Math.round(p + (inline ? 0 : 12 * 1.3 + 3) + n.lines.length * lh + (n.sub.length ? 3 + n.sub.length * 16 : 0) + p);
  }
  function layoutFlat() {
    var small = W < 600, side = small ? 10 : 18, gap = small ? 16 : Math.min(110, W * 0.09), cw = (W - 2 * side - 2 * gap) / 3;
    var fs = small ? 12 : 14, p = small ? 6 : 9, hs = small ? 13 : 15, hl = 0;
    HEADS.forEach(function (h) { hl = Math.max(hl, lines(h, cw, font(hs, true)).length); });
    var top = 10 + hl * Math.round(hs * 1.3) + 12;
    N.forEach(function (n) { n.w = cw; n.h = measure(n, cw, fs, p, false); n.x = side + n.layer * (cw + gap); });
    var y = top;
    layer[1].forEach(function (n) { n.y = y; y += n.h + 10; });
    place(layer[0], top); place(layer[2], top);
    H = Math.ceil(Math.max.apply(null, N.map(function (n) { return n.y + n.h; })) + 16);
    layoutFlat.v = { small: small, gap: gap, cw: cw, side: side, fs: fs, p: p, hs: hs, top: top };
  }
  function place(arr, top) {
    arr.forEach(function (n) {
      var nb = n.links.map(function (e) { return other(e, n); }).filter(function (m) { return m.layer === 1; });
      if (!nb.length) nb = (n.m.aims || []).map(function (id) { return by[id]; }).filter(Boolean);
      n.t = nb.length ? avg(nb.map(function (m) { return m.y + m.h / 2; })) - n.h / 2 : 1e6 + n.i;
    });
    arr.sort(function (a, b) { return a.t - b.t || a.i - b.i; });
    // Each box as near its target as it can be without overlapping: overlapping boxes join into one block, which sits
    // where its boxes want it on average (never above the top).
    var blocks = [];
    arr.forEach(function (n) {
      var b = { items: [n], want: n.t, h: n.h };
      blocks.push(b);
      while (blocks.length > 1) {
        var p = blocks[blocks.length - 2], q = blocks[blocks.length - 1];
        if (Math.max(top, p.want) + p.h + 10 <= Math.max(top, q.want)) break;
        var off = p.h + 10, sum = p.want * p.items.length + q.items.reduce(function (s, m, i) { return s + m.t - off - offsetIn(q, i); }, 0);
        blocks.pop(); p.items = p.items.concat(q.items); p.h += 10 + q.h; p.want = sum / p.items.length;
      }
    });
    var y = top;
    blocks.forEach(function (b) {
      var by0 = Math.max(y, b.want);
      b.items.forEach(function (n) { n.y = by0; by0 += n.h + 10; });
      y = by0;
    });
  }
  function offsetIn(b, i) { var o = 0; for (var k = 0; k < i; k++) o += b.items[k].h + 10; return o; }
  function edgeStyle(e, alpha) {
    g.globalAlpha = alpha;
    g.strokeStyle = e.rel === "goes-against" ? C.magenta : C.cyan;
    g.lineWidth = WIDTH[e.w] || 2;
    g.setLineDash(e.rel === "goes-against" ? [9, 6] : e.w === 0 ? [2, 5] : []);
    g.lineCap = e.w === 0 ? "round" : "butt";
  }
  function flatEnds(e) {
    var s = e.a, o = e.b, dy = (e.twin ? 6 : 0) - (hasTwin(e) && !e.twin ? 6 : 0);
    var left = o.layer < s.layer, x1 = left ? s.x : s.x + s.w, x2 = left ? o.x + o.w : o.x;
    return [x1, s.y + s.h / 2 + dy, x2, o.y + o.h / 2 + dy];
  }
  function hasTwin(e) { return E.some(function (o) { return o !== e && o.a === e.a && o.b === e.b; }); }
  function near(n) { return !sel || n === sel || sel.links.some(function (e) { return other(e, sel) === n; }); }
  function drawFlat() {
    var v = layoutFlat.v;
    g.font = font(v.hs, true); g.fillStyle = C.ink; g.textBaseline = "top";
    HEADS.forEach(function (h, i) {
      lines(h, v.cw, font(v.hs, true)).forEach(function (l, j) { g.fillText(l, v.side + i * (v.cw + v.gap), 10 + j * Math.round(v.hs * 1.3)); });
    });
    E.forEach(function (e) {
      var on = !sel || e.a === sel || e.b === sel, p = flatEnds(e), mx = (p[0] + p[2]) / 2;
      edgeStyle(e, on ? 1 : 0.15);
      g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(mx, p[1], mx, p[3], p[2], p[3]); g.stroke();
    });
    g.setLineDash([]); g.globalAlpha = 1;
    N.forEach(function (n) { box(n, n.x, n.y, n.w, n.h, v.fs, v.p, near(n) ? 1 : 0.3); });
    if (sel && !v.small) E.forEach(function (e) {
      if (e.a !== sel && e.b !== sel) return;
      var p = flatEnds(e); pill(relWord(e) + ", " + e.strength, (p[0] + p[2]) / 2, (p[1] + p[3]) / 2, e);
    });
    drawn = N.map(function (n) { return { n: n, x: n.x, y: n.y, w: n.w, h: n.h }; });
  }
  function pill(text, x, y, e) {
    g.font = font(12, true); var w = g.measureText(text).width + 12;
    g.globalAlpha = 1; g.fillStyle = C.panel; g.strokeStyle = e.rel === "goes-against" ? C.magenta : C.cyan; g.lineWidth = 1;
    g.setLineDash(e.rel === "goes-against" ? [4, 3] : []);
    rr(x - w / 2, y - 10, w, 20, 10); g.fill(); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.ink; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText(text, x, y + 1); g.textAlign = "left";
  }
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function glyph(shape, x, y, r, col) {
    g.fillStyle = col; g.beginPath();
    if (shape === "circle") g.arc(x, y, r, 0, 7);
    else if (shape === "diamond") { g.moveTo(x, y - r - 1); g.lineTo(x + r + 1, y); g.lineTo(x, y + r + 1); g.lineTo(x - r - 1, y); g.closePath(); }
    else g.rect(x - r, y - r, 2 * r, 2 * r);
    g.fill();
  }
  function box(n, x, y, w, h, fs, p, alpha) {
    var t = TYPE[n.m.type] || TYPE.study, chosen = n === sel, lh = Math.round(fs * 1.3), inline = n.m.type === "study" || n.compact, yy = y + p;
    g.globalAlpha = alpha;
    rr(x, y, w, h, 8); g.fillStyle = C.panel; g.fill();
    g.strokeStyle = C[t.c]; g.lineWidth = chosen ? 3.5 : 1.6;
    g.setLineDash(n.m.status === "left out" ? [7, 4] : n.m.status === "planned" ? [2, 3] : []);
    g.stroke(); g.setLineDash([]);
    if (chosen) { g.strokeStyle = C.ink; g.lineWidth = 1; rr(x - 4, y - 4, w + 8, h + 8, 11); g.stroke(); }
    g.textBaseline = "top";
    if (inline) glyph(t.shape, x + p + 4, yy + fs * 0.62, 4, C[t.c]);
    else {
      glyph(t.shape, x + p + 4, yy + 12 * 0.62, 4, C[t.c]);
      g.font = font(12, true); g.fillStyle = C[t.ink]; g.fillText(tagOf(n), x + p + 13, yy); yy += 12 * 1.3 + 3;
    }
    g.font = font(fs, true); g.fillStyle = C.ink;
    n.lines.forEach(function (l, i) { g.fillText(l, x + p + (inline ? 13 : 0), yy + i * lh); });
    yy += n.lines.length * lh + 3;
    g.font = font(12, false); g.fillStyle = C["dim-on"];
    n.sub.forEach(function (l, i) { g.fillText(l, x + p, yy + i * 16); });
    g.globalAlpha = 1;
  }

  /* ---------- 3D ---------- */
  var BW = 220, BH = 64;   // a box's size in the 3D space, for laying out and fitting
  function layout3() {
    layout3.done = layout3.done && layout3.w === W; layout3.w = W;   // the layers side by side on a gentle curve (top to bottom on a tall phone), the studies set back
    var tall = fit.tall = H > W * 1.2, yTop = 0;
    HOME.yaw = tall ? -0.1 : -0.3; HOME.pitch = tall ? 0.1 : 0.2;
    layer.forEach(function (arr, li) {
      var s = arr.slice().sort(function (a, b) { return a.y - b.y; });
      var cols = tall ? 2 : (li === 0 ? 1 : 2), rows = Math.ceil(s.length / cols), z = tall ? (li === 1 ? 90 : 0) : (li === 1 ? 260 : -60);
      s.forEach(function (n, i) {
        var c = tall ? i % cols : Math.floor(i / rows), r = tall ? Math.floor(i / cols) : i % rows;
        n.X = (c - (cols - 1) / 2) * (BW + 30) + (tall ? 0 : (li - 1) * (2 * (BW + 30) + 70));
        n.Y = tall ? yTop - r * (BH + 40) : ((rows - 1) / 2 - r) * (BH + 30); n.Z = z;
      });
      if (tall) yTop -= rows * (BH + 40) + 120;
    });
    if (tall) { var mid = avg(N.map(function (n) { return n.Y; })); N.forEach(function (n) { n.Y -= mid; }); }
    fit();
    if (!layout3.done) { cam.yaw = HOME.yaw; cam.pitch = HOME.pitch; cam.dist = HOME.dist; cam.ox = HOME.ox; cam.oy = HOME.oy; layout3.done = true; }
  }
  function fit() {   // the start view: every box inside the canvas, centred, filling it; on a phone a little closer still
    var save = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, ox: cam.ox, oy: cam.oy }, lo = 300, hi = 9000, m = 14, b;
    cam.yaw = HOME.yaw; cam.pitch = HOME.pitch; cam.ox = 0; cam.oy = 0;
    function bounds() {
      var r = [1e9, 1e9, -1e9, -1e9];
      N.forEach(function (n) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) {
        var q = proj(n.X + k[0] * BW / 2, n.Y + k[1] * BH / 2, n.Z); if (!q) { r = null; return; }
        if (r) { r[0] = Math.min(r[0], q.x); r[1] = Math.min(r[1], q.y); r[2] = Math.max(r[2], q.x); r[3] = Math.max(r[3], q.y); }
      }); });
      return r;
    }
    for (var i = 0; i < 30; i++) {
      cam.dist = (lo + hi) / 2; b = bounds();
      if (b && b[2] - b[0] <= W - 2 * m && (fit.tall || b[3] - b[1] <= H - 2 * m - 24)) hi = cam.dist; else lo = cam.dist;
    }
    cam.dist = hi; b = bounds() || [0, 0, W, H];
    HOME.dist = cam.dist; HOME.ox = W / 2 - (b[0] + b[2]) / 2; HOME.oy = fit.tall ? m + 26 - b[1] : H / 2 - (b[1] + b[3]) / 2 + 12;
    cam.yaw = save.yaw; cam.pitch = save.pitch; cam.dist = save.dist; cam.ox = save.ox; cam.oy = save.oy;
  }
  function proj(x, y, z) {
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var x1 = x * cy - z * sy, z1 = x * sy + z * cy, y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, d = z2 + cam.dist;
    if (d < 60) return null;
    var f = Math.min(W, H) * 1.25, s = f / d;
    return { x: W / 2 + (cam.ox || 0) + x1 * s, y: H / 2 + (cam.oy || 0) - y1 * s, s: s, d: d };
  }
  function draw3() {
    N.forEach(function (n) { n.P = proj(n.X, n.Y, n.Z); });
    E.forEach(function (e) {
      var a = e.a.P, b = e.b.P; if (!a || !b) return;
      var on = !sel || e.a === sel || e.b === sel, off = (e.twin ? 5 : 0) - (hasTwin(e) && !e.twin ? 5 : 0);
      edgeStyle(e, on ? 0.95 : 0.12);
      g.beginPath(); g.moveTo(a.x, a.y + off); g.lineTo(b.x, b.y + off); g.stroke();
    });
    g.setLineDash([]); g.globalAlpha = 1;
    var vis = N.filter(function (n) { return n.P; }).sort(function (a, b) { return b.P.d - a.P.d; });
    drawn = [];
    vis.forEach(function (n) {
      // Every box big enough shows its short finding in at most two lines, never under 12 pixels. The chosen box, the
      // boxes linked to it and the one under the pointer show everything. A box too small for words is an outline.
      var s = n.P.s, full = n === hov || (sel && near(n)), wb = BW * s, words = full || wb >= (W < 600 ? 92 : 110);
      if (!words) {
        var x0 = n.P.x - wb / 2, hh = Math.max(10, BH * s * 0.6), y0 = n.P.y - hh / 2, t = TYPE[n.m.type] || TYPE.study;
        g.globalAlpha = (near(n) ? 0.9 : 0.3); rr(x0, y0, wb, hh, 4); g.fillStyle = C.panel; g.fill();
        g.strokeStyle = C[t.c]; g.lineWidth = 1.2; g.setLineDash(n.m.status === "left out" ? [5, 3] : n.m.status === "planned" ? [2, 3] : []); g.stroke(); g.setLineDash([]);
        glyph(t.shape, x0 + 7, n.P.y, Math.min(3.5, hh / 4), C[t.c]); g.globalAlpha = 1;
        drawn.push({ n: n, x: x0, y: y0, w: wb, h: hh }); return;
      }
      var fs = Math.max(12, Math.min(16, 14 * s)), w = Math.max(wb, full ? (W < 600 ? 140 : 180) : 0), p = Math.max(5, 7 * s);
      var h = measure(n, w, fs, p, !full), x = n.P.x - w / 2, y = n.P.y - h / 2, depth = Math.max(0.5, Math.min(1, 1.3 - n.P.d / (cam.dist * 2)));
      box(n, x, y, w, h, fs, p, (near(n) ? 1 : 0.3) * (full ? 1 : depth));
      drawn.push({ n: n, x: x, y: y, w: w, h: h });
    });
    layer.forEach(function (arr, li) {   // each layer's name, above it, drawn on top so no box hides it
      var top = Math.max.apply(null, arr.map(function (n) { return n.Y; })) + BH / 2 + 46, q = proj(avg(arr.map(function (n) { return n.X; })), top, arr[0].Z), t = TYPE[LAYERS[li]];
      if (!q) return;
      g.font = font(13, true); var w = g.measureText(HEADS[li]).width + 14;
      g.globalAlpha = 0.85; rr(q.x - w / 2, q.y - 20, w, 22, 6); g.fillStyle = C.panel; g.fill(); g.globalAlpha = 1;
      g.fillStyle = C[t.ink]; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(HEADS[li], q.x, q.y - 9); g.textAlign = "left";
    });
    if (sel) E.forEach(function (e) {
      if ((e.a !== sel && e.b !== sel) || !e.a.P || !e.b.P) return;
      pill(relWord(e) + ", " + e.strength, (e.a.P.x + e.b.P.x) / 2, (e.a.P.y + e.b.P.y) / 2, e);
    });
  }
  function frame() {
    raf = 0;
    if (spin && mode === "3d") { cam.yaw += 0.0018; raf = requestAnimationFrame(frame); }
    draw();
  }
  function setSpin(on) {
    spin = !!on && !calmQ.matches && mode === "3d";
    $("spin").setAttribute("aria-pressed", spin ? "true" : "false");
    $("spin").textContent = spin ? "Stop turning" : "Turn slowly";
    if (spin && !raf) raf = requestAnimationFrame(frame);
  }

  /* ---------- drawing and sizing ---------- */
  function size() {
    W = Math.max(280, wrapEl.clientWidth);
    layoutFlat();
    if (mode === "3d") { H = Math.round(Math.max(380, Math.min(innerHeight * 0.72, 640))); layout3(); }
    var r = window.devicePixelRatio || 1;
    cv.width = Math.round(W * r); cv.height = Math.round(H * r); cv.style.width = W + "px"; cv.style.height = H + "px";
    g.setTransform(r, 0, 0, r, 0, 0);
    draw();
  }
  function draw() { g.clearRect(0, 0, W, H); if (mode === "3d") draw3(); else drawFlat(); }
  function hit(x, y) {
    for (var i = drawn.length - 1; i >= 0; i--) { var b = drawn[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.n; }
    return null;
  }

  /* ---------- the facts, in the side panel and in the list ---------- */
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function facts(n, into, hl, inList) {
    var m = n.m, h = el(hl, n.label); if (inList) h.id = "item-" + n.id;
    into.appendChild(h);
    into.appendChild(el("p", m.type === "problem" ? "What can go wrong" : m.type === "study" ? "Study: " + subOf(n) : tagOf(n), "tag " + (TYPE[m.type] || TYPE.study).c));
    into.appendChild(el("p", m.text || ""));
    var dl = el("dl");
    function row(k, v) { dl.appendChild(el("dt", k)); dl.appendChild(el("dd", v)); }
    row("How strong the evidence is", EVID[m.evidence] || m.evidence || "Not given");
    if (m.type === "study") row("How much of the paper we read", m.read || "Not given");
    if (m.cite) row("Source", m.cite);
    into.appendChild(dl);
    if (m.url) {
      var a = el("a", m.type === "study" ? "Open the paper" : "Read more on the research page");
      a.href = m.url; if (/^https?:/.test(m.url)) { a.target = "_blank"; a.rel = "noopener"; }
      into.appendChild(el("p")).appendChild(a);
    }
    var aims = (m.aims || []).map(function (id) { return by[id]; }).filter(Boolean);
    if (aims.length) {
      into.appendChild(el(hl === "h2" ? "h3" : "h4", "Meant to help with"));
      var ua = into.appendChild(el("ul"));
      aims.forEach(function (p) { ua.appendChild(el("li")).appendChild(jump(p, p.label)); });
    }
    into.appendChild(el(hl === "h2" ? "h3" : "h4", n.links.length ? "Linked studies and findings" : "No study links here"));
    if (!n.links.length) { into.appendChild(el("p", "Nothing we read supports or goes against this directly.")); }
    var ul = into.appendChild(el("ul", null, "links"));
    n.links.forEach(function (e) {
      var o = other(e, n), li = ul.appendChild(el("li"));
      var how = e.a === n ? (e.rel === "goes-against" ? "Goes against" : "Supports") : (e.rel === "goes-against" ? "Goes against this" : "Supports this");
      var leftOut = (e.a === n ? o : n).m.status === "left out";
      if (leftOut && e.rel === "goes-against") how = e.a === n ? (e.w >= 2 ? "Why we left it out" : "Partly why we left it out")
        : (e.w >= 2 ? "This study is why we left it out" : "This study is partly why we left it out");
      li.appendChild(el("span", how + " (" + e.strength + "): ", "how " + (e.rel === "goes-against" ? "against" : "for")));
      li.appendChild(jump(o, o.m.type === "study" ? o.label + " (" + subOf(o) + ")" : o.label));
      if (e.note) li.appendChild(el("span", ". " + e.note));
    });
    if (inList) { var b = el("button", "Show on the map", "sg-btn"); b.type = "button"; b.onclick = function () { showOnMap(n); }; into.appendChild(el("p")).appendChild(b); }
  }
  function jump(n, text) {
    var b = el("button", text, "jump"); b.type = "button";
    b.onclick = function () { if (mode === "list") { var t = $("item-" + n.id); if (t) { t.tabIndex = -1; t.focus(); } } else select(n, true); };
    return b;
  }
  function select(n, focusPanel) {
    sel = n; draw();
    detail.textContent = "";
    if (!n) { detail.appendChild(el("p", "Tap or click a box to see what it says, how strong the evidence is and how much of the paper we read.", "hint")); return; }
    facts(n, detail, "h2", false);
    if (focusPanel) { var h = detail.querySelector("h2"); h.tabIndex = -1; h.focus({ preventScroll: true }); detail.scrollIntoView({ block: "nearest", behavior: calmQ.matches ? "auto" : "smooth" }); }
  }
  function showOnMap(n) { if (mode === "list") setMode("flat"); select(n, false); wrapEl.scrollIntoView({ block: "start", behavior: calmQ.matches ? "auto" : "smooth" }); cv.focus({ preventScroll: true }); }
  function buildList() {
    listEl.textContent = "";
    layer.forEach(function (arr, i) {
      var sec = listEl.appendChild(el("section"));
      sec.appendChild(el("h3", HEADS[i] + " (" + arr.length + ")"));
      var ul = sec.appendChild(el("ul", null, "items"));
      arr.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (n) { facts(n, ul.appendChild(el("li")), "h4", true); });
    });
  }

  /* ---------- modes and input ---------- */
  function setMode(m) {
    mode = m;
    ["flat", "3d", "list"].forEach(function (k) { $("m-" + k).setAttribute("aria-pressed", k === m ? "true" : "false"); });
    document.body.classList.toggle("list-only", m === "list");
    document.body.classList.toggle("mode-3d", m === "3d");
    $("tools3").hidden = m !== "3d";
    $("calm-note").hidden = !(m === "3d" && calmQ.matches);
    $("spin").hidden = calmQ.matches;
    cv.style.touchAction = m === "3d" ? "none" : "pan-y";
    if (m !== "3d") setSpin(false);
    if (m !== "list") size();
    $("hint").textContent = m === "3d"
      ? "Drag to turn the map, pinch or scroll to come closer, and tap a box to see it. " + (fit.tall
        ? "The three layers are stacked from top to bottom." : "The three layers stand side by side, with the studies set back.")
      : "Tap or click a box to see it. The arrow keys move between boxes once the map has focus.";
  }
  function pos(ev) { var r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
  cv.addEventListener("pointerdown", function (ev) {
    var p = pos(ev); ptrs[ev.pointerId] = p; setSpin(false);
    var ids = Object.keys(ptrs);
    if (ids.length === 2 && mode === "3d") { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: cam.dist }; drag = null; }
    else drag = { x: p.x, y: p.y, moved: 0 };
    if (mode === "3d") cv.setPointerCapture(ev.pointerId);
  });
  cv.addEventListener("pointermove", function (ev) {
    var p = pos(ev);
    if (!ptrs[ev.pointerId]) { var hh = ev.pointerType === "mouse" ? hit(p.x, p.y) : null; cv.style.cursor = hh ? "pointer" : mode === "3d" ? "grab" : "default"; if (hh !== hov) { hov = hh; if (mode === "3d") draw(); } return; }
    ptrs[ev.pointerId] = p;
    if (pinch) { var ids = Object.keys(ptrs); if (ids.length < 2) return; var a = ptrs[ids[0]], b = ptrs[ids[1]];
      cam.dist = Math.max(500, Math.min(4200, pinch.dist * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)))); draw(); return; }
    if (!drag) return;
    var dx = p.x - drag.x, dy = p.y - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = p.x; drag.y = p.y;
    if (mode === "3d") { cam.yaw += dx * 0.006; cam.pitch = Math.max(-1.2, Math.min(1.2, cam.pitch + dy * 0.006)); draw(); }
  });
  function up(ev) {
    var p = pos(ev), d = drag; delete ptrs[ev.pointerId];
    if (Object.keys(ptrs).length < 2) pinch = null;
    if (d && d.moved < 8) { var n = hit(p.x, p.y); select(n === sel ? null : n, false); }
    drag = null;
  }
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointerleave", function () { if (hov) { hov = null; if (mode === "3d") draw(); } });
  cv.addEventListener("pointercancel", function (ev) { delete ptrs[ev.pointerId]; drag = null; pinch = null; });
  cv.addEventListener("wheel", function (ev) {
    if (mode !== "3d") return; ev.preventDefault(); setSpin(false);
    cam.dist = Math.max(500, Math.min(4200, cam.dist * Math.exp(ev.deltaY * 0.0012))); draw();
  }, { passive: false });
  cv.addEventListener("keydown", function (ev) {
    var k = ev.key;
    if (mode === "3d" && ev.shiftKey && /^Arrow/.test(k)) {
      ev.preventDefault(); setSpin(false);
      if (k === "ArrowLeft") cam.yaw -= 0.12; if (k === "ArrowRight") cam.yaw += 0.12;
      if (k === "ArrowUp") cam.pitch = Math.max(-1.2, cam.pitch - 0.1); if (k === "ArrowDown") cam.pitch = Math.min(1.2, cam.pitch + 0.1);
      draw(); return;
    }
    if (k === "Escape") { select(null); return; }
    if (k === "Enter" && sel) { select(sel, true); return; }
    if (!/^Arrow/.test(k)) return;
    ev.preventDefault();
    var cur = sel || layer[0].slice().sort(function (a, b) { return a.y - b.y; })[0];
    if (!sel) { select(cur); return; }
    var col = layer[cur.layer].slice().sort(function (a, b) { return a.y - b.y; }), i = col.indexOf(cur);
    if (k === "ArrowDown" && i < col.length - 1) select(col[i + 1]);
    else if (k === "ArrowUp" && i > 0) select(col[i - 1]);
    else if (k === "ArrowLeft" || k === "ArrowRight") {
      var li = cur.layer + (k === "ArrowLeft" ? -1 : 1); if (li < 0 || li > 2) return;
      var linked = cur.links.map(function (e) { return other(e, cur); }).filter(function (o) { return o.layer === li; });
      var pool = linked.length ? linked : layer[li];
      select(pool.slice().sort(function (a, b) { return Math.abs(a.y - cur.y) - Math.abs(b.y - cur.y); })[0]);
    }
  });
  ["flat", "3d", "list"].forEach(function (k) { $("m-" + k).onclick = function () { setMode(k); }; });
  $("spin").onclick = function () { setSpin(!spin); };
  $("home").onclick = function () { setSpin(false); cam.yaw = HOME.yaw; cam.pitch = HOME.pitch; cam.dist = HOME.dist; cam.ox = HOME.ox; cam.oy = HOME.oy; draw(); };
  calmQ.addEventListener && calmQ.addEventListener("change", function () { setSpin(false); setMode(mode); });
  darkQ.addEventListener && darkQ.addEventListener("change", function () { setTimeout(function () { colours(); draw(); }, 0); });
  if (window.ResizeObserver) new ResizeObserver(function () { if (mode !== "list" && Math.abs(wrapEl.clientWidth - W) > 1) size(); }).observe(wrapEl);
  else addEventListener("resize", function () { if (mode !== "list") size(); });

  fetch("research-map.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
    if (innerWidth >= 600) $("key").open = true;   // on a phone the key starts folded, so the map comes first
    colours(); load(data);
    W = Math.max(280, wrapEl.clientWidth); layoutFlat(); buildList();
    $("count").textContent = N.length + " boxes and " + E.length + " links.";
    setMode("flat"); select(null);
    document.body.classList.add("ready");
  }).catch(function () {
    $("hint").textContent = "The map could not be loaded. Please reload the page.";
  });
})();
