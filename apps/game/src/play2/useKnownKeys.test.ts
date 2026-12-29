import { expect, it } from 'vitest';
import type { WorldEvent } from '@escape/world';
import { trackKeys, type KeysTracked } from './useKnownKeys.js';

const turn = (keys: readonly string[] = ['d', 'b']): readonly WorldEvent[] => [
  { type: 'command', in: 'field', command: { id: 'd', kind: 'operator', keys, count: null, register: null, motion: 'b' } }, { type: 'turn-ended', turn: 1 }];
const bump = (): readonly WorldEvent[] => [{ type: 'bump', reason: 'wall', at: { line: 0, col: 0 } }];
const at = (line: number) => ({ keys: ['d', 'b'], standAt: [{ line, col: 0 }] });
const start: KeysTracked = { events: [], told: '', keys: '', followed: {} };

it('counts a note as followed when a turn went through and it says something new', () => {
  const first = trackKeys(start, turn(), at(1));
  expect(first.followed).toEqual({});
  expect(trackKeys(first, turn(), at(1)).followed).toEqual({});
  const second = trackKeys(first, turn(), at(2));
  expect(second.followed).toEqual({ db: 1 });
  expect(trackKeys(second, turn(), at(3)).followed).toEqual({ db: 2 });
});
it('does not count what went wrong, or the same render twice', () => {
  const first = trackKeys(start, turn(), at(1));
  expect(trackKeys(first, bump(), at(2)).followed).toEqual({});
  // Another way there is no proof that these keys are known.
  expect(trackKeys(first, turn(['j']), at(2)).followed).toEqual({});
  expect(trackKeys(first, first.events, at(2))).toBe(first);
});
