# Challenge audit, 2026-12-04

A second pass after every step of the [2026-11-26 audit](2026-11-26-challenge-audit.md) closed (main at `cb5ab60`).
Same tools, plus a Codex golf pass on the stages whose par is not proven.

## Method

- **Shortcut probe** (`apps/game/src/play2/audit/challengeAudit.test.ts`, one stage per process): every allowed
  motion with counts 1-40, one-character searches, then one plain motion and a talk. It also reports the taught keys
  the par route uses and the talks it starts.
- **Text audit** (`audit/textAudit.test.ts`): replays each script route and cuts every span of 1-8 keys.
- **Hearts** (scratch script): the par route's hearts, damage entities, moving ones, and turns spent next to one.
- **Golf** (Codex, read-only): tried to beat par on the ten best-known stages through the real session, and
  looked for slow habits that still earn 2 or 3 stars. Every route below was replayed again by Opus.

## Results, field and castle stages

| Stage | Par | Proof | Shortcut probe | Taught keys on route | Talks (route / available) | Damage (moving) |
|---|---|---|---|---|---|---|
| Margin | 6 | proven | none | all | 2 / 4 | 0 |
| Lowlands | 11 | proven | none | all | 1 / 3 | 0 |
| Lighthouse | 6 | proven | none | all | 1 / 1 | 0 (floor wipe) |
| Quarry Road | 10 | proven | none | all | 2 / 5 | 1 |
| Cut | 11 | proven | none | all | 2 / 3 | 5 |
| Shaft | 10 | proven | none | all | 2 / 2 | 0 |
| Canopy | 11 | proven | none | all | 1 / 5 | 3 (3) |
| Glades | 6 | proven | none | all | 3 / 3 | 3 (2) |
| Gates | 8 | proven | none | all | 3 / 4 | 2 (2) |
| Jetty | 8 | best known | none | all | 2 / 2 | 1 |
| Warehouse | 12 | best known | none | all | 1 / 1 | 1 |
| Customs | 14 | best known | none | all | 1 / 1 | 1 |
| Counter | 12 | best known | none | - | 0 / 1 | 1 |
| Stacks | 8 | proven | none | all | 1 / 1 | 1 |
| Reading | 9 | best known | none | `i( a(` (`ib ab` are aliases) | 1 / 1 | 3 |
| Archive | 11 | best known | none | all | 0 / 0 | 1 |
| Notary | 12 | proven | none | all but `iB aB` (aliases) | 0 / 0 | 0 (fuse) |
| Mouth | 7 | proven | none | all | 1 / 1 | 2 |
| Gallery | 10 | proven | none | all | 1 / 1 | 1 |
| Marked | 13 | best known | none | all | 1 / 1 | 2 |
| Labyrinth | 9 | proven | none | - | 0 / 0 | 3 |
| Last Page | 15 | best known | none | - | 0 / 0 | 0 (Unwriter) |

Every par route clears with 3 hearts. No stage clears in 4 turns or fewer (the shortest are Margin, Lighthouse
and Glades at 6; there were seven such stages on 2026-11-26).

## Results, text stages

Ledger 52, Manifest 53, Harbour 90, Contract 154, Study 30. Each replays at par, uses every taught key, and no
cut of 1-8 keys still solves.

## Findings, worst first

1. **Three pars are beaten.** Codex found shorter clears with 3 hearts, replayed through the session:
   - Jetty 8 to **7**: `<CR>bdbb.7b5dbh<CR>` (`7b` replaces `8l2<C-u>`).
   - Warehouse 12 to **11**: `y11bywf[p9wp12w3bywf[p<CR>` (a backward yank, `y11b`, replaces `b10b`).
   - Customs 14 to **13**: `2w"bywy4kyw3wdbf["0p8h2jf["0p"bp<CR>` (`y4k` replaces `h8b`).
   These are good Vim, not exploits. The stored par is just loose, so a player who finds the better route gets
   the same 3 stars as the stored one.
2. **The 2-star band is wide.** Two stars run up to `ceil(1.5 × par)`. Verified 2-star clears with 3 hearts:
   Customs in 20 (best 13), Jetty in 12 (best 7), Cut in 15 (par 11), Warehouse in 15 (best 11). A route half as
   long again as the best still looks like a good result. Hearts narrow it where enemies sit on the habit: the
   Gates' scroll habit (10 turns) and the Counter's `jj` walk (16) each lose a heart and earn 1 star.
3. **Ten pars are not proven:** Cut, Gates, Jetty, Warehouse, Customs, Counter, Reading, Archive, Marked, Last Page.
   The golf pass found nothing shorter for seven of them; finding 1 shows that "best known" can still move.
4. **Few moving enemies.** Only the Canopy, Glades and Gates have enemies that move. Everywhere else, threats are
   still blots or stage mechanics (floor wipe, fuse, Unwriter).
5. **Optional characters remain:** Canopy 1 of 5, Quarry Road 2 of 5, Margin 2 of 4, Lowlands 1 of 3. Where the
   story names a character, the clear already needs them (2026-12-01); the rest are side characters.

**Update 2026-12-04 (pars):** finding 1 was two bugs and one find. `y11b` and `y4k` crossed walls that `11b` and
`4k` bump into (so did Archive `yip`); a yank now follows its motion's path rule, and the Warehouse (12) and Customs
(14) keep their pars. The Jetty's `7b` is fair: par 7.

**Update 2026-12-04 (2-star band):** finding 2 closed: two stars up to `ceil(1.25 × par)` (Renzo).

**Update 2026-12-04 (moving enemies):** finding 4: chasers in the Lighthouse, the Cut and the Marked; each catches
about half the routes one turn slower than par. Six stages now have moving enemies.

**Update 2026-12-04 (proofs):** finding 3: the Cut (11) is proven and the Gates (8) re-proven over every allowed key,
chasers in. Reading, Marked, Jetty and Customs ran out 20 minutes; Warehouse, Counter and Archive ran out of 12 GB.
Eight pars stay best known, including the Jetty's 7 and the Last Page.

**Update 2026-12-05 (proofs below par):** a search to par - 1 with no state cap proves the Marked has no one-mark
route under 13; two-mark routes ran out of 90 min. The other six ran out of 45 min or 12 GB. Proving them needs a
solver that keeps less in memory.

**Update 2026-12-07 (optional characters):** finding 5 closed as by design (Renzo). The side characters carry lore
and repeat hints; nothing a clear needs is only in their lines. Making them required would raise four pars for no
new skill. Every finding is now closed.

## Recommended next steps

1. **Lower the three pars** (Jetty 7, Warehouse 11, Customs 13), store the new routes as solutions, and update
   their tests and guides. About 30 min.
2. **Decide on the 2-star band.** `ceil(1.25 × par)` with the new pars would cap 2 stars at Customs 17, Jetty 9, Warehouse 14. It is a
   scoring change for every stage, so it is Renzo's call.
3. Moving enemies and proofs for the remaining best-known pars are optional; neither blocks a playtest.
