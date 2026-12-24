/* Marks risky words on the page: words a reader might take for a look-alike word that also makes sense.

   How it stays out of the page's way:
   - The marks are drawn with the browser's highlight feature (CSS.highlights). The page itself is never changed: no
     words are wrapped or moved, so page scripts keep working and copied text is exactly the page's text.
   - Text boxes, password boxes, code, anything being edited, and hidden parts are never read or marked.
   - Pages that change later (mail, chat) are watched, and only the changed parts are read again. Marks don't change
     the page, so watching for changes can't loop.
   - The look-alike shows on pointing at a mark, on tapping it, or with the keys Alt+Shift+N and Alt+Shift+P (next and
     previous mark), in a small box kept apart from the page (a closed shadow root).
   - The finder runs right here in the page (it needs no word tables and takes a few thousandths of a second), in
     short turns so a long page never stalls. Nothing leaves the computer.
   - The extension's own PDF reader (pdf/reader.js) uses this same file. It sets self.MC_READER first, which says where
     the text is, because a PDF's words come in loose pieces. Web pages can't set it: this file can't see their scripts. */
(() => {
  "use strict";
  if (window.__misreadCatcher || !window.CSS || !CSS.highlights || typeof Highlight === "undefined") return;
  window.__misreadCatcher = true;

  const MARK = "misread-catcher", FOCUS = "misread-catcher-focus";
  const SKIP = "script,style,noscript,template,textarea,input,select,option,button,code,pre,kbd,samp,var,tt,svg,math," +
    "iframe,canvas,video,audio,object,embed,[aria-hidden='true'],[hidden],[translate='no'],.notranslate";
  const BLOCK = "p,li,td,th,h1,h2,h3,h4,h5,h6,blockquote,dd,dt,figcaption,caption,summary,label,legend,div,section," +
    "article,main,aside,header,footer,nav,form,fieldset,details,dialog,body";
  const TURN_MS = 12;   // the longest the finder works before letting the page draw and respond
  const DRAW_MS = 300;  // drawing takes every mark so far, so on a long page it is done now and then, not after each turn
  const LATEST_MS = 1500;   // a page that never stops changing is still read this often

  const START = self.MC_START_LEVEL, levelOf = name => self.MC_LEVELS.find(l => l.name === name) || self.MC_LEVELS.find(l => l.name === START);
  const EXTRA = ["beside", "line", "bold", "key"].map(n => MARK + "-" + n);   // see marks.css
  // feedback: the answer buttons on a mark, off until the reader turns them on. opposites, added, removed: the reader's
  // own word pair choices (src/my-pairs.js). With none made, the marks are exactly the finder's own.
  const START_ALL = { on: true, level: START, off: [], style: self.MC_START_STYLE, keys: true, feedback: false, chunks: true, one: false, unsure: false, opposites: false, added: [], removed: [] };
  const KEPT = ["tally", "calmTheme", "calmSize", "calmSpace", "calmFont", "calmMarks", "calmSeen"];   // the counts change after each answer; they don't change the marks, so they don't start a new reading
  let settings = { ...START_ALL };
  // A PDF's words are a picture with clear text over it, so bold can't be drawn there: PDFs always get the tint.
  const styleNow = () => reader ? { bold: false, tint: true } : self.MC_STYLES.find(l => l.name === settings.style) || self.MC_STYLES[0];
  const base = self.MisreadSwaps.add(self.MisreadFinder.turns(self.MC_TURN_WORDS), self.MC_SWAP_WORDS);
  const opposites = self.MisreadLooks.add({ find: () => ({ words: 0, found: [] }) }, self.MC_OPPOSITE_WORDS);
  const prefs = () => ({ opposites: !!settings.opposites, added: settings.added || [], removed: settings.removed || [] });
  let finder = base;
  // What to do comes from src/rules-2.js; careful words, times, amounts and names are the same as before (src/usual-marks.js).
  // Both ways of marking ask the same questions of the same paragraph, one after the other: the last answers are kept, so each is worked out once.
  const once = (f, key, last = 2) => { let kept = []; return Object.assign((...a) => { const k = key(...a), had = kept.find(x => x[0] === k); if (had) return had[1]; const v = f(...a); kept = [[k, v], ...kept].slice(0, last); return v; }, { forget: () => { kept = []; } }); };
  const findOnce = once((t, how) => finder.find(t, how), (t, how) => how + t), keysOnce = once((t, m, o) => self.SkimWords.find(t, m, o), t => t);
  const rulesOnce = once((t, o) => self.MisreadRules2.find(t, o), (t, o) => [o.reader, o.lead, !!o.more, t].join("|"), 3);
  const FINDER = { find: findOnce }, SKIM = { ...self.SkimWords, find: keysOnce }, RULES = { ...self.MisreadRules2, find: rulesOnce };
  const usual = self.MisreadMarks.make(FINDER, SKIM, RULES);
  // Long text broken up (src/chunks.js says where, src/gaps.js shows it beside the words, never in them). Not in PDFs.
  const chunker = self.MisreadChunks.make(FINDER, SKIM, RULES), CALM = ["not", "do", "unsure"], BOLD = "data-misread-calm";
  // Which of the finds have a good reason to be marked (src/good-reason.js). Null at the other two choices: then everything is as it was
  const REASON = self.MisreadReason.make(RULES, self.MisreadChunks.ends), good = () => levelOf(settings.level).good ? REASON : null;
  self.MC_SHARED = { chunker, fromAI: b => fromAI(b), settings: () => settings, good, level: () => levelOf(settings.level) };   // for the calm view (calm.js); the page can't see it
  const STILL_MS = 1000;   // a paragraph is broken up when it has been left alone this long, so not while an answer is being written
  const gaps = self.MC_READER ? null : self.MisreadGaps.make(), breaking = () => !!gaps && settings.chunks;
  const AI = /(?:^|\.)(?:chatgpt\.com|chat\.openai\.com|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|m365\.cloud\.microsoft|perplexity\.ai|chat\.mistral\.ai|chat\.deepseek\.com|grok\.com|meta\.ai)$/i;
  const ANSWER = "[data-message-author-role='assistant'],model-response", ASKED = "[data-message-author-role='user'],user-query,[data-testid='user-message']", QUOTE = "blockquote,.gmail_quote,[type='cite']";
  const fromAI = b => !b.closest(ASKED) && (AI.test(location.hostname) || !!b.closest(ANSWER));
  const touched = new Map();         // block -> when the page last changed it
  const isStill = b => { const t = touched.get(b); return t === undefined || performance.now() - t >= STILL_MS - 5; };
  let picked = [];                   // the marks drawn now when long text is broken up: { kind, range }
  let stillTimer = 0;
  function touch(b) {
    if (!breaking()) return;
    gaps.drop(b); near.unobserve(b); touched.set(b, performance.now());
    if (!stillTimer) stillTimer = setTimeout(settle, STILL_MS);
  }
  function settle() {
    stillTimer = 0; let wait = 0; const now = performance.now();
    for (const [b, t] of touched) { if (!b.isConnected || now - t >= STILL_MS - 5) touched.delete(b); else wait = Math.max(wait, STILL_MS - (now - t)); }
    if (wait) stillTimer = setTimeout(settle, wait); if (active()) draw();
  }
  // Only paragraphs near the part being read are broken up; the rest wait until they are close
  const wanted = new Set(); let laying = false;
  const near = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { near.unobserve(e.target); wanted.add(e.target); } if (wanted.size && !laying) lay(); }, { rootMargin: "1200px 0px", scrollMargin: "1200px" });   // scrollMargin: the same inside a part of the page that scrolls by itself, as in chats
  async function lay() {
    laying = true;
    while (wanted.size && breaking() && active()) {
      const now = [...wanted].slice(0, 20); now.forEach(b => wanted.delete(b));
      gaps.put(now.filter(b => b.isConnected && isStill(b) && blocks.has(b)).map(b => blocks.get(b)).filter(r => r.cuts && r.cuts.length && r.nodes.every(n => n.isConnected)).map(r => ({ el: r.el, nodes: r.nodes, cuts: r.cuts })));
      await pause();
    }
    wanted.clear(); laying = false;
  }
  function calmBold(list) {   // in one answer or letter: bold pieces inside sentences, for each 100 words
    const groups = new Map();
    for (const [b, r] of list) {
      if (/^H[1-6]$/.test(b.tagName)) continue; let g = b.parentElement; while (g && g !== document.body && /^(?:LI|UL|OL|P|BLOCKQUOTE)$/.test(g.tagName)) g = g.parentElement;
      const q = groups.get(g) || { words: 0, bold: [], still: true }; groups.set(g, q); q.words += r.words; q.still = q.still && isStill(b);
      for (const e of b.querySelectorAll("b,strong")) {
        if (blockOf(e.firstChild || e) !== b && e.closest(BLOCK) !== b) continue; const t = e.textContent.trim(), all = b.textContent.trim();
        if (!t || t.length > all.length * .8 || all.startsWith(t) && /:$|^\s*[:\u2013\u2014-]/.test(t + all.slice(t.length, t.length + 2)) || all.startsWith(t) && b.tagName === "LI") continue;   // a heading or a label stays bold
        q.bold.push(e);
      }
    }
    for (const q of groups.values()) if (q.still) { const lot = q.words >= 40 && q.bold.length * 100 >= self.MisreadChunks.BOLD_LOT * q.words; for (const e of q.bold) if (lot !== e.hasAttribute(BOLD)) { if (lot) e.setAttribute(BOLD, ""); else e.removeAttribute(BOLD); } }
  }
  function whole() {   // back to the page as it was
    if (!gaps) return; gaps.clear(); near.disconnect(); wanted.clear(); touched.clear(); clearTimeout(stillTimer); stillTimer = 0; picked = [];
    document.querySelectorAll("[" + BOLD + "]").forEach(e => e.removeAttribute(BOLD)); CALM.forEach(k => { CSS.highlights.delete(MARK + "-" + k); CSS.highlights.delete(MARK + "-" + k + "-line"); });
  }
  let toReader = true, toReaderAt = -1e9;   // is this page talking to its reader? Looked at again when a mail or chat page moves on
  function lookAtPage() {
    if (performance.now() - toReaderAt < 3000) return;
    toReaderAt = performance.now();
    const main = document.querySelector("main,[role='main'],article") || document.body;
    toReader = self.MisreadRules2.about((main.innerText || "").slice(0, 60000));
  }
  function lineAbove(b) {   // for a list item: the line that introduces the list, such as "You can:"
    const list = b.closest && b.closest("li") && b.closest("ul,ol"), p = list && list.previousElementSibling;
    return p && /^(?:P|DIV|H[1-6]|SPAN)$/.test(p.tagName) ? p.textContent.slice(-300) : "";
  }
  const makeFinder = () => { finder = self.MisreadMine.add(base, prefs(), opposites); findOnce.forget(); keysOnce.forget(); };
  // "not" always gets the "easy to skip" tip, never "Could be read as: now": readers drift from rarer to commoner
  // words, and "not" is far commoner than "now", so the risk is losing "not", not reading "now".
  const NOT = /^not$/i;
  const blocks = new Map();          // block element -> { found: [{ range, for, word, phrase, skip }] }
  let shown = [];                    // the marks drawn now, in page order
  let left = [];                     // careful words found and not marked, as they have no good reason: only for the At a glance list
  let keywords = [];                 // the keywords drawn now, in page order: { kind, text, range }
  let focusAt = -1;
  const dirty = new Set();
  let timer = 0, busy = false, waitingSince = 0;

  const reader = self.MC_READER || null;   // only on the extension's own PDF page
  const host = () => reader ? "" : location.hostname;
  const active = () => settings.on && !settings.off.includes(host()) && document.designMode !== "on";

  // ---- reading the page ----
  function skipped(el) { return !el || el.isContentEditable || el.closest(SKIP); }
  function blockOf(node) { const p = node.parentElement; return p && p.closest(BLOCK); }
  function textNodes(block) {   // the text that belongs to this block and not to a block inside it
    const out = [], walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
      acceptNode: n => !/\S/.test(n.data) || skipped(n.parentElement) || blockOf(n) !== block ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    for (let n = walk.nextNode(); n; n = walk.nextNode()) out.push(n);
    return out;
  }
  function allBlocks(root) {
    const seen = new Set(), walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => !/\S/.test(n.data) || skipped(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    for (let n = walk.nextNode(); n; n = walk.nextNode()) { const b = blockOf(n); if (b) seen.add(b); }
    return seen;
  }

  // ---- finding the words ----
  function around(text, at, len, alike) {   // the look-alike with its neighbours: "not safe"
    const before = text.slice(0, at).match(/([A-Za-z'’]+)[  ]+$/), after = text.slice(at + len).match(/^[  ]+([A-Za-z'’]+)/);
    const word = text.slice(at, at + len), same = /^[A-Z]/.test(word) ? alike[0].toUpperCase() + alike.slice(1) : alike;
    return [before && before[1], same, after && after[1]].filter(Boolean).join(" ");
  }
  function rangeFor(nodes, starts, at, len) {
    const find = off => { let i = starts.length - 1; while (i > 0 && starts[i] > off) i--; return i; };
    const a = find(at), b = find(at + len - 1), r = document.createRange();
    r.setStart(nodes[a], at - starts[a]); r.setEnd(nodes[b], at + len - starts[b]);
    return r;
  }
  function marked(text, m, range) {
    return { range, for: m.for, word: m.word, kind: m.kind, skip: !!m.skip || NOT.test(m.word), phrase: around(text, m.at, m.len, m.for) };
  }
  const wordsIn = t => (t.match(/[A-Za-z']+/g) || []).length;
  function breakUp(b, nodes, text, how, rangeAt, before) {   // where this block's long paragraphs are cut, and its few marks
    // A line break in the page ends a paragraph too: mail often has one long block with empty lines in it
    const from = [0]; let at = 0; nodes.forEach((n, i) => { if (i) { const r = document.createRange(); r.setStartAfter(nodes[i - 1]); r.setEndBefore(n); if (r.cloneContents().querySelector("br")) from.push(at); } at += n.data.length; }); from.push(text.length);
    const out = { cuts: [], marks: [], found: [], words: 0, old: 0 }, ai = settings.unsure && fromAI(b), why = good(), quoted = !!b.closest(QUOTE), asked = !!b.closest(ASKED);
    if (/^H[1-6]$/.test(b.tagName)) return { ...out, words: wordsIn(text) };   // a heading stands out by itself
    for (let i = 0; i + 1 < from.length; i++) {
      const s = from[i], r = chunker.find(text.slice(s, from[i + 1]), { how, reader: toReader, before, keys: settings.keys, unsure: ai, one: settings.one, good: why });
      if (!quoted && !asked) out.cuts.push(...r.cuts.map(c => c + s));
      for (const m of r.marks) out.marks.push({ of: m, good: m.good, kind: m.kind, strength: m.strength, before: out.words + m.before, range: rangeAt(m.at + s, m.end - m.at), text: text.slice(m.at + s, m.end + s).replace(/\s/g, " "), m: m.m && { ...m.m, at: m.m.at + s } });
      for (const m of r.found) if (m.kind !== "unsure") out.found.push({ of: m, kind: m.kind === "not" ? "careful" : "do", text: text.slice(m.at + s, m.end + s).replace(/\s+/g, " "), range: rangeAt(m.at + s, m.end - m.at) });
      out.words += r.words; out.old += r.old;
    }
    return out;
  }
  function reading(text, how, rangeAt, before) {   // one block: its careful words, and its keywords when they are on
    const flat = text.replace(/\s/g, " "), all = settings.keys ? usual.find(text, { how, reader: reader ? undefined : toReader, before }) : { careful: finder.find(text, how).found, keys: [] };
    const marks = all.careful, dos = all.keys.filter(k => k.kind === "do"), why = good(), g = why && why.look(text, { reader: reader ? undefined : toReader, before, dos }), rest = (d, m) => [[d.at, m.at], [m.at + m.len, d.end]].filter(p => p[1] > p[0]).map(p => rangeAt(p[0], p[1] - p[0]));
    const found = marks.map(m => {
      const c = self.SkimWords.careful(flat, m, settings.keys), end = m.at + m.len, order = dos.find(d => d.not && m.at >= d.at && end <= d.end);   // "do not" is marked with the whole instruction it belongs to
      return Object.assign(marked(text, m, rangeAt(m.at, m.len)), {
        good: !g || g.careful(m),
        within: dos.some(d => m.at >= d.at && end <= d.end),   // its words are already in a thing to do, so the list says them once
        bold: rangeAt(c.strong[0], c.strong[1] - c.strong[0]), text: flat.slice(c.at, c.end),
        beside: order ? rest(order, m) : [[c.at, m.at], [end, c.end]].filter(p => p[1] > p[0]).map(p => rangeAt(p[0], p[1] - p[0]))
      });
    });
    const keys = all.keys.map(k => ({ kind: k.kind, text: flat.slice(k.at, k.end), range: rangeAt(k.at, k.end - k.at), good: !g || g.key(k), strength: k.kind === "do" ? self.MisreadMarks.strength(k) : 0, before: k.kind === "do" ? wordsIn(flat.slice(0, k.at)) : 0 }));
    return { found, keys, old: all.old || 0, words: wordsIn(text) };
  }
  const pause = () => new Promise(r => setTimeout(r, 0));
  // Mail sites keep thousands of hidden rows in the page. A hidden block isn't read until the page shows it.
  const unseen = new IntersectionObserver(list => {
    for (const e of list) if (!hidden(e.target)) { unseen.unobserve(e.target); dirty.add(e.target); }
    if (dirty.size && active()) later();
  }, { rootMargin: "1000000px" });
  function hidden(b) { return !!b.checkVisibility && !b.checkVisibility() && getComputedStyle(b).display !== "contents"; }
  async function read(list) {
    const how = levelOf(settings.level).how;
    if (!reader && settings.keys) lookAtPage();
    let since = performance.now(), drawn = 0;
    for (const b of list) {
      if (performance.now() - since > TURN_MS) {   // let the page breathe
        if (performance.now() - drawn > DRAW_MS) { draw(); drawn = performance.now(); }
        await pause(); since = performance.now();
      }
      if (!b.isConnected) { blocks.delete(b); continue; }
      if (!reader && hidden(b)) { blocks.delete(b); unseen.observe(b); continue; }
      if (reader) { const all = reader.pieces(b).map(p => reading(p.text, how, p.range)); let w = 0, old = 0; const keys = []; for (const x of all) { keys.push(...x.keys.map(k => ({ ...k, before: k.before + w }))); w += x.words; old += x.old; } blocks.set(b, { found: all.flatMap(x => x.found), keys, words: w, old }); continue; }
      const nodes = textNodes(b); if (!nodes.length) { blocks.delete(b); continue; }
      const starts = []; let text = "";
      for (const n of nodes) { starts.push(text.length); text += n.data; }
      try {
        const at = (i, len) => rangeFor(nodes, starts, i, len), before = lineAbove(b), rec = reading(text, how, at, before);
        if (breaking()) { const c = breakUp(b, nodes, text, how, at, before); Object.assign(rec, { el: b, nodes, cuts: c.cuts, marks: c.marks, all: c.found, calmWords: c.words, calmOld: c.old }); }
        blocks.set(b, rec);
      } catch (e) { blocks.delete(b); }
    }
    draw();
    return true;
  }

  // ---- drawing the marks ----
  function alive(r) { return !!r && r.startContainer.isConnected && r.endContainer.isConnected && !r.collapsed; }
  function draw() {
    const all = [], keys = [], was = reader && shown[focusAt], list = [];
    for (const [b, rec] of blocks) { if (!b.isConnected) { blocks.delete(b); continue; } list.push([b, rec]); for (const m of rec.found) if (alive(m.range)) all.push(m); for (const k of rec.keys) if (alive(k.range)) keys.push(k); }
    if (list.length > 1) list.sort((x, y) => x[0] === y[0] ? 0 : x[0].compareDocumentPosition(y[0]) & 4 ? -1 : 1);
    all.sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range)); shown = all.filter(m => m.good); left = all.filter(m => !m.good);
    keywords = keys.sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range));
    if (breaking()) { drawBroken(list); return; }
    // Where a page is nearly all orders, the plain ones are thinned out. The At a glance list still has them all.
    if (good()) keywords.forEach(k => { k.quiet = !k.good; }); else { let at = 0, old = 0, other = shown.length; const d = []; for (const [, r] of list) { for (const k of r.keys) if (k.kind !== "do") other++; else if (k.quiet !== true) d.push({ word: at + k.before, strength: k.quiet === false ? 9 : k.strength, k }); at += r.words; old += r.old; }
      const keep = self.MisreadMarks.thin(d, self.MisreadMarks.room(old, other)); d.forEach((x, i) => { x.k.quiet = !keep[i]; }); }
    const look = styleNow(), put = (name, list) => { if (list.length) CSS.highlights.set(name, new Highlight(...list)); else CSS.highlights.delete(name); };
    const words = shown.map(m => m.range), beside = shown.flatMap(m => m.beside).filter(alive), keyed = keywords.filter(k => !k.quiet).map(k => k.range);
    if (look.tint) CSS.highlights.set(MARK, new Highlight(...words)); else CSS.highlights.delete(MARK);
    put(EXTRA[0], look.tint ? beside : []);
    put(EXTRA[1], look.tint ? [] : words.concat(beside));
    put(EXTRA[2], look.bold ? shown.map(m => m.bold).filter(alive).concat(keyed) : []);
    put(EXTRA[3], look.bold ? [] : keyed);
    if (was) focusAt = shown.findIndex(m => m === was || m.range.compareBoundaryPoints(Range.START_TO_START, was.range) === 0);   // pages come and go around it
    if (focusAt >= shown.length) focusAt = -1;
  }
  function drawBroken(list) {   // long text broken up: one mark a chunk at most, and gaps
    const still = list.filter(([b]) => isStill(b)), kept = self.MisreadChunks.page(still.map(([, r]) => ({ marks: r.marks || [], words: r.calmWords || 0, old: r.calmOld || 0 })), self.MisreadMarks.thin, self.MisreadMarks.room), look = styleNow();
    picked = kept.flat().filter(m => alive(m.range));
    shown = picked.filter(m => m.kind === "not").map(m => m.seen = m.seen || Object.assign(marked(m.text, m.m ? { ...m.m, at: Math.max(0, m.text.toLowerCase().indexOf(m.m.word.toLowerCase())) } : { word: "not", for: "", at: 0, len: 1, skip: true }, m.range), { beside: [], text: m.text }));
    for (const k of CALM) { const l = picked.filter(m => m.kind === k).map(m => m.range); for (const [name, on] of [["", look.tint], ["-line", !look.tint]]) if (on && l.length) CSS.highlights.set(MARK + "-" + k + name, new Highlight(...l)); else CSS.highlights.delete(MARK + "-" + k + name); }
    [MARK, ...EXTRA].forEach(n => CSS.highlights.delete(n)); const bold = look.bold ? picked.filter(m => m.kind !== "unsure").map(m => m.range) : []; if (bold.length) CSS.highlights.set(EXTRA[2], new Highlight(...bold));
    if (focusAt >= shown.length) focusAt = -1;
    calmBold(list);
    for (const [b, r] of still) if (r.cuts && r.cuts.length && !gaps.has(b) && !r.asked) { r.asked = true; near.observe(b); }
  }
  // A mark the reader can see: mail sites keep hidden lists and folded messages in the page, and those are not counted
  // or stepped to. The same test as the At a glance list, plus hidden and see-through parents.
  function visible(r) {
    if (!alive(r) || ![...r.getClientRects()].some(x => x.width > 0 && x.height > 0)) return false;
    const el = r.startContainer.parentElement;
    return !el || !el.checkVisibility || el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  }
  function clear() { [MARK, FOCUS, ...EXTRA].forEach(n => CSS.highlights.delete(n)); whole(); shown = []; left = []; keywords = []; focusAt = -1; forget(); hide(); }

  // On a long page, what is on the screen or near it is read first. The rest waits until it is scrolled near, or until
  // something asks about the whole page (the settings window, the keys that go from mark to mark).
  const FIRST = 60, waiting = new Set();
  const soon = new IntersectionObserver(list => {
    const l = []; for (const e of list) if (e.isIntersecting) { soon.unobserve(e.target); if (waiting.delete(e.target)) l.push(e.target); }
    if (l.length && active()) run(l);
  }, { rootMargin: "1800px 0px", scrollMargin: "1800px" });
  let round = 0;   // a new start (another setting) ends a sorting that is still going on
  async function take(list) {
    if (reader || list.length <= FIRST) { run(list); return; }
    const now = [], mine = round; let since = performance.now(); list.forEach(b => waiting.add(b));
    for (const b of list) {
      if (performance.now() - since > TURN_MS) { await pause(); if (mine !== round) return; since = performance.now(); }
      if (!waiting.has(b)) continue;
      if (!b.getClientRects().length && !hidden(b)) { waiting.delete(b); now.push(b); } else soon.observe(b);   // no box of its own, yet shown
    }
    if (now.length) run(now);
  }
  const forget = () => { round++; waiting.clear(); soon.disconnect(); };
  async function readRest() {
    while (waiting.size && active()) { if (busy) { await new Promise(r => setTimeout(r, 30)); continue; } const l = [...waiting]; forget(); await run(l); }
  }
  async function run(list) {
    if (busy) { list.forEach(b => dirty.add(b)); return; }
    busy = true;
    const ok = await read(list);
    busy = false;
    if (ok && dirty.size) later();
  }
  function later() {
    const now = performance.now(); waitingSince = waitingSince || now;
    clearTimeout(timer); timer = setTimeout(() => { waitingSince = 0; const l = [...dirty]; dirty.clear(); if (active()) take(l); }, Math.max(0, Math.min(400, LATEST_MS - (now - waitingSince))));
  }
  function start() {
    if (reader) reader.settings(active(), levelOf(settings.level).how);
    forget(); if (!active()) { clear(); return; }
    take(reader ? reader.blocks() : [...allBlocks(document.body)]);
  }

  // Pages that change after loading: read again only the blocks that changed.
  new MutationObserver(list => {
    if (reader || !active()) return;   // the PDF reader says itself when its text changes
    for (const m of list) {
      const t = m.target;
      if (m.type === "characterData") { const b = blockOf(t); if (b && !skipped(t.parentElement)) { dirty.add(b); touch(b); } continue; }
      if (t.nodeType === 1 && !skipped(t)) { const b = t.closest(BLOCK); if (b) { dirty.add(b); touch(b); } }
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) { const b = blockOf(n); if (b) { dirty.add(b); touch(b); } }
        else if (n.nodeType === 1 && !skipped(n)) { const b = n.closest(BLOCK); if (b) { dirty.add(b); touch(b); } allBlocks(n).forEach(x => { dirty.add(x); touch(x); }); }
      }
    }
    if (dirty.size) later();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  // ---- the look-alike box ----
  const box = document.createElement("misread-catcher-box");
  const shadow = box.attachShadow({ mode: "closed" });
  shadow.innerHTML = `<style>
    :host { all: initial; }
    .tip { position: fixed; z-index: 2147483647; max-width: 320px; padding: 6px 10px; border-radius: 8px; pointer-events: auto;
      font: 600 14px/1.4 "Atkinson Hyperlegible", system-ui, "Segoe UI", sans-serif; color: #e6eef3; background: #0b1b27;
      border: 2px solid #128a99; box-shadow: 0 4px 16px rgba(0,0,0,.35); }
    .tip[hidden] { display: none; }
    .tip b { color: #9fdbe3; }
    .answers { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .answers button { font: inherit; font-size: 13px; color: #e6eef3; background: #0b1b27; border: 2px solid #9fdbe3; border-radius: 6px;
      min-height: 32px; padding: 2px 8px; cursor: pointer; }
    .answers button:hover { background: #12303f; }
    .answers button:focus-visible { outline: 3px solid #9fdbe3; outline-offset: 2px; }
    @media (pointer: coarse) { .answers button { min-height: 44px; } }
    .done { margin-top: 6px; font-weight: 400; }
    .told { position: fixed; z-index: 2147483647; top: 16px; right: 16px; max-width: min(320px, 90vw); padding: 12px 16px; border-radius: 8px; font: 600 16px/1.45 "Atkinson Hyperlegible", system-ui, "Segoe UI", sans-serif; color: #e6eef3; background: #0b1b27; border: 2px solid #9fdbe3; }
    .told[hidden] { display: none; }
    .say { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  </style><div class="tip" hidden></div><div class="told" hidden></div><div class="say" role="status" aria-live="polite"></div>`;
  const tip = shadow.querySelector(".tip"), say = shadow.querySelector(".say");
  document.documentElement.appendChild(box);
  let tipFor = null, hideTimer = 0, focusBefore = null, toldTimer = 0;
  // A short message, for everyone: read out, and shown in the corner for a few seconds
  const toldBox = shadow.querySelector(".told");
  function told(words) { say.textContent = words; toldBox.textContent = words; toldBox.hidden = false; clearTimeout(toldTimer); toldTimer = setTimeout(() => { toldBox.hidden = true; }, 7000); }

  // ---- answers on a mark (only when the reader has turned feedback on) ----
  // Kept in this browser as counts for each pair (src/my-pairs.js): never the sentence, page, address or time.
  const ANSWERS = [["caught", "Caught me"], ["right", "I had it right"], ["bad", "Bad mark"]];
  let saving = Promise.resolve();
  function tally(change) {   // one change at a time, so two quick answers both count
    saving = saving.then(() => new Promise(done => chrome.storage.local.get({ tally: {} }, v => {
      let t = v.tally; try { t = change(t); } catch (e) { done(); return; }
      chrome.storage.local.set({ tally: t }, done);
    })));
    return saving;
  }
  const asking = () => !!settings.feedback && !reader;
  function answers(m) {
    const row = document.createElement("div"); row.className = "answers"; row.setAttribute("role", "group"); row.setAttribute("aria-label", "Did this mark help?");
    if (m.said) { const d = document.createElement("div"); d.className = "done"; d.textContent = "Saved: " + m.said + ". Thank you."; row.append(d); }
    else for (const [said, words] of ANSWERS) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = words;
      b.onclick = () => { m.said = words; tally(t => self.MisreadMine.note(t, m, said)); say.textContent = "Saved: " + words + "."; show(m); back(); };
      row.append(b);
    }
    const stop = document.createElement("button"); stop.type = "button"; stop.textContent = "Stop marking this pair";
    stop.onclick = () => {
      const p = self.MisreadMine.removePair(prefs(), m); told("This pair won't be marked again. Put it back in Feedback and word pairs.");
      back(); hide(); chrome.storage.local.set({ added: p.added || [], removed: p.removed || [] });
    };
    row.append(stop);
    return row;
  }
  function back() { if (focusBefore && focusBefore.isConnected) focusBefore.focus({ preventScroll: true }); focusBefore = null; }
  function answerNow() {   // from the keyboard (Alt+Shift+M): into the open box's buttons; Escape goes back to the page
    if (!asking() || !tipFor || tip.hidden) { told(asking() ? "Open a mark first, with Alt+Shift+N." : "Feedback is off. Turn it on in Feedback and word pairs."); return; }
    const b = tip.querySelector("button"); if (!b) return;
    focusBefore = document.activeElement; b.focus();
  }

  function show(m, speak) {
    const rects = [...m.range.getClientRects()]; if (!rects.length) return;
    const r = rects[0];
    clearTimeout(hideTimer);
    tip.textContent = "";
    if (m.skip) tip.append("Read this word with care: it is easy to skip");   // an order ("Do not take"), or any "not"
    else { tip.append("Could be read as: "); const b = document.createElement("b"); b.textContent = "“" + m.phrase + "”"; tip.append(b); }
    tip.classList.toggle("ask", asking());
    if (asking()) {
      tip.append(answers(m));
      if (!m.counted) { m.counted = true; tally(t => self.MisreadMine.note(t, m, "shown")); }
    }
    tip.hidden = false;
    const h = tip.offsetHeight, w = tip.offsetWidth;
    let top = r.bottom + 6; if (top + h > innerHeight - 4) top = Math.max(4, r.top - h - 6);
    tip.style.top = top + "px"; tip.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 4)) + "px";
    tipFor = m;
    if (speak) say.textContent = "Marked word " + m.word + (m.skip ? ". Read this word with care: it is easy to skip." : ". Could be read as " + m.phrase + ".") +
      (asking() && !m.said ? " To answer, press Alt+Shift+M." : "");
  }
  function hide() { clearTimeout(hideTimer); tip.hidden = true; tipFor = null; }
  // The box waits a moment, so the pointer can move from the word onto it, to read it or to press its buttons
  function hideSoon() { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 450); }
  function markAt(x, y) {
    if (reader) return shown.find(m => [...m.range.getClientRects()].some(r => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1)) || null;   // a link can lie over the words
    const c = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y); if (!c) return null;
    for (const m of shown) {
      if (!m.range.isPointInRange(c.startContainer, c.startOffset)) continue;
      if ([...m.range.getClientRects()].some(r => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1)) return m;
    }
    return null;
  }
  let moveQueued = false, lastX = 0, lastY = 0;
  document.addEventListener("mousemove", e => {
    if (!shown.length) return;
    lastX = e.clientX; lastY = e.clientY;
    if (moveQueued) return; moveQueued = true;
    const onBox = e.composedPath().includes(box);
    requestAnimationFrame(() => {
      moveQueued = false;
      if (onBox) { clearTimeout(hideTimer); return; }   // on the answer buttons
      const m = markAt(lastX, lastY); if (m) { if (m !== tipFor) show(m); else clearTimeout(hideTimer); } else if (tipFor && focusAt < 0 && !tip.contains(shadow.activeElement)) hideSoon();
    });
  }, { passive: true });
  document.addEventListener("pointerup", e => {   // a tap on a touch screen; never stops a link or button working
    if (e.pointerType !== "touch" || !shown.length || e.composedPath().includes(box)) return;
    const m = markAt(e.clientX, e.clientY); if (m) show(m, true); else hide();
  }, { passive: true });
  addEventListener("scroll", () => { if (focusAt < 0) hide(); else if (shown[focusAt]) show(shown[focusAt]); }, { passive: true, capture: true });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && (tipFor || CSS.highlights.has(FOCUS))) { focusAt = -1; CSS.highlights.delete(FOCUS); hide(); back(); } });

  // ---- "You missed this one": the browser's right-click menu (background.js), only while feedback is on ----
  // The word under the pointer, or the first word chosen. Only that one word is kept, as a count.
  let pointed = "";
  document.addEventListener("contextmenu", e => {
    pointed = "";
    if (!asking()) return;
    const c = document.caretRangeFromPoint && document.caretRangeFromPoint(e.clientX, e.clientY);
    if (!c || c.startContainer.nodeType !== 3 || skipped(c.startContainer.parentElement)) return;
    const t = c.startContainer.data, i = c.startOffset;
    const a = t.slice(0, i).match(/[A-Za-z'’]*$/)[0], b = t.slice(i).match(/^[A-Za-z'’]*/)[0];
    pointed = a + b;
  }, { capture: true, passive: true });
  function missed(chosen) {
    if (!asking()) return;
    const w = (String(chosen || "").match(/[A-Za-z]+(?:['’][A-Za-z]+)?/) || [pointed])[0];
    tally(t => self.MisreadMine.missed(t, w)).then(() => { told(w ? "Saved: you missed " + w + ". Thank you." : "Choose one word first."); });
  }

  function step(by) {   // the next or previous mark, from the keyboard
    if (reader) { reader.step(by); return; }   // it knows the marks on pages not drawn yet
    if (waiting.size) { readRest().then(() => step(by)); return; }
    if (!shown.length) { told("No marked words on this page."); return; }
    const n = shown.length; let at = focusAt < 0 ? (by > 0 ? 0 : n - 1) : (focusAt + by + n) % n;
    for (let tries = 0; tries < n && !visible(shown[at].range); tries++) at = (at + by + n) % n;   // skip marks that can't be seen
    if (!visible(shown[at].range)) { told("No marked words on this page."); return; }
    focusAt = at; look(shown[focusAt]);
  }
  function look(m) {   // go to a mark and show its box
    const r = m.range.getBoundingClientRect();
    if (r.top < (reader ? reader.top() : 0) || r.bottom > innerHeight) {
      const el = m.range.startContainer.parentElement;
      if (el) el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    CSS.highlights.set(FOCUS, new Highlight(m.range));
    setTimeout(() => show(m, true), 50);
  }

  // ---- the "At a glance" list in the settings window ----
  let glance = [];
  function glanceList() {   // each thing once, in page order; the window says how many it left out
    const seen = new Set(), why = good();
    // With long text broken up, a chunk shows two marks at most. The list has everything that was found
    const whole = breaking() ? [...blocks.values()].flatMap(r => r.all || []).filter(g => alive(g.range)).sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range)).concat(keywords.filter(k => k.kind !== "do")) : null;
    glance = whole || shown.concat(left).filter(m => !m.within).map(m => ({ kind: "careful", text: m.text, range: m.range, good: m.good })).concat(keywords);
    if (why) {   // marked on the page, or only found? The marked ones first, so a thing that is both is said to be marked
      const drawn = new Set(picked.map(m => m.of)), inside = r => picked.some(m => alive(m.range) && m.range.compareBoundaryPoints(Range.START_TO_START, r) <= 0 && m.range.compareBoundaryPoints(Range.END_TO_END, r) >= 0);
      glance = glance.map(g => ({ kind: g.kind, text: g.text, range: g.range, marked: whole ? g.of ? drawn.has(g.of) : inside(g.range) : !!g.good })).sort((a, b) => b.marked - a.marked);
    }
    glance = glance
      .filter(g => { const k = g.kind + " " + g.text.toLowerCase(); return seen.has(k) || !visible(g.range) ? false : seen.add(k); });
    return glance.map(g => ({ kind: g.kind, text: g.text.replace(/\s+/g, " "), ...(why ? { marked: g.marked } : {}) }));
  }
  function goTo(n) {
    const g = glance[n]; if (!g || !alive(g.range)) return;
    const el = g.range.startContainer.parentElement; if (el) el.scrollIntoView({ block: "center" });
    hide(); focusAt = -1; CSS.highlights.set(FOCUS, new Highlight(g.range));
  }

  // ---- handing a PDF to the reader ----
  // In a tab that shows a PDF, the extension's reader can ask for the file. It is fetched from the PDF's own address,
  // from inside its own tab, so the extension needs no right to read other sites. It comes from the browser's own store
  // of recent files when it can. Messages can only carry words, so the file goes over in parts, as base64.
  const isPdf = document.contentType === "application/pdf";
  if (isPdf) chrome.runtime.onConnect.addListener(async port => {
    if (port.name !== "pdf-file") return;
    let gone = false; port.onDisconnect.addListener(() => { gone = true; });
    try {
      const r = await fetch(location.href, { credentials: "include", cache: "force-cache" });
      if (!r.ok) { port.postMessage({ problem: "The site answered with a problem (number " + r.status + ")." }); return; }
      const size = +r.headers.get("content-length") || 0, from = r.body.getReader();
      for (let c = await from.read(); !c.done && !gone; c = await from.read()) {
        for (let i = 0; i < c.value.length; i += 32768) port.postMessage({ part: btoa(String.fromCharCode(...c.value.subarray(i, i + 32768))), size });
      }
      if (gone) from.cancel(); else port.postMessage({ done: true });
    } catch (e) { if (!gone) port.postMessage({ problem: "The site didn't send it." }); }
  });

  // ---- messages and settings ----
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (!msg) return;
    if (msg.type === "next-mark") step(1);
    else if (msg.type === "answer-mark") answerNow();
    else if (msg.type === "missed") missed(msg.text);
    else if (msg.type === "previous-mark") step(-1);
    else if (msg.type === "go") goTo(msg.n);
    else if (msg.type === "glance") { if (waiting.size) { readRest().then(() => reply(active() ? glanceList() : [])); return true; } reply(active() ? glanceList() : []); }
    else if (msg.type === "state") { const tell = () => reply({ host: host(), marked: reader ? reader.total() : (breaking() ? picked : shown).filter(m => visible(m.range)).length, on: active(), reader: !!reader, pdf: isPdf, address: isPdf ? location.href : "" }); if (waiting.size) { readRest().then(tell); return true; } tell(); }
  });
  if (reader) reader.connect({
    read: list => { if (active()) run(list); },                 // these pages' text is ready, or has changed
    drop: () => { blocks.clear(); clear(); },                    // another PDF is being opened
    here: () => shown[focusAt] || null,                          // the mark being looked at from the keyboard
    marksOf: b => (blocks.get(b) || { found: [] }).found.filter(m => m.good),
    count: text => { const why = good(); if (!why) return null; const g = why.look(text); return finder.find(text, "more").found.filter(g.careful).length; },   // the marks in a paragraph of a page not drawn yet
    look: m => { const i = shown.indexOf(m); if (i >= 0) { focusAt = i; look(m); } return i >= 0; },
    say: words => { say.textContent = words; }
  });
  chrome.storage.local.get(START_ALL, s => { settings = s; makeFinder(); start(); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== "local" || Object.keys(ch).every(k => KEPT.includes(k))) return;
    for (const k in ch) settings[k] = ch[k].newValue;
    makeFinder();
    if (!settings.feedback) { tip.classList.remove("ask"); }
    if (!active()) { if (reader) reader.settings(false); clear(); return; }
    whole(); [MARK, ...EXTRA].forEach(n => CSS.highlights.delete(n)); blocks.clear(); start();
  });
})();
