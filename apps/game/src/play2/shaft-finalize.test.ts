import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, solveStage, stageReplayIssue } from '@escape/world';
import { content, shaft, shaftLegend } from './content.js';
import { QUARRY_COMMANDS } from './session.js';
import { sessionSolver } from './solver.js';

const options = { learnedCommands: QUARRY_COMMANDS, flags: {} };
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content, stage: shaft, legend: shaftLegend });

it('replays the stored route at par', () => {
  expect(stageReplayIssue(solver(), shaft, shaftLegend, options)).toBeNull();
});
// Full search over the Shaft's set (allowedCommands). `.` and a retyped `4dd` both cost a turn, so the solver may pick
// either. Uniform-cost: the first clear is the shortest. Opt-in: the second room makes it long.
//   PROVE=1 npx vitest run apps/game/src/play2/shaft-finalize
it.skipIf(process.env.PROVE === undefined)('proves the Shaft over every allowed command', () => {
  const found = solveStage(solver(), shaft, shaftLegend, options, { maxTurns: shaft.parTurns, maxExpanded: 400_000 });
  expect(found?.turns).toBe(shaft.parTurns);
}, 3_600_000);
