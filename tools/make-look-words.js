// Makes src/look-words.txt: words that can be taken for a commoner word that fits the same place (letter swaps,
// such as dairy and diary, have their own list).
//   python tools/likeness.py src/picked-pairs.txt > src/picked-likeness.txt && node tools/make-look-words.js
// Two sources: src/picked-pairs.txt (found by tools/find-pairs.py, then judged one by one), and OPPOSITES here, which
// differ in one part that turns the meaning round.
// Direction: a word is used only when its look-alike is at least as common. Reading aloud, students said the commoner word
// for the rarer one about 5 times in 100 when both fitted, and the reverse about once [gregg2016].
// Company: a judged pair also needs a likeness of 0.05 or more (tools/likeness.py), so its two words are used alike.
// Kind: "one" is one letter changed, the kind that study tested. "near" (a letter more or less, or two steps apart) and
// "part" (opposites) were not tested there.
// Each line: word look-alike kind | words before | words after. The neighbours are words the look-alike has been seen
// beside at least 10 times, and at least a tenth as often as the printed word. Both sides must suit it, or no mark.
"use strict";
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), rd = f => fs.readFileSync(path.join(root, f), "utf8").replace(/\r/g, "");
const OPPOSITES = `ascending descending; careful careless; colorful colorless; decrease increase; decreased increased; decreases increases; decreasing increasing; deductive inductive;
doubtful doubtless; eighteen eighty; employee employer; employees employers; exclude include; excluded included; excludes includes; excluding including; exclusion inclusion; exclusive inclusive;
exhale inhale; exhibit inhibit; exhibited inhibited; exhibits inhibits; explicit implicit; explicitly implicitly; export import; exported imported; exporting importing; exports imports; exterior interior; external internal; externally internally;
extrinsic intrinsic; fifteen fifty; fourteen forty; harmful harmless; helpful helpless; hopeful hopeless; hopefully hopelessly; hyperthermia hypothermia; hypertonic hypotonic; hypertension hypotension; intermolecular intramolecular; interpersonal intrapersonal; interviewee interviewer;
lessee lessor; licensee licensor; macroscopic microscopic; maxima minima; maximal minimal; maximize minimize; maximized minimized; maximizes minimizes; maximizing minimizing; maximise minimise; maximum minimum; meaningful meaningless;
mentee mentor; mindful mindless; nineteen ninety; painful painless; postoperative preoperative; postsynaptic presynaptic; powerful powerless; prefix postfix; seventeen seventy; sixteen sixty; thirteen thirty; trainee trainer; trainees trainers; transferee transferor; useful useless;
preserve reserve; preserved reserved; preceding receding; president resident; presidents residents; preference reference; preferred referred; prefer refer; premise promise; premises promises; preposition proposition; presume resume; presumed resumed; expression impression; expressions impressions; express impress; extent intent; extend intend; extended intended; extensive intensive; expose impose; exposed imposed; deflection inflection; detention intention; description inscription; precession procession`;
// Left out after looking at the marks on the 110 practice pages: these never fitted a whole sentence there.
const NEVER = new Set("fail fall; fails falls; heal hear; inject infect; injection infection; paying playing; receive relieve; receiving relieving; refund refuse; feeding feeling; filed filled; waiting writing; attach attack; though thought".split("; "));
const LIKE = new Map(rd("src/picked-likeness.txt").split("\n").map(l => l.split(" ")).filter(p => p.length === 3).map(([s, a, b]) => [[a, b].sort().join(" "), +s]));
const split = t => t.split("\n").filter(l => !l.startsWith("#")).join(" ").split(";").map(s => s.trim().split(/\s+/)).filter(p => p.length === 2);
const count = new Map(rd("lib-tables/words.txt").split("\n").map(l => { const i = l.lastIndexOf(" "); return [l.slice(0, i), +l.slice(i + 1)]; }));
const taken = new Set((rd("src/turn-words.txt") + rd("src/swap-words.txt")).split("\n").map(l => l.split(" ")[0]));
const one = (a, b) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;
const never = new Set([...NEVER].map(p => p.split(" ").sort().join(" "))), pairs = [], missing = new Set(), seen = new Set(); let total = 0, unlike = 0;
for (const [list, part] of [[split(OPPOSITES), true], [split(rd("src/picked-pairs.txt")), false]]) for (const [x, y] of list) {
  if (!count.has(x) || !count.has(y)) { missing.add(x + " " + y); continue; }
  const key = [x, y].sort().join(" "); if (seen.has(key)) continue; seen.add(key); if (never.has(key)) continue; total++;
  if (!part && !((LIKE.get(key) || 0) >= .05)) { unlike++; continue; }
  const [a, b] = count.get(x) <= count.get(y) ? [x, y] : [y, x];   // a: the rarer, b: its commoner look-alike
  if (!taken.has(a)) pairs.push([a, b, part ? "part" : one(a, b) ? "one" : "near"]);
}
const words = new Set(pairs.flatMap(p => p.slice(0, 2))), before = new Map(), after = new Map(), put = (m, w, x, n) => { if (!m.has(w)) m.set(w, new Map()); m.get(w).set(x, n); };
for (const l of rd("lib-tables/pairs.txt").split("\n")) { const [x, y, n] = l.split(" "); if (words.has(y)) put(before, y, x, +n); if (words.has(x)) put(after, x, y, +n); }
const suits = (m, a, b) => { const A = m.get(a) || new Map(); return [...(m.get(b) || [])].filter(([x, n]) => 10 * n >= (A.get(x) || 0)).map(([x]) => x).sort().join(" "); };
const lines = pairs.sort((p, q) => p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : count.get(q[1]) - count.get(p[1])).map(([a, b, k]) => `${a} ${b} ${k} | ${suits(before, a, b)} | ${suits(after, a, b)}`);
fs.writeFileSync(path.join(root, "src/look-words.txt"), lines.join("\n") + "\n");
fs.writeFileSync(path.join(root, "src/opposite-words.txt"), lines.filter(l => / part \|/.test(l)).join("\n") + "\n");   // a choice in settings
const by = {}; for (const p of pairs) by[p[2]] = (by[p[2]] || 0) + 1;
console.log(total + " pairs judged worth marking, " + unlike + " of them used too differently, " + pairs.length + " used:", by, new Set(pairs.map(p => p[0])).size + " words,", Math.round(fs.statSync(path.join(root, "src/look-words.txt")).size / 1024) + " KB");
if (missing.size) console.log("not in the word table:", [...missing].join("; "));
