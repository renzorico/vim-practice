import type { WorldId } from '@escape/world';
import { positionHash } from '../terrain/life.js';
import { FineGrid, type Ramp } from './grid.js';
import { EARTH, scatter, T } from './ground.js';
import { boards, bricks, pool, specks } from './kit.js';
import { surroundings, VARIANTS, type FineTile } from './lowlands.js';
import { PAGE_RULE } from './caves.js';
import { rockTop } from './quarry.js';

/** What closes a stage in, past its map: darker and quieter than anything on it. */
type Kind = 'sea' | 'rock' | 'wood' | 'brick' | 'shelves' | 'cave' | 'paper';
export function kindAround(world: WorldId, stage: string): Kind {
  if (stage === 'lighthouse' || stage === 'jetty') return 'sea';
  if (world === 'quarry') return 'rock';
  if (world === 'copper-port') return 'brick';
  if (world === 'library') return 'shelves';
  if (world === 'echo-caves') return 'cave';
  return world === 'last-page' ? 'paper' : 'wood';
}
const ROCK: Ramp = [0x1f1a18, 0x28211d, 0x2c2521, 0x332b26];
const CAVE: Ramp = [0x14121f, 0x1a1828, 0x1e1b2e, 0x252138];
const BRICK: Ramp = [0x2c2325, 0x33292a, 0x382d2d, 0x403434];
const SHELF: Ramp = [0x231a1c, 0x2b2022, 0x302426, 0x382b2b];
const sea = pool({ base: 0x274f6c, dark: 0x214561, light: 0x3d6c88, foam: 0x7fb0bf, shore: 0x2d5a78 });

export function around(world: WorldId, stage: string, rows: readonly string[], line: number, col: number, phase = 0): FineTile {
  const kind = kindAround(world, stage);
  if (kind === 'wood') return surroundings(rows, line, col, phase);
  const seed = positionHash(line, col) % VARIANTS;
  const animated = kind === 'sea';
  return { key: `around:${kind}:${seed}:${animated ? phase : 0}`, animated, art: () => {
    const grid = new FineGrid(T, T); const next = scatter(seed + 320);
    if (kind === 'sea') sea.draw(grid, { sprite: 'water', seed, phase, near: () => 'water' }, next);
    else if (kind === 'rock') rockTop(ROCK)(grid, next);
    else if (kind === 'cave') rockTop(CAVE)(grid, next);
    else if (kind === 'brick') bricks(grid, BRICK, 0x2a2123, 16, 8, next);
    else if (kind === 'shelves') { boards(grid, SHELF, 0x241b1d, 16, next); specks(grid, [0x2b2022], 4, 4, next); }
    else { grid.rect(0, 0, EARTH.paper, T, T); grid.rect(0, 30, PAGE_RULE, T); }
    return grid.rects();
  } };
}
