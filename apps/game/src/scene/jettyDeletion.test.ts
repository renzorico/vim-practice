import { expect, it } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createWorldSim, playKeys } from '@escape/world';
import { jetty, portLegend } from '../play2/content.js';
import { PORT_COMMANDS } from '../play2/session.js';
import { jettyDeletion } from './jettyDeletion.js';

const sim = createWorldSim(createEngine());
const options = { learnedCommands: PORT_COMMANDS, flags: {} };
it.each([
  { keys: 'jdb', line: 2, col: 14, junk: 'nnn' },
  { keys: 'jdbjb3db', line: 3, col: 6, junk: 'ccc,nn' },
  { keys: 'jdbjb3dbjbdw', line: 4, col: 5, junk: 'nnnn' },
  { keys: 'db', line: 0, col: 0, junk: null },
  { keys: 'j', line: 0, col: 0, junk: null },
])('uses exact engine edits for $keys', ({ keys, line, col, junk }) => {
  const result = playKeys(sim, jetty, portLegend, options, parseKeys(keys));
  const plan = jettyDeletion(result.state, result.events);
  if (junk === null) expect(plan).toBeNull();
  else expect(plan).toEqual({ line, col, junk });
});

it.each([
  ['jdaw', 'ddddd '], ['jdiw', 'ddddd'], ['jdawj2bdiwjw2daw', 'ddd dddd '], ['jdawu', null], ['jdawu<C-r>', null],
] as const)('reads a shelf dust edit and its real spaces for %s', async (keys, junk) => {
  const { stacks, stacksLegend } = await import('../play2/content.js');
  const { STACKS_COMMANDS } = await import('../play2/session.js');
  const result = playKeys(sim, stacks, stacksLegend, { learnedCommands: STACKS_COMMANDS, flags: {} }, parseKeys(keys));
  expect(jettyDeletion(result.state, result.events)?.junk ?? null).toBe(junk);
});


it.each(['u', 'u<C-r>'])('blocks %s when the Vim undo cursor would land on crates', (keys) => {
  const deleted = playKeys(sim, jetty, portLegend, options, parseKeys('jdbjb3db'));
  let state = deleted.state;
  const events = [...deleted.events];
  for (const key of parseKeys(keys)) {
    const result = sim.step(state, key, jetty, portLegend, options);
    events.push(...result.events);
    state = result.state;
  }
  // Backward-delete undo now returns to the deleted range start (crate column 6),
  // rather than the original cursor on ground. The field rejects that landing.
  expect(events).toContainEqual({ type: 'bump', reason: 'wall', at: { line: 3, col: 6 } });
  expect(state.engine).toEqual(deleted.state.engine);
  expect(state.turn).toBe(deleted.state.turn);
  expect(jettyDeletion(state, events)).toEqual({ line: 3, col: 6, junk: 'ccc,nn' });
});

it.each([
  ['3Gda[', `[${'k'.repeat(12)}]`], ['5Gdi[', 'kkk{kkkk}kkk'], ['7G0ldit', 'w'.repeat(12)],
  ['9Gdi{', 'kkkk'], ['11Gda{', `{${'k'.repeat(12)}}`], ['13G2ldat', '<w>wwww</w>'],
] as const)('splashes every Notary deletion, the whole tag pair included: %s', async (keys, junk) => {
  const { notary, notaryLegend } = await import('../play2/content.js');
  const { NOTARY_COMMANDS } = await import('../play2/session.js');
  const result = playKeys(sim, notary, notaryLegend, { learnedCommands: NOTARY_COMMANDS, flags: {} }, parseKeys(keys));
  expect(jettyDeletion(result.state, result.events)?.junk ?? null).toBe(junk);
});
