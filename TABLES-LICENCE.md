# Where the word tables come from

The three files in `lib-tables/`, and the smaller copies in `small-tables/` (words, pairs of words and runs of three words, each with how often it was seen) were counted by `tools/make_tables.py` from 82 million words of text we may share:

| Text | Licence | Checked |
|---|---|---|
| Wikibooks in English, article text, download of December 2026, https://dumps.wikimedia.org/enwikibooks/ | Creative Commons Attribution-ShareAlike 4.0 | https://dumps.wikimedia.org/legal.html, 2026-12-22 |
| Tatoeba, English sentences, download of December 2026, https://tatoeba.org | Creative Commons Attribution 2.0 France (the site's usual licence) | https://tatoeba.org/en/terms_of_use, 2026-12-22 |

- **The tables are shared under Creative Commons Attribution-ShareAlike 4.0** (https://creativecommons.org/licenses/by-sa/4.0/), to respect the first text's licence. Credit: the writers of Wikibooks and Tatoeba.
- The program itself is under the MIT licence (`LICENSE`).
- This is our own reading of the licences, not legal advice.
- Not used: the SymSpell word lists. Their counts match Google's web counts (all but 16 of 82,767 shared words are identical), and we could not confirm a licence that lets us share them.
- Another choice: Google Books Ngrams, Creative Commons Attribution 3.0. Much bigger files; not needed so far.
- `src/turn-words.txt` was picked from `lib-tables/words.txt` by `tools/make-turn-words.js`, and `src/swap-words.txt` from the word and pair tables by `tools/make-swap-words.js`, so both are shared under the same licence as the tables.
