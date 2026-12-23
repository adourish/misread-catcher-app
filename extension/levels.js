/* The settings list, in one place: the settings window shows these rows, and the page marks by them.
   To change what the reader can choose, change this list only.
   - name:  the words shown
   - how:   what the finder is asked for (MisreadFinder.turns(...).find(text, how)): "more" leaves out places where the
            look-alike plainly doesn't fit; "every" marks every word on the list, and the letter-swap words (src/swap-words.txt)
   - help:  the dim line under the name */
self.MC_LEVELS = [
  { name: "Fewer marks", how: "more", help: "Leaves out places where the look-alike plainly doesn't fit" },
  { name: "Catch more", how: "every", help: "Marks every word that could turn the sentence round, and some with two letters swapped, such as trail and trial" }
];
self.MC_START_LEVEL = "Fewer marks";

/* How a mark looks. The page draws by bold and tint; a careful word always keeps its dashed underline. */
self.MC_STYLES = [
  { name: "Bold and tint", bold: true, tint: true },
  { name: "Bold", bold: true, tint: false },
  { name: "Tint", bold: false, tint: true }
];
self.MC_START_STYLE = "Bold and tint";

/* The kinds of keyword, in the order the settings window lists them (src/keywords.js gives the kind). */
self.MC_KINDS = [["do", "To do"], ["careful", "Careful"], ["when", "When"], ["money", "How much"], ["who", "Who"]];
