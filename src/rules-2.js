// Version 2 of the word rules, in one file: the words a reader could miss or misread (careful), and what to do, when and
// how much. Plain rules: no AI, no network, no word tables. Version 1 (word-finder.js, keywords.js) stays as it is.
//   find(text, opt)  gives spans in reading order, never overlapping:
//     { at, end, kind: "careful" | "do" | "when" | "money", why (which rule), strong: [[from, to]] (the part to print bold),
//       not (do only: true for "do not use it"), word and for (careful only: the word, and what is left when it is missed: "" when the word is just gone) }
//   about(text)      true when a text talks to its reader (letters, notices, instructions), false for an article.
//     With one block of a page at a time, work this out once from the whole page and pass it on: find(block, { reader }).
"use strict";
(function (root) {
const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)days?", MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)";
const rule = (s, f) => new RegExp(s.replace(/ (?![+*?])/g, "\\s+"), f), has = (re, s) => re.test(s);
const NUM = "(?:\\d+(?:,\\d{3})*(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve)", UNIT = "(?:minute|hour|night|day|week|month|year)s?";

// ---- Which texts these rules are for ----
function about(text) {   // "you" and "please" at least once in every 120 words, or a short text such as a notice
  const words = (text.match(/[A-Za-z']+/g) || []).length;
  return words < 400 || (text.match(/\b(?:you|your|you['’](?:ll|re|ve)|please)\b/gi) || []).length * 120 >= words;
}
// Sentences, with their places. A full stop inside "Dr. Lee", "a.m. on" or "3.5" does not end one.
function sentences(text) {
  const out = []; let from = 0;
  const push = to => { if (/[A-Za-z]/.test(text.slice(from, to))) { const lead = /^\s*/.exec(text.slice(from, to))[0].length; out.push({ at: from + lead, s: text.slice(from + lead, to) }); } from = to; };
  for (const m of text.matchAll(/[.?!:]+["'”’)]*(?=\s)|\n/g)) {
    if (m[0][0] === "." && /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|St|No|vs|e\.g|i\.e|approx|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)|\b[A-Z])$/.test(text.slice(Math.max(0, m.index - 8), m.index))) continue;
    if (m[0][0] === "." && /[ap]\.m$/i.test(text.slice(Math.max(0, m.index - 3), m.index)) && /^\s+[a-z(]/.test(text.slice(m.index + 1, m.index + 4))) continue;
    if (m[0] === "\n" && /[a-z,]$/.test(text.slice(from, m.index)) && /^\n[a-z]/.test(text.slice(m.index, m.index + 2)) && !/\n\s*$/.test(text.slice(from, m.index))) continue;   // a line that only wraps
    push(m.index + m[0].length);
  }
  push(text.length); return out;
}

// ---- Careful words: the sentence must still read well without the word (or with its look-alike), and say something else ----
const BE = "is|are|was|were|am|be|been|will|would|must|should|may|might|can|could|shall|has|have|had";
// Later words that only go with a "not", so the slip shows: "will feel any pain", "must open it until"
const GIVES_AWAY = /\b(?:any|anything|anyone|anybody|anywhere|either|yet|ever|until|till|nor|neither|at all|any ?more|but|rather|instead|even|necessarily|whatsoever|let alone)\b/i;
const NOT = rule(`\\b(${BE}|need|do|does|did)( also| currently| normally| usually| generally)? (not) ([a-z]+)`, "gi");
// "you do need to pay" is still good English, so a missed "not" does not show
const DO_FITS = /^(?:need|have|normally|usually|always|generally|apply|count|include|cover|qualify|affect|change|require|accept|allow|get|receive|matter|expire|refund|charge|offer|provide|appear|prevent|protect|cure|use|guarantee|mean)$/i;
// After "is not": words that say what is allowed, owed, open or safe. Others ("is not known", "is not new") were seldom useful.
const STATE = /^(?:usually|normally|currently|required|affected|eligible|entitled|allowed|permitted|covered|included|taxable|deductible|tax|liable|responsible|due|payable|refundable|safe|open|available|valid|needed|necessary|accepted|counted|insured|taking|transferable|compulsory|mandatory|free|subject|part)$/i;
// Words with an opposite front that both fit in a letter or a notice: "4 weeks of unpaid leave". The rest ("unusual", "disability") are left out.
const FRONTS = new Map("unlikely unpaid unsafe unavailable uninsured unlicensed unlimited unrestricted unregistered unsecured unfurnished unsupervised unchanged unaffected untreated ineligible invalid nonrefundable nontaxable nontransferable nonexempt nondeductible".split(" ").map(w => [w, w.replace(/^(?:un|in|non)/, "")]));
const WITHOUT = /\b(without)\s+(?:a\s+)?(?:prescription|treatment|notice|approval|receipt|referral|appointment|licen[cs]e)\b/gi;

function careful(s, reader) {   // one sentence
  const out = [], add = (i, w, b, why, from, to) => out.push({ at: from, end: to, word: w, for: b, why, strong: [i, to] });
  const after = i => /^[^,;:.()]*/.exec(s.slice(i))[0], before = i => s.slice(0, i);
  // Inside "if ...", "because ..." or "for example ..." the rest of the sentence nearly always gives the slip away
  const aside = i => /\b(?:if|whether|unless|because|since|when|who|that|which|so|as|though|although|for example|probably)\b[^,;]*$/i.test(before(i)), why = i => /\b(?:because|so that|unless|as (?:it|this|they))\b/i.test(s.slice(i)) || /^for example\b/i.test(s);
  if (!reader) return out;   // an article: its slips are seldom worth a stop
  for (const m of s.matchAll(NOT)) {
    const h = m[1].toLowerCase(), end = m.index + m[0].length, i = end - m[4].length - /\s+$/.exec(m[0].slice(0, -m[4].length))[0].length - 3, n = m[4].toLowerCase();
    if (/^(?:only|sure|just|all|because|if|so|that|too|very|much|really)$/.test(n) || /ly$/.test(n) && !/^(?:usual|normal|general|current)ly$/.test(n) || /^\s+(?:have|need) to\b\s*(?:[.,;)]|$)/i.test(s.slice(i + 3)) || GIVES_AWAY.test(after(i + 3)) || why(m.index)) continue;
    const kind = /^(?:do|does|did)$/.test(h) ? "not-do" : /^ha/.test(h) ? "not-have" : /^(?:must|should|may|might|can|could|will|would|shall|need)$/.test(h) ? "not-modal" : "not-be";
    if (kind === "not-have" || kind === "not-modal" && (n === "have" || /\bwithout\b/i.test(s)) || kind === "not-do" && (!DO_FITS.test(n) || h === "do" && !/[A-Za-z]/.test(before(m.index))) || kind === "not-be" && !STATE.test(n)) continue;   // "Do not ..." is an order: it goes to "do"
    if (aside(m.index) && !(/^(?:may|might)$/.test(h) && /\b(?:that|which|who)\s+(?:[a-z]+\s+){0,2}$/i.test(before(m.index)))) continue;   // "some medicines that may not mix well" stays
    add(i, "not", "", kind, m.index, end);
  }
  for (const m of s.matchAll(/^((?:[^,]{3,60},\s+)?you )(cannot|can['\u2019]t)\s+([a-z]+)/gi)) { const i = m[1].length; if (!/^(?:if|when|because)\b/i.test(s) && !GIVES_AWAY.test(after(i)) && !why(i) && !/^(?:be|help|wait)$/i.test(m[3])) add(i, m[2], "can", "cannot", i, m[0].length); }
  for (const m of s.matchAll(/\b(is|are|was|were|must|should|would|could|do|does|need|wo)(n['\u2019]t) ([a-z]+)/gi)) {
    const h = m[1].toLowerCase(), w = m[1] + m[2], n = m[3];
    if (aside(m.index) || why(m.index) || GIVES_AWAY.test(after(m.index + w.length)) || /^(?:only|sure|just|all|so|that|too|very|much|really|we|you|it|they|he|she|the|this)$/i.test(n)) continue;
    if (/^does?$/.test(h) && !DO_FITS.test(n) || h === "do" && !/[a-z]/i.test(before(m.index)) || /^(?:is|are|was|were)$/.test(h) && !STATE.test(n)) continue;
    add(m.index, w, h === "wo" ? "will" : h, "short", m.index, m.index + m[0].length);
  }
  for (const m of s.matchAll(WITHOUT)) if (!/\bwith or\s+$|\b(?:not|never|cannot)\b[^,;]*$|n['\u2019]t\b[^,;]*$/i.test(before(m.index)) && !GIVES_AWAY.test(after(m.index))) add(m.index, m[1], "with", "without", m.index, m.index + m[0].length);
  for (const m of s.matchAll(/\bthere (?:is|are|will be) (no) ([a-z]+s)\b/gi)) if (!GIVES_AWAY.test(after(m.index + m[0].length)) && !why(m.index)) { const i = m.index + m[0].toLowerCase().lastIndexOf("no", m[0].length - m[2].length - 1); add(i, m[1], "", "no", i, m.index + m[0].length); }
  for (const m of s.matchAll(/[A-Za-z]+/g)) {
    const w = m[0].toLowerCase(), b = FRONTS.get(w); if (!b) continue;
    const p = (/([A-Za-z]+)\s+$/.exec(before(m.index)) || [])[1] || "", next = (/^\s+([a-z]+)/.exec(s.slice(m.index + w.length)) || [])[1];
    if (/^an$/i.test(p) && !/^[aeiou]/.test(b) || /^(?:or|and|any|other|if|not)$/i.test(p) || rule(`\\b${b}\\b`, "i").test(s) || /^[A-Z]/.test(m[0]) && m.index > 0 || why(m.index)) continue;   // "an safe", "paid or unpaid"
    if (/^un(?:paid|treated)$/.test(w) && (!next || /^(?:after|for|by|on|in|at|and|or|can|may)$/.test(next)) || w === "unlikely" && /\bbut\b/i.test(s)) continue;
    out.push({ at: m.index, end: m.index + w.length, word: m[0], for: b, why: "front:" + w, strong: [m.index, m.index + w.length - b.length] });
  }
  return out;
}

// ---- What to do ----
const VERBS = "add|agree|allow|cook|cut|drive|run|skip|shower|vacuum|minimi[sz]e|monitor|slow|swap|answer|appeal|apply|approve|arrange|arrive|ask|attach|attend|avoid|be|book|bring|buy|call|cancel|change|check|choose|claim|clean|clear|click|collect|come|complete|confirm|contact|cover|delete|discard|discuss|dispose|download|drink|drop|dry|eat|email|empty|enter|fill|finish|follow|forward|get|give|go|hand|hold|include|inform|join|keep|label|lay|leave|let|limit|lock|log|look|mail|make|measure|move|note|notify|open|pack|park|pay|phone|pick|place|post|prepare|press|print|provide|put|read|register|remain|remove|renew|replace|reply|report|request|respond|rest|return|review|rinse|rsvp|save|schedule|seek|select|send|set|share|shut|sign|sit|speak|stay|start|stop|store|submit|swallow|switch|take|talk|tell|test|throw|transfer|try|turn|unplug|update|upload|use|visit|wait|wash|watch|wear|write";
const GROUP = "(?:you|we|everyone|everybody|(?:each|every|all) (?:of (?:you|us)|[a-z]+(?: [a-z]+)?)|parents|families|students|guests|members|residents|tenants|patients|staff|volunteers|visitors|attendees|participants|employees|players|children|kids|drivers|owners|passengers|customers)";
const MUST = "(?:(?:['’]ll)? (?:also |all |still |just |both |now )?(?:will )?(?:(?:need|needs|have|has) to|must|should)|(?: are|['’]re) (?:required|asked|expected) to)";
const ASK = rule(`\\b(?:(please|kindly)(?: also| just)?|(${GROUP}${MUST})(?: also| always| still| now)?|(?:can|could|would|will) (?:you|everyone)(?: please| all| also| just)?|(?:remember|(?:make|be) sure|(?:don['’]t|do not) forget) to|make sure(?: that)? you|(?:need|want|ask|like) (?:you|everyone|all [a-z]+) (?:all )?to|try to|(?:it['’]s|it is) (?:important|best) to) ([a-z]+)\\b`, "gi");
const START = rule(`^(?:[-*•\\d.)]+\\s*|(?:then|also|next|first|finally|instead|otherwise|so|and|or),? |(?:if|when|before|after|once|to|for|while|in|unless|until|at|on|as)\\b[^,]{3,120}, (?:then |also |please )?)?((?:do not|don['’]t|never|always|immediately|carefully) )?(${VERBS})\\b(?= |,|\\.|$)`, "i");
const JOINED = rule(`(?:\\b(?:and|or|then)|[,;\u2013-])(?: then| also)? (do not |don['’]t |never )?(${VERBS})\\b(?= (?:the|a|an|your|our|my|me|us|it|this|that|these|those|them|all|any|both|out|in|back|up|off|for|to|with|at|before|no|\\d)\\b)`, "gi");
const BOTH = /^(?:open|book|park|watch|rest|cover|change|test|claim|check|report|request|return|review|visit|contact|post|mail|note|print|share|store|transfer|update|appeal|place|use|stop|start|hand|look|limit|lock|log|label|register|schedule)$/i;   // also names of things: "Open enrolment", "Book club"
const NOT_ORDER = /^(?:is|are|was|were|has|have|had|will|can|may|must|should|would|could|of|and|or|by)$/i;   // "Check is in the post", "Rest of the day"
const SMALL_END = /(?:\s+(?:the|a|an|your|our|my|their|its|in|on|for|with|to|of|at|about|any|all|this|that|these|those|if|as|such|and|or|up to))+$/i;

// Where an action's words stop: at a clause word or a mark such as a comma. Up to 8 words; when there are more, it stops
// before the last "to", "with", "and"... it passed, so the phrase is never cut in the middle of a thing.
const HARD = /^(?:but|by|before|after|until|if|so|because|when|while|which|who|that['’]?s?|then|unless|once|where|please|we|you|i|they|it['’]s|within|as|via|whether)$/i, SOFT = /^(?:and|or|on|at|to|in|with|for|without|from|of|using|how|what|under|over|through|during|about|into|against)$/i;
function actionEnd(s, from) {
  const re = /(,?)[ \t\n\u00a0]+(\((?=\w)|)((?:Dr|Mr|Mrs|Ms|Prof)\.|[$£€]?[\w'’%&/.-]*[\w%])/y; re.lastIndex = from; let end = from, n = 0, soft = 0, last = "", most = 8;
  const says = /(?:tell|let|ask|inform|remind|check|sure|remember|note)$/i.test(s.slice(0, from)) || /make$/i.test(s.slice(0, from)) && /^\s+sure\b/i.test(s.slice(from));   // "tell your doctor if you are pregnant": the "if" is the point
  const never = /(?:do\s+not|don['\u2019]t|never)\s+(?:suddenly\s+)?\w+$/i.test(s.slice(0, from));   // "do not split, chew or crush them"
  let clause = 0;
  for (let m; m = re.exec(s); n++) {
    const w = m[3], rest = s.slice(re.lastIndex); if (m[2]) break;
    if (m[1] && !((n || never) && /^(?:\s+[\w-]+){0,2}(?:,| and| or)\s+[\w-]+/i.test(rest) && !rule(`^(?:${never ? "" : VERBS + "|"}or|and|then|you|we|but|so|which|if|please)$`, "i").test(w))) break;   // a comma ends it, unless a list goes on: "keep cuts, scratches and bites clean"
    if (m[1]) most = 12;
    if (HARD.test(w)) {
      if (/^as$/i.test(w) && /^(?:soon|much|many|often|long|early|little)$/i.test(last)) { }   // "as soon as you remember"
      else if (/^as$/i.test(w) && /^\s+(?:soon|much|many|often|long|early|little|possible|usual|directed|needed|normal|well)\b/i.test(rest)) { if (n) soft = end; clause = 1; most = Math.max(most, n + 5); }
      else if (/^(?:that|which|who|where)$/i.test(w) && !clause && n) { soft = end; clause = 1; most = Math.max(most, n + 5); }
      else if (says && !clause && n < 5 && /^(?:if|that|whether|which|when|who|we|you|it)$/i.test(w)) { clause = 1; most = n + 10; }
      else if (!(clause === 1 && /^(?:we|you|i|they|it|who)$/i.test(w)) && !(n === 0 && /^(?:where|when)$/i.test(w)) && !(/^after$/i.test(w) && /^(?:up|look)$/i.test(last || s.slice(0, from).match(/\w*$/)[0]))) break;
      else if (clause === 1 && !/^after$/i.test(w)) clause = 2;
    }
    if (!clause && !(never && /^or$/i.test(w)) && /^(?:and|or)$/i.test(w) && rule(`^ (?:then |also |do |don['’]t |never |to )*(?:${VERBS}|you|we|i|they|it|one|our|someone|everyone|the .{0,30} (?:will|is|are)|do not)\\b`, "i").test(rest)) break;
    if (rule(`^(?:${DAY}|${MONTH}|today|tomorrow|tonight|now|asap)$`, "i").test(w) && !/^may$/i.test(w) || /^(?:next|this)$/i.test(w) && /^\s+(?:week|month|year|weekend|morning|afternoon|evening)/i.test(rest)) break;
    if (n && SOFT.test(w)) soft = end;
    if (n >= most) { if (soft) end = soft; break; }
    end = m.index + m[0].length; last = w;
  }
  const t = s.slice(from, end).replace(/[.,\s]+$/, "").replace(SMALL_END, m => /^\s+(?:in|on|up|off)$/i.test(m) ? m : "");
  return from + t.length;
}
// More things to do, for "Just the essentials" (opt.more), added after its second test. Version 2 itself does not use them.
const MORE = VERBS + "|see|lie|shake|treat|rub|breathe|comb|carry|practi[sc]e|pour|halve|dress|charge|flatten|cross|head|proceed|determine|refer|export|suck|chew|vote|pull|repeat|gargle|raise|massage|stretch|evacuate|listen|boil|dissolve|mix|inject|insert|spray|inhale|sip|dial|ring|text|declare|dab|ignore|recheck|restart|scan|hang|warm|cool|squeeze|crouch|shelter|climb|drain|show";
const FIRMLY = "(?:(?:immediately|gently|slowly|carefully|regularly|always|simply|quickly|just|please|then|also|instead|still|now|first)\\s+)?";
const THING = "(?=\\s+(?:the|a|an|your|our|my|me|us|it|this|that|these|those|them|him|her|all|any|both|each|every|some|someone|two|one|out|in|on|back|up|off|for|to|with|at|before|until|around|down|away|as|if|no|plenty|\\d+|nhs|emergency|medical|immediately|straight|right|[a-z]+ly)\\b|\\s+[£$])";
const URGENT = /\b(?:call(?: (?:for )?(?:an )?ambulance| emergency services| nhs 111| 111| 999| 911| 112| the poison[a-z ]*| your doctor| the doctor| poison control)|get (?:emergency )?medical (?:help|treatment|care|attention|advice)|seek (?:emergency |immediate |urgent )?medical (?:help|treatment|care|attention|advice)|go to (?:a&e|the (?:nearest )?(?:emergency room|hospital|er))|skip the (?:missed )?dose[a-z ]{0,14}|(?:begin|start|give|perform|continue) cpr|(?:use|fetch|get) the (?:defibrillator|aed)|get (?:everyone|everybody|your family|yourself|the children|all the children|people|them) (?:out|outside|away|inside|indoors|to safety)(?: (?:right away|immediately|at once|straight away|now))?|leave the (?:building|house|home|area|room|water|pool) (?:right away|immediately|at once|straight away|now)|(?:see|contact|ring|phone) (?:a|your|the) (?:gp|doctor|pharmacist|dentist|midwife|nurse|vet))\b/gi;
const DOSE = /\b(?:one|two|three|half|\d+(?:\.\d+)?)(?: (?:a|to \d+|or \d+))? ?(?:tablets?|capsules?|doses?|puffs?|drops?|spoonfuls?|teaspoons?|pills?|sachets?|ml|mg)\b[^.;:]{0,40}?\b(?:once|twice|(?:two|three|four|\d) times|every \d+ hours)(?: (?:a|each|every) day| daily)?\b/gi;
function extra(s, lead, out, add) {
  const clear = (a, b) => !out.some(o => a < o.end && o.at < b), told = i => /\b(?:people|they|he|she|which|that|who|doctors?|gps?|to|not|never|n['\u2019]t|you|we|i|can|may|might|could|will|would|did|does|should|must)\s+(?:[a-z]+ly\s+)?$/i.test(s.slice(0, i));
  for (const m of s.matchAll(URGENT)) if (clear(m.index, m.index + m[0].length) && !/\b(?:did|will|would|to|not|n['\u2019]t|never|they|he|she|we|i)\s+$/i.test(s.slice(0, m.index).replace(/\b(?:need|needs|have|has|important|best|trying|sure|someone|somebody|anyone|them) to\s+$/i, ""))) add(m.index, m[0].split(/\s/)[0], "urgent", 0);
  for (const m of s.matchAll(DOSE)) if (clear(m.index, m.index + m[0].length)) out.push({ at: m.index, end: m.index + m[0].length, why: "dose", no: false });
  // An order after any comma, "and", "or" or dash, when the sentence sets a condition or has an order already: "..., or stop sweating, call an ambulance"
  const cond = /(?:^|[,;(]\s*|\b(?:however|and|but|or|so)\s*,?\s*)(?:if|when|before|after|once|unless|while|for|in case|to|within|on|by|as soon as)\b/i.exec(s);
  if (cond || out.length) for (const m of s.matchAll(rule(`(?:[,;\u2013-]|\\b(?:and|or|then|but|so))\\s+(${FIRMLY})(${MORE})\\b${THING}`, "gi"))) {
    const at = m.index + m[0].length - m[2].length; if (told(at) || !clear(at, at + m[2].length) || /^(?:be|get|look|feel)$/i.test(m[2]) || /\b(?:to|can|could|may|might|will|would|should|did|you|they|we|who|that)\s+[a-z]+[^,;.]{0,40}$/i.test(s.slice(0, m.index)) && !/^[,;]/.test(m[0])) continue;
    add(at, m[2], "later", 0);
  }
  // Polite ways to ask: "if you can let me know", "we ask that you throw it out", "please have your desk packed"
  for (const m of s.matchAll(rule(`\\b(?:if you (?:can|could) |(?:ask|request|suggest|recommend|advise)(?: that)? you |please (?=have (?:your|the|a|an)\\b)|you(?:['\u2019]ll| will| may)? want to )(${MORE}|have)\\b`, "gi"))) { const at = m.index + m[0].length - m[1].length; if (clear(at, at + m[1].length) && !/^(?:be|get)$/i.test(m[1]) && !(/want to/i.test(m[0]) && /\b(?:if|whether|when)\s+$/i.test(s.slice(0, m.index))) && !(/^if/i.test(m[0]) && !/^\s+(?:me|us|it|the|your|a|this|by)\b/i.test(s.slice(at + m[1].length)))) add(at, m[1], "polite", 0); }
  const sure = /^(?:[-*\u2022]\s*)?(flatten|export|shake|treat|rub|breathe|squeeze|declare|ignore|restart|scan|refer) [a-z]+/i.exec(s); if (sure && lead !== "offer") { const at = sure[0].toLowerCase().indexOf(sure[1].toLowerCase()); if (clear(at, at + sure[1].length)) add(at, sure[1], "first", 0); }
  // An adverb first, or a verb version 2 does not know: "Gently rub the area", "Shake the bottle well"
  const f = rule(`^(?:[-*\u2022\\d.)]+\\s*)?(${FIRMLY})(${MORE})\\b${THING}`, "i").exec(s);
  if (f && lead !== "offer" && !/\?\s*$/.test(s)) { const at = f[0].length - f[2].length; if (clear(at, at + f[2].length) && !/^(?:look|get|feel|be)$/i.test(f[2])) add(at, f[2], "first", 0); }
  // Somebody has to: "an adult has to bring it", "Pets should be shut in", "they'll need a signed note"
  for (const m of s.matchAll(rule(`\\b([a-z]+)(?:['\u2019]ll)? (?:must|should|has to|have to|needs? to) (?:also |all |not |always )?(be [a-z]+(?:ed|en|t|n)|come|${MORE})\\b`, "gi"))) {
    const at = m.index + m[0].length - m[2].length; if (/^(?:it|this|that|these|those|which|what|how|if|when|why|where|and|or|not|no|t|don|may|might|can|could|will|would|sometimes|i|we|doctors?|gps?|team|payment)$/i.test(m[1]) || !clear(at, at + m[2].length) || /\bnot\s+$/i.test(s.slice(0, at)) || /\b(?:if|why|whether|what|how much|when)\s+(?:[a-z]+\s+){0,3}$/i.test(s.slice(0, m.index))) continue;
    add(at, m[2], "somebody", 0);
  }
  for (const m of s.matchAll(/\b(?:he|she|they|you|we|everyone|everybody|children|students|campers|guests)(?:['\u2019]ll| will| do)? needs? (?=(?:your|an?|the|his|her|their|two|three|\d+)\b)/gi)) if (!/\b(?:if|when|whether|unless|that|who|may|might)\s+$/i.test(s.slice(0, m.index))) { const at = m.index + m[0].search(/need/i); if (clear(at, at + 4)) add(at, "need", "need", 0); }
  for (const m of s.matchAll(/\b(?:(?:it['\u2019]s|it is) )?best not to ([a-z]+)\b/gi)) if (clear(m.index, m.index + m[0].length)) add(m.index + m[0].search(/not to/i), m[1], "order-not", 1);
  // A list of things to bring or send: "Health form, signed by a doctor"
  if (lead === "things" && !out.length) { const b = /^(?:[-*\u2022\d.)]+\s*)?/.exec(s)[0].length, words = s.slice(b).trim().split(/\s+/); if (words.length > 1 && words.length < 16) out.push({ at: b, end: words.length < 13 ? s.replace(/[.;,\s]+$/, "").length : Math.max(b + words[0].length, actionEnd(s, b + words[0].length)), why: "item", no: false }); }
}
function todo(s, reader, lead, more) {   // lead: "ask", "offer" or "" from the line before a list
  const out = [], add = (at, v, why, no) => { const end = actionEnd(s, at + (no ? s.slice(at).search(new RegExp("\\b" + v + "\\b", "i")) : 0) + v.length); if (!out.some(o => at < o.end && o.at < end) && !/^\s+(?:depends?|due|is|are|was)\b/i.test(s.slice(end)) && (end > at + v.length + 1 || /^(?:call|reply|respond|rsvp|register|apply|arrive|attend)$/i.test(v))) out.push({ at, end, why, no: !!no }); };
  for (const m of s.matchAll(ASK)) {
    let v = m[3], at = m.index + m[0].length - v.length, no = "";
    const dont = /\b(?:do\s+not|don['’]t)\s+$/i.exec(s.slice(0, m.index));
    if (dont && /^try/i.test(m[0])) { if (reader) add(dont.index, v, "order-not", 1); continue; }   // "do not try to repair it"
    if (rule("\\b(?:if|when|whether|unless|in case|where|that|who|before|until)(?: and when)? $", "i").test(s.slice(0, m.index)) && !m[1]) continue;
    const neg = /^not\s+([a-z]+)/i.exec(s.slice(at)) || /^do(?:n['’]t|\s+not)\s+([a-z]+)/i.exec(s.slice(at)); if (neg) { v = neg[1]; no = 1; }
    if (/^(?:not|be|see|find|know|consider|expect|understand|think|also|never|always|have|do|accept|feel|remember|make|ensure)$/i.test(v) && !/^(?:make\s+(?!sure)|do\s+(?:the|your|this|it|a|an)\b)/i.test(s.slice(at))) continue;
    if (!m[1] && /\b(?:what|which|where|when|how(?: much| many| long)?)\s+(?:[a-z]+\s+)?$/i.test(s.slice(0, m.index))) continue;   // "check what you need to bring"
    if (/^try/i.test(m[0]) && /\b(?:do\s+not|don['\u2019]t|never)\b/i.test(s.slice(0, m.index))) continue;
    if (no && !m[1]) continue;   // "you should not": a careful word, not an action
    if (!reader && !m[1]) continue;
    add(at, v, m[1] ? "please" : m[2] ? "must" : "ask", no);
  }
  if (reader) for (const m of s.matchAll(/\byou(?:['’]ll| will| must)?(?: also)? need (?=(?:your|an?|the|two|three|\d+|photo|proof|permission|written)\b)/gi)) if (!/\b(?:if|when|whether|unless|that|who)\s+$/i.test(s.slice(0, m.index))) add(m.index + m[0].search(/need/i), "need", "must", 0);
  if (!reader) return out;
  if (more) { const base = todo(s, reader, lead === "things" ? "ask" : lead); out.length = 0; out.push(...base); extra(s, lead, out, add); return out; }
  // "do not ..." with nobody before it is an order, whatever the verb
  for (const d of s.matchAll(/(^[-*\u2022\s]*|[,;:\u2013-]\s+|\b(?:and|but|so|then|also|please)\s+)((?:do\s+not|don['\u2019]t|never)\s+(?:suddenly\s+|ever\s+)?([a-z]+))\b/gi)) if (!/^(?:know|have\s+to|need|want|worry|mind|be|always)$/i.test(d[3]) && !(/^(?:and|or|but|so|then|also)/i.test(d[1]) && /\b(?:you|we|they|people|who|some|many|i)\b[^,;]*$/i.test(s.slice(0, d.index)) && !out.length)) add(d.index + d[1].length, d[3], "order-not", 1);
  // "bags must be labelled"
  for (const b of s.matchAll(/\bmust\s+(?:also\s+|now\s+|all\s+)?be\s+(?=[a-z])/gi)) if (!/\b(?:that|which|if|when|to|as)\s*$/i.test(s.slice(0, b.index))) add(b.index, "must", "must-be", 0);
  if (lead === "offer") return out;
  const m = START.exec(s);
  if (m && !/\?\s*$/.test(s) && !/^be$/i.test(m[2]) && !NOT_ORDER.test((/^\s+([A-Za-z]+)/.exec(s.slice(m.index + m[0].length)) || [])[1] || "")) {
    const whole = m[0].length - m[2].length - (m[1] || "").length, title = !/[.!,;:]\s*$/.test(s) && /^[A-Z]/.test(s) && !m[1];
    if (title && BOTH.test(m[2]) && !/^\s+(?:the|a|an|your|our|my|this|that|these|all|any|for|with|if|what|when|you|to|in|on)\b/i.test(s.slice(m.index + m[0].length))) return out;
    if (!/^(?:look|get|feel|be)$/.test(m[2]) && !/^\s+due\b/.test(s.slice(whole + m[2].length))) add(whole, m[2], (m[1] && /not|n['’]t|never/i.test(m[1]) ? "order-not" : title ? "order-title" : "order"), m[1] ? 1 : 0);
  }
  if (out.length) for (const j of s.matchAll(JOINED)) if (j.index > out[0].at && !(out[0].no && /^\s*or\b/i.test(j[0])) && !/\bto\s+[a-z]+[^,;]*$/i.test(s.slice(out[0].end, j.index)) && !/^be$/i.test(j[2])) { const at = j.index + j[0].length - j[2].length - (j[1] || "").length; add(at, j[2], "joined", j[1] ? 1 : 0); }
  return out;
}

// ---- When and how much ----
const CLOCK = "(?:(?<=\\b(?:at|by|from|between|until|to|and|before|after|about) )\\d{1,2}(?:[:.]\\d{2})?(?: in the (?:morning|afternoon|evening))?(?=[.,;)]?\\s*$|[.,;)] | (?:and|to|on|or|in|for|if|until|when|because|sharp)\\b)|\\d{1,2}(?:[:.]\\d{2})?\\s?(?:am|pm|a\\.m\\.?|p\\.m\\.?)|\\d{1,2}:\\d{2}|noon|midday|midnight)";
const DATE = `(?:${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTH}(?:,? \\d{4})?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?|\\d{4}-\\d{2}-\\d{2})`;
const ONE = `(?:(?:next |this |the end of |end of )?${DAY}(?: (?:morning|afternoon|evening|night|lunchtime))?|(?:the )?${DATE}|${CLOCK}|today|tomorrow(?: morning| afternoon| evening| night)?|tonight|(?:next|this) (?:week|month|weekend)|the end of (?:the |this )?(?:day|week|month|term|year))`;
const SPAN = `(?:(?:no (?:more|less|later) than|at least|up to|more than) )?${NUM}(?:(?:\\s?[-\u2013]\\s?| to | or )${NUM})? (?:working |business |calendar |full )?${UNIT}`;
const WHEN = rule(`\\b(?:(?:no later than|by|before|until|after|on|at|from|due|within|between|starting|through)(?: (?:on|by))? )?${ONE}(?:(?:,? (?:at|by|on|to|and|until|from|or|through|between) (?:about )?|, |\\s?[-\u2013]\\s?| )${ONE})*(?![\\w/])|\\b(?:within|in|for|every|after|(?=no |at |up |more )) ?${SPAN}(?: (?:in advance|before|after|ahead|of|early))?\\b`, "gi");
const CASH = `(?:[$£€]\\s?\\d+(?:,\\d{3})*(?:\\.\\d+)?|\\d+(?:,\\d{3})*(?:\\.\\d+)?(?:\\s?%| percent\\b| dollars\\b| pounds\\b| euros\\b))`;
const MONEY = rule(`(?:(?:up to|at least|no more than|a maximum of) )?(?:\\d+(?:\\.\\d+)?\\s?(?:-|\u2013|to) ?)?${CASH}(?:(?:\\s?[-\u2013]\\s?| to | or )${CASH})?(?: (?:million|billion)\\b)?(?:(?: an?| per| each)(?: (?:hour|night|day|week|month|year|person|child|household|ticket|item))?\\b)?`, "gi");
const DEADLINE = /\b(?:by|before|until|till|due|deadline|no later than|within|expires?|closes?|ends?|last day|cut-?off|at least|in advance)\b/i;
const EVENT = /\b(?:meet(?:ing)?s?|appointment|visit|clinic|class|party|session|event|trip|tour|interview|deliver(?:y|ed)|collection|closed|shut|off|held|join us|arrive|depart\w*|flight|check-?in|check-?out|open(?:s|ing)?|starts?|begins?|run|concert|game|practice|rehearsal|workshop|inspection|hearing|will be|takes? place|scheduled)\b/i;
const PAST = /\b(?:was|were|had|did|went|came|got|last (?:week|month|year|night)|ago|yesterday|\w{3,}ed)\b/i, AHEAD = /\b(?:will|must|please|due|need|needs|should|is|are|can|may|if|deadline|you['’]ll|we['’]ll)\b/i;
const PRICE = /\b(?:pay|pays|paying|paid|payment|payable|fees?|fines?|costs?|charges?|charged|price|owe|owed|due|penalty|deposit|refund|refunded|up to|limit|rent|bill|tax|premium|benefit|allowance|discount|save|balance|total|budget|earn|claim|worth|interest|rate|amount|compensation|copay|deductible|tickets?|donat\w+|off)\b/i;

// Every time and amount in a sentence, whether or not find() would mark it
const clean = (s, re, kind) => [...s.matchAll(re)].filter(m => !/^may$/i.test(m[0])).map(m => ({ at: m.index, end: m.index + m[0].trimEnd().length, kind, length: kind === "when" && rule(`^(?:in|for|every|after|no|at|up|more|within)\\b.*\\b${UNIT}\\b`, "i").test(m[0]) && !rule(`${DAY}|${MONTH}\\b|${CLOCK}`, "i").test(m[0]) }));
const times = s => clean(s, WHEN, "when"), amounts = s => clean(s, MONEY, "money");

function when(s, reader, asks) {
  const out = [];
  for (const m of s.matchAll(WHEN)) {
    const t = m[0], at = m.index; if (/^may$/i.test(t) || !/\d|day|noon|night|morrow|week|month|the end|one|two|three|four|five|six|seven|eight|nine|ten|an? /i.test(t)) continue;
    const label = /\b(?:when|date|time|due|deadline|starts?|ends?)\s*:\s*$/i.test(s.slice(0, at)), length = rule(`^(?:in|for|every|after|no|at|up|more|within)\\b.*${UNIT}`, "i").test(t), bare = /^(?:today|tonight|this (?:week|month)|this year)$/i.test(t);
    if (!/[a-z]/i.test(t.replace(/\b(?:at|by|from|between|until|to|and|before|after|about|or|on)\b/gi, "")) && !/\d[:.]\d\d/.test(t)   // a bare number is a time only in "at 6", "by 8", "between 9 and 1"
      && !(/^(?:at|by)\s/i.test(t) || /^(?:from|between)\s+\d+\s+(?:to|and|until)\s+\d+$/i.test(t)) || rule(`^ ?${UNIT}\\b|^ (?:years?|per|people|other|more)\\b`, "i").test(s.slice(at + t.length)) && !/[a-z]{3}/i.test(t.replace(/between|from|until|after|before|about|and/gi, ""))) continue;
    if (/\b(?:reviewed|updated|published|posted|sent|copyright)\b/i.test(s.slice(0, at)) && !asks.length) continue;
    let why = "";
    if (label) why = "when-label";
    else if (!reader) continue;
    else if (PAST.test(s) && !AHEAD.test(s) && !asks.length) continue;
    else if (asks.length) why = bare ? "" : length ? "length-ask" : "when-ask";
    else if (!length && DEADLINE.test(t.split(/\s/).slice(0, 4).join(" ") + " " + s.slice(Math.max(0, at - 30), at))) why = "when-deadline";
    else if (length && /^(?:within|no later|at least)/i.test(t)) why = "length-deadline";
    else if (!length && !bare && EVENT.test(s) && AHEAD.test(s)) why = "when-event";
    else if (!length && !bare && !PAST.test(s)) why = "when-date";
    if (why) out.push({ at, end: at + t.length, why });
  }
  return out;
}
function money(s, reader, asks) {
  const out = []; if (!reader) return out;
  for (const m of s.matchAll(MONEY)) {
    if (/million|billion/i.test(m[0]) || PAST.test(s) && !AHEAD.test(s) && !asks.length) continue;
    const cash = /[$£€]|dollars|pounds|euros/i.test(m[0]);
    if (!cash && !(/\byour?\b/i.test(s) && PRICE.test(s)) && !/\b(?:off|discount|deposit)\b/i.test(s)) continue;
    const near = PRICE.test(s) || asks.length || /\byour?\b/i.test(s); if (!near && !cash) continue;
    out.push({ at: m.index, end: m.index + m[0].trimEnd().length, why: !cash ? "percent" : near ? "cash" : "cash-any" });
  }
  return out;
}

// What the line above a list says about its items: "You can:" makes them choices ("offer"), "You must:" makes them things to do
function leadOf(s, more) { return more && THINGS.test(s) ? "things" : !/:\s*$/.test(s) ? "" : /\b(?:review(?:ed)?|updated|published)\b[^:]{0,12}:\s*$/i.test(s) ? "stamp" : /\b(?:can|may|could|might|helps?|include|such as)\b/i.test(s) && !/\bmust\b/i.test(s) ? "offer" : /\b(?:must|need|should|do|please|to)\b/i.test(s) ? "ask" : ""; }

const THINGS = /(?:\byou(?:['\u2019]ll| will| must)?(?: also)? need(?! help)|\b(?:please|must|should|need to|children should|remember to) (?:bring|send|include|provide|enclose|pack|wear)|^\W*(?:bring|pack|send|provide|enclose|wear)|\b(?:bring|send us|with you|have ready|send (?:back )?by|by [a-z]+ \d+|we (?:still )?need|items? from you))\b[^:.?]{0,80}:\s*$/i;   // "Please bring:", "Send us:"
const RANK = { careful: 1, money: 2, when: 2, do: 0 };
function find(text, opt = {}) {
  const reader = opt.reader === undefined ? about(text) : opt.reader, out = []; let lead = opt.lead || "";
  const start = /^\s*/.exec(text)[0].length;
  for (const { at, s } of sentences(text)) {
    const low = /^(?:[-*•]|[a-z])/.test(s), stamp = lead === "stamp"; if ((!low || stamp) && !(opt.more && opt.lead && at === start)) lead = "";   // a list item given with its line above keeps it
    const asks = todo(s, reader, lead, opt.more), all = [];
    for (const [kind, list] of [["do", asks], ["careful", careful(s, reader)], ["when", stamp ? [] : when(s, reader, asks)], ["money", money(s, reader, asks)]]) for (const x of list) all.push({ kind, ...x });
    // "do not take more than 8 tablets in 24 hours", "leave at least 4 hours between doses": the length belongs to the action
    for (const d of all) if (d.kind === "do") { const w = all.findIndex(x => x.kind === "when" && x.why === "length-ask" && x.at >= d.at && x.at <= d.end + 1 && /^(?:in|for|every|at\s+least|up\s+to|no\s+more)\b/i.test(s.slice(x.at, x.end)) && !/(?:ahead|before|advance|early|of)$/i.test(s.slice(x.at, x.end))); if (w >= 0) { d.end = Math.max(d.end, all[w].end); const more = /^\s+between(?:\s+each)?\s+[a-z]+/i.exec(s.slice(d.end)); if (more) d.end += more[0].length; all.splice(w, 1); } }
    all.sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.at - b.at || b.end - a.end); const kept = [];
    for (const x of all) {
      const hit = kept.filter(k => x.at < k.end && k.at < x.end); if (!hit.length) { kept.push(x); continue; }
      // a time or an amount inside an action keeps its own mark, and the action stops before it
      if (hit.length === 1 && hit[0].kind === "do" && x.at > hit[0].at + 4 && x.kind !== "do") { const h = hit[0]; if (x.kind === "careful") continue; h.end = h.at + s.slice(h.at, x.at).trimEnd().replace(SMALL_END, "").length; kept.push(x); }
    }
    for (const x of kept) { const { no, strong, ...y } = x; if (no && /^(?:do\s+not|don['’]t|never|not)\b/i.test(s.slice(x.at))) y.not = true; out.push({ ...y, at: at + x.at, end: at + x.end, strong: (strong ? [strong] : [[x.at, x.end]]).map(p => [at + p[0], at + p[1]]) }); }
    if (/:\s*$/.test(s)) lead = opt.more && THINGS.test(s) ? "things" : leadOf(s);
  }
  return out.sort((a, b) => a.at - b.at);
}
const api = { find, about, sentences, leadOf, times, amounts };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadRules2 = api;
})(typeof self !== "undefined" ? self : this);
