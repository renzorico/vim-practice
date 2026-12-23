import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, playKeys, solveStage } from '@escape/world';
import { canopy, canopyLegend, content } from './content.js';
import { sessionSolver } from './solver.js';

// The stage allows only motions and the finds, and every tile is fixed, so searching them is a full proof:
// the search is uniform-cost, so the first clear it returns is the shortest.
// Opt-in, measured 2.3 min (2026-12-23). By count too: six branches to cross, five ladders between them.
//   PROVE=1 npx vitest run apps/game/src/play2/canopy-finalize
const PROVE = process.env.PROVE !== undefined;
const options = { learnedCommands: [...canopy.allowedCommands ?? []], flags: {} };
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
  stage: canopy, legend: canopyLegend });

it.skipIf(!PROVE)('proves par: no motion or find clears the Canopy sooner', () => {
  const solution = solveStage(solver(), canopy, canopyLegend, options, { maxTurns: canopy.parTurns, maxExpanded: 200_000 });
  expect(solution?.turns).toBe(canopy.parTurns);
}, 600_000);

it('the authored solution clears in par with every heart', () => {
  const played = playKeys(solver(), canopy, canopyLegend, options, canopy.solution);
  expect(played.state.status).toBe('cleared');
  expect(played.state.turn).toBe(canopy.parTurns);
  expect(played.state.hearts).toBe(canopy.hearts);
});
