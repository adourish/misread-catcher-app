// node test/keywords.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const K = require("../src/keywords.js"), F = require("../src/word-finder.js").turns(fs.readFileSync(path.join(__dirname, "../try/data/turn-words.txt"), "utf8"));
const got = t => K.find(t, F.find(t, "more").found).map(s => s.kind + ": " + t.slice(s.at, s.end));
const T = [
  ["The old ladder is unsafe, so do not use it.", ["careful: unsafe", "careful: do not use"]],
  ["Please send the form by Friday 5 pm.", ["do: send the form", "when: by Friday 5 pm"]],
  ["The fee is $40.", ["money: $40"]],
  ["You cannot park by the gate after 6:30.", ["careful: cannot park", "when: after 6:30"]],
  ["You may go in May.", []],
  ["Could you call Dr. Lee on March 3rd at 10 am?", ["do: call Dr. Lee", "when: on March 3rd at 10 am"]],
  ["Staff can leave without signing out.", null],
  ["Sign the last page and return it within 3 days.", ["do: Sign the last page", "do: return it", "when: within 3 days"]],
  ["We need to use up 1/2 of it.", null],
  ["It costs $1,200, or $40, or 15%.", ["money: $1,200", "money: $40", "money: 15%"]],
  ["To avoid being charged, cancel at least 3 days before that date.", ["do: cancel", "when: at least 3 days"]],
  ["", []],
];
let bad = 0;
const bold = (word, other, kind, text = word) => { const c = K.careful(text, { word, for: other, kind, at: text.indexOf(word), len: word.length }); return text.slice(...c.strong); };
for (const [a, w] of [[["unsafe", "safe", "front"], "un"], [["cannot", "can", "small"], "not"], [["without", "with", "small"], "out"], [["trail", "trial", "swap"], "ai"], [["not", "now", "small", "do not go"], "not"]])
  if (bold(...a) !== w) { bad++; console.log("FAIL bold", a, bold(...a)); }
for (const [t, want] of T) { const g = got(t); if (want === null) console.log("  see:", t, g); else try { assert.deepStrictEqual(g, want); } catch { bad++; console.log("FAIL", t, "\n  got ", g, "\n  want", want); } }
// Made-up emails: every ask a reader should not miss is marked, and optional offers stay unmarked
for (const e of require("./emails.js")) {
  const spans = K.find(e.text, F.find(e.text, "more").found), g = spans.map(s => s.kind + ": " + e.text.slice(s.at, s.end).replace(/\s+/g, " "));
  for (const w of e.want) if (!g.includes(w)) { bad++; console.log("FAIL email", e.name, "missing", w, "\n  got", g); }
  for (const n of e.not) { const at = e.text.indexOf(n); if (spans.some(s => s.kind === "do" && s.at < at + n.length && at < s.end)) { bad++; console.log("FAIL email", e.name, "marked an offer:", n); } }
}
// Lone dates: a send time or a mail list row keeps no "when" with lone: false; dates in a sentence or after a label stay
const lone = t => K.find(t, [], { lone: false }).map(s => s.kind + ": " + t.slice(s.at, s.end));
for (const [t, want] of [["10:32 AM (2 hours ago)", []], ["Dec 23, 2026, 10:32 AM", []], ["Tue, Dec 23", []], ["When: Friday 6 pm", ["when: Friday 6 pm"]],
  ["Due 3/14", ["when: Due 3/14"]], ["Please send it by Friday.", ["do: send it", "when: by Friday"]]])
  try { assert.deepStrictEqual(lone(t), want); } catch { bad++; console.log("FAIL lone", t, lone(t)); }
if (K.find("10:32 AM").length !== 1) { bad++; console.log("FAIL lone dates are still found when lone is not asked for"); }
console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
