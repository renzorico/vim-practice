import { describe, expect, it } from 'vitest';
import type { WorldEvent } from '@escape/world';
import { isOldNews, piecesOf, trackKeys, type KeysTracked } from './useKnownKeys.js';

const turn = (keys: readonly string[] = ['d', 'b']): readonly WorldEvent[] => [
  { type: 'command', in: 'field', command: { id: 'd', kind: 'operator', keys, count: null, register: null, motion: 'b' } }, { type: 'turn-ended', turn: 1 }];
const bump = (): readonly WorldEvent[] => [{ type: 'bump', reason: 'wall', at: { line: 0, col: 0 } }];
const at = (line: number) => ({ keys: ['d', 'b'], standAt: [{ line, col: 0 }] });
const start: KeysTracked = { events: [], told: '', keys: '', followed: {}, used: new Set() };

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
describe('late worlds', () => {
  const none = new Set<string>();
  it('takes a command apart, without its counts and names', () => {
    expect(piecesOf('2daw')).toEqual(['d', 'object a', 'object w']);
    expect(piecesOf('"a8p')).toEqual(['"', 'p']);
    expect(piecesOf('"0p')).toEqual(['"0', 'p']);
    expect(piecesOf('dt.')).toEqual(['d', 't']);
    expect(piecesOf('?x<CR>')).toEqual(['?']);
    expect(piecesOf('`a')).toEqual(['`']);
    expect(piecesOf('12<C-d>')).toEqual(['<C-d>']);
  });
  it('names what the stage teaches, until it was used once', () => {
    expect(isOldNews('db', 'jetty', none)).toBe(false);
    expect(isOldNews('3db', 'jetty', new Set(piecesOf('db')))).toBe(true);
    expect(isOldNews('dt.', 'jetty', new Set(piecesOf('db')))).toBe(true);
    // Whoever deleted a word with its gap still has to hear of `i`.
    expect(isOldNews('diw', 'stacks', new Set(piecesOf('daw')))).toBe(false);
    expect(isOldNews('da(', 'reading', none)).toBe(false);
    expect(isOldNews('di(', 'reading', new Set(piecesOf('da(')))).toBe(true);
    expect(isOldNews('di{', 'notary', new Set(piecesOf('da[')))).toBe(false);
  });
  it('never names what an earlier stage taught, but always the way back and how to talk', () => {
    expect(isOldNews('"a8p', 'counter', none)).toBe(true);
    expect(isOldNews('/u<CR>', 'labyrinth', none)).toBe(true);
    for (const keys of ['u', '2u', '<CR>', ':e!<CR>']) expect(isOldNews(keys, 'labyrinth', none)).toBe(false);
  });
  it('counts a command that did its work, whether the note named it or not', () => {
    expect(trackKeys(start, turn(['d', 'w']), at(1)).used).toEqual(new Set(['d', 'w']));
    expect(trackKeys(start, [...turn(['d', 'w']), ...bump()], at(1)).used).toEqual(new Set());
  });
});
