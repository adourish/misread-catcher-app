r"""Makes the Word add-in's icons (word/assets/icon-16, 32, 64, 80 and 128 .png) from one square SVG picture, so the
add-in uses the same icon as the browser extension.

    python word/make_icons.py <picture.svg>              (writes word/assets/)
    python word/make_icons.py <picture.svg> --out <dir>  (writes somewhere else, for a look first)

Draws the picture in Edge (Playwright), the same way the extension's icons were made, with a see-through background.
"""
import argparse, base64, os, pathlib
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SIZES = (16, 32, 64, 80, 128)   # what Word asks for: ribbon 16/32/80, add-in list 32/64, 128 to spare


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("svg")
    ap.add_argument("--out", default=os.path.join(HERE, "assets"))
    a = ap.parse_args()
    svg = pathlib.Path(a.svg).resolve()
    if not svg.is_file():
        raise SystemExit("make_icons: no such picture: %s" % svg)
    os.makedirs(a.out, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", headless=True)
        pg = b.new_page()
        # Embedded as a data address: a blank page may not load pictures from the disk.
        src = "data:image/svg+xml;base64," + base64.b64encode(svg.read_bytes()).decode()
        for s in SIZES:
            pg.set_content('<body style="margin:0;background:transparent"><img src="%s" width="%d" height="%d"></body>' % (src, s, s))
            pg.wait_for_function("document.images[0].complete && document.images[0].naturalWidth > 0")
            path = os.path.join(a.out, "icon-%d.png" % s)
            pg.locator("img").screenshot(path=path, omit_background=True)
            print(path)
        b.close()


if __name__ == "__main__":
    main()
