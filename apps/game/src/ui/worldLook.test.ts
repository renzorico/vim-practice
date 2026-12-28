import { expect, it } from 'vitest';
import type { WorldId } from '@escape/world';
import { readFileSync } from 'node:fs';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { worldGround } from '../scene/fine/worldGround.js';
import { contrastRatio } from '../scene/palette.js';
import { WORLD_LOOKS } from './worldLook.js';

const tokens = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const hex = (color: string): number => Number.parseInt(color.slice(1), 16);
const token = (name: string): number => hex(tokens.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1]!);
const worlds = Object.keys(WORLD_LOOKS) as WorldId[];

it.each(worlds)('keeps every word of a menu readable in %s', world => {
  const look = WORLD_LOOKS[world];
  for (const ground of [look.night, look['night-deep']]) {
    expect(contrastRatio(token('night-text'), hex(ground))).toBeGreaterThanOrEqual(7);
    for (const quiet of [look['night-soft'], look['moss-light']]) expect(contrastRatio(hex(quiet), hex(ground))).toBeGreaterThanOrEqual(4.5);
  }
  for (const ground of [look.moss, look['moss-light'], look.meadow]) expect(contrastRatio(token('meadow-ink'), hex(ground))).toBeGreaterThanOrEqual(4.5);
});
it.each(worlds)('paints a whole piece of ground for %s, no tone too far from its colour', world => {
  for (const part of ['night', 'floor'] as const) {
    const pixels = worldGround(world, part).flatMap(placed => placed.pixels);
    expect(pixels.reduce((area, rect) => area + rect.width * rect.height, 0) * FINE_DETAIL ** 2).toBe(256 * 192);
    if (part === 'floor' && (world === 'lowlands' || world === 'margin')) continue; // The meadow of the stage itself.
    const base = hex(WORLD_LOOKS[world][part === 'night' ? 'night' : 'meadow']);
    for (const color of new Set(pixels.map(rect => rect.color))) expect(contrastRatio(color, base)).toBeLessThan(1.3);
  }
});
it('keeps the stylesheet in the colours of Lowlands until a world is known', () => {
  for (const [name, color] of Object.entries(WORLD_LOOKS.lowlands)) expect(token(name)).toBe(hex(color));
});
