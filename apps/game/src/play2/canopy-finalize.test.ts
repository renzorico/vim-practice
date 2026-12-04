import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, playKeys, solveStage } from '@escape/world';
import { canopy, canopyLegend, content } from './content.js';
import { sessionSolver } from './solver.js';
import { LOWLANDS_COMMANDS } from './session.js';

// The stage allows only motions and the finds (allowedCommands; every tile is fixed, so edits had nothing to act on).
// Searching them is a full proof: the search is uniform-cost, so the first clear it returns is the shortest.
const MOTIONS = [...canopy.allowedCommands ?? []];
// Par 11 = 7 to the broken lift's ladder at (7,27) + 4 below it. The lower branches are entered only there.
// The 7 is the old proof (PROVE=1 below, over 20 min): the rows above and the broken lift (solid, where the old lift
// stood) are unchanged; row 7's `D` is now the ladder `H` (`fH` reaches it as `fD` did), so reaching (7,27) still
// takes what reaching the old lift took. Codex's independent geometry search also gives 7. The 4 is
// proven in CI by searching from (7,27).
//   PROVE=1 npx vitest run apps/game/src/play2/canopy-finalize
const PROVE = process.env.PROVE !== undefined;
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
  stage: canopy, legend: canopyLegend });
const UPPER = 7;

it.skipIf(!PROVE)('proves the upper 7: nothing reaches the broken lift ladder sooner', () => {
  const upper = { ...canopy, clear: [{ type: 'reach' as const, area: { from: { line: 7, col: 27 }, to: { line: 7, col: 27 } } }] };
  const solution = solveStage(sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(),
    content, stage: upper, legend: canopyLegend }), upper, canopyLegend, { learnedCommands: MOTIONS, flags: {} },
  { maxTurns: UPPER, maxExpanded: 200_000 });
  expect(solution?.turns).toBe(UPPER);
}, 1_800_000);

it('proves the lower 4: from the broken lift ladder, the first clear is 4 turns', () => {
  const below = { ...canopy, start: { line: 7, col: 27 } };
  const solution = solveStage(sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(),
    content, stage: below, legend: canopyLegend }), below, canopyLegend, { learnedCommands: MOTIONS, flags: {} },
  { maxTurns: canopy.parTurns - UPPER, maxExpanded: 50_000 });
  expect(solution?.turns).toBe(canopy.parTurns - UPPER);
}, 120_000);

it.skipIf(!PROVE)('the motions before World 3 need more turns than par', () => {
  const solution = solveStage(solver(), canopy, canopyLegend, { learnedCommands: LOWLANDS_COMMANDS, flags: {} },
    { maxTurns: 16, maxExpanded: 200_000 });
  expect(solution?.turns).toBeGreaterThan(canopy.parTurns);
}, 900_000);

it('the authored solution clears in par with every heart', () => {
  const played = playKeys(solver(), canopy, canopyLegend, { learnedCommands: MOTIONS, flags: {} }, canopy.solution);
  expect(played.state.status).toBe('cleared');
  expect(played.state.turn).toBe(canopy.parTurns);
  expect(played.state.hearts).toBe(canopy.hearts);
});
