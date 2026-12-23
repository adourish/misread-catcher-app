r"""Puts the word finder, its word list, the settings list and the style guide into word/lib/, so the side panel can run.

    python word/make.py --ref v1        (the frozen version 1 of the finder, from git, without checking it out)
    python word/make.py                 (from this repository's src/)

The finder (src/word-finder.js) is copied as it is, never changed. The word list (src/turn-words.txt) is wrapped as
lib/turn-words.js, as for the browser extension. The settings list and the style guide are copied from extension/, so
the extension and the Word panel always offer the same two settings. lib/ is made again each time and not kept in git.
"""
import argparse, json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--ref", help="take the finder and word list from this git tag, branch or commit")
    a = ap.parse_args()

    def get(path):
        if a.ref:
            r = subprocess.run(["git", "-C", ROOT, "show", a.ref + ":" + path], capture_output=True)
            if r.returncode:
                sys.exit("Not found in %s: %s" % (a.ref, path))
            return r.stdout
        return open(os.path.join(ROOT, *path.split("/")), "rb").read()

    lib = os.path.join(HERE, "lib")
    shutil.rmtree(lib, ignore_errors=True)
    os.makedirs(lib)
    open(os.path.join(lib, "word-finder.js"), "wb").write(get("src/word-finder.js"))
    words = get("src/turn-words.txt").decode("utf-8")
    with open(os.path.join(lib, "turn-words.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write("/* Made by word/make.py from src/turn-words.txt. */\nself.MC_TURN_WORDS = %s;\n" % json.dumps(words))
    # The letter-swap words are an extra beside the finder and newer than v1, so they always come from this folder.
    shutil.copy(os.path.join(ROOT, "src", "swap-finder.js"), os.path.join(lib, "swap-finder.js"))
    with open(os.path.join(ROOT, "src", "swap-words.txt"), encoding="utf-8") as g, open(os.path.join(lib, "swap-words.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write("/* Made by word/make.py from src/swap-words.txt. */\nself.MC_SWAP_WORDS = %s;\n" % json.dumps(g.read()))
    for name in ("levels.js", "styleguide.css"):
        shutil.copy(os.path.join(ROOT, "extension", name), os.path.join(lib, name))
    print("%d words on the list; word/lib is ready." % len([l for l in words.splitlines() if " " in l]))


if __name__ == "__main__":
    main()
