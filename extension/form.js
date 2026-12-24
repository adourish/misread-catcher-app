/* The Google form that "Send feedback" opens, filled in for the reader to check. The same form as the try-it page
   (try/settings.js, try/FORM.md). Only numbers and the pairs the reader ticked go in the address: never a sentence,
   page, site or the reader's own words unless they tick them.
   settings: the answers question 1 has. A level the form doesn't have is never sent as its answer: that question is left for
   the reader, and the level's name goes in "Page version", which takes any words. When the form gets the answer "Only with
   a good reason", add it to this list, and nothing else has to change.
   pairs: go into the open question "What got in the way?", with words in front that say what they are. */
self.MC_FORM = {
  url: "https://docs.google.com/forms/d/e/1FAIpQLSew_EaeJtO5C25sLu4AxHtVgcvqzM0FuLdTQNCKIbEA7nw9nw/viewform",
  setting: "entry.1227369588",   // 1 Which marks setting did you use most? (Fewer marks or Catch more)
  settings: ["Fewer marks", "Catch more"],
  version: "entry.407241797",    // 9 Page version: here the extension's version and the totals
  pairs: "entry.839349665"       // 8 What got in the way?
};
