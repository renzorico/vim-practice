import { positionHash } from '../terrain/life.js';
import type { FineGrid, Layer, Ramp, Shape } from './grid.js';
import { INK, scatter, T } from './ground.js';

/** One cell as its art sees it. */
export interface Cell {
  readonly sprite: string;
  readonly seed: number;
  readonly phase: number;
  /** The sprite of a neighbour; empty past the end of a row and outside the map. */
  readonly near: (down: number, right: number) => string;
}
/** Art that fills its whole tile. */
export interface FloorArt {
  /** Moves: it has a second picture. */
  readonly animated?: boolean;
  /** Whatever the picture depends on besides the sprite and its variant. */
  readonly joins?: (cell: Cell) => readonly (string | number | boolean)[];
  /** False where nothing may fall on it: a drop, a page. */
  readonly shaded?: boolean;
  /** The floor under something that lies on it and can be lifted off. */
  readonly ground?: (grid: FineGrid, next: (limit: number) => number) => void;
  readonly draw: (grid: FineGrid, cell: Cell, next: (limit: number) => number) => void;
}
/** Something that stands on a floor, 32 by 48: the tile is its lower two thirds, the rest stands over the row behind. */
export interface ThingArt {
  readonly frames?: number;
  readonly draw: (grid: FineGrid, frame: number) => void;
}
export const THING_HEIGHT = 48;
/** Where the tile begins on a thing's sheet. */
export const TILE_TOP = THING_HEIGHT - T;

export const IRON: Ramp = [0x262a38, 0x3a4152, 0x566076, 0x8390a4];
export const BRASS: Ramp = [0x7a4f1c, 0xb07a28, 0xdba63c, 0xf8d778];
export const COPPER: Ramp = [0x6e3a2a, 0x9a5638, 0xc47a4e, 0xe6a878];
export const TIMBER: Ramp = [0x4a3021, 0x6b4730, 0x8e6242, 0xb08256];
export const PALE_STONE: Ramp = [0x8d8574, 0xb3a992, 0xd6ccb4, 0xf1ead6];
export const GREY_STONE: Ramp = [0x59637a, 0x78828f, 0xa2acb3, 0xd3d8d6];
export const CANVAS: Ramp = [0xa38c6b, 0xcbb68e, 0xeadcba, 0xfff6de];
export const PAPER: Ramp = [0xb7a57e, 0xd9c9a2, 0xf0e4c6, 0xfffaea];
export const BLACK: Ramp = [0x12131c, 0x1b1d2a, 0x282b3b, 0x454a61];
export const WINE: Ramp = [0x4f1d28, 0x702a36, 0x963a45, 0xbf5c5c];

export const layer = (shape: Shape, ramp: Ramp): Layer => ({ shape, ramp });

const WALLS: ReadonlySet<string> = new Set(['tower-wall', 'bedrock', 'trunk', 'bramble', 'warehouse', 'warehouse-wall', 'customs-wall', 'counter-wall',
  'reading-wall', 'library-wall', 'vault-wall', 'cave-rock']);
export const isWall = (sprite: string): boolean => WALLS.has(sprite);
/** A wall opens on a side where there is something of the map that is no wall. */
const opens = (sprite: string): boolean => sprite !== '' && !isWall(sprite);

export interface WallLook {
  /** The top of the wall, seen from above. */
  readonly top: (grid: FineGrid, next: (limit: number) => number) => void;
  /** Its front, from `from` down. */
  readonly face: (grid: FineGrid, from: number, next: (limit: number) => number) => void;
  /** The lit edge along the top. */
  readonly rim: number;
}
const FACE_TOP = 12;
/** A wall seen from above and in front: its top is dark and quiet, its face shows only where there is room to stand below it. */
export function wall(look: WallLook): FloorArt {
  return {
    shaded: false,
    joins: ({ near }) => [opens(near(-1, 0)), opens(near(0, 1)), opens(near(1, 0)), opens(near(0, -1))],
    draw: (grid, { near }, next) => {
      look.top(grid, next);
      const front = opens(near(1, 0));
      if (front) {
        look.face(grid, FACE_TOP, next);
        grid.rect(0, FACE_TOP - 3, look.rim, T, 3); grid.rect(0, FACE_TOP, INK, T);
        grid.shade(0, T - 3, 0.7, T, 3);
      }
      if (opens(near(-1, 0))) { grid.rect(0, 0, INK, T); grid.rect(0, 1, look.rim, T, 2); }
      for (const [side, x] of [[-1, 0], [1, T - 1]] as const) if (opens(near(0, side))) {
        grid.rect(side < 0 ? 1 : T - 3, 0, look.rim, 2, front ? FACE_TOP : T); grid.rect(x, 0, INK, 1, T);
      }
    },
  };
}
/** Courses of bricks, each half a brick aside; they meet across tiles. */
export function bricks(grid: FineGrid, tones: Ramp, joint: number, wide: number, high: number, next: (limit: number) => number, from = 0, to = T): void {
  for (let y = 0; y < T; y += high) for (let x = y / high % 2 ? -wide / 2 : 0; x < T; x += wide) {
    if (y + high <= from || y >= to) continue;
    const top = Math.max(from, y); const height = Math.min(to, y + high) - top;
    // The two halves of a brick cut by the edge of the tile have to be alike.
    const cut = x < 0 || x + wide > T;
    grid.rect(x, top, !cut && next(4) === 0 ? tones[1] : tones[2], wide, height);
    if (top === y) grid.rect(x, top, tones[3], wide);
    grid.rect(x, y + high - 1, joint, wide); grid.rect(x + wide - 1, top, joint, 1, height);
  }
}
/** Boards laid across, with their nails and grain. */
export function boards(grid: FineGrid, tones: Ramp, joint: number, high: number, next: (limit: number) => number, from = 0, to = T): void {
  for (let y = from; y < to; y += high) {
    const height = Math.min(high, to - y);
    grid.rect(0, y, next(3) ? tones[2] : tones[1], T, height); grid.rect(0, y, tones[3], T); grid.rect(0, y + height - 1, joint, T);
    for (let grain = 0; grain < 2; grain++) grid.rect(next(24), y + 2 + next(Math.max(1, height - 4)), tones[1], 5 + next(8));
    if (next(3) === 0) { const x = 4 + next(24); grid.rect(x, y, joint, 1, height); grid.rect(x - 3, y + 2, tones[0]); grid.rect(x + 3, y + 2, tones[0]); }
  }
}
export function specks(grid: FineGrid, colors: readonly number[], count: number, longest: number, next: (limit: number) => number): void {
  for (let speck = 0; speck < count; speck++) grid.rect(next(T), next(T), colors[speck % colors.length] ?? 0, 1 + next(longest));
}
export interface Sides { readonly up: boolean; readonly right: boolean; readonly down: boolean; readonly left: boolean }
export function sides({ near }: Cell, test: (sprite: string) => boolean): Sides {
  return { up: test(near(-1, 0)), right: test(near(0, 1)), down: test(near(1, 0)), left: test(near(0, -1)) };
}
export const bits = (on: Sides): readonly boolean[] => [on.up, on.right, on.down, on.left];
export interface WaterLook { readonly base: number; readonly dark: number; readonly light: number; readonly foam: number; readonly shore: number }
const WATERS: ReadonlySet<string> = new Set(['water', 'river', 'port-water', '']);
export function pool(look: WaterLook): FloorArt {
  return {
    animated: true, shaded: false,
    joins: cell => bits(sides(cell, sprite => !WATERS.has(sprite))),
    draw: (grid, cell, next) => {
      const land = sides(cell, sprite => !WATERS.has(sprite));
      grid.rect(0, 0, look.base, T, T);
      for (let wave = 0; wave < 6; wave++) grid.rect((next(24) + cell.phase * 3) % 26, 1 + next(30), wave % 2 ? look.light : look.dark, 4 + next(5));
      if (land.left) { grid.rect(0, 0, look.shore, 4, T); grid.rect(0, 0, look.foam, 1, T); for (let y = cell.phase * 4; y < T; y += 11) grid.rect(5, y, look.foam, 1, 5); }
      if (land.right) { grid.rect(T - 4, 0, look.shore, 4, T); grid.rect(T - 1, 0, look.foam, 1, T); for (let y = 4 + cell.phase * 4; y < T; y += 11) grid.rect(T - 6, y, look.foam, 1, 5); }
      if (land.down) { grid.rect(0, T - 3, look.shore, T, 3); grid.rect(0, T - 1, look.foam, T); }
      // The bank throws its shadow on the water below it.
      if (land.up) { grid.rect(0, 0, look.dark, T, 6); grid.rect(0, 6, look.foam, T, 2); for (let x = cell.phase * 4; x < T; x += 11) grid.rect(x, 10, look.foam, 5); }
    },
  };
}
/** Rails and rungs over whatever is behind them. */
export function ladder(behind: (grid: FineGrid, next: (limit: number) => number) => void, tones: Ramp = TIMBER): FloorArt {
  return { shaded: false, draw: (grid, _, next) => {
    behind(grid, next); grid.shade(0, 0, 0.7, T, T);
    for (let rung = 0; rung < 4; rung++) { const y = 2 + rung * 8; grid.rect(4, y, INK, 24, 5); grid.rect(4, y, tones[2], 24, 3); grid.rect(4, y, tones[3], 24); }
    for (const x of [2, 25]) { grid.rect(x, 0, INK, 5, T); grid.rect(x + 1, 0, tones[2], 3, T); grid.rect(x + 1, 0, tones[3], 1, T); }
  } };
}
export const variantOf = (line: number, col: number): number => positionHash(line, col) % 4;
export const nextFor = (sprite: string, seed: number): (limit: number) => number =>
  scatter(seed + 40 * [...sprite].reduce((sum, char) => (sum * 7 + char.charCodeAt(0)) % 997, 0));
