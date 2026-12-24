// Is there a good reason to mark this? For the choice "Only with a good reason" in the settings window, where the extension starts.
// Why: a mark that isn't needed can cost understanding, and every mark says "the rest matters less". So a word is marked only
// when missing it would change what the reader does. This file finds nothing itself. It is given what the other rules
// found, and says yes or no to each, so with it on nothing is marked that those rules don't know.
//   const G = MisreadReason.make(MisreadRules2, MisreadChunks.ends), g = G.look(text, { reader, before, dos })
//     reader, before: as for chunks.js.   dos: the things to do found in this text, { at, end }, for judging times and amounts beside them
//   g.careful(m)   one of the word finder's marks: { at, len, word, for, kind, skip }
//   g.span(a)      a thing to do or not to do: { at, end, kind: "do" | "not", strength, why }
//   g.binds(m)     yes to a rule for anyone ("must not be moved") or a "not" about losing or getting back, also in a text that never says "you"
//   g.key(k)       a keyword from usual-marks.js: { at, end, kind: "do" | "when" | "money" | "who", not, why }
// Yes to: "do not", "never", "only" and other limits on the reader; a warning about health, money, safety or losing something;
// a deadline, an appointment, an amount or a dose to act on; something urgent.
// No to: a plain order with nothing at stake; a date, an amount or a name that is only mentioned; a look-alike where a slip
// would hardly matter; a "not" in a story or about the writer.
// No AI, no network, no page code. What it leaves out, counted: paper/good-reason.md.
"use strict";
(function (root) {
const any = (...l) => new RegExp("\\b(?:" + l.join("|") + ")\\b", "i");
// ---- What can go wrong. One list for each kind of harm the choice is about, and nothing else. They are only read beside
// something the other rules have already found, so a word here never makes a mark by itself ----
const STAKE = any(
  // health and safety: what to call, what happens to a body, and what the danger is
  "999", "911", "112", "ambulance", "emergency", "poison\\w*", "toxic", "overdos\\w+", "allerg\\w+", "bleed\\w*", "burn(?:s|ed|t|ing)?(?! calories| fat| off)", "scald\\w*", "chok(?:e|es|ing)", "suffocat\\w+", "drown\\w*", "electrocut\\w+", "electric shock", "shock", "seizures?", "faint(?:s|ed|ing)?", "infect\\w+", "contaminat\\w+",
  "side effects?", "harm(?:s|ed|ful|ing)?", "injur\\w+", "hurts?", "fatal\\w*", "deadly", "die", "dies", "death", "kills?", "danger\\w*", "hazard\\w*", "unsafe", "at risk", "risks? (?:of|to|losing)", "serious(?:ly)? (?:ill\\w*|harm|problems?|side)", "(?:get|gets|make it|makes it|feel) worse", "life-threatening", "heart attack", "stroke", "pregnan\\w+", "reach of children",
  "fires?", "explo\\w+", "flammable", "gas leak", "carbon monoxide", "flood\\w*",
  // money, and trouble with the law
  "fined?", "fines", "penalt\\w+", "overdue", "late fees?", "charged", "debts?", "scams?", "fraud\\w*", "stolen", "illegal\\w*", "against the law", "prosecut\\w+", "arrested", "prison",
  // losing something: a right, a home, a place, a service, work, or things
  "los(?:e|es|ing)(?! weight)", "lost", "loss of", "forfeit\\w*", "evict\\w*", "repossess\\w*", "disconnected", "cut off", "expir(?:e|es|ed|ing)", "(?:be|is|are|get|been) (?:refused|rejected|denied|cancelled|canceled|deleted|removed|turned away|erased|wiped|overwritten|suspended|stopped)", "permanently", "(?:cannot|can['’]t|can not) be (?:undone|changed|recovered|reversed|replaced|restored)", "damag\\w+", "ruin(?:s|ed)?", "destroy\\w*");
// Telling or asking a doctor, with the case it is for: "Tell your doctor if you have asthma", "If it gets no better, see a nurse"
const CARE = /\b(?:tell|ask|call|see|contact|speak to|talk to|check with) (?:your|a|the|another) (?:\w+ or )?(?:doctor|gp|pharmacist|nurse|midwife|dentist|vet)\b/i, CASE = /\b(?:if|before)\b/i;
const NOW = any("immediately", "straight ?away", "right away", "at once", "as soon as possible", "asap", "urgent(?:ly)?", "without delay");
// A sentence that only says what happens if you don't, straight after what to do, belongs to it: "Unplug it first. You could get a shock."
const THEN = /^\W*(?:otherwise|if (?:(?:you|we) (?:do|have)(?: not|n['’]t)|not|it is not)|failure to|(?:this|it|they|that) (?:can|could|may|might|will)|you (?:can|could|may|might|will|['’]ll) )/i;
// ---- A time to act by, or be there at ----
const NTH = /\b(?:by|before|no later than|until) (?:the )?\d{1,2}(?:st|nd|rd|th)\b/i;   // "before the 5th": a day the time rules don't know
const AHEAD = /\b(?:at least|no less than) [\w ]{1,20}?(?:minute|hour|day|week|month)s? (?:ahead|before|in advance|early|earlier|beforehand|notice)\b|\b(?:minute|hour|day|week)s? (?:ahead|in advance|early|beforehand)\b/i;   // "ask at least ten days ahead", "come ten minutes early"
const DUE = /\b(?:by|before|no later than|within|due|deadline|last (?:day|date|chance)|expires?|closes?|ends?|have until|cut-?off)\b/i, DAYLESS = /^(?:for|every|in|after|about|at least|up to|more than)\b/i;
const YOURS = /\b(?:your?|you['’](?:re|ve))\b[^.;]{0,60}\b(?:appointment|interview|hearing|exam|flight|check-in|check-up|booked|scheduled|slot|surgery|operation|court)\b|\b(?:appointment|interview|hearing|exam|flight|surgery|operation)\b[^.;]{0,30}\b(?:for you|with you)\b/i;
const TOLD = /\b(?:please|must|need to|needs to|have to|has to|should|due|deadline|last day|expires?|closes?|you have (?:\w+ ){1,4}(?:to|from|after)|you have until|you['’]ll have)\b/i;
const OWED = /\b(?:pay|pays|paid|payable|payment|owe|owed|due|fee|fees|fine|fined|penalty|charged?|deposit|refund|repay|bill|rent)\b/i, CASH = /[$£€]\s?\d|\d\s?(?:dollars|pounds|euros)\b/i;
// ---- A dose ----
const MEDICINE = any("tablets?", "capsules?", "medicines?", "medications?", "doses?", "pills?", "inhalers?", "insulin", "antibiotics?", "painkillers?", "paracetamol", "ibuprofen", "aspirin", "\\d+ ?m[gl]"), OFTEN = any("\\d+ ?m[gl]", "one", "two", "three", "four", "half", "once", "twice", "daily", "\\d+", "every (?:day|morning|evening|night|\\w+ hours)", "same time", "miss(?:ed)?");
// ---- Whose "not" it is ----
const NO_DO = /^(?:(?:please|always|try to) )?(?:avoid|refrain from|stop (?!by\b|at\b|off\b|in\b|for\b)|(?:keep|stay) (?:away|out|off|clear)\b)/i;   // the same as "do not", in other words
const KIND = /^(?:please )?(?:do not|don['’]t|never|not)(?: to)? (?:worry|hesitate|mind|panic|feel|bother|be (?:afraid|shy|alarmed|put off|surprised|sorry)|get me wrong|forget|stress|you\b)/i;   // said to be kind
const TO_YOU = /\b(?:you|your)\b/i, WRITER = /(?:^|[,;:.]\s*|\b(?:and|but|so|because|that|if)\s+)(?:i|he|she|my \w+|his \w+|her \w+)\b(?:['’]\w+)?(?:\s+\w+){0,2}\s*$/i, WAS = /\b(?:was|were|did|had)\s*$/i;
// Whose limits count besides "you": the groups rules-2.js and asks.js know, as a notice says "Students can't ..." to its readers
const LIMIT = /\b(?:you|your \w+|everyone|everybody|anyone|parents|families|students|guests|members|residents|tenants|patients|staff|volunteers|visitors|attendees|participants|employees|players|children|kids|drivers|owners|passengers|customers|dogs|pets)\b(?:\s+\w+){0,2}?\s+(?:must|should|may|can|are|is)?\s*$/i;
const BARRED = /\b(?:cannot|can['’]t|can not|must not|mustn['’]t|may not|won['’]t|will not|not able to) be \w+(?:ed|en|t|n)\b|\b(?:is|are) (?:not|no longer) (?:usually |normally |always )?(?:suitable|recommended|accepted|allowed|permitted|covered|included|refundable|transferable|valid|safe|insured)\b|\b(?:is|are|will be|has been|have been) (?:\w+ )?(?:banned|forbidden|prohibited|off limits|cancelled|canceled)\b|\b(?:must not|mustn['’]t|should not|shouldn['’]t) (?!be (?:surprised|alarmed|afraid|worried)|worry|feel|need|matter|forget|take long|be long|lose (?:hope|heart|sight))|\bwe (?:cannot|can['’]t|can not|will not|won['’]t|do not|don['’]t|are not able to|are unable to) (?:also |now )?(?:accept|allow|take|refund|let|serve|admit|cover|collect|deliver|post|replace|exchange|hold|store|release|issue)\b/i;   // what can't be done, whoever it is said to: "Bikes cannot be carried on the coach", "We cannot accept cash"
const ONLY_IF = /\b(?:if|when|whenever|whether|unless|in case|so that)\b[^,;]{0,40}$/i, OTHERS = /\b(?:who|people|they|we|some|many)\b[^,;]*$/i;   // "If you cannot come, ring us": the "cannot" is only the case
// ---- A rule that binds anyone, and a "not" about losing or getting back. Whoever the sentence is about: "The tenant may not sublet the room" ----
// Read with the helping word first and short forms written out: "must not be moved", "does not cancel the order".
// "may not" is a rule only with something a person does or that is done to a thing; "it may not rain" is a guess.
const DEED = "(?:keep|bring|take|use|enter|copy|share|sell|smoke|park|sublet|let|rent|lend|transfer|assign|remove|move|alter|change|edit|modify|delete|destroy|disclose|publish|reproduce|distribute|record|film|photograph|display|carry|leave|store|install|build|attach|block|climb|swim|fish|camp|cook|drive|ride|vote|appeal|claim|return|exchange|cancel|withdraw|contact|visit|attend|eat|drink|feed|touch|wear|combine|swap|resell|borrow|reuse|give|hand|send|post|submit|sign)";
const DONE = "(?:kept|brought|taken|used|entered|copied|shared|sold|smoked|parked|sublet|let|rented|lent|transferred|assigned|removed|moved|altered|changed|edited|modified|deleted|destroyed|disclosed|published|reproduced|distributed|recorded|filmed|photographed|displayed|carried|left|stored|installed|built|attached|opened|closed|blocked|crossed|claimed|returned|exchanged|cancell?ed|withdrawn|touched|worn|combined|swapped|resold|borrowed|reused|given|handed|sent|posted|submitted|accepted|admitted|allowed|permitted|extended|reopened|resubmitted)";
const RULE = new RegExp(`^(?:(?:must|shall) not (?!worry|feel|need|matter|forget|lose (?:hope|heart|sight)|be (?:surprised|alarmed|afraid|worried))|may not (?:\\w+ly )?(?:${DEED}|be (?:\\w+ly )?${DONE})\\b|(?:is|are|be) not (?:\\w+ly )?(?:allowed|permitted|authori[sz]ed)\\b|will not be (?:allowed|permitted|admitted)\\b)`, "i"), CANT_BE = new RegExp(`^can not be (?:\\w+ly )?${DONE}\\b`, "i");
const SOME = "(?!need|have to|require)(?:\\w+ ){0,2}?", BACK = "(?:get|have|give|bring|claim|send|buy) (?:\\w+ ){1,3}back\\b(?! (?:to|up|in|into)\\b)", LOSES = "(?:cancel(?:l?ed)?|refund(?:ed|able)?|reimbursed?|undo|undone)\\b";
const STOPS = "(?:stop|end) (?:the|your|any) (?:\\w+ )?(?:payment|subscription|plan|contract|charge|bill|order|membership)s?\\b";
const LOSS = new RegExp(`^(?:do|does|will|shall|can|is|are|may) not ${SOME}(?:${LOSES}|${BACK}|${STOPS}|(?:repay|repaid|reversed?|retrieved?|recovered|restored?|renew(?:ed)?|cover(?:ed)?|paid|returned|replaced|compensated?)\\b|recover (?:the|your|any|it|them|lost|deleted)\\b|pay\\b(?! attention| heed))`, "i"), LOSS_SURE = new RegExp(`^(?:do|does|will|shall|can|is|are) not ${SOME}(?:${LOSES}|${BACK}|${STOPS})`, "i");
const TOLD_OF = /\b(?:said|says|asked|whispered|shouted|replied|thought|knew|told|felt|feared|swore|decided|was|were|had|did|could|would)\b/i, WHICH = /\b(?:that|which|who|if \w+|if the \w+|once \w+|when \w+)\s+(?:was|were|had)\b/gi;   // a story: "She knew she must not look". Not one: "Goods that were opened must not be sent back"
const SPOKEN = /^[^“”"]*[”"]\s*(?:\w+\s+){0,3}(?:said|asked|replied|whispered|shouted)\b/i;   // “They must not come in,” he said
const FULL = { cannot: "can not", "can't": "can not", "won't": "will not", "shan't": "shall not" };
const NEEDLESS = /^(?:not|n['’]t)?\s*(?:need|have to|be|mean|want|know|think|remember|see|find|imagine|believe|help|wait|like|always|yet|sure|only|just)\b/i;
// Words with an opposite front that change what you may do, owe or can count on: the ones rules-2.js keeps, less those that only describe ("unlikely", "unchanged")
const FRONT = any("unsafe", "unpaid", "uninsured", "unlicensed", "unsupervised", "untreated", "ineligible", "invalid", "nonrefundable", "unavailable", "unable", "illegal", "inedible", "unfit", "unsuitable");
// Limits from asks.js. The first are said to everybody they reach. The rest could be news ("the shop is closed"), so they need "you", or something at stake
const ALWAYS = new Set(["only order", "never", "not, no comma", "not to", "and not", "no this", "nobody may", "not allowed", "bad idea", "should be avoided", "only so many", "only one", "limit", "there is no", "item"]);

function make(rules, ends) {
  function look(text, opt = {}) {
    const flat = text.replace(/\s/g, " "), reader = opt.reader === undefined ? rules.about(text) : opt.reader, E = ends(text), at = [0, ...E], before = opt.before || "", dos = opt.dos || []; let firm = null;
    const nth = i => { let k = at.length - 1; while (k > 0 && at[k] > i) k--; return k; }, of = k => k < at.length ? flat.slice(at[k], k + 1 < at.length ? at[k + 1] : flat.length) : "", from = i => { const k = nth(i), lead = /^\s*/.exec(of(k))[0].length; return { k, start: at[k] + lead, s: of(k).slice(lead) }; };
    const late = (s, t) => t.some(x => DUE.test(s.slice(Math.max(0, x.at - 24), x.end))) || NTH.test(s) || AHEAD.test(s), saved = new Map(), known = k => { if (!saved.has(k)) { const s = of(k), t = rules.times(s); saved.set(k, { times: t, due: late(s, t), stake: STAKE.test(s) || CARE.test(s) && CASE.test(s) || THEN.test(of(k + 1).trim()) && STAKE.test(of(k + 1)), yours: YOURS.test(s), now: NOW.test(s) }); } return saved.get(k); };
    const lead = before && { due: late(before, rules.times(before)), stake: STAKE.test(before) };
    const quoted = i => !reader && ((flat.slice(0, i).match(/[“”"]/g) || []).length % 2 === 1);   // somebody speaking in a story

    function order(i, end) { return !KIND.test(flat.slice(i, end + 24)) && !quoted(i); }
    function binds(m) {   // a rule for anyone, or a "not" about losing or getting back, in any text
      const { start, s } = from(m.at), i = m.at - start, left = s.slice(0, i), w = m.word.toLowerCase().replace(/’/g, "'"), right = s.slice(i + m.len).replace(/^\s+/, ""), help = (/([a-z]+)\s+$/i.exec(left) || [])[1] || "";
      if (!/^(?:not|cannot|\w+n't)$/.test(w)) return false;
      const said = (w === "not" ? help + " not" : FULL[w] || w.slice(0, -3) + " not") + " " + right, who = w === "not" ? left.replace(/[a-z]+\s+$/i, "") : left;
      if (WRITER.test(who) || ONLY_IF.test(left) || TOLD_OF.test(left.replace(WHICH, "")) || quoted(m.at)) return false;
      return RULE.test(said) || reader && (CANT_BE.test(said) || LOSS.test(said)) || LOSS_SURE.test(said);
    }
    function careful(m) {
      if (SPOKEN.test(from(m.at).s.slice(m.at - from(m.at).start))) return false;
      if (!/^(?:small|front|swap)$/.test(m.kind)) return true;   // the reader asked for this one: a pair of their own, or an opposite
      const w = m.word.toLowerCase().replace(/’/g, "'"), { k, start, s } = from(m.at), i = m.at - start, left = s.slice(0, i), right = s.slice(i + m.len).replace(/^\s+/, "");
      if (m.kind === "swap" || w === "now" || w === "ever") return false;
      if (m.skip) { if (w === "never" && OTHERS.test(left)) return false; const a = /(?:\bplease )?\bdo\s+$/i.exec(left); return order(m.at - (a ? a[0].length : 0), m.at + m.len); }
      if (binds(m)) return true;
      if (!reader || WRITER.test(left.replace(/\b(?:is|are|was|were|am|do|does|did|has|have|had|will|would|can|could|should|may|might|must)\s*$/i, "")) || WAS.test(left) && !TO_YOU.test(s)) return false;
      if (m.kind === "front") return FRONT.test(w) && (w === "unsafe" || TO_YOU.test(s) || known(k).stake);
      if (known(k).stake && TO_YOU.test(s) && !/^(?:only|just|sure|know)\b/i.test(right)) return true;   // "You may not feel ill, but it can still kill you"
      if (NEEDLESS.test(right) && !/^be (?:refunded|covered|accepted|allowed|paid|insured|able|admitted|let|used|taken|left|given|kept|shared|sent|moved)\b/i.test(right)) return false;   // "you do not need to come": nothing to do differently that could hurt
      if (ONLY_IF.test(left) || w === "without") return false;
      if (/\b(?:important|essential|vital|crucial|make sure|be sure|ensure|remember|careful|note)\b[^.;:]{0,20}\byou do\s+$/i.test(left)) return true;   // "It's important you do not suddenly stop taking it"
      if (BARRED.test(s.slice(Math.max(0, i - 12), i + m.len + 30))) return true;
      firm = firm || rules.find(text, { reader, lead: before ? rules.leadOf(before, true) : "" }).filter(f => f.kind === "careful");
      return firm.some(f => f.at < m.at + m.len && m.at < f.end) && TO_YOU.test(s) || LIMIT.test(left) && (/^(?:can|must|should)/.test(w) || w === "not" && /\b(?:must|should|may|can)\s*$/i.test(left));   // "you cannot", "children must not"
    }
    function doing(a) {   // a thing to do: is there something at stake, or a time or an amount to act on?
      const { k, s } = from(a.at), q = known(k), said = flat.slice(a.at, a.end); if (/^(?:urgent|dose|deadline|booked)$/.test(a.why || "") || a.strength === 4 || reader && NO_DO.test(said)) return true;
      if (!reader && !q.stake) return false;
      if (q.due || q.now || q.stake || lead && (lead.due || lead.stake)) return true;
      if (q.times.some(t => at[k] + t.at >= a.at && at[k] + t.at <= a.end + 2 && !DAYLESS.test(of(k).slice(t.at)))) return true;   // "come at 5 pm on Friday": the time is part of what to do
      return CASH.test(said) || MEDICINE.test(s) && OFTEN.test(s);
    }
    function span(a) {
      if (a.kind === "unsure") return true;   // a switch of its own, off at first
      if (a.kind === "do") return doing(a);
      if (a.strength === 5) return order(a.at, a.end);
      if (a.m) return careful(a.m);
      const { k, s } = from(a.at), said = flat.slice(a.at, a.end); return ALWAYS.has(a.why) || TO_YOU.test(s) || BARRED.test(said) || a.why === "cannot" && (LIMIT.test(said.split(/\b(?:cannot|can['’]t|can not|must|may|should)\b/i)[0])) || known(k).stake;
    }
    function key(a) {
      if (a.kind === "do") return a.not ? order(a.at, a.end) : doing(a);
      if (a.kind === "who" || !reader) return false;   // a name is never a reason by itself
      const { k, s } = from(a.at), q = known(k), told = TOLD.test(s) || dos.some(d => d.at >= at[k] && nth(d.at) === k);
      if (a.kind === "when") return (DUE.test(flat.slice(Math.max(at[k], a.at - 24), a.end)) && told) || q.yours && !DAYLESS.test(flat.slice(a.at, a.end));
      return CASH.test(flat.slice(a.at, a.end)) && OWED.test(s) && (told || TO_YOU.test(s));
    }
    return { careful, span, key, binds };
  }
  return { look };
}
const api = { make, STAKE };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadReason = api;
})(typeof self !== "undefined" ? self : this);
