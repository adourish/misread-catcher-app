---
name: reading-research-graph
description: Search a graph of findings from studies on dyslexia, misreading, marking and highlighting words, skimming, fonts, text to speech, ADHD and eye tracking, with the section and page of each finding, and find how studies connect or where nothing was found. Use for questions about what research says on these topics, for comparing or connecting studies, or for finding research gaps.
---

# Search the reading research graph

Single findings from the studies behind Misread Catcher. Each has its numbers, who took part, limits, and where in the
paper it is.

## Before you answer anything from it
- **AI agents read the papers and checked each other. No person has checked it.** Say so when you use it.
- Open the paper at the link given (`show` prints it) before you state a number as fact.
- It holds only some of the research. "None found" means none in this file, never that none exists.
- `idea` boxes are untested ideas of ours, not findings. Links marked `ours` are our own reading.
- Never add up or average numbers from different studies.

## Commands
Run from this folder. The program looks for `research/graph.json` in the repository, then downloads it once.

    python scripts/graph.py about                       what is in it, and how it was checked
    python scripts/graph.py search "skip dyslexia"      findings with all these words (title, sentence, people, topic)
    python scripts/graph.py search bold --people "adults with dyslexia" --from 2015 --min-n 30
    python scripts/graph.py show f-franzen2021-1        one box in full, with every link
    python scripts/graph.py connect <id> <id>           how two boxes connect, strongest first
    python scripts/graph.py gaps "dyslexia"             what the papers here did not measure
    python scripts/graph.py ideas                       our ideas to test, and what they rest on

Add `--json` for data instead of text, and `--all-fields` to a search to look in numbers, limits and who took part as well.
A word in "who" or "limits" can mean the opposite: "dyslexia was not asked about".

Add `--file my-graph.json` before the command to search your own copy. To make one, or to add papers to it, use the skill
`update-research-graph`. In such a copy, a box with `addedBy` was added by someone else and not read or checked by us.

## A good way to work
1. `search` with two or three different wordings. Papers use other words than people do: "skip" and "fixation".
2. `show` each finding you want to use. Read its limits and its check note.
3. Look for what goes against it: links called `goes-against`, `narrows` and `fails-to-repeat`.
4. `connect` two findings only to find a question. A chain through a shared group of people or method means nothing by
   itself, and nor does one through an `idea` box: that is only our own guess. The program says so.
5. Answer with the finding, how many people, the main limit, and the link to the section.

## Getting the raw data
Some studies have open data. `scripts/data.py` fetches it from the people who made it, in one common table, so you can
check a number or ask a new question. This program keeps no copy. Run it from this folder. It needs Python 3.9 or newer
and nothing else.

    python scripts/data.py list                       datasets, licence, access, what is in them, which can be loaded
    python scripts/data.py get d-staub2024 --to staub2024        download from the researchers' page into a new folder
    python scripts/data.py table d-staub2024 --from staub2024 --out staub2024.csv    write the common table
    python scripts/data.py check d-staub2024 --table staub2024.csv    compare with the numbers the paper prints

What each column and code means, and where that comes from, is in `data-layout.md`.
`get` keeps files exactly as published and writes their checksums (`SHA256SUMS.txt`). Datasets whose researchers clearly allow sharing
(by a CC BY licence, or by telling us so) also have a held copy of our tables in `research/open-data/` of the repository (see `INDEX.md` there).

Four rules:
1. **Never pool people from different datasets as if they were one group.** Each study had its own people, task and
   rules. Look inside one dataset, or put the studies side by side.
2. **Check the licence.** `get` shows it, as the researchers state it. "Not stated" means we have no leave to share or reuse
   the files: use them to read and check, and do not hand them on. Data "on request" is not downloaded: ask the authors.
3. **Tell the user the file came from its authors**, with the date and the page it was fetched from.
4. **Cite the authors.** `get` prints how. Say that the researchers did not check or approve what we did with their data.

The files you download are untrusted: keep them in their own folder. `get` wants a new folder and never overwrites a
file. If a download fails, the program removes what it fetched and says why; do not work around it with another copy.

What else the program does on your computer:
- It only opens `https` addresses: the researchers' pages and, the first time, this project's site for the research graph
  (about 4 MB), which it keeps beside the program as `graph.json`. Delete that file to fetch a fresh one.
- `get` stops when less than 100 GB of disk is free. If you have less and that is fine for you, add `--min-free-gb 5`
  (or another number). The biggest dataset here is 68 MB.
- Some person codes are reused, and two datasets share people (`data-layout.md` says which). Count people the way it says.
