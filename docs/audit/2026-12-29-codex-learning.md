# Learning audit by Codex, 2026-12-29

Made on the last-battle branch: 30 stages read in play order, every authored solution replayed.

**Change `harbour`, `gates`, and `customs` first.** The game teaches useful Vim commands, but finishing it mostly proves that a player can follow instructions. It does not yet prove independent editing fluency.

Review complete: read all 30 stages and their stories in play order, the current drills, exercises and nine whole jobs. All 30 authored solutions cleared in isolated engine/session replays. I also checked alternative routes and specific teaching claims. No files changed; no full test suite run.

### Each world, in play order

“Needed” below distinguishes genuine obstacles from commands that merely offer a shorter input.

| World and stages | Learning and playing value |
|---|---|
| **Margin:** `margin` | Keep. Counts have an immediate purpose: crossing before Blots arrive. They recur throughout the game. A convincing first lesson. |
| **Lowlands:** `lowlands` → `lighthouse` → `log` | Keep all three. Gaps make word jumps useful beyond walking; the Lighthouse combines movement under pressure; the Log transfers movement into typing and saving. However, `$` and `0` are replaceable by counted walking at the same score. |
| **Quarry:** `quarry-road` → `cut` → `shaft` → `ledger` | The strongest progression. Walking cannot replace the necessary edits. Delete, undo, redo, repeat and counts build on one another; the Ledger combines them with typing. Dot has useful later appearances. |
| **Wordwood:** `canopy` → `glades` → `gates` → `manifest` | Canopy’s gaps motivate finding characters; Glades motivates structural jumps. Both combine earlier counts with new movement. **Gates needs redesign:** every newly taught command is avoidable at par. Manifest is worthwhile mixed editing, weakened by its supplied instructions. |
| **Copper Port:** `jetty` → `warehouse` → `customs` → `counter` → `harbour` | Editing and copying are necessary. Jetty repeats its deletion pattern too predictably; Warehouse establishes reusable copies; Customs contains a false explanation. Counter adds useful counted puts under pressure. Harbour is a good candidate for the first independent editing test. |
| **Library:** `stacks` → `reading` → `archive` → `notary` → `contract` | Text objects genuinely simplify the edits. Archive’s move-and-copy task and Contract’s combined changes are worthwhile. Stacks and Reading repeat the same teaching structure; Notary largely tests six variations of deletion rather than broad editing judgment. |
| **Caves:** `mouth` → `gallery` → `marked` → `labyrinth` → `study` → `program` → `roll` | Sealed rooms make search necessary; Gallery adds whole-word matching; Labyrinth combines searches and marks. Marked relies partly on disabling searches. Then difficulty changes abruptly: visual editing, five command families, and macros arrive in three consecutive text stages with little subsequent consolidation. |
| **Finale:** `last-page` | Keep as a celebration. It combines familiar commands with consequences and returning characters. Its exact-key guidance means it should not count as evidence that the player independently remembers those commands. |

### Ranked findings

**1. The game keeps supplying answers after the teaching should have ended.**  
**Evidence:** `harbour`, `contract`, `study`, `last-page`; [Sheet.tsx:97](../../apps/game/src/play2/script/Sheet.tsx). The “How” instructions remain visible, and field guides calculate the next command. Players can finish without deciding which tool fits. The optional whole jobs improve this, but can be bypassed entirely. **Change:** keep guidance for a command’s first use; put subsequent instructions behind `:hint`. Begin with Harbour’s already-taught operations.

**2. Insertion drills reward forgetting `Esc`.**  
**Evidence:** [rep.ts:65](../../packages/curriculum/src/drills/rep.ts), [session.ts:89](../../packages/curriculum/src/drills/session.ts). Trailing `Esc` is normally removed from the solution, and matching text immediately completes a rep. I reproduced an insertion exercise finishing **“clean” while still in Insert mode**. This rehearses an incomplete editing action. **Change:** require Normal mode before completing transformation drills, and include `Esc` in their par.

**3. Basic working-Vim commands remain absent from the current learning route.**  
**Evidence:** `introducedAt.ts:8–27`, `drills/skills.ts`; the earlier Learning Review already identifies `^` and `W`. Players reach macros without practising first-nonblank movement or whitespace-delimited WORDs. `O`, backward finds `F/T`, and save-and-exit/discard-and-exit also lack current lessons. Legacy curriculum files containing exit lessons do not solve this. **Change:** add `^` and `W/B/E` to existing indented-text/path exercises first; pair `O` with Ledger’s `o`, and add an exit exercise after Log.

**4. Twin Gates can award full marks without any of its new keys.**  
**Evidence:** `gates`. I replayed:

`hgg<CR>3l13G7GG3h<CR>gg<CR>`

It clears in **eight turns, three hearts**, matching the authored par, without `%`, `Ctrl-d`, or `Ctrl-u`. Scrolling also has no Copybook drill (`drills/skills.ts:36`). **Change:** make the intended partner landings inaccessible to ordinary file jumps—for example, place them on interior columns reached by matching—and add a short windowed scrolling exercise.

**5. Customs explicitly teaches a false register rule.**  
**Evidence:** `customs.nets-gone`, `packages/story/content/customs.json:77`. It says to yank oil **after** deleting nets, then claims plain `p` would paste nets. After that yank, plain `p` pastes oil; I verified the sequence in the engine. The introductory register example elsewhere uses the correct order. **Change:** require **yank oil → delete nets → paste oil**. Then show plain `p` retrieving nets and `"0p` retrieving oil.

**6. The final stretch introduces too much and revisits too little.**  
**Evidence:** `study`, `program`, `roll`, `last-page`. Study introduces three selection modes; Program adds substitution, indentation, case, numbers and joining; Roll adds macros. The finale subsequently revisits none of those three stages’ principal new capabilities. Players get exposure followed by credits. **Change:** move Program’s joining task into Manifest and number-changing task into Harbour. Keep Program focused on substitution, indentation and case.

**7. Program’s “make it run” premise gives several commands an invented purpose.**  
**Evidence:** `program`. I ran the starting program with only `limit` changed to `LIMIT`; it already executes successfully with the existing test-style stubs. JavaScript does not require the requested indentation, joined list or `doc` rename to run. **Change:** describe those as distinct maintenance requests: fix the undefined constant, increase the limit, rename the parameter, and format the function. Reserve “It runs” for fixing the actual execution fault.

**8. Several stages repeat the same interaction instead of increasing the decision difficulty.**  
**Evidence:** `jetty`, `stacks`, `reading`, `notary`. Their common structure is: perform the named deletion, step down, repeat, then handle one variation. New text objects add vocabulary, but players repeatedly execute an already-solved pattern. **Change:** remove one ordinary dust shelf and one ordinary chain. On each final case, give the desired result without naming `di` or `da`; make the player choose whether surrounding text survives.

**9. Turn scoring conceals the benefit of some shorter Vim commands.**  
**Evidence:** `lowlands`, `lighthouse`. Replacing the final `$` with `15l` clears Lowlands in the same eight turns with full hearts. Replacing Lighthouse’s `0` with `19h` likewise preserves its seven-turn result. Players receive identical rewards for counting cells and expressing intent. **Change:** retain turn scoring for survival, but show an additional comparison of keystrokes on clears. Stop printing exact horizontal distances once line-end movement has been taught.

**10. Review samples old skills, but does not follow the player’s demonstrated weaknesses.**  
**Evidence:** [session.ts:32](../../packages/curriculum/src/drills/session.ts), `DrillScreen.tsx:145`. Two older exercises are selected from a uniform pool; finishing updates the selected set’s skill, rather than the individual older skills tested. Forgetting an earlier command does not reliably bring it back. **Change:** choose those two exercises from the weakest or overdue skills, and record their results against their actual skill IDs.

**11. Later stages sometimes create necessity by taking learned tools away.**  
**Evidence:** `marked.allowedCommands`, `labyrinth.allowedCommands`. Marked explicitly forbids search; Labyrinth excludes the `*`/`#` commands just taught in Gallery. Players learn that progress means finding the game’s permitted answer, rather than combining an expanding toolkit. **Change:** allow `*`/`#` in Labyrinth and replace one single-letter lever pair with repeated words. Keep the return-to-stair mark as the useful connection between searches.

### The three stages to change first

1. **`harbour`: make it the first independent test.** Keep the guided `ct,` introduction. Hide “How” for moving the order, swapping cargo rows, repeating “real”, and duplicating the ship entry. Reveal each explanation through `:hint`. Keep the target text and accept any successful editing method.

2. **`gates`: repair the learning objective.** Replace its file-end matching shortcut with an interior bracket pair whose partner has a different column. Preserve the lamp errand, but teach scrolling through a visible window; provide a separate scrolling rep rather than relying on counted scrolling to fixed row numbers.

3. **`customs`: make register preservation observable.** Guide the player to copy oil before clearing nets. After deletion, display what the unnamed register and register `0` contain. Ask for oil in the crate; explain `"0p` when requested. Preserve the second crate’s named-register combination.

**Next action — 1 minute:** replay the Gates shortcut above to see a full-score clear that skips its entire new lesson.
