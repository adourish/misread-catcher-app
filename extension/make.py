r"""Puts the word finder and its word list into extension/lib/, so the folder can be loaded into Chrome or Edge.

    python extension/make.py                    (from this repository's src/)
    python extension/make.py --ref v1           (from a tag or branch, without checking it out; v1 is the frozen finder)
    python extension/make.py --from <another copy>

The finder (src/word-finder.js) is copied as it is, never changed. The list of words that turn a sentence round
(src/turn-words.txt, "unsafe safe" on each line) is wrapped as lib/turn-words.js, so the page part can read it
without asking the browser for a file. lib/ is made again each time and is not kept in git.
"""
import argparse, json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--from", dest="src", default=os.path.dirname(HERE), help="the folder that has src/")
    ap.add_argument("--ref", help="take the files from this git branch or commit instead of a folder")
    a = ap.parse_args()

    def get(path):
        if a.ref:
            r = subprocess.run(["git", "-C", os.path.dirname(HERE), "show", a.ref + ":" + path], capture_output=True)
            if r.returncode:
                sys.exit("Not found in %s: %s" % (a.ref, path))
            return r.stdout
        p = os.path.join(a.src, *path.split("/"))
        if not os.path.isfile(p):
            sys.exit("Not found: %s\nGive the folder with --from, or a branch with --ref." % p)
        return open(p, "rb").read()

    finder, words = get("src/word-finder.js"), get("src/turn-words.txt").decode("utf-8")
    lib = os.path.join(HERE, "lib")
    shutil.rmtree(lib, ignore_errors=True)
    os.makedirs(lib)
    open(os.path.join(lib, "word-finder.js"), "wb").write(finder)
    with open(os.path.join(lib, "turn-words.js"), "w", encoding="utf-8") as f:
        f.write("/* Made by make.py from src/turn-words.txt. */\nself.MC_TURN_WORDS = %s;\n" % json.dumps(words))
    # The letter-swap words are an extra beside the finder and newer than v1, so they always come from this folder.
    src = os.path.join(os.path.dirname(HERE), "src")
    shutil.copy(os.path.join(src, "swap-finder.js"), os.path.join(lib, "swap-finder.js"))
    with open(os.path.join(src, "swap-words.txt"), encoding="utf-8") as g, open(os.path.join(lib, "swap-words.js"), "w", encoding="utf-8") as f:
        f.write("/* Made by make.py from src/swap-words.txt. */\nself.MC_SWAP_WORDS = %s;\n" % json.dumps(g.read()))
    shutil.copy(os.path.join(src, "keywords.js"), os.path.join(lib, "keywords.js"))   # what to do, when, how much, who
    shutil.copy(os.path.join(src, "rules-2.js"), os.path.join(lib, "rules-2.js"))   # better rules for what to do
    shutil.copy(os.path.join(src, "usual-marks.js"), os.path.join(lib, "usual-marks.js"))
    shutil.copy(os.path.join(src, "asks.js"), os.path.join(lib, "asks.js"))       # more ways of asking, and more limits
    shutil.copy(os.path.join(src, "chunks.js"), os.path.join(lib, "chunks.js"))   # where to break up a long paragraph
    shutil.copy(os.path.join(src, "good-reason.js"), os.path.join(lib, "good-reason.js"))   # which finds have a good reason to be marked
    shutil.copy(os.path.join(src, "gaps.js"), os.path.join(lib, "gaps.js"))       # and how to show it without changing the page
    shutil.copy(os.path.join(src, "calm-read.js"), os.path.join(lib, "calm-read.js"))   # one message, word for word, for the calm view
    # The reader's own pairs and the opposites they can turn on (src/my-pairs.js, src/look-finder.js); off at first
    shutil.copy(os.path.join(src, "my-pairs.js"), os.path.join(lib, "my-pairs.js"))
    shutil.copy(os.path.join(src, "look-finder.js"), os.path.join(lib, "look-finder.js"))
    with open(os.path.join(src, "opposite-words.txt"), encoding="utf-8") as g, open(os.path.join(lib, "opposite-words.js"), "w", encoding="utf-8") as f:
        f.write("/* Made by make.py from src/opposite-words.txt. */\nself.MC_OPPOSITE_WORDS = %s;\n" % json.dumps(g.read()))
    print("%d words on the list." % len([l for l in words.splitlines() if " " in l]))
    print("Ready: load the folder %s in chrome://extensions or edge://extensions (Developer mode, Load unpacked)." % HERE)


if __name__ == "__main__":
    main()
