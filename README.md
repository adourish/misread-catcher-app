# Misread Catcher

**Long text, made easier to read.**

Misread Catcher breaks up walls of text and marks what's easy to miss, like "do not" and deadlines. It never changes
a word.

**Website: [adourish.github.io/misread-catcher](https://adourish.github.io/misread-catcher/)**: try it on your own
text, read the research, and see where the project is.

> **Early research project.** The browser extension and the Android app are alpha versions: early, still changing, and
> they will make mistakes.

![A web page with a few words lightly marked. Pointing at "unsafe" shows: Could be read as "is safe to".](extension/store/shots/2-look-alike.png)

## Three promises

- **Free.**
- **No AI inside:** plain rules, the same every time.
- **Nothing you read is saved or sent.**

**It will miss things.** It marks what plain rules can find. A part with no mark can still matter
([what it can never know](https://adourish.github.io/misread-catcher/design/#cant-know)).

## Why it exists

Most reading slips fix themselves. The sentence stops making sense, so you go back.

Some don't. Read "The water is **unsafe** to drink" as "**safe** to drink", and nothing after it tells you that you
got it wrong. We call that a **silent misread**.

- **You can't look twice at a word you don't know you misread.** So the help has to come from outside.
- **A spelling checker can't help.** The word on the page is right. The slip is in the reading.
- **It can matter:** medicine labels, safety notices, contracts, messages from work.

Misread Catcher marks those few words, so you know where to look twice. It is made with dyslexic readers in mind.
Studies show that readers without dyslexia misread look-alikes too.

## How it started

This project didn't start with dyslexia. I asked an AI to find problems that nobody had solved, perhaps because the
work was never affordable before. I turned down its early ideas because they wouldn't really help anyone. Then I told
it to pick.

It chose silent misreading. I never asked for a dyslexia tool. That was the AI's choice.

I kept going because this could help a lot of people, and I couldn't find a tool that does it.

## What it does

- Marks words whose look-alike would **turn the sentence round**: "unsafe" and "safe", "cannot" and "can", "without"
  and "with".
- Marks most uses of "not", which is easy to skip.
- Shows the look-alike when you point at a mark.
- In the test version only: breaks up walls of text into short parts. The version waiting for the store's review
  marks words but doesn't break up text yet.
- Leaves the page itself alone, and works without AI or the internet. **What you read is never sent anywhere.**

It is not a dyslexia test, a spelling checker or a grammar checker.

## Does it work?

**We don't know yet if the marks help people.** No study with readers has been done, so we don't claim that they do.

- **Finding the words:** on 16 new pages it found 70 of 77 risky look-alikes and all 29 orders such as "Do not drive".
- **How many marks are worth a second look:** not settled. One AI said about 7 in 10. Two stricter AI judges, on other
  pages, agreed on only 13 of 80, about 1 in 6. More on the research page:
  [How good are the marks?](https://adourish.github.io/misread-catcher/research/#how-good-are-the-marks)
- **No person has checked any of these numbers yet.** The AI that said 7 in 10 also wrote the rule and counted the risky
  words. A human judge is needed.
- **What comes next:** a reading test. If the marks don't help, we will say so.

## The research

We looked for earlier studies before trusting the idea, and kept the ones that go against it.

- **[Public research page](https://adourish.github.io/misread-catcher/research/):** the same research, for anyone to read.
- **[A map of the research](https://adourish.github.io/misread-catcher/map/):** how each feature connects to the studies, flat or in 3D.
- **[The research graph](https://adourish.github.io/misread-catcher/graph/):** search 787 findings from more than 100 papers (41 of the findings, from 9 papers, are about AI models, not people), see how they connect and where nothing was found, and download the data. The file: [research/graph.json](research/graph.json) (CC BY 4.0).
- **[Ideas to test](https://adourish.github.io/misread-catcher/ideas/):** questions for reading researchers.
- **[How we design for easy reading](https://adourish.github.io/misread-catcher/design/):** the rules we follow, how
  sure we are of each, and the standards we aim to meet.
- **[What the research says](docs/research.md):** what we learned, what it changed in the tool, and every source.
- **[How we built it](docs/how-we-built-it.md):** what we tried, what failed, and the numbers.

## Where things stand (December 2026)

It started on 22 December 2026, so it is very new. The website's
[Where we are](https://adourish.github.io/misread-catcher/#where) part is kept up to date.

- **Browser extension** (Chrome and Edge): alpha. Version 1.2.1 is waiting for the Chrome Web Store's review. The newest test
  version, 1.7.0, has the calm view and marks only what has a good reason: [install it from a download](https://adourish.github.io/misread-catcher/get/).
- **Android app:** alpha, on our own phone only.
- **[Get the tools](https://adourish.github.io/misread-catcher/get/):** install the browser extension from a download.
- **[Try-it page](https://adourish.github.io/misread-catcher/try/):** public. Paste your own text and see the marks, or
  try the [2-minute word check](https://adourish.github.io/misread-catcher/try/#word-check).
- **Word side panel:** built, not yet tried in Word itself.
- **Reading test:** being prepared. It starts after an ethics review.

## Tell us about a problem

- **[Open an issue](https://github.com/adourish/misread-catcher-app/issues/new/choose):** "Something got in my way" or
  "Something was marked wrong or missed". Issues are public: please don't paste private emails or messages.
- **No GitHub account?** Press "Send feedback" on the [try-it page](https://adourish.github.io/misread-catcher/try/).
- **[Accessibility](https://adourish.github.io/misread-catcher/accessibility/):** what works, the gaps we know about,
  and how we check.

## What is in this repository

- `docs/`: the research and the story of how it was built
- `paper/`: the sources, a log of our searches, and notes on how good the marks are
- `src/`: the word finder and its word lists ([how to use it in your own program](src/README.md))
- `extension/`: the browser extension, with its PDF reader ([more](extension/README.md))
- `try/`: the try-it page
- `word/`: the Word side panel ([more](word/README.md))
- `research/open-data/`: other researchers' data, shared with credit ([what is here](research/open-data/INDEX.md))
- `research/`: the data of the research graph, what its fields mean, and our ideas to test
- `analyses/`: our own analyses of open data, with the plans and programs, [open for checking](analyses/README.md)
- `AGENTS.md`: start here if you are an AI tool, or ask yours to read it
- `skills/`: [skills for AI assistants](skills/README.md): search the research, make AI answers easier to read, check a text, read a paper
- `test/`: checks for the word finder
- `tools/`: scripts that check the finder, count marks and build the word lists
- `lib-tables/`, `small-tables/`: word tables used by an earlier version of the finder

## Licence

The program is under the [MIT licence](LICENSE). The word lists and tables are shared under Creative Commons
Attribution-ShareAlike 4.0, with thanks to the writers of Wikibooks and Tatoeba ([details](TABLES-LICENCE.md)). The research graph
(`research/graph.json`) is under Creative Commons Attribution 4.0: use it freely, and give credit. The data in
`research/open-data/` belongs to the researchers who made it. Three sets are under the licence they chose, CC BY 4.0.
The fourth (Johnson 2024) is here with the author's permission: free to download and use, cite the source. Credit them as each README there says.
