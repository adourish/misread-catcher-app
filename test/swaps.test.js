// node test/swaps.test.js : checks the letter-swap words, and that they change nothing else
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const F = require("../src/word-finder.js").turns(rd("src/turn-words.txt")), S = require("../src/swap-finder.js").add(F, rd("src/swap-words.txt"));
const got = s => S.find(s, "every").found.filter(m => m.kind === "swap").map(m => m.word + ">" + m.for);
assert.deepStrictEqual(got("The trail was long."), ["trail>trial"]); assert.deepStrictEqual(got("Eat 15 grams of carbs."), ["carbs>crabs"]);
assert.deepStrictEqual(got("They waited for the clinical trial in the United States."), [], "words beside it, names, and much commoner words are left alone");
assert.deepStrictEqual(got("Carbs give energy. Mr Clam spoke."), ["Carbs>crabs"], "a capital at the start of a sentence is fine, inside one it may be a name");
const t = "The trail is unsafe. You cannot eat carbs, and do not run. ".repeat(20), plain = F.find(t, "every").found;
assert.deepStrictEqual(S.find(t), F.find(t), "Fewer marks is exactly the frozen finder's answer"); assert.deepStrictEqual(S.find(t, "more"), F.find(t, "more"));
const all = S.find(t, "every").found; assert.deepStrictEqual(all.filter(m => m.kind !== "swap"), plain, "Catch more keeps every mark it had");
all.forEach((m, i) => { assert.strictEqual(t.slice(m.at, m.at + m.len), m.word); assert(!i || all[i - 1].at < m.at, "in reading order, never two on one word"); });
assert.throws(() => S.find("x", "lots")); assert.strictEqual(S.find("", "every").found.length, 0);
const turned = new Set(rd("src/turn-words.txt").split(/\r?\n/).map(l => l.split(" ")[0])); for (const l of rd("src/swap-words.txt").trim().split(/\r?\n/)) assert(!turned.has(l.split(" ")[0]), "on both lists: " + l);
console.log("all checks passed");
