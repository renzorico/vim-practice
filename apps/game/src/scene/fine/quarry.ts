import { box, ellipse, part, type FineGrid, type Ramp } from './grid.js';
import { INK, T, tear } from './ground.js';
import { bits, BLACK, boards, bricks, CANVAS, GREY_STONE, IRON, ladder, layer, PALE_STONE, pool, sides, specks, TIMBER, wall, WINE, BRASS, type FloorArt, type ThingArt } from './kit.js';

type Next = (limit: number) => number;
const ROCK: Ramp = [0x33271d, 0x423226, 0x4c3a2c, 0x5a4635];
const CLIFF: Ramp = [0x6b4a30, 0x86603e, 0xa57a4e, 0xcc9f69];
const DIRT = { base: 0xb48b58, tones: [0xa87f4e, 0xc09764, 0x9d7446], pebble: 0xd3ae7a, edge: 0x8a6239 } as const;
const GRAVEL = { base: 0xcfae7c, tones: [0xbd9a68, 0xe2c593, 0xad8a5b] } as const;
const DROP = [0x4a3a36, 0x352b30, 0x25212b, 0x1b1a25] as const;

/** The quiet top of solid rock: a few broad stones, close in tone. */
export function rockTop(tones: Ramp): (grid: FineGrid, next: Next) => void {
  return (grid, next) => {
    grid.rect(0, 0, tones[1], T, T);
    for (const [x, y, wide, high] of [[1, 2, 17, 12], [20, 0, 11, 10], [0, 17, 10, 13], [12, 16, 18, 14]] as const) {
      const base = next(3) ? tones[1] : tones[2];
      grid.rect(x + 1, y, base, wide - 2, high); grid.rect(x, y + 1, base, wide, high - 2);
      grid.rect(x + 1, y, tones[2 + next(2)] ?? tones[2], wide - 3); grid.rect(x + 1, y + high - 1, tones[0], wide - 2); grid.rect(x + wide - 1, y + 1, tones[0], 1, high - 2);
    }
  };
}
const bedrock = wall({ rim: 0xd9ae74, top: rockTop(ROCK), face: (grid, from, next) => {
  // Beds of stone, one on the other.
  let y = from;
  for (const [high, tone] of [[6, 2], [4, 1], [7, 2], [3, 0]] as const) {
    grid.rect(0, y, CLIFF[tone], T, high); if (tone) grid.rect(0, y, CLIFF[tone + 1] ?? CLIFF[3], T);
    grid.rect(next(28), y + 1, CLIFF[Math.max(0, tone - 1)] ?? CLIFF[0], 2, high - 1); grid.rect(next(22), y + high - 2, CLIFF[tone + 1] ?? CLIFF[3], 4 + next(5));
    y += high;
  }
} });
export function dirt(grid: FineGrid, next: Next): void {
  grid.rect(0, 0, DIRT.base, T, T); specks(grid, DIRT.tones, 26, 2, next);
  for (let stone = 0; stone < 2; stone++) { const x = 2 + next(26); const y = 3 + next(25); grid.rect(x, y, DIRT.pebble, 3, 2); grid.rect(x, y + 2, DIRT.edge, 3); }
}
const isGravel = (sprite: string): boolean => sprite === 'gravel' || sprite === 'rubble' || sprite === '';
/** A cart road: two ruts in broken stone. */
const gravel: FloorArt = { joins: cell => bits(sides(cell, sprite => !isGravel(sprite) && sprite !== 'bedrock')), draw: (grid, cell, next) => {
  const end = sides(cell, sprite => !isGravel(sprite) && sprite !== 'bedrock');
  dirt(grid, next);
  const left = end.left ? 3 : 0; const right = end.right ? T - 3 : T;
  grid.rect(left, 3, GRAVEL.base, right - left, 26);
  for (let stone = 0; stone < 30; stone++) { const x = left + next(right - left - 3); const y = 4 + next(23); const tone = GRAVEL.tones[stone % 3] ?? GRAVEL.base; grid.rect(x, y, tone, 2 + next(2), 2); grid.rect(x, y + 2, GRAVEL.tones[2], 2); }
  for (const y of [9, 21]) { grid.rect(left, y, GRAVEL.tones[2], right - left, 2); grid.rect(left, y + 2, GRAVEL.tones[1], right - left); }
  for (let x = left; x < right; x++) { grid.rect(x, 2, DIRT.edge, 1, 1 + tear(x) % 2); grid.rect(x, 28, DIRT.edge, 1, 1 + tear(x + 3) % 2); }
} };
/** A path cut in the pale rock, over the drop. */
const ledge: FloorArt = { joins: cell => [cell.near(1, 0) === 'chasm', cell.near(-1, 0) === 'chasm'], draw: (grid, cell, next) => {
  bricks(grid, [0x93866c, 0xb9ab8c, 0xc9bb9a, 0xdfd3b4], 0xa99b7c, 32, 16, next);
  specks(grid, [0xb3a586, 0xe4d9bd], 12, 3, next);
  if (cell.near(1, 0) === 'chasm') { grid.rect(0, 23, 0xefe4c8, T, 2); grid.rect(0, 25, 0x8d7c60, T, 4); grid.rect(0, 29, 0x5b4c3c, T, 3); for (let x = 3; x < T; x += 9) grid.rect(x, 25, 0x6b5b46, 1, 5); }
  if (cell.near(-1, 0) === 'chasm') { grid.rect(0, 0, INK, T); grid.rect(0, 1, 0xefe4c8, T, 2); }
} };
const depth = ({ near }: { near: (down: number, right: number) => string }): number => [1, 2, 3].find(up => near(-up, 0) !== 'chasm') ?? 4;
const chasm: FloorArt = { shaded: false, joins: cell => [depth(cell), cell.near(0, -1) !== 'chasm', cell.near(0, 1) !== 'chasm', cell.near(1, 0) !== 'chasm'], draw: (grid, cell, next) => {
  const down = depth(cell); const tone = DROP[Math.min(3, down)] ?? DROP[3]; const above = DROP[Math.min(3, down - 1)] ?? DROP[0];
  grid.rect(0, 0, tone, T, T);
  // The far wall sinks into the dark in steps of rock.
  for (let x = 0; x < T; x++) { const reach = (down === 1 ? 20 : 8) + tear(x) * 2; grid.rect(x, 0, above, 1, reach); }
  if (down === 1) { grid.rect(0, 0, CLIFF[0], T, 7); for (let x = 0; x < T; x++) grid.rect(x, 7, CLIFF[0], 1, tear(x + 2)); grid.rect(0, 0, INK, T, 2); }
  for (let crack = 0; crack < 2; crack++) grid.rect(next(28), 4 + next(20), DROP[Math.min(3, down + 1)] ?? DROP[3], 1, 5 + next(5));
  if (cell.near(0, -1) !== 'chasm') for (let y = 0; y < T; y++) grid.rect(0, y, CLIFF[0], 2 + tear(y));
  if (cell.near(0, 1) !== 'chasm') for (let y = 0; y < T; y++) { const reach = 2 + tear(y + 4); grid.rect(T - reach, y, CLIFF[0], reach); }
  if (cell.near(1, 0) !== 'chasm') grid.rect(0, T - 1, INK, T);
} };
const plank: FloorArt = { joins: cell => [cell.near(0, -1) === 'plank', cell.near(0, 1) === 'plank'], draw: (grid, cell, next) => {
  // Loose boards stood side by side in a frame: what the Mason has to wall you in with.
  grid.rect(0, 0, 0x3a271b, T, T);
  for (let board = 0; board < 4; board++) {
    const x = board * 8; const drop = next(3);
    grid.rect(x, 1 + drop, TIMBER[board % 2 ? 2 : 3], 7, 29 - drop); grid.rect(x, 1 + drop, 0xd9a873, 7); grid.rect(x + 6, 2 + drop, TIMBER[1], 1, 28 - drop);
    grid.rect(x + 2 + next(3), 9 + next(12), TIMBER[1], 1, 5);
  }
  for (const y of [5, 23]) { grid.rect(0, y, TIMBER[0], T, 4); grid.rect(0, y, 0xc08c57, T, 2); for (let x = 3; x < T; x += 8) grid.rect(x, y + 1, INK); }
  if (cell.near(0, -1) !== 'plank') grid.rect(0, 0, INK, 1, T);
  if (cell.near(0, 1) !== 'plank') grid.rect(T - 1, 0, INK, 1, T);
} };
const mortar: FloorArt = { shaded: false, draw: (grid, _, next) => bricks(grid, [0x4d5670, 0x5b6682, 0x66728e, 0x7b88a3], 0x434b63, 32, 16, next) };
const scaffold: FloorArt = { draw: (grid, _, next) => { boards(grid, [0x6b4730, 0x9a6d46, 0xb58456, 0xd9a873], 0x573822, 10, next, 1, 31); grid.rect(0, 0, INK, T); grid.rect(0, 30, INK, T, 2); } };
export function flagstones(grid: FineGrid, next: Next): void { bricks(grid, [0xa89a7c, 0xc3b698, 0xd0c4a6, 0xe2d8bd], 0xb0a284, 32, 16, next); specks(grid, [0xc0b293, 0xddd2b5], 8, 2, next); }
const stairs: FloorArt = { shaded: false, draw: grid => {
  grid.rect(0, 0, INK, T, T);
  for (let step = 0; step < 4; step++) { const y = step * 8; const tone = 0.7 + step * 0.1; grid.rect(2, y, PALE_STONE[2], 28, 5); grid.rect(2, y, PALE_STONE[3], 28, 2); grid.rect(2, y + 5, PALE_STONE[0], 28, 2); grid.shade(2, y, tone, 28, 7); }
} };
const TOWER: Ramp = [0x4d5872, 0x65728c, 0x7986a0, 0xa1adc0];
const tower = wall({ rim: 0xe6e3d6, top: (grid, next) => { bricks(grid, [0x3a4259, 0x424b64, 0x48526c, 0x525d78], 0x373f55, 16, 16, next); },
  face: (grid, from, next) => bricks(grid, TOWER, 0x515d78, 16, 8, next, from) });

export const QUARRY_FLOORS: Readonly<Record<string, FloorArt>> = {
  dirt: { draw: (grid, _, next) => dirt(grid, next) }, bedrock, ladder: ladder(rockTop(ROCK)), gravel, ledge, chasm, plank, mortar, scaffold, stairs,
  'stone-floor': { draw: (grid, _, next) => flagstones(grid, next) }, 'tower-wall': tower,
  river: pool({ base: 0x357187, dark: 0x2b6078, light: 0x62a3b2, foam: 0xc6e2dc, shore: 0x4a8a9c }),
};
const eyes = (grid: FineGrid, left: number, right: number, y: number, high: number): void => { for (const x of [left, right]) { grid.rect(x, y, 0xf6f3ea, 4, high); grid.rect(x + 1, y + 1, 0x12131c, 2, high - 2); } };
function dot(grid: FineGrid, frame: number): void {
  grid.figure([layer(ellipse(15.5, 38 + frame, 8, 7.4 - frame), BLACK), layer(ellipse(20, 29.5 + frame, 2, 2.4), BLACK)], INK);
  eyes(grid, 10, 17, 35 + frame, 5);
}
/** Spilt ink that looks back. */
function blot(grid: FineGrid, frame: number): void {
  grid.figure([layer(ellipse(15.5, 34 + frame, 11, 11 - frame), BLACK), layer(ellipse(6, 42, 5, 3.4), BLACK), layer(ellipse(25.5, 42, 5, 3.4), BLACK), layer(ellipse(16, 43, 6, 3), BLACK),
    layer(ellipse(9, 24 + frame, 2, 3), BLACK), layer(ellipse(23, 25 + frame, 1.8, 2.4), BLACK)], 0x07080e);
  eyes(grid, 9, 18, 30 + frame, 6);
}
function arch(grid: FineGrid, bars: boolean): void {
  grid.figure([layer(part(box(1, 6, 30, 46), (x, y) => !(x > 7 && x < 24 && (y > 20 || ((x - 15.5) / 8.5) ** 2 + ((y - 20) / 8) ** 2 < 1))), GREY_STONE)], INK);
  for (let y = 12; y < 46; y++) for (let x = 8; x < 24; x++) if (y > 20 || ((x - 15.5) / 8.5) ** 2 + ((y - 20) / 8) ** 2 < 1) grid.rect(x, y, bars && (x % 5 === 0 || y % 11 === 0) ? IRON[3] : 0x171823);
  for (const y of [16, 25, 34]) { grid.rect(2, y, GREY_STONE[0], 6); grid.rect(24, y, GREY_STONE[0], 6); }
}
export function lantern(grid: FineGrid, bright: boolean): void {
  grid.figure([layer(box(14, 29, 17, 43), IRON), layer(box(9, 42, 22, 45), IRON), layer(box(7, 9, 24, 29), IRON), layer(part(ellipse(15.5, 9, 10, 7), (_, y) => y < 9), IRON), layer(ellipse(15.5, 2, 1.8, 1.8), BRASS)], INK);
  grid.rect(10, 11, bright ? 0xf7b733 : 0x2f3950, 12, 15);
  if (bright) { grid.rect(12, 13, 0xffe08a, 8, 11); grid.rect(14, 15, 0xfffbe6, 4, 7); } else { grid.rect(11, 12, 0x4a587a, 3, 6); grid.rect(14, 20, 0x1f2536, 4, 6); }
  grid.rect(15, 11, IRON[1], 1, 15);
}
export const QUARRY_THINGS: Readonly<Record<string, ThingArt>> = {
  dot: { frames: 2, draw: dot }, blot: { frames: 2, draw: blot },
  'dot-cage': { draw: grid => {
    dot(grid, 0);
    grid.figure([layer(box(4, 20, 27, 22), IRON), layer(box(4, 44, 27, 46), IRON), layer(ellipse(15.5, 18, 2.5, 2.5), IRON), ...[4, 10, 20, 26].map(x => layer(box(x, 22, x + 1, 44), IRON))], INK);
  } },
  lamp: { draw: grid => lantern(grid, false) }, 'lamp-lit': { draw: grid => lantern(grid, true) },
  pillar: { draw: grid => {
    grid.figure([layer(box(8, 10, 23, 41), PALE_STONE), layer(box(4, 40, 27, 45), PALE_STONE), layer(box(4, 3, 27, 9), PALE_STONE), layer(box(6, 9, 25, 11), PALE_STONE)], INK);
    for (const x of [11, 15, 19]) { grid.rect(x, 13, PALE_STONE[0], 1, 26); grid.rect(x + 1, 13, PALE_STONE[3], 1, 26); }
  } },
  tent: { draw: grid => {
    grid.figure([layer(box(15, 6, 16, 14), TIMBER), layer(part(box(0, 9, 31, 45, 0.41), (x, y) => Math.abs(x - 15.5) < 2 + (y - 9) * 0.41), CANVAS)], INK);
    for (let y = 24; y < 45; y++) { const half = Math.floor((y - 22) * 0.24); grid.rect(15 - half, y, 0x2b2028, half * 2 + 2); }
    for (let y = 18; y < 23; y++) for (let x = 1; x < 31; x++) if (grid.at(x, y) !== undefined && grid.at(x, y) !== INK) grid.rect(x, y, x < 16 ? WINE[3] : WINE[2]);
  } },
  rubble: { draw: grid => grid.figure([layer(ellipse(16, 27, 8, 7), GREY_STONE), layer(ellipse(9, 37, 8.4, 7.4), GREY_STONE), layer(ellipse(23, 38.5, 7.6, 6.4), GREY_STONE), layer(ellipse(17, 42, 4, 3), GREY_STONE)], INK) },
  rock: { draw: grid => grid.figure([layer(ellipse(16, 27, 8, 7), GREY_STONE), layer(ellipse(9, 37, 8.4, 7.4), GREY_STONE), layer(ellipse(23, 38.5, 7.6, 6.4), GREY_STONE), layer(ellipse(17, 42, 4, 3), GREY_STONE)], INK) },
  /** A letter no place has a picture for. */
  unknown: { draw: grid => { for (const [x, y, wide] of [[9, 26, 14], [6, 29, 20], [4, 32, 25], [7, 35, 20], [11, 38, 11]] as const) grid.rect(x, y, 0x454a61, wide, 3); grid.rect(11, 30, 0x6d748c, 6, 2); grid.rect(18, 34, 0x282b3b, 7, 2); } },
  crack: { draw: grid => {
    grid.figure([layer(part(box(1, 12, 30, 46), (x, y) => y > 14 + tear(x) || (x > 4 && x < 27)), CLIFF)], INK);
    for (let y = 13; y < 46; y++) { const x = 14 + Math.round(Math.sin(y / 3) * 2.4); grid.rect(x, y, 0x1b1520, 3); grid.rect(x + 3, y, CLIFF[3]); }
    for (const [x, y, wide] of [[6, 22, 8], [18, 30, 7], [8, 38, 5]] as const) grid.rect(x, y, 0x1b1520, wide);
  } },
  'quarry-gate': { draw: grid => arch(grid, false) },
  gate: { draw: grid => {
    grid.figure([layer(box(1, 12, 4, 46), TIMBER), layer(box(27, 12, 30, 46), TIMBER), layer(box(0, 9, 31, 13), TIMBER), ...[8, 13, 18, 23].map(x => layer(box(x, 13, x + 1, 45), IRON)), layer(box(5, 22, 26, 23), IRON), layer(box(5, 36, 26, 37), IRON)], INK);
  } },
};
