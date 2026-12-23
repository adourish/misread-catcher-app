// The word finder: finds words a reader could take for another word without noticing. The other word looks alike, still
// fits the sentence, and changes the meaning. Each one gets a risk score from 0 to 1.
// No AI, no network, no page code: give it text and the word tables, and it gives back the words and their places.
"use strict";
(function (root) {

// Small words that carry a sentence's meaning, and what each one is easily taken for.
const SMALL = {
  now: ["not"], not: ["now"], no: ["on", "so"], on: ["no", "in"], for: ["from"], from: ["for", "form"], form: ["from"], of: ["or", "off"], or: ["of"],
  was: ["saw"], saw: ["was"], with: ["without"], without: ["with"], before: ["for"], than: ["then"], then: ["than", "they"],
  can: ["can't"], "can't": ["can"], cannot: ["can"], "won't": ["want"], "don't": ["do"], do: ["don't"], if: ["it", "of"],
  though: ["through", "thought"], through: ["though", "thorough"], thought: ["though", "through"], until: ["unit"], unless: ["useless"],
  every: ["very", "ever"], never: ["ever"], ever: ["never", "every"], over: ["other", "ever"], other: ["over"], most: ["must"], must: ["most"],
  in: ["on"], who: ["how"], how: ["who", "now"], where: ["were", "when"], were: ["where"], when: ["then", "where"], any: ["many"], many: ["any"]
};
// Words whose loss or gain turns a sentence round, or changes when, how much or whether.
const TURNS = new Set("now not no can't cannot won't don't without unless until before after never ever only over under more less fewer must may most any many every".split(" "));
// Swaps that turn a sentence round. In our hand check nearly every useful mark was one of these, so they come first.
const FLIPS = new Set(["now not", "not now", "cannot can", "can't can", "don't do", "never ever", "ever never", "with without", "without with"]);
// Only losing a turn counts for these (cannot read as can), not gaining one (can read as cannot): few of those marks were useful.
// Fronts that are not opposites, though they look it: "inside" is not the opposite of "side".
const NOT_OPPOSITE = /^(inside|dismiss|discover|display|discount|invest|increas|inform|import|impress|improv|intake|income|indeed|instead|invent|intend|intens|diseas|discharg|discuss|distract|district|dispos|distinct|input|intern|inner|until|under|union|unit|uncle|mission|missing|mister|imag|impact|impl|index|inch|invit|involv|illust|irish|display|disc|insert|inspect|instruct|insult|intent|interest|interview|introduc|inhabit|inherit|include|inclin|indent|induc|infect|inflat|influenc|injur|innov|install|incur)/;
// Pairs that seldom make a new meaning when swapped.
const WEAK = { "or of": .4, "of or": .4, "of off": .4, "if of": .3, "if it": .3, "on in": .2, "in on": .2, "then than": .3, "than then": .3, "were where": .3, "where were": .3,
  "where when": .5, "when where": .5, "these those": .2, "those these": .2, "that than": .3, "than that": .3, "likely like": .3, "before for": .4 };
const ENDINGS = ["s", "es", "ed", "d", "ing", "er", "or", "ly", "al", "ion", "ation", "ist", "ment", "ness", "able", "ible", "less", "ful", "ive", "ity", "y", "ic", "ance", "ence", "ism", "ary", "ee"];
const LIGHT = new Set(["s", "es", "ed", "d", "ing", "er"]);   // the same word in another form: little change of meaning
const FRONTS = ["un", "in", "im", "dis", "non", "ir", "il", "mis"];   // losing one of these turns the meaning round
const TWINS = ["bd", "bp", "dq", "pq", "un", "mn", "nh", "ce", "il", "ft", "vw", "ao", "ae", "eo", "rn", "ij", "gq", "vy", "ou"];   // letters that look alike
const MEANING = { small: .75, letter: .8, order: .85, ending: .6, front: 1, form: .12 };
const SETTINGS = { Few: 1, Normal: 2, More: 5, All: Infinity };   // marks for every 100 words; All: every one found

function table(text) {   // lines of words and a count, with a space before the count
  const m = new Map();
  for (const l of text.split("\n")) { const i = l.lastIndexOf(" "); if (i > 0) m.set(l.slice(0, i), +l.slice(i + 1)); }
  return m;
}

// words, pairs, threes: the text of the three tables (see TABLES-LICENCE.md)
function build(words, pairs, threes, opt = {}) {
  const c1 = table(words), c2 = table(pairs), c3 = table(threes), least = opt.least || 60;
  let total = 0; for (const c of c1.values()) total += c;
  const list = [...c1.keys()].filter(w => w.length > 2 && !w.includes("'")), known = new Set(list), alike = new Map();
  // The word on the page may be rare, since readers drift from a rare word to a commoner one. The look-alike may not be.
  function add(a, b, looks, kind) { if (a === b || kind !== "small" && c1.get(b) < least) return; if (!alike.has(a)) alike.set(a, new Map()); const m = alike.get(a), o = m.get(b); if (!o || o.looks < looks) m.set(b, { looks, kind }); }

  // one letter different, found through words with one letter taken out
  const gaps = new Map();
  for (const w of list) if (w.length > 3) for (let i = 0; i < w.length; i++) { const k = i + ":" + w.slice(0, i) + "_" + w.slice(i + 1); if (gaps.has(k)) gaps.get(k).push(w); else gaps.set(k, [w]); }
  for (const [k, ws] of gaps) if (ws.length > 1) {
    const i = +k.split(":")[0];
    for (const a of ws) for (const b of ws) if (a !== b) {
      const edge = i === 0 ? .35 : i === a.length - 1 ? .7 : .85, twin = TWINS.some(t => t.includes(a[i]) && t.includes(b[i])) ? .15 : 0;
      add(a, b, Math.min(1, edge + twin) * Math.min(1, .55 + a.length * .06), "letter");
    }
  }
  for (const w of list) {
    if (w.length > 4) for (let i = 1; i < w.length; i++) {   // one letter missing or added
      const v = w.slice(0, i) + w.slice(i + 1); if (v.length > 3 && known.has(v) && !(i === w.length - 1 && /[sdy]$/.test(w))) { add(w, v, .85, "letter"); add(v, w, .75, "letter"); }
    }
    if (w.length > 3) for (let i = 0; i < w.length - 1; i++) { const v = w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2); if (v !== w && known.has(v)) add(w, v, i === 0 ? .6 : .95, "order"); }   // two letters swapped
    for (const e of ENDINGS) if (w.length > e.length + 3 && w.endsWith(e)) {
      const stem = w.slice(0, -e.length), kind = LIGHT.has(e) ? "form" : "ending";
      for (const v of [stem, stem + "e", stem.replace(/i$/, "y")]) if (v.length > 3 && known.has(v)) { add(w, v, .9, kind); add(v, w, .7, kind); }
      if (kind === "ending") for (const f of ENDINGS) if (f !== e && !LIGHT.has(f) && known.has(stem + f)) add(w, stem + f, .75, "ending");
    }
    for (const f of FRONTS) if (w.startsWith(f) && w.length > f.length + 3 && known.has(w.slice(f.length))) { add(w, w.slice(f.length), .8, "front"); add(w.slice(f.length), w, .35, "front"); }
  }
  for (const a in SMALL) for (const b of SMALL[a]) add(a, b, 1, "small");

  const n1 = w => c1.get(w) || 0, n2 = (a, b) => c2.get(a + " " + b) || 0, n3 = (a, b, c) => c3.get(a + " " + b + " " + c) || 0;
  // how likely c is after a and b: from runs of three when there are any, else from pairs, else from the word alone
  function next(a, b, c) {
    if (a && b) { const t = n3(a, b, c); if (t) return t / Math.max(n2(a, b), t); }
    if (b) { const p = n2(b, c); if (p) return .4 * p / Math.max(n1(b), p); }
    return .16 * (n1(c) + .5) / total;
  }
  function likely(x, at) {   // the word and the two after it, given the two before it
    let s = Math.log10(next(at.p2, at.p, x));
    if (at.n) s += Math.log10(next(at.p, x, at.n)); if (at.n && at.n2) s += Math.log10(next(x, at.n, at.n2));
    return s;
  }
  function seen(x, at) {   // has this word really been met beside these neighbours? A run of three, on every side there is
    const left = at.p && at.p2 ? n3(at.p2, at.p, x) : at.p ? n2(at.p, x) : 1, right = at.n && at.n2 ? n3(x, at.n, at.n2) : at.n ? n2(x, at.n) : 1, mid = at.p && at.n ? n3(at.p, x, at.n) : 0;
    if (mid) return true;
    return !!(left && right && (!at.p || n2(at.p, x)) && (!at.n || n2(x, at.n)));
  }
  function score(w, at, smallOnly) {   // the riskiest other word for w here, or null
    const m = alike.get(w); if (!m || !(at.p || at.n)) return null;
    let best = null; const own = likely(w, at);
    for (const [b, how] of m) {
      if (smallOnly && how.kind !== "small" || !seen(b, at)) continue;
      const gain = likely(b, at) - own, fit = 1 / (1 + Math.exp(-2.5 * (gain + .3)));   // half when the other word is about two times less likely here
      if (gain < -1) continue;   // more than ten times less likely: the reader would notice
      const common = 1 / (1 + Math.exp(-1.2 * Math.log10((n1(b) + 1) / (n1(w) + 1))));   // readers drift to the commoner word
      const flip = FLIPS.has(w + " " + b) || how.kind === "front" && w.length > b.length && !NOT_OPPOSITE.test(w);
      const base = Math.min(1, how.looks * MEANING[how.kind] * (TURNS.has(w) || TURNS.has(b) ? 1.25 : 1) * (WEAK[w + " " + b] || 1) * fit * (.7 + .6 * common)), risk = flip ? .5 + base / 2 : base * .49;   // a swap that turns the sentence round is always above one that doesn't
      if (!best || risk > best.risk) best = { for: b, kind: how.kind, risk };
    }
    return best;
  }

  // Every risky word in a text, riskiest first: { word, at (its place), len, for (the look-alike), kind, risk }
  function find(text, floor = .08) {
    const ts = [...text.matchAll(/[A-Za-z]+(?:['\u2019][A-Za-z]+)?/g)].map(m => ({ raw: m[0], w: m[0].toLowerCase().replace(/\u2019/g, "'"), at: m.index })), found = [];
    ts.forEach((t, i) => { t.joins = i > 0 && /^[ \u00a0\t\r\n]+$/.test(text.slice(ts[i - 1].at + ts[i - 1].raw.length, t.at)) && !/\n\s*\n/.test(text.slice(ts[i - 1].at, t.at)); });   // nothing but space before it
    ts.forEach((t, i) => {
      const p = t.joins ? ts[i - 1] : null, p2 = p && p.joins ? ts[i - 2] : null, n = ts[i + 1] && ts[i + 1].joins ? ts[i + 1] : null, n2 = n && ts[i + 2] && ts[i + 2].joins ? ts[i + 2] : null;
      if (/^[A-Z]/.test(t.raw) && p) return;   // a name or a title
      const s = score(t.w, { p: p && p.w, p2: p2 && p2.w, n: n && n.w, n2: n2 && n2.w }, /^[A-Z]/.test(t.raw));   // a capital at the start of a sentence may be a name, so only small words are checked there
      if (s && s.risk >= floor) found.push({ word: t.raw, at: t.at, len: t.raw.length, for: s.for, kind: s.kind, risk: Math.round(s.risk * 1000) / 1000 });
    });
    return { words: ts.length, found: found.sort((a, b) => b.risk - a.risk || a.at - b.at) };
  }
  // The same, cut to the reader's setting: Few, Normal, More or All
  function marks(text, setting = "Normal") {
    const r = find(text), per = SETTINGS[setting]; if (per === undefined) throw new Error("setting must be one of " + Object.keys(SETTINGS).join(", "));
    return { words: r.words, marks: per === Infinity ? r.found : r.found.slice(0, Math.round(r.words * per / 100)) };
  }
  return { find, marks, alike: w => [...(alike.get(w) || new Map()).keys()] };
}

// ---- Words that turn a sentence round when they are misread, found without any word tables. ----
// list: the text of src/turn-words.txt, "unsafe safe" on each line. how: "more" leaves out places where the other word
// plainly does not fit; "every" marks every such word. (For the fewest marks, use build() and a risk of 0.5 or more.)
const SMALL_TURNS = { cannot: "can", without: "with", ever: "never", never: "ever", not: "now", now: "not", "can't": "can", "won't": "will", "shan't": "shall" };
const HELPERS = new Set("is are was were am be been has have had does did do will would can could may might should must shall 're you're they're we're it's he's she's i'm that's".split(" "));
const DOERS = new Set("i you we they people some many most who that also these those".split(" "));
function turns(list) {
  const other = new Map(); for (const l of list.split(/\r?\n/)) { const [a, b] = l.split(" "); if (b) other.set(a, b); }
  const of = w => Object.hasOwn(SMALL_TURNS, w) ? SMALL_TURNS[w] : /n't$/.test(w) ? w.slice(0, -3) : other.get(w) || null;
  // An order, such as "Do not drive" or "Don't stop taking it". Skipping "not" altogether turns it round, so its mark has skip: true.
  const doer = w => DOERS.has(w) || /[^s]s$/.test(w);
  const BESIDE = /^(or|sometimes|usually|often|generally|always|below|above)$/;   // "or do not go away" tells, it does not order
  const PAST = /ed$|^(been|had|was|were|did|saw|came|went|knew|got|heard|found|made|took|gave|said|mind|again|before|a|an|the|in|to|quite|really|more|less|having|being)$/;
  function order(w, p, p2, n) {
    if (w === "never") return !!n && (!p || p === "and" || p === "or" || p === "but") && !PAST.test(n);   // "Never reuse needles", "and never share them"
    return !!n && (w === "not" ? p === "do" && (!p2 || !doer(p2) && !BESIDE.test(p2)) : w === "don't" && (!p || !doer(p) && !BESIDE.test(p)));
  }
  function fits(w, b, p, p2, n, p3, open) {
    if (w === "not") {
      if (open) return !!n;                                 // "(not in the bathroom)"
      if (!n || !p || !HELPERS.has(p) || /^(sure|only|yet|until|just|all|even|always|necessarily|if|because|so|that)$/.test(n)) return false;
      if (order(w, p, p2, n)) return true;   // an order: "Do not take a double dose". Missing "not" turns it round
      if (p === "do") return p3 !== "if" && !/^(know|understand|think|want|remember)$/.test(n);
      return true;
    }
    if (w === "now") return !!n && !!p && HELPERS.has(p) && n !== "that";
    if (w === "never") return order(w, p, p2, n);                       // "can ever crash" is noticed
    if (w === "ever") return !!p && /^(have|has|had|having|'ve|you've|i've|they've|we've)$/.test(p);
    if (w === "without") return !n || !/ing$/.test(n) && !/^(any|even|a|an)$/.test(n) || /^(a|an)$/.test(n);
    if (w === "cannot" || w === "can't") return !!n && p !== "and";
    if (/n't$/.test(w)) return !!n;
    if (p === "an" && !/^[aeiou](?!s?u|ni|ne)/.test(b) || p === "a" && /^[aeiou]/.test(b)) return false;   // "an usual"
    return true;
  }
  function find(text, how = "more") {
    if (how !== "more" && how !== "every") throw new Error("how must be more or every");
    const ts = [...text.matchAll(/[A-Za-z]+(?:['\u2019][A-Za-z]+)?/g)].map(m => ({ raw: m[0], w: m[0].toLowerCase().replace(/\u2019/g, "'"), at: m.index })), found = [];
    const near = (a, b) => a && b && /^[ \u00a0\t\r\n]+$/.test(text.slice(a.at + a.raw.length, b.at)) && !/\n\s*\n/.test(text.slice(a.at, b.at));
    ts.forEach((t, i) => {
      const b = of(t.w); if (!b) return;
      const p = near(ts[i - 1], t) ? ts[i - 1] : null, p2 = p && near(ts[i - 2], p) ? ts[i - 2] : null, n = near(t, ts[i + 1]) ? ts[i + 1] : null;
      if (how === "every" || fits(t.w, b, p && p.w, p2 && p2.w, n && n.w, p2 && near(ts[i - 3], p2) ? ts[i - 3].w : null, text[t.at - 1] === "(")) found.push({ word: t.raw, at: t.at, len: t.raw.length, for: b, kind: Object.hasOwn(SMALL_TURNS, t.w) || /n't$/.test(t.w) ? "small" : "front", risk: 1, skip: order(t.w, p && p.w, p2 && p2.w, n && n.w) });
    });
    return { words: ts.length, found };
  }
  return { find, marks: (text, how) => { const r = find(text, how); return { words: r.words, marks: r.found }; } };
}

const api = { build, turns, SETTINGS };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadFinder = api;   // Node and tools, or a plain web page
})(typeof self !== "undefined" ? self : this);
