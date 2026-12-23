---
name: misread-check
description: Find the words in a text that a reader could misread without noticing because a look-alike also makes sense ("unsafe" and "safe", "cannot" and "can", a skipped "not"), and list what the text asks the reader to do, when, and how much. Use before sending an email, notice, instruction or form that must not be misread, or when asked to check a text for easily misread words or for people with dyslexia.
---

# Check a text for easily misread words

Runs the word finder of Misread Catcher on a text. Plain rules and word lists: no AI, nothing sent anywhere. English only.
Keep this folder inside the repository, because the program uses the repository's `src/`. Needs Node.js.

    node scripts/check.js letter.txt            or:  some-command | node scripts/check.js
    node scripts/check.js letter.txt --every    every word on the lists, not only the likely ones
    node scripts/check.js letter.txt --json

It prints each word with its sentence and what it could be taken for, then the things to do, dates and amounts.

## How to use the answer
- **It points, it doesn't judge.** Most marks are fine as they are. In our own check AI judges found only about 1 in 10 of
  them truly risky. Look at each in its sentence and drop the harmless ones before you tell anyone.
- Worst first: an order or a warning where losing "not" or "un-" turns it round, about health, money, safety or a deadline.
- **When you are asked to improve the text,** offer the change and let the person decide. Ways that avoid the trap: say what to
  do, not what not to do ("Keep the gate shut", not "Do not leave the gate open"); put the warning first; use a word with no
  look-alike ("dangerous", not "unsafe"); one instruction in each sentence.
- Never change the meaning, and never quietly drop a warning.
- It misses things, above all in emails. An empty answer does not mean the text is safe.
- **Don't say that it helps people with dyslexia.** Nobody has tested that yet.
