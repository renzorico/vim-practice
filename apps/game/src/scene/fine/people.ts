import type { PixelRect } from '../terrain/art.js';
import { BLUSH, CLOAK, drawPerson, GOLD, GREEN, HAIR, HOLLOW, INK, LEATHER, MOUTH, PAPER, personOf, RED, RUST, scaled, SKIN, WHITE, WHITE_HAIR, WOOD, type Breath, type Mood } from './cast.js';
import { box, ellipse, FINE_DETAIL, FINE_TILE, FineGrid, part, type Layer, type Ramp, type Shape } from './grid.js';
import { thingFrames, thingSheet } from './tiles.js';

/** Sprites that stand taller than their tile: 20 by 24 field pixels, feet on the tile, head over the one behind. */
export const FIGURE_WIDTH = 40;
export const FIGURE_HEIGHT = 48;
/** Where the centre of the tile falls on the figure, from its top. */
export const FIGURE_ORIGIN_Y = 32 / FIGURE_HEIGHT;
/** Shapes are laid out on a 34 by 40 figure; this is where it sits on the sheet. */
const LEFT = 3;
const TOP = 4;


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

function tildeLayers(view: View, step: Step, blown: boolean): readonly Layer[] {
  const lift = step === 2 || blown ? 1.5 : step === 1 ? -0.5 : 0;
  const tail: readonly Layer[] = [{ shape: ellipse(27, 25 - lift / 2, 6, 2.4), ramp: GOLD }, { shape: ellipse(31, 27.5 - lift * 1.6, 2.6, 2), ramp: GOLD }];
  const face = ellipse(view === 'side' ? 12 : 17, 16.5, view === 'side' ? 7.4 : 8.4, 7);
  const fringe = part(face, (x, y) => view === 'side' ? y >= 12 + Math.max(0, x - 13) * 1.1 && x < 18 : y >= 12 + Math.abs(x - 13) * 0.32 && x < 27);
  return [
    ...(view === 'up' ? [] : tail), ...legs(view, step),
    { shape: box(8, 24, 24, 35, 0.22), ramp: GREEN }, ...arms(view, step, GREEN),
    { shape: ellipse(16, 13.5, 11, 10.5), ramp: HAIR }, { shape: ellipse(view === 'side' ? 18 : 15, 2.5, 3, 2.6), ramp: HAIR },
    ...(view === 'up' ? [] : [{ shape: fringe, ramp: SKIN }]),
    { shape: ellipse(16, 24, 9, 2.8), ramp: GOLD },
    // From behind, the end of the scarf hangs down the back.
    ...(view === 'up' ? [{ shape: box(18, 25, 22, 32 - Math.round(lift)), ramp: GOLD }] : []),
  ];
}
/** Tilde at any size, for a picture seen from close by. Always turned to the viewer or to the left. */
export function drawTilde(grid: FineGrid, size: number, left: number, top: number, view: 'down' | 'up' | 'side', step: Step = 0): void {
  grid.figure(tildeLayers(view, step, false).map(({ shape, ramp }) => ({ shape: scaled(shape, size, 0, 0), ramp })), INK, left, top);
  const pen = (x: number, y: number, color: number, width: number, height: number): void =>
    grid.rect(left + Math.round(x * size), top + Math.round(y * size), color, Math.max(1, Math.round(width * size)), Math.max(1, Math.round(height * size)));
  if (view === 'up') return;
  for (const x of view === 'down' ? [13, 20] : [9]) { pen(x, 16, INK, 2, 4); pen(x, 16, WHITE, 1, 1); }
  for (const x of view === 'down' ? [11, 22] : [13]) pen(x, 20, BLUSH, 2, 1);
  pen(view === 'down' ? 16 : 6, 21, MOUTH, 3, 0.8);
}

function tilde(view: View, step: Step, blown = false): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.figure(tildeLayers(view, step, blown), INK, LEFT, TOP);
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

function person(name: string, breath: Breath): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT); const who = personOf(name);
  if (who) drawPerson(grid, who, 1, LEFT, TOP, breath);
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
const HIDE: Ramp = [0x2e1a1c, 0x4a2a28, 0x6c3f36, 0x8f5a48];
/** Taller than its tile and all shoulders, with the horns as the widest thing in the room. */
function minotaur(breath: number): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  const layer = (shape: Shape, ramp: Ramp): Layer => ({ shape, ramp });
  grid.figure([layer(box(11, 38, 17, 46), HIDE), layer(box(23, 38, 29, 46), HIDE),
    layer(ellipse(20, 30 + breath, 14, 11), HIDE), layer(ellipse(7, 33 + breath, 4, 7), HIDE), layer(ellipse(33, 33 + breath, 4, 7), HIDE),
    layer(ellipse(20, 17 + breath, 8, 9), HIDE), layer(ellipse(20, 23 + breath, 6, 4), RUST)], INK);
  for (let step = 0; step < 9; step++) for (const side of [-1, 1]) {
    const x = 20 + side * (8 + step) - (side < 0 ? 1 : 0); const y = 12 + breath - (step > 3 ? (step - 3) * 2 : 0);
    grid.rect(x, y - 1, INK, 2, 6); grid.rect(x, y, PAPER, 2, 3);
  }
  for (const x of [15, 23]) { grid.rect(x, 15 + breath, 0xff5a3c, 3, 2); grid.rect(x + 1, 15 + breath, 0xffd07a); }
  for (const x of [17, 22]) grid.rect(x, 23 + breath, INK, 2, 2);
  grid.rect(18, 26 + breath, 0xe0b048, 5, 2);
  return grid;
}
const FIGURES: Readonly<Record<string, readonly (() => FineGrid)[]>> = { player: TILDE_FRAMES, note: [note], unwriter: [unwriter], 'minotaur-body': [() => minotaur(0), () => minotaur(1)] };
/** The two pictures of somebody standing still are one breath apart. */
const framesOf = (sprite: string): readonly (() => FineGrid)[] | undefined => Object.hasOwn(FIGURES, sprite) ? FIGURES[sprite]
  : personOf(sprite) ? [() => person(sprite, 0), () => person(sprite, 1)] : undefined;
/** A standing thing on the same sheet as the people, its tile under theirs. */
function prop(sprite: string, frame: number): FineGrid {
  const grid = new FineGrid(FIGURE_WIDTH, FIGURE_HEIGHT);
  grid.paste(thingSheet(sprite, frame), -(FIGURE_WIDTH - FINE_TILE) / 2, 0);
  return grid;
}
/** How many pictures a sprite has; none for a name nobody has drawn. */
export function figureFrames(sprite: string): number { return framesOf(sprite)?.length ?? thingFrames(sprite); }
const drawn = new Map<string, readonly PixelRect[]>();
export function figureArt(sprite: string, frame: number): readonly PixelRect[] {
  const count = figureFrames(sprite);
  if (count === 0) return [];
  const key = `${sprite}:${frame % count}`;
  let art = drawn.get(key);
  if (!art) { art = (framesOf(sprite)?.[frame % count]?.() ?? prop(sprite, frame % count)).rects(); drawn.set(key, art); }
  return art;
}
/** The figure's top left corner, in field pixels from its tile's. */
export const FIGURE_OFFSET = { x: (FINE_TILE - FIGURE_WIDTH) / 2 / FINE_DETAIL, y: (FINE_TILE - FIGURE_HEIGHT) / FINE_DETAIL } as const;

/** Somebody up close, for the box they speak from: the figure of the field, larger and with a face for every mood. */
export const PORTRAIT = 48;
const CLOSE = 1.62;
const faces = new Map<string, readonly PixelRect[]>();
export function portraitArt(name: string, mood: Mood): readonly PixelRect[] | undefined {
  const key = `${name}:${mood}`; const known = faces.get(key);
  if (known) return known;
  const grid = new FineGrid(PORTRAIT, PORTRAIT); const who = personOf(name);
  if (who) drawPerson(grid, who, CLOSE, Math.round(PORTRAIT / 2 - 16 * CLOSE), 3, 0, mood);
  else if (name === 'scribe') page(grid);
  else if (name === 'dot') dot(grid, mood);
  else if (name === 'unwriter') hood(grid);
  else return undefined;
  const art = grid.rects(); faces.set(key, art);
  return art;
}
/** The Scribe is only ever a page and a pen. */
function page(grid: FineGrid): void {
  grid.figure([{ shape: box(5, 5, 35, 43), ramp: PAPER_PAGE }], INK);
  for (const [y, width] of [[12, 22], [17, 24], [22, 18], [27, 23], [32, 10]] as const) grid.rect(9, y, 0x594332, width, 2);
  grid.figure([{ shape: part(box(22, 2, 46, 40), (x, y) => Math.abs(x + y * 0.62 - 44.5) < 3.4 * Math.min(1, (40 - y) / 14)), ramp: WHITE_HAIR }], INK);
  for (let y = 10; y < 38; y++) grid.rect(Math.round(44.5 - y * 0.62), y, WHITE_HAIR[0]);
}
/** The Unwriter up close: a hood, and nobody in it. */
function hood(grid: FineGrid): void {
  grid.figure([{ shape: ellipse(24, 46, 23, 12), ramp: CLOAK }, { shape: part(ellipse(24, 24, 18, 21), (x, y) => y > 3 + Math.abs(x - 24) * 0.5), ramp: CLOAK }], INK);
  const face = ellipse(24, 26, 12, 13);
  for (let y = 12; y < 40; y++) for (let x = 11; x < 38; x++) if (face.has(x, y)) grid.rect(x, y, HOLLOW);
  for (const x of [17, 27]) grid.rect(x, 25, 0xd3d8d6, 4, 3);
}
const PAPER_PAGE = [0xd6cba8, 0xeae0c2, 0xf6efd4, 0xfffbec] as const;
function dot(grid: FineGrid, mood: Mood): void {
  grid.figure([{ shape: ellipse(24, 27, 17, 16), ramp: INKBLOT }, { shape: ellipse(33, 9, 3.4, 4), ramp: INKBLOT }], 0x07080e);
  const high = mood === 'glad' ? 6 : 9;
  for (const x of [13, 27]) { grid.rect(x, 22, 0xf6f3ea, 8, high); grid.rect(x + (mood === 'worried' ? 1 : 3), 24, 0x3f6d92, 4, high - 3); grid.rect(x + (mood === 'worried' ? 1 : 3), 24, WHITE, 2, 2); }
  if (mood === 'glad') for (let x = 20; x < 28; x++) grid.rect(x, 35 + (x === 20 || x === 27 ? -1 : 0), 0xf6f3ea);
}
const INKBLOT = [0x12131c, 0x1b1d2a, 0x282b3b, 0x454a61] as const;
