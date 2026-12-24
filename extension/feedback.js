/* The feedback and word pairs page. Everything is kept in this browser (chrome.storage.local) by src/my-pairs.js's
   rules. Nothing goes anywhere unless the reader presses Open the Google form, or saves a file. Every word from the
   reader or a page is put on screen as plain text (textContent), never as HTML. */
"use strict";
const $ = id => document.getElementById(id), M = self.MisreadMine;
const dark = matchMedia("(prefers-color-scheme: dark)");
const theme = () => { document.documentElement.dataset.theme = dark.matches ? "midnight" : "paper-light"; };
theme(); dark.addEventListener("change", theme);

const START = { on: true, level: self.MC_START_LEVEL, off: [], style: self.MC_START_STYLE, keys: true, feedback: false, opposites: false, added: [], removed: [], tally: {} };
const VERSION = chrome.runtime.getManifest().version;
let s = { ...START }, untick = new Set(), tickOwn = new Set(), pending = null;
const prefs = () => ({ opposites: !!s.opposites, added: s.added || [], removed: s.removed || [] });
const settingsOnly = () => ({ on: s.on, level: s.level, style: s.style, keys: s.keys, off: s.off || [] });
const save = change => { Object.assign(s, change); chrome.storage.local.set(change); paint(); };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, onclick, label) => { const b = el("button", text, "sg-btn"); b.type = "button"; b.onclick = onclick; if (label) b.setAttribute("aria-label", label); return b; };
const pairWords = k => k.endsWith(" -") ? k.slice(0, -2) + " (easy to skip)" : k.replace(" ", " read as ");
function toggle(id, on) { $(id).setAttribute("aria-pressed", String(on)); $(id).textContent = on ? "On" : "Off"; }

function download(name, obj) {   // a file the reader saves; nothing is sent
  const a = el("a"), url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2) + "\n"], { type: "application/json" }));
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const report = () => M.report(s.tally, prefs(), { version: VERSION, level: s.level, style: s.style }, $("own").checked);

function rows() {   // the pairs for the form: ours that caught the reader are ticked; the reader's own are not
  return M.formPairs(s.tally).map(r => ({ ...r, ticked: r.own ? tickOwn.has(r.pair) : !untick.has(r.pair) }));
}
function formAddress() {
  const t = M.totals(s.tally, prefs()), f = self.MC_FORM, q = new URLSearchParams({ usp: "pp_url" });
  const level = self.MC_LEVELS.some(l => l.name === s.level) ? s.level : self.MC_START_LEVEL;
  if (f.settings.includes(level)) q.set(f.setting, level);   // a name the form doesn't know could be refused, so it is only said below
  q.set(f.version, "extension " + VERSION + "; setting " + level + "; marks looked at " + t.shown + ", caught me " + t.caught + ", I had it right " + t.right +
    ", bad mark " + t.bad + ", missed " + t.missed + ", own pairs " + t.added + ", removed " + t.removed + (s.opposites ? ", opposites on" : ""));
  const p = M.formText(rows()); if (p.text) q.set(f.pairs, "Pairs that trip me up: " + p.text);
  return { url: f.url + "?" + q.toString(), fits: p.fits };
}

function paint() {
  toggle("feedback", !!s.feedback); toggle("opposites", !!s.opposites);
  const t = M.totals(s.tally, prefs()), tb = $("totals"); tb.textContent = "";
  for (const [k, name] of [["shown", "Marks looked at"], ["caught", "Caught me"], ["right", "I had it right"], ["bad", "Bad mark"], ["missed", "You missed this one"]]) {
    const tr = el("tr"); tr.append(el("th", name), el("td", String(t[k]))); tb.append(tr);
  }
  const fp = $("form-pairs"); fp.textContent = ""; const list = rows(); $("form-none").hidden = list.length > 0;
  for (const r of list) {
    const li = el("li"), lab = el("label", null, "tick"), box = el("input"); box.type = "checkbox"; box.checked = r.ticked;
    box.onchange = () => { (r.own ? (box.checked ? tickOwn.add(r.pair) : tickOwn.delete(r.pair)) : (box.checked ? untick.delete(r.pair) : untick.add(r.pair))); paint(); };
    lab.append(box, el("span", r.words + (r.own ? " (your own pair)" : ""))); li.append(lab); fp.append(li);
  }
  const fits = formAddress().fits; $("send-say").textContent = fits ? "" : "Too many pairs are ticked to fit in the form's address. Untick some, or use Export feedback file instead.";
  $("send").disabled = !fits;
  $("preview").textContent = JSON.stringify(report(), null, 2);
  const mine = $("mine"); mine.textContent = ""; $("mine-none").hidden = (s.added || []).length > 0;
  for (const p of s.added || []) {
    const li = el("li"); li.append(el("span", p[0] + " read as " + p[1], "w"), button("Remove", () => save(pick(M.removePair(prefs(), { word: p[0], for: p[1] }))), "Remove " + p[0] + " read as " + p[1])); mine.append(li);
  }
  const rm = $("removed"); rm.textContent = ""; $("removed-none").hidden = (s.removed || []).length > 0;
  for (const k of s.removed || []) {
    const li = el("li"); li.append(el("span", pairWords(k), "w"), button("Put back", () => save(pick(M.putBack(prefs(), k))), "Put back " + pairWords(k))); rm.append(li);
  }
}
const pick = p => ({ added: p.added || [], removed: p.removed || [], opposites: !!p.opposites });

$("feedback").onclick = () => save({ feedback: !s.feedback });
$("opposites").onclick = () => save({ opposites: !s.opposites });
$("own").onchange = paint;
let clearArmed = false;
$("clear").onclick = () => {   // pressed twice, so a slip can't lose the counts; no pop-up
  if (!clearArmed) { clearArmed = true; $("clear").textContent = "Press again to delete all counts"; $("clear-say").textContent = "This can't be undone."; return; }
  clearArmed = false; $("clear").textContent = "Delete all counts"; $("clear-say").textContent = "All counts deleted."; untick.clear(); tickOwn.clear(); save({ tally: {} });
};
$("clear").onblur = () => { if (clearArmed) { clearArmed = false; $("clear").textContent = "Delete all counts"; $("clear-say").textContent = ""; } };
$("send").onclick = () => { const f = formAddress(); if (f.fits) window.open(f.url, "_blank", "noopener"); };
$("export").onclick = () => download("misread-catcher-feedback.json", report());
$("add").onclick = () => {
  const a = $("printed").value, b = $("taken").value, why = M.check(a, b, prefs());
  if (why) { $("add-say").textContent = why; return; }
  save(pick(M.addPair(prefs(), a, b))); $("printed").value = $("taken").value = ""; $("add-say").textContent = "Added."; $("printed").focus();
};
for (const id of ["printed", "taken"]) $(id).addEventListener("keydown", e => { if (e.key === "Enter") $("add").click(); });

// ---- moving settings to another device ----
$("export-settings").onclick = () => download("misread-catcher-settings.json", M.settingsFile(settingsOnly(), prefs(), $("sites").checked));
$("import-settings").onclick = () => { $("import-say").textContent = ""; $("file").value = ""; $("file").click(); };
const BIG = 200000;
$("file").onchange = async () => {
  const f = $("file").files[0]; if (!f) return;
  $("import").hidden = true; pending = null;
  if (f.size > BIG) { $("import-say").textContent = "This file is too big to be a settings file. Nothing was changed."; return; }
  const r = M.readSettings(await f.text(), { levels: self.MC_LEVELS.map(l => l.name), styles: self.MC_STYLES.map(l => l.name) });
  if (r.why) { $("import-say").textContent = r.why + " Nothing was changed."; return; }
  pending = r.file; showChanges(); $("import").hidden = false; $("bring").focus();
};
const how = () => document.querySelector("input[name=how]:checked").value;
document.querySelectorAll("input[name=how]").forEach(r => r.addEventListener("change", showChanges));
const NAMES = { on: "Mark words", level: "How many to mark", style: "Mark style", keys: "Show keywords", opposites: "Opposites" };
const said = v => { const l = self.MC_LEVELS.find(x => x.name === v); return v === true ? "On" : v === false ? "Off" : l ? l.says || l.name : String(v); };
function showChanges() {
  if (!pending) return;
  const r = M.bringIn(settingsOnly(), prefs(), pending, how()), ul = $("changes"); ul.textContent = "";
  $("bring").disabled = !!r.why || r.changes.none;
  if (r.why) { ul.append(el("li", r.why + " Nothing would change.")); return; }
  const c = r.changes; if (c.none) { ul.append(el("li", "Nothing would change: you already have these settings.")); return; }
  for (const w of c.switches) ul.append(el("li", NAMES[w.name] + ": " + said(w.from) + " becomes " + said(w.to)));
  for (const [list, more, fewer, show] of [[c.pairs, "New pair of mine: ", "Pair of mine taken off: ", k => k.replace(" ", " read as ")],
    [c.removed, "Pair no longer marked: ", "Pair marked again: ", pairWords], [c.sites, "Marks off on: ", "Marks on again on: ", k => k]]) {
    for (const k of list.more) ul.append(el("li", more + show(k)));
    for (const k of list.fewer) ul.append(el("li", fewer + show(k)));
  }
}
$("bring").onclick = () => {
  if (!pending) return;
  const r = M.bringIn(settingsOnly(), prefs(), pending, how()); if (r.why) { $("import-say").textContent = r.why; return; }
  save({ ...r.settings, ...pick(r.prefs) }); pending = null; $("import").hidden = true; $("import-say").textContent = "Settings brought in.";
};
$("cancel").onclick = () => { pending = null; $("import").hidden = true; $("import-say").textContent = "Nothing was changed."; };

chrome.storage.local.get(START, v => { s = v; paint(); });
chrome.storage.onChanged.addListener((ch, area) => { if (area !== "local") return; for (const k in ch) s[k] = ch[k].newValue; paint(); });
