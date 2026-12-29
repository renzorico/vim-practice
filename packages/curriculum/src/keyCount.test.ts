import { createEngine, parseKeys } from '@escape/engine';
import { expect, it } from 'vitest';
import { countKey, NO_KEYS } from './keyCount.js';

const engine = createEngine();
function counted(keys: string): number {
  let state = engine.init(['one two'], { line: 0, col: 4 });
  let count = NO_KEYS;
  for (const key of parseKeys(keys)) {
    count = countKey(count, state, key);
    state = engine.step(state, key).state;
  }
  return count.keys;
}

it.each([
  ['a letter taken back', 'iab<BS><Esc>', 'ia<Esc>'],
  ['a whole word taken back', 'cwxyz<BS><BS><BS>six<Esc>', 'cwsix<Esc>'],
  ['a new row taken back', 'A<CR><BS>x<Esc>', 'Ax<Esc>'],
  ['a slip in a command', ':s/ona<BS>e/six<CR>', ':s/one/six<CR>'],
])('%s counts for nothing', (_, slipped, clean) => { expect(counted(slipped)).toBe(counted(clean)); });

it('counts Backspace over text that was there before, and in Normal mode', () => {
  expect(counted('i<BS><BS><Esc>')).toBe(4);
  expect(counted('ia<BS><BS><Esc>')).toBe(3);
  expect(counted('ia<Esc>i<BS><Esc>')).toBe(6);
  expect(counted('l<BS>')).toBe(2);
});

it('gives nothing back for keys that leave no text', () => {
  expect(counted('i<C-r><C-r><BS><BS><Esc>')).toBe(6);
  expect(counted('iq<C-r><BS><Esc>')).toBe(5);
});
