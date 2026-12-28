import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { KeyFace } from './KeyFace.js';

const html = (name: string): string => renderToStaticMarkup(<KeyFace name={name} />);

it('prints a key as the keyboard does and marks only a capital with Shift', () => {
  expect(html('w')).toBe('<kbd>w</kbd>');
  expect(html('W')).toBe('<kbd data-shift="true" title="Shift + w">W</kbd>');
  expect(html('<CR>')).toBe('<kbd>Enter</kbd>');
  expect(html(' ')).toBe('<kbd>␣</kbd>');
  for (const name of ['$', 'dW', '3']) expect(html(name)).not.toContain('data-shift');
});

it('keeps the plain dark hover weaker than a styled button', () => {
  const css = readFileSync(new URL('../play2/play.css', import.meta.url), 'utf8');
  expect(css).toContain(':where(button):hover');
  expect(css).not.toMatch(/^button:hover/m);
});
