---
name: find-connections
description: Look across many studies for connections, contradictions, hidden causes and untested questions that the original authors may not have seen, from several angles, and then try to break each one. Use for deep analysis of the reading research graph or another set of research findings, for finding new research questions, or for preparing a study proposal.
---

# Find what the authors may have missed

Two jobs, done by different readers: **finders** look from one angle each, **breakers** try to prove them wrong. One reader
doing both keeps its own mistakes. In our first round, breakers changed 6 of 8 ideas.

## 1. Get the leads
    python scripts/candidates.py <graph.json> <output folder>

It lists, by counting only: pairs of topics no paper has studied together but that share a neighbour; findings with the same
measure in different people; findings that point different ways on one topic; results that found nothing; and what a topic was
never tested in. **These are places to look, not connections.** Most lead nowhere.

## 2. Look from one angle at a time
Give each finder one angle, all the findings, and the full papers where there is a copy.

1. **Clashes.** Two findings disagree. What differs: people, age, language, pace, task, measure? Which difference could explain
   it, and what would settle it?
2. **The missing link.** A study shows A leads to B, another shows B leads to C, and nobody has asked about A and C.
3. **The hidden cause.** What else changed along with the thing tested? Could one cause explain several findings at once?
4. **What was really measured.** Findings with one name but different measures, and different names for the same thing.
5. **Nothing found.** Results that found nothing, side by side. Too few people, the wrong measure, or really nothing?
6. **Who was left out.** Which claims rest on students, on one language, or on children, and are used for everyone?
7. **Step by step.** Follow one reader and one word: is it looked at, seen, recognised, fitted into the sentence, checked,
   remembered, acted on? Which step does each study test? Which step does nobody test?
8. **The outsider.** What would someone from hearing, driving, medicine or air traffic control say about the same pattern?
9. **Turn it round.** Take a claim everyone repeats and look for what speaks against it here.
10. **Already in the data.** Which question could be answered today from data that is already public?

## 3. Write each one down the same way
- **The claim**, in one sentence, and **why it might be true**, step by step.
- **The findings it rests on**, with ids, and for each what it really compared.
- **What speaks against it** in the same data. Never leave this empty: write "looked, found none".
- **What it predicts** that a dull explanation would not.
- **The cheapest test that could prove it wrong**, and if open data could do it.
- **How sure**, in words, and **what you did not read**.

## 4. Break them
A breaker gets the claims, not the finder's reasoning, and the full papers. For each: are the findings stated rightly; does the
step hold; is there a simpler explanation; who has said it before (search, and say what you opened)? Verdict: keep, reword, drop.

## 5. Rank what is left
By how new it looks, how cheap the test is, and how much it would matter to readers. **At most five.** Say how many were dropped.

## Rules
- Never add up or average numbers from different studies.
- Sharing a topic, a method or a group of people is not a connection.
- "New" means "we found nobody who said it, in this search".
- Before touching open data, write the plan down and save it. Then list what you changed, and if you had seen the numbers.
- AI did this: say so, and say if a person has checked it.
