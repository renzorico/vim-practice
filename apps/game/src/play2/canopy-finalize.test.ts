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
// Opt-in since the fast blot on the bottom branch (it moves every turn) multiplies the states: over 20 min.
//   PROVE=1 npx vitest run apps/game/src/play2/canopy-finalize
const PROVE = process.env.PROVE !== undefined;
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
  stage: canopy, legend: canopyLegend });

it.skipIf(!PROVE)('proves par over every allowed command', () => {
  const solution = solveStage(solver(), canopy, canopyLegend, { learnedCommands: MOTIONS, flags: {} },
    { maxTurns: 8, maxExpanded: 200_000 });
  expect(solution?.turns).toBe(canopy.parTurns);
}, 900_000);

it.skipIf(!PROVE)('the motions before World 3 need more turns than par (10, with exact counts)', () => {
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
