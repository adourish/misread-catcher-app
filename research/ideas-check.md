# Check of the eight cross-study ideas

An AI agent wrote this on 2026-12-23. The job was to try to break the ideas in `insights.md`. Page numbers are the PDF pages marked in the full texts (`deep/*.txt`), with the printed page where it helps.

## Short answer

| Idea | Verdict | New? |
|---|---|---|
| 1. Skimmers may misread silently | Needs rewording | The exact test looks new. The background is known |
| 2. Noticed is not understood | Needs rewording | Mostly known since 1997 |
| 3. Looking back as a safety net | Needs rewording | Partly known, and disputed |
| 4. A visible deadline may not be enough | Needs rewording | Principle known. The test on messages was not found |
| 5. Webcams lose what we want to see | Holds, with softer wording | Known (the authors say it) |
| 6. Liking is not proof | Holds, once one wrong support is removed | Known |
| 7. The two voice studies | Holds as a question to test | Partly known |
| 8. Marks were not tested in dyslexia | Needs rewording: misleading as written | Known gap, but one study exists |

**Three mistakes to fix first**

1. **Schotter's "preview reported" is not a misreading of a printed word** (idea 1). The glimpsed word really was on the screen when it was glimpsed. Reporting it means the reader read it correctly.
2. **Palani did not find that bold draws no extra looks** (ideas 2 and 6). The paper compared people with dyslexia against people without. It never compared bold with plain text.
3. **A study of bold key words in people with dyslexia exists, and it is already in the project's own papers folder** (idea 8): Rello 2014. It reports better understanding.

---

## Idea 1. The readers who skim may be the ones who misread silently

### Are the findings stated correctly?
- **schotter2017-3: numbers right, meaning wrong.** Page 6 (printed 1889): readers who skipped the word and did not reread it "were more likely to report the preview (~70% of the time)". Page 5: when they looked at the word they "almost always reported reading the target".
- **schotter2017-4: right.** Page 5: after a skip with no rereading, "positive" on 87% of answers naming the preview and 77% naming the target. No test and no counts are given.
- **palani2020-5 and -8: right as copied, but fragile.** Page 6: 63.89% of results pages against "0.05%". Page 7: 87.5% against 12.5% on the first shared page. Page 8: 74.89% against 20% on the second.

### Does the step hold? Not as written
- **Category mistake.** On page 3 the screen first shows `phone`, then swaps it for `scarf` as the eye moves. A reader who says "phone" has correctly read what was there. On paper nothing swaps, so the same reader would simply be right. The 70% is better evidence that skipped words are often **read correctly** from the corner of the eye than that they are misread.
- The preview and target were chosen to be unlike each other in spelling, sound and meaning (page 3). The study therefore says nothing about look-alike words such as `form` and `from`.
- Schotter does point to better evidence: Slattery 2009 (page 6), where people misread a word as a commoner look-alike with no swap. Use that instead. It was not opened for this check.
- **Forced fixations** (very short looks at a word the reader had meant to skip) are rare, and the link is "correlational" in the authors' own words (pages 5 and 6). Nobody was asked to skim. 15 of 37 people were left out.
- **"Landing on most content words" does not cover small words.** Palani defines the careful pattern as looking at "all, or most, content words" (page 5). "Not", "no", "or" and "unless" can all be skipped by a reader who fits it.
- **Palani could not see short looks at all.** Only looks of 100 thousandths of a second or more were counted (page 3). Those are exactly the looks Schotter cares about.
- **An F-shaped scan is not word skipping.** It means leaving out whole lines and blocks. A person who never reached a line has missed it, not misread it.
- **"Careful" is a guess.** Fewer skips in dyslexia are usually explained by slow word recognition, not by care.
- It was a web search task, half the sample were teenagers, answers were not scored, and the paper does not say whether the people labelling the patterns knew the groups.

### Has someone tested it?
**No direct test was found** (silent misreadings split by "looked at" or "not looked at", in adults with and without dyslexia). The parts are known:
- **Fewer skips in dyslexia: well supported, and by better studies than Palani.**
  - [Franzen 2021](https://doi.org/10.1038/s41598-021-84945-9) (35 adults with dyslexia, 32 without): fewer words skipped, g = 0.40 (0.24 to 0.56). Simple question scores did not differ (p = .73). *Read: abstract, results on skipping, regressions and questions.*
  - [Boeve and others 2026 (DECO)](https://doi.org/10.3758/s13428-026-03232-5) (20 adults with dyslexia reading a novel, against an earlier sample): 19% of words skipped against 39%, in Dutch. **But understanding was about 10 points lower**, not higher. *Read: results, discussion, Table 5.*
  - So fewer skips do not bring better understanding overall.
- **Looking at a word does not protect small words.**
  - Staub 2018 (in the papers folder; repeated "the"): noticed 65.6% of the time when both were looked at, 34.2% and 45.5% when only one was, and 44.7% when neither was. For a repeated noun: about 90% whichever was looked at. *Read: abstract, results, discussion.*
  - [Staub 2024](https://doi.org/10.3758/s13423-024-02586-1): 165 people reading real articles. The middle person noticed 1 of 9 small-word errors. *Read: abstract and introduction.*
  - These are failures to notice an error, which is not the same as taking a wrong meaning.
- **Skimming:** [Fitzsimmons 2020](https://doi.org/10.1371/journal.pone.0239134) found more skipping when skimming, and 86% of questions right against 91%. *Read: Experiment 1.*
- **More errors in dyslexia when reading aloud:** [Premeti 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12293845/), 8.3 against 3.0. Aloud is not silent. *Read: abstract and parts of the results.*

### Verdict: needs rewording. The test itself looks new
> "Adults with dyslexia skip fewer words than other readers. We do not know whether that protects them from misreading. **To test:** split silent misreadings into three kinds: the word was never looked at, looked at briefly, or looked at properly. We expect readers with dyslexia to have fewer of the first kind and more of the third. We make no guess about the total."

Test small words ("not") and content words apart. Use printed look-alikes, not swapped words. Set the question about the misread word, not about the general meaning.

---

## Idea 2. Being noticed is not the same as being understood

### Are the findings stated correctly?
- **wu2023-2 to -5: right, with one left out.** Page 8: no interaction at 300 to 500 ms, F < 1, p = .631. But **wu2023-6 is missing from the idea**: in the slow rhythms red did interact with meaning (delta p = .023, theta p = .009). "Did not change how its meaning was processed" is too strong.
- **palani2020-7: wrong as stated.** Table 4 (page 7) compares groups: 3,966 ms with dyslexia, 4,555 ms without, p = .78. The authors say "it is possible that both groups depend equally on these features". Bold may have drawn plenty of looks from both groups.
- **beelders2025-1, -2, -4: right, but "changed nothing" goes too far.** The study gave understanding tests and never reported them. Finding -4 has no statistical test.
- **gu2024-3, -4: right.** Page 18: p = .021 better, p = .045 worse, with 18 people and 4 questions per version.

### Does the step hold? Only partly
- **Wu points against the idea.** The red word was always the key noun, so it already sat "on a word that carries the meaning", and red still did not change the main meaning response.
- Wu showed one word at a time (400 ms each, page 5). A mark could not guide the eye anywhere. That test cannot speak about marks on a page.
- Four different things are treated as one: a red word, bold on a web page, half-bold letters, and fading the rest.
- In Gu, the good and bad versions differed in more than "right words". The good one also kept the dark words as proper sentences (page 17). There was no random-words version.

### Has someone tested it? Yes, largely
- [Silvers and Kreiner 1997](https://doi.org/10.1080/19388079709558240): highlighting on the wrong words hurt understanding, and a warning did not remove the harm. [2009](https://doi.org/10.3200/genp.136.3.287-302), [2010](https://eric.ed.gov/?id=EJ881050) and [2011](https://eric.ed.gov/?id=EJ926361) follow-ups used none, right and wrong highlighting, which is almost the test proposed. *Read: the 1997, 2010 and 2011 abstracts through the ERIC database. For 2009, only a search summary.*
- [Mason 2024](https://doi.org/10.1111/jcal.12903) (170 students): ready-made highlighting had **no** main effect on any outcome. *Read: abstract.*
- Rello 2014, bold key words in dyslexia: see idea 8.
- Fitzsimmons 2020 also shows marks do steer skimmers: when skimming, linked words were skipped less than unlinked ones (z = 7.54).

### Verdict: needs rewording. Mostly known
> "Marks on the wrong words can hurt understanding (known since 1997). Marks on the right words help in some studies and not in others. **Still open:** whether marks on words that are easy to misread, rather than on important words, reduce misreading in adults with dyslexia."

---

## Idea 3. Looking back may be the safety net

### Are the findings stated correctly?
- **fujita2026-4: right.** Page 9: 25 to 27 points better when all earlier words stayed, 17 when some did.
- **schotter2017-3: right, but circular here.** After the swap only the printed word was left on the screen, so anyone who went back was bound to see it.
- **moussaoui2025-4: right number, wrong use.** Page 7: chi-square = 0.09, p = .77. Taking away looking back gave no benefit, **but also no harm**. If looking back were a safety net, there should have been a cost. This finding counts **against** the idea, not for it.

### Does the step hold? Weakly
- Fujita did not track eyes. Looking back was possible, not seen. Different people did each version, and random assignment is not stated.
- The gain was the same for plain and tricky sentences (all |z| < 0.97, page 9). A safety net should help more where the reader slips.
- Simpler explanation: words left on the screen take a load off memory.
- "The useful thing a mark could do is send the eye back" does not follow. None of the three studies had marks. Forced looking back is not the same as a reader choosing to.

### Has someone tested it? Yes, with mixed results
- **For:** [Schotter, Tran and Rayner 2014](https://doi.org/10.1177/0956797614531148): hiding words once read hurt understanding, in plain sentences as well as tricky ones. **But** the [university's summary](https://today.ucsd.edu/story/dont_believe_what_you_read_only_once_speed_reading_apps_may_impair_reading) says that in normal reading understanding was about the same whether or not people looked back. *Read: abstract and summary, not the paper.*
- **Against:** [Christianson and others](https://doi.org/10.1016/j.jml.2024.104515), two large eye-tracking experiments: no measure of rereading predicted better understanding. *The page was blocked. This comes from a search summary and from Paape and Vasishth, who cite the same finding as a 2017 paper.*
- **Mixed:** [Paape and Vasishth 2021](https://doi.org/10.5070/G601139): when rereading was a deliberate key press, more of it went with more right answers, in plain sentences too. *Read: abstract, discussion and parts of the results.*
- **In dyslexia:** Franzen 2021 found more looks back per text, but the same chance of looking back per eye movement (g = -0.05). More looking back does not remove the difficulty.

### Verdict: needs rewording. Partly known and disputed
> "Being unable to look back can hurt understanding. Whether looking back *more* helps is disputed. **To test:** does a mark on an easily misread word make people look at it again, and does that lower misreading of that word? Compare with the same marks on other words."

People who look back are often people who were already confused. Compare versions given at random, not people who did and did not look back.

---

## Idea 4. A visible deadline may not be enough

### Are the findings stated correctly? Yes, with limits
- Page 6 (printed 621): time jobs F(1, 48) = 9.52, p < .01. Event jobs F < 1. Clock checks 2.48 against 2.63. Following a plan and time jobs: r = .01 and .20.
- "Set off by something they saw" is not quite right. One of the two cues was a sound (page 4).
- Clock checks were very low in both groups, so "as often" says little.

### Does the step hold? Only as a loose comparison
- **The study had no visible deadline.** People had to remember the times, and the clock was hidden behind a click (page 4). Nothing was tested about a date on a page, bold or not.
- The paper never tests whether the ADHD gap is **bigger** for time jobs than event jobs.
- Both groups got only about half of the event jobs right. A cue is not a cure.
- The task lasted 7 minutes. Deadlines in messages are days away.
- **The proposed test is unfair.** A reminder at the right moment would beat a bold date for nearly anyone. It would not show anything about ADHD.

### Has someone tested it?
- **A contradiction by the same first author:** [Altgassen, Koch and Kliegel 2019](https://doi.org/10.1177/1087054713518236), 18 adults with ADHD and 18 without: the ADHD group did **worse on event jobs too**. *Read: abstract.*
- [Fuermaier 2013](https://doi.org/10.1371/journal.pone.0058338), 45 and 45 adults: 40% against 56% started the job at the right event, not significant. The large gap was in **planning**. *Read: abstract and parts of the discussion.*
- **In dyslexia, a cue may also fail:** Smith-Spark 2017 (in the papers folder): adults with dyslexia did worse on an event job a week later. *Read: abstract.*
- No study was found that compares a visible deadline with a timed reminder in adults with ADHD.

### Verdict: needs rewording. The principle is known, and the application is untested
> "Showing a date and getting someone to act on it are different problems. In one small study adults with ADHD had trouble with jobs due at a time. Results for jobs set off by a cue are mixed. **To test:** in people with and without ADHD, compare a plain date, a bold date, and a one-tap reminder that people must set themselves. Ask whether the reminder closes the gap between the groups."

---

## Idea 5. Webcams lose the very thing we want to see

### Are the findings stated correctly? Nearly
- schotter2017-5: right (p = .84). "No difference found" is not proof that the two are the same.
- serranocarot2026-7: skipping 0.53 and 0.54 by webcam against 0.18 and 0.22 by lab tracker in Experiment 1. In Experiment 2, with better spacing, 0.22 and 0.25 against 0.14 and 0.17, a **much smaller** gap that the idea leaves out.
- The authors say webcams miss small **eye movements**, so nearby looks merge (page 25). It is not that short looks as such are merged.

### Does the step hold? Yes for single words, too strong as "can't be used"
- Webcams could still show big differences between groups or between skimming and reading, with large, well-spaced text.
- **A lab tracker is not enough by itself.** The same study threw away 16% of the lab tracker's looks for being under 80 ms (page 9). Palani counted none under 100 ms. The cleaning rules would delete the very looks idea 1 needs.

### Has someone said it? Yes
The authors say so (page 25): "webcams may be less well suited to capture this measure".

### Verdict: holds, with softer wording. Known
> "A webcam can't tell us whether one reader skipped one word. That needs a lab tracker, **and** a rule set in advance to keep the very short looks that are normally thrown away."

---

## Idea 6. Liking a tool is not proof that it works

### Are the findings stated correctly? One is not
- **palani2020-7 is misused again.** "Did not look at it more" compares groups, not bold with plain. Also, palani2020-10 is a handful of quotes, one of them from a person without dyslexia (page 8). One said "the bold print led me to where I want to go". That is not a clash with the eye data.
- bonifacci2022-1 and -2: right. Focus by group p = .005 (page 8), understanding by group p = .830 (page 7). But understanding **did rise** in both groups (p = .021). So this is not "liked but useless". It is "a bigger gain in felt focus, with no bigger gain in understanding".
- gu2024-3, -6: right.

### Does the step hold? Yes, but the best evidence was missed
Bonifacci's Table 2 (page 10) shows it directly: how focused children felt was not significantly linked to how much they understood (r = .220 reading silently, r = .033 with the voice).

### Has someone tested it? Yes
- [Kuster 2018](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5934461/), a dyslexia font: which font children preferred was not linked to how they read. *Read: search summary only.*
- [A 2019 conference abstract](https://escholarship.org/uc/item/260627gk): the fastest font was not the best liked. *Read: abstract, which is all there is.*
- Rello 2014: people liked bold key words and did better, but the control group liked them as much with no gain.

### Verdict: holds, once Palani is replaced by Bonifacci's Table 2. Known
Good as a rule for the project. Not a research idea.

---

## Idea 7. Two studies of voice

### Are the findings stated correctly? Yes
- bonifacci2022-1: voice F(1, 68) = 5.634, p = .021. Voice by group p = .830 (page 7).
- kim2018-1: interaction F(2, 150) = 6.91, p = .001 (page 5). kim2018-3: no difference on using ideas (page 6).

### Does the step hold? Yes, with additions
- **Two differences are missing.** Bonifacci's voice came with word-by-word highlighting, and Kim's best version had **no text at all**. Kim's version nearest to Bonifacci's (text and voice) gave a gain that was not significant (p = .07).
- In Bonifacci only the silent reading was at the child's own pace. The voice set the pace in the other half.
- Bonifacci had only 20 children with dyslexia, so a real difference between groups could have been missed. "Helped both the same" is not shown.
- Kim's authors say the forced pace may have pushed students with dyslexia into "skimming" (page 7). That supports the pace explanation.

### Has someone tested it? Partly
[Knoop-van Campen 2021](https://doi.org/10.1007/s11881-021-00246-w), 21 secondary pupils with dyslexia and 22 without: voice made reading **slower** and did not change understanding in either group. *Read: abstract.* It fills part of the age gap and makes three different results, not two.

### Verdict: holds as a question to test. Partly known
> Add: "**Test pace first.** Same people, same text, voice or no voice, own pace or set pace." Two ages, two paces and two groups in one study would need far more people than any of these had.

---

## Idea 8. Nobody asked about dyslexia

### Are the statements correct? True of the 12 papers, misleading beyond them
- Gu, Beelders and Wu did not ask about dyslexia: right.
- Bonifacci also used a mark in children with dyslexia: each word lit up yellow with the voice (page 6). It can't be separated from the voice, but it should be named.
- Palani did not **test** bold. It was just there on the pages.

### Does the step hold? The title is wrong
**Rello 2014** ("Keyword Highlighting Improves Comprehension for People with Dyslexia", in the project's papers folder) tested this. 31 people with dyslexia, aged 13 to 37, and 31 without. Understanding with bold key words was 100% against 77.27% (p = .022). No gain for the others. *Read: abstract, method, results, limits.*

It is weak: two texts of 158 words, very few questions, every score with bold at the maximum, the bold words chosen by hand, and no version with bold on the wrong words. The lack of a gain in the control group (94.87% without bold) may only mean there was no room to improve. But "nobody asked" is not true.

### Verdict: needs rewording
> "Only one small study we know of (Rello 2014) tests whether bold key words help people with dyslexia understand. It says yes, but it had two short texts and no wrong-words version. No study we found tests marks on **words that are easy to misread**."

---

## Links and clashes the file missed

1. **palani2020-8 against palani2020-9 (clash).** On the same two pages, people with dyslexia were labelled as reading most words, yet the groups spent similar time on paragraphs: 47.5 against 50.3 seconds (p = .86), and 71.4 against 56.6 (p = .42). If one group really read nearly everything and the other scanned, a clear gap would be expected. Either the labels are loose or the sample is too small. This weakens the base of idea 1.
2. **fujita2026-4 against moussaoui2025-4 (clash).** Hiding earlier words cost 17 to 27 points in one and nothing in the other. Likely reasons: Fujita asked about the exact slip and readers set the pace. Moussaoui asked one question per passage, not about a planned slip, at a fixed pace, with 7 per version. **Lesson: questions not aimed at the slip can miss misreadings.** This matters for every test the project plans.
3. **wu2023-5 and -6 against idea 2 (clash).** Red was on the key word and still did not change the main meaning response, yet it did change slow rhythms for words that did not fit. The idea quotes only the first half.
4. **kim2018-1 against palani2020-5 and -8 (clash).** Kim's authors suggest students with dyslexia skimmed when the pace was forced. Palani's readers, with time to spare, read most words. **Time pressure may decide whether a reader with dyslexia skims.** Idea 1's test should vary time pressure, not just say "skim".
5. **bonifacci2022-2 with idea 6 (support).** Felt focus and understanding were barely linked (Table 2, page 10). This is stronger than the Palani point it should replace. It is in the paper but not yet in the 81 findings.

## Most promising for a researcher

**Idea 1, reworded.** Fewer skips in dyslexia is solid, looking at a small word does not guarantee reading it, and no study was found that joins the two by counting silent misreadings by where the eyes went. A cheap first step may exist: DECO and the earlier GECO sample cover the same novel. Their questions are about the story, not single words, so they can prepare the study but not answer it.

## Limits of this check
- Searches covered web search, Europe PMC, Crossref, the ERIC education database and, briefly, OpenAlex, which refused most requests after the first two. "Not found" means not found in one session.
- Blocked or not opened: Christianson, the full Schotter 2014, the full Altgassen 2019, Slattery 2009.
- Many sources outside the 12 papers were read only in part. Each entry says how much.
