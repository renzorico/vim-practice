import type { Position } from '@escape/engine';
import type { Stage, WorldId } from '@escape/world';
import { stages } from '../play2/content.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { STONE } from '../scene/fine/ground.js';
import { figureArt } from '../scene/fine/people.js';
import { paintFigure, paintGround, paintLetters, paintNight, paintPaper, paintTops, personArt, windowsOf, type Spot } from '../scene/fine/picture.js';
import { paintStage } from '../scene/terrain/stagePicture.js';
import { TABLEAU_TILE } from '../scene/terrain/tableau.js';
import { WORLDS } from './data.js';

const TILE = TABLEAU_TILE;
/** In the Margin's own letters. Below its last row nothing was ever written: the caption stands there. */
export const VILLAGE = [
  'TTTTTTTTTTTTTTTTTTTTTTTT',
  'T  HHHH    T    HHH  TTT',
  'T  HHHH         HHH    T',
  'T         O            T',
  '........................',
  'TT    T        T   ~~~ T',
  'T  HHH      T      ~~~ T',
  'T  HHH              T  T',
  'T       S        T     T',
  'TT TT    TT  TTT   TTT T',
] as const;
export const COLUMNS = VILLAGE[0].length;
const ROWS = VILLAGE.length;
/** Rows of nothing under the village. */
const NIGHT_ROWS = 4;
/** Field pixels. The canvas has FINE_DETAIL times as many. */
export const WIDTH = COLUMNS * TILE;
export const HEIGHT = (ROWS + NIGHT_ROWS) * TILE;
export const VIGNETTE = 5 * TILE;
export const VILLAGE_HEIGHT = ROWS * TILE;
const CELLS = ROWS * COLUMNS;
export const STRIP_COLUMNS = COLUMNS / WORLDS.length;
const WRITE_MS = 1800;
const DELETE_MS = 4000;
/** Rows the Unwriter deletes in front of us, and those that are gone when it reaches Tilde. */
const DELETED_ROWS = 4;
const GONE_ROWS = 7;
const UNWRITER_AT: Position = { line: 5, col: 13 };
const PEOPLE = [['elder', 3, 4], ['mira', 3, 11], ['pell', 5, 9], ['bram', 4, 21]] as const;
const STEP_MS = 650;
/** Where Tilde stands after each of the four keys: home, then h, j, k, l. */
export const POSITIONS: readonly Position[] = [{ line: 8, col: 12 }, { line: 8, col: 11 }, { line: 9, col: 11 }, { line: 8, col: 11 }, { line: 8, col: 12 }];
const KEYS = ['h', 'j', 'k', 'l'] as const;
const KEY = { size: 26, pitch: 34, top: 44 } as const;
const CURSOR = '#fabd2f';
const SOFT = '#6a7391';
const INK = '#242835';
const MOSS = { face: '#a9cf80', side: '#4d8656' } as const;
const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** One place in every world that shows what it is made of: the middle of its picture. */
const PLACES: Readonly<Record<WorldId, { readonly stage: string; readonly at: Position }>> = {
  margin: { stage: 'margin', at: { line: 6, col: 9 } }, lowlands: { stage: 'lowlands', at: { line: 7, col: 13 } },
  quarry: { stage: 'quarry-road', at: { line: 4, col: 3 } }, wordwood: { stage: 'canopy', at: { line: 4, col: 12 } },
  'copper-port': { stage: 'jetty', at: { line: 5, col: 11 } }, library: { stage: 'stacks', at: { line: 2, col: 7 } },
  'echo-caves': { stage: 'marked', at: { line: 3, col: 10 } }, 'last-page': { stage: 'last-page', at: { line: 2, col: 6 } },
};
/** The place, with nobody in it and the light on. */
export function placeOf(world: WorldId): { readonly stage: Stage; readonly legend: (typeof stages)[number]['legend']; readonly at: Position } {
  const { stage: id, at } = PLACES[world];
  const found = stages.find(item => item.stage.id === id);
  if (!found) throw new Error(`No stage for the picture of ${world}`);
  const lit = world === 'echo-caves' ? { ...found.stage, id: `${id}-picture` } : found.stage;
  return { stage: { ...lit, entities: [], start: { line: -100, col: -100 } }, legend: found.legend, at };
}
function layer(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = width * FINE_DETAIL; canvas.height = height * FINE_DETAIL;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(FINE_DETAIL, FINE_DETAIL);
  paint(context);
  return canvas;
}
export interface Layers {
  readonly night: HTMLCanvasElement; readonly letters: HTMLCanvasElement; readonly ground: HTMLCanvasElement; readonly tops: HTMLCanvasElement;
  readonly strips: HTMLCanvasElement; readonly windows: readonly Spot[];
}
let layers: Layers | null = null;
export function prepare(): Layers | null {
  if (layers) return layers;
  const night = layer(WIDTH, HEIGHT, context => {
    paintNight(context, WIDTH, HEIGHT);
    // Past the end of the text, Vim writes a tilde on every row.
    context.fillStyle = SOFT; context.font = "11px 'JetBrains Mono', monospace";
    for (let line = ROWS; line < ROWS + NIGHT_ROWS; line++) context.fillText('~', 5, line * TILE + 13);
  });
  const letters = layer(WIDTH, VILLAGE_HEIGHT, context => paintLetters(context, VILLAGE, 0));
  const ground = layer(WIDTH, VILLAGE_HEIGHT, context => paintGround(context, VILLAGE, 0));
  const tops = layer(WIDTH, VILLAGE_HEIGHT, context => paintTops(context, VILLAGE, 0));
  const strips = layer(WIDTH, HEIGHT, context => WORLDS.forEach((world, index) => {
    const { stage, legend, at } = placeOf(world);
    context.save();
    context.beginPath(); context.rect(index * STRIP_COLUMNS * TILE, 0, STRIP_COLUMNS * TILE, HEIGHT); context.clip();
    context.translate(index * STRIP_COLUMNS * TILE, 0);
    paintStage(context, stage, legend, { line: at.line - 5, col: at.col - 1, rows: ROWS + NIGHT_ROWS, cols: STRIP_COLUMNS });
    context.restore();
  }));
  if (!night || !letters || !ground || !tops || !strips) return null;
  layers = { night, letters, ground, tops, strips, windows: windowsOf(VILLAGE) };
  return layers;
}
/** A place's picture on the map of Folio. Painted once per mounted picture. */
export function drawVignette(context: CanvasRenderingContext2D, world: WorldId, current: boolean): void {
  const { stage, legend, at } = placeOf(world);
  context.setTransform(FINE_DETAIL, 0, 0, FINE_DETAIL, 0, 0);
  paintStage(context, stage, legend, { line: at.line - 2, col: at.col - 2, rows: 5, cols: 5 });
  if (current) paintFigure(context, personArt('player'), 2 * TILE, 3 * TILE);
}

export function copy(context: CanvasRenderingContext2D, source: HTMLCanvasElement, x: number, y: number, width: number, height: number): void {
  if (width <= 0 || height <= 0) return;
  context.drawImage(source, x * FINE_DETAIL, y * FINE_DETAIL, width * FINE_DETAIL, height * FINE_DETAIL, x, y, width, height);
}
/** The first `count` cells of the village in reading order, in one of its two forms. */
function reveal(context: CanvasRenderingContext2D, source: HTMLCanvasElement, start: number, end: number): void {
  for (let line = Math.floor(start / COLUMNS); line * COLUMNS < end; line++) {
    const from = Math.max(0, start - line * COLUMNS); const to = Math.min(COLUMNS, end - line * COLUMNS);
    copy(context, source, from * TILE, line * TILE, (to - from) * TILE, TILE);
  }
}
/** What stands over the row behind it, for the first `count` cells. */
function revealTops(context: CanvasRenderingContext2D, tops: HTMLCanvasElement, count: number): void {
  for (let line = 1; line * COLUMNS < count; line++) {
    copy(context, tops, 0, line * TILE - TILE / 2, Math.min(COLUMNS, count - line * COLUMNS) * TILE, TILE / 2);
  }
}
export function paintVillage(context: CanvasRenderingContext2D, art: Layers, people: boolean): void {
  copy(context, art.ground, 0, 0, WIDTH, VILLAGE_HEIGHT); copy(context, art.tops, 0, 0, WIDTH, VILLAGE_HEIGHT);
  if (people) for (const [name, line, col] of PEOPLE) paintFigure(context, personArt(name), col * TILE, line * TILE);
}
function paintDark(context: CanvasRenderingContext2D, art: Layers, elapsed: number, reduced: boolean): void {
  const strength = reduced ? 0.86 : elapsed < 400 ? elapsed / 500 : elapsed < 700 ? 0.8 : elapsed < 800 ? 0.15 : Math.min(0.86, (elapsed - 800) / 500);
  context.globalAlpha = strength; context.fillStyle = '#070914'; context.fillRect(0, 0, WIDTH, HEIGHT); context.globalAlpha = 1;
  // Every window goes out but one.
  const lit = reduced ? 1 : Math.max(1, art.windows.length - Math.max(0, Math.floor((elapsed - 900) / 150)));
  if (!reduced && elapsed < 200) return;
  for (const { x, y } of art.windows.slice(0, lit)) {
    context.globalAlpha = 0.12; context.fillStyle = CURSOR; context.fillRect(x - 5, y - 4, 16, 15); context.fillRect(x - 2, y - 2, 10, 11);
    context.globalAlpha = 1; context.fillStyle = '#ffd766'; context.fillRect(x, y, 2.5, 2); context.fillRect(x + 3.5, y, 2.5, 2); context.fillRect(x, y + 2.5, 2.5, 2); context.fillRect(x + 3.5, y + 2.5, 2.5, 2);
  }
}
/** The Unwriter crosses the page one row at a time, there and back, and leaves blank page behind it. */
function paintDeleting(context: CanvasRenderingContext2D, elapsed: number, reduced: boolean): void {
  const deletion = reduced ? DELETED_ROWS : Math.min(DELETED_ROWS, elapsed / DELETE_MS * DELETED_ROWS);
  const row = Math.min(DELETED_ROWS - 1, Math.floor(deletion)); const sweep = deletion - row;
  const across = Math.round(sweep * WIDTH); const east = row % 2 === 0;
  paintPaper(context, 0, 0, WIDTH, row * TILE, { bottom: true });
  paintPaper(context, east ? 0 : WIDTH - across, row * TILE, across, TILE, { bottom: true, left: !east, right: east });
  const x = east ? across - TILE / 2 : WIDTH - across - TILE / 2;
  paintFigure(context, figureArt('unwriter', 0), Math.max(TILE, Math.min(WIDTH - TILE * 2, x)), Math.max(1, row) * TILE - (reduced ? 0 : Math.floor(elapsed / 260) % 2 / FINE_DETAIL));
}
function paintLastRows(context: CanvasRenderingContext2D, art: Layers): void {
  paintVillage(context, art, false);
  paintPaper(context, 0, 0, WIDTH, GONE_ROWS * TILE - TILE / 2);
  paintPaper(context, 0, GONE_ROWS * TILE - TILE / 2, WIDTH, TILE / 2, { bottom: true });
  // Crowns of the row still standing rise over the blank.
  copy(context, art.tops, 0, GONE_ROWS * TILE - TILE / 2, WIDTH, TILE / 2);
}
function paintKeys(context: CanvasRenderingContext2D, step: number): void {
  const left = (WIDTH - KEYS.length * KEY.pitch + KEY.pitch - KEY.size) / 2;
  context.font = "24px 'Jersey 15', monospace"; context.textAlign = 'center';
  KEYS.forEach((key, index) => {
    const down = index === step - 1; const x = left + index * KEY.pitch; const y = KEY.top + (down ? 2 : 0);
    context.fillStyle = INK; context.fillRect(x - 1, y - 1, KEY.size + 2, KEY.size + 2 + (down ? 2 : 4));
    context.fillStyle = down ? MOSS.side : hex(STONE.face); context.fillRect(x, y, KEY.size, KEY.size + (down ? 1 : 3));
    context.fillStyle = down ? MOSS.face : hex(STONE.top); context.fillRect(x, y, KEY.size, KEY.size - 1);
    context.fillStyle = INK; context.fillText(key, x + KEY.size / 2, y + 19);
  });
  context.textAlign = 'left';
}
/** Everything still is painted once; a frame only puts the pictures together. */
export function drawPrologue(context: CanvasRenderingContext2D, beat: number, elapsed: number, reduced: boolean): void {
  const art = prepare(); if (!art) return;
  context.setTransform(FINE_DETAIL, 0, 0, FINE_DETAIL, 0, 0);
  context.imageSmoothingEnabled = false; context.globalAlpha = 1;
  copy(context, art.night, 0, 0, WIDTH, HEIGHT);
  const progress = reduced ? 1 : Math.min(1, elapsed / WRITE_MS);
  const written = Math.floor(progress * CELLS);
  if (beat === 0) {
    reveal(context, art.letters, 0, written);
    if (written < CELLS) { context.fillStyle = CURSOR; context.fillRect(written % COLUMNS * TILE + 3, Math.floor(written / COLUMNS) * TILE + 1, 10, 14); }
  } else if (beat === 1) {
    reveal(context, art.ground, 0, written); revealTops(context, art.tops, written);
    reveal(context, art.letters, written, CELLS);
  } else if (beat === 2) {
    paintVillage(context, art, true);
    const shown = Math.ceil(progress * WORLDS.length); const strip = STRIP_COLUMNS * TILE;
    copy(context, art.strips, 0, 0, shown * strip, HEIGHT);
    context.fillStyle = INK;
    for (let index = 1; index <= shown; index++) context.fillRect(index * strip - 1, 0, 2, HEIGHT);
    // The caption is read over these.
    context.globalAlpha = 0.84; context.fillStyle = INK; context.fillRect(0, VILLAGE_HEIGHT, shown * strip, HEIGHT - VILLAGE_HEIGHT); context.globalAlpha = 1;
  } else if (beat === 3) {
    paintVillage(context, art, true); paintDark(context, art, elapsed, reduced);
  } else if (beat === 4) {
    paintVillage(context, art, true); paintDeleting(context, elapsed, reduced);
  } else {
    paintLastRows(context, art);
    const step = beat !== 7 ? 0 : reduced ? KEYS.length : Math.min(KEYS.length, Math.floor(elapsed / STEP_MS));
    const at = POSITIONS[step] ?? UNWRITER_AT;
    paintFigure(context, personArt('player'), at.col * TILE, at.line * TILE);
    if (beat === 5) paintFigure(context, figureArt('unwriter', 0), UNWRITER_AT.col * TILE, UNWRITER_AT.line * TILE);
    if (beat === 7) paintKeys(context, step);
    if (beat === 6) { context.globalAlpha = 0.82; context.fillStyle = INK; context.fillRect(0, 0, WIDTH, HEIGHT); context.globalAlpha = 1; }
  }
}
