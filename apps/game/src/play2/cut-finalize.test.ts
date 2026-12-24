import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, solveStage, stageReplayIssue } from '@escape/world';
import { content, cut, cutLegend } from './content.js';
import { QUARRY_COMMANDS } from './session.js';
import { sessionSolver } from './solver.js';

const options = { learnedCommands: QUARRY_COMMANDS, flags: {} };
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content, stage: cut, legend: cutLegend });

it('replays the stored route at par', () => {
  expect(stageReplayIssue(solver(), cut, cutLegend, options)).toBeNull();
});
// Par 11 is proven over the Cut's set (allowedCommands: h j k l 0 dd u <C-r>), chaser included. Uniform-cost search:
// the first clear returned is the shortest. Earlier, with $ w b e on, it found the 6-turn `5$` jump (those keys are
// off now). Opt-in: 680,024 states, 8.9 GB, under 20 min awake (2026-12-04). The two-room par was 6; the lower ledge adds
// 3j 2dd u 20l j.
// 2026-12-24: the drop lost six columns (26l is now 20l). The proof above is for the wider map; it has not been run again.
//   PROVE=1 NODE_OPTIONS=--max-old-space-size=12000 npx vitest run apps/game/src/play2/cut-finalize
it.skipIf(process.env.PROVE === undefined)('proves par over every allowed command', () => {
  const solution = solveStage(solver(), cut, cutLegend, { learnedCommands: [...cut.allowedCommands ?? []], flags: {} },
    { maxTurns: cut.parTurns, maxExpanded: 1_000_000 });
  expect(solution?.turns).toBe(cut.parTurns);
}, 7_200_000);
