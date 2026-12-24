"""Writes the landing page's changing parts from try/progress.json and try/site-links.json, so an update is one edit:
the stage line by the main button, the "Get it" cards (plain words until a part is live, then a link), "Where we are", the "Get the extension" button (only once the store address is
live) and the "Last updated" line at the foot. Each part sits between <!-- name --> and <!-- /name --> in
try/home/index.html.

    python try/make_home.py           write them
    python try/make_home.py --check   only check that the page matches the data (publish.py runs this)
"""
import datetime, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, "home", "index.html")
E = html.escape
# Icons from the style guide (Lucide): check = done, waiting = happening now. "Next" is a plain dashed circle, not the
# guide's chevron, which would look like a fold to open.
ICON = {"done": '<path d="M20 6 9 17l-5-5"/>', "now": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
        "next": '<circle cx="12" cy="12" r="9" stroke-dasharray="4 3.5"/>'}


def day(iso):
    d = datetime.date.fromisoformat(iso)
    return "%d %s %d" % (d.day, d.strftime("%B"), d.year)


def icon(name):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" '
            'stroke-linejoin="round" aria-hidden="true">%s</svg>' % ICON[name])


def blocks(p, links):
    st = p["stage"]
    label, rest = st["label"], st["line"]
    if rest.startswith(label + ". "):
        rest = rest[len(label) + 2:]
    stage = '<p class="stage-line"><span class="stage">%s</span> %s</p>' % (E(label), E(rest))
    live = lambda key: bool((links.get(key) or {}).get("live") and (links.get(key) or {}).get("url"))
    card = {c["key"]: c for c in p.get("get", [])}
    # "Where we are" agrees with the cards: once a part is live, its line says the card's ready words.
    parts = "".join("<li><b>%s:</b> %s</li>" % (E(x["name"]), E(card[x["key"]]["live"] if x.get("key") in card and live(x["key"]) else x["stage"]))
                    for x in st["parts"])
    # "Get it": plain words until there is something to get, then a real link. Nothing to press before that.
    cards = []
    for c in p.get("get", []):
        if live(c["key"]):
            state = '<p class="get-state ready">%s</p><p><a class="sg-btn" href="%s" rel="noopener">%s</a></p>' % (
                E(c["live"]), E(links[c["key"]]["url"]), E(c["link"]))
        else:
            state = '<p class="get-state">%s</p>' % E(c["waiting"])
            if c.get("now"): state += '<p><a href="%s">%s</a></p>' % (E(c["now"]["href"]), E(c["now"]["text"]))   # another way to get it today
        cards.append('<div class="get-card"><h3>%s</h3><p class="get-for">%s</p>%s<p>%s</p></div>' % (E(c["name"]), E(c["for"]), state, E(c["today"])))
    get = ('<section class="get" aria-labelledby="get-h"><h2 id="get-h">Get it</h2><div class="get-cards">%s</div></section>' % "".join(cards)
           if cards else "")
    done = "".join('<li><span class="when">%s:</span> %s</li>' % (day(x["date"]), E(x["text"])) for x in p["done"])
    now = "".join("<li>%s</li>" % E(x) for x in p["now"])
    nxt = "".join("<li>%s</li>" % E(x) for x in p["next"])
    wrong = "".join("<li>%s</li>" % E(x) for x in p["went_wrong"])
    progress = "\n".join([
        '<div class="where-stage"><p><span class="stage">%s</span> It started on %s, so it is very new. '
        '"Alpha" means an early version: it works, but it is still changing and will make mistakes.</p>'
        '<ul>%s</ul></div>' % (E(label), day(p["started"]), parts),
        '<div class="groups">',
        '<div class="group done"><h3>%sDone</h3><ul>%s</ul></div>' % (icon("done"), done),
        '<div class="group now"><h3>%sNow</h3><ul>%s</ul></div>' % (icon("now"), now),
        '<div class="group next"><h3>%sNext</h3><p class="note">%s</p><ol>%s</ol></div>' % (icon("next"), E(p["next_note"]), nxt),
        '</div>',
        '<details><summary>What went wrong so far</summary><ul>%s</ul>%s</details>' % (wrong, (
            '<p><a href="%s">%s</a></p>' % (E(p["went_wrong_link"]["href"]), E(p["went_wrong_link"]["text"]))
            if p.get("went_wrong_link") else ""))])
    ext = links.get("extension") or {}
    button = ('<a class="sg-btn" href="%s" rel="noopener">Get the extension</a>' % E(ext["url"])
              if ext.get("live") and ext.get("url") else "")
    updated = '<p id="version">Last updated %s.</p>' % day(p["updated"])
    return {"stage": stage, "get": get, "progress": progress, "ext": button, "updated": updated}


def fill(text, parts):
    for name, body in parts.items():
        pat = re.compile(r"(<!-- %s -->).*?(\s*<!-- /%s -->)" % (name, name), re.S)
        if not pat.search(text):
            sys.exit("make_home: the page has no <!-- %s --> block" % name)
        text = pat.sub(lambda m: m.group(1) + ("\n" + body if body else "") + m.group(2), text, count=1)
    return text


def main():
    p = json.load(open(os.path.join(HERE, "progress.json"), encoding="utf-8"))
    links = json.load(open(os.path.join(HERE, "site-links.json"), encoding="utf-8"))
    text = open(PAGE, encoding="utf-8").read()
    new = fill(text, blocks(p, links))
    if "--check" in sys.argv:
        if new != text:
            sys.exit("The landing page is not up to date with try/progress.json (run python try/make_home.py)")
        print("the landing page matches try/progress.json")
    elif new != text:
        open(PAGE, "w", encoding="utf-8", newline="\n").write(new)
        print("landing page written")


if __name__ == "__main__":
    main()
