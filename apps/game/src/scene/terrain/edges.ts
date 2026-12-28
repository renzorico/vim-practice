import type { Position } from '@escape/engine';
import type { Legend, TileDef } from '@escape/world';

/** A character drawn as a drop or a blank. */
const OPEN = new Set(['blank', 'page-blank', 'page-void', 'air', 'chasm', 'clause-gap']);
export const isOpen = (tile: TileDef | undefined): boolean => tile !== undefined && OPEN.has(tile.sprite);
const legends = new WeakMap<Legend, ReadonlyMap<string, TileDef>>();
function tilesFor(legend: Legend): ReadonlyMap<string, TileDef> {
  let tiles = legends.get(legend);
  if (!tiles) { tiles = new Map(legend.tiles.map(tile => [tile.char, tile])); legends.set(legend, tiles); }
  return tiles;
}
export function tileAt(rows: readonly string[], cell: Position, legend: Legend): TileDef | undefined {
  return tileAtCoordinates(rows, cell.line, cell.col, legend);
}
export function tileAtCoordinates(rows: readonly string[], line: number, col: number, legend: Legend): TileDef | undefined {
  const row = rows[line];
  if (row === '' && col === 0) return legend.emptyRow;
  const char = row?.[col];
  return char === undefined ? undefined : tilesFor(legend).get(char) ?? legend.fallback;
}
