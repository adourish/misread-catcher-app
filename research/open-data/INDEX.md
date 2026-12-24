# Held copies of openly licensed datasets

Each folder holds a README, the checksums of the original files, and our tables. A checksum is a fingerprint of a file
(here the SHA-256 kind): if one byte of the file changes, the fingerprint changes.

**The original files:** Franzen's are here, in `d-franzen2021/original/`, exactly as published. For the other two we hold
only our tables and link to the originals, because the zips hold Wikipedia text under a different licence (Jayes) or the
researchers' own folder names (Fitzsimmons). `python skills/reading-research-graph/scripts/data.py get <id> --to <folder>` downloads
them from the researchers' page.

All were fetched on 2026-12-24 from the researchers' own page, with no sign-in. The researchers did not make, check or approve our
tables. The data in the tables is the researchers', under their licence: credit them as each README says.

| Dataset | Made by | Licence, as the researchers' page states it | Researchers' page | Originals | Our tables |
|---|---|---|---|---|---|
| `d-franzen2021` | Franzen, Stark, Johnson (2021) | CC BY 4.0 | https://osf.io/3r8gx/ | 66 KB (2 files; 2 held back, see README) | 3 tables, 89 KB |
| `d-fitzsimmons2020` | Fitzsimmons, Jayes, Weal, Drieghe (2020) | CC BY 4.0 (data zips) | https://reshare.ukdataservice.ac.uk/854153/ | 1.8 MB (2 zips) | 1 table, 0.4 MB |
| `d-jayes2022` | Jayes, Fitzsimmons, Weal, Kaakinen, Drieghe (2022) | CC BY 4.0 (data zips) | https://reshare.ukdataservice.ac.uk/855044/ | 67.6 MB (2 zips) | 1 table, 1.5 MB |

## What our tables say about a person
Only what a researcher needs, and nothing that could point to one person:

- a person code, as the researchers gave it;
- the study group (for example dyslexia or no dyslexia), and test scores where the study has them;
- age as a band, never a number, and only where the smallest mix of group and band holds at least 5 people.

Left out: exact age, age at diagnosis, dates, free text and folder names. `d-fitzsimmons2020` and `d-jayes2022` have no
person details in their files at all.

**Two of these datasets share people.** Experiment 1 of `d-fitzsimmons2020` and Experiment 2 of `d-jayes2022` are the same
32 people. Never add people from different datasets together as if they were one group.

## Not held, and why
- `d-deco`: the book text is in copyright, and one file has exact age and sex.
- `d-copco`: exact age, sex and dyslexia status; recording dates; Wikipedia text under CC BY-SA.
- `d-hosseinpour2026`: survey answers with sign-up site ids and free text.
- Datasets with no stated licence: `data.py` can fetch them for you from their researchers, but no copy is held here.
