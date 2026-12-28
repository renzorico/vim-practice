import type { Legend } from '@escape/world';
import { lowlandsTile, surroundings, treeTop, type FineTile } from './lowlands.js';
import { villageTile, villageTop } from './village.js';

export type { FineTile } from './lowlands.js';
/** Village rows drawn for the title page and the intro: the Margin's letters and art, without what happened to its own rows. */
export const VILLAGE_PICTURE = 'village-picture';
/** The stages drawn in fine pixels so far, by whose art they use. */
const VILLAGES: ReadonlySet<string> = new Set(['margin', VILLAGE_PICTURE]);
const MEADOWS: ReadonlySet<string> = new Set(['lowlands']);
export function isFineStage(stage: string): boolean { return VILLAGES.has(stage) || MEADOWS.has(stage); }

/** The whole picture of one cell, ground included. Undefined for a stage, or a sprite, still in the old pixels. */
export function fineTile(stage: string, rows: readonly string[], line: number, col: number, legend: Legend, phase = 0): FineTile | undefined {
  if (VILLAGES.has(stage)) return villageTile(stage, rows, line, col, legend, phase);
  return MEADOWS.has(stage) ? lowlandsTile(rows, line, col, legend, phase) : undefined;
}
/** The half tile of a tall thing that stands over the row behind. */
export function fineTop(stage: string, rows: readonly string[], line: number, col: number, legend: Legend, sprite: string): FineTile | undefined {
  if (!isFineStage(stage)) return undefined;
  if (sprite === 'tree') return treeTop(line, col);
  return VILLAGES.has(stage) ? villageTop(rows, line, col, legend, sprite) : undefined;
}
/** What lies past the map. */
export function fineSurrounding(stage: string, rows: readonly string[], line: number, col: number, phase = 0): FineTile | undefined {
  return isFineStage(stage) ? surroundings(rows, line, col, phase) : undefined;
}
