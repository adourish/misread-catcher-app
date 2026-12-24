// The reader's own choices about word pairs, and a tally of what they said about marks,
// and moving settings to another device. An extra on top of any finder.
// Everything here stays in memory: this file saves nothing and sends nothing. The caller keeps `prefs` and `tally`.
//
// prefs: { opposites: false, added: [["dose", "does"]], removed: ["unusual usual"] }
//   opposites  also mark "minimum" (maximum) and the like, from src/opposite-words.txt
//   added      the reader's own pairs: [printed word, what it is taken for]. Every place is marked
//   removed    pairs never to mark, as "printed lookalike"; "not -" is an order ("Do not run"), where the danger is skipping
// With no choices made, find() gives exactly the finder's own answer.
"use strict";
(function (root) {
const WORD = /^[a-z]{2,24}(?:'[a-z]{1,3})?$/, MOST = 200, SAID = ["shown", "caught", "right", "bad"];
const tidy = w => String(w == null ? "" : w).trim().toLowerCase().replace(/\u2019/g, "'");
const key = m => tidy(m.word) + " " + (m.skip ? "-" : tidy(m.for));

function check(printed, taken, prefs = {}) {   // why a pair can't be added, in words for the reader; "" when it can
  const a = tidy(printed), b = tidy(taken);
  if (!a || !b) return "Type both words.";
  if (!WORD.test(a) || !WORD.test(b)) return "Use one word in each box, letters only.";
  if (a === b) return "The two words are the same.";
  if ((prefs.added || []).some(([x, y]) => x === a && y === b)) return "You already have this pair.";
  if ((prefs.added || []).length >= MOST) return "You have " + MOST + " pairs, the most it can hold. Remove one first.";
  return "";
}
function addPair(prefs, printed, taken) {   // gives back new prefs; adding a pair also takes it off the removed list
  const why = check(printed, taken, prefs); if (why) throw new Error(why);
  const a = tidy(printed), b = tidy(taken);
  return { ...prefs, added: [...(prefs.added || []), [a, b]], removed: (prefs.removed || []).filter(k => k !== a + " " + b) };
}
function removePair(prefs, mark) {   // mark: one the finder gave, or { word, for }. The reader's own pair is just taken off
  const k = key(mark), all = prefs.added || [], left = all.filter(p => p.join(" ") !== k);
  return left.length < all.length ? { ...prefs, added: left } : { ...prefs, removed: [...new Set([...(prefs.removed || []), k])] };
}
function putBack(prefs, k) { return { ...prefs, removed: (prefs.removed || []).filter(x => x !== k) }; }

function add(finder, prefs = {}, opposites = null) {   // opposites: MisreadLooks.add(an empty finder, the text of src/opposite-words.txt)
  const gone = new Set(prefs.removed || []), mine = new Map();
  for (const [a, b] of prefs.added || []) if (!mine.has(a)) mine.set(a, b);
  function find(text, how = "more") {
    const r = finder.find(text, how), had = new Set(), found = [];
    const put = ms => { for (const m of ms) if (!had.has(m.at) && !gone.has(key(m))) { had.add(m.at); found.push(m); } };
    if (mine.size) put([...text.matchAll(/[A-Za-z]+(?:['\u2019][A-Za-z]+)?/g)].filter(m => mine.has(tidy(m[0]))).map(m => ({ word: m[0], at: m.index, len: m[0].length, for: mine.get(tidy(m[0])), kind: "mine", risk: 1, skip: false })));
    put(r.found);
    if (prefs.opposites && opposites) put(opposites.find(text, "every").found);
    return { words: r.words, found: found.sort((a, b) => a.at - b.at) };
  }
  return { find, marks: (text, how) => { const r = find(text, how); return { words: r.words, marks: r.found }; } };
}

// The tally: how often each pair was shown, and what the reader said. Counts only: no sentence, page, address or time.
//   shown    the pair was marked            caught  "Caught me": they had misread it
//   right    "I had it right"               bad     "Bad mark": the look-alike doesn't fit here
// "missed" is for a word with no mark ("You missed this one"): missed(tally, word). That word comes from the reader's page,
// so it is treated like their own words and left out of an export unless they agree.
function count(tally, k, said, own) { const t = { ...(tally || {}) }; t[k] = { ...(t[k] || {}) }; t[k][said] = (t[k][said] || 0) + 1; if (own) t[k].mine = true; return t; }
function note(tally, mark, said) {
  if (!SAID.includes(said)) throw new Error("said must be one of " + SAID.join(", "));
  return count(tally, key(mark), said, mark.kind === "mine");
}
function missed(tally, word) { const w = tidy(word); if (!WORD.test(w)) throw new Error("Pick one word, letters only."); return count(tally, w + " ?", "missed", true); }

// Totals for the reader to see, and for the Google form: numbers only, no words.
function totals(tally, prefs = {}) {
  const sum = s => Object.values(tally || {}).reduce((n, c) => n + (c[s] || 0), 0);
  return { ...Object.fromEntries([...SAID, "missed"].map(s => [s, sum(s)])), added: (prefs.added || []).length, removed: (prefs.removed || []).length };
}
// The JSON file the reader can export. No name, number or code for the person, and no dates.
// about: { version, level, style }, as they are now. own: true only when the reader ticks the box: then their own pairs,
// what they said about them, and the words they said were missed go in too.
function report(tally, prefs = {}, about = {}, own = false) {
  const t = tally || {}, row = k => ({ pair: k, ...Object.fromEntries(SAID.map(s => [s, t[k][s] || 0])) }), keys = Object.keys(t).sort(), gap = k => k.endsWith(" ?");
  const r = { kind: "misread-catcher-feedback", format: 1, version: about.version || "", level: about.level || "", style: about.style || "", opposites: !!prefs.opposites, totals: totals(t, prefs),
    pairs: keys.filter(k => !t[k].mine).map(row), removed: [...(prefs.removed || [])].sort() };
  if (own) r.own = { pairs: (prefs.added || []).map(p => p.join(" ")).sort(), said: keys.filter(k => t[k].mine && !gap(k)).map(row), missed: keys.filter(gap).map(k => ({ word: k.slice(0, -2), times: t[k].missed })) };
  return r;
}

// ---- What the Google form gets: the totals, and the pairs the reader leaves ticked. ----
// Every pair they answered "Caught me" for, most often first. Their own start unticked: the words could be private.
function formPairs(tally) {
  const t = tally || {};
  return Object.keys(t).filter(k => t[k].caught).sort((a, b) => t[b].caught - t[a].caught || (a < b ? -1 : 1))
    .map(k => ({ pair: k, words: k.endsWith(" -") ? k.slice(0, -2) + " (skipped)" : k.replace(" ", " / "), own: !!t[k].mine, ticked: !t[k].mine }));
}
// rows: from formPairs(), after the reader has ticked and unticked. fits is false when it is too long for a web address:
// say so, and offer the file.
function formText(rows, most = 1500) { const text = rows.filter(r => r.ticked).map(r => r.words).join(", "); return { text, fits: encodeURIComponent(text).length <= most }; }

// ---- Moving settings to another device. ----
// settings: what the extension keeps: { on, level, style, keys, off: [sites] }. The file has no answers and no counts.
const KIND = "misread-catcher-settings", FORMAT = 1, BIG = 200000, LONG = 2000, SWITCHES = ["on", "level", "style", "keys"], pairOf = p => p.join(" ");
const SITE = /^(?=.{1,253}$)[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?(?:\.[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?)*$/i, isList = (v, most) => Array.isArray(v) && v.length <= most, uniq = a => [...new Set(a)];
function settingsFile(settings, prefs = {}, sites = false) {   // sites: true only when the reader ticks the box
  const f = { kind: KIND, format: FORMAT }; for (const s of SWITCHES) if (settings[s] !== undefined) f[s] = settings[s];
  f.opposites = !!prefs.opposites; f.added = (prefs.added || []).map(p => [...p]); f.removed = [...(prefs.removed || [])]; if (sites) f.off = [...(settings.off || [])];
  return f;
}
// Reads an imported file. Gives { why: "", file } or { why: "a reason for the reader" }: any fault, and nothing is used.
// known: { levels: [names], styles: [names] } this version has. Only the fields named here are ever copied.
function readSettings(text, known = {}) {
  const no = why => ({ why, file: null });
  if (typeof text !== "string" || text.length > BIG) return no("This file is too big to be a settings file.");
  let j; try { j = JSON.parse(text.replace(/^\uFEFF/, "")); } catch (e) { return no("This file can't be read. It may be damaged."); }
  if (j && j.kind === "misread-catcher-feedback") return no("This is a feedback file, not a settings file.");
  if (!j || typeof j !== "object" || j.kind !== KIND) return no("This isn't a Misread Catcher settings file.");
  if (!Number.isInteger(j.format) || j.format < 1) return no("This file can't be read. It may be damaged.");
  if (j.format > FORMAT) return no("This file is from a newer version. Update Misread Catcher on this device, then try again.");
  const f = {};
  for (const s of ["on", "keys", "opposites"]) if (j[s] !== undefined) { if (typeof j[s] !== "boolean") return no("A setting in this file isn't right: " + s + "."); f[s] = j[s]; }
  for (const [s, names] of [["level", known.levels], ["style", known.styles]]) if (j[s] !== undefined) { if (typeof j[s] !== "string" || names && !names.includes(j[s])) return no("This file has a setting this version doesn't know: " + s + "."); f[s] = j[s]; }
  const added = j.added === undefined ? [] : j.added, removed = j.removed === undefined ? [] : j.removed;
  if (!isList(added, MOST)) return no("The list of your pairs isn't right, or has more than " + MOST + ".");
  if (!added.every(p => Array.isArray(p) && p.length === 2 && p.every(w => typeof w === "string" && WORD.test(tidy(w))) && tidy(p[0]) !== tidy(p[1]))) return no("One of the pairs in this file isn't two different words.");
  if (!isList(removed, LONG) || !removed.every(k => typeof k === "string" && k.split(" ").length === 2 && WORD.test(k.split(" ")[0]) && (k.endsWith(" -") || WORD.test(k.split(" ")[1])))) return no("The list of removed pairs in this file isn't right.");
  f.added = uniq(added.map(p => p.map(tidy).join(" "))).map(k => k.split(" ")); const mine = new Set(f.added.map(pairOf)); f.removed = uniq(removed).filter(k => !mine.has(k));
  if (j.off !== undefined) { if (!isList(j.off, LONG) || !j.off.every(s => typeof s === "string" && SITE.test(s))) return no("The list of sites in this file isn't right."); f.off = uniq(j.off.map(s => s.toLowerCase())); }
  return { why: "", file: f };
}
// What an import would do. how: "add" puts the file's lists with mine and leaves my switches alone; where the two disagree
// about a pair, mine stays. "replace" uses the file's settings and pairs; sites stay as they are if the file has none.
// Gives { why, settings, prefs, changes }: show `changes`, and save the other two only if the reader agrees.
function bringIn(settings, prefs = {}, file, how) {
  if (how !== "add" && how !== "replace") throw new Error("how must be add or replace");
  const mine = (prefs.added || []).map(pairOf), gone = prefs.removed || [], off = settings.off || [], theirs = file.added.map(pairOf), s = { ...settings }, p = { ...prefs };
  let pairs = theirs, removed = file.removed;
  if (how === "add") { pairs = uniq([...mine, ...theirs.filter(k => !gone.includes(k))]); removed = uniq([...gone, ...file.removed.filter(k => !mine.includes(k))]); if (file.off) s.off = uniq([...off, ...file.off]); }
  else { for (const k of SWITCHES) if (file[k] !== undefined) s[k] = file[k]; if (file.opposites !== undefined) p.opposites = file.opposites; if (file.off) s.off = [...file.off]; }
  const none = { settings, prefs, changes: null };
  if (pairs.length > MOST) return { why: "Together that is " + pairs.length + " pairs. The most it can hold is " + MOST + ".", ...none };
  if (removed.length > LONG || (s.off || []).length > LONG) return { why: "Together the lists are too long.", ...none };
  p.added = pairs.map(k => k.split(" ")); p.removed = [...removed];
  const diff = (a, b) => ({ more: b.filter(x => !a.includes(x)), fewer: a.filter(x => !b.includes(x)) });
  const switches = SWITCHES.filter(k => s[k] !== settings[k]).map(k => ({ name: k, from: settings[k], to: s[k] })); if (!!p.opposites !== !!prefs.opposites) switches.push({ name: "opposites", from: !!prefs.opposites, to: !!p.opposites });
  const changes = { switches, pairs: diff(mine, pairs), removed: diff(gone, removed), sites: diff(off, s.off || []) };
  changes.none = !switches.length && [changes.pairs, changes.removed, changes.sites].every(d => !d.more.length && !d.fewer.length);
  return { why: "", settings: s, prefs: p, changes };
}

const api = { add, check, addPair, removePair, putBack, note, missed, totals, report, formPairs, formText, settingsFile, readSettings, bringIn, key };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadMine = api;
})(typeof self !== "undefined" ? self : this);
