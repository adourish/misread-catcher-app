# d-fitzsimmons2020: eye movements on web pages with links, reading or skim reading

**What this is.** Eye movements on four target words per web page, while reading to understand or skim reading
(Experiment 1, 32 adults), and the same on pages where the links could be clicked (Experiment 2, 32 other adults). Held
here as a table of one row per target word for Experiment 1, beside checksums of both original zip files (a checksum is
a fingerprint of a file: if one byte changes, the fingerprint changes).

- **Made by:** Gemma Fitzsimmons, Lewis T. Jayes, Mark J. Weal and Denis Drieghe (2020). The researchers' page names Gemma Fitzsimmons (University of Southampton) as the maker and rights researcher of the data.
- **Paper:** "The impact of skim reading and navigation when reading hyperlinks on the web", https://doi.org/10.1371/journal.pone.0239134
- **Data, as the researchers ask it to be cited:** Fitzsimmons, Gemma (2020). The impact of skim reading and navigation when reading hyperlinks on the web, experimental data 2009-2018. [Data Collection]. Colchester, Essex: UK Data Service. https://doi.org/10.5255/UKDA-SN-854153
- **Researchers' page:** https://reshare.ukdataservice.ac.uk/854153/ (page last changed 2020-02-27)
- **Licence, as the researchers' page states it:** for both data zips, "Creative Commons: Attribution 4.0 International (CC BY 4.0)", https://creativecommons.org/licenses/by/4.0/ . "The Data Collection is available to any user without the requirement for registration for download/access."
- **Fetched:** 2026-12-24, no sign-in.
- **Cite as:** the paper and the data collection above.
- **Reuse:** the data in our table is the researchers', under CC BY 4.0. If you pass it on, credit them as above, link the licence, and say what was changed (the list below).

## What is here
| File | What it is |
|---|---|
| `SHA256SUMS.txt` | checksum (the SHA-256 kind) of the two original zips (1.7 MB and 94 KB). The originals are not here: get them from the researchers' page |
| `d-fitzsimmons2020-table.csv` | **our table**, one row per target word per page per person: 5,120 rows, 32 people. Columns are described in `skills/reading-research-graph/data-layout.md` |

## What we changed
- **Originals are untouched.**
- **Not copied:** the researchers' documentation files. Their page marks two of them (the Experiment 1 conditions note and the methods document) CC BY-SA 4.0, a licence that asks for copies to stay under the same terms.
- **Our table:** Experiment 1 only. The file's word codes A to D are written out: A is a link and a common word, B a plain word and common, C a link and a rare word, D a plain word and rare (`word_type` is `link` or `plain`; `frequency` is `high` for common, `low` for rare). The codes are facts from the researchers' conditions note; the analysis notes inside the data zip say the same.
- A full stop in the researchers' file (no value) is left empty. A comma that followed the word on the page is taken off two words (`blazer`, `jacket`).
- The long list of eye measures is cut to four: whether the word was skipped on the first pass, how long the first look at it lasted, how long the eyes stayed on it the first time (one or more looks), and the total time on it. Times are in milliseconds.
- **No person details:** the files hold a person code (`p11`) and nothing else about the person. The researchers' methods note gives only totals (32 adults, average age 20).

## Know before you use it
- **For reading times, use only rows where `skipped` is 0**, as the researchers' own analysis does. In 1,661 rows the word was skipped on the first pass and looked at later; the times in those rows are from that later look.
- **The same 32 people are in Experiment 2 of `d-jayes2022`** (the same recordings, by their labels). Do not add the two datasets together as if they were different people.
- **Inside the original zips:** two hidden history files of the analysis program (`.Rhistory`) hold the researcher's own folder names (`setwd(...)` lines). They name no person. The files also hold the first hundred or so letters of each of the 40 web pages, which were edited from Wikipedia, and the size of the eye's pupil for each word.

## Checked against the paper
8 of 8 numbers match: the share of target words skipped in each of the eight cells of the paper's Table 1 (for example plain common words when skim reading: 68%). A second check, with separate code written for a review, rebuilt the table from the original, found the same rows, and matched the spread between people printed beside each of the eight (for example 20 and 22).

Two things do not match, and are not claimed:
- **Time per page.** The file's own time per page averages 38.9 seconds (reading) and 20.0 (skim reading), and its summed looking time 31.8 and 16.2. The paper prints 31.12 and 15.86. We do not know which steps the paper took.
- **Time on words looked at once.** The review got within about 4 milliseconds of the paper in each cell, not the same numbers, so the paper's cleaning steps are not fully known. Our table is not cleaned.

## Not endorsed
The researchers did not make, check or approve this table. Mistakes in it are ours.
