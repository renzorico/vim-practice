import type { Legend } from '@escape/world';
import { tileAtCoordinates } from '../terrain/edges.js';
import { substrate } from '../terrain/surfaces.js';
import { FineGrid } from './grid.js';
import { EARTH, T } from './ground.js';
import { isWall, nextFor, THING_HEIGHT, TILE_TOP, variantOf, type Cell, type FloorArt, type ThingArt } from './kit.js';
import type { FineTile } from './lowlands.js';
import { QUARRY_FLOORS, QUARRY_THINGS } from './quarry.js';
import { WORDWOOD_FLOORS, WORDWOOD_THINGS } from './wordwood.js';
import { PORT_FLOORS, PORT_THINGS } from './port.js';
import { LIBRARY_FLOORS, LIBRARY_THINGS } from './library.js';
import { CAVE_FLOORS, CAVE_THINGS } from './caves.js';

/** Every sprite in fine pixels, by the name the legends give it. Lowlands and the villages have tiles of their own. */
const FLOORS: Readonly<Record<string, FloorArt>> = { ...QUARRY_FLOORS, ...WORDWOOD_FLOORS, ...PORT_FLOORS, ...LIBRARY_FLOORS, ...CAVE_FLOORS };
const THINGS: Readonly<Record<string, ThingArt>> = { ...QUARRY_THINGS, ...WORDWOOD_THINGS, ...PORT_THINGS, ...LIBRARY_THINGS, ...CAVE_THINGS };
export const FLOOR_NAMES = Object.keys(FLOORS);
export const THING_NAMES = Object.keys(THINGS);
const own = <Art>(art: Readonly<Record<string, Art>>, name: string): Art | undefined => Object.hasOwn(art, name) ? art[name] : undefined;

const sheets = new Map<string, FineGrid>();
export const thingFrames = (name: string): number => { const thing = own(THINGS, name); return thing ? thing.frames ?? 1 : 0; };
/** A standing thing on its own sheet, 32 by 48, with nothing behind it. */
export function thingSheet(name: string, frame = 0): FineGrid {
  const key = `${name}:${frame}`;
  let sheet = sheets.get(key);
  if (!sheet) { sheet = new FineGrid(T, THING_HEIGHT); own(THINGS, name)?.draw(sheet, frame); sheets.set(key, sheet); }
  return sheet;
}
function drawFloor(grid: FineGrid, art: FloorArt | undefined, cell: Cell): void {
  if (art) { const next = nextFor(cell.sprite, cell.seed); art.ground?.(grid, next); art.draw(grid, cell, next); }
  else grid.rect(0, 0, EARTH.paper, T, T);
}
const alone = (sprite: string, seed: number, phase: number): Cell => ({ sprite, seed, phase, near: () => sprite });
/** One sprite without a map around it: a floor as in the middle of itself, a thing, or what lies on a floor, with nothing behind it. For what flies, falls and is carried. */
export function loose(sprite: string, frame = 0): FineGrid | undefined {
  const grid = new FineGrid(T, T); const floor = own(FLOORS, sprite);
  if (floor) floor.draw(grid, alone(sprite, frame, 0), nextFor(sprite, frame));
  else if (own(THINGS, sprite)) grid.paste(thingSheet(sprite, frame % thingFrames(sprite)), 0, TILE_TOP);
  else return undefined;
  return grid;
}
/** Corners have too few neighbours to say what floor they stand on. */
const UNDER: Readonly<Record<string, string>> = { 'archive-post': 'archive-aisle' };
/** Rooms that keep their size when a row gets shorter: what is seen past its end. */
const PAST_THE_END: Readonly<Record<string, string>> = { glades: 'glade-bare', reading: 'reading-bare', notary: 'vault-bare', archive: 'aisle-bare', port: 'boards-bare', labyrinth: 'cave-rock', stacks: 'shelf-empty' };
/** Walls and roofs over a floor throw a short shadow on it. */
const SHADOW = 6;

/** The whole picture of one cell. `drawn` is what the field shows there, where that is not what the letter alone says. */
export function stageTile(rows: readonly string[], line: number, col: number, legend: Legend, phase: number, drawn: string): FineTile | undefined {
  const floor = own(FLOORS, drawn); const thing = own(THINGS, drawn);
  if (!floor && !thing) return undefined;
  const width = Math.max(...rows.map(row => row.length));
  const near = (down: number, right: number): string => tileAtCoordinates(rows, line + down, col + right, legend)?.sprite
    ?? (rows[line + down] === undefined || col + right < 0 || col + right >= width ? '' : PAST_THE_END[legend.id] ?? '');
  const under = thing ? UNDER[drawn] ?? substrate(rows, { line, col }, legend) : drawn;
  const ground = thing ? own(FLOORS, under) : floor;
  const seed = variantOf(line, col);
  const cell: Cell = { sprite: under, seed, phase, near: thing ? (down, right) => { const sprite = near(down, right); return own(THINGS, sprite) ? under : sprite; } : near };
  const cast = ground?.shaded !== false && isWall(near(-1, 0));
  const animated = floor?.animated === true || (thing?.frames ?? 1) > 1;
  const joins = ground?.joins?.(cell).map(Number).join('') ?? '';
  return { key: `${drawn}:${under === drawn ? '' : under}:${seed}:${joins}:${Number(cast)}:${animated ? phase : 0}`, animated, art: () => {
    const grid = new FineGrid(T, T);
    drawFloor(grid, ground, cell);
    if (cast) { grid.shade(0, 0, 0.62, T, SHADOW); grid.shade(0, SHADOW, 0.82, T, 3); }
    if (thing) grid.paste(thingSheet(drawn, animated ? phase : 0), 0, TILE_TOP);
    return grid.rects();
  } };
}
/** The part of a thing that stands over the row behind it, for those tall enough. */
export function thingTop(sprite: string): FineTile | undefined {
  if (!own(THINGS, sprite)) return undefined;
  const top = new FineGrid(T, TILE_TOP); top.paste(thingSheet(sprite), 0, 0);
  const pixels = top.rects();
  return pixels.length === 0 ? undefined : { key: `top:${sprite}`, animated: false, art: () => pixels };
}
