# Audit: UNSAVED (vim-practice)  2026-12-29  mode: deep
Commit: c5f4ee5   Auditor model: Claude Opus 5.6 (claude-opus-5-6)   Builder model(s): Opus, Fable, Codex, Sonnet, Haiku, Ollama (per docs/BITACORA.md)

## Verdict
Ship with fixes. The game works: type-check is clean, and every test I ran passed. The biggest problem is the story line. After the Canopy (stage 9 of 30) no dialogue names the Unwriter for 20 stages. The goal "Find the Scribe" is not on the play screen, and "What happens next?" first appears on the Last Page.

Two corrections for the owner:
- **Blots:** they do hit players who crawl. The Margin and the Lighthouse can kill them. They never matter because the note at the top always shows the next safe keys, and in 9 stages the blots together cannot kill.
- **Tests:** there are 6,934, but the count costs almost nothing. 28 tests take 80% of the time. About 1,900 can go or be merged without losing protection.

## Top 5 to fix first
1. **F-001, F-002, F-003:** put the goal on the play screen, name the threat in every world, and plant "What happens next?" before the end. This is mostly dialogue; ready lines are below.
2. **F-004:** stop showing the solution at all times, and stop blot intros from giving the answer.
3. **F-005:** add moving blots at the tested cells below, and make the Minotaur walk.
4. **F-006:** dying in the Marked Way shows the Margin's hint (`12l` on "the road").
5. **F-011, F-012:** move the long solver proofs out of the normal run and delete the capped searches that prove nothing.

## Findings

### [HIGH] F-001 The danger disappears from the story for 20 stages
- Where: `packages/story/content/*.json`. Last mentions are `canopy.intro` and `canopy.fern` (canopy.json:291).
- Status: verified
- Problem: no dialogue or cutscene from `glades` to `roll` (stages 10 to 29) contains the word "Unwriter".
- Evidence: I searched all 412 text boxes. An entity of kind `unwriter` exists only in lighthouse.json and last-page.json. The Unwriter is seen once, in stage 3, then at the end.
- Fix: one line per world (Part 1). Show it erasing something in at least Worlds 2, 4 and 6.

### [HIGH] F-002 "Find the Scribe" is not on the play screen
- Where: `apps/game/src/play2/help/HelpHere.tsx:13` is the only use of `goalLine`; `docs/MASTERPLAN.md:176`.
- Status: verified
- Problem: the plan says "the HUD keeps 'Find the Scribe' visible". The code shows it only inside Help. No Margin dialogue mentions the Scribe either; the Elder only asks for a warning to the Lighthouse. A player who presses Esc in the intro never learns the goal.
- Fix: draw `goalLine(stage.world)` in `ObjectiveHud`, and change `margin.elder` (Part 1).

### [HIGH] F-003 The final question is never planted
- Where: last-page.json:1184 (`last.alone`) and :153 (step `ask`).
- Status: verified
- Problem: the text says "Dot heard that question every night, at the end of every page." No earlier page, note or Dot line contains it. The player is asked to type a sentence they have never seen.
- Evidence: a search for "happens next" finds only last-page content, the finale code and its tests.
- Fix: plant it in `margin.mira-again`, `lowlands.note`, `cut.end`, `reading.folio-through`, `mouth.echo-through` and `study.end`.

### [HIGH] F-004 The note always shows the next keys, so there is no puzzle and no danger
- Where: `apps/game/src/play2/PlayScreen.tsx:109-110`, `apps/game/src/story-ui/ObjectiveHud.tsx` (`objective-hud__guide`).
- Status: verified by simulation; not watched in a browser
- Problem: the guide is computed from the live position and shown whenever nobody is speaking. `play2/stageGuides.test.ts` even proves, for 16 stages, that "doing only what the screen says clears it".
- Evidence: I played all 22 field stages through the real session code, pressing only what the note says and walking to its markers one step at a time. 18 cleared, with one heart lost in total (Warehouse). In the other 4 (Quarry Road, Glades, Customs, Counter) my script could not walk to the marker.
- The same answers are in the intros: `warehouse.intro` "`2j` jumps it; `j` twice stops on it", and near-identical lines in `customs.intro`, `counter.intro`, `marked.intro`, `quarry-road.intro` and `gallery.intro`.
- Fix: show keys the first time a key is taught. After that show only the objective, and bring the keys back after two failed tries or on `:hint`.

### [HIGH] F-005 Most blots are static, burst after one hit, and cannot kill
- Where: `packages/world/src/sim/entities.ts:71-78` (a blot is removed when it hits); `packages/world/src/sim/index.ts:19` (hearts refill each stage).
- Status: verified
- Problem: total blot damage is below 3 hearts in 9 stages: Quarry Road, Canopy, Glades, Warehouse, Customs, Counter and Gallery (1 each), Gates and Mouth (2 each). Shaft, Jetty, Stacks, Reading and Archive have no enemy. A lost heart costs only a star.
- The Lowlands blots appear only at cell 9,12 (`lowlands.jetty`, lowlands.json:397). The best route and the note both jump over that cell with `$`, so those players never see them.
- The Minotaur is a counter in a corner (`put` "M") and never moves.
- Fix: see "Tested enemy placements".

### [MEDIUM] F-006 Wrong hint after dying in 9 stages
- Where: `apps/game/src/play2/PlayScreen.tsx:189-192`
- Status: verified
- Problem: without its own `<stage>.death-hint`, a stage shows the Margin's: "On the road, press `12l`".
- Evidence: missing for jetty, warehouse, customs, stacks, reading, archive, mouth, gallery and marked. Death in the Marked Way is reachable: crawling `ma3h2k`, `l` x7, `j` x6, `h` x7, `j` x2, `l` x8 died on turn 28.
- Fix: add the 9 hints, fall back to `stage.hints[0]`, and add one test that every field stage has a hint.

### [MEDIUM] F-007 The carved letters lead nowhere, and one is wrong
- Where: lighthouse.json:273 and gates.json:703 both light "R".
- Status: verified
- Problem: the plan's letters are O, E, R, D, Q, A. The content gives R, E, R, D, Q, A, so O never lights. The Lighthouse scene never tells the player its letter. No game screen reads `story.statues` (only the save schema, `progress.ts:21`), and the new ending does not use the letters.
- Fix: either pay it off on the Last Page or cut the letters. If kept, change the Lighthouse to "O" and say it in `lighthouse.end`.

### [MEDIUM] F-008 The Scribe's trail goes cold instead of warm
- Where: lighthouse.json:254, `counter.end`, `notary.end`
- Status: verified text; the reading is mine
- Problem: the Lamplighter saw the Scribe "three nights ago". Later keepers say "before the Flicker". The chase moves away from the target, and the intro says the writer "never came back".
- Fix: each world should give fresher news (two nights, last night, this morning).

### [MEDIUM] F-009 The Cut gives contradictory goals
- Where: `packages/world/content/cut/cut.json:6`; `packages/story/content/cut.json:31` and `:40`
- Status: verified
- Problem: the goal says "bring them back" and step 4 says "Bring Dot back to the start". The stage then ends down a stair on the other side.
- Fix: make the goal "Free who is caged, and get out together."

### [MEDIUM] F-010 Intros break the project's own limits
- Where: `docs/MASTERPLAN.md` section 3.7 (2 boxes in an intro; no "Vim" as an explanation before the end)
- Status: verified
- Evidence: 12 of 30 intros exceed 2 boxes. Jetty and Marked have 5; Counter, Stacks, Reading, Archive, Notary and Gallery have 4; Log, Warehouse, Customs and Last Page have 3. "Vim" appears in `jetty.intro`, `customs.oil`, `stacks.intro`, `reading.intro`, `archive.lifted` and `roll.intro`.
- Fix: keep one story box and one key box; move the rest to the moment of use. Add a lint rule.

### [MEDIUM] F-011 Ten solver tests prove nothing
- Where: the capped "old commands" searches in `play2/`: counter:131, customs:145, notary:223, reading:225, stacks:195, mouth:147, gallery:140, labyrinth:231, warehouse:174, jetty-finalize:14
- Status: verified
- Problem: `solveStage` returns null when it hits its limit (`packages/world/src/solver/index.ts:289`), and these tests expect null. Nine stop at 50, 300 or 1,000 states and the tenth at 5,000. Counter's "old" command list is the same list as the stage's own (`session.ts`: `COUNTER_COMMANDS = CUSTOMS_COMMANDS`). BITACORA says it itself: "a null from a capped search proves nothing."
- Fix: delete them. Keep the `cargoStayedInRacks` check in the Warehouse test.

### [MEDIUM] F-012 A few proofs take almost all the test time
- Where: see Part 3
- Status: verified by timing
- Fix: run them behind `PROVE=1`, nightly or when a map or the engine changes.

### [LOW] F-013 A skipped proof reports as passed
- Where: `apps/game/src/play2/labyrinth.test.ts:265-270` (`if (skip) return`)
- Status: verified
- Fix: use `it.skipIf`.

### [LOW] F-014 The first game is still in the repository
- Where: `apps/game/src/play/`; `ui/` ChallengeRoom, Gallery, Header, LessonCard, MapScreen, SolutionReplay, TitleScreen, glyphs, labels; `packages/curriculum/src/world`, `src/generators`, most of `src/session` and `src/skills`; `packages/curriculum/levels`; `tools/levels`; `tools/draft-levels.ts`
- Status: verified by following imports from `main.tsx`
- Note: the live game needs only `OVER_PAR_FACTOR` from `session` and `effectiveBox` from `skills`. Move those two first.

### [LOW] F-015 Hearts are drawn where no enemy exists
- Where: `PlayScreen.tsx:135`, against the comment in `ObjectiveHud.tsx` ("0 where nothing can hurt the player")
- Status: verified. Affects Shaft, Jetty, Stacks, Reading and Archive.

### [LOW] F-016 No licence file
- Status: verified. Decide this before selling anything.

---

# Part 1: Story and danger

**How I measured**
- *Best:* the stored solution.
- *Slow:* the same route with counted moves pressed one at a time.
- *Clumsy:* the slow route plus a wasted back-and-forth before about 1 in 5 commands, 200 runs. The figure is the share of runs that lost at least one heart.
- "n/a" means the slow route breaks the puzzle, so the number would mislead.
- No best route loses a heart in any stage.

| Stage | Who needs help | Unwriter there | Slow / clumsy | Main-line beat |
|---|---|---|---|---|
| Margin | The Elder; the village lost a row | Named | Dies / 55% (all die) | Warn the Lighthouse. Scribe not named |
| Lowlands | Nobody clearly (Wren's boot) | Only a blank field | 0 / 0%. Crawling the jetty costs 2 | Page 1, brother |
| Lighthouse | The Lamplighter | **On screen, erasing rows** | Dies / 61% (57% die) | "In another buffer" |
| Lamp Log | The Lamplighter | Named | none | Saving protects a page |
| Quarry Road | Ash's crew | Named, past | 1 / 74% | Page 2 |
| Cut | Dot | none | 1 / 84% | The Scribe left Dot |
| Shaft | The Mason | "A row's missing" | none | Carving, E |
| Ledger | Ash's crew | none | none | none |
| Canopy | Fern | Named, last time | 0 / 0% | none |
| Glades | Pilcrow | none | 1 / 100% | none |
| Gates | Ope and Shut | none | 0 / 9% | Page 3, R |
| Manifest | Semi | none | none | none |
| Jetty | Bitt | none | none | Page 4 |
| Warehouse | Ream | "Someone else" copies | n/a. Note-follower lost 1 | none |
| Customs | Tare | The clerk is blamed | n/a | none |
| Counter | The clerk | none | 1 / 100%, plus the count of 8 | D, "before the Flicker" |
| Harbour | Cleat | none | none | none |
| Stacks | Quire | none | none | Page 5 |
| Reading | Folio | none | none | none |
| Archive | Index | none | none | none |
| Notary | The librarians | none | Only the clauses. The step-by-step walker finished with 6 of the fatal 7 | Q, "recover" |
| Contract | The librarians | none | none | Names the Minotaur |
| Mouth | The Echo, unclear | none | 1 / 100% | none |
| Gallery | Nobody | none | 0 / 0% | The Scribe's words |
| Marked | Tilde needs a lamp | none | Crawling can kill / n/a | none |
| Labyrinth | Nobody | none (Minotaur unseen) | 0 / 0%, plus the hoofprint count | A |
| Study | The Scribe | none | none | Page 6, "last page" |
| Program | The Scribe | none | none | Lost pages |
| Roll | The Scribe | none | none | Lost pages |
| Last Page | Everybody | **On screen, speaks** | 0 / 72% (19% die) | The question, `:w` |

## Smallest changes per world
All lines fit 2 rows of 48 characters (checked). "/" is the row break. Some existing tests pin exact wording and will need updating.

**World 0, Margin**
- `margin.elder`, box 2: "Find the Scribe, child. Make them save us. / First, warn the Lighthouse, east of here."
- `margin.mira-again`, box 1: "The Scribe's pages all ended on a question: / what happens next? Nobody asks it now."
- `margin.end`: "Behind you, a field goes blank. It's coming. / Ahead, the Lowlands. What happens next?"

**World 1, Lowlands**
- `lowlands.note`, box 1: "Page 1. Each night my brother asked me: what / happens next? I wrote a jetty. He had to wait."
- Move the blot spawn from `lowlands.jetty` to `lowlands.note`, at 9,14 and 9,18. Tested: `$` still clears in 8 turns with 3 hearts, and now jumps over blots the player can see. Crawling costs 2 hearts.
- `lighthouse.end`, add after the lamp: "The grey one ran from the light. South, the / way the Scribe went. It's after them too."

**World 2, Quarry**
- `quarry-road.end`: "The road is open. Behind you, the grey one / is wiping the river. Below, someone builds."
- `cut.end`, add Dot: "What happens... next? ...next?"
- `shaft.mason`: spawn an `unwriter` that erases row 0 twice while the player leaves. Tested: still clears at par with 3 hearts, and two rows vanish.
- The same idea on `quarry.far` keeps par, but only one row went in my test, so its path needs tuning.

**World 3, Wordwood**
- `glades.pilcrow-rope`, new first box: "One Scribe went down. One grey one, after. / I counted the rows between them. Four."
- `manifest.end`, last story line: "Behind you, the Wordwood goes blank, leaf by / leaf. Ahead, Copper Port. Someone saw them."

**World 4, Copper Port**
- `jetty.intro`, box 1: "The Scribe? Ream saw them last. But the ferry / dumped its cargo all over my jetty. I'm Bitt."
- `jetty.ream-through`, box 2: "The grey one took my order book. Now someone / fills my shelves with copies. Wrong ones."
- `harbour.end`: "Out at sea, the water goes blank. The Scribe / took the road to the library. So do we."

**World 5, Library**
- `stacks.intro`, box 1: "The Scribe? They signed our contract, below. / I'm Quire. Dust blocks the way down."
- `reading.folio-through`, box 1: "Free hands. I stop before every last page. / Tell me, when you know: what happens next?"
- `archive.end`, add Index: "Two shelves went blank since breakfast. It's / in the building. Go down. Don't stop to read."
- `contract.end`: "Upstairs, the stacks are going blank. The / Scribe is below. Run."

**World 6, Echo Caves**
- `mouth.echo-through`, new first box: "...what happens next? ...happens next? / Somebody asked it here, once. I kept it."
- `study.end`, page 6: "Page 6. I read it to the empty room. It asked / me what happens next. It was only the Echo."
- `roll.end`: "The list runs. Upstairs, the study goes blank. / It has found the last page. So have we."

## Tested enemy placements
Each is one extra blot that chases, damage 1. With each one alone, the stored route still clears at par with 3 hearts. "Punished" is the share of slightly slower clearing routes that newly lose a heart. "Closest" is how near it gets on the best route.

| Stage | Cell | Moves every | Punished | Closest |
|---|---|---|---|---|
| Lowlands | 5,14 | 2 turns | 14 of 36 | 1 |
| Quarry Road | 2,7 | 2 | 18 of 52 | 1 |
| Shaft | 5,20 | 1 | 9 of 22 | 1 |
| Canopy | 7,14 | 2 | 10 of 44 | 1 |
| Gates | 18,3 | 2 | 12 of 43 | 1 |
| Jetty | 3,15 | 2 | 12 of 29 | 1 |
| Warehouse | 4,1 | 2 | 11 of 46 | 1 |
| Customs | 1,8 | 2 | 14 of 54 | 1 |
| Stacks | 1,1 | 1 | 14 of 33 | 2 |
| Reading | 2,1 | 2 | 19 of 51 | 1 |
| Archive | 6,2 | 2 | 14 of 30 | 1 |
| Gallery | 7,4 | 1 | 14 of 43 | 1 |
| Labyrinth | 4,3, as the Minotaur | 2 | 17 of 35 | 1 |

- Glades, Counter and Mouth had no good cell. Leave the Notary to its clauses.
- Do not add them all at once. Start with Lowlands, Jetty, Reading and Labyrinth.
- Trigger areas do not move with the text (`packages/world/src/sim/index.ts:89`). Erase rows below the player, not above, in stages that use area triggers.
- An earlier decision left the Lowlands without a chaser because it caught 15 of 16 slower routes (BITACORA 2026-12-04). This cell catches 14 of 36.

---

# Part 2: Gameplay per stage
Based on content and simulation, not on watching a person play.

| Stage | Issue |
|---|---|
| Margin | 28 single steps before the first useful idea. Fine as a tutorial; cut the walk back from Mira |
| Lowlands | Good. Danger invisible (F-005) |
| Lighthouse | Best stage: threat, reason and key fit together. Use it as the model |
| Quarry Road | Clear. First "count past a blot" |
| Cut | Contradictory goal (F-009). 4 steps and a 5-box Dot scene |
| Shaft | Short, clear, no danger |
| Canopy | Six branches of the same action. The blot never reaches anyone |
| Glades | Down, up, down again. The goal lists three jobs in one sentence |
| Gates | 19 text boxes for 8 moves, the most in the game |
| Jetty | 5-box intro before the first key |
| Warehouse | A step-by-step walker took 57 single steps. The most walking in the game |
| Customs | The nets cannot be walked through; the player needs `w` or `f`, and no text says so |
| Counter | Needs named registers with counts straight after Customs. Hard but fair |
| Stacks, Reading, Archive | Three stages with one pattern: do it, repeat with `.`, then the exception. No danger |
| Notary | 6 new text objects at once. Step-by-step play finishes one clause from losing |
| Mouth, Gallery | Same idea: search, then a count to skip a blot |
| Marked | Four items to fetch; the goal is one long sentence |
| Labyrinth | Good rule; the Minotaur is never seen |
| Last Page | Uses everything learned, with a visible count. Strong |

**Repeated idea:** "a blot sits on the path, a count jumps it" is the threat in 8 stages: Quarry Road, Glades, Warehouse, Customs, Counter, Mouth, Gallery and Marked. Replace about half with moving blots.

**Difficulty jumps**
- Contract: 157 keys at best, against 93 for the next longest text stage and 23 to 56 for the rest. Split it in two.
- Program: 5 new commands on one page (`:s`, `>`, `gU`, `J`, `Ctrl-a`).
- Harbour: 4 new commands and 93 keys.
- Manifest teaches nothing new, so it is a good place to move something.

---

# Part 3: The test set
**6,934 tests in 182 files.** I ran 177 files in groups: 6,886 tests, 0 failures, 10 skipped. Total file time was 266 s on this Mac.

| Kind | Tests | Files | Keep? |
|---|---|---|---|
| Neovim comparison (`tools/golden/golden.test.ts`) | 1,490 | 1 | **Keep all.** The only proof the game behaves like real Vim. 0.03 s |
| Same 1,490 cases again, checking edits (`packages/engine/src/edits.test.ts`) | 1,518 | 1 | Keep the check, merge to one test per case file. 0.21 s |
| Golden tooling | 66 | 2 | Keep |
| Other engine tests | 480 | 8 | Keep |
| World rules and schema | 226 | 10 | Keep |
| World solver | 89 | 5 | Keep |
| Story engine and schema | 103 | 2 | Keep |
| Copybook drills | 360 | 5 | Keep, fewer seeds. About 65 s |
| **Old game** | **413** | 11 | **Delete with the old code** |
| Curriculum runner, solver, catalog | 151 | 3 | Keep; the drills use them |
| Map checks | 87 | 5 | Keep |
| Stage files | 552 | 29 | Keep, minus the duplicates below |
| Best-route files (`*finalize*`) | 24 | 14 | Keep replays; move proofs to `PROVE=1` |
| Rules across all stages | 201 | 12 | **Keep.** Best protection for content |
| Key cards, help, notebook | 286 | 14 | Keep |
| Scene, title, intro, ending | 355 | 22 | Keep |
| Audio | 187 | 8 | Keep |
| Other interface and session | 346 | 30 | Keep |

## Where the time goes
28 tests take 1 second or more: 213 of the 266 s.

| Test | Seconds | Action |
|---|---|---|
| labyrinth.test.ts, "proves par 9 over marks and search" | 71.1 | `PROVE=1`. That group peaked at 3.3 GB |
| drills.test.ts, whole file | 61.5 | Cut `SEEDS` from 200 to about 40 (line 17); full set nightly |
| jetty-finalize.test.ts:14 | 28.0 | Delete (F-011) |
| marked.test.ts:210 | 24.6 | `PROVE=1` |
| lighthouse-finalize.test.ts:8 | 15.7 | `PROVE=1` |
| mouth.test.ts:164 | 11.4 | `PROVE=1`, keep the replay |
| gallery.test.ts:168 | 6.4 | Keep one cheap full proof in the normal run |
| customs, warehouse, notary, counter capped searches | 12.1 | Delete (F-011) |

Every other file took under 6 s.

## What can go or merge
1. **Merge:** the golden block at the end of `edits.test.ts`, 1,490 tests to 15. Same checks.
2. **Delete with the old code (about 410):** `curriculum/src/world` (75), `generators` (54), `session` (100), `skills` (73, keep its `effectiveBox` tests), `tools/draft-levels.test.ts` (48), `tools/levels` (34), `play/game.test.ts` (12), `ui/glyphs.test.ts` (9), `ui/labels.test.ts` (8).
3. **Delete:** the 10 capped searches (F-011).
4. **Merge:** about 20 stage files each replay all 30 stages, for example `quarry.test.ts:32`, `canopy.test.ts:165` and `contract.test.ts:176`. One shared test is enough. This saves about 0.6 s; the gain is one place to change.
5. **Delete:** `labyrinth.test.ts:274`, which pins exact story wording.

**Result:** about 5,000 tests, and roughly 266 s down to 50 to 60 s of file time (estimate, not measured).

**Must stay:** the Neovim comparison, world rules, `challenge.test.ts` (each stage needs the key it teaches), `caveGuides` and `stageGuides` (no dead ends), save migration tests, and one replay per stage.

---

## Checked and clean
- Type-check of the game, `tools` and `tools/golden`.
- No unreachable dialogue or cutscene.
- No secrets matched a pattern search of tracked files; `.env*` is ignored.
- All best routes clear with 3 hearts.

## Not checked
- The game in a browser: look, sound, timing, and whether a real beginner follows the note.
- Five small engine files (keys, scroll, block-search, textobjects, engine), counted but not timed.
- The opt-in proofs (`PROVE=1`), CI logs, dependency vulnerabilities and the production build.
- Supabase, SQL and server items: not applicable, the game is a static site.
- The proposed enemies were tested only against the stored and slightly slower routes, one at a time. Par was not proven again.
- `node_modules` links to the live repository's packages. Their sources matched the frozen copy when I compared them.

## Commands run
- `vitest list` with a config and cache outside the project: pass, 6,934 tests.
- `vitest run` in 9 targeted groups, 2 workers: pass, 0 failures.
- `tsc --noEmit` for `apps/game`, `tools` and `tools/golden`: pass.
- Scripts in `(scratch)/auditwork/`: `threat.ts` (route simulation), `place.ts` (enemy search), `variant.ts` and `variant2.ts` (tested changes), `reach.py` (unused code), `dump.py` (readable stage dump, output in `all.txt`).
- The project copy was not changed.
