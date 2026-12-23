# Misread Catcher for Word

A side panel in Word that lists the words in your document that a reader could take for a look-alike that turns the
sentence round ("unsafe" read as "safe", "cannot" read as "can"). Choose a word in the list and Word moves the cursor
to it. Same word finder (version 1, frozen), same two settings and same wording as the browser extension.

**Status:** built and tested with a stand-in for Word. Not yet loaded into Word itself: that needs the maker's yes to
the steps under "Switching it on".

## How it stays out of your document

- **It only reads.** The manifest asks Word for `ReadDocument` permission, so Word itself refuses any change from the
  add-in. The panel never inserts, deletes, formats, highlights or underlines text, and stores nothing in the document
  (no document settings, custom properties or hidden marks).
- **Choosing a word only moves the cursor** (`range.select()`). The selection is not saved in the file.
- **Why a list and not underlines:** Word has an annotation feature (critique underlines, WordApi 1.7) that draws
  underlines without changing the text. Microsoft's pages don't say whether those are saved into the .docx or mark the
  document as changed, and on some licences they silently draw nothing
  ([office-js issue 4953](https://github.com/OfficeDev/office-js/issues/4953)). So this first version uses the list
  only. Underlines can be tried later on a made-up document, checking the file before and after.
- **Settings** (Fewer marks or Catch more) are kept in the panel's own browser storage, not in the document.
- **The add-in's own code sends nothing.** Microsoft's own library, Office.js, makes its own usage-report calls to
  Microsoft (seen on the live page, 2026-12-22). It loads from Microsoft's address
  (`appsforoffice.microsoft.com`): Microsoft requires that for add-ins. Word itself also fetches the panel's files
  from wherever they are hosted.
- **Closing the panel leaves nothing behind**, because nothing was written.

## What it reads

The main text, including headings, list items and table cells (each is a paragraph of its own). It does not read
headers, footers, footnotes, comments or text boxes. In a table, Word also hands over an empty paragraph at the end of
each row; the panel skips empty paragraphs.

If you edit the document after checking, choosing a word says "The document has changed since it was checked" and
selects nothing, until you press **Check the document** again.

## Files

- `taskpane.html`, `taskpane.js`: the panel.
- `core.js`: finding the words and wording the tips, with no Word needed (tested on its own).
- `manifest.xml`: tells Word the add-in's name, where the panel is, and its read-only permission. Its addresses point
  at the public site's `word/` folder.
- `assets/`: the icons. `make_icons.py <picture.svg>` makes them from the extension's chosen icon, so both match.
- `make.py`: fills `lib/` with the finder and word list (from tag `v1`) and the settings list and style guide (from
  `extension/`). `lib/` is not kept in git.
- `test/`: `docs.js` (made-up documents: short, headings, lists, a table, a long one of about 3,000 words, the same word
  twice in a paragraph, and one with nothing to list); `fake-office.js` (the stand-in for Word, which refuses
  anything but reading and selecting); `panel.mjs` (the browser test); `make_docs.py` (the same documents as real
  .docx files); `word-read.ps1` (reads those files in a hidden Word, read-only, to check Word sees the same paragraphs).

## Test it

    python word/make.py --ref v1
    python -m http.server 8791 --bind 127.0.0.1          (from the repository root)
    node word/test/panel.mjs

It checks, for every made-up document and both settings: the list matches the finder; every "not" says it is easy to
skip; choosing each word selects exactly that word (also when the same word is in a paragraph twice); Catch more lists
at least as many as Fewer marks; the panel asks Word for nothing but reading and selecting; nothing is sent anywhere;
no page errors. Also Next and Previous, the edit warning, the remembered setting, the light theme, button sizes and the
message outside Word.

## Switching it on (needs the maker's yes)

Every way of loading an add-in needs the panel at a secure (https) web address. There are two ways to get one:

- **Recommended: the public site.** Put the panel's files in the `word/` folder of https://adourish.github.io/misread-catcher/
  with `python try/publish.py --with-word --out <folder>` (the clean copy: only the panel's own files, with the
  private-word check). No certificate is needed, because the site already has a trusted one. The panel's files are
  public, like the try-it page. Your documents never go there.
- **Not recommended: your own computer** (`https://localhost`). This needs a development certificate added to Windows'
  trusted list for your account, which weakens a security check, and it runs out after 30 days.

Then load it into Word, least invasive first:

1. **Word on the web: nothing on the computer changes.** Short numbered steps: `word/WEB-STEPS.md`. Open a made-up document in Word on the web, choose **Home >
   Add-ins > More Settings** (or **Advanced**) **> Upload My Add-in**, and pick `word/manifest.xml`. To remove it: the
   same dialog, or clear the browser's site data. Only use made-up documents.
2. **Desktop Word, if it offers "Upload My Add-in"** under **Home > Add-ins > Advanced**. Microsoft documents this only
   for Word on the web, so check whether your Word shows it. If it does, it changes nothing else.
3. **Desktop Word, through a shared folder.** Make a folder (for example `C:\misread-catcher-addin`), share it with
   your own account only, and put `manifest.xml` in it. In Word: **File > Options > Trust Center > Trust Center
   Settings > Trusted Add-in Catalogs**, add `\\<this computer's name>\misread-catcher-addin`, tick **Show in Menu**,
   press OK, and restart Word. Then **Home > Add-ins > Advanced > Shared Folder > Misread Catcher**.
   - What changes: one shared folder, and one entry in Word's Trust Center (stored under
     `HKEY_CURRENT_USER\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs`).
   - To remove it: take the entry out of Trusted Add-in Catalogs, stop sharing the folder, and clear Word's add-in
     cache (`%LOCALAPPDATA%\Microsoft\Office\16.0\Wef\`, with Word closed).
4. **Developer sideloading:** one registry value under `HKEY_CURRENT_USER\Software\Microsoft\Office\16.0\WEF\Developer`
   pointing at the manifest. Simple, but hidden from Word's own settings, so it is easy to forget. Not recommended.

## Later

Checking your own writing for words others may misread (not started).
