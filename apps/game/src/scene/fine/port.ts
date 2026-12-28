import { box, ellipse, part, type FineGrid, type Ramp } from './grid.js';
import { INK, T } from './ground.js';
import { boards, BRASS, bricks, COPPER, GREY_STONE, IRON, layer, PAPER, pool, specks, TIMBER, wall, type FloorArt, type ThingArt } from './kit.js';

type Next = (limit: number) => number;
const DECK: Ramp = [0x7a5a40, 0xa67f59, 0xbd9468, 0xd9b385];
const STORE: Ramp = [0x6e5640, 0x9a7a58, 0xab8a65, 0xc9a97f];
const SALT: Ramp = [0xa79a80, 0xc6b999, 0xd6cbad, 0xeae1c8];
const OFFICE: Ramp = [0x5d4030, 0x8a5f42, 0x9d6e4c, 0xbd8a62];
const HEMP: Ramp = [0x8a6840, 0xb8925c, 0xdcb97e, 0xf5dfae];
const JOINT = 0x5b4230;

const deck = (grid: FineGrid, next: Next): void => boards(grid, DECK, JOINT, 8, next);
const store = (grid: FineGrid, next: Next): void => boards(grid, STORE, 0x5e4a38, 8, next);
function salt(grid: FineGrid, next: Next): void { bricks(grid, SALT, 0xb3a78a, 32, 16, next); specks(grid, [0xc9bd9f, 0xe3d9bd], 8, 2, next); }
const office = (grid: FineGrid, next: Next): void => boards(grid, OFFICE, 0x4d3426, 16, next);
const copperRoof = (tones: Ramp) => (grid: FineGrid, next: Next): void => {
  grid.rect(0, 0, tones[1], T, T);
  for (let x = 0; x < T; x += 8) { grid.rect(x, 0, tones[0], 2, T); grid.rect(x + 2, 0, tones[2], 1, T); }
  specks(grid, [0x4f7d74, tones[0]], 6, 3, next);
};
const plaster = (tones: Ramp) => (grid: FineGrid, next: Next): void => { grid.rect(0, 0, tones[1], T, T); specks(grid, [tones[0], tones[2]], 18, 4, next); };
const brickwall = (rim: number, tones: Ramp, joint: number, top: (grid: FineGrid, next: Next) => void): FloorArt =>
  wall({ rim, top, face: (grid, from, next) => bricks(grid, tones, joint, 16, 8, next, from) });
/** Panels, as in an office where nobody is meant to look for a way out. */
const panels = wall({ rim: 0xc98a63, top: plaster([0x35241d, 0x3d2a22, 0x443027, 0x4e382d]), face: (grid, from) => {
  grid.rect(0, from, 0x6a4432, T, T - from);
  for (const x of [0, 16]) { grid.rect(x + 1, from + 4, 0x4d3024, 14, 12); grid.rect(x + 2, from + 5, 0x7d5440, 12, 10); grid.rect(x + 2, from + 5, 0x9b6c52, 12); }
  grid.rect(0, T - 3, 0x4d3024, T, 3);
} });

/** The two uprights of a rack and the shelf between them: `[` and `]` hold goods. */
const rack = (floor: (grid: FineGrid, next: Next) => void, right: boolean): FloorArt => ({ draw: (grid, _, next) => {
  floor(grid, next); const x = right ? 21 : 3;
  grid.rect(0, 24, INK, T, 8); grid.rect(0, 25, TIMBER[3], T, 3); grid.rect(0, 28, TIMBER[1], T, 3);
  grid.rect(x, 0, INK, 8, T); grid.rect(x + 1, 0, COPPER[2], 6, T); grid.rect(x + 1, 0, COPPER[3], 2, T); grid.rect(x + 5, 0, COPPER[0], 2, T);
  for (const y of [5, 26]) { grid.rect(x + 3, y, COPPER[0], 2, 2); }
  grid.rect(right ? x - 5 : x + 8, 4, INK, 5, 3); grid.rect(right ? x - 5 : x + 8, 5, COPPER[2], 5);
} });
/** An open crate seen from the front: its left side, then its boards. */
const crateSide = (floor: (grid: FineGrid, next: Next) => void): FloorArt => ({ draw: (grid, _, next) => {
  floor(grid, next); grid.shade(8, 4, 0.7, 24, 25);
  grid.rect(2, 2, INK, 8, 29); grid.rect(3, 3, COPPER[2], 6, 27); grid.rect(3, 3, COPPER[3], 6, 2); grid.rect(7, 5, COPPER[1], 2, 25);
  grid.rect(10, 26, INK, 22, 5); grid.rect(10, 27, COPPER[1], 22, 3); grid.rect(10, 27, COPPER[3], 22);
} });
const crateFront = (floor: (grid: FineGrid, next: Next) => void): FloorArt => ({ draw: (grid, _, next) => {
  floor(grid, next);
  grid.rect(0, 2, INK, 31, 29); grid.rect(0, 3, COPPER[2], 30, 27);
  for (let board = 0; board < 4; board++) { const y = 3 + board * 7; grid.rect(0, y, COPPER[3], 30); grid.rect(0, y + 5, COPPER[0], 30, 1); grid.rect(2 + next(14), y + 3, COPPER[1], 8); }
  for (const x of [1, 24]) { grid.rect(x, 3, COPPER[1], 5, 27); grid.rect(x, 3, COPPER[3], 1, 27); for (const y of [5, 26]) grid.rect(x + 2, y, INK); }
} });
const post = (floor: (grid: FineGrid, next: Next) => void, tones: Ramp): FloorArt => ({ draw: (grid, _, next) => {
  floor(grid, next); grid.rect(8, 26, 0x4b3a2c, 17, 4);
  grid.rect(10, 0, INK, 12, 29); grid.rect(11, 0, tones[2], 10, 28); grid.rect(11, 0, tones[3], 3, 28); grid.rect(18, 0, tones[0], 3, 28);
  for (const y of [6, 18]) { grid.rect(10, y, INK, 12, 6); grid.rect(11, y + 1, HEMP[2], 10, 4); grid.rect(11, y + 1, HEMP[3], 10); grid.rect(11, y + 3, HEMP[0], 10); }
} });
const desk = (floor: (grid: FineGrid, next: Next) => void): FloorArt => ({ draw: (grid, _, next) => {
  floor(grid, next); grid.rect(0, 5, INK, T, 25); grid.rect(0, 6, TIMBER[3], T, 14); grid.rect(0, 6, 0xd9a873, T); grid.rect(0, 20, TIMBER[1], T, 9);
  grid.rect(6, 8, INK, 19, 10); grid.rect(7, 8, PAPER[3], 17, 9); grid.rect(15, 8, PAPER[0], 1, 9); for (const y of [10, 12, 14]) { grid.rect(9, y, 0x7a6a50, 5); grid.rect(17, y, 0x7a6a50, 5); }
  grid.rect(12, 23, BRASS[2], 8, 2);
} });
const dim = (art: (grid: FineGrid, next: Next) => void): FloorArt => ({ draw: (grid, _, next) => { art(grid, next); grid.shade(0, 0, 0.6, T, T); } });
const plain = (art: (grid: FineGrid, next: Next) => void): FloorArt => ({ draw: (grid, _, next) => art(grid, next) });
export const PORT_FLOORS: Readonly<Record<string, FloorArt>> = {
  boards: plain(deck), 'boards-bare': dim(deck), 'pier-post': post(deck, COPPER),
  'port-water': pool({ base: 0x274f6c, dark: 0x214561, light: 0x4d8099, foam: 0xbfe0da, shore: 0x36698a }),
  warehouse: brickwall(0xe6a878, [0x5a4036, 0x7c5646, 0x926753, 0xb18470], 0x563c33, copperRoof([0x5a3428, 0x7b4734, 0x8f5540, 0xb07154])),
  'warehouse-wall': brickwall(0xdfa479, [0x5a4036, 0x7c5646, 0x926753, 0xb18470], 0x563c33, plaster([0x3a2b28, 0x43322e, 0x4a3834, 0x54403a])),
  'warehouse-floor': plain(store), 'shelf-end': rack(store, false), 'shelf-lip': rack(store, true),
  'customs-wall': brickwall(0xe6dcc0, [0x46636a, 0x5a7a80, 0x6b8c91, 0x8fadb0], 0x3f585e, plaster([0x2b3f46, 0x32484f, 0x385057, 0x415b62])),
  'customs-floor': plain(salt), 'customs-post': post(salt, [0x7a2f2c, 0xa5443a, 0xc65b48, 0xe58a6b]),
  'counter-wall': panels, 'counter-floor': plain(office), 'clerk-desk': desk(office),
  'crate-end': crateSide(salt), 'crate-lip': crateFront(salt), 'counter-crate-end': crateSide(office), 'counter-crate-lip': crateFront(office),
};
function oil(grid: FineGrid): void {
  grid.figure([layer(ellipse(15.5, 35, 9.4, 9.6), COPPER), layer(box(11, 20, 20, 26), COPPER), layer(box(9, 18, 22, 20), COPPER), layer(box(12, 14, 19, 17), TIMBER)], INK);
  grid.rect(7, 32, PAPER[2], 18, 6); grid.rect(7, 32, PAPER[3], 18); grid.rect(7, 37, PAPER[0], 18);
  // The mark on the label: one drop of oil.
  grid.rect(15, 33, INK, 2); grid.rect(14, 34, INK, 4, 2); grid.rect(15, 36, INK, 2);
}
function coil(grid: FineGrid): void {
  grid.figure([layer(ellipse(15.5, 33, 13, 11), HEMP)], INK);
  for (const reach of [0.78, 0.55, 0.34]) for (let y = 20; y < 46; y++) for (let x = 0; x < T; x++) { const at = Math.hypot((x - 15.5) / 13, (y - 33) / 11); if (Math.abs(at - reach) < 0.045) grid.rect(x, y, HEMP[0]); }
  grid.figure([layer(ellipse(15.5, 33, 2.4, 2), [0x2b2028, 0x2b2028, 0x3a2b30, 0x3a2b30])], INK);
  for (const [x, y] of [[6, 27], [22, 25], [9, 40], [24, 37]] as const) grid.rect(x, y, HEMP[0], 2, 1);
}
/** Goods chalked over a shelf: the jar or the rope that belongs on it. */
const sign = (draw: (grid: FineGrid) => void): ThingArt => ({ draw: grid => {
  grid.figure([layer(box(4, 4, 27, 23), TIMBER), layer(box(7, 0, 8, 4), HEMP), layer(box(23, 0, 24, 4), HEMP)], INK); grid.rect(6, 6, 0x2f3a3f, 20, 16); draw(grid);
} });
function crate(grid: FineGrid): void {
  const one = (left: number, top: number, wide: number, high: number): void => {
    grid.rect(left, top, INK, wide, high); grid.rect(left + 1, top + 1, COPPER[2], wide - 2, high - 2); grid.rect(left + 1, top + 1, COPPER[3], wide - 2); 
    for (let y = top + 5; y < top + high - 2; y += 5) grid.rect(left + 2, y, COPPER[0], wide - 4);
    for (const x of [left + 1, left + wide - 5]) { grid.rect(x, top + 2, COPPER[1], 4, high - 3); grid.rect(x + 1, top + 3, INK); grid.rect(x + 1, top + high - 4, INK); }
  };
  one(0, 28, T, 19); one(3, 11, 25, 18); grid.rect(12, 34, PAPER[2], 8, 7); grid.rect(14, 36, 0x7a2f2c, 4, 3); grid.rect(12, 16, 0x5f3024, 7, 5); grid.rect(14, 17, COPPER[3], 3, 3);
}
function nets(grid: FineGrid): void {
  const heap: Ramp = [0x2c4648, 0x3a5b5c, 0x4a7170, 0x66918c];
  grid.figure([layer(ellipse(9, 38, 9.4, 8), heap), layer(ellipse(23, 38, 9, 8), heap), layer(ellipse(16, 32, 10, 9), heap)], INK);
  for (let y = 22; y < 47; y++) for (let x = 0; x < T; x++) { const color = grid.at(x, y); if (color === undefined || color === INK) continue; if ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) grid.rect(x, y, 0xc6d6b8); }
  for (const [x, y] of [[4, 35], [15, 25], [25, 34], [13, 41]] as const) grid.figure([layer(ellipse(x + 1.5, y + 1.5, 2.2, 2.2), [0x7a2f2c, 0xa5443a, 0xd2654d, 0xf0a184])], INK);
}
/** What the Counterfeiter leaves on a shelf: a crate that shivers, with its label upside down. */
function fake(grid: FineGrid, frame: number): void {
  const x = 3 + frame; const pale: Ramp = [0x4b6b62, 0x6a8f82, 0x8fb3a2, 0xbfdccb];
  grid.rect(x, 20, INK, 25, 25); grid.rect(x + 1, 21, pale[2], 23, 23); grid.rect(x + 1, 21, pale[3], 23, 2);
  for (const y of [28, 35]) grid.rect(x + 2, y, pale[0], 21);
  grid.rect(x + 7, 25, PAPER[2], 11, 13); grid.rect(x + 9, 33, INK, 7, 2); grid.rect(x + 11, 27, INK, 2, 7); grid.rect(x + 9, 29, INK, 5, 1);
  if (frame) { grid.rect(1, 24, pale[3], 1, 4); grid.rect(30, 36, pale[3], 1, 4); }
}
export const PORT_THINGS: Readonly<Record<string, ThingArt>> = {
  crates: { draw: crate }, nets: { draw: nets }, 'cargo-rope': { draw: coil }, oil: { draw: oil }, 'oil-icon': { draw: oil }, 'rope-icon': { draw: coil }, fake: { frames: 2, draw: fake },
  'shelf-top': sign(grid => { grid.figure([layer(ellipse(15.5, 15, 5, 5), PAPER), layer(box(13, 7, 18, 10), PAPER)], 0x2f3a3f); }),
  'shelf-middle': sign(grid => { grid.figure([layer(ellipse(15.5, 15, 5, 5), PAPER), layer(box(13, 7, 18, 10), PAPER)], 0x2f3a3f); }),
  'shelf-bottom': sign(grid => { grid.figure([layer(part(ellipse(15.5, 14, 7, 6.4), (x, y) => Math.hypot((x - 15.5) / 7, (y - 14) / 6.4) > 0.72 || Math.hypot(x - 15.5, y - 14) < 2.6), PAPER)], 0x2f3a3f); }),
  cart: { draw: grid => {
    grid.figure([layer(box(3, 26, 28, 39), DECK), layer(box(1, 23, 30, 26), TIMBER), layer(box(6, 8, 8, 24), TIMBER), layer(box(23, 8, 25, 24), TIMBER), layer(box(6, 7, 25, 10), TIMBER), layer(ellipse(8, 41, 5, 5), IRON), layer(ellipse(23, 41, 5, 5), IRON)], INK);
    for (const x of [8, 23]) grid.rect(x - 1, 40, BRASS[2], 3, 3); for (const x of [10, 16, 22]) grid.rect(x, 28, DECK[0], 1, 9);
  } },
  'counter-end': { draw: grid => { grid.figure([layer(box(2, 22, 29, 44), TIMBER), layer(box(0, 18, 31, 23), COPPER)], INK); grid.rect(6, 28, TIMBER[0], 20, 12); grid.rect(7, 29, TIMBER[3], 18, 1); grid.rect(14, 33, BRASS[2], 4, 3); } },
  crate: { draw: grid => { grid.figure([layer(box(7, 24, 24, 38), PAPER)], INK); grid.rect(10, 28, 0x7a2f2c, 5, 2); grid.rect(10, 28, 0x7a2f2c, 2, 7); grid.rect(13, 28, 0x7a2f2c, 2, 7); grid.rect(18, 28, 0x7a2f2c, 2, 7); grid.rect(17, 33, 0x7a2f2c, 5, 2); } },
  'crate-row': { draw: grid => { grid.figure([layer(box(0, 36, 31, 40), COPPER), layer(box(2, 41, 6, 45), TIMBER), layer(box(13, 41, 18, 45), TIMBER), layer(box(25, 41, 29, 45), TIMBER)], INK); } },
  post: { draw: grid => { grid.figure([layer(box(12, 6, 19, 45), [0x7a2f2c, 0xa5443a, 0xc65b48, 0xe58a6b]), layer(box(10, 42, 21, 46), GREY_STONE), layer(ellipse(15.5, 5, 5, 4), BRASS)], INK); for (const y of [14, 26, 36]) grid.rect(12, y, PAPER[3], 8, 5); } },
  splash: { draw: grid => { grid.figure([layer(part(ellipse(15.5, 40, 13, 5), (x, y) => Math.hypot((x - 15.5) / 13, (y - 40) / 5) > 0.55), [0x5a9aa2, 0x8fc0cc, 0xbfe0da, 0xffffff])], 0x2a5d6e); for (const [x, y] of [[5, 29], [15, 25], [25, 30]] as const) grid.rect(x, y, 0xdff2ee, 2, 5); } },
};
