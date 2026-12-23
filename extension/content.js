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

  const START = self.MC_START_LEVEL, levelOf = name => self.MC_LEVELS.find(l => l.name === name) || self.MC_LEVELS.find(l => l.name === START);
  const EXTRA = ["beside", "line", "bold", "key"].map(n => MARK + "-" + n);   // see marks.css
  const START_ALL = { on: true, level: START, off: [], style: self.MC_START_STYLE, keys: true };
  let settings = { ...START_ALL };
  // A PDF's words are a picture with clear text over it, so bold can't be drawn there: PDFs always get the tint.
  const styleNow = () => reader ? { bold: false, tint: true } : self.MC_STYLES.find(l => l.name === settings.style) || self.MC_STYLES[0];
  const finder = self.MisreadSwaps.add(self.MisreadFinder.turns(self.MC_TURN_WORDS), self.MC_SWAP_WORDS);
  // "not" always gets the "easy to skip" tip, never "Could be read as: now": readers drift from rarer to commoner
  // words, and "not" is far commoner than "now", so the risk is losing "not", not reading "now".
  const NOT = /^not$/i;
  const blocks = new Map();          // block element -> { found: [{ range, for, word, phrase, skip }] }
  let shown = [];                    // the marks drawn now, in page order
  let keywords = [];                 // the keywords drawn now, in page order: { kind, text, range }
  let focusAt = -1;
  const dirty = new Set();
  let timer = 0, busy = false;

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
    return { range, for: m.for, word: m.word, skip: !!m.skip || NOT.test(m.word), phrase: around(text, m.at, m.len, m.for) };
  }
  function reading(text, how, rangeAt) {   // one block: its careful words, and its keywords when they are on
    const marks = finder.find(text, how).found, flat = text.replace(/\s/g, " ");
    const found = marks.map(m => {
      const c = self.SkimWords.careful(flat, m, settings.keys), end = m.at + m.len;
      return Object.assign(marked(text, m, rangeAt(m.at, m.len)), {
        bold: rangeAt(c.strong[0], c.strong[1] - c.strong[0]), text: flat.slice(c.at, c.end),
        beside: [[c.at, m.at], [end, c.end]].filter(p => p[1] > p[0]).map(p => rangeAt(p[0], p[1] - p[0]))
      });
    });
    const keys = !settings.keys ? [] : self.SkimWords.find(flat, marks, { lone: false }).filter(k => k.kind !== "careful")
      .map(k => ({ kind: k.kind, text: flat.slice(k.at, k.end), range: rangeAt(k.at, k.end - k.at) }));
    return { found, keys };
  }
  const pause = () => new Promise(r => setTimeout(r, 0));
  async function read(list) {
    const how = levelOf(settings.level).how;
    let since = performance.now();
    for (const b of list) {
      if (performance.now() - since > TURN_MS) { draw(); await pause(); since = performance.now(); }   // let the page breathe
      if (!b.isConnected) { blocks.delete(b); continue; }
      if (reader) { const all = reader.pieces(b).map(p => reading(p.text, how, p.range)); blocks.set(b, { found: all.flatMap(x => x.found), keys: all.flatMap(x => x.keys) }); continue; }
      const nodes = textNodes(b); if (!nodes.length) { blocks.delete(b); continue; }
      const starts = []; let text = "";
      for (const n of nodes) { starts.push(text.length); text += n.data; }
      try {
        blocks.set(b, reading(text, how, (at, len) => rangeFor(nodes, starts, at, len)));
      } catch (e) { blocks.delete(b); }
    }
    draw();
    return true;
  }

  // ---- drawing the marks ----
  function alive(r) { return !!r && r.startContainer.isConnected && r.endContainer.isConnected && !r.collapsed; }
  function draw() {
    const all = [], keys = [], was = reader && shown[focusAt];
    for (const [b, rec] of blocks) { if (!b.isConnected) { blocks.delete(b); continue; } for (const m of rec.found) if (alive(m.range)) all.push(m); for (const k of rec.keys) if (alive(k.range)) keys.push(k); }
    shown = all.sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range));
    keywords = keys.sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range));
    const look = styleNow(), put = (name, list) => { if (list.length) CSS.highlights.set(name, new Highlight(...list)); else CSS.highlights.delete(name); };
    const words = shown.map(m => m.range), beside = shown.flatMap(m => m.beside).filter(alive), keyed = keywords.map(k => k.range);
    if (look.tint) CSS.highlights.set(MARK, new Highlight(...words)); else CSS.highlights.delete(MARK);
    put(EXTRA[0], look.tint ? beside : []);
    put(EXTRA[1], look.tint ? [] : words.concat(beside));
    put(EXTRA[2], look.bold ? shown.map(m => m.bold).filter(alive).concat(keyed) : []);
    put(EXTRA[3], look.bold ? [] : keyed);
    if (was) focusAt = shown.findIndex(m => m === was || m.range.compareBoundaryPoints(Range.START_TO_START, was.range) === 0);   // pages come and go around it
    if (focusAt >= shown.length) focusAt = -1;
  }
  // A mark the reader can see: mail sites keep hidden lists and folded messages in the page, and those are not counted
  // or stepped to. The same test as the At a glance list, plus hidden and see-through parents.
  function visible(r) {
    if (!alive(r) || ![...r.getClientRects()].some(x => x.width > 0 && x.height > 0)) return false;
    const el = r.startContainer.parentElement;
    return !el || !el.checkVisibility || el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  }
  function clear() { [MARK, FOCUS, ...EXTRA].forEach(n => CSS.highlights.delete(n)); shown = []; keywords = []; focusAt = -1; hide(); }

  async function run(list) {
    if (busy) { list.forEach(b => dirty.add(b)); return; }
    busy = true;
    const ok = await read(list);
    busy = false;
    if (ok && dirty.size) later();
  }
  function later() { clearTimeout(timer); timer = setTimeout(() => { const l = [...dirty]; dirty.clear(); if (active()) run(l); }, 400); }
  function start() {
    if (reader) reader.settings(active(), levelOf(settings.level).how);
    if (!active()) { clear(); return; }
    run(reader ? reader.blocks() : [...allBlocks(document.body)]);
  }

  // Pages that change after loading: read again only the blocks that changed.
  new MutationObserver(list => {
    if (reader || !active()) return;   // the PDF reader says itself when its text changes
    for (const m of list) {
      const t = m.target;
      if (m.type === "characterData") { const b = blockOf(t); if (b && !skipped(t.parentElement)) dirty.add(b); continue; }
      if (t.nodeType === 1 && !skipped(t)) { const b = t.closest(BLOCK); if (b) dirty.add(b); }
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) { const b = blockOf(n); if (b) dirty.add(b); }
        else if (n.nodeType === 1 && !skipped(n)) { const b = n.closest(BLOCK); if (b) dirty.add(b); allBlocks(n).forEach(x => dirty.add(x)); }
      }
    }
    if (dirty.size) later();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  // ---- the look-alike box ----
  const box = document.createElement("misread-catcher-box");
  const shadow = box.attachShadow({ mode: "closed" });
  shadow.innerHTML = `<style>
    :host { all: initial; }
    .tip { position: fixed; z-index: 2147483647; max-width: 320px; padding: 6px 10px; border-radius: 8px; pointer-events: none;
      font: 600 14px/1.4 "Atkinson Hyperlegible", system-ui, "Segoe UI", sans-serif; color: #e6eef3; background: #0b1b27;
      border: 2px solid #128a99; box-shadow: 0 4px 16px rgba(0,0,0,.35); }
    .tip[hidden] { display: none; }
    .tip b { color: #9fdbe3; }
    .say { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  </style><div class="tip" hidden></div><div class="say" role="status" aria-live="polite"></div>`;
  const tip = shadow.querySelector(".tip"), say = shadow.querySelector(".say");
  document.documentElement.appendChild(box);
  let tipFor = null;

  function show(m, speak) {
    const rects = [...m.range.getClientRects()]; if (!rects.length) return;
    const r = rects[0];
    tip.textContent = "";
    if (m.skip) tip.append("Read this word with care: it is easy to skip");   // an order ("Do not take"), or any "not"
    else { tip.append("Could be read as: "); const b = document.createElement("b"); b.textContent = "“" + m.phrase + "”"; tip.append(b); }
    tip.hidden = false;
    const h = tip.offsetHeight, w = tip.offsetWidth;
    let top = r.bottom + 6; if (top + h > innerHeight - 4) top = Math.max(4, r.top - h - 6);
    tip.style.top = top + "px"; tip.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 4)) + "px";
    tipFor = m;
    if (speak) say.textContent = "Marked word " + m.word + (m.skip ? ". Read this word with care: it is easy to skip." : ". Could be read as " + m.phrase + ".");
  }
  function hide() { tip.hidden = true; tipFor = null; }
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
    requestAnimationFrame(() => { moveQueued = false; const m = markAt(lastX, lastY); if (m) { if (m !== tipFor) show(m); } else if (tipFor && focusAt < 0) hide(); });
  }, { passive: true });
  document.addEventListener("pointerup", e => {   // a tap on a touch screen; never stops a link or button working
    if (e.pointerType !== "touch" || !shown.length) return;
    const m = markAt(e.clientX, e.clientY); if (m) show(m, true); else hide();
  }, { passive: true });
  addEventListener("scroll", () => { if (focusAt < 0) hide(); else if (shown[focusAt]) show(shown[focusAt]); }, { passive: true, capture: true });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && (tipFor || CSS.highlights.has(FOCUS))) { focusAt = -1; CSS.highlights.delete(FOCUS); hide(); } });

  function step(by) {   // the next or previous mark, from the keyboard
    if (reader) { reader.step(by); return; }   // it knows the marks on pages not drawn yet
    if (!shown.length) { say.textContent = "No marked words on this page."; return; }
    const n = shown.length; let at = focusAt < 0 ? (by > 0 ? 0 : n - 1) : (focusAt + by + n) % n;
    for (let tries = 0; tries < n && !visible(shown[at].range); tries++) at = (at + by + n) % n;   // skip marks that can't be seen
    if (!visible(shown[at].range)) { say.textContent = "No marked words on this page."; return; }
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
    const seen = new Set();
    glance = shown.map(m => ({ kind: "careful", text: m.text, range: m.range })).concat(keywords)
      .filter(g => { const k = g.kind + " " + g.text.toLowerCase(); return seen.has(k) || !visible(g.range) ? false : seen.add(k); });
    return glance.map(g => ({ kind: g.kind, text: g.text.replace(/\s+/g, " ") }));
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
    else if (msg.type === "previous-mark") step(-1);
    else if (msg.type === "go") goTo(msg.n);
    else if (msg.type === "glance") reply(active() ? glanceList() : []);
    else if (msg.type === "state") reply({ host: host(), marked: reader ? reader.total() : shown.filter(m => visible(m.range)).length, on: active(), reader: !!reader, pdf: isPdf, address: isPdf ? location.href : "" });
  });
  if (reader) reader.connect({
    read: list => { if (active()) run(list); },                 // these pages' text is ready, or has changed
    drop: () => { blocks.clear(); clear(); },                    // another PDF is being opened
    here: () => shown[focusAt] || null,                          // the mark being looked at from the keyboard
    marksOf: b => (blocks.get(b) || { found: [] }).found,
    look: m => { const i = shown.indexOf(m); if (i >= 0) { focusAt = i; look(m); } return i >= 0; },
    say: words => { say.textContent = words; }
  });
  chrome.storage.local.get(START_ALL, s => { settings = s; start(); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== "local") return;
    for (const k in ch) settings[k] = ch[k].newValue;
    if (!active()) { if (reader) reader.settings(false); clear(); return; }
    blocks.clear(); start();
  });
})();
