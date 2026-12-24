# d-johnson2023: misreading words like "clam" and "calm"

**What this is.** Some words turn into another word when two letters next to each other swap places: `clam` and `calm`,
`angel` and `angle`. We call the other word its twin. 87 college students read 120 sentences, half with such a word and half
with a matched word that has no twin. 40 read them aloud while an eye tracker followed their eyes (Experiment 1). 47 others read
them silently and marked the words they noticed they had misread (Experiment 2).

- **Made by:** Rebecca L. Johnson, Cara Koch and Megan Wootten (2024).
- **Paper:** "Keep clam and carry on: Misperceptions of transposed-letter neighbours", https://doi.org/10.1177/17470218231196409
- **Researchers' page:** https://osf.io/yad93/ (the Open Science Framework, OSF)
- **Permission:** the author gave permission by email, 24 December 2026: free to download and use, cite the source. The
  researchers' page names no licence, so this is not a Creative Commons licence. The graphs in the paper belong to the journal and
  are not here.
- **Fetched:** 2026-12-24, one file at a time, with no sign-in.
- **Cite as:** Johnson, R. L., Koch, C., & Wootten, M. (2024). Keep clam and carry on: Misperceptions of transposed-letter
  neighbours. *Quarterly Journal of Experimental Psychology, 77*(7), 1363-1374. https://doi.org/10.1177/17470218231196409
- **Reuse:** cite the source as above, and say what was changed (the list below). If your use goes further than using the data and
  citing it, ask the authors.

Thank you to the authors for sharing their data and for their kind answer.

## What is here
| File | What it is |
|---|---|
| `SHA256SUMS.txt` | checksum (a fingerprint of a file, the SHA-256 kind) of each original file we hold. The files are in `original/`, exactly as published |
| `original/Expt1-ACCdata.csv`, `original/Expt2-ACCdata.csv` | the researchers' own files: one row per person and word, misread or not |
| `original/Expt1-eyetrackingdata.csv` | the researchers' own file: eye measures for each word in Experiment 1 |
| `d-johnson2023-table.csv` | **our table**, one row per person and word: 10,440 rows, 87 people |
| `d-johnson2023-table-eyes.csv` | **our table**, one row per person and word with eye measures: 4,507 rows, 40 people |

What each column means is in `skills/reading-research-graph/data-layout.md`.

## Privacy check
We looked through all 10 files on the researchers' page, with the hidden parts and the properties of the spreadsheets.

- **The three files here** hold a person number, the word, right or wrong, and times. No name, email address, date, age, sex or free
  text.
- **Left out: the three spreadsheets of wrong words** (`Expt1 - Mistakes.xlsx`, `Expt2-Mistakes.xlsx`, `Pilot-Mistakes.xlsx`). What
  the students said or wrote is single words and does not point to anyone. But the files' hidden properties hold an author's
  name and computer user name, and the names of folders on a computer. Our tables don't need them.
- **Left out: the sentence list and the R scripts** (programs for the statistics). The permission was about the data. They are
  on the [same open page](https://osf.io/yad93/). The sentence list has the same kind of hidden properties.
- No file says how old the students were, or if any had dyslexia. The paper doesn't either.

## What we changed
- **Originals are untouched.**
- **Our tables use words, not codes.** The meaning of each code is in the researchers' own R scripts: 1 is a word with a twin and 2 a
  matched word; for how common the word is, 1 is the rarer of the pair and 2 the commoner.
- **`answer`** is worked out from two of their columns: any mistake, and a mistake other than saying the twin.
- **Person numbers in the eye table.** The researchers' eye file numbers the 40 people 1 to 40; their answers file uses other
  numbers for the same 40. Put in order they match: in all 4,507 rows the kind of word, how common it is and the mistake agree. So our eye
  table uses the numbers from the answers file.
- **-1 in the eye file** means no value (the word was not looked at). Our table leaves it empty.

## Checked against the paper
31 of 31 numbers match. For example: misread aloud 7.6% of words with a twin and 1.7% of matched words; misread silently, by the
students' own report, 11.3% and 3.8%; total looking time 431 and 385 milliseconds (Table 3). To run it yourself:
`python skills/reading-research-graph/scripts/data.py check d-johnson2023 --table research/open-data/d-johnson2023/d-johnson2023-table.csv`.

We did not redo the paper's statistical tests.

## Know before you use it
- The sentences were written so that the word and its twin both fit. That makes misreading easier than in most texts.
- Experiment 2 counts only the mistakes people noticed and wrote down.
- Of the 4,800 word readings in Experiment 1, 293 are not in the eye file: the researchers took them out.
- The two experiments had different people. Person 1 in one is not person 1 in the other.

## Not endorsed
The researchers did not make, check or approve our tables. Mistakes in them are ours.
