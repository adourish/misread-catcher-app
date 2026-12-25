"""Join the three models' audit verdicts and flag the findings they agree have a problem.

Reads research/audit/raw/<short>-*.json for each of the three models, lines them up by finding
id, and decides:
  - a finding is FLAGGED when at least two of the three models agree on the same kind of problem;
  - a problem is UNANIMOUS when all three agree on it (these are the ones we may fix automatically).

The three kinds of problem:
  - claim: the claim overstates or reverses the numbers (a model's claim_vs_numbers is "overreach" or "wrong").
  - strength: the stored strength is too high (a model's strength_verdict is "too_high").
  - error: a detail inside the finding contradicts another part (a model's error is "misleading").

Writes:
  - research/audit/flags.json: every flagged finding, the three models' verdicts, the agreed problems,
    and which of those are unanimous.
  - research/audit/for_person.json: findings a person should look at by hand (a problem that was NOT
    unanimous, including anything only one model raised), so nothing is changed without three-way agreement.
  - prints the counts: passed by all three, flagged, the three kinds, and where the models disagreed most.

Usage: python research/audit/reconcile.py
"""
import json, os, glob, collections

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
FINDINGS = os.path.join(HERE, "findings.json")
MODELS = ["opus55", "fable5", "fable52"]       # short names, matching the raw file prefixes

CLAIM_BAD = {"overreach", "wrong"}


def load_model(short):
    out = {}
    for path in sorted(glob.glob(os.path.join(RAW, f"{short}-*.json"))):
        for x in json.load(open(path, encoding="utf-8")):
            if isinstance(x, dict) and x.get("id"):
                out[x["id"]] = x
    return out


def main():
    findings = json.load(open(FINDINGS, encoding="utf-8"))
    labels = {f["id"]: f["label"] for f in findings}
    by_model = {m: load_model(m) for m in MODELS}
    for m in MODELS:
        print(f"{m}: {len(by_model[m])} verdicts")

    flags, for_person = [], []
    passed_all = 0
    kinds = collections.Counter()            # flagged kinds (>=2 agree)
    unanimous_kinds = collections.Counter()  # all 3 agree
    disagree = collections.Counter()         # per dimension, findings where the three did not all match
    missing = []

    for f in findings:
        fid = f["id"]
        vs = [by_model[m].get(fid) for m in MODELS]
        if any(v is None for v in vs):
            missing.append(fid)
            continue
        claim = [v.get("claim_vs_numbers") for v in vs]
        strength = [v.get("strength_verdict") for v in vs]
        error = [v.get("error") for v in vs]

        # disagreement: for each dimension, did the three give the same value?
        if len(set(claim)) > 1:
            disagree["claim_vs_numbers"] += 1
        if len(set(strength)) > 1:
            disagree["strength_verdict"] += 1
        if len(set(error)) > 1:
            disagree["error"] += 1

        n_claim = sum(1 for c in claim if c in CLAIM_BAD)
        n_overreach_only = sum(1 for c in claim if c == "overreach")
        n_wrong = sum(1 for c in claim if c == "wrong")
        n_strength = sum(1 for s in strength if s == "too_high")
        n_error = sum(1 for e in error if e == "misleading")

        agreed, unanimous = [], []
        if n_claim >= 2:
            agreed.append("claim")
            kinds["claim"] += 1
            if n_claim == 3:
                unanimous_kinds["claim"] += 1
                # unanimous claim problem: only auto-soften when all three call it overreach (not wrong)
                if n_overreach_only == 3:
                    unanimous.append("claim_overreach")
                else:
                    unanimous.append("claim_problem")   # at least one "wrong": needs a person
        if n_strength >= 2:
            agreed.append("strength")
            kinds["strength"] += 1
            if n_strength == 3:
                unanimous_kinds["strength"] += 1
                unanimous.append("strength_too_high")
        if n_error >= 2:
            agreed.append("error")
            kinds["error"] += 1
            if n_error == 3:
                unanimous_kinds["error"] += 1
                unanimous.append("error_misleading")

        clean = all(c == "ok" for c in claim) and all(s != "too_high" for s in strength) and all(e != "misleading" for e in error)
        if clean:
            passed_all += 1

        rec = {"id": fid, "label": labels.get(fid, ""),
               "verdicts": {m: by_model[m].get(fid) for m in MODELS},
               "agreed": agreed, "unanimous": unanimous,
               "counts": {"claim_bad": n_claim, "claim_wrong": n_wrong,
                          "strength_too_high": n_strength, "error_misleading": n_error}}
        if agreed:
            flags.append(rec)

        # A person should look at the finding when it has any raised problem that we will NOT fix
        # automatically. We auto-fix only unanimous overreach (all three "overreach", no "wrong") and
        # unanimous "too_high" strength. Errors are never auto-fixed; a "wrong" claim is never auto-fixed.
        raised = n_claim >= 1 or n_strength >= 1 or n_error >= 1
        all_auto = True
        if n_claim >= 1 and n_overreach_only != 3:
            all_auto = False
        if n_strength >= 1 and n_strength != 3:
            all_auto = False
        if n_error >= 1:
            all_auto = False
        if raised and not all_auto:
            for_person.append(rec)

    flags.sort(key=lambda r: (-len(r["unanimous"]), -len(r["agreed"]), r["id"]))
    json.dump(flags, open(os.path.join(HERE, "flags.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(for_person, open(os.path.join(HERE, "for_person.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    total = len(findings) - len(missing)
    print(f"\nTotal findings judged by all three: {total}" + (f" ({len(missing)} missing a verdict)" if missing else ""))
    print(f"Passed clean by all three: {passed_all}")
    print(f"Flagged (>=2 models agree on a problem): {len(flags)}")
    print(f"  kinds (>=2 agree): claim {kinds['claim']}, strength too high {kinds['strength']}, error misleading {kinds['error']}")
    print(f"  unanimous (all 3): claim {unanimous_kinds['claim']}, strength too high {unanimous_kinds['strength']}, error misleading {unanimous_kinds['error']}")
    print(f"  for a person (not unanimously auto-applied): {len(for_person)}")
    print(f"Disagreement (three did not all match) by dimension: "
          f"claim {disagree['claim_vs_numbers']}, strength {disagree['strength_verdict']}, error {disagree['error']}")
    if missing:
        print(f"Missing ids: {missing[:10]}{'...' if len(missing) > 10 else ''}")


if __name__ == "__main__":
    main()
