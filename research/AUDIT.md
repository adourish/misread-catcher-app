# Cross-model audit of the research findings, 2026-12-25

This is a new check on top of the earlier write-and-check work in `research/PILOT.md` and
`research/REPORT.md`. It does not redo that. Here, three AI models each judged every finding again,
and we only changed a finding where all three agreed.

AI did all of this audit. The models judged each finding from the evidence we had already stored
next to it, not from the source papers. No person has checked this audit yet.

## What the audit asked

For each of the 787 findings, each model gave three judgements, using only the stored evidence
(the claim in our words, the exact numbers, how many people, who they were, the design, the limits,
and our strength rating). This is the same evidence an outsider gets from the JSON, so an outsider
can repeat it.

1. Claim against numbers: does the claim overstate, mis-state or reverse the numbers? One of
   "ok", "overreach" (too strong, but pointing the right way) or "wrong" (wrong direction, wrong
   group, or a figure that fights the numbers).
2. Is the strength honest? Given the number of people, the design and the limits, is our strength
   rating "too_high", "ok" or "too_low"?
3. Internal error: does any figure or detail inside the finding contradict another part of the
   same finding? One of "none", "minor" or "misleading".

Each model returned strict JSON, one record per finding:
`{"id", "claim_vs_numbers", "strength_verdict", "error", "note", "suggest"}`.

## The three models

All three are Claude models, run through the Claude command line in headless mode
(`claude -p --model <id> --output-format json`), one model at a time.

| Role | Model id used |
|---|---|
| Opus | `claude-opus-5-5` |
| Old Fable | `claude-fable-5` |
| New Fable | `claude-fable-5-2` |

All three ids were accepted on a one-line probe, so the fall-back id for old Fable
(`claude-fable-5-1`) was not needed.

These three auditors all come from one company. An independent, non-Anthropic fourth auditor was
considered for this run and is being done on a separate project instead, so it is not part of these
numbers.

## How the findings were batched

A small script, `research/audit/extract.py`, reads every file in `research/pilot/` and writes the
condensed input, `research/audit/findings.json` (787 records: id, label, text, numbers, n, who,
design, limits, strength). The same file went to all three models.

Each model saw the findings in 12 batches of up to 10 papers each (about 56 findings a batch), sent
as compact JSON, with the instruction to return only the JSON array. Each model's raw answers are
saved under `research/audit/raw/<short>-<batch>.json` (`opus55`, `fable5`, `fable52`). Every model
returned a verdict for all 787 findings.

## What the three models found

| Outcome | Findings | Share |
|---|---|---|
| Passed clean by all three (claim ok, strength not too high, no misleading error) | 535 | 68% |
| Flagged: at least two models agreed on a problem | 134 | 17% |

The flagged findings, by kind of problem (a finding can be in more than one row):

| Kind of problem (at least two models agree) | Findings | All three agree |
|---|---|---|
| Claim overstates or reverses the numbers | 98 | 20 |
| Strength too high | 46 | 21 |
| A misleading internal error | 2 | 1 |

## How often the models agreed

The three gave the same answer on each finding this often:

- Strength rating: 718 of 787 (91%).
- Claim against numbers: 627 of 787 (80%).
- Internal error: 587 of 787 (75%).

So the models agreed most on strength and least on spotting internal errors. Spotting an internal
contradiction is the most judgement-heavy of the three, which fits.

The sharpest disagreements were rare: on only 2 findings did one model call the claim "wrong" while
another called the same claim "ok" (`f-fitzsimmons2020-7` and `f-gibson2013-2`). Both are on the
list for a person.

## What we changed, and what we left for a person

We only changed a finding where all three models agreed, and only in the two safe ways the brief
allowed. Everything else is left for a person.

Changed automatically (41 findings, each now carries an `auditNote` saying what changed and that
three models agreed):

- Strength lowered one step (for example strong to some, some to weak): 21 findings. All three
  models called the strength too high.
- Overreaching wording softened, with every number kept: 20 findings. All three models called the
  claim an overreach. The exact word swaps are in `research/audit/claim_edits.json`; each keeps the
  meaning and only takes the heat out of words like "proves", "equally", "never" or "the same".

Left for a person (221 findings, listed in `research/audit/for_person.json`):

- 93 findings that two of the three flagged, but not all three, so they did not meet the bar for an
  automatic change.
- 128 findings that only one model flagged.
- The internal errors are in this list, because we never change an internal error automatically.
  One is unanimous (`f-gibson2013-2`, whose strength was also lowered); the other
  (`f-harris2016-7`) was flagged by two models.

The full reconciliation, with every flagged finding and the three models' verdicts, is in
`research/audit/flags.json`.

## The graph still checks out

After the changes, the graph was rebuilt and its checker passed:

- Rebuilt with `build_graph.py` (the builder now copies a finding's `auditNote` into the graph).
- `check_graph.py` reports 1674 boxes, 8542 links, 787 findings, 25 topics, and no problems.

The viewer change: each changed finding now has an `auditNote` in `research/graph.json`. The 3D
viewer does not show that field yet. Surfacing it (a short "audited" note on the finding) is left
for a person to approve, so the viewer was not touched.

## How to repeat the audit

From the repository root:

```
python research/audit/extract.py
python research/audit/run_model.py claude-opus-5-5 opus55 10
python research/audit/run_model.py claude-fable-5 fable5 10
python research/audit/run_model.py claude-fable-5-2 fable52 10
python research/audit/reconcile.py
python research/audit/apply.py --dry      # check what would change
python research/audit/apply.py            # write the changes into research/pilot/*.json
python research/tools/build_graph.py research/pilot - research/checks/checks-all.json research/graph.json
python research/tools/check_graph.py research/graph.json
```

Each `run_model.py` call skips any batch already saved, so a run that stops can be started again and
will carry on. The model ids above are the exact ones this run used.

## What this audit is not

- The auditors are AI models, like the writers and the first checkers. Three models agreeing is not
  a person's check.
- The models judged from our stored evidence, not from the source papers. They can catch a claim
  that does not match its own stored numbers; they cannot catch something the original reading left
  out of the stored evidence.
- No person has checked this audit yet. A person should look at the 221 findings in
  `for_person.json`, and at a sample of the 535 that passed, before this audit is called done.
