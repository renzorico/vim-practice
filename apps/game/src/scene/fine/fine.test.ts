import { expect, it } from 'vitest';
import { legend, lowlands, lowlandsLegend, stage as margin } from '../../play2/content.js';
import { SPRITES } from '../sprites/index.js';
import { isPaleGround } from '../StepRulers.js';
import { FINE_TILE } from './grid.js';
import { erasedColumn } from '../terrain/erased.js';
import { fineMeadow } from './lowlands.js';
import { fineSurrounding, fineTile, fineTop } from './stages.js';
import { figureArt, figureFrames } from './people.js';

const tileAt = (line: number, col: number) => fineTile('lowlands', lowlands.map, line, col, lowlandsLegend);
const STAGES = [{ stage: lowlands, legend: lowlandsLegend }, { stage: margin, legend }] as const;
const cells = (map: readonly string[]) => map.flatMap((row, line) => [...row].map((char, col) => ({ char, line, col })));

it.each(STAGES)('covers every cell of $stage.id completely, from a small set of pictures', ({ stage, legend: letters }) => {
  const keys = new Map<string, string>();
  for (const { line, col } of cells(stage.map)) {
    const tile = fineTile(stage.id, stage.map, line, col, letters);
    if (!tile) throw new Error(`no fine art at ${line}:${col}`);
    const art = JSON.stringify(tile.art());
    // A key names one picture: textures are shared by key.
    expect(keys.get(tile.key) ?? art).toBe(art);
    keys.set(tile.key, art);
    expect(tile.art().reduce((area, rect) => area + rect.width * rect.height, 0)).toBe(16 * 16);
  }
  expect(keys.size).toBeLessThan(140);
});
it('draws a word of stones as one slab: closed at its first and last letter only', () => {
  const ends = (line: number, col: number): string => tileAt(line, col)?.key.split(':')[2]?.slice(3, 5) ?? '';
  const row = lowlands.map[5] ?? '';
  const start = row.indexOf('oooo');
  expect([0, 1, 2, 3].map(step => ends(5, start + step))).toEqual(['01', '11', '11', '10']);
});
it('leaves other stages, and the sides of the map, to their own art', () => {
  expect(fineTile('lighthouse', lowlands.map, 0, 0, lowlandsLegend)).toBeUndefined();
  expect(fineSurrounding('lighthouse', lowlands.map, 0, -1)).toBeUndefined();
  expect(fineSurrounding('lowlands', lowlands.map, 3, -1)?.key).toMatch(/^wood:/);
  expect(fineSurrounding('lowlands', lowlands.map, 10, -1)?.key).toMatch(/^sea:/);
  expect(isPaleGround(lowlands)).toBe(false);
  expect(isPaleGround({ id: 'lighthouse', world: 'lowlands' })).toBe(true);
});
it.each(['player', 'wren', 'gull', 'note', 'elder', 'mira', 'pell', 'bram'])('gives %s as many frames as it had, all inside the sheet', sprite => {
  const count = figureFrames(sprite);
  expect(count).toBe(SPRITES[sprite]?.frames.length);
  for (let frame = 0; frame < count; frame++) for (const rect of figureArt(sprite, frame)) {
    expect(rect.x).toBeGreaterThanOrEqual(0); expect(rect.x + rect.width).toBeLessThanOrEqual(20);
    expect(rect.y + rect.height).toBeLessThanOrEqual(24);
  }
  expect(figureFrames('lamplighter')).toBe(0);
});

it('stands every tall thing of the village over the row behind it, once', () => {
  const tops = cells(margin.map).filter(({ line, col }) => fineTop('margin', margin.map, line, col, legend, fineTile('margin', margin.map, line, col, legend)?.key.split(':')[1] ?? ''));
  const count = (char: string): number => tops.filter(cell => cell.char === char).length;
  // Three houses, 4 + 3 + 3 wide: only their first row has a roof over the row behind.
  expect([count('H'), count('O'), count('S'), count('D'), count(' ')]).toEqual([10, 1, 1, 1, 0]);
});
it('draws the deleted row as blank page, letter by letter', () => {
  for (let col = 1; col <= 13; col++) {
    const column = erasedColumn('margin', 8, col);
    expect(fineTile('margin', margin.map, 8, col, legend)?.key).toContain(`:${column}::`);
  }
});

it('paints a whole tile of open meadow for the menus', () => {
  expect(fineMeadow(5).reduce((area, rect) => area + rect.width * rect.height, 0) * 4).toBe(FINE_TILE * FINE_TILE);
});
