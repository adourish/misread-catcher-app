"""Fetches public web pages and keeps their main words, for counting marks. The pages stay on this computer (sample/ is not in git)."""
import html, re, sys, time, urllib.request
from html.parser import HTMLParser
from pathlib import Path

URLS = [l.split("\t") for l in (Path(sys.argv[1])).read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("#")]
OUT = Path(sys.argv[2])


class Words(HTMLParser):
    SKIP = {"script", "style", "nav", "header", "footer", "noscript", "svg", "form", "button", "aside", "sup", "table", "figure"}
    KEEP = {"p", "li", "h1", "h2", "h3", "dd", "blockquote"}

    def __init__(s): super().__init__(); s.off = 0; s.on = 0; s.out = []; s.cur = []
    def handle_starttag(s, t, a):
        if t in s.SKIP: s.off += 1
        if t in s.KEEP: s.flush(); s.on += 1
    def handle_endtag(s, t):
        if t in s.SKIP: s.off = max(0, s.off - 1)
        if t in s.KEEP: s.flush(); s.on = max(0, s.on - 1)
    def handle_data(s, d):
        if s.on and not s.off: s.cur.append(d)
    def flush(s):
        t = re.sub(r"\s+", " ", "".join(s.cur)).strip(); s.cur = []
        if len(t.split()) >= 6: s.out.append(t)


OUT.mkdir(exist_ok=True)
for name, url in URLS:
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (reading study; page word count)"}), timeout=40)
        p = Words(); p.feed(r.read().decode("utf-8", "replace")); p.flush()
        keep, n = [], 0
        for part in dict.fromkeys(p.out):   # the first 1,500 words or so, so a very long page doesn't decide the result
            if n >= 1500: break
            keep.append(part); n += len(part.split())
        t = "\n\n".join(keep); (OUT / (name + ".txt")).write_text(t, encoding="utf-8"); print(len(t.split()), name)
    except Exception as e:
        print("FAILED", name, type(e).__name__, str(e)[:80])
    time.sleep(1)
