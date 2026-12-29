import type { FineGrid, Ramp } from './grid.js';
import { COPPER, GREY_STONE, IRON, PAPER, TIMBER, WINE } from './kit.js';
import * as kit from './vignetteKit.js';
import { VIGNETTE } from './vignetteKit.js';

/** The pictures of the first four worlds: The Margin, the Lowlands, the Quarry and the Wordwood. */
export type Scene = (grid: FineGrid) => void;
const { width: W, height: H } = VIGNETTE;
const GRASS: Ramp = [0x4f6f38, 0x6f8c4c, 0x86a35c, 0xa4c077];
const NIGHT_GRASS: Ramp = [0x1b2f3c, 0x27424b, 0x315456, 0x4a7568];
const DIRT: Ramp = [0x6a4c30, 0x8a6840, 0xb08a5c, 0xcba673];
const ROCK: Ramp = [0x4a4238, 0x6f6455, 0x958875, 0xb8ab95];
const DEEP_ROCK: Ramp = [0x211d2b, 0x322c3c, 0x443c4c, 0x5f5563];
const LEAVES: Ramp = [0x2c4a32, 0x3e6640, 0x568550, 0x7eac62];
const NIGHT_LEAVES: Ramp = [0x14263a, 0x1d3748, 0x294d56, 0x3f6d68];
const ROOF: Ramp = [0x5a2a2a, 0x7c3a36, 0x9c4c42, 0xbd6a54];
const WALLS: Ramp = [0x9b8a6a, 0xc4b48f, 0xe4d8b6, 0xf8f0d6];
const DUSK = [0x3d3a63, 0x64507a, 0x9a6680, 0xd58a78, 0xf4b983] as const;
const DAY = [0x5f9fc4, 0x84b9d0, 0xaed3d6, 0xdfe8cf] as const;
const NIGHT = [0x0f1230, 0x171d44, 0x24305c, 0x3a4a78] as const;
const SEA = 0x35718a;

function cottage(grid: FineGrid, left: number, foot: number, lit: boolean): void {
  kit.block(grid, left, foot - 46, 92, 46, WALLS);
  for (const x of [left + 2, left + 30, left + 60, left + 86]) grid.rect(x, foot - 45, TIMBER[1], 4, 44);
  kit.block(grid, left + 62, foot - 92, 14, 26, GREY_STONE);
  kit.block(grid, left - 10, foot - 78, 112, 34, ROOF, 0.5);
  for (let y = foot - 72; y < foot - 46; y += 7) grid.rect(left + 8, y, ROOF[0], 76);
  kit.block(grid, left + 38, foot - 32, 18, 32, TIMBER); grid.rect(left + 51, foot - 17, 0xfabd2f, 2, 2);
  for (const x of [left + 11, left + 68]) { kit.block(grid, x, foot - 34, 14, 15, TIMBER); grid.rect(x + 2, foot - 32, lit ? 0xffd45e : 0x394058, 10, 11); grid.rect(x + 6, foot - 32, TIMBER[0], 2, 11); }
}
function tower(grid: FineGrid, x: number, foot: number, high: number, lit: boolean): void {
  const wide = Math.round(high * 0.2);
  kit.block(grid, x - wide / 2, foot - high, wide, high, WALLS, 0.02);
  for (let y = foot - high + 12; y < foot - 8; y += Math.round(high / 4)) { grid.rect(x - wide / 2 + 1, y, 0xa84a40, wide - 1, Math.round(high / 9)); grid.rect(x + 2, y, 0x823832, wide / 2 - 2, Math.round(high / 9)); }
  kit.block(grid, x - wide / 2 - 4, foot - high - 4, wide + 8, 4, IRON);
  kit.block(grid, x - wide / 2 + 2, foot - high - 18, wide - 4, 14, IRON); grid.rect(x - wide / 2 + 5, foot - high - 15, lit ? 0xffe48c : 0x20243a, wide - 10, 9);
  kit.block(grid, x - wide / 2, foot - high - 26, wide, 8, ROOF, 0.8);
}
function beam(grid: FineGrid, x: number, y: number, length: number, direction: 1 | -1): void {
  for (let step = 0; step < length; step++) { const half = 2 + Math.round(step * 0.13); grid.shade(x + step * direction, y - half, 1 + 0.75 * (1 - step / length), 1, half * 2); }
}
function water(grid: FineGrid, top: number, left = 0, right: number = W, base = SEA, shine = 0x8fc0c8): void {
  grid.rect(left, top, base, right - left, H - top);
  for (let y = top + 2, row = 0; y < H; y += 5, row++) for (let x = left + (row * 37) % 29; x < right - 8; x += 31 + (row * 7) % 13) grid.rect(x, y, row % 3 ? shine : 0xdff0ea, Math.min(6 + row, right - x));
}
function boulders(grid: FineGrid, at: readonly (readonly [number, number, number])[], ramp: Ramp = ROCK): void {
  for (const [x, foot, size] of at) { kit.lump(grid, x, foot - size * 0.62, size, size * 0.8, ramp, true); grid.rect(Math.round(x - size * 0.4), Math.round(foot - size * 0.7), ramp[0], Math.round(size * 0.5), 2); grid.rect(Math.round(x), Math.round(foot - size * 0.4), ramp[0], Math.round(size * 0.4), 2); }
}
/** Letters that come loose where the page is being wiped. */
function loose(grid: FineGrid, places: readonly (readonly [string, number, number])[], color: number): void {
  for (const [char, x, y] of places) kit.letter(grid, char, x, y, 2, color);
}
/** An ink pot, as tall as a cup. */
function inkpot(grid: FineGrid, x: number, foot: number): void {
  kit.block(grid, x - 10, foot - 14, 20, 14, IRON); kit.block(grid, x - 6, foot - 19, 12, 5, IRON); grid.rect(x - 4, foot - 18, 0x0d0f18, 9, 2);
}

export const LAND: Readonly<Record<string, Scene>> = {
  margin: grid => {
    kit.sky(grid, DUSK, 112); kit.disc(grid, 330, 92, 24, 0xffd9a0); kit.hills(grid, 96, 8, 48, 0x6b4f72, 0x8c668a); kit.hills(grid, 112, 4, 70, 0x4c5a56, 0x66786a, 18);
    kit.ground(grid, 116, GRASS); grid.rect(0, 132, DIRT[2], W, 18); grid.rect(0, 132, DIRT[1], W, 2); grid.rect(0, 149, DIRT[3], W, 2);
    cottage(grid, 176, 128, true);
    kit.wiped(grid, 0, 74); loose(grid, [['B', 84, 40], ['D', 98, 84], ['R', 80, 116], ['E', 112, 58]], 0x2a2438);
    kit.blot(grid, 98, 148, 0.9);
    kit.tilde(grid, 168, { right: true, step: 1, foot: 146 });
    kit.person(grid, 'mira', 306, { mood: 'worried', foot: 144 }); kit.person(grid, 'pell', 358, { mood: 'worried', foot: 142 }); kit.person(grid, 'elder', 424, { size: 2.2, foot: 148 });
  },
  lowlands: grid => {
    kit.sky(grid, DAY, 104); kit.disc(grid, 92, 30, 13, 0xfff3c4);
    for (const [x, y, wide] of [[30, 48, 50], [190, 24, 64], [300, 50, 40]] as const) { grid.rect(x, y, 0xf4f3e4, wide, 5); grid.rect(x + 8, y - 5, 0xfffdf2, wide - 20, 5); grid.rect(x + 4, y + 5, 0xc9dcd8, wide - 10, 2); }
    water(grid, 98); tower(grid, 418, 108, 72, false);
    kit.lump(grid, 418, 112, 50, 12, ROCK, true);
    kit.ground(grid, 122, GRASS, 0, 262);
    grid.rect(262, 122, GRASS[0], 3, H);
    for (const x of [288, 322, 356]) { kit.lump(grid, x, 135, 13, 6, GREY_STONE); }
    for (const [x, y] of [[18, 132], [70, 150], [128, 128], [212, 150], [238, 134]] as const) { grid.rect(x, y, 0xe58a6b, 3, 3); grid.rect(x + 1, y + 1, 0xffdf7a); grid.rect(x + 1, y + 3, GRASS[0], 1, 4); }
    kit.person(grid, 'wren', 96, { size: 2.1, foot: 150 }); kit.person(grid, 'gull', 176, { size: 2.1, foot: 148, mood: 'glad' });
  },
  lighthouse: grid => {
    kit.sky(grid, NIGHT); kit.stars(grid, 60, 100); kit.disc(grid, 396, 34, 15, 0xeaf0dc); kit.disc(grid, 390, 30, 13, NIGHT[1]);
    water(grid, 108, 0, W, 0x1c3454, 0x486a92); grid.rect(380, 112, 0xaec4cc, 34, 2); grid.rect(388, 122, 0xaec4cc, 20, 2);
    // The lamp room, cut open: its floor, its glass and the great lamp that has gone out.
    kit.masonry(grid, [0x2b2f44, 0x3b415b, 0x474f6c, 0x5a6484], 26, 12, 140);
    for (const x of [24, 118, 356, 450]) kit.block(grid, x, 14, 8, 126, IRON);
    grid.rect(0, 6, IRON[1], W, 10); grid.rect(0, 16, IRON[0], W, 2); grid.rect(0, 100, IRON[2], W, 4); grid.rect(0, 104, IRON[0], W, 2);
    kit.block(grid, 206, 116, 60, 24, IRON); kit.block(grid, 196, 40, 80, 76, COPPER); kit.block(grid, 204, 48, 64, 60, [0x1a2136, 0x27314c, 0x35425f, 0x53668a]);
    for (let y = 54; y < 106; y += 9) grid.rect(206, y, 0x1a2136, 60, 2); grid.rect(214, 54, 0x7f95b8, 3, 40); kit.block(grid, 214, 26, 44, 14, COPPER);
    kit.person(grid, 'lamplighter', 322, { size: 2.2, mood: 'worried' }); grid.rect(306, 100, 0x9fd0ea, 2, 5); grid.rect(304, 112, 0x9fd0ea, 2, 4);
    for (const x of [56, 88]) kit.block(grid, x, 78, 5, 66, TIMBER); for (let y = 84; y < 140; y += 11) kit.block(grid, 60, y, 29, 4, TIMBER);
    kit.light(grid, [[74, 104, 110], [330, 90, 130]], 0.72, 1.12);
  },
  log: grid => {
    kit.masonry(grid, [0x222844, 0x2e3656, 0x384268, 0x46527c], 34, 16); kit.block(grid, 24, 16, 84, 78, IRON); kit.sky(windowed(grid, 30, 22, 74, 68), NIGHT); beam(grid, 32, 48, 74, 1);
    kit.ground(grid, 120, TIMBER); kit.person(grid, 'lamplighter', 402, { size: 2.8, foot: 154 });
    grid.rect(0, 120, TIMBER[3], W, 3); grid.rect(0, 123, TIMBER[2], W, 37); for (const y of [136, 150]) grid.rect(0, y, TIMBER[0], W);
    kit.book(grid, 230, 42, 190, 94, [2, 5]); inkpot(grid, 346, 150); kit.quill(grid, 338, 134, 0.9); kit.lamp(grid, 86, 122);
    kit.light(grid, [[86, 128, 250], [240, 90, 160]], 0.5, 1.2);
  },
  'quarry-road': grid => {
    kit.sky(grid, [0x8fa7a8, 0xbfc0a8, 0xe6d3a6, 0xf4dfb0], 124);
    kit.masonry(grid, [0x7f6f58, 0xa39274, 0xb9a786, 0xd0c09e], 48, 16, 58, 124, 0, 150); kit.masonry(grid, [0x7f6f58, 0xa39274, 0xb9a786, 0xd0c09e], 48, 16, 74, 124, 330);
    kit.block(grid, 392, 14, 8, 62, TIMBER); kit.block(grid, 340, 14, 82, 7, TIMBER); kit.rope(grid, 350, 20, 350, 48); kit.block(grid, 336, 48, 28, 16, GREY_STONE);
    kit.ground(grid, 122, DIRT);
    boulders(grid, [[212, 124, 26], [282, 126, 30], [246, 96, 24]]); boulders(grid, [[196, 146, 20], [240, 150, 32], [302, 148, 22]]);
    kit.person(grid, 'ash', 372, { mood: 'worried', foot: 146 }); kit.person(grid, 'kit', 430, { mood: 'glad', foot: 148 });
    kit.blot(grid, 118, 148, 1.3); kit.blot(grid, 52, 146, 0.9);
  },
  cut: grid => {
    kit.masonry(grid, DEEP_ROCK, 40, 18); kit.ground(grid, 146, DEEP_ROCK);
    kit.masonry(grid, ROCK, 40, 14, 62, H, 0, 142); grid.rect(0, 60, ROCK[3], 144, 4); grid.rect(142, 62, ROCK[0], 3, H);
    kit.block(grid, 118, 8, 7, 52, TIMBER); kit.block(grid, 118, 8, 172, 7, TIMBER); kit.rope(grid, 270, 14, 270, 50);
    kit.disc(grid, 270, 88, 33, 0x5b4a3c); kit.dot(grid, 270, 118, 1.7);
    kit.block(grid, 236, 48, 68, 7, IRON); kit.block(grid, 236, 118, 68, 7, IRON); for (let x = 238; x < 304; x += 12) kit.block(grid, x, 54, 3, 64, IRON);
    kit.blot(grid, 196, 150, 1); kit.blot(grid, 344, 152, 1.2); kit.blot(grid, 406, 148, 0.9); kit.blot(grid, 450, 154, 1.1);
    kit.tilde(grid, 82, { right: true, foot: 61, size: 1.4 }); kit.lamp(grid, 30, 38);
    kit.light(grid, [[30, 48, 150], [270, 90, 130]], 0.46, 1.2);
  },
  shaft: grid => {
    kit.masonry(grid, DEEP_ROCK, 44, 20);
    // The shaft from the side: three floors, two of them already broken through.
    grid.rect(120, 0, 0x14111c, 240, H);
    for (const [top, from, to] of [[42, 176, 232], [88, 250, 312], [140, 0, 0]] as const) for (let x = 120; x < 360; x += 24) if (x + 20 < from || x > to) kit.block(grid, x, top, 23, 11, ROCK);
    for (const [x, y, size] of [[196, 66, 6], [214, 58, 4], [268, 112, 7], [292, 122, 5], [280, 104, 3]] as const) kit.lump(grid, x, y, size, size * 0.8, ROCK);
    kit.tilde(grid, 146, { foot: 41, size: 1.1, right: true }); kit.dot(grid, 330, 87, 0.8);
    kit.rope(grid, 206, 0, 206, 84);
    kit.lamp(grid, 178, 116); kit.person(grid, 'mason', 238, { size: 1.25, foot: 139, mood: 'glad' });
    kit.block(grid, 322, 100, 26, 40, TIMBER); grid.rect(342, 120, 0xfabd2f, 2, 3); kit.blot(grid, 142, 139, 0.7);
    kit.person(grid, 'mason', 424, { size: 2.6, foot: 176 }); kit.lamp(grid, 54, 70); kit.block(grid, 30, 98, 50, 6, TIMBER);
    kit.light(grid, [[54, 80, 130], [186, 126, 120], [424, 100, 140], [150, 20, 90]], 0.42, 1.2);
  },
  ledger: grid => {
    kit.masonry(grid, [0x3a3230, 0x51463f, 0x62564c, 0x7a6c5e], 52, 20); kit.person(grid, 'mason', 92, { size: 2.8, foot: 150 });
    grid.rect(0, 118, ROCK[3], W, 4); grid.rect(0, 122, ROCK[2], W, 38); for (const x of [90, 210, 330, 440]) grid.rect(x, 122, ROCK[1], 2, 38);
    kit.book(grid, 270, 38, 200, 96, [1, 4, 6]);
    kit.block(grid, 402, 96, 9, 46, TIMBER, 0); kit.block(grid, 384, 82, 46, 20, IRON); kit.lamp(grid, 448, 116); boulders(grid, [[376, 146, 9], [168, 148, 8]]);
    kit.light(grid, [[446, 122, 230], [250, 90, 190]], 0.56, 1.18);
  },
  canopy: grid => {
    kit.sky(grid, [0x9fc79a, 0xb7d6a2, 0xd6e6b4, 0xeef0c8]); kit.hills(grid, 100, 6, 40, 0x86b07c, 0x9cc48c, 34); kit.hills(grid, 132, 4, 60, 0x5f8f60, 0x77a872, 26);
    kit.block(grid, 24, 0, 50, H, TIMBER, 0); for (const [x, y] of [[34, 12], [56, 40], [40, 78], [60, 112]] as const) grid.rect(x, y, TIMBER[0], 3, 22);
    for (const [left, y, wide] of [[70, 50, 150], [150, 96, 170], [60, 140, 130]] as const) { kit.block(grid, left, y, wide, 9, TIMBER); kit.lump(grid, left + wide, y, 28, 17, LEAVES); kit.lump(grid, left + wide - 26, y + 6, 18, 11, LEAVES); }
    kit.lump(grid, 40, 4, 70, 24, LEAVES); kit.lump(grid, 150, 0, 60, 16, LEAVES); kit.lump(grid, 440, 2, 66, 26, LEAVES); kit.lump(grid, 360, 0, 40, 14, LEAVES);
    kit.rope(grid, 400, 14, 400, 104); kit.block(grid, 366, 104, 68, 30, TIMBER); for (const y of [113, 123]) grid.rect(367, y, TIMBER[0], 66);
    kit.person(grid, 'fern', 400, { foot: 116, size: 1.7, mood: 'glad' }); kit.block(grid, 362, 104, 76, 6, TIMBER); kit.block(grid, 366, 112, 68, 24, TIMBER); grid.rect(367, 123, TIMBER[0], 66);
    kit.tilde(grid, 150, { foot: 49, size: 1.2, right: true, step: 1 }); kit.blot(grid, 120, 139, 0.8);
  },
  glades: grid => {
    kit.sky(grid, NIGHT); kit.stars(grid, 50, 70); kit.hills(grid, 76, 5, 44, 0x16263e, 0x20344e, 30); kit.ground(grid, 118, NIGHT_GRASS);
    for (const [x, size] of [[30, 1.5], [196, 1.35], [338, 1.4], [456, 1.6]] as const) kit.tree(grid, x, 128, size, NIGHT_LEAVES);
    for (const [x, on] of [[106, true], [262, true], [402, false]] as const) { kit.block(grid, x - 2, 84, 5, 58, TIMBER); kit.lamp(grid, x, 64, on); }
    kit.person(grid, 'pilcrow', 184, { foot: 148, size: 2.2, mood: 'glad' }); kit.blot(grid, 340, 148, 1.2); kit.blot(grid, 440, 150, 0.9);
    kit.light(grid, [[106, 78, 130], [262, 78, 140]], 0.62, 1.7);
  },
  gates: grid => {
    kit.sky(grid, NIGHT); kit.stars(grid, 40, 60); kit.disc(grid, 240, 30, 16, 0xeaf0dc); kit.hills(grid, 82, 4, 40, 0x1b2c44, 0x27405a, 26); kit.ground(grid, 134, NIGHT_GRASS);
    kit.masonry(grid, [0x343c52, 0x48526c, 0x566180, 0x6d7a9c], 30, 12, 62, 136); grid.rect(0, 58, 0x8390a4, W, 5);
    for (const [left, char] of [[84, '('], [300, ')']] as const) {
      kit.block(grid, left - 8, 28, 112, 110, GREY_STONE); kit.block(grid, left, 40, 96, 98, TIMBER); for (let x = left + 12; x < left + 96; x += 12) grid.rect(x, 41, TIMBER[0], 2, 96);
      for (const y of [54, 118]) kit.block(grid, left, y, 96, 6, IRON); kit.letter(grid, char, left + 33, 60, 6, 0xf8d778, TIMBER[0]);
    }
    kit.person(grid, 'ope', 52, { foot: 148 }); kit.person(grid, 'shut', 432, { foot: 148 }); kit.tilde(grid, 240, { view: 'up', foot: 152 });
    kit.lamp(grid, 210, 84); kit.lamp(grid, 270, 84, false); kit.light(grid, [[210, 94, 210], [240, 40, 120]], 0.66, 1.3);
  },
  manifest: grid => {
    kit.sky(grid, [0xa8c9a4, 0xc4dab0, 0xe4e7c0], 90); kit.hills(grid, 78, 5, 46, 0x6f9c74, 0x88b487, 28); water(grid, 100, 0, W, 0x357187, 0x8fc4c4);
    kit.block(grid, 196, 6, 8, 100, TIMBER); kit.block(grid, 140, 18, 118, 60, [0xa38c6b, 0xcbb68e, 0xeadcba, 0xfff6de]); for (const x of [168, 228]) grid.rect(x, 20, 0xa84a40, 12, 57);
    for (const x of [78, 110]) kit.crate(grid, x, 112, 28); kit.crate(grid, 94, 84, 26); kit.person(grid, 'semi', 236, { foot: 116, mood: 'glad' });
    kit.block(grid, 40, 108, 260, 34, WINE, 0); grid.rect(40, 116, WINE[3], 260, 3); for (let x = 60; x < 290; x += 30) grid.rect(x, 126, PAPER[2], 10, 5);
    water(grid, 140, 0, W, 0x2b6078, 0xc6e2dc);
    kit.sheet(grid, 334, 10, 116, 140, [0, 4, 9]); kit.quill(grid, 420, 128, 0.9);
  },
};
/** The part of a picture seen through a window, painted as if it were the whole. */
function windowed(grid: FineGrid, left: number, top: number, width: number, height: number): FineGrid {
  const view = Object.create(grid) as FineGrid;
  view.rect = (x, y, color, wide = 1, high = 1) => {
    const from = Math.max(left, x); const to = Math.min(left + width, x + wide); const upper = Math.max(top, y); const lower = Math.min(top + height, y + high);
    if (to > from && lower > upper) grid.rect(from, upper, color, to - from, lower - upper);
  };
  return view;
}
export { beam, boulders, inkpot, tower, water, windowed };
