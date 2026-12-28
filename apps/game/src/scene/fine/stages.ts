import type { Legend, WorldId } from '@escape/world';
import { tileAtCoordinates } from '../terrain/edges.js';
import { around } from './around.js';
import { lowlandsTile, surroundings, treeTop, type FineTile } from './lowlands.js';
import { stageTile, thingTop } from './tiles.js';
import { villageTile, villageTop } from './village.js';

export type { FineTile } from './lowlands.js';
/** Village rows drawn for the title page and the intro: the Margin's letters and art, without what happened to its own rows. */
export const VILLAGE_PICTURE = 'village-picture';
const VILLAGES: ReadonlySet<string> = new Set(['margin', VILLAGE_PICTURE]);
/** Wiped ground and the stones across it are the same wherever they are. */
const isGap = (sprite: string): boolean => sprite === 'blank' || sprite === 'stone';

/** The whole picture of one cell, ground included. `drawn` is what the field shows there, where the letter alone does not say it.
 * Undefined where a row has no letter, unless the room goes on there. */
export function fineTile(stage: string, rows: readonly string[], line: number, col: number, legend: Legend, phase = 0, drawn?: string): FineTile | undefined {
  const sprite = tileAtCoordinates(rows, line, col, legend)?.sprite;
  if (VILLAGES.has(stage)) return villageTile(stage, rows, line, col, legend, phase);
  if (sprite === undefined && (drawn === undefined || drawn === 'blank')) return undefined;
  const shown = drawn ?? sprite ?? '';
  if (stage === 'lowlands' || isGap(shown)) return lowlandsTile(rows, line, col, legend, phase);
  // The meadow's letters may stand on any map; a letter nobody has a picture for is a smudge.
  return stageTile(rows, line, col, legend, phase, shown) ?? lowlandsTile(rows, line, col, legend, phase) ?? stageTile(rows, line, col, legend, phase, 'unknown');
}
/** The half tile of a tall thing that stands over the row behind. */
export function fineTop(stage: string, rows: readonly string[], line: number, col: number, legend: Legend, sprite: string): FineTile | undefined {
  if (sprite === 'tree') return treeTop(line, col);
  return VILLAGES.has(stage) ? villageTop(rows, line, col, legend, sprite) : thingTop(sprite);
}
/** What lies past the map. */
export function fineSurrounding(world: WorldId, stage: string, rows: readonly string[], line: number, col: number, phase = 0): FineTile {
  return world === 'margin' || world === 'lowlands' && stage === 'lowlands' ? surroundings(rows, line, col, phase) : around(world, stage, rows, line, col, phase);
}
