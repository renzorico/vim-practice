import type { Legend } from '@escape/world';
import type { PixelRect } from '../terrain/art.js';
import { tileAtCoordinates } from '../terrain/edges.js';
import { positionHash } from '../terrain/life.js';
import { ellipse, FINE_TILE, FineGrid } from './grid.js';

/** The stages drawn in fine pixels so far. */
const FINE_STAGES: ReadonlySet<string> = new Set(['lowlands']);
export function isFineStage(stage: string): boolean { return FINE_STAGES.has(stage); }

type Kind = 'tree' | 'grass' | 'road' | 'blank' | 'stone' | 'hedge' | 'ladder' | 'water' | 'jetty' | 'lighthouse-door';
const KINDS: ReadonlySet<string> = new Set<Kind>(['tree', 'grass', 'road', 'blank', 'stone', 'hedge', 'ladder', 'water', 'jetty', 'lighthouse-door']);
const isKind = (sprite: string): sprite is Kind => KINDS.has(sprite);

const T = FINE_TILE;
const INK = 0x242835;
const GRASS = { base: 0x86a35c, tones: [0x7a9753, 0x93b067, 0x6f8c4c], blade: 0x64814a, light: 0xa4c077 } as const;
const ROAD = { base: 0xb08a5c, edge: 0x8a6840, light: 0xcba673, dark: 0x9c784d, pebble: 0xc49d6b } as const;
const GAP = { deep: 0x3d435b, base: 0x434a63, streak: 0x565d79, shadow: 0x323750 } as const;
const EARTH = { base: 0x5c432c, light: 0x785a3b, dark: 0x46321f, paper: 0xf6efd4, torn: 0xa9a295 } as const;
const STONE = { top: 0xd3d8d6, light: 0xf3f3ea, speck: 0xb7c0c2, bevel: 0xa2acb3, face: 0x78828f, low: 0x59637a, joint: 0x929ca6 } as const;
const MOSS = { base: 0x7f9d5c, light: 0x9dbb72 } as const;
const HEDGE = { dark: 0x1d3b30, leaf: 0x3d6f49, leafLight: 0x558b54, top: 0x6fa257, topLight: 0x9bc873, bloom: 0xf2a7a0, heart: 0xfff0d0 } as const;
const WATER = { base: 0x2f5f80, light: 0x5b96ae, dark: 0x274f6e, foam: 0x8fc0cc, shore: 0x447d9b } as const;
const WOOD = { ink: 0x33221a, base: 0xc08c57, light: 0xe0b27a, dark: 0x7a5233, rail: 0xa87547 } as const;
const LEAF = [0x1f4636, 0x33654a, 0x4d8656, 0x84b368] as const;
const LEAF_TOP = [0x4d8656, 0x6fa25f, 0x84b368, 0xa9cf80] as const;
const LEAF_INK = 0x16302a;
const TOWER = { base: 0xe6e3d6, shade: 0xb9bcc0, joint: 0xcfcdc4, door: 0x8a4a33, doorDark: 0x5f3024, light: 0xfabd2f } as const;

/** Depth of a torn edge along its length, in fine pixels. */
const TEAR = [0, 1, 3, 2, 1, 4, 2, 0] as const;
const tear = (along: number): number => TEAR[along % TEAR.length] ?? 0;
/** Four quiet variants of every tile: enough that no pattern shows, few enough to keep as textures. */
const VARIANTS = 4;

/** Numbers below `limit`, the same every time for one variant of one tile. */
function scatter(seed: number): (limit: number) => number {
  let step = 0;
  return limit => positionHash(seed * 131 + 7, step++) % limit;
}

function grass(grid: FineGrid, seed: number): void {
  const next = scatter(seed);
  grid.rect(0, 0, GRASS.base, T, T);
  for (let speck = 0; speck < 24; speck++) grid.rect(next(T), next(T), GRASS.tones[speck % 3] ?? GRASS.base, 1 + speck % 2);
  for (let tuft = 0; tuft < 2; tuft++) {
    const x = 3 + next(25); const y = 5 + next(22);
    grid.rect(x, y, GRASS.blade, 1, 3); grid.rect(x + 2, y + 1, GRASS.blade, 1, 2); grid.rect(x + 1, y - 1, GRASS.light, 1, 3);
  }
}
/** The wiped ground: a drop, with the earth of whatever is left standing in section around it. */
function gap(grid: FineGrid, seed: number, land: Neighbours): void {
  const next = scatter(seed);
  grid.rect(0, 0, GAP.base, T, T);
  for (let streak = 0; streak < 5; streak++) grid.rect(next(26), 8 + next(22), streak % 2 ? GAP.streak : GAP.deep, 4 + next(6));
  if (land.up) for (let x = 0; x < T; x++) {
    const depth = 6 + tear(x);
    grid.rect(x, 0, EARTH.base, 1, depth); grid.rect(x, 0, EARTH.dark, 1, 2); grid.rect(x, depth, GAP.shadow, 1, 5);
    if ((x * 5) % 11 < 2) grid.rect(x, 3, EARTH.light, 1, 2);
  }
  for (let y = 0; y < T; y++) {
    const depth = 3 + tear(y);
    if (land.left) { grid.rect(0, y, EARTH.base, depth); grid.rect(depth, y, EARTH.paper, 2); grid.rect(depth + 2, y, EARTH.torn); }
    if (land.right) { grid.rect(T - depth, y, EARTH.base, depth); grid.rect(T - depth - 2, y, EARTH.paper, 2); grid.rect(T - depth - 3, y, EARTH.torn); }
  }
}
/** One segment of a slab. A run of stones is one word, so only its two ends are closed. */
function slab(grid: FineGrid, seed: number, first: boolean, last: boolean): void {
  const next = scatter(seed + 40);
  const left = first ? 2 : 0; const right = last ? T - 2 : T;
  const width = right - left;
  grid.rect(left, 3, INK, width, 28);
  if (first) grid.rect(left - 1, 5, INK, 1, 25);
  if (last) grid.rect(right, 5, INK, 1, 25);
  const from = first ? left + 1 : 0; const to = last ? right - 1 : T;
  grid.rect(from, 4, STONE.top, to - from, 19);
  grid.rect(from, 4, STONE.light, to - from, 2);
  for (let speck = 0; speck < 5; speck++) grid.rect(5 + next(20), 8 + next(12), speck % 2 ? STONE.light : STONE.speck, 2 + next(3));
  grid.rect(from, 21, STONE.bevel, to - from, 2);
  grid.rect(from, 23, STONE.face, to - from, 4);
  grid.rect(from, 27, STONE.low, to - from, 3);
  if (!first) { grid.rect(0, 6, STONE.light, 1, 15); grid.rect(0, 23, STONE.low, 1, 7); }
  if (!last) { grid.rect(T - 1, 5, STONE.joint, 1, 18); grid.rect(T - 1, 23, INK, 1, 7); }
  if (first) { grid.rect(5, 20, MOSS.base, 7, 4); grid.rect(6, 19, MOSS.light, 4); grid.rect(8, 24, MOSS.base, 2, 2); }
}
function hedge(grid: FineGrid, seed: number): void {
  const next = scatter(seed + 80);
  grass(grid, seed);
  grid.rect(0, 7, HEDGE.dark, T, 21);
  for (let clump = 0; clump < 26; clump++) {
    const x = next(29); const y = 5 + next(20); const high = y < 11;
    grid.rect(x, y, high ? HEDGE.top : HEDGE.leaf, 4, 3); grid.rect(x, y, high ? HEDGE.topLight : HEDGE.leafLight, 2);
  }
  if (seed === 1) { grid.rect(12, 10, HEDGE.bloom, 3, 3); grid.rect(13, 11, HEDGE.heart); }
}
const RAILS = [1, 26] as const;
/** The rails of a ladder between two rows of a tile, and its rungs when it is the tile itself. */
function rails(grid: FineGrid, top: number, bottom: number): void {
  for (const x of RAILS) { grid.rect(x, top, WOOD.ink, 5, bottom - top); grid.rect(x + 1, top, WOOD.rail, 3, bottom - top); grid.rect(x + 1, top, WOOD.light, 1, bottom - top); }
}
function ladder(grid: FineGrid, seed: number): void {
  hedge(grid, seed);
  grid.rect(3, 0, WOOD.ink, 26, T);
  for (let rung = 0; rung < 4; rung++) {
    const y = 1 + rung * 8;
    grid.rect(4, y, WOOD.base, 24, 4); grid.rect(4, y, WOOD.light, 24); grid.rect(4, y + 4, WOOD.dark, 24, 2);
  }
  rails(grid, 0, T);
}
function water(grid: FineGrid, seed: number, shore: boolean, phase: number): void {
  const next = scatter(seed + 120);
  grid.rect(0, 0, WATER.base, T, T);
  for (let wave = 0; wave < 5; wave++) grid.rect((next(24) + phase * 3) % 26, (shore ? 10 : 2) + next(shore ? 20 : 28), wave % 2 ? WATER.light : WATER.dark, 4 + next(5));
  if (!shore) return;
  grid.rect(0, 0, WATER.shore, T, 6); grid.rect(0, 0, WATER.foam, T, 2);
  for (let x = phase * 4; x < T; x += 11) grid.rect(x, 7, WATER.foam, 5);
}
function jetty(grid: FineGrid, seed: number, first: boolean): void {
  const next = scatter(seed + 160);
  water(grid, seed, false, 0);
  grid.rect(0, 0, WATER.dark, T, 4);
  grid.rect(0, 3, WOOD.ink, T, 26);
  for (let board = 0; board < 4; board++) {
    const x = board * 8;
    grid.rect(x, 4, board % 2 ? WOOD.base : WOOD.rail, 7, 19); grid.rect(x, 4, WOOD.light, 7);
    grid.rect(x + 1 + next(4), 7 + next(12), WOOD.dark, 1, 3); grid.rect(x + 3, 5, WOOD.ink); grid.rect(x + 3, 21, WOOD.ink);
  }
  grid.rect(0, 24, WOOD.dark, T, 4);
  if (first) grid.rect(0, 3, WOOD.ink, 1, 26);
  if (seed % 2 === 0) { grid.rect(12, 24, WOOD.ink, 8, 8); grid.rect(13, 24, WOOD.rail, 6, 8); grid.rect(13, 24, WOOD.light, 2, 8); }
}
function road(grid: FineGrid, seed: number): void {
  const next = scatter(seed + 200);
  grass(grid, seed);
  grid.rect(0, 3, ROAD.base, T, 26); grid.rect(0, 3, ROAD.edge, T, 2); grid.rect(0, 27, ROAD.light, T, 2);
  for (let pebble = 0; pebble < 8; pebble++) grid.rect(next(28), 7 + next(18), pebble % 2 ? ROAD.dark : ROAD.pebble, 2 + next(3));
}
/** The foot of the Lighthouse: pale stone, and the door the whole stage has been about. */
function door(grid: FineGrid): void {
  grid.rect(0, 0, TOWER.base, T, T);
  for (let course = 0; course < 4; course++) { grid.rect(0, course * 8 + 7, TOWER.joint, T); grid.rect(course % 2 ? 4 : 1, course * 8, TOWER.joint, 1, 7); grid.rect(course % 2 ? 27 : 30, course * 8, TOWER.joint, 1, 7); }
  grid.rect(0, 0, INK, 1, T); grid.rect(T - 3, 0, TOWER.shade, 3, T);
  const arch = ellipse(15.5, 13, 9.4, 9);
  for (let y = 4; y < 30; y++) for (let x = 5; x < 27; x++) {
    const inside = y > 13 ? x > 6 && x < 25 : arch.has(x, y);
    const frame = !inside && (y > 13 ? x > 4 && x < 27 : ellipse(15.5, 13, 11.4, 11).has(x, y));
    if (frame) grid.rect(x, y, INK); else if (inside) grid.rect(x, y, x % 5 === 0 ? TOWER.doorDark : TOWER.door);
  }
  grid.rect(21, 18, TOWER.light, 2, 3); grid.rect(13, 8, TOWER.light, 6, 5); grid.rect(15, 8, INK, 1, 5);
  grid.rect(3, 30, TOWER.shade, 26, 2);
}
const CROWN = [{ x: 9, y: 20, rx: 8, ry: 8 }, { x: 23, y: 20, rx: 8, ry: 8 }, { x: 16, y: 13, rx: 12, ry: 12 }] as const;
/** A tree is 32 by 48: its crown stands half a tile over the row behind it. */
const TREE_HEIGHT = 48;
const OVERHANG = TREE_HEIGHT - T;
function tree(seed: number): FineGrid {
  const next = scatter(seed + 240);
  const grid = new FineGrid(T, TREE_HEIGHT);
  grid.rect(11, 30, WOOD.ink, 10, 15); grid.rect(12, 30, WOOD.dark, 8, 14); grid.rect(12, 30, WOOD.rail, 2, 14);
  grid.figure([...CROWN.map(({ x, y, rx, ry }) => ({ shape: ellipse(x, y + 6, rx, ry), ramp: LEAF })),
    { shape: ellipse(13, 14, 6, 5), ramp: LEAF_TOP }], LEAF_INK);
  for (let leaf = 0; leaf < 14; leaf++) {
    const x = 5 + next(21); const y = 9 + next(20);
    if (grid.at(x, y) !== undefined && grid.at(x, y) !== LEAF_INK) grid.rect(x, y, leaf % 2 ? LEAF[1] : LEAF[3], 2);
  }
  return grid;
}

interface Neighbours { readonly up: boolean; readonly right: boolean; readonly left: boolean }
export interface FineTile {
  /** Names the picture, not the cell: two cells that look the same share it. */
  readonly key: string;
  readonly animated: boolean;
  readonly art: () => readonly PixelRect[];
}

/** The whole picture of one cell, ground included. Undefined for a stage, or a sprite, still in the old pixels. */
export function fineTile(stage: string, rows: readonly string[], line: number, col: number, legend: Legend, phase = 0): FineTile | undefined {
  if (!isFineStage(stage)) return undefined;
  const sprite = (dy: number, dx: number): string => tileAtCoordinates(rows, line + dy, col + dx, legend)?.sprite ?? '';
  const kind = sprite(0, 0);
  if (!isKind(kind)) return undefined;
  const drop = (name: string): boolean => name === 'blank' || name === 'stone';
  const land = (name: string): boolean => name !== '' && !drop(name) && name !== 'water';
  const above = sprite(-1, 0); const below = sprite(1, 0); const before = sprite(0, -1); const after = sprite(0, 1);
  const seed = positionHash(line, col) % VARIANTS;
  const around: Neighbours = { up: land(above), right: land(after), left: land(before) };
  const joins = drop(kind) ? [around.up, around.right, around.left, before === kind, after === kind, above === 'ladder', below === 'ladder']
    : kind === 'water' ? [above !== 'water'] : kind === 'jetty' ? [before !== 'jetty'] : [];
  const animated = kind === 'water';
  return { key: `${kind}:${seed}:${joins.map(Number).join('')}:${animated ? phase : 0}`, animated, art: () => {
    const grid = new FineGrid(T, T);
    if (kind === 'grass' || kind === 'tree') grass(grid, seed);
    else if (kind === 'road') road(grid, seed);
    else if (kind === 'hedge') hedge(grid, seed);
    else if (kind === 'ladder') ladder(grid, seed);
    else if (kind === 'water') water(grid, seed, above !== 'water', phase);
    else if (kind === 'jetty') jetty(grid, seed, before !== 'jetty');
    else if (kind === 'lighthouse-door') door(grid);
    else {
      gap(grid, seed, around);
      if (kind === 'stone') slab(grid, seed, before !== 'stone', after !== 'stone');
      // The ladder leans on the slab it leaves and stands on the one it reaches.
      if (above === 'ladder') rails(grid, 0, 7);
      if (below === 'ladder') rails(grid, 24, T);
    }
    if (kind === 'tree') {
      const whole = tree(seed);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const color = whole.at(x, y + OVERHANG); if (color !== undefined) grid.rect(x, y, color); }
    }
    return grid.rects();
  } };
}
/** Open ground with nothing around it, for the menus: they stand on the same meadow and the same night as the stage. */
export function fineGround(kind: 'grass' | 'blank', seed: number): readonly PixelRect[] {
  const grid = new FineGrid(T, T);
  if (kind === 'grass') grass(grid, seed % VARIANTS);
  else gap(grid, seed % VARIANTS, { up: false, right: false, left: false });
  return grid.rects();
}
/** The half tile of a crown that stands over the row behind. */
export function fineTreeTop(line: number, col: number): FineTile {
  const seed = positionHash(line, col) % VARIANTS;
  return { key: `tree-top:${seed}`, animated: false, art: () => {
    const whole = tree(seed); const grid = new FineGrid(T, OVERHANG);
    for (let y = 0; y < OVERHANG; y++) for (let x = 0; x < T; x++) { const color = whole.at(x, y); if (color !== undefined) grid.rect(x, y, color); }
    return grid.rects();
  } };
}

/** How much of its light the wood outside the map keeps: it closes the field, and nobody can walk there. */
const WOOD_LIGHT = 0.42;
const dimmed = (color: number): number => [16, 8, 0].reduce((mixed, shift) => mixed | Math.round((color >>> shift & 255) * WOOD_LIGHT) << shift, 0);
const WOOD_LEAF = [dimmed(LEAF[0]), dimmed(LEAF[1]), dimmed(LEAF[2]), dimmed(LEAF[2])] as const;
/** What lies past the map: the wood that closes the field, and the sea below it. */
export function fineSurrounding(stage: string, rows: readonly string[], line: number, col: number, phase = 0): FineTile | undefined {
  if (!isFineStage(stage)) return undefined;
  const seed = positionHash(line, col) % VARIANTS;
  const sea = rows.findIndex(row => row.startsWith('~'));
  if (sea >= 0 && line >= sea) return { key: `sea:${seed}:${Number(line === sea)}:${phase}`, animated: true, art: () => {
    const grid = new FineGrid(T, T); water(grid, seed, line === sea, phase); return grid.rects();
  } };
  const odd = Math.abs(line) % 2;
  return { key: `wood:${seed}:${odd}`, animated: false, art: () => {
    const grid = new FineGrid(T, T); const next = scatter(seed + 280);
    grid.rect(0, 0, WOOD_LEAF[0], T, T);
    // Rows of the same three-lobed crowns, every second row half a crown aside, each over the one behind.
    for (let row = -2; row <= 1; row++) for (let crown = -1; crown <= 1; crown++) {
      const left = crown * T + ((row + odd + 2) % 2 === 0 ? 0 : T / 2);
      grid.figure(CROWN.map(({ x, y, rx, ry }) => ({ shape: ellipse(x, y, rx, ry), ramp: WOOD_LEAF })), dimmed(LEAF_INK), left, row * T + 4);
    }
    for (let leaf = 0; leaf < 14; leaf++) grid.rect(2 + next(27), 1 + next(29), leaf % 2 ? WOOD_LEAF[0] : dimmed(LEAF[3]), 2);
    return grid.rects();
  } };
}
