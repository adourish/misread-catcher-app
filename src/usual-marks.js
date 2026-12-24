// The usual marks, with better things to do. Careful words, times, amounts and names are exactly what version 1 gives
// (word-finder.js and keywords.js). Only the things to do are new: they come from rules-2.js in place of the old ones.
// Nothing is hidden: a careful word, a time or an amount inside a thing to do keeps its own mark.
//   const M = MisreadMarks.make(finder, SkimWords, MisreadRules2)
//     finder: the version 1 finder in use, with the reader's own pairs if there are any
//   M.find(text, { how, reader, before })  gives { careful, keys, old }:   (old: how many things to do version 1 finds)
//     careful  the finder's own marks, untouched: draw them as now
//     keys     { at, end, kind: "do" | "when" | "money" | "who" } in reading order. A "do" also has not (true for "do not use
//              it") and inside: the careful words, times and amounts within it, { at, end, kind, word }
//   A "do" may lie over a careful word, a time, an amount or a name. Draw the "do" first and the others on top of it, so
//   that "not" in "do not take with food" still shows. No two keys of the other kinds overlap, and no two "do"s overlap.
//     how: "more" (the start, "Fewer marks") or "every", as for the finder.   reader: MisreadRules2.about(the whole page's
//     text), worked out once.   before: for a list item, the line above the list ("You can:", "Please bring:").
// No AI, no network, no page code. How well it does: paper/usual-marks.md.
"use strict";
(function (root) {
function make(finder, skim, rules) {
  function find(text, opt = {}) {
    const flat = text.replace(/\s/g, " "), careful = finder.find(text, opt.how || "more").found, reader = opt.reader === undefined ? rules.about(text) : opt.reader;
    const all = skim.find(flat, careful, { lone: false }), others = all.filter(k => k.kind !== "careful" && k.kind !== "do").map(k => ({ at: k.at, end: k.end, kind: k.kind }));
    const within = (d, x) => x.at >= d.at && x.end <= d.end, words = careful.map(m => ({ at: m.at, end: m.at + m.len, kind: "careful", word: m.word }));
    const dos = rules.find(text, { reader, lead: opt.before ? rules.leadOf(opt.before, true) : "", more: true }).filter(d => d.kind === "do")
      .map(d => ({ at: d.at, end: d.end, kind: "do", not: !!d.not, why: d.why, inside: words.concat(others).filter(x => within(d, x)).sort((a, b) => a.at - b.at) }));
    return { careful, old: all.filter(k => k.kind === "do").length, keys: others.concat(dos).sort((a, b) => a.at - b.at || b.end - a.end) };
  }
  return { find };
}
// Fewer marks where a page is nearly all orders: when everything is marked, nothing stands out.
//   thin(list, room) takes every thing to do on the page in reading order, { word (how many words come before it), strength },
//   and gives back a list of true (show it) or false. Strong ones always show. Plain orders ("Wash your hands") fill the
//   room that is left, the ones furthest from any other thing to do first, so the marks are spread over the page.
//   room(old, other): how many things to do fit, when the old rules had "old" of them and the page has "other" marks besides.
const MOST = 1.1, SPARE = 1;
const room = (old, other, most = MOST) => Math.floor((old + other) * most) + SPARE - other;
function thin(list, room) {
  const keep = list.map(m => m.strength >= 1.5); let left = room - keep.filter(Boolean).length;
  if (list.length <= room) return list.map(() => true);
  for (const near of [120, 60, 30, 20, 10, 5, 0]) {
    let last = -Infinity;
    for (let i = 0; i < list.length && left > 0; i++) {
      if (keep[i]) { last = list[i].word; continue; } if (list[i].word - last <= near) continue;
      let k = i + 1; while (k < list.length && !keep[k]) k++; if (k < list.length && list[k].word - list[i].word <= near) continue;
      keep[i] = true; last = list[i].word; left--;
    }
  }
  return keep;
}
// 5 "do not", 4 urgent or a dose, 2 with a time, an amount or a "please" or "must", 1 a plain order
const strength = d => d.not ? 5 : /^(?:urgent|dose)$/.test(d.why) ? 4 : /^(?:please|must|ask|must-be|need)$/.test(d.why) || (d.inside || []).some(i => i.kind === "when" || i.kind === "money") ? 2 : 1;
const api = { make, thin, room, strength };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadMarks = api;
})(typeof self !== "undefined" ? self : this);
