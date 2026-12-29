import type { WorldId } from '@escape/world';
import { box, ellipse, FINE_DETAIL, FineGrid, part, type Ramp } from '../../scene/fine/grid.js';
import { layer as shaded } from '../../scene/fine/kit.js';
import { figureFrames } from '../../scene/fine/people.js';
import { paintFigure, paintGround, paintTops, personArt } from '../../scene/fine/picture.js';
import { paintStage } from '../../scene/terrain/stagePicture.js';
import { placeOf } from '../../prologue/art.js';
import { paintPixels, TABLEAU_TILE } from '../../scene/terrain/tableau.js';
import { GROUND_TOP as VILLAGE_TOP, paintLamp, paintSky, TITLE_HEIGHT, TITLE_ROWS, TITLE_WIDTH } from '../../title/scene.js';

/** The last battle, in field pixels: the village of the title page at night, with the Unwriter over it. */
export const WIDTH = TITLE_WIDTH;
export const HEIGHT = TITLE_HEIGHT;
/** Canvas pixels for one field pixel: letters stay sharp on a large screen. */
export const SHARP = 4;
/** Fine pixels in a field pixel: what moves is drawn on whole ones. */
export const FINE_SCALE = FINE_DETAIL;
const GROUND_TOP = 142;
const NIGHT = '#0d1030';
const INK = 0x14151f;
const CLOAK: Ramp = [0x20222f, 0x33374a, 0x4a5068, 0x6d7590];
const HAND: Ramp = [0x6b6f80, 0x9398a6, 0xbcc0c8, 0xe6e7e6];
const EYE = 0xe8edf5;
/** The giant's own sheet, in fine pixels. */
const GIANT = { width: 460, height: 400 } as const;
/** The palm, in field pixels of that sheet: what is drawn at the hand's place. */
const PALM = { x: 22, y: 131 } as const;
/** The sky sits lower behind the wood than on the title page, so the lighthouse shows whole on a wide screen. */
const SKY_DROP = 27;
export const LAMP = { x: 223, y: 24 + SKY_DROP } as const;
export const CELL = { width: 13, height: 15, pitch: 20 } as const;
export const ROWS_AT = { x: 100, y: 153 } as const;
export const rowY = (line: number): number => ROWS_AT.y + (line - 1) * CELL.pitch;
export const colX = (col: number): number => ROWS_AT.x + col * CELL.width;
/** The road along the top of the field, and grass where the rows lie. */
const FIELD = [...TITLE_ROWS.slice(0, 5), ...Array.from({ length: 5 }, () => ' '.repeat(TITLE_ROWS[0].length))];

/** The worlds of the climb, top to bottom: two rows of the page each. */
export const CLIMB_WORLDS = ['lowlands', 'quarry', 'wordwood', 'copper-port', 'library', 'echo-caves'] as const satisfies readonly WorldId[];
export const CLIMB_PITCH = 24;
const BAND_TILES = 3;
export interface BattleLayers { readonly day: HTMLCanvasElement; readonly field: HTMLCanvasElement; readonly worlds: readonly HTMLCanvasElement[]; readonly boulder: HTMLCanvasElement; readonly heap: HTMLCanvasElement; readonly dark: HTMLCanvasElement; readonly lit: HTMLCanvasElement; readonly ground: HTMLCanvasElement; readonly body: HTMLCanvasElement; readonly arm: HTMLCanvasElement }

function sheet(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = width * FINE_DETAIL; canvas.height = height * FINE_DETAIL;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(FINE_DETAIL, FINE_DETAIL);
  paint(context);
  return canvas;
}
function paintVillage(context: CanvasRenderingContext2D, lit: boolean): void {
  paintSky(context);
  context.save(); context.translate(0, SKY_DROP); paintSky(context); if (lit) paintLamp(context); context.restore();
  paintGround(context, TITLE_ROWS, VILLAGE_TOP); paintTops(context, TITLE_ROWS, VILLAGE_TOP);
}
function veil(context: CanvasRenderingContext2D, strength: number, top = 0, height = HEIGHT): void {
  context.globalAlpha = strength; context.fillStyle = NIGHT; context.fillRect(0, top, WIDTH, height); context.globalAlpha = 1;
}
/** A hood as tall as the lighthouse, and nobody in it. */
function body(): FineGrid {
  const grid = new FineGrid(GIANT.width, GIANT.height);
  grid.figure([shaded(box(150, 130, 420, 399, 0.28), CLOAK), shaded(ellipse(285, 190, 120, 70), CLOAK),
    shaded(part(ellipse(280, 110, 78, 100), (x, y) => y > 12 + Math.abs(x - 280) * 0.55), CLOAK)], INK);
  const hollow = ellipse(274, 118, 52, 60); const deep = ellipse(274, 122, 46, 54);
  for (let y = 56; y < 180; y++) for (let x = 220; x < 328; x++) if (hollow.has(x, y)) grid.rect(x, y, deep.has(x, y) ? 0x0a0b12 : INK);
  for (const [x, y, length] of [[190, 236, 160], [230, 222, 180], [275, 218, 180], [320, 222, 180], [362, 246, 150]] as const) {
    for (let step = 0; step < length; step++) grid.rect(x + Math.round(Math.sin(step / 22 + x) * 4), y + step, CLOAK[0], 3);
  }
  return grid;
}
function arm(): FineGrid {
  const grid = new FineGrid(GIANT.width, GIANT.height);
  grid.figure([shaded(part(ellipse(180, 236, 140, 36), x => x > 74), CLOAK)], INK);
  grid.figure([shaded(ellipse(62, 262, 34, 26), HAND), shaded(ellipse(22, 250, 20, 8), HAND), shaded(ellipse(20, 267, 20, 8), HAND),
    shaded(ellipse(26, 284, 20, 8), HAND), shaded(ellipse(50, 298, 8, 18), HAND), shaded(ellipse(62, 234, 9, 18), HAND)], INK);
  return grid;
}
function boulder(): FineGrid {
  const grid = new FineGrid(64, 52);
  grid.figure([shaded(part(ellipse(32, 27, 28, 22), (x, y) => x + y > 20 && y - x < 38), [0x4a4238, 0x6f6455, 0x958875, 0xb8ab95])], INK);
  for (const [x, y, width] of [[20, 22, 10], [30, 24, 6], [38, 34, 9], [26, 38, 5]] as const) grid.rect(x, y, 0x4a4238, width, 2);
  return grid;
}
/** What is left of the giant: a cloak with nobody in it. */
function heap(): FineGrid {
  const grid = new FineGrid(150, 50);
  grid.figure([shaded(part(ellipse(75, 40, 70, 30), (_, y) => y < 44), CLOAK), shaded(part(ellipse(52, 26, 28, 18), (_, y) => y < 42), CLOAK)], INK);
  for (const x of [36, 60, 88, 112]) for (let step = 0; step < 16; step++) grid.rect(x + Math.round(step / 3), 25 + step, CLOAK[0], 2);
  return grid;
}
/** Two rows' worth of a world, as wide as the picture. */
function band(world: WorldId): HTMLCanvasElement | null {
  return sheet(WIDTH, BAND_TILES * TABLEAU_TILE, context => {
    const { stage, legend, at } = placeOf(world); const cols = WIDTH / TABLEAU_TILE;
    const wide = Math.max(...stage.map.map(row => row.length)); const left = Math.max(0, Math.min(at.col - cols / 2, wide - cols));
    for (let from = 0; from < cols; from += wide - left) {
      context.save(); context.translate(from * TABLEAU_TILE, 0);
      paintStage(context, stage, legend, { line: at.line - 1, col: Math.floor(left), rows: BAND_TILES, cols: Math.min(cols - from, wide - Math.floor(left)) });
      context.restore();
    }
    context.globalAlpha = 0.34; context.fillStyle = NIGHT; context.fillRect(0, 0, WIDTH, BAND_TILES * TABLEAU_TILE); context.globalAlpha = 1;
  });
}
let layers: BattleLayers | null = null;
export function prepareBattle(): BattleLayers | null {
  if (layers) return layers;
  const dark = sheet(WIDTH, HEIGHT, context => { paintVillage(context, false); veil(context, 0.66); });
  const lit = sheet(WIDTH, HEIGHT, context => { paintVillage(context, true); veil(context, 0.46); });
  const day = sheet(WIDTH, HEIGHT, context => paintVillage(context, true));
  const field = (night: number): HTMLCanvasElement | null => sheet(WIDTH, HEIGHT, context => {
    context.beginPath(); context.rect(0, GROUND_TOP, WIDTH, HEIGHT - GROUND_TOP); context.clip();
    paintGround(context, FIELD, HEIGHT - TITLE_ROWS.length * TABLEAU_TILE); if (night > 0) veil(context, night, GROUND_TOP, HEIGHT - GROUND_TOP);
  });
  const ground = field(0.42); const bright = field(0);
  const worlds = CLIMB_WORLDS.flatMap(world => band(world) ?? []);
  const giant = (grid: FineGrid): HTMLCanvasElement | null => sheet(GIANT.width / FINE_DETAIL, GIANT.height / FINE_DETAIL, context => paintPixels(context, grid.rects(), 0, 0));
  const whole = giant(body()); const hand = giant(arm());
  const small = (grid: FineGrid, width: number, height: number): HTMLCanvasElement | null => sheet(width, height, context => paintPixels(context, grid.rects(), 0, 0));
  const rock = small(boulder(), 32, 26); const cloth = small(heap(), 75, 25);
  if (!dark || !lit || !ground || !whole || !hand || !day || !bright || !rock || !cloth || worlds.length < CLIMB_WORLDS.length) return null;
  layers = { dark, lit, ground, body: whole, arm: hand, day, field: bright, worlds, boulder: rock, heap: cloth };
  return layers;
}
export const stamp = (context: CanvasRenderingContext2D, source: HTMLCanvasElement, x: number, y: number): void =>
  context.drawImage(source, x, y, source.width / FINE_DETAIL, source.height / FINE_DETAIL);

const SCARS_EACH = 4;
/** Holes, in field pixels of the giant's sheet, in the order the rounds burn them. */
const SCARS: readonly (readonly [number, number, number, number])[] = [
  [106, 34, 9, 2], [109, 36, 10, 2], [113, 38, 5, 3], [104, 32, 5, 2], [166, 70, 4, 6], [168, 76, 4, 5], [165, 80, 5, 3], [170, 66, 3, 5],
  [100, 104, 8, 3], [104, 107, 10, 3], [108, 110, 5, 5], [96, 102, 5, 2], [180, 100, 9, 3], [184, 103, 6, 6], [178, 98, 4, 3], [186, 109, 3, 6],
  [138, 10, 5, 7], [140, 17, 4, 5], [136, 8, 4, 3], [143, 22, 3, 4], [120, 118, 14, 3], [124, 121, 12, 4], [130, 125, 6, 7], [117, 116, 5, 3],
];
export interface GiantLook { readonly x: number; readonly y: number; /** 0 shut, 1 open. */ readonly eyes: number; readonly gaze: number; /** Rounds lost: every one leaves holes in the cloak. */ readonly scars: number }
export function paintBody(context: CanvasRenderingContext2D, art: BattleLayers, look: GiantLook): void {
  stamp(context, art.body, look.x, look.y);
  const open = Math.max(1, Math.round(8 * look.eyes));
  context.fillStyle = `#${EYE.toString(16)}`;
  for (const x of [125, 143]) {
    context.fillRect(look.x + x + look.gaze, look.y + 60 - open / 2, 6, open);
    if (open > 4) context.fillRect(look.x + x - 1.5 + look.gaze, look.y + 60 - open / 4, 9, open / 2);
  }
  for (const [x, y, width, height] of SCARS.slice(0, look.scars * SCARS_EACH)) {
    context.fillStyle = '#f4a259'; context.fillRect(look.x + x - 0.5, look.y + y - 0.5, width + 1, height + 1);
    context.fillStyle = '#2a1512'; context.fillRect(look.x + x, look.y + y, width, height);
  }
}
/** The hand with its palm at a place, and the sleeve behind it. */
export const paintArm = (context: CanvasRenderingContext2D, art: BattleLayers, x: number, y: number): void => stamp(context, art.arm, x - PALM.x, y - PALM.y);
export const paintBackdrop = (context: CanvasRenderingContext2D, art: BattleLayers, lit: boolean): void => stamp(context, lit ? art.lit : art.dark, 0, 0);
export const paintField = (context: CanvasRenderingContext2D, art: BattleLayers): void => stamp(context, art.ground, 0, 0);

const PAPER = '#f6efd4';
/** Blank page from a height down, its edge gnawed; ruled like the rest. */
export function paintBlank(context: CanvasRenderingContext2D, top: number, left = 0): void {
  context.fillStyle = PAPER; context.fillRect(left, top, WIDTH - left, HEIGHT - top + 4);
  context.fillStyle = '#e4dabb'; for (let y = Math.ceil(top / 20) * 20 + 13; y < HEIGHT; y += 20) context.fillRect(left, y, WIDTH - left, 0.5);
}
const gnaw = (at: number): number => 1 + ((at * 7919 + (at >> 2) * 104729) % 13) / 3;
export function paintRisingEdge(context: CanvasRenderingContext2D, top: number): void {
  for (let x = 0; x < WIDTH; x += 1) { const depth = gnaw(x); context.fillStyle = '#3b3527'; context.fillRect(x, top - depth - 1, 1, 1); context.fillStyle = PAPER; context.fillRect(x, top - depth, 1, depth + 0.5); }
}
export function paintSweptEdge(context: CanvasRenderingContext2D, left: number): void {
  for (let y = 0; y < HEIGHT; y += 1) { const depth = gnaw(y); context.fillStyle = '#3b3527'; context.fillRect(left - depth - 1, y, 1, 1); context.fillStyle = PAPER; context.fillRect(left - depth, y, depth + 0.5, 1); }
}
export type TileLook = 'plain' | 'danger' | 'won' | 'cursor';
const TILES: Readonly<Record<TileLook, { readonly face: string; readonly side: string; readonly letter: string }>> = {
  plain: { face: '#2f3650', side: '#1b2034', letter: '#e9ebf2' }, danger: { face: '#a8353b', side: '#6d1f28', letter: '#fff3e6' },
  won: { face: '#f0c14f', side: '#a9762a', letter: '#22242f' }, cursor: { face: '#f7f3df', side: '#a29b84', letter: '#22242f' },
};
export function paintLetter(context: CanvasRenderingContext2D, char: string, x: number, y: number, look: TileLook): void {
  const { face, side, letter } = TILES[look];
  if (char === ' ' && look === 'plain') return;
  context.globalAlpha *= char === ' ' && look === 'danger' ? 0.55 : 1;
  context.fillStyle = side; context.fillRect(x + 0.5, y + 1, CELL.width - 1, CELL.height);
  context.fillStyle = face; context.fillRect(x + 0.5, y, CELL.width - 1, CELL.height - 1.5);
  context.globalAlpha = 1;
  context.font = "bold 11px 'JetBrains Mono', monospace"; context.textAlign = 'center'; context.fillStyle = letter;
  context.fillText(char, x + CELL.width / 2, y + 10.8); context.textAlign = 'left';
}
export function paintPerson(context: CanvasRenderingContext2D, name: string, x: number, y: number, frame = 0): void {
  const snap = (value: number): number => Math.round(value * FINE_DETAIL) / FINE_DETAIL;
  paintFigure(context, personArt(name, frame % Math.max(1, figureFrames(name))), snap(x), snap(y));
}
/** A few words over somebody's head. */
export function paintBubble(context: CanvasRenderingContext2D, x: number, y: number, text: string): void {
  context.font = "11px 'Jersey 15', sans-serif"; context.textAlign = 'left';
  const width = Math.ceil(context.measureText(text).width) + 10; const left = Math.max(4, Math.min(WIDTH - width - 4, x));
  context.fillStyle = '#14151f'; context.fillRect(left - 1, y - 1, width + 2, 16);
  context.fillStyle = '#f7f1dc'; context.fillRect(left, y, width, 14); context.fillRect(x + 6, y + 14, 4, 3);
  context.fillStyle = '#22242f'; context.fillText(text, left + 5, y + 10.5);
}
/** How many turns the red row has left, hung on its end. */
export function paintCountdown(context: CanvasRenderingContext2D, wanted: number, row: number, left: number, urgent: boolean): void {
  context.font = "11px 'Jersey 15', sans-serif";
  const text = left === 1 ? 'lands this turn' : `lands in ${left} turns`;
  const width = Math.ceil(context.measureText(text).width) + 10; const fits = wanted + width < WIDTH - 2;
  // Beside its row, or over the end of a row that reaches the edge.
  const x = fits ? wanted : WIDTH - width - 6; const y = fits ? row : row - 17;
  context.fillStyle = '#14151f'; context.fillRect(x - 1, y, width + 2, 15);
  context.fillStyle = urgent ? '#fff3e6' : '#8c2f35'; context.fillRect(x, y + 1, width, 13);
  context.fillStyle = urgent ? '#8c2f35' : '#fff3e6'; context.fillText(text, x + 5, y + 11);
}
/** A line of light or rope between two places, in whole steps. */
export function paintLine(context: CanvasRenderingContext2D, from: readonly [number, number], to: readonly [number, number], colour: string, thick = 1.5, sag = 0): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]))); context.fillStyle = colour;
  for (let step = 0; step <= steps; step++) {
    const part = step / steps;
    context.fillRect(Math.round((from[0] + (to[0] - from[0]) * part) * 2) / 2, Math.round((from[1] + (to[1] - from[1]) * part + Math.sin(part * Math.PI) * sag) * 2) / 2, thick, thick);
  }
}
/** Sparks flying out of a hit. `part` runs from 0 to 1. */
export function paintSparks(context: CanvasRenderingContext2D, x: number, y: number, part: number, colours: readonly string[], count = 90, size = 60): void {
  if (part <= 0 || part >= 1) return;
  context.globalAlpha = Math.min(1, 1.4 - part * 1.4);
  for (let index = 0; index < count; index++) {
    const angle = index * 2.4; const reach = part * (size / 2 + (index * 37) % size); const side = 1 + index % 3 * 0.5;
    context.fillStyle = colours[index % colours.length] ?? '#ffffff';
    context.fillRect(Math.round((x + Math.cos(angle) * reach) * 2) / 2, Math.round((y + Math.sin(angle) * reach * 0.8 + part * part * 14) * 2) / 2, side, side);
  }
  context.globalAlpha = 1;
}
/** The lighthouse's light, from its lamp to a point, growing on the way. */
export function paintBeam(context: CanvasRenderingContext2D, x: number, y: number, reach: number, strength: number): void {
  const toX = LAMP.x + (x - LAMP.x) * reach; const toY = LAMP.y + (y - LAMP.y) * reach;
  for (const [wide, alpha] of [[34, 0.22], [22, 0.34], [9, 0.85]] as const) {
    context.globalAlpha = alpha * strength; context.fillStyle = '#ffe9a8';
    context.beginPath(); context.moveTo(LAMP.x, LAMP.y - 1.5); context.lineTo(toX, toY - wide * reach); context.lineTo(toX, toY + wide * reach); context.lineTo(LAMP.x, LAMP.y + 1.5); context.fill();
  }
  context.globalAlpha = 1;
}
