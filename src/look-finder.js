// Words with a commoner look-alike that suits the same place: "repaired" read as "replaced". An extra on top of the word
// finder and the letter-swap words, neither of which it changes.
// Why: reading aloud, students said a commoner look-alike for a rarer word about 5 times in 100 when both words fitted
// the sentence [gregg2016]. That study tested words one letter apart; the kinds "near" and "part" here are not tested.
// MisreadLooks.add(finder, listText).find(text, how): "more" is the finder's own answer, untouched; "every" is its answer
// plus these words, each with kind "look". No AI, no network, no page code.
"use strict";
(function (root) {
function add(finder, list, opt = {}) {   // finder: anything with find(text, how). list: the text of src/look-words.txt. opt.kinds: leave out for all
  const words = new Map(), set = s => new Set((s || "").trim().split(" "));
  for (const l of list.split(/\r?\n/)) {
    const [pair, before, after] = l.split("|"), [a, b, kind] = pair.trim().split(" "); if (!b || opt.kinds && !opt.kinds.includes(kind)) continue;
    if (!words.has(a)) words.set(a, []); words.get(a).push({ for: b, how: kind, before: set(before), after: set(after) });   // the commonest look-alike comes first
  }
  function looks(text) {
    const ts = [...text.matchAll(/[A-Za-z]+(?:['\u2019][A-Za-z]+)?/g)].map(m => ({ raw: m[0], w: m[0].toLowerCase().replace(/\u2019/g, "'"), at: m.index })), found = [];
    const near = (a, b) => a && b && /^[ \u00a0\t\r\n]+$/.test(text.slice(a.at + a.raw.length, b.at)) && !/\n\s*\n/.test(text.slice(a.at, b.at));
    ts.forEach((t, i) => {
      const ls = words.get(t.w); if (!ls) return;
      const p = near(ts[i - 1], t) ? ts[i - 1].w : "", n = near(t, ts[i + 1]) ? ts[i + 1].w : "";
      if (/^[A-Z]/.test(t.raw) && p || !p && !n) return;                             // a name or a title; or nothing beside it to go by
      if (/[-\u2010\u2011]/.test((text[t.at - 1] || "") + (text[t.at + t.raw.length] || ""))) return;   // part of a longer word: "extended-release"
      const s = ls.find(s => (!p || s.before.has(p)) && (!n || s.after.has(n)));     // the look-alike has been seen beside both
      if (s) found.push({ word: t.raw, at: t.at, len: t.raw.length, for: s.for, kind: "look", how: s.how, risk: 1, skip: false });
    });
    return found;
  }
  function find(text, how = "more") {
    const r = finder.find(text, how); if (how !== "every") return r;
    const had = new Set(r.found.map(m => m.at));
    return { words: r.words, found: r.found.concat(looks(text).filter(m => !had.has(m.at))).sort((a, b) => a.at - b.at) };
  }
  return { find, marks: (text, how) => { const r = find(text, how); return { words: r.words, marks: r.found }; } };
}
const api = { add };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadLooks = api;
})(typeof self !== "undefined" ? self : this);
