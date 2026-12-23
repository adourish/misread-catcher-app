// Marks per 1,000 words, so a rule change can be checked against "marks must not double".
// node tools/keyword-density.js            the made-up emails (test/emails.js) and the project's own writing (paper/*.md)
"use strict";
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const K = require("../src/keywords.js"), F = require("../src/word-finder.js").turns(fs.readFileSync(path.join(root, "try/data/turn-words.txt"), "utf8"));
const sets = {
  "made-up emails": require("../test/emails.js").map(e => e.text),
  "own writing (paper)": fs.readdirSync(path.join(root, "paper")).filter(f => f.endsWith(".md")).map(f => fs.readFileSync(path.join(root, "paper", f), "utf8")),
};
for (const [name, texts] of Object.entries(sets)) {
  let words = 0, keys = 0, careful = 0; const kinds = {};
  for (const t of texts) {
    words += (t.match(/[A-Za-z0-9'’$]+/g) || []).length;
    for (const s of K.find(t, F.find(t, "more").found)) { if (s.kind === "careful") careful++; else { keys++; kinds[s.kind] = (kinds[s.kind] || 0) + 1; } }
  }
  const per = n => (1000 * n / words).toFixed(1);
  console.log(`${name}: ${words} words, keywords ${per(keys)} per 1,000 (${Object.entries(kinds).map(([k, n]) => k + " " + per(n)).join(", ")}), careful ${per(careful)} per 1,000`);
}
