import type { Legend } from '@escape/world';
import { buildingAt, findBuildings, type Building } from '../terrain/buildings.js';
import { tileAtCoordinates } from '../terrain/edges.js';
import { erasedColumn } from '../terrain/erased.js';
import { positionHash } from '../terrain/life.js';
import { villageDecoration, wornCells } from '../terrain/village.js';
import { box, ellipse, FineGrid } from './grid.js';
import { EARTH, GRASS, grass, INK, ROAD, scatter, STONE, T, tear, WOOD } from './ground.js';
import { OVERHANG, tree, VARIANTS, WATER, type FineTile } from './lowlands.js';

type Tones = readonly [dark: number, shade: number, base: number, light: number];
const ROOFS: readonly Tones[] = [[0x6f2f2c, 0x93443a, 0xb55c48, 0xd07c5e], [0x2f4a52, 0x42636a, 0x5a8084, 0x7ca19f], [0x6f4c26, 0x97692f, 0xbd8a40, 0xdcb062]];
const PLASTER = { base: 0xe9dcbc, light: 0xf6efd4, shade: 0xc9b893 } as const;
const GLASS = { base: 0xfabd2f, light: 0xffe08a, dark: 0xd98f2a } as const;
const TRODDEN = { base: 0xad9660, light: 0xbfa973, dark: 0x9b8653, edge: 0x8f9355 } as const;
const PETALS = [[0xf3f3ea, 0xfabd2f], [0xf2a7a0, 0xfff0d0], [0xfabd2f, 0xa8641f]] as const;
const SLATE: Tones = [0x3f4a5e, 0x55647c, 0x6f8099, 0x95a6ba];
const SAVE_GOLD = 0xfabd2f;
const SHADE = 0x5d7a45;

/** The parts of a village that take the whole map to know: its houses, and where feet have worn the grass. */
interface Plan { readonly buildings: readonly Building[]; readonly worn: ReadonlySet<string> }
const plans = new WeakMap<readonly string[], Plan>();
function planOf(rows: readonly string[], legend: Legend): Plan {
  const known = plans.get(rows);
  if (known) return known;
  const buildings = findBuildings(rows, legend);
  const plan = { buildings, worn: wornCells(rows, legend, buildings) };
  plans.set(rows, plan);
  return plan;
}

/** Bricks, shingles or stones: rows of `course`, every second one half a unit aside. */
function courses(grid: FineGrid, inside: (x: number, y: number) => boolean, top: number, bottom: number, unit: number, course: number, tones: Tones): void {
  for (let y = top; y <= bottom; y++) for (let x = 0; x < grid.width; x++) {
    if (!inside(x, y)) continue;
    const row = Math.floor((y - top) / course); const down = (y - top) % course;
    const across = (x + row % 2 * unit / 2) % unit;
    const odd = positionHash(row, Math.floor((x + row % 2 * unit / 2) / unit)) % 5;
    const color = down === course - 1 ? tones[0] : across === 0 ? tones[1] : down === 0 ? tones[3] : odd === 0 ? tones[1] : tones[2];
    grid.rect(x, y, color);
  }
}
/** Lit panes behind a wooden cross, and a box of flowers under them. */
function pane(grid: FineGrid, left: number, top: number): void {
  grid.rect(left, top, WOOD.ink, 16, 13); grid.rect(left + 1, top + 1, WOOD.rail, 14, 11);
  grid.rect(left + 2, top + 2, GLASS.base, 12, 9); grid.rect(left + 2, top + 2, GLASS.light, 5, 3); grid.rect(left + 2, top + 9, GLASS.dark, 12, 2);
  grid.rect(left + 7, top + 2, WOOD.dark, 2, 9); grid.rect(left + 2, top + 6, WOOD.dark, 12);
  grid.rect(left - 1, top + 12, WOOD.ink, 18, 5); grid.rect(left, top + 13, WOOD.rail, 16, 3);
  for (let bloom = 0; bloom < 5; bloom++) { grid.rect(left + bloom * 3 + 1, top + 11, 0x4d8656, 2, 2); grid.rect(left + bloom * 3 + 1, top + 10, bloom % 2 ? 0xf2a7a0 : 0xf3f3ea, 2); }
}
const ROOF_TOP = 6;
const WALL_SIDE = 5;
const drawnHouses = new Map<string, FineGrid>();
/** A whole house, half a tile taller than its cells: its roof stands over the row behind. */
function house(building: Building): FineGrid {
  const { width, height, door } = building;
  const roof = (building.roof + width) % ROOFS.length;
  const key = `${width}:${height}:${roof}:${building.roof % 2}`;
  const known = drawnHouses.get(key);
  if (known) return known;
  const W = width * T; const H = height * T + OVERHANG;
  const grid = new FineGrid(W, H);
  const tones = ROOFS[roof] ?? [0, 0, 0, 0];
  const eaves = H - 31; const foot = H - 3;
  // The front wall: plaster between beams, on a course of stone.
  grid.rect(WALL_SIDE, eaves, PLASTER.base, W - WALL_SIDE * 2, foot - eaves);
  grid.rect(WALL_SIDE, eaves, PLASTER.shade, W - WALL_SIDE * 2, 5);
  for (let speck = 0; speck < width * 6; speck++) grid.rect(WALL_SIDE + positionHash(speck, 3) % (W - 14), eaves + 6 + positionHash(speck, 5) % 14, speck % 2 ? PLASTER.light : PLASTER.shade, 3);
  for (let post = 0; post <= width; post++) {
    const x = Math.min(W - WALL_SIDE - 4, Math.max(WALL_SIDE, post * T - 2));
    grid.rect(x, eaves, WOOD.dark, 4, foot - eaves); grid.rect(x, eaves, WOOD.rail, 1, foot - eaves);
  }
  courses(grid, x => x >= WALL_SIDE && x < W - WALL_SIDE, foot - 6, foot - 1, 10, 6, [STONE.low, STONE.face, STONE.bevel, STONE.speck]);
  for (let col = 0; col < width; col++) if (col !== door) pane(grid, col * T + 8, eaves + 6);
  const left = door * T + 7;
  const arch = ellipse(left + 8.5, eaves + 13, 9.5, 9);
  for (let y = eaves + 3; y < foot; y++) for (let x = left - 1; x < left + 19; x++) {
    const inside = y > eaves + 13 ? x >= left && x < left + 18 : arch.has(x, y);
    if (!inside) continue;
    const rim = y > eaves + 13 ? x < left + 2 || x >= left + 16 : !ellipse(left + 8.5, eaves + 13, 7.4, 7).has(x, y);
    grid.rect(x, y, rim ? WOOD.ink : (x - left) % 4 === 1 ? 0x5f3024 : 0x8a4a33);
  }
  grid.rect(left + 12, eaves + 17, GLASS.base, 2, 2); grid.rect(left + 6, eaves + 9, GLASS.base, 6, 4); grid.rect(left + 8, eaves + 9, WOOD.ink, 2, 4);
  grid.rect(left - 2, foot - 2, STONE.speck, 22, 3); grid.rect(left - 2, foot, STONE.face, 22);
  // The roof, wider than the wall, narrower towards its ridge.
  const span = eaves - ROOF_TOP;
  const slope = (y: number): number => 1 + Math.round((eaves - y) / span * 9);
  courses(grid, (x, y) => x >= slope(y) && x < W - slope(y), ROOF_TOP, eaves, 8, 6, tones);
  for (let y = ROOF_TOP; y <= eaves; y++) { grid.rect(slope(y), y, tones[3], 2); grid.rect(W - slope(y) - 3, y, tones[0], 3); }
  grid.rect(9, ROOF_TOP - 1, tones[3], W - 18, 2); grid.rect(9, ROOF_TOP + 1, tones[1], W - 18, 2);
  grid.rect(1, eaves - 1, tones[1], W - 2, 2); grid.rect(1, eaves + 1, INK, W - 2);
  // A wide house has a room under the roof.
  if (width > 3) {
    const middle = Math.round(W / 2) + 8; const sill = eaves - 7;
    for (let y = sill - 25; y <= sill; y++) {
      const half = Math.min(14, (y - sill + 26) * 1.1);
      for (let x = Math.round(middle - half); x < middle + half; x++) {
        const cap = y < sill - 11 && Math.abs(x - middle) > half - 4;
        grid.rect(x, y, cap ? x < middle ? tones[3] : tones[1] : Math.abs(x - middle) > 11 ? tones[0] : PLASTER.base);
      }
    }
    grid.rect(middle - 6, sill - 12, WOOD.ink, 12, 11); grid.rect(middle - 5, sill - 11, GLASS.base, 10, 9); grid.rect(middle - 5, sill - 11, GLASS.light, 4, 3);
    grid.rect(middle - 1, sill - 11, WOOD.dark, 2, 9); grid.rect(middle - 5, sill - 7, WOOD.dark, 10);
  }
  const flue = (building.roof % 2 ? width - 1 : 0) * T + (building.roof % 2 ? 6 : 12);
  courses(grid, x => x >= flue && x < flue + 13, 3, 19, 8, 4, [STONE.low, STONE.face, STONE.bevel, STONE.speck]);
  grid.rect(flue - 2, 1, STONE.low, 17, 4); grid.rect(flue - 2, 1, STONE.speck, 17, 2); grid.rect(flue, 19, tones[0], 13, 2);
  grid.outline(INK);
  drawnHouses.set(key, grid);
  return grid;
}

function well(): FineGrid {
  const grid = new FineGrid(T, T + OVERHANG);
  const shaft = ellipse(16, 32, 13, 6);
  for (let y = 26; y < 44; y++) for (let x = 2; x < 30; x++) {
    const low = ellipse(16, 38, 13, 6).has(x, y) || y > 31 && y < 39 && x >= 3 && x < 30;
    if (low) grid.rect(x, y, (y - 2) % 6 === 0 || (x + Math.floor(y / 6) % 2 * 4) % 8 === 0 ? STONE.low : x < 12 ? STONE.bevel : STONE.face);
  }
  for (let y = 24; y < 40; y++) for (let x = 2; x < 30; x++) {
    if (shaft.has(x, y)) grid.rect(x, y, ellipse(16, 32.5, 9.5, 3.6).has(x, y) ? y < 32 ? WATER.dark : WATER.base : STONE.top);
  }
  grid.rect(12, 33, WATER.light, 6);
  for (const x of [4, 25]) { grid.rect(x, 12, WOOD.ink, 4, 22); grid.rect(x + 1, 12, WOOD.rail, 2, 22); }
  grid.rect(6, 17, WOOD.dark, 20, 3); grid.rect(6, 17, WOOD.light, 20); grid.rect(15, 20, 0xe0cfa0, 1, 7);
  grid.rect(12, 26, WOOD.ink, 8, 7); grid.rect(13, 27, WOOD.base, 6, 5); grid.rect(13, 29, STONE.face, 6);
  courses(grid, (x, y) => x >= 9 - (y - 3) * 0.7 && x <= 22 + (y - 3) * 0.7, 3, 14, 6, 4, ROOFS[0] ?? [0, 0, 0, 0]);
  grid.outline(INK);
  return grid;
}
/** Letters are read on this stone: an S, for save, three fine pixels thick. */
const MARK = ['.####', '#....', '.###.', '....#', '####.'] as const;
function saveStone(): FineGrid {
  const grid = new FineGrid(T, T + OVERHANG);
  const slab = { ...box(7, 10, 25, 41), has: (x: number, y: number) => x >= 7 && x <= 25 && y <= 41 && (y >= 13 || ellipse(16, 13, 9.5, 9).has(x, y)) };
  grid.figure([{ shape: box(4, 39, 28, 45), ramp: SLATE }, { shape: slab, ramp: SLATE }], INK);
  for (let y = 14; y < 38; y++) { grid.rect(9, y, SLATE[3]); grid.rect(24, y, SLATE[0]); }
  MARK.forEach((row, line) => [...row].forEach((dot, col) => { if (dot === '#') { grid.rect(11 + col * 2, 17 + line * 3, 0x33405a, 3, 4); grid.rect(11 + col * 2, 17 + line * 3, SAVE_GOLD, 2, 3); } }));
  grid.rect(5, 41, 0x7f9d5c, 6, 3); grid.rect(6, 40, 0x9dbb72, 3); grid.rect(22, 43, 0x7f9d5c, 5, 2);
  return grid;
}
/** The way out: two posts and a beam, open. */
function gate(): FineGrid {
  const grid = new FineGrid(T, T + OVERHANG);
  for (const x of [1, 25]) {
    grid.rect(x, 9, WOOD.ink, 6, 37); grid.rect(x + 1, 9, WOOD.base, 4, 36); grid.rect(x + 1, 9, WOOD.light, 1, 36); grid.rect(x + 4, 9, WOOD.dark, 1, 36);
    grid.rect(x - 1, 42, STONE.face, 8, 5); grid.rect(x - 1, 42, STONE.top, 8);
  }
  courses(grid, (x, y) => x >= 6 - (y - 1) && x <= 25 + (y - 1), 1, 7, 6, 4, ROOFS[0] ?? [0, 0, 0, 0]);
  grid.rect(7, 9, WOOD.ink, 18, 5); grid.rect(7, 10, WOOD.base, 18, 3); grid.rect(7, 10, WOOD.light, 18);
  grid.rect(14, 14, INK, 4, 2); grid.rect(13, 16, INK, 6, 8); grid.rect(14, 17, GLASS.base, 4, 6); grid.rect(14, 17, GLASS.light, 2, 3);
  grid.outline(INK);
  return grid;
}
const TALL: Readonly<Record<string, () => FineGrid>> = { well, 'save-stone': saveStone, gate };

type Sides = readonly [up: number, right: number, down: number, left: number];
/** Bare earth, `half` wide each way from the middle, running on to every side that has a width of its own. */
function earthen(grid: FineGrid, seed: number, half: number, sides: Sides, tones: { readonly base: number; readonly light: number; readonly dark: number; readonly edge: number }): void {
  const next = scatter(seed + 200);
  const reach = (across: number, along: number, to: number): number => along < 0 || to === 0 ? Infinity : across - (half + (to - half) * (along / 16) ** 2);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const dx = x - 15.5; const dy = y - 15.5;
    const [up, right, down, left] = sides;
    const out = Math.min(Math.hypot(dx, dy) - half, reach(Math.abs(dx), -dy, up), reach(Math.abs(dy), dx, right), reach(Math.abs(dx), dy, down), reach(Math.abs(dy), -dx, left))
      + positionHash((y >> 1) + seed * 40, x >> 1) % 3 - 1;
    if (out < -2) grid.rect(x, y, tones.base); else if (out < 0) grid.rect(x, y, dy > 0 ? tones.light : tones.edge);
  }
  for (let pebble = 0; pebble < 12; pebble++) {
    const x = next(28); const y = next(T); const color = pebble % 2 ? tones.dark : tones.light;
    if (grid.at(x, y) === tones.base && grid.at(x + 3, y) === tones.base) grid.rect(x, y, color, 2 + next(2));
  }
}
const ROAD_HALF = 13;
const PATH_HALF = 8;
/** Still water inside grass banks, its corners round. */
function pond(grid: FineGrid, seed: number, banks: readonly boolean[], phase: number): void {
  const next = scatter(seed + 120);
  const [up, right, down, left] = banks; const round = 15; const far = 99;
  const water = new FineGrid(T, T);
  water.rect(0, 0, WATER.base, T, T);
  for (let wave = 0; wave < 5; wave++) water.rect((next(24) + phase * 3) % 26, 3 + next(27), wave % 2 ? WATER.light : WATER.dark, 4 + next(5));
  if (seed === 1 && !banks.some(Boolean)) {
    water.figure([{ shape: ellipse(15, 15, 6, 4), ramp: [0x3d6f49, 0x4d8656, 0x6fa25f, 0x84b368] }], WATER.dark);
    water.rect(13, 11, 0xf2a7a0, 4, 3); water.rect(14, 11, 0xfff0d0, 2);
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const across = Math.min(left ? x : far, right ? T - 1 - x : far); const along = Math.min(up ? y : far, down ? T - 1 - y : far);
    const depth = (across < round && along < round ? round - Math.hypot(round - across, round - along) : Math.min(across, along)) - tear(x + y) / 4;
    const north = up === true && y < 16;
    if (depth < 2) continue;
    grid.rect(x, y, depth < 4 ? EARTH.light : depth < (north ? 8 : 5) ? EARTH.base : depth < (north ? 10 : 7) ? WATER.foam : depth < 12 ? WATER.shore : water.at(x, y) ?? WATER.base);
  }
}
/** A row that was deleted: blank page, torn out of the grass, with the outline of the house that stood on it. */
function erased(grid: FineGrid, column: number): void {
  for (let x = 0; x < T; x++) {
    const along = column * T + x;
    const top = 2 + tear(along >> 1); const bottom = 2 + tear((along >> 1) + 3);
    grid.rect(x, top, EARTH.dark, 1, 2); grid.rect(x, top + 2, EARTH.base, 1, 2);
    grid.rect(x, top + 4, EARTH.torn); grid.rect(x, top + 5, EARTH.paper, 1, T - top - 5 - bottom);
    grid.rect(x, T - bottom, EARTH.torn);
  }
  const faint = 0xd8cdaa;
  const first = 5; const at = (column - first) * T;
  if (column >= first && column < first + 4) for (let x = 0; x < T; x++) {
    const global = at + x;
    if (global >= 8 && global < 120) grid.rect(x, Math.round(9 + Math.abs(global - 63.5) / 16), faint);
    if ([14, 113, 56, 71].includes(global)) grid.rect(x, 14, faint, 1, 12);
    if (global >= 56 && global <= 71) grid.rect(x, 14, faint);
  }
  if (column === 0) for (let x = 6; x < 24; x++) grid.rect(x, 15 + Math.round(Math.sin((x - 6) * Math.PI / 9) * 2), 0x8b8a78, 1, 2);
}
function flowers(grid: FineGrid, seed: number): void {
  const next = scatter(seed + 320);
  for (let flower = 0; flower < 4; flower++) {
    const [petal, heart] = PETALS[(seed + (flower >> 1)) % PETALS.length] ?? PETALS[0];
    const x = 4 + next(23); const y = 5 + next(21);
    grid.rect(x + 1, y + 3, GRASS.blade, 1, 4); grid.rect(x, y, petal, 3, 3); grid.rect(x + 1, y + 1, heart);
  }
}

/** The whole picture of one cell of the Margin, or of a village written in its letters. */
export function villageTile(stage: string, rows: readonly string[], line: number, col: number, legend: Legend, phase = 0): FineTile | undefined {
  const at = (dy: number, dx: number): string => tileAtCoordinates(rows, line + dy, col + dx, legend)?.sprite ?? '';
  const kind = at(0, 0);
  if (!['grass', 'road', 'tree', 'house-wall', 'water', ...Object.keys(TALL)].includes(kind)) return undefined;
  const { buildings, worn } = planOf(rows, legend);
  const seed = positionHash(line, col) % VARIANTS;
  const building = buildingAt(buildings, line, col);
  if (kind === 'house-wall' && !building) return undefined;
  const around = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const;
  const gone = kind === 'grass' ? erasedColumn(stage, line, col) : undefined;
  const trodden = (dy: number, dx: number): boolean => worn.has(`${line + dy}:${col + dx}`) && ['grass', 'well'].includes(at(dy, dx));
  // The road runs on past the picture's edge; a path reaches the door it was worn from.
  const width = (dy: number, dx: number): number => ['road', 'gate'].includes(at(dy, dx)) || dx !== 0 && at(dy, dx) === '' ? ROAD_HALF
    : trodden(dy, dx) || dy === -1 && worn.has(`${line}:${col}`) && buildings.some(house => house.line + house.height === line && house.col + house.door === col) ? PATH_HALF : 0;
  const sides = around.map(([dy, dx]) => width(dy, dx)) as unknown as Sides;
  const isRoad = kind === 'road' || kind === 'gate';
  const isPath = gone === undefined && trodden(0, 0);
  const banks = kind === 'water' ? around.map(([dy, dx]) => at(dy, dx) !== 'water') : [];
  const shaded = at(-1, 0) === 'house-wall' && kind !== 'house-wall';
  const bloom = gone === undefined && !isPath && villageDecoration(rows, legend, line, col);
  const part = building ? `${building.width}.${building.height}.${building.roof}.${line - building.line}.${col - building.col}` : '';
  const key = `village:${kind}:${seed}:${isRoad || isPath ? sides.join('.') : ''}:${banks.map(Number).join('')}:${Number(shaded)}${Number(bloom)}:${gone ?? ''}:${part}:${kind === 'water' ? phase : 0}`;
  return { key, animated: kind === 'water', art: () => {
    const grid = new FineGrid(T, T);
    grass(grid, seed);
    if (bloom) flowers(grid, seed);
    if (gone !== undefined) erased(grid, gone);
    if (isRoad) earthen(grid, seed, ROAD_HALF, sides, ROAD);
    else if (isPath) earthen(grid, seed, PATH_HALF, sides, TRODDEN);
    if (shaded) for (let x = 0; x < T; x++) for (let y = 0; y < 4; y++) if (y < 3 || x % 2) grid.rect(x, y, grid.at(x, y) === TRODDEN.base ? TRODDEN.dark : SHADE);
    if (kind === 'water') pond(grid, seed, banks, phase);
    if (kind === 'tree') grid.paste(tree(seed), 0, OVERHANG);
    if (building) grid.paste(house(building), (col - building.col) * T, (line - building.line) * T + OVERHANG);
    const tall = TALL[kind];
    if (tall) grid.paste(tall(), 0, OVERHANG);
    return grid.rects();
  } };
}
/** The half tile of a roof, a well or a post that stands over the row behind. */
export function villageTop(rows: readonly string[], line: number, col: number, legend: Legend, sprite: string): FineTile | undefined {
  const building = sprite === 'house-wall' ? buildingAt(planOf(rows, legend).buildings, line, col) : undefined;
  const source = building ? building.line === line ? (): FineGrid => house(building) : undefined : TALL[sprite];
  if (!source) return undefined;
  const left = building ? (col - building.col) * T : 0;
  const key = `village-top:${sprite}:${building ? `${building.width}.${building.height}.${building.roof}.${left}` : ''}`;
  return { key, animated: false, art: () => {
    const grid = new FineGrid(T, OVERHANG);
    grid.paste(source(), left, 0);
    return grid.rects();
  } };
}
