// Counts the marks at each setting on every saved page. node tools/count.js [tables folder] [least count kept]
"use strict";
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), F = require("../src/word-finder.js");
const dir = path.resolve(root, process.argv[2] || "tables"), least = +process.argv[3] || 0;
const rd = f => { const t = fs.readFileSync(path.join(dir, f), "utf8"); return least && f !== "words.txt" ? t.split("\n").filter(l => +l.slice(l.lastIndexOf(" ") + 1) >= least).join("\n") : t; };
const t0 = Date.now(), T = F.build(rd("words.txt"), rd("pairs.txt"), rd("threes.txt")), ready = Date.now() - t0;
const sets = Object.keys(F.SETTINGS), sum = { words: 0 }, kinds = {}, all = [], files = fs.readdirSync(path.join(root, process.env.PAGES || "sample")).filter(f => f.endsWith(".txt")).sort();
const lines = ["| Page | Words | " + sets.join(" | ") + " | All, per 100 |", "|---|---|" + sets.map(() => "---|").join("") + "---|"]; let ms = 0;
for (const f of files) {
  const t = fs.readFileSync(path.join(root, process.env.PAGES || "sample", f), "utf8"), a = performance.now(), r = T.find(t); ms += performance.now() - a;
  const n = sets.map(s => T.marks(t, s).marks.length); sum.words += r.words; sets.forEach((s, i) => sum[s] = (sum[s] || 0) + n[i]);
  lines.push("| " + [f.slice(0, -4), r.words, ...n, (100 * n[3] / r.words).toFixed(1)].join(" | ") + " |");
  r.found.forEach((m, k) => { kinds[m.kind] = (kinds[m.kind] || 0) + 1; all.push({ f, share: (k + 1) / r.words * 100, ...m, near: (t.slice(Math.max(0, m.at - 45), m.at) + "[" + m.word + " > " + m.for + "]" + t.slice(m.at + m.len, m.at + m.len + 35)).replace(/\s+/g, " ") }); });
}
lines.push("| **Total** | " + [sum.words, ...sets.map(s => sum[s]), (100 * sum.All / sum.words).toFixed(1)].join(" | ") + " |");
if (require.main === module) { console.log(lines.join("\n")); console.log("\nKinds:", JSON.stringify(kinds), "\nReady in", ready, "ms; all pages read in", ms.toFixed(0), "ms"); }
module.exports = { all, T };
