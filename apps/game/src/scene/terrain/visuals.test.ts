import { describe, expect, it } from 'vitest';
import type { Legend, Stage, TileDef } from '@escape/world';
import { substrate } from './surfaces.js';
import { DARK_STAGES, darknessAlpha, darknessSample, stageLights } from '../darkness.js';
import { glowStrength } from './atmosphere.js';
import { particleInside } from './life.js';

const stages = import.meta.glob<Stage>(['../../../../../packages/world/content/**/*.json', '!../../../../../packages/world/content/**/*.legend.json'], { eager: true, import: 'default' });
const tile = (sprite: string): TileDef => ({ sprite, char: ' ', kind: 'ground', walkable: true, fixed: false, label: sprite });

describe('the ground under things', () => {
  it('gives stepping stones the four-neighbour majority, including bare paper and built floors', () => {
    const legend: Legend = { id: 'test', tiles: [tile('grass'), { ...tile('blank'), char: '\t', walkable: false },
      { ...tile('stone'), char: 'o', kind: 'object' }, { ...tile('stone-floor'), char: '.' }], fallback: tile('grass') };
    expect(substrate(['\t\t\t', '\to\t', '   '], { line: 1, col: 1 }, legend)).toBe('paper');
    expect(substrate(['   ', ' o ', '\t\t\t'], { line: 1, col: 1 }, legend)).toBe('grass');
    expect(substrate(['...', '.o.', '...'], { line: 1, col: 1 }, legend)).toBe('stone-floor');
  });
  it('clips the entire particle footprint to the visible ragged map', () => {
    expect(particleInside(['     ', '  ', '     '], 40, 24)).toBe(false);
    expect(particleInside(['     ', '  ', '     '], 24, 24)).toBe(true);
    expect(particleInside(['     ', '  ', '     '], 40, 35)).toBe(false);
    expect(particleInside(['     '], -1, 8)).toBe(false);
    expect(particleInside(['     '], 8, 8)).toBe(true);
  });
});


it('keeps precisely the original hidden cells in every dark stage and every lit crystal configuration', () => {
  const darkStages = Object.values(stages).filter(stage => DARK_STAGES[stage.id] !== undefined);
  expect(darkStages.length).toBe(Object.keys(DARK_STAGES).length);
  for (const stage of darkStages) {
    const lights = stageLights(stage).map(light => light.at);
    for (const lit of [[], lights]) for (const player of [stage.start, ...lights]) {
      const darkness = { radius: DARK_STAGES[stage.id] ?? 0, lights: lit };
      for (let line = 0; line < stage.map.length; line++) for (let col = 0; col < (stage.map[line]?.length ?? 0); col++) {
        const at = { line, col }; const hidden = darknessAlpha(at, player, darkness) === 0;
        for (const x of [-0.49, 0, 0.49]) for (const y of [-0.49, 0, 0.49]) {
          const sample = darknessSample(at, x, y, player, darkness);
          expect(sample === 0, `${stage.id}: ${line},${col}`).toBe(hidden);
        }
      }
    }
  }
  const darkness = { radius: 3, lights: [] };
  const sample = (x: number): number => darknessSample({ line: 0, col: 2 }, x, 0, { line: 0, col: 0 }, darkness);
  expect(sample(-0.4)).toBeGreaterThan(sample(0)); expect(sample(0)).toBeGreaterThan(sample(0.4));
});

it('pulses the glow by 4% at 0.5 Hz, with a steady reduced-motion version', () => {
  expect(glowStrength(0, false)).toBe(1);
  expect(glowStrength(500, false)).toBeCloseTo(1.04);
  expect(glowStrength(1500, false)).toBeCloseTo(0.96);
  expect(glowStrength(2000, false)).toBeCloseTo(1);
  for (const elapsed of [0, 500, 1500]) expect(glowStrength(elapsed, true)).toBe(1);
});


import { mapExtent } from './atmosphere.js';


it('unions authored and live ragged lengths without shrinking deleted rows', () => {
  const extent = mapExtent(['abcde', 'ab', 'abcd'], ['a', 'abcdef']);
  expect(extent.map(row => row.length)).toEqual([5, 6, 4]);
});


it('keeps drifting motes off every drop and blank', () => {
  const sprites = ['blank', 'page-blank', 'page-void', 'air', 'chasm', 'clause-gap'];
  for (const sprite of sprites) {
    const open = { ...tile(sprite), char: '~', kind: 'barrier' as const };
    const legend: Legend = { id: 'open-test', tiles: [tile('grass'), open], fallback: tile('grass') };
    const rows = ['   ', ' ~ ', '   '];
    expect(particleInside(rows, 24, 24, legend), sprite).toBe(false);
    expect(particleInside(rows, 8, 8, legend), sprite).toBe(true);
  }
});

import { falloffPattern } from '../darkness.js';
it('keeps the fixed falloff atlas visibility identical to every dark-stage hidden set', () => {
  const pattern = { level: 0, horizontal: 1, vertical: 1 };
  for (const stage of Object.values(stages)) {
    const radius = DARK_STAGES[stage.id];
    if (radius === undefined) continue;
    const lights = stageLights(stage).map(light => light.at);
    for (const lit of [[], lights]) for (const player of [stage.start, ...lights]) {
      const sight = { radius, lights: lit };
      for (let line = 0; line < stage.map.length; line++) for (let col = 0; col < (stage.map[line]?.length ?? 0); col++) {
        falloffPattern(line, col, player, sight, pattern);
        expect(pattern.level === 0).toBe(darknessAlpha({ line, col }, player, sight) === 0);
      }
    }
  }
});
