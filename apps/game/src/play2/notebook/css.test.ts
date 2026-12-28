import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
const css = readFileSync(new URL('./notebook.css', import.meta.url), 'utf8');
it('keeps the page within the viewport without scroll containers', () => {
  expect(css).not.toMatch(/overflow(?:-[xy])?\s*:\s*(auto|scroll)/);
  expect(css).toContain('width: min(94vw, 640px)');
  expect(css).toContain('max-height: 94vh');
  expect(css).toContain('clamp(');
  expect(css).toContain('240ms');
  expect(css).toContain('rgb(0 0 0 / 55%)');
});
it('disables both entrance and mistake animation with reduced motion', () => {
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\).*animation: none/s);
});

it('uses readable letters on the night, on moss and on stone', async () => {
  const { contrastRatio, WORLD_PALETTES } = await import('../../scene/palette.js');
  const tokens = readFileSync(new URL('../../ui/tokens.css', import.meta.url), 'utf8');
  const token = (name: string): number => Number.parseInt(tokens.match(new RegExp(`--${name}: #([0-9a-f]{6});`))![1]!, 16);
  for (const ground of ['night', 'night-deep']) {
    expect(contrastRatio(token('night-text'), token(ground))).toBeGreaterThanOrEqual(7);
    for (const quiet of ['night-soft', 'moss-light']) expect(contrastRatio(token(quiet), token(ground))).toBeGreaterThanOrEqual(4.5);
  }
  for (const ground of ['moss', 'moss-light', 'meadow']) expect(contrastRatio(token('meadow-ink'), token(ground))).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(token('key-ink'), token('key-face'))).toBeGreaterThanOrEqual(7);
  for (const palette of Object.values(WORLD_PALETTES)) expect(contrastRatio(palette.ink, palette.paper)).toBeGreaterThanOrEqual(4.5);
  expect(css).not.toContain('opacity:');
  expect(css).toContain('width: 48px; height: 48px');
});
