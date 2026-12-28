import { expect, it } from 'vitest';
import { legend, lowlands, lowlandsLegend, stage as margin, stages } from '../../play2/content.js';
import { tileGrid } from '../tiles.js';
import { entitySprite, litSprite } from '../darkness.js';
import { isPaleGround } from '../StepRulers.js';
import { FINE_TILE } from './grid.js';
import { erasedColumn } from '../terrain/erased.js';
import { fineMeadow } from './lowlands.js';
import { fineSurrounding, fineTile, fineTop } from './stages.js';
import { CAST } from './cast.js';
import { figureArt, figureFrames, portraitArt } from './people.js';
import { loose, THING_NAMES } from './tiles.js';

const area = (art: readonly { readonly width: number; readonly height: number }[]): number => art.reduce((sum, rect) => sum + rect.width * rect.height, 0);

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
it('lays every map in what its world is made of', () => {
  const kind = (world: Parameters<typeof fineSurrounding>[0], stage: string, line: number): string => fineSurrounding(world, stage, lowlands.map, line, -1).key.split(':')[0] ?? '';
  expect([kind('lowlands', 'lowlands', 3), kind('lowlands', 'lowlands', 10)]).toEqual(['wood', 'sea']);
  const outside = stages.map(({ stage }) => fineSurrounding(stage.world, stage.id, stage.map, -2, -2));
  for (const tile of outside) expect(area(tile.art())).toBe(16 * 16);
  expect(new Set(outside.map(tile => tile.key.split(':').slice(0, 2).join(':'))).size).toBeGreaterThanOrEqual(6);
  expect([isPaleGround({ world: 'lowlands' }), isPaleGround({ world: 'last-page' })]).toEqual([false, true]);
});
const FIELDS = stages.filter(({ stage }) => stage.type !== 'text');
it.each(FIELDS.map(({ stage, legend: letters }) => ({ id: stage.id, stage, letters })))('has a picture for every cell, letter and actor of $id', ({ stage, letters }) => {
  const pictures = new Map<string, string>(); const flags = Object.fromEntries(stage.triggers.map(trigger => [trigger.id, true]));
  tileGrid(stage.map, letters).forEach((row, line) => row.forEach((sprite, col) => {
    if (sprite === 'blank' && stage.map[line]?.[col] === undefined) return;
    for (const lit of [{}, flags]) {
      const tile = fineTile(stage.id, stage.map, line, col, letters, 0, litSprite(sprite, stage, lit, line, col));
      if (!tile) throw new Error(`${sprite} at ${line}:${col}`);
      expect(tile.key, `${sprite} at ${line}:${col}`).not.toMatch(/^unknown:/);
      const art = JSON.stringify(tile.art());
      // Textures are shared by key: one key, one picture.
      expect(pictures.get(tile.key) ?? art, tile.key).toBe(art);
      if (!pictures.has(tile.key)) expect(area(tile.art()), tile.key).toBe(16 * 16);
      pictures.set(tile.key, art);
    }
  }));
  // Posts that are part of a room are its tiles; the minotaur is only heard.
  const unseen = new Set(['pier-post', 'reading-post', 'shelf-end', 'minotaur']);
  for (const entity of stage.entities) if (!unseen.has(entity.sprite)) expect(figureFrames(entitySprite(stage.id, entity.sprite)), entity.sprite).toBeGreaterThan(0);
});
it('keeps everybody and everything inside the sheet, in every frame', () => {
  const names = ['player', 'note', 'unwriter', ...Object.keys(CAST), ...THING_NAMES];
  for (const sprite of names) for (let frame = 0; frame < figureFrames(sprite); frame++) {
    const art = figureArt(sprite, frame); expect(art.length, sprite).toBeGreaterThan(0);
    for (const rect of art) expect(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 20 && rect.y + rect.height <= 24, sprite).toBe(true);
  }
  expect(figureFrames('nobody')).toBe(0);
});
it('breathes: the two pictures of a person differ', () => {
  for (const name of Object.keys(CAST)) expect(JSON.stringify(figureArt(name, 0)), name).not.toBe(JSON.stringify(figureArt(name, 1)));
});
it('gives everybody a face of their own for every mood', () => {
  const faces = Object.keys(CAST).flatMap(name => (['neutral', 'worried', 'glad'] as const).map(mood => JSON.stringify(portraitArt(name, mood))));
  expect(new Set(faces).size).toBe(faces.length);
  expect(portraitArt('scribe', 'neutral')).toBeDefined(); expect(portraitArt('dot', 'glad')).toBeDefined(); expect(portraitArt('sign', 'neutral')).toBeUndefined();
});
it('lifts what lies on a floor off it, for things that fly and fall', () => {
  for (const sprite of ['keys', 'wax', 'chain', 'library-dust', 'nets', 'oil']) { const art = loose(sprite)?.rects() ?? []; expect(area(art), sprite).toBeGreaterThan(0); expect(area(art), sprite).toBeLessThan(16 * 16); }
  expect(loose('nothing')).toBeUndefined();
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
