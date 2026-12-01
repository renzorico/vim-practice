import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue } from '@escape/world';
import { content, cut, cutLegend } from './content.js';
import { QUARRY_COMMANDS } from './session.js';
import { sessionSolver } from './solver.js';

const options = { learnedCommands: QUARRY_COMMANDS, flags: {} };
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content, stage: cut, legend: cutLegend });

it('replays the stored route at par', () => {
  expect(stageReplayIssue(solver(), cut, cutLegend, options)).toBeNull();
});
// Par 11 is the best known over the Cut's set (allowedCommands: h j k l 0 dd u <C-r>). The full search found the
// 6-turn `5$` jump (so $, w, b and e are off now), then ran out its 300,000-state budget at 22 min without a clear,
// which proves nothing (2026-12-01). The two-room par was 6 before; the lower ledge adds 3j 2dd u 26l j.
