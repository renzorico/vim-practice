import type { PixelRect } from '../terrain/art.js';
import { box, ellipse, FINE_DETAIL, FINE_TILE, FineGrid, part, type Layer } from './grid.js';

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
const LEATHER = [0x2c1c17, 0x452c20, 0x5e3d2a, 0x7a5238] as const;
const WOOD = [0x4a3021, 0x6b4730, 0x8e6242, 0xb08256] as const;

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
};
/** How many frames a sprite has in fine pixels; none for a sprite still drawn in the old ones. */
export function figureFrames(sprite: string): number {
  return Object.hasOwn(FIGURES, sprite) ? FIGURES[sprite]?.length ?? 0 : 0;
}
const drawn = new Map<string, readonly PixelRect[]>();
export function figureArt(sprite: string, frame: number): readonly PixelRect[] {
  const count = figureFrames(sprite);
  if (count === 0) return [];
  const key = `${sprite}:${frame % count}`;
  let art = drawn.get(key);
  if (!art) { art = FIGURES[sprite]?.[frame % count]?.().rects() ?? []; drawn.set(key, art); }
  return art;
}
/** The figure's top left corner, in field pixels from its tile's. */
export const FIGURE_OFFSET = { x: (FINE_TILE - FIGURE_WIDTH) / 2 / FINE_DETAIL, y: (FINE_TILE - FIGURE_HEIGHT) / FINE_DETAIL } as const;
