/* The Word side panel: reads the document's paragraphs, lists the risky words, and moves the cursor to one when it is
   chosen. It only ever reads the document and moves the selection: it never inserts, deletes, formats, highlights or
   stores anything in the document (no document settings, no custom properties, no content controls). */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const light = matchMedia("(prefers-color-scheme: light)");
  const theme = () => { document.documentElement.dataset.theme = light.matches ? "paper-light" : "midnight"; };
  theme(); light.addEventListener("change", theme);

  const KEY = "misread-catcher-word-level";   // kept in the panel's own browser storage, never in the document
  const levelOf = name => self.MC_LEVELS.find(l => l.name === name) || self.MC_LEVELS.find(l => l.name === self.MC_START_LEVEL);
  let level = levelOf(localStorage.getItem(KEY)).name;
  const finder = self.MisreadSwaps.add(self.MisreadFinder.turns(self.MC_TURN_WORDS), self.MC_SWAP_WORDS);
  let texts = null, marks = [], at = -1;

  // ---- the settings rows, from lib/levels.js ----
  for (const l of self.MC_LEVELS) {
    const lab = document.createElement("label"), r = document.createElement("input"), t = document.createElement("span");
    r.type = "radio"; r.name = "level"; r.value = l.name; r.checked = l.name === level;
    r.addEventListener("change", () => { level = l.name; localStorage.setItem(KEY, level); if (texts) show(); });
    t.textContent = l.name; const s = document.createElement("small"); s.textContent = l.help; t.append(s);
    lab.append(r, t); $("levels").append(lab);
  }

  const say = text => { $("say").textContent = ""; setTimeout(() => { $("say").textContent = text; }, 30); };

  // ---- reading the document ----
  async function check() {
    $("check").disabled = true; $("count").textContent = "Reading the document...";
    try {
      await Word.run(async ctx => {
        const ps = ctx.document.body.paragraphs;
        ps.load("items/text");
        await ctx.sync();
        texts = ps.items.map(p => p.text);
      });
      show();
    } catch (e) {
      $("count").textContent = "Couldn't read the document (" + (e && e.message || e) + ").";
    } finally { $("check").disabled = false; }
  }

  function show() {
    marks = self.MC_CORE.findAll(texts, finder, levelOf(level).how);
    at = -1;
    const list = $("list"); list.textContent = "";
    marks.forEach((m, i) => {
      const li = document.createElement("li"), b = document.createElement("button");
      b.type = "button"; b.className = "mark"; b.dataset.i = i;
      const where = document.createElement("span"); where.className = "where";
      const w = document.createElement("span"); w.className = "word"; w.textContent = m.word;
      where.append(m.left ? m.left + " " : "", w, m.right ? " " + m.right : "");
      const tip = document.createElement("span"); tip.className = "tip"; tip.textContent = m.tip;
      b.append(where, tip);
      b.addEventListener("click", () => go(i));
      li.append(b); list.append(li);
    });
    const n = marks.length, words = texts.join(" ").split(/\s+/).filter(Boolean).length;
    $("count").textContent = n === 0
      ? "No words listed in " + words + " words." + (levelOf(level).how === "more" ? " Try Catch more." : "")
      : n + (n === 1 ? " word" : " words") + " to read with care, in " + words + " words, with " + level + ".";
    $("prev").disabled = $("next").disabled = n === 0;
  }

  // ---- going to a word: only the selection moves ----
  async function go(i) {
    const m = marks[i]; if (!m) return;
    at = i;
    document.querySelectorAll(".mark").forEach(b => b.setAttribute("aria-current", String(+b.dataset.i === i)));
    try {
      const found = await Word.run(async ctx => {
        const ps = ctx.document.body.paragraphs;
        ps.load("items/text");
        await ctx.sync();
        const p = ps.items[m.p];
        if (!p || ps.items.length !== texts.length || p.text !== texts[m.p]) return false;   // edited since the check
        const hits = p.search(m.word, { matchCase: true, matchWholeWord: true });
        hits.load("items");
        await ctx.sync();
        if (!hits.items.length) return false;
        let pick = hits.items[0];
        if (hits.items.length > 1) {   // the same word twice in a paragraph: take the one at the finder's place
          const before = hits.items.map(h => p.getRange("Start").expandTo(h.getRange("Start")));
          before.forEach(r => r.load("text"));
          await ctx.sync();
          pick = hits.items[self.MC_CORE.nearest(before.map(r => r.text.length), m.at)];
        }
        pick.select();
        await ctx.sync();
        return true;
      });
      if (found) say(m.said + " " + (i + 1) + " of " + marks.length + ".");
      else { $("count").textContent = "The document has changed since it was checked. Press Check the document again."; say($("count").textContent); }
    } catch (e) {
      $("count").textContent = "Couldn't go to that word (" + (e && e.message || e) + ").";
    }
  }
  const step = d => { if (!marks.length) return; const i = at < 0 ? (d > 0 ? 0 : marks.length - 1) : (at + d + marks.length) % marks.length;
    go(i); const b = document.querySelector('.mark[data-i="' + i + '"]'); if (b) { b.focus(); b.scrollIntoView({ block: "nearest" }); } };

  $("check").addEventListener("click", check);
  $("next").addEventListener("click", () => step(1));
  $("prev").addEventListener("click", () => step(-1));

  // Only works inside Word. Opened anywhere else, say so instead of failing quietly.
  if (self.Office && Office.onReady) Office.onReady(info => {
    if (info.host !== Office.HostType.Word) { $("count").textContent = "Open this panel from Word."; $("check").disabled = true; }
  });
  else { $("count").textContent = "Open this panel from Word."; $("check").disabled = true; }
  self.MC_PANEL = { check, go, marks: () => marks };   // for the tests
})();
