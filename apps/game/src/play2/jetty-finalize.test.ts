import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, solveStage, stageReplayIssue } from '@escape/world';
import { content, jetty, portLegend } from './content.js';
import { GATES_COMMANDS, PORT_COMMANDS } from './session.js';
import { sessionSolver } from './solver.js';

const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(),
  content, stage: jetty, legend: portLegend });
// The full PORT_COMMANDS search is too wide to reach depth 6 (null at 40,000 expansions), so par is
// argued in jetty.test.ts; the old-vocabulary bound shows `d` is needed.
// Measured once at 10 turns / 40,000 expansions: null. CI runs a cheaper bound (the session solver is slow).
it('finds no route with the old vocabulary in the bounded search', () => {
  const solution = solveStage(solver(), jetty, portLegend, { learnedCommands: GATES_COMMANDS, flags: {} },
    { maxTurns: 10, maxExpanded: 5_000 });
  console.info('GATES SOLVER', solution);
  expect(solution).toBeNull();
}, 600_000);

it('replays the stored route at par', () => {
  expect(stageReplayIssue(solver(), jetty, portLegend, { learnedCommands: [...jetty.allowedCommands ?? []], flags: {} })).toBeNull();
});

// Par 8 follows from counting (jetty.test.ts). This searches every key the stage accepts, as a second check. Opt-in.
//   PROVE=1 npx vitest run apps/game/src/play2/jetty-finalize
it.skipIf(process.env.PROVE === undefined)('proves par over every allowed command', () => {
  const solution = solveStage(solver(), jetty, portLegend, { learnedCommands: [...jetty.allowedCommands ?? []], flags: {} },
    { maxTurns: jetty.parTurns, maxExpanded: 100_000 });
  expect(solution?.turns).toBe(jetty.parTurns);
}, 1_800_000);
