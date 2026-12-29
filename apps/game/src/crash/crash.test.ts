import { expect, it } from 'vitest';
import { SOURCE_URL, reportUrl } from '../about.js';
import { isOwnError } from './ownError.js';

const ORIGIN = 'https://game.test';
const thrownBy = (file: string): Error => { const error = new Error('no map'); error.stack = `Error: no map\n    at draw (${file}:1:2)`; return error; };

it('counts only what the game itself throws', () => {
  expect(isOwnError(thrownBy(`${ORIGIN}/assets/index.js`), ORIGIN)).toBe(true);
  expect(isOwnError(thrownBy('chrome-extension://abc/page.js'), ORIGIN)).toBe(false);
  expect(isOwnError(undefined, ORIGIN)).toBe(false);
  expect(isOwnError('a word', ORIGIN)).toBe(false);
});

it('a report opens on the project with the stage or the error in it, and never the whole of a long one', () => {
  const read = (url: string): string => new URL(url).searchParams.get('body') ?? '';
  expect(reportUrl()).toContain(`${SOURCE_URL}/issues/new?`);
  expect(read(reportUrl({ stage: 'The Mouth' }))).toContain('Stage: The Mouth');
  expect(read(reportUrl({ error: 'x'.repeat(5000) })).length).toBeLessThan(500);
});
