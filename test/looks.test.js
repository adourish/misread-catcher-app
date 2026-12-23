// node test/looks.test.js : checks the look-alike words, and that they change nothing else
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const F = require("../src/word-finder.js").turns(rd("src/turn-words.txt")), W = require("../src/swap-finder.js").add(F, rd("src/swap-words.txt")), list = rd("src/look-words.txt"), L = require("../src/look-finder.js").add(W, list);
const got = s => L.find(s, "every").found.filter(m => m.kind === "look").map(m => m.word + ">" + m.for);
assert.deepStrictEqual(got("The minimum value is ten."), ["minimum>maximum"]);
assert.deepStrictEqual(got("The maximum value is ten."), [], "the commoner word is left alone");
assert.deepStrictEqual(got("The table was next to the mouth of the river."), [], "words from unlike topics are not on the list");
assert.deepStrictEqual(got("Minimum"), [], "nothing beside it to go by"); assert.deepStrictEqual(got("The Minimum value"), [], "a name or a title");
assert.deepStrictEqual(got("a minimum-value rule"), [], "part of a longer word");
const t = "The minimum value is unsafe. The trail was long, and do not run. ".repeat(20), plain = W.find(t, "every").found;
assert.deepStrictEqual(L.find(t), F.find(t), "Fewer marks is exactly the frozen finder's answer");
const all = L.find(t, "every").found; assert.deepStrictEqual(all.filter(m => m.kind !== "look"), plain, "every other mark is kept"); assert(all.length > plain.length);
all.forEach((m, i) => { assert.strictEqual(t.slice(m.at, m.at + m.len), m.word); assert(!i || all[i - 1].at < m.at, "in reading order, never two on one word"); });
assert.throws(() => L.find("x", "lots")); assert.strictEqual(L.find("", "every").found.length, 0);
const n = new Map(rd("lib-tables/words.txt").split(/\r?\n/).map(l => [l.split(" ")[0], +l.split(" ")[1]])), taken = new Set((rd("src/turn-words.txt") + rd("src/swap-words.txt")).split(/\r?\n/).map(l => l.split(" ")[0]));
for (const l of list.trim().split(/\r?\n/)) { const [a, b, k] = l.split(" "); assert(a !== b && n.get(b) >= n.get(a), "the look-alike must be the commoner word: " + a + " " + b); assert(!taken.has(a), "on two lists: " + a); assert(["one", "near", "part"].includes(k)); }
console.log("all checks passed");
