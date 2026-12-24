# Check of the swapped-words analysis

An independent repeat, with attempts to break it. 372 adults, 186 with dyslexia. Main results leave out answers under 0.2 seconds. Square brackets hold 95% intervals (the range that fits the data).

**How independent:** all programs were written, and the steadiness, group and mixed-model numbers existed, before the original program was opened. My reading-test correlations are the exception: a bug stopped them, so I saw the original's correlations before my own finished. I only fixed the bug.

## Bottom line
- **Holds:** within one session, how well a person catches swapped words is steady in both groups. One exception: typical readers with the whole sentence on screen are only partly steady (0.58).
- **Holds, with limits:** readers with dyslexia catch fewer, by about 7 points over the three displays. The gap is clear only when words come one at a time. With the whole sentence it is 3 points and may be zero.
- **Does not hold:** calling this a skill special to swapped words. It overlaps heavily with catching plainly wrong sentences when words come one at a time.
- **Not found:** a separate subgroup, or a reading test that marks out the strong readers with dyslexia.

## 1. What the codes mean, and the paper's Table 4
- `transposed` = third and fourth words swapped. `control` = plainly wrong. In the paper's Table 1 example the plainly wrong sentence also has the swap ("The past days few were a daughter"), though the text says only that the last word was changed. `baseline` = good sentence.
- `Parallel` = whole sentence. `Center` = one word at a time in one place. `Progressive` = one word at a time across the screen.
- Group 1 = dyslexia, -1 = no dyslexia (checked against the one-row-per-person file for all 372).
- `Correct` = 1 means the right judgement. For a swapped sentence that means "not grammatical". The paper does not define the column; the match below confirms it.

| Share right on swapped sentences | Paper | All answers | Answers of 0.2 s or more |
|---|---|---|---|
| Whole sentence, dyslexia | .65 | .651 | .650 |
| Whole sentence, typical | .68 | .678 | .678 |
| One place, dyslexia | .74 | .736 | .722 |
| One place, typical | .84 | .838 | .825 |
| Across, dyslexia | .73 | .735 | .718 |
| Across, typical | .82 | .824 | .804 |

- The paper's accuracy figures match the data **before** fast or slow answers are removed. Its answer times look trimmed: whole sentence, typical, 1327 and 1435 ms in the paper; 1330 and 1443 after my trimming.
- The paper's "20 to 23% data loss" is mostly wrong answers being left out for the timing analysis. Counting right answers after trimming gives 22,274, 21,284 and 21,536; the paper has 22,242, 21,377 and 21,562.

## 2. The plan's questions

### Question 1: steady?
Split-half score, 500 splits, sentence difficulty taken out.

| Display | Group | Swapped | False alarms out | False alarms and plainly wrong out |
|---|---|---|---|---|
| Whole | typical | .58 | .55 | .49 |
| Whole | dyslexia | .78 | .78 | .73 |
| One place | typical | .91 | .88 | .75 |
| One place | dyslexia | .94 | .92 | .84 |
| Across | typical | .93 | .92 | .77 |
| Across | dyslexia | .93 | .92 | .73 |
| **Joined** | **typical** | **.81** | **.78** | **.67** |
| **Joined** | **dyslexia** | **.88** | **.87** | **.77** |

By the plan's limits both groups are "steady" joined. The joined figure hides that typical readers are only "partly" steady with the whole sentence, the display closest to reading. That lower figure goes with their smaller spread; it does not show they are less consistent.

### Question 2: group gap (dyslexia minus typical)

| Display | Swapped, points | d-prime (catching, corrected for false alarms) | Plainly wrong, points |
|---|---|---|---|
| Whole | -2.8 [-6.6, 1.3] | -0.12 [-0.31, 0.07] | -4.3 [-8.4, -0.1] |
| One place | -10.0 [-16.5, -3.4] | -0.47 [-0.83, -0.11] | -3.0 [-7.1, 0.9] |
| Across | -8.7 [-15.9, -1.7] | -0.61 [-0.95, -0.27] | -2.6 [-7.6, 2.2] |
| **Joined** | **-7.2 [-10.7, -3.7]** | **-0.40 [-0.58, -0.22]** | **-3.3 [-5.8, -0.8]** |

About 37% of readers with dyslexia catch more swaps than the middle typical reader (whole sentence: 42%). By d-prime it is 31% and 32%.

### Question 3: what goes with it (d-prime, limit p < .008)

| | Typical | Dyslexia |
|---|---|---|
| Authors and titles | .18 (p .016) | -.13 (p .083) |
| Fast word reading | .10 (p .20) | .15 (p .047) |
| Spelling | .19 (p .0087) | .16 (p .034) |

None passes. Spelling in typical readers just misses, and all of it comes from one display (.62 across; -.02 and -.10 in the others).

### Question 4: group size
The plan names no size of effect, so these are examples: people per group, 80% chance of finding the gap, using the observed spread in the dyslexia group.

| Display | 5-point gap | 10-point gap |
|---|---|---|
| Whole (spread 12.9; true spread 11.3) | 104 | 26 |
| One place (20.9) | 275 | 69 |
| Across (21.2) | 284 | 71 |

These are for swapped words. They cannot simply be carried over to missing or doubled small words.

## 3. Attacks

**a. Fast answers.** 7 to 12% of answers to wrong sentences are under 0.2 s when words come one at a time, against under 0.3% with the whole sentence. They are right 85 to 97% of the time, so most are not guesses: the mistake had already been seen. Leaving them out lowers swapped scores by 1 to 2 points. Keeping them changes no conclusion (joined gap -7.3 points; steadiness .82 and .89). Better to keep them, or report both.

**b. Only a general habit or ability?** Partly. Steadiness falls to .67 and .77 once false alarms and plainly-wrong performance are out. A mixed model that allows for noise is stricter:
- Whole sentence: true link between swapped and plainly wrong is .56 (typical) and .44 (dyslexia). About 61% and 74% of the differences on swaps are not explained by the other two scores, with wide intervals (26 to 90%, 48 to 94%).
- One word at a time: the link is .84 to .94. Only 10 to 27% is left over.
- So "a swapped-word skill" is not supported there. It is mostly general mistake-catching, attention or effort. The plainly wrong sentences may also contain a swap, so taking them out could remove some real swap-catching too.
- All of this is one session. It cannot show a lasting trait.

**c. The group gap and the paper.** Mixed logistic model with people and sentences as random factors, each display fitted apart, then the three averaged. It is not one single model of all the data. Numbers are log-odds.

| Display | Swapped gap | Plainly wrong gap | Extra for swapped |
|---|---|---|---|
| Whole | -.10 [-.31, .11] | -.25 [-.51, .02] | +.15 [-.13, .43] |
| One place | -.84 [-1.38, -.32] | -.44 [-1.10, .23] | -.40 [-.91, .11] |
| Across | -.75 [-1.27, -.26] | -.70 [-1.46, .06] | -.05 [-.57, .51] |
| **Joined** | **-.56 [-.82, -.31]** | **-.46 [-.82, -.12]** | **-.10 [-.36, .17]** |

- **Why we find a gap and they report none:** the numbers agree; the question differs. Their "group" line appears to be the gap for **plainly wrong** sentences only (their starting point; their intercepts fit this). For one place they give -.50 [-1.09, .09]; mine is -.44 [-1.10, .23]. Adding their interaction (-.35) gives about -.85 for swapped; mine is -.84. They do not report a separate test of the swapped gap. I inferred this from their tables and did not run their code.
- **Is it special to swapped words?** Not shown. In points the gap is 3.9 larger for swapped [1.5, 6.2], but plainly wrong scores are near the top when words come one at a time, which squeezes that gap. On the log-odds scale the extra is about zero. Readers with dyslexia are also a little worse on good sentences (joined -1.7 points [-2.8, -0.6]). "Lower accuracy overall" is the safer reading.
- The swapped gap is larger one word at a time than with the whole sentence (-.70 log-odds [-1.12, -.27]; 6.6 points [0.4, 12.8]). Different people did each display.

**d. Do readers with dyslexia vary more with the whole sentence?** Yes for the share caught, moderately sure. Spread 12.9 against 9.2 points, difference 3.7 [0.8, 6.5]; ratio 1.40 [1.07, 1.82]. It survives dropping the top and bottom five people (1.39 [1.11, 1.73]) and the mixed model (log ratio .59 [.18, 1.00]). A standard test gives p = .034. With d-prime it is not clear (0.10 [-0.16, 0.35]), and it is not clear in the other displays. It was one of several spread checks, so it needs a repeat.

**e. Data quality.**
- Good: 224 answers each, no repeated person, no repeated trial, ids and groups match, both sentence lists balanced, order different for everyone, no sign of copied answer times.
- Two pairs of people have identical right/wrong patterns, each with one mistake in 224. With near-perfect scores this can happen by chance.
- 29 people gave over 20% of answers under 0.2 s (one gave 66%). 8 people are at or below 80% on good sentences after fast answers are removed (7 before), though the paper says nobody was. Leaving out all 36 (some are in both sets) keeps the gaps: -2.8, -10.9 and -8.7 points.
- 18 answers took over a minute, the longest 8 minutes. This does not touch accuracy.
- One irregular-word score is 27 (the paper's maximum is 25), one or more nonword scores are 66 (maximum 65), and the reading-history score reaches 28 (stated maximum 24). In 14 people with dyslexia in the "across" display, the print total is not authors plus titles, so I would use the two parts.
- Two typical readers score 8 on reading history, just over the .32 cut (7.68).

## 4. A subgroup that does as well as typical readers? (exploring only)
- 71 of 186 (38%) are at or above the middle typical reader: 28 whole, 21 one place, 22 across. By definition about half of typical readers are.
- This is **overlap, not a separate group.** One smooth hump fits better than two in the joined data and in both one-at-a-time displays. With the whole sentence two humps fit better, but that is a long upper tail; the two top people scored 98 and 100%.
- Being high is fairly repeatable. With the whole sentence, of those high on one random half, 64% were high on the other, against 26% of the rest. One at a time: 70 to 78% against 11 to 14%.
- **What marks them out:** mostly catching plainly wrong sentences (90% against 82%). On tests they look like other readers with dyslexia: spelling 14.1 against 13.8, fast word reading 79.7 against 79.4. They know slightly fewer authors (14.6 against 17.8, p = .04), which would not survive correction.
- All 17 background measures together guess who is high barely better than a coin toss (0.56, where 0.50 is chance).
- **How many things I tried:** 21 comparisons, one combined prediction and 4 shape checks. Separately, 102 joined correlations (17 measures, 2 groups, 3 outcomes), run with and without fast answers.
- Of those, vocabulary (.34), silent reading (.33) and non-verbal reasoning (.26) go with d-prime in **typical** readers, but mostly in one display (.71, .61 and .54 across). In dyslexia the largest is non-verbal reasoning (.19, p = .01). Leads only.

## 5. Reading-history score and catching swaps
No link inside either group: typical -.04 [-.18, .11], dyslexia -.05 [-.20, .09]. This is a weak test, because each group was picked from a narrow slice of the score (0 to 8, and 11 to 28). It says nothing about people in between.

## 6. Against the original program
- Every shared number agrees to rounding or random-draw noise: averages, steadiness (.81 and .88), gaps (-7.15 points, d-prime -0.40), correlations (within .01) and true spread (11.2 and 6.9).
- Small differences: I averaged correlations across displays, the original pooled standardised scores. I added the share above the middle typical reader by plain score (37%); the original uses d-prime (31%).
- **What the original output leaves out:** the plainly-wrong check on steadiness; the typical group's "partly" result with the whole sentence, hidden by joining; and an interval for the difference in spread. Question 4 gives only the spread, not a group size.

## What the paper already reports (do not claim it)
- Averages by group, display and sentence type.
- Swapped sentences are harder than plainly wrong ones, in both groups and all displays.
- The extra cost of a swap differs by group and display, and is larger for dyslexia when words come one at a time.
- Group differences on the reading tests.

I found no steadiness, spread, overlap or test-to-catching correlations in the preprint text. I did not check its online supplement or other papers.

## Being fair to the authors
- Do not say they "missed" a group difference or that their result is wrong. Our numbers match theirs. They asked about the extra cost of swaps and left the simple swapped gap untested.
- Their one-at-a-time pattern is their finding. Ours restates it as a plain gap.
- Things to ask them privately, not to publish as faults: Table 3 is labelled 186 per group, but the averages I compared match Experiment 1 only (62 per group); the two reading-history spreads (1.76 and 2.41) look swapped; Table 4 accuracy looks untrimmed; and how the 80% rule was applied. This is a preprint, and the shared file may differ from theirs.
- No licence was seen on the data, so do not share the files.

## Strongest honest sentence
"In one session, adults with and without dyslexia differed steadily in how well they caught swapped words; those with dyslexia caught about 7 points fewer on average, clearly so only when words came one at a time, with wide overlap between the groups, and much of this reflects catching mistakes in general rather than swapped words in particular."
