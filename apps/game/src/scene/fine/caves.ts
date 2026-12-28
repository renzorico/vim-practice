import { box, ellipse, part, type FineGrid, type Ramp } from './grid.js';
import { EARTH, INK, T, tear } from './ground.js';
import { BRASS, bricks, COPPER, IRON, layer, PAPER, specks, TIMBER, wall, WINE, type FloorArt, type ThingArt } from './kit.js';
import { rockTop } from './quarry.js';

type Next = (limit: number) => number;
type Paint = (grid: FineGrid, next: Next) => void;
const ROCK: Ramp = [0x252138, 0x2f2a46, 0x37314f, 0x433c5e];
const CLIFF: Ramp = [0x3d3658, 0x524a74, 0x6a6190, 0x9087b4];
const FLOOR = { base: 0x8580ab, tones: [0x7973a0, 0x938eb8, 0x6d6793], pebble: 0xa9a4ca } as const;
const DARK_CRYSTAL: Ramp = [0x4f5a86, 0x6d7aa8, 0x93a2c9, 0xc3d0ea];
const LIT_CRYSTAL: Ramp = [0x7a4fc0, 0xa678ee, 0xcfa8ff, 0xffffff];
const GLOW = 0xe7ceff;

const plain = (art: Paint, shaded = true): FloorArt => ({ shaded, draw: (grid, _, next) => art(grid, next) });
const cave: Paint = (grid, next) => {
  grid.rect(0, 0, FLOOR.base, T, T); specks(grid, FLOOR.tones, 26, 3, next);
  for (let stone = 0; stone < 2; stone++) { const x = 2 + next(26); const y = 3 + next(25); grid.rect(x, y, FLOOR.pebble, 3, 2); grid.rect(x, y + 2, FLOOR.tones[2], 3); }
};
const rock = wall({ rim: 0xb7afd8, top: rockTop(ROCK), face: (grid, from, next) => {
  grid.rect(0, from, CLIFF[1], T, T - from);
  for (let column = 0; column < 4; column++) {
    const x = column * 8; const drop = next(4);
    grid.rect(x, from, CLIFF[2], 6, 15 - drop); grid.rect(x, from, CLIFF[3], 2, 12 - drop); grid.rect(x + 7, from, CLIFF[0], 1, T - from); grid.rect(x + 1, from + 15 - drop, CLIFF[0], 5);
  }
} });
/** Cut stone, laid by somebody: the places worth finding are paved. */
const paving: Paint = (grid, next) => { bricks(grid, [0x7d77a6, 0x958fbd, 0xa39dca, 0xc2bde2], 0x6d6793, 16, 16, next); specks(grid, [0x9791bf, 0xb4aed8], 6, 2, next); };
/** A slab let into the floor, for whatever is carved or stands on it. */
const slab = (grid: FineGrid, next: Next): void => { cave(grid, next); grid.rect(1, 1, INK, 30, 30); grid.rect(2, 2, 0x3a3456, 28, 28); grid.rect(2, 2, 0x5a5280, 28); grid.rect(2, 29, 0x2a2542, 28); };
function glyph(grid: FineGrid, strokes: readonly string[], left: number, top: number, scale: number, ink: number, light: number, shadow: number): void {
  const each = (visit: (x: number, y: number) => void): void => strokes.forEach((row, y) => [...row].forEach((on, x) => { if (on === '1') visit(left + x * scale, top + y * scale); }));
  each((x, y) => grid.rect(x + 1, y + 1, shadow, scale, scale)); each((x, y) => { grid.rect(x, y, ink, scale, scale); grid.rect(x, y, light, scale); });
}
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  i: ['010', '000', '110', '010', '010', '010', '111'],
  n: ['000', '000', '110', '101', '101', '101', '101'],
  k: ['100', '100', '101', '110', '100', '110', '101'],
  w: ['00000', '00000', '10001', '10001', '10101', '10101', '01010'],
  e: ['000', '000', '010', '101', '111', '100', '011'],
  l: ['110', '010', '010', '010', '010', '010', '111'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  a: ['000', '000', '110', '001', '011', '101', '111'],
  p: ['000', '000', '110', '101', '110', '100', '100'],
  s: ['000', '000', '011', '100', '010', '001', '110'],
  y: ['000', '000', '101', '101', '011', '001', '110'],
};
/** The words are what the Gallery is about: letters as tall as their tile, bright on dark stone. */
const RUNES = Object.fromEntries(Object.entries(LETTERS).map(([letter, strokes]) => [`echo-rune-${letter}`, plain((grid, next) => {
  slab(grid, next); const scale = 4;
  glyph(grid, strokes, Math.round((T - (strokes[0]?.length ?? 3) * scale) / 2), 2, scale, 0xcfa8ff, 0xf3e6ff, 0x15111f);
})]));
const LEVERS: Readonly<Record<string, readonly string[]>> = {
  u: ['10001', '10001', '10001', '10001', '01110'], v: ['10001', '10001', '01010', '01010', '00100'], w: ['10001', '10001', '10101', '11011', '10001'],
  x: ['10001', '01010', '00100', '01010', '10001'], y: ['10001', '01010', '00100', '00100', '00100'], z: ['11111', '00010', '00100', '01000', '11111'],
};
const lever = (letter: string, on: boolean): FloorArt => plain((grid, next) => {
  slab(grid, next);
  glyph(grid, LEVERS[letter] ?? [], 9, 4, 3, on ? GLOW : 0x9d95c4, on ? 0xffffff : 0xc2bde2, 0x15111f);
  grid.rect(5, 24, INK, 22, 6); grid.rect(6, 25, IRON[2], 20, 4); grid.rect(6, 25, IRON[3], 20);
  for (let step = 0; step < 6; step++) { const x = on ? 16 + step : 14 - step; grid.rect(x - 1, 25 - step, INK, 4, 2); grid.rect(x, 25 - step, BRASS[2], 2, 2); }
  grid.rect(on ? 20 : 6, 18, INK, 5, 4); grid.rect(on ? 21 : 7, 19, on ? GLOW : WINE[2], 3, 2);
});
const lair: FloorArt = plain((grid, next) => {
  rockTop(ROCK)(grid, next);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const inside = (wide: number, high: number): boolean => y > 14 ? Math.abs(x - 15.5) < wide : Math.hypot((x - 15.5) / wide, (y - 14.5) / high) < 1;
    if (inside(9, 11)) grid.rect(x, y, y > 24 ? 0x0f0d18 : 0x08070e); else if (inside(10, 12)) grid.rect(x, y, INK); else if (inside(14, 14.4)) grid.rect(x, y, (x + y * 2) % 9 === 0 ? CLIFF[0] : x < 15 ? CLIFF[3] : CLIFF[2]);
  }
  // Horns over the door, in case the dark is not enough of a warning.
  for (let step = 0; step < 5; step++) { grid.rect(9 - step, 4 - Math.floor(step / 2) + 1, PAPER[2], 2, 2); grid.rect(21 + step, 4 - Math.floor(step / 2) + 1, PAPER[2], 2, 2); }
}, false);
const hoofprint = plain((grid, next) => { cave(grid, next); for (const [x, y] of [[5, 6], [18, 17]] as const) for (const half of [0, 5]) { grid.rect(x + half, y + 1, 0x3a3456, 4, 8); grid.rect(x + half + 1, y, 0x3a3456, 2); grid.rect(x + half, y + 9, FLOOR.pebble, 4); } });

/** The last page is a page: ruled, for the words that are still to be written. */
export const PAGE_RULE = 0xdfd9c0;
const page: Paint = grid => { grid.rect(0, 0, EARTH.paper, T, T); grid.rect(0, 30, PAGE_RULE, T); };
const margin: Paint = grid => {
  page(grid, () => 0);
  for (let x = 0; x < T; x++) { const depth = 6 + tear(x >> 1) * 2; grid.rect(x, 0, 0x2b2e36, 1, depth); grid.rect(x, depth, INK, 1, 2); grid.rect(x, depth + 2, 0xfffbec, 1, 2); grid.rect(x, depth + 4, EARTH.torn, 1); }
};
const door: Paint = grid => {
  grid.rect(0, 0, EARTH.paper, T, T);
  for (const [inset, color] of [[1, INK], [3, BRASS[2]], [5, INK], [6, 0xfffbec]] as const) grid.rect(inset, inset, color, T - inset * 2, T - inset * 2);
};
export const CAVE_FLOORS: Readonly<Record<string, FloorArt>> = {
  'cave-floor': plain(cave), 'cave-rock': rock, 'crystal-ledge': plain(paving), ...RUNES, ...Object.fromEntries(Object.keys(LEVERS).flatMap(letter => [[`rune-lever-${letter}`, lever(letter, false)], [`rune-lever-${letter}-lit`, lever(letter, true)]])),
  'minotaur-lair': lair, hoofprint,
  'page-ink': plain(page, false), 'page-paper': plain(page, false), 'page-blank': plain(page, false), 'page-void': plain(page, false), 'page-margin': plain(margin, false), 'page-door': plain(door, false),
};
function crystal(grid: FineGrid, bright: boolean): void {
  const tones = bright ? LIT_CRYSTAL : DARK_CRYSTAL;
  // Three points of one crystal: each a hexagon seen from its side, lit from the left.
  for (const [x, top, half] of [[7, 26, 4], [25, 24, 4], [16, 9, 6]] as const) for (let y = top; y < 46; y++) {
    const reach = Math.min(half, Math.floor((y - top) * 0.8)); const foot = y > 42 ? y - 42 : 0; const wide = Math.max(0, reach - foot);
    grid.rect(x - wide - 1, y, INK, wide * 2 + 3); grid.rect(x - wide, y, tones[2], wide + 1); grid.rect(x + 1, y, tones[1], wide); grid.rect(x - wide, y, tones[3], Math.max(1, wide >> 1)); if (wide > 2) grid.rect(x + wide - 1, y, tones[0], 2);
  }
  grid.rect(3, 45, bright ? 0x7a4fc0 : ROCK[0], 26);
  if (bright) for (const [x, y] of [[4, 14], [27, 11], [23, 4]] as const) { grid.rect(x, y - 1, 0xffffff, 1, 3); grid.rect(x - 1, y, 0xffffff, 3); }
}
export const CAVE_THINGS: Readonly<Record<string, ThingArt>> = {
  'crystal-dark': { draw: grid => crystal(grid, false) }, 'crystal-lit': { draw: grid => crystal(grid, true) },
  'lamp-oil': { draw: grid => { grid.figure([layer(ellipse(15.5, 36, 9.6, 9), COPPER), layer(box(12, 22, 19, 29), COPPER), layer(box(10, 20, 21, 22), BRASS), layer(part(ellipse(24, 30, 5, 6), (x, y) => Math.hypot((x - 24) / 3, (y - 30) / 4) > 1), COPPER)], INK); grid.rect(13, 32, BRASS[3], 5, 7); grid.rect(14, 31, BRASS[3], 3); grid.rect(14, 33, 0xfff6de, 2, 3); } },
  'mark-flag': { draw: grid => { grid.figure([layer(box(8, 14, 10, 46), TIMBER), layer(part(box(11, 15, 28, 29), (x, y) => x - 11 < 17 - Math.abs(y - 22) * 1.1 + 0.2), BRASS)], INK); } },
  'page-corner': { draw: grid => { for (let y = 0; y < 14; y++) { grid.rect(18 + y, 18 + y, INK, 1); grid.rect(18, 18 + y, PAPER[y < 2 ? 3 : 1], y); grid.rect(18 + y, 18 + y, INK); } } },
  'page-smear': { draw: grid => { for (const [x, y, wide] of [[8, 33, 14], [4, 35, 24], [2, 37, 28], [5, 39, 25], [10, 41, 13]] as const) grid.rect(x, y, 0x8d8c86, wide, 2); for (const [x, y, wide] of [[12, 35, 9], [8, 37, 7], [18, 38, 8]] as const) grid.rect(x, y, 0x65666a, wide); } },
  'unwrite-edge': { draw: grid => { for (let x = 0; x < T; x++) { const top = 24 + tear(x) * 2; grid.rect(x, top, 0xf6efd4, 1, 2); grid.rect(x, top + 2, 0x7b7490, 1, 2); grid.rect(x, top + 4, 0x3d435b, 1, 48 - top); } } },
  'wet-sheen': { draw: grid => { for (let y = 16; y < 48; y++) for (let x = 0; x < T; x++) if ((x + y) % 16 < 2) grid.rect(x, y, 0x9fb4c4); } },
  'wet-edge': { draw: grid => { grid.rect(0, 16, 0xdfeaf0, T, 2); grid.rect(0, 18, 0x68a5bb, T, 2); } },
};
