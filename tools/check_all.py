r"""Runs every check of the Misread Catcher extension, in Chrome and Edge, and says plainly whether it is ready.

    python tools/check_all.py            the zip, the made-up pages and the PDFs, in Edge and Chrome
    python tools/check_all.py --sites    also real public web pages (needs the internet; no sign-in, no accounts)

1. Makes the store zip (extension/package.py), which checks the name, version, icons, licences and files.
2. Checks the unzipped zip on made-up web pages (tools/check_extension.py), in Edge and in Chrome.
3. Checks the PDF reader (tools/check_pdf.py), in Edge and in Chrome.
4. Checks the choice "Only with a good reason", where the extension starts (tools/check_reason.py), in Edge and in Chrome.
5. With --sites, checks real public pages (tools/check_sites.py), in both browsers.

Needs the Python packages playwright and reportlab, and Chrome and Edge installed. Stops with 1 if anything failed.
"""
import os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def run(name, args):
    print("\n=== %s ===" % name, flush=True)
    r = subprocess.run([sys.executable] + args, cwd=ROOT, env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    return name, r.returncode == 0


def main():
    work = tempfile.mkdtemp(prefix="misread-catcher-check-"); unpacked = os.path.join(work, "unpacked")
    results = [run("Make the store zip", ["extension/package.py", "--out", work, "--unpacked", unpacked])]
    if results[0][1]:
        for b in ("edge", "chrome"):
            results.append(run("Web pages in " + b.title(), ["tools/check_extension.py", b, unpacked]))
    for b in ("edge", "chrome"):
        results.append(run("PDFs in " + b.title(), ["tools/check_pdf.py"] + ([b] if b == "chrome" else [])))
    for b in ("edge", "chrome"):
        results.append(run("Only with a good reason in " + b.title(), ["tools/check_reason.py", b]))
    if "--sites" in sys.argv:
        for b in ("edge", "chrome"):
            results.append(run("Real web pages in " + b.title(), ["tools/check_sites.py", b, unpacked if results[0][1] else os.path.join(ROOT, "extension")]))
    print("\n=== Summary ===")
    for name, good in results:
        print(("passed  " if good else "FAILED  ") + name)
    bad = [n for n, g in results if not g]
    print("\nReady for the store." if not bad else "\nNot ready: %d part(s) failed." % len(bad))
    print("The zip is in", work, "(made fresh each run; the one to upload comes from python extension/package.py).")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
