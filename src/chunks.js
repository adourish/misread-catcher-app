// Breaks a long paragraph into chunks of 1 to 3 sentences, and picks at most one mark for each chunk.
// It only says where: the words are never changed, and drawing is up to the caller (src/gaps.js shows the gaps).
//   const C = MisreadChunks.make(finder, SkimWords, MisreadRules2)
//   C.find(text, { how, reader, before, keys, unsure })  gives { cuts, marks, careful }:
//     cuts     where each new chunk starts, in letters. None for a short paragraph
//     marks    { at, end, kind: "not" | "do" | "unsure", word?, for?, strength } at most two for each chunk, and two only when both are "do" or "not"
//              "not" is the whole instruction ("Do not delete photos from the old phone"), never the lone word
//     found    everything that was found, shown or not, for a list of what matters.   dates: every time and amount
//     careful  the finder's own marks, for the caller's own use.   words, old: for page() below
//     before: for a list item, the line above the list. Give it, or the items of "What I need from you:" can't be told from any other list
//     one: true gives at most one mark for each chunk (found still has everything).
//     good: src/good-reason.js, to mark only what has a good reason. The gaps stay the same, and so does what is found, but for rules in texts that never say "you"; each thing found then says good: true or false
//     keys: false leaves things to do out.   unsure: true adds "I'm not certain ..." (only for answers from an AI)
// The rules, and how well they do: docs/wall-of-text/RESULT.md. No AI, no network, no page code.
"use strict";
(function (root) {
const LONG = 60, LONG_TWO = 40;   // a paragraph is broken up from 60 words, or from 40 when it has two strong things to mark
const TWO = 32;          // what two strong marks in one chunk cost, as only one of them can show
const FOLLOW = 26;       // what a gap costs before a sentence that partly follows on from the last one
const words = s => (s.match(/[A-Za-z0-9][\w'’.,/-]*/g) || []).length;

// ---- Sentences. When in doubt, no end: a missed break is harmless, a wrong one is not ----
const SHORT = /(?:^|[\s("“'‘[])(?:Dr|Mr|Mrs|Ms|Mx|Prof|Rev|Sr|Jr|St|Mt|Ft|Ave|Rd|Blvd|Apt|Dept|Gov|Gen|Sgt|Capt|Lt|Col|Hon|Pres|No|Nos|vs|v|cf|e\.g|i\.e|eg|ie|etc|al|approx|est|ca|c|p|pp|ch|vol|ed|eds|fig|figs|eq|sec|min|max|hr|hrs|mins|oz|lb|lbs|tbsp|tsp|ext|tel|temp|incl|excl|misc|inc|ltd|co|corp|plc|llc|dept|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|mon|tues?|wed|thurs?|fri|sat|sun|[A-Za-z]|(?:[A-Za-z]\.)+[A-Za-z]|\d{1,3}|[ivx]+)$/i;
const OK_LETTER = /(?:^|\s)(?:I|a\.m|p\.m|am|pm|etc|U\.S|U\.K|inc|ltd|\d{1,3}|min|mins|max|hrs?|oz|lbs?|co|corp|est|ed|no|sat|sun|mar|vitamin [A-K]|(?:plan|option|part|type|grade|group|step|section|size|class) [A-Z])$/i;   // these can also end a sentence
function ends(text) {   // where each sentence ends (the place just after its last mark)
  const out = [];
  for (const m of text.matchAll(/([.!?…]+)(["'”’)\]*]*)(\s+)(?=["'“‘(\[]?[A-Z0-9£$€])/g)) {
    const at = m.index + m[1].length + m[2].length, left = text.slice(0, m.index), next = text.slice(at + m[3].length), from = out.length ? out[out.length - 1] : 0;
    if (m[1] === "." && SHORT.test(left)) {
      if (!OK_LETTER.test(left) || /(?:^|[.!?:]\s+|\n\s*)\(?\d{1,3}$/.test(left)) continue;   // "1. Open the app" is a number in a list
      if (/\bno$/i.test(left) && !/^(?:[A-Z][a-z]+\s+[a-z])/.test(next)) continue;             // "No. 5"
      if (/(?:[ap]\.?m|etc|U\.S|U\.K|inc|ltd|co|corp|est|min|mins|hrs?|oz|lbs?|ed|max|mar|sat|sun)$/i.test(left) && !STARTER.test(next)) continue;
    }
    if (/^\d/.test(next) && !/^\d[\d.,:]*\s+(?:[a-z]+\s+){1,}/.test(next)) continue;
    if (inside(text.slice(from, at))) continue;   // in the middle of a quotation or brackets
    out.push(at);
  }
  return out;
}
const STARTER = /^["“'‘(]?(?:The|A|An|This|That|These|Those|It|He|She|We|You|They|I|If|When|Please|Do|Don['’]t|Never|There|Our|Your|My|In|On|At|For|To|And|But|So|Once|After|Before|Also|However|Bring|Call|Check|Make|Take|Use|Not|No|Yes|What|How|Any|All|Each|Every|Most|Some|Then|Since|While|As|With|Let|Parking|Doors)\b/;
function inside(s) {   // an opened quotation or bracket that isn't closed yet
  const n = re => (s.match(re) || []).length, plain = n(/(?<!\d)"/g);   // 6" is a length
  return n(/\(/g) > n(/\)/g) || n(/\[/g) > n(/\]/g) || n(/“/g) > n(/”/g) || plain % 2 === 1;
}

// ---- A sentence that leans on the one before stays with it ----
const POINTS = "(?:this|that|these|those|it|its|it['’](?:s|ll|d)|that['’]s|they|they['’](?:re|ll|ve|d)|them|their|theirs|he|she|his|her|him|he['’]s|she['’]s|he['’]ll|she['’]ll|such|both|neither|either|doing|so|one|ones|same|here)";
const LEAN = new RegExp("^[\"“'‘(*]*(?:" + [
  POINTS.replace("|here)", ")") + "\\b(?! (?:of the (?:most|best|main)|week|month|year|morning|afternoon|evening|day)\\b)",
  "(?:however|but|and|or|nor|so|yet|still|also|then|therefore|thus|hence|because|otherwise|instead|though|although that|besides|moreover|furthermore|additionally|likewise|similarly|conversely|consequently|accordingly|nevertheless|nonetheless|regardless|alternatively|afterwards?|plus|too|again|indeed|specifically|especially|particularly|basically|essentially|rather|not|nope?|yes|yep|exactly|right|sadly|unfortunately|luckily|fortunately|thankfully|ideally|which|hopefully|even|only then|usually|normally|typically|often|sometimes|here)\\b(?! (?:the|a|an) (?:next|first|second|third|last) )",
  "(?:for (?:example|instance|that|this|these|those)|in (?:that|this|these|those|other|short|fact|turn|addition|contrast|both|either|such|practice|particular|the same)|as (?:a result|such|well|for|mentioned|noted|long as (?:it|you|that))|on the other|by (?:contrast|comparison|doing|then|that|this)|that (?:said|way|means|being)|at (?:that|this|the same)|after (?:that|this|which|all)|before (?:that|this|then)|because of|due to (?:this|that)|with (?:that|this|these|those|it|them)|from (?:there|this|that|here)|to (?:do (?:this|that|it|so)|be (?:clear|fair|honest|safe)|that end|put it|avoid (?:this|that|it))|apart from|other than|along with|even (?:so|if|then|better|though)|of (?:course|these|those|the two|them)|more (?:importantly|specifically|precisely)|what['’]?s more|if (?:so|not|that|this|it|they|he|she|these|those|you do|you did|you don['’]t|either|neither|none|both)|when (?:that|this|it|they|he|she|these|those|you do)|once (?:that|this|it|it['’]s|they|he|she|these|those|you do|you['’]ve done|done)|until (?:then|that|it|they)|while (?:that|this|it|they|he|she|these)|since (?:then|that|this|it|they)|as (?:it|they|he|she|this|that)|unless (?:it|they|that|this)|where (?:it|they|this)|without (?:it|them|this|that)|under (?:this|that|these|those)|between (?:them|the two)|all (?:of (?:this|that|these|those|them)|this|that|these|those|three|four)|most of (?:this|that|these|those|them)|some of (?:this|that|these|those|them)|any of (?:this|that|these|those|them)|none of (?:this|that|these|those|them)|each (?:of (?:these|those|them)|one|has|is|comes|takes)|many of (?:these|those|them)|some (?:are|do|will|have|can|may|need|say)|others?|another|(?:the )?(?:other|others|latter|former|two|same|first (?:is|one|was)|second (?:is|one|was)|third (?:is|one|was)|reason|result|rest|difference|trick|idea|point|catch|problem|answer|downside|upside|exception|former|good news|bad news)|no(?:,| )|(?:a |the )?(?:similar|identical|equivalent)|the (?:one|ones|first|second|third|last|next|less|more|only) |there(?:['’]s| is| are) (?:also|another|one|no other|more|two others)|think of (?:it|this|that|them)|a (?:similar|better|second|third|different))\\b"
].join("|") + ")", "i");
const POINTS_EARLY = new RegExp("^(?:if|when|once|after|before|while|until|unless|since|as|because|although|though|with|for|by|from|given|keep|put|do|leave|take|give|use|turn|wait for|send|bring|return|tell|ask|let|store|wash|try|check|read|remove|add|repeat|mix|see)\\s+(?:you(?:['’]ve)?\\s+)?(?:[a-z]+\\s+)?(?:it|this|that|these|those|them|they|him|her|one)(?:\\s|[,.!?;:]|$)", "i");
function leans(s, prev) {
  s = s.replace(/\bIT\b/g, "Computer");   // "The IT team" is not "it"
  if (LEAN.test(s) || POINTS_EARLY.test(s)) return true;
  if (/^(?:\S+\s+){1,3}(?:this|that|these|those)\s(?!(?:week|weekend|month|year|morning|afternoon|evening|time next|email|letter|message|note)\b)/i.test(s) && !/^(?:please|do not|don['’]t|never|i|we|remember|make sure|note)\b/i.test(s)) return true;   // "During this time ...", "Over that long path ..."
  const start = s.split(/[,;:]/)[0].split(/\s+/).slice(0, 7).join(" ");   // "Could you explain what this would cover?", "If you made a mistake with it"
  if (/\b(?:it|them|they|these|those|he|she|him|his|her)(?:['’]\w+)?(?=[\s.!?]|$)/i.test(start) || /^(?:\S+\s+){1,3}then\b/i.test(start) || /\b(?:this|that) (?:is|was|will|would|can|could|should|means|has|does|may|might)\b|\b(?:this|that)[.?!]?$/i.test(start)) return true;
  if (words(s) < (/\?["'”’)]*\s*$/.test(s) ? 6 : 3)) return true;   // "Can anyone?"
  if (/\b(?:there (?:are|were)|i have|we have|here are|you have|has|comes? down to|needs?|with) (?:a few|a couple of|several|some|two|three|four|five|six) [a-z -]*(?:things?|ways?|reasons?|parts?|steps?|options?|choices?|kinds?|types?|causes?|points?|questions?|changes?|rules?|stages?)\b[^.]*$/i.test(prev)) return true;   // it says what comes next
  if (!/^please\b/i.test(s) && /^(?:\S+\s+){1,3}(?:also|too|instead|therefore|however|though)\b/i.test(s)) return true;   // "It also ...", "We therefore ..."
  return /[?]["'”’)*]*$/.test(prev) || /[:;]$/.test(prev) || /^(?:here(?:['’]s| is| are)|below|consider|imagine|picture|take|say|let['’]s|two|three|four|a few|several|great|good|first of all)\b/i.test(prev) && words(prev) < 12;   // an answer stays with its question, and what is introduced with its introduction
}

// How much a gap before this sentence would cost: 0 a fresh start, up to 1 for one that partly follows on
const STOP = /^(?:the|and|for|you|your|with|that|this|from|have|will|are|was|were|but|not|can|our|their|they|there|when|what|which|would|should|could|about|into|over|than|then|them|some|any|all|more|most|very|just|also|only|been|being|has|had|does|did|may|might|must|its|his|her|out|off|who|how|why|where|if|in|on|at|to|of|by|as|or|is|it|we|he|she|an|do|please|people|things?|make|take|need|like|good|much|many|time|days?|week|after|before|once|while|each|every|other)$/;
const stem = w => w.toLowerCase().replace(/['’]s?$/, "").replace(/(?:ies|es|s|ed|ing)$/, ""), content = s => (s.match(/[A-Za-z][A-Za-z'’-]*/g) || []).filter(w => w.length > 2 && !STOP.test(w.toLowerCase())).map(stem);
function follows(s, prev) {
  const open = s.split(/\s+/).slice(0, 5).join(" "), had = new Set(content(prev)); let c = 0;
  if (/^(?:please|do not|don['’]t|never)\b/i.test(s)) c = .1;
  else if (content(open).some(w => had.has(w))) c = .9;                     // "The liquid then ...", after a sentence about a liquid
  else if (/^(?:the|your|our)\b/i.test(s)) c = .55; else if (/^(?:if|since|as|when|in the)\b/i.test(s)) c = .5;
  else if (/^(?:you can|you could|you may|you might|you['’]ll|i can|i cannot|i can['’]t|i could|i would|i['’]d|i should|i have|we have|can|could|is|are|do|does|did|will|would|has|have)\b/i.test(s)) c = .6;
  if (/^(?:second|third|fourth|finally|lastly|next|last)\b/i.test(s)) c = Math.max(c, .8);
  return c;
}

// ---- "Not sure": an AI saying it can't be certain. Not the polite "I'm not sure if you saw my email" ----
const SURE = "(?:certain|sure|confident|positive|aware|familiar)", VERY = "(?:(?:entirely|completely|totally|fully|absolutely|really|actually|quite|very|100%|all that|too|honestly|currently|still|also) )?";
const UNSURE = new RegExp("\\b(?:" + [
  `I(?:['’]m| am) (?:also |still |honestly |just )?(?:not|less|un) ?${VERY}${SURE}`, "I (?:do not|don['’]t|can['’]t|cannot) (?:actually |really |currently )?(?:know (?!you|how you|what you)|have (?:any )?(?:access|real-time|current|live|up-to-date|reliable|enough|a reliable|solid|recent|the latest|specific|exact|details|information|data|a way|visibility)|recall|remember|see (?:any |your |the )?(?:current|live|latest|real-time|actual))",
  "I (?:can['’]t|cannot|can not|couldn['’]t|could not|(?:am|was) (?:unable|not able) to|have no way (?:of|to)|have not been able to|haven['’]t been able to|['’]m (?:unable|not able) to|wasn['’]t able to|haven['’]t|have not) ?(?:actually |independently |personally |fully |honestly |really )?(?:verif\\w+|confirm\\w*|check(?:ed|ing)?|guarantee\\w*|promise|be (?:sure|certain|fully|completely|entirely|100%)|say (?:for (?:sure|certain)|with|exactly|definitively|how|whether|if)|tell (?:for|from here|whether|if)|look (?:up|this|it|that)|access|vouch|pin down|find (?:a|any) (?:reliable|clear|solid)|cite|give you an? (?:exact|precise|firm|definite))",
  "I (?:could|may|might) (?:well |easily |also )?(?:be (?:wrong|mistaken|misremembering|mixing|out of date|off|missing|confusing)|have (?:this|that|some|the|it|got|details|mixed|missed))", "I(?:['’]d| would) (?:only )?be (?:guessing|speculating)", "I(?:['’]m| am) (?:only |just |partly |really |also |still )?(?:guessing|speculating|working from memory|going from memory|unsure|uncertain|hesitant|estimating|relying on memory)",
  "(?:this|that|it|these|they|those|which|some of (?:this|these|it)|things|(?:the |my |any |these |those |such |exact |current |specific )*(?:information|details?|answers?|figures?|prices?|numbers?|rules?|dates?|limits?|costs?|fees?|steps?|menus?|names?|data|policy|policies|estimates?|hours|laws?|rates?|versions?|knowledge|memory|recollection)) (?:may|might|could) (?:well |now |also |already |not |no longer |by now )*(?:be (?:out of date|outdated|out-of-date|wrong|inaccurate|incorrect|incomplete|stale|different (?:now|by now|today|where|in your)|off|current|accurate|up to date)|have (?:since )?(?:changed|been updated|moved|shifted)|reflect)",
  "as of my (?:last|latest|most|knowledge|training)", "my (?:knowledge|training|information|training data|data) (?:cut-?off|only (?:goes|runs|covers)|stops|ends|has a|is (?:limited|not|a bit|from|based)|doesn['’]t|does not|may|might|could|isn['’]t)", "(?:to|from) (?:the best of my knowledge|memory)", "as far as I (?:know|can tell|am aware|['’]m aware|recall)",
  "(?:this|that) is (?:only |just |really |very much |more of )?(?:a|an|my) (?:best |rough |educated |ballpark |loose )*(?:guess|estimate|approximation)", "take (?:this|that|it|the exact \\w+|these \\w+) with (?:a|some) (?:grain|pinch|caution)", "(?:treat|consider) (?:this|that|it|these|those|the (?:numbers?|figures?|dates?)) as (?:a |an )?(?:rough|estimates?|approximate|starting|provisional|unverified|ballpark|best)", "(?:the )?evidence (?:is|here is|on this is) (?:mixed|thin|limited|weak)", "I (?:can['’]t|cannot|can not) (?!help\\b|recommend|stress|wait|thank|promise you|be of|do (?:that|this)|write|open|continue|share|create|overstate|emphasi)[a-z]+", "I (?:can|could) only (?:narrow|guess|give (?:a|you a|general|rough)|speak|go (?:by|on))", "I(?:['’]m| am) (?:not a (?:lawyer|doctor|vet|solicitor|pharmacist|dentist|nurse|financial|tax|medical|licen[sc]ed|qualified)|(?:only )?giving general)", "not (?:medical|legal|financial|tax|professional|personal) advice", "(?:it['’]s|it is) (?:not (?:entirely |completely |fully )?clear|unclear|hard to (?:say|know|be sure))", "there['’]?s (?:some|a chance|a real chance|genuine|real) (?:uncertainty|I(?:['’]m| am)|this)", "don['’]t quote me"
].join("|") + ")", "gi");
const POLITE = /\b(?:not|un) ?(?:\w+ )?(?:sure|certain|aware)\s+(?:if|whether|what|which|how|where|when|why)\s+you\b|\bnot sure (?:what|which) (?:you|kind|one)|\bknow\s+(?:if|whether|what|which|how|where)\s+you\b/i;
function unsure(s) {
  for (const m of s.matchAll(UNSURE)) {
    const rest = s.slice(m.index); if (POLITE.test(rest.slice(0, 90)) || /["“][^"”]*$/.test(s.slice(0, m.index)) || /^(?:it|this|that) (?:may|might|could) not (?:be|reflect) (?:the|a)/i.test(rest)) continue;
    let end = m[0].length; const more = /^[^,;:.!?()—–]*/.exec(rest.slice(end))[0], stop = /\s+(?:but|so|and (?:you|it|I|the)|because|since|though|although|without)\b/i.exec(more);
    let tail = (stop ? more.slice(0, stop.index) : more); const w = tail.split(/\s+/); if (w.length > 14) tail = w.slice(0, 13).join(" ");
    end += tail.replace(/\s+$/, "").length; return { at: m.index, end: m.index + end };
  }
  return null;
}

// The whole page: plain orders are thinned out where there are a lot of them, so what is marked stands out.
//   page(blocks, thin, room) takes what find() gave for each block, in reading order, and gives the marks to show for each.
//   One with a good reason (good: true) is never thinned out.
function page(blocks, thin, room) {
  let at = 0, old = 0, other = 0; const list = [], show = blocks.map(() => []);
  blocks.forEach((b, i) => { for (const m of b.marks) if (m.kind !== "do" || m.good) other++; else if (m.kept !== false) list.push({ word: at + (m.before || 0), strength: m.kept ? 9 : m.strength, m, i }); at += b.words; old += b.old; });
  const keep = thin(list, room(old, other)); list.forEach((x, i) => { x.m.kept = keep[i]; });   // decided once: a mark never comes or goes because more of the page was read
  return blocks.map(b => b.marks.filter(m => m.kept !== false));
}
const ASKS = typeof module === "object" && module.exports ? require("./asks.js") : root.MisreadAsks;   // more things to do, and more limits
function make(finder, skim, rules) {
  // Everything that could be marked, strongest first by number: 5 "do not", 4 urgent or a dose, 3 a word that turns the
  // sentence round, 2 a thing to do with a time, an amount or a "please", 1.5 "not sure", 1 a plain order
  function find(text, opt = {}) {
    const flat = text.replace(/\s/g, " "), careful = finder.find(text, opt.how || "more").found, reader = opt.reader === undefined ? rules.about(text) : opt.reader, all = [];
    const others = skim.find(flat, careful, { lone: false }), old = others.filter(k => k.kind === "do");
    const lead = opt.before ? rules.leadOf(opt.before, true) : "", dos = rules.find(text, { reader, lead, more: true }).filter(d => d.kind === "do");
    const firm = rules.find(text, { reader, lead }).filter(d => d.kind === "careful");   // version 2's careful words: fewer, and more often useful
    let mine = -1; const rule = new Map(), spare = [];   // spare: careful words left out below, looked at once more when only a good reason counts.
    // rule: which rule found a thing to do
    for (const d of dos) {
      if (/^come (?:out|off|down|through|apart|away|back on)\b/i.test(flat.slice(d.at, d.end)) && d.why === "somebody") continue;   // "the old tank has to come out"
      if (!d.not && /\b(?:i|we)(?:['’]ll| will| also| still| do| would| may| might| just| now)* (?:need|have|has|must|should|ought)(?: to)?(?: also| still| just)?\s*$/i.test(flat.slice(Math.max(0, d.at - 40), d.at)) && !/^(?:know|hear)\b/i.test(flat.slice(d.at))) { mine = d.end; continue; }   // the writer's own job
      if (d.why === "joined" && mine >= 0 && !/[.!?;]/.test(flat.slice(mine, d.at))) { mine = d.end; continue; }   // "we need to change it and tell the others"
      let end = d.end; if (opt.keys === false && !d.not || EMPTY.test(flat.slice(d.at, d.end)) || /(?:not|n['’]t) (?:feel|need|think|worry)\b[^.;,]*$/i.test(flat.slice(0, d.at))) continue;
      for (const o of others) if (/when|money/.test(o.kind) && o.at >= end && /^,? ?(?:on|by|at|before|for|of|in)? ?$/.test(flat.slice(end, o.at)) && o.end - d.at < 110) end = o.end;   // "return the form by Friday": the date goes with it
      end = tidy(flat, d.at, whole(flat, d.at, end));
      const dated = others.some(o => /when|money/.test(o.kind) && o.at >= d.at && o.end <= end);
      rule.set(d.at, d.why);
      all.push({ at: d.at, end, kind: d.not ? "not" : "do", strength: d.not ? 5 : /^(?:urgent|dose)$/.test(d.why) ? 4 : dated || /^(?:please|must|ask|must-be|need)$/.test(d.why) ? 2 : 1 });
    }
    const E = ends(text), at0 = [0, ...E.map(i => i + /^\s*/.exec(text.slice(i))[0].length)];
    if (reader) at0.forEach((at, i) => {
      const end = i < E.length ? E[i] : flat.length, before = all.filter(a => a.at < end && a.end > at).map(a => ({ at: a.at - at, end: a.end - at, kind: a.kind }));
      for (const x of ASKS.find(flat.slice(at, end), { before })) {
        if (x.kind === "do" && (opt.keys === false || lead === "offer" && x.why === "order") || EMPTY.test(flat.slice(at + x.at, at + x.end))) continue;
        const to = x.kind === "do" ? tidy(flat, at + x.at, whole(flat, at + x.at, at + x.end)) : at + x.end; if (all.some(a => at + x.at < a.end && a.at < to)) continue;
        all.push({ at: at + x.at, end: to, kind: x.kind, why: x.why, strength: x.kind === "do" && others.some(o => /when|money/.test(o.kind) && o.at >= at + x.at && o.end <= to) ? 2 : x.strength });
      }
    });
    for (const m of careful) {
      const over = all.find(a => m.at < a.end && a.at < m.at + m.len);
      if (over) { if (over.kind === "not" && !over.word) { over.word = m.word; over.for = m.for; over.skip = !!m.skip; over.m = m; } continue; }
      const p = phrase(flat, m, skim); if (p) p[1] = tidy(flat, p[0], whole(flat, p[0], p[1]));
      if (p && !IDLE.test(flat.slice(p[0], p[1])) && !/\b(?:if|when|whether|unless|as|that|what|which|who)\s+(?:\w+\s+)?$/i.test(flat.slice(Math.max(0, p[0] - 24), p[0])) && (firm.some(f => f.at < m.at + m.len && m.at < f.end) || toReader(flat.slice(p[0], p[1]), m.word))) all.push({ at: p[0], end: p[1], kind: "not", strength: 3, word: m.word, for: m.for, skip: !!m.skip, m });
      else if (p && opt.good) spare.push({ at: p[0], end: p[1], kind: "not", strength: 3, word: m.word, for: m.for, skip: !!m.skip, m });
    }
    // Under a line that asks for things ("Here is what I would like you to do before Friday:"), every item is one of them, whatever its first word
    if (reader && (lead === "ask" || lead === "things") && !/\b(?:if|when|whenever|unless|where|because|for|with|about)\s*:\s*$/i.test(opt.before)) {   // under "Tell us if:" the items are cases, not jobs
      const no = /\b(?:not|never|avoid|don['’]t|mustn['’]t|can['’]t|cannot)\b/i.test(opt.before), from = /^\s*(?:[-*•]\s*|\d+[.)]\s*)?/.exec(flat)[0].length, first = E.length ? E[0] : flat.length;
      const n = words(flat.slice(from, first)); if (n && n < 26 && (no || opt.keys !== false) && !all.some(a => a.at < first)) all.push({ at: from, end: from + flat.slice(from, first).replace(/[\s.;,]+$/, "").length, kind: no ? "not" : "do", why: "item", strength: no ? 3 : 1 });
    }
    // Not worth a place: the asking line itself ("... what I would like you to do before Friday:"), and a "not" that is only the case ("If the times do not work for you, ...")
    for (let i = all.length - 1; i >= 0; i--) {
      const a = all[i], said = flat.slice(a.at, a.end);
      if (a.kind === "do" && /:\s*$/.test(flat.slice(a.end)) && !/[.!?]\s/.test(flat.slice(a.end)) && /^(?:(?:for )?you (?:all )?to )?(?:do|help with)(?: (?:the following|this|these(?: things)?|it|some(?: things)?|a few things|for (?:me|us)))?(?: (?:by|before|on|this|next|after)\b.*)?$/i.test(said)) all.splice(i, 1);
      else if (a.kind === "not" && /^never (?!focus\b)[a-z]+[^s]s\b/i.test(said)) all.splice(i, 1);   // "never catches" tells what happens
      else if (a.kind === "not" && /^(?:do not|don['’]t|does not|doesn['’]t|did not|didn['’]t|cannot|can['’]t|will not|won['’]t|are not|aren['’]t|is not|isn['’]t)\b/i.test(said) && /(?:^|[,;:.!?]\s*|\b(?:and|but|so|or)\s+)(?:if|when|whenever|whether|unless|in case)\s+(?:(?:you|they|we|i|it|he|she|this|that|these|those)|(?:the|your|any|our|my|their|its|these|those|both|all)(?:\s+(?!is\b|are\b|was\b|were\b|feels?\b|looks?\b|gets?\b|has\b|have\b)[\w'’-]+){1,3})\s+$/i.test(flat.slice(0, a.at))) all.splice(i, 1);
    }
    const e = ends(text), starts = [0, ...e.map(i => i + /^\s*/.exec(text.slice(i))[0].length)], S = starts.map((at, i) => ({ at, s: text.slice(at, i < e.length ? e[i] : text.length) }));
    if (opt.unsure) for (const x of S) { const u = unsure(x.s); if (u && !all.some(a => a.at < x.at + u.end && x.at + u.at < a.end && a.strength > 3)) { for (let i = all.length - 1; i >= 0; i--) if (all[i].at < x.at + u.end && x.at + u.at < all[i].end) all.splice(i, 1); all.push({ at: x.at + u.at, end: x.at + u.end, kind: "unsure", strength: 1.5 }); } }
    all.sort((a, b) => a.at - b.at || b.strength - a.strength);
    if (opt.good) { const g = opt.good.look(text, { reader, before: opt.before }); for (const a of all) a.good = g.span(a.why || !rule.has(a.at) ? a : { ...a, why: rule.get(a.at) }); }
    const cuts = split(S, all);
    if (spare.length) {   // a contract that never says "you": its rules are marked too. Added after the gaps are chosen, so those stay the same
      const g = opt.good.look(text, { reader, before: opt.before }); for (const a of spare) if (g.binds(a.m) && !all.some(b => a.at < b.end && b.at < a.end)) all.push({ ...a, good: true });
      all.sort((a, b) => a.at - b.at || b.strength - a.strength);
    }
    const edges = [0, ...cuts, text.length], marks = [];
    for (let i = 0; i + 1 < edges.length; i++) {
      const here = all.filter(a => a.at >= edges[i] && a.at < edges[i + 1] && a.good !== false); if (!here.length) continue;
      const top = here.slice().sort((a, b) => b.strength - a.strength || a.at - b.at), act = m => m.kind !== "unsure", pick = [top[0]];
      const next = opt.one ? null : top.find(m => m !== top[0] && act(m) && act(top[0]) && (m.at >= top[0].end || m.end <= top[0].at)); if (next) pick.push(next);   // "Do not delete ...", then "Turn off syncing first"
      for (const m of pick.sort((a, b) => a.at - b.at)) { m.before = words(text.slice(0, m.at)); marks.push(m); }
    }
    return { cuts, marks, found: all, dates: others.filter(o => /when|money/.test(o.kind)), careful, words: words(text), old: old.length + careful.length };
  }
  return { find };
}
// About the writer, or only said in passing: not a "not" the reader must act on
const IDLE = /^(?:I|we would)\b|\b(?:want to|need to|have to) \w+ (?:is|are)\b|\b(?:owe|believe|imagine|go wrong|beat)\b|(?:not|n['’]t) (?:need|simply|left|happy|like|know|be happy|be on your own|stress)\b/i;
// Said to be kind, not to be done
const EMPTY = /^(?:take care$|(?:like|mind|prefer|care)\b|let me (?!know|have|see|hear)|(?:please )?(?:do not|don['’]t) (?:feel|worry|hesitate|mind|bother|panic|be (?:afraid|shy|alarmed|put off)|get me wrong|you\b))/i;
// A mark that stops just short of the end takes the last few words too: "Don't reheat rice more than once", "within 3 to 4 days"
const tidy = (flat, at, end) => at + flat.slice(at, end).replace(/(?:\s+(?:and|or|the|a|an|to|of|with|in|on|for|your|our|as|than|that|a few))+$/i, m => /^\s+(?:in|on|that|to)$/i.test(m) ? m : "").length;
function whole(flat, at, end) {
  end += /^(?:[^\s,.;:!?()"“”'’]|[:.,]\d)*/.exec(flat.slice(end))[0].length;   // never inside a word, a time or a number
  end += (/^,? (?:the )?(?:\d{1,2}(?:st|nd|rd|th)? (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}(?:st|nd|rd|th)?)(?![\w-])/.exec(flat.slice(end)) || [""])[0].length;   // "by Friday, 27 March"
  end += (/^ ["“][^"”]{1,40}["”](?: [\w-]+)?/.exec(flat.slice(end)) || [""])[0].length;   // 'the one-page "How we work" guide'
  const rest = /^[^,;:.!?()–—]*(?:\.\d[^,;:.!?()–—]*)?/.exec(flat.slice(end))[0], n = words(rest);
  if (n && n <= 5 && !/^\s*(?:but|and|because|so|or|then|if|when|which|who|unless)\b/i.test(rest)) return end + rest.replace(/\s+$/, "").length;
  const before = /(?:day|night|week|month|hour|minute|morning|evening)s?$/i.test(flat.slice(at, end)) && /^\s+(?:before|after)(?: (?:the|your|a|an|you|it|we|our))?\s+[\w'’-]+/i.exec(rest); if (before) return end + before[0].length;
  const hang = /\b(?:anything|anyone|something|the one|than|the ones|everything|those)$/i.test(flat.slice(at, end)) && /^(?:\s+[\w'’-]+){1,7}/.exec(rest); return hang ? end + hang[0].length : end;
}
// A "not" is worth its mark when it tells the reader what they can't or mustn't do. "I'm not alarmed by it" is not.
const toReader = (p, w) => /n['’]t$|^not$|^cannot$|^unable$|^without$|^never$/i.test(w) && /\b(?:you|your|must|cannot|can['’]t|can not|should|shouldn['’]t|mustn['’]t|unable)\b/i.test(p) && !/^(?:I|it|this|that|they|he|she)\b/i.test(p) && !/\b(?:believe|imagine|wait|help|thank|miss|go wrong|beat|have to|need to|want|worry)\b/i.test(p);
// The words a careful word belongs to: from "you" or its verb to the end of the thing said, up to 7 words. Never the lone word.
function phrase(flat, m, skim) {
  const c = skim.careful(flat, m, true); let at = Math.min(c.at, m.at), end = Math.max(c.end, m.at + m.len);
  const back = /(?:\b(?:you|we|they|it|he|she|I|this|that)\s+)?(?:\b(?:is|are|was|were|will|would|must|should|may|might|can|could|do|does|did|has|have|had|be|been)\s+)?(?:\b(?:also|currently|usually)\s+)?$/i.exec(flat.slice(0, at)); if (back) at -= back[0].length;
  const re = /\s+([\w'’$£€%.-]*[\w%])/y; let n = flat.slice(at, end).trim().split(/\s+/).length, soft = 0; re.lastIndex = end;
  for (let w; n < 8 && (w = re.exec(flat)); n++) {
    if (/^(?:but|because|if|when|which|who|so|unless|until|while|although|though|then|since|before|after|where)$/i.test(w[1])) break;
    if (/^(?:and|or|to|in|on|at|for|with|of|by|from|the|a|an|your|our|any|as|that)$/i.test(w[1])) soft = soft || 0; else soft = w.index + w[0].length;
    if (/\.\w*$/.test(w[1]) === false && /[.]$/.test(w[1])) break;
  }
  if (soft > end) end = soft;
  // Who or what it is about belongs to it: "Dogs are not allowed"
  if (/^(?:is|are|was|were|will|must|should|can|cannot|may|might|do|does|has|have|won['’]t|can['’]t|isn['’]t|aren['’]t)\b/i.test(flat.slice(at, end))) { const who = /[^,;:.!?()\u2013\u2014]*$/.exec(flat.slice(0, at))[0], n = words(who); if (n && n < 7 && !/\b(?:and|but|or|if|when|because|so|that|which|since|as|while|although|though|until|unless|where)\b/i.test(who)) at -= who.replace(/^\s+/, "").length; }
  return end - at > m.len ? [at, end] : null;
}
// The best places to cut: every way is weighed, and the cheapest wins
function split(S, all) {
  const W = S.map(x => words(x.s)), total = W.reduce((a, b) => a + b, 0), strong = all.filter(a => a.strength >= 2).length;
  if (S.length < 2 || total < (strong > 1 ? LONG_TWO : LONG)) return [];
  const own = S.map((x, i) => all.filter(a => a.at >= x.at && a.at < (i + 1 < S.length ? S[i + 1].at : Infinity))), can = S.map((x, i) => i > 0 && !leans(x.s, S[i - 1].s) && !all.some(a => a.at < x.at && a.end > x.at));
  const marked = i => own[i].some(a => a.strength >= 1);
  // The sentence after an instruction is often its reason ("Water could reach the pipes"): it would rather stay with it
  const after = S.map((x, i) => i ? Math.max(follows(x.s, S[i - 1].s), marked(i - 1) && !marked(i) ? .7 : 0) * FOLLOW : 0);
  const cost = (i, j) => {   // sentences i to j - 1 as one chunk
    let w = 0, c = 6 + after[i]; for (let k = i; k < j; k++) w += W[k];
    if (w > 45) c += (w - 45) * .8; if (w < 12) c += (12 - w) * 1.5; if (j - i > 3) c += (j - i - 3) * 14;
    const m = own.slice(i, j).map(l => l.reduce((a, b) => Math.max(a, b.strength), 0)), top = m.filter(x => x >= 2).length; if (top > 1) c += (top - 1) * TWO;
    const first = m.findIndex(x => x >= 1); if (first > 0) c += 5;   // a marked sentence likes to start its chunk
    return c;
  };
  const best = [0], from = [0];
  for (let j = 1; j <= S.length; j++) { best[j] = Infinity; if (j < S.length && !can[j]) continue; for (let i = 0; i < j; i++) if (best[i] < Infinity && best[i] + cost(i, j) < best[j]) { best[j] = best[i] + cost(i, j); from[j] = i; } }
  const cuts = []; for (let j = from[S.length]; j > 0; j = from[j]) cuts.unshift(S[j].at);
  return cuts;
}
// Calmer bold: how many bold pieces inside sentences for each 100 words, and where that starts to be a lot
const BOLD_LOT = 5;
const api = { make, page, ends, leans, follows, unsure, words, BOLD_LOT };
if (typeof module === "object" && module.exports) module.exports = api; else root.MisreadChunks = api;
})(typeof self !== "undefined" ? self : this);
