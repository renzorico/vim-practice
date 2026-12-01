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
// Full search over the Shaft's set (allowedCommands) but undo: u only puts back a change that must be redone, and
// <C-r> needs a u first. The solver tries counts on . (3., 5.), which the lower floors need. Uniform-cost: the first
// clear is the shortest. About 8 s (2026-12-01).
it('proves the Shaft over every allowed command but undo', () => {
  const commands = (shaft.allowedCommands ?? []).filter(command => command !== 'u' && command !== '<C-r>');
  const found = solveStage(solver(), shaft, shaftLegend, { learnedCommands: commands, flags: {} }, { maxTurns: shaft.parTurns, maxExpanded: 100_000 });
  expect(found?.turns).toBe(shaft.parTurns);
}, 120_000);
