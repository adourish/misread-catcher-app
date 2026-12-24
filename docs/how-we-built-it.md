# How we built it

What we tried, what failed, and why the tool works the way it does. The full numbers are in
[finder-notes.md](../paper/finder-notes.md).

## The choices we made

- **Mark few words.** If half the page is marked, nothing stands out.
- **No AI, and no internet.** The rules run on your own device, so what you read stays private. They always give the
  same answer, and anyone can check why a word was marked.
- **Never change the page.** Marks are drawn on top of it.
- **Never colour alone.** A tinted mark also has a dashed underline, so it works for colour-blind readers.
- **Don't slow people down.** Nothing pops up and nothing asks you to stop. You look at a mark only if you want to.
- **No promises.** We don't say that it helps until a test shows it.

## Finding the right words

A mark is **useful** when the look-alike fits the whole sentence and changes its meaning. For each round we chose the
pages first, and fixed the rule before looking at its marks.

**Round 1: mark every look-alike.** Only about 13 in 100 marks were useful. The best ones turned the sentence round,
such as "unsafe" and "safe". From here we kept only those.

**Round 2: check the words beside it, using big word tables.** 71 in 100 marks were useful, but the rule found only 20
of 97 risky places. It was too strict.

**Round 3: a looser rule and a short word list, with no tables.** 74 in 100 marks were useful, and it found 65 of 76
risky places. A 19 KB list did better than 20 MB of tables. But it skipped orders such as "Do not drive".

**Round 4: add the orders.** It found 39 of 43 orders on 12 new pages. It found 34 of 46 look-alikes. Seven of the 12
it missed were one word on one page, "nonprescription".

**Round 5: version 1, now frozen.** With the missing words added, on 16 new pages:

- 70 of 77 look-alikes found (91 in 100)
- all 29 orders found
- 70 of 101 other marks useful (69 in 100). **Two stricter judges later said 16 in 100:** see "A longer list" below
- about 11 marks in every 1,000 words

**Why we froze it:** more changes would only fit the rule to pages we had picked ourselves. It changes again when
readers' results say it should.

**After that:** "Catch more" gained 90 words with two letters that can swap, such as "trail" and "trial". The starting
setting, "Fewer marks", did not change. Since version 1.7.0 it starts on "Only with a good reason", which marks about half as much.

**A longer list, tried and left out:** a computer search found 647 more pairs, such as "minimum" and "maximum". Two
stricter AI judges both called only 6 in 100 of their marks useful. The same judges gave the marks we make today 16 in
100, far below the 69 above. The pages were different too, so we can't say how much each reason matters.

## What these numbers don't show

- **An AI decided what was risky and what was useful, and the same AI wrote the rule.** No person has checked these
  numbers yet. A human judge is still to come.
- We chose the pages. Most were about health or came from the government.
- "Risky" means the other word would fit. It does not mean that people really misread it.
- The tool is for English only.

## Checking the tool itself

- The extension is run in real Chrome and Edge, on made-up pages, PDFs and a set of real websites.
- The checks confirm that the right words are marked, that the page is unchanged, and that text boxes are left alone.
- Run them with `python tools/check_all.py`. Add `--sites` for the real websites.

## Testing with readers

A reading test is being prepared. An ethics review comes first. A clear no will be reported too.
