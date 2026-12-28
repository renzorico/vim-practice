import { expect, it } from 'vitest';
import { createEngine } from '@escape/engine';
import { createWorldSim, type WorldState } from '@escape/world';
import { stage, legend } from '../../play2/content.js';
import { findBuildings, intactBuildings } from './buildings.js';
import { ERASED_ROWS, erasedColumn } from './erased.js';
import { tileAtCoordinates } from './edges.js';
import { villageDecoration, wornCells } from './village.js';

it('finds the three Margin houses, a door in every front, and falls back after edits', () => {
  const houses = findBuildings(stage.map, legend);
  expect(houses.map(house => [house.width, house.height])).toEqual([[4, 2], [3, 2], [3, 2]]);
  for (const house of houses) expect(house.door).toBeLessThan(house.width);
  const edited = stage.map.map((row, line) => line === 1 ? row.slice(0, 5) + ' ' + row.slice(6) : row);
  expect(intactBuildings(houses, stage.map, edited)).toHaveLength(2);
  expect(findBuildings(edited, legend)).toHaveLength(2);
});
it('keeps the erased strip on walkable ground and walking leaves authoritative state unchanged', () => {
  const sim = createWorldSim(createEngine());
  const options = { learnedCommands: ['h', 'j', 'k', 'l'], flags: {} };
  // Isolate terrain traversal: Mira normally occupies and blocks column 8.
  const initial = { ...sim.init(stage, legend, options), entities: [] };
  for (const strip of ERASED_ROWS) {
    expect(strip.stage).toBe(stage.id);
    let walked: WorldState = { ...initial, engine: { ...initial.engine, cursor: { line: strip.line, col: strip.from } } };
    let reference = structuredClone(walked);
    for (let col = strip.from; col <= strip.to; col++) {
      const tile = tileAtCoordinates(stage.map, strip.line, col, legend);
      expect(tile?.kind).toBe('ground'); expect(tile?.walkable).toBe(true);
      expect(erasedColumn(stage.id, strip.line, col)).toBe(col - strip.from);
      if (col < strip.to) {
        walked = sim.step(walked, 'l', stage, legend, options).state;
        reference = sim.step(reference, 'l', stage, legend, options).state;
      }
    }
    expect(walked.engine.cursor).toEqual({ line: strip.line, col: strip.to });
    expect(walked).toEqual(reference); expect(walked.engine.lines).toEqual(stage.map);
  }
  expect(erasedColumn('other', 8, 1)).toBeUndefined();
});
it('keeps wear and sheltered decoration deterministic and clipped to ground', () => {
  expect(wornCells(stage.map, legend, findBuildings(stage.map, legend))).toEqual(wornCells(stage.map, legend, findBuildings(stage.map, legend)));
  for (let line = 0; line < stage.map.length; line++) for (let col = 0; col < (stage.map[line]?.length ?? 0); col++) {
    if (villageDecoration(stage.map, legend, line, col)) {
      const tile = tileAtCoordinates(stage.map, line, col, legend);
      expect(tile?.walkable).toBe(true); expect(tile?.kind).toBe('ground');
    }
  }
});
