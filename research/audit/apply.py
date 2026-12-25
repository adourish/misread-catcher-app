"""Apply the audit fixes the three models agreed on, to the pilot files.

Only unanimous changes (all three models) are applied:
  - strength too high: lower it one step (strong -> some -> weak -> none) and add an auditNote.
  - claim overreach: soften only the overreaching words, keeping every number, from a hand-written
    list in claim_edits.json ({id: {"find": "...", "replace": "...", "note": "..."}}), and add an
    auditNote. A unanimous overreach with no entry in claim_edits.json is listed, not changed.

Everything else (one- or two-model flags, any "wrong" claim, any "misleading" error) is left for a
person; see for_person.json from reconcile.py.

Idempotent: a finding that already has an auditNote is left alone, so re-running changes nothing.

Usage:
  python research/audit/apply.py --dry   # show what would change
  python research/audit/apply.py         # write the changes into research/pilot/*.json
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PILOT = os.path.normpath(os.path.join(HERE, "..", "pilot"))
STEP_DOWN = {"strong": "some", "some": "weak", "weak": "none", "none": "none"}


def load_pilot():
    files, index = {}, {}
    for name in sorted(os.listdir(PILOT)):
        if not name.endswith(".json"):
            continue
        key = name[:-5]
        d = json.load(open(os.path.join(PILOT, name), encoding="utf-8"))
        files[key] = d
        for f in d["findings"]:
            index[f"f-{d['paper']['key']}-{f['n_in_paper']}"] = (key, f)
    return files, index


def main(dry):
    flags = json.load(open(os.path.join(HERE, "flags.json"), encoding="utf-8"))
    edits_path = os.path.join(HERE, "claim_edits.json")
    claim_edits = json.load(open(edits_path, encoding="utf-8")) if os.path.exists(edits_path) else {}
    files, index = load_pilot()

    changed_files = set()
    did_strength, did_claim, skipped, need_edit = [], [], [], []

    for rec in flags:
        fid = rec["id"]
        un = set(rec["unanimous"])
        if fid not in index:
            continue
        key, f = index[fid]
        if "strength_too_high" not in un and "claim_overreach" not in un:
            continue
        if f.get("auditNote"):
            skipped.append(fid)       # already audited; leave it
            continue

        notes = []
        if "strength_too_high" in un:
            old = f["strength"]; new = STEP_DOWN[old]
            if new != old:
                f["strength"] = new
                notes.append(f"strength lowered from {old} to {new}")
            else:
                notes.append(f"strength kept at {old} (already lowest)")
            did_strength.append((fid, old, f["strength"]))

        if "claim_overreach" in un:
            ed = claim_edits.get(fid)
            if not ed:
                need_edit.append(fid)
            else:
                if ed["find"] not in f["text"]:
                    print(f"WARN {fid}: claim_edits 'find' text not present; skipping wording change")
                    need_edit.append(fid)
                else:
                    f["text"] = f["text"].replace(ed["find"], ed["replace"])
                    notes.append("overreaching wording softened" + (f": {ed['note']}" if ed.get("note") else ""))
                    did_claim.append(fid)

        if notes:
            f["auditNote"] = "Cross-model audit (three AI models agreed): " + "; ".join(notes) + ". No person has checked this change."
            changed_files.add(key)

    print(f"strength lowered: {len(did_strength)}")
    for fid, o, n in did_strength:
        print(f"  {fid}: {o} -> {n}")
    print(f"claim wording softened: {len(did_claim)}")
    for fid in did_claim:
        print(f"  {fid}")
    if need_edit:
        print(f"unanimous overreach still needing a wording entry in claim_edits.json: {len(need_edit)}")
        for fid in need_edit:
            print(f"  {fid}")
    if skipped:
        print(f"already had an auditNote, left alone: {len(skipped)}")

    if dry:
        print("\n(dry run: nothing written)")
        return
    for key in sorted(changed_files):
        path = os.path.join(PILOT, key + ".json")
        json.dump(files[key], open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"\nwrote {len(changed_files)} pilot files")


if __name__ == "__main__":
    main("--dry" in sys.argv)
