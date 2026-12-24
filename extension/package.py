"""Makes the store zip of Misread Catcher: misread-catcher-<version>.zip, for the Chrome and Edge stores.

    python extension/package.py                  makes it in extension/dist/ (not kept in git)
    python extension/package.py --out <folder>   makes it there
    python extension/package.py --unpacked <folder>   also leaves the files unzipped there, for tools/check_extension.py

It never uploads anything: the maker does that (store/PUBLISH.md).

1. Makes lib/ again from the frozen finder (make.py --ref v1), so the zip never holds an old word list.
2. Copies a fixed list of files and nothing else: no store/ folder, no README, no make.py, no pdf/get-pdfjs.py.
   Every licence file under pdf/pdfjs/ comes with it, plus the program's licence and the word list's licence.
3. Checks that every file the manifest and the pages load is in the zip, that the name, version and icons are
   right, that nothing says "test build", and that no file outside the list slipped in. If any check fails, no zip
   is made.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

FILES = ["manifest.json", "background.js", "content.js", "levels.js", "marks.css", "popup.html", "popup.js",
         "styleguide.css", "lib/word-finder.js", "lib/turn-words.js", "lib/swap-finder.js", "lib/swap-words.js", "lib/keywords.js", "lib/rules-2.js", "lib/usual-marks.js", "lib/asks.js", "lib/chunks.js", "lib/good-reason.js", "lib/gaps.js", "lib/calm-read.js", "calm-themes.js", "calm.js",
         "lib/my-pairs.js", "lib/look-finder.js", "lib/opposite-words.js", "feedback.html", "feedback.js", "form.js",
         "icons/icon-16.png", "icons/icon-32.png", "icons/icon-48.png", "icons/icon-128.png",
         "pdf/reader.html", "pdf/reader.css", "pdf/reader.js", "pdf/lines.js"]
FOLDERS = ["pdf/pdfjs", "fonts"]             # copied whole: Mozilla's PDF.js, exactly as it came, with its licences; and the typefaces, with theirs
FROM_ROOT = {"LICENSE": "LICENSE.txt", "TABLES-LICENCE.md": "WORD-LIST-LICENCE.md"}
LEFT_OUT = re.compile(r"(^|/)(store|dist)/|README|make\.py|package\.py|get-pdfjs\.py|\.gitignore|\.map$")


def problems_in(folder):
    found = []
    man = json.load(open(os.path.join(folder, "manifest.json"), encoding="utf-8"))
    if man.get("name") != "Misread Catcher":
        found.append("the name is %r, not 'Misread Catcher'" % man.get("name"))
    if not re.fullmatch(r"\d+\.\d+\.\d+", man.get("version", "")):
        found.append("the version %r is not like 1.0.0" % man.get("version"))
    if man.get("permissions") != ["storage", "contextMenus"] or man.get("host_permissions") or man.get("optional_permissions"):
        found.append("permissions changed: %r (store/STORE.md and store/PUBLISH.md must change with them)" % man.get("permissions"))
    wanted = list((man.get("icons") or {}).values()) + list((man.get("action", {}).get("default_icon") or {}).values())
    if set((man.get("icons") or {})) < {"16", "32", "48", "128"}:
        found.append("the manifest needs icons at 16, 32, 48 and 128")
    wanted += [man["background"]["service_worker"], man["action"]["default_popup"]]
    for cs in man.get("content_scripts", []):
        wanted += cs.get("js", []) + cs.get("css", [])
    for page in ["popup.html", "pdf/reader.html"]:
        text = open(os.path.join(folder, page), encoding="utf-8").read()
        for ref in re.findall(r'(?:src|href)="([^"#:]+)"', text):
            wanted.append(os.path.normpath(os.path.join(os.path.dirname(page), ref)).replace("\\", "/"))
    for f in wanted:
        if not os.path.isfile(os.path.join(folder, f)):
            found.append("missing: " + f)
    for base, _, names in os.walk(folder):
        for n in names:
            rel = os.path.relpath(os.path.join(base, n), folder).replace("\\", "/")
            if LEFT_OUT.search(rel):
                found.append("should not be in the zip: " + rel)
            if rel.endswith((".js", ".html", ".json", ".css")) and not rel.startswith("pdf/pdfjs/"):
                if re.search(r"test build", open(os.path.join(base, n), encoding="utf-8").read(), re.I):
                    found.append('"test build" in ' + rel)
    if not any(n.startswith("LICENSE") for n in os.listdir(os.path.join(folder, "pdf/pdfjs"))):
        found.append("PDF.js's LICENSE is missing")
    return man, found


def main():
    p = argparse.ArgumentParser(description="Make the store zip of Misread Catcher.")
    p.add_argument("--out", default=os.path.join(HERE, "dist"))
    p.add_argument("--unpacked", help="also leave the unzipped files in this (new or empty) folder")
    a = p.parse_args()
    r = subprocess.run([sys.executable, os.path.join(HERE, "make.py"), "--ref", "v1"], capture_output=True, text=True)
    if r.returncode:
        sys.exit("package: make.py failed:\n" + r.stdout + r.stderr)
    work = tempfile.mkdtemp(prefix="misread-catcher-")
    try:
        for f in FILES:
            src = os.path.join(HERE, f)
            if not os.path.isfile(src):
                sys.exit("package: missing " + f)
            os.makedirs(os.path.dirname(os.path.join(work, f)) or work, exist_ok=True)
            shutil.copyfile(src, os.path.join(work, f))
        for d in FOLDERS:
            shutil.copytree(os.path.join(HERE, d), os.path.join(work, d))
        for src, dst in FROM_ROOT.items():
            shutil.copyfile(os.path.join(ROOT, src), os.path.join(work, dst))
        man, found = problems_in(work)
        if found:
            sys.exit("package: problems found, no zip made:\n  " + "\n  ".join(found))
        os.makedirs(a.out, exist_ok=True)
        zpath = os.path.join(a.out, "misread-catcher-%s.zip" % man["version"])
        with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
            for base, _, names in os.walk(work):
                for n in sorted(names):
                    full = os.path.join(base, n)
                    z.write(full, os.path.relpath(full, work).replace("\\", "/"))
        if a.unpacked:
            if os.path.exists(a.unpacked) and os.listdir(a.unpacked):
                sys.exit("package: " + a.unpacked + " is not empty")
            shutil.copytree(work, a.unpacked, dirs_exist_ok=True)
        count = sum(len(n) for _, _, n in os.walk(work))
        print("Made %s: %d files, %.1f MB zipped." % (zpath, count, os.path.getsize(zpath) / 1e6))
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
