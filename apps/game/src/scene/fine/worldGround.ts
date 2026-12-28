import type { WorldId } from '@escape/world';
import type { PixelRect } from '../terrain/art.js';
import { positionHash } from '../terrain/life.js';
import { FINE_TILE, FineGrid } from './grid.js';
import { fineMeadow } from './lowlands.js';

/** A piece of ground that repeats without a seam, for menus: wide enough that the repeat does not show. */
export const PIECE = { cols: 8, rows: 6 } as const;
const WIDTH = PIECE.cols * FINE_TILE;
const HEIGHT = PIECE.rows * FINE_TILE;

/** Three close tones: words are read on this ground, so no pattern may be louder than they are. */
type Tones = readonly [base: number, dark: number, light: number];
type Pattern = (grid: FineGrid, tones: Tones, next: (limit: number) => number) => void;

const fill = (grid: FineGrid, color: number): void => grid.rect(0, 0, color, WIDTH, HEIGHT);
function specks(grid: FineGrid, tones: Tones, next: (limit: number) => number, count: number, longest: number): void {
  for (let speck = 0; speck < count; speck++) {
    const width = 1 + next(longest);
    grid.rect(next(WIDTH - width), next(HEIGHT), speck % 2 ? tones[1] : tones[2], width);
  }
}
/** Cut stone, each course half a block aside. */
const blocks = (block: number, course: number): Pattern => (grid, tones, next) => {
  fill(grid, tones[0]);
  for (let y = 0; y < HEIGHT; y += course) {
    grid.rect(0, y + course - 2, tones[1], WIDTH, 2);
    for (let x = y / course % 2 * block / 2; x < WIDTH; x += block) { grid.rect(x, y, tones[1], 2, course - 2); grid.rect(x + 2, y, tones[2], block - 6); }
  }
  specks(grid, tones, next, 120, 3);
};
const boards = (width: number): Pattern => (grid, tones, next) => {
  fill(grid, tones[0]);
  for (let y = 0; y < HEIGHT; y += width) {
    grid.rect(0, y, tones[2], WIDTH); grid.rect(0, y + width - 2, tones[1], WIDTH, 2);
    const joint = next(WIDTH - 4);
    grid.rect(joint, y, tones[1], 2, width);
    for (let grain = 0; grain < 5; grain++) grid.rect(next(WIDTH - 24), y + 4 + next(width - 8), tones[1], 8 + next(16));
  }
};
const soil: Pattern = (grid, tones, next) => { fill(grid, tones[0]); specks(grid, tones, next, 700, 3); };
const waves: Pattern = (grid, tones, next) => { fill(grid, tones[0]); specks(grid, tones, next, 170, 14); };
const leaves: Pattern = (grid, tones, next) => {
  fill(grid, tones[0]);
  for (let leaf = 0; leaf < 420; leaf++) {
    const x = next(WIDTH - 4); const y = next(HEIGHT - 3); const color = leaf % 3 ? tones[1] : tones[2];
    grid.rect(x + 1, y, color, 2); grid.rect(x, y + 1, color, 4); grid.rect(x + 1, y + 2, color, 2);
  }
};
/** Ruled paper: a line for every row of text. */
const ruled: Pattern = (grid, tones) => {
  fill(grid, tones[0]);
  for (let y = 23; y < HEIGHT; y += 24) grid.rect(0, y, tones[1], WIDTH);
};

/** Behind the words, and under the one thing chosen: both taken from the ground of the world itself. No floor of its own means the meadow. */
const GROUNDS: Readonly<Record<WorldId, { readonly night: readonly [Pattern, Tones]; readonly floor?: readonly [Pattern, Tones] }>> = {
  margin: { night: [leaves, [0x2b4636, 0x274032, 0x2f4d3b]] },
  lowlands: { night: [waves, [0x3d435b, 0x383e55, 0x454c66]] },
  quarry: { night: [blocks(32, 16), [0x4a3a2c, 0x423326, 0x514031]], floor: [soil, [0xc09a63, 0xb48e58, 0xcaa570]] },
  wordwood: { night: [leaves, [0x23403d, 0x1f3a37, 0x274643]], floor: [leaves, [0x7fa98a, 0x78a183, 0x87b192]] },
  'copper-port': { night: [waves, [0x2c4a5c, 0x284455, 0x335468]], floor: [boards(24), [0xc79068, 0xb7815b, 0xd09a72]] },
  library: { night: [blocks(64, 32), [0x472c33, 0x3f262d, 0x4e3139]], floor: [boards(16), [0xc9a876, 0xbd9c6a, 0xd1b180]] },
  'echo-caves': { night: [blocks(48, 24), [0x3b3558, 0x352f50, 0x423c61]], floor: [soil, [0xa29bca, 0x9892c0, 0xaca5d2]] },
  'last-page': { night: [ruled, [0x2b2e36, 0x353943, 0x2b2e36]], floor: [ruled, [0xe9e6db, 0xd3d3cd, 0xe9e6db]] },
};

export interface Placed { readonly pixels: readonly PixelRect[]; readonly x: number; readonly y: number }
/** One piece of a world's ground, positions in fine pixels. */
export function worldGround(world: WorldId, part: 'night' | 'floor'): readonly Placed[] {
  const own = GROUNDS[world][part];
  if (own) {
    const [pattern, tones] = own; const grid = new FineGrid(WIDTH, HEIGHT);
    let step = 0;
    pattern(grid, tones, limit => positionHash(977, step++) % limit);
    return [{ pixels: grid.rects(), x: 0, y: 0 }];
  }
  return Array.from({ length: PIECE.cols * PIECE.rows }, (_, index) => {
    const col = index % PIECE.cols; const row = Math.floor(index / PIECE.cols);
    return { pixels: fineMeadow(positionHash(row, col)), x: col * FINE_TILE, y: row * FINE_TILE };
  });
}
