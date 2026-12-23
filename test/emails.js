// Made-up emails for the keyword rules: every name, place and event here is invented. Never paste a real email here.
// Each has the asks a reader should not miss (want) and phrases that must stay unmarked (not).
"use strict";
module.exports = [
  {
    name: "class party",
    text: `Hi everyone,

Our winter class party is on Friday, January 9 from 2:00 to 3:30 pm in Room 12. Each family must bring at least one dish to share, and please label anything that has nuts. Feel free to bring anything else you think the children will enjoy. Paper plates and cups are covered by the class fund.

If you want to bring them, board games are welcome too. Parents need to sign in at the front desk when they arrive. All volunteers should arrive by 1:30 to help set up.

Thank you,
Ms. Rivera`,
    want: ["do: bring at least one dish", "do: label anything that has nuts", "do: sign", "do: arrive", "when: on Friday, January 9", "when: from 2:00 to 3:30 pm", "when: by 1:30"],
    not: ["Feel free to bring", "If you want to bring"],
  },
  {
    name: "dentist reminder",
    text: `This is a reminder of your visit with Dr. Okafor on Tuesday, February 3 at 10:15 am. Patients are required to fill out the health form before the visit. Everyone must wear a mask in the waiting room. If you need to cancel, call us at least 24 hours ahead or a $25 fee applies.`,
    want: ["do: fill out the health form", "do: wear a mask", "when: at least 24 hours", "money: $25"],
    not: ["need to cancel"],
  },
  {
    name: "building notice",
    text: `Dear residents,

The water will be off on Wednesday from 9 am until noon while pipes are replaced. Every resident should store some water the night before. Tenants are asked to move cars out of the back lot by 8 am. Residents who park there will be towed at their own cost.

You can pick up a free water jug from the office if you like.

The building team`,
    want: ["do: store some water the night", "do: move cars out", "when: on Wednesday", "when: from 9 am until noon", "when: by 8 am"],
    not: ["You can pick up"],
  },
  {
    name: "team update",
    text: `Hi all,

Quick update on the launch. The new date is March 14. Each team lead needs to send their final slides to me by Thursday. Everybody has to finish the safety course before the launch, it takes about 20 minutes. We also need to book the big room for the review.

If anyone wants to help with the demo, let me know. Otherwise, nothing changes for you this week.

Thanks,
Sam`,
    want: ["do: send their final slides", "do: finish the safety course", "do: book the big room", "when: by Thursday"],
    not: [],
  },
  {
    name: "club newsletter",
    text: `The garden club met last Saturday and planted forty new bulbs along the path. The spring show will be held in April, and the judges were very pleased with last year's entries. Our thanks go to everyone who helped clear the leaves. The library has kindly lent us their hall again, and tea will be served after each talk. Members say the new seed swap was the highlight of the year so far.`,
    want: [],
    not: [],
  },
];
