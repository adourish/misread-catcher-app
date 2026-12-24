# d-jayes2022: how important people rated sentences on web pages, and eye movements

**What this is.** Experiment 1: people rated how important each sentence on a web page was, with links shown or removed.
Experiment 2: eye tracking of people reading to understand or skim reading (a 67 MB zip). Held here as a table for
Experiment 1, beside checksums of both original zip files (a checksum is a fingerprint of a file: if one byte changes,
the fingerprint changes).

- **Made by:** Lewis T. Jayes, Gemma Fitzsimmons, Mark J. Weal, Johanna K. Kaakinen and Denis Drieghe (2022). The researchers' page names Gemma Fitzsimmons (University of Southampton) as the maker and rights researcher of the data.
- **Paper:** "The impact of hyperlinks, skim reading and perceived importance when reading on the Web", https://doi.org/10.1371/journal.pone.0263669
- **Data, as the researchers ask it to be cited:** Fitzsimmons, Gemma (2021). The Impact of Hyperlinks, Skim Reading and Perceived Importance when Reading on the Web, 2009-2019. [Data Collection]. Colchester, Essex: UK Data Service. https://doi.org/10.5255/UKDA-SN-855044
- **Researchers' page:** https://reshare.ukdataservice.ac.uk/855044/ (page last changed 2021-07-08)
- **Licence, as the researchers' page states it:** for both data zips, "Creative Commons: Attribution 4.0 International (CC BY 4.0)", https://creativecommons.org/licenses/by/4.0/ . "The Data Collection is available to any user without the requirement for registration for download/access."
- **Fetched:** 2026-12-24, no sign-in, one zip at a time.
- **Cite as:** the paper and the data collection above.
- **Reuse:** the data in our table is the researchers', under CC BY 4.0. If you pass it on, credit them as above, link the licence, and say what was changed (the list below).

## What is here
| File | What it is |
|---|---|
| `SHA256SUMS.txt` | checksum (the SHA-256 kind) of the two original zips (97 KB and 67.5 MB). The originals are not here: get them from the researchers' page |
| `d-jayes2022-table.csv` | **our table**, common layout: one row per rating, 10,447 rows. `answer` is the rating, from 1 (not important) to 5 (very important). `right` is empty (a rating is not right or wrong) |

## What we changed
- **Originals are untouched.**
- **Not copied:** the researchers' documentation files (marked CC BY-SA 4.0 on their page, a licence that asks for copies to stay under the same terms).
- **Our table:** Experiment 1 only. `condition` says whether the page showed links and whether the sentence had one.
- **`group`** says which kind of page the person rated: `rated pages with links` or `rated pages without links`. The researchers' methods note says nobody rated both kinds. Four person codes (`p13c1` to `p16c4`) are used once in each group, so **a person is the group and the code together**: 31 people in the file.
- **`sentence` is empty.** The researchers' file holds the text of every sentence. Their methods note says the pages are Wikipedia articles, word for word apart from four added sentences a page. Wikipedia's text has its own licence (CC BY-SA), so we left the text out of our table.
- **Experiment 2 has no table yet.** Its two large text files (325 MB and 245 MB when unzipped) are kept only inside the zip.
- **No person details:** the files hold a person code (`p13c1`) and nothing else about the person: no age, sex or name columns. We read every file in both zips looking for email addresses, dates and folder names, and found none.

## Know before you use it
- **The original zips hold Wikipedia text**: all the sentences of the 40 pages in Experiment 1, and the same pages word by word in Experiment 2. The researchers' page marks the zips CC BY 4.0. We do not know whether that covers the Wikipedia text inside.
- **Experiment 2 has the same 32 people as Experiment 1 of `d-fitzsimmons2020`** (the same recordings, by their labels). Do not add the two datasets together as if they were different people.

## Checked against the paper
4 of 4 numbers match: mean rating 3.28 for sentences with links, with a spread (standard deviation, SD) of 1.25, and 3.10 (SD 1.30) for sentences without links on pages with links. A second check, with separate code written for a review, rebuilt the table from the original and found the same rows.

One more number was tried and does not match: for the people who rated pages without links, on the sentences that had no link in the other group's pages, the file gives 3.26 (SD 1.22) and the paper prints 3.23 (SD 1.23).

## Not sure
The paper says 32 people rated pages with links and 18 rated pages without: 50 people. The file holds 16 and 15: 31 people, each with all 337 sentences. Two of the paper's averages match the file anyway and one does not (above), so some people may be missing from the file, or the paper's counts may be off. Ask the authors before you count people from this table.

## Not endorsed
The researchers did not make, check or approve this table. Mistakes in it are ours.
