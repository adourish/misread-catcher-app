r"""Checks the extension's PDF reader in a real browser, with made-up PDFs it makes itself. Nothing goes to the internet.

    python extension/make.py --ref v1
    python tools/check_pdf.py            in Edge
    python tools/check_pdf.py chrome     in Chrome

Needs the Python packages playwright and reportlab. Prints OK or FAILED for each check, and stops with 1 if any failed.
"""
import functools, http.server, io, os, sys, tempfile, threading, urllib.parse
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
from reportlab.lib import pdfencrypt
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

EXT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "extension")
failed = []


def ok(name, good, got=""):
    print(("OK      " if good else "FAILED  ") + name + ("" if good else "   got: %s" % (got,)))
    if not good:
        failed.append(name)


def make(folder):
    def text(c, x, y, lines, font="Helvetica", size=11):
        c.setFont(font, size)
        for l in lines:
            c.drawString(x, y, l); y -= size * 1.25
    c = canvas.Canvas(os.path.join(folder, "leaflet.pdf"))
    text(c, 72, 760, ["Halden Clinic - patient leaflet"], size=9)
    text(c, 72, 665, ["It is un-", "safe to take two tablets at once. You can-", "not drive after a tablet."])
    for i, (a, b) in enumerate([("If you miss a tablet, do", "The tablets are now free"), ("not take two the next day.", "for children under 16.")]):
        text(c, 72, 580 - i * 14, [a]); text(c, 330, 580 - i * 14, [b])
    w = c.stringWidth("Do ", "Helvetica", 11); b = c.stringWidth("not", "Helvetica-Bold", 11)
    text(c, 72, 480, ["Do "]); text(c, 75 + w + b, 480, ["crush the tablets."]); text(c, 72 + w, 480, ["not"], "Helvetica-Bold")
    c.linkURL("https://example.org/", (72, 380, 300, 395)); text(c, 72, 383, ["This link says we are unable to help."]); c.showPage()
    for n in range(2, 13):
        text(c, 72, 700, ["Page %d has only plain words on it." % n] + (["The door is unlocked at night."] if n == 9 else [])); c.showPage()
    c.save()
    im = Image.new("L", (850, 1100), 255); ImageDraw.Draw(im).text((100, 100), "This is a scan and it is not safe", fill=0)
    c = canvas.Canvas(os.path.join(folder, "scan.pdf")); c.drawImage(ImageReader(im), 0, 0, 595, 842); c.showPage(); c.save()
    c = canvas.Canvas(os.path.join(folder, "mixed.pdf")); text(c, 72, 700, ["It is unsafe to swim."]); c.showPage(); c.drawImage(ImageReader(im), 0, 0, 595, 842); c.showPage(); c.save()
    c = canvas.Canvas(os.path.join(folder, "locked.pdf"), encrypt=pdfencrypt.StandardEncryption("secret")); text(c, 72, 700, ["It is unsafe."]); c.save()
    open(os.path.join(folder, "broken.pdf"), "wb").write(open(os.path.join(folder, "leaflet.pdf"), "rb").read()[:700])
    open(os.path.join(folder, "words.pdf"), "w").write("not a PDF at all")
    open(os.path.join(folder, "page.html"), "w").write("<title>x</title><p>It is unsafe to go.</p>")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    channel = {"chrome": "chrome"}.get(sys.argv[1] if len(sys.argv) > 1 else "", "msedge")
    folder = tempfile.mkdtemp(); make(folder)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=folder))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); site = "http://127.0.0.1:%d/" % srv.server_port
    with sync_playwright() as p:
        args = ["--headless=new", "--enable-unsafe-extension-debugging"] + ([] if channel == "chrome" else ["--disable-extensions-except=" + EXT, "--load-extension=" + EXT])
        ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), channel=channel, headless=False, viewport={"width": 1280, "height": 900}, args=args,
                                                   ignore_default_args=["--disable-extensions"])
        first = ctx.pages[0]
        if channel == "chrome":   # Chrome only loads an unpacked extension by hand, or this way
            ctx.browser.new_browser_cdp_session().send("Extensions.loadUnpacked", {"path": EXT})
        for _ in range(30):
            if ctx.service_workers: break
            first.wait_for_timeout(300)
        sw = ctx.service_workers[0]; home = "chrome-extension://" + sw.url.split("/")[2] + "/"
        print("Browser:", channel, ctx.browser.version)
        web, errors = [], []
        ctx.on("request", lambda r: web.append(r.url) if r.url.startswith("http") and not r.url.startswith(site) else None)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        E = lambda js, *a: pg.evaluate(js, *a)
        MARKS = "[...(CSS.highlights.get('misread-catcher')||[])].map(r=>r.toString())"
        FOCUS = "[...(CSS.highlights.get('misread-catcher-focus')||[])].map(r=>r.toString()+' '+r.startContainer.parentElement?.closest('.page')?.dataset.pageNumber)[0]"
        words = lambda i: E("i=>document.getElementById(i).textContent", i)
        def settle():
            for _ in range(60):
                pg.wait_for_timeout(150)
                if "marked" in words("count") and "so far" not in words("count") or not E("start.hidden") and E("loading.hidden"): break
            pg.wait_for_timeout(500)
        def load(name): pg.goto(home + "pdf/reader.html"); pg.set_input_files("#file", os.path.join(folder, name)); settle()
        def level(v): sw.evaluate("v=>chrome.storage.local.set(v)", v); pg.wait_for_timeout(700)

        level({"level": "Fewer marks"})   # the start, "Only with a good reason", is checked by tools/check_reason.py
        load("leaflet.pdf"); got = E(MARKS); want = ["un-safe", "can-not", "not", "now", "not", "unable"]
        ok("marks on the right words (hyphens, columns, bold, link)", sorted(got) == sorted(want), got)
        ok("marks counted over all pages", words("count") == "7 words marked", words("count"))
        level({"level": "Catch more"}); ok("works at the setting Catch more", len(E(MARKS)) >= 6, E(MARKS))
        level({"on": False}); ok("marking off", E(MARKS) == [] and words("count") == "Marking is off", words("count"))
        level({"on": True, "level": "Fewer marks"}); ok("marking on again", len(E(MARKS)) == 6, E(MARKS))
        seq = []
        for _ in range(8): sw.evaluate("chrome.tabs.query({}).then(t=>Promise.all(t.map(x=>chrome.tabs.sendMessage(x.id,{type:'next-mark'}).catch(()=>0))))"); pg.wait_for_timeout(700); seq.append(E(FOCUS))
        ok("the keys go through every mark, over pages, and round", seq[:2] == ["un-safe 1", "can-not 1"] and seq[6:] == ["unlocked 9", "un-safe 1"], seq)
        pg.keyboard.press("Escape"); pg.keyboard.press("Control+f"); pg.keyboard.type("tablets"); pg.wait_for_timeout(900)
        ok("find", words("find-said").startswith("Match") and len(E(MARKS)) >= 6, words("find-said"))
        pg.fill("#find-text", "zebra"); pg.wait_for_timeout(700); ok("find says when there is nothing", words("find-said") == "Not found", words("find-said"))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300); a = words("size"); pg.keyboard.press("Control+="); pg.wait_for_timeout(900)
        ok("zoom, and the marks stay", words("size") != a and len(E(MARKS)) >= 6, (a, words("size")))
        pg.fill("#page", "9"); pg.press("#page", "Enter"); pg.wait_for_timeout(700); ok("go to a page", E("document.querySelector('#scroller').scrollTop") > 3000)
        copied = E("(()=>{const s=getSelection();s.selectAllChildren(document.querySelector('.page[data-page-number=\"9\"] .textLayer'));return s.toString()})()")
        ok("text can be selected", "The door is unlocked at night." in copied, copied)
        load("scan.pdf"); ok("a scan says so", "is a scan" in words("note"), words("note"))
        load("mixed.pdf"); ok("a page that is a picture is named", "Page 2 is a picture" in words("note") and words("count") == "1 word marked", words("note"))
        load("locked.pdf"); ok("a locked PDF says so", "password" in words("start-text"), words("start-text"))
        load("broken.pdf"); ok("a damaged PDF says so", "damaged" in words("start-text"), words("start-text"))
        load("words.pdf"); ok("a file that isn't a PDF says so", "isn't a PDF" in words("start-text"), words("start-text"))

        # A PDF in a tab: the settings window's button, then the reader. (A browser won't let a script press its toolbar,
        # so the window is opened as a page and told which tab it is for.)
        first.goto(site + "leaflet.pdf?a=1&b=2"); first.wait_for_timeout(1200)
        tab = sw.evaluate("u=>chrome.tabs.query({}).then(async t=>{for(const x of t){const r=await chrome.tabs.sendMessage(x.id,{type:'state'}).catch(()=>0);if(r&&r.pdf)return x.id}})", "")
        pop = ctx.new_page(); pop.add_init_script("chrome.tabs.query=()=>Promise.resolve([{id:%d,index:0}])" % (tab or -1)); pop.goto(home + "popup.html"); pop.wait_for_timeout(700)
        ok("the settings window sees a PDF", pop.evaluate("!document.getElementById('pdf-open').hidden && document.getElementById('site-row').hidden"), pop.evaluate("now.textContent"))
        with ctx.expect_page() as made: pop.click("#pdf-open")
        pg = made.value; settle(); ok("Open with marks opens the PDF in the tab", words("count") == "7 words marked", words("count") + words("start-text"))
        first.goto(site + "page.html"); pg.reload(); settle(); ok("a tab that has moved on says so", "shows something else" in words("start-text"), words("start-text"))
        rights = pg.evaluate("chrome.runtime.getManifest().permissions"); ok("no right but storage and the right-click menu", rights == ["storage", "contextMenus"], rights)
        ok("nothing asked of the internet", not web, web); ok("no errors", not errors, errors)
        ctx.close()
    srv.shutdown()
    print("All passed." if not failed else "%d FAILED" % len(failed)); sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
