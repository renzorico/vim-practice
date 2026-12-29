# UNSAVED

**A game that teaches Vim, from zero.** Something is deleting the world, row by row. Learn Vim, and take it back.

### [Play it in your browser](https://renzorico.github.io/vim-practice/)

Free, no account, no install. You need a keyboard: every key in the game is a real Vim key.

![The title page: a hooded figure deletes a village with the Vim command dd, while the people run.](docs/readme/title.png)

## How it works

The world is a page of text. You walk it with Vim's own motions, and one command is one turn. So playing is practising.

| | |
|---|---|
| ![A map: stone slabs over a drop, with the keys w, e and b shown where they lead.](docs/readme/lowlands.png) | ![A written stage: a small program to edit until it matches the copy beside it.](docs/readme/program.png) |
| **Maps** teach the keys that move: words, counts, jumps, search, marks. | **Written stages** teach the keys that edit, on files that look like work. |

- **30 stages in 8 worlds**, from `h j k l` to text objects, registers, visual blocks, `:%s` and macros.
- **Stars** for how close you come to the shortest way we know.
- **The Copybook**: practice for each key, spaced out so that you meet it again before you forget it.
- **Today's page**: five exercises on what you have reached, new every day.
- **A last battle** that uses everything you learned.

![The last page: Tilde climbs a wall of words while a giant hand tears the rows below.](docs/readme/last-page.png)

## How it was built

I am [Renzo Rico](https://github.com/renzorico), a data scientist and teacher. I direct the game: what it teaches, how it plays, what is good enough. AI agents write the code, and this repository is also a study of how to make that reliable.

- **Frozen contracts.** The types between the engine, the world, the story and the game are written first, and builders may not change them.
- **Two vendors check each other.** Claude builds and Codex reviews, or the other way round.
- **Real Neovim is the judge.** 1,700 recorded cases compare what the game's Vim engine does with what Neovim does.
- **Tests decide, not trust.** About 4,000 tests run before every merge. They also replay the stages from their keys alone.
- **A log of every change**, with what went wrong and what it taught: [docs/BITACORA.md](docs/BITACORA.md).

| Part | What it is |
|---|---|
| `packages/engine` | The Vim engine, in pure TypeScript with no dependencies on the browser |
| `packages/world` | The turn-based world: maps, enemies, rules |
| `packages/story` | Dialogue, quests and choices |
| `packages/curriculum` | What is taught and in what order, and the exercises |
| `apps/game` | The game itself: React, Phaser, sound |

More: [the plan](docs/MASTERPLAN.md), [which model does what](docs/MODEL-ROUTING.md), [what the game covers](docs/LEARNING-REVIEW.md).

## Run it

```bash
npm install
npm run dev -w @escape/game   # http://localhost:5173
npm run typecheck
npm test
```

No environment variables are needed. The live game sends anonymous counts of how far people get ([what is counted](apps/game/public/privacy.txt)); a copy you run yourself sends nothing. `escape` in the package names was the first name of the game.

## Something wrong?

[Open an issue](https://github.com/renzorico/vim-practice/issues/new), or choose "Report a problem" in the game's menu.

## Rights

No licence has been chosen yet, so all rights are reserved: please ask before you reuse the code, the art or the story. The fonts and libraries keep [their own licences](apps/game/public/licences.txt).

Vim was made by Bram Moolenaar and its community. This game is not part of the Vim project.
