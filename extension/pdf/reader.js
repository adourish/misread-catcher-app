/* The PDF reader: opens one PDF with Mozilla's PDF.js (kept in pdfjs/) and gives its text to ../content.js, which finds
   and draws the marks just as it does on web pages.

   - Nothing is sent anywhere. A PDF chosen from the computer is read here. A PDF shown in another tab is handed over by
     that tab, which gets it from the PDF's own address, and only after the button is pressed (see "handing a PDF" in
     ../content.js). So the extension needs no new rights.
   - Scripts inside a PDF are never run, and forms can be read but not filled in.
   - The text of every page is read in the background, so marks can be counted and stepped through on pages that
     haven't been drawn yet. lines.js joins the pieces of text into sentences first. */
import "./pdfjs/build/pdf.min.mjs";
import { EventBus, FindState, LinkTarget, PDFFindController, PDFLinkService, PDFViewer } from "./pdfjs/web/pdf_viewer.mjs";

const pdfjs = globalThis.pdfjsLib, base = new URL("pdfjs/", import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = base + "build/pdf.worker.min.mjs";
const $ = id => document.getElementById(id);
const dark = matchMedia("(prefers-color-scheme: dark)");
const theme = () => { document.documentElement.dataset.theme = dark.matches ? "midnight" : "paper-light"; };
theme(); dark.addEventListener("change", theme);

// ---- the parts of PDF.js ----
const bus = new EventBus();
const links = new PDFLinkService({ eventBus: bus, externalLinkTarget: LinkTarget.BLANK, externalLinkRel: "noopener noreferrer nofollow" });
const finding = new PDFFindController({ eventBus: bus, linkService: links });
$("scroller").hidden = false;   // the viewer measures its box when it is made
const viewer = new PDFViewer({ container: $("scroller"), viewer: $("viewer"), eventBus: bus, linkService: links, findController: finding,
  annotationMode: pdfjs.AnnotationMode.ENABLE });
links.setViewer(viewer);
$("scroller").hidden = true;

let doc = null, task = null, turn = 0;          // turn: goes up with each PDF, so old work stops
let pages = [];                                  // per page: { parts: [{ text, item, off }], n: how many marks, picture, odd }
let marks = null;                                // what content.js lets this page do (see connect)
let on = true, how = "more", readAll = false;

// ---- the text, for content.js ----
const TEXT = { includeMarkedContent: true, disableNormalization: true };   // the same as PDF.js's own text layer
const finder = self.MisreadSwaps.add(self.MisreadFinder.turns(self.MC_TURN_WORDS), self.MC_SWAP_WORDS);
const viewOf = n => viewer.getPageView(n - 1);
const layerOf = n => { const v = viewOf(n); return v && v.textLayer && v.textLayer.div; };

async function textOf(n) {
  if (pages[n]) return pages[n];
  const mine = turn, page = await doc.getPage(n), got = await page.getTextContent(TEXT);
  if (mine !== turn) return null;
  const items = got.items.filter(i => i.str !== undefined), all = items.map(i => i.str).join("").replace(/\s/g, "");
  const odd = (all.match(/[-�\u0000-\u001f]/g) || []).length > all.length * .3;
  return pages[n] = pages[n] || { items: items.length, parts: self.MCLines.paragraphs(items), letters: all.length, odd, n: null };
}
function count(p) { p.n = on ? p.parts.reduce((k, x) => { const n = marks && marks.count(x.text); return k + (typeof n === "number" ? n : finder.find(x.text, how).found.length); }, 0) : 0; }

function rangeIn(divs, part, at, len) {   // the words' place in the text layer
  let a = at, b = at + len - 1;
  if (part.item[a] < 0 || part.item[b] < 0) return null;
  if (Math.abs(part.item[b] - part.item[a]) > 3) {   // two halves far apart in the PDF's order: mark the longer half only
    let cut = a; while (part.item[cut + 1] === part.item[a]) cut++;
    if (cut - a + 1 >= len / 2) b = cut; else a = cut + 1;
  }
  const spot = (i, end) => {
    const walk = document.createTreeWalker(divs[part.item[i]], NodeFilter.SHOW_TEXT); let left = part.off[i];
    for (let t = walk.nextNode(); t; t = walk.nextNode()) { if (left < t.length) return [t, left + (end ? 1 : 0)]; left -= t.length; }
    return null;
  };
  const from = spot(a), to = spot(b, true); if (!from || !to) return null;
  const r = document.createRange(); r.setStart(...from); r.setEnd(...to);
  return r;
}

self.MC_READER = {
  connect(m) { marks = m; },
  blocks() { const out = []; for (let n = 1; n <= viewer.pagesCount; n++) { const d = layerOf(n); if (d && d.isConnected && pages[n]) out.push(d); } return out; },
  pieces(div) {
    const n = +(div.closest(".page") || { dataset: {} }).dataset.pageNumber, p = pages[n], v = n && viewOf(n);
    const divs = v && v._textHighlighter && v._textHighlighter.textDivs;
    if (!p || !divs || divs.length !== p.items) return [];
    return p.parts.map(x => ({ text: x.text, range: (at, len) => rangeIn(divs, x, at, len) }));
  },
  settings(isOn, level) { on = isOn; how = level || how; tally(); },
  total: () => pages.reduce((k, p) => k + (p && p.n || 0), 0),
  top: () => $("scroller").getBoundingClientRect().top,
  step
};

async function tally() {   // count again after a change of settings
  const mine = turn; let since = performance.now();
  for (const p of pages) { if (p) count(p); if (performance.now() - since > 12) { await rest(); if (mine !== turn) return; since = performance.now(); } }
  say();
}
const rest = () => new Promise(r => setTimeout(r, 0));
function say() {
  const n = self.MC_READER.total(), all = readAll ? "" : " so far";
  $("count").textContent = !on ? "Marking is off" : n === 1 ? "1 word marked" + all : n + " words marked" + all;
  $("mark-prev").disabled = $("mark-next").disabled = !on || !n;
}

async function readEvery() {   // every page's text, a page at a time, letting the reader scroll meanwhile
  const mine = turn, total = doc.numPages, blank = [];
  for (let n = 1; n <= total; n++) {
    let p = null; try { p = await textOf(n); } catch (e) { /* a broken page: the others still work */ }
    if (mine !== turn) return;
    if (p) {
      count(p);
      if (!p.letters) { p.picture = blank.length > 30 || await hasPicture(n); if (mine !== turn) return; if (p.picture) blank.push(n); }
      const d = layerOf(n); if (d && marks) marks.read([d]);
    }
    if (n % 5 === 0) say();
    await rest(); if (mine !== turn) return;
  }
  readAll = true; say();
  const seen = pages.filter(Boolean), odd = seen.filter(p => p.odd).length, words = seen.some(p => p.letters && !p.odd);
  const form = await doc.getMetadata().then(m => m.info && m.info.IsXFAPresent && !m.info.IsAcroFormPresent, () => false);
  if (mine !== turn) return;
  if (form) note("Problem", "This is a kind of form that only Adobe Reader can show, so its words can't be marked here.");
  else if (!words && odd) note("Problem", "The words in this PDF are stored in a way this reader can't read, so nothing can be marked.");
  else if (!words && blank.length) note("Problem", "This PDF is a scan: a picture of the pages, with no words in it to read. So nothing can be marked. Scanning it again with text recognition (OCR) would fix that.");
  else if (!words) note("Problem", "There are no words in this PDF that this reader can read, so nothing can be marked.");
  else if (blank.length) note("Note", (blank.length === 1 ? "Page " + blank[0] + " is a picture with no words in it to read" : "Pages " + list(blank) + " are pictures with no words in them to read") + ", so nothing there is marked.");
}
function list(a) { const few = a.slice(0, 8); return a.length > 8 ? few.join(", ") + " and " + (a.length - 8) + " more" : few.slice(0, -1).join(", ") + " and " + few[few.length - 1]; }
async function hasPicture(n) {
  try {
    const page = await doc.getPage(n), ops = await page.getOperatorList(), O = pdfjs.OPS;
    return ops.fnArray.some(f => f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintImageMaskXObject || f === O.constructPath);
  } catch (e) { return false; }
}

// ---- from mark to mark, over all the pages ----
let at = null, stepped = 0;   // { page, i }: the mark last gone to, and when
async function step(by) {
  const total = self.MC_READER.total(), mine = turn;
  if (!doc || !on || !total) { if (marks) marks.say(readAll || !doc ? "No marked words in this PDF." : "No marked words found yet."); return; }
  let page, i;
  if (at && (marks.here() || performance.now() - stepped < 2000)) { page = at.page; i = at.i + by; }
  else { page = viewer.currentPageNumber; i = by > 0 ? 0 : (pages[page] && pages[page].n || 0) - 1; }
  for (let k = 0; k <= viewer.pagesCount; k++) {   // skip pages without marks, round to the other end
    const n = pages[page] && pages[page].n || 0;
    if (i >= 0 && i < n) break;
    page = (page - 1 + by + viewer.pagesCount) % viewer.pagesCount + 1;
    i = by > 0 ? 0 : (pages[page] && pages[page].n || 0) - 1;
  }
  stepped = performance.now();
  const find = () => { const d = layerOf(page), f = d && marks.marksOf(d); return f && f[i] && f[i].range && f[i].range.startContainer.isConnected && !f[i].range.collapsed ? f[i] : null; };
  if (!find() || Math.abs(page - viewer.currentPageNumber) > 1) viewer.scrollPageIntoView({ pageNumber: page });
  for (let k = 0; k < 100 && !find(); k++) { await new Promise(r => setTimeout(r, 50)); if (mine !== turn) return; }
  const here = at = { page, i }; let m = null;
  for (let k = 0; k < 15; k++) {   // it may not be drawn just yet, or be drawn afresh just after going to it
    const f = find();
    if (f && f !== m && marks.look(f)) m = f;
    await new Promise(r => setTimeout(r, 100)); if (mine !== turn || at !== here) return;
  }
}

// ---- opening a PDF ----
function show(what) { for (const id of ["start", "scroller"]) $(id).hidden = id !== what; $("tools").hidden = what !== "scroller"; if (what !== "scroller") closeFind(); }
function note(word, words) { const b = document.createElement("b"); b.textContent = word + ":"; $("note").replaceChildren(b, " " + words); $("note").classList.toggle("problem", word === "Problem"); $("note").hidden = false; }
function busy(words) { $("loading").hidden = !words; $("loading").textContent = words || ""; }
function begin(title, text) { show("start"); busy(""); $("start-title").textContent = title; $("start-text").textContent = text; }
function failed(words) { begin("This PDF can't be opened here", words); }

async function open(data, name, from) {
  const mine = ++turn;
  if (task) { const old = task; task = null; viewer.setDocument(null); links.setDocument(null); finding.setDocument(null); if (marks) marks.drop(); old.destroy(); }
  doc = null; pages = []; at = null; readAll = false; $("note").hidden = true;
  $("title").textContent = name; document.title = name + " - with marks";
  $("original").hidden = !from; if (from) $("original").href = from;
  busy("Opening the PDF...");
  if (!/%PDF-/.test(new TextDecoder("latin1").decode(data.subarray(0, 1024)))) { failed("“" + name + "” isn't a PDF."); return; }
  try {
    task = pdfjs.getDocument({ data, cMapUrl: base + "cmaps/", cMapPacked: true, standardFontDataUrl: base + "standard_fonts/", wasmUrl: base + "wasm/",
      useWasm: false, enableXfa: false });
    const got = await task.promise; if (mine !== turn) return;
    doc = got;
  } catch (e) {
    if (mine !== turn) return;
    failed(e && e.name === "PasswordException" ? "It is locked with a password, and this reader can't open locked PDFs. Open it in your usual PDF reader instead."
      : "The file is damaged, or not a complete PDF.");
    return;
  }
  busy(""); show("scroller"); say();
  links.setDocument(doc, null); viewer.setDocument(doc);
  $("pages").textContent = "of " + doc.numPages; $("page").value = 1;
  $("scroller").focus({ preventScroll: true });
  readEvery();
}
async function openFile(f) {
  if (!f) return;
  history.replaceState(null, "", location.pathname);   // a reload should not bring back the PDF from before
  await open(new Uint8Array(await f.arrayBuffer()), f.name, "");
}

const nameOf = u => { let last = ""; try { last = decodeURIComponent(u.pathname.split("/").pop()); } catch (e) { last = u.pathname.split("/").pop(); } return last || u.hostname; };
const LATER = " Go back to the PDF's own tab and press Open with marks again, or save the PDF and choose it here.";
function openTab(id, u) {   // a PDF shown in another tab: that tab's part of this extension (content.js) hands it over
  const name = nameOf(u), mine = ++turn, parts = []; let have = 0, said = 0, over = false;
  begin("Opening \u201c" + name + "\u201d", ""); busy("Getting the PDF...");
  const end = why => { if (over) return; over = true; if (mine === turn) failed(why + LATER); };
  const port = chrome.tabs.connect(id, { name: "pdf-file" });
  port.onDisconnect.addListener(() => { void chrome.runtime.lastError; end("Its tab isn't there any more."); });
  port.onMessage.addListener(m => {
    if (over || mine !== turn) { port.disconnect(); return; }
    if (m.problem) { end(m.problem); port.disconnect(); return; }
    if (m.part) {
      const s = atob(m.part), b = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) b[k] = s.charCodeAt(k);
      parts.push(b); have += b.length;
      const now = m.size ? Math.min(99, Math.floor(have / m.size * 100)) : 0;
      if (now >= said + 10) { said = now; busy("Getting the PDF... " + now + " in 100"); }
      return;
    }
    over = true; port.disconnect();
    const data = new Uint8Array(have); let k = 0; for (const p of parts) { data.set(p, k); k += p.length; }
    open(data, name, u.href);
  });
}

$("choose").onclick = $("another").onclick = () => $("file").click();
$("file").onchange = () => { openFile($("file").files[0]); $("file").value = ""; };
for (const kind of ["dragover", "dragleave", "drop"]) document.addEventListener(kind, e => {
  if (!e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return;
  e.preventDefault(); $("place").classList.toggle("drop", kind === "dragover");
  if (kind === "drop") openFile(e.dataTransfer.files[0]);
});

// ---- the buttons ----
$("mark-prev").onclick = () => step(-1); $("mark-next").onclick = () => step(1);
$("smaller").onclick = () => viewer.decreaseScale(); $("bigger").onclick = () => viewer.increaseScale();
$("fit").onclick = () => { viewer.currentScaleValue = "page-width"; };
$("page").onchange = () => { const n = Math.round(+$("page").value); if (n >= 1 && n <= viewer.pagesCount) viewer.currentPageNumber = n; $("page").value = viewer.currentPageNumber; };
$("page").onkeydown = e => { if (e.key === "Enter") { $("page").onchange(); $("scroller").focus({ preventScroll: true }); } };
$("page").onfocus = () => $("page").select();

function search(type, back) { bus.dispatch("find", { source: window, type, query: $("find-text").value, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: !!back, matchDiacritics: false }); }
function openFind() { if (!doc) return; $("find").hidden = false; $("find-open").setAttribute("aria-expanded", "true"); $("find-text").focus(); $("find-text").select(); if ($("find-text").value) search(""); }
function closeFind() { if ($("find").hidden) return; $("find").hidden = true; $("find-open").setAttribute("aria-expanded", "false"); $("find-said").textContent = ""; bus.dispatch("findbarclose", { source: window }); if (doc) $("scroller").focus({ preventScroll: true }); }
$("find-open").onclick = () => $("find").hidden ? openFind() : closeFind();
$("find-close").onclick = closeFind;
$("find-text").oninput = () => { if (!$("find-text").value) $("find-said").textContent = ""; search(""); };
$("find-prev").onclick = () => search("again", true);
$("find").onsubmit = e => { e.preventDefault(); search("again", false); };
$("find-text").onkeydown = e => { if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); search("again", true); } };
function found(state, c) {
  if (!$("find-text").value) { $("find-said").textContent = ""; return; }
  if (state === FindState.PENDING) return;
  $("find-said").textContent = c && c.total ? "Match " + c.current + " of " + c.total : state === FindState.NOT_FOUND ? "Not found" : "";
}
bus.on("updatefindcontrolstate", e => found(e.state, e.matchesCount));
bus.on("updatefindmatchescount", e => found(null, e.matchesCount));

document.addEventListener("keydown", e => {
  if (!doc) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    const k = e.key.toLowerCase();
    if (k === "f") { e.preventDefault(); openFind(); }
    else if (k === "=" || k === "+") { e.preventDefault(); viewer.increaseScale(); }
    else if (k === "-") { e.preventDefault(); viewer.decreaseScale(); }
    else if (k === "0") { e.preventDefault(); $("fit").onclick(); }
  } else if (e.key === "Escape" && !$("find").hidden) closeFind();
});

// ---- when PDF.js has drawn something ----
bus.on("pagesinit", () => { viewer.currentScaleValue = "auto"; });
bus.on("pagechanging", e => { if (document.activeElement !== $("page")) $("page").value = e.pageNumber; });
bus.on("scalechanging", e => { $("size").textContent = Math.round(e.scale * 100) + "%"; });
bus.on("textlayerrendered", async e => { const d = layerOf(e.pageNumber); if (!d || !await textOf(e.pageNumber) || !marks) return; if (pages[e.pageNumber].n === null) count(pages[e.pageNumber]); marks.read([d]); });
bus.on("updatetextlayermatches", e => setTimeout(() => { if (marks && doc) marks.read(e.pageIndex < 0 ? self.MC_READER.blocks() : [layerOf(e.pageIndex + 1)].filter(Boolean)); }, 0));   // found words are redrawn, so their marks must be too

// ---- the start: a PDF from another tab (?tab=...&file=...), or a file to choose ----
begin("Open a PDF with marks", "Choose a PDF from this computer, or drop one here. It stays on this computer.");
const asked = new URLSearchParams(location.search), id = parseInt(asked.get("tab"), 10);
if (id >= 0) chrome.tabs.sendMessage(id, { type: "state" }).then(r => {   // is that tab still showing the same PDF?
  if (!r || !r.pdf || r.address !== asked.get("file")) throw 0;
  openTab(id, new URL(r.address));
}).catch(() => failed("The tab it was in is closed, or shows something else now." + LATER));
