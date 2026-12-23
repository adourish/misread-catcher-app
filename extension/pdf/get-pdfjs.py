r"""Puts Mozilla's PDF.js into extension/pdf/pdfjs/: one pinned version, checked against its published fingerprint.

    python extension/pdf/get-pdfjs.py              downloads it from the npm registry
    python extension/pdf/get-pdfjs.py file.tgz     uses a copy already downloaded

The files are kept in git, so this is only needed to check them or to move to a newer version (change VERSION and
SHA512 together). Only what the reader uses is kept; no file is changed, apart from dropping the line that names a
debugging file we don't ship. The WebAssembly files are left out on purpose: PDF.js has plain JavaScript versions of
the two that matter (for scanned pictures), so the extension needs no extra right to run WebAssembly.
"""
import base64, hashlib, io, os, re, shutil, sys, tarfile, urllib.request

VERSION = "6.5.438"
SHA512 = "vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=="
KEEP = re.compile(r"^(LICENSE|build/pdf\.min\.mjs|build/pdf\.worker\.min\.mjs|web/pdf_viewer\.(mjs|css)|cmaps/.+|standard_fonts/.+|"
                  r"wasm/(jbig2_nowasm_fallback\.js|openjpeg_nowasm_fallback\.js|LICENSE_JBIG2|LICENSE_OPENJPEG|LICENSE_PDFJS_JBIG2|LICENSE_PDFJS_OPENJPEG))$")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pdfjs")


def main():
    if len(sys.argv) > 1:
        data = open(sys.argv[1], "rb").read()
    else:
        data = urllib.request.urlopen("https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-%s.tgz" % VERSION).read()
    if base64.b64encode(hashlib.sha512(data).digest()).decode() != SHA512:
        sys.exit("The download doesn't match the fingerprint of PDF.js %s. Nothing was changed." % VERSION)
    shutil.rmtree(OUT, ignore_errors=True)
    n = size = 0
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        for m in t.getmembers():
            name = m.name.split("/", 1)[-1]
            if not m.isfile() or not KEEP.match(name):
                continue
            b = t.extractfile(m).read()
            if name.endswith((".mjs", ".css")):
                b = re.sub(rb"\n?(//|/\*)# sourceMappingURL=[^\n]*\n?$", b"\n", b)
            p = os.path.join(OUT, *name.split("/"))
            os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, "wb").write(b)
            n += 1; size += len(b)
    open(os.path.join(OUT, "VERSION"), "w", newline="\n").write("PDF.js %s, from the npm package pdfjs-dist\n" % VERSION)
    print("PDF.js %s: %d files, %.1f MB" % (VERSION, n, size / 1e6))


if __name__ == "__main__":
    main()
