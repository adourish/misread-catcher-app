/* The calm view: one message or article from the page, over the page, with everything else gone.

   - It is our own window (a real dialog in a closed shadow root) with a copy of the words. The page is not changed, can't
     see the words here or change them, and is where it was when the view closes.
   - src/calm-read.js reads the words and checks them against the browser's own list. "All the words are here" shows only
     when they are the same. If anything is missing, the view says so.
   - Where to split and what to mark come from the same rules as on the page (src/chunks.js).
   - Nothing read is saved or sent. Kept in this browser: the choices under Aa. The place you were reading at is kept in
     memory only, until the page is closed.
   - Listen uses only voices that work offline on this computer. Voices that send the words to a server are left out. */
(() => {
  "use strict";
  const shared = self.MC_SHARED, READ = self.MisreadCalmRead, RULES = self.MisreadRules2; if (!shared || !READ) return;
  const SHARED = self.MC_READING, THEMES = SHARED.themes, SIZES = SHARED.sizes, SPACES = SHARED.spacings, FONTS = SHARED.fonts;   // the same choices as in the other apps
  const MARKS = ["None", "One in each part", "Up to two in each part"], START = { calmTheme: SHARED.theme, calmSize: SHARED.size, calmSpace: SHARED.spacing, calmFont: FONTS[0].key, calmMarks: 2, calmSeen: 0 };
  const of = (list, key, first) => list.find(x => x.key === key) || list.find(x => x.key === first) || list[0];
  // The typefaces come with the extension. They are read from it, never from the internet
  const had = new Set(); function font(f) { for (const [family, weight, file] of f.files) if (!had.has(file)) { had.add(file); chrome.runtime.sendMessage({ type: "font", file }).then(b => { if (!b) return; const raw = atob(b), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); return new FontFace(family, u, { weight }).load().then(x => document.fonts.add(x)); }).catch(() => had.delete(file)); } }
  const ARRIVING_MS = 2500, places = new Map();
  let look = { ...START }, open = null;

  // ---- colours: from the style guide, where every pair is checked (faded words at least 4.5 to 1, lines 3 to 1) ----
  const chosen = () => of(THEMES, look.calmTheme, SHARED.theme);
  const theme = () => { const t = chosen(); return t.back ? t : THEMES.find(x => x.key === (matchMedia("(prefers-color-scheme: dark)").matches ? t.dark : t.light)); };

  const CSS = `
    :host { all: initial; }
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }
    dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; color: var(--ink); background: var(--back);
      font-family: var(--font); font-size: medium; line-height: 1.45; text-align: start; overflow: hidden; }
    dialog[open] { display: flex; flex-direction: column; }
    dialog::backdrop { background: var(--back); }
    .top, .foot { background: var(--panel); display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 6px 16px; flex: none; }
    .top { border-bottom: 1px solid var(--edge); } .foot { border-top: 1px solid var(--edge); }
    h1 { font-size: 1.05em; margin: 0; flex: 1 1 8em; }
    button { font: inherit; color: var(--ink); background: transparent; border: 2px solid var(--edge); border-radius: 8px; min-height: 44px; min-width: 44px; padding: 4px 12px; cursor: pointer; }
    button:hover { border-color: var(--cyan); }
    button[aria-pressed="true"], button[aria-expanded="true"] { border-color: var(--cyan); font-weight: 700; box-shadow: inset 0 0 0 1px var(--cyan); }
    button[aria-pressed="true"]::before { content: "\\2713\\00a0" / ""; }
    button[disabled] { cursor: default; border-style: dashed; color: var(--faded); }
    :focus-visible { outline: 3px solid var(--cyan); outline-offset: 2px; } .page:focus-visible { outline-offset: -4px; } .words:focus { outline: none; }
    .aa { flex: none; max-height: 45%; overflow: auto; background: var(--panel); border-bottom: 1px solid var(--edge); padding: 8px 16px 12px; }
    .aa div { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0; } .aa div > span { flex: 0 0 6.5em; font-weight: 700; } .aa p { margin: 8px 0 0; }
    .warn { flex: none; margin: 0; padding: 8px 16px; border: 3px dashed var(--magenta); font-weight: 700; } .warn:empty { padding: 0; border: 0; } .warn.soft:not(:empty) { border: 0; border-bottom: 3px dotted var(--yellow); }
    .page { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; }
    .words { max-width: 38em; margin: 0 auto; padding: 20px 24px 40vh; font-size: var(--size); line-height: var(--leading); overflow-wrap: break-word; }
    .part { display: block; position: relative; margin: 0 0 var(--gap); padding: 2px 0 2px 16px; border-inline-start: ${SHARED.bar}px solid transparent; white-space: pre-line; cursor: pointer; }
    .words.focusing .part { color: var(--faded); } .words.focusing .part.here { color: var(--ink); background: var(--focus); border-inline-start-color: var(--cyan); }
    .part.h { font-weight: 700; font-size: 1.12em; margin-top: calc(var(--gap) * 1.4); }
    .part.li { margin-inline-start: calc((var(--depth) - 1) * 1.4em); padding-inline-start: calc(16px + 1.7em); }
    .part.li[data-mark]::before { content: attr(data-mark); position: absolute; inset-inline-start: 16px; min-width: 1.4em; }
    .part.quoted { padding-inline-start: 32px; } .part.quoted::after { content: ""; position: absolute; inset: 2px auto 2px 18px; border-inline-start: 2px dotted var(--edge); } .part.li.quoted { padding-inline-start: calc(32px + 1.7em); } .part.li.quoted::before { inset-inline-start: 32px; }
    .part.pre { white-space: pre-wrap; } .part.pre, code { font-family: ui-monospace, Consolas, monospace; font-size: .92em; }
    .part.note { font-style: italic; cursor: default; }
    b { font-weight: 700; } .quiet b { font-weight: inherit; } i { font-style: italic; }
    a { color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
    .do { border-bottom: 3px solid var(--yellow); } .not { border-bottom: 3px dashed var(--cyan); background: color-mix(in srgb, var(--cyan) var(--tint), transparent); } .focusing .part:not(.here) .not { background: none; } .unsure { border-bottom: 3px dotted var(--magenta); }
    .do, .not, .unsure { box-decoration-break: clone; -webkit-box-decoration-break: clone; padding-bottom: 1px; }
    .scroll { overflow-x: auto; } table { border-collapse: collapse; white-space: normal; } td, th { border: 1px solid var(--edge); padding: 6px 10px; text-align: start; vertical-align: top; } td p, th p { margin: 0; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .place { font-weight: 700; } .grow { flex: 1 1 auto; } .key { flex-basis: 100%; margin: 0; }
    @media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; transition: none !important; animation: none !important; } }
    @media (forced-colors: active) { .part.here { border-inline-start-color: Highlight !important; } .words.focusing .part { color: GrayText; } .words.focusing .part.here { color: CanvasText; } }
    @media (max-width: 480px), (max-height: 420px) { dialog { overflow: auto; } dialog[open] { display: block; } .page { overflow: visible; } .aa { max-height: none; } .words { padding: 12px 12px 30vh; } .top, .foot { padding: 6px 10px; } .foot { position: static; } }
  `;
  const KEY = "Solid line: something to do. Dashed line with a light fill: what not to do, or what can't be done. Dotted line: the writer isn't sure, look twice. Some important things are missed, so a part with no line can still matter.";
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  // No long text: say so where it can be seen, for a few seconds
  function tell(text) {
    const host = document.createElement("misread-catcher-calm"), s = host.attachShadow({ mode: "closed" }), t = theme(), p = el("p", "", text), st = el("style"); p.setAttribute("role", "status");
    st.textContent = `:host { all: initial; } p { position: fixed; z-index: 2147483647; top: 16px; right: 16px; max-width: min(320px, 90vw); margin: 0; padding: 12px 16px; font: 600 16px/1.45 system-ui, "Segoe UI", sans-serif; color: ${t.ink}; background: ${t.back}; border: 2px solid ${t.cyan}; border-radius: 8px; }`;
    s.append(st); document.documentElement.append(host); s.append(p); setTimeout(() => host.remove(), 6000);
  }
  function show(what) {
    if (open) { open.close(); return; }
    const v = open = { root: what.root, range: what.range, parts: [], here: -1, speaking: false, stopped: false }, back = document.activeElement, at = [scrollX, scrollY], inner = [];
    for (let e = what.root; e; e = e.parentElement) if (e.scrollTop) inner.push([e, e.scrollTop]);
    const host = document.createElement("misread-catcher-calm"), shadow = host.attachShadow({ mode: "closed" }), style = el("style"); style.textContent = CSS;
    const box = el("dialog"); box.setAttribute("aria-labelledby", "name"); shadow.append(style, box);
    const button = (text, says) => { const b = el("button", "", text); b.type = "button"; if (says) b.setAttribute("aria-label", says); return b; };
    const top = el("div", "top"), name = el("h1", "", "Calm view"), aaB = button("Aa", "Aa: theme, size, spacing, typeface and marks"), listen = button("Listen"), shut = button("Close"); name.id = "name"; aaB.setAttribute("aria-expanded", "false"); aaB.setAttribute("aria-controls", "aa"); top.append(name, aaB, listen, shut);
    const aa = el("div", "aa"); aa.id = "aa"; aa.hidden = true; const warn = el("p", "warn"); warn.setAttribute("role", "status"); warn.setAttribute("aria-live", "polite");
    const page = el("div", "page"), words = el("div", "words"); page.tabIndex = 0; page.setAttribute("role", "region"); page.setAttribute("aria-label", "The text, in parts"); words.tabIndex = -1; page.append(words);
    const foot = el("div", "foot"), prev = button("Back", "Back: the part before"), next = button("Next", "Next part"), place = el("span", "place"), whole = el("span", "whole"), key = el("p", "key", KEY), say = el("div", "sr"); say.setAttribute("aria-live", "polite"); say.setAttribute("role", "status");
    foot.append(prev, place, next, el("span", "grow"), whole, key); box.append(top, aa, warn, page, foot, say);

    // ---- the words ----
    function build() {
      const got = READ.read(v.root, v.range), text = got.blocks.map(b => b.text).join("\n"); if (!got.words) return false;
      const reader = RULES.about(text), ai = shared.fromAI(v.root) && shared.settings().unsure, bolds = got.blocks.reduce((n, b) => n + b.runs.filter(r => r.bold && r.end - r.at < b.text.length * .8).length, 0), parts = [];
      words.classList.toggle("quiet", bolds * 100 >= self.MisreadChunks.BOLD_LOT * got.words && got.words > 40);
      const rules = []; let before = "";
      for (const b of got.blocks) {
        const r = /^(?:p|li)$/.test(b.kind) ? shared.chunker.find(b.text, { how: "more", good: shared.good(), reader, before: b.kind === "li" ? before : "", keys: true, unsure: ai, one: look.calmMarks === 1 }) : { cuts: [], marks: [], words: READ.wordsOf(b.text).length, old: 0 };
        rules.push(r); if (b.kind !== "li" && b.text) before = b.text.slice(-300);
      }
      const marks = look.calmMarks ? self.MisreadChunks.page(rules, self.MisreadMarks.thin, self.MisreadMarks.room) : rules.map(() => []);
      got.blocks.forEach((b, i) => {
        const cut = [0, ...rules[i].cuts, b.text.length];
        for (let j = 0; j + 1 < cut.length; j++) parts.push({ b, i, from: cut[j], to: cut[j + 1], marks: marks[i].filter(m => m.at >= cut[j] && m.at < cut[j + 1]), key: [i, cut[j], b.kind, b.quoted, b.says || "", b.kind === "table" ? b.text : b.text.slice(cut[j], cut[j + 1]), marks[i].map(m => m.at + "-" + m.end).join()].join("|") });
      });
      // Only what is new or changed is drawn again, so nothing jumps while an answer is arriving
      let same = 0; while (same < parts.length && same < v.parts.length && parts[same].key === v.parts[same].key) { parts[same].el = v.parts[same].el; same++; }
      v.parts.slice(same).forEach(p => p.el.remove()); parts.slice(same).forEach(p => { p.el = draw(p); words.append(p.el); }); v.parts = parts; v.got = got; v.text = text; parts.forEach((p, n) => { p.el.dataset.n = n; });
      v.real = parts.filter(p => p.b.kind !== "note"); if (v.here >= v.real.length) v.here = -1;
      // Counted again from what is really on the screen here
      v.shown = READ.wordsOf(v.real.map(p => plain(p.el)).join(" ")).join(" ") === READ.wordsOf(text).join(" ");
      return true;
    }
    const plain = e => { const c = e.cloneNode(true); c.querySelectorAll(".sr").forEach(x => x.remove()); c.querySelectorAll("td,th").forEach(x => x.append(" ")); return c.textContent; };
    function draw(p) {
      const b = p.b, e = el(b.kind === "table" ? "div" : "p", "part " + b.kind + (b.quoted ? " quoted" : "")); if (b.kind === "li") e.style.setProperty("--depth", b.depth || 1);
      if (b.kind === "h") { e.setAttribute("role", "heading"); e.setAttribute("aria-level", Math.min(6, Math.max(2, b.level || 2))); }
      if (b.kind === "note") { e.textContent = b.says; return e; }
      if (b.kind === "li" && b.mark && !p.from) e.dataset.mark = b.mark;
      if (b.kind === "table") {
        const s = el("div", "scroll"), t = el("table"); s.tabIndex = 0; s.setAttribute("role", "region"); s.setAttribute("aria-label", "Table");
        for (const r of b.rows) { const tr = el("tr"); for (const c of r.cells) { const td = el(c.head ? "th" : "td"); if (c.head) td.scope = r.head ? "col" : "row"; if (c.span > 1) td.colSpan = c.span; c.blocks.forEach(x => { const q = el("p"); fill(q, x, 0, x.text.length, []); td.append(q); }); tr.append(td); } t.append(tr); }
        s.append(t); e.append(s); return e;
      }
      fill(e, b, p.from, p.to, p.marks); return e;
    }
    const NAMES = Object.fromEntries(Object.entries(SHARED.marks).map(([k, m]) => [k, m.spoken + " "]));
    function fill(e, b, from, to, marks) {
      const edges = [...new Set([from, to, ...b.runs.flatMap(r => [r.at, r.end]), ...marks.flatMap(m => [m.at, m.end])])].filter(x => x >= from && x <= to).sort((x, y) => x - y); let mark = null, holder = e, link = null, linkFor = null;
      for (let k = 0; k + 1 < edges.length; k++) {
        const x = edges[k], y = edges[k + 1], m = marks.find(q => q.at <= x && y <= q.end) || null, r = b.runs.find(q => q.at <= x && y <= q.end) || {};
        if (m !== mark) { mark = m; linkFor = null; if (m) { holder = el("span", m.kind); holder.append(el("span", "sr", NAMES[m.kind])); e.append(holder); } else holder = e; }
        if (r.a !== linkFor) { linkFor = r.a || null; if (linkFor) { link = anchor(linkFor); holder.append(link); } }
        let n = document.createTextNode(b.text.slice(x, y)); if (r.code) { const c = el("code"); c.append(n); n = c; } if (r.italic) { const c = el("i"); c.append(n); n = c; } if (r.bold && b.kind !== "h") { const c = el("b"); c.append(n); n = c; }
        (linkFor ? link : holder).append(n);
        if (m && y === m.end) holder.append(el("span", "sr", " (end)"));
      }
    }
    // A link opens in a new tab, so the place here is kept. A link that is really a button of the page is pressed there instead
    function anchor(a) {
      const l = el("a"), real = /^(?:https?|mailto|tel):/i.test(a.href) && !/^#/.test(a.getAttribute("href") || ""); l.href = real ? a.href : "#"; if (real) { l.target = "_blank"; l.rel = "noopener noreferrer"; }
      else l.addEventListener("click", ev => { ev.preventDefault(); v.close(); if (a.isConnected) a.click(); }); return l;
    }

    // ---- focus ----
    function focus(n, move) {
      v.real.forEach((p, i) => { p.el.classList.toggle("here", i === n); if (i === n) p.el.setAttribute("aria-current", "true"); else p.el.removeAttribute("aria-current"); });
      v.here = n; words.classList.toggle("focusing", n >= 0); foots(); if (n >= 0 && move) v.real[n].el.scrollIntoView({ block: "center", behavior: "auto" });
      places.set(v.text.slice(0, 200), n);
      if (n >= 0 && !v.speaking) say.textContent = (n + 1) + " of " + v.real.length + ". " + words_(v.real[n]);
    }
    const words_ = p => plain(p.el).replace(/\s+/g, " ").trim();
    function foots() {
      place.textContent = v.here >= 0 ? (v.here + 1) + " of " + v.real.length : v.real.length + (v.real.length === 1 ? " part" : " parts"); prev.disabled = v.here <= 0; next.disabled = v.here >= v.real.length - 1;
      const bad = v.got.missing.length || !v.shown; whole.textContent = !bad && !v.got.part && !v.arriving && !v.lost ? "All the words are here" : "";
      const s = v.lost ? "The page has changed. This is the text as it was." : v.arriving ? "Still arriving: new words are added at the end." : bad ? "Some text is missing here. Check the original." : v.got.part ? "Part of the text only: the page shows only some of it." : "";
      warn.classList.toggle("soft", !!v.arriving && !v.lost); if (warn.textContent !== s) warn.textContent = s;   // the box is always there, so a screen reader hears the words change
    }
    const step = by => { const n = v.here < 0 ? (by > 0 ? 0 : -1) : v.here + by; if (n < 0 || n >= v.real.length) return; focus(n, true); if (v.speaking) speak(); };
    prev.onclick = () => step(-1); next.onclick = () => step(1);
    words.addEventListener("click", e => { if (e.composedPath().some(x => x.tagName === "A") || String(shadow.getSelection ? shadow.getSelection() : "").trim()) return; const p = e.composedPath().find(x => x.classList && x.classList.contains("part")), n = v.real.findIndex(q => q.el === p); if (n < 0) return; focus(n === v.here && !v.speaking ? -1 : n, false); if (v.speaking) speak(); });

    // ---- Listen: this computer's own voices only ----
    const voices = () => (self.speechSynthesis ? speechSynthesis.getVoices() : []).filter(x => x.localService === true);
    function voice() { const l = (document.documentElement.lang || navigator.language || "en").slice(0, 2).toLowerCase(), all = voices(); return all.find(x => x.lang.toLowerCase().startsWith(l) && x.default) || all.find(x => x.lang.toLowerCase().startsWith(l)) || null; }
    function speak() {
      if (v.here < 0) focus(0, true); speechSynthesis.cancel(); const n = v.here, u = new SpeechSynthesisUtterance(words_(v.real[n])), x = voice(); if (!x) { stop(); return; } u.voice = x; u.lang = x.lang; v.now = u;
      u.onend = () => { if (v.now !== u || !v.speaking) return; if (n + 1 < v.real.length) { focus(n + 1, true); speak(); } else stop(); }; u.onerror = () => { if (v.now === u) stop(); }; speechSynthesis.speak(u);
    }
    function stop() { v.speaking = false; v.now = null; if (self.speechSynthesis) speechSynthesis.cancel(); listen.textContent = "Listen"; }
    function able() { const x = voice(); listen.disabled = !x; v.noVoice = x ? "" : "Listen is off: this computer has no voice for this language that works offline. Other voices would send the words to a server."; if (v.voiceNote) { v.voiceNote.textContent = v.noVoice; v.voiceNote.hidden = !v.noVoice; } }
    listen.onclick = () => { if (v.speaking) { stop(); return; } v.speaking = true; listen.textContent = "Stop"; say.textContent = ""; speak(); };
    const hush = () => { if (document.hidden && v.speaking) stop(); }; document.addEventListener("visibilitychange", hush);

    // ---- Aa ----
    function choices(label, names, get, set) {
      const row = el("div"), l = el("span", "", label); l.id = "l-" + label; row.setAttribute("role", "group"); row.setAttribute("aria-labelledby", l.id); row.append(l);
      const all = names.map((n, i) => { const b = button(n); b.onclick = () => { set(i); chrome.storage.local.set(Object.fromEntries(Object.keys(START).map(k => [k, look[k]]))); dress(); all.forEach((x, j) => x.setAttribute("aria-pressed", String(j === get()))); }; b.setAttribute("aria-pressed", String(i === get())); row.append(b); return b; }); aa.append(row);
    }
    choices("Theme", THEMES.map(t => t.name), () => THEMES.indexOf(chosen()), i => { look.calmTheme = THEMES[i].key; });
    choices("Text size", SIZES.map(x => x.name), () => SIZES.indexOf(of(SIZES, look.calmSize, SHARED.size)), i => { look.calmSize = SIZES[i].key; });
    choices("Spacing", SPACES.map(x => x.name), () => SPACES.indexOf(of(SPACES, look.calmSpace, SHARED.spacing)), i => { look.calmSpace = SPACES[i].key; });
    choices("Typeface", FONTS.map(x => x.name), () => FONTS.indexOf(of(FONTS, look.calmFont, FONTS[0].key)), i => { look.calmFont = FONTS[i].key; });
    choices("Marks", MARKS, () => look.calmMarks, i => { look.calmMarks = i; const n = v.here; build(); focus(n, false); });
    const level = shared.level(); aa.append(el("p", "", "Marks here say how many. Which ones is in the settings window, now: " + (level.says || level.name) + ".")); aa.append(el("p", "", KEY)); v.voiceNote = el("p"); aa.append(v.voiceNote); aa.append(el("p", "", "Keys: Down and Up go from part to part. Escape closes."));
    aaB.onclick = () => { aa.hidden = !aa.hidden; aaB.setAttribute("aria-expanded", String(!aa.hidden)); };
    function dress() {
      const t = theme(), set = (k, x) => box.style.setProperty(k, x); for (const k of ["back", "ink", "faded", "focus", "panel", "edge", "cyan", "yellow", "magenta"]) set("--" + k, t[k]); set("--tint", SHARED.tint * 100 + "%"); box.style.colorScheme = t.scheme;
      const sp = of(SPACES, look.calmSpace, SHARED.spacing), f = of(FONTS, look.calmFont); set("--size", of(SIZES, look.calmSize, SHARED.size).text / 16 + "em"); set("--leading", sp.line); set("--gap", sp.gap + "px"); set("--font", f.css); font(f);
    }

    // ---- copying gives the page's own words: a part in the middle of a paragraph is not a new line ----
    shadow.addEventListener("copy", e => {
      const s = shadow.getSelection ? shadow.getSelection() : getSelection(); if (!s || !s.rangeCount || s.isCollapsed) return; const r = s.getRangeAt(0); let out = "", last = null;
      for (const p of v.real) { if (!r.intersectsNode(p.el)) continue; const q = document.createRange(); q.selectNodeContents(p.el); if (r.compareBoundaryPoints(Range.START_TO_START, q) > 0) q.setStart(r.startContainer, r.startOffset); if (r.compareBoundaryPoints(Range.END_TO_END, q) < 0) q.setEnd(r.endContainer, r.endOffset);
        const f = document.createElement("div"); f.append(q.cloneContents()); f.querySelectorAll(".sr").forEach(x => x.remove()); f.querySelectorAll("tr").forEach(tr => { [...tr.cells].slice(0, -1).forEach(c => c.append("\t")); tr.append("\n"); }); const t = f.textContent; if (!t.trim()) continue;
        out += (last ? last.i === p.i ? (/\s$/.test(out) ? "" : " ") : p.b.kind === "li" && last.b.kind === "li" ? "\n" : "\n\n" : "") + (last && last.i === p.i ? t : t.replace(/\s+$/, m => /\n/.test(m) ? "" : m)); last = p; }
      if (!out) return; e.clipboardData.setData("text/plain", out); e.preventDefault(); e.stopPropagation();
    });

    // ---- keys: only here, so the page's own shortcuts don't answer ----
    box.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); v.close(); return; }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) { step(e.key === "ArrowDown" ? 1 : -1); e.preventDefault(); }
      else if ((e.key === "a" || e.key === "A") && (e.ctrlKey || e.metaKey) && shadow.getSelection) { shadow.getSelection().selectAllChildren(words); e.preventDefault(); } e.stopPropagation();
    });
    for (const k of ["keyup", "keypress", "wheel", "touchmove", "click", "mousedown", "mouseup", "mousemove", "pointerdown", "pointerup", "contextmenu"]) box.addEventListener(k, e => e.stopPropagation(), { passive: true });
    box.addEventListener("cancel", e => { e.preventDefault(); v.close(); });

    // ---- an answer still arriving ----
    let timer = 0, still = 0;
    const seen = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(again, 300); });
    function again() {
      if (open !== v || v.range) return; const start = v.text.slice(0, 200).trimEnd(); if (!v.root.isConnected) { const m = READ.pick(null), t = m && READ.read(m); if (m && t.blocks.map(b => b.text).join("\n").startsWith(start.slice(0, 80))) { v.root = m; watch(); } else { v.lost = true; foots(); return; } }
      const was = v.text, now = READ.read(v.root).blocks.map(b => b.text).join("\n"); if (now === was) return; if (!now.startsWith(start.slice(0, 80))) { v.lost = true; foots(); return; }
      v.lost = false; v.arriving = now.length > was.length; const n = v.here; build(); if (n >= 0) { v.here = n; v.real.forEach((p, i) => p.el.classList.toggle("here", i === n)); } foots(); clearTimeout(still); still = setTimeout(() => { v.arriving = false; build(); foots(); say.textContent = whole.textContent; }, ARRIVING_MS);
    }
    function watch() { seen.disconnect(); if (v.range) return; seen.observe(v.root.parentElement || v.root, { childList: true, subtree: true, characterData: true }); }

    v.close = () => {
      if (open !== v) return; open = null; stop(); seen.disconnect(); clearTimeout(timer); clearTimeout(still); document.removeEventListener("visibilitychange", hush); if (self.speechSynthesis) speechSynthesis.removeEventListener("voiceschanged", able);
      box.close(); host.remove(); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); inner.forEach(([e, y]) => { if (e.isConnected) e.scrollTop = y; }); if (scrollX !== at[0] || scrollY !== at[1]) scrollTo({ left: at[0], top: at[1], behavior: "instant" });
    };
    shut.onclick = v.close;
    if (!build()) { open = null; return false; }
    dress(); document.documentElement.append(host); box.showModal(); words.focus({ preventScroll: true });
    if (self.speechSynthesis) { able(); speechSynthesis.addEventListener("voiceschanged", able); } else listen.disabled = true;
    key.hidden = look.calmSeen >= 3; if (look.calmSeen < 3) { look.calmSeen++; chrome.storage.local.set({ calmSeen: look.calmSeen }); }
    const was = places.get(v.text.slice(0, 200)); foots(); if (was >= 0 && was < v.real.length) focus(was, true); else page.scrollTop = 0; watch();
    return true;
  }

  // Opened from the settings window, the keys Alt+Shift+C, or the right-click menu
  let pointed = null; document.addEventListener("contextmenu", e => { pointed = e.composedPath()[0]; if (pointed && pointed.nodeType !== 1) pointed = pointed.parentElement; }, { capture: true, passive: true });
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (!msg || msg.type !== "calm-view") return;
    chrome.storage.local.get(START, s => {
      look = { ...START, ...s }; let ok = true; if (open) open.close(); else { const m = READ.selected() || (r => r && { root: r })(READ.pick(msg.pointed && pointed && pointed.isConnected ? pointed : null)); ok = !!m && show(m) !== false; if (!ok) tell("There is no long text here for the calm view."); }
      reply({ ok });
    });
    return true;
  });
})();
