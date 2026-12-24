# Misread Catcher for Chrome and Edge

Marks words on web pages that a reader might misread without noticing, where the look-alike word turns the sentence
round ("unsafe" read as "safe", "cannot" read as "can"). Point at a mark, tap it, or use the keyboard to see what it
could be read as.

**Status:** version 1.2.1 was sent to the Chrome Web Store for review on 23 December 2026, not yet to Edge's store.
This branch is version 1.3.0, a trial. The store and privacy lines to change first are in `store/FEEDBACK-WORDING.md`.
Nothing is uploaded without the maker: the store
text, privacy page, pictures and the maker's steps are in `store/` (`store/PUBLISH.md`). `package.py` makes the
zip, and `tools/check_all.py` runs every check in Chrome and Edge.

## Trying it

1. Put the word finder and its word list into `lib/` (made again each time, not kept in git):
   `python extension/make.py --ref v1` (after `git fetch --tags`). `v1` is the frozen version 1 of the finder;
   `--ref origin/main` takes the newest instead.
2. Open `edge://extensions` (Edge) or `chrome://extensions` (Chrome), turn on **Developer mode**, press **Load
   unpacked**, and choose this `extension` folder.
3. Open any web page. Marked words have a light cyan tint and a dashed underline.

After a new finder or word list, run `make.py` again and press the reload button on the extension's card.

## Using it

- **The settings window** (the extension's button in the toolbar): marking on or off everywhere, on or off for the
  site you're on, and how many to mark:
  - **Only with a good reason** (the start since 1.7.0): only where missing it would change what you do. A "not" or a limit,
    a warning, a deadline, a dose, something urgent (`src/good-reason.js`). With no good reason, nothing is marked. It misses
    more than the others do: `paper/good-reason.md`. "At a glance" lists what was found and not marked, and says so.
  - **More marks** (called "Fewer marks" before 1.7.0, and still kept under that name): leaves out places where the look-alike
    plainly doesn't fit.
  - **Most marks** (kept as "Catch more"): marks every word on the list, and some words that become another word when two letters swap
    ("trail" and "trial", from `src/swap-words.txt`).
- **Mark style:** Bold and tint (the start), Bold, or Tint. Bold is drawn over the words, so the page is not changed. PDFs always
  use the tint.
- **Show keywords:** what to do, when, how much and who, found by plain rules (`src/keywords.js`). "At a glance" in the
  settings window lists them; press one to go to it. On 97,967 words of saved pages it marked 9.6 keywords in every 1,000
  words, beside 9.6 careful words. How many it misses has not been measured.
  Settings apply at once and stay in this browser.
- **Orders** such as "Do not take a double dose" are marked too. Their box says "Read this word with care: it is easy
  to skip", because there the likely mistake is missing the word, not swapping it.
- **Every "not"** gets the same box, never "Could be read as: now". Readers tend to drift from a rarer word to a
  commoner one, and "not" is about 5 times as common as "now", so the likely mistake is losing "not".
- **Seeing the look-alike:** point at a mark, or tap it on a touch screen. From the keyboard, **Alt+Shift+N** goes to
  the next marked word and shows it, **Alt+Shift+P** the one before, and **Escape** closes the box. A screen reader
  reads it out. The keys can be changed in `edge://extensions/shortcuts` or `chrome://extensions/shortcuts`.

## The calm view (a trial, version 1.6.0)

One message or article at a time, over the page, with everything else gone. The page is not changed, and is where it was when you close.

- **Open it:** the button in the settings window, **Alt+Shift+C**, or right-click and choose **Open in calm view**. It takes the
  words you have selected. With none selected, it takes the message under the pointer (right-click) or the longest text on the screen.
- **Focus:** click a part, or use the Down and Up keys. The other parts fade. The foot says "4 of 12".
- **Aa:** theme, text size, spacing, letters, and marks (none, one or two in each part). Which ones is the choice in the settings window. Kept in this browser.
- **Listen:** reads the part in focus with a voice on this computer. Voices that send the words to a server are never used.
- **"All the words are here"** shows only after every word was compared with the page. If something is missing, it says so.
- **Not read:** the page's buttons and menus. A picture or a formula is named, not shown.
- **Not for PDFs.** Nothing read is saved or sent.

How it works: `calm.js`, `src/calm-read.js` and `calm-themes.js` (made from the style guide by `tools/make_calm_themes.py`).
Checks: `tools/check_calm.py`.

## Reading a PDF

Browsers show PDFs in a reader of their own, which an extension can't mark. So this extension has its own PDF reader.

**A PDF you are looking at on the web**
1. Press the extension's button in the toolbar.
2. Press **Open with marks**. The PDF opens in a new tab with its words marked. The first tab stays as it was.

**A PDF on this computer**
1. Press the extension's button, then **Choose a PDF file**.
2. Choose the file, or drop it on the page. No browser setting has to be changed.

**In the reader**
- The bar at the top has the number of marked words with arrows to go through them, the page number, Smaller, Bigger,
  Fit width and Find. How many to mark is set in the settings window, as for web pages.
- Keys: **Alt+Shift+N** and **Alt+Shift+P** for the next and previous mark, **Ctrl+F** to find, **Ctrl** with **+**,
  **-** and **0** for the size, and the arrow and page keys to move.
- Words can be selected and copied.

**What it can't do**
- **A scan** (a picture of a page) has no words to read. The reader says so.
- **A PDF locked with a password** can't be opened here. The reader says so.
- **Forms** can be read, not filled in. To fill in, print or save, press **Open the original**.
- **A PDF shown inside a web page:** open it in its own tab first, then press the button.
- A few old government forms only work in Adobe Reader. The reader says so.

**Where the PDF goes:** nowhere. A file from this computer is read in the browser. A PDF from the web is taken from its
own address by its own tab, usually from the browser's store of recent files, so at most the same site is asked for it
again. Scripts inside a PDF are never run.

**Permissions:** the reader needs none of its own. It was planned with a right to read sites, but handing the PDF over
from its own tab made that unnecessary.

## How it stays out of the way

- **The page is never changed.** Marks are drawn with the browser's highlight feature (`CSS.highlights`), not by
  wrapping words, so page scripts keep working and copied text is exactly the page's own.
- **Never read or marked:** text boxes, password boxes, code, anything being edited, buttons, and hidden parts.
- **Pages that change** (mail, chat) are watched, and only the changed parts are read again. Marks don't change the
  page, so this can't loop.
- **Fast and small:** the finder needs no word tables, only an 18 KB list, so it runs right in each page. It starts in
  about a thousandth of a second and reads a 57,000-word page in about 35 thousandths, in short turns so the page
  never stalls. Marks appear as soon as the page is ready.
- **Permissions:** only `storage` (for the settings). It runs on `http` and `https` pages, which is why the browser
  says it can "read and change" sites: it reads the text to find risky words, and changes nothing. No network calls,
  no tracking, no account.

## Changing the settings list

The settings window's rows and the marking both come from `levels.js`: change the list there and nowhere else. Never change a
`name` there: it is what browsers have kept. A reader who chose before keeps their choice; one who never chose gets the new start.
Checks: `tools/check_reason.py`.

## Why marks aren't in the Tab order

Putting every mark in the Tab order would add stops to every page and change how pages work for keyboard users, so
the keyboard way is the two keys above instead (agreed 2026-12-22).

## Files

| File | What it does |
|---|---|
| `manifest.json` | What the browser needs to know: name, the one permission, the parts below, the keys |
| `content.js` | Reads a page's text, finds the words, draws the marks, shows the look-alike box |
| `levels.js` | The settings list (the rows in the settings window) |
| `pdf/reader.html`, `pdf/reader.js`, `pdf/reader.css` | The PDF reader |
| `pdf/lines.js` | Joins a PDF's loose pieces of text into sentences: lines, words cut by a hyphen, columns |
| `pdf/pdfjs/` | Mozilla's PDF.js, one fixed version, kept as it came |
| `pdf/get-pdfjs.py` | Fetches that version again and checks its fingerprint (only for moving to a newer one) |
| `background.js` | Passes the keyboard keys to the page |
| `marks.css` | The look of a mark |
| `popup.html`, `popup.js` | The settings window (style guide parts from `styleguide.css`) |
| `make.py` | Puts the finder (`src/word-finder.js`) and the list (`src/turn-words.txt`) into `lib/` |

## Checks for the PDF reader

- `node test/pdf-lines.test.js`: joining the text.
- `python tools/check_pdf.py` (Edge) and `python tools/check_pdf.py chrome`: the whole reader in a real browser, with
  PDFs the check makes itself.

## Credits and licences

- **PDF.js** 6.5.438 by Mozilla and others, in `pdf/pdfjs/`: the Apache 2.0 licence (`pdf/pdfjs/LICENSE`). The
  decoders and fonts that come with it have their own licence files beside them. It adds about 4.7 MB.

- The extension's own code: the MIT licence (`LICENSE` at the top of the repository).
- **The word list** (`src/turn-words.txt`, copied into `lib/`) was picked from word counts of the writing of the
  **Wikibooks** and **Tatoeba** writers, and is shared under the **Creative Commons Attribution-ShareAlike 4.0**
  licence (https://creativecommons.org/licenses/by-sa/4.0/). Where it comes from: `TABLES-LICENCE.md` at the top of
  the repository.
- `styleguide.css`: a copy of the maker's style guide (version 2.2.0), MIT.
