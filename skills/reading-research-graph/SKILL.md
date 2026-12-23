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

## A good way to work
1. `search` with two or three different wordings. Papers use other words than people do: "skip" and "fixation".
2. `show` each finding you want to use. Read its limits and its check note.
3. Look for what goes against it: links called `goes-against`, `narrows` and `fails-to-repeat`.
4. `connect` two findings only to find a question. A chain through a shared group of people or method means nothing by
   itself, and nor does one through an `idea` box: that is only our own guess. The program says so.
5. Answer with the finding, how many people, the main limit, and the link to the section.
