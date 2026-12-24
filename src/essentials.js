// "Just the essentials": the rules for the calm setting. What to do comes from version 2 (rules-2.js), careful words from
// version 1 (word-finder.js), and a time or an amount is marked only in a sentence that has something to do.
//   const E = MisreadEssentials.make(finder, SkimWords, MisreadRules2)
//     finder: the version 1 finder in use, with the reader's own pairs if there are any. It is asked for "more" ("Fewer marks").
//   E.find(text, { reader, before })  gives marks in reading order, never overlapping:
//     { at, end, kind: "do" | "careful" | "when" | "money", rank, strong: [[from, to]...] } and
//       do:           not (true for "do not use it"), inside (careful words within the phrase: { at, end, word, for })
//       when, money:  of (where its thing to do starts, so the two can be shown and dropped together)
//       careful:      word, for, mark (the finder's own mark, for the tip)
//     rank: which to keep when there are too many. 1 to do, 2 "do not ..." and words such as "not", 3 other careful words.
//     reader: MisreadRules2.about(the whole page's text), worked out once.   before: for a list item, the line above the list
//     ("You can:"), so that choices are not marked as things to do.
//     matters: the reader's switch "Dates and money that matter", on unless it is false. On: also marks appointments, deadlines,
//     renewals, how often to take a medicine, and prices, fees and fines, with nothing to do beside them.
//   MisreadEssentials.danger(the whole page's text)  whether the page must be read in full: { emergency, medicine, words }.
//   E.limit(marks, most)  gives { show, held }: every thing to do, time and amount, and at most that many careful words (best
//     rank first). held is how many careful words were left out, for the window to say.
// No AI, no network, no page code. How well it does: paper/essentials.md.
"use strict";
(function (root) {
const TURN = /^(?:not|cannot|can['’]t|never|without|no)$|n['’]t$/i, DUE = /\b(?:due|deadline|no later than|must|needs? to|has to|have to)\b/i;
// Appointments and other times to turn up, deadlines, and renewals or payments that happen by themselves
const EVENT = /\b(?:appointments?|meet(?:ing|s)?|visit(?:s|ing)?|clinic|class(?:es)?|lessons?|party|sessions?|trip|tour|interview|surgery|exams?|tests?|hearing|court|deliver(?:y|ed|ing)|collect(?:ion|ed)?|closed?|closes|shut|off|held|join us|arrive|arrival|depart(?:s|ure)?|leaves?|flight|check[- ]?in|check[- ]?out|opens?|opening|starts?|starting|begins?|beginning|rehearsals?|practice|concert|games?|match|workshop|inspection|takes? place|scheduled|booked|expect(?:ed)?|polls?|vot(?:e|ing)|back (?:by|at|on)|moves? to|moved to|doors|supper|dinner|lunch|reunion|service|work will|crew|engineer|pick-?up|down for|train|bus|shift|retakes?|space on|in place|needed|wanted|warm-?up|next update|results?|postmarked|deposited|early)\b/i;
const LIMIT = /\b(?:by|before|until|till|due|deadline|no later than|within|expires?|runs? out|ends?|last day|cut-?off|at least|in advance)\b/i, RENEWS = /\b(?:renews?|renewal|expires?|billed|charged|taken|debited|payable|paid|payments?|due|goes up|rises?|increases?|changes?|effective|trial|refunds?|penalty|late fee|interest)\b/i;
const LASTS = /\b(?:pain|fever|temperature|symptoms?|rash|hives|better|worse|last(?:s|ed)?|doctor|gp|late|overdue|return|refund|change|cancel|repeat|again|review|check|notice|see you|back|before|due|report)\b/i;
const STILL = /\b(?:expires|ends|renews|closes|starts|begins|opens|runs out|due|departs|leaves)\b/i;   // still to come, whatever else the sentence says
const PRICE = /\b(?:pay|pays|payment|fees?|fines?|fined|costs?|charges?|charged|price|owe|owed|due|penalty|deposit|refund|premium|total|rent|bill|billed|each|per)\b/i;
const GONE = /\b(?:was|were|had|did|went|came|last (?:week|month|year|night)|ago|yesterday|founded|installed)\b/i, AHEAD = /\b(?:will|must|please|due|need|needs|should|is|are|can|may|if|['\u2019](?:ll|re|s))\b|['\u2019](?:ll|re)\b/i, STAMP = /\b(?:review(?:ed)?|updated|published|dated|sent|copyright|issued|placed)\b[^.]{0,12}$|^\s*(?:notice )?date:?\s*$/i;
// ---- Pages that must be read in full ----
// Rules never catch everything, so when a text tells its reader what to do in an emergency, or how to take a medicine, the
// screen should say "This page has medical or emergency instructions. Read all of it." and show the usual marks.
// Built to be spoken too often rather than too seldom. Gives { emergency, medicine, words: [what it saw] }.
const EMERGENCY = [
  /\b(?:call|dial|ring|phone|contact)\s+(?:the\s+)?(?:emergency services|an? ambulance|for an ambulance|999|911|112|nhs 111|111|poison (?:control|help|cent(?:er|re))|the poison[a-z ]*|the (?:gas|emergency|crisis)[a-z ]*(?:line|number|service)|the police|the fire (?:brigade|department|service))\b/i,
  /\b(?:999|911)\b/, /\bambulance\b/i, /\ba&e\b|\bemergency (?:room|department|help|care|services?|medical|treatment)\b/i, /\bpoison (?:control|help|cent(?:er|re))\b/i,
  /\b(?:get|seek|need|needs)\s+(?:immediate |urgent |emergency |prompt )*medical (?:help|treatment|care|attention|advice)\b/i, /\burgent (?:gp )?appointment\b|\burgent(?:ly)? (?:advice|medical|care|help)\b|\bimmediate action required\b/i,
  /\b(?:call|see|tell|contact|speak to|talk to|ask) (?:your |a |the )?(?:doctor|gp|vet|pharmacist|midwife|nurse|dentist|health(?:care)? (?:provider|professional))\b[^.]{0,80}\b(?:immediately|right away|straight ?away|at once|as soon as possible|urgently|the same day|within (?:24|a few) hours)\b/i, /\b(?:immediately|right away|straight ?away|at once|urgently)\b[^.]{0,60}\b(?:doctor|gp|vet|pharmacist|hospital)\b/i,
  /\bevacuat\w*|\btake shelter\b|\bmove to higher ground\b|\bleave (?:the (?:building|house|area|home)|your home|immediately|at once)\b|\bget (?:out|away from|indoors)\b|\bgo (?:indoors|inside)\b|\bleave the (?:water|pool|beach)\b|\bstay (?:indoors|inside|away from|out of)\b/i, /\b(?:thunder|lightning|tornado|hurricane|flood(?:s|ing|ed)?|wildfire|storm|heat ?wave|blizzard)\b/i, /\bmedical equipment\b|\boxygen\b/i, /\b(?:germs|food poisoning|safe temperature|165 degrees|undercooked)\b/i, /\bsee (?:your|a) (?:gp|doctor)\b[^.]{0,60}\b(?:if|when|without)\b/i, /\bsmell (?:of )?gas\b|\bgas (?:leak|smell)\b|\bcarbon monoxide\b|\bpower lines?\b/i,
  /\b(?:stop using|do not (?:use|eat|drink|plug|touch|turn on|light)|don['\u2019]t (?:use|eat|drink|touch|light))\b[^.]{0,120}\b(?:recall|fire|burns?|shock|chok\w+|contaminat\w+|bacteria|salmonella|listeria|unsafe|danger\w*|injur\w+|poison\w*|allerg\w+)\b/i, /\brecall(?:ed|ing)?\b/i, /\bboil (?:all |your |the |any )?(?:tap )?water\b/i,
  /\b(?:trouble|difficulty|struggling|hard) (?:to )?breath\w*|\bchest pain\b|\bunconscious\b|\bcollaps\w+|\bseizures?\b|\bheat ?stroke\b|\banaphyla\w+|\bsevere allerg\w+|\bsuicid\w+|\bharm(?:ing)? yourself\b/i
];
const DRUG = "(?:medicines?|medications?|tablets?|capsules?|pills?|dos(?:e|es|age)|inhalers?|antibiotics?|painkillers?|paracetamol|ibuprofen|aspirin|acetaminophen|insulin|injections?|ointment|eye ?drops?|drops|suspension|prescription|steroids?|vaccin\\w+|epipens?|auto-?injectors?|sachets?|cream|gel|lotions?|sedat\\w+|anaesthetic|anesthesia|supplements?|probiotics?|laxatives?|antihistamines?)";
const near = (a, b) => new RegExp("\\b" + a + "\\b[^.!?]{0,90}\\b" + b + "\\b|\\b" + b + "\\b[^.!?]{0,60}\\b" + a + "\\b", "i");
const MEDICINE = [
  near("(?:take|taking|taken|swallow\\w*|chew|crush|inhale|inject|appl(?:y|ied)|use|using|give|giving|given|gets?|stop|store|keep|finish|skip|miss(?:ed)?|double|shake|refrigerate|put|bring|send|pack|hand|repeat|renew|collect|side effects?|have|has|carry|spare|label(?:led|ed)?)", DRUG),
  /\b\d+(?:\.\d+)?\s?(?:mg|mcg|ml|micrograms?|milligrams?)\b/i, /\b(?:once|twice|(?:two|three|four|\d) times) (?:a|each|every) day\b|\bevery (?:four|six|eight|twelve|\d+) hours\b/i,
  /\b(?:do not|don['\u2019]t|nothing to|not to|stop) (?:eat|eating|drink|drinking)\b[^.]{0,80}\b(?:before|after|midnight|hours|test|operation|surgery|procedure|appointment)\b|\b(?:fast|fasting) (?:for|before|from)\b/i, /\bside effects?\b/i, /\boverdose\b/i,
  /\b(?:before|after) (?:your|the) (?:operation|surgery|procedure|scan|blood test|injection|vaccin\w+|sedation)\b/i
];
function danger(text, reader = true) {   // reader: MisreadRules2.about(text). An article only counts when it says whom to call
  const t = text.replace(/\s+/g, " "), seen = l => l.map(r => r.exec(t)).filter(Boolean).map(m => m[0].slice(0, 80)), e = seen(reader ? EMERGENCY : EMERGENCY.slice(0, 2)), m = reader ? seen(MEDICINE) : [];
  return { emergency: e.length > 0, medicine: m.length > 0, words: e.concat(m) };
}
function make(finder, skim, rules) {
  function find(text, opt = {}) {
    const flat = text.replace(/[\t\r ]/g, " "), reader = opt.reader === undefined ? rules.about(flat) : opt.reader;
    const two = rules.find(flat, { reader, lead: opt.before ? rules.leadOf(opt.before, true) : "", more: opt.more !== false }), out = [];
    for (const d of two) if (d.kind === "do") out.push({ at: d.at, end: d.end, kind: "do", rank: d.not ? 2 : 1, not: !!d.not, inside: [], strong: [[d.at, d.end]] });
    for (const { at, s } of rules.sentences(flat)) {
      const end = at + s.length, here = out.filter(d => d.kind === "do" && d.at >= at && d.at < end); if (!here.length && !(reader && DUE.test(s))) continue;
      for (const w of two) if ((w.kind === "when" || w.kind === "money") && w.at >= at && w.at < end) {
        const d = here.filter(d => d.at < w.at).pop() || here[0]; out.push({ at: w.at, end: w.end, kind: w.kind, rank: d ? d.rank : 1, of: d ? d.at : w.at, strong: [[w.at, w.end]] });
      }
    }
    if (opt.matters !== false && reader) for (const { at, s } of rules.sentences(flat)) {
      const free = x => !out.some(o => at + x.at < o.end && o.at < at + x.end), took = []; if (/\breview(?:ed)?(?: due)?:?\s*$/i.test(flat.slice(Math.max(0, at - 24), at)) || GONE.test(s) && !AHEAD.test(s) && !STILL.test(s)) continue;
      const nth = [...s.matchAll(/\b(?:(?:by|on|before|until|from) )?(?:(?:noon|midnight) )?(?:on )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day )?the \d{1,2}(?:st|nd|rd|th)\b(?! (?:floor|time|grade|century|birthday|anniversary|edition|place|of))/gi)].concat([...s.matchAll(/\b(?:by|before|until|at) (?:the )?end of (?:january|february|march|april|may|june|july|august|september|october|november|december)\b|\b(?:by|before|until) (?:the|your) (?:[a-z]+ ){1,3}(?:date|deadline)\b|\b(?:once|twice|(?:two|three|four|five|six|\d) times) (?:a|each|every) day\b|\b(?:at|by|before|after|until) (?:about )?(?:half (?:past )?|quarter (?:past|to) )?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})(?: o['\u2019]clock|(?=[.,;!?)](?!\d)|\s*$| (?:and|or|to|if|on|sharp)\b))|\bhalf (?:past )?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?! (?:hour|a|of|the))|\bin (?:about )?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+) (?:days|weeks|months)\b|\b(?:more|longer|less) than (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+) (?:hours|days|weeks|months)\b|\bup to (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+) (?:hours|days|weeks) (?:before|after)\b/gi)])
        .map(m => ({ at: m.index, end: m.index + m[0].length, nth: 1, dose: /day$/i.test(m[0]) && /times|once|twice/i.test(m[0]) }));   // "by the 20th", "by noon on Monday the 12th", "before the renewal date", "twice a day"
      const long = rules.times(s), own = nth.filter(n => !long.some(x => x.at <= n.at && x.end > n.end || x.at < n.at && x.end >= n.end));
      for (const x of own.concat(long.filter(x => !own.some(n => x.at < n.end && n.at < x.end)))) {
        const t = s.slice(x.at, x.end), before = s.slice(0, x.at), real = new RegExp("day|noon|night|jan|feb|mar|apr|may\\b|jun|jul|aug|sep|oct|nov|dec|\\d[:.]\\d\\d|\\d\\s?[ap]\\.?m|\\d/\\d", "i").test(t) || !!x.nth, day = /(?:day|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:the\s+)?\d|\d(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(t) || /(?:mon|tues|wednes|thurs|fri|satur|sun)day/i.test(t) && /\d\s?[ap]\.?m|\d[:.]\d\d/i.test(t);
        const clock = /\d[:.]\d\d|\d\s?[ap]\.?m\b/i.test(t);
        if (!free(x) || STAMP.test(before) || /^(?:today|now)$/i.test(t) || !real && !x.length && !/^(?:at|by)\s/i.test(t)) continue;
        const near = before.slice(-30) + t; let why = "";
        if (x.dose) why = "dose";
        else if (x.nth && /^(?:in|more|longer|less|up)\b/i.test(t)) why = LASTS.test(s) ? "length" : "";   // "lasts longer than 3 days", "repeat the test in six months"
        else if (x.length) why = /^(?:within|at\s+least|no\s+(?:later|more))\b/i.test(t) && (LIMIT.test(near) || RENEWS.test(s)) && !/\b(?:better|clears? up|stops?|die|goes? away|heals?|typically|usually)\b/i.test(s) ? "deadline" : "";
        else if (LIMIT.test(near)) why = "deadline"; else if (EVENT.test(s)) why = "event"; else if (RENEWS.test(s)) why = "renews"; else if ((day || x.nth || clock) && !GONE.test(s)) why = "date"; else if (/^(?:from|starting|until|by)\s/i.test(t) && !GONE.test(s)) why = "date";   // a full date in a text to its reader, with nothing in the past about it
        const place = why && /^,? (?:in|at) (?:(?:court)?room|gate|platform|door|desk|bay|ward|clinic|window|hall) [A-Z0-9]\w*(?:, [a-z]+ floor)?/i.exec(s.slice(x.end)); if (place) x.end += place[0].length;   // "at 9:30 a.m. in Courtroom 3, second floor"
        if (why) { out.push({ at: at + x.at, end: at + x.end, kind: "when", rank: 1, of: at + x.at, why, strong: [[at + x.at, at + x.end]] }); took.push(x); }
      }
      const costs = PRICE.test(s) || PRICE.test((/[^.\n]{0,40}:\s*$/.exec(flat.slice(Math.max(0, at - 42), at)) || [""])[0]) || /:\s*[$£€][\d,.]+\s*$/.test(s);   // "There's a $50 charge", "New roof: $3,400"
      if (took.length || costs) for (const x of rules.amounts(s)) if (free(x) && (took.length || /[$£€]|dollars|pounds|euros/i.test(s.slice(x.at, x.end))) && !/million|billion/i.test(s.slice(x.at, x.end))) out.push({ at: at + x.at, end: at + x.end, kind: "money", rank: 1, of: took.length ? at + took[0].at : at + x.at, why: took.length ? "beside" : "costs", strong: [[at + x.at, at + x.end]] });
    }
    if (opt.matters !== false) for (const w of two) if (w.kind === "money" && !out.some(o => w.at < o.end && o.at < w.end)) out.push({ at: w.at, end: w.end, kind: "money", rank: 1, of: w.at, why: "amount", strong: [[w.at, w.end]] });
    for (const m of finder.find(flat, "more").found) {
      const own = [m.at, m.at + m.len], over = ([a, b]) => out.filter(o => a < o.end && o.at < b), hit = over(own);
      if (hit.length) { if (hit[0].kind === "do") hit[0].inside.push({ at: own[0], end: own[1], word: m.word, for: m.for }); continue; }
      const c = skim.careful(flat, m, true), wide = !over([c.at, c.end]).length;   // "cannot use", or just "cannot" when the next word has a mark of its own
      out.push({ at: wide ? c.at : own[0], end: wide ? c.end : own[1], kind: "careful", rank: TURN.test(m.word) ? 2 : 3, word: m.word, for: m.for, mark: m, strong: [wide ? c.strong[0] : [Math.max(own[0], c.strong[0][0]), Math.min(own[1], c.strong[0][1])]] });
    }
    out.sort((a, b) => a.at - b.at || b.end - a.end);
    return out.filter((m, i) => !i || !out.slice(0, i).some(o => m.at < o.end && o.at < m.end));   // two careful words side by side: the first one's phrase holds both
  }
  function limit(marks, most) {
    const careful = marks.filter(m => m.kind === "careful"), best = new Set(careful.slice().sort((a, b) => a.rank - b.rank || a.at - b.at).slice(0, most));
    return { show: marks.filter(m => m.kind !== "careful" || best.has(m)), held: careful.length - best.size };
  }
  return { find, limit };
}
const api = { make, danger };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadEssentials = api;
})(typeof self !== "undefined" ? self : this);
