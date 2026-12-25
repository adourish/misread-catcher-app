"""Run one model's audit over all findings, in batches of papers.

For each batch it sends the findings (compact JSON) to the Claude CLI in headless mode and
saves the model's strict-JSON answer under research/audit/raw/<short>-<batch>.json. It skips a
batch whose raw file is already there and valid, so the run can stop and start again.

Each model judges every finding FROM THE STORED EVIDENCE ONLY (text, numbers, n, who, design,
limits, strength): the same evidence an outsider has in findings.json. The models do not see
the source papers.

Usage: python research/audit/run_model.py <model id> <short name> [papers_per_batch]
  e.g. python research/audit/run_model.py claude-opus-5-5 opus55 10
"""
import json, os, re, shutil, subprocess, sys

CLAUDE = shutil.which("claude") or shutil.which("claude.cmd") or "claude"

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
FINDINGS = os.path.join(HERE, "findings.json")

PROMPT_HEAD = """You are auditing short research findings. Each finding is a claim we wrote in our own words about a study, with the study's exact numbers and a few facts about the study. Judge each finding USING ONLY the evidence given in that finding (text, numbers, n, who, design, limits, strength). Do NOT use any outside knowledge of the paper. You are checking whether the claim we wrote matches the evidence we stored next to it.

For each finding give three judgements:
1. claim_vs_numbers: does the "text" overstate, mis-state or reverse the "numbers"?
   - "ok": the text matches the numbers, with a fair hedge.
   - "overreach": the text is too strong for the numbers (words like "mostly", "proves", "shows", "clearly", or a missing hedge), but points the right way.
   - "wrong": the text states the wrong direction, the wrong group, or a figure that contradicts the numbers.
2. strength_verdict: given n, design and limits, is the stored "strength" (none|weak|some|strong) too high, about right, or too low?
   - "too_high", "ok", or "too_low".
3. error: any figure or detail INSIDE the finding that contradicts another part of the same finding.
   - "none", "minor" (a small slip that does not change the meaning), or "misleading" (a contradiction a reader could be misled by).

Return ONLY a JSON array, one object per finding, in the same order, no prose, no markdown fences:
[{"id":"...","claim_vs_numbers":"ok|overreach|wrong","strength_verdict":"too_high|ok|too_low","error":"none|minor|misleading","note":"<=25 words","suggest":"<=20 words or empty"}]
"note" says briefly why. "suggest" is a short fix (e.g. a softer word, a lower strength) or empty if ok.

The findings:
"""


def batches(papers_per_batch):
    data = json.load(open(FINDINGS, encoding="utf-8"))
    order, seen = [], set()
    for rec in data:
        key = rec["id"][2:].rsplit("-", 1)[0]
        if key not in seen:
            seen.add(key); order.append(key)
    groups = [order[i:i + papers_per_batch] for i in range(0, len(order), papers_per_batch)]
    out = []
    for g in groups:
        gset = set(g)
        out.append([r for r in data if r["id"][2:].rsplit("-", 1)[0] in gset])
    return out


def parse_array(text):
    t = text.strip()
    t = re.sub(r"^```(?:json)?\s*", "", t)
    t = re.sub(r"\s*```$", "", t)
    i, j = t.find("["), t.rfind("]")
    if i == -1 or j == -1:
        return None
    try:
        return json.loads(t[i:j + 1])
    except Exception:
        return None


def call_model(model, prompt):
    p = subprocess.run([CLAUDE, "-p", "--model", model, "--output-format", "json"],
                       input=prompt, capture_output=True, text=True, encoding="utf-8", timeout=900)
    if p.returncode != 0:
        raise RuntimeError(f"CLI exit {p.returncode}: {p.stderr[:300]}")
    out = json.loads(p.stdout)
    if out.get("is_error"):
        raise RuntimeError(f"model error: {out.get('result','')[:300]}")
    return out.get("result", "")


def main(model, short, ppb=10):
    ppb = int(ppb)
    os.makedirs(RAW, exist_ok=True)
    bs = batches(ppb)
    print(f"{model} ({short}): {len(bs)} batches of up to {ppb} papers")
    for n, batch in enumerate(bs, 1):
        path = os.path.join(RAW, f"{short}-{n}.json")
        want = {r["id"] for r in batch}
        if os.path.exists(path):
            try:
                have = {x["id"] for x in json.load(open(path, encoding="utf-8"))}
                if want <= have:
                    print(f"  batch {n}: already done ({len(have)})"); continue
            except Exception:
                pass
        prompt = PROMPT_HEAD + json.dumps(batch, ensure_ascii=False)
        ok = None
        for attempt in (1, 2, 3):
            try:
                arr = parse_array(call_model(model, prompt))
            except Exception as e:
                print(f"  batch {n} attempt {attempt}: {e}"); continue
            if arr is None:
                print(f"  batch {n} attempt {attempt}: could not parse JSON array"); continue
            have = {x.get("id") for x in arr if isinstance(x, dict)}
            missing = want - have
            if missing:
                print(f"  batch {n} attempt {attempt}: missing {len(missing)} ids");
                if attempt < 3:
                    continue
            ok = [x for x in arr if isinstance(x, dict) and x.get("id") in want]
            break
        if ok is None:
            print(f"  batch {n}: FAILED after retries"); sys.exit(2)
        json.dump(ok, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"  batch {n}: saved {len(ok)}/{len(want)} -> {os.path.basename(path)}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
