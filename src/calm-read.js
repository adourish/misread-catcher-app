// Reads one message or article from a page for the calm view, word for word, and checks that nothing was left out.
// It never changes the page.
//   MisreadCalmRead.pick(at)          the element to read: the message at an element, or the one with the most words on the screen. null: no long text
//   MisreadCalmRead.selected()        the selected text as { root, range }, or null
//   MisreadCalmRead.read(root, range) gives { blocks, words, missing, part, notes }
//     blocks   { kind: "p" | "h" | "li" | "pre" | "table" | "note", text, runs: [{ at, end, bold, italic, code, a }], quoted, depth, mark ("•", "3."), rows }
//     missing  words on the page that are not in the blocks (then the view must say so). The page's own buttons and menus don't count
//     part     true when the page shows only the start of the text ("...")
// The check doesn't trust this file's own walk: it compares with the browser's own list of the words it shows (innerText).
"use strict";
(function (root) {
const SKIP = "script,style,noscript,template,head,title,link,meta,datalist";
// The page's own controls: left out, and not counted as missing
const CONTROL = "button,[role='button'],[role='menu'],[role='menubar'],[role='toolbar'],[role='tablist'],select,input,textarea,nav,[role='navigation'],summary[role='button'],[contenteditable='true'],[contenteditable='']";
const THING = "img,picture,video,canvas,iframe,object,embed,math,.katex,mjx-container,.MathJax";
const MESSAGE = "[data-message-author-role],model-response,user-query,[data-testid^='conversation-turn'],[data-testid='user-message'],.a3s,[aria-label='Message body'],article,[role='article']";
const doc = () => document, css = e => getComputedStyle(e), wordsOf = t => (t || "").split(/\s+/).filter(Boolean);
const shown = e => (!e.checkVisibility || e.checkVisibility({ visibilityProperty: true }) || css(e).display === "contents") && css(e).visibility !== "hidden";
const inline = e => /^(?:inline|contents|ruby)/.test(css(e).display);

// ---- which text ----
function selected() {
  const s = getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return null;
  const range = s.getRangeAt(0).cloneRange(); if (wordsOf(s.toString()).length < 2) return null;
  let at = range.commonAncestorContainer; if (at.nodeType !== 1) at = at.parentElement;
  while (at && inline(at) && at.parentElement) at = at.parentElement;
  return at && !at.closest("input,textarea") ? { root: at, range } : null;
}
const FLOW = /^(?:P|H[1-6]|UL|OL|LI|DL|DT|DD|TABLE|PRE|BLOCKQUOTE|HR|FIGURE|BR|SECTION|DETAILS)$/;
function plain(e) { return FLOW.test(e.tagName) || inline(e) || ![...e.children].some(c => !inline(c)); }   // a paragraph, a list, or a box with only text in it
let count = new WeakMap(); const sized = e => { if (!count.has(e)) count.set(e, wordsOf(e.innerText).length); return count.get(e); };
// From one paragraph up to the whole message: go up while what is beside it is more of the same text, not another message
function message(e) {
  const known = e.closest(MESSAGE); if (known) { const inner = known.closest("[data-testid^='conversation-turn']") && known.querySelector("[data-message-author-role]"); return inner && inner.contains(e) ? inner : known; }
  let at = e;
  while (at.parentElement && at.parentElement !== doc().documentElement) {
    const up = at.parentElement, beside = [...up.children].filter(c => c !== at && !c.matches(SKIP) && !c.matches(CONTROL) && c.innerText && c.innerText.trim());
    // A paragraph never stands for the whole message: when it has other paragraphs or lists beside it, they all belong together.
    // Too much text is a small fault. Too little, shown as all of it, would be a bad one
    if (plain(at) && beside.some(c => plain(c) && !inline(c))) { at = up; continue; }
    if (up.matches("main,[role='main'],[role='list'],[role='log'],[role='feed']") && !beside.every(plain)) break;
    const other = beside.filter(c => !plain(c)); let rival = 0;
    for (const c of other) if (!c.matches("header,footer,aside") && !c.querySelector("h1,h2,h3") || c.tagName === at.tagName && c.className === at.className) rival += sized(c);
    if (rival > Math.max(12, sized(at) * .08) || other.some(c => c.matches("header,footer,aside")) && !FLOW.test(at.tagName)) break;
    at = up;
  }
  return at;
}
function pick(at) {
  count = new WeakMap(); const near = at && at.closest && at.closest("p,li,td,dd,h1,h2,h3,h4,pre,blockquote,div");
  if (near) { const m = message(near); if (sized(m) >= 25) return m; }
  const on = new Map(), walk = doc().createTreeWalker(doc().body, NodeFilter.SHOW_TEXT, { acceptNode: n => /\S/.test(n.data) && n.parentElement && !n.parentElement.closest(SKIP + "," + CONTROL) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT }), box = doc().createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const w = wordsOf(n.data).length; if (w < 2) continue; box.selectNodeContents(n); const r = box.getBoundingClientRect();
    if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || !shown(n.parentElement)) continue;
    const seen = Math.max(.05, (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height); let b = n.parentElement; while (inline(b) && b.parentElement) b = b.parentElement;
    on.set(b, (on.get(b) || 0) + w * seen);
  }
  const by = new Map(); for (const [b, w] of on) { const m = message(b); by.set(m, (by.get(m) || 0) + w); }
  let best = null, most = 0; for (const [m, w] of by) if (w > most && sized(m) >= 25) { best = m; most = w; }
  return best;
}

// ---- its words, in blocks ----
function read(from, range) {
  const blocks = [], notes = new Set(); let cur = null, breaks = 0, left = [];
  const inRange = n => !range || range.intersectsNode(n);
  function start(kind, more) { close(); cur = { kind, text: "", runs: [], quoted: false, depth: 0, mark: "", ...more }; }
  function close() {
    if (cur) {
      if (cur.kind !== "pre") { const t = cur.text.replace(/\s+$/, ""); cur.text = t; }
      cur.runs = cur.runs.map(r => ({ ...r, end: Math.min(r.end, cur.text.length) })).filter(r => r.end > r.at);
      if (/\S/.test(cur.text)) blocks.push(cur);
    }
    cur = null; breaks = 0;
  }
  function put(raw, look, ctx) {
    if (!cur) start(ctx.kind, ctx.more()); if (breaks) { if (cur.text) { cur.text = cur.text.replace(/[ \t]+$/, "") + "\n"; const r = cur.runs[cur.runs.length - 1]; if (r) r.end = cur.text.length; } breaks = 0; }
    let t = raw;
    if (cur.kind !== "pre" && !look.keep) { t = t.replace(/[ \t\r\n\f]+/g, " "); if (!cur.text || /\s$/.test(cur.text)) t = t.replace(/^ /, ""); }
    if (!t) return; const at = cur.text.length; cur.text += t; const last = cur.runs[cur.runs.length - 1];
    if (last && last.end === at && last.a === look.a && last.bold === look.bold && last.italic === look.italic && last.code === look.code) last.end += t.length; else cur.runs.push({ at, end: at + t.length, a: look.a, bold: look.bold, italic: look.italic, code: look.code });
  }
  function note(e, says) { const r = e.getBoundingClientRect(); if (r.width < 48 || r.height < 32) return; close(); blocks.push({ kind: "note", text: "", says, runs: [], quoted: false, depth: 0, mark: "" }); notes.add(says); }
  // A table of facts keeps its rows; a table used only to place things on the page is read as ordinary text
  const facts = t => !/^(?:presentation|none)$/.test(t.getAttribute("role") || "") && !t.querySelector("table") && t.rows.length > 1 && [...t.rows].some(r => r.cells.length > 1) && [...t.querySelectorAll("td,th")].every(c => wordsOf(c.innerText).length <= 40 && c.querySelectorAll("p,div,ul,ol").length < 2);
  function walk(n, look, ctx) {
    if (n.nodeType === 3) {
      if (!inRange(n)) return; let t = n.data; if (range) { const a = n === range.startContainer ? range.startOffset : 0, b = n === range.endContainer ? range.endOffset : t.length; t = t.slice(a, b); }
      if (t) put(t, look, ctx); return;
    }
    if (n.nodeType !== 1 || n.matches(SKIP) || !inRange(n)) return;
    if (n.tagName === "BR") { if (cur) { breaks++; if (breaks > 1) close(); } return; }
    if (n.tagName === "HR") { close(); return; }
    if (!shown(n)) return;
    if (n.matches(CONTROL) && n !== from) { left.push(n); return; }
    if (n.matches(THING)) {
      if (n.matches("img,picture,video,canvas")) note(n, "A picture is here on the page.");
      else { if (n.matches("math,.katex,mjx-container,.MathJax")) { close(); blocks.push({ kind: "note", text: "", says: "A formula is here on the page.", runs: [], quoted: false, depth: 0, mark: "" }); notes.add("A formula is here on the page."); hard = true; left.push(n); } else { const r = n.getBoundingClientRect(); if (r.width > 100 && r.height > 60) { note(n, "Something from another page is here."); hard = true; } } }
      return;
    }
    if (n.getAttribute("aria-hidden") === "true" && !/\s/.test((n.textContent || "").trim())) { left.push(n); return; }   // an icon drawn with letters
    const s = css(n), tag = n.tagName, flat = inline(n), next = { ...look };
    if (tag === "A" && n.hasAttribute("href")) next.a = n; if (+s.fontWeight >= 600) next.bold = true; else next.bold = false; next.italic = /italic|oblique/.test(s.fontStyle);
    if (/^(?:CODE|KBD|SAMP|TT)$/.test(tag)) next.code = true; next.keep = /^(?:pre|pre-wrap|break-spaces|pre-line)$/.test(s.whiteSpace);
    if (tag === "TABLE" && facts(n)) { close(); table(n, ctx); return; }
    let inner = ctx;
    if (!flat) {
      const quoted = ctx.quoted || n.matches("blockquote,.gmail_quote,[type='cite']"), more = extra => () => ({ quoted, depth: ctx.depth, mark: "", ...extra });
      close(); inner = { ...ctx, quoted, kind: ctx.kind, more: ctx.inItem ? ctx.more : more() };
      if (/^H[1-6]$/.test(tag) || n.getAttribute("role") === "heading") inner = { ...inner, kind: "h", more: more({ level: +(tag[1] || n.getAttribute("aria-level") || 2) }) };
      else if (tag === "PRE") inner = { ...inner, kind: "pre", more: more() };
      else if (/^(?:UL|OL|MENU)$/.test(tag)) inner = { ...inner, depth: ctx.depth + 1, list: n, inItem: false, kind: "p", more: more() };
      else if (tag === "LI" || s.display === "list-item") {
        const list = ctx.list, style = s.listStyleType; let mark = "";
        if (style !== "none") mark = list && list.tagName === "OL" && /decimal|alpha|roman|latin/.test(style) ? number(n, list, style) : "•";
        let first = true; inner = { ...inner, inItem: true, kind: "li", more: () => { const m = first ? mark : ""; first = false; return { quoted, depth: Math.max(1, ctx.depth), mark: m }; } };
      }
    }
    for (const c of kids(n)) walk(c, next, inner);
    if (!flat) close();
    else if (/^(?:TD|TH)$/.test(tag) && cur) put(" ", look, ctx);
  }
  let hard = false;
  function kids(n) { if (n.shadowRoot) { if (/\S/.test(n.shadowRoot.textContent || "")) hard = true; } return n.childNodes; }
  function table(t, ctx) {
    const rows = [...t.rows].filter(shown).map(r => ({ head: [...r.cells].every(c => c.tagName === "TH"), cells: [...r.cells].filter(shown).map(c => { const was = blocks.length; start("p", { quoted: ctx.quoted }); for (const k of c.childNodes) walk(k, { bold: false, italic: false }, { ...ctx, inItem: false, kind: "p", more: () => ({ quoted: ctx.quoted }) }); close(); const got = blocks.splice(was); return { head: c.tagName === "TH", span: c.colSpan, blocks: got }; }) }));
    if (t.caption && shown(t.caption)) { start("p", { quoted: ctx.quoted }); for (const k of t.caption.childNodes) walk(k, { bold: true }, { ...ctx, kind: "p", more: () => ({ quoted: ctx.quoted }) }); close(); }
    blocks.push({ kind: "table", text: rows.map(r => r.cells.map(c => c.blocks.map(b => b.text).join(" ")).join(" ")).join("\n"), runs: [], rows, quoted: ctx.quoted, depth: 0, mark: "" });
  }
  walk(from, { bold: false, italic: false }, { kind: "p", quoted: !!from.closest("blockquote,.gmail_quote"), depth: 0, more: () => ({ quoted: !!from.closest("blockquote,.gmail_quote") }) }); close();
  // The words the browser itself says it shows, against ours
  const ours = wordsOf(clean(blocks.map(b => b.text).join(" "))), theirs = wordsOf(clean(range ? range.toString() : from.innerText)), missing = range ? gone(wordsOf(ours.join("")), wordsOf(theirs.join("")), []) : gone(ours, theirs, left.map(e => wordsOf(clean(e.innerText || e.textContent)).join("")).filter(Boolean));
  const last = [...blocks].reverse().find(b => b.text), part = !!last && /(?:…|\.\.\.)\s*$/.test(last.text);
  return { blocks, words: ours.length, missing: hard ? ["something that is not text"].concat(missing) : missing, part, notes: [...notes] };
}
const clean = t => (t || "").replace(/[​-‍⁠﻿­]/g, "").toLowerCase();
// Words in theirs that are not in ours, in order; the page's own controls (left) may be skipped. Ours having more is a fault too
function gone(ours, theirs, left) {
  const out = []; let i = 0, k = 0;
  for (let j = 0; j < theirs.length;) {
    if (ours[i] === theirs[j]) { i++; j++; continue; }
    const hop = past(theirs, j, left, k); if (hop) { j = hop[0]; k = hop[1]; continue; }
    out.push(theirs[j++]); if (out.length > 40) break;
  }
  return i < ours.length ? out.concat(ours.slice(i, i + 5).map(w => "+" + w)) : out;
}
// Past one of the page's controls, or several side by side ("Copy" and "Share" can read as "CopyShare"), up to the end of a word
function past(theirs, j, left, k) {
  for (let q = k; q < left.length; q++) {
    let at = j, word = theirs[j];
    for (let z = q; z < left.length; z++) {
      let w = left[z]; while (w && word) { if (w.startsWith(word)) { w = w.slice(word.length); word = theirs[++at] || ""; if (!w) return [at, z + 1]; } else if (word.startsWith(w)) { word = word.slice(w.length); w = ""; } else break; }
      if (w) break;
    }
  }
  return null;
}
function number(li, list, style) {
  let n = list.reversed ? list.querySelectorAll(":scope > li").length : list.start; const by = list.reversed ? -1 : 1;
  for (const x of list.children) { if (x.tagName !== "LI") continue; if (x.hasAttribute("value")) n = x.value; if (x === li) break; n += by; }
  if (/alpha|latin/.test(style) && n > 0 && n < 27) { const c = String.fromCharCode(96 + n); return (/upper/.test(style) ? c.toUpperCase() : c) + "."; }
  if (/roman/.test(style) && n > 0 && n < 40) { let r = "", m = n; for (const [v, t] of [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]]) while (m >= v) { r += t; m -= v; } return (/upper/.test(style) ? r.toUpperCase() : r) + "."; }
  return n + ".";
}
root.MisreadCalmRead = { pick, selected, read, message, wordsOf };
})(self);
