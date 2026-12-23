// The keyword finder, for skimming: finds what to do, when, how much and who, by plain rules. No AI, no network.
// find(text, turns) also takes the word finder's marks and widens each one to hold its keyword: "do not use".
// Gives back spans in reading order, never overlapping: { at, end, kind: "do" | "when" | "money" | "who" | "careful",
// strong: [[from, to]...] } where strong is the part of a careful span to print bold.
"use strict";
(function (root) {
const rule = (text, flags) => new RegExp(text.replace(/\\s(?![+*?])/g, "\\s+"), flags);   // any run of spaces will do: pages wrap their lines
const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day";
const MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)";
const CLOCK = "(?:\\d{1,2}(?::\\d{2})?\\s?(?:am|pm|a\\.m\\.|p\\.m\\.)|\\d{1,2}:\\d{2}|noon|midnight)";
const DATE = `(?:${MONTH}\\.?\\s\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?\\s${MONTH}(?:\\s\\d{4})?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?|\\d{4}-\\d{2}-\\d{2})`;
const ONE = `(?:(?:next\\s|this\\s)?${DAY}|${DATE}|${CLOCK}|today|tomorrow|tonight|(?:next|this)\\s(?:week|month)|the end of (?:the )?(?:day|week|month))`;
const LEAD = "(?:(?:by|before|until|after|on|at|from|due|within)\\s)";
const NUM = "(?:\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten)";
const WHEN = rule(`\\b${LEAD}?${ONE}(?:(?:,?\\s(?:at|by|on|to|and|until)\\s|,\\s|\\s?[-\\u2013]\\s?|\\s)${ONE})*(?![\\w/])|\\b(?:within|in|for|every|at\\sleast)\\s${NUM}\\s(?:minute|hour|day|week|month|year)s?\\b`, "gi");
const MONEY = /[$£€]\s?\d+(?:,\d{3})*(?:\.\d+)?(?:\s?(?:million|billion|k)\b)?|\b\d+(?:,\d{3})*(?:\.\d+)?(?:\s?%|\s(?:percent|dollars|pounds|euros)\b)/gi;
const VERBS = "send|reply|respond|call|bring|sign|pay|fill|complete|return|submit|confirm|check|review|update|book|schedule|email|let|contact|register|upload|download|attach|join|read|choose|pick|print|order|cancel|renew|provide|tell|ask|arrive|wear|take|use|turn|keep|leave|finish|forward|approve|share|add|remove|visit|click|open|write|give|make|move|save|stop|start|schedule|drop|get|buy|report|prepare";
// Who an ask is for: you or we, or a group such as "each family", "all volunteers", "parents" or "everyone".
const GROUP = "(?:you|we|they|everyone|everybody|anyone|(?:each|every|all|any)\\s(?:of\\s(?:you|us|them)|[a-z]+(?:\\s[a-z]+)?)|(?:parents|families|students|guests|members|residents|tenants|patients|staff|volunteers|visitors|attendees|participants|employees|players|children|kids|drivers|owners))";
// "must", "need to", "are asked to"; a little word may come between: "we also need to"
const MUST = "(?:(?:'ll|\\u2019ll)?\\s(?:also\\s|all\\s|still\\s|just\\s)?(?:will\\s)?(?:(?:need|needs|have|has)\\sto|must|should)|\\s(?:is|are)\\s(?:required|asked|expected)\\sto)";
const ASK = rule(`\\b(?:please(?:\\salso)?|${GROUP}${MUST}|(?:can|could|would|will)\\syou(?:\\splease)?|remember\\sto|make\\ssure\\sto|be\\ssure\\sto|(?:don't|don\\u2019t|do\\snot)\\sforget\\sto)\\s([a-z]+)\\b`, "gi");
// "if you need to cancel" is a choice, not an ask
const IF_BEFORE = /\b(?:if|when|whether|unless|in case)\s+$/i;
const ORDER = rule(`(?:^|[.!?:,]\\s+|\\n\\s*(?:[-*\\u2022]|\\d+[.)])?\\s*|\\b(?:and|then|also)\\s)(${VERBS})\\b(?=\\s(?:the|a|an|your|our|my|me|us|it|this|that|these|those|all|any|both|out|in|back|up|off|for|to|two|at\\sleast|before|now|\\d)\\b)`, "gi");
// Where an action's words stop: a joining word or a time. "sign the form | and", "send it | by".
const END = /^(?:and|or|but|by|before|after|until|on|at|if|so|because|when|while|which|who|that's|then|from|for|with|as|in|to|of|using|via|this|next|today|tomorrow|tonight|within|unless|without|not)$/i;
const TITLE = "(?:Dr|Mr|Mrs|Ms|Prof)\\.?\\s";
// Only a title, or a name straight after "call" or "ask": on saved pages, names after "to" or "from" were mostly places.
const WHO = rule(`\\b${TITLE}[A-Z][a-z]+(?:\\s[A-Z][a-z]+)?|(?<=\\b(?:[Cc]all|[Aa]sk|[Cc]ontact|[Ee]mail|[Tt]ell)\\s)[A-Z][a-z]+(?:\\s[A-Z][a-z]+)?(?!\\w)`, "g");
const NOT_NAME = new RegExp(`^(?:${DAY}|${MONTH}|the|this|that|a|an|i|we|you|it|please|english|if|us|your|our|my|for|to|and|or|about)\\b`, "i");

function objectEnd(text, from) {   // from the end of the verb: up to 4 more words, stopping at a joining word
  let end = from, n = 0; const re = /[ \t ]+((?:Dr|Mr|Mrs|Ms|Prof)\.|[$\w'’-]+)/y; re.lastIndex = from;
  for (let m; n < 4 && (m = re.exec(text)); n++) {
    // "fill in", "send it to me": a small word straight after the verb belongs to it
    if (END.test(m[1]) && !(n === 0 && /^(?:in|on|for|with|to)$/i.test(m[1])) && !(/^at$/i.test(m[1]) && /^\s+least\s+(?!\S+\s+(?:minute|hour|day|week|month|year)s?\b)/i.test(text.slice(re.lastIndex)))) break;   // "bring at least one dish"
    end = m.index + m[0].length;
  }
  let s = text.slice(from, end); const tail = /[ \t]+(?:the|a|an|your|our|my|in|on|for|with|to)$/i;   // don't end on "the"
  while (tail.test(s)) s = s.replace(tail, "");
  return from + s.length;
}

// One of the word finder's marks: where it starts and ends, and which letters to print bold. With wide, the mark also
// takes in its keyword, so "not" becomes "do not use" and the eye catches both.
function careful(text, t, wide) {
  const w = t.word.toLowerCase().replace(/\u2019/g, "'"), b = t.for; let at = t.at, end = t.at + t.len;
  if (t.kind === "swap") { let i = 0; while (i < w.length && w[i] === b[i]) i++; return { at, end, strong: [at + i, Math.min(end, at + i + 2)] }; }   // tr-ai-l
  if (t.kind === "front") return { at, end, strong: w.endsWith(b) ? [at, end - b.length] : w.startsWith(b) ? [at + b.length, end] : [at, end] };   // un-safe, use-less
  let strong = [w === "cannot" ? at + 3 : at, end];
  if (w === "without") strong = [at + 4, end];
  if (wide) {
    if (w === "not") { const p = /\b(?:do|does|did|is|are|was|were|will|must|should|may|can|could|would|has|have)\s+$/i.exec(text.slice(Math.max(0, at - 12), at)); if (p) at -= p[0].length; }
    const n = /^\s+(?:(?:be|have|a|an|the|your|any)\s+)?[A-Za-z][A-Za-z'\u2019]*/i.exec(text.slice(end, end + 40)); if (n) end += n[0].length;
    strong = [strong[0], end];
  }
  return { at, end, strong };
}

// A date or time with almost nothing else beside it is a label: when a message was sent ("10:32 AM (2 hours ago)"),
// a row in a mail list, a page footer. Mail sites show dozens, so with lone: false a block like that keeps no "when".
// "When: Friday 6 pm" and "Due 3/14" still count: a label word says the date is the point.
const LABEL = /\b(?:when|date|dates|due|deadline|time|starts?|ends?|until|by|before|closes?|opens?)\b\s*:?/i;
const FILLER = /^(?:ago|sent|received|at|on|am|pm|edt|est|pdt|pst|utc|gmt|hours?|minutes?|mins?|days?|weeks?|months?|years?|yesterday|today)$/i;
function lone(text, spans) {
  let rest = text; for (const s of spans.filter(s => s.kind === "when").sort((a, b) => b.at - a.at)) rest = rest.slice(0, s.at) + " " + rest.slice(s.end);
  if (spans.some(s => s.kind === "when" && LABEL.test(text.slice(Math.max(0, s.at - 12), s.end)) && !/^\s*(?:at|on|by|until|before)\b/i.test(text.slice(s.at)) || LABEL.test(rest) && /:/.test(rest))) return false;
  return (rest.match(/[A-Za-z]{2,}/g) || []).filter(w => !FILLER.test(w)).length < 3;
}

function find(text, turns = [], opts = {}) {
  const all = [], add = (at, end, kind, rank, strong) => { if (end > at) all.push({ at, end, kind, rank, strong: strong || [[at, end]] }); };
  for (const t of turns) { const c = careful(text, t, true); add(c.at, c.end, "careful", 0, [c.strong]); }
  for (const m of text.matchAll(MONEY)) add(m.index, m.index + m[0].length, "money", 1);
  for (const m of text.matchAll(WHEN)) if (!/^may$/i.test(m[0])) add(m.index, m.index + m[0].length, "when", 1);
  for (const m of text.matchAll(ASK)) { if (/^(?:not|be|note|see|find|know)$/i.test(m[1]) || IF_BEFORE.test(text.slice(Math.max(0, m.index - 12), m.index))) continue; const e = m.index + m[0].length; add(e - m[1].length, objectEnd(text, e), "do", 2); }
  for (const m of text.matchAll(ORDER)) { const e = m.index + m[0].length; add(e - m[1].length, objectEnd(text, e), "do", 3); }
  for (const m of text.matchAll(WHO)) if (!NOT_NAME.test(m[0])) add(m.index, m.index + m[0].length, "who", 4);
  // The more certain kind wins where two overlap
  const kept = [];
  for (const s of all.sort((a, b) => a.rank - b.rank || a.at - b.at || b.end - a.end)) if (!kept.some(k => s.at < k.end && k.at < s.end)) kept.push(s);
  const out = kept.sort((a, b) => a.at - b.at);
  return opts.lone === false && lone(text, out) ? out.filter(s => s.kind !== "when") : out;
}
const api = { find, careful };
if (typeof module === "object" && module.exports) module.exports = api; else root.SkimWords = api;
})(typeof self !== "undefined" ? self : this);
