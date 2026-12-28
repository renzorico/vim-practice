import type { PixelRect } from '../terrain/art.js';
import { box, ellipse, FINE_DETAIL, FINE_TILE, FineGrid, part, type Layer } from './grid.js';
import { thingFrames, thingSheet } from './tiles.js';

/** Sprites that stand taller than their tile: 20 by 24 field pixels, feet on the tile, head over the one behind. */
export const FIGURE_WIDTH = 40;
export const FIGURE_HEIGHT = 48;
/** Where the centre of the tile falls on the figure, from its top. */
export const FIGURE_ORIGIN_Y = 32 / FIGURE_HEIGHT;
/** Shapes are laid out on a 34 by 40 figure; this is where it sits on the sheet. */
const LEFT = 3;
const TOP = 4;

const INK = 0x1b1520;
const WHITE = 0xffffff;
const MOUTH = 0x8c4a35;
const BLUSH = 0xe58a6b;
const PAPER = 0xf6efd4;
const SKIN = [0xb8734f, 0xdc9a6c, 0xf0b98a, 0xf9d0a4] as const;
const HAIR = [0x3a2219, 0x55331f, 0x74482a, 0x96633a] as const;
const DARK_HAIR = [0x2b1d1a, 0x402a22, 0x5a3b2c, 0x76503a] as const;
const WHITE_HAIR = [0xa39d8c, 0xcfc8b2, 0xf0e9d2, 0xfffaea] as const;
const GOLD = [0xb5721c, 0xe09a24, 0xfabd2f, 0xffdf7a] as const;
const GREEN = [0x20433c, 0x2f6152, 0x418068, 0x62a383] as const;
const RED = [0x6e2a2a, 0x96392f, 0xbd5140, 0xdc7759] as const;
const BLUE = [0x23445a, 0x315f7a, 0x43809c, 0x68a5bb] as const;
const PAPER_RAMP = [0xb7a57e, 0xd9c9a2, 0xf0e4c6, 0xfffaea] as const;
const LEATHER = [0x2c1c17, 0x452c20, 0x5e3d2a, 0x7a5238] as const;
const WOOD = [0x4a3021, 0x6b4730, 0x8e6242, 0xb08256] as const;

const SAGE = [0x35493c, 0x4d6652, 0x6b866b, 0x8fa98a] as const;
const LINEN = [0x7d8a5a, 0x9fae72, 0xc0cd8f, 0xdce5b2] as const;
const RED_HAIR = [0x5e2418, 0x8a3a22, 0xb4542e, 0xd67a45] as const;
const RUST = [0x4f2a22, 0x733c2d, 0x97523a, 0xb8714f] as const;
const STEEL = [0x59637a, 0x78828f, 0xa2acb3, 0xd3d8d6] as const;
const CLOAK = [0x2b2d36, 0x444754, 0x646877, 0x858a99] as const;
const HOLLOW = 0x10121e;

type View = 'down' | 'up' | 'side';
/** 0 stands; 1 and 2 are the two steps of a walk. */
type Step = 0 | 1 | 2;

const LEG_BOTTOM = 38;
function legs(view: View, step: Step): readonly Layer[] {
  // Seen from the side the legs part; from the front one foot lifts.
  if (view === 'side') {
    const reach = step === 0 ? 0 : step === 1 ? 3 : -2;
    return [{ shape: box(17 + reach, 34, 21 + reach, LEG_BOTTOM - (step === 1 ? 1 : 0)), ramp: LEATHER }, { shape: box(12 - reach, 34, 16 - reach, LEG_BOTTOM), ramp: LEATHER }];
  }
  return [{ shape: box(10, 34, 14, LEG_BOTTOM - (step === 1 ? 3 : 0)), ramp: LEATHER }, { shape: box(18, 34, 22, LEG_BOTTOM - (step === 2 ? 3 : 0)), ramp: LEATHER }];
}
function arms(view: View, step: Step, coat: Layer['ramp']): readonly Layer[] {
  const swing = step === 0 ? 0 : step === 1 ? 2 : -2;
  if (view === 'side') return [{ shape: ellipse(16 + swing, 29, 2.6, 4), ramp: coat }, { shape: ellipse(16 + swing * 1.6, 33, 1.9, 1.7), ramp: SKIN }];
  return [{ shape: ellipse(8, 29 - swing / 2, 2.4, 4), ramp: coat }, { shape: ellipse(24, 29 + swing / 2, 2.4, 4), ramp: coat },
    { shape: ellipse(8, 33 - swing / 2, 1.8, 1.6), ramp: SKIN }, { shape: ellipse(24, 33 + swing / 2, 1.8, 1.6), ramp: SKIN }];
}

function tilde(view: View, step: Step, blown = false): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  const lift = step === 2 || blown ? 1.5 : step === 1 ? -0.5 : 0;
  const tail: readonly Layer[] = [{ shape: ellipse(27, 25 - lift / 2, 6, 2.4), ramp: GOLD }, { shape: ellipse(31, 27.5 - lift * 1.6, 2.6, 2), ramp: GOLD }];
  const face = ellipse(view === 'side' ? 12 : 17, 16.5, view === 'side' ? 7.4 : 8.4, 7);
  const fringe = part(face, (x, y) => view === 'side' ? y >= 12 + Math.max(0, x - 13) * 1.1 && x < 18 : y >= 12 + Math.abs(x - 13) * 0.32 && x < 27);
  grid.figure([
    ...(view === 'up' ? [] : tail), ...legs(view, step),
    { shape: box(8, 24, 24, 35, 0.22), ramp: GREEN }, ...arms(view, step, GREEN),
    { shape: ellipse(16, 13.5, 11, 10.5), ramp: HAIR }, { shape: ellipse(view === 'side' ? 18 : 15, 2.5, 3, 2.6), ramp: HAIR },
    ...(view === 'up' ? [] : [{ shape: fringe, ramp: SKIN }]),
    { shape: ellipse(16, 24, 9, 2.8), ramp: GOLD },
    // From behind, the end of the scarf hangs down the back.
    ...(view === 'up' ? [{ shape: box(18, 25, 22, 32 - Math.round(lift)), ramp: GOLD }] : []),
  ], INK, LEFT, TOP);
  const eye = (x: number): void => { grid.rect(LEFT + x, TOP + 16, INK, 2, 4); grid.rect(LEFT + x, TOP + 16, WHITE); };
  if (view === 'down') {
    eye(13); eye(20);
    grid.rect(LEFT + 11, TOP + 20, BLUSH, 2); grid.rect(LEFT + 22, TOP + 20, BLUSH, 2); grid.rect(LEFT + 16, TOP + 21, MOUTH, 3);
  } else if (view === 'side') {
    eye(9); grid.rect(LEFT + 13, TOP + 20, BLUSH, 2); grid.rect(LEFT + 6, TOP + 21, MOUTH, 3);
  }
  if (view !== 'side') grid.rect(LEFT + 11, TOP + 32, GREEN[0], view === 'up' ? 7 : 11);
  return grid;
}

/** `breath`: the second frame of someone standing still, one pixel lower from the shoulders up. */
function wren(breath: 0 | 1): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([
    // One boot on, and one foot without: Wren lost the other in the blank.
    { shape: box(10, 34, 14, 38), ramp: LEATHER }, { shape: box(18, 34, 22, 37), ramp: SKIN },
    { shape: box(8, 24, 24, 35, 0.2), ramp: RED }, { shape: ellipse(8, 29, 2.4, 4), ramp: RED }, { shape: ellipse(8, 33, 1.8, 1.6), ramp: SKIN },
    { shape: ellipse(25, 27, 3, 2.4), ramp: RED },
    { shape: box(28, 18, 31, 27), ramp: LEATHER }, { shape: box(28, 24, 34, 28), ramp: LEATHER }, { shape: ellipse(28, 26, 1.8, 1.8), ramp: SKIN },
    { shape: ellipse(16, 13.5 + breath, 10.4, 9.5), ramp: DARK_HAIR }, { shape: ellipse(12, 4.5 + breath, 3, 2), ramp: DARK_HAIR }, { shape: ellipse(19, 4.5 + breath, 3, 2), ramp: DARK_HAIR },
    { shape: part(ellipse(16, 16.5 + breath, 8, 7), (_, y) => y >= 11 + breath), ramp: SKIN },
  ], INK, LEFT, TOP);
  for (const x of [12, 19]) { grid.rect(LEFT + x, TOP + 15 + breath, INK, 2, 4); grid.rect(LEFT + x, TOP + 15 + breath, WHITE); }
  grid.rect(LEFT + 15, TOP + 20 + breath, MOUTH, 3, 2);
  grid.rect(LEFT + 16, TOP + 26, RED[0], 1, 9);
  return grid;
}

function gull(breath: 0 | 1): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([
    { shape: box(10, 34, 14, 38), ramp: LEATHER }, { shape: box(18, 34, 22, 38), ramp: LEATHER },
    // A landing net over the shoulder.
    { shape: box(28, 12, 29, 36), ramp: WOOD }, { shape: part(ellipse(28.5, 8, 5, 5.5), (x, y) => ((x - 28.5) / 3.6) ** 2 + ((y - 8) / 4.1) ** 2 > 1), ramp: WOOD },
    { shape: box(7, 23, 25, 35, 0.16), ramp: BLUE }, { shape: ellipse(8, 29, 2.4, 4), ramp: BLUE }, { shape: ellipse(26, 28, 3, 2.6), ramp: BLUE },
    { shape: ellipse(8, 33, 1.8, 1.6), ramp: SKIN }, { shape: ellipse(28.5, 28, 2, 1.8), ramp: SKIN },
    { shape: ellipse(16, 15 + breath, 10, 8.5), ramp: WHITE_HAIR }, { shape: ellipse(16, 16 + breath, 7.6, 6), ramp: SKIN },
    { shape: part(ellipse(16, 21.5 + breath, 7.6, 5), (x, y) => y > 19 + breath + Math.abs(x - 16) * -0.25 + 1), ramp: WHITE_HAIR },
    { shape: box(9, 4 + breath, 23, 9 + breath, -0.2), ramp: WHITE_HAIR }, { shape: box(6, 9 + breath, 26, 11 + breath), ramp: BLUE },
  ], INK, LEFT, TOP);
  for (const x of [12, 19]) grid.rect(LEFT + x, TOP + 14 + breath, INK, 2, 3);
  for (let mesh = 0; mesh < 3; mesh++) { grid.rect(LEFT + 26, TOP + 5 + mesh * 2, PAPER, 5); grid.rect(LEFT + 26 + mesh * 2, TOP + 5, PAPER, 1, 5); }
  grid.rect(LEFT + 16, TOP + 27, BLUE[0], 1, 8);
  return grid;
}

type Breath = 0 | 1;
const eyes = (grid: FineGrid, top: number, tall = 4): void => { for (const x of [12, 19]) { grid.rect(LEFT + x, TOP + top, INK, 2, tall); if (tall > 2) grid.rect(LEFT + x, TOP + top, WHITE); } };
const boots: readonly Layer[] = [{ shape: box(10, 34, 14, 38), ramp: LEATHER }, { shape: box(18, 34, 22, 38), ramp: LEATHER }];

/** Old and slow: a long robe, a longer beard, and a stick to lean on. */
function elder(breath: Breath): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([
    { shape: box(30, 14, 31, 38), ramp: WOOD }, { shape: part(ellipse(28.5, 14, 3.5, 3.5), (x, y) => y < 15 && ((x - 28.5) / 1.6) ** 2 + ((y - 14) / 1.6) ** 2 > 1), ramp: WOOD },
    { shape: box(6, 22, 26, 38, 0.2), ramp: SAGE }, { shape: ellipse(7, 29, 2.6, 4.5), ramp: SAGE }, { shape: ellipse(27, 27, 3.4, 2.6), ramp: SAGE },
    { shape: ellipse(7, 33.5, 1.8, 1.6), ramp: SKIN }, { shape: ellipse(30.5, 26.5, 1.9, 1.9), ramp: SKIN },
    { shape: ellipse(16, 13 + breath, 10, 9), ramp: WHITE_HAIR }, { shape: ellipse(16, 14 + breath, 7.6, 7), ramp: SKIN },
    { shape: part(ellipse(16, 21 + breath, 8, 10), (x, y) => y > 18 + breath && (y > 20 + breath || Math.abs(x - 16) > 3)), ramp: WHITE_HAIR },
  ], INK, LEFT, TOP);
  eyes(grid, 14 + breath, 3);
  grid.rect(LEFT + 11, TOP + 12 + breath, WHITE_HAIR[1], 4, 2); grid.rect(LEFT + 18, TOP + 12 + breath, WHITE_HAIR[1], 4, 2);
  grid.rect(LEFT + 14, TOP + 21 + breath, MOUTH, 4); grid.rect(LEFT + 15, TOP + 25 + breath, WHITE_HAIR[0], 1, 4);
  return grid;
}
/** At the well since dawn: red hair in a tail, sleeves up, a bucket on her arm. */
function mira(breath: Breath): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([
    { shape: ellipse(5.5, 17 + breath, 3, 7), ramp: RED_HAIR }, ...boots,
    { shape: box(7, 23, 25, 36, 0.24), ramp: BLUE }, { shape: ellipse(8, 28, 2.4, 3.6), ramp: PAPER_RAMP }, { shape: ellipse(25, 28, 2.6, 3.4), ramp: PAPER_RAMP },
    { shape: ellipse(8, 32.5, 1.8, 1.8), ramp: SKIN }, { shape: ellipse(27.5, 29.5, 1.9, 1.7), ramp: SKIN },
    { shape: box(24, 31, 34, 38, -0.12), ramp: WOOD },
    { shape: ellipse(16, 13 + breath, 10.6, 9.6), ramp: RED_HAIR },
    { shape: part(ellipse(16, 16 + breath, 8, 7), (x, y) => y >= 11 + breath + Math.abs(x - 20) * 0.3), ramp: SKIN },
  ], INK, LEFT, TOP);
  eyes(grid, 15 + breath);
  grid.rect(LEFT + 11, TOP + 20 + breath, BLUSH, 2); grid.rect(LEFT + 20, TOP + 20 + breath, BLUSH, 2); grid.rect(LEFT + 15, TOP + 21 + breath, MOUTH, 3);
  grid.rect(LEFT + 12, TOP + 27, PAPER_RAMP[2], 8, 9); grid.rect(LEFT + 12, TOP + 35, PAPER_RAMP[0], 8);
  grid.rect(LEFT + 24, TOP + 33, STEEL[1], 11); grid.rect(LEFT + 25, TOP + 31, 0x5b96ae, 8);
  return grid;
}
/** Knits a scarf every winter. This one is nearly done. */
function pell(breath: Breath): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([
    { shape: ellipse(16, 4 + breath, 5, 4), ramp: WHITE_HAIR }, ...boots,
    { shape: box(6, 22, 26, 37, 0.2), ramp: LINEN }, { shape: ellipse(8, 28, 3, 3.6), ramp: LINEN }, { shape: ellipse(24, 28, 3, 3.6), ramp: LINEN },
    { shape: box(18, 28, 23, 38), ramp: GOLD }, { shape: ellipse(16, 28.5, 7, 2.4), ramp: GOLD },
    { shape: ellipse(11, 29.5, 1.9, 1.7), ramp: SKIN }, { shape: ellipse(21, 29.5, 1.9, 1.7), ramp: SKIN },
    { shape: ellipse(16, 13 + breath, 10, 8.6), ramp: WHITE_HAIR },
    { shape: part(ellipse(16, 15.5 + breath, 8, 7.4), (x, y) => y >= 10 + breath + Math.abs(x - 16) * 0.35), ramp: SKIN },
  ], INK, LEFT, TOP);
  eyes(grid, 15 + breath, 2);
  for (const x of [10, 17]) { grid.rect(LEFT + x, TOP + 13 + breath, STEEL[1], 6); grid.rect(LEFT + x, TOP + 18 + breath, STEEL[1], 6); grid.rect(LEFT + x, TOP + 13 + breath, STEEL[1], 1, 6); grid.rect(LEFT + x + 5, TOP + 13 + breath, STEEL[1], 1, 6); }
  grid.rect(LEFT + 15, TOP + 20 + breath, MOUTH, 3);
  for (let row = 30; row < 38; row += 3) grid.rect(LEFT + 18, TOP + row, GOLD[0], 5);
  for (let step = 0; step < 7; step++) { grid.rect(LEFT + 9 + step, TOP + 29 - step, STEEL[3]); grid.rect(LEFT + 23 - step, TOP + 29 - step, STEEL[3]); }
  return grid;
}
/** The guard, at the end of a long shift: cap down, eyes half shut, a spear to hold him up. */
function bram(breath: Breath): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([
    { shape: box(3, 9, 4, 38), ramp: WOOD }, { shape: part(ellipse(3.5, 5, 3, 6), (_, y) => y < 9), ramp: STEEL }, ...boots,
    { shape: box(7, 22, 26, 35, 0.1), ramp: RUST }, { shape: ellipse(6.5, 27, 3, 2.8), ramp: RUST }, { shape: ellipse(26, 29, 2.8, 4.4), ramp: RUST },
    { shape: ellipse(4, 26.5, 2, 1.9), ramp: SKIN }, { shape: ellipse(26, 34, 1.9, 1.7), ramp: SKIN },
    { shape: ellipse(16, 14.5 + breath, 10, 8.8), ramp: DARK_HAIR }, { shape: ellipse(16, 16 + breath, 8, 6.6), ramp: SKIN },
    { shape: part(ellipse(16, 20 + breath, 7.6, 4.4), (x, y) => y > 20 + breath || Math.abs(x - 16) > 5), ramp: DARK_HAIR },
    { shape: part(ellipse(16, 11 + breath, 10.6, 9), (_, y) => y < 11 + breath), ramp: STEEL }, { shape: box(4, 11 + breath, 28, 12 + breath), ramp: STEEL },
  ], INK, LEFT, TOP);
  for (const x of [12, 19]) { grid.rect(LEFT + x - 1, TOP + 15 + breath, SKIN[0], 4); grid.rect(LEFT + x, TOP + 16 + breath, INK, 2, 2); }
  grid.rect(LEFT + 15, TOP + 21 + breath, MOUTH, 3);
  grid.rect(LEFT + 9, TOP + 30, LEATHER[0], 16, 2); grid.rect(LEFT + 15, TOP + 29, GOLD[2], 3, 4);
  return grid;
}
/** What unwrites the world, as the intro tells it: a tall cloak with nobody inside, and a pen for a staff. */
function unwriter(): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([
    { shape: box(30, 10, 31, 43), ramp: WOOD }, { shape: part(ellipse(31, 5, 4, 9), (x, y) => x - 31 < (12 - y) * 0.6), ramp: WHITE_HAIR },
    { shape: box(3, 16, 29, 43, 0.3), ramp: CLOAK }, { shape: ellipse(26, 23, 5, 3), ramp: CLOAK },
    { shape: part(ellipse(16, 11, 9, 12), (x, y) => y > 1 + Math.abs(x - 16) * 0.5), ramp: CLOAK },
  ], INK, LEFT, 2);
  for (let y = 7; y < 19; y++) for (let x = 9; x < 24; x++) if (ellipse(16, 12.5, 6, 6.5).has(x, y)) grid.rect(LEFT + x, y + 2, HOLLOW);
  for (const x of [12, 18]) grid.rect(LEFT + x, 14, 0xd3d8d6, 2, 2);
  for (const x of [11, 16, 21]) grid.rect(LEFT + x, 30, CLOAK[0], 1, 14);
  return grid;
}

function note(): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure([{ shape: box(15, 22, 18, 38), ramp: WOOD },
    { shape: box(6, 6, 27, 26), ramp: [0xd6cba8, 0xeae0c2, 0xf6efd4, 0xfffbec] }], INK, LEFT, TOP);
  for (const [line, width] of [[10, 15], [14, 16], [18, 12], [22, 8]] as const) grid.rect(LEFT + 9, TOP + line, 0x594332, width);
  grid.rect(LEFT + 15, TOP + 7, RED[2], 3, 2);
  return grid;
}

/** Frame order is `playerFrame`'s: two down, two down steps, up and its steps, left and its steps. */
const TILDE_FRAMES: readonly (() => FineGrid)[] = [
  () => tilde('down', 0), () => tilde('down', 0, true), () => tilde('down', 1), () => tilde('down', 2),
  () => tilde('up', 0), () => tilde('up', 1), () => tilde('up', 2),
  () => tilde('side', 0), () => tilde('side', 1), () => tilde('side', 2),
];
const FIGURES: Readonly<Record<string, readonly (() => FineGrid)[]>> = {
  player: TILDE_FRAMES, wren: [() => wren(0), () => wren(1)], gull: [() => gull(0), () => gull(1)], note: [note],
  elder: [() => elder(0), () => elder(1)], mira: [() => mira(0), () => mira(1)], pell: [() => pell(0), () => pell(1)], bram: [() => bram(0), () => bram(1)],
};
/** A standing thing on the same sheet as the people, its tile under theirs. */
function prop(sprite: string, frame: number): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.paste(thingSheet(sprite, frame), -(FIGURE_WIDTH - FINE_TILE) / 2, 0);
  return grid;
}
/** How many frames a sprite has in fine pixels; none for a sprite still drawn in the old ones. */
export function figureFrames(sprite: string): number {
  return Object.hasOwn(FIGURES, sprite) ? FIGURES[sprite]?.length ?? 0 : thingFrames(sprite);
}
const drawn = new Map<string, readonly PixelRect[]>();
export function figureArt(sprite: string, frame: number): readonly PixelRect[] {
  const count = figureFrames(sprite);
  if (count === 0) return [];
  const key = `${sprite}:${frame % count}`;
  let art = drawn.get(key);
  if (!art) { art = (Object.hasOwn(FIGURES, sprite) ? FIGURES[sprite]?.[frame % count]?.() : prop(sprite, frame % count))?.rects() ?? []; drawn.set(key, art); }
  return art;
}
/** Only for pictures: on the field the Unwriter still has the old pixels. */
export const unwriterArt = (): readonly PixelRect[] => unwriter().rects();
/** The figure's top left corner, in field pixels from its tile's. */
export const FIGURE_OFFSET = { x: (FINE_TILE - FIGURE_WIDTH) / 2 / FINE_DETAIL, y: (FINE_TILE - FIGURE_HEIGHT) / FINE_DETAIL } as const;
