# The research graph: field names

The agreed names for `research/graph.json`, the file behind the research graph (the 3D view for scientists). Agreed
between the session making the data and the session making the view, 2026-12-23. Change this file first if a
name must change, and tell the other side.

The file is JSON Graph Format version 2 with the notes graph profile (`notes-graph/1`, described in `graph/SPEC.md`
in the notes repository). Our own fields all go in `metadata`. Ids are short, lowercase and stay the same once
written.

## The whole file (`graph.metadata`)

| Field | What it holds |
|---|---|
| `format` | always `"notes-graph/1"` |
| `built` | the day the file was made, `YYYY-MM-DD` |
| `readBy` | one sentence saying that AI did the reading |
| `checked` | `{"findings": n, "byAgent": n, "byPerson": n, "errors": "x of y", "smallSlips": n, "note": "..."}`: how many findings there are, how many a second agent or a person checked, how many the check found wrong (a wrong number, group, direction or claim), and how many had a small slip that did not change the meaning |
| `trust` | how far to trust the findings, shown on the page under "How far to trust this": a list of `{"head", "text", "items"}` (`text` and `items` may be left out), in the same order as the report, copied from `research/tools/trust.json`; no program names |
| `topicNotes` | a caution for a whole topic, shown under the topic's name and on each of its subjects: `{"ADHD medicine and reading": "This is research, not medical advice. Only a doctor should start, stop or change a medicine."}`; from `TOPIC_NOTES` in `research/tools/vocab.py`; may be left out |
| `licence` | the licence of our own wording, as text; for now `"pending: our own wording, CC BY 4.0 suggested"`, until the maker decides |

## Boxes (`nodes`)

Every box has `label` (short, 3 to 8 words) and, in `metadata`, `type` and `text` (one plain sentence).

| Type | Id | Extra fields |
|---|---|---|
| `paper` | `p-<key>`, the key from `paper/sources.md` (`p-bentley2026`) | `authors` ("Bentley and Staub"), `year` (a number), `title`, `venue`, `doi`, `url`, `read`, `cite` (the full reference), `openalex` (its id, if any), `differ` (see below), `readNote` (a note on the reading), `noDate` (true when the paper prints no date), `data` (`public`, `on request`, `not public` or `no statement found`) and `dataNote` (where we looked); for a paper we have not read, also `via` and `connections` (see below) |
| `finding` | `f-<key>-<n>` (`f-bentley2026-1`) | see below |
| `method` | `m-<slug>` (`m-eye-tracking`) | none |
| `measure` | `ms-<slug>` (`ms-reading-time`) | none: `label` is what was measured in plain words, `text` one sentence on how |
| `people` | `g-<slug>` (`g-adults-dyslexia`) | `participant` (`people`, or `AI model` for `g-ai-models`, "AI models (not people)"), `condition` (`dyslexia`, `adhd`, `both` (ADHD and dyslexia), `none`, `unknown` or `not a person`), `age` (`children`, `teens`, `adults`, `mixed` or `not a person`) |
| `concept` | `c-<slug>` (`c-function-words`) | `topic`: the topic box it sits in ("Look-alike words"); about 10 to 25 topic names in the whole file, several concepts to a topic, and at most about 50 findings to a topic (split it as it grows; `python try/publish.py --topics` lists the sizes, and the build warns past 50) |
| `gap` | `gap-<slug>` | `concept`, `people`, `measure`: the ids of the boxes it is a gap in (any may be missing); `text` is worded "We found no finding on ..." |
| `feature` | `x-<slug>` (`x-not-tip`) | `status` (`built`, `planned` or `left out`) |
| `analysis` | `a-<slug>` | a result we worked out ourselves from open data, never shown as a study finding: `label` (8 words at most), `text`, the finding fields (`numbers`, `n`, `who`, `language`, `design`, `limits`, `strength`, `strengthBy` `"ours"`, `checked`, `checkNote`), and `status` (`"our analysis, not peer reviewed"`), `dataset` (`{"name", "url", "licence", "cite"}`), `plan` (a link to the plan in the public repository, adourish/misread-catcher-app) and `planDate` (written before the data was opened), `planSaved` (one sentence on where and when the plan was first saved, and so how far an outsider can check the time), `changes` (a list of `{"what", "when"}`, `when` being `"written before the data was opened"` or `"written after the numbers were seen"`; empty if none), `redone` (`matched`, `differed` or `not yet`: a second agent redid it from scratch), `code` (a link to the program in the public repository). No numbers go in until the result has held up |
| `dataset` | `d-<slug>` | the data behind studies, never a finding, and never the data itself: `label` (8 words at most), `text` (one plain sentence on what it is), `url`, `licence` (in the dataset's own words), `access` (`open`, `after sign-up` or `on request`), `contents` (a list from `per person`, `per word`, `per fixation`, `per answer`, `per sentence`, `questionnaires`, `tests`), `n`, `groups` (text: "22 adults with dyslexia, 35 without"), `language`, `dataSize` (text: "about 2 GB"; not `size`, which the notes graph profile keeps as a number), `terms` (what the authors ask), `shortestFixation` (text: the shortest looks kept in the files), `skipping` (text: whether skipped words are marked), `comprehension` (text: the questions on understanding), `describedIn` (a list of `{"cite", "doi"}`, the papers that describe it, read or not), `opened` (`files` if we looked inside the files, `page only` if only its page, `not opened` if the box rests on the paper's own description), `checked` and `checkNote`. Only public or on-request data gets a box |
| `idea` | `i-<slug>` | an idea of ours to test, never a result: `label` (8 words at most), `text` (the idea, reworded in our words), `status` (`"ours, not tested"`), `verdict` (`holds` or `reworded`, after a check), `novelty` (`looks new`, `partly known` or `known`), `toTest` (one sentence), `guess` (our guess, or empty), `needs` (what a test needs, or empty), `checked` and `checkNote`, `doc` (a link to the ideas file) |

A paper's `read` says how much of it we read: `full`, `part`, `summary`, or `none` (found only through OpenAlex, a free
index of who cites whom, and not read).

A paper we have not read (`read` `none`) needs `openalex`, `title`, `year` and `url`, and has `via` (one line on why it
is here: "cites Bentley 2026 and Wu 2023") and `connections` (a number: how many of our papers it cites or is cited
by). It has no findings. There are at most about 100, the most connected first.

A paper's `differ` lists places where the paper disagrees with itself, only where we are sure:
`[{"what": "...", "here": "Table 4, p. 7", "there": "text, p. 7"}]`, worded "the table and the text differ".

A finding's fields:

| Field | What it holds |
|---|---|
| `label` | the finding in 3 to 6 plain words |
| `text` | the finding in one plain sentence |
| `numbers` | the exact numbers, as text |
| `section`, `page` | where it is in the paper; `page` is text ("7", "e0213", "7-8") |
| `sectionUrl` | a tested link that opens at that section; left out when there is none |
| `sectionLink` | how that link opens: `anchor` (a real section anchor), `text` (a `#:~:text=` fragment), `page` (a free PDF copy that opens at the page, `#page=N`) or `none` (section and page in words only) |
| `linkTested` | the day the link was tested, `YYYY-MM-DD` |
| `n`, `who` | how many people (a number), and who they were in words ("165 online readers without dyslexia") |
| `language` | the readers' language |
| `design`, `limits` | how the study was set up, and its limits, in words |
| `strength`, `strengthBy` | how strong the evidence is (`strong`, `some`, `weak` or `none`), and `"ours"`: the strength is our call, not the authors' |
| `year` | copied from the paper, for the filters |
| `models` | for a finding about AI models only: the models tested, as a list (`["GPT-4o", "Llama 3 8B"]`); `n` is then null, since it counts people, and `who` says the same in words |
| `checked`, `checkNote` | who checked it against the paper (`agent`, `person` or `no`), and one line on what they found ("numbers match Table 2") |

## Links (`edges`)

Each link has `relation` and, in `metadata`: `strength` with the matching `weight` (3 strong, 2 some, 1 weak, 0 none),
`reason` (words; required between findings), `source` (`authors` if it is the authors' claim, `ours` if it is our
reading), on finding-to-finding links `checked` (`agent`, `person` or `no`), and on exactly one `about` link of each finding `main: true`
(the concept that is the finding's main subject).

| Relation | From, to |
|---|---|
| `in-paper` | finding to paper (every finding has exactly one) |
| `supports`, `goes-against`, `fails-to-repeat`, `narrows` | finding to finding only (`narrows`: the later finding holds only for some people, words or conditions). The `reason` is a full sentence a scientist could check. If the original claim is in a paper we have not read in full, it gets its own finding, with `read` `summary` on its paper |
| `uses-method` | finding to method |
| `studied-in` | finding to people |
| `about` | finding to concept |
| `measures` | finding to measure; one link per group or condition, so a finding can have several to the same measure. Its metadata: `value` (a number, or null), `valueText` (as printed: "6.5 in 100"), `unit` ("misread words per 100", "ms"), `group` ("adults with dyslexia"), `condition` ("silent reading, bold key words") and `comparable` (true only when value and unit mean the same as other findings' numbers for this measure). Numbers are never merged across studies |
| `cites` | paper to paper |
| `rests-on` | feature to finding |
| `goes-against-feature` | feature to finding: the finding is why we left the feature out |
| `gap-in` | gap to concept, people or measure |
| `idea-from` | idea to finding; metadata `role` (`for`, `against` or `background`), `reason` (one sentence), `source` (`ours`), `checked` |
| `idea-fills` | idea to gap, where an idea matches a gap |
| `same-data` | paper to paper: both report one experiment; metadata `reason`, `which` ("Fitzsimmons 2020 Experiment 1 and Jayes 2022 Experiment 2"; never "=", as we have not confirmed they are the same), `source` (`ours`), `checked`, `checkNote`. The two count as one study. The page shows `reason` as written, so it must say how sure we are (today: "The open data files of the two papers hold the same recordings. Two papers can properly report different analyses of one set of recordings, so we count them as one study."). A link between their findings is marked "(we count these two reports as one study)" and never counts as two studies agreeing, and a chain through it is not a connection |
| `has-data` | paper to dataset: the study's own data |
| `uses-data` | paper or analysis to dataset: a study or analysis of ours that reused it |
| `described-in` | dataset to the paper that describes it (it may be a paper we have not read) |
| `could-test` | dataset to idea; metadata `reason` (one sentence on what it could test), `cannotShow` (one sentence on what it cannot show), `source` (`ours`), `checked` |
| `tests-idea` | analysis to the idea it tests; metadata `reason` |

An analysis also uses `measures`, `studied-in`, `about` and `uses-method` as a finding does, and can be the source of
`supports`, `goes-against`, `fails-to-repeat` or `narrows` towards a finding (with `reason`, `strength`, `source` `ours`
and `checked`).

## Copies that other people keep

`skills/update-research-graph/scripts/update.py` makes copies that hold added papers. The published file has none of these
fields. In a copy:

| Where | Field | What it holds |
|---|---|---|
| an added box or link | `addedWith`, `addedBy` | the key of the paper it came with, and who added it (a group or a role) |
| an added paper | `readBy`, `addedOn`, `licence` | `AI agent` or `person`; the day it was added; the terms of the wording, from whoever added it |
| a link of ours | `was` | where one end pointed before an added paper took the place of our unread box for it |
| `graph.metadata` | `added`, `changed` | the added papers with counts of checked and unchecked findings; our boxes changed, taken out or made by hand |
| `graph.metadata` | `base` | our own wording of `label`, `readBy`, `licence` and `trust`, and a fingerprint of each of our boxes (`marks`), so a merge can tell our part from theirs |

`strengthBy` and `source` still say `ours` on added boxes and links, because the page knows only `ours` and `authors`; there
it means the judgement of whoever added them, and `addedBy` says who that is.

## How the view uses them

- The view opens on the topic boxes. A finding sits in the topic of its main concept (the `about` link with
  `main: true`, or its first `about` link); its other `about` links reach across to other topics.
- Chains between two boxes are ranked: links from finding to finding first, then `cites`, then a shared concept,
  measure, method or group of people, which are labelled as weaker.
- Papers we have not read have their own look (empty dashed cubes) and their own box, behind a switch that is off at the
  start.
- The gaps grid is concept against group of people, counting findings that have both. An empty cell means we found
  nothing, not that nothing exists.
- The "read in full" filter uses the paper's `read`.
- Findings about AI models (`studied-in` a box with `participant` `AI model`) never count as people: the gaps grid and
  the people filter leave them out, the comparison shows the models, and a link between a model finding and a people
  finding reads "(model vs people)", never as a repeat with people. Its `reason` must say one side is a model.
- Datasets have their own box behind a switch that is off at the start. Sharing a dataset is not a connection between
  findings: such chains are listed apart, like a shared group of people.
- Our analyses are always shown as "Our analysis (not peer reviewed)", in their own box behind a switch that is off at
  the start, as low hollow yellow cubes with a long dash; each change to the plan shows when it was written.
- Ideas to test are always shown as "Idea to test (ours, not tested)", in their own box behind a switch that is off at
  the start, as hollow cubes with a dotted edge. Concepts are shown to readers as "Subject".
