// Where the try-it page sends feedback. The only file to change when the real form or repository is ready.
// The form is published.
window.TRY_SETTINGS = {
  version: "try-1",


  // The Google Form: its prefill address (up to and including "viewform") and the entry id of each question in FORM.md.
  form: {
    url: "https://docs.google.com/forms/d/e/1FAIpQLSew_EaeJtO5C25sLu4AxHtVgcvqzM0FuLdTQNCKIbEA7nw9nw/viewform",
    fields: {
      setting: "entry.1227369588",   // 1 Which marks setting did you use most?
      small: "entry.477253834",     // 2 Small words
      letter: "entry.1004392194",    // 3 One letter different
      front: "entry.863115173",     // 4 A front part such as un-
      ending: "entry.621850663",    // 5 Word endings
      plain: "entry.1772310862",     // 6 Messages with no trick
      helped: "entry.1015310329",    // 7 What helped?
      inTheWay: "entry.839349665",  // 8 What got in the way?
      version: "entry.407241797"    // 9 Page version
    },
    // The exact words of each choice in question 1.
    settingWords: { more: "Fewer marks", every: "Catch more", none: "I didn't try the marks" }
  },

  // The GitHub issue: the repository must be public for people outside the project to open one, so the choice is
  // hidden until shown is set to true.
  github: { shown: false, repo: "adourish/misread-catcher", label: "feedback" }
};
