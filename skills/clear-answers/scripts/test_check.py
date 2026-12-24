"""Tests for check.py: python test_check.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check import changed, look

SAME = [
    ("Do not go.", "**Do not** go."), ("Do not go.", "Do\r\nnot   go."), ("Don't go.", "Don’t go."),
    ("Do not go.", "<b>Do not</b> go."), ("a *b* c", "a b c"), ("one\ntwo", "- one\n- two"), ("Go\n\nnow", "## Go\nnow"),
    ("2 * 3 * 4", "2 * 3 * 4"), ("my__init__file", "my__init__file"), ("", ""),
]
DIFFERENT = [
    ("Do not go.", "Do go."), ("5 mg", ".5 mg"), ("5 3 = 8", "5 + 3 = 8"), ("15. eggs", "12. eggs"),
    ("[the shop](https://good.org)", "[the shop](https://bad.org)"), ("No, reset is needed.", "No reset is needed."),
    ("की", "कि"), ("Do not go", "~~Do~~ not go"), ("$18", "$180"), ("$40", "40"), ("-5", "5"), ("May 5", "may 5"),
]
# text, how many words are bold, a word that must be in the warnings ("" = there must be no warning)
BOLD = [
    ("Please **do not** go there now or later.", 2, ""), ("<b>Do not</b> go.", 2, ""), ("| **a** | b |\n|---|---|", 1, ""),
    ("see my__init__file here", 0, ""), ("````\n```\n**x**\n```\n````", 0, ""), ("`**kwargs` or **not**", 1, ""),
    ("**Rea**ding", 1, "part of a word"), ("**" + "word " * 17 + "word**", 18, "one bold part"), ("**a** and **b** here", 2, "2 bold parts"),
    ("**over\ntwo lines** here", 3, ""), ("", 0, ""),
]
bad = 0
for old, new in SAME:
    if changed(old, new):
        bad += 1
        print("should be the same:", ascii((old, new, changed(old, new))))
for old, new in DIFFERENT:
    if not changed(old, new):
        bad += 1
        print("should be different:", ascii((old, new)))
for text, n, want in BOLD:
    _, bold, _, _, notes = look(text)
    if bold != n or (not any(want in x for x in notes) if want else bool(notes)):
        bad += 1
        print("bold:", ascii(text[:50]), bold, notes)
print(f"{len(SAME) + len(DIFFERENT) + len(BOLD) - bad} passed, {bad} failed")
sys.exit(1 if bad else 0)
