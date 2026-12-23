import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, playKeys, solveStage } from '@escape/world';
import { content, glades, gladesLegend } from './content.js';
import { GLADES_COMMANDS, WORDWOOD_COMMANDS } from './session.js';
import { sessionSolver } from './solver.js';

// Every character tile is fixed, and deleting a clearing also deletes fixed rows.
// glades.test.ts proves edits leave terrain unchanged (no-op edits can spend a turn), so undo,
// redo and repeat have no edits to act on. Search motions without undo histories.
const EDITS = new Set(['x', 'r', 'dd', 'u', '<C-r>', '.']);
// The proof is opt-in, measured 3 min (2026-12-23):
//   PROVE=1 npx vitest run apps/game/src/play2/glades-finalize
const PROVE = process.env.PROVE !== undefined;
const MOTIONS = GLADES_COMMANDS.filter(command => !EDITS.has(command));
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
  stage: glades, legend: gladesLegend });
// Par is also a count: three lamps, Pilcrow, the rope and the gate stand in six rows, and a turn ends in one of them.
it.skipIf(!PROVE)('proves the Glades optimum', () => {
  const solution = solveStage(solver(), glades, gladesLegend, { learnedCommands: MOTIONS, flags: {} },
    { maxTurns: glades.parTurns, maxExpanded: 200_000 });
  expect(solution?.turns).toBe(glades.parTurns);
}, 600_000);
it('needs its own keys: the Wordwood motions alone cannot leave the lookout (bramble stops every step)', () => {
  const learnedCommands = WORDWOOD_COMMANDS.filter(command => !EDITS.has(command));
  expect(solveStage(solver(), glades, gladesLegend, { learnedCommands, flags: {} }, { maxTurns: 8, maxExpanded: 200_000 })).toBeNull();
}, 600_000);
it('the authored solution clears in par', () => {
  const played = playKeys(solver(), glades, gladesLegend, { learnedCommands: GLADES_COMMANDS, flags: {} }, glades.solution);
  expect(played.state.status).toBe('cleared');
  expect(played.state.turn).toBe(glades.parTurns);
});
