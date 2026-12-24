r"""Checks the extension on made-up web pages in a real browser. Nothing goes to the internet.

    python extension/make.py --ref v1
    python tools/check_extension.py            in Edge
    python tools/check_extension.py chrome     in Chrome
    python tools/check_extension.py edge <folder>   check another copy of the extension (such as the unpacked zip)

Prints OK or FAILED for each check, and stops with 1 if any failed. The PDF reader has its own checks
(tools/check_pdf.py); tools/check_all.py runs both in both browsers.
"""
import functools, http.server, json, os, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
failed = []
H = "CSS.highlights.has('misread-catcher') ? [...CSS.highlights.get('misread-catcher')] : []"
WORDS = "(%s).map(r => r.toString() + ' @' + (r.startContainer.parentElement.closest('[id]') || {}).id)" % H

PAGE = """<!DOCTYPE html><html><head><meta charset="utf-8"><title>Marks test</title><link rel="icon" href="data:,">
<style>body{font:18px/1.6 Georgia,serif;max-width:700px;margin:20px auto}</style></head><body>
<h1>Clinic news</h1>
<p id="p1">The water in the north building is unsafe to drink until Friday. Staff can't use the kitchen taps, and the cafe will not sell drinks without a cup of its own.</p>
<p id="p2">Please do not park in the <b>staff</b> car park before nine, unless you have a permit. Most visitors must use the main gate.</p>
<p id="p4">Do not take a double dose of this medicine.</p>
<p id="p3">The lift is now working again. It was out of order for two days, and the stairs were the only way up for most people.</p>
<p id="p5">Bring a map, as the trail is long. Eat some carbs before you start. The trial was held in May.</p>
<textarea id="ta">The water is unsafe to drink and you can't park here without a permit.</textarea>
<pre><code id="code">if (now) { do not park without permit; }</code></pre>
<div id="ed" contenteditable="true">You can't edit this without a permit, and it is not safe.</div>
<input id="pw" type="password" value="secret">
<div id="later"></div>
<script>window.pageErrors=[]; addEventListener("error",e=>pageErrors.push(String(e.message)));</script>
</body></html>"""
FEWER = {"unsafe @p1", "can't @p1", "not @p1", "without @p1", "not @p2", "not @p4", "now @p3"}
LONG_PARA = ("<p>The new rules for the shared garden start in May. Tools must go back in the shed after use, and the gate "
             "should be shut at night. The water butt is not for drinking, and children can't use the mower. Plants "
             "in the raised beds are unsuitable for pets, so keep dogs on the path.</p>")


def ok(name, good, got=""):
    print(("OK      " if good else "FAILED  ") + name + ("" if good else "   got: %s" % (got,)))
    if not good:
        failed.append(name)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def count_of(pg, said, which): return len(pg.evaluate(said, which))


def main():
    channel = {"chrome": "chrome"}.get(sys.argv[1] if len(sys.argv) > 1 else "", "msedge")
    ext = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(ROOT, "extension")
    folder = tempfile.mkdtemp()
    open(os.path.join(folder, "page.html"), "w", encoding="utf-8").write(PAGE)
    open(os.path.join(folder, "long.html"), "w", encoding="utf-8").write("<!DOCTYPE html><meta charset=utf-8><link rel=icon href='data:,'><title>Long</title>" + LONG_PARA * 1300)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=folder))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); site = "http://127.0.0.1:%d/" % srv.server_port
    print("Checking", ext, "in", channel)
    with sync_playwright() as p:
        args = ["--headless=new", "--enable-unsafe-extension-debugging"] + ([] if channel == "chrome" else ["--disable-extensions-except=" + ext, "--load-extension=" + ext])
        ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), channel=channel, headless=False, args=args,
                                                   ignore_default_args=["--disable-extensions"])
        first = ctx.pages[0]
        outside = []   # every request that leaves this computer: there must be none
        ctx.on("request", lambda q: outside.append(q.url) if not q.url.startswith((site, "chrome-extension://", "data:", "blob:", "about:", "devtools:", "edge://", "chrome://")) else None)
        if channel == "chrome":   # Chrome only loads an unpacked extension by hand, or this way
            ctx.browser.new_browser_cdp_session().send("Extensions.loadUnpacked", {"path": ext})
        for _ in range(50):
            if ctx.service_workers: break
            first.wait_for_timeout(200)
        ok("the extension loads", bool(ctx.service_workers))
        print("Browser:", channel, ctx.browser.version if ctx.browser else "")
        if not ctx.service_workers:
            ctx.close(); srv.shutdown(); return
        sw = ctx.service_workers[0]; home = "chrome-extension://" + sw.url.split("/")[2] + "/"
        def store(v): sw.evaluate("v=>chrome.storage.local.set(v)", v); time.sleep(1.2)
        def count(): return pg.evaluate("(%s).length" % H)
        man = sw.evaluate("chrome.runtime.getManifest()")
        ok("named Misread Catcher, with no test-build wording", man["name"] == "Misread Catcher" and "test" not in json.dumps(man).lower(), man["name"])
        ok("asks for storage and the right-click menu only", man.get("permissions") == ["storage", "contextMenus"] and not man.get("host_permissions") and not man.get("optional_permissions"), man.get("permissions"))
        ok("has an icon at every size", set(man.get("icons", {})) >= {"16", "32", "48", "128"}, man.get("icons"))

        store({"chunks": False, "level": "Fewer marks"})   # the start, "Only with a good reason", has its own checks: tools/check_reason.py. these checks are for the marks with long text left whole; tools/check_wall.py checks it broken up
        pg = ctx.new_page(); errors = []
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        pg.goto(site + "page.html"); before = pg.evaluate("document.body.innerHTML"); t0 = time.time()
        try:
            pg.wait_for_function("CSS.highlights.has('misread-catcher') && CSS.highlights.get('misread-catcher').size > 0", timeout=10000)
        except Exception:
            pass
        ok("marks appear within 3 seconds", time.time() - t0 < 3, "%.1f s" % (time.time() - t0))
        got = set(pg.evaluate(WORDS))
        ok("the expected words are marked (Fewer marks)", got == FEWER, sorted(got ^ FEWER))
        ok("the page itself is not changed", pg.evaluate("document.body.innerHTML") == before)

        cdp = ctx.new_cdp_session(pg)
        def shadow_text():   # the box is in a closed shadow root: read it the way a screen reader can
            doc = cdp.send("DOM.getDocument", {"depth": -1, "pierce": True})["root"]; out = []
            def walk(n):
                if n.get("nodeType") == 3: out.append(n.get("nodeValue", ""))
                for k in ("children", "shadowRoots"):
                    for c in n.get(k, []): walk(c)
            walk(doc); return " ".join(out)
        def point(pid, word):
            box = pg.evaluate("""([pid,w])=>{const n=document.getElementById(pid).firstChild;const i=(' '+n.data+' ').indexOf(' '+w+' ');const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+w.length);const b=r.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}""", [pid, word])
            pg.mouse.move(0, 0); time.sleep(.3); pg.mouse.move(*box); time.sleep(.7)
        point("p1", "unsafe"); t = shadow_text()
        ok('pointing at "unsafe" shows "Could be read as"', "Could be read as" in t and "is safe to" in t, t[-120:])
        point("p1", "not"); t = shadow_text()
        ok('pointing at a plain "not" shows "easy to skip"', "easy to skip" in t, t[-120:])
        point("p4", "not"); t = shadow_text()
        ok('pointing at "Do not" shows "easy to skip"', "easy to skip" in t, t[-120:])
        sw.evaluate("chrome.tabs.query({}).then(t=>Promise.all(t.map(x=>chrome.tabs.sendMessage(x.id,{type:'next-mark'}).catch(()=>0))))"); time.sleep(.7)
        ok("the keyboard key moves to a mark and says it", pg.evaluate("CSS.highlights.has('misread-catcher-focus')") and "Marked word" in shadow_text())

        store({"level": "Catch more"}); more = set(pg.evaluate(WORDS))
        ok("Catch more marks at least as many", more >= FEWER, sorted(FEWER - more))
        ok("Catch more adds the words with two letters swapped", {"trail @p5", "carbs @p5"} <= more, sorted(more))
        point("p5", "carbs"); t = shadow_text()
        ok('pointing at "carbs" shows "crabs"', "some crabs before" in t, t[-120:])
        ok("nothing is marked in typing boxes, code or editable text", not any(x.endswith(("@ta", "@code", "@ed", "@pw")) for x in more), sorted(more))
        store({"level": "Fewer marks"})
        n0 = count()
        pg.evaluate("()=>{const p=document.createElement('p');p.id='new1';p.textContent='New message: the meeting is not at noon, and you can\\u2019t bring guests without asking.';document.getElementById('later').appendChild(p)}")
        time.sleep(1.5); ok("text added later is marked", count() > n0, (n0, count()))
        host = pg.evaluate("location.hostname")
        store({"off": [host]}); ok("off for this site: no marks", count() == 0, count())
        store({"off": [], "on": False}); ok("off everywhere: no marks", count() == 0, count())
        store({"on": True}); time.sleep(1); ok("on again: marks come back", count() > 0, count())
        ok("no errors on the page", not pg.evaluate("pageErrors") and not errors, (pg.evaluate("pageErrors"), errors))

        SAID = "n=>{const h=CSS.highlights.get('misread-catcher'+n);return h?[...h].map(r=>r.toString().replace(/\\s+/g,' ')):[]}"
        pg.evaluate("()=>{const p=document.createElement('p');p.id='k1';p.innerHTML='Please send the <i>form</i> to Dr. Lee by Friday\\n   5 pm. The fee is $40. Do not use the unsafe stairs.';document.getElementById('later').appendChild(p)}"); time.sleep(1.5)
        kept = pg.evaluate("document.body.innerHTML"); bold = pg.evaluate(SAID, "-bold")
        ok("keywords and risky letters are bold", {"send the form to Dr. Lee", "Dr. Lee", "by Friday 5 pm", "$40", "not use", "un"} <= set(bold), bold)
        ok("the tint takes in the keyword beside it", "Do " in pg.evaluate(SAID, "-beside") and " use" in pg.evaluate(SAID, "-beside"), pg.evaluate(SAID, "-beside"))
        store({"style": "Bold"}); ok("Bold: no tint, still underlined and bold", not count_of(pg, SAID, "") and count_of(pg, SAID, "-line") and count_of(pg, SAID, "-bold"))
        store({"style": "Tint"}); ok("Tint: no bold, keywords get a pale tint", count_of(pg, SAID, "") and count_of(pg, SAID, "-key") and not count_of(pg, SAID, "-bold"))
        store({"style": "Bold and tint", "keys": False}); b2 = pg.evaluate(SAID, "-bold")
        ok("keywords off: only the risky letters are bold", "$40" not in b2 and "un" in b2 and not count_of(pg, SAID, "-beside"), b2)
        store({"keys": True}); ok("none of the styles changes the page", pg.evaluate("document.body.innerHTML") == kept)

        # Mail sites: asks for a group, send times standing alone, and a hidden mail list that must not be counted
        STATE = "chrome.tabs.query({}).then(async t=>{for(const x of t){const r=await chrome.tabs.sendMessage(x.id,{type:'state'}).catch(()=>0);if(r&&r.marked)return r.marked}})"
        pg.evaluate("()=>{const d=document.createElement('div');d.innerHTML='<p id=\"g1\">Each family must bring one dish to share.</p><div id=\"sent\">10:32 AM (2 hours ago)</div>';document.getElementById('later').appendChild(d)}"); time.sleep(1.5)
        b3 = pg.evaluate(SAID, "-bold")
        ok("an ask for a group is bold (each family must bring)", "bring one dish to share" in b3, b3)
        ok("a send time standing alone is not a keyword", not any("10:32" in x for x in b3), b3)
        before = sw.evaluate(STATE)
        pg.evaluate("()=>{const d=document.createElement('div');d.id='hidden-list';d.style.display='none';d.innerHTML='<p>Do not open the unsafe gate without a key.</p>'.repeat(20);document.getElementById('later').appendChild(d)}"); time.sleep(1.5)
        after = sw.evaluate(STATE)
        ok("marks in a hidden part of the page are not counted", before and after == before, (before, after))

        tab = sw.evaluate("chrome.tabs.query({}).then(async t=>{for(const x of t){const r=await chrome.tabs.sendMessage(x.id,{type:'state'}).catch(()=>0);if(r&&r.marked)return x.id}})")
        pop = ctx.new_page(); perr = []; pop.on("pageerror", lambda e: perr.append(str(e)))
        pop.add_init_script("chrome.tabs.query=()=>Promise.resolve([{id:%d,index:0}])" % (tab or -1))
        pop.goto(home + "popup.html"); time.sleep(.8)
        ok("the settings window opens with no errors and counts the marks", not perr and "marked" in pop.inner_text("body"), (perr, pop.inner_text("body")[:80]))
        ok("At a glance lists what to do", pop.is_visible("#glance") and "use the main gate" in pop.inner_text("#glance"), pop.inner_text("#glance")[:400])
        pop.click("#glance button:has-text('$40')"); time.sleep(.5)
        ok("pressing one goes to it on the page", pg.evaluate(SAID, "-focus") == ["$40"], pg.evaluate(SAID, "-focus"))
        pop.click("input[value=Tint]"); time.sleep(1.5); ok("the settings window changes the style", not count_of(pg, SAID, "-bold")); pop.click("input[value='Bold and tint']"); time.sleep(1.5)
        if len(sys.argv) > 3:
            pop.set_viewport_size({"width": 320, "height": 900}); pop.screenshot(path=sys.argv[3] + "-popup.png", full_page=True); pg.screenshot(path=sys.argv[3] + "-page.png", full_page=True)
        ok("the settings window says Misread Catcher", "Misread Catcher" in pop.inner_text("body"), pop.inner_text("h1"))
        ok("the settings window links to the 2-minute word check in a new tab",
           pop.get_attribute("#word-check", "href") == "https://adourish.github.io/misread-catcher/#word-check" and pop.get_attribute("#word-check", "target") == "_blank",
           pop.get_attribute("#word-check", "href"))

        # ---- feedback on marks (off at first), the reader's own pairs, and moving settings ----
        def box_node(words):   # a button in the closed box, found the way a screen reader finds it
            doc = cdp.send("DOM.getDocument", {"depth": -1, "pierce": True})["root"]; hit = []
            def walk(n, up=None):
                if n.get("nodeType") == 3 and n.get("nodeValue") == words and up and up.get("nodeName") == "BUTTON": hit.append(up["nodeId"])
                for k in ("children", "shadowRoots"):
                    for c in n.get(k, []): walk(c, n)
            walk(doc); return hit[0] if hit else None
        def press_in_box(words):
            n = box_node(words)
            if not n: return False
            q = cdp.send("DOM.getBoxModel", {"nodeId": n})["model"]["content"]; x, y = (q[0] + q[4]) / 2, (q[1] + q[5]) / 2
            pg.mouse.move(x, y, steps=4); time.sleep(.2); pg.mouse.click(x, y); time.sleep(.8); return True
        TALLY = "new Promise(r=>chrome.storage.local.get({tally:{},removed:[],added:[]},r))"
        def to_tab(msg): sw.evaluate("m=>chrome.tabs.query({}).then(t=>Promise.all(t.map(x=>chrome.tabs.sendMessage(x.id,m).catch(()=>0))))", msg); time.sleep(.8)
        pg.bring_to_front()   # a tab behind others gets no animation frames, so pointing at a word would do nothing
        pg.evaluate("scrollTo(0, 0)"); time.sleep(.3)   # the At a glance check scrolled the page
        store({"style": "Bold and tint"}); pg.mouse.move(0, 0); time.sleep(.3)
        point("p1", "unsafe"); t = shadow_text()
        ok("feedback is off at first: the box has no answer buttons", "Could be read as" in t and "Caught me" not in t, t[-160:])
        store({"feedback": True}); point("p1", "unsafe"); t = shadow_text()
        ok("with feedback on, the box offers Caught me, I had it right, Bad mark and Stop marking this pair",
           all(w in t for w in ("Caught me", "I had it right", "Bad mark", "Stop marking this pair")), t[-200:])
        ok("pressing Caught me with the pointer saves it", press_in_box("Caught me") and "Saved: Caught me" in shadow_text(), shadow_text()[-120:])
        pg.keyboard.press("Escape"); to_tab({"type": "next-mark"}); to_tab({"type": "next-mark"}); to_tab({"type": "answer-mark"}); pg.keyboard.press("Tab"); pg.keyboard.press("Enter"); time.sleep(.8)
        ok("from the keyboard: Alt+Shift+M, then Tab and Enter, answers I had it right", "Saved: I had it right" in shadow_text(), shadow_text()[-120:])
        pg.keyboard.press("Escape")
        st = sw.evaluate(TALLY); tl = st["tally"]
        ok("the counts are kept for each pair", tl.get("unsafe safe", {}).get("caught") == 1 and sum(v.get("right", 0) for v in tl.values()) == 1 and tl["unsafe safe"].get("shown", 0) >= 1, tl)
        ok("the counts hold no sentence, page or address", not any(w in json.dumps(st) for w in ("water", "north", "127.0.0.1", "Marks test", "http")), json.dumps(st)[:200])
        to_tab({"type": "missed", "text": "stairs are steep"}); tl = sw.evaluate(TALLY)["tally"]
        ok('"You missed this one" keeps the one word only', tl.get("stairs ?", {}).get("missed") == 1 and not any("steep" in k for k in tl), tl)
        point("p1", "unsafe"); press_in_box("Stop marking this pair"); time.sleep(1.5)
        now = set(pg.evaluate(WORDS)); st = sw.evaluate(TALLY)
        ok("Stop marking this pair takes it off the page and onto Pairs I removed", "unsafe @p1" not in now and "can't @p1" in now and st["removed"] == ["unsafe safe"], (sorted(now), st["removed"]))

        fb = ctx.new_page(); ferr = []; fb.on("pageerror", lambda e: ferr.append(str(e))); fb.on("console", lambda m: ferr.append(m.text) if m.type == "error" else None)
        fb.add_init_script("window.__opened=[];window.open=(u)=>{__opened.push(String(u));return null}")
        fb.goto(home + "feedback.html"); time.sleep(.8); body = fb.inner_text("body")
        ok("the feedback page opens with no errors and shows the totals", not ferr and "Caught me" in body and "unsafe / safe" in fb.inner_text("#form-pairs"), (ferr, body[:200]))
        fb.fill("#printed", "dose"); fb.fill("#taken", "does"); fb.click("#add"); time.sleep(.5)
        fb.fill("#printed", "two words"); fb.fill("#taken", "x"); fb.click("#add"); time.sleep(.3)
        ok("My pairs: a pair is added, and a wrong one is refused with a reason", sw.evaluate(TALLY)["added"] == [["dose", "does"]] and "one word" in fb.inner_text("#add-say"), (sw.evaluate(TALLY)["added"], fb.inner_text("#add-say")))
        pg.evaluate("()=>{const p=document.createElement('p');p.id='mine1';p.textContent='Take the dose with water.';document.getElementById('later').appendChild(p)}"); time.sleep(1.5)
        ok("the reader's own pair is marked on the page", "dose @mine1" in set(pg.evaluate(WORDS)), sorted(pg.evaluate(WORDS)))
        fb.click("#removed button:has-text('Put back')"); time.sleep(1.5)
        ok("Put back marks the pair again", "unsafe @p1" in set(pg.evaluate(WORDS)) and sw.evaluate(TALLY)["removed"] == [], sw.evaluate(TALLY)["removed"])
        fb.click("#send"); opened = fb.evaluate("__opened")
        u = opened[0] if opened else ""
        ok("Send feedback opens the Google form with the totals and the ticked pair", u.startswith("https://docs.google.com/forms/") and "unsafe" in u and "caught+me+1" in u.lower(), u)
        ok("the form gets no sentence, page, missed word or own pair", not any(w in u for w in ("water", "stairs", "dose", "127.0.0.1")), u)
        with fb.expect_download() as d: fb.click("#export")
        f1 = json.load(open(d.value.path(), encoding="utf-8"))
        fb.check("#own")
        with fb.expect_download() as d: fb.click("#export")
        f2 = json.load(open(d.value.path(), encoding="utf-8"))
        ok("the feedback file has no own words unless ticked, then has them", f1.get("kind") == "misread-catcher-feedback" and "stairs" not in json.dumps(f1) and "dose" not in json.dumps(f1)
           and "stairs" in json.dumps(f2) and "dose" in json.dumps(f2), (json.dumps(f1)[:160], json.dumps(f2)[:160]))
        store({"off": ["example.org"]})
        with fb.expect_download() as d: fb.click("#export-settings")
        sf = json.load(open(d.value.path(), encoding="utf-8"))
        ok("Export settings: pairs but no counts, and no sites unless ticked", sf.get("kind") == "misread-catcher-settings" and sf.get("added") == [["dose", "does"]] and "off" not in sf and "tally" not in json.dumps(sf) and "caught" not in json.dumps(sf), sf)
        store({"off": []})
        bad = os.path.join(folder, "bad.json"); open(bad, "w").write('{"kind":"misread-catcher-feedback","format":1}')
        fb.set_input_files("#file", bad); time.sleep(.6)
        ok("importing the wrong file changes nothing and says why", "feedback file" in fb.inner_text("#import-say") and fb.is_hidden("#import"), fb.inner_text("#import-say"))
        good = os.path.join(folder, "misread-catcher-settings.json"); json.dump(dict(sf, level="Catch more", added=[["dose", "does"], ["form", "from"]]), open(good, "w"))
        fb.set_input_files("#file", good); time.sleep(.6); fb.check("input[value=replace]"); time.sleep(.3); ch = fb.inner_text("#changes")
        ok("Import shows what will change before anything is saved", "How many to mark" in ch and "form read as from" in ch and sw.evaluate("new Promise(r=>chrome.storage.local.get({level:''},r))")["level"] == "Fewer marks", ch)
        fb.click("#bring"); time.sleep(.6); v = sw.evaluate("new Promise(r=>chrome.storage.local.get({level:'',added:[]},r))")
        ok("Bring them in saves the file's settings", v["level"] == "Catch more" and ["form", "from"] in v["added"], v)
        ok("the feedback page has no errors", not ferr, ferr)
        fb.close()
        store({"feedback": False, "level": "Fewer marks", "added": [], "removed": [], "tally": {}})
        ok("nothing left this computer: no request went to any other site", not outside, outside[:5])

        lg = ctx.new_page()
        lg.add_init_script("window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push(e.duration))).observe({type:'longtask',buffered:true})")
        lg.goto(site + "long.html"); t0 = time.time()
        lg.wait_for_function("CSS.highlights.has('misread-catcher') && CSS.highlights.get('misread-catcher').size > 0", timeout=15000)
        first = time.time() - t0; time.sleep(4)
        worst = max(lg.evaluate("__long") or [0])
        ok("a 60,000-word page: first marks within 1 second", first < 1, "%.1f s" % first)
        ok("a 60,000-word page: the page never freezes for more than 0.2 seconds", worst < 200, "%d ms" % worst)
        ctx.close()
    srv.shutdown()
    print("\n%s: %s" % (channel, "all checks passed" if not failed else "%d FAILED: %s" % (len(failed), "; ".join(failed))))


if __name__ == "__main__":
    main()
    sys.exit(1 if failed else 0)
