"""Count the bold, long paragraphs and long sentences in a Markdown text, and check that no word changed.

    python check.py answer.md
    python check.py new.md --original old.md
    some-command | python check.py -

For languages that put spaces between words. Standard library only. Sends nothing. The limits are this project's choices, not research results.
Ends with 0 when there is nothing to look at, 1 when there is, 2 when it can't read the file.
"""
import argparse
import difflib
import re
import sys

BOLD_SHARE, BOLD_WORDS, PARA_WORDS, SENT_WORDS, HEAD_FROM, LIST_RUN = 5, 12, 60, 30, 300, 7
WORD = re.compile(r"[^\W_]+(?:[-'’.,:/][^\W_]+)*")
BOLD = re.compile(r"\*\*(?=\S)(.+?)(?<=\S)\*\*|(?<!\w)__(?=\S)(.+?)(?<=\S)__(?!\w)", re.S)
LINK = re.compile(r"!?\[([^\]]*)\]\(([^)]*)\)")
ITEM = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+")
HEAD = re.compile(r"^\s{0,3}#{1,6}\s+")


def words(s):
    return WORD.findall(s)


def no_code(s):
    """Take out code, and write HTML bold the Markdown way."""
    s = re.sub(r"^[ \t]*(`{3,}|~{3,}).*?^[ \t]*\1[^\n]*$", "", s, flags=re.S | re.M)
    s = re.sub(r"(`+)(?!`)(.+?)(?<!`)\1(?!`)", lambda m: " ".join("code" for _ in m[2].split()), s, flags=re.S)
    return re.sub(r"</?(?:b|strong)\b[^>]*>", "**", s, flags=re.I)


def unmark(s):
    s = BOLD.sub(lambda m: m[1] or m[2], s)
    return re.sub(r"(?<![\w*])[*_](?=[^\s*_])(.+?)(?<=[^\s*_])[*_](?![\w*])", r"\1", s, flags=re.S)


def plain(s):
    """The words a reader sees: no Markdown signs, link addresses or list signs."""
    s = LINK.sub(r"\1", s)
    s = "\n".join(ITEM.sub("", HEAD.sub("", re.sub(r"^\s*>\s?", "", x))) for x in s.split("\n"))
    return unmark(s).replace("|", " ")


def blocks(s):
    """Paragraphs, list items and headings, each as (kind, text)."""
    out = []
    for part in re.split(r"\n\s*\n", s):
        cur = None
        for line in part.split("\n"):
            if not line.strip() or re.fullmatch(r"\s*([-*_]\s*){3,}", line):
                cur = None
                continue
            kind = "table row" if line.lstrip().startswith("|") else "heading" if HEAD.match(line) else "item" if ITEM.match(line) else None
            if kind or cur is None:
                cur = [kind or "paragraph", line]
                out.append(cur)
                if kind in ("heading", "table row"):
                    cur = None
            else:
                cur[1] += "\n" + line
    return [tuple(b) for b in out]


def short(s, n=70):
    s = " ".join(plain(s).split())
    return s if len(s) <= n else s[:n - 3] + "..."


def look(text, own=True):
    """own: False when the words are someone else's, so only the spacing and bold can change."""
    text = no_code(text.replace("\r\n", "\n"))
    bl = blocks(text)
    body = [b for b in bl if b[0] != "heading"]
    total = sum(len(words(plain(t))) for _, t in body)
    marks, notes = [], []
    for kind, t in body:
        found = list(BOLD.finditer(t))
        marks += [m[1] or m[2] for m in found]
        if len(found) > 1:
            notes.append(f"{len(found)} bold parts in one {kind}: {short(t)}")
        for m in found:
            if len(words(plain(m[0]))) > BOLD_WORDS:
                notes.append(f"{len(words(plain(m[0])))} words in one bold part: {short(m[0])}")
            before, after = t[m.start() - 1:m.start()], t[m.end():m.end() + 1]
            if before.isalnum() or after.isalnum():
                notes.append(f"Only part of a word is bold: {short(t[max(0, m.start() - 15):m.end() + 15])}")
        if kind == "table row":
            continue
        n = len(words(plain(t)))
        if n > PARA_WORDS:
            notes.append(f"Long {kind}, {n} words: {short(t)}")
        for s in re.split(r"(?<=[.!?])\s+", plain(t)):
            if own and len(words(s)) > SENT_WORDS:
                notes.append(f"Long sentence, {len(words(s))} words: {short(s)}")
    bold = sum(len(words(plain(m))) for m in marks)
    share = 100 * bold / total if total else 0
    if share > BOLD_SHARE and len(marks) > 1:
        notes.insert(0, f"A lot of bold: {share:.0f} in 100 words. Our limit is {BOLD_SHARE}.")
    starts = sum(1 for k, t in body if k == "item" and BOLD.match(ITEM.sub("", t)))
    if starts > 2:
        notes.append(f"{starts} list items start with bold. Keep only the ones the reader must not miss.")
    run = most = 0
    for kind, _ in bl:
        run = run + 1 if kind == "item" else 0
        most = max(most, run)
    if most > LIST_RUN:
        notes.append(f"A list of {most} items in a row. Could it be split, or be sentences?")
    if own and total > HEAD_FROM and not any(k == "heading" for k, _ in bl):
        notes.append(f"{total} words and no headings.")
    return total, bold, share, [short(m) for m in marks], notes


def as_read(s):
    """Every word with its punctuation and signs, for comparing. Numbers in a list stay; "-" and "*" list signs go."""
    s = LINK.sub(r"\1 <\2>", s.replace("\r\n", "\n"))
    s = re.sub(r"</?(?:b|strong)\b[^>]*>", "", s, flags=re.I)
    s = "\n".join(re.sub(r"^\s*[-*+]\s+", "", HEAD.sub("", x)) for x in s.split("\n"))
    s = unmark(s).replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    return s.split()


def changed(old, new):
    """Words, numbers, signs, punctuation or links taken out or put in. Spacing, bold, italics and the shape of quote marks don't count."""
    a, b = as_read(old), as_read(new)
    return [(" ".join(a[i:j]), " ".join(b[k:m]))
            for op, i, j, k, m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op != "equal"]


def read(path):
    if path == "-":
        return sys.stdin.buffer.read().decode("utf-8-sig")
    with open(path, encoding="utf-8-sig") as f:
        return f.read()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file", help="a Markdown or text file, or - to read what is piped in")
    ap.add_argument("--original", help="the text before you laid it out: list every word that changed")
    a = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        new, old = read(a.file), read(a.original) if a.original else None
    except (OSError, UnicodeDecodeError) as e:
        print(f"Can't read it: {e}", file=sys.stderr)
        return 2
    total, bold, share, marks, notes = look(new, old is None)
    print(f"{total} words, {bold} of them bold ({share:.0f} in 100).")
    if marks:
        print("\nThe bold words alone. Is each one something the reader must not miss?")
        for m in marks:
            print(f"  - {m}")
    print("\nWorth a look:" if notes else "\nNothing else to look at.")
    for n in notes:
        print(f"  - {n}")
    diff = changed(old, new) if old is not None else []
    if old is not None:
        print("\nWords that changed:" if diff else "\nNo word changed.")
        for x, y in diff:
            print(f"  - {'taken out: ' + x if x else ''}{' | ' if x and y else ''}{'put in: ' + y if y else ''}")
    return 1 if notes or diff else 0


if __name__ == "__main__":
    sys.exit(main())
