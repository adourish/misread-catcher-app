// Lists easily misread words in a text, and what it asks for. See ../SKILL.md. Usage: node check.js [file] [--every] [--json]
"use strict";
const fs = require("fs"), path = require("path"), src = path.join(__dirname, "..", "..", "..", "src");
const args = process.argv.slice(2), file = args.find(a => !a.startsWith("--")), how = args.includes("--every") ? "every" : "more";
const need = f => { const p = path.join(src, f); if (!fs.existsSync(p)) { console.error("Not found: " + p + "\nKeep this skill inside the misread-catcher repository."); process.exit(1); } return p; };
const text = fs.readFileSync(file || 0, "utf8").replace(/\r\n/g, "\n");
const finder = require(need("swap-finder.js")).add(require(need("word-finder.js")).turns(fs.readFileSync(need("turn-words.txt"), "utf8")), fs.readFileSync(need("swap-words.txt"), "utf8"));
const skim = require(need("keywords.js"));
// The newer rules for things to do, when this copy of the repository has them
const newer = fs.existsSync(path.join(src, "usual-marks.js")) ? require(path.join(src, "usual-marks.js")).make(finder, skim, require(need("rules-2.js"))) : null;
const flat = text.replace(/\s/g, " "), lineOf = at => text.slice(0, at).split("\n").length;
const sentence = (at, end) => { const a = Math.max(...[". ", "? ", "! ", "\n"].map(c => { const i = text.lastIndexOf(c, at - 1); return i < 0 ? 0 : i + c.length; })), k = text.slice(end).search(/[.?!](\s|$)|\n/); return (text.slice(a, at) + "[" + text.slice(at, end) + "]" + text.slice(end, k < 0 ? text.length : end + k + 1)).replace(/\s+/g, " ").trim(); };
const r = newer ? newer.find(text, { how }) : { careful: finder.find(text, how).found }; const keys = newer ? r.keys : skim.find(flat, r.careful).filter(k => k.kind !== "careful");
const words = r.careful.map(m => ({ line: lineOf(m.at), word: m.word, risk: m.skip || /^not$/i.test(m.word) ? "easy to skip" : "could be read as " + m.for, sentence: sentence(m.at, m.at + m.len) }));
const asks = keys.map(k => ({ line: lineOf(k.at), kind: { do: "to do", when: "when", money: "how much", who: "who" }[k.kind], text: flat.slice(k.at, k.end) }));
if (args.includes("--json")) console.log(JSON.stringify({ words, asks }, null, 1));
else {
  console.log(words.length + " words to look at twice" + (words.length ? ":" : ".")); for (const w of words) console.log("  line " + w.line + ": " + w.word + " (" + w.risk + ")\n      " + w.sentence);
  console.log("\nWhat it asks for" + (asks.length ? ":" : ": nothing found.")); for (const a of asks) console.log("  line " + a.line + ", " + a.kind + ": " + a.text);
  console.log("\nFound by plain rules, which miss things. Read the whole text when it matters.");
}
