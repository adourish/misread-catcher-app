r"""Checks the extension on real public web pages: no sign-in, no accounts, nothing typed or sent by the check.

    python tools/check_sites.py                 in Edge, with extension/
    python tools/check_sites.py chrome <folder> in Chrome, with another copy (such as the unpacked zip)

Each page is opened twice, without the extension and with it, and compared:
- the layout: the page's height and width must not change (the extension draws marks on top, never in the page);
- errors: none may come from the extension;
- speed: first marks within 5 seconds, and the extension may add at most 1 second of frozen time while the page
  settles (live pages vary, so this is generous);
- marks: printed with the words around them, to read through by eye for wrong marks.

Live pages change, so a failure here is a reason to look, not proof of a fault. Stops with 1 if any check failed.
"""
import os, sys, tempfile, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITES = [
    ("health", "https://www.nhs.uk/medicines/paracetamol-for-adults/"),
    ("health (US)", "https://www.cdc.gov/flu/prevent/index.html"),
    ("government", "https://www.gov.uk/driving-eyesight-rules"),
    ("news", "https://www.bbc.co.uk/news"),
    ("shop", "https://www.ikea.com/gb/en/customer-service/returns-claims/return-policy/"),
    ("Wikipedia", "https://en.wikipedia.org/wiki/Reading"),
    ("keeps changing", "https://en.wikipedia.org/wiki/Special:RecentChanges"),
]
WATCH = "window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push(e.duration))).observe({type:'longtask',buffered:true})"
# Sideways scrolling (how far the page is wider than the window) and the page's height.
SHAPE = "[document.documentElement.scrollWidth - document.documentElement.clientWidth, document.documentElement.scrollHeight]"
MARKS = """(()=>{const h=CSS.highlights.has('misread-catcher')?[...CSS.highlights.get('misread-catcher')]:[];
  return [h.length, h.slice(0,12).map(r=>{const t=r.startContainer.data||'';return t.slice(Math.max(0,r.startOffset-30),r.startOffset)+'['+r.toString()+']'+t.slice(r.endOffset,r.endOffset+30)})]})()"""
failed = []


def ok(name, good, got=""):
    print(("OK      " if good else "FAILED  ") + name + ("" if good else "   got: %s" % (got,)))
    if not good:
        failed.append(name)


def main():
    channel = {"chrome": "chrome"}.get(sys.argv[1] if len(sys.argv) > 1 else "", "msedge")
    ext = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(ROOT, "extension")
    with sync_playwright() as p:
        args = ["--headless=new", "--enable-unsafe-extension-debugging"] + ([] if channel == "chrome" else ["--disable-extensions-except=" + ext, "--load-extension=" + ext])
        with_ext = p.chromium.launch_persistent_context(tempfile.mkdtemp(), channel=channel, headless=False, args=args,
                                                        ignore_default_args=["--disable-extensions"], viewport={"width": 1280, "height": 900})
        if channel == "chrome":
            with_ext.browser.new_browser_cdp_session().send("Extensions.loadUnpacked", {"path": ext})
        first = with_ext.pages[0]
        for _ in range(50):
            if with_ext.service_workers: break
            first.wait_for_timeout(200)
        if not with_ext.service_workers:
            ok("the extension loads", False); with_ext.close(); return
        # The same browser, started the same way, without the extension, so scroll bars and fonts match.
        plain = p.chromium.launch_persistent_context(tempfile.mkdtemp(), channel=channel, headless=False, args=["--headless=new"], viewport={"width": 1280, "height": 900})
        for kind, url in SITES:
            print("\n%s: %s" % (kind, url))
            try:
                a = plain.new_page(); a.add_init_script(WATCH); a.goto(url, wait_until="load", timeout=45000); a.wait_for_timeout(6000)
                shape0, long0 = a.evaluate(SHAPE), sum(a.evaluate("__long")); a.close()
                b = with_ext.new_page(); errs = []
                b.on("console", lambda m: errs.append(m.text) if m.type == "error" and "chrome-extension://" in (m.location or {}).get("url", "") else None)
                b.on("pageerror", lambda e: errs.append(str(e)) if "chrome-extension://" in (e.stack or "") else None)
                b.add_init_script(WATCH); t0 = time.time(); b.goto(url, wait_until="load", timeout=45000)
                try:
                    first_mark = None   # asked again and again from here: some sites' rules block wait_for_function
                    while first_mark is None and time.time() - t0 < 20:
                        if b.evaluate("CSS.highlights.has('misread-catcher') && CSS.highlights.get('misread-catcher').size>0"): first_mark = time.time() - t0
                        else: b.wait_for_timeout(100)
                except Exception:
                    first_mark = None
                b.wait_for_timeout(6000)
                shape1, long1 = b.evaluate(SHAPE), sum(b.evaluate("__long")); n, sample = b.evaluate(MARKS)
                # Height, in the same visit (pages show banners on some visits only, so two visits can't be compared):
                # marks off, then on again. The extension's one added element must take no space either.
                sw = with_ext.service_workers[0]
                sw.evaluate("chrome.storage.local.set({on:false})"); b.wait_for_timeout(1500); off_h = b.evaluate(SHAPE)[1]
                sw.evaluate("chrome.storage.local.set({on:true})"); b.wait_for_timeout(2500); on_h = b.evaluate(SHAPE)[1]
                own = b.evaluate("(()=>{const e=document.querySelector('misread-catcher-box');if(!e)return 'none';const s=getComputedStyle(e);return [s.position,e.offsetHeight,e.offsetWidth]})()")
                b.close()
            except Exception as e:
                print("  could not open it (%s); skipped, not a fault of the extension" % str(e).splitlines()[0]); continue
            ok("  %s: words are marked (%d), first after %s" % (kind, n, "%.1f s" % first_mark if first_mark else "never"), n > 0 and first_mark is not None and first_mark < 5, n)
            ok("  %s: no sideways scrolling added" % kind, shape1[0] <= shape0[0], (shape0, shape1))
            if kind == "keeps changing":   # its content changes by itself, so its height can't be compared
                print("  (height not compared: the page changes by itself; %d px with marks off, %d with them on)" % (off_h, on_h))
            else:
                ok("  %s: the same height with marks on and off" % kind, off_h == on_h, (off_h, on_h))
            ok("  %s: the extension's own element takes no space" % kind, own == "none" or own[0] == "fixed" or own[1:] == [0, 0], own)
            ok("  %s: no errors from the extension" % kind, not errs, errs[:3])
            ok("  %s: adds at most 1 s of frozen time" % kind, long1 - long0 < 1000, "%d ms with, %d ms without" % (long1, long0))
            for s in sample:
                print("      " + " ".join(s.split()))
        with_ext.close(); plain.close()
    print("\n%s: %s" % (channel, "all checks passed" if not failed else "%d FAILED: %s" % (len(failed), "; ".join(f.strip() for f in failed))))


if __name__ == "__main__":
    main()
    sys.exit(1 if failed else 0)
