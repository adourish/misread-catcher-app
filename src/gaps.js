// Shows gaps inside a long paragraph without touching its text. Nothing is put in, split or moved.
//
// How: an empty shape (the paragraph's own ::before, floated right) lies beside the words. At a cut it covers the rest of
// the line and a strip below it, so the browser's own line breaking starts the next sentence under the strip. The page's
// words, text nodes, order, copied text, find-in-page and screen reader text are what they were. The only thing added to
// the page is one attribute on the paragraph (data-misread-gaps) and one style sheet.
//   const G = MisreadGaps.make()
//   G.put([{ el, nodes, cuts }])   nodes: the paragraph's text nodes in order. cuts: where each new chunk starts, counted
//                                  in letters over all the nodes. Draws them all, and gives back how many cuts it drew.
//   G.drop(el)  G.clear()          back to exactly as it was
//   G.has(el)  G.size()
// If the browser didn't put a chunk where we expect it, that gap is taken away again: a plain paragraph is always safe.
// Why this way and not others: docs/wall-of-text/GAPS.md.
"use strict";
(function (root) {
const NAME = "data-misread-gaps", SLACK = 3;
function make(win = root) {
  const doc = win.document, sheet = new win.CSSStyleSheet({ media: "screen" }), on = new Map(), asleep = new Map(), free = [], printing = win.matchMedia("print");   // asleep: could not be drawn at this width; tried again at another
  let next = 0, again = 0;
  const attach = () => { if (!doc.adoptedStyleSheets.includes(sheet)) doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet]; };
  function ruleFor(el) {
    let slot = free.pop();
    if (!slot) { const id = String(next++), at = sheet.cssRules.length; sheet.insertRule(`[${NAME}="${id}"]::before{}`, at); slot = { id, style: sheet.cssRules[at].style }; }
    return slot;
  }
  function write(slot, bands, width) {
    const st = slot.style, set = (k, v) => st.setProperty(k, v, "important");
    if (!bands.length) { st.cssText = ""; return; }
    const pts = [[width, 0]]; for (const b of bands) pts.push([width, b.top], [b.x, b.top], [b.x, b.low], [0, b.low], [0, b.end], [width, b.end]);
    if (!st.length) for (const [k, v] of [["content", '""'], ["display", "block"], ["position", "static"], ["float", "right"], ["clear", "none"], ["width", "100%"], ["min-width", "0"], ["max-width", "none"], ["min-height", "0"], ["max-height", "none"], ["margin", "0"], ["padding", "0"], ["border", "0"], ["background", "none"], ["box-sizing", "border-box"], ["shape-margin", "0"], ["pointer-events", "none"], ["visibility", "hidden"], ["animation", "none"], ["transition", "none"], ["transform", "none"]]) set(k, v);
    set("height", bands[bands.length - 1].end.toFixed(2) + "px");
    set("shape-outside", `polygon(${pts.map(p => p[0].toFixed(2) + "px " + p[1].toFixed(2) + "px").join(",")})`);
  }
  // Where one letter is drawn
  function letter(d, i) {
    let k = d.starts.length - 1; while (k > 0 && d.starts[k] > i) k--;
    const n = d.nodes[k], at = i - d.starts[k]; if (!n.isConnected || at >= n.data.length) return null;
    const r = doc.createRange(); r.setStart(n, at); r.setEnd(n, at + 1); const l = r.getClientRects(), q = l[l.length - 1], z = d.z || 1; return q ? { left: q.left / z, right: q.right / z, top: q.top / z, bottom: q.bottom / z, height: q.height / z } : null;
  }
  // The line a chunk ends on. A source number or a small button can follow its last letter ("... of milk. [2]"): it belongs to it
  function tail(d, pair) {
    const e = letter(d, pair[0]); if (!e) return null;
    const spot = i => { let k = d.starts.length - 1; while (k > 0 && d.starts[k] > i) k--; return [d.nodes[k], i - d.starts[k]]; }, [a, i] = spot(pair[0]), [b, j] = spot(pair[1]); if (a === b) return e;
    const r = doc.createRange(); r.setStart(a, i); r.setEnd(b, j); let at = e;
    for (const q of r.getClientRects()) { if (q.width < 2 || q.height < 2 || q.height > e.height * d.z * 2) continue; const l = { left: q.left / d.z, right: q.right / d.z, top: q.top / d.z, bottom: q.bottom / d.z, height: q.height / d.z }; if (l.top > at.bottom - 2) at = { ...e, left: l.left, right: l.right, top: l.top, bottom: l.top + e.height, height: e.height }; else if (l.bottom > at.top + 2) at = { ...at, right: Math.max(at.right, l.right) }; }
    return at;
  }
  // Only plain running text. Anything unusual stays as it is.
  function fits(el) {
    const s = win.getComputedStyle(el), b = win.getComputedStyle(el, "::before");
    if (!/^(?:block|list-item|flow-root)$/.test(s.display) || s.direction !== "ltr" || s.writingMode !== "horizontal-tb" || !/^(?:start|left|justify)$/.test(s.textAlign)) return null;
    if (!/^(?:normal|none)$/.test(b.content) || parseFloat(s.textIndent) || (s.webkitLineClamp && s.webkitLineClamp !== "none") || s.columnCount !== "auto" || s.columnWidth !== "auto" || !/^(?:visible|clip)$/.test(s.overflowY) || s.textWrapStyle === "balance") return null;
    if (/pre$|nowrap/.test(s.whiteSpace)) return null;
    for (const c of el.children) if (win.getComputedStyle(c).float !== "none") return null;
    const px = k => parseFloat(s[k]) || 0;
    return { left: px("borderLeftWidth") + px("paddingLeft"), right: px("borderRightWidth") + px("paddingRight"), top: px("borderTopWidth") + px("paddingTop"), line: parseFloat(s.lineHeight) || 0, size: px("fontSize") };
  }
  // A box of a fixed height that hides what doesn't fit: gaps would push words out of sight there
  function hides(el, known) {
    for (let p = el.parentElement; p && p !== doc.body; p = p.parentElement) {
      if (known.has(p)) return known.get(p);
      const y = win.getComputedStyle(p).overflowY; if (y === "auto" || y === "scroll") { known.set(p, false); return false; }
      if ((y === "hidden" || y === "clip") && p.scrollHeight > p.clientHeight + 1) { known.set(p, true); return true; }
    }
    return false;
  }
  function measure(d) {
    const b = d.el.getBoundingClientRect(), z = d.z = d.el.offsetWidth ? b.width / d.el.offsetWidth : 1;   // a page can zoom or scale itself: everything here is in the paragraph's own pixels
    d.x0 = b.left / z + d.fit.left; d.y0 = b.top / z + d.fit.top; d.width = b.width / z - d.fit.left - d.fit.right; d.height = b.height / z;
  }
  function put(items) {
    const work = []; if (printing.matches) return 0;
    for (const it of items) {
      drop(it.el); const fit = it.cuts.length && fits(it.el); if (!fit) continue;
      const starts = []; let text = ""; for (const n of it.nodes) { starts.push(text.length); text += n.data; }
      const d = { el: it.el, nodes: it.nodes, cuts: it.cuts, starts, fit, bands: [], done: 0, gap: Math.round(fit.size * .85) };
      d.pairs = it.cuts.map(c => { let e = c - 1; while (e > 0 && /\s/.test(text[e])) e--; return [e, c]; });
      work.push(d);
    }
    if (!work.length) return 0;
    attach();
    for (const d of work) { measure(d); const f = letter(d, text0(d)); d.firstY = f ? f.top - d.y0 : null; }
    for (const d of work) { d.slot = ruleFor(d.el); d.el.setAttribute(NAME, d.slot.id); on.set(d.el, d); }
    const rounds = Math.max(...work.map(d => d.pairs.length));
    for (let r = 0; r < rounds; r++) {
      for (const d of work) {   // read everything first, then write: one layout for each round, not one for each paragraph
        const p = d.pairs[r]; d.want = null; if (!p) continue; measure(d); const e = tail(d, p); if (!e) continue;
        const line = d.fit.line || e.height, mid = (e.top + e.bottom) / 2 - d.y0, low = mid + line / 2;
        d.want = { x: Math.min(d.width, e.right - d.x0 + SLACK), top: Math.max(0, mid - line / 2 + 2), low: low + SLACK, end: low + d.gap, lastTop: e.top - d.y0, pair: p };
        if (d.want.x > d.width - 1) d.want.x = d.width;
      }
      for (const d of work) if (d.want) write(d.slot, d.bands.concat(d.want), d.width);
      const bad = [];
      for (const d of work) if (d.want) { if (right(d, d.want)) d.bands.push(d.want); else bad.push(d); }
      for (const d of bad) write(d.slot, d.bands, d.width);
    }
    const known = new Map(); let drew = 0; const undo = [];
    for (const d of work) {
      measure(d); const f = letter(d, text0(d));
      if (!d.bands.length || (f && d.firstY !== null && Math.abs(f.top - d.y0 - d.firstY) > 1) || !d.bands.every(b => right(d, b)) || hides(d.el, known)) { undo.push(d.el); continue; }
      drew += d.bands.length; seen.observe(d.el); d.w = d.width; d.h = d.height;
    }
    for (const d of work) if (undo.includes(d.el)) { drop(d.el); asleep.set(d.el, { el: d.el, nodes: d.nodes, cuts: d.cuts, w: d.width }); seen.observe(d.el); }
    return drew;
  }
  const text0 = d => { for (let k = 0; k < d.nodes.length; k++) { const i = d.nodes[k].data.search(/\S/); if (i >= 0) return d.starts[k] + i; } return 0; };
  function right(d, b) {   // the last letter stayed where it was, and the next chunk starts at the left, just under the strip
    measure(d); const e = tail(d, b.pair), f = letter(d, b.pair[1]); if (!e || !f) return false;
    const fall = f.top - e.top; return Math.abs(e.top - d.y0 - b.lastTop) <= 1 && Math.abs(f.left - d.x0) <= 2 && fall > d.gap * .6 && fall < d.gap + 2.2 * Math.max(d.fit.line, e.height);
  }
  function drop(el) {
    if (asleep.delete(el)) seen.unobserve(el);
    const d = on.get(el); if (!d) return; on.delete(el); seen.unobserve(el); write(d.slot, []); free.push(d.slot);
    if (el.getAttribute(NAME) === d.slot.id) el.removeAttribute(NAME);
  }
  function clear() { [...on.keys(), ...asleep.keys()].forEach(drop); doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter(s => s !== sheet); }
  function redo(list) { put(list.filter(d => d.el.isConnected).map(d => ({ el: d.el, nodes: d.nodes, cuts: d.cuts }))); }
  // The paragraph got wider, narrower or a different letter size: work it out again before the browser draws
  const seen = new win.ResizeObserver(list => {
    if (printing.matches) return; const l = [];
    for (const e of list) {
      const a = asleep.get(e.target); if (a) { const w = e.contentRect.width; if (!a.el.isConnected) drop(a.el); else if (w && Math.abs(w - a.w) > .5) l.push(a); continue; }
      const d = on.get(e.target); if (!d) continue; if (!d.el.isConnected) { drop(d.el); continue; } measure(d); if (d.width && (Math.abs(d.width - d.w) > .5 || Math.abs(d.height - d.h) > 1)) l.push(d);
    }
    if (l.length) redo(l);
  });
  if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener("loadingdone", () => { win.clearTimeout(again); again = win.setTimeout(() => redo([...on.values()]), 50); });
  return { put, drop, clear, has: el => on.has(el), size: () => on.size, name: NAME };
}
const api = { make, NAME };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadGaps = api;
})(typeof self !== "undefined" ? self : this);
