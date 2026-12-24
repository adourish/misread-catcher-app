"""Puts the one shared menu at the top of every public page: the name "Misread Catcher" (the way home), then Get the tools,
Design, Key findings, Explore, Data, How to, About, Code (and Get the extension, once try/site-links.json says it is live). Ideas is reached
from Research. Design shows only once its page (try/design/index.html) exists, so the menu never has a dead link. The menu sits between <!-- menu --> and <!-- /menu --> right
after <body ...>; this script writes it, so every page's menu is the same. Run it after changing site-links.json or
the menu, and after make_research.py or make_ideas.py (they call it themselves).

    python try/menu.py           write the menu into every page
    python try/menu.py --check   only check that every page has today's menu (publish.py runs this)
"""
import html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
# Each public page (its file under try/), how far its place on the site is from the site's top, and which menu item it
# belongs to. The landing page is try/home/index.html, served at the top; the try-it page is try/index.html, served at /try/.
PAGES = {"home/index.html": ("", "home"), "index.html": ("../", None), "get/index.html": ("../", "get"), "research/index.html": ("../", "findings"), "findings/index.html": ("../", "findings"),
         "map/index.html": ("../", "findings"), "graph/index.html": ("../", "explore"), "ideas/index.html": ("../", "findings"),
         "design/index.html": ("../", "design"), "accessibility/index.html": ("../", None), "help/index.html": ("../", "help"), "credits/index.html": ("../", "data"), "examples/index.html": ("../", "design"), "about/index.html": ("../", "about"), "data-page/index.html": ("../", "data"),
         "../extension/store/privacy/index.html": ("../", None)}   # the privacy page, served at /privacy/: its text stays as the store links to it
BLOCK = re.compile(r"<!-- menu -->.*?<!-- /menu -->\n?", re.S)


def menu(root, here):
    links = json.load(open(os.path.join(HERE, "site-links.json"), encoding="utf-8"))
    items = [("get", "Get the tools", root + "get/")]
    if os.path.exists(os.path.join(HERE, "design", "index.html")):
        items.append(("design", "Design", root + "design/"))
    items += [("findings", "Key findings", root + "findings/"), ("explore", "Explore", root + "graph/")]
    items.append(("data", "Data", root + "data/"))   # our findings to download, and the raw data researchers share
    items.append(("help", "How to", root + "help/"))   # how to download the research data and use it with an AI assistant
    items.append(("about", "About", root + "about/"))   # our goal, and the call for researchers
    items.append(("code", "Code", links["code"]))
    home = ' aria-current="page"' if here == "home" else ""
    out = ['<li class="brand"><a href="%s"%s>Misread Catcher</a></li>' % (root or "./", home)]
    # The reading settings (reading.js), next to the name: on a phone they share the first line, the pages take the second.
    out.append('<li class="reading"><button type="button" id="reading-open" aria-expanded="false" aria-controls="reading-panel">Reading</button></li>')
    for key, word, href in items:
        cur = ' aria-current="page"' if key == here else ""
        extra = ' rel="noopener"' if href.startswith("http") else ""
        out.append('<li><a href="%s"%s%s>%s</a></li>' % (html.escape(href), cur, extra, word))   # screen readers say "current page" from aria-current
    ext = links.get("extension") or {}
    if ext.get("live") and ext.get("url"):
        out.append('<li class="ext"><a href="%s" rel="noopener">Get the extension</a></li>' % html.escape(ext["url"]))
    app = links.get("android") or {}
    if app.get("live") and app.get("url"):
        out.append('<li class="ext"><a href="%s" rel="noopener">Get the app</a></li>' % html.escape(app["url"]))
    skip = '<a class="skip" href="#main">Skip to the main part</a>\n'   # the first Tab stop: past the menu (WCAG 2.4.1)
    return '<!-- menu -->\n' + skip + '<nav class="site-menu" aria-label="Misread Catcher pages"><ul>\n' + "\n".join(out) + "\n</ul></nav>\n<!-- /menu -->\n"


def put(text, page):
    root, here = PAGES[page]
    m = menu(root, here)
    if "site.css" not in text.split("</head>", 1)[0]:
        text = text.replace("</head>", '<link rel="stylesheet" href="%ssite.css">\n</head>' % root, 1)
    if "reading.js\"" not in text.split("</head>", 1)[0]:   # the reading settings, in place before the page is drawn
        text = text.replace("</head>", '<script src="%sreading.js"></script>\n</head>' % root, 1)
    text = re.sub(r"<main(?![^>]*\bid=)", '<main id="main"', text, count=1)   # where the skip link lands
    if BLOCK.search(text):
        return BLOCK.sub(lambda _: m, text, count=1)
    return re.sub(r"(<body[^>]*>\n?)", lambda x: x.group(1) + m, text, count=1)


def main():
    bad = []
    for page in PAGES:
        p = os.path.join(HERE, page)
        if not os.path.exists(p):
            continue
        text = open(p, encoding="utf-8").read(); new = put(text, page)
        if new != text:
            if "--check" in sys.argv: bad.append(page)
            else: open(p, "w", encoding="utf-8", newline="\n").write(new); print("menu written:", page)
    if bad:
        sys.exit("These pages don't have today's menu (run python try/menu.py): " + ", ".join(bad))
    if "--check" in sys.argv: print("every page has today's menu")


if __name__ == "__main__":
    main()
