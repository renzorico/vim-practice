import { expect, it } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createWorldSim, type WorldState } from '@escape/world';
import { archive, archiveLegend } from '../play2/content.js';
import { ARCHIVE_COMMANDS } from '../play2/session.js';
import { archiveRows, archiveRowPose } from './archiveRows.js';
const sim = createWorldSim(createEngine());
const options = { learnedCommands: ARCHIVE_COMMANDS, flags: {} };
function command(before: WorldState, input: string) {
  let state = before;
  let result = { state, events: [] as ReturnType<typeof sim.step>['events'] };
  for (const key of parseKeys(input)) {
    result = sim.step(state, key, archive, archiveLegend, options);
    state = result.state;
  }
  return result;
}
it('uses all three rows of dap, closes the gap only after folding', () => {
  const before = sim.init(archive, archiveLegend, options);
  const result = command(before, 'dap');
  const plan = archiveRows(before, result.state, result.events);
  expect(plan).toEqual({ type: 'delete', fromLine: 2, count: 3 });
  if (!plan) throw new Error('Missing plan');
  expect(archiveRowPose(plan, 2, 0)).toEqual({ line: 5, scale: 1 });
  expect(archiveRowPose(plan, 2, 0.4)).toEqual({ line: 5, scale: 1 });
  expect(archiveRowPose(plan, 2, 1)).toEqual({ line: 2, scale: 1 });
  expect(archiveRowPose(plan, 1, 0)).toEqual({ line: 1, scale: 1 });
});
it('handles both p after an empty row and P before one', () => {
  const lifted = command(sim.init(archive, archiveLegend, options), 'dap2}').state;
  const put = command(lifted, 'p');
  expect(archiveRows(lifted, put.state, put.events)).toEqual({ type: 'put', fromLine: 8, count: 3 });
  const copied = command(put.state, '3Gyip12G').state;
  const end = command(copied, 'P');
  const plan = archiveRows(copied, end.state, end.events);
  expect(plan).toEqual({ type: 'put', fromLine: 11, count: 2 });
  if (!plan) throw new Error('Missing plan');
  expect(archiveRowPose(plan, 11, 0).scale).toBe(0);
  expect(archiveRowPose(plan, 12, 1)).toEqual({ line: 12, scale: 1 });
  expect(archiveRowPose(plan, 13, 0)).toEqual({ line: 11, scale: 1 });
  expect(archiveRowPose(plan, 13, 1)).toEqual({ line: 13, scale: 1 });
});
it('does not invent deleted rows for yank, pending commands, bumps or undo', () => {
  const before = sim.init(archive, archiveLegend, options);
  for (const input of ['yap', 'd', 'ggdd', 'dapu']) {
    const result = command(before, input);
    expect(archiveRows(before, result.state, result.events)).toBeNull();
  }
});
