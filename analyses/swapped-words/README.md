# Audit pack: a secondary analysis of the transposed-word data

**Unreviewed and exploratory.** AI tools did this analysis. No scientist has checked it. It uses the open files of a preprint
that is not yet published: Elsherif, M. M., & Paterson, K. B. (2026), "Word order processing in dyslexic adults: Evidence from
grammaticality decision tasks" (https://osf.io/preprints/psyarxiv/awu7z_v1/, files at https://osf.io/ra2nj/).

No participant data is in this pack. To run it, use your own two files.

## 1. What is here

| File | What it is |
|---|---|
| `PLAN.md` | the questions, measures and limits |
| `analyse.py` | the first program. It gives every number in section 5 |
| `output.txt` | what it printed when it was run again on 24 December 2026 |
| `RESULT.md` | our short summary |
| `second-check/report.md` | an independent repeat, and attempts to break the result |
| `second-check/*.py` | the programs of that repeat |
| `PROMPTS.md` | the exact instruction given for the second check, and what is known about the first |

## 2. How to run it

    python analyse.py <folder>

- Put `Transposedwordfinal.csv` in that folder as `t.csv`, and `TWEindividualdifferences.csv` as `i.csv`.
- It needs Python 3 and numpy. We used Python 3.11.9 and numpy 2.3.5. The random numbers start from a fixed seed (5).
- Fingerprints (SHA-256) of the files we used:
  - `t.csv` d6df4e7edc36aa3ee401f22e8e5e880feda252c62f68fb0839cf8c388728f8f7
  - `i.csv` 6f511e05fde72a8314759eb11edcb947c1364a7e25f580d74c949b43f1d399f6
- The second-check programs also need pandas, scipy, scikit-learn and statsmodels, and read the files from `scratch/twe/`. Change
  that path first. We have not run those again for this pack.

## 3. Scoring rules

- **How we read the codes:** `transposed` = third and fourth words swapped. `control` = plainly ungrammatical. `baseline` =
  grammatical. `group` 1 = dyslexia, -1 = no dyslexia. `Correct` = 1 means the right judgement, so for a swapped sentence it means
  "not grammatical". The files don't define `Correct`. We inferred it, and checked it by matching your Table 4.
  **Please tell us if any of this is wrong. Everything rests on it.**
- **Caught:** the share of a person's swapped sentences with `Correct` = 1.
- **False alarm:** one minus the share right on `baseline` sentences.
- **d-prime:** swapped sentences against `baseline`, with half an answer added to each count and one to each total, so 0% and
  100% can be used.
- **Split-half (the 0.88 and 0.81):**
  1. For each sentence, take away the average for that sentence within the same group and display.
  2. Split each person's swapped sentences into two halves at random.
  3. Correlate the two halves over people, and correct for half length with Spearman-Brown, r' = 2r / (1 + r).
  4. Do this 500 times and take the average.
  5. Do it for each group in each display (62 people each), then average the three displays.
- **Group gap:** the difference in means in each display, averaged over the three. The 95% range comes from drawing people again
  5,000 times inside each group and display.

## 4. What was left out, and missing data

- **People:** nobody. All 372 are in, 62 in each group and display.
- **Trials:** answers faster than 200 ms, 4,582 of 83,328 (5.5%). Nothing was left out for being slow (18 answers took over a minute).

| Answers under 200 ms | Whole sentence | One place | Across the screen |
|---|---|---|---|
| Grammatical | 0.1% | 5.7% | 6.6% |
| Plainly wrong | 0.2% | 8.0% | 12.3% |
| Swapped | 0.2% | 8.4% | 12.2% |

- **This choice may be a poor one.** With one word at a time, a very quick answer may mean the person had already seen the
  mistake. The second check kept those answers: split-half .89 and .82, joined gap -7.3 points, so the conclusions did not change.
- **Missing data:** we found none. Every trial has a number for `RT` and 0 or 1 for `Correct`, each person has 224 trials, and all
  372 people have the reading scores we used. The program would skip a trial it could not read; there were none.

## 5. The numbers, by display

| Display | Group | Caught | Split-half | With false alarms taken out |
|---|---|---|---|---|
| Whole sentence | dyslexia | 65.0% | .78 | .78 |
| Whole sentence | no dyslexia | 67.8% | .57 | .55 |
| One place | dyslexia | 72.7% | .94 | .92 |
| One place | no dyslexia | 82.7% | .92 | .88 |
| Across the screen | dyslexia | 72.3% | .93 | .92 |
| Across the screen | no dyslexia | 81.0% | .93 | .92 |
| **Average of the three** | **dyslexia** | | **.88** | **.87** |
| **Average of the three** | **no dyslexia** | | **.81** | **.79** |

Gap in swapped sentences caught, dyslexia minus no dyslexia: -7.2 points (-10.6 to -3.7) over the three displays, and -2.8 (-6.6
to +0.9) for the whole sentence.

**"The groups overlapped a lot"** meant this: by d-prime, 31% of readers with dyslexia did better than the middle reader without it
(32% for the whole sentence). By the share caught it is about 37%.

## 6. What we would doubt first

1. **The 0.88 and 0.81 are averages that hide a weak spot.** With the whole sentence, the display closest to normal reading, the
   group without dyslexia is only .57.
2. **It may not be about swapped words.** Taking out performance on plainly wrong sentences as well lowers the averages to .77 and
   .67. With one word at a time, catching swaps and catching plainly wrong sentences are nearly the same thing.
3. **One session** can't show a lasting trait.
4. **Averaging correlations over displays** is a rough way to join them.
5. **The plan was not registered anywhere.** It was saved on our own computer just before the program, so an outsider can't confirm
   the order. The preprint's averages had been read before the plan was written.
6. **The second check used the same AI model as the first,** so both could share a blind spot.

## 7. Things in the files you may want to look at

These may have simple explanations.

- One `TIWRE` score is 27, one or more `NWR` scores are 66 and some `ARHQ` scores go up to 28. We understood the maximums to be
  25, 65 and 24.
- For 14 people with dyslexia in the "across" display, `TPE` is not `ART` plus `TRT`.
- After answers under 200 ms are left out, 8 people are at or below 80% on grammatical sentences (7 before). We may have
  misunderstood your rule.

## 8. The AI tools

Claude Opus 5.6, made by Anthropic, used through Claude Code on 23 December 2026, for both the first program and the second check.
