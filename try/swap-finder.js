// Words with two letters swapped: "trail" read as "trial". An extra on top of the word finder, which it never changes.
// Why: readers read such words as the other word, in both directions, and noticed doing it about 7 times in 100 in silent
// reading [johnson2023]. No one has yet shown that marking them helps.
// MisreadSwaps.add(finder, listText).find(text, how): "more" is the word finder's own answer, untouched, so the reading
// test still holds; "every" is its answer plus these words, each with kind "swap". No AI, no network, no page code.
"use strict";
(function (root) {
function add(finder, list) {   // finder: MisreadFinder.turns(...). list: the text of src/swap-words.txt
  const words = new Map();
  for (const l of list.split(/\r?\n/)) {
    const [pair, before, after] = l.split("|"), [a, b] = pair.trim().split(" "); if (!b) continue;
    words.set(a, { for: b, before: new Set((before || "").trim().split(" ")), after: new Set((after || "").trim().split(" ")) });
  }
  function swaps(text) {
    const ts = [...text.matchAll(/[A-Za-z]+(?:['\u2019][A-Za-z]+)?/g)].map(m => ({ raw: m[0], w: m[0].toLowerCase().replace(/\u2019/g, "'"), at: m.index })), found = [];
    const near = (a, b) => a && b && /^[ \u00a0\t\r\n]+$/.test(text.slice(a.at + a.raw.length, b.at)) && !/\n\s*\n/.test(text.slice(a.at, b.at));
    ts.forEach((t, i) => {
      const s = words.get(t.w); if (!s) return;
      const p = near(ts[i - 1], t) ? ts[i - 1].w : "", n = near(t, ts[i + 1]) ? ts[i + 1].w : "";
      if (/^[A-Z]/.test(t.raw) && p) return;                             // a name or a title: "United Kingdom"
      if (p && s.before.has(p) || n && s.after.has(n)) return;           // the words beside it point plainly to this word
      found.push({ word: t.raw, at: t.at, len: t.raw.length, for: s.for, kind: "swap", risk: 1, skip: false });
    });
    return found;
  }
  function find(text, how = "more") {
    const r = finder.find(text, how); if (how !== "every") return r;
    return { words: r.words, found: r.found.concat(swaps(text)).sort((a, b) => a.at - b.at) };
  }
  return { find, marks: (text, how) => { const r = find(text, how); return { words: r.words, marks: r.found }; } };
}
const api = { add };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadSwaps = api;
})(typeof self !== "undefined" ? self : this);
