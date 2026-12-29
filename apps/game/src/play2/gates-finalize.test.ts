import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, playKeys, solveStage } from '@escape/world';
import { content, gates, gatesLegend } from './content.js';
import { sessionSolver } from './solver.js';
import { PROOFS } from './proof.js';
// Full GATES_COMMANDS and GLADES_COMMANDS motions were searched at 15,000 expansions:
// both exhausted the cap. These focused searches reproduce the best known routes.
it.skipIf(!PROOFS).each([['Gates', ['h', 'l', 'G', '%']], ['old motions', ['h', 'l', 'G']]] as const)('proof: %s motions', (name, commands) => {
  const solver = sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
    stage: gates, legend: gatesLegend });
  const options = { learnedCommands: commands, flags: {} };
  const solution = solveStage(solver, gates, gatesLegend, options, { maxTurns: 8, maxExpanded: 30000 });
  expect(solution?.turns).toBe(gates.parTurns);
  expect(solution).not.toBeNull();
  if (!solution) throw new Error('No solution within search budget');
  expect(playKeys(solver, gates, gatesLegend, options, solution.keys).state.status).toBe('cleared');
}, 120_000);

// The stage allows only h j k l 0 $ gg G % and the scrolls (allowedCommands), so this searches every key the player can
// press. Uniform-cost search: the first clear returned is the shortest. With w b e and the finds allowed, it found a
// 7-turn route (3% for h %, 62e across rows); those keys are now off. Opt-in: measured 2.7 min, 73,721 states (2026-11-29).
//   PROVE=1 npx vitest run apps/game/src/play2/gates-finalize
it.skipIf(process.env.PROVE === undefined)('proves par over every allowed command', () => {
  const solver = sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
    stage: gates, legend: gatesLegend });
  const solution = solveStage(solver, gates, gatesLegend, { learnedCommands: [...gates.allowedCommands ?? []], flags: {} },
    { maxTurns: gates.parTurns, maxExpanded: 200_000 });
  expect(solution?.turns).toBe(gates.parTurns);
}, 1_800_000);
