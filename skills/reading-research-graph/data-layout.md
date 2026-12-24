# The common table: what each column and code means

`scripts/data.py table <id>` writes one CSV with these columns, one row per answer. A column is left empty when the
researchers' files do not say. Where a meaning is worked out and not stated by the researchers, the dataset's section says so.
Row counts and codes below were checked on 2026-12-24 against the files
on the researchers' pages.

| Column | Meaning |
|---|---|
| dataset | the graph id, such as `d-bentley2026` |
| experiment | the researchers' experiment or display, in their words |
| person | the researchers' number for the person. Only unique inside one dataset and experiment. The same number in two datasets is two different people |
| group | the researchers' group, only where the study has groups. Where a person code is used in two groups, a person is the group and the code together |
| item | the researchers' number for the sentence or planted mistake |
| condition | the researchers' condition, written out in words |
| kind | `correct` (a good sentence), `repeated` (a doubled word), `missing` (a word left out), `swapped` (two words in the wrong order), `control` (see below), `filler` (a sentence there to ask a question on understanding) |
| answer | what the person said, only where the file records it |
| right | 1 if the answer was right, 0 if not. For a planted mistake in Staub 2024, 1 means the person clicked on it |
| time_ms | how long the answer took, in milliseconds, only where the file says what the time is |
| sentence | the sentence, only where the file holds it |

**Never pool people from different datasets as if they were one group.** Each study used its own people, task and
rules. Compare a result inside one dataset, or set the studies side by side.

## d-bentley2026: Bentley and Staub, 2026 (OSF `n7ta4`)

- **Files used:** `E1_data.csv` to `E6_data.csv`. 33,974 rows, 345 people.
- **File numbers are not the paper's numbers.** The researchers' readme gives the list: file E1 is paper experiment 4,
  E2 is 5, E3 is 2, E4 is 1, E5 is 3, E6 is 6. The `experiment` column shows both, like `E4 (paper 1)`.
- **`answer`:** the file's `key.pressed`. `right` means "the sentence is fine" and `left` means "something is wrong".
  Source: the researchers' script `Repetition_Analysis.R` sets `accept = 1` when `key.pressed == "right"`. Our earlier check
  of this data (not part of this skill) found the same, and the file's own
  `correct` column agrees with it on every judgement row (not the filler rows).
- **`right`:** the file's `correct` column, kept as it is.
- **Condition codes** (names from the researchers' script): 0 is a filler sentence with a question on understanding; 1 is
  a good sentence; the other codes are a doubled word. In E3: 1 and 2 common word, 3 and 4 rarer word (odd = good,
  even = doubled). E4: 1 and 2 short word, 3 and 4 long word. E5: 2 is a doubled noun, 3 a doubled function word.
  E1, E2, E6: 2 is a doubled word.
- **For filler rows `answer` is empty:** the file records a key but not what the question was, so we do not say what
  left or right meant there. `right` is still the file's `correct`.
- **`time_ms` is empty.** The file has two times in seconds (`sentence.rt`, `question.rt`) and the researchers do not say
  which is the time of the answer.
- **`group` is empty:** one group of adult readers, no reading-difficulty group (the graph box says the same).
- **Checked against the paper:** nine published percentages, all the same (run `check`).

## d-staub2024: Staub, Chen, Peck and Taylor, 2024 (OSF `sv67j`)

- **Files used:** `error.data.csv` (one row per planted mistake, nine per reader). 1,485 rows, 165 readers. The other
  files (`subject.data.csv`, `click.locs.csv`) are not in the table.
- **`kind`:** `error_type`: `repeat` is `repeated`, `missing` is `missing`, `transposition` is `swapped`.
  Source: the researchers' readme says each row is one planted error, and the paper names the three kinds.
- **`condition`:** which article set the reader had (`pro_1` to `pro_4` the New York Times, `school_1` to `school_4`
  a school newspaper). **`item`:** the page picture and the mistake number on it.
- **`answer` and `right`:** `clicked` is 1 if the reader clicked on that mistake. The file has no time per mistake and
  no sentence, so `time_ms` and `sentence` are empty.
- **Checked against the paper:** nine of ten printed numbers are the same. One differs: repeated words found, of 3, the
  paper prints 0.63 and the file gives 0.636 (105 clicks over 165 readers), so one click in 495 may be the difference.
  We do not know why.

## d-elsherif2026: "Transposed word and dyslexia" (OSF `ra2nj`)

This dataset has no box in `research/graph.json` yet. A proposed box is in `research/proposed/d-elsherif2026.json`.
The only paper on the page is a manuscript, so the numbers may still change. Re-run `get` and `check` before you use
them.

- **Files used:** `Transposedwordfinal.csv` (answers) and `TWEindividualdifferences.csv` (one row per person; used only
  for the group). 83,328 rows, 372 people, 62 in each of six cells.
- **`experiment`:** the display. In the researchers' script folder: Experiment 1 is the whole sentence at once (`Parallel`),
  2 is one word at a time in one place (`Center`), 3 is one word at a time moving across (`Progressive`).
- **`group`:** `PWD` is `dyslexia`, `NT` is `no dyslexia`, from the people file. The program stops if the two files
  disagree for any person. (The code in the answers file, 1 and -1, agrees for all 372.)
- **`kind`:** `baseline` is `correct` (a good sentence); `transposed` is `swapped` (the third and fourth words
  swapped); `control` is `control` (a sentence made wrong in another way). In the manuscript's Table 1 the control
  example also has a swap, while the text says only that the last word was changed. So we do not say more than
  `control`.
- **`right`:** the file's `Correct`. The manuscript does not define the column. It is read as "the judgement was
  right", because the shares match the manuscript's Table 4 (see below). **`answer` is empty:** the file does not
  record what key was pressed.
- **`time_ms`:** the file's `RT`, in milliseconds. **It is not trimmed.** The manuscript removes answers under 200 ms
  and outliers before it prints times, so times from this table will not match its printed times without the same
  steps.
- **`sentence` is empty:** the sentences are inside the experiment scripts, which are not downloaded.
- **Checked against the manuscript's Table 4:** 17 of 18 shares are the same. One differs: display 3, dyslexia group,
  good sentences: the table prints 0.91 (SD 0.27) and the file gives 0.9185. A share of 0.9185 gives an SD of 0.27 and
  0.91 would give 0.29, so the printed 0.91 looks like a slip in the manuscript. That is our reading, not the authors'.

## d-franzen2021: Franzen, Stark and Johnson, 2021 (OSF `3r8gx`, CC BY 4.0)

- **`kind`:** `understanding` (new): the one question after each text (the paper calls it an attention question). 601
  rows, 67 people. `right` is the file's `accuracy_mcp_questions` (0 or 1). `answer` and `time_ms` are empty (the file has
  the reading time of the whole text, not of the answer; it is in the `-texts` table as `reading_ms`).
- **`group`:** the researchers' MATLAB code treats group 1 as controls and group 2 as dyslexia, and the numbers match the
  paper (35 and 32 people). `condition` is `font code 1` or `font code 2`: the paper names the fonts (Times New Roman and
  OpenDyslexic) but the files do not say which code is which.
- **`-texts` table**, one row per text read: `words` (words in the text), `reading_ms` (the file's `reading_duration`;
  it is milliseconds, because words divided by it gives the file's own words a minute), `words_per_minute`,
  `median_fixation_ms` (the paper gives this in milliseconds), and three more eye measures under the researchers' names,
  which the researchers do not describe further: `median_line_start_fixation_ms`, `median_saccade_amplitude`,
  `direction_deviations`.
- **`-scores` table**, one row per person: `group`, `age_band`, and the scaled scores on two timed tests, `coding` and
  `symbol_search` (10 is average).
- **`age_band`** is `18-24` or `25 and over`, made from the researchers' exact ages. Wider than the usual bands on purpose:
  only three people were 35 or older. The smallest mix of group and band holds 5 people, and the program stops if a
  later version of the file would make it fewer. Exact age and age at diagnosis are left out of everything held here.

## d-jayes2022: Jayes and others, 2022 (UK Data Service `855044`, CC BY 4.0)

- **`kind`:** `rating` (new): how important the person thought a sentence was, in `answer`: 1 is not important, 5 is very
  important (the researchers' methods note). `right` is empty. Only Experiment 1 (`Experiment1Data.zip`, `rate_DT.csv`) has a
  table. Source of the codes: the researchers' R script in the same zip, their readme, and the column names in the file.
- **`condition`:** `page with links, sentence has links`, `page with links, sentence has no links`, or `page without links`
  (the file's `Linked_Unlinked` and `LinksYN`).
- **`group`:** `rated pages with links` or `rated pages without links` (the file's `Linked_Unlinked`). The researchers' methods
  note says nobody rated both kinds, and four person codes are used once in each group, so count people by group and
  code together: 31.
- **People:** see the README in `research/open-data/d-jayes2022/`: the paper says 50 people, the file holds 31.
- **`sentence` is empty:** the file holds the text, which is from Wikipedia (CC BY-SA), so it is left out.

## d-fitzsimmons2020: Fitzsimmons and others, 2020 (UK Data Service `854153`, CC BY 4.0)

A second layout, one row per target word on a page (Experiment 1 only): `dataset, experiment, person, item, word, task,
word_type, frequency, skipped, first_fixation_ms, first_run_dwell_ms, total_dwell_ms`.

- **`item`:** the page, 1 to 40. **`word`:** the target word (the file's `IA_LABEL`, without its `TARGET_n_` start and
  without a comma that followed the word on the page).
- **`task`:** `NORMAL` is `read to understand`, `SKIM` is `skim read` (the researchers' `Skimming_Condition`).
- **`word_type`, `frequency`:** from the researchers' conditions note: A link and high, B plain and high, C link and low, D plain
  and low (the file's `TRUE_CONDITION`). `high` is a common word, `low` a rare one. Each word was checked against the
  researchers' own lists of common and rare words in the same file: all 5,120 rows agree.
- **`skipped`:** the file's `IA_SKIP`, 1 if the word was skipped in the first pass.
- **Times** are milliseconds as in the file: `first_fixation_ms` is the first look at the word, `first_run_dwell_ms` the
  time the eyes stayed on it the first time (one or more looks), `total_dwell_ms` all the time on it. A full stop in the
  file (no value) is left empty.
- **Use only rows with `skipped` 0 for reading times**, as the researchers' scripts do. Where `skipped` is 1 and a time is
  filled in (1,661 rows), the word was passed over first and looked at later.
- **The same 32 people** are in Experiment 2 of `d-jayes2022`.
- **Checked against the paper:** all eight skipping percentages of Table 1 match.

## d-johnson2023: Johnson, Koch and Wootten, 2024 (OSF `yad93`)

No licence is on the page. The author gave permission by email, 24 December 2026: free to download and use, cite the source.

A layout of its own, one row per target word and person: `dataset, experiment, person, item, word, kind, frequency, answer,
right`.

- **Files used:** `Expt1-ACCdata.csv` (4,800 rows, 40 people) and `Expt2-ACCdata.csv` (5,640 rows, 47 people). The people in the
  two experiments are different, so count people by experiment and number together.
- **`experiment`:** Experiment 1 was read aloud. In Experiment 2 people read silently and marked words they noticed they had misread.
- **`item`:** the researchers' item number. In Experiment 1 one item number stands for two words, one for each version of the
  list, so use `word` to tell words apart.
- **`kind`:** `has a swapped-letter twin` (their code 1 or `TL`: swapping two letters next to each other makes another word, like clam and
  calm) or `matched word, no twin` (their code 2 or `control`).
- **`frequency`:** `rarer of the pair` (their code 1) or `commoner of the pair` (2): which word of the pair is printed. A matched word has
  the code of the word it is matched with. Source of both codes: the researchers' R scripts.
- **`right`:** 1 if the word was read right, 0 for any mistake (their `ERROR`, turned round).
- **`answer`:** only for mistakes: `read as its twin` or `another mistake`. Worked out from their `ERROR` and `nonTLERROR` (a mistake other than
  saying the twin). Someone who began the twin and then put it right counts as `another mistake`, as in the paper. The words
  people said are in spreadsheets on the researchers' page, which this program does not fetch.
- **`-eyes` table** (Experiment 1, 4,507 rows, 40 people; the researchers took out the other 293 readings). It repeats the first columns and
  adds the researchers' eye measures, in milliseconds: `skipped` (1 if the word was passed over the first time; their `PF` turned
  round), `first_fixation_ms` (`FF`, the first look), `first_pass_ms` (`FP`, all looks before moving on), `total_ms` (`TT`),
  `looked_back_in` (`RI`, 1 if the eyes came back to the word), `second_pass_ms` (`2ND`, time after coming back; 0 if they didn't), and the same for the words just
  after it: `after_first_fixation_ms`, `after_first_pass_ms`, `after_total_ms`, `after_looked_back_out` (1 if the eyes went back from
  there). Empty means no value (their -1).
- **Person numbers in the `-eyes` table** are those of the answers file. The researchers' eye file numbers the same people 1 to 40. In order
  they match: the kind of word, frequency and mistake agree in every row, and the program stops if they don't.
- **Checked against the paper:** 31 of 31 printed numbers are the same (run `check`).
