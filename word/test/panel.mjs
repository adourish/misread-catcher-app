// Checks the Word panel in Chrome with a stand-in for Word (test/fake-office.js) and made-up documents (test/docs.js).
// First: python word/make.py --ref v1, and serve the repository root: python -m http.server 8791 --bind 127.0.0.1
// Run: node word/test/panel.mjs
import { createRequire } from "module";
import fs from "fs";
const require = createRequire(process.env.APPDATA + "/npm/node_modules/");
const { chromium } = require("playwright");
const port = process.env.WORD_PORT || 8791, base = "http://127.0.0.1:" + port + "/word/";
const here = new URL(".", import.meta.url), read = f => fs.readFileSync(new URL(f, here), "utf8");
const fake = read("fake-office.js"), DOCS = require(new URL("docs.js", here).pathname.replace(/^\/([A-Z]:)/, "$1"));
const core = require(new URL("../core.js", here).pathname.replace(/^\/([A-Z]:)/, "$1"));
const turns = require(new URL("../lib/word-finder.js", here).pathname.replace(/^\/([A-Z]:)/, "$1")).turns(fs.readFileSync(new URL("../../src/turn-words.txt", here), "utf8"));
const finder = require(new URL("../lib/swap-finder.js", here).pathname.replace(/^\/([A-Z]:)/, "$1")).add(turns, fs.readFileSync(new URL("../../src/swap-words.txt", here), "utf8"));
let failed = 0;
function check(what, ok, got) { console.log((ok ? "pass " : "FAIL ") + what + (ok ? "" : " (got: " + got + ")")); if (!ok) failed++; }

const b = await chromium.launch({ channel: "chrome" });
async function open(docName, opts = {}) {
  const p = await b.newPage({ viewport: { width: opts.width || 340, height: 800 }, colorScheme: opts.scheme || "dark" });
  const errors = [], sent = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("request", r => { if (!r.url().startsWith(base) && !r.url().includes("appsforoffice.microsoft.com")) sent.push(r.url()); });
  // Office.js from Microsoft is swapped for the stand-in, with the chosen made-up document.
  await p.route("https://appsforoffice.microsoft.com/**", route => route.fulfill({ contentType: "text/javascript",
    body: read("docs.js") + "\nself.FAKE_DOC_NAME = " + JSON.stringify(docName) + ";" + (opts.host ? "self.FAKE_HOST = " + JSON.stringify(opts.host) + ";" : "") + "\n" + fake }));
  await p.goto(base + "taskpane.html");
  p.setDefaultTimeout(8000);
  return { p, errors, sent };
}
const choose = async (p, name) => { await p.check('input[name=level][value="' + name + '"]'); };
const listed = p => p.$$eval(".mark", bs => bs.map(b => ({ word: b.querySelector(".word").textContent, tip: b.querySelector(".tip").textContent })));

for (const name of Object.keys(DOCS)) {
  const { p, errors, sent } = await open(name);
  await p.click("#check"); await p.waitForFunction(() => !/Reading|Not checked/.test(document.querySelector("#count").textContent));
  const counts = {};
  for (const [level, how] of [["Fewer marks", "more"], ["Catch more", "every"]]) {
    await choose(p, level);
    const items = await listed(p), want = core.findAll(DOCS[name], finder, how);
    counts[how] = items.length;
    check(name + ", " + level + ": lists what the finder finds", items.length === want.length && items.every((it, i) => it.word === want[i].word), items.length + " vs " + want.length);
    check(name + ", " + level + ": every “not” says it is easy to skip", items.filter(i => /^not$/i.test(i.word)).every(i => i.tip === core.SKIP_TIP), JSON.stringify(items.filter(i => /^not$/i.test(i.word))));
    // Going to each word selects exactly that word, at the finder's place.
    let right = 0;
    for (let i = 0; i < want.length; i++) {
      await p.click('.mark[data-i="' + i + '"]');
      await p.waitForFunction(i => self.FAKE_SELECTED && document.querySelector('.mark[data-i="' + i + '"]').getAttribute("aria-current") === "true", i);
      const s = await p.evaluate(() => self.FAKE_SELECTED);
      if (s.p === want[i].p && s.at === want[i].at && s.text === want[i].word) right++;
      await p.evaluate(() => { self.FAKE_SELECTED = null; });
    }
    check(name + ", " + level + ": each word chosen selects that exact word in the document", right === want.length, right + " of " + want.length);
  }
  check(name + ": Catch more lists at least as many as Fewer marks", counts.every >= counts.more, counts.more + " / " + counts.every);
  check(name + ": the panel never asked Word for anything but reading and selecting", (await p.evaluate(() => self.FAKE_ILLEGAL)).length === 0, await p.evaluate(() => self.FAKE_ILLEGAL.join(",")));
  check(name + ": nothing sent anywhere", sent.length === 0, sent.join(","));
  check(name + ": no page errors", errors.length === 0, errors.join(" | "));
  await p.close();
}

// The document must stay word for word the same, and the panel needs a real word count to show.
check("the made-up documents have words to list", core.findAll(DOCS.headings, finder, "more").length > 0, 0);
check("the long document is about 3,000 words", DOCS.long.join(" ").split(/\s+/).length >= 3000, DOCS.long.join(" ").split(/\s+/).length);

{ // Next and Previous go round the list, and the starting setting is Fewer marks.
  const { p } = await open("headings");
  check("Fewer marks is the starting setting", await p.isChecked('input[value="Fewer marks"]'), "not checked");
  await p.click("#check"); await p.waitForSelector(".mark");
  const n = await p.locator(".mark").count();
  await p.click("#next"); await p.waitForFunction(() => self.FAKE_SELECTED);
  check("Next starts at the first word", (await p.getAttribute('.mark[data-i="0"]', "aria-current")) === "true", "not first");
  await p.click("#prev"); await p.waitForFunction(n => document.querySelector('.mark[data-i="' + (n - 1) + '"]').getAttribute("aria-current") === "true", n);
  check("Previous from the first goes round to the last", true, "");
  // An edit after the check: the panel says so instead of selecting the wrong place.
  await p.evaluate(() => { self.FAKE_DOC = self.FAKE_DOCS.headings.map((t, i) => i === 2 ? "Changed. " + t : t); self.FAKE_SELECTED = null; });
  await p.click('.mark[data-i="0"]');
  await p.waitForFunction(() => /changed/.test(document.querySelector("#count").textContent));
  check("after an edit it asks to check again, and selects nothing", (await p.evaluate(() => self.FAKE_SELECTED)) === null, "selected");
  const h = await p.$$eval(".sg-btn, .mark", bs => Math.min(...bs.map(b => b.getBoundingClientRect().height)));
  check("buttons and list rows are at least 32 high", h >= 32, h);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  check("no sideways scrolling in a narrow panel", wide, "scrolls");
  await p.close();
}
{ // The setting is remembered in the panel, not in the document.
  const { p } = await open("short");
  await choose(p, "Catch more"); await p.reload();
  check("the setting is remembered by the panel", await p.isChecked('input[value="Catch more"]'), "forgot");
  await p.close();
}
{ // Light theme when the computer is light; a clear line outside Word.
  const { p } = await open("short", { scheme: "light" });
  check("light computer, light panel", (await p.getAttribute("html", "data-theme")) === "paper-light", await p.getAttribute("html", "data-theme"));
  await p.close();
  const o = await open("short", { host: "Excel" });
  await o.p.waitForFunction(() => /from Word/.test(document.querySelector("#count").textContent));
  check("outside Word it says to open it from Word", await o.p.isDisabled("#check"), "button on");
  await o.p.close();
}
await b.close();
console.log(failed ? failed + " failed" : "all passed");
process.exit(failed ? 1 : 0);
