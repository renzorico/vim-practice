import { positionHash } from '../terrain/life.js';
import { CLOAK, HOLLOW, INK } from './cast.js';
import { box, ellipse, FineGrid, part, type Ramp } from './grid.js';
import { BRASS, CANVAS, COPPER, IRON, layer, PAPER, TIMBER, WINE } from './kit.js';
import * as kit from './vignetteKit.js';
import { VIGNETTE } from './vignetteKit.js';
import { beam, inkpot, tower, water, windowed, type Scene } from './vignettesLand.js';

/** The pictures of the last four worlds: Copper Port, the Library, the Echo Caves and the last page. */
const { width: W, height: H } = VIGNETTE;
const SUNSET = [0x4a3560, 0x8a4a68, 0xcf6e58, 0xf0a860, 0xffd88a] as const;
const NIGHT = [0x0f1230, 0x171d44, 0x24305c, 0x3a4a78] as const;
const DOCK: Ramp = [0x4f3324, 0x7a5036, 0xa3704a, 0xc99566];
const HALL: Ramp = [0x2a1a1c, 0x3f2827, 0x503431, 0x68463e];
const FLOORBOARDS: Ramp = [0x3a2420, 0x573730, 0x704a3c, 0x92664e];
const CAVE: Ramp = [0x14122a, 0x201d3c, 0x2c284e, 0x423c6c];
const REDS: Ramp = [0x5a1f26, 0x8a2f34, 0xb0443f, 0xd86a55];
const BLUES: Ramp = [0x1f3a58, 0x2f5a80, 0x43809c, 0x6fb0c4];
const HIDE: Ramp = [0x2e1a1c, 0x4a2a28, 0x6c3f36, 0x8f5a48];

function hall(grid: FineGrid): void { kit.masonry(grid, HALL, 60, 20); kit.ground(grid, 134, FLOORBOARDS); for (let x = 20; x < W; x += 64) grid.rect(x, 136, FLOORBOARDS[0], 2, H); }
/** Rock above and below, with teeth hanging from the roof. */
function cave(grid: FineGrid): void {
  kit.masonry(grid, CAVE, 66, 26); kit.ground(grid, 136, [CAVE[1], CAVE[2], 0x3a3560, 0x5a5388]);
  for (let tooth = 0; tooth < 15; tooth++) { const x = tooth * 34 + positionHash(tooth, 4) % 16; const long = 14 + positionHash(tooth, 6) % 30; for (let y = 0; y < long; y++) { const half = Math.round((long - y) * 0.32); grid.rect(x - half, y, CAVE[0], half * 2 + 1); grid.rect(x - half, y, CAVE[3]); } }
}
function ship(grid: FineGrid, x: number, foot: number, size: number, sail: Ramp): void {
  const at = (value: number): number => Math.round(value * size);
  kit.block(grid, x - at(2), foot - at(74), at(5), at(64), TIMBER); kit.block(grid, x - at(28), foot - at(68), at(58), at(20), sail, 0.1); kit.block(grid, x - at(34), foot - at(44), at(70), at(24), sail, 0.1);
  const wide = at(96); const high = at(20); const hull = new FineGrid(wide + 4, high + 4);
  hull.figure([layer(part(box(2, 2, wide, high), (px, py) => px > 2 + (py - 2) * 0.8 && px < wide - (py - 2) * 1.1), WINE)], INK);
  for (let y = 0; y < hull.height; y++) for (let across = 0; across < hull.width; across++) { const color = hull.at(across, y); if (color !== undefined) grid.rect(x - (wide >> 1) + across, foot - high + y, color); }
  grid.rect(x - at(38), foot - high + at(5), WINE[3], at(76), 2);
}
/** All shoulders and horns, seen from the front. */
function minotaur(grid: FineGrid, x: number, foot: number, size: number): void {
  const width = Math.ceil(84 * size); const height = Math.ceil(84 * size); const sheet = new FineGrid(width, height); const s = (value: number): number => value * size;
  const solid = (cx: number, cy: number, rx: number, ry: number, ramp: Ramp = HIDE) => layer(ellipse(s(cx), s(cy), s(rx), s(ry)), ramp);
  sheet.figure([solid(42, 66, 30, 24), solid(13, 68, 10, 16), solid(71, 68, 10, 16), solid(42, 34, 17, 19), solid(42, 46, 12, 9, COPPER)], INK);
  for (let step = 0; step < s(20); step++) for (const side of [-1, 1]) { const thick = Math.max(2, Math.round(s(7) * (1 - step / s(24)))); const across = Math.round(s(42) + side * (s(15) + step)); const y = Math.round(s(24) - Math.max(0, step - s(6)) * 1.1); sheet.rect(across, y - 1, INK, 1, thick + 2); sheet.rect(across, y, PAPER[2], 1, thick); }
  for (const side of [-1, 1]) { sheet.rect(Math.round(s(42 + side * 8) - s(3)), Math.round(s(32)), 0xff5a3c, Math.round(s(6)), Math.round(s(3.4))); sheet.rect(Math.round(s(42 + side * 8)), Math.round(s(32)), 0xffe08a, Math.round(s(2)), Math.round(s(2))); sheet.rect(Math.round(s(42 + side * 5) - s(1.4)), Math.round(s(46)), INK, Math.round(s(3)), Math.round(s(3))); }
  sheet.rect(Math.round(s(37)), Math.round(s(51)), BRASS[2], Math.round(s(10)), Math.round(s(2.4)));
  const left = Math.round(x - width / 2); for (let y = 0; y < height; y++) for (let across = 0; across < width; across++) { const color = sheet.at(across, y); if (color !== undefined) grid.rect(left + across, foot - height + y, color); }
}
/** The Unwriter over everything: a hood, and nobody in it. */
function hood(grid: FineGrid, x: number, top: number, size: number): void {
  const width = Math.ceil(150 * size); const height = Math.ceil(170 * size); const sheet = new FineGrid(width, height); const s = (value: number): number => value * size;
  sheet.figure([layer(ellipse(s(75), s(150), s(72), s(64)), CLOAK), layer(part(ellipse(s(75), s(62), s(46), s(60)), (px, py) => py > s(5) + Math.abs(px - s(75)) * 0.5), CLOAK)], INK);
  const face = ellipse(s(75), s(68), s(31), s(37));
  for (let y = 0; y < height; y++) for (let across = 0; across < width; across++) if (face.has(across, y)) sheet.rect(across, y, HOLLOW);
  for (const eye of [58, 82]) sheet.rect(Math.round(s(eye)), Math.round(s(66)), 0xe8edf5, Math.round(s(11)), Math.round(s(9)));
  for (let y = 0; y < height; y++) for (let across = 0; across < width; across++) { const color = sheet.at(across, y); if (color !== undefined) grid.rect(Math.round(x - width / 2) + across, top + y, color); }
}
function dust(grid: FineGrid, x: number, y: number, size: number): void {
  const grey: Ramp = [0x6a605e, 0x8a807a, 0xaca298, 0xcfc6b8];
  kit.lump(grid, x - size, y, size, size * 0.6, grey); kit.lump(grid, x + size, y, size * 0.9, size * 0.55, grey); kit.lump(grid, x, y - size * 0.4, size, size * 0.8, grey);
}
function port(grid: FineGrid): void { kit.sky(grid, SUNSET, 100); kit.disc(grid, 240, 88, 26, 0xffeab0); water(grid, 96, 0, W, 0x7a4a62, 0xf0a870); }
function boards(grid: FineGrid, top: number): void { kit.ground(grid, top, DOCK); for (let x = 14; x < W; x += 34) grid.rect(x, top + 2, DOCK[0], 2, H); }
function warehouse(grid: FineGrid): void { kit.masonry(grid, [0x3c2420, 0x553430, 0x68423a, 0x84584a], 28, 80, 0, 134); kit.ground(grid, 134, DOCK); }
function chain(grid: FineGrid, x: number, top: number, bottom: number): void { for (let y = top, link = 0; y < bottom; y += 7, link++) { grid.rect(x - (link % 2 ? 1 : 3), y, INK, link % 2 ? 4 : 8, 8); grid.rect(x - (link % 2 ? 0 : 2), y + 1, IRON[3], link % 2 ? 2 : 6, 6); if (link % 2 === 0) grid.rect(x, y + 3, INK, 2, 2); } }

export const DEEP: Readonly<Record<string, Scene>> = {
  jetty: grid => {
    port(grid); ship(grid, 398, 116, 1.1, CANVAS); boards(grid, 124); for (const x of [20, 170, 320, 462]) kit.block(grid, x, 108, 11, 50, TIMBER);
    for (const [x, foot, size] of [[210, 146, 34], [246, 146, 34], [282, 148, 30], [228, 112, 32], [262, 112, 30]] as const) kit.crate(grid, x, foot, size); kit.lump(grid, 330, 140, 15, 12, CANVAS, true);
    kit.person(grid, 'ream', 96, { size: 2.1, foot: 148 }); kit.person(grid, 'bitt', 402, { size: 2.1, foot: 150, mood: 'worried' });
  },
  warehouse: grid => {
    warehouse(grid);
    for (const [y, count] of [[48, 7], [88, 5], [128, 3]] as const) { for (let crate = 0; crate < count; crate++) kit.crate(grid, 196 + crate * 36, y, 28, crate % 3 === 1 ? COPPER : TIMBER); kit.block(grid, 184, y, 270, 6, TIMBER); }
    for (const x of [180, 450]) kit.block(grid, x, 8, 8, 132, TIMBER);
    kit.person(grid, 'ream', 92, { size: 2.4, foot: 152, mood: 'glad' }); kit.lamp(grid, 112, 14);
    kit.light(grid, [[112, 26, 240], [320, 60, 170]], 0.62, 1.15);
  },
  customs: grid => {
    warehouse(grid); kit.block(grid, 286, 18, 160, 70, TIMBER); kit.sky(windowed(grid, 292, 24, 148, 58), SUNSET, 90); ship(windowed(grid, 292, 24, 148, 58), 366, 84, 0.8, CANVAS); grid.rect(364, 20, TIMBER[1], 4, 66);
    kit.person(grid, 'tare', 372, { size: 2.3, foot: 132 }); kit.block(grid, 268, 112, 196, 48, TIMBER); grid.rect(268, 112, TIMBER[3], 196, 5); for (const x of [320, 372, 420]) grid.rect(x, 118, TIMBER[0], 2, 42);
    kit.block(grid, 296, 70, 4, 42, BRASS); kit.block(grid, 276, 70, 44, 4, BRASS); for (const x of [278, 318]) { grid.rect(x, 74, BRASS[1], 1, 16); kit.lump(grid, x, 92, 11, 4, BRASS); }
    kit.sheet(grid, 412, 94, 36, 24);
    for (const [x, full] of [[48, true], [118, true], [188, false]] as const) { if (full) kit.lump(grid, x + 20, 114, 16, 12, x === 48 ? BLUES : BRASS); kit.crate(grid, x, 150, 40); if (!full) grid.rect(x + 4, 110, 0x1c1210, 32, 5); }
  },
  counter: grid => {
    warehouse(grid); kit.person(grid, 'counterfeiter', 386, { size: 2.5, foot: 140 });
    kit.block(grid, 296, 116, 172, 44, WINE); grid.rect(296, 116, WINE[3], 172, 4);
    // The real crate, and the same one again and again beside it.
    for (let copy = 7; copy > 0; copy--) { kit.crate(grid, 72 + copy * 28, 150 - (copy % 2) * 5, 34, [0x3a2a48, 0x54406a, 0x6d5688, 0x927ab0]); }
    kit.crate(grid, 28, 152, 46); kit.sheet(grid, 306, 78, 40, 44, [2]); kit.candle(grid, 444, 116);
    kit.light(grid, [[444, 100, 170], [50, 100, 170]], 0.52, 1.2);
  },
  harbour: grid => {
    port(grid); tower(grid, 38, 112, 58, true); beam(grid, 38, 42, 200, 1); ship(grid, 116, 118, 0.8, CANVAS); ship(grid, 208, 132, 1.2, [0x7a3a34, 0xa84a40, 0xc8604e, 0xe88a68]);
    boards(grid, 138); kit.sheet(grid, 292, 8, 106, 140, [3, 7, 11]); kit.person(grid, 'cleat', 430, { size: 2.4, foot: 152 }); kit.quill(grid, 372, 136, 0.9);
  },
  stacks: grid => {
    hall(grid); for (const [left, top] of [[20, 8], [20, 50], [20, 92], [166, 8], [166, 50], [312, 8], [312, 50], [312, 92]] as const) kit.shelf(grid, left, top, 138, 40);
    kit.shelf(grid, 166, 92, 138, 40, undefined, 214); for (const [x, y, size] of [[70, 44, 13], [262, 86, 15], [360, 46, 12], [236, 126, 12]] as const) dust(grid, x, y, size);
    kit.block(grid, 146, 0, 5, 140, TIMBER); kit.block(grid, 164, 0, 5, 140, TIMBER); for (let y = 10; y < 136; y += 14) kit.block(grid, 148, y, 18, 3, TIMBER);
    kit.person(grid, 'quire', 402, { size: 2.1, foot: 152, mood: 'glad' }); kit.light(grid, [[402, 90, 170], [110, 100, 160]], 0.62, 1.15);
  },
  reading: grid => {
    hall(grid); kit.block(grid, 24, 10, 72, 96, PAPER); kit.sky(windowed(grid, 30, 16, 60, 84), [0x7fa8c8, 0xb8d0c8, 0xf0e2b0], 110); grid.rect(58, 14, PAPER[1], 4, 88);
    kit.block(grid, 128, 104, 230, 12, TIMBER); for (const x of [140, 336]) kit.block(grid, x, 116, 10, 40, TIMBER);
    kit.book(grid, 188, 62, 84, 42, [1]); kit.book(grid, 296, 62, 84, 42, []); for (const x of [150, 188, 226]) chain(grid, x, 0, 104); grid.rect(144, 82, INK, 90, 9); grid.rect(145, 83, IRON[2], 88, 7); grid.rect(145, 83, IRON[3], 88, 2); kit.block(grid, 180, 80, 17, 18, BRASS); grid.rect(187, 86, INK, 3, 6);
    kit.person(grid, 'folio', 416, { size: 2.3, foot: 152, mood: 'glad' });
    kit.light(grid, [[60, 60, 230], [330, 90, 200]], 0.62, 1.15);
  },
  archive: grid => {
    hall(grid); for (const top of [6, 48, 90]) { kit.shelf(grid, 14, top, 150, 40, REDS, top === 48 ? 82 : undefined); kit.shelf(grid, 316, top, 150, 40, BLUES, top === 90 ? 360 : undefined); }
    kit.block(grid, 178, 88, 44, 54, TIMBER); for (const y of [92, 104, 116, 128]) { kit.block(grid, 182, y, 36, 9, TIMBER); grid.rect(198, y + 4, 0xfabd2f, 4, 2); }
    kit.person(grid, 'index', 264, { size: 2.2, foot: 152 }); for (const [x, tones] of [[184, REDS], [194, BLUES], [204, REDS]] as const) kit.block(grid, x, 66, 8, 21, tones);
    kit.lamp(grid, 240, 20); kit.light(grid, [[240, 40, 210]], 0.56, 1.25);
  },
  notary: grid => {
    hall(grid); kit.shelf(grid, 14, 10, 80, 54); kit.shelf(grid, 14, 74, 80, 54); const door = ellipse(196, 76, 68, 66); for (const [ring, tone] of [[1.12, 0], [1.05, 3], [0.94, 1], [0.84, 2]] as const) for (let y = 0; y < 154; y++) for (let x = 110; x < 282; x++) if (((x - door.cx) / (door.rx * ring)) ** 2 + ((y - door.cy) / (door.ry * ring)) ** 2 <= 1) grid.rect(x, y, IRON[tone]);
    kit.block(grid, 168, 72, 57, 8, BRASS); kit.block(grid, 192, 48, 8, 57, BRASS); kit.disc(grid, 196, 76, 10, BRASS[2]);
    for (let bolt = 0; bolt < 6; bolt++) { const turn = bolt / 6 * Math.PI * 2; const x = Math.round(196 + Math.cos(turn) * 47); const y = Math.round(76 + Math.sin(turn) * 45); kit.block(grid, x - 7, y - 4, 15, 13, bolt < 3 ? BRASS : [0x5a1f26, 0x8a2f34, 0xb0443f, 0xd86a55]); grid.rect(x - 1, y, INK, 3, 5); }
    kit.person(grid, 'notary', 420, { size: 2.6, foot: 166 }); kit.block(grid, 292, 116, 100, 44, TIMBER); kit.sheet(grid, 304, 78, 58, 46, [], 6); kit.quill(grid, 344, 108, 0.8); kit.candle(grid, 380, 116);
    kit.light(grid, [[380, 98, 220], [90, 90, 140]], 0.56, 1.18);
  },
  contract: grid => {
    hall(grid); hood(grid, 82, 6, 1); kit.light(grid, [], 0.42);
    grid.rect(0, 128, TIMBER[3], W, 4); grid.rect(0, 132, TIMBER[2], W, 28); grid.rect(0, 146, TIMBER[0], W);
    kit.sheet(grid, 178, 6, 190, 146, [5, 6]); grid.rect(196, 14, 0x2a2438, 96, 5); grid.rect(196, 136, 0x594332, 78, 1);
    for (let step = 0; step < 58; step++) grid.rect(200 + step, Math.round(131 - Math.sin(step / 4) * 4 - Math.sin(step / 9) * 2), 0x23445a, 2, 2);
    kit.lump(grid, 334, 128, 15, 15, REDS); kit.disc(grid, 334, 128, 8, REDS[1]); kit.letter(grid, 'Q', 330, 125, 1, 0xf6c0a0); kit.quill(grid, 254, 130, 1.15); inkpot(grid, 398, 148); kit.candle(grid, 440, 146); kit.candle(grid, 150, 146);
    kit.light(grid, [[440, 128, 150], [270, 80, 220], [150, 128, 110]], 0.62, 1.12);
  },
  mouth: grid => {
    cave(grid); const mouth = ellipse(70, 104, 66, 84); for (let y = 0; y < 137; y++) for (let x = 0; x < 140; x++) if (mouth.has(x, y)) grid.rect(x, y, [0x8fc4d0, 0xbfe0d6, 0xeaf0cc][Math.min(2, Math.floor(y / 50))] ?? 0);
    kit.hills(windowed(grid, 4, 60, 132, 77), 120, 4, 30, 0x6f9c74, 0x88b487, 22); kit.crystal(grid, 214, 142, 1.5, true); kit.crystal(grid, 300, 146, 1.8, false); kit.crystal(grid, 452, 142, 1.6, false);
    kit.tilde(grid, 112, { right: true, foot: 150 }); kit.person(grid, 'echo', 382, { size: 2.2, foot: 152 }); kit.light(grid, [[60, 90, 190], [214, 100, 130], [382, 100, 110]], 0.56, 1.35);
  },
  gallery: grid => {
    cave(grid); for (const [x, size, ghost] of [[446, 1.35, 0x2f3560], [396, 1.55, 0x384272], [334, 1.8, 0x455390], [262, 2, 0x5468ac]] as const) kit.person(grid, 'echo', x, { size, foot: 142, ghost });
    kit.person(grid, 'echo', 78, { size: 2.3, foot: 152, mood: 'glad' });
    // The call goes out, and comes back fainter.
    for (const [radius, color] of [[26, 0xe2f4ff], [40, 0x9fc4ea], [54, 0x6a86c0], [68, 0x465a94]] as const) for (let turn = -40; turn <= 40; turn++) { const angle = turn / 60; grid.rect(Math.round(118 + Math.cos(angle) * radius), Math.round(96 + Math.sin(angle) * radius), color, 3, 3); }
    kit.crystal(grid, 20, 144, 1, true); kit.light(grid, [[80, 90, 170], [260, 100, 170]], 0.62, 1.25);
  },
  marked: grid => {
    cave(grid); for (const x of [150, 270, 390]) { const hole = ellipse(x, 132, 40, 74); for (let y = 40; y < 137; y++) for (let across = x - 44; across < x + 44; across++) { if (ellipse(x, 132, 44, 80).has(across, y)) grid.rect(across, y, CAVE[3]); if (hole.has(across, y)) grid.rect(across, y, 0x0b0a18); } }
    kit.crystal(grid, 150, 134, 0.9, true); kit.lamp(grid, 270, 112); kit.blot(grid, 390, 134, 1);
    for (const [x, on] of [[206, true], [330, false]] as const) { kit.block(grid, x, 84, 4, 62, TIMBER); if (on) { kit.block(grid, x + 4, 86, 26, 17, BRASS); kit.letter(grid, 'A', x + 13, 89, 1, 0x4a3021); grid.rect(x + 30, 92, CAVE[2], 1, 5); } else { kit.block(grid, x + 4, 86, 26, 17, REDS); kit.letter(grid, 'B', x + 13, 89, 1, 0xfff6de); } }
    kit.crystal(grid, 62, 146, 1.7, false); kit.light(grid, [[70, 100, 150], [270, 122, 130], [150, 110, 100], [345, 95, 60]], 0.6, 1.3);
  },
  labyrinth: grid => {
    kit.masonry(grid, [0x191732, 0x262348, 0x312e5a, 0x464274], 32, 15); kit.ground(grid, 136, [0x201d3c, 0x2c284e, 0x3a3560, 0x5a5388]);
    grid.rect(178, 0, 0x0b0a16, 262, 137); minotaur(grid, 306, 162, 1.9);
    for (const left of [150, 440]) kit.masonry(grid, [0x211e40, 0x353160, 0x443f78, 0x625c9c], 32, 15, 0, 138, left, left + 34);
    kit.block(grid, 118, 112, 20, 28, IRON); kit.block(grid, 126, 86, 4, 30, BRASS); kit.disc(grid, 128, 85, 5, 0xbd5140); kit.tilde(grid, 62, { right: true, foot: 152 }); kit.lamp(grid, 98, 112);
    kit.light(grid, [[92, 112, 170], [306, 70, 130]], 0.5, 1.3);
  },
  study: grid => {
    kit.masonry(grid, [0x231d38, 0x322a4a, 0x3d3458, 0x51466e], 44, 18); kit.shelf(grid, 10, 8, 120, 44); kit.shelf(grid, 10, 60, 120, 44); kit.ground(grid, 142, FLOORBOARDS);
    // The chair is empty; the pen still writes.
    kit.block(grid, 214, 28, 74, 92, WINE); kit.block(grid, 208, 20, 86, 10, TIMBER); for (const [x, y] of [[230, 48], [266, 48], [248, 68]] as const) grid.rect(x, y, WINE[0], 5, 5);
    kit.block(grid, 132, 106, 330, 12, TIMBER); kit.block(grid, 146, 118, 60, 40, TIMBER); kit.block(grid, 390, 118, 60, 40, TIMBER); kit.block(grid, 170, 127, 14, 4, BRASS); kit.block(grid, 414, 127, 14, 4, BRASS);
    kit.book(grid, 262, 66, 120, 44, [2]); kit.quill(grid, 288, 82, 1.3); kit.candle(grid, 172, 106); inkpot(grid, 352, 106); for (const [x, y] of [[374, 80], [382, 86], [376, 92]] as const) kit.sheet(grid, x, y, 58, 16);
    kit.sheet(grid, 400, 14, 50, 46, [1, 3]); kit.sheet(grid, 336, 22, 46, 36, [2]); kit.light(grid, [[172, 88, 210], [280, 80, 170]], 0.5, 1.22);
  },
  program: grid => {
    kit.masonry(grid, CAVE, 66, 26); kit.block(grid, 128, 8, 226, 146, [0x0d1024, 0x141935, 0x1a2144, 0x2c3868]); grid.rect(129, 9, 0x2c3868, 224, 11); for (const [x, color] of [[136, 0xdc7759], [146, 0xfabd2f], [156, 0x62a383]] as const) grid.rect(x, 12, color, 5, 5);
    for (const [line, depth, parts] of [[0, 0, [[0xd08ad8, 34], [0x8fc4e8, 48]]], [1, 1, [[0xfabd2f, 30], [0xe8edf5, 22], [0xe58a6b, 26]]], [2, 1, [[0xd08ad8, 18], [0xe8edf5, 58]]], [3, 2, [[0x8fc4e8, 42], [0x9fd08a, 60]]], [4, 2, [[0x8fc4e8, 30], [0xe8edf5, 38], [0xfabd2f, 14]]], [5, 2, [[0xd05050, 74]]], [6, 1, [[0xe8edf5, 8]]], [7, 1, [[0xd08ad8, 36], [0x9fd08a, 44]]], [8, 0, [[0xe8edf5, 8]]]] as const) {
      let x = 156 + depth * 18; const y = 30 + line * 13; grid.rect(138, y, 0x4a5688, 7, 4); for (const [color, wide] of parts) { grid.rect(x, y, color, wide, 5); x += wide + 7; }
    }
    grid.rect(250, 95, 0xe8edf5, 8, 9); kit.quill(grid, 256, 104, 1.3);
    kit.dot(grid, 66, 152, 1.8); kit.person(grid, 'folio', 414, { size: 2.2, foot: 152, mood: 'glad' });
    kit.light(grid, [[240, 80, 230]], 0.62, 1.12);
  },
  roll: grid => {
    cave(grid); for (const [name, x, foot] of [['wren', 36, 118], ['kit', 98, 114], ['ash', 384, 114], ['gull', 444, 118]] as const) kit.person(grid, name, x, { size: 1.9, foot: foot + 26, ghost: 0x4a568c });
    kit.block(grid, 146, 6, 188, 14, TIMBER); kit.sheet(grid, 156, 16, 168, 122, [2, 5, 8, 11]); kit.block(grid, 146, 134, 188, 14, TIMBER); for (const [x, y] of [[138, 8], [334, 8], [138, 136], [334, 136]] as const) kit.block(grid, x, y, 8, 10, BRASS);
    for (let y = 24, line = 0; y < 130; y += 8, line++) grid.rect(296, y, [2, 5, 8, 11].includes(line) ? 0xbd5140 : 0x418068, 14, 4);
    kit.tilde(grid, 240, { view: 'up', foot: 158, size: 1.5 }); kit.light(grid, [[240, 80, 240]], 0.6, 1.12);
  },
  'last-page': grid => {
    kit.sky(grid, [0x0a0b1e, 0x12142e, 0x1d2146]); kit.stars(grid, 40, 90); hood(grid, 378, -4, 1.15); kit.light(grid, [[372, 80, 180]], 0.75, 1.15);
    for (let y = 122; y < H; y++) { grid.rect(0, y, y % 12 === 0 ? 0xb9c4cf : 0xf6efd4, W); } grid.rect(0, 122, 0xfffbec, W, 2); grid.rect(24, 124, 0xdc7759, 1, 36);
    kit.lump(grid, 300, 112, 15, 11, [0x6b6f80, 0x9398a6, 0xbcc0c8, 0xe6e7e6]); for (const [x, y] of [[282, 106], [280, 113], [284, 120]] as const) kit.lump(grid, x, y, 9, 3.4, [0x6b6f80, 0x9398a6, 0xbcc0c8, 0xe6e7e6]);
    for (const [name, x] of [['mason', 22], ['fern', 62], ['cleat', 104], ['folio', 146]] as const) kit.person(grid, name, x, { size: 1.5, foot: 136 });
    for (const [name, x] of [['mira', 40], ['lamplighter', 84], ['echo', 126]] as const) kit.person(grid, name, x, { size: 1.6, foot: 150 });
    kit.dot(grid, 172, 154, 0.9); kit.tilde(grid, 214, { right: true, foot: 154, size: 2.1 });
  },
};
