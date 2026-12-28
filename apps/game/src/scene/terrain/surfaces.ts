import type { Legend } from '@escape/world';
import type { Position } from '@escape/engine';
import { tileAtCoordinates } from './edges.js';

/** What a thing can stand on. A sprite that is not here is a thing itself and says nothing about the floor. */
const SURFACES = {
  grass: 'floor', dirt: 'floor', clearing: 'floor', moss: 'floor',
  'stone-floor': 'floor', 'warehouse-floor': 'floor', 'customs-floor': 'floor',
  'counter-floor': 'floor', 'reading-floor': 'floor', 'vault-floor': 'floor',
  'cave-floor': 'floor', 'archive-aisle': 'floor', 'shelf-gap': 'floor',
  boards: 'floor', branch: 'floor', ledge: 'floor', 'crystal-ledge': 'floor',
  mortar: 'floor', scaffold: 'floor', gallery: 'floor', platform: 'floor',
  jetty: 'floor', plank: 'floor', road: 'floor', gravel: 'floor',
  blank: 'paper', 'page-paper': 'paper', 'page-blank': 'paper', 'page-void': 'paper',
  'clause-gap': 'floor', air: 'floor', chasm: 'floor', 'cave-rock': 'floor',
} as const;
function surface(sprite: string): 'floor' | 'paper' | undefined {
  return Object.prototype.hasOwnProperty.call(SURFACES, sprite) ? SURFACES[sprite as keyof typeof SURFACES] : undefined;
}
/** Four-neighbour majority, with paper winning ties. Objects never vote for themselves. */
export function substrate(rows: readonly string[], at: Position, legend: Legend): string {
  let winner = 'paper'; let majority = 0;
  for (let side = 0; side < 4; side++) {
    const sprite = neighbourSurface(rows, at, legend, side);
    if (sprite === undefined) continue;
    let count = 0;
    for (let other = 0; other < 4; other++) if (neighbourSurface(rows, at, legend, other) === sprite) count++;
    if (count > majority || count === majority && sprite === 'paper') { winner = sprite; majority = count; }
  }
  return majority ? winner : legend.tiles.find(tile => tile.kind === 'ground' && tile.walkable)?.sprite
    ?? legend.tiles.find(tile => tile.walkable && surface(tile.sprite) === 'floor')?.sprite ?? 'paper';
}
function neighbourSurface(rows: readonly string[], at: Position, legend: Legend, side: number): string | undefined {
  const tile = tileAtCoordinates(rows, at.line + (side === 0 ? -1 : side === 2 ? 1 : 0),
    at.col + (side === 1 ? 1 : side === 3 ? -1 : 0), legend);
  if (!tile || tile.sprite === 'chasm' || tile.sprite === 'air') return undefined;
  const kind = surface(tile.sprite);
  return kind === undefined ? undefined : kind === 'paper' ? 'paper' : tile.sprite;
}
