// Checks extension/pdf/lines.js: loose pieces of a PDF page put back together as text.   node test/pdf-lines.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const L = require("../extension/pdf/lines.js"), M = require("../src/word-finder.js");
const finder = M.turns(fs.readFileSync(path.join(__dirname, "../src/turn-words.txt"), "utf8"));
const bit = (x, y, str, size = 11, w = str.length * size * .5) => ({ str, transform: [size, 0, 0, size, x, y], width: w });
const texts = items => L.paragraphs(items).map(p => p.text);
let n = 0; const check = (name, got, want) => { assert.deepStrictEqual(got, want, name); n++; };

check("lines of a paragraph", texts([bit(72, 700, "The water is"), bit(72, 686, "not clean today.")]), ["The water is not clean today."]);
check("a word cut in two", texts([bit(72, 700, "The water is un-"), bit(72, 686, "safe to drink.")]), ["The water is unsafe to drink."]);
check("a hyphen before a capital stays", texts([bit(72, 700, "Jean-"), bit(72, 686, "Paul")]), ["Jean- Paul"]);
check("a bold word drawn last", texts([bit(72, 700, "Do ", 11, 17), bit(110, 700, "park here."), bit(89, 700, "not", 11, 18)]), ["Do not park here."]);
check("columns drawn row by row", texts([bit(72, 700, "You may"), bit(330, 700, "The gate is"), bit(72, 686, "not go in."), bit(330, 686, "unlocked now.")]),
  ["You may not go in.", "The gate is unlocked now."]);
check("on to the next column", texts([bit(72, 100, "Ask if you are"), bit(330, 700, "unable to come."), bit(330, 686, "Then ring.")]), ["Ask if you are unable to come. Then ring."]);
check("a heading and its text", texts([bit(72, 700, "Safety", 20), bit(72, 680, "It is not safe.")]), ["Safety", "It is not safe."]);
check("bullets stay apart", texts([bit(72, 700, "• Do not run"), bit(72, 686, "• Do not dive")]), ["• Do not run", "• Do not dive"]);
check("text drawn twice to look bold", texts([bit(72, 700, "unsafe"), bit(72.3, 700, "unsafe")]), ["unsafe"]);
check("joined letters", texts([bit(72, 700, "unﬁt for use")]), ["unfit for use"]);
check("a gap without a space", texts([bit(72, 700, "is", 11, 9), bit(84, 700, "unsafe")]), ["is unsafe"]);
check("a word in pieces", texts([bit(72, 700, "un", 11, 12), bit(84, 700, "safe")]), ["unsafe"]);
check("text on its side", texts([{ str: "Do not", transform: [0, 11, -11, 0, 50, 300], width: 33 }, { str: "write here", transform: [0, 11, -11, 0, 64, 300], width: 50 }]), ["Do not write here"]);

// Every found word points back to the letters it came from.
const items = [bit(72, 700, "It is un-"), bit(72, 686, "safe, and the list is in"), bit(72 + 24 * 5.5, 686, "ﬁnite.")]; let seen = 0;
for (const p of L.paragraphs(items)) for (const m of finder.find(p.text, "every").found) {
  seen++; const from = []; for (let i = m.at; i < m.at + m.len; i++) from.push(items[p.item[i]].str[p.off[i]]);
  check("back to the page: " + m.word, from.join("").replace(/ﬁ+/g, "fi"), m.word);
}
check("both words were found", seen, 2);
console.log(n + " checks passed.");
