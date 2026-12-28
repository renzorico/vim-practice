import type { Position } from '@escape/engine';
import { copy, HEIGHT, paintVillage, prepare, STRIP_COLUMNS, VILLAGE_HEIGHT, WIDTH, type Layers } from '../prologue/art.js';
import { WORLDS } from '../prologue/data.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { figureFrames } from '../scene/fine/people.js';
import { paintFigure, paintPaper, personArt } from '../scene/fine/picture.js';
import { TABLEAU_TILE } from '../scene/terrain/tableau.js';
import { FINALE_SCENES, FOLIO_TEXT, QUESTION, WORLD_PEOPLE, type FinaleSceneId } from './data.js';

const TILE = TABLEAU_TILE;
const STRIP = STRIP_COLUMNS * TILE;
const INK = '#242835';
const CURSOR = '#fabd2f';
const BREATH_MS = 700;
/** The row of the strips where somebody of each world stands. */
const STAND = 6;
const PEOPLE = Object.values(WORLD_PEOPLE);
/** Everyone who gave you a hand on the way, on open ground of the village. */
const HOME: readonly (readonly [string, Position])[] = ([
  ['bram', 3, 2], ['pell', 3, 5], ['wren', 3, 8], ['gull', 3, 12], ['bitt', 3, 14], ['semi', 3, 17], ['cleat', 3, 21],
  ['elder', 4, 3], ['mira', 4, 9], ['lamplighter', 4, 13], ['ash', 4, 15], ['mason', 4, 18], ['kit', 4, 20],
  ['fern', 5, 3], ['pilcrow', 5, 8], ['shut', 5, 11], ['ope', 5, 13], ['ream', 5, 17], ['tare', 5, 22],
  ['clerk', 6, 6], ['quire', 6, 9], ['folio', 6, 15], ['index', 6, 17],
  ['notary', 7, 8], ['echo', 7, 18],
] as const).map(([name, line, col]) => [name, { line, col }]);
const TILDE_AT: Position = { line: 7, col: 12 };
const DOT_AT: Position = { line: 7, col: 13 };

const breath = (elapsed: number, reduced: boolean, offset = 0): number => reduced ? 0 : (Math.floor(elapsed / BREATH_MS) + offset) % 2;
/** To the nearest fine pixel, or the pixel art blurs. */
const snap = (value: number): number => Math.round(value * FINE_DETAIL) / FINE_DETAIL;
const person = (context: CanvasRenderingContext2D, name: string, x: number, y: number, frame = 0): void =>
  paintFigure(context, personArt(name, frame % Math.max(1, figureFrames(name))), snap(x), snap(y));
/** Tilde's first pictures: standing, and the two steps of a walk seen from the front. */
const step = (elapsed: number): number => [0, 2, 0, 3][Math.floor(elapsed / 170) % 4] ?? 0;

/** The strips of `from` to `to`, whole, with somebody of each world in it. */
function paintWorlds(context: CanvasRenderingContext2D, art: Layers, from: number, to: number, frame: number): void {
  for (let index = from; index < to; index++) {
    copy(context, art.strips, index * STRIP, 0, STRIP, VILLAGE_HEIGHT);
    context.fillStyle = INK; context.fillRect((index + 1) * STRIP - 1, 0, 2, VILLAGE_HEIGHT);
    const name = PEOPLE[index];
    if (name) person(context, name, index * STRIP + TILE, STAND * TILE, frame + index);
  }
}
/** Folio up to `edge` field pixels from the left; blank page after it. The hand stands on the edge. */
function paintEdge(context: CanvasRenderingContext2D, art: Layers, edge: number, elapsed: number, reduced: boolean): void {
  const whole = Math.ceil(edge / STRIP);
  paintWorlds(context, art, 0, whole, breath(elapsed, reduced));
  paintPaper(context, edge, 0, WIDTH - edge, VILLAGE_HEIGHT, { left: edge > 0, bottom: true });
  person(context, 'unwriter', Math.min(WIDTH - TILE * 1.5, Math.max(TILE / 2, edge - TILE / 2)), STAND * TILE - breath(elapsed, reduced) / FINE_DETAIL);
}
function paintBlank(context: CanvasRenderingContext2D): void { paintPaper(context, 0, 0, WIDTH, VILLAGE_HEIGHT, { bottom: true }); }
/** One row of the page, held over a head. */
function paintRow(context: CanvasRenderingContext2D, left: number, y: number, seed: number): void {
  const x = snap(left);
  context.fillStyle = INK; context.fillRect(x - 6, y - 1, 28, 7);
  context.fillStyle = '#fffbec'; context.fillRect(x - 5, y, 26, 5);
  context.fillStyle = INK;
  for (let at = 0, word = 0; at < 22; word++) { const wide = 2 + (seed * 5 + word * 3) % 5; context.fillRect(x - 3 + at, y + 2, Math.min(wide, 22 - at), 1); at += wide + 1.5; }
}
function paintCarried(context: CanvasRenderingContext2D, elapsed: number, reduced: boolean): void {
  paintBlank(context);
  const walked = reduced ? 1 : Math.min(1, elapsed / FINALE_SCENES['rows-carried'].ms);
  const shift = Math.round((1 - walked) * -WIDTH * 0.8);
  const frame = breath(elapsed, reduced);
  PEOPLE.forEach((name, index) => {
    const x = shift + (2 + index * 2.6) * TILE; const y = 5 * TILE - (walked < 1 && (Math.floor(elapsed / 170) + index) % 2 === 0 ? 1 : 0);
    person(context, name, x, y, frame + index); paintRow(context, x, y - 17, index);
  });
  person(context, 'player', shift + 20.6 * TILE, 5 * TILE, walked < 1 ? step(elapsed) : 0);
}
/** They are gone one by one, from the far end, until the hand stands beside Tilde. */
function paintEmptied(context: CanvasRenderingContext2D, elapsed: number, reduced: boolean): void {
  paintBlank(context);
  const gone = reduced ? PEOPLE.length : Math.min(PEOPLE.length, elapsed / FINALE_SCENES['page-emptied'].ms * (PEOPLE.length + 1));
  PEOPLE.forEach((name, index) => {
    if (index < Math.floor(gone)) return;
    context.save(); context.beginPath();
    // The one being taken loses the left side first.
    const taken = index === Math.floor(gone) ? (gone - index) * TILE * 1.6 : 0;
    context.rect((1.7 + index * 2.6) * TILE + taken, 0, TILE * 3, VILLAGE_HEIGHT); context.clip();
    person(context, name, (2 + index * 2.6) * TILE, 5 * TILE, breath(elapsed, reduced, index));
    context.restore();
  });
  person(context, 'unwriter', (1.2 + Math.min(gone, PEOPLE.length - 0.4) * 2.6) * TILE, 5 * TILE);
  person(context, 'player', 20.6 * TILE, 5 * TILE);
}
function paintHome(context: CanvasRenderingContext2D, art: Layers, elapsed: number, reduced: boolean): void {
  paintVillage(context, art, false);
  const shown = reduced ? HOME.length : Math.ceil(elapsed / FINALE_SCENES['folio-home'].ms * HOME.length);
  HOME.slice(0, shown).forEach(([name, at], index) => person(context, name, at.col * TILE, at.line * TILE, breath(elapsed, reduced, index)));
  person(context, 'player', TILDE_AT.col * TILE, TILDE_AT.line * TILE);
  person(context, 'dot', DOT_AT.col * TILE, DOT_AT.line * TILE);
}
/** The file as he sees it: rows of light on the night, and what he types under them. */
function paintFile(context: CanvasRenderingContext2D, elapsed: number, reduced: boolean, asks: boolean): void {
  context.font = "13px 'JetBrains Mono', monospace";
  const rows = asks || reduced ? FOLIO_TEXT.length : Math.min(FOLIO_TEXT.length, Math.ceil(elapsed / (FINALE_SCENES['brother-reads'].ms * 0.9) * FOLIO_TEXT.length));
  const left = 72; const top = 18; const pitch = 15;
  context.fillStyle = '#eef1f4';
  FOLIO_TEXT.slice(0, rows).forEach((row, index) => context.fillText(row, left, top + index * pitch));
  if (!asks) return;
  const typed = reduced ? QUESTION.length : Math.max(0, Math.min(QUESTION.length, Math.floor((elapsed - 700) / 150)));
  const y = top + FOLIO_TEXT.length * pitch;
  context.fillStyle = CURSOR; context.fillText(QUESTION.slice(0, typed), left, y);
  if (breath(elapsed, reduced) === 0) context.fillRect(snap(left + context.measureText(QUESTION.slice(0, typed)).width + 1), y - 10, 7, 12);
}

/** One moment of a finale picture. Everything still was painted once, for the intro. */
export function drawFinale(context: CanvasRenderingContext2D, scene: FinaleSceneId, elapsed: number, reduced: boolean): void {
  const art = prepare(); if (!art) return;
  context.setTransform(FINE_DETAIL, 0, 0, FINE_DETAIL, 0, 0);
  context.imageSmoothingEnabled = false; context.globalAlpha = 1; context.textAlign = 'left';
  copy(context, art.night, 0, 0, WIDTH, HEIGHT);
  const progress = reduced ? 1 : Math.min(1, elapsed / FINALE_SCENES[scene].ms);
  switch (scene) {
    case 'folio-whole':
      paintWorlds(context, art, 0, Math.max(1, Math.ceil(progress * WORLDS.length)), breath(elapsed, reduced));
      if (progress === 1) person(context, 'player', (WORLDS.length - 1) * STRIP + TILE, STAND * TILE);
      break;
    case 'folio-torn': paintEdge(context, art, Math.round((1 - progress) * WIDTH), elapsed, reduced); break;
    case 'folio-written': paintEdge(context, art, Math.round(progress * WIDTH), elapsed, reduced); break;
    case 'rows-carried': paintCarried(context, elapsed, reduced); break;
    case 'page-emptied': paintEmptied(context, elapsed, reduced); break;
    case 'folio-home': paintHome(context, art, elapsed, reduced); break;
    case 'brother-reads': paintFile(context, elapsed, reduced, false); break;
    case 'brother-asks': paintFile(context, elapsed, reduced, true); break;
  }
}
