/* The part of the Word add-in that needs no Word: finds the risky words in the document's paragraphs and words the
   tip for each, the same way as the browser extension (extension/content.js). Plain functions, so they can be tested
   in Node with sample documents. */
(function (root) {
  "use strict";

  const NOT = /^not$/i;   // every "not" gets the "easy to skip" tip, never "could be read as now" (it is ~5x commoner)
  const SKIP_TIP = "Read this word with care: it is easy to skip";

  // The look-alike with its neighbours, as the reader might take it in: "is safe to".
  function around(text, at, len, alike) {
    const before = text.slice(0, at).match(/([A-Za-z'’]+)[  ]+$/), after = text.slice(at + len).match(/^[  ]+([A-Za-z'’]+)/);
    const word = text.slice(at, at + len), same = /^[A-Z]/.test(word) ? alike[0].toUpperCase() + alike.slice(1) : alike;
    return [before && before[1], same, after && after[1]].filter(Boolean).join(" ");
  }

  // A few words either side of the marked word, so the list shows where it is.
  function context(text, at, len) {
    const left = text.slice(0, at).split(/\s+/).filter(Boolean).slice(-4).join(" ");
    const right = text.slice(at + len).split(/\s+/).filter(Boolean).slice(0, 4).join(" ");
    return { left: (text.slice(0, at).split(/\s+/).filter(Boolean).length > 4 ? "… " : "") + left,
             right: right + (text.slice(at + len).split(/\s+/).filter(Boolean).length > 4 ? " …" : "") };
  }

  /* paragraphs: the text of each paragraph, in document order (Word's body.paragraphs).
     finder: MisreadFinder.turns(list). how: "more" (Fewer marks) or "every" (Catch more).
     Returns the marks in reading order: { p, at, len, word, skip, tip, said, left, right } */
  function findAll(paragraphs, finder, how) {
    const out = [];
    paragraphs.forEach((text, p) => {
      if (!text || !/[A-Za-z]/.test(text)) return;
      for (const m of finder.find(text, how).found) {
        const skip = !!m.skip || NOT.test(m.word), c = context(text, m.at, m.len);
        const phrase = skip ? "" : around(text, m.at, m.len, m.for);
        out.push({ p, at: m.at, len: m.len, word: m.word, skip, left: c.left, right: c.right,
          tip: skip ? SKIP_TIP : "Could be read as: “" + phrase + "”",
          said: "Marked word " + m.word + ". " + (skip ? SKIP_TIP : "Could be read as " + phrase) + "." });
      }
    });
    return out;
  }

  // Of several places Word found for the same word in one paragraph, the one nearest the finder's place.
  // starts: how far into the paragraph each found place starts, as Word measures it.
  function nearest(starts, at) {
    let best = 0;
    starts.forEach((s, i) => { if (Math.abs(s - at) < Math.abs(starts[best] - at)) best = i; });
    return best;
  }

  const api = { findAll, around, nearest, SKIP_TIP };
  if (typeof module === "object" && module.exports) module.exports = api; else root.MC_CORE = api;
})(typeof self !== "undefined" ? self : this);
