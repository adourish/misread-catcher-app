# d-franzen2021: reading with and without dyslexia, one question after each text

**What this is.** Eye movements and one question about each text, for 67 adults (35 with dyslexia, 32 without). Each
person read nine texts (one person has seven). Held here: the two original files of texts read, our tables, and checksums of the originals (a checksum is a fingerprint of a
file: if one byte changes, the fingerprint changes).

- **Made by:** Léon Franzen, Zoey Stark and Aaron P. Johnson (2021).
- **Paper:** "Individuals with dyslexia use a different visual sampling strategy to read text", https://doi.org/10.1038/s41598-021-84945-9
- **Data DOI:** https://doi.org/10.17605/OSF.IO/3R8GX (the researchers' project on the Open Science Framework, OSF)
- **Researchers' page:** https://osf.io/3r8gx/ (page last changed 2021-03-08)
- **Licence, as the researchers' page states it:** "CC-By Attribution 4.0 International" (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/ . The page sets it for the whole project and names no copyright holder.
- **Fetched:** 2026-12-24, one file at a time, with no sign-in. Each file matched the researchers' checksum.
- **Cite as:** the paper above, and the data DOI.
- **Reuse:** the data in our tables is the researchers', under CC BY 4.0. If you pass it on, credit them as above, link the licence, and say what was changed (the list below).

## What is here
| File | What it is |
|---|---|
| `SHA256SUMS.txt` | checksum (the SHA-256 kind) of each original file we hold. The files are in `original/`, exactly as published |
| `d-franzen2021-table.csv` | **our table**, common layout: one row per text read, 601 rows. `right` is 1 if the one question after the text was answered right |
| `d-franzen2021-table-texts.csv` | one row per text read: reading time in milliseconds, number of words, words a minute, and four eye measures with the researchers' own names (the researchers give no fuller description of them) |
| `d-franzen2021-table-scores.csv` | one row per person, 67 rows: group, age band, and scores on two timed tests of how fast a person takes in what they see (Coding and Symbol Search, from the WAIS-IV adult test; 10 is average) |

What each column means is in `skills/reading-research-graph/data-layout.md`.

## What we changed
- **Originals are untouched:** the table of texts read (`.csv` and `.mat`, the same table saved for MATLAB) is kept as published.
- **Held back, not copied:** `CognitiveScoresAndDemographics_Table_67Subjects` (`.csv` and `.mat`). It gives each coded person's exact age and age at diagnosis, with group and test scores. We judged that could point to a person, so we do not hold or pass on that file. It is still on the researchers' page, under the same person numbers.
- **Age is given as a band, not a number.** Our scores table has `age_band`, made from the held-back file: `18-24` or `25 and over`. We first tried the bands 18-24, 25-34, 35-44, 45-54, 55 and over, but only two people were 35 to 44 and one was 45 to 54, so the bands from 25 up are joined. With two bands, the smallest mix of group and band holds 5 people (no dyslexia, 25 and over).
- **Left out of everything here:** exact age and age at diagnosis.
- **Our tables:** `group` is words, not codes: the researchers' own MATLAB code (`Code_Figure2_IndividualsWithDyslexia.m` on their page) treats group 1 as controls and group 2 as dyslexia. The paper names the two fonts (Times New Roman and OpenDyslexic) but the files do not say which code is which, so the table says `font code 1` and `font code 2`. `time_ms` is empty: the file's time is the time to read the whole text, not the time to answer.

## Checked against the paper
12 of 12 numbers match: 35 and 32 people; 56 people over 75% right; 31.3% all right; lowest scores 66.67% and 55.56%; Coding 9.40 and 12.84; Symbol Search 9.91 and 10.16; median words a minute 178.09 and 248.18. A second check, with separate code written for a review, rebuilt all three tables from the originals and found the same rows. To run the first check yourself: `python skills/reading-research-graph/scripts/data.py check d-franzen2021 --table research/open-data/d-franzen2021/d-franzen2021-table.csv`.

## Limits
- The two test scores together are different for most people, so the scores table is not a table of anonymous crowds: it holds coded people, as the researchers' own file does.
- The paper calls the question after each text an "attention question": it shows the person read the text, and is a rough measure of understanding.

## Not endorsed
The researchers did not make, check or approve these tables. Mistakes in them are ours.
