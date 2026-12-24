// The try-it page. Everything stays in this page: nothing is stored or sent unless the person presses a send button,
// and then only the totals. Words are always set with textContent, never as HTML.
"use strict";
(function () {
  const $ = id => document.getElementById(id), S = window.TRY_SETTINGS, CHECKS = window.TRY_CHECKS;
  const NAMES = { more: "Fewer marks", every: "Catch more" };   // the finder's two settings, as the page names them
  const KIND = { small: "Small words", letter: "One letter different", front: "A front part such as un-", ending: "Word endings",
    order: "Letters in another order", swap: "Two letters swapped", form: "Another form of the same word" };
  const EXAMPLE = "Notice for walkers. The ice on the pond is unsafe for skating this week. Please do not feed the ducks, and keep dogs on a lead near the water, and stay on the marked path through the woods. The play area by the old oak tree is now open again. The picnic tables have been painted, so please let them dry before you sit down. Toilets are by the visitor hut and are open every day from 9 until 5.";
  let setting = "more", usedMarks = false, finder = null, loadingList = null, checkDone = null, toastTimer = 0;

  // ---- steps ----
  // A step chosen by the person moves the keyboard focus to that step's heading, so a screen reader says where they
  // are now. Opening the page at an address (#word-check) leaves the focus where it is.
  function show(view, moveFocus) {
    for (const b of document.querySelectorAll(".steps .sg-chip")) b.setAttribute("aria-pressed", String(b.dataset.view === view));
    for (const v of ["try", "check", "send"]) $("view-" + v).hidden = v !== view;
    $("check-offer").hidden = view !== "try";   // no need to offer it once it is open
    if (view === "send") drawTotals();
    window.scrollTo(0, 0);
    if (moveFocus) {
      const h = [...$("view-" + view).querySelectorAll("h2")].find(x => x.offsetParent !== null);
      if (h) { h.tabIndex = -1; h.focus(); }
    }
  }
  for (const b of document.querySelectorAll(".steps .sg-chip")) b.onclick = () => show(b.dataset.view, true);
  $("check-open").onclick = () => { show("check"); $("check-go").focus(); };
  const fromAddress = () => { if (location.hash === "#word-check") show("check"); else if (location.hash === "#view-try") show("try"); else if (location.hash === "#get-the-tools") location.replace("../get/"); };   // the shared menu's "Try it" comes here
  addEventListener("hashchange", fromAddress); fromAddress();

  // A problem stays on the page until it is dealt with (WCAG 2.2.1): it goes in a problem box, never in a message that
  // goes away. The boxes are on the page from the start, empty, so a screen reader hears the words when they change.
  function problem(id, text) { $(id).textContent = text || ""; }
  function say(text) {
    const t = $("toast"); t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
  }

  // ---- 1. the marks ----
  for (const b of document.querySelectorAll("#settings .sg-chip")) b.onclick = () => {
    setting = b.dataset.setting;
    for (const c of document.querySelectorAll("#settings .sg-chip")) c.setAttribute("aria-pressed", String(c === b));
    if (!$("result").hidden) mark();
  };
  $("example").onclick = () => { $("text").value = EXAMPLE; mark(); };
  $("mark").onclick = mark;

  // The word list is loaded only when first needed. A missing list gives empty text: the finder then marks only the
  // small words it knows by itself (not, now, cannot ...), so the page says so.
  function getFinder() {
    if (finder) return Promise.resolve(finder);
    if (!loadingList) {
      const slow = setTimeout(() => { $("loading").hidden = false; }, 1000);
      loadingList = Promise.all(["data/turn-words.txt", "data/swap-words.txt"].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })))
        .then(([turns, swaps]) => { finder = window.MisreadSwaps.add(window.MisreadFinder.turns(turns), swaps); return finder; })
        .finally(() => { clearTimeout(slow); $("loading").hidden = true; });
    }
    return loadingList;
  }

  function mark() {
    const text = $("text").value; problem("mark-problem");
    if (!text.trim()) { $("result").hidden = true; problem("mark-problem", "Paste or type some text first."); $("text").focus(); return; }
    // Worded as "easy to skip": an order such as "Do not chew" (skip, from word finder v1), and every "not". "Not" is
    // about five times as common as "now", so readers seldom swap it for "now"; the danger is missing it. Which words
    // are marked is unchanged.
    const easySkip = m => m.skip || m.word.toLowerCase() === "not";
    getFinder().then(f => {
      const r = f.find(text, setting), marks = r.found;   // in reading order
      usedMarks = true;
      const out = $("out"); out.textContent = ""; let at = 0;
      for (const m of marks) {
        if (m.at < at) continue;
        out.append(text.slice(at, m.at));
        const s = document.createElement("span"); s.className = "mc-mark"; s.textContent = text.slice(m.at, m.at + m.len);
        s.title = easySkip(m) ? "Read this word with care: it is easy to skip" : "Could be read as \u201c" + m.for + "\u201d"; out.append(s); at = m.at + m.len;
      }
      out.append(text.slice(at));
      const list = $("marked-list"); list.textContent = "";
      for (const m of marks) {
        const li = document.createElement("li");
        li.textContent = easySkip(m) ? "\u201c" + m.word + "\u201d: read this word with care, it is easy to skip"
          : "\u201c" + m.word + "\u201d could be read as \u201c" + m.for + "\u201d (" + (KIND[m.kind] || m.kind).toLowerCase() + ")";
        list.append(li);
      }
      $("legend").hidden = marks.length === 0;
      $("result-count").textContent = marks.length === 0
        ? "No words marked in " + r.words + " words." + (setting === "more" ? " Try Catch more." : "")
        : marks.length + (marks.length === 1 ? " word" : " words") + " marked in " + r.words + " words, with " + NAMES[setting] + ".";
      $("result").hidden = false;
    }).catch(() => {
      problem("mark-problem", "The word list could not be loaded. Check the connection, then press Mark my text again.");
      loadingList = null;
    });
  }

  // ---- 2. the word check ----
  let order = [], n = 0, answers = [], shownAt = 0;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plainText = c => c.text.replace(/[[\]]/g, "");
  function part(id) { for (const p of ["check-start", "check-read", "check-ask", "check-end"]) $(p).hidden = p !== id; }

  $("check-go").onclick = $("check-again").onclick = () => { order = CHECKS.slice(); n = 0; answers = []; read(); };
  function read() {
    const c = order[n]; part("check-read");
    $("read-count").textContent = "Message " + (n + 1) + " of " + order.length;
    $("msg").textContent = plainText(c); shownAt = Date.now(); $("done-reading").focus();
  }
  $("done-reading").onclick = () => {
    const c = order[n]; part("check-ask");
    $("ask-count").textContent = "Question " + (n + 1) + " of " + order.length;
    $("q").textContent = c.q;
    const box = $("answers"); box.textContent = "";
    for (const a of shuffle([c.right, c.lure, c.other])) {
      const b = document.createElement("button"); b.type = "button"; b.className = "sg-btn"; b.textContent = a;
      b.onclick = () => answer(a); box.append(b);
    }
    box.firstChild.focus();
  };
  function answer(a) {
    const c = order[n]; answers.push({ c, right: a === c.right, lured: a === c.lure });
    n++; if (n < order.length) read(); else end();
  }
  function totals() {
    const t = {}; for (const k of ["small", "letter", "front", "ending", "plain"]) t[k] = { wrong: 0, of: 0 };
    for (const a of answers) { const k = t[a.c.kind]; k.of++; if (!a.right) k.wrong++; }
    return t;
  }
  const times = n => n + (n === 1 ? " time" : " times");
  function lines(t) {
    if (!t) return [];
    const out = ["small", "letter", "front", "ending"].map(k => KIND[k] + " caught you out " + times(t[k].wrong) + " in " + t[k].of + ".");
    out.push("Messages with no trick: " + (t.plain.of - t.plain.wrong) + " of " + t.plain.of + " right.");
    return out;
  }
  function end() {
    checkDone = totals(); part("check-end");
    const r = $("results"); r.textContent = "";
    for (const l of lines(checkDone)) { const li = document.createElement("li"); li.textContent = l; r.append(li); }
    const v = $("review"); v.textContent = "";
    for (const a of answers) {
      const li = document.createElement("li"), word = (a.c.text.match(/\[([^\]]+)\]/) || [])[1];
      li.textContent = plainText(a.c) + " — " + (a.right ? "Right." : "Not right: the answer was “" + a.c.right + "”.")
        + (a.c.kind === "plain" ? " (No trick in this one.)" : " The word “" + word + "” can be read as “" + a.c.alike + "”.");
      v.append(li);
    }
    $("to-send").focus();
  }
  $("to-send").onclick = () => show("send");

  // ---- 3. feedback ----
  const settingUsed = () => usedMarks ? setting : "none";
  const ofText = k => checkDone ? checkDone[k].wrong + " of " + checkDone[k].of : "";
  const plainOf = () => checkDone ? (checkDone.plain.of - checkDone.plain.wrong) + " of " + checkDone.plain.of : "";
  function drawTotals() {
    const ul = $("send-totals"); ul.textContent = "";
    const items = ["Marks setting: " + (usedMarks ? NAMES[setting] : "didn't try the marks")].concat(checkDone ? lines(checkDone) : ["Word check: not done yet."]);
    for (const l of items) { const li = document.createElement("li"); li.textContent = l; ul.append(li); }
  }
  const typed = id => $(id).value.trim().slice(0, 1200);

  function formUrl() {
    const f = S.form.fields, q = new URLSearchParams({ usp: "pp_url" });
    q.set(f.setting, S.form.settingWords[settingUsed()]);
    if (checkDone) { for (const k of ["small", "letter", "front", "ending"]) q.set(f[k], ofText(k)); q.set(f.plain, plainOf()); }
    if (typed("helped")) q.set(f.helped, typed("helped"));
    if (typed("in-the-way")) q.set(f.inTheWay, typed("in-the-way"));
    q.set(f.version, S.version);
    return S.form.url + "?" + q.toString();
  }
  $("send-form").onclick = () => window.open(formUrl(), "_blank", "noopener");

  function report() {
    const out = ["Misread catcher try-it page (" + S.version + ")", "", "Marks setting: " + (usedMarks ? NAMES[setting] : "didn't try the marks")];
    if (checkDone) out.push("", "Word check:", ...lines(checkDone).map(l => "- " + l)); else out.push("Word check: not done");
    out.push("", "What helped:", typed("helped") || "-", "", "What got in the way:", typed("in-the-way") || "-");
    return out.join("\n");
  }
  function issueUrl() {
    const q = new URLSearchParams({ title: "Feedback from the try-it page", labels: S.github.label, body: report() });
    return "https://github.com/" + S.github.repo + "/issues/new?" + q.toString();
  }
  $("send-github").onclick = () => window.open(issueUrl(), "_blank", "noopener");
  $("github-choice").hidden = !S.github.shown;
  $("send-copy").onclick = () => {
    const text = report(); problem("send-problem");
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => say("Copied your results."),
      () => problem("send-problem", "Could not copy. Select the totals on the page and copy them instead."));
  };

  // For the page's tests.
  window.TRY_PAGE = { report, formUrl, issueUrl, totals: () => checkDone };
})();
