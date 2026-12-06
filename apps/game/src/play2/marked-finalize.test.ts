import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, playKeys, solveStage } from '@escape/world';
import { content, marked, markedLegend } from './content.js';
import { sessionSolver } from './solver.js';

// Par 13 is best known; this proves part of it. The search stops at par - 1 turns with no state cap, so a null means
// it ran out of states, not budget: no route that uses one mark (the solver's `a`) clears in 12 turns or fewer, chaser
// included. Routes that hold two marks are not covered: a two-letter search ran out of 90 min (2026-12-05). Codex's
// independent movement search covers them through depth 12 (see marked.test.ts). Opt-in: 7 GB, 21 min.
//   PROVE=1 NODE_OPTIONS=--max-old-space-size=12000 npx vitest run apps/game/src/play2/marked-finalize
const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
  stage: marked, legend: markedLegend });
const options = { learnedCommands: [...marked.allowedCommands ?? []], flags: {} };

it('the stored route clears at par with every heart', () => {
  const played = playKeys(solver(), marked, markedLegend, options, marked.solution);
  expect(played.state.status).toBe('cleared');
  expect(played.state.turn).toBe(marked.parTurns);
  expect(played.state.hearts).toBe(marked.hearts);
});

it.skipIf(process.env.PROVE === undefined)('proves no one-mark route clears in fewer turns than par', () => {
  const solution = solveStage(solver(), marked, markedLegend, options,
    { maxTurns: marked.parTurns - 1, maxExpanded: Number.MAX_SAFE_INTEGER });
  expect(solution).toBeNull();
}, 3_600_000);
