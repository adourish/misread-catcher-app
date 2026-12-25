"""Build the condensed audit input from the per-paper pilot files.

Reads every research/pilot/<key>.json and writes research/audit/findings.json: one small
record per finding, holding only what an outsider needs to judge the claim from the stored
evidence alone (no page links, no measures lists). This makes the audit repeatable: the same
input file goes to all three models.

Each record: id, label, text, numbers, n, who, design, limits, strength.
id = f-<paper key>-<n_in_paper>, the same id build_graph.py gives the finding.

Usage: python research/audit/extract.py
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PILOT = os.path.normpath(os.path.join(HERE, "..", "pilot"))
OUT = os.path.join(HERE, "findings.json")

FIELDS = ["label", "text", "numbers", "n", "who", "design", "limits", "strength"]


def main():
    out = []
    for name in sorted(os.listdir(PILOT)):
        if not name.endswith(".json"):
            continue
        d = json.load(open(os.path.join(PILOT, name), encoding="utf-8"))
        key = d["paper"]["key"]
        for f in d["findings"]:
            rec = {"id": f"f-{key}-{f['n_in_paper']}"}
            for k in FIELDS:
                rec[k] = f.get(k)
            out.append(rec)
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(out)} findings written to {OUT}")


if __name__ == "__main__":
    main()
