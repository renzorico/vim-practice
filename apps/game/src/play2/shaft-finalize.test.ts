import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, solveStage, stageReplayIssue } from '@escape/world';
import { content, shaft, shaftLegend } from './content.js';
import { QUARRY_COMMANDS } from './session.js';
import { sessionSolver } from './solver.js';
import { proof } from './proof.js';

const options = { learnedCommands: QUARRY_COMMANDS, flags: {} };
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content, stage: shaft, legend: shaftLegend });

it('replays the stored route at par', () => {
  expect(stageReplayIssue(solver(), shaft, shaftLegend, options)).toBeNull();
});
// Par 6: three floors need three deletes, and a step onto the boards before each. Full search over the Shaft's set (allowedCommands) but undo: u only puts back a change that must be redone, and
// <C-r> needs a u first. The solver tries counts on . (2.), which the last floor needs. Uniform-cost: the first
// clear is the shortest.
proof('proves the Shaft over every allowed command but undo', () => {
  const commands = (shaft.allowedCommands ?? []).filter(command => command !== 'u' && command !== '<C-r>');
  const found = solveStage(solver(), shaft, shaftLegend, { learnedCommands: commands, flags: {} }, { maxTurns: shaft.parTurns, maxExpanded: 100_000 });
  expect(found?.turns).toBe(shaft.parTurns);
}, 120_000);
