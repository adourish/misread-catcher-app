/* Puts the loose pieces of a PDF page back together as running text, so the word finder can read it.

   A PDF has no sentences, only bits of text with a place on the page. This joins the bits of a line, the lines of a
   paragraph, and words cut in two by a hyphen at the end of a line. Columns, table cells and headers stay apart.

   MCLines.paragraphs(items) takes the items of PDF.js's getTextContent() that have a str, and gives
   [{ text, item, off }]: text[i] came from items[item[i]].str at off[i]. A joining space has item -1.
   Where text is not sure to belong together, it is left apart: a missed neighbour is better than a made-up sentence. */
(function (root) {
  "use strict";
  const LIGATURES = { "\ufb00": "ff", "\ufb01": "fi", "\ufb02": "fl", "\ufb03": "ffi", "\ufb04": "ffl", "\ufb05": "st", "\ufb06": "st" };
  const BULLET = /^\s*(?:[\u2022\u25cf\u25aa\u25a0\u25e6\u2023\u2013\u2014*\uf0b7\uf0a7\u0080-\u009f-]\s|\(?(?:\d{1,3}|[a-z])[.)]\s|[\u2022\u25cf\u25aa\u25a0\u25e6\uf0b7\uf0a7]$)/i;
  const ENDS = /[.!?:;]["'\u201d\u2019)\]]*\s*$/, HYPHEN = /[A-Za-z][-\u2010\u00ad]$/;

  function place(it, i) {   // where a piece is, measured along and across its own direction of writing
    const t = it.transform, size = Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]) || 1;
    const run = Math.hypot(t[0], t[1]) || 1, c = t[0] / run, s = t[1] / run, x = t[4] * c + t[5] * s;
    return { i, str: it.str, size, turn: Math.round(Math.atan2(s, c) * 180 / Math.PI), x, end: x + (it.width || 0), y: t[5] * c - t[4] * s, space: false };
  }

  function lines(items) {
    const bits = []; let last = null;
    items.forEach((it, i) => {
      if (!/\S/.test(it.str)) { if (last && it.str) last.space = true; return; }   // a piece that is only a space
      last = place(it, i); bits.push(last);
    });
    // Pieces on one baseline, whatever order the PDF draws them in (bold words are often drawn last).
    const rows = [], open = [];
    bits.slice().sort((a, b) => a.turn - b.turn || b.y - a.y).forEach(b => {
      while (open.length && (open[0].turn !== b.turn || open[0].y - b.y > open[0].size)) open.shift();
      const row = open.find(r => Math.abs(r.y - b.y) < .25 * Math.min(r.size, b.size) && Math.max(r.size, b.size) < 1.6 * Math.min(r.size, b.size));
      if (row) { row.bits.push(b); return; }
      const made = { turn: b.turn, y: b.y, size: b.size, bits: [b] }; rows.push(made); open.push(made);
    });
    const out = [];
    for (const r of rows) {
      r.bits.sort((a, b) => a.x - b.x || a.i - b.i);
      let line = null;
      for (const b of r.bits) {
        const prev = line && line.bits[line.bits.length - 1];
        if (prev && b.str === prev.str && Math.abs(b.x - prev.x) < .15 * b.size) continue;   // drawn twice to look bold
        if (prev && b.x - line.end < 1.5 * b.size) { b.gap = b.x - line.end; line.bits.push(b); line.end = Math.max(line.end, b.end); continue; }
        b.gap = 0; line = { turn: r.turn, y: r.y, x: b.x, end: b.end, bits: [b] }; out.push(line);
      }
    }
    for (const l of out) {
      let most = 0; const sizes = {};
      l.first = Math.min(...l.bits.map(b => b.i));
      for (const b of l.bits) { const k = b.size.toFixed(1); sizes[k] = (sizes[k] || 0) + b.str.length; if (sizes[k] > most) { most = sizes[k]; l.size = b.size; } }
      l.text = l.bits.map((b, k) => (k && spaced(l.bits[k - 1], b) ? " " : "") + b.str).join("");
    }
    return out;
  }
  function spaced(a, b) { return !/\s$/.test(a.str) && !/^\s/.test(b.str) && (b.gap > .16 * b.size || a.space && b.gap > .05 * b.size); }

  function paragraphs(items) {
    const all = lines(items), done = [];
    // Each line goes on from the nearest line straight above it that looks the same and has nothing after it yet.
    const ends = [];
    for (const l of all) {   // rows come top to bottom
      let best = null, dist = Infinity;
      if (!BULLET.test(l.text)) for (const p of ends) {
        const d = p.y - l.y, over = Math.min(p.end, l.end) - Math.max(p.x, l.x);
        if (p.next || p.turn !== l.turn || d <= .5 * l.size || d > 1.9 * l.size || d >= dist) continue;
        if (Math.max(p.size, l.size) > 1.12 * Math.min(p.size, l.size) || over < .5 * Math.min(p.end - p.x, l.end - l.x)) continue;
        if (l.x < p.x - 6 * l.size && ENDS.test(p.text)) continue;
        best = p; dist = d;
      }
      if (best) {
        // A line that stops well short, before a new line starting with a capital, was the end of a paragraph.
        const width = Math.max(best.end, l.end, best.wide || 0) - Math.min(best.x, l.x);
        const short = Math.max(best.wide || 0, l.end) - best.end > .25 * width && /^\s*["'\u201c\u2018(]?[A-Z0-9]/.test(l.text);
        if (short && !HYPHEN.test(best.text)) best = null;
      }
      if (best) { best.next = l; l.wide = Math.max(best.wide || 0, best.end); l.after = true; }
      ends.push(l);
      if (ends.length > 60) ends.shift();
    }
    // A sentence that runs on from the foot of one column to the head of the next: only when the PDF's own order says
    // the lines follow each other, the first has no end mark, and the second starts with a small letter.
    const order = all.slice().sort((a, b) => a.first - b.first);
    order.forEach((l, k) => {
      const p = order[k - 1];
      if (!p || l.after || p.next || l.turn !== p.turn || ENDS.test(p.text) || !/^\s*[a-z]/.test(l.text)) return;
      if (l.y <= p.y || l.x < p.end || Math.max(p.size, l.size) > 1.05 * Math.min(p.size, l.size)) return;
      p.next = l; l.after = true;
    });
    for (const l of order) if (!l.after) done.push(join(l));
    return done;
  }

  function join(line) {
    let text = ""; const item = [], off = [];
    const add = (ch, i, o) => { text += ch; for (let k = 0; k < ch.length; k++) { item.push(i); off.push(o); } };
    for (let l = line; l; l = l.next) {
      if (text) {
        if (HYPHEN.test(text) && /^[a-z\ufb00-\ufb06]/.test(l.bits[0].str)) { text = text.slice(0, -1); item.pop(); off.pop(); }   // "un-" and "safe": one word
        else if (!/\s$/.test(text)) add(" ", -1, 0);
      }
      l.bits.forEach((b, k) => {
        if (k && spaced(l.bits[k - 1], b)) add(" ", -1, 0);
        for (let o = 0; o < b.str.length; o++) add(LIGATURES[b.str[o]] || (b.str[o] === "\u00a0" ? " " : b.str[o]), b.i, o);
      });
    }
    return { text, item, off };
  }

  root.MCLines = { paragraphs };
  if (typeof module === "object" && module.exports) module.exports = root.MCLines;
})(typeof self === "object" ? self : globalThis);
