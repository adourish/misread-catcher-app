# Misread Catcher

**It marks the words you could misread without noticing.**

![A web page with a few words lightly marked. Pointing at "unsafe" shows: Could be read as "is safe to".](extension/store/shots/2-look-alike.png)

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
- Leaves the page itself alone, and works without AI or the internet. **What you read is never sent anywhere.**

It is not a dyslexia test, a spelling checker or a grammar checker.

## Does it work?

**We don't know yet if the marks help people.** No study with readers has been done, so we don't claim that they do.

- **Finding the words:** on 16 new pages it found 70 of 77 risky look-alikes and all 29 orders such as "Do not drive".
- **How many marks are worth a second look:** not settled. One AI said about 7 in 10. Two stricter AI judges, on other
  pages, agreed on only 13 of 80, about 1 in 6.
- **No person has checked any of these numbers yet.** The AI that said 7 in 10 also wrote the rule and counted the risky
  words. A human judge is needed.
- **What comes next:** a reading test. If the marks don't help, we will say so.

## The research

We looked for earlier studies before trusting the idea, and kept the ones that go against it.

- **[Public research page](https://adourish.github.io/misread-catcher/research/):** the same research, for anyone to read.
- **[A map of the research](https://adourish.github.io/misread-catcher/map/):** how each feature connects to the studies, flat or in 3D.
- **[The research graph](https://adourish.github.io/misread-catcher/graph/):** search 354 findings from 59 papers (41 of the findings, from 9 papers,
  are about AI models, not people), see how they connect and where nothing was found, and download the data. The file: [research/graph.json](research/graph.json) (CC BY 4.0).
- **[Ideas to test](https://adourish.github.io/misread-catcher/ideas/):** questions for reading researchers.
- **[What the research says](docs/research.md):** what we learned, what it changed in the tool, and every source.
- **[How we built it](docs/how-we-built-it.md):** what we tried, what failed, and the numbers.

## Where things stand (December 2026)

- **Browser extension** (Chrome and Edge): 1.2.1, with keywords in bold for skimming, was sent to the Chrome Web
  Store for review on 23 December 2026.
- **[Try-it page](https://adourish.github.io/misread-catcher/):** public. Paste your own text and see the marks, or try the
  [2-minute word check](https://adourish.github.io/misread-catcher/#word-check).
- **Word side panel:** built, not yet tried in Word itself.
- **Reading test:** being prepared. It starts after an ethics review.

## What is in this repository

- `docs/`: the research and the story of how it was built
- `paper/`: the sources, a log of our searches, and notes on how good the marks are
- `src/`: the word finder and its word lists ([how to use it in your own program](src/README.md))
- `extension/`: the browser extension, with its PDF reader ([more](extension/README.md))
- `try/`: the try-it page
- `word/`: the Word side panel ([more](word/README.md))
- `research/`: the data of the research graph, what its fields mean, and our ideas to test
- `skills/`: [skills for AI assistants](skills/README.md): search the research, check a text, read a paper
- `test/`: checks for the word finder
- `tools/`: scripts that check the finder, count marks and build the word lists
- `lib-tables/`, `small-tables/`: word tables used by an earlier version of the finder

## Licence

The program is under the [MIT licence](LICENSE). The word lists and tables are shared under Creative Commons
Attribution-ShareAlike 4.0, with thanks to the writers of Wikibooks and Tatoeba ([details](TABLES-LICENCE.md)). The research graph
(`research/graph.json`) is under Creative Commons Attribution 4.0: use it freely, and give credit.
