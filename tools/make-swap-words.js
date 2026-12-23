// Makes src/swap-words.txt: words that become another word when two letters next to each other swap (trail, trial).
//   node tools/make-swap-words.js
// PAIRS is picked by hand from every such pair in lib-tables/words.txt. Left out: names, codes and other languages; two
// spellings of one word (center, centre); pairs that can hardly stand in the same place (quiet, quite; lost, lots); and
// swaps of the first two letters, which the study we lean on left out too [johnson2023].
// A word is used only when its look-alike is at least a third as common. The study found this misreading in both
// directions, but its pairs were close in how common they were; "coast" read as the much rarer "coats" is not worth a mark.
// Left out after a look at the first marks on the saved real pages: tilted, titled (they never fitted the same sentence).
// Each line is: word look-alike | words before | words after. Those neighbours point plainly to the printed word (seen
// beside it at least 10 times, and over 10 times as often as beside the look-alike), so the finder leaves such a place
// alone: in that study's field, a sentence that points to the right word makes this misreading rare.
"use strict";
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), rd = f => fs.readFileSync(path.join(root, f), "utf8");
const PAIRS = `trail trial; trails trials; tired tried; sacred scared; casual causal; casually causally; angel angle; angels angles;
marital martial; dairy diary; calm clam; calms clams; unite untie; boast boats; satin stain; silver sliver;
carving craving; carvings cravings; carve crave; carved craved; bolt blot; bolts blots; boost boots; crops corps; warp wrap; warps wraps;
fired fried; flies files; signing singing; signer singer; signers singers; signs sings; complies compiles; complied compiled;
discreet discrete; discreetly discretely; curse cures; slit silt; farming framing; farmed framed; farmers framers;
barking braking; coal cola; liar lair; minuet minute; bulge bugle; spilt split; gust guts; nets nest;
closest closets; preformed performed; salted slated; gilded glided; crab carb; crabs carbs; tarp trap; pulses pluses;
infarction infraction; slave salve; garter grater; prefect perfect; coast coats; thickest thickets`.replace(/\s+/g, " ").split(";").map(s => s.trim().split(" "));
const count = new Map(rd("lib-tables/words.txt").split("\n").map(l => { const i = l.lastIndexOf(" "); return [l.slice(0, i), +l.slice(i + 1)]; }));

const swapped = (a, b) => { if (a.length !== b.length) return false; const d = [...a].map((c, i) => c === b[i] ? -1 : i).filter(i => i >= 0); return d.length === 2 && d[1] === d[0] + 1 && d[0] > 0 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]; };
const want = new Map(); for (const [a, b] of PAIRS) { if (!swapped(a, b)) throw new Error("not a swap of two letters side by side, after the first: " + a + " " + b); for (const w of [a, b]) if (!count.has(w)) throw new Error("not in the word table: " + w); for (const [w, o] of [[a, b], [b, a]]) if (3 * count.get(o) >= count.get(w)) want.set(w, o); }
const turned = new Set(rd("src/turn-words.txt").split("\n").map(l => l.split(" ")[0]));
for (const w of [...want.keys()]) if (turned.has(w)) want.delete(w);   // the finder marks those already
const all = new Set(PAIRS.flat());   // counts are needed for the look-alikes too
const before = new Map(), after = new Map(), put = (m, w, x, n) => { if (!m.has(w)) m.set(w, new Map()); m.get(w).set(x, n); };
for (const l of rd("lib-tables/pairs.txt").split("\n")) { const [x, y, n] = l.split(" "); if (all.has(y)) put(before, y, x, +n); if (all.has(x)) put(after, x, y, +n); }
const plain = (m, w, b) => [...(m.get(w) || new Map())].filter(([x, n]) => n >= 10 && n > 10 * ((m.get(b) || new Map()).get(x) || .5)).map(([x]) => x).sort().join(" ");
const lines = [...want].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([w, b]) => w + " " + b + " | " + plain(before, w, b) + " | " + plain(after, w, b));
fs.writeFileSync(path.join(root, "src/swap-words.txt"), lines.join("\n") + "\n");
console.log(lines.length + " words, " + Math.round(fs.statSync(path.join(root, "src/swap-words.txt")).size / 1024) + " KB");
