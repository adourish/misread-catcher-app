// node test/finder.test.js : checks the word finder on plain sentences
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), F = require("../src/word-finder.js"), rd = f => fs.readFileSync(path.join(__dirname, "../lib-tables", f), "utf8");
const T = F.build(rd("words.txt"), rd("pairs.txt"), rd("threes.txt"));
const has = (s, w, b) => T.find(s).found.some(m => m.word.toLowerCase() === w && m.for === b);
assert(has("If the vaccines are not available, ask your doctor.", "not", "now")); assert(has("They cannot be controlled.", "cannot", "can"));
assert(has("It is available without a prescription.", "without", "with")); assert(has("Tell us if you have ever had a heart attack.", "ever", "never"));
assert(has("The water is unsafe to drink.", "unsafe", "safe")); assert(has("He is unable to work.", "unable", "able"));   // the word on the page can be a rare one
assert(!has("You must sign here.", "sign", "sing"), "a look-alike that does not fit is left alone"); assert.deepStrictEqual(T.find("").found, []);
assert(T.alike("abolitionist").includes("abolition") && T.alike("trial").includes("trail"), "endings and swapped letters are look-alikes");
const t = "They cannot be controlled. It is not available without a prescription. Tell us if you have ever had a heart attack. ".repeat(20);
const at = s => T.marks(t, s).marks.map(m => m.at), few = at("Few"), normal = at("Normal"), more = at("More"), all = at("All");
assert(few.length > 0 && few.length <= normal.length && normal.length <= more.length && more.length <= all.length, "a higher setting never marks fewer");
assert(few.every(a => normal.includes(a)) && normal.every(a => more.includes(a)) && more.every(a => all.includes(a)), "each setting keeps the marks of the one below");
const ms = T.marks(t, "All").marks; ms.forEach((m, i) => { assert.strictEqual(t.slice(m.at, m.at + m.len), m.word); assert(m.risk > 0 && m.risk <= 1 && (!i || ms[i - 1].risk >= m.risk)); });
assert.throws(() => T.marks(t, "Lots")); assert.strictEqual(F.build("", "", "").find("It is now open.").found.length, 0, "empty tables mark nothing");
assert(!/require\(|fetch\(|XMLHttp|document\.|window\./.test(fs.readFileSync(path.join(__dirname, "../src/word-finder.js"), "utf8")), "the library uses no files, network or page");
console.log("all checks passed");

// The rule with no tables: words that turn a sentence round
const U = F.turns(fs.readFileSync(path.join(__dirname, "../src/turn-words.txt"), "utf8")), hit = (s, w, h) => U.find(s, h).found.some(m => m.word.toLowerCase() === w);
assert(hit("The lane behind the old mill is unsafe after rain.", "unsafe") && hit("You do not have to pay.", "not") && hit("They don't let you appeal.", "don't") && hit("Keep it dry (not in the bathroom).", "not"));
assert(hit("Do not drive after this.", "not") && hit("Swallow it whole; do not chew it.", "not") && hit("Don't stop taking it.", "don't"), "orders are marked"); assert(!hit("If you do not leave by then, call us.", "not") && hit("If you do not leave by then, call us.", "not", "every"), "every still marks more");
assert(!hit("Come inside and sit by the side.", "inside", "every")); assert.throws(() => U.find("x", "lots")); assert.strictEqual(U.find("").found.length, 0);
const w = "It is unsafe, and you cannot stay without a mask. ", many = U.find(w.repeat(5), "every").found, some = U.find(w.repeat(5)).found; assert(some.every(m => many.some(x => x.at === m.at)), "more is always part of every"); many.forEach(m => assert.strictEqual(w.repeat(5).slice(m.at, m.at + m.len), m.word));
const skip = (s, w) => U.find(s).found.find(m => m.word.toLowerCase() === w).skip;
assert(skip("Do not take a double dose.", "not") && skip("Swallow it whole; do not chew it.", "not") && skip("Don't stop taking it.", "don't"), "orders carry skip: true");
assert(skip("You do not have to pay.", "not") === false && skip("It is not suitable.", "not") === false && skip("They don't let you appeal.", "don't") === false && skip("It is unsafe.", "unsafe") === false, "nothing else does");
assert(skip("Never reuse needles.", "never") && skip("Wash them and never share them.", "never"), "orders with never"); assert(!hit("I have never seen it.", "never") && !hit("Never mind that.", "never"));
assert(hit("The following nonprescription products may interact.", "nonprescription")); assert(skip("Call if they get worse or do not go away.", "not") === false);
console.log("the rule with no tables passes too");
