import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, playKeys, solveStage } from '@escape/world';
import { content, stacks, stacksLegend } from './content.js';
import { stageCommands } from './session.js';
import { sessionSolver } from './solver.js';

const solver = () => sessionSolver({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(),
  content, stage: stacks, legend: stacksLegend });
const options = () => ({ learnedCommands: stageCommands(stacks), flags: {} });

it('stores a par route that uses every taught key (iw, aw)', () => {
  const route = stacks.solution.join('');
  expect(route).toContain('diw');
  expect(route).toContain('daw');
});

it('replays the stored route at parTurns', () => {
  const result = playKeys(solver(), stacks, stacksLegend, options(), stacks.solution);
  expect(result.state.status).toBe('cleared');
  expect(result.state.turn).toBe(stacks.parTurns);
});

// The search goes turn by turn: reaching a par-length clear means every shorter route was already tried.
// A null under par alone could also mean the node budget ran out. Off in CI: it needs more than 4.5 GB
// (2026-11-27), so par is best known. PROVE=1 npx vitest run apps/game/src/play2/stacks-finalize
it.skipIf(process.env.PROVE === undefined)('looks for a shorter clear over the full stage vocabulary', () => {
  const solution = solveStage(solver(), stacks, stacksLegend, options(),
    { maxTurns: stacks.parTurns, maxExpanded: 200_000 });
  expect(solution?.turns).toBeLessThanOrEqual(stacks.parTurns);
}, 600_000);

// Par 14 is the taught way, with every heart kept. Counted words that cross the shelves (`4wdaw4wdiw`) save three moves,
// and nothing asks for them, so the search above, which looks for the least, is not expected to end on par.
it('a delete across two shelves bounces on the posts', () => {
  const state = playKeys(solver(), stacks, stacksLegend, options(), ['j', 'd', 'j']).state;
  expect(state.turn).toBe(1);
  expect(state.engine.lines).toEqual(stacks.map);
});
it('every key the stage accepts is in its set, and the start is on no shelf', () => {
  expect(stacks.allowedCommands).not.toContain('dd');
  expect(stacks.map[stacks.start.line]).not.toMatch(/d/);
});
