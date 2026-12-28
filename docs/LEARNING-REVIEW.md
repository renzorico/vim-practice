# Learning review: from 0 to 100 in Vim

Asked by Renzo on 2026-12-28, while playing: "the promise is from 0 to 100 in vim with this game, most levels I feel are too basic and the keys are not really connected to anything", with `d2aw` and `d2i(` as examples that "feel detached from reality".

This compares what the game teaches with what people do in Vim at work. Every claim about the engine was checked by typing the keys into it.

## What is wrong

1. **The practice had no reason.** The Copybook took random sentences from different places, dropped "ink" on them and asked for a key. Nothing said when you would want that key.
2. **Some keys are tricks nobody uses.** `d2aw`, `d2ap`, `d2a(` and `d3a(` ask you to count what is around the cursor. People delete once and press `.`, which also shows what it did.
3. **The map levels stay abstract, and nothing led from them to a file.** A stone is a fine way to feel what `w` does, but the "On paper" sheets after a level edited `call(now, or later)`, not a file.
4. **The end of the road is missing.** See the table.
5. **The strongest combinations come late or never.** `ciw` with `.`, and `*` with `ciw`, `n` and `.`, are what makes Vim fast. No exercise asked for them.

## What the game covers

| Skill at work | Where | State |
|---|---|---|
| Move by letters, words, row ends, blocks, file ends | Worlds 0, 1, 3 | Good |
| Fix, delete, undo, repeat | World 2 | Good |
| Type, add rows | The Lamp Log (stage 4), the ledger | Good: the first word is typed after three levels |
| Jump to a character, a bracket | World 3 | Good |
| Cut, copy, put, named copies | World 4 | Good |
| Change with text objects | World 5 | Good keys, artificial tasks |
| Search, same word, marks | World 6 | Good |
| Blocks and selections | The study | Good |
| Save | The Lamp Log (stage 4), the last level | Good, but only two stages ask for it |
| Replace in the whole file (`:%s`) | The Scribe's Program | Good, with practice |
| Indent (`>>`, `<<`, `>ip`) | The Scribe's Program | Good, with practice |
| Capitals (`~`, `gUiw`, `guiw`) | The Scribe's Program | Good, with practice |
| Count up and down (`Ctrl-a`, `Ctrl-x`) | The Scribe's Program | Good, with practice |
| Join rows (`J`) | The Scribe's Program | Good, with practice |
| First word of a row (`^`), long words (`W`) | Nowhere | The engine has them |
| Record and play back (`q`, `@`) | The Lost Pages | Good, with practice and a whole job |
| Windows, several files, plugins, settings | Nowhere | Out: the game is one text on one screen |

## The plan

1. **Real files everywhere the player types** (done with this review): Copybook exercises on neighbouring rows of a real file, with its name and a reason. "On paper" sheets are to-do lists, code, logs, settings and web pages, each with the moment you would use the key.
2. **No counted text objects** (done with this review). A test keeps them out of the Copybook. The Reading Room teaches that where you stand picks the pair of brackets.
3. **The missing keys** (done): indent, capitals, join, count, replace in the whole file. The stage The Scribe's Program teaches them on a small program that does not run until it is mended, and the Copybook has practice for each.
4. **Whole jobs** (done): nine real files with three to five things wrong and no key named, in the Copybook under Real work. The first two open after Copper Port, the last one after The Lost Pages. Any way counts; a short way can be watched. That is the test of the promise.
5. **Record and play back** (done): The Lost Pages, on a list that has to become data.
6. **Typing and saving early** (done): The Lamp Log ends World 1 with `i`, `A`, `Esc` and `:w`.

## Rules for new exercises

- Say what is wrong with the text, not which key to press, whenever the player already knows the key.
- Rows around the edit come from the same file.
- If a Vim user would not do it that way, it is not an exercise.
