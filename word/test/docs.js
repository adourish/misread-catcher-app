/* Made-up documents for testing the Word panel, as Word hands them over: one string per paragraph. A heading, a list
   item and each table cell are paragraphs of their own (Word leaves the bullet or number out of a list item's text).
   No real document is used. */
(function (root) {
  const short = ["Water from the garden tap is unsafe to drink until the pipes are flushed."];

  const headings = [
    "Moving day checklist",
    "Before the van comes",
    "Label every box with the room it goes to. Do not pack the kettle until the last morning.",
    "On the day",
    "The lift is unavailable after six, so large items cannot go up late. Keep the keys without a tag in your pocket.",
    "After the move",
    "The old meter reading is not needed if the new supplier already has it."
  ];

  const lists = [
    "Swimming club: what to bring",
    "A towel and a spare pair of socks",
    "Goggles, which are not lent out at the poolside",
    "A padlock: lockers without one are unsecured",
    "Never leave valuables on the benches",
    "Steps for a new member",
    "Fill in the form at the desk.",
    "Show a photo card; members cannot swim before this is done.",
    "Collect a wristband, which is non-transferable."
  ];

  const tables = [
    "Room booking rules",
    "Room", "Rule", "Notes",
    "Hall", "Food is allowed", "Drinks without lids are unsuitable near the piano",
    "Studio", "Shoes are not worn on the sprung floor", "Socks only",
    "Kitchen", "Do not leave the oven on", "The hob is unreliable on the left side",
    "Cancelling is free up to a week before."
  ];

  // The same word twice in one paragraph, to check the panel goes to the right one.
  const twice = [
    "You cannot park in front of the gate, and you cannot leave bikes by the door either.",
    "The path is not lit and the steps are not even, so take a torch."
  ];

  // About 3,000 words: varied paragraphs, repeated with small changes, as in a long report.
  const parts = [
    "The community garden opens on Saturdays from nine. Tools are kept in the green shed, which is unlocked by the first volunteer to arrive.",
    "Watering cans are shared. Please do not take them home, and return them to the rack without leaving water inside.",
    "Some plants in the herb bed are inedible, and they are labelled with a white tag. Children cannot pick from that bed.",
    "Compost from the left bin is ready to use. The right bin is incomplete and should not be emptied yet.",
    "The tap near the gate is unsafe for drinking because the pipe is old. Bring your own bottle.",
    "Plots are given out in spring. A plot left untidy for a month may be given to the next person on the list.",
    "Meetings are held on the first Monday of the month, and anyone may come. Minutes are posted on the shed door."
  ];
  const long = ["Community garden handbook"];
  for (let i = 0; long.join(" ").split(/\s+/).length < 3000; i++) {
    long.push("Section " + (i + 1));
    for (const p of parts) long.push(p.replace("Saturdays", i % 2 ? "Sundays" : "Saturdays"));
  }

  const plain = ["Thank you for coming to the book swap. Bring two books and take two home. Tea is on the table by the window."];

  const DOCS = { short, headings, lists, tables, twice, long, plain };
  if (typeof module === "object" && module.exports) module.exports = DOCS; else root.FAKE_DOCS = DOCS;
})(typeof self !== "undefined" ? self : this);
