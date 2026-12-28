import { legend as villageLegend } from '../../play2/content.js';
import type { PixelRect } from '../terrain/art.js';
import { buildingAt, findBuildings } from '../terrain/buildings.js';
import { tileAtCoordinates } from '../terrain/edges.js';
import { positionHash } from '../terrain/life.js';
import { paintPixels, TABLEAU_TILE, type Brush } from '../terrain/tableau.js';
import { FINE_DETAIL } from './grid.js';
import { EARTH, tear } from './ground.js';
import { FIGURE_OFFSET, figureArt } from './people.js';
import { fineTile, fineTop, VILLAGE_PICTURE } from './stages.js';
import { worldGround } from './worldGround.js';

/** Pictures of the village for the title page and the intro. Positions are field pixels; the brush has to be scaled by FINE_DETAIL. */
const TILE = TABLEAU_TILE;
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
export const PAPER = css(EARTH.paper);
const LETTER = '#eef1f4';
const SPACE = '#6a7391';
/** The game's own letters, loaded before anything is drawn. */
export const LETTER_FONT = "bold 11px 'JetBrains Mono', monospace";

function eachCell(rows: readonly string[], visit: (line: number, col: number, x: number, y: number) => void): void {
  rows.forEach((row, line) => [...row].forEach((_, col) => visit(line, col, col * TILE, line * TILE)));
}
/** Every tile, without what stands over the row behind it. */
export function paintGround(brush: Brush, rows: readonly string[], top: number): void {
  eachCell(rows, (line, col, x, y) => {
    const tile = fineTile(VILLAGE_PICTURE, rows, line, col, villageLegend);
    if (tile) paintPixels(brush, tile.art(), x, top + y);
  });
}
/** The crowns, roofs and posts that stand over the row behind. The first row's reach half a tile above the picture. */
export function paintTops(brush: Brush, rows: readonly string[], top: number): void {
  eachCell(rows, (line, col, x, y) => {
    const tall = fineTop(VILLAGE_PICTURE, rows, line, col, villageLegend, tileAtCoordinates(rows, line, col, villageLegend)?.sprite ?? '');
    if (tall) paintPixels(brush, tall.art(), x, top + y - TILE / 2);
  });
}
/** The unwritten: the quiet night the menus stand on. */
export function paintNight(brush: Brush, width: number, height: number): void {
  for (const { pixels } of worldGround('lowlands', 'night')) {
    for (let y = 0; y < height; y += 96) for (let x = 0; x < width; x += 128) paintPixels(brush, pixels, x, y);
  }
}
/** The same rows as text. */
export function paintLetters(context: CanvasRenderingContext2D, rows: readonly string[], top: number): void {
  context.font = LETTER_FONT; context.textAlign = 'center';
  eachCell(rows, (line, col, x, y) => {
    const char = rows[line]?.[col] ?? ' ';
    context.fillStyle = char === ' ' ? SPACE : LETTER;
    context.fillText(char === ' ' ? '·' : char, x + TILE / 2, top + y + 12);
  });
  context.textAlign = 'left';
}
/** Somebody of the village, standing on a cell. */
export function paintFigure(brush: Brush, pixels: readonly PixelRect[], x: number, y: number): void {
  brush.globalAlpha = 1;
  paintPixels(brush, pixels, x + FIGURE_OFFSET.x, y + FIGURE_OFFSET.y);
}
export const personArt = (name: string, frame = 0): readonly PixelRect[] => figureArt(name, frame);

interface Torn { readonly bottom?: boolean; readonly left?: boolean; readonly right?: boolean }
/** Blank page where something was deleted, torn on the sides where the world goes on. */
export function paintPaper(brush: Brush, x: number, y: number, width: number, height: number, torn: Torn = {}): void {
  if (width <= 0 || height <= 0) return;
  const fine = 1 / FINE_DETAIL;
  brush.fillStyle = PAPER; brush.fillRect(x, y, width, height);
  if (torn.bottom) for (let at = 0; at < width; at += fine) {
    const depth = (3 + tear(Math.round((x + at) * FINE_DETAIL) >> 1)) * fine;
    brush.fillStyle = css(EARTH.torn); brush.fillRect(x + at, y + height, fine, depth);
    brush.fillStyle = css(EARTH.dark); brush.fillRect(x + at, y + height + depth, fine, 2 * fine);
  }
  for (const side of ['left', 'right'] as const) if (torn[side]) for (let at = 0; at < height; at += fine) {
    const depth = (2 + tear(Math.round((y + at) * FINE_DETAIL) >> 1)) * fine;
    const edge = side === 'left' ? x - depth : x + width;
    brush.fillStyle = PAPER; brush.fillRect(edge, y + at, depth, fine);
    brush.fillStyle = css(EARTH.dark); brush.fillRect(side === 'left' ? edge - fine : edge + depth, y + at, fine, fine);
  }
}
export interface Spot { readonly x: number; readonly y: number }
/** Where the smoke of each house leaves its chimney. */
export function chimneys(rows: readonly string[]): readonly Spot[] {
  return findBuildings(rows, villageLegend).map(house => ({ x: (house.col + (house.roof % 2 ? house.width - 1 : 0)) * TILE + (house.roof % 2 ? 6 : 9), y: house.line * TILE - 8 }));
}
/** The windows of the front walls, for a night when only they are seen. */
export function windowsOf(rows: readonly string[]): readonly Spot[] {
  const houses = findBuildings(rows, villageLegend); const found: Spot[] = [];
  eachCell(rows, (line, col, x, y) => {
    const house = buildingAt(houses, line, col);
    if (house && line === house.line + house.height - 1 && col !== house.col + house.door) found.push({ x: x + 5, y: y + 4.5 });
  });
  return found.sort((one, other) => positionHash(one.x, one.y) - positionHash(other.x, other.y));
}
