/* The settings window. Settings apply at once (no Save) and stay in this browser (chrome.storage.local). */
"use strict";
const $ = id => document.getElementById(id);
const dark = matchMedia("(prefers-color-scheme: dark)");
const theme = () => { document.documentElement.dataset.theme = dark.matches ? "midnight" : "paper-light"; };
theme(); dark.addEventListener("change", theme);

const START = { on: true, level: self.MC_START_LEVEL, off: [], style: self.MC_START_STYLE, keys: true, chunks: true, one: false, unsure: false };
let s = { ...START }, site = "", tabId = null;

// The level rows, from the one settings list (levels.js).
self.MC_LEVELS.forEach(l => {
  const lab = document.createElement("label"), r = document.createElement("input"), txt = document.createElement("span"), help = document.createElement("small");
  r.type = "radio"; r.name = "level"; r.value = l.name; txt.textContent = l.says || l.name; help.textContent = l.help;
  txt.appendChild(help); lab.append(r, txt); $("levels").appendChild(lab);
});

self.MC_STYLES.forEach(l => {
  const lab = document.createElement("label"), r = document.createElement("input"), txt = document.createElement("span");
  r.type = "radio"; r.name = "style"; r.value = l.name; txt.textContent = l.name;
  lab.append(r, txt); $("styles").appendChild(lab);
});

function paint() {
  const siteOn = !s.off.includes(site);
  $("all").setAttribute("aria-checked", String(s.on)); $("all").textContent = s.on ? "On" : "Off";
  $("site").setAttribute("aria-checked", String(siteOn)); $("site").textContent = siteOn ? "On" : "Off";
  $("site").disabled = !site || !s.on;
  $("site-name").textContent = site ? "On " + site : "On this site";
  $("keys").setAttribute("aria-checked", String(s.keys)); $("keys").textContent = s.keys ? "On" : "Off"; $("keys").disabled = !s.on;
  for (const k of ["chunks", "one", "unsure"]) { $(k).setAttribute("aria-checked", String(!!s[k])); $(k).textContent = s[k] ? "On" : "Off"; $(k).disabled = !s.on || k !== "chunks" && !s.chunks; }
  document.querySelectorAll("input[name=style]").forEach(r => { r.checked = r.value === s.style; r.disabled = !s.on; });
  document.querySelectorAll("input[name=level]").forEach(r => { r.checked = r.value === s.level; r.disabled = !s.on; });
}
function save(change) { Object.assign(s, change); chrome.storage.local.set(change); paint(); setTimeout(status, 700); }
function status() {
  if (tabId == null) return;
  glance();
  chrome.tabs.sendMessage(tabId, { type: "state" }).then(r => {
    if (!r) throw 0;
    $("pdf-open").hidden = !r.pdf; $("calm").hidden = $("calm-says").hidden = !!(r.pdf || r.reader); $("site-row").hidden = !!(r.pdf || r.reader);
    if (r.pdf) { $("now").textContent = "This is a PDF. Press Open with marks to see its marked words."; $("pdf-open").onclick = () => reader("?tab=" + tabId + "&file=" + encodeURIComponent(r.address)); return; }
    const where = r.reader ? " in this PDF." : " on this page.";
    $("now").textContent = !r.on ? "Not marking words" + where : r.marked === 1 ? "1 word marked" + where : r.marked + " words marked" + where;
    if (r.on && !r.marked && levelNow().good) $("now").textContent = "Nothing marked" + where + " No good reason was found, but some are missed, so read it as usual.";
  }).catch(() => { $("now").textContent = "This page can't be marked (browser pages and the extension store can't be). If it is a PDF from this computer, press Choose a PDF file."; });
}
const levelNow = () => self.MC_LEVELS.find(l => l.name === s.level) || self.MC_LEVELS.find(l => l.name === self.MC_START_LEVEL);
const MOST = 3;   // things shown under each heading before "more"
function glance() {   // what the page asks for, when, how much and who; press one to go to it
  const place = $("glance");
  chrome.tabs.sendMessage(tabId, { type: "glance" }).then(list => {
    place.textContent = ""; place.hidden = !(s.keys && list && list.length); if (place.hidden) return;
    const h = document.createElement("h2"); h.textContent = "At a glance"; place.append(h);
    const all = list.map((g, n) => ({ ...g, n })), rest = all.filter(g => g.marked === false); groups(place, all.filter(g => g.marked !== false));
    if (!rest.length) return;   // at "Only with a good reason": what was found and not marked, said plainly
    const more = document.createElement("details"), sum = document.createElement("summary"), says = document.createElement("p"); more.id = "unmarked"; says.className = "help";
    sum.textContent = "Found, not marked (" + rest.length + ")"; says.textContent = "These are not marked on the page. They can still matter."; more.append(sum, says); groups(more, rest); place.append(more);
  }).catch(() => { place.hidden = true; });
}
function groups(place, list) {   // a heading for each kind, and a button for each thing
  for (const [kind, name] of self.MC_KINDS) {
    const its = list.filter(g => g.kind === kind); if (!its.length) continue;
    const h3 = document.createElement("h3"), row = document.createElement("div"); h3.textContent = name;
    const add = g => { const b = document.createElement("button"); b.className = "sg-btn"; b.type = "button"; b.textContent = g.text; b.onclick = () => chrome.tabs.sendMessage(tabId, { type: "go", n: g.n }).catch(() => {}); row.append(b); return b; };
    its.slice(0, MOST).forEach(add);
    if (its.length > MOST) {
      const m = document.createElement("button"); m.className = "sg-btn"; m.type = "button"; m.textContent = "Show " + (its.length - MOST) + " more";
      m.onclick = () => { m.remove(); its.slice(MOST).map(add)[0].focus(); }; row.append(m);
    }
    place.append(h3, row);
  }
}
function reader(which) {   // a new tab beside this one, so the original stays open
  chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) =>
    chrome.tabs.create({ url: "pdf/reader.html" + which, index: tab ? tab.index + 1 : undefined })).then(() => close());
}
$("calm").onclick = () => chrome.tabs.sendMessage(tabId, { type: "calm-view" }).then(r => { if (r && r.ok) close(); else throw 0; }).catch(() => { $("calm-says").textContent = "There is no long text here for the calm view."; $("calm-says").setAttribute("role", "status"); });
$("pdf-choose").onclick = () => reader("");
$("more").onclick = () => chrome.runtime.openOptionsPage().then(() => close());

$("keys").onclick = () => save({ keys: !s.keys });
$("chunks").onclick = () => save({ chunks: !s.chunks });
$("one").onclick = () => save({ one: !s.one });
$("unsure").onclick = () => save({ unsure: !s.unsure });
document.querySelectorAll("input[name=style]").forEach(r => r.addEventListener("change", () => save({ style: r.value })));
$("all").onclick = () => save({ on: !s.on });
$("site").onclick = () => save({ off: s.off.includes(site) ? s.off.filter(h => h !== site) : s.off.concat(site) });
document.querySelectorAll("input[name=level]").forEach(r => r.addEventListener("change", () => save({ level: r.value })));

chrome.storage.local.get(START, v => {
  s = v;
  if (!self.MC_LEVELS.some(l => l.name === s.level)) s.level = self.MC_START_LEVEL;   // a setting from an older version
  if (!self.MC_STYLES.some(l => l.name === s.style)) s.style = self.MC_START_STYLE;
  chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    tabId = tab ? tab.id : null;
    chrome.tabs.sendMessage(tabId, { type: "state" }).then(r => { site = r && r.host || ""; paint(); status(); }).catch(() => { paint(); status(); });
  });
  paint();
});
