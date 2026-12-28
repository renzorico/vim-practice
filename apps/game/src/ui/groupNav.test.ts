import { expect, it } from 'vitest';
import { isGroupKey, stepInGroups } from './groupNav.js';

const groups = [['a'], [], ['b', 'c', 'd'], ['e', 'f']];
const go = (from: string | null, keys: string): string | undefined =>
  [...keys].reduce<string | undefined>((at, key) => stepInGroups(groups, at ?? null, key), from ?? undefined);

it('goes through every item with j and k, across the lists', () => {
  expect(go('a', 'j')).toBe('b');
  expect(go('a', 'jjjj')).toBe('e');
  expect(go('e', 'k')).toBe('d');
  expect(go('a', 'k')).toBe('a');
  expect(go('f', 'j')).toBe('f');
});
it('goes to the same place in the list beside with h and l, skipping empty lists', () => {
  expect(go('a', 'l')).toBe('b');
  expect(go('c', 'l')).toBe('f');
  expect(go('d', 'l')).toBe('f');
  expect(go('d', 'h')).toBe('a');
  expect(go('a', 'h')).toBe('a');
  expect(go('f', 'l')).toBe('f');
});
it('starts at the first item when nothing valid is chosen', () => {
  expect(go(null, 'j')).toBe('a');
  expect(stepInGroups(groups, 'gone', 'l')).toBe('a');
  expect(stepInGroups<string>([], null, 'j')).toBeUndefined();
});
it('knows its own keys', () => {
  expect(['h', 'j', 'k', 'l', 'ArrowUp', 'ArrowLeft'].every(isGroupKey)).toBe(true);
  expect(isGroupKey('Enter')).toBe(false);
});
