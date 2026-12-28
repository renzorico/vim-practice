import { box, ellipse, part, type FineGrid, type Ramp } from './grid.js';
import { INK, T } from './ground.js';
import { boards, BRASS, bricks, IRON, layer, PAPER, specks, wall, WINE, type FloorArt, type ThingArt } from './kit.js';

type Next = (limit: number) => number;
type Paint = (grid: FineGrid, next: Next) => void;
const OAK: Ramp = [0x3f2a22, 0x5a3b2c, 0x75503a, 0x9a6d4c];
const PARQUET: Ramp = [0x8f6b47, 0xb48c5e, 0xc49c6b, 0xdcb886];
const VAULT: Ramp = [0x8c8478, 0xaaa294, 0xb9b1a2, 0xd6cfc0];
const BACK = { base: 0x2a1c1d, dark: 0x201517, light: 0x36262a } as const;
const COVERS: readonly Ramp[] = [WINE, [0x23385a, 0x30507a, 0x44699a, 0x6f95c0], [0x23443a, 0x33604f, 0x477e66, 0x74a688], [0x6d4a1f, 0x93682b, 0xb98a3c, 0xdfb765]];
const DUST: Ramp = [0x7d7a78, 0x9e9a94, 0xbab6ad, 0xdcd9cf];

const plain = (art: Paint, shaded = true): FloorArt => ({ shaded, draw: (grid, _, next) => art(grid, next) });
const dim = (art: Paint): FloorArt => ({ draw: (grid, _, next) => { art(grid, next); grid.shade(0, 0, 0.58, T, T); } });
const parquet: Paint = (grid, next) => boards(grid, PARQUET, 0x8a6643, 8, next);
const vault: Paint = (grid, next) => { bricks(grid, VAULT, 0x8d8577, 32, 16, next); specks(grid, [0xa79f91, 0xcac3b4], 8, 2, next); };

/** The inside of a shelf with nothing on it: a dark back, and the board everything stands on. */
const shelf: Paint = grid => {
  grid.rect(0, 0, BACK.base, T, T); grid.rect(0, 0, BACK.dark, T, 5);
  for (const x of [7, 23]) grid.rect(x, 5, BACK.light, 1, 21);
  grid.rect(0, 26, OAK[3], T, 2); grid.rect(0, 28, OAK[2], T, 2); grid.rect(0, 30, OAK[0], T, 2);
};
function spine(grid: FineGrid, x: number, top: number, wide: number, bottom: number, tones: Ramp, bands: readonly number[]): void {
  grid.rect(x, top, INK, wide, bottom - top); grid.rect(x + 1, top + 1, tones[2], wide - 2, bottom - top - 1);
  grid.rect(x + 1, top + 1, tones[3], 1, bottom - top - 1); grid.rect(x + wide - 2, top + 1, tones[0], 1, bottom - top - 1);
  for (const y of bands) { grid.rect(x + 1, y, BRASS[2], wide - 2); grid.rect(x + 1, y + 1, tones[0], wide - 2); }
}
const book: FloorArt = { shaded: false, draw: (grid, { seed }, next) => {
  shelf(grid, next); const tones = COVERS[seed % 3] ?? COVERS[0] ?? WINE;
  spine(grid, 1, 4 + next(2), 11, 26, tones, [9, 20]); spine(grid, 12, 3 + next(3), 9, 26, tones, [12]); spine(grid, 21, 5 + next(2), 10, 26, tones, [8, 22]);
  grid.rect(4, 13, PAPER[2], 5, 4); grid.rect(24, 14, PAPER[2], 4, 3);
} };
const bookend: Paint = (grid, next) => {
  shelf(grid, next);
  grid.rect(2, 6, INK, 8, 21); grid.rect(3, 7, BRASS[2], 6, 19); grid.rect(3, 7, BRASS[3], 2, 19); grid.rect(7, 7, BRASS[0], 2, 19);
  grid.rect(3, 22, INK, 20, 5); grid.rect(4, 23, BRASS[2], 18, 3); grid.rect(4, 23, BRASS[3], 18); grid.rect(4, 12, INK, 4, 4); grid.rect(5, 13, BRASS[3], 2, 2);
};
const post: Paint = (grid, next) => {
  shelf(grid, next);
  grid.rect(5, 0, INK, 22, T); grid.rect(6, 0, OAK[2], 20, T); grid.rect(6, 0, OAK[3], 3, T); grid.rect(22, 0, OAK[0], 4, T); grid.rect(12, 5, OAK[1], 8, 18); grid.rect(12, 5, OAK[0], 8); grid.rect(12, 5, OAK[0], 1, 18);
  for (const y of [1, 25]) { grid.rect(6, y, BRASS[2], 20, 2); grid.rect(6, y, BRASS[3], 20); }
};
/** A run of dust is one word, so it lies as one drift: only its two ends slope. */
const drift = (left: boolean, right: boolean): FloorArt => ({ shaded: false, draw: (grid, { seed }, next) => {
  shelf(grid, next);
  for (let x = 0; x < T; x++) {
    const slope = Math.max(left ? 11 - x : 0, right ? x - 20 : 0, 0);
    const top = Math.min(25, 11 + slope + Math.round(Math.sin((x + seed * 8) / T * Math.PI * 4) * 1.4));
    grid.rect(x, top - 1, 0x5b5856); grid.rect(x, top, DUST[2], 1, 26 - top); grid.rect(x, top, DUST[3], 1, 2);
    if (top < 22) grid.rect(x, 22, DUST[1], 1, 4);
  }
  for (let clump = 0; clump < 6; clump++) { const x = 4 + next(22); const y = 15 + next(8); if (grid.at(x, y) === DUST[2]) { grid.rect(x, y, DUST[1], 3); grid.rect(x, y - 1, DUST[3], 2); } }
  grid.rect(6 + next(16), 4 + next(3), DUST[1], 1, 1);
} });
const gallery: Paint = (grid, next) => {
  grid.rect(0, 0, BACK.base, T, 9);
  for (let x = 3; x < T; x += 8) { grid.rect(x, 2, INK, 3, 9); grid.rect(x + 1, 2, OAK[3], 1, 9); }
  grid.rect(0, 0, INK, T, 4); grid.rect(0, 1, BRASS[2], T, 2); grid.rect(0, 1, BRASS[3], T);
  // The runner of a long carpet over the boards.
  boards(grid, PARQUET, 0x8a6643, 8, next, 10); grid.rect(0, 14, WINE[1], T, 13); grid.rect(0, 14, BRASS[2], T); grid.rect(0, 26, BRASS[2], T);
  for (let x = 4; x < T; x += 8) { grid.rect(x, 19, WINE[3], 3, 3); grid.rect(x + 1, 18, WINE[3], 1, 5); }
};
const wainscot = (niche: boolean): FloorArt => wall({ rim: 0xc99c6d, top: (grid, next) => { grid.rect(0, 0, 0x35232a, T, T); specks(grid, [0x3f2b31, 0x2c1d24], 12, 5, next); },
  face: (grid, from) => {
    grid.rect(0, from, OAK[2], T, T - from);
    if (niche) { grid.rect(5, from + 2, INK, 22, 14); grid.rect(6, from + 3, BACK.base, 20, 12); for (const [index, x] of [6, 10, 14, 18, 22].entries()) spine(grid, x, from + 4 + index % 2, 4, from + 15, COVERS[index % 3] ?? WINE, []); }
    else for (const x of [0, 16]) { grid.rect(x + 1, from + 3, OAK[0], 14, 12); grid.rect(x + 2, from + 4, OAK[1], 12, 11); grid.rect(x + 2, from + 14, OAK[3], 13); }
    grid.rect(0, T - 3, OAK[0], T, 3); grid.rect(0, T - 3, OAK[3], T);
  } });
const pillar: Paint = (grid, next) => {
  parquet(grid, next); grid.rect(6, 0, INK, 20, T); grid.rect(7, 0, 0xd9c49c, 18, T); grid.rect(7, 0, 0xf5e8c8, 4, T); grid.rect(20, 0, 0xa98d66, 5, T);
  for (const x of [13, 17]) { grid.rect(x, 0, 0xb89d75, 1, T); grid.rect(x + 1, 0, 0xf5e8c8, 1, T); }
};
/** A brass ring hinged open: it has to read as the bracket it is. */
const shackle = (open: boolean): FloorArt => ({ draw: (grid, _, next) => {
  parquet(grid, next);
  for (let pass = 0; pass < 2; pass++) for (let y = 2; y < 30; y++) for (let x = 2; x < 26; x++) {
    const reach = Math.hypot((x - 22) / 15, (y - 15.5) / 14); if (x > 21) continue;
    const at = open ? x : T - 1 - x;
    if (pass === 0 ? reach > 0.6 && reach < 1.06 : reach > 0.68 && reach < 0.98) grid.rect(at, y, pass === 0 ? INK : reach > 0.9 ? BRASS[open ? 3 : 1] : reach < 0.75 ? BRASS[open ? 0 : 3] : BRASS[2]);
  }
} });
const STEEL: Ramp = [0x59637a, 0x8a94a6, 0xb6bec9, 0xe6eaee];
const chain: Paint = (grid, next) => {
  parquet(grid, next); grid.shade(0, 21, 0.75, T, 3);
  for (const x of [0, 16]) for (let y = 8; y < 24; y++) for (let across = 0; across < 16; across++) {
    const reach = Math.hypot((across - 7.5) / 8, (y - 15.5) / 7); if (reach > 1.02 || reach < 0.42) continue;
    grid.rect(x + across, y, reach > 0.9 || reach < 0.52 ? INK : y < 12 ? STEEL[3] : y < 18 ? STEEL[2] : STEEL[1]);
  }
  for (const x of [13, 29]) { grid.rect(x, 13, INK, 6, 6); grid.rect(x, 14, STEEL[2], 6, 4); grid.rect(x, 14, STEEL[3], 6); } grid.rect(0, 14, STEEL[2], 3, 4); grid.rect(0, 14, STEEL[3], 3); grid.rect(0, 13, INK, 3); grid.rect(0, 18, INK, 3);
};
/** One long shelf of bound rows: its colour is what tells it from the next. */
const stack = (tones: Ramp, wide: number, band: readonly number[]): FloorArt => ({ shaded: false, joins: cell => [cell.near(-1, 0) === cell.sprite, cell.near(1, 0) === cell.sprite], draw: (grid, cell, next) => {
  grid.rect(0, 0, BACK.dark, T, T); const first = cell.near(-1, 0) !== cell.sprite;
  for (let x = 0; x < T; x += wide) spine(grid, x, (first ? 8 : 4) + next(3), wide, 27, tones, band);
  if (first) { grid.rect(0, 0, INK, T, 6); grid.rect(0, 1, OAK[3], T, 2); grid.rect(0, 3, OAK[2], T, 2); }
  grid.rect(0, 27, INK, T); grid.rect(0, 28, OAK[3], T, 2); grid.rect(0, 30, OAK[1], T, 2);
} });
const rail: Paint = (grid, next) => {
  parquet(grid, next); grid.shade(0, 22, 0.75, T, 4);
  for (const x of [4, 20]) { grid.rect(x, 8, INK, 6, 20); grid.rect(x + 1, 8, OAK[2], 4, 19); grid.rect(x + 1, 8, OAK[3], 1, 19); }
  grid.rect(0, 9, INK, T, 8); grid.rect(0, 10, BRASS[2], T, 6); grid.rect(0, 10, BRASS[3], T, 2); grid.rect(0, 14, BRASS[0], T, 2);
};
const steelwall = wall({ rim: 0xe0c48c, top: (grid, next) => bricks(grid, [0x3d3338, 0x463a40, 0x4c4046, 0x564950], 0x392f34, 16, 16, next), face: (grid, from, next) => {
  bricks(grid, [0x6d6258, 0x8b7f72, 0x9b8f81, 0xbbb0a1], 0x635950, 16, 10, next, from);
  grid.rect(0, from + 7, INK, T, 6); grid.rect(0, from + 8, IRON[2], T, 4); grid.rect(0, from + 8, IRON[3], T); for (const x of [5, 21]) { grid.rect(x, from + 9, INK, 3, 2); grid.rect(x, from + 9, BRASS[3], 2, 1); }
} });
const lock = (left: boolean): FloorArt => ({ draw: (grid, _, next) => {
  vault(grid, next); const flip = (x: number, wide: number): number => left ? x : T - x - wide;
  for (const [x, y, wide, high] of [[7, 3, 9, 27], [7, 3, 20, 8], [7, 22, 20, 8]] as const) grid.rect(flip(x, wide), y, INK, wide, high);
  for (const [x, y, wide, high] of [[8, 4, 7, 25], [8, 4, 18, 6], [8, 23, 18, 6]] as const) { grid.rect(flip(x, wide), y, IRON[2], wide, high); grid.rect(flip(x, wide), y, IRON[3], wide, 2); }
  grid.rect(flip(9, 3), 8, IRON[3], 3, 14); for (const y of [6, 25]) grid.rect(flip(20, 3), y, BRASS[2], 3, 2);
} });
const ribbon = (grid: FineGrid, from: number, to: number): void => { grid.rect(from, 11, INK, to - from, 11); grid.rect(from, 12, BRASS[2], to - from, 9); grid.rect(from, 12, BRASS[3], to - from, 2); grid.rect(from, 19, BRASS[1], to - from, 2); };
const seal = (left: boolean): FloorArt => ({ draw: (grid, _, next) => {
  vault(grid, next); ribbon(grid, left ? 20 : 0, left ? T : 12);
  const cx = left ? 14.5 : 16.5; grid.figure([layer(ellipse(cx, 16, 12, 12), WINE), layer(ellipse(cx, 16, 8, 8), WINE)], INK);
  // Pressed into the wax: the curly bracket it is.
  for (const [x, y, wide, high] of [[2, 9, 4, 2], [1, 10, 2, 5], [-1, 15, 3, 2], [1, 17, 2, 5], [2, 21, 4, 2]] as const) grid.rect(left ? Math.round(cx) - 2 + x : Math.round(cx) + 2 - x - wide, y, 0xf0c9a0, wide, high);
} });
const keys: Paint = (grid, next) => {
  vault(grid, next); grid.shade(9, 25, 0.75, 16, 3);
  grid.figure([layer(part(ellipse(15.5, 9, 7, 6.4), (x, y) => Math.hypot((x - 15.5) / 3.4, (y - 9) / 3) > 1), BRASS), layer(box(14, 15, 17, 27), BRASS), layer(box(17, 20, 21, 22), BRASS), layer(box(17, 25, 22, 27), BRASS)], INK);
};
const strip = (grid: FineGrid, from = 0, to = T): void => { grid.rect(from, 5, INK, to - from, 22); grid.rect(from, 6, PAPER[2], to - from, 20); grid.rect(from, 6, PAPER[3], to - from, 2); grid.rect(from, 24, PAPER[0], to - from, 2); };
/** The pointed end of a paper tag, with its < or > in ink. */
const tag = (left: boolean): FloorArt => ({ draw: (grid, _, next) => {
  vault(grid, next);
  for (let y = 5; y < 27; y++) {
    const from = Math.round(Math.abs(y - 15.5) * 0.8); const at = (x: number, wide: number): number => left ? x : T - x - wide;
    grid.rect(at(from, 1), y, INK); grid.rect(at(from + 1, T - from - 1), y, y === 5 || y === 26 ? INK : y < 8 ? PAPER[3] : y > 23 ? PAPER[0] : PAPER[2], T - from - 1);
    if (y > 7 && y < 24) grid.rect(at(from + 7, 4), y, INK, 4);
  }
} });
const label: Paint = (grid, next) => {
  vault(grid, next); strip(grid);
  for (let y = 10; y < 22; y++) { const step = (y - 10) / 11; for (const x of [6 + step * 4, 14 - step * 3, 14 + step * 4, 23 - step * 4]) grid.rect(Math.round(x), y, INK, 3); }
};
const slash: Paint = (grid, next) => { vault(grid, next); strip(grid); for (let y = 8; y < 24; y++) grid.rect(Math.round(22 - (y - 8) * 0.75), y, INK, 4); };
const wax: Paint = (grid, next) => { vault(grid, next); strip(grid); grid.figure([layer(ellipse(15.5, 16, 10, 9), WINE), layer(ellipse(15.5, 15.5, 6, 5.4), [0x702a36, 0x963a45, 0xaf4b50, 0xd97b74])], INK); };
const clause = (ink?: (grid: FineGrid, next: Next) => void): FloorArt => ({ shaded: false, draw: (grid, _, next) => { grid.rect(0, 0, BACK.dark, T, T); strip(grid); ink?.(grid, next); } });
const table: Paint = (grid, next) => {
  vault(grid, next); grid.rect(1, 5, INK, 30, 25); grid.rect(2, 6, OAK[3], 28, 15); grid.rect(2, 6, 0xbb8a63, 28, 2); grid.rect(2, 21, OAK[1], 28, 8);
  grid.rect(6, 8, INK, 17, 12); grid.rect(7, 8, PAPER[3], 15, 11); for (const y of [10, 12, 14]) grid.rect(9, y, 0x7a6a50, 10); grid.rect(17, 16, WINE[2], 3, 3); grid.rect(25, 9, INK, 4, 6); grid.rect(26, 10, 0x30507a, 2, 4);
};
export const LIBRARY_FLOORS: Readonly<Record<string, FloorArt>> = {
  gallery: plain(gallery, false), 'library-wall': wainscot(false), 'reading-wall': wainscot(true), 'shelf-post': plain(post, false), 'shelf-gap': plain(shelf, false), 'shelf-empty': plain(shelf, false),
  book, bookend: plain(bookend, false), 'library-dust': drift(true, true), 'library-dust-left': drift(true, false), 'library-dust-middle': drift(false, false), 'library-dust-right': drift(false, true),
  'reading-floor': plain(parquet), 'reading-bare': dim(parquet), 'reading-post': plain(pillar, false), 'shackle-open-left': shackle(true), 'shackle-open-right': shackle(false), chain: plain(chain),
  'archive-aisle': plain(parquet), 'aisle-bare': dim(parquet), 'archive-rail': plain(rail),
  'misfiled-shelf': stack(WINE, 8, [12, 22]), 'atlas-shelf': stack(COVERS[1] ?? WINE, 16, [11, 14, 22]), 'bible-shelf': stack([0x4a2f1c, 0x6b472a, 0x8c6238, 0xb98a55], 8, [23]),
  'vault-floor': plain(vault), 'vault-bare': dim(vault), 'vault-wall': steelwall, 'lock-left': lock(true), 'lock-right': lock(false), 'seal-left': seal(true), 'seal-right': seal(false),
  'seal-ribbon': plain((grid, next) => { vault(grid, next); ribbon(grid, 0, T); for (const x of [6, 22]) grid.rect(x, 12, WINE[2], 3, 9); }), keys: plain(keys),
  'tag-open': tag(true), 'tag-close': tag(false), 'tag-slash': plain(slash), 'tag-label': plain(label), wax: plain(wax), 'notary-desk': plain(table),
  'clause-quote': clause(grid => { for (const x of [11, 18]) { grid.rect(x, 9, WINE[1], 4, 5); grid.rect(x + 1, 14, WINE[1], 2, 3); } }), 'clause-gap': clause(),
  'clause-text': clause((grid, next) => { for (const y of [10, 15, 20]) { grid.rect(3, y, 0x4a3b30, 10 + next(5), 2); grid.rect(18, y, 0x4a3b30, 6 + next(6), 2); } }),
};
const column = (grid: FineGrid): void => {
  grid.figure([layer(box(9, 10, 22, 41), OAK), layer(box(5, 40, 26, 46), OAK), layer(box(5, 4, 26, 9), OAK)], INK);
  for (const y of [11, 37]) { grid.rect(9, y, BRASS[2], 14, 2); grid.rect(9, y, BRASS[3], 14); }
};
const shards = (tones: Ramp): ThingArt => ({ draw: grid => { for (const [x, y, wide] of [[4, 24, 4], [12, 20, 3], [21, 25, 5], [8, 33, 5], [17, 34, 3], [25, 38, 4], [5, 41, 3], [14, 42, 5]] as const) { grid.rect(x, y, INK, wide + 1, 4); grid.rect(x, y, tones[2], wide, 3); grid.rect(x, y, tones[3], wide); } } });
export const LIBRARY_THINGS: Readonly<Record<string, ThingArt>> = {
  'archive-post': { draw: column },
  'reading-door': { draw: grid => {
    grid.figure([layer(box(3, 4, 28, 46), OAK)], INK); grid.rect(6, 8, OAK[0], 20, 38); grid.rect(7, 9, OAK[2], 18, 37);
    for (const y of [12, 29]) for (const x of [9, 18]) { grid.rect(x, y, OAK[0], 6, 13); grid.rect(x + 1, y + 1, OAK[3], 5, 12); grid.rect(x + 2, y + 2, OAK[1], 3, 10); }
    grid.rect(22, 26, BRASS[3], 2, 3);
  } },
  'vault-door': { draw: grid => {
    grid.figure([layer(box(1, 6, 30, 46), IRON)], INK); grid.rect(4, 10, IRON[0], 24, 33); grid.rect(5, 11, IRON[2], 22, 31); for (const x of [2, 28]) for (const y of [9, 20, 31, 42]) grid.rect(x, y, BRASS[2], 2, 2);
    grid.figure([layer(part(ellipse(15.5, 26, 8, 8), (x, y) => Math.hypot(x - 15.5, y - 26) > 5.4 || Math.abs(x - 15.5) < 1.2 || Math.abs(y - 26) < 1.2), BRASS)], INK);
  } },
  catalogue: { draw: grid => {
    grid.figure([layer(box(1, 14, 30, 45), OAK), layer(box(0, 11, 31, 14), OAK)], INK);
    for (let row = 0; row < 4; row++) for (const x of [3, 17]) { const y = 17 + row * 7; grid.rect(x, y, OAK[0], 12, 6); grid.rect(x + 1, y + 1, OAK[3], 10, 4); grid.rect(x + 3, y + 1, PAPER[2], 6, 2); grid.rect(x + 5, y + 3, BRASS[3], 2, 2); }
  } },
  'filed-stamp': { draw: grid => { grid.figure([layer(box(3, 36, 28, 45), PAPER), layer(ellipse(15.5, 18, 5, 5), OAK), layer(box(13, 22, 18, 31), OAK), layer(box(8, 31, 23, 36), WINE)], INK); grid.rect(7, 40, WINE[2], 17, 2); } },
  'dust-puff': { draw: grid => grid.figure([layer(ellipse(10, 34, 6, 5), DUST), layer(ellipse(21, 35, 6.4, 5), DUST), layer(ellipse(15.5, 28, 6, 5.4), DUST)], 0x5b5856) },
  dust: { draw: grid => grid.figure([layer(ellipse(9, 32, 5, 4.4), DUST), layer(ellipse(22, 33, 5, 4.4), DUST), layer(ellipse(15.5, 27, 5, 4.4), DUST), layer(ellipse(16, 38, 4, 3), DUST)], 0x5b5856) },
  'chain-clatter': shards(STEEL), 'lock-shards': shards(BRASS),
  'wax-melt': { draw: grid => { grid.figure([layer(ellipse(15.5, 40, 12, 4), WINE), layer(ellipse(15.5, 36, 6, 4), WINE)], INK); grid.rect(11, 34, WINE[3], 4, 2); } },
};
