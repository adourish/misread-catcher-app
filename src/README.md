# The word finder

Finds the words a reader could take for a look-alike. No AI, no network and no page code.

## Start here: words that turn a sentence round

No word tables, only the 19 KB list in `src/turn-words.txt`:

```js
const finder = MisreadFinder.turns(turnWordsText);
const { words, found } = finder.find(text, "more");   // "more", or "every" to mark every such word
// each one: { word, at, len, for, kind, risk, skip }, in reading order
// skip: true on an order ("Do not chew"), where missing "not" altogether is the danger, not reading it as `for`
```

**Version 1 is frozen (tag `v1`).** On 16 new pages "more" found 70 of 77 risky look-alikes (91%) and all 29 orders, and 70 of its 101 other marks were useful (69%). One AI judge, which also wrote the rule. Two stricter AI judges, on other pages, both called only 13 of 80 marks useful (16%). See [finder-notes.md](../paper/finder-notes.md).

## Letter-swap words, an extra for "every"

`src/swap-finder.js` adds words such as "trail" (read as "trial") from `src/swap-words.txt`, without changing the finder:

```js
const finder = MisreadSwaps.add(MisreadFinder.turns(turnWordsText), swapWordsText);   // "more" is unchanged; "every" gets them too, kind: "swap"
```

## A longer list, not in use

`src/look-finder.js` and `src/look-words.txt` add 647 pairs such as "minimum" and "maximum". Few of their marks were useful on real pages, so the extension leaves them out.

## The older finder, with word tables

`src/word-finder.js` is a stand-alone library: no AI, no network and no page code.

```js
const finder = MisreadFinder.build(wordsText, pairsText, threesText);   // the three files in lib-tables/
const { words, marks } = finder.marks(text, "Normal");                  // Few, Normal, More or All
// each mark: { word, at, len, for, kind, risk }, riskiest first; sort by `at` before drawing them
```

- Swaps that turn a sentence round (cannot and can, not and now, unsafe and safe) always come first, with a risk of 0.5 or more.
- The settings are the most it will mark. Many pages have fewer risky words than the setting allows.
- `lib-tables/` is 20 MB, or 7.7 MB zipped. `small-tables/` is 5.5 MB, or 2.1 MB zipped: it gives the same sentence-turning marks on all 57 test pages. Use it when only those are wanted (risk of 0.5 or more).
- Tests: `node test/finder.test.js`. Counts on saved pages: `node tools/count.js lib-tables`.
- Where the tables come from: [TABLES-LICENCE.md](../TABLES-LICENCE.md).
