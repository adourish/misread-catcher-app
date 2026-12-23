/* A stand-in for Office.js and Word, for testing the panel in a plain browser. It holds one made-up document
   (self.FAKE_DOC_NAME, from test/docs.js) and offers only what a read-only panel may use: loading paragraph text,
   searching, ranges for measuring, and select(). Any other property or method the panel touches is recorded in
   self.FAKE_ILLEGAL and throws, so a test fails if the panel ever tries to change the document. */
(function () {
  "use strict";
  const ALLOWED = new Set(["items", "text", "load", "search", "getRange", "expandTo", "select", "then", "toJSON",
    "paragraphs", "body", "document", "sync", "__start", "__end"]);
  self.FAKE_ILLEGAL = []; self.FAKE_SELECTED = null; self.FAKE_SYNCS = 0;
  const doc = () => self.FAKE_DOC || self.FAKE_DOCS[self.FAKE_DOC_NAME || "short"];
  const guard = (obj, what) => new Proxy(obj, { get(t, k) {
    if (typeof k === "symbol" || ALLOWED.has(k)) return t[k];
    self.FAKE_ILLEGAL.push(what + "." + String(k));
    throw new Error("The stand-in Word refuses " + what + "." + String(k));
  } });

  const letter = c => /[A-Za-z0-9'’]/.test(c || "");
  function find(text, word, opts) {
    const out = [];
    for (let i = text.indexOf(word); i >= 0; i = text.indexOf(word, i + 1)) {
      if (opts && opts.matchWholeWord && (letter(text[i - 1]) || letter(text[i + word.length]))) continue;
      out.push(i);
    }
    return out;
  }
  function Range(p, start, end) {
    const r = { load() { return r; }, getRange(where) { return guard(Range(p, where === "End" ? end : start, where === "End" ? end : start), "Range"); },
      expandTo(o) { return guard(Range(p, Math.min(start, o.__start), Math.max(end, o.__end)), "Range"); },
      select() { self.FAKE_SELECTED = { p, at: start, len: end - start, text: doc()[p].slice(start, end) }; },
      get text() { return doc()[p].slice(start, end); }, __start: start, __end: end };
    return r;
  }
  function Paragraph(i) {
    const p = Range(i, 0, doc()[i].length);
    p.search = (word, opts) => guard({ items: find(doc()[i], word, opts).map(s => guard(Range(i, s, s + word.length), "Range")), load() {} }, "RangeCollection");
    return guard(p, "Paragraph");
  }
  self.Word = {
    run: async fn => {
      const ps = guard({ items: [], load() { this.items = doc().map((_, i) => Paragraph(i)); } }, "ParagraphCollection");
      const ctx = { document: guard({ body: guard({ paragraphs: ps }, "Body") }, "Document"), sync: async () => { self.FAKE_SYNCS++; } };
      return fn(ctx);
    }
  };
  self.Office = { HostType: { Word: "Word" }, onReady(cb) { const info = { host: self.FAKE_HOST || "Word" }; setTimeout(() => cb && cb(info), 0); return Promise.resolve(info); } };
})();
