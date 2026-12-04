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
// proven on the stage's own vocabulary below; the old-vocabulary bound shows `d` is needed.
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

// The stage allows only motions, the finds, d, dd, ., undo and the scrolls (allowedCommands), so this searches every key the
// player can press. The search is uniform-cost, so the first clear it returns is the shortest. Opt-in. At par 6 it took 12 min
// (49,664 states, 2026-11-29); at par 8, with the quay, it ran 50 min without finishing, so par 8 is best known (2026-12-01); Codex's `7b` set par 7, best known (2026-12-04).
//   PROVE=1 npx vitest run apps/game/src/play2/jetty-finalize
it.skipIf(process.env.PROVE === undefined)('proves par over every allowed command', () => {
  const solution = solveStage(solver(), jetty, portLegend, { learnedCommands: [...jetty.allowedCommands ?? []], flags: {} },
    { maxTurns: jetty.parTurns, maxExpanded: 100_000 });
  expect(solution?.turns).toBe(jetty.parTurns);
}, 1_800_000);
