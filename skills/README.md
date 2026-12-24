# Skills for AI assistants

Instructions and small programs that teach an AI assistant to use what this project made. Each folder is one skill:
a `SKILL.md` that says when and how to use it, and `scripts/` it can run. Many assistants that read files and run
commands can use them: copy the folder to where your assistant looks for skills, or just ask it to read the `SKILL.md`.

- **[reading-research-graph](reading-research-graph/SKILL.md):** search our research data, and find how studies connect.
  How to set it up with Claude Code, Devin and other tools: https://adourish.github.io/misread-catcher/help/
- **[update-research-graph](update-research-graph/SKILL.md):** keep your own copy of the research data: get our newest, add
  papers you have read, or start a new graph on another subject.
- **[misread-check](misread-check/SKILL.md):** find words in a text that a reader could misread without noticing, and the
  things the text asks for.
- **[clear-answers](clear-answers/SKILL.md):** lay out an AI's answers so they are easier to read: the answer first, short parts,
  and very little bold. It comes with a program that counts the bold and checks that no word changed.
- **[find-connections](find-connections/SKILL.md):** look across many studies from ten angles for what the authors may have
  missed, then try to break each idea.
- **[read-a-paper](read-a-paper/SKILL.md):** take findings out of a research paper, and have them checked by someone else.

They need Python 3.9 or later, and Node.js for `misread-check`. Nothing is sent anywhere, except that the first two
download our data file, and the first can fetch raw data from the researchers' own pages when you ask it to.
