import { positionHash } from '../terrain/life.js';
import { FINE_TILE, type FineGrid } from './grid.js';

/** What every fine stage stands on: its ink, its stone, wood and earth, and the grass they lie in. */
export const T = FINE_TILE;
export const INK = 0x242835;
export const GRASS = { base: 0x86a35c, tones: [0x7a9753, 0x93b067, 0x6f8c4c], blade: 0x64814a, light: 0xa4c077 } as const;
export const ROAD = { base: 0xb08a5c, edge: 0x8a6840, light: 0xcba673, dark: 0x9c784d, pebble: 0xc49d6b } as const;
export const EARTH = { base: 0x5c432c, light: 0x785a3b, dark: 0x46321f, paper: 0xf6efd4, torn: 0xa9a295 } as const;
export const STONE = { top: 0xd3d8d6, light: 0xf3f3ea, speck: 0xb7c0c2, bevel: 0xa2acb3, face: 0x78828f, low: 0x59637a, joint: 0x929ca6 } as const;
export const WOOD = { ink: 0x33221a, base: 0xc08c57, light: 0xe0b27a, dark: 0x7a5233, rail: 0xa87547 } as const;
/** Depth of a torn edge along its length, in fine pixels. */
export const TEAR = [0, 1, 3, 2, 1, 4, 2, 0] as const;
export const tear = (along: number): number => TEAR[along % TEAR.length] ?? 0;
/** Numbers below `limit`, the same every time for one variant of one tile. */
export function scatter(seed: number): (limit: number) => number {
  let step = 0;
  return limit => positionHash(seed * 131 + 7, step++) % limit;
}

export function grass(grid: FineGrid, seed: number): void {
  const next = scatter(seed);
  grid.rect(0, 0, GRASS.base, T, T);
  for (let speck = 0; speck < 24; speck++) grid.rect(next(T), next(T), GRASS.tones[speck % 3] ?? GRASS.base, 1 + speck % 2);
  for (let tuft = 0; tuft < 2; tuft++) {
    const x = 3 + next(25); const y = 5 + next(22);
    grid.rect(x, y, GRASS.blade, 1, 3); grid.rect(x + 2, y + 1, GRASS.blade, 1, 2); grid.rect(x + 1, y - 1, GRASS.light, 1, 3);
  }
}
