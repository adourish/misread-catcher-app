/* The settings list, in one place: the settings window shows these rows, and the page marks by them.
   To change what the reader can choose, change this list only.
   - name:  what is kept in the browser, in settings files and in the feedback form. Never change one: a reader's choice would be lost
   - says:  the words shown, when they differ from the name. "Fewer marks" was the start until 1.7.0 and isn't the fewest any more
   - good:  true marks only what has a good reason (src/good-reason.js), out of what "more" finds
   - how:   what the finder is asked for (MisreadFinder.turns(...).find(text, how)): "more" leaves out places where the
            look-alike plainly doesn't fit; "every" marks every word on the list, and the letter-swap words (src/swap-words.txt)
   - help:  the dim line under the name */
self.MC_LEVELS = [
  { name: "Only with a good reason", how: "more", good: true, help: "A \"not\" or a limit, a warning, a deadline, a dose, something urgent. Some are missed, so read the rest too" },
  { name: "Fewer marks", says: "More marks", how: "more", help: "Also other things to do, dates, amounts, names, and words that look like their opposite" },
  { name: "Catch more", says: "Most marks", how: "every", help: "Marks every word that could turn the sentence round, and some with two letters swapped, such as trail and trial" }
];
/* The start, for anyone who has never chosen. A choice is kept only when it is made, so "Fewer marks" in the browser means the
   reader pressed it, or brought in a settings file: it stays. */
self.MC_START_LEVEL = "Only with a good reason";

/* How a mark looks. The page draws by bold and tint; a careful word always keeps its dashed underline. */
self.MC_STYLES = [
  { name: "Bold and tint", bold: true, tint: true },
  { name: "Bold", bold: true, tint: false },
  { name: "Tint", bold: false, tint: true }
];
self.MC_START_STYLE = "Bold and tint";

/* The kinds of keyword, in the order the settings window lists them (src/keywords.js gives the kind). */
self.MC_KINDS = [["do", "To do"], ["careful", "Careful"], ["when", "When"], ["money", "How much"], ["who", "Who"]];
