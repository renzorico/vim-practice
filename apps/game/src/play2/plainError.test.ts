import { createEngine, type Key } from '@escape/engine';
import { expect, it } from 'vitest';
import { keySequence } from './help/keys.js';
import { plainError } from './plainError.js';

/** The words for the last key of a sequence typed into a real engine. */
function said(line: string, keys: string, allowed?: readonly string[]): string | null {
  const engine = createEngine();
  let state = engine.init([line], { line: 0, col: 0 });
  let error = null;
  for (const key of keySequence(keys) as readonly Key[]) {
    const result = engine.step(state, key, allowed ? { allowedCommands: allowed } : {});
    state = result.state; error = result.error;
  }
  return error && plainError(error);
}
it.each([
  ['<CR>', 'Enter does nothing here.'], ['di(', 'There is nothing here for i( to take.'], ['/ink<CR>', 'No ink to be found.'],
  ['x', null], ['d/<CR>', 'Search for something first: / then the text, then Enter.'], ['u', 'Nothing to undo.'],
])('says %s in plain words', (keys, words) => { expect(said('one', keys)).toBe(words); });
it('says a key that comes later is for later', () => { expect(said('one two', 'w', ['l'])).toBe('You learn w later.'); });
