# Code audit by Codex, 2026-12-29

Made on the last-battle branch, before the title page changed.

Make save failures, dead-key input, and command limits release blockers.

Step 3 of 3 complete: reviewed the game and engine, ran bounded reproductions, and measured a production build entirely in memory. No files changed; no full test suite run. This is not ready to sell.

Findings ranked by player impact:

**1. Failed saves look successful.** [App.tsx:288](../../apps/game/src/App.tsx)  
When storage is full or blocked, `saveProgress` returns `false`; the app ignores it and updates its in-memory “saved” progress anyway. Continue works until reload, when progress disappears or rolls back. **Change:** track persistence success, show a persistent “Progress isn’t being saved” notice, and offer progress export.

**2. Dead keys can disappear completely.** [keyReader.ts:40](../../apps/game/src/input/keyReader.ts), [useKeyCapture.ts:40](../../apps/game/src/input/useKeyCapture.ts)  
Without an available, permitted layout-map API, the dead key resolves to nothing. The completing Space is also discarded. Verified: dead backtick followed by Space delivers neither character. This obstructs backtick marks and, on international layouts, quotes used for registers and text objects. **Change:** retain unresolved dead keys and capture their composed text through an input element; discard completion only after a character was actually delivered.

**3. Legal commands can freeze the tab.** [engine.ts:574](../../packages/engine/src/engine.ts)  
Counted insertion expands synchronously, with full-buffer copying inside the loop. A bounded probe of `5000ox<Esc>` took roughly 466 ms for only 10 KB of text; counts permit 99,999. Macros can double the buffer repeatedly while remaining below the macro key limit. Restart cannot respond while this runs. **Change:** enforce buffer-size and expanded-work limits before allocation, and batch counted insertion into one edit.

**4. Ordinary Tab navigation is deliberately trapped.** [App.tsx:219](../../apps/game/src/App.tsx), [GameMenu.tsx:42](../../apps/game/src/play2/menu/GameMenu.tsx)  
During play, Tab always becomes source view instead of reaching controls. The menu also swallows Tab and gives every button `tabIndex={-1}`. Players must discover custom shortcuts to operate basic controls. **Change:** capture Tab only where it edits text; give source view another shortcut. Implement conventional Tab navigation within the menu.

**5. The field is effectively unavailable to screen-reader players.** [FieldView.tsx:89](../../apps/game/src/scene/FieldView.tsx), [FieldLabels.tsx:85](../../apps/game/src/scene/FieldLabels.tsx)  
The map exposes its title and goal as an image label. Signs and landing markers are hidden from accessibility APIs; position, nearby hazards, and movement results lack an equivalent description. Announcing the interaction prompt alone cannot make navigation possible. **Change:** add a textual field status containing position, current tile, nearby entities, and the next objective’s location.

**6. Dot-repeat teaches the wrong operation after visual deletion.** [engine.ts:666](../../packages/engine/src/engine.ts) — `study`  
On `abcdefghi`, `xvld.` produces `efghi`; Neovim produces `fghi`. Visual deletion fails to replace the previous repeatable change, so `.` repeats the earlier `x`. The notebook explicitly teaches `vld`. **Change:** record visual selection dimensions and deletion as the latest change; preserve the corresponding transaction for visual change commands.

**7. One damaged replay entry invalidates the entire save.** [progress.ts:27](../../apps/game/src/play2/progress.ts)  
Verified: a valid current save becomes unreadable when just one stored stage entry has a malformed field. The title silently treats this as a fresh game, and starting play can overwrite the recoverable data. **Change:** validate optional entries independently, retain valid progress, and preserve rejected raw saves for recovery.

**8. A second tab can overwrite newer progress.** [App.tsx:103](../../apps/game/src/App.tsx), [App.tsx:279](../../apps/game/src/App.tsx)  
Each tab reads once and later writes its complete stale save. There is no storage-event synchronization or conflict check. Completing an earlier stage in an older tab can replace a newer tab’s stage, unlocked entries, and records. **Change:** add a save revision and detect external writes; suspend saving in the stale tab until it reloads.

**9. IME text has no committed-input path.** [useKeyCapture.ts:27](../../apps/game/src/input/useKeyCapture.ts)  
Composing keydowns are ignored, and there is no `compositionend`, `input`, or `beforeinput` handler to receive the resulting text. Players using an IME cannot reliably enter text in the editor. **Change:** use an input element for Insert-mode text and composition, while retaining keydown handling for Vim commands.

**10. Correcting a search works differently after an operator.** [engine.ts:131](../../packages/engine/src/engine.ts) — after `mouth`  
Verified: `d/targex<BS>t<CR>` searches for the literal string `targex<BS>t` and fails. `/targex<BS>t<CR>` correctly searches for `target`. **Change:** apply the existing command-line editing rules to operator searches.

**11. Search silently substitutes literal matching for Vim patterns.** [search.ts:14](../../packages/engine/src/motions/search.ts)  
On `one.two oneXtwo`, `/one.two` wraps to the first occurrence because matching uses literal strings; Vim’s dot also matches the second occurrence. Escaping the dot then fails to mean what Vim teaches. This contradicts the plan’s full-fidelity promise. **Change:** implement a small documented pattern subset and explicitly reject unsupported pattern syntax.

**12. Moving across Unicode can corrupt valid text.** [motions/index.ts:30](../../packages/engine/src/motions/index.ts)  
Verified: on `😀x`, `lx` leaves a lone surrogate followed by `x`; Neovim leaves the emoji. Horizontal movement advances UTF-16 units and can position the cursor inside a character. **Change:** use character-boundary helpers for horizontal movement and column clamping.

**13. The title requires the whole game’s JavaScript.** [App.tsx:38](../../apps/game/src/App.tsx), [FieldView.tsx:2](../../apps/game/src/scene/FieldView.tsx)  
The in-memory production build contains **2.51 MB of JavaScript, approximately 659 KB gzipped**, excluding fonts and CSS. Phaser is a separate chunk but remains eagerly imported; there are no dynamic imports. The page has no loading content before React renders. **Change:** lazy-load the play screen and Copybook, and put a loading message in the initial HTML.

AltGr `{`, `[`, and `@` mapped correctly in probes, as did browser Ctrl-zoom shortcuts. No exploitable HTML execution sink was found in the reviewed paths; deployed security headers and live-browser zoom behavior remain unverified.

**At 1,000 users, compatibility and save trust would break first:** some players would immediately encounter missing dead-key input, while others would discover failed saves only after returning. Experimenting players could freeze their own tabs; users do not share an engine bottleneck. **Next action (1 min): create release-blocking issues for findings 1–3.**
