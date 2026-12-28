import { expect, it } from 'vitest';
import { lowlands, lowlandsLegend } from '../../play2/content.js';
import { SPRITES } from '../sprites/index.js';
import { isPaleGround } from '../StepRulers.js';
import { FINE_TILE } from './grid.js';
import { fineGround, fineSurrounding, fineTile } from './lowlands.js';
import { figureArt, figureFrames } from './people.js';

const tileAt = (line: number, col: number) => fineTile('lowlands', lowlands.map, line, col, lowlandsLegend);
const cells = lowlands.map.flatMap((row, line) => [...row].map((char, col) => ({ char, line, col })));

it('covers every Lowlands cell completely, from a small set of pictures', () => {
  const keys = new Map<string, string>();
  for (const { line, col } of cells) {
    const tile = tileAt(line, col);
    if (!tile) throw new Error(`no fine art at ${line}:${col}`);
    const art = JSON.stringify(tile.art());
    // A key names one picture: textures are shared by key.
    expect(keys.get(tile.key) ?? art).toBe(art);
    keys.set(tile.key, art);
    expect(tile.art().reduce((area, rect) => area + rect.width * rect.height, 0)).toBe(16 * 16);
  }
  expect(keys.size).toBeLessThan(80);
});
it('draws a word of stones as one slab: closed at its first and last letter only', () => {
  const ends = (line: number, col: number): string => tileAt(line, col)?.key.split(':')[2]?.slice(3, 5) ?? '';
  const row = lowlands.map[5] ?? '';
  const start = row.indexOf('oooo');
  expect([0, 1, 2, 3].map(step => ends(5, start + step))).toEqual(['01', '11', '11', '10']);
});
it('leaves other stages, and the sides of the map, to their own art', () => {
  expect(fineTile('lighthouse', lowlands.map, 0, 0, lowlandsLegend)).toBeUndefined();
  expect(fineSurrounding('margin', lowlands.map, 0, -1)).toBeUndefined();
  expect(fineSurrounding('lowlands', lowlands.map, 3, -1)?.key).toMatch(/^wood:/);
  expect(fineSurrounding('lowlands', lowlands.map, 10, -1)?.key).toMatch(/^sea:/);
  expect(isPaleGround(lowlands)).toBe(false);
  expect(isPaleGround({ id: 'lighthouse', world: 'lowlands' })).toBe(true);
});
it.each(['player', 'wren', 'gull', 'note'])('gives %s as many frames as it had, all inside the sheet', sprite => {
  const count = figureFrames(sprite);
  expect(count).toBe(SPRITES[sprite]?.frames.length);
  for (let frame = 0; frame < count; frame++) for (const rect of figureArt(sprite, frame)) {
    expect(rect.x).toBeGreaterThanOrEqual(0); expect(rect.x + rect.width).toBeLessThanOrEqual(20);
    expect(rect.y + rect.height).toBeLessThanOrEqual(24);
  }
  expect(figureFrames('elder')).toBe(0);
});

it.each(['grass', 'blank'] as const)('paints a whole tile of open %s for the menus', kind => {
  const covered = new Set<string>();
  for (const { x, y, width, height } of fineGround(kind, 5)) {
    for (let across = x * 2; across < (x + width) * 2; across++) for (let down = y * 2; down < (y + height) * 2; down++) covered.add(`${across},${down}`);
  }
  expect(covered.size).toBe(FINE_TILE * FINE_TILE);
});
