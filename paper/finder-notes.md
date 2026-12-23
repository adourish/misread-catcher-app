# Notes for sections 4 and 5: the word finder and the page counts (2026-12-22)

## How it works
1. **Look-alikes.** For each word: one letter different, missing or added; two letters swapped; a different ending; a front part such as "un" added or lost; and a short list of small words. The word on the page may be rare; the look-alike may not.
2. **Does it fit?** Runs of two and three words are looked up. The look-alike must have been seen beside its neighbours, and be no more than ten times less likely there than the real word.
3. **Risk, 0 to 1.** Higher when the two look more alike, the look-alike is commoner, it fits better, and the meaning changes more. Swaps that turn a sentence round always rank above the rest.
4. **Setting.** At most 1, 2 or 5 marks in 100 words (Few, Normal, More), or every one found (All).

## Counts
22 public pages (`pages.txt`), first 1,500 words or so of each:

| Page | Words | Few | Normal | More | All | All, per 100 |
|---|---|---|---|---|---|---|
| gov-driving | 492 | 5 | 6 | 6 | 6 | 1.2 |
| gov-jury-service | 316 | 3 | 6 | 8 | 8 | 2.5 |
| gov-social-security | 356 | 4 | 7 | 10 | 10 | 2.8 |
| gov-voting | 271 | 2 | 2 | 2 | 2 | 0.7 |
| health-antidepressants | 1206 | 12 | 14 | 14 | 14 | 1.2 |
| health-asthma | 1503 | 11 | 11 | 11 | 11 | 0.7 |
| health-flu-vaccine | 1117 | 11 | 18 | 18 | 18 | 1.6 |
| health-ibuprofen | 1497 | 15 | 28 | 28 | 28 | 1.9 |
| health-paracetamol | 1075 | 11 | 22 | 35 | 35 | 3.3 |
| health-warfarin | 1501 | 15 | 30 | 33 | 33 | 2.2 |
| law-dismissal | 366 | 4 | 7 | 10 | 10 | 2.7 |
| law-tenant-rights | 180 | 1 | 1 | 1 | 1 | 0.6 |
| money-overpayment | 257 | 3 | 5 | 5 | 5 | 1.9 |
| money-tax-credit | 322 | 1 | 1 | 1 | 1 | 0.3 |
| money-tax-refund | 671 | 7 | 13 | 14 | 14 | 2.1 |
| safety-smoke-alarms | 745 | 7 | 13 | 13 | 13 | 1.7 |
| school-dyslexia-handbook | 1532 | 15 | 15 | 15 | 15 | 1.0 |
| science-nasa-mars | 1504 | 15 | 25 | 25 | 25 | 1.7 |
| story-sherlock | 1620 | 16 | 32 | 47 | 47 | 2.9 |
| wiki-abolitionism | 1494 | 15 | 18 | 18 | 18 | 1.2 |
| wiki-photosynthesis | 1607 | 16 | 23 | 23 | 23 | 1.4 |
| wiki-simple-moon | 1570 | 16 | 27 | 27 | 27 | 1.7 |
| **Total** | 21202 | 205 | 324 | 364 | 364 | 1.7 |

- Ten fresh pages (`tools/fresh-pages.txt`), 9388 words: Few 93, Normal 154, More 168, All 168.
- 25 check pages (`tools/check-pages.txt`), 22466 words: Few 220, Normal 362, More 385, All 385.

## Hand checks
"Useful" means the look-alike fits the whole sentence and changes its meaning. **One judge only, an AI agent working on the project.** A person should repeat it.

| What was judged | Useful |
|---|---|
| 100 random Normal marks, ten fresh pages, before ranking sentence-turning swaps first | about 13 of 100 |
| Sentence-turning swaps, 50 of 52 on the 22 first pages, after | about 30 of 50 |
| Sentence-turning swaps, all 34 on the fresh pages (a few "before" marks have since been moved down) | about 19 of 34 |


**Independent check.** The 25 check pages were chosen and committed before any rule was changed (commit eb4ca47), and the rules were committed (8b86bd8) before the marks were looked at.

| What was judged | Useful |
|---|---|
| All 45 sentence-turning marks on the check pages | 32 of 45 (71%) |
| The same, counting a standard sentence repeated on several medicine pages once | 24 of 37 (65%) |

**What changed between the two checks, from the marks already judged:**
- Only losing a turn counts now (cannot read as can). Gaining one (can read as can't) was often not useful.
- Fronts that are not opposites are left out (inside and side, dismiss and miss).

**What still goes wrong:** the other word fits its neighbours but not the whole sentence ("suddenly blocked and unable to flow"), or the sentence means the same either way ("not eligible or unable to apply").

- Sentence-turning marks are rare: 45 in 22,466 words, about 1 in 500.
- How many the finder misses is measured in "What it misses", below.

## Limits
- Word tables see only a few neighbouring words, not the sentence. Most ordinary look-alikes (planet and plant, tablet and table) pass although a reader would notice.
- "Abolitionist" is not marked in the sentences we tried. The two are listed as look-alikes, but the tables don't show "abolition" fitting there. Ordinary word endings are mostly missed.
- The pages were cut to about 1,500 words each, chosen by us, not at random.
- **A known miss:** "The lane behind the old mill is unsafe after rain" is not marked. The tables have not seen "safe" beside those neighbours, though "unsafe for skating" is marked. The fit rule may be too strict for swaps that turn a sentence round. Any change needs new check pages.
- Two spellings of one word (color and colour, gray and grey) are wrongly treated as look-alikes in the All setting.

## The second judge's sheet
`tools/judge.html` shows 60 of the 177 places from "Three rules compared", mixed and not labelled: 32 that the looser rule marks, 16 it leaves out, and 12 orders. Phrases already shown to the project's owner were left out where we could. The answers file is compared with the first judge by `node tools/compare-judges.js <file>`. It replaces an earlier sheet made from the older finder's marks, which nobody had filled in as far as we know.

## What it misses (2026-12-22)
**The finder marked 20 of the 97 risky places, about 1 in 5. It missed 77.**

**How we counted.** 13 new pages were chosen and committed first (`tools/miss-pages.txt`, commit 9531240); one could not be fetched, which left 12 pages and about 12,000 words. No rule was changed. `tools/list-places.js` listed all 202 places where a word could be read as its opposite. One judge (an AI agent) decided for each whether the other word fits the whole sentence and changes the meaning, before seeing what the finder had marked. `node tools/miss-score.js` gives these numbers.

| | Marked | Not marked |
|---|---|---|
| The other word fits (97) | 20 | 77 |
| It does not fit (105) | 7 | 98 |

| Kind of word, where the other word fits | Found | Missed |
|---|---|---|
| not, read as now | 2 | 33 |
| A lost front part (unusual, illegally, insolvent) | 5 | 31 |
| cannot or can't, read as can | 8 | 3 |
| Other n't words (don't, didn't, doesn't) | 0 | 8 |
| without, read as with | 0 | 2 |
| ever, read as never | 2 | 0 |
| now, read as not | 3 | 0 |

One page about unclaimed money repeats "unclaimed" 11 times where it counts, all missed. Counting it once gives 20 of 86.

**Why it misses them**
- **The fit rule is too strict.** It needs to have met the other word beside the same neighbours. "Unusual stress" is missed because the tables never met "usual stress".
- **"Not" is far commoner than "now" in most of these places,** so the rule that drops anything ten times less likely removes it.
- **Most n't words are not in its list at all.**

**What this suggests.** Marking every word on the list, with no word tables, would have caught all 97 with 202 marks, so 48% useful, at about 17 marks in 1,000 words. The finder's marks were 74% useful (20 of 27), at about 2 in 1,000. A better rule probably lies between the two. Any change needs new pages again.

**Limits.** One judge. We chose the pages. The list covers words that lose a turn, plus ever, never, now and not. It leaves out other ways to turn a sentence, such as "harmless" and "harmful". Whether readers really misread "not" as "now" is still a guess: no study we found measures it.

## Three rules compared (2026-12-22)
**These numbers are for the rule frozen at commit 950204e. The rule changed after this test: it now marks orders too. See "The rule with orders".** Running `tools/three-way.js` today gives the changed rule's numbers on these pages (113 marks), because it uses the current code.

**The looser rule found 65 of 76 risky places (86%), and 65 of its 88 marks were useful (74%). It needs no word tables.**

15 new pages were committed first (`tools/three-way-pages.txt`, commit aaf3701); two could not be fetched, which left 13 pages and 12,367 words. The looser rule was built only from the 202 places in "What it misses", and committed (950204e) before the new places were listed. One judge (an AI agent) decided which of the 177 places fit before seeing any rule's marks. `node tools/three-way.js` gives these numbers.

| Rule | Marks | Useful | Found | Missed | Marks in 1,000 words | Size |
|---|---|---|---|---|---|---|
| Today's rule, with word tables | 17 | 11 (65%) | 11 of 76 (14%) | 65 | 1.4 | 20 MB, or 5.5 MB for the small set |
| **Looser rule, no tables** | 88 | 65 (74%) | 65 of 76 (86%) | 11 | 7.1 | 18 KB list |
| Plain list, every such word | 153 | 72 (47%) | 72 of 76 (95%) | 4 | 12.4 | 18 KB list |

**How the looser rule works.** It starts from the plain list and leaves out places where the other word plainly does not fit. It looks only at the three words before and the one after. For example:
- "Do not drive" is an order, and a reader would notice "Do now drive". "You do not have to pay" is marked.
- "Without talking" is left out, because "with talking" does not fit. "Without a pulse" is marked.
- "An unusual" is left out, because "an usual" would be noticed.

**What it still gets wrong.**
- Lost front parts are its weakest kind: 11 of 25 marks useful. "Rapid or irregular heartbeat" is marked, though "regular" makes no sense in a list of symptoms.
- It misses "not" after a noun or a colon ("a correlation not seen in", "if food is: not stored").

**Limits.**
- The same AI agent wrote the rule and judged the places, so a person should repeat it.
- We chose the pages, and most are health and government pages.
- The rule leaves out orders such as "Do not drive" on purpose. That is a guess about what readers notice, not something we have tested. The plain list marks them.

## Orders, such as "Do not drive" (2026-12-22)
The looser rule leaves out orders on a guess: that a reader would notice "Do now drive". `node tools/orders.js` counts them on all 82 saved pages.

| Pages | Words | Marks now | Orders | Marks in 1,000 words, now | With orders |
|---|---|---|---|---|---|
| 25 health and safety pages | 26,029 | 208 | 94, of which 1 marked | 8.0 | about 11.6 |
| 57 other pages | 51,333 | 334 | 13, of which 7 marked | 6.5 | about 6.6 |

- **What it skips:** "Do not take a double dose", "Do not stop taking", "do not drive", "do not give aspirin to children".
- **The rule is not consistent.** It marks "Don't" at the start of an order, but not "Do not".
- **The guess covers only one mistake.** A reader could also skip "not" altogether, and "Do take a double dose" fits. Staub and others (staub2018) found readers often miss a repeated or missing small word. That is not the same as skipping a word that is there, so this is still a guess.
- **Suggestion:** mark orders in the normal setting too. The cost falls almost only on health and safety pages, where a missed "not" matters most. The 12 orders on the second judge's sheet will show whether a person agrees.
- The count finds orders by their shape and is not exact: a few are not orders ("DVLA do not guarantee").

## The rule with orders (2026-12-22)
The rule now marks orders such as "Do not take a double dose" in the normal setting (commit 4ee1236). 14 new pages, mostly health and safety, were committed first (`tools/orders-pages.txt`, commit c291b04); two could not be fetched, which left 12 pages and 9,008 words. One judge (an AI agent) judged all 146 places before seeing any marks. `node tools/orders-test.js` gives these numbers.

Two kinds of mistake are counted apart:
- **Look-alike:** the other word fits the whole sentence and changes it, as in every earlier test.
- **Order:** "not" or "never" is skipped altogether, which turns an order round. Every real order counts as risky here, by definition, so these marks are useful only if readers do skip the word. We have not tested that.

| | Health and safety, 10 pages | Other, 2 pages | All 12 |
|---|---|---|---|
| Marks | 86 | 4 | 90 |
| Marks in 1,000 words | 10.7 | 4.1 | 10.0 |
| Look-alikes found | 31 of 42 (74%) | 3 of 4 | 34 of 46 (74%) |
| Orders found | 38 of 42 (90%) | 1 of 1 | 39 of 43 (91%) |
| Useful, counting orders | 69 of 86 (80%) | 4 of 4 | 73 of 90 (81%) |
| Useful, not counting orders as useful | 31 of 86 (36%) | 3 of 4 | 34 of 90 (38%) |
| Useful, with order marks set aside | 31 of 48 (65%) | 3 of 3 | 34 of 51 (67%) |

**Quote the 81% only with its definition.** It depends on orders being worth marking, which is a decision and not a finding.

**On look-alikes the rule did worse than before:** it found 74%, against 86% in the earlier test, and 67% of the marks that aren't orders were useful, against 74%. That part of the rule did not change, so the difference comes from the pages.
- **7 of the 12 misses are one word, "nonprescription",** which is not in the list. All 7 are on one page.
- The others are short forms ("you've not had"), "often not", "may not" before a quotation mark, and "nontaxable".

**All 4 missed orders use "never"**, such as "Never reuse needles". The rule leaves out "never" everywhere, because "ever reuse needles" would be noticed. Skipping it altogether might not be.

**Suggested next change, not made:** mark orders that start with "Never", and add the missing "non" words. It would need new pages again.

## Version 1, and all the rounds (2026-12-22)
**The rule is frozen as version 1 (tag `v1`; the rule itself was last changed in commit dd23628).** From here only people's scores and the reading test should change it, so that we don't keep fitting it to pages we pick ourselves.

**Changed since "The rule with orders":** orders with "never" are marked ("Never reuse needles"), 39 "non" words were added (such as "nonprescription"), and order marks carry `skip: true`. The list is 911 words, 19 KB.

**The last test.** 16 new pages, 11,597 words, were committed first (`tools/v1-pages.txt`, commit 83a6182), then the rule (dd23628). All 176 places were judged before any marks were seen. `node tools/v1-test.js` gives these numbers.

| | Health and safety, 11 pages | Other, 5 pages | All 16 |
|---|---|---|---|
| Marks in 1,000 words | 12.6 | 6.3 | 11.2 |
| Look-alikes found | 57 of 63 (90%) | 13 of 14 (93%) | 70 of 77 (91%) |
| Orders found | 29 of 29 | none on these pages | 29 of 29 |
| Useful, with order marks set aside | 57 of 85 (67%) | 13 of 16 (81%) | 70 of 101 (69%) |
| Useful, counting every order | 86 of 114 (75%) | 13 of 16 (81%) | 99 of 130 (76%) |

"Catch more" (`every`) on the same 16 pages found all 77 look-alikes and all 29 orders, at 13.4 marks in 1,000 words, with 77 of 126 useful (61%) when orders are set aside.

**Every round on pages chosen before the rule was changed**

| Round | Rule | Pages | Look-alikes found | Useful marks, orders set aside | Marks in 1,000 words |
|---|---|---|---|---|---|
| 1 | Word tables | 25 | not measured | 32 of 45 (71%) | 2.0 |
| 2 | Word tables | 12 | 20 of 97 (21%) | 20 of 27 (74%) | 2.2 |
| 3 | Word tables | 13 | 11 of 76 (14%) | 11 of 17 (65%) | 1.4 |
| 3 | Looser rule, no tables | 13 | 65 of 76 (86%) | 65 of 88 (74%) | 7.1 |
| 3 | Every word on the list | 13 | 72 of 76 (95%) | 72 of 153 (47%), orders not set aside | 12.4 |
| 4 | Looser rule with orders | 12 | 34 of 46 (74%) | 34 of 51 (67%) | 10.0 |
| 5 | **Version 1** | 16 | **70 of 77 (91%)** | **70 of 101 (69%)** | 11.2 |

Rounds use different pages, so small differences between them mean little. In round 1 only marks that turn a sentence round are counted.

**What version 1 still gets wrong**
- It marks front parts that are lost in lists of symptoms ("unusual bruising", "irregular heartbeat"), where the other word makes no sense. These are the commonest extra marks.
- It misses "not" after "try", "or" and "also" ("try not to rush"), and "ever" after "you" with no "have".
- It misses words written with a hyphen ("non-refundable").

**The limits that matter most**
- One judge throughout, an AI agent that also wrote the rule. No person has scored these marks yet.
- We chose the pages, and most are health and government pages.
- "Risky" means the sentence still makes sense when misread. We have not shown that readers misread these words, or that marking them helps.

## A longer list of look-alikes, and stricter judges (2026-12-23)
In short:

- A search over 41,028 words gave 647 new pairs. On 60 new pages, both judges called 9 of their 146 marks useful (6%).
- Opposites ("minimum" and "maximum") did best: 8 of 55 (15%). The other kinds: 1 of 91. The list is not used in the extension.
- **Version 1's own marks, scored by the same two judges:** 13 of 80 useful to both (16%), 17 and 21 for each judge alone. The 69% above came from one judge, on other pages. Don't quote it without this line.
- Both new judges were AI, blind to the rule. A person has still to score them.
